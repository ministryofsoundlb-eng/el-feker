import React, { useState, useRef } from 'react';

interface ControlUIProps {
  onGenerate: (prompt: string) => void;
  onUpload: (files: FileList) => void;
  isGenerating: boolean;
  gestureStatus: string;
}

const ControlUI: React.FC<ControlUIProps> = ({ onGenerate, onUpload, isGenerating, gestureStatus }) => {
  const [prompt, setPrompt] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (prompt.trim()) {
      onGenerate(prompt);
      setPrompt('');
      setIsOpen(false);
    }
  };

  const handleFileClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onUpload(e.target.files);
      setIsOpen(false);
      e.target.value = ''; // Reset
    }
  };

  return (
    <>
      {/* Top Bar Status */}
      <div className="fixed top-0 left-0 w-full p-6 flex justify-between items-start pointer-events-none z-40">
        <div>
          <h1 className="text-3xl font-orbitron font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-purple-500 drop-shadow-[0_0_10px_rgba(6,182,212,0.5)]">
            HOLOWHEEL
          </h1>
          <p className="text-sm text-cyan-200/60 mt-1 font-mono tracking-wider">
            HAND TRACKING ENABLED
          </p>
        </div>
        
        <div className="flex flex-col items-end gap-2">
             <div className="bg-black/60 backdrop-blur-md border border-cyan-500/30 px-4 py-2 rounded-full shadow-[0_0_15px_rgba(6,182,212,0.2)]">
            <span className="flex items-center gap-2 text-sm font-mono text-cyan-400">
              <span className={`w-2 h-2 rounded-full ${gestureStatus === 'PINCHING' ? 'bg-green-400 animate-pulse' : 'bg-cyan-600'}`}></span>
              {gestureStatus}
            </span>
          </div>
          <div className="text-[10px] text-white/40 max-w-[200px] text-right">
            Pinch & Drag to Rotate • Open Hand to Hover
          </div>
        </div>
      </div>

      {/* Floating Action Button */}
      <div className="fixed bottom-8 left-8 z-50">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="group relative flex items-center justify-center w-14 h-14 bg-cyan-500 hover:bg-cyan-400 text-black rounded-full shadow-[0_0_20px_rgba(6,182,212,0.6)] transition-all duration-300 active:scale-95"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 transition-transform group-hover:rotate-90" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
        </button>
      </div>

      {/* Generation Modal */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-gray-900 border border-cyan-500/50 rounded-2xl w-full max-w-md p-6 shadow-[0_0_50px_rgba(6,182,212,0.2)]">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-orbitron text-white">ADD MEDIA</h2>
              <button onClick={() => setIsOpen(false)} className="text-white/50 hover:text-white">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm text-cyan-300/80 mb-2 font-mono">GENERATE WITH AI</label>
                <input 
                  type="text" 
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="e.g. Cyberpunk samurai cat in neon city"
                  className="w-full bg-black/50 border border-white/20 rounded-lg p-3 text-white focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition-all placeholder-white/20"
                  autoFocus
                />
              </div>
              
              <button 
                type="submit" 
                disabled={isGenerating}
                className="w-full bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-bold py-3 px-4 rounded-lg shadow-lg transform transition-transform active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {isGenerating ? (
                  <>
                    <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    GENERATING...
                  </>
                ) : (
                  <>
                    GENERATE
                  </>
                )}
              </button>
            </form>

            <div className="relative my-6">
               <div className="absolute inset-0 flex items-center">
                 <div className="w-full border-t border-white/10"></div>
               </div>
               <div className="relative flex justify-center text-xs">
                 <span className="bg-gray-900 px-2 text-white/40 font-mono">OR UPLOAD FILE</span>
               </div>
            </div>

            <button
               onClick={handleFileClick}
               className="w-full border border-white/20 hover:bg-white/5 text-white py-3 px-4 rounded-lg transition-colors flex items-center justify-center gap-2 font-mono text-sm"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-cyan-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
              UPLOAD IMAGE / VIDEO
            </button>
            <input 
              type="file" 
              ref={fileInputRef} 
              className="hidden" 
              accept="image/*,video/*" 
              multiple 
              onChange={handleFileChange}
            />
          </div>
        </div>
      )}
    </>
  );
};

export default ControlUI;
