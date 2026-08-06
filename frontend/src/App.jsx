import React from 'react';
import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import { Home as HomeIcon, Music, Video, Type, Settings, HardDrive } from 'lucide-react';
import AudioMetaScreen from './AudioMetaScreen';
import VideoMetaScreen from './VideoMetaScreen';
import LegendasScreen from './LegendasScreen';
import EditorScreen from './EditorScreen';
import BaixarMusicaScreen from './BaixarMusicaScreen';

function App() {
  const handleCleanPC = async () => {
    try {
      const response = await fetch('http://localhost:3001/api/clean-pc', { method: 'POST' });
      const data = await response.json();
      if (response.ok) {
        alert(data.message);
      } else {
        alert('Erro: ' + data.error);
      }
    } catch (error) {
      alert('Erro de conexão com o servidor local.');
    }
  };

  return (
    <Router>
      <div className="flex h-screen bg-gray-900 text-white overflow-hidden">
        {/* Sidebar */}
        <aside className="w-64 bg-gray-800 border-r border-gray-700 flex flex-col">
          <div className="p-6">
            <h1 className="text-2xl font-black bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">EdViDeo</h1>
          </div>
          <nav className="flex-1 px-4 space-y-2">
            <Link to="/" className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-gray-700 transition-colors">
              <HomeIcon size={20} /> Início
            </Link>
            <Link to="/audio" className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-gray-700 transition-colors">
              <Music size={20} /> Metadados Áudio
            </Link>
            <Link to="/video" className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-gray-700 transition-colors">
              <Video size={20} /> Metadados Vídeo
            </Link>
            <Link to="/legendas" className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-gray-700 transition-colors">
              <Type size={20} /> Legendas (SRT)
            </Link>
            <Link to="/baixar-musica" className="flex items-center gap-3 px-4 py-3 rounded-lg hover:bg-gray-700 transition-colors">
              <Music size={20} /> Baixar Música
            </Link>
          </nav>
          <div className="p-4 border-t border-gray-700">
            <button 
              onClick={handleCleanPC}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-red-600 hover:bg-red-700 rounded-lg text-white font-medium transition-colors shadow-lg hover:shadow-red-500/20"
            >
              <HardDrive size={18} /> Limpar Computador
            </button>
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 overflow-hidden bg-gray-900">
          <Routes>
            <Route path="/" element={<EditorScreen />} />
            <Route path="/audio" element={<AudioMetaScreen />} />
            <Route path="/video" element={<VideoMetaScreen />} />
            <Route path="/legendas" element={<LegendasScreen />} />
            <Route path="/baixar-musica" element={<BaixarMusicaScreen />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;
