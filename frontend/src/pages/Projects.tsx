import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Search, MapPin, CalendarDays, User, Ruler, Wallet, ArrowRight, Images } from 'lucide-react';
import { api, qs, type Project, type Paged } from '../lib/api';
import { ProjectCard, SkeletonCards, ErrorState, EmptyState, Pagination, StatusBadge, ProgressBar, MilestoneList, BeforeAfter } from '../components/ui';
import { PageHero } from '../components/layout';
import { titleCase, formatMoney, fmtDate, CATEGORIES, PROJECT_STATUSES, FALLBACK_IMG } from '../lib/format';

export function ProjectsPage() {
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState<Paged<Project> | null>(null);
  const [cities, setCities] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const search = params.get('search') || ''; const category = params.get('category') || '';
  const status = params.get('status') || ''; const city = params.get('city') || '';
  const sort = params.get('sort') || 'newest'; const page = +(params.get('page') || 1);
  const [searchInput, setSearchInput] = useState(search);
  const set = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!('page' in patch)) next.delete('page');
    setParams(next);
  };
  const load = useCallback(() => {
    setLoading(true); setError('');
    api<Paged<Project>>(`/api/projects${qs({ search, category, status, city, sort, page, limit: 9 })}`)
      .then(setData).catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, [search, category, status, city, sort, page]);
  useEffect(load, [load]);
  useEffect(() => { api<{ cities: { city: string }[] }>('/api/meta').then((r) => setCities(r.cities.map((c) => c.city))).catch(() => {}); }, []);
  return (<>
    <PageHero eyebrow="Portfolio" title="Our Projects" text="Search and filter completed and ongoing builds — every project shows budget, progress, milestones and before/after documentation." />
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <form className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[1fr_180px_180px_180px_190px_auto]"
        onSubmit={(e) => { e.preventDefault(); set({ search: searchInput }); }}>
        <label className="relative block">
          <span className="sr-only">Search projects</span>
          <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-coal/40" />
          <input className="input pl-11" placeholder="Search title, city, client…" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} />
        </label>
        <select className="input" aria-label="Category" value={category} onChange={(e) => set({ category: e.target.value })}>
          <option value="">All categories</option>{CATEGORIES.map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}
        </select>
        <select className="input" aria-label="Status" value={status} onChange={(e) => set({ status: e.target.value })}>
          <option value="">All statuses</option>{PROJECT_STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
        </select>
        <select className="input" aria-label="City" value={city} onChange={(e) => set({ city: e.target.value })}>
          <option value="">All cities</option>{cities.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select className="input" aria-label="Sort" value={sort} onChange={(e) => set({ sort: e.target.value })}>
          <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
          <option value="budget_desc">Budget: high to low</option><option value="budget_asc">Budget: low to high</option>
          <option value="progress">Progress</option><option value="area">Area</option><option value="title">Title A–Z</option>
        </select>
        <button className="btn-primary" type="submit">Search</button>
      </form>
      <p className="mt-5 text-sm font-semibold text-coal/60" aria-live="polite">
        {loading ? 'Loading projects…' : data ? `${data.total} project${data.total === 1 ? '' : 's'} found` : ''}
        {(search || category || status || city) && <button className="ml-3 font-bold text-safetydark underline" onClick={() => { setSearchInput(''); setParams({}); }}>Clear filters</button>}
      </p>
      <div className="mt-6">
        {error ? <ErrorState message={error} onRetry={load} /> : loading ? <SkeletonCards /> : !data?.data.length
          ? <EmptyState title="No projects match" text="Try a different search or clear the filters." />
          : <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{data.data.map((p) => <ProjectCard key={p.id} p={p} />)}</div>}
      </div>
      {data && <Pagination page={data.page} pages={data.pages} onPage={(p) => set({ page: String(p) })} />}
    </section>
  </>);
}

export function ProjectDetailPage() {
  const { slug } = useParams();
  const [p, setP] = useState<Project | null>(null);
  const [active, setActive] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    setLoading(true);
    api<{ data: Project }>(`/api/projects/${slug}`).then((r) => { setP(r.data); document.title = `${r.data.title} — IronForge Builders`; })
      .catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, [slug]);
  if (loading) return <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6"><SkeletonCards n={3} /></section>;
  if (error || !p) return <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6"><ErrorState message={error || 'Project not found.'} /></section>;
  const img = p.images[active] || p.images[0];
  return (<>
    <section className="blueprint bg-coal text-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="flex flex-wrap gap-2"><span className="badge bg-safety text-white">{titleCase(p.category)}</span><StatusBadge status={p.status} />
          {p.service_title && <Link to={`/services/${p.service_slug}`} className="badge bg-white/15 text-white hover:bg-white/25">{p.service_title}</Link>}</div>
        <h1 className="mt-3 max-w-4xl font-display text-4xl font-bold uppercase break-words sm:text-5xl leading-none tracking-wide sm:text-6xl">{p.title}</h1>
        <p className="mt-3 flex items-center gap-1.5 text-white/70"><MapPin className="h-5 w-5 text-safety" /> {p.location}, {p.city}</p>
        <div className="mt-6 max-w-md"><ProgressBar value={p.progress} dark /></div>
      </div>
      <div className="h-1.5 hazard" />
    </section>
    <section className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1fr_340px]">
      <div className="min-w-0">
        <div className="card overflow-hidden">
          <div className="relative aspect-[16/9] bg-sand">
            <img src={img?.url || FALLBACK_IMG} alt={img?.alt || p.title} className="h-full w-full object-cover" onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_IMG; }} />
            <span className="badge absolute bottom-3 left-3 bg-coal/85 text-white"><Images className="h-3.5 w-3.5" /> {(active + 1)} / {Math.max(1, p.images.length)}</span>
          </div>
          {p.images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto p-3">
              {p.images.map((im, i) => (
                <button key={i} onClick={() => setActive(i)} aria-label={`Photo ${i + 1}`} className={`shrink-0 overflow-hidden border-4 ${i === active ? 'border-safety' : 'border-transparent'}`}>
                  <img src={im.url} alt="" className="h-16 w-24 object-cover" onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_IMG; }} />
                </button>
              ))}
            </div>
          )}
        </div>
        {p.before_image && p.after_image && (<>
          <h2 className="mt-12 font-display text-4xl font-bold uppercase tracking-wide">Before / After</h2>
          <div className="mt-5"><BeforeAfter before={p.before_image} after={p.after_image} title={p.title} /></div>
        </>)}
        <h2 className="mt-12 font-display text-4xl font-bold uppercase tracking-wide">Project overview</h2>
        <p className="mt-4 whitespace-pre-line leading-relaxed text-coal/75">{p.description}</p>
        {!!p.related?.length && (<>
          <h2 className="mt-12 font-display text-4xl font-bold uppercase tracking-wide">Related projects</h2>
          <div className="mt-6 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">{p.related.map((r) => <ProjectCard key={r.id} p={r} />)}</div>
        </>)}
      </div>
      <aside className="space-y-6">
        <div className="card p-6">
          <h3 className="font-display text-2xl font-semibold uppercase tracking-wide">Project facts</h3>
          <dl className="mt-4 space-y-3 text-sm">
            {[
              [User, 'Client', p.client_name || '—'],
              [MapPin, 'Location', `${p.location}, ${p.city}`],
              [Wallet, 'Budget', formatMoney(p.budget)],
              [Ruler, 'Area', p.area_sqft ? `${p.area_sqft.toLocaleString()} sq ft` : '—'],
              [CalendarDays, 'Timeline', `${fmtDate(p.start_date)} → ${fmtDate(p.end_date)}`],
            ].map(([Icon, label, value]: any) => (
              <div key={label} className="flex gap-3 border-b border-coal/10 pb-3 last:border-0 last:pb-0">
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-safety" />
                <div><dt className="text-[11px] font-bold uppercase tracking-wider text-coal/50">{label}</dt><dd className="font-semibold">{value}</dd></div>
              </div>
            ))}
          </dl>
          <Link to="/quote" className="btn-primary mt-6 w-full">Start a Similar Project <ArrowRight className="h-4 w-4" /></Link>
        </div>
        <div className="card p-6">
          <h3 className="font-display text-2xl font-semibold uppercase tracking-wide">Milestones</h3>
          <div className="mt-5"><MilestoneList milestones={p.milestones || []} /></div>
        </div>
      </aside>
    </section>
  </>);
}
