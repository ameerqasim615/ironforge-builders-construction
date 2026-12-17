import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { HardHat, LogIn, UserPlus } from 'lucide-react';
import { useApp } from '../context/AppContext';

function Shell({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <section className="blueprint bg-coal px-4 py-14 sm:px-6">
      <div className="card mx-auto max-w-md p-7 sm:p-9">
        <span className="inline-block bg-safety p-2.5 text-white"><HardHat className="h-7 w-7" /></span>
        <h1 className="mt-4 font-display text-4xl font-bold uppercase tracking-wide">{title}</h1>
        <p className="mt-1 text-sm text-coal/65">{sub}</p>
        {children}
      </div>
    </section>
  );
}

export function LoginPage() {
  const { login, toast } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return toast('Enter a valid email address.', 'error');
    if (!password) return toast('Enter your password.', 'error');
    setBusy(true);
    try {
      const u = await login(email.trim(), password);
      toast(`Welcome back, ${u.name}.`);
      navigate((location.state as any)?.from || (u.role === 'admin' ? '/admin' : '/dashboard'));
    } catch (err: any) { toast(err.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <Shell title="Log in" sub="Track your quotes, project milestones and messages.">
      <form onSubmit={submit} className="mt-6 space-y-5" noValidate>
        <div><label className="label" htmlFor="l-email">Email</label><input id="l-email" type="email" autoComplete="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></div>
        <div><label className="label" htmlFor="l-pass">Password</label><input id="l-pass" type="password" autoComplete="current-password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Your password" /></div>
        <button className="btn-primary w-full py-3.5" disabled={busy}><LogIn className="h-4 w-4" /> {busy ? 'Logging in…' : 'Log in'}</button>
      </form>
      <p className="mt-5 text-center text-sm text-coal/65">New to IronForge? <Link to="/register" className="font-bold text-safetydark underline">Create an account</Link></p>
    </Shell>
  );
}

export function RegisterPage() {
  const { register, toast } = useApp();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '', company: '' });
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (form.name.trim().length < 2) return toast('Please enter your name.', 'error');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return toast('Enter a valid email address.', 'error');
    if (form.password.length < 8) return toast('Password must be at least 8 characters.', 'error');
    setBusy(true);
    try {
      const u = await register(form.name.trim(), form.email.trim(), form.password, form.phone || undefined, form.company || undefined);
      toast(`Account created. Welcome, ${u.name}.`);
      navigate('/dashboard');
    } catch (err: any) { toast(err.message, 'error'); } finally { setBusy(false); }
  };
  return (
    <Shell title="Create account" sub="Request quotes and track your construction project online.">
      <form onSubmit={submit} className="mt-6 space-y-5" noValidate>
        <div><label className="label" htmlFor="r-name">Full name *</label><input id="r-name" autoComplete="name" className="input" value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Your name" /></div>
        <div><label className="label" htmlFor="r-email">Email *</label><input id="r-email" type="email" autoComplete="email" className="input" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="you@example.com" /></div>
        <div><label className="label" htmlFor="r-pass">Password * (min 8 characters)</label><input id="r-pass" type="password" autoComplete="new-password" className="input" value={form.password} onChange={(e) => set('password', e.target.value)} placeholder="Choose a password" /></div>
        <div><label className="label" htmlFor="r-phone">Phone / WhatsApp</label><input id="r-phone" autoComplete="tel" className="input" value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+92 3xx xxxxxxx" /></div>
        <div><label className="label" htmlFor="r-company">Company (optional)</label><input id="r-company" autoComplete="organization" className="input" value={form.company} onChange={(e) => set('company', e.target.value)} placeholder="Your company" /></div>
        <button className="btn-primary w-full py-3.5" disabled={busy}><UserPlus className="h-4 w-4" /> {busy ? 'Creating…' : 'Create account'}</button>
      </form>
      <p className="mt-5 text-center text-sm text-coal/65">Already have an account? <Link to="/login" className="font-bold text-safetydark underline">Log in</Link></p>
    </Shell>
  );
}
