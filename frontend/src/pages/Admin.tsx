import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Building2, Wrench, FileText, Users, Star, UserCog, MessageSquare, Menu, X, Plus, Pencil, Trash2, Search, LogOut, ExternalLink, Flag } from 'lucide-react';
import { api, qs, type Project, type Service, type QuoteRequest, type Testimonial, type TeamMember, type ContactMessage, type User, type Paged } from '../lib/api';
import { StatusBadge, Pagination, ErrorState, ProgressBar } from '../components/ui';
import { Logo } from '../components/layout';
import { useApp } from '../context/AppContext';
import { formatMoney, fmtDate, titleCase, CATEGORIES, PROJECT_STATUSES, QUOTE_STATUSES } from '../lib/format';

type Section = 'overview' | 'projects' | 'services' | 'quotes' | 'users' | 'testimonials' | 'team' | 'messages';
const NAV: [Section, string, any][] = [
  ['overview', 'Overview', LayoutDashboard], ['projects', 'Projects', Building2], ['services', 'Services', Wrench],
  ['quotes', 'Quote Requests', FileText], ['users', 'Customers & Users', Users], ['testimonials', 'Testimonials', Star],
  ['team', 'Team Members', UserCog], ['messages', 'Messages', MessageSquare],
];

export default function AdminPage() {
  const { user, logout } = useApp();
  const navigate = useNavigate();
  const [section, setSection] = useState<Section>('overview');
  const [open, setOpen] = useState(false);
  const go = (s: Section) => { setSection(s); setOpen(false); };
  return (
    <div className="flex min-h-screen bg-concrete">
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-coal text-white transition-transform lg:static lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center justify-between px-5 py-5"><Logo light />
          <button className="lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X className="h-6 w-6" /></button></div>
        <div className="h-1 hazard" />
        <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Admin">
          {NAV.map(([id, label, Icon]) => (
            <button key={id} onClick={() => go(id)} aria-current={section === id ? 'page' : undefined}
              className={`flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-bold uppercase tracking-wide transition ${section === id ? 'bg-safety text-white' : 'text-white/70 hover:bg-coal2 hover:text-white'}`}>
              <Icon className="h-5 w-5" /> {label}
            </button>
          ))}
        </nav>
        <div className="border-t border-white/10 p-4 text-sm">
          <p className="font-bold">{user?.name}</p><p className="truncate text-white/55">{user?.email}</p>
          <div className="mt-3 flex gap-2">
            <Link to="/" className="btn-ghost-light flex-1 px-3 py-2 text-xs"><ExternalLink className="h-3.5 w-3.5" /> Website</Link>
            <button className="btn-ghost-light flex-1 px-3 py-2 text-xs" onClick={() => { logout(); navigate('/'); }}><LogOut className="h-3.5 w-3.5" /> Log out</button>
          </div>
        </div>
      </aside>
      {open && <button className="fixed inset-0 z-40 bg-black/50 lg:hidden" aria-label="Close menu" onClick={() => setOpen(false)} />}
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-coal/10 bg-white px-4 py-3.5 sm:px-6">
          <button className="border-2 border-coal/20 p-2 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu className="h-5 w-5" /></button>
          <h1 className="font-display text-3xl font-bold uppercase tracking-wide">{NAV.find((n) => n[0] === section)?.[1]}</h1>
          <span className="badge ml-auto bg-coal text-white">Admin</span>
        </header>
        <main className="mx-auto max-w-7xl p-4 sm:p-6">
          {section === 'overview' && <Overview go={go} />}
          {section === 'projects' && <ProjectsAdmin />}
          {section === 'services' && <ServicesAdmin />}
          {section === 'quotes' && <QuotesAdmin />}
          {section === 'users' && <UsersAdmin />}
          {section === 'testimonials' && <TestimonialsAdmin />}
          {section === 'team' && <TeamAdmin />}
          {section === 'messages' && <MessagesAdmin />}
        </main>
      </div>
    </div>
  );
}

/* shared bits */
function Toolbar({ search, setSearch, children, onAdd, addLabel }: { search: string; setSearch: (s: string) => void; children?: ReactNode; onAdd?: () => void; addLabel?: string }) {
  return (
    <div className="card mb-5 flex flex-wrap items-center gap-3 p-4">
      <label className="relative min-w-52 flex-1">
        <span className="sr-only">Search</span><Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-coal/40" />
        <input className="input pl-11" placeholder="Search…" value={search} onChange={(e) => setSearch(e.target.value)} />
      </label>
      {children}
      {onAdd && <button className="btn-primary" onClick={onAdd}><Plus className="h-4 w-4" /> {addLabel || 'Add new'}</button>}
    </div>
  );
}
function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-[90] flex items-start justify-center overflow-y-auto bg-black/60 p-3 sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <div className="card my-4 w-full max-w-3xl p-6 sm:p-8">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className="font-display text-3xl font-bold uppercase tracking-wide">{title}</h2>
          <button className="border-2 border-coal/20 p-2" onClick={onClose} aria-label="Close"><X className="h-5 w-5" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}
function Field({ label, children }: { label: string; children: ReactNode }) {
  return <div><label className="label">{label}</label>{children}</div>;
}
function usePaged<T>(path: string, extra: Record<string, string> = {}) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paged<T> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const extraKey = JSON.stringify(extra);
  const load = useCallback(() => {
    setLoading(true);
    api<Paged<T>>(`${path}${qs({ search, page, limit: 10, ...JSON.parse(extraKey) })}`)
      .then(setData).catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, [path, search, page, extraKey]);
  useEffect(() => { const t = setTimeout(load, search ? 300 : 0); return () => clearTimeout(t); }, [load, search]);
  return { search, setSearch: (s: string) => { setSearch(s); setPage(1); }, page, setPage, data, loading, error, load };
}
function TableWrap({ loading, error, load, empty, children }: any) {
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (loading) return <div className="space-y-3">{[1, 2, 3, 4].map((i) => <div key={i} className="skeleton h-16" />)}</div>;
  if (empty) return <div className="card p-10 text-center text-coal/60">Nothing found.</div>;
  return <div className="card overflow-x-auto"><table className="w-full min-w-[720px] divide-y divide-coal/10">{children}</table></div>;
}
const confirmDelete = (what: string) => window.confirm(`Delete this ${what}? This cannot be undone.`);

/* overview */
function Overview({ go }: { go: (s: Section) => void }) {
  const [d, setD] = useState<any>(null);
  const [error, setError] = useState('');
  const load = () => api<any>('/api/admin/stats').then(setD).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!d) return <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{[1, 2, 3, 4].map((i) => <div key={i} className="skeleton h-32" />)}</div>;
  const s = d.stats;
  const cards: [string, any, Section][] = [
    ['Projects', s.projects, 'projects'], ['Ongoing builds', s.ongoing, 'projects'], ['Completed', s.completed, 'projects'],
    ['Quote requests', s.quotes, 'quotes'], ['New quotes', s.new_quotes, 'quotes'], ['Customers', s.customers, 'users'],
    ['New messages', s.new_messages, 'messages'], ['Services', s.services, 'services'],
  ];
  return (<>
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map(([label, v, sec]) => (
        <button key={label} onClick={() => go(sec)} className="card p-6 text-left transition hover:-translate-y-0.5">
          <p className="font-display text-5xl font-bold text-safetydark">{v}</p>
          <p className="mt-1 text-xs font-bold uppercase tracking-widest text-coal/55">{label}</p>
        </button>
      ))}
    </div>
    <div className="mt-6 grid gap-6 lg:grid-cols-3">
      <div className="card p-6">
        <h3 className="font-display text-2xl font-semibold uppercase tracking-wide">Money</h3>
        <p className="mt-4 text-sm text-coal/60">Total project budget</p><p className="font-display text-3xl font-bold">{formatMoney(s.total_budget)}</p>
        <p className="mt-4 text-sm text-coal/60">Quoted / accepted value</p><p className="font-display text-3xl font-bold text-safetydark">{formatMoney(s.quoted_value)}</p>
        <h4 className="mb-2 mt-6 text-xs font-extrabold uppercase tracking-widest text-coal/55">Quotes by status</h4>
        {(d.quotes_by_status || []).map((r: any) => <p key={r.status} className="flex items-center justify-between border-b border-coal/10 py-2 text-sm last:border-0"><StatusBadge status={r.status} /><strong>{r.n}</strong></p>)}
      </div>
      <div className="card p-6">
        <h3 className="font-display text-2xl font-semibold uppercase tracking-wide">Projects by category</h3>
        {(d.by_category || []).map((r: any) => (
          <div key={r.category} className="mt-4">
            <div className="flex justify-between text-sm font-semibold"><span>{titleCase(r.category)}</span><span>{r.n}</span></div>
            <div className="mt-1 h-2 bg-coal/10"><div className="h-full bg-safety" style={{ width: `${s.projects ? (r.n / s.projects) * 100 : 0}%` }} /></div>
          </div>
        ))}
      </div>
      <div className="card p-6">
        <h3 className="font-display text-2xl font-semibold uppercase tracking-wide">Recent activity</h3>
        <ul className="mt-3 divide-y divide-coal/10">
          {(d.recent || []).map((a: any) => <li key={a.id} className="py-2.5 text-sm"><strong>{a.action}</strong> <span className="text-coal/55">{a.entity} #{a.entity_id ?? ''} · {a.user_name || 'guest'} · {fmtDate(a.created_at)}</span></li>)}
          {!d.recent?.length && <li className="py-3 text-sm text-coal/55">No activity yet.</li>}
        </ul>
      </div>
    </div>
  </>);
}

/* projects */
const blankProject = { title: '', description: '', category: 'residential', status: 'planning', client_name: '', location: '', city: '', budget: '', area_sqft: '', progress: '0', start_date: '', end_date: '', featured: false, service_id: '', owner_id: '', images: '', before_image: '', after_image: '' };
function ProjectsAdmin() {
  const { toast } = useApp();
  const [status, setStatus] = useState('');
  const h = usePaged<Project>('/api/admin/projects', status ? { status } : {});
  const [form, setForm] = useState<any>(null);
  const [milestoneFor, setMilestoneFor] = useState<Project | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [customers, setCustomers] = useState<User[]>([]);
  useEffect(() => {
    api<{ data: Service[] }>('/api/services').then((r) => setServices(r.data)).catch(() => {});
    api<Paged<User>>('/api/admin/users?limit=50&role=customer').then((r) => setCustomers(r.data)).catch(() => {});
  }, []);
  const edit = (p: Project) => setForm({
    id: p.id, title: p.title, description: p.description, category: p.category, status: p.status, client_name: p.client_name,
    location: p.location, city: p.city, budget: p.budget, area_sqft: p.area_sqft, progress: p.progress,
    start_date: p.start_date || '', end_date: p.end_date || '', featured: p.featured, service_id: p.service_id || '', owner_id: p.owner_id || '',
    images: p.images.map((i) => i.url).join('\n'), before_image: p.before_image || '', after_image: p.after_image || '',
  });
  const save = async () => {
    if (!form.title || form.title.trim().length < 5) return toast('Title must be at least 5 characters.', 'error');
    if (!form.city) return toast('City is required.', 'error');
    const payload = { ...form, budget: +form.budget || 0, area_sqft: +form.area_sqft || 0, progress: +form.progress || 0,
      service_id: form.service_id ? +form.service_id : null, owner_id: form.owner_id ? +form.owner_id : null,
      images: form.images.split('\n').map((s: string) => s.trim()).filter(Boolean) };
    try {
      const r = form.id
        ? await api<any>(`/api/admin/projects/${form.id}`, { method: 'PUT', body: JSON.stringify(payload) })
        : await api<any>('/api/admin/projects', { method: 'POST', body: JSON.stringify(payload) });
      toast(r.message); setForm(null); h.load();
    } catch (e: any) { toast(e.message, 'error'); }
  };
  const del = async (p: Project) => { if (!confirmDelete('project')) return; try { const r = await api<any>(`/api/admin/projects/${p.id}`, { method: 'DELETE' }); toast(r.message); h.load(); } catch (e: any) { toast(e.message, 'error'); } };
  const set = (k: string, v: any) => setForm((f: any) => ({ ...f, [k]: v }));
  return (<>
    <Toolbar search={h.search} setSearch={h.setSearch} onAdd={() => setForm({ ...blankProject })} addLabel="New project">
      <select className="input w-44" aria-label="Status filter" value={status} onChange={(e) => setStatus(e.target.value)}>
        <option value="">All statuses</option>{PROJECT_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
      </select>
    </Toolbar>
    <TableWrap loading={h.loading} error={h.error} load={h.load} empty={!h.data?.data.length}>
      <thead><tr className="bg-concrete"><th className="th">Project</th><th className="th">Category / Status</th><th className="th">Client</th><th className="th">Budget</th><th className="th w-44">Progress</th><th className="th">Actions</th></tr></thead>
      <tbody className="divide-y divide-coal/10">
        {h.data?.data.map((p) => (
          <tr key={p.id} className="hover:bg-concrete/60">
            <td className="td"><div className="flex items-center gap-3"><img src={p.images[0]?.url} alt="" className="h-12 w-16 shrink-0 object-cover" /><div><Link className="font-bold hover:text-safetydark" to={`/projects/${p.slug}`}>{p.title}</Link><p className="text-xs text-coal/55">{p.location}, {p.city}</p></div></div></td>
            <td className="td"><span className="badge bg-coal text-white">{titleCase(p.category)}</span> <StatusBadge status={p.status} /></td>
            <td className="td">{p.client_name || '—'}{p.owner_name && <p className="text-xs text-coal/55">Account: {p.owner_name}</p>}</td>
            <td className="td font-semibold">{formatMoney(p.budget)}</td>
            <td className="td"><ProgressBar value={p.progress} /></td>
            <td className="td"><div className="flex gap-1.5">
              <button className="btn-ghost px-2.5 py-2" title="Milestones" aria-label={`Milestones for ${p.title}`} onClick={() => setMilestoneFor(p)}><Flag className="h-4 w-4" /></button>
              <button className="btn-ghost px-2.5 py-2" title="Edit" aria-label={`Edit ${p.title}`} onClick={() => edit(p)}><Pencil className="h-4 w-4" /></button>
              <button className="btn-ghost px-2.5 py-2 text-red-700" title="Delete" aria-label={`Delete ${p.title}`} onClick={() => del(p)}><Trash2 className="h-4 w-4" /></button>
            </div></td>
          </tr>
        ))}
      </tbody>
    </TableWrap>
    {h.data && <Pagination page={h.data.page} pages={h.data.pages} onPage={h.setPage} />}
    {form && (
      <Modal title={form.id ? 'Edit project' : 'New project'} onClose={() => setForm(null)}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><Field label="Title *"><input className="input" value={form.title} onChange={(e) => set('title', e.target.value)} /></Field></div>
          <Field label="Category"><select className="input" value={form.category} onChange={(e) => set('category', e.target.value)}>{CATEGORIES.map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}</select></Field>
          <Field label="Status"><select className="input" value={form.status} onChange={(e) => set('status', e.target.value)}>{PROJECT_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}</select></Field>
          <Field label="Client name"><input className="input" value={form.client_name} onChange={(e) => set('client_name', e.target.value)} /></Field>
          <Field label="Linked customer account"><select className="input" value={form.owner_id} onChange={(e) => set('owner_id', e.target.value)}><option value="">None</option>{customers.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.email})</option>)}</select></Field>
          <Field label="Location"><input className="input" value={form.location} onChange={(e) => set('location', e.target.value)} /></Field>
          <Field label="City *"><input className="input" value={form.city} onChange={(e) => set('city', e.target.value)} /></Field>
          <Field label="Budget (Rs)"><input type="number" min={0} className="input" value={form.budget} onChange={(e) => set('budget', e.target.value)} /></Field>
          <Field label="Area (sq ft)"><input type="number" min={0} className="input" value={form.area_sqft} onChange={(e) => set('area_sqft', e.target.value)} /></Field>
          <Field label="Progress % (0-100)"><input type="number" min={0} max={100} className="input" value={form.progress} onChange={(e) => set('progress', e.target.value)} /></Field>
          <Field label="Service"><select className="input" value={form.service_id} onChange={(e) => set('service_id', e.target.value)}><option value="">None</option>{services.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}</select></Field>
          <Field label="Start date"><input type="date" className="input" value={form.start_date} onChange={(e) => set('start_date', e.target.value)} /></Field>
          <Field label="End date"><input type="date" className="input" value={form.end_date} onChange={(e) => set('end_date', e.target.value)} /></Field>
          <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" className="h-5 w-5 accent-orange-500" checked={!!form.featured} onChange={(e) => set('featured', e.target.checked)} /> Featured on homepage</label>
          <div className="sm:col-span-2"><Field label="Description"><textarea rows={4} className="input" value={form.description} onChange={(e) => set('description', e.target.value)} /></Field></div>
          <div className="sm:col-span-2"><Field label="Gallery image URLs (one per line)"><textarea rows={3} className="input" value={form.images} onChange={(e) => set('images', e.target.value)} placeholder="https://…" /></Field></div>
          <Field label="Before image URL"><input className="input" value={form.before_image} onChange={(e) => set('before_image', e.target.value)} placeholder="https://…" /></Field>
          <Field label="After image URL"><input className="input" value={form.after_image} onChange={(e) => set('after_image', e.target.value)} placeholder="https://…" /></Field>
        </div>
        <div className="mt-6 flex gap-3"><button className="btn-primary px-8" onClick={save}>{form.id ? 'Save changes' : 'Create project'}</button><button className="btn-ghost" onClick={() => setForm(null)}>Cancel</button></div>
      </Modal>
    )}
    {milestoneFor && <MilestonesModal project={milestoneFor} onClose={() => { setMilestoneFor(null); h.load(); }} />}
  </>);
}
function MilestonesModal({ project, onClose }: { project: Project; onClose: () => void }) {
  const { toast } = useApp();
  const [items, setItems] = useState<any[]>(project.milestones || []);
  const [title, setTitle] = useState('');
  const [due, setDue] = useState('');
  const refresh = async () => {
    try { const r = await api<{ data: Project }>(`/api/projects/${project.slug}`); setItems(r.data.milestones || []); } catch {}
  };
  useEffect(() => { refresh(); }, []);
  const add = async () => {
    if (title.trim().length < 3) return toast('Milestone title is too short.', 'error');
    try { const r = await api<any>(`/api/admin/projects/${project.id}/milestones`, { method: 'POST', body: JSON.stringify({ title, due_date: due || null }) }); toast(r.message); setTitle(''); setDue(''); refresh(); }
    catch (e: any) { toast(e.message, 'error'); }
  };
  const setStatus = async (m: any, status: string) => {
    try { await api(`/api/admin/milestones/${m.id}`, { method: 'PATCH', body: JSON.stringify({ status, sync_progress: true }) }); toast('Milestone updated; project progress synced.'); refresh(); }
    catch (e: any) { toast(e.message, 'error'); }
  };
  const del = async (m: any) => { if (!confirmDelete('milestone')) return; try { await api(`/api/admin/milestones/${m.id}`, { method: 'DELETE' }); toast('Milestone deleted.'); refresh(); } catch (e: any) { toast(e.message, 'error'); } };
  return (
    <Modal title={`Milestones — ${project.title}`} onClose={onClose}>
      <ul className="divide-y divide-coal/10">
        {items.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center gap-3 py-3">
            <div className="min-w-40 flex-1"><strong className="text-sm">{m.title}</strong><p className="text-xs text-coal/55">{m.due_date ? `Due ${fmtDate(m.due_date)}` : ''}</p></div>
            <select className="input w-40 py-2" aria-label={`Status for ${m.title}`} value={m.status} onChange={(e) => setStatus(m, e.target.value)}>
              <option value="pending">Pending</option><option value="in_progress">In progress</option><option value="completed">Completed</option>
            </select>
            <button className="btn-ghost px-2.5 py-2 text-red-700" aria-label={`Delete ${m.title}`} onClick={() => del(m)}><Trash2 className="h-4 w-4" /></button>
          </li>
        ))}
        {!items.length && <li className="py-4 text-sm text-coal/60">No milestones yet — add the first one below.</li>}
      </ul>
      <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_170px_auto]">
        <input className="input" placeholder="New milestone title" value={title} onChange={(e) => setTitle(e.target.value)} />
        <input type="date" className="input" aria-label="Due date" value={due} onChange={(e) => setDue(e.target.value)} />
        <button className="btn-primary" onClick={add}><Plus className="h-4 w-4" /> Add</button>
      </div>
      <p className="mt-3 text-xs text-coal/55">Changing a milestone status also syncs the project progress percentage.</p>
    </Modal>
  );
}

/* services */
function ServicesAdmin() {
  const { toast } = useApp();
  const h = usePaged<Service>('/api/admin/services');
  const [form, setForm] = useState<any>(null);
  const set = (k: string, v: any) => setForm((f: any) => ({ ...f, [k]: v }));
  const save = async () => {
    if (!form.title || form.title.trim().length < 3) return toast('Title is required.', 'error');
    const payload = { ...form, price_from: +form.price_from || 0, sort_order: +form.sort_order || 0, features: form.features.split('\n').map((s: string) => s.trim()).filter(Boolean) };
    try {
      const r = form.id ? await api<any>(`/api/admin/services/${form.id}`, { method: 'PUT', body: JSON.stringify(payload) })
        : await api<any>('/api/admin/services', { method: 'POST', body: JSON.stringify(payload) });
      toast(r.message); setForm(null); h.load();
    } catch (e: any) { toast(e.message, 'error'); }
  };
  const del = async (s: Service) => { if (!confirmDelete('service')) return; try { const r = await api<any>(`/api/admin/services/${s.id}`, { method: 'DELETE' }); toast(r.message); h.load(); } catch (e: any) { toast(e.message, 'error'); } };
  return (<>
    <Toolbar search={h.search} setSearch={h.setSearch} onAdd={() => setForm({ title: '', short_description: '', description: '', icon: 'HardHat', image_url: '', price_from: '', price_unit: 'per sq ft', features: '', sort_order: 0, is_active: true })} addLabel="New service" />
    <TableWrap loading={h.loading} error={h.error} load={h.load} empty={!h.data?.data.length}>
      <thead><tr className="bg-concrete"><th className="th">Service</th><th className="th">Price from</th><th className="th">Status</th><th className="th">Actions</th></tr></thead>
      <tbody className="divide-y divide-coal/10">{h.data?.data.map((s) => (
        <tr key={s.id} className="hover:bg-concrete/60">
          <td className="td"><div className="flex items-center gap-3"><img src={s.image_url} alt="" className="h-12 w-16 shrink-0 object-cover" /><div><Link className="font-bold hover:text-safetydark" to={`/services/${s.slug}`}>{s.title}</Link><p className="line-clamp-1 max-w-md text-xs text-coal/55">{s.short_description}</p></div></div></td>
          <td className="td font-semibold">{formatMoney(s.price_from)} <span className="font-normal text-coal/55">{s.price_unit}</span></td>
          <td className="td">{s.is_active ? <span className="badge bg-emerald-100 text-emerald-800">Active</span> : <span className="badge bg-stone-200 text-stone-700">Hidden</span>}</td>
          <td className="td"><div className="flex gap-1.5">
            <button className="btn-ghost px-2.5 py-2" aria-label={`Edit ${s.title}`} onClick={() => setForm({ ...s, features: s.features.join('\n') })}><Pencil className="h-4 w-4" /></button>
            <button className="btn-ghost px-2.5 py-2 text-red-700" aria-label={`Delete ${s.title}`} onClick={() => del(s)}><Trash2 className="h-4 w-4" /></button>
          </div></td>
        </tr>))}
      </tbody>
    </TableWrap>
    {h.data && <Pagination page={h.data.page} pages={h.data.pages} onPage={h.setPage} />}
    {form && (
      <Modal title={form.id ? 'Edit service' : 'New service'} onClose={() => setForm(null)}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><Field label="Title *"><input className="input" value={form.title} onChange={(e) => set('title', e.target.value)} /></Field></div>
          <div className="sm:col-span-2"><Field label="Short description"><input className="input" value={form.short_description} onChange={(e) => set('short_description', e.target.value)} /></Field></div>
          <div className="sm:col-span-2"><Field label="Full description"><textarea rows={4} className="input" value={form.description} onChange={(e) => set('description', e.target.value)} /></Field></div>
          <Field label="Icon name"><select className="input" value={form.icon} onChange={(e) => set('icon', e.target.value)}>{['Home', 'Building2', 'Hammer', 'Factory', 'PaintRoller', 'Route', 'ClipboardCheck', 'ShieldCheck', 'HardHat'].map((i) => <option key={i}>{i}</option>)}</select></Field>
          <Field label="Image URL"><input className="input" value={form.image_url} onChange={(e) => set('image_url', e.target.value)} placeholder="https://…" /></Field>
          <Field label="Price from (Rs)"><input type="number" min={0} className="input" value={form.price_from} onChange={(e) => set('price_from', e.target.value)} /></Field>
          <Field label="Price unit"><input className="input" value={form.price_unit} onChange={(e) => set('price_unit', e.target.value)} /></Field>
          <Field label="Sort order"><input type="number" className="input" value={form.sort_order} onChange={(e) => set('sort_order', e.target.value)} /></Field>
          <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" className="h-5 w-5 accent-orange-500" checked={!!form.is_active} onChange={(e) => set('is_active', e.target.checked)} /> Visible on website</label>
          <div className="sm:col-span-2"><Field label="Included features (one per line)"><textarea rows={4} className="input" value={form.features} onChange={(e) => set('features', e.target.value)} /></Field></div>
        </div>
        <div className="mt-6 flex gap-3"><button className="btn-primary px-8" onClick={save}>{form.id ? 'Save changes' : 'Create service'}</button><button className="btn-ghost" onClick={() => setForm(null)}>Cancel</button></div>
      </Modal>
    )}
  </>);
}

/* quotes */
function QuotesAdmin() {
  const { toast } = useApp();
  const [status, setStatus] = useState('');
  const h = usePaged<QuoteRequest>('/api/admin/quotes', status ? { status } : {});
  const [edit, setEdit] = useState<any>(null);
  const save = async () => {
    try {
      const r = await api<any>(`/api/admin/quotes/${edit.id}`, { method: 'PATCH', body: JSON.stringify({ status: edit.status, quoted_amount: edit.quoted_amount ? +edit.quoted_amount : undefined, admin_notes: edit.admin_notes }) });
      toast(r.message); setEdit(null); h.load();
    } catch (e: any) { toast(e.message, 'error'); }
  };
  const del = async (q: QuoteRequest) => { if (!confirmDelete('quote request')) return; try { const r = await api<any>(`/api/admin/quotes/${q.id}`, { method: 'DELETE' }); toast(r.message); h.load(); } catch (e: any) { toast(e.message, 'error'); } };
  return (<>
    <Toolbar search={h.search} setSearch={h.setSearch}>
      <select className="input w-44" aria-label="Status filter" value={status} onChange={(e) => setStatus(e.target.value)}>
        <option value="">All statuses</option>{QUOTE_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
      </select>
    </Toolbar>
    <TableWrap loading={h.loading} error={h.error} load={h.load} empty={!h.data?.data.length}>
      <thead><tr className="bg-concrete"><th className="th">Request</th><th className="th">Project</th><th className="th">Budget</th><th className="th">Status / Quoted</th><th className="th">Actions</th></tr></thead>
      <tbody className="divide-y divide-coal/10">{h.data?.data.map((q) => (
        <tr key={q.id} className="hover:bg-concrete/60">
          <td className="td"><strong>#{q.id} {q.name}</strong><p className="text-xs text-coal/55">{q.email}{q.phone ? ` · ${q.phone}` : ''}<br />{fmtDate(q.created_at)}</p></td>
          <td className="td">{q.service_title || titleCase(q.project_type)}<p className="text-xs text-coal/55">{q.location}{q.area_sqft ? ` · ${q.area_sqft.toLocaleString()} sq ft` : ''}</p></td>
          <td className="td">{formatMoney(q.budget_min)} – {formatMoney(q.budget_max)}</td>
          <td className="td"><StatusBadge status={q.status} />{q.quoted_amount ? <p className="mt-1 font-display text-xl font-bold text-safetydark">{formatMoney(q.quoted_amount)}</p> : null}</td>
          <td className="td"><div className="flex gap-1.5">
            <button className="btn-ghost px-3 py-2 text-xs" onClick={() => setEdit({ ...q, quoted_amount: q.quoted_amount || '' })}>Review / Quote</button>
            <button className="btn-ghost px-2.5 py-2 text-red-700" aria-label="Delete quote" onClick={() => del(q)}><Trash2 className="h-4 w-4" /></button>
          </div></td>
        </tr>))}
      </tbody>
    </TableWrap>
    {h.data && <Pagination page={h.data.page} pages={h.data.pages} onPage={h.setPage} />}
    {edit && (
      <Modal title={`Quote request #${edit.id}`} onClose={() => setEdit(null)}>
        <div className="grid gap-3 text-sm sm:grid-cols-2">
          <p><strong>Customer:</strong> {edit.name} ({edit.email})</p>
          <p><strong>Service:</strong> {edit.service_title || titleCase(edit.project_type)}</p>
          <p><strong>Location:</strong> {edit.location}</p>
          <p><strong>Timeline:</strong> {edit.timeline || '—'}</p>
          <p><strong>Budget:</strong> {formatMoney(edit.budget_min)} – {formatMoney(edit.budget_max)}</p>
          <p><strong>Area:</strong> {edit.area_sqft ? `${edit.area_sqft.toLocaleString()} sq ft` : '—'}</p>
        </div>
        <p className="mt-4 border-l-4 border-safety bg-concrete px-4 py-3 text-sm">{edit.message}</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label="Workflow status"><select className="input" value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}>{QUOTE_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}</select></Field>
          <Field label="Quoted amount (Rs)"><input type="number" min={0} className="input" value={edit.quoted_amount} onChange={(e) => setEdit({ ...edit, quoted_amount: e.target.value })} placeholder="Required when status = Quoted" /></Field>
          <div className="sm:col-span-2"><Field label="Admin notes (visible to customer)"><textarea rows={3} className="input" value={edit.admin_notes} onChange={(e) => setEdit({ ...edit, admin_notes: e.target.value })} /></Field></div>
        </div>
        <div className="mt-6 flex gap-3"><button className="btn-primary px-8" onClick={save}>Save workflow</button><button className="btn-ghost" onClick={() => setEdit(null)}>Cancel</button></div>
      </Modal>
    )}
  </>);
}

/* users */
function UsersAdmin() {
  const { toast } = useApp();
  const [role, setRole] = useState('');
  const h = usePaged<User>('/api/admin/users', role ? { role } : {});
  const patch = async (u: User, body: any) => { try { const r = await api<any>(`/api/admin/users/${u.id}`, { method: 'PATCH', body: JSON.stringify(body) }); toast(r.message); h.load(); } catch (e: any) { toast(e.message, 'error'); } };
  const del = async (u: User) => { if (!confirmDelete('user')) return; try { const r = await api<any>(`/api/admin/users/${u.id}`, { method: 'DELETE' }); toast(r.message); h.load(); } catch (e: any) { toast(e.message, 'error'); } };
  return (<>
    <Toolbar search={h.search} setSearch={h.setSearch}>
      <select className="input w-44" aria-label="Role filter" value={role} onChange={(e) => setRole(e.target.value)}>
        <option value="">All roles</option><option value="admin">Admin</option><option value="customer">Customer</option>
      </select>
    </Toolbar>
    <TableWrap loading={h.loading} error={h.error} load={h.load} empty={!h.data?.data.length}>
      <thead><tr className="bg-concrete"><th className="th">User</th><th className="th">Role</th><th className="th">Projects / Quotes</th><th className="th">Status</th><th className="th">Actions</th></tr></thead>
      <tbody className="divide-y divide-coal/10">{h.data?.data.map((u) => (
        <tr key={u.id} className="hover:bg-concrete/60">
          <td className="td"><strong>{u.name}</strong><p className="text-xs text-coal/55">{u.email}{u.company ? ` · ${u.company}` : ''}<br />Joined {fmtDate(u.created_at)}</p></td>
          <td className="td"><select className="input w-36 py-2" aria-label={`Role for ${u.name}`} value={u.role} onChange={(e) => patch(u, { role: e.target.value })}><option value="customer">Customer</option><option value="admin">Admin</option></select></td>
          <td className="td">{u.projects ?? 0} / {u.quotes ?? 0}</td>
          <td className="td">{u.is_active ? <span className="badge bg-emerald-100 text-emerald-800">Active</span> : <span className="badge bg-red-100 text-red-800">Deactivated</span>}</td>
          <td className="td"><div className="flex gap-1.5">
            <button className="btn-ghost px-3 py-2 text-xs" onClick={() => patch(u, { is_active: u.is_active ? 0 : 1 })}>{u.is_active ? 'Deactivate' : 'Activate'}</button>
            <button className="btn-ghost px-2.5 py-2 text-red-700" aria-label={`Delete ${u.name}`} onClick={() => del(u)}><Trash2 className="h-4 w-4" /></button>
          </div></td>
        </tr>))}
      </tbody>
    </TableWrap>
    {h.data && <Pagination page={h.data.page} pages={h.data.pages} onPage={h.setPage} />}
  </>);
}

/* testimonials */
function TestimonialsAdmin() {
  const { toast } = useApp();
  const h = usePaged<Testimonial>('/api/admin/testimonials');
  const [form, setForm] = useState<any>(null);
  const set = (k: string, v: any) => setForm((f: any) => ({ ...f, [k]: v }));
  const save = async () => {
    if (!form.name || !form.quote || form.quote.trim().length < 10) return toast('Name and a quote of 10+ characters are required.', 'error');
    const payload = { ...form, rating: +form.rating || 5, project_id: form.project_id ? +form.project_id : null };
    try {
      const r = form.id ? await api<any>(`/api/admin/testimonials/${form.id}`, { method: 'PUT', body: JSON.stringify(payload) })
        : await api<any>('/api/admin/testimonials', { method: 'POST', body: JSON.stringify(payload) });
      toast(r.message); setForm(null); h.load();
    } catch (e: any) { toast(e.message, 'error'); }
  };
  const del = async (t: Testimonial) => { if (!confirmDelete('testimonial')) return; try { const r = await api<any>(`/api/admin/testimonials/${t.id}`, { method: 'DELETE' }); toast(r.message); h.load(); } catch (e: any) { toast(e.message, 'error'); } };
  return (<>
    <Toolbar search={h.search} setSearch={h.setSearch} onAdd={() => setForm({ name: '', role: '', company: '', quote: '', rating: 5, avatar_url: '', project_id: '', is_published: true })} addLabel="New testimonial" />
    <TableWrap loading={h.loading} error={h.error} load={h.load} empty={!h.data?.data.length}>
      <thead><tr className="bg-concrete"><th className="th">Client</th><th className="th">Quote</th><th className="th">Rating</th><th className="th">Published</th><th className="th">Actions</th></tr></thead>
      <tbody className="divide-y divide-coal/10">{h.data?.data.map((t) => (
        <tr key={t.id} className="hover:bg-concrete/60">
          <td className="td"><strong>{t.name}</strong><p className="text-xs text-coal/55">{t.role}{t.company ? ` · ${t.company}` : ''}</p></td>
          <td className="td max-w-md"><span className="line-clamp-2">{t.quote}</span>{t.project_title && <p className="text-xs text-coal/55">{t.project_title}</p>}</td>
          <td className="td font-bold">{t.rating} / 5</td>
          <td className="td">{t.is_published ? <span className="badge bg-emerald-100 text-emerald-800">Yes</span> : <span className="badge bg-stone-200 text-stone-700">No</span>}</td>
          <td className="td"><div className="flex gap-1.5">
            <button className="btn-ghost px-2.5 py-2" aria-label={`Edit testimonial by ${t.name}`} onClick={() => setForm({ ...t, project_id: t.project_id || '' })}><Pencil className="h-4 w-4" /></button>
            <button className="btn-ghost px-2.5 py-2 text-red-700" aria-label="Delete testimonial" onClick={() => del(t)}><Trash2 className="h-4 w-4" /></button>
          </div></td>
        </tr>))}
      </tbody>
    </TableWrap>
    {h.data && <Pagination page={h.data.page} pages={h.data.pages} onPage={h.setPage} />}
    {form && (
      <Modal title={form.id ? 'Edit testimonial' : 'New testimonial'} onClose={() => setForm(null)}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Client name *"><input className="input" value={form.name} onChange={(e) => set('name', e.target.value)} /></Field>
          <Field label="Role"><input className="input" value={form.role} onChange={(e) => set('role', e.target.value)} /></Field>
          <Field label="Company"><input className="input" value={form.company} onChange={(e) => set('company', e.target.value)} /></Field>
          <Field label="Rating (1-5)"><input type="number" min={1} max={5} className="input" value={form.rating} onChange={(e) => set('rating', e.target.value)} /></Field>
          <Field label="Avatar URL"><input className="input" value={form.avatar_url} onChange={(e) => set('avatar_url', e.target.value)} placeholder="https://…" /></Field>
          <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" className="h-5 w-5 accent-orange-500" checked={!!form.is_published} onChange={(e) => set('is_published', e.target.checked)} /> Published</label>
          <div className="sm:col-span-2"><Field label="Quote *"><textarea rows={4} className="input" value={form.quote} onChange={(e) => set('quote', e.target.value)} /></Field></div>
        </div>
        <div className="mt-6 flex gap-3"><button className="btn-primary px-8" onClick={save}>{form.id ? 'Save changes' : 'Create testimonial'}</button><button className="btn-ghost" onClick={() => setForm(null)}>Cancel</button></div>
      </Modal>
    )}
  </>);
}

/* team */
function TeamAdmin() {
  const { toast } = useApp();
  const [data, setData] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState<any>(null);
  const load = useCallback(() => { setLoading(true); api<{ data: TeamMember[] }>('/api/admin/team').then((r) => setData(r.data)).catch((e) => setError(e.message)).finally(() => setLoading(false)); }, []);
  useEffect(load, [load]);
  const set = (k: string, v: any) => setForm((f: any) => ({ ...f, [k]: v }));
  const save = async () => {
    if (!form.name) return toast('Name is required.', 'error');
    const payload = { ...form, sort_order: +form.sort_order || 0 };
    try {
      const r = form.id ? await api<any>(`/api/admin/team/${form.id}`, { method: 'PUT', body: JSON.stringify(payload) })
        : await api<any>('/api/admin/team', { method: 'POST', body: JSON.stringify(payload) });
      toast(r.message); setForm(null); load();
    } catch (e: any) { toast(e.message, 'error'); }
  };
  const del = async (m: TeamMember) => { if (!confirmDelete('team member')) return; try { const r = await api<any>(`/api/admin/team/${m.id}`, { method: 'DELETE' }); toast(r.message); load(); } catch (e: any) { toast(e.message, 'error'); } };
  return (<>
    <div className="card mb-5 flex items-center justify-between p-4"><p className="text-sm font-semibold text-coal/65">{data.length} team members</p>
      <button className="btn-primary" onClick={() => setForm({ name: '', role: '', bio: '', photo_url: '', email: '', phone: '', sort_order: data.length + 1, is_active: 1 })}><Plus className="h-4 w-4" /> New member</button></div>
    <TableWrap loading={loading} error={error} load={load} empty={!data.length}>
      <thead><tr className="bg-concrete"><th className="th">Member</th><th className="th">Role</th><th className="th">Contact</th><th className="th">Actions</th></tr></thead>
      <tbody className="divide-y divide-coal/10">{data.map((m) => (
        <tr key={m.id} className="hover:bg-concrete/60">
          <td className="td"><div className="flex items-center gap-3"><img src={m.photo_url} alt="" className="h-12 w-12 rounded-full object-cover" /><strong>{m.name}</strong></div></td>
          <td className="td">{m.role}</td><td className="td text-sm">{m.email}<br />{m.phone}</td>
          <td className="td"><div className="flex gap-1.5">
            <button className="btn-ghost px-2.5 py-2" aria-label={`Edit ${m.name}`} onClick={() => setForm({ ...m })}><Pencil className="h-4 w-4" /></button>
            <button className="btn-ghost px-2.5 py-2 text-red-700" aria-label={`Delete ${m.name}`} onClick={() => del(m)}><Trash2 className="h-4 w-4" /></button>
          </div></td>
        </tr>))}
      </tbody>
    </TableWrap>
    {form && (
      <Modal title={form.id ? 'Edit team member' : 'New team member'} onClose={() => setForm(null)}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name *"><input className="input" value={form.name} onChange={(e) => set('name', e.target.value)} /></Field>
          <Field label="Role"><input className="input" value={form.role} onChange={(e) => set('role', e.target.value)} /></Field>
          <Field label="Email"><input className="input" value={form.email || ''} onChange={(e) => set('email', e.target.value)} /></Field>
          <Field label="Phone"><input className="input" value={form.phone || ''} onChange={(e) => set('phone', e.target.value)} /></Field>
          <Field label="Photo URL"><input className="input" value={form.photo_url} onChange={(e) => set('photo_url', e.target.value)} placeholder="https://…" /></Field>
          <Field label="Sort order"><input type="number" className="input" value={form.sort_order} onChange={(e) => set('sort_order', e.target.value)} /></Field>
          <div className="sm:col-span-2"><Field label="Bio"><textarea rows={3} className="input" value={form.bio} onChange={(e) => set('bio', e.target.value)} /></Field></div>
        </div>
        <div className="mt-6 flex gap-3"><button className="btn-primary px-8" onClick={save}>{form.id ? 'Save changes' : 'Add member'}</button><button className="btn-ghost" onClick={() => setForm(null)}>Cancel</button></div>
      </Modal>
    )}
  </>);
}

/* messages */
function MessagesAdmin() {
  const { toast } = useApp();
  const [status, setStatus] = useState('');
  const h = usePaged<ContactMessage>('/api/admin/messages', status ? { status } : {});
  const [edit, setEdit] = useState<any>(null);
  const save = async () => {
    try { const r = await api<any>(`/api/admin/messages/${edit.id}`, { method: 'PATCH', body: JSON.stringify({ status: edit.status, admin_reply: edit.admin_reply }) }); toast(r.message); setEdit(null); h.load(); }
    catch (e: any) { toast(e.message, 'error'); }
  };
  const del = async (m: ContactMessage) => { if (!confirmDelete('message')) return; try { const r = await api<any>(`/api/admin/messages/${m.id}`, { method: 'DELETE' }); toast(r.message); h.load(); } catch (e: any) { toast(e.message, 'error'); } };
  return (<>
    <Toolbar search={h.search} setSearch={h.setSearch}>
      <select className="input w-44" aria-label="Status filter" value={status} onChange={(e) => setStatus(e.target.value)}>
        <option value="">All statuses</option><option value="new">New</option><option value="read">Read</option><option value="replied">Replied</option>
      </select>
    </Toolbar>
    <TableWrap loading={h.loading} error={h.error} load={h.load} empty={!h.data?.data.length}>
      <thead><tr className="bg-concrete"><th className="th">From</th><th className="th">Subject / Message</th><th className="th">Status</th><th className="th">Actions</th></tr></thead>
      <tbody className="divide-y divide-coal/10">{h.data?.data.map((m) => (
        <tr key={m.id} className="hover:bg-concrete/60">
          <td className="td"><strong>{m.name}</strong><p className="text-xs text-coal/55">{m.email}<br />{fmtDate(m.created_at)}</p></td>
          <td className="td max-w-md"><strong>{m.subject}</strong><p className="line-clamp-2 text-sm text-coal/65">{m.message}</p></td>
          <td className="td"><StatusBadge status={m.status} /></td>
          <td className="td"><div className="flex gap-1.5">
            <button className="btn-ghost px-3 py-2 text-xs" onClick={() => setEdit({ ...m })}>Open / Reply</button>
            <button className="btn-ghost px-2.5 py-2 text-red-700" aria-label="Delete message" onClick={() => del(m)}><Trash2 className="h-4 w-4" /></button>
          </div></td>
        </tr>))}
      </tbody>
    </TableWrap>
    {h.data && <Pagination page={h.data.page} pages={h.data.pages} onPage={h.setPage} />}
    {edit && (
      <Modal title={edit.subject} onClose={() => setEdit(null)}>
        <p className="text-sm text-coal/60">From <strong>{edit.name}</strong> ({edit.email}) · {fmtDate(edit.created_at)}</p>
        <p className="mt-4 border-l-4 border-safety bg-concrete px-4 py-3 text-sm">{edit.message}</p>
        <div className="mt-5 grid gap-4">
          <Field label="Status"><select className="input" value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}><option value="new">New</option><option value="read">Read</option><option value="replied">Replied</option></select></Field>
          <Field label="Reply (visible in customer dashboard)"><textarea rows={4} className="input" value={edit.admin_reply} onChange={(e) => setEdit({ ...edit, admin_reply: e.target.value })} /></Field>
        </div>
        <div className="mt-6 flex gap-3"><button className="btn-primary px-8" onClick={save}>Save</button><button className="btn-ghost" onClick={() => setEdit(null)}>Cancel</button></div>
      </Modal>
    )}
  </>);
}
