import { Hono } from 'hono';
import { cors } from 'hono/cors';

type Env = { DB: D1Database; JWT_SECRET?: string };
type Role = 'admin' | 'customer';
type AuthUser = { id: number; name: string; email: string; role: Role };
type Vars = { user?: AuthUser };
const app = new Hono<{ Bindings: Env; Variables: Vars }>();
app.use('*', cors({ origin: (o) => o ?? '*', allowMethods: ['GET','POST','PUT','PATCH','DELETE','OPTIONS'], allowHeaders: ['Content-Type','Authorization'] }));
app.use('*', async (c, next) => { await next(); c.header('X-Content-Type-Options','nosniff'); c.header('X-Frame-Options','DENY'); c.header('Referrer-Policy','strict-origin-when-cross-origin'); });

const enc = new TextEncoder();
const b64 = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf as ArrayBuffer)));
const unb64 = (s: string) => Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0));
const b64url = (s: string) => btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64url = (s: string) => atob(s.replace(/-/g,'+').replace(/_/g,'/'));
async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name:'PBKDF2', salt, iterations:100_000, hash:'SHA-256' }, key, 256);
  return `pbkdf2$100000$${b64(salt)}$${b64(bits)}`;
}
async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const p = stored.split('$'); if (p.length!==4||p[0]!=='pbkdf2') return false;
  const salt = unb64(p[2]);
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name:'PBKDF2', salt, iterations:parseInt(p[1],10), hash:'SHA-256' }, key, 256);
  const exp = unb64(p[3]); const act = new Uint8Array(bits);
  if (exp.length!==act.length) return false;
  let d=0; for (let i=0;i<exp.length;i++) d|=exp[i]^act[i]; return d===0;
}
async function signToken(user: AuthUser, secret: string): Promise<string> {
  const h=b64url(JSON.stringify({alg:'HS256',typ:'JWT'}));
  const pl=b64url(JSON.stringify({sub:user.id,name:user.name,email:user.email,role:user.role,exp:Math.floor(Date.now()/1000)+7*24*3600}));
  const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const sig=await crypto.subtle.sign('HMAC',key,enc.encode(`${h}.${pl}`));
  return `${h}.${pl}.${b64(sig).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}`;
}
async function verifyToken(token: string, secret: string): Promise<AuthUser|null> {
  const p=token.split('.'); if(p.length!==3) return null;
  try{
    const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);
    const sig=unb64(p[2].replace(/-/g,'+').replace(/_/g,'/'));
    if(!await crypto.subtle.verify('HMAC',key,sig,enc.encode(`${p[0]}.${p[1]}`))) return null;
    const pl=JSON.parse(unb64url(p[1]));
    if(!pl.sub||pl.exp<Math.floor(Date.now()/1000)) return null;
    return {id:pl.sub,name:pl.name,email:pl.email,role:pl.role};
  }catch{return null;}
}
const secret = (c: any): string => { if (!c.env.JWT_SECRET) throw new Error('JWT_SECRET is not configured'); return c.env.JWT_SECRET; };
async function optionalAuth(c:any,next:any){
  const h=c.req.header('Authorization')||'';
  if(h.startsWith('Bearer ')){
    const u=await verifyToken(h.slice(7),secret(c));
    if(u){ const row:any=await c.env.DB.prepare('SELECT id,name,email,role,is_active FROM users WHERE id=?').bind(u.id).first();
      if(row&&row.is_active===1) c.set('user',{id:row.id,name:row.name,email:row.email,role:row.role}); }
  }
  await next();
}
app.use('/api/*',optionalAuth);
const requireAuth=async(c:any,next:any)=>{ if(!c.get('user')) return c.json({error:'Please log in to continue.'},401); await next(); };
const requireAdmin=async(c:any,next:any)=>{ const u=c.get('user'); if(!u) return c.json({error:'Please log in to continue.'},401); if(u.role!=='admin') return c.json({error:'Admin access required.'},403); await next(); };
const hits=new Map<string,number[]>();
const rateLimit=async(c:any,next:any)=>{
  const ip=c.req.header('CF-Connecting-IP')||'local'; const now=Date.now();
  const arr=(hits.get(ip)||[]).filter(t=>now-t<60_000);
  if(arr.length>=40) return c.json({error:'Too many attempts. Try again in a minute.'},429);
  arr.push(now); hits.set(ip,arr); await next();
};
const emailOk=(e:unknown)=>typeof e==='string'&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)&&e.length<=160;
const str=(v:unknown,min:number,max:number)=>typeof v==='string'&&v.trim().length>=min&&v.trim().length<=max;
const slugify=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,80)||'item';
async function body(c:any){ try{return await c.req.json();}catch{return {};} }
async function log(db:D1Database,userId:number|null,action:string,entity='',entityId:number|null=null){
  try{await db.prepare('INSERT INTO activity_log (user_id,action,entity,entity_id) VALUES (?,?,?,?)').bind(userId,action,entity,entityId).run();}catch{}
}
function paging(c:any,def=9,max=50){ const q=c.req.query(); return {q,page:Math.max(1,parseInt(q.page||'1',10)||1),limit:Math.min(max,Math.max(1,parseInt(q.limit||String(def),10)||def))}; }

const CATEGORIES=['residential','commercial','industrial','renovation','infrastructure','interior'];
const PROJECT_STATUSES=['planning','ongoing','completed','on_hold'];
const QUOTE_STATUSES=['new','reviewed','quoted','accepted','rejected'];

function parseService(r:any){ if(!r) return r; try{r.features=JSON.parse(r.features||'[]');}catch{r.features=[];} r.is_active=!!r.is_active; return r; }
async function attachProjects(db:D1Database,rows:any[],withMilestones=false){
  if(!rows.length) return rows;
  const ids=rows.map(r=>r.id); const ph=ids.map(()=>'?').join(',');
  const imgs=await db.prepare(`SELECT project_id,url,alt,image_type,sort_order FROM project_images WHERE project_id IN (${ph}) ORDER BY sort_order`).bind(...ids).all();
  let miles:any={results:[]};
  if(withMilestones) miles=await db.prepare(`SELECT * FROM project_milestones WHERE project_id IN (${ph}) ORDER BY sort_order`).bind(...ids).all();
  for(const r of rows){
    const mine=(imgs.results as any[]).filter(i=>i.project_id===r.id);
    r.images=mine.filter(i=>i.image_type==='gallery').map(i=>({url:i.url,alt:i.alt,image_type:i.image_type}));
    r.before_image=mine.find(i=>i.image_type==='before')?.url||null;
    r.after_image=mine.find(i=>i.image_type==='after')?.url||null;
    r.all_images=mine;
    r.featured=!!r.featured;
    if(withMilestones) r.milestones=(miles.results as any[]).filter(m=>m.project_id===r.id);
  }
  return rows;
}
const PROJ_SELECT=`SELECT p.*, s.title AS service_title, s.slug AS service_slug, u.name AS owner_name, u.email AS owner_email
  FROM projects p LEFT JOIN services s ON s.id=p.service_id LEFT JOIN users u ON u.id=p.owner_id`;

app.get('/api/health',(c)=>c.json({ok:true,service:'ironforge-api'}));
app.get('/api/meta',async(c)=>{
  const stats:any=await c.env.DB.prepare(`SELECT
    (SELECT COUNT(*) FROM projects WHERE status='completed') AS completed_projects,
    (SELECT COUNT(*) FROM projects) AS total_projects,
    (SELECT COUNT(*) FROM projects WHERE status='ongoing') AS ongoing_projects,
    (SELECT COUNT(DISTINCT city) FROM projects) AS cities,
    (SELECT COUNT(*) FROM services WHERE is_active=1) AS services,
    (SELECT COUNT(*) FROM team_members WHERE is_active=1) AS team,
    (SELECT COALESCE(ROUND(AVG(rating),1),0) FROM testimonials WHERE is_published=1) AS avg_rating,
    (SELECT COUNT(*) FROM testimonials WHERE is_published=1) AS testimonials`).first();
  const cats=await c.env.DB.prepare('SELECT category,COUNT(*) AS n FROM projects GROUP BY category ORDER BY n DESC').all();
  const cities=await c.env.DB.prepare('SELECT city,COUNT(*) AS n FROM projects GROUP BY city ORDER BY n DESC').all();
  return c.json({stats:{...stats,years_experience:18},categories:cats.results,cities:cities.results});
});

/* auth */
app.post('/api/auth/register',rateLimit,async(c)=>{
  const b=await body(c);
  if(!str(b.name,2,80)) return c.json({error:'Name must be 2-80 characters.'},400);
  if(!emailOk(b.email)) return c.json({error:'Enter a valid email address.'},400);
  if(typeof b.password!=='string'||b.password.length<8) return c.json({error:'Password must be at least 8 characters.'},400);
  const email=b.email.trim().toLowerCase();
  if(await c.env.DB.prepare('SELECT id FROM users WHERE email=?').bind(email).first()) return c.json({error:'An account with this email already exists.'},409);
  const res=await c.env.DB.prepare('INSERT INTO users (name,email,password_hash,role,phone,company) VALUES (?,?,?,?,?,?)')
    .bind(b.name.trim(),email,await hashPassword(b.password),'customer',b.phone?String(b.phone).slice(0,30):null,b.company?String(b.company).slice(0,100):null).run();
  const user:AuthUser={id:Number(res.meta.last_row_id),name:b.name.trim(),email,role:'customer'};
  // link earlier guest quote requests/messages with same email
  await c.env.DB.prepare('UPDATE quote_requests SET user_id=? WHERE email=? AND user_id IS NULL').bind(user.id,email).run();
  await c.env.DB.prepare('UPDATE contact_messages SET user_id=? WHERE email=? AND user_id IS NULL').bind(user.id,email).run();
  await log(c.env.DB,user.id,'register','user',user.id);
  return c.json({token:await signToken(user,secret(c)),user},201);
});
app.post('/api/auth/login',rateLimit,async(c)=>{
  const b=await body(c);
  if(!emailOk(b.email)||typeof b.password!=='string') return c.json({error:'Enter your email and password.'},400);
  const row:any=await c.env.DB.prepare('SELECT * FROM users WHERE email=?').bind(b.email.trim().toLowerCase()).first();
  if(!row||!(await verifyPassword(b.password,row.password_hash))) return c.json({error:'Invalid email or password.'},401);
  if(row.is_active!==1) return c.json({error:'This account has been deactivated. Contact the administrator.'},403);
  const user:AuthUser={id:row.id,name:row.name,email:row.email,role:row.role};
  await log(c.env.DB,user.id,'login','user',user.id);
  return c.json({token:await signToken(user,secret(c)),user});
});
app.post('/api/auth/logout',requireAuth,async(c)=>c.json({ok:true}));
app.get('/api/auth/me',requireAuth,async(c)=>{
  const u=c.get('user') as AuthUser;
  const row:any=await c.env.DB.prepare('SELECT id,name,email,role,phone,company,created_at FROM users WHERE id=?').bind(u.id).first();
  return c.json({user:row});
});
app.patch('/api/auth/me',requireAuth,async(c)=>{
  const u=c.get('user') as AuthUser; const b=await body(c);
  if(b.name!==undefined&&!str(b.name,2,80)) return c.json({error:'Name must be 2-80 characters.'},400);
  const row:any=await c.env.DB.prepare('SELECT * FROM users WHERE id=?').bind(u.id).first();
  await c.env.DB.prepare("UPDATE users SET name=?,phone=?,company=?,updated_at=datetime('now') WHERE id=?")
    .bind(b.name?b.name.trim():row.name,b.phone!==undefined?String(b.phone).slice(0,30):row.phone,b.company!==undefined?String(b.company).slice(0,100):row.company,u.id).run();
  const fresh:any=await c.env.DB.prepare('SELECT id,name,email,role,phone,company,created_at FROM users WHERE id=?').bind(u.id).first();
  return c.json({user:fresh,message:'Profile updated.'});
});

/* services */
app.get('/api/services',async(c)=>{
  const rows=await c.env.DB.prepare('SELECT * FROM services WHERE is_active=1 ORDER BY sort_order,title').all();
  return c.json({data:(rows.results as any[]).map(parseService)});
});
app.get('/api/services/:slug',async(c)=>{
  const row:any=await c.env.DB.prepare('SELECT * FROM services WHERE slug=? AND is_active=1').bind(c.req.param('slug')).first();
  if(!row) return c.json({error:'Service not found.'},404);
  const projects=await c.env.DB.prepare(`${PROJ_SELECT} WHERE p.service_id=? ORDER BY p.featured DESC,p.created_at DESC LIMIT 6`).bind(row.id).all();
  return c.json({data:{...parseService(row),projects:await attachProjects(c.env.DB,projects.results as any[])}});
});

/* team + testimonials */
app.get('/api/team',async(c)=>{
  const rows=await c.env.DB.prepare('SELECT * FROM team_members WHERE is_active=1 ORDER BY sort_order,name').all();
  return c.json({data:rows.results});
});
app.get('/api/testimonials',async(c)=>{
  const rows=await c.env.DB.prepare(`SELECT t.*,p.title AS project_title,p.slug AS project_slug FROM testimonials t
    LEFT JOIN projects p ON p.id=t.project_id WHERE t.is_published=1 ORDER BY t.created_at DESC`).all();
  return c.json({data:rows.results});
});

/* projects public */
app.get('/api/projects',async(c)=>{
  const {q,page,limit}=paging(c,9,24);
  const where:string[]=['1=1']; const binds:any[]=[];
  if(q.search){where.push('(p.title LIKE ? OR p.city LIKE ? OR p.location LIKE ? OR p.description LIKE ? OR p.client_name LIKE ?)');const s=`%${q.search}%`;binds.push(s,s,s,s,s);}
  if(q.category&&CATEGORIES.includes(q.category)){where.push('p.category=?');binds.push(q.category);}
  if(q.status&&PROJECT_STATUSES.includes(q.status)){where.push('p.status=?');binds.push(q.status);}
  if(q.city){where.push('p.city=?');binds.push(q.city);}
  if(q.service_id){where.push('p.service_id=?');binds.push(+q.service_id);}
  if(q.featured==='1') where.push('p.featured=1');
  const sorts:Record<string,string>={newest:'p.created_at DESC',oldest:'p.created_at ASC',budget_desc:'p.budget DESC',budget_asc:'p.budget ASC',progress:'p.progress DESC',area:'p.area_sqft DESC',title:'p.title ASC'};
  const order=sorts[q.sort||'newest']||sorts.newest;
  const whereSql=where.join(' AND ');
  const totalRow:any=await c.env.DB.prepare(`SELECT COUNT(*) AS n FROM projects p WHERE ${whereSql}`).bind(...binds).first();
  const rows=await c.env.DB.prepare(`${PROJ_SELECT} WHERE ${whereSql} ORDER BY p.featured DESC,${order} LIMIT ? OFFSET ?`).bind(...binds,limit,(page-1)*limit).all();
  return c.json({data:await attachProjects(c.env.DB,rows.results as any[]),page,limit,total:totalRow.n,pages:Math.max(1,Math.ceil(totalRow.n/limit))});
});
app.get('/api/projects/:slug',async(c)=>{
  const row:any=await c.env.DB.prepare(`${PROJ_SELECT} WHERE p.slug=?`).bind(c.req.param('slug')).first();
  if(!row) return c.json({error:'Project not found.'},404);
  const [full]=await attachProjects(c.env.DB,[row],true);
  const related=await c.env.DB.prepare(`${PROJ_SELECT} WHERE p.id<>? AND (p.category=? OR p.city=?) ORDER BY p.featured DESC LIMIT 3`).bind(row.id,row.category,row.city).all();
  full.related=await attachProjects(c.env.DB,related.results as any[]);
  return c.json({data:full});
});

/* quote requests */
function validateQuote(b:any):string|null{
  if(!str(b.name,2,80)) return 'Please enter your name (2-80 characters).';
  if(!emailOk(b.email)) return 'Enter a valid email address.';
  if(b.phone&&!str(b.phone,7,30)) return 'Enter a valid phone number.';
  if(b.project_type&&![...CATEGORIES,'other'].includes(b.project_type)) return 'Invalid project type.';
  if(!str(b.location,2,120)) return 'Project location is required.';
  if(!str(b.message,10,3000)) return 'Please describe your project (10-3000 characters).';
  for(const f of ['budget_min','budget_max','area_sqft']) if(b[f]!==undefined&&b[f]!==null&&b[f]!==''&&(!Number.isFinite(+b[f])||+b[f]<0)) return `Invalid ${f.replace('_',' ')}.`;
  if(b.budget_min&&b.budget_max&&+b.budget_max<+b.budget_min) return 'Maximum budget must be greater than minimum budget.';
  return null;
}
app.post('/api/quote-requests',rateLimit,async(c)=>{
  const b=await body(c); const err=validateQuote(b); if(err) return c.json({error:err},400);
  let serviceId:number|null=null;
  if(b.service_id){ const s=await c.env.DB.prepare('SELECT id FROM services WHERE id=?').bind(+b.service_id).first(); if(!s) return c.json({error:'Selected service not found.'},404); serviceId=+b.service_id; }
  const u=c.get('user');
  const res=await c.env.DB.prepare(`INSERT INTO quote_requests (user_id,service_id,name,email,phone,project_type,location,budget_min,budget_max,area_sqft,timeline,message)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).bind(u?.id??null,serviceId,b.name.trim(),b.email.trim().toLowerCase(),
    b.phone?String(b.phone).slice(0,30):null,b.project_type||'residential',b.location.trim(),
    b.budget_min?Math.round(+b.budget_min):null,b.budget_max?Math.round(+b.budget_max):null,
    b.area_sqft?Math.round(+b.area_sqft):null,(b.timeline||'').toString().slice(0,120),b.message.trim()).run();
  await log(c.env.DB,u?.id??null,'quote.create','quote_request',Number(res.meta.last_row_id));
  return c.json({id:Number(res.meta.last_row_id),message:'Quote request received. Our estimators will review it and respond with a detailed quotation.'},201);
});

/* contact messages */
app.post('/api/messages',rateLimit,async(c)=>{
  const b=await body(c);
  if(!str(b.name,2,80)) return c.json({error:'Please enter your name.'},400);
  if(!emailOk(b.email)) return c.json({error:'Enter a valid email address.'},400);
  if(b.subject&&!str(b.subject,3,140)) return c.json({error:'Subject must be 3-140 characters.'},400);
  if(!str(b.message,5,3000)) return c.json({error:'Message must be 5-3000 characters.'},400);
  const u=c.get('user');
  const res=await c.env.DB.prepare('INSERT INTO contact_messages (user_id,name,email,subject,message) VALUES (?,?,?,?,?)')
    .bind(u?.id??null,b.name.trim(),b.email.trim().toLowerCase(),(b.subject||'General inquiry').trim(),b.message.trim()).run();
  await log(c.env.DB,u?.id??null,'message.create','contact_message',Number(res.meta.last_row_id));
  return c.json({id:Number(res.meta.last_row_id),message:'Message sent. We usually reply within one business day.'},201);
});

/* customer dashboard */
app.get('/api/me/dashboard',requireAuth,async(c)=>{
  const u=c.get('user') as AuthUser;
  const quotes=await c.env.DB.prepare(`SELECT q.*,s.title AS service_title FROM quote_requests q LEFT JOIN services s ON s.id=q.service_id
    WHERE q.user_id=? OR q.email=? ORDER BY q.created_at DESC`).bind(u.id,u.email).all();
  const projects=await c.env.DB.prepare(`${PROJ_SELECT} WHERE p.owner_id=? ORDER BY p.created_at DESC`).bind(u.id).all();
  const messages=await c.env.DB.prepare('SELECT * FROM contact_messages WHERE user_id=? OR email=? ORDER BY created_at DESC').bind(u.id,u.email).all();
  const projData=await attachProjects(c.env.DB,projects.results as any[],true);
  return c.json({quotes:quotes.results,projects:projData,messages:messages.results,
    stats:{quotes:quotes.results.length,projects:projData.length,messages:messages.results.length,
      active_projects:projData.filter((p:any)=>p.status==='ongoing').length}});
});
app.get('/api/me/quotes',requireAuth,async(c)=>{
  const u=c.get('user') as AuthUser;
  const rows=await c.env.DB.prepare(`SELECT q.*,s.title AS service_title FROM quote_requests q LEFT JOIN services s ON s.id=q.service_id
    WHERE q.user_id=? OR q.email=? ORDER BY q.created_at DESC`).bind(u.id,u.email).all();
  return c.json({data:rows.results});
});
app.get('/api/me/projects',requireAuth,async(c)=>{
  const u=c.get('user') as AuthUser;
  const rows=await c.env.DB.prepare(`${PROJ_SELECT} WHERE p.owner_id=? ORDER BY p.created_at DESC`).bind(u.id).all();
  return c.json({data:await attachProjects(c.env.DB,rows.results as any[],true)});
});
app.get('/api/me/messages',requireAuth,async(c)=>{
  const u=c.get('user') as AuthUser;
  const rows=await c.env.DB.prepare('SELECT * FROM contact_messages WHERE user_id=? OR email=? ORDER BY created_at DESC').bind(u.id,u.email).all();
  return c.json({data:rows.results});
});

/* ---------- admin ---------- */
async function uniqueSlug(db:D1Database,table:string,title:string,excludeId=0){
  let slug=slugify(title); let n=2;
  while(await db.prepare(`SELECT id FROM ${table} WHERE slug=? AND id<>?`).bind(slug,excludeId).first()) slug=`${slugify(title)}-${n++}`;
  return slug;
}
function validateProject(b:any):string|null{
  if(!str(b.title,5,140)) return 'Title must be 5-140 characters.';
  if(!CATEGORIES.includes(b.category)) return 'Invalid category.';
  if(b.status&&!PROJECT_STATUSES.includes(b.status)) return 'Invalid status.';
  if(!str(b.city,2,60)) return 'City is required.';
  if(b.budget!==undefined&&(!Number.isFinite(+b.budget)||+b.budget<0)) return 'Invalid budget.';
  if(b.progress!==undefined&&(!Number.isInteger(+b.progress)||+b.progress<0||+b.progress>100)) return 'Progress must be 0-100.';
  if(b.area_sqft!==undefined&&(!Number.isFinite(+b.area_sqft)||+b.area_sqft<0)) return 'Invalid area.';
  if(b.images!==undefined&&(!Array.isArray(b.images)||b.images.some((i:any)=>typeof i!=='string'||!/^https?:\/\//.test(i)))) return 'Gallery images must be http(s) URLs.';
  for(const f of ['before_image','after_image']) if(b[f]&&!/^https?:\/\//.test(b[f])) return `${f} must be an http(s) URL.`;
  return null;
}
async function saveProjectImages(db:D1Database,projectId:number,b:any){
  if(Array.isArray(b.images)){
    await db.prepare("DELETE FROM project_images WHERE project_id=? AND image_type='gallery'").bind(projectId).run();
    for(let i=0;i<Math.min(b.images.length,12);i++)
      await db.prepare('INSERT INTO project_images (project_id,url,alt,image_type,sort_order) VALUES (?,?,?,?,?)').bind(projectId,b.images[i],b.title||'','gallery',i).run();
  }
  for(const type of ['before','after'] as const){
    const url=b[`${type}_image`];
    if(url!==undefined){
      await db.prepare('DELETE FROM project_images WHERE project_id=? AND image_type=?').bind(projectId,type).run();
      if(url) await db.prepare('INSERT INTO project_images (project_id,url,alt,image_type,sort_order) VALUES (?,?,?,?,0)').bind(projectId,url,`${b.title||''} ${type}`,type).run();
    }
  }
}

app.get('/api/admin/stats',requireAdmin,async(c)=>{
  const stats:any=await c.env.DB.prepare(`SELECT
    (SELECT COUNT(*) FROM users) AS users,
    (SELECT COUNT(*) FROM users WHERE role='customer') AS customers,
    (SELECT COUNT(*) FROM projects) AS projects,
    (SELECT COUNT(*) FROM projects WHERE status='ongoing') AS ongoing,
    (SELECT COUNT(*) FROM projects WHERE status='completed') AS completed,
    (SELECT COUNT(*) FROM services) AS services,
    (SELECT COUNT(*) FROM quote_requests) AS quotes,
    (SELECT COUNT(*) FROM quote_requests WHERE status='new') AS new_quotes,
    (SELECT COUNT(*) FROM contact_messages WHERE status='new') AS new_messages,
    (SELECT COUNT(*) FROM testimonials) AS testimonials,
    (SELECT COALESCE(SUM(budget),0) FROM projects) AS total_budget,
    (SELECT COALESCE(SUM(quoted_amount),0) FROM quote_requests WHERE status IN ('quoted','accepted')) AS quoted_value`).first();
  const recent=await c.env.DB.prepare(`SELECT a.*,u.name AS user_name FROM activity_log a LEFT JOIN users u ON u.id=a.user_id ORDER BY a.id DESC LIMIT 10`).all();
  const byCategory=await c.env.DB.prepare('SELECT category,COUNT(*) AS n FROM projects GROUP BY category ORDER BY n DESC').all();
  const quotesByStatus=await c.env.DB.prepare('SELECT status,COUNT(*) AS n FROM quote_requests GROUP BY status').all();
  return c.json({stats,recent:recent.results,by_category:byCategory.results,quotes_by_status:quotesByStatus.results});
});

app.get('/api/admin/projects',requireAdmin,async(c)=>{
  const {q,page,limit}=paging(c,10,50);
  const where:string[]=['1=1']; const binds:any[]=[];
  if(q.search){where.push('(p.title LIKE ? OR p.city LIKE ? OR p.client_name LIKE ?)');const s=`%${q.search}%`;binds.push(s,s,s);}
  if(q.status){where.push('p.status=?');binds.push(q.status);}
  if(q.category){where.push('p.category=?');binds.push(q.category);}
  const whereSql=where.join(' AND ');
  const totalRow:any=await c.env.DB.prepare(`SELECT COUNT(*) AS n FROM projects p WHERE ${whereSql}`).bind(...binds).first();
  const rows=await c.env.DB.prepare(`${PROJ_SELECT} WHERE ${whereSql} ORDER BY p.created_at DESC LIMIT ? OFFSET ?`).bind(...binds,limit,(page-1)*limit).all();
  return c.json({data:await attachProjects(c.env.DB,rows.results as any[],true),page,limit,total:totalRow.n,pages:Math.max(1,Math.ceil(totalRow.n/limit))});
});
app.post('/api/admin/projects',requireAdmin,async(c)=>{
  const b=await body(c); const err=validateProject(b); if(err) return c.json({error:err},400);
  const slug=await uniqueSlug(c.env.DB,'projects',b.title);
  const res=await c.env.DB.prepare(`INSERT INTO projects (slug,title,description,category,status,client_name,location,city,budget,area_sqft,progress,start_date,end_date,featured,service_id,owner_id)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(slug,b.title.trim(),(b.description||'').trim(),b.category,b.status||'planning',
    (b.client_name||'').trim(),(b.location||'').trim(),b.city.trim(),Math.round(+b.budget||0),Math.round(+b.area_sqft||0),
    Math.round(+b.progress||0),b.start_date||null,b.end_date||null,b.featured?1:0,b.service_id?+b.service_id:null,b.owner_id?+b.owner_id:null).run();
  const id=Number(res.meta.last_row_id);
  await saveProjectImages(c.env.DB,id,b);
  if(Array.isArray(b.milestones)) for(let i=0;i<b.milestones.length;i++){const m=b.milestones[i]; if(str(m.title,3,140))
    await c.env.DB.prepare('INSERT INTO project_milestones (project_id,title,description,due_date,status,sort_order) VALUES (?,?,?,?,?,?)')
      .bind(id,m.title.trim(),(m.description||'').trim(),m.due_date||null,['pending','in_progress','completed'].includes(m.status)?m.status:'pending',i).run();}
  await log(c.env.DB,(c.get('user') as AuthUser).id,'project.create','project',id);
  return c.json({id,slug,message:'Project created.'},201);
});
app.put('/api/admin/projects/:id',requireAdmin,async(c)=>{
  const id=+c.req.param('id');
  const row:any=await c.env.DB.prepare('SELECT * FROM projects WHERE id=?').bind(id).first();
  if(!row) return c.json({error:'Project not found.'},404);
  const b=await body(c); const merged={...row,...b,featured:b.featured!==undefined?b.featured:!!row.featured};
  const err=validateProject(merged); if(err) return c.json({error:err},400);
  await c.env.DB.prepare(`UPDATE projects SET title=?,description=?,category=?,status=?,client_name=?,location=?,city=?,budget=?,area_sqft=?,progress=?,start_date=?,end_date=?,featured=?,service_id=?,owner_id=?,updated_at=datetime('now') WHERE id=?`)
    .bind(merged.title.trim(),(merged.description||'').trim(),merged.category,merged.status||'planning',(merged.client_name||'').trim(),
      (merged.location||'').trim(),merged.city.trim(),Math.round(+merged.budget||0),Math.round(+merged.area_sqft||0),
      Math.round(+merged.progress||0),merged.start_date||null,merged.end_date||null,merged.featured?1:0,
      merged.service_id?+merged.service_id:null,merged.owner_id?+merged.owner_id:null,id).run();
  await saveProjectImages(c.env.DB,id,b);
  await log(c.env.DB,(c.get('user') as AuthUser).id,'project.update','project',id);
  return c.json({ok:true,message:'Project updated.'});
});
app.delete('/api/admin/projects/:id',requireAdmin,async(c)=>{
  const id=+c.req.param('id');
  const res=await c.env.DB.prepare('DELETE FROM projects WHERE id=?').bind(id).run();
  if(!res.meta.changes) return c.json({error:'Project not found.'},404);
  await log(c.env.DB,(c.get('user') as AuthUser).id,'project.delete','project',id);
  return c.json({ok:true,message:'Project deleted.'});
});
/* milestones */
app.post('/api/admin/projects/:id/milestones',requireAdmin,async(c)=>{
  const pid=+c.req.param('id'); const b=await body(c);
  if(!await c.env.DB.prepare('SELECT id FROM projects WHERE id=?').bind(pid).first()) return c.json({error:'Project not found.'},404);
  if(!str(b.title,3,140)) return c.json({error:'Milestone title must be 3-140 characters.'},400);
  if(b.status&&!['pending','in_progress','completed'].includes(b.status)) return c.json({error:'Invalid milestone status.'},400);
  const maxRow:any=await c.env.DB.prepare('SELECT COALESCE(MAX(sort_order),-1) AS m FROM project_milestones WHERE project_id=?').bind(pid).first();
  const res=await c.env.DB.prepare('INSERT INTO project_milestones (project_id,title,description,due_date,status,sort_order,completed_at) VALUES (?,?,?,?,?,?,?)')
    .bind(pid,b.title.trim(),(b.description||'').trim(),b.due_date||null,b.status||'pending',maxRow.m+1,b.status==='completed'?new Date().toISOString():null).run();
  await log(c.env.DB,(c.get('user') as AuthUser).id,'milestone.create','project',pid);
  return c.json({id:Number(res.meta.last_row_id),message:'Milestone added.'},201);
});
app.patch('/api/admin/milestones/:id',requireAdmin,async(c)=>{
  const id=+c.req.param('id'); const b=await body(c);
  const row:any=await c.env.DB.prepare('SELECT * FROM project_milestones WHERE id=?').bind(id).first();
  if(!row) return c.json({error:'Milestone not found.'},404);
  if(b.title!==undefined&&!str(b.title,3,140)) return c.json({error:'Milestone title must be 3-140 characters.'},400);
  if(b.status&&!['pending','in_progress','completed'].includes(b.status)) return c.json({error:'Invalid milestone status.'},400);
  const status=b.status||row.status;
  await c.env.DB.prepare('UPDATE project_milestones SET title=?,description=?,due_date=?,status=?,completed_at=? WHERE id=?')
    .bind(b.title?b.title.trim():row.title,b.description!==undefined?b.description:row.description,
      b.due_date!==undefined?b.due_date:row.due_date,status,
      status==='completed'?(row.completed_at||new Date().toISOString()):null,id).run();
  // recompute project progress from milestones when requested
  if(b.sync_progress){
    const agg:any=await c.env.DB.prepare(`SELECT COUNT(*) AS total,SUM(CASE WHEN status='completed' THEN 1 ELSE 0 END) AS done FROM project_milestones WHERE project_id=?`).bind(row.project_id).first();
    if(agg.total>0) await c.env.DB.prepare("UPDATE projects SET progress=?,updated_at=datetime('now') WHERE id=?").bind(Math.round((agg.done/agg.total)*100),row.project_id).run();
  }
  return c.json({ok:true,message:'Milestone updated.'});
});
app.delete('/api/admin/milestones/:id',requireAdmin,async(c)=>{
  const res=await c.env.DB.prepare('DELETE FROM project_milestones WHERE id=?').bind(+c.req.param('id')).run();
  if(!res.meta.changes) return c.json({error:'Milestone not found.'},404);
  return c.json({ok:true,message:'Milestone deleted.'});
});

/* services CRUD */
function validateService(b:any):string|null{
  if(!str(b.title,3,120)) return 'Title must be 3-120 characters.';
  if(b.price_from!==undefined&&(!Number.isFinite(+b.price_from)||+b.price_from<0)) return 'Invalid starting price.';
  if(b.image_url&&!/^https?:\/\//.test(b.image_url)) return 'Image must be an http(s) URL.';
  if(b.features!==undefined&&!Array.isArray(b.features)) return 'Features must be a list.';
  return null;
}
app.get('/api/admin/services',requireAdmin,async(c)=>{
  const {q,page,limit}=paging(c,10,50);
  const where:string[]=['1=1']; const binds:any[]=[];
  if(q.search){where.push('title LIKE ?');binds.push(`%${q.search}%`);}
  const whereSql=where.join(' AND ');
  const totalRow:any=await c.env.DB.prepare(`SELECT COUNT(*) AS n FROM services WHERE ${whereSql}`).bind(...binds).first();
  const rows=await c.env.DB.prepare(`SELECT * FROM services WHERE ${whereSql} ORDER BY sort_order,title LIMIT ? OFFSET ?`).bind(...binds,limit,(page-1)*limit).all();
  return c.json({data:(rows.results as any[]).map(parseService),page,limit,total:totalRow.n,pages:Math.max(1,Math.ceil(totalRow.n/limit))});
});
app.post('/api/admin/services',requireAdmin,async(c)=>{
  const b=await body(c); const err=validateService(b); if(err) return c.json({error:err},400);
  const slug=await uniqueSlug(c.env.DB,'services',b.title);
  const res=await c.env.DB.prepare(`INSERT INTO services (slug,title,short_description,description,icon,image_url,price_from,price_unit,features,sort_order,is_active)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)`).bind(slug,b.title.trim(),(b.short_description||'').trim(),(b.description||'').trim(),
    (b.icon||'HardHat').toString().slice(0,40),(b.image_url||'').trim(),Math.round(+b.price_from||0),
    (b.price_unit||'per project').toString().slice(0,40),JSON.stringify((b.features||[]).filter((f:any)=>str(f,1,120)).slice(0,12)),
    +b.sort_order||0,b.is_active===false||b.is_active===0?0:1).run();
  await log(c.env.DB,(c.get('user') as AuthUser).id,'service.create','service',Number(res.meta.last_row_id));
  return c.json({id:Number(res.meta.last_row_id),slug,message:'Service created.'},201);
});
app.put('/api/admin/services/:id',requireAdmin,async(c)=>{
  const id=+c.req.param('id');
  const row:any=await c.env.DB.prepare('SELECT * FROM services WHERE id=?').bind(id).first();
  if(!row) return c.json({error:'Service not found.'},404);
  const b=await body(c); const merged={...row,...b,features:b.features!==undefined?b.features:JSON.parse(row.features||'[]')};
  const err=validateService(merged); if(err) return c.json({error:err},400);
  await c.env.DB.prepare(`UPDATE services SET title=?,short_description=?,description=?,icon=?,image_url=?,price_from=?,price_unit=?,features=?,sort_order=?,is_active=?,updated_at=datetime('now') WHERE id=?`)
    .bind(merged.title.trim(),(merged.short_description||'').trim(),(merged.description||'').trim(),(merged.icon||'HardHat').toString().slice(0,40),
      (merged.image_url||'').trim(),Math.round(+merged.price_from||0),(merged.price_unit||'per project').toString().slice(0,40),
      JSON.stringify((merged.features||[]).filter((f:any)=>str(f,1,120)).slice(0,12)),+merged.sort_order||0,
      merged.is_active===false||merged.is_active===0?0:1,id).run();
  await log(c.env.DB,(c.get('user') as AuthUser).id,'service.update','service',id);
  return c.json({ok:true,message:'Service updated.'});
});
app.delete('/api/admin/services/:id',requireAdmin,async(c)=>{
  const res=await c.env.DB.prepare('DELETE FROM services WHERE id=?').bind(+c.req.param('id')).run();
  if(!res.meta.changes) return c.json({error:'Service not found.'},404);
  return c.json({ok:true,message:'Service deleted.'});
});

/* users */
app.get('/api/admin/users',requireAdmin,async(c)=>{
  const {q,page,limit}=paging(c,10,50);
  const where:string[]=['1=1']; const binds:any[]=[];
  if(q.search){where.push('(name LIKE ? OR email LIKE ? OR company LIKE ?)');const s=`%${q.search}%`;binds.push(s,s,s);}
  if(q.role){where.push('role=?');binds.push(q.role);}
  const whereSql=where.join(' AND ');
  const totalRow:any=await c.env.DB.prepare(`SELECT COUNT(*) AS n FROM users WHERE ${whereSql}`).bind(...binds).first();
  const rows=await c.env.DB.prepare(`SELECT id,name,email,role,phone,company,is_active,created_at,
    (SELECT COUNT(*) FROM projects WHERE owner_id=users.id) AS projects,
    (SELECT COUNT(*) FROM quote_requests WHERE user_id=users.id) AS quotes
    FROM users WHERE ${whereSql} ORDER BY created_at DESC LIMIT ? OFFSET ?`).bind(...binds,limit,(page-1)*limit).all();
  return c.json({data:rows.results,page,limit,total:totalRow.n,pages:Math.max(1,Math.ceil(totalRow.n/limit))});
});
app.patch('/api/admin/users/:id',requireAdmin,async(c)=>{
  const me=c.get('user') as AuthUser; const id=+c.req.param('id'); const b=await body(c);
  if(id===me.id&&(b.role&&b.role!=='admin'||b.is_active===0)) return c.json({error:'You cannot demote or deactivate your own admin account.'},400);
  if(b.role&&!['admin','customer'].includes(b.role)) return c.json({error:'Invalid role.'},400);
  const row:any=await c.env.DB.prepare('SELECT * FROM users WHERE id=?').bind(id).first();
  if(!row) return c.json({error:'User not found.'},404);
  await c.env.DB.prepare("UPDATE users SET role=?,is_active=?,updated_at=datetime('now') WHERE id=?")
    .bind(b.role??row.role,b.is_active===undefined?row.is_active:(b.is_active?1:0),id).run();
  await log(c.env.DB,me.id,'user.update','user',id);
  return c.json({ok:true,message:'User updated.'});
});
app.delete('/api/admin/users/:id',requireAdmin,async(c)=>{
  const me=c.get('user') as AuthUser; const id=+c.req.param('id');
  if(id===me.id) return c.json({error:'You cannot delete your own account.'},400);
  const res=await c.env.DB.prepare('DELETE FROM users WHERE id=?').bind(id).run();
  if(!res.meta.changes) return c.json({error:'User not found.'},404);
  await log(c.env.DB,me.id,'user.delete','user',id);
  return c.json({ok:true,message:'User deleted.'});
});

/* quote workflow */
app.get('/api/admin/quotes',requireAdmin,async(c)=>{
  const {q,page,limit}=paging(c,10,50);
  const where:string[]=['1=1']; const binds:any[]=[];
  if(q.search){where.push('(q.name LIKE ? OR q.email LIKE ? OR q.location LIKE ? OR q.message LIKE ?)');const s=`%${q.search}%`;binds.push(s,s,s,s);}
  if(q.status){where.push('q.status=?');binds.push(q.status);}
  const whereSql=where.join(' AND ');
  const totalRow:any=await c.env.DB.prepare(`SELECT COUNT(*) AS n FROM quote_requests q WHERE ${whereSql}`).bind(...binds).first();
  const rows=await c.env.DB.prepare(`SELECT q.*,s.title AS service_title FROM quote_requests q LEFT JOIN services s ON s.id=q.service_id
    WHERE ${whereSql} ORDER BY q.created_at DESC LIMIT ? OFFSET ?`).bind(...binds,limit,(page-1)*limit).all();
  return c.json({data:rows.results,page,limit,total:totalRow.n,pages:Math.max(1,Math.ceil(totalRow.n/limit))});
});
app.patch('/api/admin/quotes/:id',requireAdmin,async(c)=>{
  const id=+c.req.param('id'); const b=await body(c);
  const row:any=await c.env.DB.prepare('SELECT * FROM quote_requests WHERE id=?').bind(id).first();
  if(!row) return c.json({error:'Quote request not found.'},404);
  if(b.status&&!QUOTE_STATUSES.includes(b.status)) return c.json({error:'Invalid quote status.'},400);
  if(b.quoted_amount!==undefined&&b.quoted_amount!==null&&b.quoted_amount!==''&&(!Number.isFinite(+b.quoted_amount)||+b.quoted_amount<0))
    return c.json({error:'Quoted amount must be a positive number.'},400);
  const status=b.status||row.status;
  const quoted=b.quoted_amount!==undefined&&b.quoted_amount!==''&&b.quoted_amount!==null?Math.round(+b.quoted_amount):row.quoted_amount;
  if(status==='quoted'&&!quoted) return c.json({error:'Enter a quoted amount before marking as quoted.'},400);
  await c.env.DB.prepare("UPDATE quote_requests SET status=?,quoted_amount=?,admin_notes=?,updated_at=datetime('now') WHERE id=?")
    .bind(status,quoted,b.admin_notes!==undefined?String(b.admin_notes).slice(0,2000):row.admin_notes,id).run();
  await log(c.env.DB,(c.get('user') as AuthUser).id,`quote.${status}`,'quote_request',id);
  return c.json({ok:true,message:`Quote request marked ${status}.`});
});
app.delete('/api/admin/quotes/:id',requireAdmin,async(c)=>{
  const res=await c.env.DB.prepare('DELETE FROM quote_requests WHERE id=?').bind(+c.req.param('id')).run();
  if(!res.meta.changes) return c.json({error:'Quote request not found.'},404);
  return c.json({ok:true,message:'Quote request deleted.'});
});

/* testimonials CRUD */
app.get('/api/admin/testimonials',requireAdmin,async(c)=>{
  const {q,page,limit}=paging(c,10,50);
  const where:string[]=['1=1']; const binds:any[]=[];
  if(q.search){where.push('(t.name LIKE ? OR t.quote LIKE ? OR t.company LIKE ?)');const s=`%${q.search}%`;binds.push(s,s,s);}
  const whereSql=where.join(' AND ');
  const totalRow:any=await c.env.DB.prepare(`SELECT COUNT(*) AS n FROM testimonials t WHERE ${whereSql}`).bind(...binds).first();
  const rows=await c.env.DB.prepare(`SELECT t.*,p.title AS project_title FROM testimonials t LEFT JOIN projects p ON p.id=t.project_id
    WHERE ${whereSql} ORDER BY t.created_at DESC LIMIT ? OFFSET ?`).bind(...binds,limit,(page-1)*limit).all();
  return c.json({data:rows.results,page,limit,total:totalRow.n,pages:Math.max(1,Math.ceil(totalRow.n/limit))});
});
function validateTestimonial(b:any):string|null{
  if(!str(b.name,2,80)) return 'Name must be 2-80 characters.';
  if(!str(b.quote,10,1000)) return 'Quote must be 10-1000 characters.';
  if(b.rating!==undefined&&(!Number.isInteger(+b.rating)||+b.rating<1||+b.rating>5)) return 'Rating must be 1-5.';
  if(b.avatar_url&&!/^https?:\/\//.test(b.avatar_url)) return 'Avatar must be an http(s) URL.';
  return null;
}
app.post('/api/admin/testimonials',requireAdmin,async(c)=>{
  const b=await body(c); const err=validateTestimonial(b); if(err) return c.json({error:err},400);
  const res=await c.env.DB.prepare(`INSERT INTO testimonials (name,role,company,quote,rating,avatar_url,project_id,is_published) VALUES (?,?,?,?,?,?,?,?)`)
    .bind(b.name.trim(),(b.role||'').trim(),(b.company||'').trim(),b.quote.trim(),+b.rating||5,(b.avatar_url||'').trim(),
      b.project_id?+b.project_id:null,b.is_published===false||b.is_published===0?0:1).run();
  return c.json({id:Number(res.meta.last_row_id),message:'Testimonial created.'},201);
});
app.put('/api/admin/testimonials/:id',requireAdmin,async(c)=>{
  const id=+c.req.param('id');
  const row:any=await c.env.DB.prepare('SELECT * FROM testimonials WHERE id=?').bind(id).first();
  if(!row) return c.json({error:'Testimonial not found.'},404);
  const b=await body(c); const merged={...row,...b};
  const err=validateTestimonial(merged); if(err) return c.json({error:err},400);
  await c.env.DB.prepare('UPDATE testimonials SET name=?,role=?,company=?,quote=?,rating=?,avatar_url=?,project_id=?,is_published=? WHERE id=?')
    .bind(merged.name.trim(),(merged.role||'').trim(),(merged.company||'').trim(),merged.quote.trim(),+merged.rating||5,
      (merged.avatar_url||'').trim(),merged.project_id?+merged.project_id:null,
      merged.is_published===false||merged.is_published===0?0:1,id).run();
  return c.json({ok:true,message:'Testimonial updated.'});
});
app.delete('/api/admin/testimonials/:id',requireAdmin,async(c)=>{
  const res=await c.env.DB.prepare('DELETE FROM testimonials WHERE id=?').bind(+c.req.param('id')).run();
  if(!res.meta.changes) return c.json({error:'Testimonial not found.'},404);
  return c.json({ok:true,message:'Testimonial deleted.'});
});

/* team CRUD (admin) */
app.get('/api/admin/team',requireAdmin,async(c)=>{
  const rows=await c.env.DB.prepare('SELECT * FROM team_members ORDER BY sort_order,name').all();
  return c.json({data:rows.results});
});
app.post('/api/admin/team',requireAdmin,async(c)=>{
  const b=await body(c);
  if(!str(b.name,2,80)) return c.json({error:'Name must be 2-80 characters.'},400);
  if(b.photo_url&&!/^https?:\/\//.test(b.photo_url)) return c.json({error:'Photo must be an http(s) URL.'},400);
  const res=await c.env.DB.prepare('INSERT INTO team_members (name,role,bio,photo_url,email,phone,sort_order,is_active) VALUES (?,?,?,?,?,?,?,?)')
    .bind(b.name.trim(),(b.role||'').trim(),(b.bio||'').trim(),(b.photo_url||'').trim(),b.email||null,b.phone||null,+b.sort_order||0,b.is_active===0?0:1).run();
  return c.json({id:Number(res.meta.last_row_id),message:'Team member added.'},201);
});
app.put('/api/admin/team/:id',requireAdmin,async(c)=>{
  const id=+c.req.param('id');
  const row:any=await c.env.DB.prepare('SELECT * FROM team_members WHERE id=?').bind(id).first();
  if(!row) return c.json({error:'Team member not found.'},404);
  const b=await body(c); const m={...row,...b};
  if(!str(m.name,2,80)) return c.json({error:'Name must be 2-80 characters.'},400);
  await c.env.DB.prepare('UPDATE team_members SET name=?,role=?,bio=?,photo_url=?,email=?,phone=?,sort_order=?,is_active=? WHERE id=?')
    .bind(m.name.trim(),(m.role||'').trim(),(m.bio||'').trim(),(m.photo_url||'').trim(),m.email||null,m.phone||null,+m.sort_order||0,m.is_active===0||m.is_active===false?0:1,id).run();
  return c.json({ok:true,message:'Team member updated.'});
});
app.delete('/api/admin/team/:id',requireAdmin,async(c)=>{
  const res=await c.env.DB.prepare('DELETE FROM team_members WHERE id=?').bind(+c.req.param('id')).run();
  if(!res.meta.changes) return c.json({error:'Team member not found.'},404);
  return c.json({ok:true,message:'Team member deleted.'});
});

/* messages admin */
app.get('/api/admin/messages',requireAdmin,async(c)=>{
  const {q,page,limit}=paging(c,10,50);
  const where:string[]=['1=1']; const binds:any[]=[];
  if(q.search){where.push('(name LIKE ? OR email LIKE ? OR subject LIKE ? OR message LIKE ?)');const s=`%${q.search}%`;binds.push(s,s,s,s);}
  if(q.status){where.push('status=?');binds.push(q.status);}
  const whereSql=where.join(' AND ');
  const totalRow:any=await c.env.DB.prepare(`SELECT COUNT(*) AS n FROM contact_messages WHERE ${whereSql}`).bind(...binds).first();
  const rows=await c.env.DB.prepare(`SELECT * FROM contact_messages WHERE ${whereSql} ORDER BY created_at DESC LIMIT ? OFFSET ?`).bind(...binds,limit,(page-1)*limit).all();
  return c.json({data:rows.results,page,limit,total:totalRow.n,pages:Math.max(1,Math.ceil(totalRow.n/limit))});
});
app.patch('/api/admin/messages/:id',requireAdmin,async(c)=>{
  const id=+c.req.param('id'); const b=await body(c);
  const row:any=await c.env.DB.prepare('SELECT * FROM contact_messages WHERE id=?').bind(id).first();
  if(!row) return c.json({error:'Message not found.'},404);
  if(b.status&&!['new','read','replied'].includes(b.status)) return c.json({error:'Invalid status.'},400);
  await c.env.DB.prepare("UPDATE contact_messages SET status=?,admin_reply=?,updated_at=datetime('now') WHERE id=?")
    .bind(b.status||row.status,b.admin_reply!==undefined?String(b.admin_reply).slice(0,3000):row.admin_reply,id).run();
  return c.json({ok:true,message:'Message updated.'});
});
app.delete('/api/admin/messages/:id',requireAdmin,async(c)=>{
  const res=await c.env.DB.prepare('DELETE FROM contact_messages WHERE id=?').bind(+c.req.param('id')).run();
  if(!res.meta.changes) return c.json({error:'Message not found.'},404);
  return c.json({ok:true,message:'Message deleted.'});
});

app.notFound((c)=>c.json({error:'Not found.'},404));
app.onError((err,c)=>{console.error(err);return c.json({error:'Internal server error.'},500);});
export default app;
