const youtubedl = require('youtube-dl-exec');
const ffmpegPath = require('ffmpeg-static');

const url = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';

console.log('Testing download...');
const proc = youtubedl.exec(url, {
  extractAudio: true,
  audioFormat: 'mp3',
  ffmpegLocation: ffmpegPath,
  output: 'test_download.mp3'
});

proc.stdout.on('data', data => console.log('STDOUT:', data.toString()));
proc.stderr.on('data', data => console.log('STDERR:', data.toString()));

proc.then(() => console.log('Done!'))
  .catch(err => console.error('Error:', err));
