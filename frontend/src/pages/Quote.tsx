import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Send, CheckCircle2, ClipboardCheck, Camera, ShieldCheck } from 'lucide-react';
import { api, type Service } from '../lib/api';
import { PageHero } from '../components/layout';
import { useApp } from '../context/AppContext';
import { titleCase, CATEGORIES } from '../lib/format';

export default function QuotePage() {
  const { user, toast } = useApp();
  const [params] = useSearchParams();
  const [services, setServices] = useState<Service[]>([]);
  const [busy, setBusy] = useState(false);
  const [doneId, setDoneId] = useState<number | null>(null);
  const [form, setForm] = useState({
    name: user?.name || '', email: user?.email || '', phone: user?.phone || '',
    service_id: params.get('service') || '', project_type: 'residential', location: '',
    budget_min: '', budget_max: '', area_sqft: '', timeline: '', message: '',
  });
  useEffect(() => { api<{ data: Service[] }>('/api/services').then((r) => setServices(r.data)).catch(() => {}); }, []);
  useEffect(() => { if (user) setForm((f) => ({ ...f, name: f.name || user.name, email: f.email || user.email, phone: f.phone || user.phone || '' })); }, [user]);
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (form.name.trim().length < 2) return toast('Please enter your name.', 'error');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return toast('Enter a valid email address.', 'error');
    if (form.location.trim().length < 2) return toast('Project location is required.', 'error');
    if (form.message.trim().length < 10) return toast('Please describe your project (at least 10 characters).', 'error');
    if (form.budget_min && form.budget_max && +form.budget_max < +form.budget_min) return toast('Maximum budget must exceed minimum budget.', 'error');
    setBusy(true);
    try {
      const r = await api<{ id: number; message: string }>('/api/quote-requests', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          service_id: form.service_id ? +form.service_id : undefined,
          budget_min: form.budget_min ? +form.budget_min : undefined,
          budget_max: form.budget_max ? +form.budget_max : undefined,
          area_sqft: form.area_sqft ? +form.area_sqft : undefined,
        }),
      });
      toast(r.message); setDoneId(r.id);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) { toast(err.message, 'error'); } finally { setBusy(false); }
  };
  return (<>
    <PageHero eyebrow="Free estimate" title="Request a Quote" text="Tell us about your project. Our estimators review every request and reply with a measured, itemised quotation — stored against your account if you are logged in." />
    <section className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_340px]">
      <div>
        {doneId !== null ? (
          <div className="card p-8 text-center sm:p-12">
            <CheckCircle2 className="mx-auto h-16 w-16 text-emerald-600" />
            <h2 className="mt-4 font-display text-4xl font-bold uppercase tracking-wide">Quote request #{doneId} received</h2>
            <p className="mx-auto mt-3 max-w-md text-coal/70">Our estimating team will review your project details and respond with a detailed quotation. {user ? 'You can track its status in your dashboard.' : 'Create an account with the same email to track it online.'}</p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              {user ? <Link to="/dashboard" className="btn-primary">Track in my dashboard</Link> : <Link to="/register" className="btn-primary">Create account to track</Link>}
              <button className="btn-ghost" onClick={() => setDoneId(null)}>Send another request</button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="card p-6 sm:p-8" noValidate>
            <div className="grid gap-5 sm:grid-cols-2">
              <div><label className="label" htmlFor="q-name">Your name *</label><input id="q-name" className="input" required value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Full name" /></div>
              <div><label className="label" htmlFor="q-email">Email *</label><input id="q-email" type="email" className="input" required value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="you@example.com" /></div>
              <div><label className="label" htmlFor="q-phone">Phone / WhatsApp</label><input id="q-phone" className="input" value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+92 3xx xxxxxxx" /></div>
              <div><label className="label" htmlFor="q-service">Service needed</label>
                <select id="q-service" className="input" value={form.service_id} onChange={(e) => set('service_id', e.target.value)}>
                  <option value="">Not sure / general construction</option>
                  {services.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
                </select></div>
              <div><label className="label" htmlFor="q-type">Project type *</label>
                <select id="q-type" className="input" value={form.project_type} onChange={(e) => set('project_type', e.target.value)}>
                  {[...CATEGORIES, 'other'].map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}
                </select></div>
              <div><label className="label" htmlFor="q-location">Project location *</label><input id="q-location" className="input" required value={form.location} onChange={(e) => set('location', e.target.value)} placeholder="Area, city — e.g. DHA Phase 6, Lahore" /></div>
              <div><label className="label" htmlFor="q-bmin">Budget from (Rs)</label><input id="q-bmin" type="number" min={0} className="input" value={form.budget_min} onChange={(e) => set('budget_min', e.target.value)} placeholder="e.g. 20000000" /></div>
              <div><label className="label" htmlFor="q-bmax">Budget up to (Rs)</label><input id="q-bmax" type="number" min={0} className="input" value={form.budget_max} onChange={(e) => set('budget_max', e.target.value)} placeholder="e.g. 30000000" /></div>
              <div><label className="label" htmlFor="q-area">Covered area (sq ft)</label><input id="q-area" type="number" min={0} className="input" value={form.area_sqft} onChange={(e) => set('area_sqft', e.target.value)} placeholder="e.g. 3600" /></div>
              <div><label className="label" htmlFor="q-timeline">Desired timeline</label><input id="q-timeline" className="input" value={form.timeline} onChange={(e) => set('timeline', e.target.value)} placeholder="e.g. Start within 2 months" /></div>
              <div className="sm:col-span-2"><label className="label" htmlFor="q-msg">Describe your project *</label>
                <textarea id="q-msg" rows={6} className="input" required value={form.message} onChange={(e) => set('message', e.target.value)}
                  placeholder="Plot size, floors, rooms, finish level, any drawings available…" /></div>
            </div>
            <button className="btn-primary mt-7 px-8 py-4 text-base" disabled={busy}><Send className="h-5 w-5" /> {busy ? 'Sending…' : 'Submit Quote Request'}</button>
            <p className="mt-3 text-xs text-coal/55">No spam, no obligation. Your details are stored securely and only used to prepare your quotation.</p>
          </form>
        )}
      </div>
      <aside className="space-y-4">
        {[
          [ClipboardCheck, 'Measured BOQ', 'Itemised bill of quantities — you see exactly what every rupee pays for.'],
          [Camera, 'Weekly photo reports', 'Once building starts, progress photos and milestones in your account.'],
          [ShieldCheck, 'Written warranty', 'Structural and workmanship warranties documented at handover.'],
        ].map(([Icon, t, d]: any) => (
          <div key={t} className="card p-6"><Icon className="h-8 w-8 text-safety" /><h3 className="mt-3 font-display text-2xl font-semibold uppercase tracking-wide">{t}</h3><p className="mt-1 text-sm text-coal/65">{d}</p></div>
        ))}
        <div className="bg-coal p-6 text-white">
          <h3 className="font-display text-2xl font-semibold uppercase tracking-wide">Prefer to talk?</h3>
          <p className="mt-2 text-sm text-white/70">Call +92 300 0000001 (Mon–Sat, 9am–7pm) or message us.</p>
          <Link to="/contact" className="btn-primary mt-4">Contact us</Link>
        </div>
      </aside>
    </section>
  </>);
}
