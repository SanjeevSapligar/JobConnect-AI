'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const db = supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;
const LIMIT_SECONDS = 15 * 60;

const questionSets = {
  advisor: [
    'Please introduce yourself and briefly describe your customer-facing experience.',
    'A customer is upset because their issue has not been resolved. How would you handle the conversation?',
    'What questions would you ask to understand a customer\'s actual need before offering a solution?',
    'Tell us about a time you handled a difficult customer or solved a service problem.',
    'How do you make sure you give accurate information while keeping the conversation clear and professional?',
    'Why are you a good fit for this Advisor role, and what would you like to learn next?'
  ],
  sales: [
    'Please introduce yourself and describe your sales or lead-generation experience.',
    'How would you build rapport with a customer who is not initially interested?',
    'A prospect says the product is too expensive. How would you respond?',
    'How do you identify customer needs before recommending a product or service?',
    'Tell us about a target or goal you worked towards and how you approached it.',
    'How would you follow up with a lead without making the customer feel pressured?'
  ],
  collections: [
    'Please introduce yourself and describe your collections or payment follow-up experience.',
    'How would you speak with a customer who cannot pay the full amount today?',
    'A customer becomes angry during a payment reminder. How would you manage the call?',
    'How do you balance recovery targets with respectful and compliant customer treatment?',
    'What steps would you take to verify the account and understand the reason for non-payment?',
    'Describe how you would plan follow-ups and maintain accurate call notes.'
  ],
  leadership: [
    'Please introduce yourself and summarise your team or operational leadership experience.',
    'How would you support an advisor whose performance has declined for two consecutive weeks?',
    'How do you balance customer experience, productivity and compliance targets?',
    'Describe a process improvement you introduced or would like to introduce.',
    'How would you handle a disagreement between two team members?',
    'What would your first 30 days in this role focus on?'
  ],
  quality: [
    'Please introduce yourself and describe your quality, training or process experience.',
    'How would you conduct a fair and evidence-based call audit?',
    'An advisor disagrees with your audit finding. How would you handle the calibration?',
    'How would you identify the root cause behind repeated fatal errors?',
    'How would you convert quality observations into an effective coaching plan?',
    'Which metrics would you use to measure sustainable improvement?'
  ],
  general: [
    'Please introduce yourself and describe your relevant work experience.',
    'What interests you about this role and this industry?',
    'Tell us about a challenging situation and how you handled it.',
    'How do you organise your work when you have multiple priorities?',
    'What are your strongest work-related skills, and what are you working to improve?',
    'Why should an employer consider you for this opportunity?'
  ]
};

function getQuestionSet(role = '', expertise = '') {
  const value = (role + ' ' + expertise).toLowerCase();
  if (/sales|lead generation/.test(value)) return questionSets.sales;
  if (/collection/.test(value)) return questionSets.collections;
  if (/quality|trainer/.test(value)) return questionSets.quality;
  if (/team leader|supervisor|manager|head|assistant manager/.test(value)) return questionSets.leadership;
  if (/advisor|customer service|customer experience/.test(value)) return questionSets.advisor;
  return questionSets.general;
}

function formatTime(total) {
  const minutes = Math.floor(total / 60).toString().padStart(2, '0');
  const seconds = (total % 60).toString().padStart(2, '0');
  return minutes + ':' + seconds;
}

export default function InterviewPage() {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const stopReasonRef = useRef('answer');
  const autoModeRef = useRef(false);
  const videosRef = useRef({});
  const silenceFrameRef = useRef(null);
  const audioContextRef = useRef(null);

  const [candidate, setCandidate] = useState({ role: '', expertise: '' });
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [consent, setConsent] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [recording, setRecording] = useState(false);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [videos, setVideos] = useState({});
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [started, setStarted] = useState(false);
  const [remaining, setRemaining] = useState(LIMIT_SECONDS);
  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [aiSpeaking, setAiSpeaking] = useState(false);
  const [voiceLabel, setVoiceLabel] = useState('Female voice not checked yet');
  const [sessionId, setSessionId] = useState('');

  const questions = useMemo(() => getQuestionSet(candidate.role, candidate.expertise), [candidate]);
  const recordedCount = Object.keys(videos).length;
  const currentVideo = videos[questionIndex];

  useEffect(() => {
    let active = true;
    async function loadCandidate() {
      if (!db) { setError('The platform database is not configured.'); setLoadingProfile(false); return; }
      const { data: { user }, error: authError } = await db.auth.getUser();
      if (authError) { setError(authError.message); setLoadingProfile(false); return; }
      if (!user) { setError('Please sign in to your Candidate account before starting the interview.'); setLoadingProfile(false); return; }
      const { data, error: profileError } = await db.from('candidates')
        .select('preferred_role,expertise').eq('user_id', user.id).maybeSingle();
      if (profileError) { setError('Could not load your candidate profile: ' + profileError.message); }
      if (active) {
        setCandidate({ role: data?.preferred_role || user.user_metadata?.preferred_role || '', expertise: data?.expertise || user.user_metadata?.preferred_function || '' });
        setLoadingProfile(false);
      }
    }
    loadCandidate();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (cameraReady && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [cameraReady]);

  useEffect(() => {
    if (!started || submitted || remaining <= 0) return;
    const timer = window.setInterval(() => {
      setRemaining(value => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [started, submitted, remaining]);

  useEffect(() => {
    if (remaining === 0 && recording && recorderRef.current?.state === 'recording') {
      stopReasonRef.current = 'time';
      recorderRef.current.stop();
      setError('The 15-minute interview time has ended. You can submit the answers you have recorded.');
    }
  }, [remaining, recording]);

  useEffect(() => {
    return () => {
      if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
      streamRef.current?.getTracks().forEach(track => track.stop());
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      Object.values(videos).forEach(item => { if (item?.url) URL.revokeObjectURL(item.url); });
    };
  }, []);

  async function getFemaleEnglishVoice() {
    if (!('speechSynthesis' in window)) return null;
    let voices = window.speechSynthesis.getVoices();
    if (!voices.length) {
      await new Promise(resolve => {
        let settled = false;
        const finish = () => { if (settled) return; settled = true; window.speechSynthesis.removeEventListener('voiceschanged', finish); resolve(); };
        window.speechSynthesis.addEventListener('voiceschanged', finish);
        window.setTimeout(finish, 1800);
      });
      voices = window.speechSynthesis.getVoices();
    }
    const english = voices.filter(voice => /^en(-|$)/i.test(voice.lang));
    const femaleName = /female|woman|zira|samantha|karen|susan|hazel|sonia|natasha|aria|jenny|heera|swara|kalpana|neerja|priya|veena|raveena|lekha|siri/i;
    return english.find(voice => /en-IN/i.test(voice.lang) && femaleName.test(voice.name)) || english.find(voice => femaleName.test(voice.name)) || null;
  }

  async function speakText(text, done) {
    if (!('speechSynthesis' in window)) { setError('This browser does not support voice playback. Please use Google Chrome.'); return; }
    window.speechSynthesis.cancel();
    const femaleVoice = await getFemaleEnglishVoice();
    if (!femaleVoice) {
      setVoiceLabel('No female English voice found on this device');
      setError('Aanya needs a female English voice. Install an English (India) female text-to-speech voice in Windows, restart Chrome and try again.');
      return;
    }
    setVoiceLabel(femaleVoice.name + ' · ' + femaleVoice.lang);
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = femaleVoice.lang || 'en-IN';
    utterance.voice = femaleVoice;
    utterance.rate = 0.92;
    utterance.pitch = 1.08;
    utterance.onstart = () => setAiSpeaking(true);
    utterance.onend = () => { setAiSpeaking(false); if (done) done(); };
    utterance.onerror = () => { setAiSpeaking(false); setError('The selected female voice could not play. Check Windows and Chrome voice settings.'); };
    window.speechSynthesis.speak(utterance);
  }

  async function speakQuestion(index = questionIndex) {
    speakText(questions[index]);
  }

  async function enableCamera() {
    setError('');
    setStarting(true);
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera access requires a supported browser and a secure HTTPS connection.');
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 540 } },
        audio: true
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraReady(true);
    } catch (err) {
      setError(err.name === 'NotAllowedError'
        ? 'Camera or microphone permission was denied. Allow both permissions in your browser and try again.'
        : err.name === 'NotFoundError'
        ? 'No camera or microphone was detected. Connect a device and try again.'
        : err.message || 'Unable to start your camera.');
    } finally {
      setStarting(false);
    }
  }

  function startRecording(index = questionIndex, automatic = false) {
    if (!streamRef.current || remaining <= 0) return;
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus') ? 'video/webm;codecs=vp8,opus' : 'video/webm';
    chunksRef.current = [];
    const recorder = new MediaRecorder(streamRef.current, { mimeType });
    recorderRef.current = recorder;
    recorder.ondataavailable = e => { if (e.data && e.data.size) chunksRef.current.push(e.data); };
    recorder.onstop = () => {
      if (silenceFrameRef.current) cancelAnimationFrame(silenceFrameRef.current);
      if (audioContextRef.current) audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
      if (chunksRef.current.length) {
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const item = { blob, url: URL.createObjectURL(blob) };
        videosRef.current = { ...videosRef.current, [index]: item };
        setVideos(videosRef.current);
      }
      setRecording(false);
      if (autoModeRef.current && chunksRef.current.length) {
        setTimeout(() => {
          if (index < questions.length - 1 && remaining > 0) {
            const next = index + 1;
            setQuestionIndex(next);
            speakText('Thank you. Next question.', () => speakText(questions[next], () => setTimeout(() => startRecording(next, true), 500)));
          } else {
            autoModeRef.current = false;
            speakText('Thank you. The interview is complete. Submitting your answers.', () => setTimeout(() => submitInterview(), 500));
          }
        }, 500);
      }
    };
    recorder.start(500);
    setStarted(true);
    setRecording(true);
    if (automatic) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { setError('Automatic silence detection requires a modern Chrome browser.'); return; }
      const ctx = new AC();
      audioContextRef.current = ctx;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      ctx.createMediaStreamSource(streamRef.current).connect(analyser);
      const samples = new Uint8Array(analyser.fftSize);
      let voiceAt = 0, quietAt = 0;
      const checkSilence = () => {
        if (recorderRef.current !== recorder || recorder.state !== 'recording') return;
        analyser.getByteTimeDomainData(samples);
        let energy = 0;
        for (let i = 0; i < samples.length; i++) { const v = (samples[i] - 128) / 128; energy += v * v; }
        const rms = Math.sqrt(energy / samples.length);
        const now = Date.now();
        if (rms > 0.025) { voiceAt = voiceAt || now; quietAt = 0; }
        else if (voiceAt) { quietAt = quietAt || now; if (now - quietAt > 2500 && now - voiceAt > 1800) { recorder.stop(); return; } }
        silenceFrameRef.current = requestAnimationFrame(checkSilence);
      };
      silenceFrameRef.current = requestAnimationFrame(checkSilence);
    }
  }

  function startHandsFreeInterview() {
    setError('');
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) { setError('Hands-free voice recognition requires the latest Google Chrome.'); return; }
    autoModeRef.current = true;
    videosRef.current = {};
    setVideos({});
    setQuestionIndex(0);
    const recognition = new Recognition();
    recognition.lang = 'en-IN';
    recognition.continuous = true;
    recognition.interimResults = true;
    let promptDone = false;
    let accepted = false;
    recognition.onresult = event => {
      if (!promptDone || accepted) return;
      let words = '';
      for (let i = event.resultIndex; i < event.results.length; i++) words += event.results[i][0].transcript + ' ';
      if (/(yes|yeah|yep|ready|sure|okay|ok)/i.test(words)) {
        accepted = true;
        recognition.stop();
        speakText('Great. Let us begin.', () => speakText(questions[0], () => setTimeout(() => startRecording(0, true), 500)));
      }
    };
    recognition.onerror = event => { if (!accepted) { autoModeRef.current = false; setError('I could not hear your confirmation. Check your microphone and try again.'); } };
    try {
      recognition.start();
      const expertiseLabel = (candidate.expertise || candidate.role || 'your selected').trim();
      const candidateName = (candidate.name || '').trim();
      const personalGreeting = candidateName ? candidateName + ', welcome to JobConnect AI. ' : 'Welcome to JobConnect AI. ';
      const briefing = personalGreeting + 'I am Aanya, your virtual interviewer. Based on your selected expertise in ' + expertiseLabel + ', I will ask you six role-related questions. Please answer naturally and clearly. I will move to the next question after you finish speaking. Are you ready to begin? Please say yes.';
      speakText(briefing, () => {
        promptDone = true;
        setNotice('Listening for your confirmation. Say “Yes” when ready.');
      });
    } catch { autoModeRef.current = false; setError('Voice recognition could not start. Refresh and try again.'); }
  }
  function stopRecording() {
    if (recorderRef.current?.state === 'recording') {
      stopReasonRef.current = 'answer';
      recorderRef.current.stop();
    }
  }

  function goNext() {
    if (recording) { setError('Stop recording before moving to the next question.'); return; }
    if (!videos[questionIndex]) { setError('Please record an answer before moving to the next question.'); return; }
    setError('');
    const next = Math.min(questions.length - 1, questionIndex + 1);
    setQuestionIndex(next);
    speakQuestion(next);
  }

  function goPrevious() {
    if (recording) { setError('Stop recording before moving to another question.'); return; }
    const previous = Math.max(0, questionIndex - 1);
    setQuestionIndex(previous);
    speakQuestion(previous);
    setError('');
  }

  async function submitInterview() {
    setError('');
    setNotice('');
    if (!db) { setError('The platform database is not configured.'); return; }
    if (recording) { setError('Stop your current recording before submitting.'); return; }
    const entries = Object.entries(videosRef.current).filter(([, item]) => item?.blob);
    if (!entries.length) { setError('Please record at least one answer before submitting.'); return; }
    setSubmitting(true);
    try {
      const { data: { user }, error: authError } = await db.auth.getUser();
      if (authError) throw authError;
      if (!user) throw new Error('Your session has expired. Please sign in again.');
      const id = crypto.randomUUID();
      const paths = [];
      for (const [index, item] of entries) {
        const path = user.id + '/' + id + '/answer-' + (Number(index) + 1) + '.webm';
        const { error: uploadError } = await db.storage.from('interview-recordings').upload(path, item.blob, {
          contentType: 'video/webm', upsert: false
        });
        if (uploadError) throw uploadError;
        paths.push({ question_number: Number(index) + 1, question: questions[Number(index)], path });
      }
      const elapsed = LIMIT_SECONDS - remaining;
      const { error: insertError } = await db.from('interview_sessions').insert({
        id, candidate_id: user.id, preferred_role: candidate.role || null,
        expertise: candidate.expertise || null, duration_seconds: elapsed,
        recording_paths: paths, status: 'SUBMITTED', evaluation_status: 'PENDING'
      });
      if (insertError) throw insertError;
      setSessionId(id);
      setSubmitted(true);
      setNotice('Your video interview has been submitted successfully. Your recording is stored privately. Evaluation is pending.');
      streamRef.current?.getTracks().forEach(track => track.stop());
      streamRef.current = null;
      setCameraReady(false);
    } catch (err) {
      setError('Submission failed: ' + (err.message || 'Please try again.'));
    } finally {
      setSubmitting(false);
    }
  }

  const panel = { background: '#102638', border: '1px solid #29475b', borderRadius: 16, padding: 22 };
  const button = { border: 0, borderRadius: 10, padding: '13px 18px', fontWeight: 700, cursor: 'pointer' };

  return (
    <main style={{ minHeight: '100vh', background: '#071522', color: '#eef6fa', padding: '30px 18px', fontFamily: 'Arial,sans-serif' }}>
      <style jsx>{`
        .jc-interviewer-avatar{position:relative;width:100%;max-width:280px;height:260px;overflow:hidden;border-radius:18px;background:#102638;border:1px solid #29475b;box-shadow:0 12px 30px rgba(0,0,0,.25)}
        .jc-interviewer-avatar img{width:100%;height:100%;object-fit:cover;object-position:center 35%;display:block;transform-origin:50% 45%;animation:jc-head-idle 6s ease-in-out infinite}
        .jc-eye-blink{position:absolute;z-index:2;top:43%;width:12%;height:2.8%;border-radius:0 0 50% 50%;background:#d9b9a7;opacity:0;transform:scaleY(0);transform-origin:top}
        .jc-eye-left{left:34%}
        .jc-eye-right{right:34%}
        .jc-interviewer-avatar:not(.is-speaking) .jc-eye-blink{animation:jc-natural-blink 5.8s infinite}
        .jc-interviewer-avatar.is-speaking .jc-eye-blink{animation:jc-natural-blink 4.8s infinite}
        .jc-face-smile{position:absolute;z-index:2;left:43%;top:75%;width:14%;height:2.5%;border-bottom:2px solid rgba(255,238,231,.85);border-radius:0 0 50% 50%;opacity:.35;animation:jc-smile-idle 7s ease-in-out infinite}
        .jc-interviewer-avatar:before{content:'';position:absolute;z-index:1;left:50%;top:72%;width:34px;height:9px;transform:translateX(-50%) scaleY(.18);transform-origin:center;background:#71333c;border-radius:50%;opacity:0}
        .jc-interviewer-avatar.is-speaking:before{opacity:.8;animation:jc-mouth-talk .22s ease-in-out infinite alternate}
        .jc-interviewer-avatar:after{content:'';position:absolute;inset:0;background:linear-gradient(180deg,transparent 65%,rgba(7,21,34,.38))}
        .jc-avatar-live{position:absolute;z-index:2;left:12px;bottom:12px;padding:5px 9px;border-radius:20px;background:rgba(7,21,34,.82);color:#bdf6e8;font-size:10px;letter-spacing:1px;font-weight:800}
        .jc-interviewer-avatar.is-speaking{animation:jc-speaking-glow 1.4s ease-in-out infinite}
        .jc-interviewer-avatar.is-speaking img{animation:jc-speaking-frame 1.4s ease-in-out infinite}
        @keyframes jc-natural-blink{0%,43%,46%,100%{opacity:0;transform:scaleY(0)}44%,45%{opacity:.95;transform:scaleY(1)}}
        @keyframes jc-head-idle{0%,100%{transform:translateY(0) rotate(0deg)}30%{transform:translateY(-1.5px) rotate(-.25deg)}65%{transform:translateY(.5px) rotate(.2deg)}}
        @keyframes jc-smile-idle{0%,100%{transform:scaleX(.9);opacity:.28}50%{transform:scaleX(1.12);opacity:.62}}
        @keyframes jc-mouth-talk{from{transform:translateX(-50%) scaleY(.18)}to{transform:translateX(-50%) scaleY(1.8)}}
        @keyframes jc-speaking-glow{0%,100%{box-shadow:0 0 0 0 rgba(85,214,194,.08)}50%{box-shadow:0 0 0 5px rgba(85,214,194,.22)}}
        @keyframes jc-speaking-frame{0%,100%{transform:scale(1)}50%{transform:scale(1.012)}}
        @media(max-width:600px){.jc-interviewer-avatar{max-width:100%;height:280px}}
      `}</style>
      <div style={{ maxWidth: 1050, margin: '0 auto' }}>
        <a href="/candidate/dashboard" style={{ color: '#55d6c2', textDecoration: 'none' }}>← Back to Candidate Dashboard</a>
        <header style={{ margin: '24px 0' }}>
          <p style={{ color: '#55d6c2', letterSpacing: 2, fontSize: 12, fontWeight: 700 }}>JOBCONNECT AI · CANDIDATE ASSESSMENT</p>
          <h1 style={{ fontSize: 36, margin: '8px 0' }}>AI Video Interview</h1>
          <p style={{ color: '#a9bdca', lineHeight: 1.6 }}>A structured 15-minute interview based on your preferred role and area of expertise.</p>
        </header>

        {loadingProfile ? <section style={panel}>Loading your candidate profile…</section> : submitted ? (
          <section style={{ ...panel, textAlign: 'center', padding: 34 }}>
            <div style={{ fontSize: 42, color: '#55d6c2' }}>✓</div>
            <h2>Interview submitted</h2>
            <p style={{ color: '#a9bdca' }}>Your recorded answers have been saved securely. Evaluation is currently marked as pending; no automated score has been generated yet.</p>
            <p style={{ color: '#55d6c2' }}>Reference: {sessionId}</p>
            <a href="/candidate/dashboard" style={{ display: 'inline-block', marginTop: 12, color: '#55d6c2' }}>Return to Candidate Dashboard →</a>
          </section>
        ) : (
          <>
            <section style={{ ...panel, marginBottom: 18 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12 }}>
                <div><strong>Interview format</strong><p style={{ color: '#a9bdca', margin: '7px 0 0' }}>Video + microphone · 6 role-based questions</p></div>
                <div><strong>Time limit</strong><p style={{ color: '#55d6c2', fontSize: 23, fontWeight: 700, margin: '5px 0 0' }}>15:00</p></div>
              </div>
              <p style={{ color: '#a9bdca', lineHeight: 1.6, marginBottom: 0 }}>Your recordings are uploaded privately when you submit. They are not publicly accessible. You can complete the interview without paying a fee.</p>
            </section>

            <section style={panel}>
              {!cameraReady ? (
                <div style={{ maxWidth: 700, margin: '0 auto' }}>
                  <h2>Before you begin</h2>
                  <p style={{ color: '#a9bdca', lineHeight: 1.7 }}>Please allow camera and microphone access. You will record a short video answer for each question. You may review and re-record an answer before submitting.</p>
                  <ul style={{ color: '#a9bdca', lineHeight: 1.8 }}>
                    <li>Maximum interview time: 15 minutes.</li>
                    <li>Use a quiet, well-lit place and keep your face visible.</li>
                    <li>Your recordings are private and linked to your candidate account.</li>
                    <li>Only submit when you are comfortable with your answers.</li>
                    <li>Do not include passwords, bank details or other sensitive personal information.</li>
                  </ul>
                  <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', margin: '22px 0', lineHeight: 1.5 }}>
                    <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} style={{ width: 18, height: 18, marginTop: 2 }} />
                    I consent to camera and microphone recording and private storage of my interview answers for recruitment assessment.
                  </label>
                  <button disabled={!consent || starting} onClick={enableCamera} style={{ ...button, background: '#1b9e91', color: 'white', opacity: consent ? 1 : .5 }}> {starting ? 'Starting camera…' : 'Enable camera and microphone'} </button>
                </div>
              ) : (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
                    <div><strong>Question {questionIndex + 1} of {questions.length}</strong><p style={{ color: '#a9bdca', margin: '6px 0 0' }}>{recordedCount} answers recorded</p></div>
                    <div style={{ textAlign: 'right' }}><span style={{ color: '#a9bdca', fontSize: 12 }}>TIME REMAINING</span><div style={{ color: remaining < 120 ? '#ffad9e' : '#55d6c2', fontSize: 28, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>{formatTime(remaining)}</div></div>
                  </div>
                  <div style={{ height: 8, background: '#071522', borderRadius: 10, overflow: 'hidden', margin: '16px 0 22px' }}><div style={{ width: ((questionIndex + 1) / questions.length * 100) + '%', height: '100%', background: '#55d6c2' }} /></div>
                  <h2 style={{ fontSize: 23, lineHeight: 1.5 }}>{questions[questionIndex]}</h2>
                  <button onClick={startHandsFreeInterview} disabled={!cameraReady || started || remaining === 0} style={{ ...button, background: '#1b9e91', color: 'white', margin: '4px 0 18px' }}>🎙 Start hands-free interview</button>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 16 }}>
                    <div style={{ background: '#071522', borderRadius: 12, padding: 12 }}>
                      <p style={{ color: '#a9bdca', fontSize: 12, fontWeight: 700 }}>YOUR CAMERA</p>
                      <video ref={videoRef} autoPlay muted playsInline style={{ width: '100%', minHeight: 210, maxHeight: 300, objectFit: 'cover', background: '#000', borderRadius: 10 }} />
                      <p style={{ color: cameraReady ? '#55d6c2' : '#a9bdca', fontSize: 13 }}>{cameraReady ? 'Camera and microphone ready' : 'Camera not connected'}</p>
                    </div>
                    <div style={{ ...panel, background: '#0b2030', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center' }}>
                      <div className={`jc-interviewer-avatar ${aiSpeaking ? 'is-speaking' : ''}`} aria-label="Female AI interviewer">
                        <img src="https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=640&q=85" alt="JobConnect female AI interviewer" />
                        <span className="jc-eye-blink jc-eye-left" aria-hidden="true" />
                        <span className="jc-eye-blink jc-eye-right" aria-hidden="true" />
                        <span className="jc-face-smile" aria-hidden="true" />
                        <span className="jc-avatar-live">{aiSpeaking ? 'SPEAKING' : 'READY'}</span>
                      </div>
                      <strong style={{ marginTop: 14 }}>Aanya · Your JobConnect Interviewer</strong>
                      <p style={{ color: '#a9bdca', lineHeight: 1.6 }}>Aanya will welcome you, introduce your selected expertise, ask each question in Indian English and guide you through the interview. Your answers record automatically; a short pause moves to the next question.</p>
                      <span style={{ color: aiSpeaking ? '#55d6c2' : '#a9bdca', fontSize: 13 }}>{aiSpeaking ? 'Aanya is speaking…' : 'Aanya is ready to listen'}</span><span style={{ color: '#829baa', fontSize: 11, marginTop: 6 }}>Voice: {voiceLabel}</span>
                    </div>
                  </div>
                  {error && <p role="alert" style={{ color: '#ffb5a9', background: '#43252a', padding: 12, borderRadius: 8, marginTop: 16 }}>{error}</p>}
                  {remaining === 0 && <p style={{ color: '#ffcf9d', background: '#3b3022', padding: 12, borderRadius: 8 }}>Your 15-minute time limit has ended. Submit the answers you have recorded.</p>}
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 18 }}>
                    {recording && <span style={{ color: '#55d6c2', fontWeight: 700 }}>● Recording — pause for 2–3 seconds when you finish.</span>}
                    {currentVideo && !recording && <span style={{ alignSelf: 'center', color: '#55d6c2', fontSize: 13 }}>Answer recorded · review below</span>}
                  </div>
                  
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginTop: 24, borderTop: '1px solid #29475b', paddingTop: 18 }}>
                    <button disabled={questionIndex === 0 || recording} onClick={goPrevious} style={{ ...button, background: '#17384b', color: 'white', opacity: questionIndex === 0 || recording ? .5 : 1 }}>Previous</button>
                    {questionIndex < questions.length - 1 ? <button disabled={recording || !currentVideo} onClick={goNext} style={{ ...button, background: '#1b9e91', color: 'white', opacity: recording || !currentVideo ? .5 : 1 }}>Next question →</button> : <button disabled={recording || submitting || !recordedCount} onClick={submitInterview} style={{ ...button, background: '#1b9e91', color: 'white', opacity: recording || submitting || !recordedCount ? .5 : 1 }}>{submitting ? 'Submitting securely…' : 'Submit interview'}</button>}
                    {questionIndex < questions.length - 1 && <button disabled={recording || !recordedCount} onClick={submitInterview} style={{ ...button, background: 'transparent', color: '#55d6c2', border: '1px solid #55d6c2', opacity: recording || !recordedCount ? .5 : 1 }}>Submit recorded answers</button>}
                  </div>
                </>
              )}
            </section>
          </>
        )}
        {error && !consent && !loadingProfile && <p role="alert" style={{ color: '#ffb5a9', background: '#43252a', padding: 12, borderRadius: 8, marginTop: 16 }}>{error}</p>}
        {notice && <p role="status" style={{ color: '#bdf6e8', background: '#173c3d', padding: 14, borderRadius: 10, marginTop: 16 }}>{notice}</p>}
        <footer style={{ color: '#829baa', marginTop: 28, fontSize: 13 }}>JobConnect AI · Candidate-first recruitment · India</footer>
      </div>
    </main>
  );
}
