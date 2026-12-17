import { Link } from 'react-router-dom';
import { MapPin, Ruler, Star, ChevronLeft, ChevronRight, AlertTriangle, Home, Building2, Hammer, Factory, PaintRoller, Route, ClipboardCheck, ShieldCheck, HardHat, CheckCircle2, Circle, Loader2 } from 'lucide-react';
import type { Project, Service, Milestone } from '../lib/api';
import { formatMoney, titleCase, FALLBACK_IMG, fmtDate } from '../lib/format';

export const SERVICE_ICONS: Record<string, any> = { Home, Building2, Hammer, Factory, PaintRoller, Route, ClipboardCheck, ShieldCheck, HardHat };

export function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    completed: 'bg-emerald-100 text-emerald-800', ongoing: 'bg-orange-100 text-orange-800',
    planning: 'bg-sky-100 text-sky-800', on_hold: 'bg-red-100 text-red-800',
    new: 'bg-sky-100 text-sky-800', reviewed: 'bg-amber-100 text-amber-800', quoted: 'bg-violet-100 text-violet-800',
    accepted: 'bg-emerald-100 text-emerald-800', rejected: 'bg-red-100 text-red-800',
    read: 'bg-amber-100 text-amber-800', replied: 'bg-emerald-100 text-emerald-800',
    pending: 'bg-stone-200 text-stone-700', in_progress: 'bg-orange-100 text-orange-800',
  };
  return <span className={`badge ${styles[status] || 'bg-stone-200 text-stone-700'}`}>{titleCase(status)}</span>;
}

export function ProgressBar({ value, dark }: { value: number; dark?: boolean }) {
  return (
    <div>
      <div className={`flex justify-between text-[11px] font-bold uppercase tracking-wide ${dark ? 'text-white/70' : 'text-coal/60'}`}><span>Progress</span><span>{value}%</span></div>
      <div className={`mt-1 h-2 w-full ${dark ? 'bg-white/20' : 'bg-coal/10'}`} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full bg-safety transition-all" style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
      </div>
    </div>
  );
}

export function ProjectCard({ p }: { p: Project }) {
  return (
    <article className="card group overflow-hidden transition duration-300 hover:-translate-y-1 hover:shadow-[0_24px_50px_-20px_rgba(23,24,28,0.5)]">
      <Link to={`/projects/${p.slug}`} className="block">
        <div className="relative aspect-[16/10] overflow-hidden bg-sand">
          <img src={p.images[0]?.url || FALLBACK_IMG} alt={p.images[0]?.alt || p.title} loading="lazy"
            onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_IMG; }}
            className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
          <div className="absolute inset-x-0 bottom-0 h-1.5 hazard" />
          <div className="absolute left-3 top-3 flex flex-wrap gap-2">
            <span className="badge bg-coal/90 text-white">{titleCase(p.category)}</span>
            <StatusBadge status={p.status} />
            {p.featured && <span className="badge bg-safety text-white"><Star className="h-3 w-3" /> Featured</span>}
          </div>
        </div>
        <div className="p-5">
          <h3 className="font-display text-2xl font-semibold uppercase leading-tight tracking-wide">{p.title}</h3>
          <p className="mt-1 flex items-center gap-1 text-sm text-coal/60"><MapPin className="h-4 w-4 shrink-0 text-safety" /> {p.location}{p.location ? ', ' : ''}{p.city}</p>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm font-medium text-coal/75">
            <span>Budget <strong className="text-coal">{formatMoney(p.budget)}</strong></span>
            {p.area_sqft > 0 && <span className="flex items-center gap-1"><Ruler className="h-4 w-4 text-safety" /> {p.area_sqft.toLocaleString()} sq ft</span>}
          </div>
          <div className="mt-4"><ProgressBar value={p.progress} /></div>
        </div>
      </Link>
    </article>
  );
}

export function ServiceCard({ s }: { s: Service }) {
  const Icon = SERVICE_ICONS[s.icon] || HardHat;
  return (
    <article className="card group overflow-hidden transition duration-300 hover:-translate-y-1">
      <Link to={`/services/${s.slug}`} className="block">
        <div className="relative aspect-[16/9] overflow-hidden bg-sand">
          <img src={s.image_url || FALLBACK_IMG} alt={s.title} loading="lazy" onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_IMG; }}
            className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
          <div className="absolute bottom-3 left-3 bg-safety p-2.5 text-white"><Icon className="h-6 w-6" /></div>
        </div>
        <div className="p-5">
          <h3 className="font-display text-2xl font-semibold uppercase tracking-wide">{s.title}</h3>
          <p className="mt-1 line-clamp-2 text-sm text-coal/65">{s.short_description}</p>
          <p className="mt-3 text-sm">From <strong className="text-safetydark">{formatMoney(s.price_from)}</strong> <span className="text-coal/55">{s.price_unit}</span></p>
        </div>
      </Link>
    </article>
  );
}

export function MilestoneList({ milestones }: { milestones: Milestone[] }) {
  if (!milestones.length) return <p className="text-sm text-coal/55">No milestones recorded yet.</p>;
  return (
    <ol className="space-y-0">
      {milestones.map((m, i) => (
        <li key={m.id} className="relative flex gap-3 pb-5 last:pb-0">
          {i < milestones.length - 1 && <span className="absolute left-[11px] top-6 h-[calc(100%-20px)] w-0.5 bg-coal/15" />}
          {m.status === 'completed' ? <CheckCircle2 className="z-10 h-6 w-6 shrink-0 text-emerald-600" />
            : m.status === 'in_progress' ? <Loader2 className="z-10 h-6 w-6 shrink-0 animate-spin text-safety" />
            : <Circle className="z-10 h-6 w-6 shrink-0 text-coal/30" />}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2"><strong className="text-sm">{m.title}</strong><StatusBadge status={m.status} /></div>
            {m.description && <p className="mt-0.5 text-sm text-coal/60">{m.description}</p>}
            <p className="mt-0.5 text-xs text-coal/50">{m.completed_at ? `Completed ${fmtDate(m.completed_at)}` : m.due_date ? `Due ${fmtDate(m.due_date)}` : ''}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function Pagination({ page, pages, onPage }: { page: number; pages: number; onPage: (p: number) => void }) {
  if (pages <= 1) return null;
  return (
    <nav className="mt-8 flex items-center justify-center gap-2" aria-label="Pagination">
      <button className="btn-ghost px-3 py-2" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></button>
      {Array.from({ length: pages }, (_, i) => i + 1).filter((p) => p === 1 || p === pages || Math.abs(p - page) <= 1).map((p, i, arr) => (
        <span key={p} className="flex items-center gap-2">
          {i > 0 && arr[i - 1] < p - 1 && <span className="text-coal/40">…</span>}
          <button onClick={() => onPage(p)} aria-current={p === page ? 'page' : undefined}
            className={`min-w-10 px-3 py-2 text-sm font-bold ${p === page ? 'bg-coal text-white' : 'border-2 border-coal/20 bg-white hover:border-coal'}`}>{p}</button>
        </span>
      ))}
      <button className="btn-ghost px-3 py-2" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page"><ChevronRight className="h-4 w-4" /></button>
    </nav>
  );
}

export function SkeletonCards({ n = 6 }: { n?: number }) {
  return <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading">{Array.from({ length: n }).map((_, i) => (
    <div key={i} className="card overflow-hidden"><div className="skeleton aspect-[16/10]" /><div className="space-y-3 p-5"><div className="skeleton h-5 w-3/4" /><div className="skeleton h-4 w-1/2" /><div className="skeleton h-2 w-full" /></div></div>
  ))}</div>;
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="card mx-auto max-w-lg p-8 text-center" role="alert">
      <AlertTriangle className="mx-auto h-10 w-10 text-safety" />
      <h3 className="mt-3 font-display text-2xl font-semibold uppercase">Something went wrong</h3>
      <p className="mt-1 text-sm text-coal/65">{message}</p>
      {onRetry && <button className="btn-primary mt-5" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function EmptyState({ title, text }: { title: string; text: string }) {
  return <div className="card p-10 text-center"><HardHat className="mx-auto h-10 w-10 text-coal/30" /><h3 className="mt-3 font-display text-2xl font-semibold uppercase">{title}</h3><p className="mt-1 text-sm text-coal/60">{text}</p></div>;
}

export function Stars({ rating }: { rating: number }) {
  return <span className="flex gap-0.5" aria-label={`${rating} out of 5 stars`}>{Array.from({ length: 5 }).map((_, i) => (
    <Star key={i} className={`h-4 w-4 ${i < rating ? 'fill-amber2 text-amber2' : 'text-coal/25'}`} />))}</span>;
}

export function BeforeAfter({ before, after, title }: { before: string; after: string; title: string }) {
  return (
    <div className="card overflow-hidden">
      <div className="relative aspect-[16/9] select-none overflow-hidden bg-coal" id="ba-wrap">
        <img src={after} alt={`${title} after`} className="absolute inset-0 h-full w-full object-cover" onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_IMG; }} />
        <img src={before} alt={`${title} before`} id="ba-before" className="absolute inset-0 h-full w-full object-cover" style={{ clipPath: 'inset(0 50% 0 0)' }}
          onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_IMG; }} />
        <span className="badge absolute left-3 top-3 bg-coal/85 text-white">Before</span>
        <span className="badge absolute right-3 top-3 bg-safety text-white">After</span>
        <input type="range" min={0} max={100} defaultValue={50} aria-label="Before after comparison slider"
          className="absolute inset-x-0 bottom-4 mx-auto w-[86%] accent-orange-500"
          onInput={(e) => { const v = (e.target as HTMLInputElement).value; const el = document.getElementById('ba-before'); if (el) el.style.clipPath = `inset(0 ${100 - Number(v)}% 0 0)`; }} />
      </div>
      <p className="p-4 text-center text-xs font-bold uppercase tracking-wider text-coal/55">Drag the slider to compare before / after</p>
    </div>
  );
}
