export type Role='admin'|'customer';
export interface User{id:number;name:string;email:string;role:Role;phone?:string|null;company?:string|null;is_active?:number;created_at?:string;projects?:number;quotes?:number}
export interface Service{id:number;slug:string;title:string;short_description:string;description:string;icon:string;image_url:string;price_from:number;price_unit:string;features:string[];sort_order:number;is_active:boolean;projects?:Project[]}
export interface Milestone{id:number;project_id:number;title:string;description:string;due_date?:string|null;status:string;sort_order:number;completed_at?:string|null}
export interface Project{id:number;slug:string;title:string;description:string;category:string;status:string;client_name:string;location:string;city:string;budget:number;area_sqft:number;progress:number;start_date?:string|null;end_date?:string|null;featured:boolean;service_id?:number|null;service_title?:string;service_slug?:string;owner_id?:number|null;owner_name?:string;owner_email?:string;images:{url:string;alt:string}[];before_image?:string|null;after_image?:string|null;milestones?:Milestone[];related?:Project[];created_at:string}
export interface TeamMember{id:number;name:string;role:string;bio:string;photo_url:string;email?:string;phone?:string;sort_order:number;is_active:number}
export interface Testimonial{id:number;name:string;role:string;company:string;quote:string;rating:number;avatar_url:string;project_id?:number|null;project_title?:string;project_slug?:string;is_published:number;created_at:string}
export interface QuoteRequest{id:number;user_id?:number|null;service_id?:number|null;service_title?:string;service_slug?:string;name:string;email:string;phone?:string;project_type:string;location:string;budget_min?:number|null;budget_max?:number|null;area_sqft?:number|null;timeline:string;message:string;status:string;quoted_amount?:number|null;admin_notes:string;created_at:string}
export interface ContactMessage{id:number;user_id?:number|null;name:string;email:string;subject:string;message:string;status:string;admin_reply:string;created_at:string}
export interface Paged<T>{data:T[];page:number;limit:number;total:number;pages:number}
const BASE=(import.meta.env.VITE_API_URL as string|undefined)||'';
export const getToken=()=>localStorage.getItem('ironforge_token');
export const setToken=(t:string|null)=>(t?localStorage.setItem('ironforge_token',t):localStorage.removeItem('ironforge_token'));
export class ApiError extends Error{status:number;constructor(m:string,s:number){super(m);this.status=s;}}
export async function api<T>(path:string,options:RequestInit={}):Promise<T>{
  const token=getToken(); let res:Response;
  try{res=await fetch(`${BASE}${path}`,{...options,headers:{'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{}),...(options.headers||{})}});}
  catch{throw new ApiError('Cannot reach the server. Is the API running?',0);}
  const data=await res.json().catch(()=>({}));
  if(!res.ok) throw new ApiError((data as any).error||`Request failed (${res.status})`,res.status);
  return data as T;
}
export const qs=(p:Record<string,string|number|undefined>)=>{const u=new URLSearchParams();Object.entries(p).forEach(([k,v])=>{if(v!==undefined&&v!=='')u.set(k,String(v));});const s=u.toString();return s?`?${s}`:'';};
