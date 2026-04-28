import { useState, useEffect } from 'react';
import {
  BarChart3, Users, Clock, AlertTriangle, TrendingUp, Building2,
  Loader2, UserX, CheckCircle2, Timer, Grid3x3, ChevronLeft, ChevronRight,
} from 'lucide-react';
import { getAnalytics, getHeatmap } from '../services/api';

const STATUS_COLORS = {
  present: 'bg-green-500/60 hover:bg-green-500/80',
  late: 'bg-orange-500/60 hover:bg-orange-500/80',
  absent: 'bg-red-500/30 hover:bg-red-500/50',
  weekoff: 'bg-gray-600/30 hover:bg-gray-600/50',
  holiday: 'bg-blue-500/40 hover:bg-blue-500/60',
  future: 'bg-white/5 hover:bg-white/10',
};

export default function Analytics() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState(30);
  const [tab, setTab] = useState('overview');
  const [heatmapData, setHeatmapData] = useState(null);
  const [heatmapMonth, setHeatmapMonth] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() + 1 };
  });
  const [heatmapLoading, setHeatmapLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    getAnalytics(period).then(setData).catch(() => {}).finally(() => setLoading(false));
  }, [period]);

  useEffect(() => {
    if (tab !== 'heatmap') return;
    setHeatmapLoading(true);
    getHeatmap(heatmapMonth.year, heatmapMonth.month)
      .then(setHeatmapData)
      .catch(() => {})
      .finally(() => setHeatmapLoading(false));
  }, [tab, heatmapMonth]);

  const changeMonth = (delta) => {
    let { year, month } = heatmapMonth;
    month += delta;
    if (month < 1) { month = 12; year -= 1; }
    if (month > 12) { month = 1; year += 1; }
    setHeatmapMonth({ year, month });
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-400" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-8 text-center text-gray-400">
        Failed to load analytics data.
      </div>
    );
  }

  const { overview, dailyCounts, departmentWise, lateComers, weeklyTrend } = data;
  const maxDaily = Math.max(...dailyCounts.map((d) => Number(d.total)), 1);
  const deptEntries = Object.entries(departmentWise).sort((a, b) => b[1] - a[1]);
  const maxDept = Math.max(...deptEntries.map(([, v]) => v), 1);

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold text-white">Analytics</h1>
        <div className="flex gap-1 bg-white/5 rounded-xl p-1 border border-white/10">
          <button onClick={() => setTab('overview')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm transition-all ${
              tab === 'overview' ? 'bg-white/10 text-white' : 'text-gray-400 hover:text-white'
            }`}>
            <BarChart3 className="w-4 h-4" /> Overview
          </button>
          <button onClick={() => setTab('heatmap')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm transition-all ${
              tab === 'heatmap' ? 'bg-white/10 text-white' : 'text-gray-400 hover:text-white'
            }`}>
            <Grid3x3 className="w-4 h-4" /> Heatmap
          </button>
        </div>
      </div>

      {tab === 'heatmap' ? (
        <HeatmapView data={heatmapData} loading={heatmapLoading} month={heatmapMonth} onChangeMonth={changeMonth} />
      ) : (
      <>
      <div className="flex items-center justify-end mb-6">
        <div className="flex gap-2">
          {[7, 14, 30].map((d) => (
            <button key={d} onClick={() => setPeriod(d)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                period === d ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' : 'bg-white/5 text-gray-400 border border-white/10 hover:bg-white/10'
              }`}>
              {d}D
            </button>
          ))}
        </div>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
        {[
          { label: 'Total Users', value: overview.totalUsers, icon: Users, color: 'blue', gradient: 'from-blue-500 to-cyan-400' },
          { label: 'Present Today', value: overview.todayPresent, icon: CheckCircle2, color: 'green', gradient: 'from-green-500 to-emerald-400' },
          { label: 'On Time', value: overview.todayOnTime, icon: Clock, color: 'purple', gradient: 'from-purple-500 to-violet-400' },
          { label: 'Late Today', value: overview.todayLate, icon: AlertTriangle, color: 'red', gradient: 'from-red-500 to-orange-400' },
          { label: 'Avg Rate', value: `${overview.attendanceRate}%`, icon: TrendingUp, color: 'amber', gradient: 'from-amber-500 to-yellow-400' },
        ].map((card) => (
          <div key={card.label} className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-5">
            <div className={`inline-flex p-2 rounded-lg bg-gradient-to-br ${card.gradient} mb-3`}>
              <card.icon className="w-4 h-4 text-white" />
            </div>
            <p className="text-2xl font-bold text-white">{card.value}</p>
            <p className="text-gray-500 text-xs mt-0.5">{card.label}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
        {/* Daily Attendance Chart */}
        <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-6">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-blue-400" />
            Daily Attendance
          </h2>
          {dailyCounts.length === 0 ? (
            <p className="text-gray-500 text-center py-8">No data for this period</p>
          ) : (
            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2">
              {dailyCounts.slice(-14).map((day) => {
                const total = Number(day.total);
                const late = Number(day.late || 0);
                const onTime = total - late;
                return (
                  <div key={day.date} className="flex items-center gap-3">
                    <span className="text-xs text-gray-500 w-20 shrink-0">
                      {new Date(day.date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    </span>
                    <div className="flex-1 h-6 bg-white/5 rounded-full overflow-hidden flex">
                      <div className="h-full bg-gradient-to-r from-green-500 to-emerald-400 transition-all duration-500"
                        style={{ width: `${(onTime / maxDaily) * 100}%` }} />
                      {late > 0 && (
                        <div className="h-full bg-gradient-to-r from-red-500 to-orange-400 transition-all duration-500"
                          style={{ width: `${(late / maxDaily) * 100}%` }} />
                      )}
                    </div>
                    <span className="text-xs text-white font-medium w-8 text-right">{total}</span>
                  </div>
                );
              })}
            </div>
          )}
          <div className="mt-3 flex items-center gap-4 text-xs text-gray-500">
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-full bg-gradient-to-r from-green-500 to-emerald-400" />
              On Time
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 rounded-full bg-gradient-to-r from-red-500 to-orange-400" />
              Late
            </div>
          </div>
        </div>

        {/* Department Breakdown */}
        <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-6">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Building2 className="w-5 h-5 text-purple-400" />
            Department - Today
          </h2>
          {deptEntries.length === 0 ? (
            <p className="text-gray-500 text-center py-8">No attendance today</p>
          ) : (
            <div className="space-y-3">
              {deptEntries.map(([dept, count]) => (
                <div key={dept}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm text-gray-300">{dept}</span>
                    <span className="text-sm text-white font-medium">{count}</span>
                  </div>
                  <div className="h-3 bg-white/5 rounded-full overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-purple-500 to-pink-400 rounded-full transition-all duration-500"
                      style={{ width: `${(count / maxDept) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Weekly Trend */}
        <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-6">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-emerald-400" />
            Weekly Trend
          </h2>
          <div className="flex items-end gap-4 h-40">
            {weeklyTrend.map((week) => {
              const maxWeek = Math.max(...weeklyTrend.map((w) => w.count), 1);
              const height = (week.count / maxWeek) * 100;
              return (
                <div key={week.week} className="flex-1 flex flex-col items-center gap-2">
                  <span className="text-xs text-white font-medium">{week.count}</span>
                  <div className="w-full bg-white/5 rounded-t-lg overflow-hidden" style={{ height: '120px' }}>
                    <div className="w-full bg-gradient-to-t from-emerald-500 to-teal-400 rounded-t-lg transition-all duration-500"
                      style={{ height: `${height}%`, marginTop: `${100 - height}%` }} />
                  </div>
                  <span className="text-xs text-gray-500">{week.week}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Top Late Comers */}
        <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-6">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <UserX className="w-5 h-5 text-red-400" />
            Frequent Late Comers
            <span className="text-xs text-gray-500 font-normal">({period} days)</span>
          </h2>
          {lateComers.length === 0 ? (
            <div className="text-center py-8">
              <CheckCircle2 className="w-10 h-10 text-green-500/30 mx-auto mb-2" />
              <p className="text-gray-500 text-sm">No late entries</p>
            </div>
          ) : (
            <div className="space-y-2">
              {lateComers.map((person, i) => (
                <div key={i} className="flex items-center justify-between p-3 bg-white/5 rounded-xl">
                  <div className="flex items-center gap-3">
                    <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                      i === 0 ? 'bg-red-500/20 text-red-400' : i === 1 ? 'bg-orange-500/20 text-orange-400' : 'bg-yellow-500/20 text-yellow-400'
                    }`}>
                      {i + 1}
                    </div>
                    <div>
                      <p className="text-white text-sm font-medium">{person.name}</p>
                      <p className="text-gray-500 text-xs">{person.department}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Timer className="w-3.5 h-3.5 text-red-400" />
                    <span className="text-red-400 text-sm font-medium">{person.lateCount}x</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      </>
      )}
    </div>
  );
}

function HeatmapView({ data, loading, month, onChangeMonth }) {
  if (loading) {
    return (
      <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-12 text-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-400 mx-auto" />
      </div>
    );
  }
  if (!data) {
    return <p className="text-gray-400 text-center py-12">No data</p>;
  }

  const monthName = new Date(month.year, month.month - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <button onClick={() => onChangeMonth(-1)}
          className="flex items-center gap-2 px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-white hover:bg-white/10 text-sm">
          <ChevronLeft className="w-4 h-4" /> Previous
        </button>
        <h2 className="text-xl font-bold text-white">{monthName}</h2>
        <button onClick={() => onChangeMonth(1)}
          className="flex items-center gap-2 px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-white hover:bg-white/10 text-sm">
          Next <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-3 flex-wrap text-xs">
        {[
          { k: 'present', label: 'Present' },
          { k: 'late', label: 'Late' },
          { k: 'absent', label: 'Absent' },
          { k: 'weekoff', label: 'Week Off' },
          { k: 'holiday', label: 'Holiday' },
          { k: 'future', label: 'Future' },
        ].map((l) => (
          <div key={l.k} className="flex items-center gap-1.5">
            <div className={`w-4 h-4 rounded ${STATUS_COLORS[l.k]}`} />
            <span className="text-gray-400">{l.label}</span>
          </div>
        ))}
      </div>

      <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-4 overflow-x-auto">
        {data.users.length === 0 ? (
          <p className="text-gray-400 text-center py-8">No employees</p>
        ) : (
          <table className="w-full">
            <thead>
              <tr>
                <th className="sticky left-0 bg-gray-950/50 backdrop-blur text-left text-xs text-gray-400 font-semibold px-3 py-2 min-w-[160px]">
                  Employee
                </th>
                {Array.from({ length: data.daysInMonth }, (_, i) => (
                  <th key={i + 1} className="text-xs text-gray-500 font-medium px-1 py-2 text-center w-8">
                    {i + 1}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.users.map((u) => (
                <tr key={u.userId} className="hover:bg-white/5">
                  <td className="sticky left-0 bg-gray-950/50 backdrop-blur text-sm text-white px-3 py-1.5 min-w-[160px]">
                    <p className="font-medium truncate">{u.name}</p>
                    <p className="text-gray-500 text-xs truncate">{u.department}</p>
                  </td>
                  {u.days.map((d) => (
                    <td key={d.day} className="px-0.5 py-1">
                      <div className={`w-7 h-7 rounded ${STATUS_COLORS[d.status]} transition-all cursor-pointer`}
                        title={`${d.date} — ${d.status}${d.hours ? ` • ${d.hours}h` : ''}`} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
