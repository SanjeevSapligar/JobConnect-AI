'use client';

import { useState } from 'react';

export default function TranscriptionPrototypePage() {
  const [file, setFile] = useState(null);
  const [language, setLanguage] = useState('hindi');
  const [model, setModel] = useState('base');
  const [status, setStatus] = useState('Choose a short audio recording to begin.');
  const [transcript, setTranscript] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');

  async function transcribe() {
    if (!file || busy) return;
    setBusy(true);
    setTranscript('');
    setProgress('');
    try {
      setStatus('Reading the recording…');
      const bytes = await file.arrayBuffer();
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) throw new Error('This browser does not support audio decoding.');
      const context = new AudioContextClass();
      const decoded = await context.decodeAudioData(bytes.slice(0));
      if (decoded.duration > 600) throw new Error('Please use a recording of 10 minutes or less.');
      setStatus('Preparing audio using browser audio processing…');
      const targetRate = 16000;
      const outputLength = Math.ceil(decoded.duration * targetRate);
      const OfflineContext = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      if (!OfflineContext) throw new Error('This browser does not support background audio resampling.');
      const offline = new OfflineContext(1, outputLength, targetRate);
      const source = offline.createBufferSource();
      source.buffer = decoded;
      source.connect(offline.destination);
      source.start(0);
      const rendered = await offline.startRendering();
      await context.close();
      const audio = new Float32Array(rendered.getChannelData(0));
      setStatus('Starting background transcription. You can continue using this page…');
      const worker = new Worker(new URL('./transcription.worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = event => {
        const data = event.data || {};
        if (data.type === 'status') setStatus(data.message);
        if (data.type === 'progress') {
          const p = data.progress;
          if (p?.status === 'progress' && p.file) setProgress(p.file + ' · ' + Math.round(p.progress || 0) + '%');
          else if (p?.status) setProgress(p.status);
        }
        if (data.type === 'done') {
          setTranscript(data.text || 'No transcript was returned. Please try a clearer recording.');
          setStatus('Transcription finished. Processed ' + data.total + ' segment(s). Please compare the text with what was actually spoken.');
          worker.terminate();
          setBusy(false);
        }
        if (data.type === 'error') {
          setStatus('Could not transcribe this clip: ' + data.message);
          worker.terminate();
          setBusy(false);
        }
      };
      worker.onerror = error => {
        setStatus('Background transcription failed: ' + (error.message || 'Worker error'));
        worker.terminate();
        setBusy(false);
      };
      worker.postMessage({ audio, language, model }, [audio.buffer]);
    } catch (error) {
      setStatus('Could not transcribe this clip: ' + (error?.message || 'Unknown error'));
      setBusy(false);
    }
  }

  const panel = { background: '#102638', border: '1px solid #29475b', borderRadius: 14, padding: 20 };
  const button = { border: 0, borderRadius: 9, padding: '12px 18px', background: '#1b9e91', color: '#fff', fontWeight: 700, cursor: 'pointer' };

  return (
    <main style={{ minHeight: '100vh', background: '#071522', color: '#eef6fa', padding: 24, fontFamily: 'Arial,sans-serif' }}>
      <div style={{ maxWidth: 820, margin: '0 auto' }}>
        <a href="/candidate/dashboard" style={{ color: '#55d6c2' }}>← Candidate Dashboard</a>
        <p style={{ color: '#55d6c2', letterSpacing: 2, fontSize: 12, fontWeight: 700, marginTop: 28 }}>JOBCONNECT AI · DEVELOPMENT PROTOTYPE</p>
        <h1 style={{ fontSize: 32 }}>Local speech-to-text test</h1>
        <p style={{ color: '#a9bdca', lineHeight: 1.7 }}>This prototype uses an open-source Whisper model in your browser. Your selected audio is processed on this device and is not uploaded to JobConnect or sent to a paid AI API. The model files are downloaded from Hugging Face the first time and cached by the browser.</p>
        <section style={panel}>
          <label style={{ display: 'block', fontWeight: 700, marginBottom: 9 }}>Choose an audio clip (10 minutes maximum)</label>
          <input type="file" accept="audio/*" onChange={event => { setFile(event.target.files?.[0] || null); setTranscript(''); setStatus('Audio selected. Ready to test (up to 10 minutes).'); }} style={{ display: 'block', maxWidth: '100%', marginBottom: 18 }} />
          <label style={{ display: 'block', fontWeight: 700, marginBottom: 8 }}>Spoken language</label>
          <select value={language} onChange={event => setLanguage(event.target.value)} style={{ padding: 10, borderRadius: 8, marginBottom: 18, background: '#071522', color: '#eef6fa', border: '1px solid #456174' }}>
            <option value="auto">Auto detect (recommended for first test)</option>
            <option value="english">English</option>
            <option value="hindi">Hindi / Hindi-English mix (Hinglish)</option>
          </select>
          <label style={{ display: 'block', fontWeight: 700, marginBottom: 8 }}>Transcription model</label>
          <select value={model} onChange={event => setModel(event.target.value)} disabled={busy} style={{ display: 'block', padding: 10, borderRadius: 8, marginBottom: 18, background: '#071522', color: '#eef6fa', border: '1px solid #456174' }}>
            <option value="base">Whisper Base (larger, more capable; first download is bigger)</option>
            <option value="tiny">Whisper Tiny (smaller baseline)</option>
          </select>
          <p style={{ color: '#a9bdca', fontSize: 13, lineHeight: 1.5 }}>For this comparison, test a 30–60 second Hindi clip first. Whisper Base uses more memory and may run slower on some computers. Audio remains on this device.</p>
          <div><button disabled={!file || busy} onClick={transcribe} style={{ ...button, opacity: !file || busy ? 0.55 : 1 }}>{busy ? 'Processing locally…' : 'Transcribe audio'}</button></div>
          <p role="status" style={{ color: '#55d6c2', marginTop: 18, lineHeight: 1.6 }}>{status}</p>
          {progress && <p style={{ color: '#a9bdca', fontSize: 12, overflowWrap: 'anywhere' }}>{progress}</p>}
        </section>
        <section style={{ ...panel, marginTop: 18 }}>
          <h2 style={{ marginTop: 0 }}>Transcript</h2>
          <p style={{ color: '#a9bdca', whiteSpace: 'pre-wrap', lineHeight: 1.8 }}>{transcript || 'Your transcript will appear here.'}</p>
        </section>
        <p style={{ color: '#829baa', fontSize: 13, lineHeight: 1.6, marginTop: 20 }}>Important: this is a transcription test only. It does not generate language scores, communication ratings, candidate rankings or hiring decisions. Model output must be checked against the recording, especially for Hindi-English code-switching and regional speech patterns.</p>
      </div>
    </main>
  );
}
