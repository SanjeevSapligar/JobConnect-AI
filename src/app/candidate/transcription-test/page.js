'use client';

import { useRef, useState } from 'react';

export default function TranscriptionPrototypePage() {
  const [file, setFile] = useState(null);
  const [language, setLanguage] = useState('auto');
  const [status, setStatus] = useState('Choose a short audio recording to begin.');
  const [transcript, setTranscript] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const transcriberRef = useRef(null);

  async function transcribe() {
    if (!file || busy) return;
    setBusy(true);
    setTranscript('');
    setProgress('');
    try {
      setStatus('Loading the open-source speech model. The first download may take time; it will be cached by your browser.');
      if (!transcriberRef.current) {
        const { pipeline, env } = await import('@huggingface/transformers');
        env.allowLocalModels = false;
        env.useBrowserCache = true;
        transcriberRef.current = await pipeline(
          'automatic-speech-recognition',
          'Xenova/whisper-tiny',
          {
            dtype: 'q8',
            device: 'wasm',
            progress_callback: event => {
              if (event.status === 'progress' && event.file) {
                setProgress(event.file + ' · ' + Math.round(event.progress || 0) + '%');
              } else if (event.status) {
                setProgress(event.status);
              }
            }
          }
        );
      }

      setStatus('Preparing audio locally in this browser…');
      const bytes = await file.arrayBuffer();
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) throw new Error('This browser does not support audio decoding.');
      const context = new AudioContextClass();
      const decoded = await context.decodeAudioData(bytes.slice(0));
      const mono = new Float32Array(decoded.length);
      for (let channel = 0; channel < decoded.numberOfChannels; channel++) {
        const data = decoded.getChannelData(channel);
        for (let i = 0; i < data.length; i++) mono[i] += data[i] / decoded.numberOfChannels;
      }
      const targetRate = 16000;
      const outputLength = Math.floor(mono.length * targetRate / decoded.sampleRate);
      const audio = new Float32Array(outputLength);
      const ratio = decoded.sampleRate / targetRate;
      for (let i = 0; i < outputLength; i++) {
        const position = i * ratio;
        const left = Math.floor(position);
        const right = Math.min(left + 1, mono.length - 1);
        const fraction = position - left;
        audio[i] = mono[left] * (1 - fraction) + mono[right] * fraction;
      }
      await context.close();

      const durationSeconds = audio.length / targetRate;
      if (durationSeconds > 600) {
        throw new Error('Please use a recording of 10 minutes or less.');
      }
      const segmentSeconds = 85;
      const segmentSamples = segmentSeconds * targetRate;
      const totalSegments = Math.ceil(audio.length / segmentSamples);
      const transcriptParts = [];
      const options = { sampling_rate: targetRate, task: 'transcribe', chunk_length_s: 30, stride_length_s: 5 };
      if (language !== 'auto') options.language = language;
      for (let index = 0; index < totalSegments; index++) {
        const start = index * segmentSamples;
        const end = Math.min(start + segmentSamples, audio.length);
        const segment = audio.slice(start, end);
        setStatus(`Transcribing segment ${index + 1} of ${totalSegments} locally… Please keep this tab open.`);
        const result = await transcriberRef.current(segment, options);
        const text = (result?.text || '').trim();
        if (text) transcriptParts.push(text);
      }
      setTranscript(transcriptParts.join('\\n\\n') || 'No transcript was returned. Please try a clearer recording.');
      setStatus(`Transcription finished. Processed ${totalSegments} segment(s). Please compare the text with what was actually spoken.`);
    } catch (error) {
      setStatus('Could not transcribe this clip: ' + (error?.message || 'Unknown error'));
    } finally {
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
