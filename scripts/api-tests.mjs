// Automated API tests against a running IronForge Worker.
// Usage: API_URL=http://127.0.0.1:8787 node scripts/api-tests.mjs
const BASE = process.env.API_URL || 'http://127.0.0.1:8787';
let passed = 0, failed = 0;
const results = [];
function check(name, cond, extra = '') {
  if (cond) { passed++; results.push(`PASS ${name}`); }
  else { failed++; results.push(`FAIL ${name} ${extra}`); }
}
async function req(path, opts = {}, token) {
  const res = await fetch(`${BASE}${path}`, {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(opts.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}
const post = (path, body, token) => req(path, { method: 'POST', body: JSON.stringify(body) }, token);

// health & meta
let r = await req('/api/health');
check('health 200 + service name', r.status === 200 && r.data.ok && r.data.service === 'ironforge-api');
r = await req('/api/meta');
check('meta stats from DB', r.status === 200 && r.data.stats.total_projects >= 8 && r.data.stats.services >= 6, JSON.stringify(r.data.stats));

// services
r = await req('/api/services');
check('services list >=6 with features', r.status === 200 && r.data.data.length >= 6 && Array.isArray(r.data.data[0].features));
const svcSlug = r.data.data[0].slug;
r = await req(`/api/services/${svcSlug}`);
check('service detail + related projects', r.status === 200 && r.data.data.slug === svcSlug && Array.isArray(r.data.data.projects));
r = await req('/api/services/nope-not-real');
check('service 404', r.status === 404);

// team + testimonials
r = await req('/api/team');
check('team list', r.status === 200 && r.data.data.length >= 4);
r = await req('/api/testimonials');
check('testimonials list', r.status === 200 && r.data.data.length >= 3);

// projects search/filter/sort/pagination
r = await req('/api/projects?limit=3&page=1');
check('projects pagination page1', r.status === 200 && r.data.data.length === 3 && r.data.total >= 8 && r.data.pages >= 3);
const firstPageIds = r.data.data.map((p) => p.id);
r = await req('/api/projects?limit=3&page=2');
check('projects pagination page2 differs', r.status === 200 && r.data.data.length === 3 && !r.data.data.some((p) => firstPageIds.includes(p.id)));
r = await req('/api/projects?category=residential');
check('projects category filter', r.status === 200 && r.data.data.length >= 1 && r.data.data.every((p) => p.category === 'residential'));
r = await req('/api/projects?status=completed');
check('projects status filter', r.status === 200 && r.data.data.every((p) => p.status === 'completed'));
r = await req('/api/projects?search=Lahore');
check('projects search', r.status === 200 && r.data.total >= 1);
r = await req('/api/projects?sort=budget_desc&limit=10');
check('projects sort budget_desc', r.status === 200 && r.data.data.every((p, i, a) => i === 0 || a[i - 1].featured >= p.featured));
r = await req('/api/projects?featured=1');
check('projects featured filter', r.status === 200 && r.data.data.every((p) => p.featured));
const projSlug = (await req('/api/projects?limit=1')).data.data[0].slug;
r = await req(`/api/projects/${projSlug}`);
check('project detail gallery+before/after+milestones', r.status === 200 && r.data.data.images.length >= 1 && !!r.data.data.before_image && !!r.data.data.after_image && r.data.data.milestones.length >= 1 && Array.isArray(r.data.data.related));
r = await req('/api/projects/nope-not-real');
check('project 404', r.status === 404);

// quote request public create + validation
const uniq = Date.now();
r = await post('/api/quote-requests', { name: 'Test Buyer', email: `buyer${uniq}@example.com`, phone: '+92 300 1112223', service_id: 1, project_type: 'residential', location: 'DHA, Lahore', budget_min: 10000000, budget_max: 20000000, area_sqft: 3600, timeline: '2 months', message: 'Please quote a double storey home with basement.' });
check('quote request create 201', r.status === 201 && r.data.id > 0, JSON.stringify(r.data));
const quoteId = r.data.id;
r = await post('/api/quote-requests', { name: 'X', email: 'bad', location: '', message: 'short' });
check('quote validation 400', r.status === 400);
r = await post('/api/quote-requests', { name: 'Test Buyer', email: 'a@b.com', location: 'Lahore', budget_min: 500, budget_max: 100, message: 'Budget range is inverted here.' });
check('quote budget range validation 400', r.status === 400);

// contact message
r = await post('/api/messages', { name: 'Test Buyer', email: `buyer${uniq}@example.com`, subject: 'Site visit', message: 'Do you build in DHA Lahore?' });
check('contact message create 201', r.status === 201);

// register / login
r = await post('/api/auth/register', { name: 'API Tester', email: `tester${uniq}@example.com`, password: 'Tester@123', phone: '+92 300 9998887' });
check('register 201 + token', r.status === 201 && !!r.data.token && r.data.user.role === 'customer');
const custToken = r.data.token;
r = await post('/api/auth/register', { name: 'API Tester', email: `tester${uniq}@example.com`, password: 'Tester@123' });
check('duplicate email 409', r.status === 409);
r = await post('/api/auth/register', { name: 'Weak', email: `weak${uniq}@example.com`, password: '123' });
check('weak password 400', r.status === 400);
r = await post('/api/auth/login', { email: 'demo@ironforge.demo', password: 'Demo@123' });
check('demo customer login', r.status === 200 && r.data.user.role === 'customer');
const demoToken = r.data.token;
r = await post('/api/auth/login', { email: 'demo@ironforge.demo', password: 'wrong-password' });
check('wrong password 401', r.status === 401);
r = await post('/api/auth/login', { email: 'admin@ironforge.demo', password: 'Admin@123' });
check('demo admin login', r.status === 200 && r.data.user.role === 'admin');
const adminToken = r.data.token;

// protected 401 / non-admin 403
r = await req('/api/me/dashboard');
check('protected dashboard 401 without token', r.status === 401);
r = await req('/api/admin/stats');
check('admin stats 401 without token', r.status === 401);
r = await req('/api/admin/stats', {}, custToken);
check('non-admin 403 on admin stats', r.status === 403);
r = await req('/api/admin/projects', {}, demoToken);
check('non-admin 403 on admin projects', r.status === 403);
r = await post('/api/admin/projects', { title: 'Hacker Project X', category: 'residential', city: 'Lahore' }, custToken);
check('non-admin 403 on project create', r.status === 403);

// customer dashboard data
r = await req('/api/me/dashboard', {}, demoToken);
check('customer dashboard quotes+projects+messages', r.status === 200 && r.data.quotes.length >= 1 && r.data.projects.length >= 1 && r.data.messages.length >= 1 && r.data.projects[0].milestones.length >= 1, JSON.stringify(r.data.stats));
r = await req('/api/auth/me', {}, demoToken);
check('auth me', r.status === 200 && r.data.user.email === 'demo@ironforge.demo');

// admin quote workflow: status + amount
r = await req(`/api/admin/quotes/${quoteId}`, { method: 'PATCH', body: JSON.stringify({ status: 'quoted', quoted_amount: 17500000, admin_notes: 'BOQ attached by email.' }) }, adminToken);
check('admin quote status+amount update', r.status === 200);
r = await req(`/api/admin/quotes?search=buyer${uniq}`, {}, adminToken);
check('admin quote search shows quoted amount', r.status === 200 && r.data.data[0]?.status === 'quoted' && r.data.data[0]?.quoted_amount === 17500000);
r = await req(`/api/admin/quotes/${quoteId}`, { method: 'PATCH', body: JSON.stringify({ status: 'quoted', quoted_amount: -5 }) }, adminToken);
check('admin quote negative amount 400', r.status === 400);
r = await req(`/api/admin/quotes/${quoteId}`, { method: 'PATCH', body: JSON.stringify({ status: 'bogus' }) }, adminToken);
check('admin quote invalid status 400', r.status === 400);

// admin project CRUD + milestone
r = await post('/api/admin/projects', { title: `API Test Tower ${uniq}`, description: 'Created by automated tests.', category: 'commercial', status: 'ongoing', client_name: 'Test Client', location: 'Blue Area', city: 'Islamabad', budget: 50000000, area_sqft: 12000, progress: 25, featured: false, service_id: 2, owner_id: 2, images: ['https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1400&q=80'], before_image: 'https://images.unsplash.com/photo-1541888946425-d81bb19240f5?auto=format&fit=crop&w=1400&q=80', after_image: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1400&q=80' }, adminToken);
check('admin project create 201', r.status === 201 && r.data.id > 0, JSON.stringify(r.data));
const newProjId = r.data.id; const newProjSlug = r.data.slug;
r = await post(`/api/admin/projects/${newProjId}/milestones`, { title: 'Foundation complete', due_date: '2026-09-01', status: 'pending' }, adminToken);
check('admin milestone create 201', r.status === 201 && r.data.id > 0);
const milestoneId = r.data.id;
r = await req(`/api/admin/milestones/${milestoneId}`, { method: 'PATCH', body: JSON.stringify({ status: 'completed', sync_progress: true }) }, adminToken);
check('admin milestone complete + progress sync', r.status === 200);
r = await req(`/api/projects/${newProjSlug}`);
check('created project public with milestone + progress 100', r.status === 200 && r.data.data.milestones.length === 1 && r.data.data.progress === 100, JSON.stringify({ p: r.data.data?.progress }));
r = await req(`/api/admin/projects/${newProjId}`, { method: 'PUT', body: JSON.stringify({ title: `API Test Tower ${uniq} Updated`, category: 'commercial', city: 'Islamabad', status: 'completed', progress: 100 }) }, adminToken);
check('admin project update', r.status === 200);
r = await req(`/api/admin/projects/${newProjId}`, { method: 'DELETE' }, adminToken);
check('admin project delete', r.status === 200);
r = await req(`/api/projects/${newProjSlug}`);
check('deleted project 404', r.status === 404);

// admin services / testimonials / users / messages / stats
r = await post('/api/admin/services', { title: `API Test Service ${uniq}`, short_description: 'x', description: 'y', price_from: 1000, price_unit: 'per sq ft', features: ['A', 'B'] }, adminToken);
check('admin service create', r.status === 201);
const svcId = r.data.id;
r = await req(`/api/admin/services/${svcId}`, { method: 'DELETE' }, adminToken);
check('admin service delete', r.status === 200);
r = await post('/api/admin/testimonials', { name: 'API Client', role: 'Owner', quote: 'Excellent automated test testimonial quote.', rating: 5 }, adminToken);
check('admin testimonial create', r.status === 201);
const tId = r.data.id;
r = await req(`/api/admin/testimonials/${tId}`, { method: 'DELETE' }, adminToken);
check('admin testimonial delete', r.status === 200);
r = await req('/api/admin/users?search=demo@ironforge', {}, adminToken);
check('admin user search', r.status === 200 && r.data.data.length >= 1);
r = await req('/api/admin/stats', {}, adminToken);
check('admin stats', r.status === 200 && r.data.stats.projects >= 8 && r.data.stats.quotes >= 6);
r = await req('/api/admin/messages?status=new', {}, adminToken);
check('admin messages filter', r.status === 200 && Array.isArray(r.data.data));
r = await req('/api/unknown-route');
check('unknown route 404 json', r.status === 404);

console.log(results.join('\n'));
console.log(`\n${passed} passed, ${failed} failed, ${passed + failed} total`);
process.exit(failed ? 1 : 0);
