import React, { useState, useRef, useEffect } from 'react';
import { Upload, Play, Download, RotateCcw, FilePlus, Home, Clock, CheckCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const LegendasScreen = () => {
  const navigate = useNavigate();
  const audioRef = useRef(null);
  const textInputRef = useRef(null);
  const audioInputRef = useRef(null);
  const lyricsContainerRef = useRef(null);

  const [audioFile, setAudioFile] = useState(null);
  const [audioUrl, setAudioUrl] = useState('');
  const [lyrics, setLyrics] = useState([]);
  const [timestamps, setTimestamps] = useState([]);
  
  const [status, setStatus] = useState('IDLE'); // IDLE, COUNTDOWN, PLAYING, FINISHED
  const [countdown, setCountdown] = useState(5);
  const [currentLineIndex, setCurrentLineIndex] = useState(0);

  const handleAudioChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setAudioFile(file);
      const url = URL.createObjectURL(file);
      setAudioUrl(url);
    }
  };

  const handleTextChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const text = e.target.result;
        const lines = text.split('\n').map(line => line.trim()).filter(line => line.length > 0);
        setLyrics(lines);
      };
      reader.readAsText(file);
    }
  };

  const startProcess = () => {
    if (!audioFile || lyrics.length === 0) {
      alert("Por favor, importe o áudio e o arquivo de texto primeiro.");
      return;
    }
    
    // Reset state before starting
    setTimestamps([]);
    setCurrentLineIndex(0);
    setCountdown(5);
    setStatus('COUNTDOWN');
  };

  useEffect(() => {
    let timer;
    if (status === 'COUNTDOWN') {
      if (countdown > 0) {
        timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      } else {
        setStatus('PLAYING');
        if (audioRef.current) {
          audioRef.current.play();
          // Record start time of first line at 0s or current time
          markTime(true); 
        }
      }
    }
    return () => clearTimeout(timer);
  }, [countdown, status]);

  const markTime = (isFirst = false) => {
    if (audioRef.current && (status === 'PLAYING' || isFirst)) {
      const currentTime = audioRef.current.currentTime;
      setTimestamps(prev => {
        const newTimestamps = [...prev];
        if (!isFirst && newTimestamps.length > 0) {
          // Set end time for previous line
          newTimestamps[newTimestamps.length - 1].end = currentTime;
        }
        
        // Don't add new start time if we reached the end of lyrics
        if (currentLineIndex < lyrics.length) {
          newTimestamps.push({ start: currentTime, end: null, text: lyrics[currentLineIndex] });
        }
        return newTimestamps;
      });
      
      if (!isFirst) {
        if (currentLineIndex + 1 >= lyrics.length) {
           setStatus('FINISHED');
        } else {
           setCurrentLineIndex(prev => prev + 1);
        }
      }
    }
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.code === 'Space' && status === 'PLAYING') {
        e.preventDefault();
        markTime();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [status, currentLineIndex]);
  
  // Scroll to active line
  useEffect(() => {
    if (lyricsContainerRef.current) {
      const activeElement = lyricsContainerRef.current.querySelector('.active-line');
      if (activeElement) {
        activeElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [currentLineIndex]);

  const handleAudioEnd = () => {
    setStatus('FINISHED');
    if (timestamps.length > 0 && !timestamps[timestamps.length - 1].end) {
       setTimestamps(prev => {
          const updated = [...prev];
          updated[updated.length - 1].end = audioRef.current.duration;
          return updated;
       });
    }
  };

  const formatSRTTime = (seconds) => {
    const pad = (num, size) => ('000' + num).slice(size * -1);
    const time = parseFloat(seconds).toFixed(3);
    const hours = Math.floor(time / 3600);
    const minutes = Math.floor((time / 60) % 60);
    const secs = Math.floor(time % 60);
    const ms = time.replace('.', '').substring(time.length - 3);
    return `${pad(hours, 2)}:${pad(minutes, 2)}:${pad(secs, 2)},${pad(ms, 3)}`;
  };

  const exportSRT = () => {
    if (timestamps.length === 0) return;
    
    let srtContent = '';
    timestamps.forEach((t, i) => {
      const endTime = t.end ? t.end : (audioRef.current ? audioRef.current.duration : t.start + 2);
      srtContent += `${i + 1}\n`;
      srtContent += `${formatSRTTime(t.start)} --> ${formatSRTTime(endTime)}\n`;
      srtContent += `${t.text}\n\n`;
    });

    const blob = new Blob([srtContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.style.display = 'none';
    a.href = url;
    a.download = `${audioFile.name.replace(/\.[^/.]+$/, "")}.srt`;
    document.body.appendChild(a);
    a.click();
    URL.revokeObjectURL(url);
    document.body.removeChild(a);
  };

  const handleReset = () => {
    setStatus('IDLE');
    setTimestamps([]);
    setCurrentLineIndex(0);
    setCountdown(5);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  };

  const handleNew = () => {
    handleReset();
    setAudioFile(null);
    setAudioUrl('');
    setLyrics([]);
    if (audioInputRef.current) audioInputRef.current.value = '';
    if (textInputRef.current) textInputRef.current.value = '';
  };

  return (
    <div className="p-8 h-full flex flex-col overflow-hidden">
      <div className="flex items-center justify-between mb-6 shrink-0">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">Criador de Legendas</h1>
          <p className="text-gray-400 mt-2">Sincronize letras de música com o áudio em tempo real.</p>
        </div>
        
        <div className="flex gap-4">
          <button 
            onClick={() => audioInputRef.current?.click()}
            className="flex items-center gap-2 px-4 py-2 bg-gray-800 border border-gray-600 rounded-lg hover:bg-gray-700 transition"
          >
            <Upload size={16} /> Importar Áudio
          </button>
          <button 
            onClick={() => textInputRef.current?.click()}
            className="flex items-center gap-2 px-4 py-2 bg-gray-800 border border-gray-600 rounded-lg hover:bg-gray-700 transition"
          >
            <Upload size={16} /> Importar Texto (.txt)
          </button>
          
          <input type="file" ref={audioInputRef} className="hidden" accept="audio/*" onChange={handleAudioChange} />
          <input type="file" ref={textInputRef} className="hidden" accept=".txt" onChange={handleTextChange} />
        </div>
      </div>

      <div className="flex flex-col flex-1 bg-gray-800 rounded-xl border border-gray-700 overflow-hidden relative">
        {/* COUNTDOWN OVERLAY */}
        {status === 'COUNTDOWN' && (
          <div className="absolute inset-0 bg-black/80 z-10 flex flex-col items-center justify-center">
            <h2 className="text-2xl text-blue-400 font-bold mb-4">A música começará em:</h2>
            <span className="text-8xl font-black text-white animate-pulse">{countdown}</span>
          </div>
        )}

        {/* LYRICS CONTAINER */}
        <div 
          ref={lyricsContainerRef}
          className="flex-1 overflow-y-auto p-8 text-center"
        >
          {lyrics.length === 0 ? (
            <div className="h-full flex items-center justify-center text-gray-500">
              Importe um arquivo .txt com as letras separadas por linha.
            </div>
          ) : (
            <div className="space-y-6 pb-32">
              {lyrics.map((line, index) => {
                const isActive = index === currentLineIndex && (status === 'PLAYING' || status === 'COUNTDOWN');
                const isPast = index < currentLineIndex;
                
                return (
                  <p 
                    key={index} 
                    className={`text-2xl transition-all duration-300 ${isActive ? 'active-line text-white font-bold scale-110' : isPast ? 'text-green-400 opacity-60' : 'text-gray-500'}`}
                  >
                    {line}
                  </p>
                );
              })}
              {status === 'FINISHED' && (
                 <p className="text-xl text-blue-400 font-bold mt-10">
                   <CheckCircle className="inline mr-2" />
                   Sincronização Concluída!
                 </p>
              )}
            </div>
          )}
        </div>

        {/* HIDDEN AUDIO PLAYER */}
        {audioUrl && (
          <audio 
            ref={audioRef} 
            src={audioUrl} 
            onEnded={handleAudioEnd} 
            className="hidden" 
          />
        )}
      </div>

      {/* CONTROLS */}
      <div className="flex items-center gap-4 mt-6 pt-6 border-t border-gray-800 shrink-0 flex-wrap">
        {status === 'IDLE' ? (
          <button 
            onClick={startProcess}
            className="flex items-center gap-2 px-8 py-3 bg-blue-600 hover:bg-blue-700 rounded-lg text-white font-bold shadow-lg hover:shadow-blue-500/20"
          >
            <Play size={20} /> Começar
          </button>
        ) : status === 'PLAYING' ? (
          <button 
            onClick={() => markTime()}
            className="flex items-center gap-2 px-8 py-3 bg-purple-600 hover:bg-purple-700 rounded-lg text-white font-bold shadow-lg hover:shadow-purple-500/20 animate-pulse"
          >
            <Clock size={20} /> Marcar Tempo (Espaço)
          </button>
        ) : null}

        <button 
          onClick={exportSRT}
          disabled={timestamps.length === 0}
          className={`flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-colors ${timestamps.length === 0 ? 'bg-gray-700 text-gray-500 cursor-not-allowed' : 'bg-green-600 hover:bg-green-700 text-white shadow-lg hover:shadow-green-500/20'}`}
        >
          <Download size={18} /> Salvar Legenda (.srt)
        </button>
        
        <button 
          onClick={handleReset}
          className="flex items-center gap-2 px-6 py-3 rounded-lg font-medium bg-gray-700 hover:bg-gray-600 text-white transition-colors"
        >
          <RotateCcw size={18} /> Resetar
        </button>
        
        <button 
          onClick={handleNew}
          className="flex items-center gap-2 px-6 py-3 rounded-lg font-medium bg-gray-700 hover:bg-gray-600 text-white transition-colors"
        >
          <FilePlus size={18} /> Nova Legenda
        </button>
        
        <button 
          onClick={() => navigate('/')}
          className="flex items-center gap-2 px-6 py-3 rounded-lg font-medium bg-gray-800 hover:bg-gray-700 border border-gray-600 text-white transition-colors ml-auto"
        >
          <Home size={18} /> Home
        </button>
      </div>
    </div>
  );
};

export default LegendasScreen;
