import { useState, useEffect } from 'react';
import {
  Settings as SettingsIcon, Clock, Save, Check, AlertCircle, Loader2,
  Plus, Trash2, Calendar, Moon, Sun,
} from 'lucide-react';
import {
  getSettings, updateSettings,
  getShifts, createShift, updateShift, deleteShift,
  getHolidays, createHoliday, deleteHoliday,
} from '../services/api';

export default function Settings() {
  const [tab, setTab] = useState('office');

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold text-white mb-6">Settings</h1>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 bg-white/5 rounded-xl p-1 border border-white/10 w-fit">
        {[
          { id: 'office', label: 'Office Hours', icon: Clock },
          { id: 'shifts', label: 'Shifts', icon: Moon },
          { id: 'holidays', label: 'Holidays', icon: Calendar },
        ].map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              tab === t.id ? 'bg-white/10 text-white' : 'text-gray-400 hover:text-white'
            }`}>
            <t.icon className="w-4 h-4" />
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'office' && <OfficeSettings />}
      {tab === 'shifts' && <ShiftsSettings />}
      {tab === 'holidays' && <HolidaysSettings />}
    </div>
  );
}

function OfficeSettings() {
  const [settings, setSettings] = useState({
    officeStartTime: '09:00', officeEndTime: '17:00', lateThresholdMinutes: 15, timezone: 'Asia/Kolkata',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState({ type: '', message: '' });

  useEffect(() => {
    getSettings().then((data) => {
      setSettings({
        officeStartTime: data.officeStartTime || '09:00',
        officeEndTime: data.officeEndTime || '17:00',
        lateThresholdMinutes: data.lateThresholdMinutes ?? 15,
        timezone: data.timezone || 'Asia/Kolkata',
      });
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setStatus({ type: '', message: '' });
    try {
      await updateSettings(settings);
      setStatus({ type: 'success', message: 'Office hours saved!' });
    } catch (err) {
      setStatus({ type: 'error', message: 'Failed to save settings' });
    }
    setSaving(false);
    setTimeout(() => setStatus({ type: '', message: '' }), 3000);
  };

  if (loading) return <Loader2 className="w-8 h-8 animate-spin text-blue-400 mx-auto my-16" />;

  return (
    <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-6 space-y-5">
      <div className="flex items-center gap-3 pb-4 border-b border-white/10">
        <div className="p-2 rounded-lg bg-gradient-to-br from-blue-500 to-purple-500">
          <SettingsIcon className="w-5 h-5 text-white" />
        </div>
        <div>
          <h2 className="text-lg font-semibold text-white">Default Office Hours</h2>
          <p className="text-gray-500 text-sm">Used when an employee has no shift assigned</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm text-gray-400 mb-2">Office Start Time</label>
          <input type="time" value={settings.officeStartTime}
            onChange={(e) => setSettings({ ...settings, officeStartTime: e.target.value })}
            className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white focus:outline-none focus:border-blue-400/50 transition-all" />
        </div>
        <div>
          <label className="block text-sm text-gray-400 mb-2">Office End Time</label>
          <input type="time" value={settings.officeEndTime}
            onChange={(e) => setSettings({ ...settings, officeEndTime: e.target.value })}
            className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white focus:outline-none focus:border-blue-400/50 transition-all" />
        </div>
      </div>

      <div>
        <label className="block text-sm text-gray-400 mb-2">Late Threshold (minutes after start)</label>
        <input type="number" min="0" max="120" value={settings.lateThresholdMinutes}
          onChange={(e) => setSettings({ ...settings, lateThresholdMinutes: Number(e.target.value) })}
          className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white focus:outline-none focus:border-blue-400/50 transition-all" />
      </div>

      <button onClick={handleSave} disabled={saving}
        className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-blue-500 to-purple-500 text-white font-medium rounded-xl hover:scale-[1.02] transition-all disabled:opacity-50 disabled:hover:scale-100">
        {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
        {saving ? 'Saving...' : 'Save Office Hours'}
      </button>

      {status.message && (
        <div className={`flex items-center gap-2 px-4 py-3 rounded-xl border ${
          status.type === 'success' ? 'bg-green-500/10 border-green-500/30 text-green-400' : 'bg-red-500/10 border-red-500/30 text-red-400'
        }`}>
          {status.type === 'success' ? <Check className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          {status.message}
        </div>
      )}
    </div>
  );
}

function ShiftsSettings() {
  const [shifts, setShifts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [newShift, setNewShift] = useState({ name: '', startTime: '09:00', endTime: '17:00', lateThresholdMinutes: 15, isOvernight: false });
  const [editing, setEditing] = useState(null);
  const [status, setStatus] = useState({ type: '', message: '' });

  const load = () => {
    getShifts().then(setShifts).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const handleAdd = async () => {
    if (!newShift.name || !newShift.startTime || !newShift.endTime) return;
    try {
      await createShift(newShift);
      setNewShift({ name: '', startTime: '09:00', endTime: '17:00', lateThresholdMinutes: 15, isOvernight: false });
      setAdding(false);
      load();
      flash('success', 'Shift added');
    } catch (err) {
      flash('error', err.response?.data?.error || 'Failed to add shift');
    }
  };

  const handleUpdate = async (id) => {
    try {
      await updateShift(id, editing);
      setEditing(null);
      load();
      flash('success', 'Shift updated');
    } catch (err) {
      flash('error', 'Failed to update shift');
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete shift "${name}"? Employees on this shift will be unassigned.`)) return;
    try {
      await deleteShift(id);
      load();
      flash('success', 'Shift deleted');
    } catch (err) {
      flash('error', 'Failed to delete shift');
    }
  };

  const flash = (type, message) => {
    setStatus({ type, message });
    setTimeout(() => setStatus({ type: '', message: '' }), 3000);
  };

  if (loading) return <Loader2 className="w-8 h-8 animate-spin text-blue-400 mx-auto my-16" />;

  return (
    <div className="space-y-4">
      <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-semibold text-white">Shift Timings</h2>
            <p className="text-gray-500 text-sm">A, B, C, General, or custom shifts</p>
          </div>
          {!adding && (
            <button onClick={() => setAdding(true)}
              className="flex items-center gap-2 px-3 py-2 bg-gradient-to-r from-blue-500 to-purple-500 text-white rounded-xl text-sm hover:scale-[1.02] transition-all">
              <Plus className="w-4 h-4" /> Add Shift
            </button>
          )}
        </div>

        {adding && (
          <div className="p-4 bg-white/5 rounded-xl border border-white/10 mb-4 space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <input placeholder="Name (e.g. D)" value={newShift.name}
                onChange={(e) => setNewShift({ ...newShift, name: e.target.value })}
                className="px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm" />
              <input type="time" value={newShift.startTime}
                onChange={(e) => setNewShift({ ...newShift, startTime: e.target.value })}
                className="px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm" />
              <input type="time" value={newShift.endTime}
                onChange={(e) => setNewShift({ ...newShift, endTime: e.target.value })}
                className="px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm" />
              <input type="number" min="0" placeholder="Late (min)" value={newShift.lateThresholdMinutes}
                onChange={(e) => setNewShift({ ...newShift, lateThresholdMinutes: Number(e.target.value) })}
                className="px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm" />
            </div>
            <label className="flex items-center gap-2 text-sm text-gray-400">
              <input type="checkbox" checked={newShift.isOvernight}
                onChange={(e) => setNewShift({ ...newShift, isOvernight: e.target.checked })}
                className="rounded" />
              Overnight shift (crosses midnight)
            </label>
            <div className="flex gap-2">
              <button onClick={handleAdd}
                className="px-4 py-2 bg-gradient-to-r from-green-500 to-emerald-400 text-white rounded-lg text-sm">Save</button>
              <button onClick={() => setAdding(false)}
                className="px-4 py-2 bg-white/10 text-gray-300 rounded-lg text-sm">Cancel</button>
            </div>
          </div>
        )}

        <div className="space-y-2">
          {shifts.map((s) => (
            <div key={s.id} className="p-4 bg-white/5 rounded-xl border border-white/5 hover:bg-white/10 transition-all">
              {editing?.id === s.id ? (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                      className="px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-white text-sm" />
                    <input type="time" value={editing.startTime} onChange={(e) => setEditing({ ...editing, startTime: e.target.value })}
                      className="px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-white text-sm" />
                    <input type="time" value={editing.endTime} onChange={(e) => setEditing({ ...editing, endTime: e.target.value })}
                      className="px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-white text-sm" />
                    <input type="number" value={editing.lateThresholdMinutes} onChange={(e) => setEditing({ ...editing, lateThresholdMinutes: Number(e.target.value) })}
                      className="px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-white text-sm" />
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => handleUpdate(s.id)} className="px-3 py-1.5 bg-green-500/20 text-green-400 border border-green-500/30 rounded-lg text-sm">Save</button>
                    <button onClick={() => setEditing(null)} className="px-3 py-1.5 bg-white/10 text-gray-300 rounded-lg text-sm">Cancel</button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    {s.isOvernight ? <Moon className="w-4 h-4 text-indigo-400" /> : <Sun className="w-4 h-4 text-amber-400" />}
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-white font-semibold">Shift {s.name}</span>
                        <span className="px-2 py-0.5 rounded-md bg-white/10 text-gray-300 text-xs">
                          {s.startTime} – {s.endTime}
                        </span>
                      </div>
                      <p className="text-gray-500 text-xs mt-0.5">Late after {s.lateThresholdMinutes} min</p>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => setEditing({ ...s })} className="px-3 py-1.5 text-gray-400 hover:text-blue-400 hover:bg-blue-500/10 rounded-lg text-xs">Edit</button>
                    <button onClick={() => handleDelete(s.id, s.name)} className="p-1.5 text-gray-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
          {shifts.length === 0 && <p className="text-gray-400 text-center py-6">No shifts yet</p>}
        </div>
      </div>

      {status.message && (
        <div className={`flex items-center gap-2 px-4 py-3 rounded-xl border ${
          status.type === 'success' ? 'bg-green-500/10 border-green-500/30 text-green-400' : 'bg-red-500/10 border-red-500/30 text-red-400'
        }`}>
          {status.type === 'success' ? <Check className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          {status.message}
        </div>
      )}
    </div>
  );
}

function HolidaysSettings() {
  const [holidays, setHolidays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newHoliday, setNewHoliday] = useState({ date: '', name: '', description: '' });
  const [status, setStatus] = useState({ type: '', message: '' });

  const load = () => {
    getHolidays().then(setHolidays).finally(() => setLoading(false));
  };
  useEffect(load, []);

  const flash = (type, message) => {
    setStatus({ type, message });
    setTimeout(() => setStatus({ type: '', message: '' }), 3000);
  };

  const handleAdd = async () => {
    if (!newHoliday.date || !newHoliday.name) {
      return flash('error', 'Date and name required');
    }
    try {
      await createHoliday(newHoliday);
      setNewHoliday({ date: '', name: '', description: '' });
      load();
      flash('success', 'Holiday added');
    } catch (err) {
      flash('error', err.response?.data?.error || 'Failed');
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete holiday "${name}"?`)) return;
    try {
      await deleteHoliday(id);
      load();
      flash('success', 'Holiday deleted');
    } catch (err) {
      flash('error', 'Failed');
    }
  };

  if (loading) return <Loader2 className="w-8 h-8 animate-spin text-blue-400 mx-auto my-16" />;

  return (
    <div className="space-y-4">
      <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-6">
        <h2 className="text-lg font-semibold text-white mb-4">Company Holidays</h2>

        <div className="p-4 bg-white/5 rounded-xl border border-white/10 mb-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input type="date" value={newHoliday.date}
              onChange={(e) => setNewHoliday({ ...newHoliday, date: e.target.value })}
              className="px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm" />
            <input placeholder="Holiday name" value={newHoliday.name}
              onChange={(e) => setNewHoliday({ ...newHoliday, name: e.target.value })}
              className="px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm" />
            <input placeholder="Description (optional)" value={newHoliday.description}
              onChange={(e) => setNewHoliday({ ...newHoliday, description: e.target.value })}
              className="px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm" />
          </div>
          <button onClick={handleAdd}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-500 to-purple-500 text-white rounded-lg text-sm">
            <Plus className="w-4 h-4" /> Add Holiday
          </button>
        </div>

        <div className="space-y-2">
          {holidays.map((h) => (
            <div key={h.id} className="flex items-center justify-between p-3 bg-white/5 rounded-xl border border-white/5">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-orange-500/20 rounded-lg">
                  <Calendar className="w-4 h-4 text-orange-400" />
                </div>
                <div>
                  <p className="text-white font-medium text-sm">{h.name}</p>
                  <p className="text-gray-500 text-xs">
                    {new Date(h.date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
                    {h.description ? ` • ${h.description}` : ''}
                  </p>
                </div>
              </div>
              <button onClick={() => handleDelete(h.id, h.name)}
                className="p-1.5 text-gray-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
          {holidays.length === 0 && <p className="text-gray-400 text-center py-6">No holidays added</p>}
        </div>
      </div>

      {status.message && (
        <div className={`flex items-center gap-2 px-4 py-3 rounded-xl border ${
          status.type === 'success' ? 'bg-green-500/10 border-green-500/30 text-green-400' : 'bg-red-500/10 border-red-500/30 text-red-400'
        }`}>
          {status.type === 'success' ? <Check className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          {status.message}
        </div>
      )}
    </div>
  );
}
