import { Link, useNavigate } from 'react-router-dom';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Autoplay, Pagination } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/pagination';
import {
  UserPlus, Camera, ClipboardList, Shield, Fingerprint,
  LogOut, BarChart3, Settings as SettingsIcon, Timer, ArrowRight,
  CalendarCheck, Radio,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';

export default function Dashboard() {
  const { isAdmin, adminInfo, logout, sessionTimer } = useAdmin();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const formatTimer = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  if (!isAdmin) return <UserDashboard />;
  return <AdminDashboard adminInfo={adminInfo} sessionTimer={sessionTimer} onLogout={handleLogout} formatTimer={formatTimer} />;
}

// ============ USER DASHBOARD — simple & clean ============
function UserDashboard() {
  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';
  const dateStr = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  return (
    <div className="min-h-[85vh] flex flex-col justify-center px-4">
      {/* Hero */}
      <div className="text-center pt-8 pb-10">
        <div className="inline-flex items-center gap-4 mb-6">
          <img src="/logo.png" alt="RRH" className="w-16 h-16 rounded-2xl object-cover shadow-lg shadow-purple-500/25" />
          <div className="text-left">
            <h1 className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 bg-clip-text text-transparent tracking-wide">
              RRH ATTENDANCE
            </h1>
            <p className="text-gray-500 text-sm">{dateStr}</p>
          </div>
        </div>
        <h2 className="text-2xl text-white font-light">{greeting} 👋</h2>
        <p className="text-gray-400 mt-2">Mark your attendance to get started</p>
      </div>

      {/* Two big action cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-3xl mx-auto w-full">
        <Link to="/attendance" className="group no-underline">
          <div className="relative overflow-hidden backdrop-blur-xl bg-gradient-to-br from-purple-500/10 to-pink-500/5 border border-white/10 rounded-3xl p-10 h-[280px] flex flex-col justify-between hover:border-purple-400/40 hover:scale-[1.02] transition-all duration-300 shadow-xl hover:shadow-purple-500/20">
            <div className="absolute -top-20 -right-20 w-48 h-48 bg-gradient-to-br from-purple-500 to-pink-500 rounded-full opacity-20 blur-3xl group-hover:opacity-30 transition-opacity" />
            <div className="relative">
              <div className="inline-flex p-4 rounded-2xl bg-gradient-to-br from-purple-500 to-pink-400 mb-5 shadow-lg">
                <Camera className="w-10 h-10 text-white" />
              </div>
              <h3 className="text-3xl font-bold text-white mb-2">Face Attendance</h3>
              <p className="text-gray-400 leading-relaxed">Just stand in front of the camera</p>
            </div>
            <div className="relative flex items-center gap-2 text-purple-300 group-hover:text-white transition-colors font-medium">
              Start <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </div>
          </div>
        </Link>

        <Link to="/fingerprint" className="group no-underline">
          <div className="relative overflow-hidden backdrop-blur-xl bg-gradient-to-br from-orange-500/10 to-amber-500/5 border border-white/10 rounded-3xl p-10 h-[280px] flex flex-col justify-between hover:border-orange-400/40 hover:scale-[1.02] transition-all duration-300 shadow-xl hover:shadow-orange-500/20">
            <div className="absolute -top-20 -right-20 w-48 h-48 bg-gradient-to-br from-orange-500 to-amber-400 rounded-full opacity-20 blur-3xl group-hover:opacity-30 transition-opacity" />
            <div className="relative">
              <div className="inline-flex p-4 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-400 mb-5 shadow-lg">
                <Fingerprint className="w-10 h-10 text-white" />
              </div>
              <h3 className="text-3xl font-bold text-white mb-2">Fingerprint</h3>
              <p className="text-gray-400 leading-relaxed">Scan your fingerprint to check in</p>
            </div>
            <div className="relative flex items-center gap-2 text-orange-300 group-hover:text-white transition-colors font-medium">
              Start <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </div>
          </div>
        </Link>
      </div>

      <div className="text-center mt-12">
        <p className="text-gray-600 text-xs">
          Secure &bull; Fast &bull; Contactless
        </p>
      </div>
    </div>
  );
}

// ============ ADMIN DASHBOARD — rich carousel ============
function AdminDashboard({ adminInfo, sessionTimer, onLogout, formatTimer }) {
  const cards = [
    { title: 'Register User', description: 'Add new employee with face, fingerprint & details', icon: UserPlus, to: '/admin/register', gradient: 'from-blue-500 to-cyan-400', bg: 'from-blue-500/10 to-cyan-500/5' },
    { title: 'Live Roster', description: "See who's in office right now, auto-refreshing", icon: Radio, to: '/admin/live', gradient: 'from-rose-500 to-pink-400', bg: 'from-rose-500/10 to-pink-500/5' },
    { title: 'Leaves', description: 'Approve sick/casual/paid leave requests', icon: CalendarCheck, to: '/admin/leaves', gradient: 'from-teal-500 to-green-400', bg: 'from-teal-500/10 to-green-500/5' },
    { title: 'Records', description: 'View, filter & export attendance history', icon: ClipboardList, to: '/admin/records', gradient: 'from-emerald-500 to-teal-400', bg: 'from-emerald-500/10 to-teal-500/5' },
    { title: 'Analytics', description: 'Charts, heatmap, late reports & insights', icon: BarChart3, to: '/admin/analytics', gradient: 'from-violet-500 to-indigo-400', bg: 'from-violet-500/10 to-indigo-500/5' },
    { title: 'Settings', description: 'Shifts, holidays, office hours & timezone', icon: SettingsIcon, to: '/admin/settings', gradient: 'from-gray-400 to-slate-400', bg: 'from-gray-500/10 to-slate-500/5' },
    { title: 'Face Attendance', description: 'Open the live attendance camera', icon: Camera, to: '/attendance', gradient: 'from-purple-500 to-pink-400', bg: 'from-purple-500/10 to-pink-500/5' },
    { title: 'Fingerprint', description: 'Open the fingerprint attendance page', icon: Fingerprint, to: '/fingerprint', gradient: 'from-orange-500 to-amber-400', bg: 'from-orange-500/10 to-amber-500/5' },
  ];

  return (
    <div className="min-h-[85vh] flex flex-col">
      {/* Header */}
      <div className="text-center pt-10 pb-6 px-4">
        <div className="inline-flex items-center gap-3 mb-4">
          <img src="/logo.png" alt="RRH" className="w-14 h-14 rounded-2xl object-cover shadow-lg" />
          <h1 className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-blue-400 via-purple-400 to-pink-400 bg-clip-text text-transparent tracking-wide">
            Admin Dashboard
          </h1>
        </div>
        <div className="flex items-center justify-center gap-3 flex-wrap">
          {adminInfo && (
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-green-500/10 border border-green-500/30 text-green-400 text-sm font-medium">
              <Shield className="w-3.5 h-3.5" />
              {adminInfo.name || adminInfo.email}
            </div>
          )}
          {sessionTimer > 0 && sessionTimer < 300 && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-medium animate-pulse">
              <Timer className="w-3 h-3" />
              {formatTimer(sessionTimer)}
            </div>
          )}
        </div>
      </div>

      {/* Carousel */}
      <div className="w-full max-w-6xl mx-auto px-4 py-6">
        <Swiper
          modules={[Autoplay, Pagination]}
          spaceBetween={24}
          slidesPerView={1.2}
          loop={cards.length > 3}
          autoplay={{ delay: 3500, disableOnInteraction: false, pauseOnMouseEnter: true }}
          pagination={{ clickable: true, dynamicBullets: true }}
          breakpoints={{
            480: { slidesPerView: 1.5 },
            640: { slidesPerView: 2.2 },
            900: { slidesPerView: 3 },
            1200: { slidesPerView: 3.5 },
          }}
          className="dashboard-swiper !pb-12"
        >
          {cards.map((card) => (
            <SwiperSlide key={card.title + card.to}>
              <Link to={card.to} className="block no-underline group">
                <div className={`relative overflow-hidden backdrop-blur-xl bg-gradient-to-br ${card.bg} border border-white/10 rounded-2xl p-7 h-[220px] flex flex-col justify-between hover:border-white/25 hover:scale-[1.03] transition-all duration-300 shadow-lg hover:shadow-2xl`}>
                  <div className={`absolute -top-12 -right-12 w-32 h-32 bg-gradient-to-br ${card.gradient} rounded-full opacity-20 blur-2xl group-hover:opacity-30 transition-opacity duration-300`} />
                  <div>
                    <div className={`inline-flex p-3 rounded-xl bg-gradient-to-br ${card.gradient} mb-4 shadow-lg`}>
                      <card.icon className="w-6 h-6 text-white" />
                    </div>
                    <h3 className="text-xl font-semibold text-white mb-1.5">{card.title}</h3>
                    <p className="text-gray-400 text-sm leading-relaxed">{card.description}</p>
                  </div>
                  <div className="flex items-center gap-1.5 text-gray-500 group-hover:text-white transition-colors text-sm mt-3">
                    Open <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </Link>
            </SwiperSlide>
          ))}
        </Swiper>
      </div>

      {/* Quick stats grid — direct links for faster access */}
      <div className="max-w-6xl mx-auto w-full px-4 mb-8">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <QuickLink to="/admin/live" icon={Radio} label="Who's In" color="rose" />
          <QuickLink to="/admin/leaves" icon={CalendarCheck} label="Leaves" color="teal" />
          <QuickLink to="/admin/records" icon={ClipboardList} label="Records" color="emerald" />
          <QuickLink to="/admin/analytics" icon={BarChart3} label="Analytics" color="violet" />
        </div>
      </div>

      <div className="flex flex-col items-center gap-3 pb-8">
        <button onClick={onLogout}
          className="flex items-center gap-2 px-5 py-2.5 text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded-xl transition-all text-sm border border-transparent hover:border-red-500/20">
          <LogOut className="w-4 h-4" />
          Logout Admin
        </button>
        <p className="text-gray-600 text-xs">RRH Attendance &bull; Admin Panel</p>
      </div>
    </div>
  );
}

const QUICK_STYLES = {
  rose: 'hover:bg-rose-500/10 hover:border-rose-500/30 hover:text-rose-400',
  teal: 'hover:bg-teal-500/10 hover:border-teal-500/30 hover:text-teal-400',
  emerald: 'hover:bg-emerald-500/10 hover:border-emerald-500/30 hover:text-emerald-400',
  violet: 'hover:bg-violet-500/10 hover:border-violet-500/30 hover:text-violet-400',
};

function QuickLink({ to, icon: Icon, label, color }) {
  return (
    <Link to={to}
      className={`flex items-center justify-center gap-2 px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-gray-400 transition-all no-underline ${QUICK_STYLES[color]}`}>
      <Icon className="w-4 h-4" />
      <span className="text-sm font-medium">{label}</span>
    </Link>
  );
}
