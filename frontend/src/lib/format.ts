export const FALLBACK_IMG='https://images.unsplash.com/photo-1541888946425-d81bb19240f5?auto=format&fit=crop&w=1400&q=80';
export function formatMoney(n?:number|null){if(!n)return '—';if(n>=10000000)return `Rs ${(n/10000000).toFixed(2).replace(/\.00$/,'')} Crore`;if(n>=100000)return `Rs ${(n/100000).toFixed(1).replace(/\.0$/,'')} Lakh`;return `Rs ${n.toLocaleString()}`;}
export const titleCase=(s:string)=>s.replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
export const fmtDate=(s?:string|null)=>s?new Date(s.replace(' ','T')).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):'—';
export const CATEGORIES=['residential','commercial','industrial','renovation','infrastructure','interior'];
export const PROJECT_STATUSES=['planning','ongoing','completed','on_hold'];
export const QUOTE_STATUSES=['new','reviewed','quoted','accepted','rejected'];
