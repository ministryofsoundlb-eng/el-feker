import React, { useState, useRef, useCallback, useEffect } from 'react';
import HandTracker from './components/HandTracker';
import Carousel from './components/Carousel';
import ControlUI from './components/ControlUI';
import { generateImageForWheel } from './services/geminiService';
import { HandGesture, MediaItem, AppState } from './types';
import { v4 as uuidv4 } from 'uuid';

// Default images to start with
const INITIAL_IMAGES: MediaItem[] = [
  { id: '1', url: 'https://picsum.photos/400/600?random=1', title: 'Random Nature 1', type: 'image' },
  { id: '2', url: 'https://picsum.photos/400/600?random=2', title: 'Random City 2', type: 'image' },
  { id: '3', url: 'https://picsum.photos/400/600?random=3', title: 'Random Tech 3', type: 'image' },
  { id: '4', url: 'https://picsum.photos/400/600?random=4', title: 'Random Abstract 4', type: 'image' },
  { id: '5', url: 'https://picsum.photos/400/600?random=5', title: 'Random Space 5', type: 'image' },
  { id: '6', url: 'https://picsum.photos/400/600?random=6', title: 'Random Neon 6', type: 'image' },
  { id: '7', url: 'https://picsum.photos/400/600?random=7', title: 'Random Retro 7', type: 'image' },
  { id: '8', url: 'https://picsum.photos/400/600?random=8', title: 'Random Cyber 8', type: 'image' },
];

const App: React.FC = () => {
  const [items, setItems] = useState<MediaItem[]>(INITIAL_IMAGES);
  const [rotation, setRotation] = useState(0); // This is the Visual Rotation State
  const [appState, setAppState] = useState<AppState>(AppState.IDLE);
  const [isGenerating, setIsGenerating] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  
  // --- PHYSICS ENGINE REFS ---
  // We use refs for logic to decouple the 30fps tracking from 60fps rendering
  const targetRotation = useRef(0);    // Where the wheel WANTS to be (Input driven)
  const currentRotation = useRef(0);   // Where the wheel IS (Render driven)
  const isDragging = useRef(false);
  
  // Dragging Logic
  const dragStartRotation = useRef(0);
  const dragStartHandX = useRef(0);
  const lastHandX = useRef(0);
  
  // Velocity Tracking
  const handVelocity = useRef(0);      // Input speed (for throw calculation)
  const angularVelocity = useRef(0);   // Animation speed (for spring physics)

  const itemsRef = useRef(items);
  useEffect(() => { itemsRef.current = items; }, [items]);
  
  // Cursor
  const [cursor, setCursor] = useState({ x: 0, y: 0, active: false, pinching: false });

  // --- 60FPS ANIMATION LOOP ---
  // This runs independently of hand tracking to ensure butter-smooth visuals
  const animate = useCallback(() => {
    // 1. Interpolation Logic
    if (isDragging.current) {
        // DRAGGING PHASE:
        // Lerp Current -> Target. This smooths out the low-FPS hand input.
        // Factor 0.15 = snappy but smooth. Lower = heavier feel.
        const smoothing = 0.15;
        const diff = targetRotation.current - currentRotation.current;
        currentRotation.current += diff * smoothing;
        
        // Reset angular velocity so we don't carry momentum weirdly if we release
        angularVelocity.current = diff * smoothing; 
    } else {
        // RELEASED PHASE:
        // Spring Physics to snap point
        // F = -kx - cv (Spring Force - Damping)
        
        // --- TUNED FOR FASTER FREEZE ---
        // Increased Stiffness (k) to 0.2 (was 0.08) for stronger pull to target
        // Decreased Damping (d) to 0.82 (was 0.92) for faster velocity decay (friction)
        const k = 0.2; 
        const d = 0.82; 
        
        const diff = targetRotation.current - currentRotation.current;
        const force = diff * k;
        
        // Update velocity
        angularVelocity.current = (angularVelocity.current * d) + force;
        
        // Update position
        currentRotation.current += angularVelocity.current;

        // Snap to finish if close enough to save CPU
        if (Math.abs(diff) < 0.05 && Math.abs(angularVelocity.current) < 0.01) {
             currentRotation.current = targetRotation.current;
             angularVelocity.current = 0;
        }
    }

    // 2. Render
    setRotation(currentRotation.current);

    requestAnimationFrame(animate);
  }, []);

  // Initialize Loop
  useEffect(() => {
    const rAF = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rAF);
  }, [animate]);


  // --- GESTURE HANDLER (Input at ~30FPS) ---
  const handleGesture = useCallback((gesture: HandGesture) => {
    setCursor({ x: gesture.x, y: gesture.y, active: gesture.isActive, pinching: gesture.isPinching });

    // 1. Hand Lost
    if (!gesture.isActive) {
      if (isDragging.current) releaseDrag();
      return;
    }

    // 2. Pinch Logic
    if (gesture.isPinching) {
      if (!isDragging.current) {
        // START DRAG
        isDragging.current = true;
        
        // CRITICAL: Sync target to current visual to prevent jumping
        // This fixes the "glitch" where the wheel jumps to an old target
        targetRotation.current = currentRotation.current;
        dragStartRotation.current = currentRotation.current;
        
        dragStartHandX.current = gesture.x;
        lastHandX.current = gesture.x;
        handVelocity.current = 0;
      } else {
        // CONTINUE DRAG
        
        // Glitch Protection: Ignore massive jumps (tracking errors)
        const rawDelta = gesture.x - lastHandX.current;
        if (Math.abs(rawDelta) > 0.2) {
             // Hand teleported > 20% of screen in one frame. Ignore.
             dragStartHandX.current += rawDelta; 
             lastHandX.current = gesture.x;
             return;
        }

        // Track Velocity (Moving Average for smoother throws)
        handVelocity.current = (handVelocity.current * 0.4) + (rawDelta * 0.6);

        // Map Hand Delta to Rotation
        // Sensitivity: 1 full screen width drag = 400 degrees rotation
        const sensitivity = 400; 
        const totalDragDist = gesture.x - dragStartHandX.current;
        
        targetRotation.current = dragStartRotation.current + (totalDragDist * sensitivity);
        lastHandX.current = gesture.x;
      }
    } else {
      // RELEASE PINCH
      if (isDragging.current) {
        releaseDrag();
      }
    }
  }, []);

  const releaseDrag = () => {
      isDragging.current = false;
      
      if (itemsRef.current.length === 0) return;

      // 1. Calculate Throw Momentum
      const velocity = handVelocity.current;

      // Momentum Multiplier:
      // High value (1500) allows the wheel to spin multiple times if flicked fast,
      // creating a "natural" feeling throw based on the physics engine's decay rate.
      const momentumMult = 1500; 
      
      // Clamp velocity to prevent wild, uncontrollable spins (max ~2 cards per flick)
      const safeVelocity = Math.max(Math.min(velocity, 0.4), -0.4);
      
      const predictedEnd = targetRotation.current + (safeVelocity * momentumMult);

      // 2. Find Nearest Card Slot (Grid Snap)
      const count = itemsRef.current.length;
      const anglePerItem = 360 / count;
      const snapTarget = Math.round(predictedEnd / anglePerItem) * anglePerItem;

      // 3. Set Target (Spring will handle the animation to here)
      targetRotation.current = snapTarget;
  };

  const handleGenerateImage = async (prompt: string) => {
    setIsGenerating(true);
    try {
      const imageUrl = await generateImageForWheel(prompt);
      if (imageUrl) {
        const newItem: MediaItem = {
          id: uuidv4(),
          url: imageUrl,
          title: prompt,
          type: 'image'
        };
        // Add to the front
        setItems(prev => [newItem, ...prev]);
      }
    } catch (error) {
      console.error("Failed to generate", error);
      alert("Failed to generate image. Check API Key.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleUpload = (files: FileList) => {
    const newItems: MediaItem[] = [];
    Array.from(files).forEach(file => {
      const url = URL.createObjectURL(file);
      const type = file.type.startsWith('video/') ? 'video' : 'image';
      newItems.push({
        id: uuidv4(),
        url,
        title: file.name,
        type
      });
    });
    setItems(prev => [...newItems, ...prev]);
  };

  const handleUpdateTitle = (id: string, newTitle: string) => {
    setItems(prev => prev.map(item => 
      item.id === id ? { ...item, title: newTitle } : item
    ));
  };

  const handleReplaceMedia = (id: string, file: File) => {
    const url = URL.createObjectURL(file);
    const type = file.type.startsWith('video/') ? 'video' : 'image';
    setItems(prev => prev.map(item => 
      item.id === id 
        ? { ...item, url, type, title: file.name } 
        : item
    ));
  };

  const startExperience = () => {
    setHasStarted(true);
  };

  return (
    <div className="relative w-screen h-screen bg-gradient-to-br from-gray-900 via-black to-gray-900 overflow-hidden select-none">
      
      {/* Background Grid */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(0,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(0,255,255,0.03)_1px,transparent_1px)] bg-[size:40px_40px] [transform:perspective(500px)_rotateX(60deg)_scale(2)] opacity-30 pointer-events-none"></div>

      {/* Main Content */}
      <main className="w-full h-full flex items-center justify-center">
        <Carousel 
          rotation={rotation} 
          items={items} 
          onUpdateTitle={handleUpdateTitle} 
          onReplaceMedia={handleReplaceMedia}
        />
      </main>

      {/* UI Overlay */}
      {hasStarted && (
        <ControlUI 
          onGenerate={handleGenerateImage} 
          onUpload={handleUpload}
          isGenerating={isGenerating}
          gestureStatus={appState === AppState.TRACKING ? (cursor.pinching ? 'PINCHING' : 'TRACKING') : appState}
        />
      )}

      {/* Hand Tracker Component (Only render after start) */}
      {hasStarted && (
        <HandTracker onGesture={handleGesture} onStateChange={setAppState} />
      )}

      {/* Virtual Cursor */}
      {cursor.active && hasStarted && (
        <div 
          className={`fixed pointer-events-none z-[60] transition-transform duration-75 ${cursor.pinching ? 'scale-75' : 'scale-100'}`}
          style={{ 
            left: `${cursor.x * 100}%`, 
            top: `${cursor.y * 100}%`,
            transform: 'translate(-50%, -50%)'
          }}
        >
          <div className={`w-8 h-8 rounded-full border-2 flex items-center justify-center ${cursor.pinching ? 'border-green-400 bg-green-400/30' : 'border-cyan-400 bg-cyan-400/10'}`}>
            <div className={`w-1 h-1 bg-white rounded-full`}></div>
          </div>
        </div>
      )}

      {/* Start Screen Overlay */}
      {!hasStarted && (
         <div className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-sm flex flex-col items-center justify-center text-center p-4">
           <h1 className="text-5xl md:text-7xl font-orbitron font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-purple-500 mb-6 drop-shadow-[0_0_15px_rgba(6,182,212,0.5)]">
             HOLOWHEEL 3D
           </h1>
           <p className="text-gray-400 font-mono text-sm md:text-base max-w-md mb-10">
             Experience a futuristic hand-controlled interface. 
             <br/>
             <span className="text-cyan-500/80">Pinch & Drag</span> with your <span className="text-white font-bold">LEFT HAND</span> to rotate.
           </p>
           
           <button 
             onClick={startExperience}
             className="group relative px-8 py-4 bg-cyan-600/20 border border-cyan-500/50 rounded-lg hover:bg-cyan-600/40 transition-all duration-300 hover:scale-105 shadow-[0_0_20px_rgba(6,182,212,0.3)]"
           >
             <span className="text-cyan-300 font-orbitron tracking-widest text-lg group-hover:text-white transition-colors">INITIALIZE SYSTEM</span>
             <div className="absolute inset-0 rounded-lg border-2 border-cyan-400/0 group-hover:border-cyan-400/50 animate-pulse transition-all"></div>
           </button>
         </div>
      )}

      {/* Loading Overlay */}
      {hasStarted && appState === AppState.LOADING_MODEL && (
        <div className="fixed inset-0 z-[100] bg-black flex flex-col items-center justify-center text-center">
           <div className="w-16 h-16 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin mb-4"></div>
           <h2 className="text-2xl font-orbitron text-white mb-2">INITIALIZING VISION SYSTEMS</h2>
           <p className="text-gray-400 font-mono text-sm">Loading MediaPipe Hands Model...</p>
        </div>
      )}
    </div>
  );
};

export default App;