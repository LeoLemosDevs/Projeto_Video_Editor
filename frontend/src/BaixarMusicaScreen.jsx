import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Download, Link as LinkIcon, RefreshCw, FileAudio, Clipboard, CheckCircle2, AlertCircle } from 'lucide-react';

const BaixarMusicaScreen = () => {
  const [url, setUrl] = useState('');
  const [bitrate, setBitrate] = useState('320 kbps');
  const [status, setStatus] = useState('idle'); // idle, starting, downloading, converting, done, error
  const [progress, setProgress] = useState(0);
  const [jobId, setJobId] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [downloadInfo, setDownloadInfo] = useState({ title: '', url: '', filename: '' });
  const [videoId, setVideoId] = useState(null);
  const [isPlaylist, setIsPlaylist] = useState(false);
  const [hasPlaylistParam, setHasPlaylistParam] = useState(false);
  const [playlistProgress, setPlaylistProgress] = useState('');
  
  const progressInterval = useRef(null);

  // Extrai ID do YouTube
  useEffect(() => {
    try {
      if (!url) {
        setVideoId(null);
        return;
      }
      if (url.includes('list=')) {
        setHasPlaylistParam(true);
      } else {
        setHasPlaylistParam(false);
        setIsPlaylist(false);
      }

      const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
      if (match && match[1]) {
        setVideoId(match[1]);
        // Tenta buscar o título via oembed
        fetch(`https://noembed.com/embed?url=https://www.youtube.com/watch?v=${match[1]}`)
          .then(res => res.json())
          .then(data => {
            if (data.title) {
              setDownloadInfo(prev => ({ ...prev, title: data.title }));
            }
          }).catch(() => {});
      } else {
        setVideoId(null);
      }
    } catch {
      setVideoId(null);
      setHasPlaylistParam(false);
      setIsPlaylist(false);
    }
  }, [url]);

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      setUrl(text);
    } catch (err) {
      console.error('Failed to read clipboard contents: ', err);
    }
  };

  const startDownload = async () => {
    if (!url) return;
    setStatus('starting');
    setProgress(0);
    setErrorMsg('');
    
    try {
      const response = await fetch('http://localhost:3001/api/download-audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, bitrate, isPlaylist })
      });
      
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Erro ao iniciar download');
      
      setJobId(data.jobId);
      pollProgress(data.jobId);
    } catch (err) {
      setStatus('error');
      setErrorMsg(err.message);
    }
  };

  const pollProgress = (id) => {
    if (progressInterval.current) clearInterval(progressInterval.current);
    
    progressInterval.current = setInterval(async () => {
      try {
        const response = await fetch(`http://localhost:3001/api/download-audio/progress/${id}`);
        const data = await response.json();
        
        if (response.ok) {
          setProgress(data.progress || 0);
          setStatus(data.status);
          
          if (data.playlistProgress) {
             setPlaylistProgress(data.playlistProgress);
          }
          
          if (data.title && !downloadInfo.title && data.title !== 'Extraindo informações...') {
            setDownloadInfo(prev => ({ ...prev, title: data.title }));
          }
          
          if (data.status === 'done') {
            clearInterval(progressInterval.current);
            setDownloadInfo(prev => ({
              title: (data.title && data.title !== 'Extraindo informações...') ? data.title : prev.title,
              url: data.url,
              filename: data.filename
            }));
          } else if (data.status === 'error') {
            clearInterval(progressInterval.current);
            setErrorMsg(data.error || 'Ocorreu um erro.');
          }
        }
      } catch (err) {
        clearInterval(progressInterval.current);
        setStatus('error');
        setErrorMsg('Erro de conexão ao verificar progresso.');
      }
    }, 1000);
  };

  useEffect(() => {
    return () => {
      if (progressInterval.current) clearInterval(progressInterval.current);
    };
  }, []);

  const handleRenameAndDownload = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/download-audio/rename', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          filename: downloadInfo.filename, 
          newTitle: downloadInfo.title 
        })
      });
      
      const data = await response.json();
      if (response.ok) {
        // Trigger download
        const a = document.createElement('a');
        a.href = data.url;
        a.download = ''; // Browser will use the filename from URL or headers
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      } else {
        throw new Error(data.error || 'Erro ao renomear arquivo');
      }
    } catch (err) {
       // fallback
       window.open(downloadInfo.url, '_blank');
    }
  };

  const reset = () => {
    setUrl('');
    setStatus('idle');
    setProgress(0);
    setJobId(null);
    setErrorMsg('');
    setDownloadInfo({ title: '', url: '', filename: '' });
    setPlaylistProgress('');
  };

  const isWorking = status === 'starting' || status === 'downloading' || status === 'converting';

  // Circular progress math
  const radius = 60;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  return (
    <div className="h-full flex flex-col p-8 overflow-y-auto">
      <div className="mb-8">
        <h2 className="text-3xl font-black bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent mb-2">
          Baixar Música (MP3)
        </h2>
        <p className="text-gray-400">Converta vídeos do YouTube diretamente para áudio em alta qualidade.</p>
      </div>

      <div className="max-w-2xl w-full mx-auto space-y-8">
        
        {/* Input Section */}
        <div className="bg-gray-800 p-6 rounded-2xl border border-gray-700 shadow-xl relative overflow-hidden">
          <div className="space-y-4">
            
            <div>
              <label className="block text-sm font-medium text-gray-400 mb-2">URL do Vídeo</label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <LinkIcon className="h-5 w-5 text-gray-500" />
                  </div>
                  <input
                    type="text"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    disabled={isWorking || status === 'done'}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="block w-full pl-10 pr-3 py-3 border border-gray-700 rounded-xl bg-gray-900 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all disabled:opacity-50"
                  />
                </div>
                <button
                  onClick={handlePaste}
                  disabled={isWorking || status === 'done'}
                  className="px-4 py-3 bg-gray-700 hover:bg-gray-600 text-white rounded-xl flex items-center gap-2 transition-colors disabled:opacity-50"
                >
                  <Clipboard size={18} /> Colar
                </button>
              </div>
            </div>

            {hasPlaylistParam && (
              <motion.div 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="flex items-center gap-3 bg-gray-900 p-4 rounded-xl border border-purple-500/30"
              >
                <input 
                  type="checkbox" 
                  id="playlistCheck" 
                  checked={isPlaylist} 
                  onChange={(e) => setIsPlaylist(e.target.checked)}
                  disabled={isWorking || status === 'done'}
                  className="w-5 h-5 accent-purple-500 rounded bg-gray-800 border-gray-700 cursor-pointer"
                />
                <label htmlFor="playlistCheck" className="text-sm font-medium text-purple-300 select-none cursor-pointer">
                  Baixar a playlist inteira em formato .ZIP (pode demorar bastante!)
                </label>
              </motion.div>
            )}

            <div className="flex items-end gap-4">
               <div className="flex-1">
                 <label className="block text-sm font-medium text-gray-400 mb-2">Qualidade do Áudio</label>
                 <select
                   value={bitrate}
                   onChange={(e) => setBitrate(e.target.value)}
                   disabled={isWorking || status === 'done'}
                   className="block w-full px-4 py-3 border border-gray-700 rounded-xl bg-gray-900 text-white focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent appearance-none transition-all disabled:opacity-50"
                 >
                   <option value="128 kbps">128 kbps (Padrão)</option>
                   <option value="192 kbps">192 kbps (Alta)</option>
                   <option value="256 kbps">256 kbps (Muito Alta)</option>
                   <option value="320 kbps">320 kbps (Máxima)</option>
                 </select>
               </div>
               
               <button
                  onClick={startDownload}
                  disabled={!url || isWorking || status === 'done'}
                  className="flex-1 px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white font-bold rounded-xl flex items-center justify-center gap-2 transition-all disabled:opacity-50 shadow-lg shadow-purple-500/20"
               >
                 <Download size={20} /> Converter
               </button>
            </div>
            
          </div>
        </div>

        {/* Preview Section */}
        <AnimatePresence>
          {videoId && status === 'idle' && (
            <motion.div 
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="bg-gray-800 p-6 rounded-2xl border border-gray-700 shadow-xl overflow-hidden"
            >
              <h3 className="text-lg font-bold text-white mb-4">Pré-visualização do Vídeo</h3>
              <div className="flex flex-col items-center text-center gap-4">
                <div 
                  className="w-full max-w-lg rounded-xl overflow-hidden bg-black border border-gray-700 shadow-lg"
                  style={{ aspectRatio: '16/9' }}
                >
                  <iframe 
                    width="100%" 
                    height="100%" 
                    src={`https://www.youtube.com/embed/${videoId}`} 
                    title="YouTube video player" 
                    frameBorder="0" 
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                    allowFullScreen
                  ></iframe>
                </div>
                <div className="w-full flex flex-col items-center">
                   <p className="text-sm text-gray-400 mb-1">Título Original Detectado:</p>
                   <p className="text-lg text-white font-medium break-words">
                     {downloadInfo.title || 'Buscando título...'}
                   </p>
                   <p className="text-xs text-gray-500 mt-2">
                     O título acima será usado como nome padrão do arquivo, mas você poderá editá-lo no final antes de baixar.
                   </p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Status Section */}
        <AnimatePresence mode="wait">
          {(isWorking || status === 'done' || status === 'error') && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="bg-gray-800 p-8 rounded-2xl border border-gray-700 shadow-xl text-center"
            >
              
              {isWorking && (
                <div className="flex flex-col items-center">
                  <div className="relative w-40 h-40 flex items-center justify-center mb-6">
                    <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 140 140">
                      <circle
                        cx="70" cy="70" r={radius}
                        className="text-gray-700 stroke-current"
                        strokeWidth="8" fill="none"
                      />
                      <motion.circle
                        cx="70" cy="70" r={radius}
                        className="text-purple-500 stroke-current"
                        strokeWidth="8" fill="none" strokeLinecap="round"
                        strokeDasharray={circumference}
                        animate={{ strokeDashoffset }}
                        transition={{ duration: 0.5, ease: "easeInOut" }}
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-3xl font-black text-white">{progress}%</span>
                      <span className="text-xs text-gray-400 uppercase tracking-widest mt-1">
                        {status === 'starting' && 'Iniciando'}
                        {status === 'downloading' && 'Baixando'}
                        {status === 'converting' && 'Convertendo'}
                      </span>
                    </div>
                  </div>
                  
                  {isPlaylist && playlistProgress && (
                    <div className="mt-4 mb-2 py-1 px-3 bg-purple-500/20 text-purple-300 rounded-full text-sm font-semibold border border-purple-500/30">
                      {playlistProgress}
                    </div>
                  )}

                  {downloadInfo.title && (
                    <p className="text-gray-300 font-medium mb-1 truncate w-full px-4 mt-2">{downloadInfo.title}</p>
                  )}
                  <p className="text-sm text-gray-500">Por favor, aguarde. Isso pode levar alguns minutos.</p>
                </div>
              )}

              {status === 'done' && (
                <div className="flex flex-col items-center animate-in fade-in zoom-in duration-500">
                  <div className="w-20 h-20 bg-green-500/20 text-green-500 rounded-full flex items-center justify-center mb-6">
                    <CheckCircle2 size={40} />
                  </div>
                  <h3 className="text-2xl font-bold text-white mb-2">Conversão Concluída!</h3>
                  
                  <div className="w-full mt-6 mb-8 text-left">
                     <label className="block text-sm font-medium text-gray-400 mb-2">Nome do Arquivo Final</label>
                     <div className="flex items-center bg-gray-900 border border-gray-700 rounded-xl px-4 focus-within:border-purple-500 focus-within:ring-1 focus-within:ring-purple-500 transition-all">
                       <FileAudio className="text-gray-500 mr-3" size={20} />
                       <input
                         type="text"
                         value={downloadInfo.title}
                         onChange={(e) => setDownloadInfo(prev => ({...prev, title: e.target.value}))}
                         className="flex-1 bg-transparent py-3 text-white focus:outline-none"
                       />
                       <span className="text-gray-500 ml-2">{isPlaylist ? '.zip' : '.mp3'}</span>
                     </div>
                  </div>
                  
                  <div className="flex gap-4 w-full">
                     <button
                       onClick={reset}
                       className="flex-1 py-3 bg-gray-700 hover:bg-gray-600 text-white font-medium rounded-xl transition-colors"
                     >
                       Novo Download
                     </button>
                     <button
                       onClick={handleRenameAndDownload}
                       className="flex-1 py-3 bg-green-600 hover:bg-green-500 text-white font-bold rounded-xl flex items-center justify-center gap-2 transition-colors shadow-lg shadow-green-600/20"
                     >
                       <Download size={20} /> Fazer Download
                     </button>
                  </div>
                </div>
              )}

              {status === 'error' && (
                <div className="flex flex-col items-center animate-in fade-in zoom-in duration-500">
                  <div className="w-20 h-20 bg-red-500/20 text-red-500 rounded-full flex items-center justify-center mb-6">
                    <AlertCircle size={40} />
                  </div>
                  <h3 className="text-2xl font-bold text-white mb-2">Erro na Conversão</h3>
                  <p className="text-red-400 mb-8">{errorMsg}</p>
                  
                  <button
                    onClick={reset}
                    className="px-8 py-3 bg-gray-700 hover:bg-gray-600 text-white font-medium rounded-xl flex items-center justify-center gap-2 transition-colors"
                  >
                    <RefreshCw size={20} /> Tentar Novamente
                  </button>
                </div>
              )}

            </motion.div>
          )}
        </AnimatePresence>

      </div>
    </div>
  );
};

export default BaixarMusicaScreen;
