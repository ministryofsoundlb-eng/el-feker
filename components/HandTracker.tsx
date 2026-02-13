import React, { useEffect, useRef, useState, useCallback } from 'react';
import { HandGesture, AppState } from '../types';

interface HandTrackerProps {
  onGesture: (gesture: HandGesture) => void;
  onStateChange: (state: AppState) => void;
}

// Minimal types for MediaPipe
interface Landmark {
  x: number;
  y: number;
  z: number;
}

interface Classification {
  score: number;
  index: number;
  label: string;
}

interface Results {
  multiHandLandmarks: Landmark[][];
  multiHandedness: Classification[];
  image: HTMLCanvasElement | HTMLVideoElement | ImageBitmap;
}

const HandTracker: React.FC<HandTrackerProps> = ({ onGesture, onStateChange }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handsRef = useRef<any>(null);
  const animationFrameId = useRef<number>(0);
  
  const [debugMode, setDebugMode] = useState(true);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [isMirrored, setIsMirrored] = useState(true);

  // Initialize MediaPipe Hands (Run once)
  useEffect(() => {
    const setupMediaPipe = async () => {
      onStateChange(AppState.LOADING_MODEL);
      
      try {
        const Hands = (window as any).Hands;
        if (!Hands) throw new Error("MediaPipe Hands library not loaded");

        const hands = new Hands({
          locateFile: (file: string) => `https://unpkg.com/@mediapipe/hands@0.4.1675469240/${file}`
        });

        hands.setOptions({
          maxNumHands: 2, // Track 2 to ensure we catch the Left hand if both are present
          modelComplexity: 1,
          minDetectionConfidence: 0.5,
          minTrackingConfidence: 0.5
        });

        hands.onResults(onResults);
        handsRef.current = hands;
        
        // Start detection loop once model is ready
        detect();
        
      } catch (err) {
        console.error("Error initializing MediaPipe:", err);
        onStateChange(AppState.ERROR);
      }
    };

    setupMediaPipe();

    return () => {
      if (handsRef.current) handsRef.current.close();
      if (animationFrameId.current) cancelAnimationFrame(animationFrameId.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Detection loop
  const detect = useCallback(async () => {
    const video = videoRef.current;
    const hands = handsRef.current;
    
    if (video && hands && video.readyState >= 2 && !video.paused && !video.ended) {
      await hands.send({ image: video });
    }
    animationFrameId.current = requestAnimationFrame(detect);
  }, []);

  // Fetch Devices
  const fetchDevices = useCallback(async () => {
    try {
      const devs = await navigator.mediaDevices.enumerateDevices();
      const videoDevs = devs.filter(d => d.kind === 'videoinput');
      setDevices(videoDevs);
    } catch (e) {
      console.error("Error enumerating devices:", e);
    }
  }, []);

  // Start Camera Function
  const startCamera = useCallback(async (deviceId?: string) => {
    if (videoRef.current) {
      // Stop existing stream
      const srcObject = videoRef.current.srcObject as MediaStream;
      if (srcObject) {
        srcObject.getTracks().forEach(track => track.stop());
      }

      try {
        const constraints: MediaStreamConstraints = {
          video: {
            width: { ideal: 640 },
            height: { ideal: 480 },
            deviceId: deviceId ? { exact: deviceId } : undefined,
            facingMode: deviceId ? undefined : 'user' // Default to user (selfie)
          }
        };

        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        videoRef.current.srcObject = stream;
        
        // Wait for metadata
        await new Promise<void>((resolve) => {
          if (videoRef.current) {
            videoRef.current.onloadedmetadata = () => resolve();
          }
        });

        await videoRef.current.play();
        onStateChange(AppState.TRACKING);
        
        // Refresh device list after permission is granted to get labels
        fetchDevices();
        
      } catch (e) {
        console.error("Camera access error:", e);
        onStateChange(AppState.ERROR);
      }
    }
  }, [fetchDevices, onStateChange]);

  // Initial Camera Start
  useEffect(() => {
    startCamera();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Handle device change from UI
  const handleDeviceChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const deviceId = e.target.value;
    setSelectedDeviceId(deviceId);
    startCamera(deviceId);
  };

  const onResults = (results: Results) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    
    if (canvas && ctx) {
      ctx.save();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      // Handle Mirroring
      if (isMirrored) {
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
      }

      ctx.drawImage(results.image, 0, 0, canvas.width, canvas.height);
      
      // Find Left Hand
      let activeHandIndex = -1;
      if (results.multiHandedness) {
        for (let i = 0; i < results.multiHandedness.length; i++) {
          // Look for 'Left' hand
          if (results.multiHandedness[i].label === 'Left') {
            activeHandIndex = i;
            break;
          }
        }
      }

      // Draw all hands for visual feedback, but highlight active one
      if (results.multiHandLandmarks) {
        for (const [index, landmarks] of results.multiHandLandmarks.entries()) {
           if (debugMode) {
              const isActiveHand = index === activeHandIndex;
              ctx.fillStyle = isActiveHand ? '#00FF00' : '#FF0000'; // Green for active (Left), Red for inactive
              ctx.strokeStyle = isActiveHand ? '#00FF00' : '#FF0000';
              ctx.lineWidth = 2;
              
              for (let i = 0; i < landmarks.length; i++) {
                const x = landmarks[i].x * canvas.width;
                const y = landmarks[i].y * canvas.height;
                ctx.beginPath();
                ctx.arc(x, y, isActiveHand ? 4 : 2, 0, 2 * Math.PI);
                ctx.fill();
              }
           }
        }
      }

      if (activeHandIndex !== -1 && results.multiHandLandmarks[activeHandIndex]) {
        const landmarks = results.multiHandLandmarks[activeHandIndex];
        
        const indexTip = landmarks[8];
        const thumbTip = landmarks[4];
        
        const distance = Math.hypot(
          indexTip.x - thumbTip.x,
          indexTip.y - thumbTip.y
        );

        const isPinching = distance < 0.08;
        
        const cx = (indexTip.x + thumbTip.x) / 2;
        const cy = (indexTip.y + thumbTip.y) / 2;

        // Apply mirror logic to coordinates sent to app
        onGesture({
          x: isMirrored ? 1 - cx : cx, 
          y: cy,
          isPinching,
          isActive: true
        });

      } else {
        // No Left hand detected
        onGesture({ x: 0, y: 0, isPinching: false, isActive: false });
      }
      ctx.restore();
    }
  };

  return (
    <div className={`fixed bottom-4 right-4 z-50 transition-all duration-300 ${debugMode ? 'w-64 h-auto' : 'w-24 h-12'} bg-black/90 border border-cyan-500/30 rounded-lg shadow-[0_0_15px_rgba(6,182,212,0.3)] overflow-hidden flex flex-col`}>
      
      {/* Video/Canvas Container */}
      <div className={`relative w-full ${debugMode ? 'h-48' : 'h-0 hidden'}`}>
        <video
          ref={videoRef}
          className="hidden"
          playsInline
          muted
        />
        <canvas
          ref={canvasRef}
          width={640}
          height={480}
          className="w-full h-full object-cover"
        />
        <div className="absolute top-1 left-1 text-[10px] text-cyan-400 font-mono bg-black/50 px-1 rounded">
          LEFT HAND ONLY
        </div>
      </div>

      {/* Controls */}
      <div className="p-2 flex flex-col gap-2">
        <div className="flex justify-between items-center">
            <span className="text-[10px] text-cyan-400 font-mono">DEBUG VIEW</span>
            <button 
                onClick={() => setDebugMode(!debugMode)}
                className="text-[10px] text-white bg-white/10 px-2 py-1 rounded hover:bg-white/20"
            >
                {debugMode ? 'MINIMIZE' : 'EXPAND'}
            </button>
        </div>

        {debugMode && (
            <>
                <select 
                    value={selectedDeviceId} 
                    onChange={handleDeviceChange}
                    className="w-full bg-black border border-white/20 text-white text-[10px] rounded p-1 focus:border-cyan-500 outline-none"
                >
                    <option value="">Default Camera</option>
                    {devices.map((device) => (
                        <option key={device.deviceId} value={device.deviceId}>
                            {device.label || `Camera ${devices.indexOf(device) + 1}`}
                        </option>
                    ))}
                </select>

                <label className="flex items-center gap-2 cursor-pointer">
                    <input 
                        type="checkbox" 
                        checked={isMirrored} 
                        onChange={(e) => setIsMirrored(e.target.checked)}
                        className="w-3 h-3 accent-cyan-500"
                    />
                    <span className="text-[10px] text-gray-300">Mirror Video</span>
                </label>
            </>
        )}
      </div>
    </div>
  );
};

export default HandTracker;