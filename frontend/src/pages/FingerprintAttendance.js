import { useState, useEffect } from 'react';
import { Fingerprint, CheckCircle2, AlertCircle, Loader2, Users, Building2 } from 'lucide-react';
import { startAuthentication } from '@simplewebauthn/browser';
import {
  getUsers, getDepartments,
  fingerprintAuthOptions, fingerprintAuthVerify, markAttendance,
} from '../services/api';

export default function FingerprintAttendance() {
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [selectedDept, setSelectedDept] = useState('');
  const [selectedUser, setSelectedUser] = useState('');
  const [status, setStatus] = useState({ type: '', message: '' });
  const [loading, setLoading] = useState(false);
  const [recentAttendance, setRecentAttendance] = useState([]);

  useEffect(() => {
    getDepartments().then(setDepartments).catch(() => {});
    getUsers().then(setUsers).catch(() => {});
  }, []);

  const filteredUsers = selectedDept
    ? users.filter((u) => u.department === selectedDept)
    : users;

  const playSuccessSound = () => {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.setValueAtTime(800, ctx.currentTime);
      osc.frequency.setValueAtTime(1000, ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.3);
    } catch (e) {}
  };

  const handleVerify = async () => {
    if (!selectedUser) {
      setStatus({ type: 'error', message: 'Please select a user' });
      return;
    }
    setLoading(true);
    setStatus({ type: '', message: '' });

    try {
      const options = await fingerprintAuthOptions(selectedUser);
      const credential = await startAuthentication(options);
      const result = await fingerprintAuthVerify(selectedUser, credential);

      if (result.verified) {
        try {
          await markAttendance(result.userId);
          playSuccessSound();
          const userName = result.userName || users.find((u) => u.id === selectedUser)?.name || 'User';
          setStatus({ type: 'success', message: `Attendance marked for ${userName}` });
          setRecentAttendance((prev) => [
            { name: userName, time: new Date().toLocaleTimeString(), isNew: true },
            ...prev.slice(0, 9),
          ]);
        } catch (err) {
          if (err.response?.status === 409) {
            setStatus({ type: 'info', message: 'Attendance already marked for today' });
          } else {
            setStatus({ type: 'error', message: 'Failed to mark attendance' });
          }
        }
      }
    } catch (err) {
      if (err.name === 'NotAllowedError') {
        setStatus({ type: 'error', message: 'Fingerprint verification cancelled' });
      } else {
        setStatus({ type: 'error', message: err.response?.data?.error || err.message || 'Verification failed' });
      }
    }
    setLoading(false);
  };

  const supported = typeof window !== 'undefined' && window.PublicKeyCredential;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold text-white mb-8">Fingerprint Attendance</h1>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="space-y-6">
          <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-6">
            {!supported ? (
              <div className="text-center py-8">
                <AlertCircle className="w-12 h-12 text-yellow-400 mx-auto mb-3" />
                <p className="text-yellow-400 font-medium">WebAuthn Not Supported</p>
                <p className="text-gray-500 text-sm mt-1">Your browser doesn't support biometric authentication.</p>
              </div>
            ) : (
              <>
                <div className="text-center mb-6">
                  <div className="inline-flex p-4 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-400 shadow-lg mb-4">
                    <Fingerprint className="w-10 h-10 text-white" />
                  </div>
                  <h2 className="text-lg font-semibold text-white">Verify & Mark</h2>
                  <p className="text-gray-400 text-sm mt-1">Select department, name, and scan</p>
                </div>

                <div className="space-y-4">
                  {/* Department filter */}
                  <div className="relative">
                    <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                    <select value={selectedDept} onChange={(e) => { setSelectedDept(e.target.value); setSelectedUser(''); }}
                      className="w-full pl-11 pr-4 py-3.5 bg-white/5 border border-white/10 rounded-xl text-white focus:outline-none focus:border-blue-400/50 focus:ring-1 focus:ring-blue-400/50 transition-all appearance-none">
                      <option value="" className="bg-gray-900">All Departments</option>
                      {departments.map((d) => (
                        <option key={d} value={d} className="bg-gray-900">{d}</option>
                      ))}
                    </select>
                  </div>

                  {/* User select */}
                  <div className="relative">
                    <Users className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                    <select value={selectedUser} onChange={(e) => setSelectedUser(e.target.value)}
                      className="w-full pl-11 pr-4 py-3.5 bg-white/5 border border-white/10 rounded-xl text-white focus:outline-none focus:border-blue-400/50 focus:ring-1 focus:ring-blue-400/50 transition-all appearance-none">
                      <option value="" className="bg-gray-900">Select your name...</option>
                      {filteredUsers.map((u) => (
                        <option key={u.id} value={u.id} className="bg-gray-900">
                          {u.name}{!selectedDept ? ` (${u.department})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button onClick={handleVerify} disabled={loading || !selectedUser}
                    className="w-full flex items-center justify-center gap-2 px-4 py-3.5 bg-gradient-to-r from-orange-500 to-amber-400 text-white font-medium rounded-xl hover:scale-[1.02] transition-all duration-200 disabled:opacity-50 disabled:hover:scale-100">
                    {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Fingerprint className="w-5 h-5" />}
                    {loading ? 'Verifying...' : 'Scan Fingerprint'}
                  </button>
                </div>
              </>
            )}
          </div>

          {status.message && (
            <div className={`flex items-center gap-3 px-4 py-3 rounded-xl border ${
              status.type === 'success' ? 'bg-green-500/10 border-green-500/30 text-green-400'
                : status.type === 'info' ? 'bg-blue-500/10 border-blue-500/30 text-blue-400'
                : 'bg-red-500/10 border-red-500/30 text-red-400'
            }`}>
              {status.type === 'success' ? <CheckCircle2 className="w-5 h-5 shrink-0" /> : <AlertCircle className="w-5 h-5 shrink-0" />}
              {status.message}
            </div>
          )}
        </div>

        <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-6">
          <h2 className="text-lg font-semibold text-white mb-4">Recent Activity</h2>
          {recentAttendance.length === 0 ? (
            <div className="text-center py-12">
              <Fingerprint className="w-12 h-12 text-gray-600 mx-auto mb-3" />
              <p className="text-gray-500 text-sm">Verify fingerprint to mark attendance</p>
            </div>
          ) : (
            <div className="space-y-3">
              {recentAttendance.map((item, i) => (
                <div key={i} className={`flex items-center gap-3 p-3 rounded-xl ${item.isNew ? 'bg-green-500/10 border border-green-500/20' : 'bg-white/5 border border-white/5'}`}>
                  <div className="w-8 h-8 rounded-full flex items-center justify-center bg-green-500/20 text-green-400">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-sm font-medium truncate">{item.name}</p>
                    <p className="text-gray-500 text-xs">{item.time}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
