import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Building2, MessageSquare, Send, MapPin, LayoutDashboard } from 'lucide-react';
import { api, type QuoteRequest, type Project, type ContactMessage } from '../lib/api';
import { StatusBadge, ProgressBar, MilestoneList, ErrorState, EmptyState } from '../components/ui';
import { PageHero } from '../components/layout';
import { useApp } from '../context/AppContext';
import { formatMoney, fmtDate, titleCase } from '../lib/format';

interface Dash { quotes: QuoteRequest[]; projects: Project[]; messages: ContactMessage[]; stats: Record<string, number> }
type Tab = 'overview' | 'quotes' | 'projects' | 'messages';

export default function DashboardPage() {
  const { user, toast } = useApp();
  const [tab, setTab] = useState<Tab>('overview');
  const [data, setData] = useState<Dash | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState({ subject: '', message: '' });
  const [sending, setSending] = useState(false);
  const load = useCallback(() => {
    setLoading(true);
    api<Dash>('/api/me/dashboard').then(setData).catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, []);
  useEffect(load, [load]);
  const sendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (msg.message.trim().length < 5) return toast('Message is too short.', 'error');
    setSending(true);
    try {
      const r = await api<{ message: string }>('/api/messages', { method: 'POST', body: JSON.stringify({ name: user!.name, email: user!.email, subject: msg.subject || 'Dashboard inquiry', message: msg.message }) });
      toast(r.message); setMsg({ subject: '', message: '' }); load();
    } catch (err: any) { toast(err.message, 'error'); } finally { setSending(false); }
  };
  const tabs: [Tab, string, any][] = [['overview', 'Overview', LayoutDashboard], ['quotes', 'My Quote Requests', FileText], ['projects', 'My Projects', Building2], ['messages', 'Messages', MessageSquare]];
  return (<>
    <PageHero eyebrow="Customer dashboard" title={`Hello, ${user?.name?.split(' ')[0] || 'there'}`} text="Your quote requests, live project progress with milestones, and messages with the IronForge team." />
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Dashboard sections">
        {tabs.map(([id, label, Icon]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-bold uppercase tracking-wide ${tab === id ? 'bg-coal text-white' : 'border-2 border-coal/20 bg-white hover:border-coal'}`}>
            <Icon className="h-4 w-4 text-safety" /> {label}
          </button>
        ))}
        <Link to="/quote" className="btn-primary ml-auto px-4 py-2.5">New quote request</Link>
      </div>
      <div className="mt-8">
        {error ? <ErrorState message={error} onRetry={load} /> : loading || !data ? (
          <div className="grid gap-6 sm:grid-cols-3">{[1, 2, 3].map((i) => <div key={i} className="skeleton h-36" />)}</div>
        ) : tab === 'overview' ? (<>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[[FileText, data.stats.quotes, 'Quote requests'], [Building2, data.stats.projects, 'My projects'], [Building2, data.stats.active_projects, 'Active builds'], [MessageSquare, data.stats.messages, 'Messages']].map(([Icon, v, l]: any) => (
              <div key={l} className="card p-6"><Icon className="h-8 w-8 text-safety" /><p className="mt-2 font-display text-5xl font-bold">{v}</p><p className="text-xs font-bold uppercase tracking-widest text-coal/55">{l}</p></div>
            ))}
          </div>
          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <div className="card p-6">
              <h3 className="font-display text-2xl font-semibold uppercase tracking-wide">Latest quote requests</h3>
              {data.quotes.slice(0, 3).map((q) => <QuoteRow key={q.id} q={q} />)}
              {!data.quotes.length && <p className="mt-3 text-sm text-coal/60">No quote requests yet. <Link className="font-bold text-safetydark underline" to="/quote">Request one</Link>.</p>}
            </div>
            <div className="card p-6">
              <h3 className="font-display text-2xl font-semibold uppercase tracking-wide">Project progress</h3>
              {data.projects.slice(0, 3).map((p) => (
                <div key={p.id} className="border-b border-coal/10 py-4 last:border-0">
                  <Link to={`/projects/${p.slug}`} className="font-bold hover:text-safetydark">{p.title}</Link>
                  <div className="mt-2"><ProgressBar value={p.progress} /></div>
                </div>
              ))}
              {!data.projects.length && <p className="mt-3 text-sm text-coal/60">No projects linked to your account yet. Accepted quotes become tracked projects here.</p>}
            </div>
          </div>
        </>) : tab === 'quotes' ? (
          !data.quotes.length ? <EmptyState title="No quote requests" text="Submit a quote request and track its status here." />
          : <div className="card divide-y divide-coal/10">{data.quotes.map((q) => <div key={q.id} className="p-5"><QuoteRow q={q} detailed /></div>)}</div>
        ) : tab === 'projects' ? (
          !data.projects.length ? <EmptyState title="No projects yet" text="When a quote is accepted, your project appears here with live milestones." />
          : <div className="grid gap-6 lg:grid-cols-2">{data.projects.map((p) => (
              <article key={p.id} className="card overflow-hidden">
                <div className="relative aspect-[16/8] bg-sand">
                  <img src={p.images[0]?.url} alt={p.title} className="h-full w-full object-cover" />
                  <div className="absolute left-3 top-3 flex gap-2"><span className="badge bg-coal/90 text-white">{titleCase(p.category)}</span><StatusBadge status={p.status} /></div>
                </div>
                <div className="p-6">
                  <Link to={`/projects/${p.slug}`} className="font-display text-3xl font-semibold uppercase tracking-wide hover:text-safetydark">{p.title}</Link>
                  <p className="mt-1 flex items-center gap-1 text-sm text-coal/60"><MapPin className="h-4 w-4 text-safety" /> {p.location}, {p.city} · Budget {formatMoney(p.budget)}</p>
                  <div className="mt-4"><ProgressBar value={p.progress} /></div>
                  <h4 className="mb-3 mt-6 text-xs font-extrabold uppercase tracking-widest text-coal/55">Milestones</h4>
                  <MilestoneList milestones={p.milestones || []} />
                </div>
              </article>
            ))}</div>
        ) : (<>
          <form onSubmit={sendMessage} className="card mb-6 p-6">
            <h3 className="font-display text-2xl font-semibold uppercase tracking-wide">Message the IronForge team</h3>
            <div className="mt-4 grid gap-4">
              <div><label className="label" htmlFor="d-subject">Subject</label><input id="d-subject" className="input" value={msg.subject} onChange={(e) => setMsg({ ...msg, subject: e.target.value })} placeholder="e.g. Question about my project" /></div>
              <div><label className="label" htmlFor="d-msg">Message *</label><textarea id="d-msg" rows={4} className="input" value={msg.message} onChange={(e) => setMsg({ ...msg, message: e.target.value })} placeholder="Write your message…" /></div>
            </div>
            <button className="btn-primary mt-4" disabled={sending}><Send className="h-4 w-4" /> {sending ? 'Sending…' : 'Send message'}</button>
          </form>
          {!data.messages.length ? <EmptyState title="No messages" text="Your inquiries and our replies will appear here." />
            : <div className="card divide-y divide-coal/10">{data.messages.map((m) => (
                <div key={m.id} className="p-5">
                  <div className="flex flex-wrap items-center gap-2"><strong>{m.subject}</strong><StatusBadge status={m.status} /><span className="text-xs text-coal/50">{fmtDate(m.created_at)}</span></div>
                  <p className="mt-2 text-sm text-coal/75">{m.message}</p>
                  {m.admin_reply && <p className="mt-3 border-l-4 border-safety bg-concrete px-4 py-3 text-sm"><strong>IronForge reply:</strong> {m.admin_reply}</p>}
                </div>
              ))}</div>}
        </>)}
      </div>
    </section>
  </>);
}

function QuoteRow({ q, detailed }: { q: QuoteRequest; detailed?: boolean }) {
  return (
    <div className="border-b border-coal/10 py-4 last:border-0">
      <div className="flex flex-wrap items-center gap-2">
        <strong>#{q.id} · {q.service_title || titleCase(q.project_type)}</strong>
        <StatusBadge status={q.status} />
        <span className="text-xs text-coal/50">{fmtDate(q.created_at)}</span>
        {q.quoted_amount ? <span className="ml-auto font-display text-2xl font-bold text-safetydark">{formatMoney(q.quoted_amount)}</span> : null}
      </div>
      <p className="mt-1 text-sm text-coal/65">{q.location}{q.timeline ? ` · ${q.timeline}` : ''}{q.budget_min || q.budget_max ? ` · Budget ${formatMoney(q.budget_min)} – ${formatMoney(q.budget_max)}` : ''}</p>
      {detailed && <p className="mt-2 text-sm text-coal/75">{q.message}</p>}
      {detailed && q.admin_notes && <p className="mt-2 text-sm text-coal/60"><strong>Team note:</strong> {q.admin_notes}</p>}
    </div>
  );
}
