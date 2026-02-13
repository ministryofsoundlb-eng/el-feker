import React, { useMemo, useState, useRef, useEffect } from 'react';
import { MediaItem } from '../types';

interface CarouselProps {
  rotation: number;
  items: MediaItem[];
  radius?: number;
  onUpdateTitle: (id: string, newTitle: string) => void;
  onReplaceMedia: (id: string, file: File) => void;
}

const CARD_WIDTH = 220; // Width of a single card in px

// --- Editable Title Component ---
interface EditableTitleProps {
  title: string;
  onSave: (newTitle: string) => void;
}

const EditableTitle: React.FC<EditableTitleProps> = ({ title, onSave }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [tempTitle, setTempTitle] = useState(title);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isEditing]);

  const handleSave = () => {
    if (tempTitle.trim() !== "") {
        onSave(tempTitle);
    } else {
        setTempTitle(title); // Revert if empty
    }
    setIsEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSave();
    } else if (e.key === 'Escape') {
      setTempTitle(title);
      setIsEditing(false);
    }
    e.stopPropagation(); // Prevent other key listeners
  };

  if (isEditing) {
    return (
      <input
        ref={inputRef}
        type="text"
        value={tempTitle}
        onChange={(e) => setTempTitle(e.target.value)}
        onBlur={handleSave}
        onKeyDown={handleKeyDown}
        onClick={(e) => e.stopPropagation()} // Prevent dragging/clicking through
        className="w-full bg-black/80 border border-cyan-500/50 text-cyan-300 text-xs font-mono rounded px-2 py-1 outline-none pointer-events-auto shadow-[0_0_10px_rgba(6,182,212,0.3)]"
      />
    );
  }

  return (
    <div 
      className="group/title flex items-center justify-between gap-2 w-full cursor-pointer pointer-events-auto p-1 -ml-1 rounded hover:bg-white/5 transition-colors"
      onClick={(e) => {
        e.stopPropagation();
        setIsEditing(true);
      }}
    >
      <p className="text-xs text-cyan-300 font-mono truncate opacity-80 group-hover/card:opacity-100 transition-opacity flex-1 select-none">
        {title}
      </p>
      <button className="text-cyan-500 opacity-0 group-hover/title:opacity-100 transition-opacity">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3 h-3">
          <path d="M5.433 13.917l1.262-3.155A4 4 0 017.58 9.42l6.92-6.918a2.121 2.121 0 013 3l-6.92 6.918c-.383.383-.84.685-1.343.886l-3.154 1.262a.5.5 0 01-.65-.65z" />
          <path d="M3.5 5.75c0-.69.56-1.25 1.25-1.25H10A.75.75 0 0010 3H4.75A2.75 2.75 0 002 5.75v9.5A2.75 2.75 0 004.75 18h9.5A2.75 2.75 0 0017 15.25V10a.75.75 0 00-1.5 0v5.25c0 .69-.56 1.25-1.25 1.25h-9.5c-.69 0-1.25-.56-1.25-1.25v-9.5z" />
        </svg>
      </button>
    </div>
  );
};

// --- Replace Media Button ---
const ReplaceButton: React.FC<{ onReplace: (file: File) => void }> = ({ onReplace }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    fileInputRef.current?.click();
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      onReplace(e.target.files[0]);
    }
    e.target.value = '';
  };

  return (
    <>
      <button
        onClick={handleClick}
        className="bg-black/60 hover:bg-cyan-600/80 text-white p-1.5 rounded-full backdrop-blur-sm transition-colors border border-white/20 opacity-0 group-hover/card:opacity-100"
        title="Replace Media"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
        </svg>
      </button>
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        accept="image/*,video/*"
        onChange={handleChange}
        onClick={(e) => e.stopPropagation()}
      />
    </>
  );
};

// --- Video Card Component ---
const VideoCard: React.FC<{ 
  item: MediaItem; 
  onUpdateTitle: (id: string, t: string) => void;
  onReplaceMedia: (id: string, f: File) => void;
  isActive: boolean;
}> = ({ item, onUpdateTitle, onReplaceMedia, isActive }) => {
  const [isMuted, setIsMuted] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Control playback based on isActive prop
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (isActive) {
      video.currentTime = 0; // Restart video when it becomes active
      const playPromise = video.play();
      if (playPromise !== undefined) {
        playPromise.catch(error => {
          console.log("Autoplay prevented:", error);
        });
      }
    } else {
      video.pause();
    }
  }, [isActive, item.url]); // Re-run if active state changes OR media URL changes

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (videoRef.current) {
      videoRef.current.muted = !videoRef.current.muted;
      setIsMuted(videoRef.current.muted);
    }
  };

  return (
    <div className="relative w-full h-full group/card">
      <video
        ref={videoRef}
        src={item.url}
        className="w-full h-full object-cover"
        loop
        muted={isMuted}
        playsInline
      />
      
      {/* Top Controls */}
      <div className="absolute top-2 left-2 z-10 pointer-events-auto flex gap-2">
         <ReplaceButton onReplace={(file) => onReplaceMedia(item.id, file)} />
      </div>

      <div className="absolute top-2 right-2 z-10 pointer-events-auto">
        <button
          onClick={toggleMute}
          className="bg-black/60 hover:bg-black/80 text-white p-1.5 rounded-full backdrop-blur-sm transition-colors border border-white/20"
        >
          {isMuted ? (
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" clipRule="evenodd" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
            </svg>
          ) : (
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
            </svg>
          )}
        </button>
      </div>

      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-60 pointer-events-none"></div>
      <div className="absolute bottom-4 left-4 right-4 z-20">
        <EditableTitle title={item.title} onSave={(t) => onUpdateTitle(item.id, t)} />
      </div>
    </div>
  );
};

// --- Image Card Component ---
const ImageCard: React.FC<{ 
  item: MediaItem; 
  onUpdateTitle: (id: string, t: string) => void;
  onReplaceMedia: (id: string, f: File) => void;
}> = ({ item, onUpdateTitle, onReplaceMedia }) => {
  return (
    <div className="relative w-full h-full group/card">
      <img 
        src={item.url} 
        alt={item.title} 
        className="w-full h-full object-cover select-none pointer-events-none"
      />
       {/* Top Controls */}
       <div className="absolute top-2 left-2 z-10 pointer-events-auto flex gap-2">
         <ReplaceButton onReplace={(file) => onReplaceMedia(item.id, file)} />
      </div>
      
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-60 pointer-events-none"></div>
      <div className="absolute bottom-4 left-4 right-4 z-20">
        <EditableTitle title={item.title} onSave={(t) => onUpdateTitle(item.id, t)} />
      </div>
    </div>
  );
};

const Carousel: React.FC<CarouselProps> = ({ rotation, items, radius: overrideRadius, onUpdateTitle, onReplaceMedia }) => {
  const count = items.length;
  
  const gap = 40;
  const computedRadius = useMemo(() => {
    return Math.round(((CARD_WIDTH + gap) * count) / (2 * Math.PI));
  }, [count]);

  const radius = overrideRadius || computedRadius;

  // Calculate the index of the item currently in front
  const anglePerItem = 360 / count;
  const rawIndex = Math.round(-rotation / anglePerItem);
  const activeIndex = ((rawIndex % count) + count) % count;

  return (
    <div className="relative w-full h-full perspective-container flex items-center justify-center overflow-hidden">
      <div 
        className="scene relative w-[220px] h-[320px]"
        style={{
          transformStyle: 'preserve-3d',
          transform: `translateZ(-${radius}px) rotateY(${rotation}deg)`,
          // transition removed to allow smooth physics control
        }}
      >
        {items.map((item, index) => {
          const angle = (360 / count) * index;
          const isActive = index === activeIndex;

          return (
            <div
              key={item.id}
              className="absolute top-0 left-0 w-full h-full rounded-xl overflow-hidden shadow-[0_0_30px_rgba(0,0,0,0.5)] border border-white/10 bg-gray-900 group"
              style={{
                transform: `rotateY(${angle}deg) translateZ(${radius}px)`,
                backfaceVisibility: 'hidden',
              }}
            >
              {item.type === 'video' ? (
                <VideoCard 
                  item={item} 
                  onUpdateTitle={onUpdateTitle} 
                  onReplaceMedia={onReplaceMedia}
                  isActive={isActive}
                />
              ) : (
                <ImageCard 
                  item={item} 
                  onUpdateTitle={onUpdateTitle} 
                  onReplaceMedia={onReplaceMedia} 
                />
              )}
              
              {/* Shine effect */}
              <div className="absolute inset-0 bg-gradient-to-tr from-white/0 via-white/5 to-white/0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"></div>
            </div>
          );
        })}
      </div>
      
      <style>{`
        .perspective-container {
          perspective: 1200px;
        }
      `}</style>
    </div>
  );
};

export default Carousel;