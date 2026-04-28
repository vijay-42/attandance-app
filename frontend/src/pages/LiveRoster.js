import { useState, useEffect, useCallback } from 'react';
import { Users, LogOut, Clock, Loader2, RefreshCw, Building2, ChevronDown } from 'lucide-react';
import { getLiveRoster } from '../services/api';

const API_BASE = (process.env.REACT_APP_API_URL || 'http://localhost:5001/api').replace('/api', '');

export default function LiveRoster() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [showLeft, setShowLeft] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await getLiveRoster();
      setData(d);
    } catch (err) {}
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = setInterval(load, 15000); // refresh every 15s
    return () => clearInterval(id);
  }, [autoRefresh, load]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-400" />
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div>
          <h1 className="text-3xl font-bold text-white">Live Office Roster</h1>
          <p className="text-gray-400 text-sm mt-1">Who's here right now • Refreshes every 15s</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setAutoRefresh(!autoRefresh)}
            className={`flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium transition-all ${
              autoRefresh ? 'bg-green-500/20 text-green-400 border border-green-500/30' : 'bg-white/5 text-gray-400 border border-white/10'
            }`}>
            <div className={`w-2 h-2 rounded-full ${autoRefresh ? 'bg-green-400 animate-pulse' : 'bg-gray-500'}`} />
            Live
          </button>
          <button onClick={load} className="p-2 bg-white/10 text-white rounded-xl hover:bg-white/20 transition-all" title="Refresh">
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-5">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-green-500/20 rounded-lg">
              <Users className="w-5 h-5 text-green-400" />
            </div>
            <div>
              <p className="text-3xl font-bold text-white">{data.inOffice.length}</p>
              <p className="text-gray-500 text-sm">In Office Now</p>
            </div>
          </div>
        </div>
        <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-5">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-orange-500/20 rounded-lg">
              <LogOut className="w-5 h-5 text-orange-400" />
            </div>
            <div>
              <p className="text-3xl font-bold text-white">{data.leftOffice.length}</p>
              <p className="text-gray-500 text-sm">Already Left</p>
            </div>
          </div>
        </div>
        <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-5">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-500/20 rounded-lg">
              <Clock className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <p className="text-3xl font-bold text-white">{data.total}</p>
              <p className="text-gray-500 text-sm">Total Today</p>
            </div>
          </div>
        </div>
      </div>

      {/* In Office */}
      <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-6 mb-4">
        <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
          Currently in Office ({data.inOffice.length})
        </h2>
        {data.inOffice.length === 0 ? (
          <p className="text-gray-400 text-center py-6">Nobody is currently in the office</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {data.inOffice.map((r) => <RosterCard key={r.id} record={r} inOffice />)}
          </div>
        )}
      </div>

      {/* Left Office (collapsible) */}
      <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
        <button onClick={() => setShowLeft(!showLeft)}
          className="w-full flex items-center justify-between p-6 hover:bg-white/5 transition-all">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <LogOut className="w-5 h-5 text-orange-400" />
            Already Left ({data.leftOffice.length})
          </h2>
          <ChevronDown className={`w-5 h-5 text-gray-400 transition-transform ${showLeft ? 'rotate-180' : ''}`} />
        </button>
        {showLeft && data.leftOffice.length > 0 && (
          <div className="px-6 pb-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {data.leftOffice.map((r) => <RosterCard key={r.id} record={r} />)}
          </div>
        )}
      </div>
    </div>
  );
}

function RosterCard({ record, inOffice = false }) {
  const user = record.User;
  const checkInTime = record.time;

  return (
    <div className={`flex items-center gap-3 p-3 rounded-xl border transition-all ${
      inOffice ? 'bg-green-500/5 border-green-500/20' : 'bg-white/5 border-white/5'
    }`}>
      {user?.photoPath ? (
        <img src={`${API_BASE}/uploads/${user.photoPath}`} alt={user.name}
          className="w-12 h-12 rounded-full object-cover border-2 border-white/20 shrink-0"
          onError={(e) => { e.target.style.display = 'none'; }} />
      ) : (
        <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center text-white font-semibold shrink-0">
          {user?.name?.charAt(0).toUpperCase()}
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-white font-medium text-sm truncate">{user?.name}</p>
        <div className="flex items-center gap-2 text-xs text-gray-500 flex-wrap">
          <span className="flex items-center gap-1">
            <Building2 className="w-3 h-3" /> {user?.department}
          </span>
          {user?.Shift && (
            <span className="px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300">
              {user.Shift.name}
            </span>
          )}
        </div>
        <p className={`text-xs mt-0.5 ${inOffice ? 'text-green-400' : 'text-gray-500'}`}>
          In: {checkInTime}
          {record.checkOutTime && ` • Out: ${record.checkOutTime}`}
          {' • '}<strong>{record.hoursElapsed}h</strong>
        </p>
      </div>
    </div>
  );
}
