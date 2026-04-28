import { BrowserRouter as Router, Routes, Route, NavLink, Navigate, useNavigate } from 'react-router-dom';
import { Menu, X, LogOut, Timer, Shield } from 'lucide-react';
import { useState } from 'react';
import { AdminProvider, useAdmin } from './context/AdminContext';
import Dashboard from './pages/Dashboard';
import AdminLogin from './pages/AdminLogin';
import RegisterUser from './pages/RegisterUser';
import AttendanceCamera from './pages/AttendanceCamera';
import FingerprintAttendance from './pages/FingerprintAttendance';
import AttendanceRecords from './pages/AttendanceRecords';
import Analytics from './pages/Analytics';
import Settings from './pages/Settings';
import Leaves from './pages/Leaves';
import LiveRoster from './pages/LiveRoster';

function AdminRoute({ children }) {
  const { isAdmin, checking } = useAdmin();
  if (checking) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  if (!isAdmin) return <Navigate to="/admin-login" replace />;
  return children;
}

function AppContent() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { isAdmin, logout, sessionTimer } = useAdmin();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
    setMobileMenuOpen(false);
  };

  const formatTimer = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  // Admin sees full nav. Regular users only see Home (logo is clickable).
  const navLinks = isAdmin
    ? [
        { to: '/', label: 'Home' },
        { to: '/admin/register', label: 'Register' },
        { to: '/admin/live', label: 'Live' },
        { to: '/admin/leaves', label: 'Leaves' },
        { to: '/admin/records', label: 'Records' },
        { to: '/admin/analytics', label: 'Analytics' },
        { to: '/admin/settings', label: 'Settings' },
      ]
    : [];

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-950 via-gray-900 to-gray-950">
      <nav className="sticky top-0 z-50 backdrop-blur-xl bg-gray-950/80 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between h-16">
            <NavLink to="/" className="flex items-center gap-2.5 no-underline">
              <img src="/logo.png" alt="RRH" className="w-9 h-9 rounded-lg object-cover shadow-lg" />
              <span className="text-lg font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent tracking-wide">
                RRH ATTENDANCE
              </span>
              {isAdmin && (
                <span className="hidden sm:inline-flex items-center gap-1 ml-2 px-2 py-0.5 rounded-md bg-green-500/15 border border-green-500/30 text-green-400 text-xs font-medium">
                  <Shield className="w-3 h-3" /> Admin
                </span>
              )}
            </NavLink>

            <div className="hidden md:flex items-center gap-1">
              {navLinks.map((link) => (
                <NavLink key={link.to} to={link.to} end={link.to === '/'}
                  className={({ isActive }) =>
                    `px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200 no-underline ${
                      isActive ? 'bg-white/10 text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'
                    }`
                  }>
                  {link.label}
                </NavLink>
              ))}

              {isAdmin && (
                <div className="flex items-center gap-2 ml-2 pl-2 border-l border-white/10">
                  {sessionTimer > 0 && sessionTimer < 300 && (
                    <span className="flex items-center gap-1 text-xs text-amber-400 animate-pulse">
                      <Timer className="w-3 h-3" />
                      {formatTimer(sessionTimer)}
                    </span>
                  )}
                  <button onClick={handleLogout}
                    className="p-2 text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all"
                    title="Logout">
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Mobile menu toggle — only shown for admin (regular users don't need it) */}
            {isAdmin && (
              <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="md:hidden p-2 text-gray-400 hover:text-white transition-colors">
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            )}
          </div>
        </div>

        {mobileMenuOpen && isAdmin && (
          <div className="md:hidden border-t border-white/10 bg-gray-950/95 backdrop-blur-xl">
            <div className="px-4 py-3 space-y-1">
              {navLinks.map((link) => (
                <NavLink key={link.to} to={link.to} end={link.to === '/'}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `block px-4 py-2.5 rounded-lg text-sm font-medium transition-all no-underline ${
                      isActive ? 'bg-white/10 text-white' : 'text-gray-400 hover:text-white hover:bg-white/5'
                    }`
                  }>
                  {link.label}
                </NavLink>
              ))}
              <button onClick={handleLogout}
                className="w-full text-left px-4 py-2.5 rounded-lg text-sm text-red-400 hover:bg-red-500/10 transition-all">
                Logout Admin
              </button>
            </div>
          </div>
        )}
      </nav>

      <main className="pb-8">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/admin-login" element={<AdminLogin />} />
          <Route path="/attendance" element={<AttendanceCamera />} />
          <Route path="/fingerprint" element={<FingerprintAttendance />} />
          <Route path="/admin" element={<AdminRoute><Dashboard /></AdminRoute>} />
          <Route path="/admin/register" element={<AdminRoute><RegisterUser /></AdminRoute>} />
          <Route path="/admin/records" element={<AdminRoute><AttendanceRecords /></AdminRoute>} />
          <Route path="/admin/analytics" element={<AdminRoute><Analytics /></AdminRoute>} />
          <Route path="/admin/settings" element={<AdminRoute><Settings /></AdminRoute>} />
          <Route path="/admin/leaves" element={<AdminRoute><Leaves /></AdminRoute>} />
          <Route path="/admin/live" element={<AdminRoute><LiveRoster /></AdminRoute>} />
        </Routes>
      </main>
    </div>
  );
}

function App() {
  return (
    <Router>
      <AdminProvider>
        <AppContent />
      </AdminProvider>
    </Router>
  );
}

export default App;
