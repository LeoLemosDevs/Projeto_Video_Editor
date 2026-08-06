const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { exec } = require('child_process');
const ffmpeg = require('fluent-ffmpeg');
const ffmpegPath = require('ffmpeg-static');
const ffprobePath = require('ffprobe-static').path;
const youtubedl = require('youtube-dl-exec');
const archiver = require('archiver');

ffmpeg.setFfmpegPath(ffmpegPath);
ffmpeg.setFfprobePath(ffprobePath);

const app = express();
const port = 3001;

app.use(cors());
app.use(express.json());

// Set up Multer for file uploads
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir);
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir)
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9)
    cb(null, uniqueSuffix + path.extname(file.originalname))
  }
})
const upload = multer({ storage: storage });

// Basic health check
app.get('/api/status', (req, res) => {
  res.json({ status: 'ok', message: 'Backend is running' });
});

// Endpoint to run .bat file
app.post('/api/clean-pc', (req, res) => {
  const batPath = path.join(__dirname, '..', 'limpar_pc.bat');
  
  if (!fs.existsSync(batPath)) {
     return res.status(404).json({ error: 'Arquivo .bat não encontrado', path: batPath });
  }

  exec(`"${batPath}"`, (error, stdout, stderr) => {
    if (error) {
      console.error(`exec error: ${error}`);
      return res.status(500).json({ error: 'Erro ao executar o script', details: error.message });
    }
    res.json({ message: 'Computador limpo com sucesso!', output: stdout });
  });
});

// Endpoint to get metadata
app.post('/api/metadata', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Nenhum arquivo enviado.' });

  ffmpeg.ffprobe(req.file.path, (err, metadata) => {
    if (err) {
      console.error('Erro no ffprobe:', err);
      return res.status(500).json({ error: 'Erro ao extrair metadados.' });
    }
    // Return all metadata formats and streams to be sure we get the data
    const allMetadata = {
      format: metadata.format?.tags || {},
      streams: metadata.streams?.map(s => s.tags || {}) || []
    };
    res.json({ metadata: allMetadata });
  });
});

// Endpoint to clean metadata
app.post('/api/clean-metadata', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Nenhum arquivo enviado.' });
  
  const newTitle = req.body.title || 'Sem Titulo';
  const outputPath = path.join(uploadDir, 'cleaned_' + req.file.filename);

  ffmpeg(req.file.path)
    .outputOptions([
      '-map_metadata', '-1', // Remove all metadata
      '-metadata', `title=${newTitle}` // Set new title
    ])
    .output(outputPath)
    .on('end', () => {
      // Return the cleaned file URL or trigger download
      res.json({ 
        message: 'Metadados limpos com sucesso.', 
        downloadUrl: `http://localhost:3001/uploads/cleaned_${req.file.filename}` 
      });
    })
    .on('error', (err) => {
      console.error(err);
      res.status(500).json({ error: 'Erro ao limpar metadados.' });
    })
    .run();
});

// --- NLE RENDER ENGINE ---

// Global state to track render progress
const renderJobs = {};

app.post('/api/upload', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Nenhum arquivo enviado.' });
  res.json({ 
    serverFilename: req.file.filename,
    url: `http://localhost:3001/uploads/${req.file.filename}`
  });
});

app.post('/api/render', (req, res) => {
  const { elements, aspectRatio, filename, format = 'mp4', resolution = '1080p', audioCodec = 'aac', audioBitrate = '192k' } = req.body;
  const jobId = Date.now().toString();
  
  if (!elements || elements.length === 0) {
     return res.status(400).json({ error: 'Nenhum elemento para renderizar' });
  }

  renderJobs[jobId] = { progress: 0, status: 'starting', url: null };
  res.json({ jobId });

  const finalName = (filename || 'Export') + '.' + format;
  const outputPath = path.join(uploadDir, finalName);
  
  let w = 1920, h = 1080;
  if (resolution === '720p') { w = 1280; h = 720; }
  else if (resolution === '1440p') { w = 2560; h = 1440; }
  else if (resolution === '4k') { w = 3840; h = 2160; }
  
  if (aspectRatio === 'mobile') {
     const temp = w;
     w = h;
     h = temp;
  }
  
  // Calculate max duration
  let maxDur = 0;
  elements.forEach(el => { if (el.endTime > maxDur) maxDur = el.endTime; });
  if (maxDur === 0) maxDur = 5; // fallback

  const command = ffmpeg();
  let filterComplex = `color=c=black:s=${w}x${h}:d=${maxDur}[base];`;
  
  // 1. Add Inputs
  let inputIndex = 0;
  const visualElements = elements.filter(el => el.type === 'video' || el.type === 'image').sort((a,b) => b.trackId - a.trackId); // sort by z-index roughly
  
  visualElements.forEach(el => {
     if (!el.serverFilename) return;
     const p = path.join(uploadDir, el.serverFilename);
     if(fs.existsSync(p)) {
         if (el.type === 'image') command.input(p).loop(1).duration(maxDur);
         else command.input(p);
         el.inputIndex = inputIndex++;
     }
  });

  // 2. Build overlay chain
  let lastOut = 'base';
  visualElements.forEach((el, i) => {
      if (el.inputIndex !== undefined) {
         const scaleOut = `v${i}scale`;
         // Scale input
         filterComplex += `[${el.inputIndex}:v]scale=${Math.floor(el.width)}:${Math.floor(el.height)}[${scaleOut}];`;
         
         const currentOut = `out${i}`;
         // Overlay with enable between start and end
         filterComplex += `[${lastOut}][${scaleOut}]overlay=${Math.floor(el.x)}:${Math.floor(el.y)}:enable='between(t,${el.startTime},${el.endTime})'[${currentOut}];`;
         lastOut = currentOut;
      }
  });

  // Basic audio handling (just take the first audio track for now to simplify)
  const audioEl = elements.find(el => el.type === 'audio');
  if (audioEl && audioEl.serverFilename) {
     const p = path.join(uploadDir, audioEl.serverFilename);
     if (fs.existsSync(p)) {
        command.input(p);
     }
  }

  const outputOptions = ['-pix_fmt', 'yuv420p'];
  
  if (audioCodec === 'aac') outputOptions.push('-c:a', 'aac');
  else if (audioCodec === 'mp3') outputOptions.push('-c:a', 'libmp3lame');
  else if (audioCodec === 'vorbis') outputOptions.push('-c:a', 'libvorbis');
  
  if (audioBitrate) outputOptions.push('-b:a', audioBitrate);

  command
    .complexFilter(filterComplex, [lastOut])
    .outputOptions(outputOptions)
    .output(outputPath)
    .on('progress', (progress) => {
       // Estimate progress percentage
       let percent = 0;
       if (progress.percent) {
           percent = progress.percent;
       } else if (progress.timemark) {
           const [h, m, s] = progress.timemark.split(':');
           const secs = (parseFloat(h)*3600) + (parseFloat(m)*60) + parseFloat(s);
           percent = (secs / maxDur) * 100;
       }
       renderJobs[jobId].progress = Math.min(Math.round(percent), 99);
    })
    .on('end', () => {
       renderJobs[jobId].progress = 100;
       renderJobs[jobId].status = 'done';
       renderJobs[jobId].url = `http://localhost:3001/uploads/${finalName}`;
    })
    .on('error', (err) => {
       console.error('Render error:', err);
       renderJobs[jobId].status = 'error';
       renderJobs[jobId].error = err.message;
    })
    .run();
});

app.get('/api/render/progress/:jobId', (req, res) => {
  const job = renderJobs[req.params.jobId];
  if (!job) return res.status(404).json({ error: 'Job não encontrado' });
  res.json(job);
});

// --- YOUTUBE DOWNLOAD ENGINE ---
const downloadJobs = {};

app.post('/api/download-audio', (req, res) => {
  const { url, bitrate, isPlaylist } = req.body;
  if (!url) return res.status(400).json({ error: 'URL não fornecida.' });

  const jobId = Date.now().toString();
  downloadJobs[jobId] = { 
    progress: 0, 
    status: 'starting', 
    url: null, 
    title: 'Extraindo informações...', 
    filename: '',
    isPlaylist: !!isPlaylist,
    playlistProgress: '' 
  };
  res.json({ jobId });

  const qBitrate = bitrate ? bitrate.replace(' kbps', 'K').replace(' ', '') : '192K';

  // Output configuration
  let outputPath;
  let finalName;
  if (isPlaylist) {
    const folderPath = path.join(uploadDir, `playlist_${jobId}`);
    if (!fs.existsSync(folderPath)) fs.mkdirSync(folderPath);
    outputPath = path.join(folderPath, '%(title)s.%(ext)s');
    finalName = `Playlist_${jobId}.zip`;
  } else {
    finalName = `yt_${jobId}.mp3`;
    outputPath = path.join(uploadDir, finalName);
  }

  // Fetch title asynchronously (apenas se não for playlist, para ser rápido)
  if (!isPlaylist) {
    youtubedl(url, { dumpJson: true, noPlaylist: true }).then(output => {
      if (downloadJobs[jobId]) {
        downloadJobs[jobId].title = output.title || 'Áudio Baixado';
      }
    }).catch(err => console.error("Erro ao obter título:", err));
  } else {
    downloadJobs[jobId].title = 'Download de Playlist Múltipla';
  }

  // Options base
  const dlOptions = {
    extractAudio: true,
    audioFormat: 'mp3',
    audioQuality: qBitrate,
    ffmpegLocation: ffmpegPath,
    output: outputPath,
    newline: true,
    noCheckCertificates: true,
    noWarnings: true,
    preferFreeFormats: true,
    addHeader: [
      'referer:youtube.com',
      'user-agent:Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
    ]
  };

  if (isPlaylist) {
    dlOptions.yesPlaylist = true;
  } else {
    dlOptions.noPlaylist = true;
  }

  // Run download process
  const ytdlProc = youtubedl.exec(url, dlOptions);

  ytdlProc.stdout.on('data', (data) => {
    const text = data.toString();
    
    // Check playlist item progress
    const playlistMatch = text.match(/Downloading video (\d+) of (\d+)/);
    if (playlistMatch && isPlaylist) {
       downloadJobs[jobId].playlistProgress = `Música ${playlistMatch[1]} de ${playlistMatch[2]}`;
    }

    const match = text.match(/\[download\]\s+(\d+\.\d+)%/);
    if (match) {
      const percent = parseFloat(match[1]);
      downloadJobs[jobId].progress = Math.min(Math.round(percent), 99);
      if (downloadJobs[jobId].status === 'starting') {
        downloadJobs[jobId].status = 'downloading';
      }
    }
    if (text.includes('Destination:') && text.includes('.mp3')) {
       downloadJobs[jobId].status = 'converting';
    }
  });

  ytdlProc.then(() => {
    if (isPlaylist) {
      // Zip the folder
      downloadJobs[jobId].status = 'converting';
      downloadJobs[jobId].playlistProgress = 'Compactando arquivo ZIP...';
      
      const folderPath = path.join(uploadDir, `playlist_${jobId}`);
      const zipPath = path.join(uploadDir, finalName);
      const output = fs.createWriteStream(zipPath);
      const archive = archiver('zip', { zlib: { level: 9 } });
      
      output.on('close', () => {
        downloadJobs[jobId].progress = 100;
        downloadJobs[jobId].status = 'done';
        downloadJobs[jobId].filename = finalName;
        downloadJobs[jobId].url = `http://localhost:3001/api/download-file/${finalName}`;
        // Clean up raw folder asynchronously
        fs.rm(folderPath, { recursive: true, force: true }, () => {});
      });

      archive.on('error', (err) => {
        downloadJobs[jobId].status = 'error';
        downloadJobs[jobId].error = 'Erro ao compactar ZIP: ' + err.message;
      });

      archive.pipe(output);
      archive.directory(folderPath, false);
      archive.finalize();
    } else {
      downloadJobs[jobId].progress = 100;
      downloadJobs[jobId].status = 'done';
      downloadJobs[jobId].filename = finalName;
      downloadJobs[jobId].url = `http://localhost:3001/api/download-file/${finalName}`;
    }
  }).catch((err) => {
    downloadJobs[jobId].status = 'error';
    downloadJobs[jobId].error = 'Erro no download: ' + (err.stderr || err.message);
  });
});

app.get('/api/download-audio/progress/:jobId', (req, res) => {
  const job = downloadJobs[req.params.jobId];
  if (!job) return res.status(404).json({ error: 'Job não encontrado' });
  res.json(job);
});

// Endpoint to rename downloaded file
app.post('/api/download-audio/rename', (req, res) => {
   const { filename, newTitle } = req.body;
   if (!filename || !newTitle) return res.status(400).json({ error: 'Faltam parâmetros' });
   
   const oldPath = path.join(uploadDir, filename);
   // Create a safe new filename
   const isZip = filename.endsWith('.zip');
   const safeTitle = newTitle.replace(/[^a-zA-Z0-9\u00C0-\u017F -]/g, '').trim() || 'Audio';
   const ext = isZip ? '.zip' : '.mp3';
   const newFilename = `${safeTitle}_${Date.now()}${ext}`;
   const newPath = path.join(uploadDir, newFilename);
   
   if (!fs.existsSync(oldPath)) return res.status(404).json({ error: 'Arquivo não encontrado' });
   
   fs.rename(oldPath, newPath, (err) => {
      if (err) return res.status(500).json({ error: 'Erro ao renomear arquivo' });
      // Retorna a URL do novo endpoint de download forçado
      res.json({ success: true, url: `http://localhost:3001/api/download-file/${newFilename}` });
   });
});

// Endpoint for forced download (Content-Disposition: attachment)
app.get('/api/download-file/:filename', (req, res) => {
  const filepath = path.join(uploadDir, req.params.filename);
  if (fs.existsSync(filepath)) {
    res.download(filepath, req.params.filename);
  } else {
    res.status(404).send('Arquivo não encontrado');
  }
});

// Serve uploaded files statically for download
app.use('/uploads', express.static(uploadDir));

app.listen(port, () => {
  console.log(`Backend server rodando na porta ${port}`);
});
