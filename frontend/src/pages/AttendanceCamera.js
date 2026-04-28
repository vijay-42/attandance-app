import { useState, useRef, useEffect, useCallback } from 'react';
import Webcam from 'react-webcam';
import * as faceapi from 'face-api.js';
import {
  CheckCircle2, Loader2, ScanFace,
  LogIn, LogOut, Clock, Calendar, TrendingUp, AlertTriangle, Camera, RefreshCw,
} from 'lucide-react';
import { getUsersWithDescriptors, markAttendance, getUserStats } from '../services/api';

const MODEL_URL = process.env.PUBLIC_URL + '/models';
const MATCH_THRESHOLD = 0.5; // lower = stricter match
const MIN_FACE_SIZE = 80; // px — ignore tiny faces
const DETECTION_OPTS = new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.55 });
const API_BASE = (process.env.REACT_APP_API_URL || 'http://localhost:5001/api').replace('/api', '');

export default function AttendanceCamera() {
  const webcamRef = useRef(null);
  const canvasRef = useRef(null);
  const rafRef = useRef(null);
  const isDetectingRef = useRef(false);
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const labeledRef = useRef(null);
  const userMapRef = useRef({});
  const matcherRef = useRef(null);
  const [status, setStatus] = useState('loading');
  const [welcomeData, setWelcomeData] = useState(null);
  const [liveInfo, setLiveInfo] = useState(null);
  const [cameraError, setCameraError] = useState(null);
  const processedRecently = useRef(new Map());

  const playSuccessSound = (type = 'checkin') => {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      if (type === 'checkout') {
        osc.frequency.setValueAtTime(600, ctx.currentTime);
        osc.frequency.setValueAtTime(800, ctx.currentTime + 0.1);
      } else {
        osc.frequency.setValueAtTime(800, ctx.currentTime);
        osc.frequency.setValueAtTime(1200, ctx.currentTime + 0.1);
      }
      gain.gain.setValueAtTime(0.25, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.4);
    } catch (e) {}
  };

  useEffect(() => {
    let mounted = true;
    const init = async () => {
      try {
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
          faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
          faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
        ]);
        if (!mounted) return;
        setModelsLoaded(true);

        const users = await getUsersWithDescriptors();
        if (!mounted) return;
        const map = {};
        const labeled = users
          .filter((u) => u.faceDescriptors?.length > 0)
          .map((u) => {
            map[u.name] = u.id;
            return new faceapi.LabeledFaceDescriptors(
              u.name,
              u.faceDescriptors.map((d) => new Float32Array(d))
            );
          });

        if (labeled.length === 0) {
          setStatus('no-users');
          return;
        }

        userMapRef.current = map;
        labeledRef.current = labeled;
        matcherRef.current = new faceapi.FaceMatcher(labeled, MATCH_THRESHOLD);
        setStatus('scanning');
      } catch (err) {
        console.error(err);
        setStatus('error');
      }
    };
    init();
    return () => {
      mounted = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const detectLoop = useCallback(async () => {
    if (!webcamRef.current?.video || !matcherRef.current) {
      rafRef.current = requestAnimationFrame(detectLoop);
      return;
    }
    if (isDetectingRef.current) {
      rafRef.current = requestAnimationFrame(detectLoop);
      return;
    }

    const video = webcamRef.current.video;
    if (video.readyState !== 4) {
      rafRef.current = requestAnimationFrame(detectLoop);
      return;
    }

    isDetectingRef.current = true;

    try {
      const detection = await faceapi
        .detectSingleFace(video, DETECTION_OPTS)
        .withFaceLandmarks()
        .withFaceDescriptor();

      const canvas = canvasRef.current;
      if (canvas) {
        const displaySize = { width: video.videoWidth, height: video.videoHeight };
        faceapi.matchDimensions(canvas, displaySize);
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        if (detection) {
          const resized = faceapi.resizeResults(detection, displaySize);
          const box = resized.detection.box;

          // Ignore small faces (too far / fake detections)
          if (box.width < MIN_FACE_SIZE || box.height < MIN_FACE_SIZE) {
            setLiveInfo({ name: 'Come closer', confidence: 0, isMatched: false });
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 4]);
            ctx.strokeRect(box.x, box.y, box.width, box.height);
            ctx.setLineDash([]);
          } else {
            const match = matcherRef.current.findBestMatch(detection.descriptor);
            // faceapi distance: lower = better. Convert to confidence %
            const confidence = Math.max(0, Math.min(100, Math.round((1 - match.distance) * 100)));

            if (match.label !== 'unknown') {
              const userName = match.label;
              const userId = userMapRef.current[userName];

              // Green box
              ctx.strokeStyle = '#22c55e';
              ctx.lineWidth = 4;
              ctx.strokeRect(box.x, box.y, box.width, box.height);
              // Label background
              const label = `${userName} ${confidence}%`;
              ctx.font = 'bold 16px sans-serif';
              const textWidth = ctx.measureText(label).width;
              ctx.fillStyle = '#22c55e';
              ctx.fillRect(box.x, box.y - 32, Math.max(box.width, textWidth + 16), 32);
              ctx.fillStyle = '#fff';
              ctx.fillText(label, box.x + 8, box.y - 10);

              setLiveInfo({ name: userName, confidence, isMatched: true });

              const lastProcessed = processedRecently.current.get(userId);
              if (!lastProcessed || Date.now() - lastProcessed > 10000) {
                processedRecently.current.set(userId, Date.now());

                try {
                  // Capture current webcam frame as photo
                  let photo = null;
                  try { photo = webcamRef.current?.getScreenshot(); } catch (e) {}

                  const result = await markAttendance(userId, photo);
                  const stats = await getUserStats(userId).catch(() => null);
                  playSuccessSound(result.action === 'check-out' ? 'checkout' : 'checkin');
                  setWelcomeData({ ...result, stats });
                  setStatus('welcome');
                  setTimeout(() => {
                    setWelcomeData(null);
                    setStatus('scanning');
                  }, 5000);
                } catch (err) {
                  if (err.response?.status === 409) {
                    const data = err.response.data;
                    setWelcomeData({ ...data, action: 'done' });
                    setStatus('welcome');
                    setTimeout(() => {
                      setWelcomeData(null);
                      setStatus('scanning');
                    }, 4000);
                  }
                }
              }
            } else {
              ctx.strokeStyle = '#ef4444';
              ctx.lineWidth = 3;
              ctx.strokeRect(box.x, box.y, box.width, box.height);
              const label = `Unknown ${confidence}%`;
              ctx.font = 'bold 16px sans-serif';
              const textWidth = ctx.measureText(label).width;
              ctx.fillStyle = '#ef4444';
              ctx.fillRect(box.x, box.y - 32, Math.max(box.width, textWidth + 16), 32);
              ctx.fillStyle = '#fff';
              ctx.fillText(label, box.x + 8, box.y - 10);
              setLiveInfo({ name: 'Unknown', confidence, isMatched: false });
            }
          }
        } else {
          setLiveInfo(null);
        }
      }
    } catch (err) {
      console.error('Detection error:', err);
    }

    isDetectingRef.current = false;
    rafRef.current = requestAnimationFrame(detectLoop);
  }, []);

  useEffect(() => {
    if (status === 'scanning') {
      rafRef.current = requestAnimationFrame(detectLoop);
    }
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [status, detectLoop]);

  // ====== WELCOME SCREEN ======
  if (status === 'welcome' && welcomeData) {
    const { action, userName, department, photoPath, time, checkOutTime, totalHours, isLate, stats, streak, isBirthday } = welcomeData;
    const isCheckIn = action === 'check-in';
    const isCheckOut = action === 'check-out';
    const isDone = action === 'done';

    const gradient = isCheckOut
      ? 'from-orange-500 via-amber-500 to-yellow-500'
      : isDone
      ? 'from-blue-500 via-cyan-500 to-teal-500'
      : 'from-green-500 via-emerald-500 to-teal-500';

    const title = isCheckIn ? 'Welcome!' : isCheckOut ? 'Goodbye!' : 'Already Done';
    const message = isCheckIn
      ? `Checked in at ${time}${isLate ? ' (Late)' : ''}`
      : isCheckOut
      ? `Checked out at ${checkOutTime} • ${totalHours} hrs worked`
      : `You've completed today's attendance`;

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950 overflow-auto py-8">
        <div className={`absolute inset-0 bg-gradient-to-br ${gradient} opacity-20 animate-pulse`} />
        <div className="relative z-10 text-center px-6 max-w-2xl">
          {isBirthday && (
            <div className="mb-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-pink-500/30 to-purple-500/30 border border-pink-500/40 animate-bounce">
              <span className="text-2xl">🎂</span>
              <span className="text-white font-bold text-lg">Happy Birthday, {userName}!</span>
              <span className="text-2xl">🎉</span>
            </div>
          )}
          <div className={`inline-block rounded-full p-2 bg-gradient-to-br ${gradient} shadow-2xl mb-6`}>
            {photoPath ? (
              <img src={`${API_BASE}/uploads/${photoPath}`} alt={userName}
                className="w-48 h-48 rounded-full object-cover border-4 border-white/30"
                onError={(e) => { e.target.style.display = 'none'; }} />
            ) : (
              <div className="w-48 h-48 rounded-full bg-white/10 flex items-center justify-center text-white text-7xl font-bold border-4 border-white/30">
                {userName?.charAt(0).toUpperCase()}
              </div>
            )}
          </div>
          <h1 className={`text-6xl md:text-7xl font-bold bg-gradient-to-r ${gradient} bg-clip-text text-transparent mb-3`}>
            {title}
          </h1>
          <h2 className="text-4xl font-bold text-white mb-2">{userName}</h2>
          <p className="text-gray-400 text-lg mb-4">{department}</p>
          {streak > 2 && (
            <div className="mb-6 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-orange-500/10 border border-orange-500/30 text-orange-400 text-sm font-medium">
              <span className="text-lg">🔥</span>
              {streak}-day punctuality streak!
            </div>
          )}
          <div className="inline-flex items-center gap-3 px-6 py-3 rounded-2xl bg-white/10 backdrop-blur-xl border border-white/20 mb-6">
            {isCheckIn && <LogIn className="w-6 h-6 text-green-400" />}
            {isCheckOut && <LogOut className="w-6 h-6 text-orange-400" />}
            {isDone && <CheckCircle2 className="w-6 h-6 text-blue-400" />}
            <span className="text-white text-xl font-medium">{message}</span>
          </div>
          {isLate && isCheckIn && (
            <div className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-500/20 border border-red-500/40 text-red-400 text-sm">
              <AlertTriangle className="w-4 h-4" />
              You were late today
            </div>
          )}
          {stats && (
            <div className="mt-8 grid grid-cols-3 gap-4 max-w-lg mx-auto">
              <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-4">
                <Calendar className="w-5 h-5 text-blue-400 mx-auto mb-1" />
                <p className="text-2xl font-bold text-white">{stats.week.days}</p>
                <p className="text-xs text-gray-500">This week</p>
              </div>
              <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-4">
                <Clock className="w-5 h-5 text-purple-400 mx-auto mb-1" />
                <p className="text-2xl font-bold text-white">{stats.week.hours}h</p>
                <p className="text-xs text-gray-500">Hours</p>
              </div>
              <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-2xl p-4">
                <TrendingUp className="w-5 h-5 text-emerald-400 mx-auto mb-1" />
                <p className="text-2xl font-bold text-white">{stats.month.days}</p>
                <p className="text-xs text-gray-500">This month</p>
              </div>
            </div>
          )}
          <p className="text-gray-600 text-sm mt-8">Screen auto-closes in a few seconds...</p>
        </div>
      </div>
    );
  }

  // ====== CAMERA VIEW ======
  return (
    <div className="min-h-[80vh] flex flex-col items-center justify-center px-4 py-6">
      <div className="text-center mb-6">
        <h1 className="text-3xl md:text-4xl font-bold text-white mb-2">
          {status === 'loading' && 'Getting Ready...'}
          {status === 'scanning' && 'Look at the Camera'}
          {status === 'no-users' && 'No Users Registered'}
          {status === 'error' && 'Error Loading System'}
        </h1>
        <p className="text-gray-400">
          {status === 'loading' && 'Loading face recognition models'}
          {status === 'scanning' && 'Face detection is active'}
          {status === 'no-users' && 'Ask admin to register users first'}
          {status === 'error' && 'Please refresh the page'}
        </p>
      </div>

      <div className="w-full max-w-3xl">
        <div className="relative rounded-2xl overflow-hidden bg-black aspect-video shadow-2xl border border-white/10">
          {cameraError ? (
            <div className="flex flex-col items-center justify-center h-full text-center px-6 gap-4">
              <div className="p-4 rounded-full bg-red-500/20">
                <Camera className="w-10 h-10 text-red-400" />
              </div>
              <div>
                <p className="text-red-400 font-semibold text-lg">Camera Access Denied</p>
                <p className="text-gray-400 text-sm mt-1 max-w-md">{cameraError}</p>
              </div>
              <button onClick={() => { setCameraError(null); window.location.reload(); }}
                className="flex items-center gap-2 px-4 py-2 bg-white/10 text-white rounded-xl hover:bg-white/20 transition-all">
                <RefreshCw className="w-4 h-4" /> Retry
              </button>
            </div>
          ) : modelsLoaded ? (
            <>
              <Webcam
                ref={webcamRef}
                audio={false}
                mirrored
                videoConstraints={{ facingMode: 'user', width: 640, height: 480 }}
                className="w-full h-full object-cover"
                onUserMediaError={(err) => {
                  console.error('Camera error:', err);
                  setCameraError(
                    err?.name === 'NotAllowedError'
                      ? 'Please allow camera access in your browser and refresh.'
                      : err?.name === 'NotFoundError'
                      ? 'No camera found on this device.'
                      : err?.message || 'Could not access camera.'
                  );
                }}
              />
              <canvas ref={canvasRef} className="absolute top-0 left-0 w-full h-full" style={{ transform: 'scaleX(-1)' }} />
            </>
          ) : (
            <div className="flex items-center justify-center h-full text-gray-400">
              <Loader2 className="w-10 h-10 animate-spin mr-3" />
              <span className="text-lg">Loading models...</span>
            </div>
          )}

          {status === 'scanning' && (
            <>
              <div className="absolute top-4 left-4 flex items-center gap-2 px-3 py-2 rounded-lg backdrop-blur-md bg-green-500/20 border border-green-500/30 z-10">
                <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
                <span className="text-xs text-green-400 font-medium">SCANNING</span>
              </div>
              <div className="absolute top-4 right-4 flex items-center gap-2 px-3 py-2 rounded-lg backdrop-blur-md bg-red-500/20 border border-red-500/30 z-10">
                <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                <span className="text-xs text-red-400 font-medium">LIVE</span>
              </div>

              {/* Center scanning frame */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
                <div className="w-64 h-64 border-2 border-white/20 rounded-3xl relative">
                  <div className="absolute -top-1 -left-1 w-8 h-8 border-t-4 border-l-4 border-green-400 rounded-tl-3xl" />
                  <div className="absolute -top-1 -right-1 w-8 h-8 border-t-4 border-r-4 border-green-400 rounded-tr-3xl" />
                  <div className="absolute -bottom-1 -left-1 w-8 h-8 border-b-4 border-l-4 border-green-400 rounded-bl-3xl" />
                  <div className="absolute -bottom-1 -right-1 w-8 h-8 border-b-4 border-r-4 border-green-400 rounded-br-3xl" />
                </div>
              </div>

              {/* Live confidence info */}
              {liveInfo && (
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10">
                  <div className={`flex items-center gap-3 px-4 py-2 rounded-xl backdrop-blur-md border ${
                    liveInfo.isMatched
                      ? 'bg-green-500/20 border-green-500/30 text-green-400'
                      : liveInfo.name === 'Come closer'
                      ? 'bg-amber-500/20 border-amber-500/30 text-amber-400'
                      : 'bg-red-500/20 border-red-500/30 text-red-400'
                  }`}>
                    <span className="text-sm font-semibold">{liveInfo.name}</span>
                    {liveInfo.confidence > 0 && (
                      <>
                        <div className="w-20 h-1.5 bg-white/10 rounded-full overflow-hidden">
                          <div className="h-full bg-current" style={{ width: `${liveInfo.confidence}%` }} />
                        </div>
                        <span className="text-xs font-mono">{liveInfo.confidence}%</span>
                      </>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div className="mt-6 grid grid-cols-3 gap-3">
          <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-xl p-4 text-center">
            <ScanFace className="w-5 h-5 text-blue-400 mx-auto mb-2" />
            <p className="text-xs text-gray-400">First scan → Check In</p>
          </div>
          <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-xl p-4 text-center">
            <LogOut className="w-5 h-5 text-orange-400 mx-auto mb-2" />
            <p className="text-xs text-gray-400">Second scan → Check Out</p>
          </div>
          <div className="backdrop-blur-xl bg-white/5 border border-white/10 rounded-xl p-4 text-center">
            <Clock className="w-5 h-5 text-green-400 mx-auto mb-2" />
            <p className="text-xs text-gray-400">Stand within the frame</p>
          </div>
        </div>
      </div>
    </div>
  );
}
