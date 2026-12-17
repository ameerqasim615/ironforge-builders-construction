import { useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { HardHat, Menu, X, Phone, Mail, MapPin, LayoutDashboard, ShieldCheck, LogOut, FileText } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function Logo({ light }: { light?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label="IronForge Builders home">
      <span className="bg-safety p-2 text-white"><HardHat className="h-6 w-6" /></span>
      <span className={`font-display text-2xl font-bold uppercase leading-none tracking-wide ${light ? 'text-white' : 'text-coal'}`}>
        Iron<span className="text-safety">Forge</span>
        <span className={`block text-[10px] font-semibold tracking-[0.34em] ${light ? 'text-white/60' : 'text-coal/55'}`}>Builders</span>
      </span>
    </Link>
  );
}

const NAV = [
  { to: '/', label: 'Home' }, { to: '/services', label: 'Services' }, { to: '/projects', label: 'Projects' },
  { to: '/about', label: 'About' }, { to: '/team', label: 'Team' }, { to: '/contact', label: 'Contact' },
];

export function Layout({ children }: { children: ReactNode }) {
  const { user, logout } = useApp();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const isAdminArea = location.pathname.startsWith('/admin');
  if (isAdminArea) return <>{children}</>;
  return (
    <div className="flex min-h-screen flex-col">
      <div className="bg-coal text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs font-semibold sm:px-6">
          <span className="flex items-center gap-4">
            <a href="tel:+923000000001" className="flex items-center gap-1.5 hover:text-safety"><Phone className="h-3.5 w-3.5 text-safety" /> +92 300 0000001</a>
            <a href="mailto:hello@ironforge.demo" className="hidden items-center gap-1.5 hover:text-safety sm:flex"><Mail className="h-3.5 w-3.5 text-safety" /> hello@ironforge.demo</a>
          </span>
          <span className="hidden uppercase tracking-widest text-white/60 md:block">Licensed · Insured · 18 Years Building</span>
        </div>
        <div className="h-1 hazard" />
      </div>
      <header className="sticky top-0 z-50 border-b border-coal/10 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Logo />
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.to === '/'}
                className={({ isActive }) => `px-3.5 py-2 text-sm font-bold uppercase tracking-wide transition ${isActive ? 'bg-coal text-white' : 'text-coal/70 hover:bg-concrete hover:text-coal'}`}>{n.label}</NavLink>
            ))}
          </nav>
          <div className="hidden items-center gap-2 lg:flex">
            {user ? (<>
              <Link to={user.role === 'admin' ? '/admin' : '/dashboard'} className="btn-ghost px-4 py-2">
                {user.role === 'admin' ? <ShieldCheck className="h-4 w-4 text-safety" /> : <LayoutDashboard className="h-4 w-4 text-safety" />}
                {user.role === 'admin' ? 'Admin' : 'My Dashboard'}
              </Link>
              <button className="btn-ghost px-3 py-2" onClick={() => { logout(); navigate('/'); }} aria-label="Log out"><LogOut className="h-4 w-4" /></button>
            </>) : (<>
              <Link to="/login" className="btn-ghost px-4 py-2">Log in</Link>
              <Link to="/register" className="btn-ghost px-4 py-2">Register</Link>
            </>)}
            <Link to="/quote" className="btn-primary px-5 py-2.5"><FileText className="h-4 w-4" /> Get a Quote</Link>
          </div>
          <button className="border-2 border-coal/20 p-2 lg:hidden" onClick={() => setOpen(!open)} aria-label="Toggle menu" aria-expanded={open}>
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
        {open && (
          <nav className="border-t border-coal/10 bg-white px-4 py-3 lg:hidden" aria-label="Mobile">
            <div className="grid gap-1">
              {NAV.map((n) => <NavLink key={n.to} to={n.to} end={n.to === '/'} onClick={() => setOpen(false)} className={({ isActive }) => `px-3 py-2.5 font-display text-xl font-semibold uppercase tracking-wide ${isActive ? 'bg-coal text-white' : ''}`}>{n.label}</NavLink>)}
              <Link to="/quote" onClick={() => setOpen(false)} className="btn-primary mt-2">Get a Quote</Link>
              {user ? (<>
                <Link to={user.role === 'admin' ? '/admin' : '/dashboard'} onClick={() => setOpen(false)} className="btn-dark">{user.role === 'admin' ? 'Admin Panel' : 'My Dashboard'}</Link>
                <button className="btn-ghost" onClick={() => { logout(); setOpen(false); navigate('/'); }}>Log out ({user.name})</button>
              </>) : (<div className="grid grid-cols-2 gap-2"><Link to="/login" onClick={() => setOpen(false)} className="btn-ghost">Log in</Link><Link to="/register" onClick={() => setOpen(false)} className="btn-dark">Register</Link></div>)}
            </div>
          </nav>
        )}
      </header>
      <main className="flex-1">{children}</main>
      <footer className="bg-coal text-white">
        <div className="h-1.5 hazard" />
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-2 lg:grid-cols-4">
          <div>
            <Logo light />
            <p className="mt-4 text-sm leading-relaxed text-white/65">Full-service construction company for homes, commercial buildings, industrial facilities and renovations — with transparent quotations and milestone tracking on every project.</p>
          </div>
          <div>
            <h4 className="font-display text-lg font-semibold uppercase tracking-wide">Company</h4>
            <ul className="mt-4 space-y-2 text-sm text-white/70">
              <li><Link className="hover:text-safety" to="/about">About & profile</Link></li>
              <li><Link className="hover:text-safety" to="/team">Our team</Link></li>
              <li><Link className="hover:text-safety" to="/projects">Project portfolio</Link></li>
              <li><Link className="hover:text-safety" to="/quote">Request a quote</Link></li>
              <li><Link className="hover:text-safety" to="/contact">Contact us</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="font-display text-lg font-semibold uppercase tracking-wide">Services</h4>
            <ul className="mt-4 space-y-2 text-sm text-white/70">
              <li><Link className="hover:text-safety" to="/services/residential-construction">Residential construction</Link></li>
              <li><Link className="hover:text-safety" to="/services/commercial-construction">Commercial construction</Link></li>
              <li><Link className="hover:text-safety" to="/services/renovation-remodeling">Renovation & remodeling</Link></li>
              <li><Link className="hover:text-safety" to="/services/interior-fit-out">Interior fit-out</Link></li>
              <li><Link className="hover:text-safety" to="/services">All services</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="font-display text-lg font-semibold uppercase tracking-wide">Head Office</h4>
            <ul className="mt-4 space-y-3 text-sm text-white/70">
              <li className="flex gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-safety" /> 14 Industrial Estate Road, Lahore, Pakistan</li>
              <li className="flex gap-2"><Phone className="mt-0.5 h-4 w-4 shrink-0 text-safety" /> +92 300 0000001</li>
              <li className="flex gap-2"><Mail className="mt-0.5 h-4 w-4 shrink-0 text-safety" /> hello@ironforge.demo</li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10 py-5 text-center text-xs text-white/50">© {new Date().getFullYear()} IronForge Builders. Demo portfolio project — data shown is sample data.</div>
      </footer>
    </div>
  );
}

export function PageHero({ eyebrow, title, text }: { eyebrow: string; title: string; text?: string }) {
  return (
    <section className="blueprint bg-coal text-white">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="rise mt-2 max-w-3xl font-display text-4xl font-bold uppercase break-words sm:text-5xl leading-[1.02] tracking-wide sm:text-6xl">{title}</h1>
        {text && <p className="mt-4 max-w-2xl text-white/70">{text}</p>}
      </div>
      <div className="h-1.5 hazard" />
    </section>
  );
}
