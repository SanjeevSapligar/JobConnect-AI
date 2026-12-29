'use client';

import { useState } from 'react';

export default function TranscriptionPrototypePage() {
  const [files, setFiles] = useState([]);
  const [language, setLanguage] = useState('hindi');
  const [model, setModel] = useState('base');
  const [status, setStatus] = useState('Choose one or more audio recordings to begin.');
  const [results, setResults] = useState([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');

  function runWorker(worker, audio, fileName) {
    return new Promise((resolve, reject) => {
      const onMessage = event => {
        const data = event.data || {};
        if (data.type === 'status') setStatus(fileName + ': ' + data.message);
        if (data.type === 'progress') {
          const p = data.progress;
          if (p?.status === 'progress' && p.file) setProgress(p.file + ' · ' + Math.round(p.progress || 0) + '%');
          else if (p?.status) setProgress(p.status);
        }
        if (data.type === 'done') {
          worker.removeEventListener('message', onMessage);
          resolve(data.text || 'No transcript was returned. Please try a clearer recording.');
        }
        if (data.type === 'error') {
          worker.removeEventListener('message', onMessage);
          reject(new Error(data.message || 'Unknown transcription error'));
        }
      };
      worker.addEventListener('message', onMessage);
      worker.postMessage({ audio, language, model }, [audio.buffer]);
    });
  }

  async function prepareAudio(file) {
    const bytes = await file.arrayBuffer();
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) throw new Error('This browser does not support audio decoding.');
    const context = new AudioContextClass();
    try {
      const decoded = await context.decodeAudioData(bytes.slice(0));
      if (decoded.duration > 600) throw new Error('Each recording must be 10 minutes or less.');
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
      return new Float32Array(rendered.getChannelData(0));
    } finally {
      await context.close();
    }
  }

  async function transcribeAll() {
    if (!files.length || busy) return;
    setBusy(true);
    setResults([]);
    setProgress('');
    const worker = new Worker(new URL('./transcription.worker.js', import.meta.url), { type: 'module' });
    const completed = [];
    try {
      for (let index = 0; index < files.length; index++) {
        const file = files[index];
        setStatus('Preparing recording ' + (index + 1) + ' of ' + files.length + ': ' + file.name);
        try {
          const audio = await prepareAudio(file);
          const transcript = await runWorker(worker, audio, file.name);
          completed.push({ name: file.name, transcript, error: '' });
        } catch (error) {
          completed.push({ name: file.name, transcript: '', error: error?.message || 'Transcription failed.' });
        }
        setResults([...completed]);
      }
      const failures = completed.filter(item => item.error).length;
      setStatus('Batch finished: ' + completed.length + ' recording(s) processed, ' + failures + ' failed. Review each transcript against its recording.');
    } catch (error) {
      setStatus('Batch transcription stopped: ' + (error?.message || 'Unknown error'));
    } finally {
      worker.terminate();
      setBusy(false);
    }
  }

  function downloadTranscripts() {
    const text = results.map((item, index) => 'RECORDING ' + (index + 1) + ': ' + item.name + '\n' + (item.error ? 'ERROR: ' + item.error : item.transcript)).join('\n\n' + '='.repeat(60) + '\n\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'jobconnect-interview-transcripts.txt';
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const panel = { background: '#102638', border: '1px solid #29475b', borderRadius: 14, padding: 20 };
  const button = { border: 0, borderRadius: 9, padding: '12px 18px', background: '#1b9e91', color: '#fff', fontWeight: 700, cursor: 'pointer' };

  return (
    <main style={{ minHeight: '100vh', background: '#071522', color: '#eef6fa', padding: 24, fontFamily: 'Arial,sans-serif' }}>
      <div style={{ maxWidth: 820, margin: '0 auto' }}>
        <a href="/candidate/dashboard" style={{ color: '#55d6c2' }}>← Candidate Dashboard</a>
        <p style={{ color: '#55d6c2', letterSpacing: 2, fontSize: 12, fontWeight: 700, marginTop: 28 }}>JOBCONNECT AI · DEVELOPMENT PROTOTYPE</p>
        <h1 style={{ fontSize: 32 }}>Batch speech-to-text test</h1>
        <p style={{ color: '#a9bdca', lineHeight: 1.7 }}>Select multiple interview answer recordings and process them sequentially with an open-source Whisper model in your browser. Audio is processed on this device and is not uploaded to JobConnect or sent to a paid AI API. Model files are downloaded from Hugging Face the first time and cached by the browser.</p>
        <section style={panel}>
          <label style={{ display: 'block', fontWeight: 700, marginBottom: 9 }}>Choose audio recordings (multiple files allowed; 10 minutes maximum each)</label>
          <input type="file" accept="audio/*,video/webm,video/mp4" multiple disabled={busy} onChange={event => { setFiles(Array.from(event.target.files || [])); setResults([]); setStatus((event.target.files?.length || 0) + ' recording(s) selected. Ready to test.'); }} style={{ display: 'block', maxWidth: '100%', marginBottom: 18 }} />
          {files.length > 0 && <p style={{ color: '#a9bdca', fontSize: 13 }}>{files.length} file(s) selected: {files.map(file => file.name).join(', ')}</p>}
          <label style={{ display: 'block', fontWeight: 700, marginBottom: 8 }}>Spoken language</label>
          <select value={language} onChange={event => setLanguage(event.target.value)} disabled={busy} style={{ padding: 10, borderRadius: 8, marginBottom: 18, background: '#071522', color: '#eef6fa', border: '1px solid #456174' }}>
            <option value="auto">Auto detect</option>
            <option value="english">English</option>
            <option value="hindi">Hindi / Hindi-English mix (Hinglish)</option>
          </select>
          <label style={{ display: 'block', fontWeight: 700, marginBottom: 8 }}>Transcription model</label>
          <select value={model} onChange={event => setModel(event.target.value)} disabled={busy} style={{ display: 'block', padding: 10, borderRadius: 8, marginBottom: 18, background: '#071522', color: '#eef6fa', border: '1px solid #456174' }}>
            <option value="base">Whisper Base (medium download)</option>
            <option value="small">Whisper Small (larger download; may need more memory)</option>
            <option value="tiny">Whisper Tiny (smaller baseline)</option>
          </select>
          <p style={{ color: '#a9bdca', fontSize: 13, lineHeight: 1.5 }}>Recordings are processed one at a time to limit memory use. Whisper Base uses more memory and may run slower on some computers. Audio remains on this device.</p>
          <div><button disabled={!files.length || busy} onClick={transcribeAll} style={{ ...button, opacity: !files.length || busy ? 0.55 : 1 }}>{busy ? 'Processing batch…' : 'Transcribe all recordings'}</button></div>
          <p role="status" style={{ color: '#55d6c2', marginTop: 18, lineHeight: 1.6 }}>{status}</p>
          {progress && <p style={{ color: '#a9bdca', fontSize: 12, overflowWrap: 'anywhere' }}>{progress}</p>}
        </section>
        {results.length > 0 && <section style={{ ...panel, marginTop: 18 }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0 }}>Transcription results ({results.length}/{files.length})</h2>
            <button onClick={downloadTranscripts} style={button}>Download all transcripts (.txt)</button>
          </div>
          {results.map((item, index) => <article key={item.name + index} style={{ borderTop: '1px solid #29475b', marginTop: 18, paddingTop: 14 }}>
            <h3 style={{ fontSize: 16 }}>{index + 1}. {item.name}</h3>
            {item.error ? <p style={{ color: '#ffb4a9' }}>Error: {item.error}</p> : <p style={{ color: '#d2e1e9', whiteSpace: 'pre-wrap', lineHeight: 1.8 }}>{item.transcript}</p>}
          </article>)}
        </section>}
        <p style={{ color: '#829baa', fontSize: 13, lineHeight: 1.6, marginTop: 20 }}>Important: this is a transcription test only. It does not generate language scores, communication ratings, candidate rankings or hiring decisions. Model output must be checked against the recording, especially for Hindi-English code-switching and regional speech patterns.</p>
      </div>
    </main>
  );
}
