import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Layout } from './components/layout';
import Home from './pages/Home';
import { ServicesPage, ServiceDetailPage } from './pages/Services';
import { ProjectsPage, ProjectDetailPage } from './pages/Projects';
import { AboutPage, TeamPage, ContactPage } from './pages/Company';
import QuotePage from './pages/Quote';
import { LoginPage, RegisterPage } from './pages/Auth';
import DashboardPage from './pages/Dashboard';
import AdminPage from './pages/Admin';
import { useApp } from './context/AppContext';
import { EmptyState } from './components/ui';
import { Link } from 'react-router-dom';

function Protected({ children, adminOnly }: { children: React.ReactNode; adminOnly?: boolean }) {
  const { user, authLoading } = useApp();
  const location = useLocation();
  if (authLoading) return <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6"><div className="skeleton h-64" /></section>;
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  if (adminOnly && user.role !== 'admin') return (
    <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
      <EmptyState title="Admin access required" text="This area is for IronForge administrators only." />
      <p className="mt-6 text-center"><Link to="/dashboard" className="btn-primary">Go to my dashboard</Link></p>
    </section>
  );
  return <>{children}</>;
}

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/services" element={<ServicesPage />} />
        <Route path="/services/:slug" element={<ServiceDetailPage />} />
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/projects/:slug" element={<ProjectDetailPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/team" element={<TeamPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/quote" element={<QuotePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/dashboard" element={<Protected><DashboardPage /></Protected>} />
        <Route path="/admin" element={<Protected adminOnly><AdminPage /></Protected>} />
        <Route path="*" element={<section className="mx-auto max-w-7xl px-4 py-20 sm:px-6"><EmptyState title="Page not found" text="The page you are looking for does not exist." /><p className="mt-6 text-center"><Link to="/" className="btn-primary">Back home</Link></p></section>} />
      </Routes>
    </Layout>
  );
}
