import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck, ClipboardCheck, Camera, FileText, Quote as QuoteIcon, Building2, Users, MapPin, Star } from 'lucide-react';
import { api, type Project, type Service, type Testimonial, type Paged } from '../lib/api';
import { ProjectCard, ServiceCard, SkeletonCards, ErrorState, Stars } from '../components/ui';
import { FALLBACK_IMG } from '../lib/format';

interface Meta { stats: Record<string, number> }
const PROCESS = [
  { icon: FileText, title: '1. Quote & BOQ', text: 'Site visit, measured bill of quantities and a fixed-scope written quotation — no vague estimates.' },
  { icon: ClipboardCheck, title: '2. Design & Approvals', text: 'Drawings, structural design and authority approvals handled by our in-house engineers.' },
  { icon: Camera, title: '3. Build & Track', text: 'Weekly photo reports and a live milestone dashboard in your customer account.' },
  { icon: ShieldCheck, title: '4. Handover & Warranty', text: 'Snag-free handover checklist, documentation pack and structural warranty in writing.' },
];

export default function Home() {
  const [meta, setMeta] = useState<Meta | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const load = () => {
    setLoading(true); setError('');
    Promise.all([
      api<Meta>('/api/meta'),
      api<{ data: Service[] }>('/api/services'),
      api<Paged<Project>>('/api/projects?featured=1&limit=6'),
      api<{ data: Testimonial[] }>('/api/testimonials'),
    ]).then(([m, s, p, t]) => { setMeta(m); setServices(s.data); setProjects(p.data); setTestimonials(t.data); })
      .catch((e) => setError(e.message)).finally(() => setLoading(false));
  };
  useEffect(load, []);
  const st = meta?.stats || {};
  return (
    <>
      <section className="relative overflow-hidden bg-coal text-white">
        <img src="https://images.unsplash.com/photo-1541888946425-d81bb19240f5?auto=format&fit=crop&w=2000&q=80" alt="IronForge construction site with cranes"
          className="absolute inset-0 h-full w-full object-cover opacity-45" onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_IMG; }} />
        <div className="absolute inset-0 bg-gradient-to-r from-coal via-coal/80 to-transparent" />
        <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-28">
          <p className="eyebrow rise">Construction Company · Est. 2008</p>
          <h1 className="rise mt-3 max-w-3xl font-display text-6xl font-bold uppercase leading-[0.98] tracking-wide sm:text-7xl lg:text-8xl">
            We build it <span className="text-safety">right.</span><br />On time. On budget.
          </h1>
          <p className="rise mt-5 max-w-xl text-lg text-white/75">Homes, commercial buildings, industrial facilities and renovations — with transparent BOQ quotations, weekly photo reports and live milestone tracking for every client.</p>
          <div className="rise mt-8 flex flex-wrap gap-3">
            <Link to="/quote" className="btn-primary px-8 py-4 text-base">Request a Quote <ArrowRight className="h-5 w-5" /></Link>
            <Link to="/projects" className="btn-ghost-light px-8 py-4 text-base">View Our Work</Link>
          </div>
          <dl className="mt-14 grid max-w-3xl grid-cols-2 gap-px bg-white/20 sm:grid-cols-4">
            {[
              [`${st.completed_projects ?? '—'}+`, 'Projects completed'],
              [`${st.ongoing_projects ?? '—'}`, 'Sites active now'],
              [`${st.cities ?? '—'}`, 'Cities served'],
              [`${st.avg_rating ?? '—'} / 5`, 'Client rating'],
            ].map(([v, l]) => (
              <div key={l} className="bg-coal/85 px-5 py-4 backdrop-blur">
                <dt className="sr-only">{l}</dt>
                <dd className="font-display text-4xl font-bold text-safety">{v}</dd>
                <dd className="mt-0.5 text-[11px] font-bold uppercase tracking-widest text-white/60">{l}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="relative h-2 hazard" />
      </section>

      {error ? <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6"><ErrorState message={error} onRetry={load} /></section> : (<>
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div><p className="eyebrow">What we do</p><h2 className="mt-2 font-display text-4xl font-bold uppercase break-words sm:text-5xl tracking-wide">Our Services</h2></div>
            <Link to="/services" className="btn-dark">All services <ArrowRight className="h-4 w-4" /></Link>
          </div>
          <div className="mt-10">{loading ? <SkeletonCards /> : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">{services.slice(0, 8).map((s) => <ServiceCard key={s.id} s={s} />)}</div>
          )}</div>
        </section>

        <section className="blueprint bg-coal py-16 text-white sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <p className="eyebrow">How we work</p>
            <h2 className="mt-2 font-display text-4xl font-bold uppercase break-words sm:text-5xl tracking-wide">From quote to keys</h2>
            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {PROCESS.map((p) => (
                <div key={p.title} className="border border-white/15 bg-coal2 p-6">
                  <span className="inline-block bg-safety p-3 text-white"><p.icon className="h-6 w-6" /></span>
                  <h3 className="mt-4 font-display text-2xl font-semibold uppercase tracking-wide">{p.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-white/65">{p.text}</p>
                </div>
              ))}
            </div>
            <div className="mt-10 grid gap-6 text-center sm:grid-cols-3">
              {[[Building2, `${st.total_projects ?? 0} projects in portfolio`], [Users, `${st.team ?? 0} engineers & specialists`], [Star, `${st.testimonials ?? 0} verified client reviews`]].map(([Icon, label]: any) => (
                <div key={label} className="flex items-center justify-center gap-3 border border-white/15 px-4 py-4 font-display text-xl font-semibold uppercase tracking-wide">
                  <Icon className="h-6 w-6 text-safety" /> {label}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div><p className="eyebrow">Portfolio</p><h2 className="mt-2 font-display text-4xl font-bold uppercase break-words sm:text-5xl tracking-wide">Featured Projects</h2></div>
            <Link to="/projects" className="btn-dark">All projects <ArrowRight className="h-4 w-4" /></Link>
          </div>
          <div className="mt-10">{loading ? <SkeletonCards /> : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{projects.map((p) => <ProjectCard key={p.id} p={p} />)}</div>
          )}</div>
        </section>

        <section className="bg-sand/60 py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <p className="eyebrow">Client words</p>
            <h2 className="mt-2 font-display text-4xl font-bold uppercase break-words sm:text-5xl tracking-wide">Testimonials</h2>
            <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {testimonials.slice(0, 6).map((t) => (
                <figure key={t.id} className="card flex flex-col p-6">
                  <QuoteIcon className="h-8 w-8 text-safety" />
                  <blockquote className="mt-3 flex-1 text-[15px] leading-relaxed text-coal/80">“{t.quote}”</blockquote>
                  <figcaption className="mt-5 flex items-center gap-3 border-t border-coal/10 pt-4">
                    <img src={t.avatar_url || FALLBACK_IMG} alt={t.name} className="h-12 w-12 rounded-full object-cover" onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_IMG; }} />
                    <div className="min-w-0">
                      <p className="truncate font-bold">{t.name}</p>
                      <p className="truncate text-xs text-coal/55">{t.role}{t.company ? ` · ${t.company}` : ''}</p>
                      <Stars rating={t.rating} />
                    </div>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      </>)}

      <section className="relative overflow-hidden bg-safety text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6 px-4 py-14 sm:px-6">
          <div>
            <h2 className="font-display text-4xl font-bold uppercase break-words sm:text-5xl leading-none tracking-wide">Have a project in mind?</h2>
            <p className="mt-2 flex items-center gap-2 text-white/85"><MapPin className="h-4 w-4" /> Free site visit & BOQ estimate in Lahore, Karachi, Islamabad and Rawalpindi.</p>
          </div>
          <Link to="/quote" className="btn-dark px-8 py-4 text-base">Get My Free Quote <ArrowRight className="h-5 w-5" /></Link>
        </div>
        <div className="h-2 hazard" />
      </section>
    </>
  );
}
