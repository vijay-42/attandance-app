import { useState, useEffect, useCallback } from 'react';
import * as XLSX from 'xlsx';
import { ClipboardList, Search, Calendar, FileSpreadsheet, Loader2, Users, Building2, AlertTriangle, IdCard } from 'lucide-react';
import { getAttendance, getDepartments } from '../services/api';

export default function AttendanceRecords() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dateFilter, setDateFilter] = useState('');
  const [nameFilter, setNameFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [lateOnly, setLateOnly] = useState(false);
  const [departments, setDepartments] = useState([]);
  const [exportMonth, setExportMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });

  useEffect(() => {
    getDepartments().then(setDepartments).catch(() => {});
  }, []);

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (dateFilter) params.date = dateFilter;
      if (nameFilter) params.name = nameFilter;
      if (deptFilter) params.department = deptFilter;
      if (lateOnly) params.lateOnly = 'true';
      const data = await getAttendance(params);
      setRecords(data);
    } catch (err) {
      console.error('Failed to fetch records:', err);
    }
    setLoading(false);
  }, [dateFilter, nameFilter, deptFilter, lateOnly]);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  // ---------- Excel export helpers ----------
  const styleHeaderRow = (ws, colCount) => {
    const range = XLSX.utils.decode_range(ws['!ref']);
    for (let c = 0; c < colCount; c++) {
      const cell = XLSX.utils.encode_cell({ r: 0, c });
      if (ws[cell]) {
        ws[cell].s = {
          font: { bold: true, color: { rgb: 'FFFFFF' } },
          fill: { fgColor: { rgb: '3B82F6' } },
          alignment: { horizontal: 'center', vertical: 'center' },
        };
      }
    }
    void range;
  };

  const exportDailyExcel = async () => {
    // Use selected date, fallback to today
    const targetDate = dateFilter || new Date().toISOString().split('T')[0];
    let dailyRecords = records;
    if (!dateFilter) {
      dailyRecords = records.filter((r) => r.date === targetDate);
    }

    if (dailyRecords.length === 0) {
      alert(`No records for ${targetDate}`);
      return;
    }

    const rows = dailyRecords.map((r, i) => ({
      '#': i + 1,
      'Employee ID': r.User?.employeeId || '-',
      Name: r.User?.name || 'Unknown',
      Department: r.User?.department || '-',
      Date: r.date,
      'Check In': r.time || '-',
      'Check Out': r.checkOutTime || '-',
      'Total Hours': r.totalHours || 0,
      Status: r.isLate ? 'Late' : 'On Time',
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    ws['!cols'] = [
      { wch: 5 }, { wch: 14 }, { wch: 22 }, { wch: 16 },
      { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 10 },
    ];
    styleHeaderRow(ws, 9);

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Daily Attendance');
    XLSX.writeFile(wb, `RRH_Daily_${targetDate}.xlsx`);
  };

  const exportMonthlyExcel = async () => {
    const [year, month] = exportMonth.split('-').map(Number);
    const monthStart = `${year}-${String(month).padStart(2, '0')}-01`;
    const lastDay = new Date(year, month, 0).getDate();
    const monthEnd = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

    // Fetch all records for the month (ignore current filters for monthly export)
    const monthRecords = await getAttendance({});
    const filtered = monthRecords.filter((r) => r.date >= monthStart && r.date <= monthEnd);

    if (filtered.length === 0) {
      alert(`No records for ${exportMonth}`);
      return;
    }

    // === Sheet 1: Summary per employee ===
    const summary = {};
    filtered.forEach((r) => {
      const key = r.userId;
      if (!summary[key]) {
        summary[key] = {
          employeeId: r.User?.employeeId || '-',
          name: r.User?.name || 'Unknown',
          department: r.User?.department || '-',
          daysPresent: 0,
          totalHours: 0,
          lateCount: 0,
          onTimeCount: 0,
        };
      }
      summary[key].daysPresent += 1;
      summary[key].totalHours += Number(r.totalHours || 0);
      if (r.isLate) summary[key].lateCount += 1;
      else summary[key].onTimeCount += 1;
    });

    const summaryRows = Object.values(summary)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((s, i) => ({
        '#': i + 1,
        'Employee ID': s.employeeId,
        Name: s.name,
        Department: s.department,
        'Days Present': s.daysPresent,
        'Total Hours': Math.round(s.totalHours * 100) / 100,
        'On Time': s.onTimeCount,
        'Late': s.lateCount,
        'Punctuality %': s.daysPresent > 0
          ? Math.round((s.onTimeCount / s.daysPresent) * 100) + '%'
          : '0%',
      }));

    const summaryWs = XLSX.utils.json_to_sheet(summaryRows);
    summaryWs['!cols'] = [
      { wch: 5 }, { wch: 14 }, { wch: 22 }, { wch: 16 },
      { wch: 13 }, { wch: 12 }, { wch: 10 }, { wch: 8 }, { wch: 14 },
    ];
    styleHeaderRow(summaryWs, 9);

    // === Sheet 2: Raw daily records ===
    const rawRows = filtered
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((r, i) => ({
        '#': i + 1,
        'Employee ID': r.User?.employeeId || '-',
        Name: r.User?.name || 'Unknown',
        Department: r.User?.department || '-',
        Date: r.date,
        'Check In': r.time || '-',
        'Check Out': r.checkOutTime || '-',
        'Hours': r.totalHours || 0,
        Status: r.isLate ? 'Late' : 'On Time',
      }));

    const rawWs = XLSX.utils.json_to_sheet(rawRows);
    rawWs['!cols'] = [
      { wch: 5 }, { wch: 14 }, { wch: 22 }, { wch: 16 },
      { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 10 }, { wch: 10 },
    ];
    styleHeaderRow(rawWs, 9);

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, summaryWs, 'Summary');
    XLSX.utils.book_append_sheet(wb, rawWs, 'Daily Records');
    XLSX.writeFile(wb, `RRH_Monthly_${exportMonth}.xlsx`);
  };

  const todayStr = new Date().toISOString().split('T')[0];
  const lateCount = records.filter((r) => r.isLate).length;

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-8 gap-4">
        <h1 className="text-3xl font-bold text-white">Attendance Records</h1>
        <div className="flex gap-2 flex-wrap items-center">
          <button onClick={exportDailyExcel} disabled={records.length === 0}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-green-500 to-emerald-400 text-white font-medium rounded-xl hover:scale-[1.02] transition-all disabled:opacity-50 disabled:cursor-not-allowed">
            <FileSpreadsheet className="w-4 h-4" />
            Daily Excel
          </button>
          <input type="month" value={exportMonth} onChange={(e) => setExportMonth(e.target.value)}
            className="px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-white text-sm focus:outline-none focus:border-blue-400/50 transition-all" />
          <button onClick={exportMonthlyExcel}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-500 to-indigo-400 text-white font-medium rounded-xl hover:scale-[1.02] transition-all">
            <FileSpreadsheet className="w-4 h-4" />
            Monthly Excel
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-6 mb-6">
        <div className="flex flex-col sm:flex-row gap-4 flex-wrap">
          <div className="flex-1 relative min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <input type="text" placeholder="Search by name..." value={nameFilter} onChange={(e) => setNameFilter(e.target.value)}
              className="w-full pl-10 pr-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-blue-400/50 focus:ring-1 focus:ring-blue-400/50 transition-all" />
          </div>
          <div className="relative">
            <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)}
              className="pl-10 pr-8 py-3 bg-white/5 border border-white/10 rounded-xl text-white focus:outline-none focus:border-blue-400/50 transition-all appearance-none">
              <option value="" className="bg-gray-900">All Depts</option>
              {departments.map((d) => (
                <option key={d} value={d} className="bg-gray-900">{d}</option>
              ))}
            </select>
          </div>
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <input type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)}
              className="pl-10 pr-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white focus:outline-none focus:border-blue-400/50 transition-all" />
          </div>
          <button onClick={() => setLateOnly(!lateOnly)}
            className={`flex items-center gap-2 px-4 py-3 rounded-xl transition-all text-sm font-medium ${
              lateOnly ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-white/5 text-gray-400 border border-white/10 hover:bg-white/10'
            }`}>
            <AlertTriangle className="w-4 h-4" />
            Late Only
          </button>
          {(dateFilter || nameFilter || deptFilter || lateOnly) && (
            <button onClick={() => { setDateFilter(''); setNameFilter(''); setDeptFilter(''); setLateOnly(false); }}
              className="px-4 py-3 bg-white/10 text-gray-300 rounded-xl hover:bg-white/20 transition-all">
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 mb-6">
        <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-4">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-blue-500/20 rounded-lg">
              <ClipboardList className="w-4 h-4 text-blue-400" />
            </div>
            <div>
              <p className="text-xl font-bold text-white">{records.length}</p>
              <p className="text-gray-500 text-xs">Total</p>
            </div>
          </div>
        </div>
        <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-4">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-green-500/20 rounded-lg">
              <Users className="w-4 h-4 text-green-400" />
            </div>
            <div>
              <p className="text-xl font-bold text-white">{new Set(records.map((r) => r.userId)).size}</p>
              <p className="text-gray-500 text-xs">Users</p>
            </div>
          </div>
        </div>
        <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-4">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-purple-500/20 rounded-lg">
              <Building2 className="w-4 h-4 text-purple-400" />
            </div>
            <div>
              <p className="text-xl font-bold text-white">{new Set(records.map((r) => r.User?.department).filter(Boolean)).size}</p>
              <p className="text-gray-500 text-xs">Depts</p>
            </div>
          </div>
        </div>
        <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-4">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-red-500/20 rounded-lg">
              <AlertTriangle className="w-4 h-4 text-red-400" />
            </div>
            <div>
              <p className="text-xl font-bold text-white">{lateCount}</p>
              <p className="text-gray-500 text-xs">Late</p>
            </div>
          </div>
        </div>
        <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-4">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-orange-500/20 rounded-lg">
              <Calendar className="w-4 h-4 text-orange-400" />
            </div>
            <div>
              <p className="text-xl font-bold text-white">{records.filter((r) => r.date === todayStr).length}</p>
              <p className="text-gray-500 text-xs">Today</p>
            </div>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-8 h-8 animate-spin text-blue-400" />
          </div>
        ) : records.length === 0 ? (
          <div className="text-center py-16">
            <ClipboardList className="w-12 h-12 text-gray-600 mx-auto mb-3" />
            <p className="text-gray-400">No attendance records found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-white/10">
                  <th className="px-4 py-4 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">#</th>
                  <th className="px-4 py-4 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Emp ID</th>
                  <th className="px-4 py-4 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Name</th>
                  <th className="px-4 py-4 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Department</th>
                  <th className="px-4 py-4 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Date</th>
                  <th className="px-4 py-4 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Check In</th>
                  <th className="px-4 py-4 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Check Out</th>
                  <th className="px-4 py-4 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Hours</th>
                  <th className="px-4 py-4 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Status</th>
                </tr>
              </thead>
              <tbody>
                {records.map((record, index) => (
                  <tr key={record.id} className={`border-b border-white/5 hover:bg-white/5 transition-colors ${record.isLate ? 'bg-red-500/[0.03]' : ''}`}>
                    <td className="px-4 py-4 text-gray-500 text-sm">{index + 1}</td>
                    <td className="px-4 py-4">
                      {record.User?.employeeId ? (
                        <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-purple-500/10 text-purple-400 text-xs font-mono font-medium">
                          <IdCard className="w-3 h-3" />
                          {record.User.employeeId}
                        </span>
                      ) : (
                        <span className="text-gray-600 text-xs">—</span>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center text-white font-semibold text-xs shrink-0">
                          {(record.User?.name || '?').charAt(0).toUpperCase()}
                        </div>
                        <span className="text-white font-medium text-sm">{record.User?.name || 'Unknown'}</span>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <span className="px-2.5 py-1 rounded-lg bg-blue-500/10 text-blue-400 text-xs font-medium">
                        {record.User?.department || '-'}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-gray-300 text-sm">{record.date}</td>
                    <td className="px-4 py-4 text-gray-300 text-sm">{record.time}</td>
                    <td className="px-4 py-4 text-gray-300 text-sm">
                      {record.checkOutTime || <span className="text-gray-600">—</span>}
                    </td>
                    <td className="px-4 py-4 text-sm">
                      {record.totalHours ? (
                        <span className="text-emerald-400 font-medium">{record.totalHours}h</span>
                      ) : (
                        <span className="text-gray-600">—</span>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      {record.isLate ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-500/10 text-red-400 text-xs font-medium">
                          <AlertTriangle className="w-3 h-3" />
                          Late
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-lg bg-green-500/10 text-green-400 text-xs font-medium">
                          On Time
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
