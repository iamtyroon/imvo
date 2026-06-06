/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/


import React, { useState, useRef, useEffect } from 'react';
import { generateImage, generateVoxelScene, IMAGE_SYSTEM_PROMPT, VOXEL_PROMPT } from './services/gemini';
import { extractHtmlFromText, hideBodyText, zoomCamera } from './utils/html';
import { 
  Sparkles, 
  Upload, 
  Image as ImageIcon, 
  Download, 
  Eye, 
  Plus, 
  Check, 
  AlertCircle, 
  Box, 
  Grid, 
  X, 
  Globe,
  Compass,
  Zap,
  HelpCircle,
  FileCode,
  Layers,
  RotateCw,
  Sun,
  Moon,
  Key
} from 'lucide-react';

type AppStatus = 'idle' | 'generating_image' | 'generating_voxels' | 'error';

// Available aspect ratios
const ASPECT_RATIOS = ["1:1", "3:4", "4:3", "16:9", "9:16"];

// Allowed file types
const ALLOWED_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/heic',
  'image/heif'
];

const SAMPLE_PROMPTS = [
    "A tree house under the sea",
    "A cyberpunk street food stall", 
    "An ancient temple floating in the sky",
    "A cozy winter cabin with smoke",
    "A futuristic mars rover",
    "A dragon guarding gold"
];

interface Example {
  img: string;
  html: string;
}

const EXAMPLES: Example[] = [
  { img: 'https://www.gstatic.com/aistudio/starter-apps/image_to_voxel/example1.png', html: '/examples/example1.html' },
  { img: 'https://www.gstatic.com/aistudio/starter-apps/image_to_voxel/example2.png', html: '/examples/example2.html' },
  { img: 'https://www.gstatic.com/aistudio/starter-apps/image_to_voxel/example3.png', html: '/examples/example3.html' },
];

const App: React.FC = () => {
  const [prompt, setPrompt] = useState('');
  const [placeholderIndex, setPlaceholderIndex] = useState(0);
  
  // Main View State
  const [imageData, setImageData] = useState<string | null>(null);
  const [voxelCode, setVoxelCode] = useState<string | null>(null);
  
  // User Content Persistence (Stores the user's work separately from examples)
  const [userContent, setUserContent] = useState<{
      image: string;
      voxel: string | null;
      prompt: string;
  } | null>(null);

  // Navigation State
  const [selectedTile, setSelectedTile] = useState<number | 'user' | null>(null);
  const [showGenerator, setShowGenerator] = useState(false);

  const [status, setStatus] = useState<AppStatus>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [useOptimization, setUseOptimization] = useState(true);
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [viewMode, setViewMode] = useState<'image' | 'voxel'>('image');
  
  // Streaming Thoughts State
  const [thinkingText, setThinkingText] = useState<string | null>(null);
  
  const [loadedThumbnails, setLoadedThumbnails] = useState<Record<string, string>>({});

  // New UI States
  const [isDragging, setIsDragging] = useState(false);
  const [isViewerVisible, setIsViewerVisible] = useState(true);

  // Theme Dark Mode State
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('theme-dark');
      if (saved !== null) {
        return saved === 'true';
      }
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return false;
  });

  useEffect(() => {
    localStorage.setItem('theme-dark', String(darkMode));
  }, [darkMode]);

  // Dynamic User Gemini API Key Storage
  const [userApiKey, setUserApiKey] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('user_gemini_api_key') || '';
    }
    return '';
  });
  const [showKeyInput, setShowKeyInput] = useState<boolean>(false);

  const handleApiKeyChange = (val: string) => {
    setUserApiKey(val);
    if (typeof window !== 'undefined') {
      localStorage.setItem('user_gemini_api_key', val);
    }
  };

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Rotate placeholders
  useEffect(() => {
    const interval = setInterval(() => {
        setPlaceholderIndex((prev) => (prev + 1) % SAMPLE_PROMPTS.length);
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  // Load thumbnails via fetch to bypass potential img tag static serving issues
  useEffect(() => {
    const createdUrls: string[] = [];
    const loadThumbnails = async () => {
      const loaded: Record<string, string> = {};
      await Promise.all(EXAMPLES.map(async (ex) => {
        try {
          const response = await fetch(ex.img);
          if (response.ok) {
            const blob = await response.blob();
            const url = URL.createObjectURL(blob);
            createdUrls.push(url);
            loaded[ex.img] = url;
          }
        } catch (e) {
          console.error("Failed to load thumbnail:", ex.img, e);
        }
      }));
      setLoadedThumbnails(loaded);
    };
    loadThumbnails();

    return () => {
        // Cleanup object URLs to avoid memory leaks
        createdUrls.forEach(url => URL.revokeObjectURL(url));
    };
  }, []);

  const handleError = (err: any) => {
    setStatus('error');
    setErrorMsg(err.message || 'An unexpected error occurred.');
    console.error(err);
  };

  const handleImageGenerate = async () => {
    if (!prompt.trim()) return;
    
    // Ensure we are effectively on the user tile logic
    setStatus('generating_image');
    setErrorMsg('');
    setImageData(null);
    setVoxelCode(null);
    setThinkingText(null);
    setViewMode('image');
    
    // Reveal viewer when generation starts
    setIsViewerVisible(true);

    try {
      // Pass the optimization flag directly to the generation service along with custom key
      const imageUrl = await generateImage(prompt, aspectRatio, useOptimization, userApiKey);
      
      // Update User Content
      const newUserContent = {
          image: imageUrl,
          voxel: null,
          prompt: prompt
      };
      setUserContent(newUserContent);
      
      // Update View
      setImageData(imageUrl);
      setVoxelCode(null);
      setSelectedTile('user');
      
      setStatus('idle');
      setShowGenerator(false); // Close generator on success
    } catch (err) {
      handleError(err);
    }
  };

  const processFile = (file: File) => {
    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      handleError(new Error("Invalid file type. Please upload PNG, JPEG, WEBP, HEIC, or HEIF."));
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      
      // Update User Content
      const newUserContent = {
          image: result,
          voxel: null,
          prompt: ''
      };
      setUserContent(newUserContent);

      // Update View
      setImageData(result);
      setVoxelCode(null);
      setViewMode('image');
      setStatus('idle');
      setErrorMsg('');
      setSelectedTile('user');
      setShowGenerator(false);
      
      // Reveal viewer on upload
      setIsViewerVisible(true);
    };
    reader.onerror = () => handleError(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) processFile(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
        processFile(file);
    }
  };

  const handleExampleClick = async (example: Example, index: number) => {
    if (status !== 'idle' && status !== 'error') return;
    
    setSelectedTile(index);
    setShowGenerator(false);
    setErrorMsg('');
    setThinkingText(null);
    setIsViewerVisible(true);
    
    try {
      // 1. Fetch Image
      const imgResponse = await fetch(example.img);
      if (!imgResponse.ok) throw new Error(`Failed to load example image: ${imgResponse.statusText}`);
      const imgBlob = await imgResponse.blob();
      
      const base64Img = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target?.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(imgBlob);
      });

      // 2. Fetch HTML
      let htmlText = '';
      try {
        const htmlResponse = await fetch(example.html);
        if (htmlResponse.ok) {
            const rawText = await htmlResponse.text();
            // Extract, clean, and zoom
            htmlText = zoomCamera(hideBodyText(extractHtmlFromText(rawText)));
        } else {
            console.warn("HTML file not found, using placeholder");
            htmlText = `<html><body><p>${example.html} not found.</p></body></html>`;
        }
      } catch (e) {
          console.warn("Failed to fetch HTML", e);
          htmlText = "<html><body>Error loading example scene.</body></html>";
      }

      setImageData(base64Img);
      setVoxelCode(htmlText);
      setViewMode('voxel'); // Switch directly to voxel view for examples
      setStatus('idle');

    } catch (err) {
      handleError(err);
    }
  };

  const handleUserTileClick = () => {
      if (status !== 'idle' && status !== 'error') return;

      if (selectedTile === 'user') {
          // Already selected? Toggle generator to allow editing/regenerating
          const willShow = !showGenerator;
          setShowGenerator(willShow);
          
          if (willShow) {
            // If opening generator, hide viewer until action taken
            setIsViewerVisible(false);
          } else {
            // If closing generator, if we have content, show it. 
            // If no content, show placeholder (and deselect tile to reset state).
            setIsViewerVisible(true);
            
            if (!userContent) {
              setSelectedTile(null);
            }
          }
      } else {
          // Switch to user content or initialize it
          setSelectedTile('user');
          setShowGenerator(true); 
          
          // Hide viewer when initializing create mode
          setIsViewerVisible(false);

          if (userContent) {
              setImageData(userContent.image);
              setVoxelCode(userContent.voxel);
              setPrompt(userContent.prompt); // Restore prompt
              setViewMode(userContent.voxel ? 'voxel' : 'image');
          } else {
              // If no content yet, clear the view to show default placeholder
              setImageData(null);
              setVoxelCode(null);
              setViewMode('image');
          }
      }
  };

  const handleVoxelize = async () => {
    if (!imageData) return;
    setStatus('generating_voxels');
    setErrorMsg('');
    setThinkingText(null);
    // Ensure visible during processing
    setIsViewerVisible(true);
    
    let thoughtBuffer = "";

    try {
      const codeRaw = await generateVoxelScene(imageData, (thoughtFragment) => {
          thoughtBuffer += thoughtFragment;
          
          const matches = thoughtBuffer.match(/\*\*([^*]+)\*\*/g);
          
          if (matches && matches.length > 0) {
              const lastMatch = matches[matches.length - 1];
              const header = lastMatch.replace(/\*\*/g, '').trim();
              setThinkingText(prev => prev === header ? prev : header);
          }
      }, userApiKey);
      
      // Clean and Zoom
      const code = zoomCamera(hideBodyText(codeRaw));
      setVoxelCode(code);
      
      // Update persisted user content if we are working on the user tile
      if (selectedTile === 'user') {
          setUserContent(prev => prev ? ({...prev, voxel: code}) : null);
      }
      
      setViewMode('voxel');
      setStatus('idle');
      setThinkingText(null);
    } catch (err) {
      handleError(err);
    }
  };

  const handleDownload = () => {
    if (viewMode === 'image' && imageData) {
      const a = document.createElement('a');
      a.href = imageData;
      const ext = imageData.includes('image/jpeg') ? 'jpg' : 'png';
      a.download = `voxelize-image-${Date.now()}.${ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } else if (viewMode === 'voxel' && voxelCode) {
      const a = document.createElement('a');
      a.href = `data:text/html;charset=utf-8,${encodeURIComponent(voxelCode)}`;
      a.download = `voxel-scene-${Date.now()}.html`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  const isLoading = status !== 'idle' && status !== 'error';

  // Construct the display prompt for loading screen
  const getDisplayPrompt = () => {
    if (status === 'generating_image') {
      return useOptimization ? `${IMAGE_SYSTEM_PROMPT}\n\nSubject: ${prompt}` : prompt;
    }
    if (status === 'generating_voxels') {
      return VOXEL_PROMPT;
    }
    return '';
  };

  return (
    <div className={`min-h-screen py-10 px-4 sm:px-6 lg:px-8 font-sans transition-colors duration-300 selection:bg-[#10A958]/20 selection:text-[#10A958] ${darkMode ? 'bg-[#121412] text-[#EBEAE6]' : 'bg-[#FAF9F6] text-[#1A1D1A]'}`}>
      <style>
        {`
          .loading-dots::after {
            content: '';
            animation: dots 2s steps(4, end) infinite;
          }
          @keyframes dots {
            0%, 20% { content: ''; }
            40% { content: '.'; }
            60% { content: '..'; }
            80% { content: '...'; }
          }
        `}
      </style>
      <div className="w-full max-w-4xl mx-auto space-y-6">
        
        {/* UPPER TOOLBAR FOR THEME & API KEY TOGGLE */}
        <div className="flex flex-col gap-3">
          <div className="flex justify-end items-center gap-3 pr-1">
            {/* API KEY CONFIGURATION BUTTON */}
            <button
              type="button"
              onClick={() => setShowKeyInput(!showKeyInput)}
              title="Configure Gemini API Key"
              className={`px-3 py-1.5 rounded-2xl border-[3px] transition-all duration-200 cursor-pointer flex items-center justify-center gap-1.5 text-xs font-bold uppercase tracking-wider
                ${showKeyInput
                  ? 'bg-[#10A958] border-[#1A1D1A] text-white shadow-[3.5px_3.5px_0px_0px_#1A1D1A]'
                  : darkMode 
                    ? 'bg-[#181A18] border-[#EBEAE6] text-[#EBEAE6] hover:bg-[#202320] shadow-[3.5px_3.5px_0px_0px_#EBEAE6]' 
                    : 'bg-white border-[#1A1D1A] text-[#1A1D1A] hover:bg-zinc-50 shadow-[3.5px_3.5px_0px_0px_#1A1D1A]'}
                active:translate-y-0.5 active:shadow-[1px_1px_0px_0px]`}
            >
              <Key className="w-3.5 h-3.5 text-[#10A958]" />
              <span>{userApiKey ? 'Key Set' : 'Set API Key'}</span>
            </button>

            {/* THEME SWITCHER */}
            <button
              type="button"
              onClick={() => setDarkMode(!darkMode)}
              title={darkMode ? 'Switch to light layout' : 'Switch to dark layout'}
              className={`px-3 py-1.5 rounded-2xl border-[3px] transition-all duration-200 cursor-pointer flex items-center justify-center gap-1.5 text-xs font-bold uppercase tracking-wider
                ${darkMode 
                  ? 'bg-[#181A18] border-[#EBEAE6] text-[#EBEAE6] hover:bg-[#202320] shadow-[3.5px_3.5px_0px_0px_#EBEAE6]' 
                  : 'bg-white border-[#1A1D1A] text-[#1A1D1A] hover:bg-zinc-50 shadow-[3.5px_3.5px_0px_0px_#1A1D1A]'}
                active:translate-y-0.5 active:shadow-[1px_1px_0px_0px]`}
            >
              {darkMode ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  <span>Light</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-indigo-500" />
                  <span>Dark</span>
                </>
              )}
            </button>
          </div>

          {/* DYNAMIC API KEY ENTRY DRAWER */}
          {showKeyInput && (
            <div className={`p-4 border-[3.5px] rounded-2xl max-w-md w-full ml-auto mr-1 space-y-2.5 transition-all duration-200 animate-in fade-in-50 slide-in-from-top-2
              ${darkMode 
                ? 'bg-[#181A18] border-[#EBEAE6] text-[#EBEAE6] shadow-[4px_4px_0px_0px_#EBEAE6]' 
                : 'bg-white border-[#1A1D1A] text-[#1A1D1A] shadow-[4px_4px_0px_0px_#1A1D1A]'}`}
            >
              <div className="flex items-center justify-between">
                <label htmlFor="apiKeyInput" className="text-[10px] font-bold uppercase tracking-widest flex items-center gap-1.5">
                  <Key className="w-3 h-3 text-[#10A958]" />
                  <span>Gemini API Key</span>
                </label>
                <span className="text-[9px] bg-[#10A958]/15 text-[#10A958] px-2 py-0.5 rounded-md font-bold uppercase tracking-wider">Browser Stored</span>
              </div>
              <div className="flex gap-2">
                <input
                  id="apiKeyInput"
                  type="password"
                  placeholder="AIzaSy..."
                  value={userApiKey}
                  onChange={(e) => handleApiKeyChange(e.target.value)}
                  className={`flex-1 px-3 py-2 border-[2.5px] rounded-xl text-xs outline-none font-mono tracking-wide
                    ${darkMode 
                      ? 'bg-[#121412] border-zinc-700 text-[#FAF9F6] focus:border-[#10A958]' 
                      : 'bg-white border-zinc-200 text-[#1A1D1A] focus:border-[#10A958]'}`}
                />
                <button
                  type="button"
                  onClick={() => setShowKeyInput(false)}
                  className={`px-3 py-1.5 bg-[#10A958] hover:bg-[#0E944D] text-white text-[10px] uppercase tracking-wider font-bold rounded-xl active:translate-y-0.5 cursor-pointer border-2
                    ${darkMode ? 'border-zinc-800' : 'border-zinc-800'}`}
                >
                  Save
                </button>
              </div>
              <p className={`text-[9.5px] leading-relaxed ${darkMode ? 'text-zinc-500' : 'text-zinc-400'}`}>
                To export or run locally, enter your Gemini API Key here. It is used strictly on the client to communicate with Gemini endpoints and is never sent elsewhere.
              </p>
            </div>
          )}
        </div>

        {/* Header */}
        <div className="text-center pb-2 max-w-xl mx-auto">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight font-display">
            Image to Voxel Art
          </h1>
          <p className={`mt-2 text-sm leading-relaxed ${darkMode ? 'text-zinc-400' : 'text-zinc-500'}`}>
            Upload or describe a concept to generate static images and compile them into stunning interactive 3D voxel scenes.
          </p>
        </div>

        {/* Dashboard Grid - 3 Examples & 1 Actions Creator */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 w-full">
            {EXAMPLES.map((ex, idx) => (
                <button
                    key={idx}
                    type="button"
                    onClick={() => handleExampleClick(ex, idx)}
                    disabled={isLoading}
                    aria-label={`Load Example ${idx + 1}`}
                    className={`aspect-square relative overflow-hidden group focus:outline-none disabled:opacity-50 cursor-pointer transition-all duration-300 rounded-2xl border-[3.5px]
                        ${darkMode 
                          ? 'bg-[#181A18]' 
                          : 'bg-white'}
                        ${selectedTile === idx 
                            ? 'scale-[1.03] border-[#10A958] shadow-[4px_4px_0px_0px_#10A958]' 
                            : `${darkMode ? 'border-[#EBEAE6] hover:border-[#10A958]' : 'border-[#1A1D1A] hover:border-[#10A958]'} shadow-[4px_4px_0px_0px] ${darkMode ? 'shadow-[#EBEAE6]' : 'shadow-[#1A1D1A]'} hover:scale-[1.01] hover:-translate-y-1 hover:shadow-[6px_6px_0px_0px]`}
                    `}
                    title="Click to view example scene"
                >
                     {loadedThumbnails[ex.img] ? (
                        <img 
                            src={loadedThumbnails[ex.img]} 
                            alt={`Example ${idx + 1}`} 
                            className="w-full h-full object-cover"
                        />
                     ) : (
                        <div className={`w-full h-full flex items-center justify-center text-xs uppercase font-semibold animate-pulse ${darkMode ? 'bg-zinc-900 text-zinc-500' : 'bg-zinc-50 text-zinc-400'}`}>
                            Loading...
                        </div>
                     )}
                     
                     {/* Overlay Indicator */}
                     <div className={`absolute top-2.5 left-2.5 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider rounded-xl border-2 backdrop-blur-md transition-all
                        ${selectedTile === idx 
                          ? 'bg-[#10A958] text-white border-[#10A958]' 
                          : `${darkMode ? 'bg-[#181A18]/90 text-zinc-300 border-zinc-700' : 'bg-white/90 text-zinc-600 border-zinc-200'} group-hover:bg-white`} `}>
                       Ex. 0{idx + 1}
                     </div>
                </button>
            ))}
            
             {/* User Generate / Generated Tile */}
             <button
                type="button"
                onClick={handleUserTileClick}
                disabled={isLoading}
                aria-label="Generate new scene"
                className={`aspect-square flex flex-col items-center justify-center transition-all duration-300 focus:outline-none disabled:opacity-50 group overflow-hidden relative rounded-2xl border-[3.5px]
                    ${darkMode 
                      ? 'bg-[#181A18]' 
                      : 'bg-white'}
                    ${selectedTile === 'user' 
                        ? 'scale-[1.03] border-[#10A958] shadow-[4px_4px_0px_0px_#10A958]' 
                        : `${darkMode ? 'border-[#EBEAE6] hover:border-[#10A958]' : 'border-[#1A1D1A] hover:border-[#10A958]'} shadow-[4px_4px_0px_0px] ${darkMode ? 'shadow-[#EBEAE6]' : 'shadow-[#1A1D1A]'} hover:scale-[1.01] hover:-translate-y-1 hover:shadow-[6px_6px_0px_0px]`}
                `}
                title={userContent ? "View your generated voxel card" : "Generate or upload a new custom scene"}
             >
                 {userContent ? (
                      <div className="relative w-full h-full">
                        <img src={userContent.image} alt="My Generation" className="w-full h-full object-cover" />
                        
                        {/* Overlay when deselected */}
                        {selectedTile !== 'user' && (
                             <div className="absolute inset-0 bg-black/30 flex items-center justify-center group-hover:bg-black/45 transition-all">
                                <Plus className="w-10 h-10 text-white drop-shadow-sm" />
                             </div>
                        )}

                        {/* Top Indicator badge */}
                        <div className="absolute top-2.5 left-2.5 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider rounded-xl border-2 bg-[#10A958] text-white border-[#10A958]">
                          Yours
                        </div>

                        {/* Overlay when editing */}
                        {selectedTile === 'user' && showGenerator && (
                            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center gap-1">
                                <Sparkles className="w-6 h-6 text-[#10A958]" />
                                <span className="text-white font-bold tracking-wider uppercase text-[10px]">Modifying</span>
                            </div>
                        )}
                      </div>
                 ) : (
                    <div className="flex flex-col items-center justify-center p-4 text-center">
                        <div className={`w-12 h-12 rounded-full flex items-center justify-center mb-3 transition-all duration-200
                          ${showGenerator 
                            ? 'bg-[#10A958]/15 text-[#10A958]' 
                            : `${darkMode ? 'bg-[#2E332E] text-zinc-300' : 'bg-zinc-100 text-zinc-500'} group-hover:bg-[#10A958]/10 group-hover:text-[#10A958]`}`}>
                          {showGenerator ? (
                            <X className="w-5 h-5" />
                          ) : (
                            <Plus className="w-5 h-5" />
                          )}
                        </div>
                        <span className={`text-[11px] font-bold tracking-widest uppercase ${darkMode ? 'text-zinc-300' : 'text-zinc-700'}`}>
                          {showGenerator ? 'Close Settings' : 'Create Custom'}
                        </span>
                    </div>
                 )}
             </button>
        </div>

        {/* Generator Input Section (Collapsible) */}
        {showGenerator && (
            <div className={`space-y-6 animate-in slide-in-from-top-4 fade-in duration-300 border-[3.5px] p-6 sm:p-8 rounded-3xl relative z-10
              ${darkMode 
                ? 'bg-[#181A18] border-[#EBEAE6] text-[#EBEAE6] shadow-[6px_6px_0px_0px_#EBEAE6]' 
                : 'bg-white border-[#1A1D1A] text-[#1A1D1A] shadow-[6px_6px_0px_0px_#1A1D1A]'}`}>
              
              <div className={`flex items-center justify-between border-b pb-4 ${darkMode ? 'border-[#2E332E]' : 'border-zinc-100'}`}>
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#10A958]" />
                  <span className={`text-xs font-bold uppercase tracking-wider font-display ${darkMode ? 'text-zinc-300' : 'text-zinc-700'}`}>Creator Engine Settings</span>
                </div>
                <button type="button" onClick={() => setShowGenerator(false)} className={`transition-colors cursor-pointer ${darkMode ? 'text-zinc-400 hover:text-zinc-200' : 'text-zinc-400 hover:text-zinc-600'}`}>
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Upload Section */}
              <div className="w-full">
                  <label className={`block text-xs font-bold mb-2 uppercase tracking-wider ${darkMode ? 'text-zinc-400' : 'text-zinc-500'}`}>
                      Option A: Upload Image
                  </label>
                  <div 
                      onDragOver={handleDragOver}
                      onDragLeave={handleDragLeave}
                      onDrop={handleDrop}
                      onClick={() => fileInputRef.current?.click()}
                      className={`
                          w-full py-8 border-[3px] border-dashed flex flex-col items-center justify-center cursor-pointer transition-all rounded-2xl group
                          ${isDragging 
                            ? 'bg-[#10A958]/5 border-[#10A958]' 
                            : `${darkMode ? 'bg-[#121412] border-zinc-700 hover:border-[#10A958] hover:bg-[#181A18]' : 'bg-[#FBFBFA] border-zinc-200 hover:border-[#10A958] hover:bg-white'}`}
                      `}
                  >
                      <input
                          type="file"
                          accept={ALLOWED_MIME_TYPES.join(',')}
                          ref={fileInputRef}
                          onChange={handleFileUpload}
                          className="hidden"
                      />
                      <Upload className="w-8 h-8 text-zinc-400 group-hover:text-[#10A958] mb-2 transition-colors" />
                      <p className={`font-bold text-xs uppercase tracking-wide ${darkMode ? 'text-zinc-300' : 'text-zinc-600'}`}>Drag and drop or click to upload</p>
                      <p className={`text-[10px] mt-1 ${darkMode ? 'text-zinc-500' : 'text-zinc-400'}`}>PNG, JPG, WEBP, or HEIC</p>
                  </div>
              </div>
              
              <div className="relative flex items-center justify-center w-full">
                   <div className={`border-t w-full absolute ${darkMode ? 'border-[#2E332E]' : 'border-zinc-100'}`}></div>
                   <span className={`px-4 text-[10px] font-bold uppercase relative z-10 ${darkMode ? 'bg-[#181A18] text-zinc-500' : 'bg-white text-zinc-400'}`}>OR</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                  <div className="md:col-span-2 w-full">
                    <label htmlFor="prompt" className={`block text-xs font-bold mb-2 uppercase tracking-wider ${darkMode ? 'text-zinc-400' : 'text-zinc-500'}`}>
                        Option B: Describe Image Prompt
                    </label>
                    <div className="relative">
                      <input
                          id="prompt"
                          type="text"
                          value={prompt}
                          onChange={(e) => setPrompt(e.target.value)}
                          placeholder={SAMPLE_PROMPTS[placeholderIndex]}
                          aria-label="Image prompt description"
                          className={`w-full px-4 h-11 border-[2.5px] rounded-xl outline-none text-sm transition-all duration-150 font-sans
                            ${darkMode 
                              ? 'bg-[#121412] border-zinc-700 focus:border-[#10A958] text-[#FAF9F6] placeholder-zinc-600' 
                              : 'bg-white border-zinc-200 focus:border-[#10A958] text-[#1A1D1A] placeholder-zinc-300'}`}
                          disabled={isLoading}
                      />
                    </div>
                  </div>
                  
                  <div className="w-full">
                      <label htmlFor="aspect" className={`block text-xs font-bold mb-2 uppercase tracking-wider ${darkMode ? 'text-zinc-400' : 'text-zinc-500'}`}>
                      Aspect Ratio
                      </label>
                      <select
                          id="aspect"
                          value={aspectRatio}
                          onChange={(e) => setAspectRatio(e.target.value)}
                          disabled={isLoading}
                          aria-label="Select aspect ratio"
                          className={`w-full px-4 h-11 border-[2.5px] rounded-xl text-sm outline-none transition-all duration-150 cursor-pointer
                            ${darkMode 
                              ? 'bg-[#121412] border-zinc-700 text-[#FAF9F6] focus:border-[#10A958]' 
                              : 'bg-white border-zinc-200 text-[#1A1D1A] focus:border-[#10A958]'}`}
                      >
                          {ASPECT_RATIOS.map(ratio => (
                              <option key={ratio} value={ratio}>{ratio}</option>
                          ))}
                      </select>
                  </div>
              </div>

              <div className={`flex flex-col sm:flex-row justify-between items-center gap-4 pt-4 border-t ${darkMode ? 'border-[#2E332E]' : 'border-zinc-100'}`}>
                  <label 
                      className="flex items-center cursor-pointer select-none"
                      title="Apply optimized styles with detailed parameters for crisp 3D rendering elements"
                  >
                      <div className="relative">
                        <input
                            type="checkbox"
                            className="sr-only"
                            checked={useOptimization}
                            onChange={(e) => setUseOptimization(e.target.checked)}
                            disabled={isLoading}
                            aria-label="Toggle scene prompt optimization"
                        />
                        <div className={`block w-9 h-5 rounded-full transition-colors ${useOptimization ? 'bg-[#10A958]' : (darkMode ? 'bg-zinc-700' : 'bg-zinc-200')}`}></div>
                        <div className={`dot absolute left-0.5 top-0.5 bg-white w-4 h-4 rounded-full transition-transform duration-200 ${useOptimization ? 'translate-x-4' : ''}`}></div>
                      </div>
                      <div className={`ml-3 text-xs font-bold uppercase tracking-wider ${darkMode ? 'text-zinc-300' : 'text-zinc-600'}`}>Optimise Prompts</div>
                  </label>

                  <button
                      type="button"
                      onClick={handleImageGenerate}
                      disabled={isLoading || !prompt.trim()}
                      title="Generate a new image based on your prompt"
                      aria-label="Generate image"
                      className={`w-full sm:w-40 h-11 bg-[#10A958] hover:bg-[#0E944D] text-white font-bold uppercase text-xs tracking-wider rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer border-[2.5px]
                        ${darkMode ? 'border-zinc-700 shadow-[2px_2px_0px_0px_#10A958]' : 'border-zinc-800 shadow-[2px_2px_0px_0px_#10A958]'}`}
                  >
                      {status === 'generating_image' ? (
                        <>
                          <RotateCw className="w-4 h-4 animate-spin" />
                          <span>Generating...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4" />
                          <span>Generate</span>
                        </>
                      )}
                  </button>
              </div>
            </div>
        )}

        {/* Error Message */}
        {errorMsg && (
          <div className={`p-4 border-[3px] text-xs font-bold animate-in fade-in flex items-center gap-2 rounded-2xl
            ${darkMode 
              ? 'bg-red-950/40 border-red-900 text-red-400' 
              : 'bg-red-50 border-red-300 text-red-700'}`} role="alert">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>ERROR: {errorMsg}</span>
          </div>
        )}

        {/* Viewer & Buttons Wrapper */}
        <div className="space-y-4">
            {/* Viewer Section */}
            {isViewerVisible && (
            <div className={`w-full aspect-square border-[3.5px] relative flex items-center justify-center overflow-hidden rounded-3xl transition-all duration-300
              ${darkMode 
                ? 'bg-[#181A18] border-[#EBEAE6] shadow-[6px_6px_0px_0px_#EBEAE6]' 
                : 'bg-[#F4F3EF] border-[#1A1D1A] shadow-[6px_6px_0px_0px_#1A1D1A]'}`} 
              role="region" aria-label="Content Viewer">
            
            {/* Loading Overlay */}
            {isLoading && (
                <div className={`absolute inset-0 z-20 flex flex-col items-center justify-center p-8 text-center backdrop-blur-sm
                  ${darkMode ? 'bg-[#181A18]/95' : 'bg-white/95'}`} aria-live="polite">
                    <div className="w-10 h-10 rounded-full border-4 border-zinc-200 border-t-[#10A958] animate-spin mb-4" />
                    
                    {/* Model Status */}
                    <div className={`text-base font-bold tracking-tight uppercase font-display mb-1 ${darkMode ? 'text-zinc-100' : 'text-zinc-800'}`}>
                        {status === 'generating_image' 
                            ? 'Creating flat artwork' 
                            : 'Converting to three.js scene'}
                    </div>

                    {/* Thinking Text */}
                    <div className="opacity-70 font-mono text-xs text-[#10A958] tracking-widest max-w-sm uppercase">
                        {thinkingText ? (
                            <span>
                                {thinkingText}
                                <span className="loading-dots"></span>
                            </span>
                        ) : (
                            <span className="loading-dots">Thinking</span>
                        )}
                    </div>
                </div>
            )}

            {!imageData && !isLoading && status !== 'error' && (
                <div className="text-center p-8 pointer-events-none space-y-4">
                  <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mx-auto border-2
                    ${darkMode ? 'bg-[#121412] border-zinc-700' : 'bg-white border-zinc-200'}`}>
                    <Box className={`w-8 h-8 stroke-[1.25] ${darkMode ? 'text-zinc-600' : 'text-zinc-300'}`} />
                  </div>
                  <div className="space-y-1">
                    <p className={`text-sm font-bold font-display uppercase tracking-wider ${darkMode ? 'text-zinc-300' : 'text-zinc-500'}`}>No Scene Selected</p>
                    <p className={`text-xs max-w-xs mx-auto ${darkMode ? 'text-zinc-500' : 'text-zinc-400'}`}>Select a pre-made scene from the top bar gallery or open Custom Mode to make your own.</p>
                  </div>
                </div>
            )}

            {imageData && viewMode === 'image' && (
                <img src={imageData} alt="Generated or Uploaded" className="w-full h-full object-contain" />
            )}

            {voxelCode && viewMode === 'voxel' && (
                <iframe
                title="Voxel Scene"
                srcDoc={voxelCode}
                className="w-full h-full border-0"
                sandbox="allow-scripts allow-same-origin allow-popups"
                />
            )}
            
            {/* Embedded Pill Switcher */}
            {imageData && voxelCode && !isLoading && (
              <div className={`absolute bottom-4 left-1/2 -translate-x-1/2 px-1.5 py-1.5 backdrop-blur-md rounded-full border-2 shadow-lg flex items-center gap-1
                ${darkMode ? 'bg-[#121412]/90 border-[#EBEAE6]' : 'bg-white/95 border-[#1A1D1A]'}`}>
                <button
                  type="button"
                  onClick={() => setViewMode('image')}
                  className={`px-4 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer
                    ${viewMode === 'image' 
                      ? 'bg-[#10A958] text-white' 
                      : (darkMode ? 'text-zinc-400 hover:text-zinc-200' : 'text-zinc-600 hover:text-zinc-900')}`}
                >
                  Source Image
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('voxel')}
                  className={`px-4 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider transition-all duration-200 cursor-pointer
                    ${viewMode === 'voxel' 
                      ? 'bg-[#10A958] text-white' 
                      : (darkMode ? 'text-zinc-400 hover:text-zinc-200' : 'text-zinc-600 hover:text-zinc-900')}`}
                >
                  3D Scene
                </button>
              </div>
            )}
            </div>
            )}

            {/* Action Buttons */}
            {isViewerVisible && imageData && !isLoading && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            
              {/* Optional secondary switcher if user needs download helper */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownload}
                  title={viewMode === 'image' ? 'Download the generated image' : 'Download the voxel HTML compilation'}
                  aria-label={viewMode === 'image' ? 'Download image' : 'Download HTML'}
                  className={`px-4 py-2.5 border-[3px] font-bold uppercase text-[10px] tracking-wider rounded-xl transition-all shadow-sm flex items-center gap-1.5 cursor-pointer
                    ${darkMode 
                      ? 'bg-[#181A18] hover:bg-[#202320] border-[#EBEAE6] text-[#EBEAE6] shadow-[2px_2px_0px_0px_#EBEAE6]' 
                      : 'bg-white hover:bg-zinc-50 border-[#1A1D1A] text-[#1A1D1A] shadow-[2px_2px_0px_0px_#1A1D1A]'}
                    active:translate-y-0.5 active:shadow-[1px_1px_0px_0px]`}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{viewMode === 'image' ? 'Save Image' : 'Save 3D HTML'}</span>
                </button>
              </div>
              
              {/* Primary Convert / Voxelize button */}
              <div>
                <button
                  type="button"
                  onClick={handleVoxelize}
                  title="Generate interactive 3D voxel art models using Gemini 3 thinking engine"
                  aria-label="Generate voxel art"
                  className={`px-6 py-2.5 bg-[#10A958] hover:bg-[#0E944D] border-[3px] text-white font-bold uppercase text-[10px] tracking-wider rounded-xl transition-all flex items-center gap-1.5 cursor-pointer
                    ${darkMode 
                      ? 'border-[#EBEAE6] shadow-[2px_2px_0px_0px_#10A958]' 
                      : 'border-[#1A1D1A] shadow-[2px_2px_0px_0px_#10A958]'}
                    active:translate-y-0.5 active:shadow-[1px_1px_0px_0px]`}
                >
                  <Box className="w-3.5 h-3.5" />
                  <span>{voxelCode ? 'Regenerate Voxel Scene' : 'Convert to Voxel Art'}</span>
                </button>
              </div>
              
            </div>
            )}
        </div>

      </div>
    </div>
  );
};

export default App;
