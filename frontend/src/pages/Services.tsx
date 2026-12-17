import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { api, type Service } from '../lib/api';
import { ServiceCard, ProjectCard, SkeletonCards, ErrorState, EmptyState, SERVICE_ICONS } from '../components/ui';
import { PageHero } from '../components/layout';
import { formatMoney, FALLBACK_IMG } from '../lib/format';

export function ServicesPage() {
  const [data, setData] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = () => { setLoading(true); api<{ data: Service[] }>('/api/services').then((r) => setData(r.data)).catch((e) => setError(e.message)).finally(() => setLoading(false)); };
  useEffect(load, []);
  return (<>
    <PageHero eyebrow="What we do" title="Construction Services" text="Eight specialist divisions under one accountable team. Every service includes a measured BOQ, weekly photo reports and milestone tracking." />
    <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
      {error ? <ErrorState message={error} onRetry={load} /> : loading ? <SkeletonCards /> : !data.length ? <EmptyState title="No services yet" text="Services will appear here once published." /> : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{data.map((s) => <ServiceCard key={s.id} s={s} />)}</div>
      )}
    </section>
  </>);
}

export function ServiceDetailPage() {
  const { slug } = useParams();
  const [s, setS] = useState<Service | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    setLoading(true);
    api<{ data: Service }>(`/api/services/${slug}`).then((r) => { setS(r.data); document.title = `${r.data.title} — IronForge Builders`; })
      .catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, [slug]);
  if (loading) return <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6"><SkeletonCards n={3} /></section>;
  if (error || !s) return <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6"><ErrorState message={error || 'Service not found.'} /></section>;
  const Icon = SERVICE_ICONS[s.icon] || SERVICE_ICONS.HardHat;
  return (<>
    <section className="relative overflow-hidden bg-coal text-white">
      <img src={s.image_url || FALLBACK_IMG} alt={s.title} className="absolute inset-0 h-full w-full object-cover opacity-40" onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_IMG; }} />
      <div className="absolute inset-0 bg-gradient-to-r from-coal via-coal/75 to-transparent" />
      <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24">
        <span className="inline-block bg-safety p-3 text-white"><Icon className="h-8 w-8" /></span>
        <h1 className="mt-4 max-w-3xl font-display text-4xl font-bold uppercase break-words sm:text-5xl leading-none tracking-wide sm:text-6xl">{s.title}</h1>
        <p className="mt-4 max-w-2xl text-lg text-white/75">{s.short_description}</p>
        <p className="mt-5 text-lg">From <strong className="font-display text-3xl text-safety">{formatMoney(s.price_from)}</strong> <span className="text-white/65">{s.price_unit}</span></p>
        <Link to={`/quote?service=${s.id}`} className="btn-primary mt-7 px-8 py-4">Quote This Service <ArrowRight className="h-5 w-5" /></Link>
      </div>
      <div className="relative h-1.5 hazard" />
    </section>
    <section className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_360px]">
      <div>
        <h2 className="font-display text-4xl font-bold uppercase tracking-wide">About this service</h2>
        <p className="mt-4 whitespace-pre-line leading-relaxed text-coal/75">{s.description}</p>
        {!!s.projects?.length && (<>
          <h2 className="mt-12 font-display text-4xl font-bold uppercase tracking-wide">Recent {s.title} projects</h2>
          <div className="mt-6 grid gap-6 sm:grid-cols-2">{s.projects.map((p) => <ProjectCard key={p.id} p={p} />)}</div>
        </>)}
      </div>
      <aside className="card h-fit p-6">
        <h3 className="font-display text-2xl font-semibold uppercase tracking-wide">What's included</h3>
        <ul className="mt-4 space-y-3">
          {s.features.map((f) => <li key={f} className="flex gap-2.5 text-sm text-coal/80"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-safety" /> {f}</li>)}
        </ul>
        <Link to={`/quote?service=${s.id}`} className="btn-primary mt-6 w-full">Request a Quote</Link>
        <Link to="/services" className="btn-ghost mt-3 w-full">All services</Link>
      </aside>
    </section>
  </>);
}
