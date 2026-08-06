import React, { useState, useRef, useEffect } from 'react';
import { Upload, Play, Monitor, Smartphone, Download, Settings, Image as ImageIcon, Video, Music, Type, Activity, Pause, Scissors, Lock, Unlock, Eye, EyeOff, GripVertical, Square, SkipBack, SkipForward, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const EditorScreen = () => {
  const navigate = useNavigate();
  
  const [aspectRatio, setAspectRatio] = useState('desktop');
  const [resolution, setResolution] = useState('1080p');
  
  const [assets, setAssets] = useState([]);
  const [elements, setElements] = useState([]);
  const [selectedElementId, setSelectedElementId] = useState(null);
  
  // Layout States
  const [showLeftPanel, setShowLeftPanel] = useState(true);
  const [showRightPanel, setShowRightPanel] = useState(true);
  
  const initialTracks = Array.from({ length: 20 }, (_, i) => ({
    id: i + 1, name: `Camada ${i + 1}`, locked: false, hidden: false
  }));
  const [tracks, setTracks] = useState(initialTracks);
  
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const maxDuration = 300; 
  
  const fileInputRef = useRef(null);
  const animationRef = useRef(null);
  const lastTimeRef = useRef(performance.now());
  const audioRefs = useRef({});
  
  const timelineRef = useRef(null);
  const canvasRef = useRef(null);
  const tracksContainerRef = useRef(null);

  const [isTimelineDragging, setIsTimelineDragging] = useState(false);
  const [timelineDragContext, setTimelineDragContext] = useState(null);

  // --- TIMELINE TRIM (RESIZE) STATE ---
  const [isTimelineTrimming, setIsTimelineTrimming] = useState(false);
  const [trimContext, setTrimContext] = useState(null);

  const [isCanvasDragging, setIsCanvasDragging] = useState(false);
  const [canvasDragContext, setCanvasDragContext] = useState(null);

  // --- CANVAS RESIZE STATE ---
  const [isCanvasResizing, setIsCanvasResizing] = useState(false);
  const [canvasResizeContext, setCanvasResizeContext] = useState(null);

  // --- EXPORT STATE ---
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportFilename, setExportFilename] = useState("MeuVideo");
  const [exportFormat, setExportFormat] = useState("mp4");
  const [exportResolution, setExportResolution] = useState("1080p");
  const [exportAudioCodec, setExportAudioCodec] = useState("aac");
  const [exportAudioBitrate, setExportAudioBitrate] = useState("192k");
  const [exportProgress, setExportProgress] = useState(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState("");

  // --- CANVAS VIEW OPTIONS ---
  const [canvasZoom, setCanvasZoom] = useState(1);
  const [isFloatingPreview, setIsFloatingPreview] = useState(false);
  const [floatingPreviewPos, setFloatingPreviewPos] = useState({ x: 100, y: 100 });
  const [isDraggingPreview, setIsDraggingPreview] = useState(false);
  const [previewDragCtx, setPreviewDragCtx] = useState(null);

  // GLOBAL MOUSE EVENTS
  useEffect(() => {
    const handleMouseMove = (e) => {
      // 0. CANVAS RESIZING
      if (isCanvasResizing && canvasResizeContext && canvasRef.current) {
         const { element, startX, startY, originalX, originalY, originalWidth, originalHeight, handleType } = canvasResizeContext;
         const deltaX = (e.clientX - startX) / canvasZoom;
         const deltaY = (e.clientY - startY) / canvasZoom;
         
         setElements(prev => prev.map(el => {
            if (el.id === element.id) {
               let newX = originalX;
               let newY = originalY;
               let newWidth = originalWidth;
               let newHeight = originalHeight;
               
               if (handleType === 'e' || handleType === 'se' || handleType === 'ne') newWidth = originalWidth + deltaX;
               if (handleType === 'w' || handleType === 'sw' || handleType === 'nw') {
                  newWidth = originalWidth - deltaX;
                  newX = originalX + deltaX;
               }
               
               if (handleType === 's' || handleType === 'se' || handleType === 'sw') newHeight = originalHeight + deltaY;
               if (handleType === 'n' || handleType === 'ne' || handleType === 'nw') {
                  newHeight = originalHeight - deltaY;
                  newY = originalY + deltaY;
               }

               // Proportional Logic for Corners
               if (['nw', 'ne', 'sw', 'se'].includes(handleType)) {
                   const ratio = originalWidth / originalHeight;
                   if (Math.abs(deltaX) > Math.abs(deltaY)) {
                       newHeight = newWidth / ratio;
                       if (handleType === 'nw' || handleType === 'ne') newY = originalY + (originalHeight - newHeight);
                   } else {
                       newWidth = newHeight * ratio;
                       if (handleType === 'nw' || handleType === 'sw') newX = originalX + (originalWidth - newWidth);
                   }
               }

               if (newWidth < 20) { newWidth = 20; if (handleType.includes('w')) newX = originalX + originalWidth - 20; }
               if (newHeight < 20) { newHeight = 20; if (handleType.includes('n')) newY = originalY + originalHeight - 20; }

               return { ...el, x: newX, y: newY, width: newWidth, height: newHeight };
            }
            return el;
         }));
      }

      // 1. TIMELINE TRIM
      if (isTimelineTrimming && trimContext && timelineRef.current) {
        const tRect = timelineRef.current.getBoundingClientRect();
        const deltaX = e.clientX - trimContext.startX;
        const deltaTime = (deltaX / tRect.width) * maxDuration;
        
        setElements(prev => prev.map(el => {
          if (el.id === trimContext.element.id) {
             if (trimContext.handleType === 'left') {
                let newStartTime = trimContext.originalTime + deltaTime;
                if (newStartTime < 0) newStartTime = 0;
                if (newStartTime > el.endTime - 0.5) newStartTime = el.endTime - 0.5; // Min duration 0.5s
                return { ...el, startTime: newStartTime };
             } else if (trimContext.handleType === 'right') {
                let newEndTime = trimContext.originalTime + deltaTime;
                if (newEndTime > maxDuration) newEndTime = maxDuration;
                if (newEndTime < el.startTime + 0.5) newEndTime = el.startTime + 0.5;
                return { ...el, endTime: newEndTime };
             }
          }
          return el;
        }));
      }

      // 2. TIMELINE DRAG
      if (isTimelineDragging && timelineDragContext && timelineRef.current && tracksContainerRef.current) {
        const tRect = timelineRef.current.getBoundingClientRect();
        const deltaX = e.clientX - timelineDragContext.startX;
        const deltaTime = (deltaX / tRect.width) * maxDuration;
        
        let newStartTime = timelineDragContext.originalStartTime + deltaTime;
        if (newStartTime < 0) newStartTime = 0;
        
        const duration = timelineDragContext.element.endTime - timelineDragContext.element.startTime;
        let newEndTime = newStartTime + duration;
        
        if (newEndTime > maxDuration) {
          newEndTime = maxDuration;
          newStartTime = maxDuration - duration;
        }

        const trRect = tracksContainerRef.current.getBoundingClientRect();
        const yOffset = e.clientY - trRect.top + tracksContainerRef.current.scrollTop;
        let hoveredTrackIndex = Math.floor(yOffset / 48); 
        if (hoveredTrackIndex < 0) hoveredTrackIndex = 0;
        if (hoveredTrackIndex >= tracks.length) hoveredTrackIndex = tracks.length - 1;
        
        const targetTrackId = tracks[hoveredTrackIndex].id;
        const isLocked = tracks[hoveredTrackIndex].locked;

        setElements(prev => prev.map(el => {
          if (el.id === timelineDragContext.element.id) {
             return { 
                ...el, 
                startTime: newStartTime, 
                endTime: newEndTime,
                trackId: isLocked ? el.trackId : targetTrackId 
             };
          }
          return el;
        }));
      }

      // 3. CANVAS DRAG
      if (isCanvasDragging && canvasDragContext && canvasRef.current) {
         const deltaX = (e.clientX - canvasDragContext.startX) / canvasZoom;
         const deltaY = (e.clientY - canvasDragContext.startY) / canvasZoom;
         
         setElements(prev => prev.map(el => {
            if (el.id === canvasDragContext.element.id) {
               return { ...el, x: canvasDragContext.originalX + deltaX, y: canvasDragContext.originalY + deltaY };
            }
            return el;
         }));
      }

      // 4. FLOATING PREVIEW DRAG
      if (isDraggingPreview && previewDragCtx) {
         setFloatingPreviewPos({
            x: previewDragCtx.originalX + (e.clientX - previewDragCtx.startX),
            y: previewDragCtx.originalY + (e.clientY - previewDragCtx.startY)
         });
      }
    };

    const handleMouseUp = () => {
      if (isTimelineDragging) {
        setIsTimelineDragging(false);
        setTimelineDragContext(null);
      }
      if (isTimelineTrimming) {
        setIsTimelineTrimming(false);
        setTrimContext(null);
      }
      if (isCanvasDragging) {
        setIsCanvasDragging(false);
        setCanvasDragContext(null);
      }
      if (isCanvasResizing) {
        setIsCanvasResizing(false);
        setCanvasResizeContext(null);
      }
      if (isDraggingPreview) {
        setIsDraggingPreview(false);
        setPreviewDragCtx(null);
      }
    };

    if (isTimelineDragging || isCanvasDragging || isTimelineTrimming || isCanvasResizing || isDraggingPreview) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isTimelineDragging, timelineDragContext, isCanvasDragging, canvasDragContext, isTimelineTrimming, trimContext, isCanvasResizing, canvasResizeContext, isDraggingPreview, previewDragCtx, maxDuration, tracks, canvasZoom]);


  const addAsset = (file, type, serverData = null) => {
    const newAsset = {
      id: Date.now(),
      file,
      url: URL.createObjectURL(file), // Local preview URL
      serverFilename: serverData ? serverData.serverFilename : null, // Used for backend render
      type,
      name: file.name
    };
    setAssets(prev => [...prev, newAsset]);
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    let type = 'unknown';
    if (file.type.startsWith('video/')) type = 'video';
    else if (file.type.startsWith('audio/')) type = 'audio';
    else if (file.type.startsWith('image/')) type = 'image';
    else if (file.name.endsWith('.srt')) type = 'srt';

    if (type === 'unknown') {
       return alert('Formato de arquivo não suportado.');
    }

    // Upload to backend for render engine
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await fetch('http://localhost:3001/api/upload', {
         method: 'POST',
         body: formData
      });
      const data = await res.json();
      if (data.serverFilename) {
         addAsset(file, type, data);
      }
    } catch (err) {
      console.error(err);
      alert('Erro ao enviar o arquivo para o servidor.');
    }
  };

  const getFirstAvailableTrack = () => {
    for (let t of tracks) {
      if (!t.locked && !elements.find(el => el.trackId === t.id)) return t.id;
    }
    return tracks[0].id;
  };

  const calculateAutoFillSizes = () => {
     const w = aspectRatio === 'desktop' ? 640 : 360;
     const h = aspectRatio === 'desktop' ? 360 : 640;
     return { w, h };
  };

  // Helper to get media duration asynchronously
  const getMediaDuration = (url, type) => {
    return new Promise((resolve) => {
      if (type !== 'video' && type !== 'audio') {
        resolve(10); // Default for images/spectra
        return;
      }
      const media = document.createElement(type);
      media.preload = 'metadata';
      media.onloadedmetadata = () => resolve(media.duration);
      media.onerror = () => resolve(10);
      media.src = url;
    });
  };

  const createNewElement = async (asset, customTrackId = null, customStartTime = null) => {
    const sizes = calculateAutoFillSizes();
    let eWidth = 200;
    let eHeight = 150;
    
    if (asset.type === 'audio') {
       eWidth = 0; eHeight = 0;
    } else if (asset.type === 'video' || asset.type === 'image') {
       eWidth = sizes.w;
       eHeight = sizes.h;
    }

    const tId = customTrackId ? customTrackId : getFirstAvailableTrack();
    const stTime = customStartTime !== null ? customStartTime : currentTime;
    
    // Fetch intrinsic duration so it doesn't just add a small 10s slice for a 3 min song
    const duration = await getMediaDuration(asset.url, asset.type);

    return {
      id: Date.now() + Math.random(),
      assetId: asset.id,
      type: asset.type,
      url: asset.url,
      serverFilename: asset.serverFilename,
      x: 0, 
      y: 0, 
      width: eWidth,
      height: eHeight,
      volume: 1,
      name: asset.name,
      spectrumType: 'bars',
      trackId: tId,
      startTime: stTime,
      endTime: Math.min(stTime + duration, maxDuration) 
    };
  };

  const addElementToCanvas = async (asset) => {
    const newElement = await createNewElement(asset);
    setElements(prev => [...prev, newElement]);
  };

  const addSpectrum = () => {
    const sizes = calculateAutoFillSizes();
    const newElement = {
      id: Date.now() + Math.random(),
      type: 'spectrum',
      x: 0, y: sizes.h - 100, width: sizes.w, height: 100,
      name: 'Espectro de Áudio',
      spectrumType: 'bars',
      trackId: getFirstAvailableTrack(),
      startTime: currentTime,
      endTime: maxDuration // Spectra often go to the end
    };
    setElements([...elements, newElement]);
  };

  const updateElement = (id, updates) => {
    setElements(elements.map(el => el.id === id ? { ...el, ...updates } : el));
  };

  const deleteElement = (id) => {
    setElements(elements.filter(el => el.id !== id));
    if (selectedElementId === id) setSelectedElementId(null);
  };

  const deleteAsset = (e, id) => {
    e.stopPropagation(); // Previne acionar o AddElementToCanvas
    setAssets(assets.filter(a => a.id !== id));
  };

  // --- DRAG FROM LIBRARY TO TIMELINE ---
  const handleDragStartAsset = (e, asset) => {
    e.dataTransfer.setData("asset", JSON.stringify(asset));
  };

  const handleTimelineDrop = async (e) => {
    e.preventDefault();
    const assetData = e.dataTransfer.getData("asset");
    if (!assetData) return;
    
    const asset = JSON.parse(assetData);
    
    const tRect = timelineRef.current.getBoundingClientRect();
    const clickX = e.clientX - tRect.left;
    const dropTime = (clickX / tRect.width) * maxDuration;

    const trRect = tracksContainerRef.current.getBoundingClientRect();
    const yOffset = e.clientY - trRect.top + tracksContainerRef.current.scrollTop;
    let droppedTrackIndex = Math.floor(yOffset / 48);
    if (droppedTrackIndex < 0) droppedTrackIndex = 0;
    if (droppedTrackIndex >= tracks.length) droppedTrackIndex = tracks.length - 1;
    
    const targetTrackId = tracks[droppedTrackIndex].id;
    if (tracks[droppedTrackIndex].locked) {
       alert("Não é possível soltar em uma camada bloqueada.");
       return;
    }

    const newElement = await createNewElement(asset, targetTrackId, dropTime);
    setElements(prev => [...prev, newElement]);
  };

  const toggleTrackLock = (id) => setTracks(tracks.map(t => t.id === id ? { ...t, locked: !t.locked } : t));
  const toggleTrackHide = (id) => setTracks(tracks.map(t => t.id === id ? { ...t, hidden: !t.hidden } : t));

  const moveTrackUp = (index) => {
    if (index === 0) return;
    const newTracks = [...tracks];
    const temp = newTracks[index - 1];
    newTracks[index - 1] = newTracks[index];
    newTracks[index] = temp;
    setTracks(newTracks);
  };

  // Playback Controls
  const handlePlayPause = () => setIsPlaying(!isPlaying);
  const handleStop = () => {
    setIsPlaying(false);
    setCurrentTime(0);
  };
  const handleRewind = () => {
    setCurrentTime(prev => Math.max(0, prev - 5));
  };
  const handleForward = () => {
    setCurrentTime(prev => Math.min(maxDuration, prev + 5));
  };

  useEffect(() => {
    if (isPlaying) {
      lastTimeRef.current = performance.now();
      const loop = (time) => {
        const delta = (time - lastTimeRef.current) / 1000;
        lastTimeRef.current = time;
        
        setCurrentTime(prev => {
          const next = prev + delta;
          if (next >= maxDuration) {
            setIsPlaying(false);
            return maxDuration;
          }
          return next;
        });
        
        animationRef.current = requestAnimationFrame(loop);
      };
      animationRef.current = requestAnimationFrame(loop);
    } else {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    }
    
    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [isPlaying, maxDuration]);

  // Audio/Video Synchronization
  useEffect(() => {
    elements.forEach(el => {
      const media = audioRefs.current[el.id];
      const track = tracks.find(t => t.id === el.trackId);
      if (!media) return;

      const isWithinTime = currentTime >= el.startTime && currentTime <= el.endTime;
      const isVisible = track && !track.hidden;

      if (isPlaying && isWithinTime && isVisible) {
         if (media.paused) {
            // Apenas sincroniza fortemente quando vai dar play
            media.currentTime = currentTime - el.startTime;
            media.play().catch(e => console.log(e));
         } else {
            // Se já está tocando, só corrige se a dessincronização for severa (> 0.5s)
            // Isso evita que o áudio engasgue (stuttering) por micro-ajustes
            const expected = currentTime - el.startTime;
            if (Math.abs(media.currentTime - expected) > 0.5) {
               media.currentTime = expected;
            }
         }
      } else {
         if (!media.paused) media.pause();
         
         // Se estiver pausado (usuário arrastando o cursor de tempo/timeline)
         // Mantemos a imagem/vídeo no frame correto
         if (!isPlaying && isWithinTime) {
            const expected = currentTime - el.startTime;
            if (Math.abs(media.currentTime - expected) > 0.1) {
               media.currentTime = expected;
            }
         }
      }
    });
  }, [currentTime, isPlaying, elements, tracks]);

  const handleSplit = () => {
    if (!selectedElement) return alert("Selecione um elemento para cortar.");
    const track = tracks.find(t => t.id === selectedElement.trackId);
    if (track?.locked) return alert("Esta camada está bloqueada.");
    
    if (currentTime <= selectedElement.startTime || currentTime >= selectedElement.endTime) {
      return alert("O cursor do tempo deve estar sobre o elemento selecionado para cortá-lo.");
    }

    const firstHalf = { ...selectedElement, endTime: currentTime };
    const secondHalf = { ...selectedElement, id: Date.now() + Math.random(), startTime: currentTime };
    setElements([...elements.filter(el => el.id !== selectedElement.id), firstHalf, secondHalf]);
  };

  const handleTimelineClick = (e) => {
    if (isTimelineDragging) return;
    const rect = timelineRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const percentage = clickX / rect.width;
    setCurrentTime(percentage * maxDuration);
  };

  const getZIndex = (trackId) => {
     const index = tracks.findIndex(t => t.id === trackId);
     return 20 - index;
  };

  // --- EXPORT LOGIC ---
  const handleStartExport = async () => {
     setIsExporting(true);
     setExportError("");
     setExportProgress(0);

     try {
       const res = await fetch('http://localhost:3001/api/render', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
             elements,
             aspectRatio,
             filename: exportFilename,
             format: exportFormat,
             resolution: exportResolution,
             audioCodec: exportAudioCodec,
             audioBitrate: exportAudioBitrate
          })
       });
       
       const data = await res.json();
       if (data.error) {
          throw new Error(data.error);
       }

       const jobId = data.jobId;
       
       // Poll progress
       const interval = setInterval(async () => {
          try {
             const pollRes = await fetch(`http://localhost:3001/api/render/progress/${jobId}`);
             const pollData = await pollRes.json();
             
             if (pollData.status === 'error') {
                 clearInterval(interval);
                 setExportError(pollData.error || "Erro desconhecido");
                 setIsExporting(false);
             } else if (pollData.status === 'done') {
                 clearInterval(interval);
                 setExportProgress(100);
                 setTimeout(() => {
                    // Trigger download
                    const a = document.createElement('a');
                    a.href = pollData.url;
                    a.download = `${exportFilename}.${exportFormat}`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    
                    setIsExporting(false);
                    setShowExportModal(false);
                 }, 1000);
             } else {
                 setExportProgress(pollData.progress);
             }
          } catch (err) {
             console.error("Polling error", err);
          }
       }, 1000);
       
     } catch (err) {
       console.error(err);
       setExportError(err.message);
       setIsExporting(false);
     }
  };

  const visibleElements = elements.filter(el => {
     const track = tracks.find(t => t.id === el.trackId);
     return currentTime >= el.startTime && currentTime <= el.endTime && track && !track.hidden;
  }).sort((a, b) => getZIndex(a.trackId) - getZIndex(b.trackId));

  const selectedElement = elements.find(el => el.id === selectedElementId);
  const selectedElementTrack = selectedElement ? tracks.find(t => t.id === selectedElement.trackId) : null;

  // Generate ruler markers (every 30 seconds for 300s max duration)
  const rulerMarkers = [];
  for (let i = 0; i <= maxDuration; i += 30) {
     rulerMarkers.push(i);
  }

  const formatTime = (secs) => {
     const m = Math.floor(secs / 60);
     const s = Math.floor(secs % 60);
     return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const renderCanvasElements = () => {
     return (
        <>
        {visibleElements.map(el => {
            const track = tracks.find(t => t.id === el.trackId);
            const isLocked = track?.locked;
            const isSelected = selectedElementId === el.id;

            const startCanvasResize = (e, handle) => {
                e.stopPropagation();
                if (isLocked) return;
                setSelectedElementId(el.id);
                setIsCanvasResizing(true);
                setCanvasResizeContext({ 
                    element: el, 
                    startX: e.clientX, 
                    startY: e.clientY, 
                    originalX: el.x, 
                    originalY: el.y,
                    originalWidth: el.width,
                    originalHeight: el.height,
                    handleType: handle
                });
            };

            return (
              <div 
                key={el.id}
                onMouseDown={(e) => {
                   e.stopPropagation();
                   if (isLocked) return;
                   setSelectedElementId(el.id);
                   setIsCanvasDragging(true);
                   setCanvasDragContext({ element: el, startX: e.clientX, startY: e.clientY, originalX: el.x, originalY: el.y });
                }}
                className={`absolute group ${isSelected ? 'ring-2 ring-blue-500' : ''} ${isLocked ? 'cursor-not-allowed opacity-80' : 'cursor-move active:cursor-grabbing'}`}
                style={{ left: `${el.x}px`, top: `${el.y}px`, width: el.type === 'audio' ? 0 : `${el.width}px`, height: el.type === 'audio' ? 0 : `${el.height}px`, zIndex: getZIndex(el.trackId) }}
              >
                {el.type === 'image' && <img src={el.url} className="w-full h-full object-cover pointer-events-none" alt="canvas" />}
                {el.type === 'video' && (
                   <video 
                     ref={ref => audioRefs.current[el.id] = ref} 
                     src={el.url} 
                     volume={el.volume}
                     className="w-full h-full object-cover pointer-events-none" 
                   />
                )}
                {el.type === 'spectrum' && (
                  <div className="w-full h-full flex items-end justify-between bg-black/40 border border-pink-500/30 p-1 pointer-events-none">
                    {[...Array(12)].map((_, i) => (
                      <div key={i} className="w-2 bg-gradient-to-t from-pink-500 to-purple-500 animate-pulse" style={{ height: `${Math.random() * 100}%`, animationDelay: `${i * 0.1}s` }} />
                    ))}
                  </div>
                )}
                
                {el.type === 'audio' && (
                  <audio 
                    ref={ref => audioRefs.current[el.id] = ref} 
                    src={el.url} 
                    volume={el.volume}
                    className="hidden" 
                  />
                )}

                {/* CANVAS RESIZE HANDLES */}
                {isSelected && !isLocked && el.type !== 'audio' && (
                   <>
                      <div className="absolute top-0 left-0 w-3 h-3 bg-white border border-blue-500 cursor-nwse-resize -ml-1.5 -mt-1.5 z-20 rounded-sm" onMouseDown={(e) => startCanvasResize(e, 'nw')} />
                      <div className="absolute top-0 right-0 w-3 h-3 bg-white border border-blue-500 cursor-nesw-resize -mr-1.5 -mt-1.5 z-20 rounded-sm" onMouseDown={(e) => startCanvasResize(e, 'ne')} />
                      <div className="absolute bottom-0 left-0 w-3 h-3 bg-white border border-blue-500 cursor-nesw-resize -ml-1.5 -mb-1.5 z-20 rounded-sm" onMouseDown={(e) => startCanvasResize(e, 'sw')} />
                      <div className="absolute bottom-0 right-0 w-3 h-3 bg-white border border-blue-500 cursor-nwse-resize -mr-1.5 -mb-1.5 z-20 rounded-sm" onMouseDown={(e) => startCanvasResize(e, 'se')} />
                      
                      <div className="absolute top-0 left-1/2 w-3 h-3 bg-white border border-blue-500 cursor-ns-resize -mt-1.5 -ml-1.5 z-20 rounded-sm" onMouseDown={(e) => startCanvasResize(e, 'n')} />
                      <div className="absolute bottom-0 left-1/2 w-3 h-3 bg-white border border-blue-500 cursor-ns-resize -mb-1.5 -ml-1.5 z-20 rounded-sm" onMouseDown={(e) => startCanvasResize(e, 's')} />
                      <div className="absolute left-0 top-1/2 w-3 h-3 bg-white border border-blue-500 cursor-ew-resize -ml-1.5 -mt-1.5 z-20 rounded-sm" onMouseDown={(e) => startCanvasResize(e, 'w')} />
                      <div className="absolute right-0 top-1/2 w-3 h-3 bg-white border border-blue-500 cursor-ew-resize -mr-1.5 -mt-1.5 z-20 rounded-sm" onMouseDown={(e) => startCanvasResize(e, 'e')} />
                   </>
                )}
              </div>
            )
        })}
        </>
     )
  };

  return (
    <div className="flex h-full bg-gray-900 text-white overflow-hidden flex-col">
      {/* TOP TOOLBAR */}
      <div className="h-16 bg-gray-800 border-b border-gray-700 flex items-center px-6 gap-4 shrink-0 justify-between">
        <div className="flex gap-2 items-center">
          <button 
             onClick={() => setShowLeftPanel(!showLeftPanel)} 
             className="p-2 bg-gray-700 hover:bg-gray-600 rounded text-gray-300 transition mr-2"
             title={showLeftPanel ? "Ocultar Mídia" : "Mostrar Mídia"}
          >
             {showLeftPanel ? <PanelLeftClose size={18}/> : <PanelLeftOpen size={18}/>}
          </button>
          <button className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg text-sm font-medium transition">Novo Projeto</button>
          <button className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-sm font-medium transition">Salvar Projeto</button>
        </div>
        
        {/* MEDIA PLAYBACK CONTROLS */}
        <div className="flex items-center gap-2 bg-gray-900 p-1 rounded-lg border border-gray-700 shadow-inner">
           <button onClick={handleRewind} className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded transition" title="-5 Segundos">
              <SkipBack size={18} />
           </button>
           <button onClick={handlePlayPause} className={`p-2 rounded transition ${isPlaying ? 'bg-red-600/20 text-red-500 hover:bg-red-600/30' : 'bg-green-600/20 text-green-500 hover:bg-green-600/30'}`}>
              {isPlaying ? <Pause size={20} /> : <Play size={20} />}
           </button>
           <button onClick={handleStop} className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded transition" title="Parar">
              <Square size={18} />
           </button>
           <button onClick={handleForward} className="p-2 text-gray-400 hover:text-white hover:bg-gray-800 rounded transition" title="+5 Segundos">
              <SkipForward size={18} />
           </button>
           <div className="px-3 text-sm font-mono text-gray-300 w-24 text-center border-l border-gray-700 ml-1">
             {formatTime(currentTime)}
           </div>
        </div>

        <div className="flex gap-4 items-center">
          <button onClick={() => setShowExportModal(true)} className="flex items-center gap-2 px-6 py-2 bg-purple-600 hover:bg-purple-700 rounded-lg font-bold transition">
            <Download size={16} /> Exportar
          </button>
          <button 
             onClick={() => setShowRightPanel(!showRightPanel)} 
             className="p-2 bg-gray-700 hover:bg-gray-600 rounded text-gray-300 transition ml-2"
             title={showRightPanel ? "Ocultar Propriedades" : "Mostrar Propriedades"}
          >
             {showRightPanel ? <PanelRightClose size={18}/> : <PanelRightOpen size={18}/>}
          </button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* ASSET LIBRARY (LEFT) */}
        {showLeftPanel && (
        <div className="w-64 bg-gray-800 border-r border-gray-700 flex flex-col shrink-0">
          <div className="p-4 border-b border-gray-700">
            <h3 className="font-bold mb-4">Mídia</h3>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => fileInputRef.current.click()} className="flex flex-col items-center justify-center p-3 bg-gray-700 rounded-lg hover:bg-gray-600 transition">
                <Video size={20} className="mb-1" /> <span className="text-xs">Vídeo</span>
              </button>
              <button onClick={() => fileInputRef.current.click()} className="flex flex-col items-center justify-center p-3 bg-gray-700 rounded-lg hover:bg-gray-600 transition">
                <Music size={20} className="mb-1" /> <span className="text-xs">Áudio</span>
              </button>
              <button onClick={() => fileInputRef.current.click()} className="flex flex-col items-center justify-center p-3 bg-gray-700 rounded-lg hover:bg-gray-600 transition">
                <ImageIcon size={20} className="mb-1" /> <span className="text-xs">Imagem</span>
              </button>
              <button onClick={() => fileInputRef.current.click()} className="flex flex-col items-center justify-center p-3 bg-gray-700 rounded-lg hover:bg-gray-600 transition">
                <Type size={20} className="mb-1" /> <span className="text-xs">Legenda</span>
              </button>
            </div>
            
            <button onClick={addSpectrum} className="w-full mt-2 flex items-center justify-center gap-2 p-3 bg-gradient-to-r from-pink-500 to-purple-600 rounded-lg hover:opacity-90 transition font-medium">
              <Activity size={18} /> Add Espectro
            </button>
            <input type="file" ref={fileInputRef} className="hidden" onChange={handleFileUpload} />
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-2">
            <h4 className="text-xs font-bold text-gray-500 uppercase">Arquivos Importados</h4>
            <p className="text-xs text-blue-400 mb-2">Arraste para a Timeline!</p>
            {assets.map(asset => (
              <div 
                 key={asset.id} 
                 draggable
                 onDragStart={(e) => handleDragStartAsset(e, asset)}
                 className="p-2 bg-gray-700 rounded-lg flex items-center justify-between group cursor-grab active:cursor-grabbing hover:bg-gray-600 border border-transparent hover:border-gray-500" 
              >
                <div className="flex flex-col overflow-hidden flex-1 mr-2">
                   <span className="truncate text-sm font-medium">{asset.name}</span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                   <button onClick={() => addElementToCanvas(asset)} className="text-[10px] uppercase font-bold bg-gray-900 px-2 py-1.5 rounded text-gray-400 hover:bg-blue-600 hover:text-white transition">Add</button>
                   <button onClick={(e) => deleteAsset(e, asset.id)} className="p-1.5 rounded text-gray-400 hover:bg-red-600 hover:text-white transition" title="Excluir da biblioteca">
                      <Trash2 size={14}/>
                   </button>
                </div>
              </div>
            ))}
          </div>
        </div>
        )}

        {/* WORKSPACE (CENTER) */}
        <div className="flex-1 bg-black flex flex-col relative overflow-hidden">
          
          {/* CANVAS AREA */}
          <div className="flex-1 flex items-center justify-center p-8 relative">
            <div className="absolute top-4 left-4 flex gap-2 bg-gray-800 p-1 rounded-lg z-10">
               <button onClick={() => setAspectRatio('desktop')} className={`px-4 py-2 rounded flex items-center gap-2 text-xs ${aspectRatio === 'desktop' ? 'bg-blue-600' : 'hover:bg-gray-700'}`}>
                 <Monitor size={14} /> Desktop (16:9)
               </button>
               <button onClick={() => setAspectRatio('mobile')} className={`px-4 py-2 rounded flex items-center gap-2 text-xs ${aspectRatio === 'mobile' ? 'bg-blue-600' : 'hover:bg-gray-700'}`}>
                 <Smartphone size={14} /> Mobile (9:16)
               </button>
               <div className="w-px h-6 bg-gray-700 mx-1"></div>
               <button onClick={() => setCanvasZoom(0.5)} className={`px-3 py-1 rounded text-xs ${canvasZoom === 0.5 ? 'bg-gray-600 text-white' : 'text-gray-400 hover:bg-gray-700'}`}>Pequeno</button>
               <button onClick={() => setCanvasZoom(1)} className={`px-3 py-1 rounded text-xs ${canvasZoom === 1 ? 'bg-gray-600 text-white' : 'text-gray-400 hover:bg-gray-700'}`}>Médio</button>
               <button onClick={() => setCanvasZoom(1.5)} className={`px-3 py-1 rounded text-xs ${canvasZoom === 1.5 ? 'bg-gray-600 text-white' : 'text-gray-400 hover:bg-gray-700'}`}>Grande</button>
               <div className="w-px h-6 bg-gray-700 mx-1"></div>
               <button onClick={() => setIsFloatingPreview(!isFloatingPreview)} className={`px-3 py-1 rounded flex items-center gap-1 text-xs ${isFloatingPreview ? 'bg-green-600' : 'bg-gray-700 hover:bg-gray-600'}`}>
                 <Monitor size={14}/> {isFloatingPreview ? "Flutuando" : "Flutuar"}
               </button>
            </div>

            {/* Render Canvas normally if not floating */}
            {!isFloatingPreview && (
              <div 
                ref={canvasRef}
                className="bg-gray-900 overflow-hidden relative border border-gray-700 shadow-2xl transition-transform"
                style={{
                  width: aspectRatio === 'desktop' ? '640px' : '360px',
                  height: aspectRatio === 'desktop' ? '360px' : '640px',
                  transform: `scale(${canvasZoom})`,
                  transformOrigin: 'center'
                }}
              >
                {/* RENDER CANVAS ELEMENTS (Extracted) */}
                {renderCanvasElements()}
              </div>
            )}
          </div>
          <div className="h-72 bg-gray-800 border-t border-gray-700 flex flex-col">
            <div className="h-10 bg-gray-900 border-b border-gray-700 flex items-center px-4 justify-between shrink-0">
               <div className="text-xs font-mono text-gray-400">Timeline</div>
               <button onClick={handleSplit} className="flex items-center gap-1 px-3 py-1 bg-gray-700 hover:bg-gray-600 rounded text-xs">
                 <Scissors size={14} /> Cortar Selecionado
               </button>
            </div>
            
            <div 
               className="flex-1 overflow-auto relative flex"
               ref={tracksContainerRef}
               onDragOver={(e) => e.preventDefault()}
               onDrop={handleTimelineDrop}
            >
              {/* TRACK CONTROLS HEADER */}
              <div className="w-48 shrink-0 bg-gray-800 border-r border-gray-700 sticky left-0 z-20 shadow-[4px_0_10px_rgba(0,0,0,0.5)]">
                 <div className="h-6 border-b border-gray-700 bg-gray-900"></div> {/* Space for ruler */}
                 {tracks.map((track, i) => (
                   <div key={track.id} className={`h-12 border-b border-gray-700 flex items-center px-2 gap-2 ${track.locked ? 'bg-red-900/10' : ''}`}>
                     <div className="flex flex-col text-gray-500 gap-1">
                        <button onClick={() => moveTrackUp(i)} className="hover:text-white"><GripVertical size={12} /></button>
                     </div>
                     <span className={`text-xs font-bold truncate flex-1 ${track.hidden ? 'text-gray-600' : 'text-gray-300'}`}>{track.name}</span>
                     <button onClick={() => toggleTrackLock(track.id)} className={`p-1 rounded ${track.locked ? 'text-red-400 hover:bg-red-900/30' : 'text-gray-500 hover:bg-gray-700'}`}>
                        {track.locked ? <Lock size={14}/> : <Unlock size={14}/>}
                     </button>
                     <button onClick={() => toggleTrackHide(track.id)} className={`p-1 rounded ${track.hidden ? 'text-blue-400 hover:bg-blue-900/30' : 'text-gray-500 hover:bg-gray-700'}`}>
                        {track.hidden ? <EyeOff size={14}/> : <Eye size={14}/>}
                     </button>
                   </div>
                 ))}
              </div>

              {/* TIMELINE TRACKS */}
              <div className="flex-1 relative min-w-[1200px]" ref={timelineRef}>
                {/* RULER WITH MARKERS */}
                <div className="sticky top-0 h-6 bg-gray-800 border-b border-gray-700 z-10 cursor-pointer overflow-hidden" onClick={handleTimelineClick}>
                   {rulerMarkers.map(mark => (
                     <div key={mark} className="absolute top-0 bottom-0 border-l border-gray-600 flex flex-col justify-end text-[9px] text-gray-500 pl-1" style={{ left: `${(mark / maxDuration) * 100}%` }}>
                       {formatTime(mark)}
                     </div>
                   ))}
                   
                   {/* Playhead marker */}
                   <div className="absolute top-0 bottom-0 w-px bg-red-500 z-30 pointer-events-none shadow-[0_0_8px_rgba(239,68,68,0.8)]" style={{ left: `${(currentTime / maxDuration) * 100}%` }}>
                      <div className="w-3 h-3 bg-red-500 absolute -top-1.5 -left-1.5 rotate-45"></div>
                      <div className="w-px h-screen bg-red-500"></div>
                   </div>
                </div>

                {/* Tracks */}
                {tracks.map(track => (
                  <div key={track.id} className="h-12 border-b border-gray-700 relative bg-gray-900/50 hover:bg-gray-800/80" onClick={handleTimelineClick}>
                    {elements.filter(el => el.trackId === track.id).map(el => {
                      const leftPercent = (el.startTime / maxDuration) * 100;
                      const widthPercent = ((el.endTime - el.startTime) / maxDuration) * 100;
                      const isSelected = selectedElementId === el.id;
                      
                      let bgColor = 'bg-blue-600/80';
                      if (el.type === 'audio') bgColor = 'bg-green-600/80';
                      if (el.type === 'image') bgColor = 'bg-purple-600/80';
                      if (el.type === 'spectrum') bgColor = 'bg-pink-600/80';
                      
                      return (
                        <div 
                          key={el.id}
                          onMouseDown={(e) => { 
                            e.stopPropagation(); 
                            if (track.locked) return;
                            setSelectedElementId(el.id);
                            setIsTimelineDragging(true);
                            setTimelineDragContext({ element: el, startX: e.clientX, originalStartTime: el.startTime });
                          }}
                          className={`absolute top-1 bottom-1 rounded overflow-hidden flex items-center px-2 text-xs truncate ${bgColor} border ${isSelected ? 'border-white z-10 shadow-lg scale-y-105' : 'border-transparent'} ${track.locked ? 'opacity-50 cursor-not-allowed' : 'cursor-grab active:cursor-grabbing'} transition-all`}
                          style={{ left: `${leftPercent}%`, width: `${widthPercent}%` }}
                        >
                          <span className="truncate flex-1 pointer-events-none">{el.name}</span>
                          
                          {/* Trimming Handles */}
                          {!track.locked && (
                            <>
                              <div 
                                className="absolute left-0 top-0 bottom-0 w-2 cursor-col-resize hover:bg-white/50 z-20"
                                onMouseDown={(e) => {
                                  e.stopPropagation();
                                  setSelectedElementId(el.id);
                                  setIsTimelineTrimming(true);
                                  setTrimContext({ element: el, startX: e.clientX, originalTime: el.startTime, handleType: 'left' });
                                }}
                              />
                              <div 
                                className="absolute right-0 top-0 bottom-0 w-2 cursor-col-resize hover:bg-white/50 z-20"
                                onMouseDown={(e) => {
                                  e.stopPropagation();
                                  setSelectedElementId(el.id);
                                  setIsTimelineTrimming(true);
                                  setTrimContext({ element: el, startX: e.clientX, originalTime: el.endTime, handleType: 'right' });
                                }}
                              />
                            </>
                          )}
                        </div>
                      )
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* PROPERTIES PANEL (RIGHT) */}
        {showRightPanel && (
        <div className="w-80 bg-gray-800 border-l border-gray-700 flex flex-col shrink-0 overflow-hidden">
          <div className="p-4 border-b border-gray-700 flex items-center gap-2 shrink-0">
             <Settings size={18} className="text-blue-400"/>
             <h3 className="font-bold">Propriedades</h3>
          </div>
          
          <div className="flex-1 overflow-y-auto p-4 space-y-6">
            {!selectedElement ? (
              <p className="text-gray-500 text-sm text-center mt-10">Selecione um elemento para editar.</p>
            ) : (
              <>
                <div>
                  <h4 className="text-sm font-bold text-gray-400 mb-2 truncate">Selecionado: {selectedElement.name}</h4>
                  <button onClick={() => {
                     if(selectedElementTrack?.locked) return alert("Desbloqueie a camada para remover o elemento.");
                     deleteElement(selectedElement.id);
                  }} className="text-xs text-red-400 hover:text-red-300 bg-red-400/10 px-3 py-1 rounded">Remover do Projeto</button>
                </div>

                <div className="bg-gray-900 p-3 rounded-lg space-y-3">
                  <h5 className="text-xs font-bold text-gray-500 uppercase">Tempo e Camada</h5>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-xs text-gray-400">Início (s)</label>
                      <input type="number" step="0.1" value={selectedElement.startTime} disabled={selectedElementTrack?.locked} onChange={e => updateElement(selectedElement.id, { startTime: Number(e.target.value) })} className="w-full bg-gray-800 border border-gray-700 rounded p-1.5 text-xs mt-1 text-white disabled:opacity-50" />
                    </div>
                    <div>
                      <label className="text-xs text-gray-400">Fim (s)</label>
                      <input type="number" step="0.1" value={selectedElement.endTime} disabled={selectedElementTrack?.locked} onChange={e => updateElement(selectedElement.id, { endTime: Number(e.target.value) })} className="w-full bg-gray-800 border border-gray-700 rounded p-1.5 text-xs mt-1 text-white disabled:opacity-50" />
                    </div>
                  </div>
                  <div>
                      <label className="text-xs text-gray-400">Camada (Track)</label>
                      <select 
                         value={selectedElement.trackId} 
                         disabled={selectedElementTrack?.locked}
                         onChange={e => updateElement(selectedElement.id, { trackId: Number(e.target.value) })} 
                         className="w-full bg-gray-800 border border-gray-700 rounded p-1.5 text-xs mt-1 text-white disabled:opacity-50"
                      >
                         {tracks.map(t => (
                           <option key={t.id} value={t.id} disabled={t.locked}>{t.name} {t.locked ? '(Bloqueada)' : ''}</option>
                         ))}
                      </select>
                  </div>
                </div>

                {selectedElement.type !== 'audio' && (
                  <div className="bg-gray-900 p-3 rounded-lg space-y-3">
                    <h5 className="text-xs font-bold text-gray-500 uppercase">Transformação</h5>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-xs text-gray-400">X</label>
                        <input type="number" value={selectedElement.x} disabled={selectedElementTrack?.locked} onChange={e => updateElement(selectedElement.id, { x: Number(e.target.value) })} className="w-full bg-gray-800 border border-gray-700 rounded p-1.5 text-xs mt-1 text-white disabled:opacity-50" />
                      </div>
                      <div>
                        <label className="text-xs text-gray-400">Y</label>
                        <input type="number" value={selectedElement.y} disabled={selectedElementTrack?.locked} onChange={e => updateElement(selectedElement.id, { y: Number(e.target.value) })} className="w-full bg-gray-800 border border-gray-700 rounded p-1.5 text-xs mt-1 text-white disabled:opacity-50" />
                      </div>
                      <div>
                        <label className="text-xs text-gray-400">Largura</label>
                        <input type="number" value={selectedElement.width} disabled={selectedElementTrack?.locked} onChange={e => updateElement(selectedElement.id, { width: Number(e.target.value) })} className="w-full bg-gray-800 border border-gray-700 rounded p-1.5 text-xs mt-1 text-white disabled:opacity-50" />
                      </div>
                      <div>
                        <label className="text-xs text-gray-400">Altura</label>
                        <input type="number" value={selectedElement.height} disabled={selectedElementTrack?.locked} onChange={e => updateElement(selectedElement.id, { height: Number(e.target.value) })} className="w-full bg-gray-800 border border-gray-700 rounded p-1.5 text-xs mt-1 text-white disabled:opacity-50" />
                      </div>
                    </div>
                  </div>
                )}

                {(selectedElement.type === 'audio' || selectedElement.type === 'video') && (
                  <div className="bg-gray-900 p-3 rounded-lg">
                    <label className="text-xs text-gray-400">Volume (0 a 1)</label>
                    <input 
                      type="range" 
                      min="0" max="1" step="0.1" 
                      value={selectedElement.volume} 
                      disabled={selectedElementTrack?.locked}
                      onChange={e => {
                        const val = Number(e.target.value);
                        updateElement(selectedElement.id, { volume: val });
                        if(audioRefs.current[selectedElement.id]) audioRefs.current[selectedElement.id].volume = val;
                      }} 
                      className="w-full mt-2" 
                    />
                  </div>
                )}

                {selectedElement.type === 'spectrum' && (
                  <div className="bg-gray-900 p-3 rounded-lg">
                    <label className="text-xs text-gray-400">Estilo do Espectro</label>
                    <select 
                      value={selectedElement.spectrumType}
                      disabled={selectedElementTrack?.locked}
                      onChange={e => updateElement(selectedElement.id, { spectrumType: e.target.value })}
                      className="w-full bg-gray-800 border border-gray-700 rounded p-2 text-sm mt-1 text-white disabled:opacity-50"
                    >
                      <option value="bars">Barras (Vizzi style)</option>
                      <option value="circular">Circular com Imagem</option>
                      <option value="tapnation">Tapnation Style</option>
                    </select>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
        )}
      </div>

      {/* EXPORT MODAL */}
      {showExportModal && (
         <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4">
            <div className="bg-gray-800 border border-gray-700 rounded-xl p-6 w-full max-w-md shadow-2xl relative">
               <h2 className="text-xl font-bold mb-4">Exportar Vídeo</h2>
               
               {!isExporting && exportProgress === null && (
                 <>
                   <div className="mb-4">
                      <label className="block text-sm text-gray-400 mb-1">Nome do Arquivo</label>
                      <input 
                         type="text" 
                         value={exportFilename} 
                         onChange={e => setExportFilename(e.target.value)}
                         className="w-full bg-gray-900 border border-gray-700 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-purple-500"
                      />
                   </div>

                   <div className="grid grid-cols-2 gap-4 mb-6">
                      <div>
                         <label className="block text-sm text-gray-400 mb-1">Resolução (Vídeo)</label>
                         <select value={exportResolution} onChange={e => setExportResolution(e.target.value)} className="w-full bg-gray-900 border border-gray-700 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-purple-500">
                            <option value="720p">HD (720p)</option>
                            <option value="1080p">Full HD (1080p)</option>
                            <option value="1440p">Quad HD (1440p)</option>
                            <option value="4k">4K Ultra HD</option>
                         </select>
                      </div>
                      <div>
                         <label className="block text-sm text-gray-400 mb-1">Formato</label>
                         <select value={exportFormat} onChange={e => setExportFormat(e.target.value)} className="w-full bg-gray-900 border border-gray-700 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-purple-500">
                            <option value="mp4">MP4 (.mp4)</option>
                            <option value="mkv">MKV (.mkv)</option>
                            <option value="avi">AVI (.avi)</option>
                         </select>
                      </div>
                      <div>
                         <label className="block text-sm text-gray-400 mb-1">Codec de Áudio</label>
                         <select value={exportAudioCodec} onChange={e => setExportAudioCodec(e.target.value)} className="w-full bg-gray-900 border border-gray-700 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-purple-500">
                            <option value="aac">AAC (Padrão)</option>
                            <option value="mp3">MP3</option>
                            <option value="vorbis">Vorbis (Ogg)</option>
                         </select>
                      </div>
                      <div>
                         <label className="block text-sm text-gray-400 mb-1">Taxa de Bits (Áudio)</label>
                         <select value={exportAudioBitrate} onChange={e => setExportAudioBitrate(e.target.value)} className="w-full bg-gray-900 border border-gray-700 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-purple-500">
                            <option value="128k">128 kbps</option>
                            <option value="192k">192 kbps (Bom)</option>
                            <option value="256k">256 kbps (Alto)</option>
                            <option value="320k">320 kbps (Máximo)</option>
                         </select>
                      </div>
                   </div>
                   
                   <div className="flex justify-end gap-3">
                      <button onClick={() => setShowExportModal(false)} className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg transition">Cancelar</button>
                      <button onClick={handleStartExport} className="px-6 py-2 bg-purple-600 hover:bg-purple-700 font-bold rounded-lg transition">Iniciar Renderização</button>
                   </div>
                 </>
               )}

               {(isExporting || exportProgress !== null) && (
                 <div className="text-center py-6">
                    <h3 className="text-lg mb-4">{exportProgress === 100 ? "Exportação Concluída!" : "Renderizando via FFmpeg..."}</h3>
                    
                    <div className="w-full bg-gray-900 rounded-full h-4 mb-2 overflow-hidden border border-gray-700">
                       <div 
                         className="bg-purple-600 h-4 rounded-full transition-all duration-500 ease-out" 
                         style={{ width: `${exportProgress || 0}%` }}
                       ></div>
                    </div>
                    <p className="text-sm font-mono text-gray-400">{exportProgress || 0}%</p>
                    
                    {exportError && <p className="text-red-500 text-sm mt-4">{exportError}</p>}
                 </div>
               )}
               
               {exportProgress === 100 && (
                  <div className="mt-6 flex justify-center">
                     <button onClick={() => { setShowExportModal(false); setExportProgress(null); }} className="px-6 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg transition">Fechar</button>
                  </div>
               )}
            </div>
         </div>
      )}
      {/* FLOATING PREVIEW PIP */}
      {isFloatingPreview && (
         <div 
           className="fixed z-50 bg-gray-900 border border-gray-700 rounded-xl shadow-2xl overflow-hidden flex flex-col"
           style={{ left: `${floatingPreviewPos.x}px`, top: `${floatingPreviewPos.y}px` }}
         >
           {/* PIP Header / Drag Handle */}
           <div 
              onMouseDown={(e) => {
                 setIsDraggingPreview(true);
                 setPreviewDragCtx({ startX: e.clientX, startY: e.clientY, originalX: floatingPreviewPos.x, originalY: floatingPreviewPos.y });
              }}
              className="bg-gray-800 p-2 border-b border-gray-700 flex justify-between items-center cursor-move"
           >
              <div className="flex items-center gap-2 px-2">
                 <button onClick={handlePlayPause} className={`p-1 rounded transition ${isPlaying ? 'bg-red-600/20 text-red-500' : 'bg-green-600/20 text-green-500'}`}>
                    {isPlaying ? <Pause size={14} /> : <Play size={14} />}
                 </button>
                 <button onClick={handleStop} className="p-1 text-gray-400 hover:text-white transition"><Square size={14} /></button>
                 <span className="text-xs font-mono text-gray-300 ml-2">{formatTime(currentTime)}</span>
              </div>
              <button onClick={() => setIsFloatingPreview(false)} className="text-gray-400 hover:text-white px-2">✕</button>
           </div>
           
           {/* PIP Canvas Area */}
           <div className="relative overflow-hidden bg-black flex items-center justify-center p-4">
              <div 
                ref={canvasRef}
                className="bg-gray-900 relative border border-gray-700"
                style={{
                  width: aspectRatio === 'desktop' ? '640px' : '360px',
                  height: aspectRatio === 'desktop' ? '360px' : '640px',
                  transform: `scale(${canvasZoom})`,
                  transformOrigin: 'center'
                }}
              >
                 {renderCanvasElements()}
              </div>
           </div>
         </div>
      )}
    </div>
  );
};

export default EditorScreen;
