import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Award, Users, Building2, Mail, Phone, MapPin, Send, CheckCircle2 } from 'lucide-react';
import { api, type TeamMember } from '../lib/api';
import { PageHero } from '../components/layout';
import { SkeletonCards, ErrorState } from '../components/ui';
import { useApp } from '../context/AppContext';
import { FALLBACK_IMG } from '../lib/format';

export function AboutPage() {
  const [stats, setStats] = useState<Record<string, number>>({});
  useEffect(() => { api<{ stats: Record<string, number> }>('/api/meta').then((r) => setStats(r.stats)).catch(() => {}); }, []);
  return (<>
    <PageHero eyebrow="Company profile" title="Built on trust since 2008" text="IronForge Builders is a licensed, insured construction company delivering residential, commercial, industrial and renovation projects across Pakistan." />
    <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-2">
      <div className="relative">
        <img src="https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=1400&q=80" alt="Engineers reviewing construction drawings"
          className="aspect-[4/3] w-full object-cover" onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_IMG; }} />
        <div className="absolute -bottom-5 left-5 bg-safety px-6 py-4 text-white">
          <p className="font-display text-4xl font-bold leading-none">{stats.years_experience ?? 18}+ Years</p>
          <p className="text-xs font-bold uppercase tracking-widest">Of building experience</p>
        </div>
      </div>
      <div className="pt-6 lg:pt-0">
        <p className="eyebrow">Who we are</p>
        <h2 className="mt-2 font-display text-4xl font-bold uppercase break-words sm:text-5xl leading-none tracking-wide">One team. Full accountability.</h2>
        <p className="mt-5 leading-relaxed text-coal/75">Founded by chief engineer Bilal Ahmed, IronForge grew from a single residential crew into eight specialist divisions — structure, MEP, interiors, infrastructure and structural repair — all coordinated by one accountable project manager per site.</p>
        <p className="mt-4 leading-relaxed text-coal/75">Our promise is simple: a measured bill of quantities before we start, weekly photo reports while we build, milestone tracking you can check any time from your customer account, and a written warranty when we hand over the keys.</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {[
            [ShieldCheck, 'Licensed & insured', 'Registered contractor with structural warranty in writing.'],
            [Award, 'Certified engineers', 'Licensed civil & structural engineers on every project.'],
            [Building2, `${stats.total_projects ?? '—'} projects delivered`, 'Homes, offices, warehouses and infrastructure.'],
            [Users, `${stats.team ?? '—'} specialists in-house`, 'No day-labour roulette — our own trained crews.'],
          ].map(([Icon, t, d]: any) => (
            <div key={t} className="card p-5"><Icon className="h-7 w-7 text-safety" /><h3 className="mt-2 font-display text-xl font-semibold uppercase tracking-wide">{t}</h3><p className="mt-1 text-sm text-coal/65">{d}</p></div>
          ))}
        </div>
        <div className="mt-8 flex flex-wrap gap-3"><Link to="/team" className="btn-dark">Meet the team</Link><Link to="/quote" className="btn-primary">Request a quote</Link></div>
      </div>
    </section>
    <section className="blueprint bg-coal py-14 text-white">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 text-center sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        {[[stats.completed_projects, 'Projects completed'], [stats.ongoing_projects, 'Active sites'], [stats.cities, 'Cities served'], [`${stats.avg_rating ?? '—'} / 5`, 'Average client rating']].map(([v, l]) => (
          <div key={String(l)}><p className="font-display text-6xl font-bold text-safety">{v ?? '—'}</p><p className="mt-1 text-xs font-bold uppercase tracking-widest text-white/60">{l}</p></div>
        ))}
      </div>
    </section>
  </>);
}

export function TeamPage() {
  const [data, setData] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = () => { setLoading(true); api<{ data: TeamMember[] }>('/api/team').then((r) => setData(r.data)).catch((e) => setError(e.message)).finally(() => setLoading(false)); };
  useEffect(load, []);
  return (<>
    <PageHero eyebrow="Our people" title="Meet the Team" text="Engineers, architects, project managers and quantity surveyors — the people accountable for your build." />
    <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
      {error ? <ErrorState message={error} onRetry={load} /> : loading ? <SkeletonCards /> : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((m) => (
            <article key={m.id} className="card group overflow-hidden">
              <div className="relative aspect-[4/3] overflow-hidden bg-sand">
                <img src={m.photo_url || FALLBACK_IMG} alt={m.name} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                  onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_IMG; }} />
                <div className="absolute inset-x-0 bottom-0 h-1.5 hazard" />
              </div>
              <div className="p-5">
                <h3 className="font-display text-2xl font-semibold uppercase tracking-wide">{m.name}</h3>
                <p className="text-sm font-bold uppercase tracking-wide text-safetydark">{m.role}</p>
                <p className="mt-2 text-sm leading-relaxed text-coal/65">{m.bio}</p>
                <div className="mt-4 flex flex-wrap gap-4 text-sm font-semibold">
                  {m.email && <a className="flex items-center gap-1.5 hover:text-safetydark" href={`mailto:${m.email}`}><Mail className="h-4 w-4 text-safety" /> {m.email}</a>}
                  {m.phone && <a className="flex items-center gap-1.5 hover:text-safetydark" href={`tel:${m.phone.replace(/\s/g, '')}`}><Phone className="h-4 w-4 text-safety" /> {m.phone}</a>}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  </>);
}

export function ContactPage() {
  const { user, toast } = useApp();
  const [form, setForm] = useState({ name: user?.name || '', email: user?.email || '', subject: '', message: '' });
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  useEffect(() => { if (user) setForm((f) => ({ ...f, name: f.name || user.name, email: f.email || user.email })); }, [user]);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (form.name.trim().length < 2) return toast('Please enter your name.', 'error');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return toast('Enter a valid email address.', 'error');
    if (form.message.trim().length < 5) return toast('Message is too short.', 'error');
    setBusy(true);
    try {
      const r = await api<{ message: string }>('/api/messages', { method: 'POST', body: JSON.stringify(form) });
      toast(r.message); setSent(true); setForm({ name: user?.name || '', email: user?.email || '', subject: '', message: '' });
    } catch (err: any) { toast(err.message, 'error'); } finally { setBusy(false); }
  };
  return (<>
    <PageHero eyebrow="Contact" title="Talk to our team" text="Questions about a project, a quote or an ongoing build? Send a message — it is stored and answered by our office team." />
    <section className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[380px_1fr]">
      <aside className="space-y-4">
        {[
          [MapPin, 'Head office', '14 Industrial Estate Road, Lahore, Pakistan'],
          [Phone, 'Phone / WhatsApp', '+92 300 0000001'],
          [Mail, 'Email', 'hello@ironforge.demo'],
        ].map(([Icon, t, d]: any) => (
          <div key={t} className="card flex gap-4 p-5"><span className="bg-safety p-3 text-white"><Icon className="h-6 w-6" /></span>
            <div><h3 className="font-display text-xl font-semibold uppercase tracking-wide">{t}</h3><p className="text-sm text-coal/65">{d}</p></div></div>
        ))}
        <div className="bg-coal p-6 text-white">
          <h3 className="font-display text-2xl font-semibold uppercase tracking-wide">Need a price?</h3>
          <p className="mt-2 text-sm text-white/70">Use the quote form for a measured BOQ estimate instead of a general message.</p>
          <Link to="/quote" className="btn-primary mt-4">Request a quote</Link>
        </div>
      </aside>
      <form onSubmit={submit} className="card p-6 sm:p-8" noValidate>
        <h2 className="font-display text-3xl font-bold uppercase tracking-wide">Send a message</h2>
        {sent && <p className="mt-4 flex items-center gap-2 border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800"><CheckCircle2 className="h-5 w-5" /> Message sent successfully. {user ? 'Track replies in your dashboard.' : 'We will reply by email.'}</p>}
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div><label className="label" htmlFor="c-name">Your name *</label><input id="c-name" className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Full name" /></div>
          <div><label className="label" htmlFor="c-email">Email *</label><input id="c-email" type="email" className="input" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@example.com" /></div>
          <div className="sm:col-span-2"><label className="label" htmlFor="c-subject">Subject</label><input id="c-subject" className="input" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="e.g. Site visit in DHA Lahore" /></div>
          <div className="sm:col-span-2"><label className="label" htmlFor="c-msg">Message *</label><textarea id="c-msg" rows={6} className="input" required value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="How can we help?" /></div>
        </div>
        <button className="btn-primary mt-6 px-8 py-3.5" disabled={busy}><Send className="h-4 w-4" /> {busy ? 'Sending…' : 'Send message'}</button>
      </form>
    </section>
  </>);
}
