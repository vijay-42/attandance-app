import { useState, useEffect } from 'react';
import {
  CalendarCheck, Plus, Check, X, Loader2,
  AlertCircle, Trash2, Building2,
} from 'lucide-react';
import { getLeaves, applyLeave, updateLeaveStatus, deleteLeave, getUsers } from '../services/api';

// Explicit Tailwind classes (dynamic class names don't work with Tailwind JIT)
const TYPE_STYLES = {
  sick: 'bg-red-500/15 text-red-400',
  casual: 'bg-blue-500/15 text-blue-400',
  paid: 'bg-green-500/15 text-green-400',
  unpaid: 'bg-gray-500/15 text-gray-400',
  wfh: 'bg-purple-500/15 text-purple-400',
};

const TYPE_LABELS = {
  sick: 'Sick', casual: 'Casual', paid: 'Paid', unpaid: 'Unpaid', wfh: 'WFH',
};

export default function Leaves() {
  const [leaves, setLeaves] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ userId: '', type: 'casual', startDate: '', endDate: '', reason: '' });
  const [status, setStatus] = useState({ type: '', message: '' });

  useEffect(() => {
    load();
    getUsers().then(setUsers).catch(() => {});
  }, []);

  const load = () => {
    setLoading(true);
    getLeaves().then(setLeaves).finally(() => setLoading(false));
  };

  const flash = (type, message) => {
    setStatus({ type, message });
    setTimeout(() => setStatus({ type: '', message: '' }), 3000);
  };

  const handleApply = async () => {
    if (!form.userId || !form.startDate || !form.endDate) {
      return flash('error', 'Employee, start and end dates are required');
    }
    if (new Date(form.endDate) < new Date(form.startDate)) {
      return flash('error', 'End date must be after start date');
    }
    try {
      await applyLeave(form);
      flash('success', 'Leave applied');
      setForm({ userId: '', type: 'casual', startDate: '', endDate: '', reason: '' });
      setShowForm(false);
      load();
    } catch (err) {
      flash('error', err.response?.data?.error || 'Failed to apply leave');
    }
  };

  const handleStatus = async (id, newStatus) => {
    try {
      await updateLeaveStatus(id, newStatus);
      flash('success', `Leave ${newStatus}`);
      load();
    } catch (err) {
      flash('error', 'Failed to update');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this leave?')) return;
    try {
      await deleteLeave(id);
      load();
    } catch (err) {
      flash('error', 'Failed to delete');
    }
  };

  const filtered = filter === 'all' ? leaves : leaves.filter((l) => l.status === filter);
  const counts = {
    pending: leaves.filter((l) => l.status === 'pending').length,
    approved: leaves.filter((l) => l.status === 'approved').length,
    rejected: leaves.filter((l) => l.status === 'rejected').length,
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-3xl font-bold text-white">Leave Management</h1>
        <button onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-500 to-purple-500 text-white rounded-xl hover:scale-[1.02] transition-all">
          <Plus className="w-4 h-4" /> Apply Leave
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <button onClick={() => setFilter('pending')}
          className={`backdrop-blur-xl bg-white/5 border rounded-2xl p-4 text-left transition-all hover:bg-white/10 ${
            filter === 'pending' ? 'border-amber-500/40' : 'border-white/10'
          }`}>
          <p className="text-3xl font-bold text-amber-400">{counts.pending}</p>
          <p className="text-gray-500 text-sm mt-1">Pending</p>
        </button>
        <button onClick={() => setFilter('approved')}
          className={`backdrop-blur-xl bg-white/5 border rounded-2xl p-4 text-left transition-all hover:bg-white/10 ${
            filter === 'approved' ? 'border-green-500/40' : 'border-white/10'
          }`}>
          <p className="text-3xl font-bold text-green-400">{counts.approved}</p>
          <p className="text-gray-500 text-sm mt-1">Approved</p>
        </button>
        <button onClick={() => setFilter('rejected')}
          className={`backdrop-blur-xl bg-white/5 border rounded-2xl p-4 text-left transition-all hover:bg-white/10 ${
            filter === 'rejected' ? 'border-red-500/40' : 'border-white/10'
          }`}>
          <p className="text-3xl font-bold text-red-400">{counts.rejected}</p>
          <p className="text-gray-500 text-sm mt-1">Rejected</p>
        </button>
      </div>

      {/* Apply form */}
      {showForm && (
        <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-6 mb-6 space-y-3">
          <h2 className="text-lg font-semibold text-white mb-2">Apply for Leave</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select value={form.userId} onChange={(e) => setForm({ ...form, userId: e.target.value })}
              className="px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm">
              <option value="" className="bg-gray-900">Select employee...</option>
              {users.map((u) => (
                <option key={u.id} value={u.id} className="bg-gray-900">{u.name} ({u.department})</option>
              ))}
            </select>
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}
              className="px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm">
              <option value="casual" className="bg-gray-900">Casual</option>
              <option value="sick" className="bg-gray-900">Sick</option>
              <option value="paid" className="bg-gray-900">Paid Vacation</option>
              <option value="unpaid" className="bg-gray-900">Unpaid</option>
              <option value="wfh" className="bg-gray-900">Work From Home</option>
            </select>
            <input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              className="px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm" />
            <input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })}
              className="px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm" />
          </div>
          <textarea placeholder="Reason (optional)" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })}
            rows={2}
            className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm resize-none" />
          <div className="flex gap-2">
            <button onClick={handleApply}
              className="flex-1 px-4 py-2 bg-gradient-to-r from-blue-500 to-purple-500 text-white rounded-lg text-sm font-medium">
              Submit
            </button>
            <button onClick={() => setShowForm(false)}
              className="px-4 py-2 bg-white/10 text-gray-300 rounded-lg text-sm">Cancel</button>
          </div>
        </div>
      )}

      {/* Filter */}
      <div className="flex gap-2 mb-4">
        {['all', 'pending', 'approved', 'rejected'].map((f) => (
          <button key={f} onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium capitalize transition-all ${
              filter === f ? 'bg-white/10 text-white' : 'bg-white/5 text-gray-400 hover:text-white'
            }`}>
            {f}
          </button>
        ))}
      </div>

      {/* List */}
      <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-8 h-8 animate-spin text-blue-400" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16">
            <CalendarCheck className="w-12 h-12 text-gray-600 mx-auto mb-3" />
            <p className="text-gray-400">No leaves {filter !== 'all' ? filter : ''}</p>
          </div>
        ) : (
          <div className="divide-y divide-white/5">
            {filtered.map((l) => (
              <div key={l.id} className="p-4 hover:bg-white/5 transition-all">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center text-white font-semibold shrink-0">
                      {l.User?.name?.charAt(0).toUpperCase() || '?'}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-white font-medium">{l.User?.name}</span>
                        <span className={`px-2 py-0.5 rounded-md text-xs font-medium ${TYPE_STYLES[l.type] || TYPE_STYLES.casual}`}>
                          {TYPE_LABELS[l.type] || l.type}
                        </span>
                        <span className="text-gray-500 text-xs flex items-center gap-1">
                          <Building2 className="w-3 h-3" /> {l.User?.department}
                        </span>
                      </div>
                      <p className="text-gray-400 text-sm mt-1">
                        {l.startDate} → {l.endDate} • <strong className="text-white">{l.days} day{l.days > 1 ? 's' : ''}</strong>
                      </p>
                      {l.reason && <p className="text-gray-500 text-xs mt-1 italic">"{l.reason}"</p>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {l.status === 'pending' ? (
                      <>
                        <button onClick={() => handleStatus(l.id, 'approved')}
                          className="p-2 bg-green-500/10 text-green-400 rounded-lg hover:bg-green-500/20 transition-all" title="Approve">
                          <Check className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleStatus(l.id, 'rejected')}
                          className="p-2 bg-red-500/10 text-red-400 rounded-lg hover:bg-red-500/20 transition-all" title="Reject">
                          <X className="w-4 h-4" />
                        </button>
                      </>
                    ) : (
                      <span className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium ${
                        l.status === 'approved' ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'
                      }`}>
                        {l.status === 'approved' ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
                        {l.status}
                      </span>
                    )}
                    <button onClick={() => handleDelete(l.id)}
                      className="p-2 text-gray-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {status.message && (
        <div className={`mt-4 flex items-center gap-2 px-4 py-3 rounded-xl border ${
          status.type === 'success' ? 'bg-green-500/10 border-green-500/30 text-green-400' : 'bg-red-500/10 border-red-500/30 text-red-400'
        }`}>
          {status.type === 'success' ? <Check className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          {status.message}
        </div>
      )}
    </div>
  );
}
