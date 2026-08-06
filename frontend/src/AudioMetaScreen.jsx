import React, { useState, useRef } from 'react';
import { Upload, Trash2, Download, RotateCcw, FilePlus, Home } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const AudioMetaScreen = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  
  const [file, setFile] = useState(null);
  const [metadataAntes, setMetadataAntes] = useState(null);
  const [metadataDepois, setMetadataDepois] = useState(null);
  const [newTitle, setNewTitle] = useState('');
  const [downloadUrl, setDownloadUrl] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleFileChange = async (e) => {
    const selectedFile = e.target.files[0];
    if (!selectedFile) return;
    
    setFile(selectedFile);
    setNewTitle(selectedFile.name.replace(/\.[^/.]+$/, ""));
    
    // Extract metadata
    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      setLoading(true);
      const res = await fetch('http://localhost:3001/api/metadata', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      setMetadataAntes(data.metadata || { "Info": "Nenhum metadado encontrado" });
    } catch (err) {
      console.error(err);
      alert('Erro ao extrair metadados do arquivo.');
    } finally {
      setLoading(false);
    }
  };

  const handleLimparMetadata = async () => {
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', newTitle);

    try {
      setLoading(true);
      const res = await fetch('http://localhost:3001/api/clean-metadata', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      
      if (res.ok) {
        setMetadataDepois({ title: newTitle }); // Show new clean metadata
        setDownloadUrl(data.downloadUrl);
      } else {
        alert(data.error || 'Erro ao limpar metadados.');
      }
    } catch (err) {
      console.error(err);
      alert('Erro de conexão com o servidor.');
    } finally {
      setLoading(false);
    }
  };

  const handleExportar = async () => {
    if (downloadUrl) {
      try {
        const response = await fetch(downloadUrl);
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.style.display = 'none';
        a.href = url;
        const ext = file.name.substring(file.name.lastIndexOf('.'));
        a.download = newTitle ? `${newTitle}${ext}` : file.name;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      } catch (err) {
        console.error("Erro ao baixar o arquivo:", err);
        alert("Erro ao baixar o arquivo.");
      }
    } else {
      alert("Limpe os metadados antes de exportar.");
    }
  };

  const handleResetar = () => {
    if (file) {
      // Keep file, but reset process
      setMetadataDepois(null);
      setDownloadUrl(null);
      setNewTitle(file.name.replace(/\.[^/.]+$/, ""));
    }
  };

  const handleNovo = () => {
    setFile(null);
    setMetadataAntes(null);
    setMetadataDepois(null);
    setNewTitle('');
    setDownloadUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="p-8 h-full flex flex-col overflow-y-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">Limpar Metadados de Áudio</h1>
          <p className="text-gray-400 mt-2">Remova rastros e informações embutidas nos seus arquivos de áudio.</p>
        </div>
      </div>

      {!file ? (
        <div 
          className="border-2 border-dashed border-gray-600 rounded-xl p-16 flex flex-col items-center justify-center cursor-pointer hover:border-blue-500 hover:bg-gray-800/50 transition-all flex-1"
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload size={48} className="text-gray-400 mb-4" />
          <p className="text-xl font-medium text-gray-300">Clique para importar um áudio</p>
          <p className="text-sm text-gray-500 mt-2">Suporta MP3, WAV, AAC, etc.</p>
          <input 
            type="file" 
            ref={fileInputRef}
            className="hidden" 
            accept="audio/*"
            onChange={handleFileChange}
          />
        </div>
      ) : (
        <div className="flex flex-col gap-6 flex-1">
          {/* ANTES E DEPOIS CONTAINERS */}
          <div className="grid grid-cols-2 gap-6 flex-1 min-h-[300px]">
            {/* ANTES */}
            <div className="bg-gray-800 rounded-xl border border-gray-700 p-6 flex flex-col">
              <h2 className="text-xl font-bold mb-4 text-gray-300 border-b border-gray-700 pb-2">ANTES</h2>
              <div className="flex-1 overflow-auto bg-gray-900 rounded-lg p-4 font-mono text-sm text-red-300">
                {loading && !metadataAntes ? (
                  <div className="animate-pulse flex space-x-4">
                    <div className="flex-1 space-y-4 py-1">
                      <div className="h-4 bg-gray-700 rounded w-3/4"></div>
                      <div className="h-4 bg-gray-700 rounded w-1/2"></div>
                    </div>
                  </div>
                ) : metadataAntes ? (
                  <pre>{JSON.stringify(metadataAntes, null, 2)}</pre>
                ) : (
                  <p className="text-gray-500">Aguardando arquivo...</p>
                )}
              </div>
            </div>

            {/* DEPOIS */}
            <div className="bg-gray-800 rounded-xl border border-gray-700 p-6 flex flex-col">
              <h2 className="text-xl font-bold mb-4 text-gray-300 border-b border-gray-700 pb-2">DEPOIS</h2>
              <div className="flex-1 overflow-auto bg-gray-900 rounded-lg p-4 font-mono text-sm text-green-300">
                {loading && metadataAntes && !metadataDepois ? (
                  <div className="animate-pulse flex space-x-4">
                    <div className="flex-1 space-y-4 py-1">
                      <div className="h-4 bg-gray-700 rounded w-3/4"></div>
                    </div>
                  </div>
                ) : metadataDepois ? (
                  <pre>{JSON.stringify(metadataDepois, null, 2)}</pre>
                ) : (
                  <p className="text-gray-500">Aguardando limpeza...</p>
                )}
              </div>
            </div>
          </div>

          {/* FORMULÁRIO */}
          <div className="bg-gray-800 rounded-xl border border-gray-700 p-6">
            <label className="block text-sm font-medium text-gray-400 mb-2">Nome do Título (Novo Metadado Opcional)</label>
            <input 
              type="text" 
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="w-full bg-gray-900 border border-gray-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-blue-500 transition-colors"
              placeholder="Digite um novo título para o áudio limpo..."
            />
          </div>

          {/* BOTÕES DE CONTROLE */}
          <div className="flex flex-wrap items-center gap-4 mt-auto border-t border-gray-800 pt-6">
            <button 
              onClick={handleLimparMetadata}
              disabled={loading || metadataDepois !== null}
              className={`flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-colors ${loading || metadataDepois !== null ? 'bg-gray-700 text-gray-500 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 text-white shadow-lg hover:shadow-blue-500/20'}`}
            >
              <Trash2 size={18} /> Limpar Meta Dados
            </button>
            
            <button 
              onClick={handleExportar}
              disabled={!downloadUrl}
              className={`flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-colors ${!downloadUrl ? 'bg-gray-700 text-gray-500 cursor-not-allowed' : 'bg-green-600 hover:bg-green-700 text-white shadow-lg hover:shadow-green-500/20'}`}
            >
              <Download size={18} /> Exportar
            </button>
            
            <button 
              onClick={handleResetar}
              className="flex items-center gap-2 px-6 py-3 rounded-lg font-medium bg-gray-700 hover:bg-gray-600 text-white transition-colors"
            >
              <RotateCcw size={18} /> Resetar
            </button>
            
            <button 
              onClick={handleNovo}
              className="flex items-center gap-2 px-6 py-3 rounded-lg font-medium bg-gray-700 hover:bg-gray-600 text-white transition-colors"
            >
              <FilePlus size={18} /> Novo
            </button>
            
            <button 
              onClick={() => navigate('/')}
              className="flex items-center gap-2 px-6 py-3 rounded-lg font-medium bg-gray-800 hover:bg-gray-700 border border-gray-600 text-white transition-colors ml-auto"
            >
              <Home size={18} /> Home
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default AudioMetaScreen;
