import { useState, useRef, useCallback, useEffect } from 'react';
import Webcam from 'react-webcam';
import * as faceapi from 'face-api.js';
import { Camera, UserPlus, Check, AlertCircle, Loader2, Trash2, Fingerprint, Building2, ChevronRight, IdCard, Clock, CalendarX, Upload, Gift } from 'lucide-react';
import { startRegistration } from '@simplewebauthn/browser';
import {
  registerUser, getUsers, deleteUser, deleteUserFingerprint, getDepartments, getShifts,
  fingerprintRegisterOptions, fingerprintRegisterVerify, bulkImportUsers,
} from '../services/api';

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

const MODEL_URL = process.env.PUBLIC_URL + '/models';
const DEFAULT_DEPARTMENTS = ['Engineering', 'Marketing', 'Sales', 'HR', 'Finance', 'Operations', 'Design', 'Support'];

function dataURLtoBlob(dataURL) {
  const parts = dataURL.split(',');
  const mime = parts[0].match(/:(.*?);/)[1];
  const raw = atob(parts[1]);
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

export default function RegisterUser() {
  const webcamRef = useRef(null);
  const [step, setStep] = useState(1); // 1=face, 2=details, 3=fingerprint
  const [name, setName] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [department, setDepartment] = useState('');
  const [customDept, setCustomDept] = useState('');
  const [departments, setDepartments] = useState(DEFAULT_DEPARTMENTS);
  const [shifts, setShifts] = useState([]);
  const [shiftId, setShiftId] = useState('');
  const [weekOffDays, setWeekOffDays] = useState(['sunday']);
  const [dob, setDob] = useState('');
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [bulkResult, setBulkResult] = useState(null);
  const [captures, setCaptures] = useState([]);
  const [descriptors, setDescriptors] = useState([]);
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [status, setStatus] = useState({ type: '', message: '' });
  const [loading, setLoading] = useState(false);
  const [users, setUsers] = useState([]);
  const [detecting, setDetecting] = useState(false);
  const [fpLoading, setFpLoading] = useState(null);
  const [filterDept, setFilterDept] = useState('');
  const [newUserId, setNewUserId] = useState(null);
  const [newUserName, setNewUserName] = useState('');
  const [fpDone, setFpDone] = useState(false);

  useEffect(() => {
    Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
      faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
      faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
    ]).then(() => setModelsLoaded(true))
      .catch(() => setStatus({ type: 'error', message: 'Failed to load face detection models' }));
    fetchUsers();
    fetchDepartments();
    getShifts().then((s) => {
      setShifts(s);
      const general = s.find((sh) => sh.name === 'General');
      if (general) setShiftId(general.id);
    }).catch(() => {});
  }, []);

  const fetchDepartments = async () => {
    try {
      const data = await getDepartments();
      setDepartments([...new Set([...DEFAULT_DEPARTMENTS, ...data])].sort());
    } catch (err) {}
  };

  const fetchUsers = async (dept) => {
    try { setUsers(await getUsers(dept || undefined)); } catch (err) {}
  };

  useEffect(() => { fetchUsers(filterDept); }, [filterDept]);

  const captureFrame = useCallback(async () => {
    if (!webcamRef.current || !modelsLoaded) return;
    setDetecting(true);
    try {
      const imageSrc = webcamRef.current.getScreenshot();
      if (!imageSrc) { setStatus({ type: 'error', message: 'Failed to capture image' }); setDetecting(false); return; }

      const img = await faceapi.fetchImage(imageSrc);
      const detection = await faceapi
        .detectSingleFace(img, new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.5 }))
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (!detection) {
        setStatus({ type: 'error', message: 'No face detected. Face the camera clearly.' });
        setDetecting(false);
        return;
      }

      setCaptures((prev) => [...prev, imageSrc]);
      setDescriptors((prev) => [...prev, Array.from(detection.descriptor)]);
      setStatus({ type: 'success', message: `Face captured! (${captures.length + 1}/3)` });
    } catch (err) {
      setStatus({ type: 'error', message: 'Face detection error. Try again.' });
    }
    setDetecting(false);
  }, [modelsLoaded, captures.length]);

  const handleSubmit = async () => {
    const finalDept = department === '__custom__' ? customDept.trim() : department;
    if (!name.trim()) { setStatus({ type: 'error', message: 'Please enter a name' }); return; }
    if (!finalDept) { setStatus({ type: 'error', message: 'Please select a department' }); return; }
    if (descriptors.length === 0) { setStatus({ type: 'error', message: 'Capture at least one face image' }); return; }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('name', name.trim());
      if (employeeId.trim()) formData.append('employeeId', employeeId.trim());
      formData.append('department', finalDept);
      if (shiftId) formData.append('shiftId', shiftId);
      formData.append('weekOffDays', JSON.stringify(weekOffDays));
      if (dob) formData.append('dob', dob);
      formData.append('faceDescriptors', JSON.stringify(descriptors));

      // Photo is optional — don't fail if conversion breaks
      try {
        if (captures[0]) {
          const blob = dataURLtoBlob(captures[0]);
          formData.append('photo', blob, 'face.jpg');
        }
      } catch (e) {
        console.warn('Photo conversion failed, registering without photo:', e);
      }

      const user = await registerUser(formData);
      setNewUserId(user.id);
      setNewUserName(name.trim());
      setStatus({ type: 'success', message: `${name} registered! Now add fingerprint.` });
      setStep(3);
      fetchUsers(filterDept);
      fetchDepartments();
    } catch (err) {
      // Show detailed error to help the user fix it
      console.error('Registration error:', err);
      let message = 'Registration failed';
      if (err.response?.data?.error) {
        message = err.response.data.error;
      } else if (err.response?.status) {
        message = `Server error (${err.response.status}). Check backend is running.`;
      } else if (err.message?.includes('Network')) {
        message = 'Cannot reach backend. Make sure server is running on port 5001.';
      } else if (err.message) {
        message = err.message;
      }
      setStatus({ type: 'error', message });
    }
    setLoading(false);
  };

  const handleFingerprintForNewUser = async () => {
    if (!newUserId) return;
    setFpLoading(newUserId);
    try {
      const options = await fingerprintRegisterOptions(newUserId);
      const credential = await startRegistration(options);
      await fingerprintRegisterVerify(newUserId, credential);
      setFpDone(true);
      setStatus({ type: 'success', message: `Fingerprint registered for ${newUserName}!` });
    } catch (err) {
      if (err.name === 'NotAllowedError') {
        setStatus({ type: 'error', message: 'Fingerprint registration cancelled. You can retry or skip.' });
      } else {
        setStatus({ type: 'error', message: err.response?.data?.error || 'Fingerprint registration failed' });
      }
    }
    setFpLoading(null);
  };

  const handleFinishRegistration = () => {
    setStep(1);
    setName(''); setEmployeeId(''); setDepartment(''); setCustomDept(''); setDob('');
    setWeekOffDays(['sunday']);
    const general = shifts.find((s) => s.name === 'General');
    setShiftId(general ? general.id : '');
    setCaptures([]); setDescriptors([]);
    setNewUserId(null); setNewUserName(''); setFpDone(false);
    setStatus({ type: '', message: '' });
  };

  const handleBulkImport = async (file) => {
    setBulkResult(null);
    try {
      const text = await file.text();
      const lines = text.split('\n').filter((l) => l.trim());
      if (lines.length < 2) return setBulkResult({ error: 'CSV is empty' });
      const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
      const rows = lines.slice(1).map((line) => {
        const cols = line.split(',').map((c) => c.trim());
        const obj = {};
        headers.forEach((h, i) => { obj[h] = cols[i] || ''; });
        return {
          name: obj.name,
          employeeId: obj.employeeid || obj['employee id'] || obj.empid,
          department: obj.department,
          shiftName: obj.shift || obj.shiftname,
          dob: obj.dob,
        };
      });
      const result = await bulkImportUsers(rows);
      setBulkResult(result);
      fetchUsers(filterDept);
    } catch (err) {
      setBulkResult({ error: err.response?.data?.error || err.message });
    }
  };

  const toggleWeekOff = (day) => {
    setWeekOffDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleDeleteFingerprint = async (userId, userName) => {
    if (!window.confirm(`Remove fingerprint for ${userName}?`)) return;
    try {
      await deleteUserFingerprint(userId);
      fetchUsers(filterDept);
      setStatus({ type: 'success', message: `Fingerprint removed for ${userName}` });
    } catch (err) {
      setStatus({ type: 'error', message: 'Failed to remove fingerprint' });
    }
  };

  const handleRegisterFingerprint = async (userId, userName) => {
    setFpLoading(userId);
    try {
      const options = await fingerprintRegisterOptions(userId);
      const credential = await startRegistration(options);
      await fingerprintRegisterVerify(userId, credential);
      setStatus({ type: 'success', message: `Fingerprint registered for ${userName}` });
    } catch (err) {
      if (err.name === 'NotAllowedError') {
        setStatus({ type: 'error', message: 'Fingerprint registration cancelled' });
      } else {
        setStatus({ type: 'error', message: err.response?.data?.error || 'Fingerprint registration failed' });
      }
    }
    setFpLoading(null);
  };

  const handleDelete = async (id, userName) => {
    if (!window.confirm(`Delete ${userName}?`)) return;
    try { await deleteUser(id); fetchUsers(filterDept); setStatus({ type: 'success', message: `${userName} deleted` }); }
    catch (err) { setStatus({ type: 'error', message: 'Failed to delete user' }); }
  };

  const grouped = users.reduce((acc, u) => {
    const dept = u.department || 'General';
    if (!acc[dept]) acc[dept] = [];
    acc[dept].push(u);
    return acc;
  }, {});

  const webAuthnSupported = typeof window !== 'undefined' && window.PublicKeyCredential;

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-8 gap-3 flex-wrap">
        <h1 className="text-3xl font-bold text-white">Register New User</h1>
        <button onClick={() => setShowBulkImport(!showBulkImport)}
          className="flex items-center gap-2 px-4 py-2 bg-white/10 text-white rounded-xl hover:bg-white/20 transition-all text-sm">
          <Upload className="w-4 h-4" />
          Bulk CSV Import
        </button>
      </div>

      {showBulkImport && (
        <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-6 mb-6">
          <h2 className="text-lg font-semibold text-white mb-3 flex items-center gap-2">
            <Upload className="w-5 h-5 text-blue-400" />
            Bulk Import Employees
          </h2>
          <p className="text-gray-400 text-sm mb-3">
            Upload a CSV with headers: <code className="text-amber-400">name, employeeId, department, shift, dob</code>
          </p>
          <input type="file" accept=".csv" onChange={(e) => e.target.files[0] && handleBulkImport(e.target.files[0])}
            className="block w-full text-sm text-gray-400 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-gradient-to-r file:from-blue-500 file:to-purple-500 file:text-white file:cursor-pointer hover:file:opacity-90" />
          {bulkResult && (
            <div className="mt-4 p-4 rounded-xl bg-white/5 border border-white/10">
              {bulkResult.error ? (
                <p className="text-red-400 text-sm">{bulkResult.error}</p>
              ) : (
                <div>
                  <p className="text-green-400 font-semibold">✓ {bulkResult.created} users created</p>
                  {bulkResult.errors > 0 && (
                    <div className="mt-2">
                      <p className="text-red-400 text-sm">✗ {bulkResult.errors} errors:</p>
                      <ul className="mt-1 text-xs text-gray-400 space-y-1">
                        {bulkResult.details?.errors?.map((e, i) => (
                          <li key={i}>Row {e.row}: {e.name || '?'} — {e.error}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="space-y-6">
          {/* Step Indicator */}
          <div className="flex items-center gap-2">
            {[
              { n: 1, label: 'Face Capture' },
              { n: 2, label: 'Details' },
              { n: 3, label: 'Fingerprint' },
            ].map((s, i) => (
              <div key={s.n} className="flex items-center gap-2">
                {i > 0 && <ChevronRight className="w-4 h-4 text-gray-600" />}
                <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                  step === s.n ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                    : step > s.n ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                    : 'bg-white/5 text-gray-500 border border-white/10'
                }`}>
                  {step > s.n ? <Check className="w-3 h-3" /> : <span>{s.n}</span>}
                  {s.label}
                </div>
              </div>
            ))}
          </div>

          {/* Step 1: Face Capture */}
          {step === 1 && (
            <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-6">
              <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                <Camera className="w-5 h-5 text-blue-400" />
                Step 1: Capture Face
              </h2>
              <div className="relative rounded-xl overflow-hidden bg-black aspect-video">
                {modelsLoaded ? (
                  <Webcam ref={webcamRef} audio={false} screenshotFormat="image/jpeg"
                    videoConstraints={{ facingMode: 'user', width: 640, height: 480 }}
                    className="w-full h-full object-cover" />
                ) : (
                  <div className="flex items-center justify-center h-full text-gray-400">
                    <Loader2 className="w-8 h-8 animate-spin mr-2" />Loading models...
                  </div>
                )}
              </div>

              <div className="mt-4 flex gap-3">
                <button onClick={captureFrame} disabled={!modelsLoaded || detecting || captures.length >= 3}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-blue-500 to-cyan-400 text-white font-medium rounded-xl hover:scale-[1.02] transition-all duration-200 disabled:opacity-50 disabled:hover:scale-100 disabled:cursor-not-allowed">
                  {detecting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Camera className="w-5 h-5" />}
                  {detecting ? 'Detecting...' : `Capture Face (${captures.length}/3)`}
                </button>
                {captures.length > 0 && (
                  <button onClick={() => { setCaptures([]); setDescriptors([]); setStatus({ type: '', message: '' }); }}
                    className="px-4 py-3 bg-white/10 text-white rounded-xl hover:bg-white/20 transition-all">Reset</button>
                )}
              </div>

              {captures.length > 0 && (
                <div className="mt-4 flex gap-3">
                  {captures.map((src, i) => (
                    <div key={i} className="relative w-20 h-20 rounded-lg overflow-hidden border-2 border-green-400/50">
                      <img src={src} alt={`Capture ${i + 1}`} className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-green-500/20 flex items-center justify-center">
                        <Check className="w-5 h-5 text-green-400" />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {captures.length > 0 && (
                <button onClick={() => setStep(2)}
                  className="mt-4 w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-purple-500 to-pink-400 text-white font-medium rounded-xl hover:scale-[1.02] transition-all duration-200">
                  Next: Enter Details <ChevronRight className="w-5 h-5" />
                </button>
              )}
            </div>
          )}

          {/* Step 2: User Details */}
          {step === 2 && (
            <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-6">
              <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-purple-400" />
                Step 2: User Details
              </h2>
              <div className="space-y-3">
                <input type="text" placeholder="Enter full name" value={name} onChange={(e) => setName(e.target.value)} autoFocus
                  className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-blue-400/50 focus:ring-1 focus:ring-blue-400/50 transition-all" />

                <div className="relative">
                  <IdCard className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                  <input type="text" placeholder="Employee ID (e.g. RRH-001)" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}
                    className="w-full pl-11 pr-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-blue-400/50 focus:ring-1 focus:ring-blue-400/50 transition-all" />
                </div>

                <div className="relative">
                  <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                  <select value={department} onChange={(e) => setDepartment(e.target.value)}
                    className="w-full pl-11 pr-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white focus:outline-none focus:border-blue-400/50 focus:ring-1 focus:ring-blue-400/50 transition-all appearance-none">
                    <option value="" className="bg-gray-900">Select department...</option>
                    {departments.map((d) => (
                      <option key={d} value={d} className="bg-gray-900">{d}</option>
                    ))}
                    <option value="__custom__" className="bg-gray-900">+ Add new department</option>
                  </select>
                </div>

                {department === '__custom__' && (
                  <input type="text" placeholder="Enter new department name" value={customDept} onChange={(e) => setCustomDept(e.target.value)}
                    className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-blue-400/50 focus:ring-1 focus:ring-blue-400/50 transition-all" />
                )}

                {/* Shift selector */}
                <div className="relative">
                  <Clock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                  <select value={shiftId} onChange={(e) => setShiftId(e.target.value)}
                    className="w-full pl-11 pr-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white focus:outline-none focus:border-blue-400/50 transition-all appearance-none">
                    <option value="" className="bg-gray-900">No shift (use global office hours)</option>
                    {shifts.map((s) => (
                      <option key={s.id} value={s.id} className="bg-gray-900">
                        Shift {s.name} — {s.startTime} to {s.endTime}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Date of Birth */}
                <div className="relative">
                  <Gift className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                  <input type="date" placeholder="Date of Birth (for birthday greetings)" value={dob}
                    onChange={(e) => setDob(e.target.value)}
                    className="w-full pl-11 pr-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white focus:outline-none focus:border-blue-400/50 transition-all" />
                </div>

                {/* Week Off checkboxes */}
                <div className="p-4 rounded-xl bg-white/5 border border-white/10">
                  <div className="flex items-center gap-2 mb-3">
                    <CalendarX className="w-4 h-4 text-amber-400" />
                    <span className="text-sm text-gray-300 font-medium">Week Off Days</span>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {DAYS.map((day) => (
                      <button key={day} type="button" onClick={() => toggleWeekOff(day)}
                        className={`px-2 py-1.5 rounded-lg text-xs font-medium capitalize transition-all ${
                          weekOffDays.includes(day)
                            ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                            : 'bg-white/5 text-gray-500 border border-white/10 hover:bg-white/10'
                        }`}>
                        {day.slice(0, 3)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-4 flex gap-3">
                <button onClick={() => setStep(1)}
                  className="px-4 py-3 bg-white/10 text-white rounded-xl hover:bg-white/20 transition-all">
                  Back
                </button>
                <button onClick={handleSubmit}
                  disabled={loading || !name.trim() || (!department || (department === '__custom__' && !customDept.trim()))}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-purple-500 to-pink-400 text-white font-medium rounded-xl hover:scale-[1.02] transition-all duration-200 disabled:opacity-50 disabled:hover:scale-100 disabled:cursor-not-allowed">
                  {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <UserPlus className="w-5 h-5" />}
                  {loading ? 'Saving...' : 'Save & Add Fingerprint'}
                </button>
              </div>
            </div>
          )}

          {/* Step 3: Fingerprint */}
          {step === 3 && (
            <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-6">
              <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                <Fingerprint className="w-5 h-5 text-orange-400" />
                Step 3: Register Fingerprint
              </h2>

              <div className="text-center py-6">
                <div className={`inline-flex p-5 rounded-2xl mb-4 shadow-lg ${
                  fpDone ? 'bg-gradient-to-br from-green-500 to-emerald-400' : 'bg-gradient-to-br from-orange-500 to-amber-400'
                }`}>
                  {fpDone ? <Check className="w-12 h-12 text-white" /> : <Fingerprint className="w-12 h-12 text-white" />}
                </div>
                <p className="text-white font-medium text-lg">{newUserName}</p>
                <p className="text-gray-400 text-sm mt-1">
                  {fpDone
                    ? 'Fingerprint registered successfully!'
                    : webAuthnSupported
                    ? 'Tap the button below to scan fingerprint'
                    : 'Fingerprint not supported on this device'}
                </p>
              </div>

              {!fpDone && webAuthnSupported && (
                <button onClick={handleFingerprintForNewUser}
                  disabled={fpLoading === newUserId}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3.5 bg-gradient-to-r from-orange-500 to-amber-400 text-white font-medium rounded-xl hover:scale-[1.02] transition-all duration-200 disabled:opacity-50 disabled:hover:scale-100">
                  {fpLoading === newUserId ? <Loader2 className="w-5 h-5 animate-spin" /> : <Fingerprint className="w-5 h-5" />}
                  {fpLoading === newUserId ? 'Scanning...' : 'Register Fingerprint'}
                </button>
              )}

              <button onClick={handleFinishRegistration}
                className={`w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl transition-all duration-200 ${
                  fpDone
                    ? 'mt-4 bg-gradient-to-r from-green-500 to-emerald-400 text-white font-medium hover:scale-[1.02]'
                    : 'mt-3 bg-white/10 text-gray-300 hover:bg-white/20'
                }`}>
                {fpDone ? <Check className="w-5 h-5" /> : null}
                {fpDone ? 'Done — Register Another' : 'Skip — Register Another'}
              </button>
            </div>
          )}

          {/* Status */}
          {status.message && (
            <div className={`flex items-center gap-3 px-4 py-3 rounded-xl border ${status.type === 'success' ? 'bg-green-500/10 border-green-500/30 text-green-400' : 'bg-red-500/10 border-red-500/30 text-red-400'}`}>
              {status.type === 'success' ? <Check className="w-5 h-5 shrink-0" /> : <AlertCircle className="w-5 h-5 shrink-0" />}
              {status.message}
            </div>
          )}
        </div>

        {/* Users list */}
        <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-white">Users ({users.length})</h2>
            <select value={filterDept} onChange={(e) => setFilterDept(e.target.value)}
              className="px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-blue-400/50 transition-all appearance-none">
              <option value="" className="bg-gray-900">All Departments</option>
              {departments.map((d) => (
                <option key={d} value={d} className="bg-gray-900">{d}</option>
              ))}
            </select>
          </div>

          {users.length === 0 ? (
            <p className="text-gray-400 text-center py-8">No users registered yet</p>
          ) : (
            <div className="space-y-5 max-h-[600px] overflow-y-auto pr-2">
              {Object.entries(grouped).map(([dept, deptUsers]) => (
                <div key={dept}>
                  <div className="flex items-center gap-2 mb-2">
                    <Building2 className="w-4 h-4 text-blue-400" />
                    <span className="text-sm font-medium text-blue-400">{dept}</span>
                    <span className="text-xs text-gray-500">({deptUsers.length})</span>
                  </div>
                  <div className="space-y-2 pl-1">
                    {deptUsers.map((user) => (
                      <div key={user.id} className="flex items-center justify-between p-3 bg-white/5 rounded-xl border border-white/5 hover:bg-white/10 transition-all">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center text-white font-semibold text-sm shrink-0">
                            {user.name.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="text-white font-medium text-sm truncate">{user.name}</p>
                              {user.Shift && (
                                <span className="px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 text-[10px] font-medium">
                                  {user.Shift.name}
                                </span>
                              )}
                              {user.hasFingerprint && (
                                <Fingerprint className="w-3 h-3 text-orange-400" title="Fingerprint registered" />
                              )}
                            </div>
                            <p className="text-gray-500 text-xs truncate">
                              {user.employeeId || '—'}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {user.hasFingerprint ? (
                            <button onClick={() => handleDeleteFingerprint(user.id, user.name)}
                              title="Remove fingerprint"
                              className="p-1.5 text-orange-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all">
                              <Fingerprint className="w-4 h-4" />
                            </button>
                          ) : (
                            <button onClick={() => handleRegisterFingerprint(user.id, user.name)}
                              disabled={fpLoading === user.id} title="Register fingerprint"
                              className="p-1.5 text-gray-500 hover:text-orange-400 hover:bg-orange-500/10 rounded-lg transition-all disabled:opacity-50">
                              {fpLoading === user.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Fingerprint className="w-4 h-4" />}
                            </button>
                          )}
                          <button onClick={() => handleDelete(user.id, user.name)} title="Delete user"
                            className="p-1.5 text-gray-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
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
