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

function isQuestionRepeatRequest(transcript = '') {
  const text = transcript.toLowerCase().replace(/[’']/g, '').replace(/[^\\p{L}\\p{N}\\s]/gu, ' ').replace(/\\s+/g, ' ').trim();
  if (!text) return false;
  const requests = [
    /\\b(can you|could you|would you|please) (repeat|say|tell) (that|it|the question|the last question)?\\b/,
    /\\b(repeat|say) (that|it|the question|the last question) (again|once more)?\\b/,
    /\\b(come again|say that again|one more time|once again|repeat the question)\\b/,
    /\\b(i didnt understand|i did not understand|i dont understand|i do not understand|i couldnt understand|i could not understand)\\b/,
    /\\b(i didnt catch|i did not catch|i couldnt catch|i could not catch|i missed that|i missed the question)\\b/,
    /\\b(not clear|not sure what you mean|what do you mean|can you explain|please explain|clarify the question)\\b/,
    /\\b(pardon me|pardon|what was that|could you clarify|please clarify)\\b/,
    /\\b(ek baar phir|ek bar phir|dobara bol|phir se bol|question repeat|sawal repeat|sawaal repeat)\\b/,
    /\\b(samajh nahi aaya|samajh nahin aaya|mujhe samajh nahi|clear nahi hua|clear nahin hua)\\b/,
    /\\b(kya aap repeat|please dobara|ek baar aur|phir se bata)\\b/,
    /\\b(repeat kar|repeat kijiye|repeat kariye|samjha sakte)\\b/
  ];
  if (requests.some(pattern => pattern.test(text))) return true;
  const words = text.split(' ');
  return words.length <= 2 && /^(sorry|pardon|come again|what)$/.test(text);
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
  const answerRecognitionRef = useRef(null);
  const repeatRequestedRef = useRef(false);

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
        window.setTimeout(finish, 2500);
      });
      voices = window.speechSynthesis.getVoices();
    }

    // Prefer a natural-sounding Indian English female voice. Voice names vary
    // across Windows, Chrome and Edge, so rank known Indian voices rather than
    // selecting the first voice that happens to contain a female-sounding name.
    const indianEnglish = voices.filter(voice => /^en-IN$/i.test(voice.lang));
    const preferredNames = [
      /neerja/i, /heera/i, /swara/i, /raveena/i, /veena/i,
      /kalpana/i, /lekha/i, /priya/i, /aarti/i
    ];
    const femaleNames = /female|woman|zira|samantha|karen|susan|hazel|sonia|natasha|aria|jenny|neerja|heera|swara|raveena|veena|kalpana|lekha|priya|aarti/i;
    const ranked = indianEnglish
      .filter(voice => femaleNames.test(voice.name))
      .map(voice => {
        let score = 0;
        const index = preferredNames.findIndex(pattern => pattern.test(voice.name));
        if (index >= 0) score += 100 - index * 5;
        if (/natural/i.test(voice.name)) score += 35;
        if (/online/i.test(voice.name)) score += 20;
        if (!voice.localService) score += 8;
        return { voice, score };
      })
      .sort((a, b) => b.score - a.score);
    // This browser currently exposes Google Hindi and a clearly identified
    // Google UK female voice, but no English (India) female voice. Prefer the
    // Hindi voice for an Indian-language voice profile; otherwise use the
    // explicitly female UK English voice rather than blocking the interview.
    const indianLanguageFallback = voices.find(voice =>
      /^hi-IN$/i.test(voice.lang) && /google/i.test(voice.name)
    );
    const knownFemaleFallback = voices.find(voice =>
      /^en-GB$/i.test(voice.lang) && /google.*female/i.test(voice.name)
    );
    const selected = ranked[0]?.voice || indianLanguageFallback || knownFemaleFallback || null;
    return {
      selected,
      available: voices.map(voice => voice.name + ' (' + voice.lang + ')')
    };
  }

  async function speakText(text, done) {
    if (!('speechSynthesis' in window)) { setError('This browser does not support voice playback. Please use Google Chrome.'); return; }
    window.speechSynthesis.cancel();
    const voiceCheck = await getFemaleEnglishVoice();
    const femaleVoice = voiceCheck?.selected;
    if (!femaleVoice) {
      setVoiceLabel('Indian-English female voice not detected');
      const available = voiceCheck?.available?.length
        ? ' Voices currently exposed to this browser: ' + voiceCheck.available.slice(0, 12).join(', ') + (voiceCheck.available.length > 12 ? '…' : '')
        : ' This browser returned no available speech voices.';
      setError('The browser cannot access a compatible female voice.' + available + ' Please send this voice list so I can select the best compatible option.');
      return;
    }
    setVoiceLabel(femaleVoice.name + ' · ' + femaleVoice.lang);
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = /^hi-IN$/i.test(femaleVoice.lang) ? 'en-IN' : (femaleVoice.lang || 'en-IN');
    utterance.voice = femaleVoice;
    utterance.rate = 0.94;
    utterance.pitch = 1.0;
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
      if (answerRecognitionRef.current) {
        try { answerRecognitionRef.current.onresult = null; answerRecognitionRef.current.stop(); } catch {}
        answerRecognitionRef.current = null;
      }
      if (stopReasonRef.current === 'repeat') {
        stopReasonRef.current = 'answer';
        chunksRef.current = [];
        setRecording(false);
        setNotice('No problem. I will repeat the question. Please answer when you are ready.');
        speakText('No problem. I will repeat the question.', () =>
          speakText(questions[index], () => window.setTimeout(() => {
            if (autoModeRef.current && remaining > 0) startRecording(index, true);
          }, 500))
        );
        return;
      }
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
    stopReasonRef.current = 'answer';
    repeatRequestedRef.current = false;
    if (automatic) {
      const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (Recognition) {
        try {
          const answerRecognition = new Recognition();
          answerRecognition.lang = 'en-IN';
          answerRecognition.continuous = true;
          answerRecognition.interimResults = true;
          answerRecognition.onresult = event => {
            if (repeatRequestedRef.current || recorderRef.current !== recorder || recorder.state !== 'recording') return;
            let heard = '';
            for (let i = event.resultIndex; i < event.results.length; i++) {
              heard += event.results[i][0].transcript + ' ';
            }
            if (event.results[event.results.length - 1]?.isFinal && isQuestionRepeatRequest(heard)) {
              repeatRequestedRef.current = true;
              stopReasonRef.current = 'repeat';
              setNotice('I heard that you would like the question repeated.');
              try { answerRecognition.stop(); } catch {}
              recorder.stop();
            }
          };
          answerRecognition.onerror = () => {};
          answerRecognitionRef.current = answerRecognition;
          answerRecognition.start();
        } catch {}
      }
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
    setNotice('');
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      setError('Hands-free voice recognition requires Google Chrome or Microsoft Edge. Please use one of these browsers.');
      return;
    }

    autoModeRef.current = true;
    videosRef.current = {};
    setVideos({});
    setQuestionIndex(0);

    const expertiseLabel = (candidate.expertise || candidate.role || 'your selected').trim();
    const candidateName = (candidate.name || '').trim();
    const personalGreeting = candidateName ? candidateName + ', welcome to JobConnect AI. ' : 'Welcome to JobConnect AI. ';
    const briefing = personalGreeting + 'I am your virtual interviewer. Based on your selected expertise in ' + expertiseLabel + ', I will ask you six role-related questions. Please answer naturally and clearly. I will move to the next question after you finish speaking. Are you ready to begin? Please say yes.';

    const recognition = new Recognition();
    recognition.lang = 'en-IN';
    recognition.continuous = true;
    recognition.interimResults = true;
    let accepted = false;
    let promptDone = false;
    let fatalError = false;

    const listenForConfirmation = () => {
      if (!autoModeRef.current || accepted || fatalError) return;
      try {
        recognition.start();
        setNotice('Listening for your confirmation. Please say “Yes” clearly.');
      } catch {
        // Chrome may briefly report that recognition is already starting.
        window.setTimeout(() => {
          if (autoModeRef.current && !accepted && !fatalError) listenForConfirmation();
        }, 700);
      }
    };

    recognition.onresult = event => {
      if (!promptDone || accepted) return;
      let words = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        words += event.results[i][0].transcript + ' ';
      }
      if (/(^|\\s)(yes|yeah|yep|ready|sure|okay|ok)(\\s|$)/i.test(words.trim())) {
        accepted = true;
        autoModeRef.current = true;
        recognition.stop();
        setNotice('Confirmation received. Starting your interview…');
        speakText('Great. Let us begin.', () =>
          speakText(questions[0], () => window.setTimeout(() => startRecording(0, true), 500))
        );
      }
    };

    recognition.onerror = event => {
      if (accepted) return;
      if (event.error === 'no-speech' || event.error === 'aborted') return;
      fatalError = true;
      autoModeRef.current = false;
      const messages = {
        'not-allowed': 'Microphone access for voice recognition is blocked. Allow microphone access for this website in your browser settings, then refresh.',
        'service-not-allowed': 'The browser voice-recognition service is blocked. Try Google Chrome or Microsoft Edge and check your internet connection.',
        'audio-capture': 'The browser cannot access your microphone. Close other apps using the microphone and try again.',
        'network': 'Voice recognition could not connect. Check your internet connection and try again.'
      };
      setError(messages[event.error] || ('Voice recognition stopped (' + event.error + '). Please check microphone permission and try again.'));
    };

    recognition.onend = () => {
      if (promptDone && !accepted && !fatalError && autoModeRef.current) {
        window.setTimeout(listenForConfirmation, 600);
      }
    };

    // Let the interviewer finish speaking before opening speech recognition.
    // This prevents the microphone from hearing the interviewer's own prompt
    // and avoids Chrome timing out while the prompt is playing.
    speakText(briefing, () => {
      promptDone = true;
      listenForConfirmation();
    });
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
        .jc-interviewer-placeholder{width:100%;max-width:280px;min-height:260px;border-radius:18px;background:linear-gradient(145deg,#102638,#17384b);border:1px solid #29475b;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;box-sizing:border-box}
        .jc-interviewer-icon{width:76px;height:76px;border-radius:50%;display:grid;place-items:center;background:#1b9e91;color:white;font-size:34px}
        @media(max-width:600px){.jc-interviewer-placeholder{max-width:100%;min-height:220px}}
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
                      <div className="jc-interviewer-placeholder" aria-label="AI Interviewer">
                        <div className="jc-interviewer-icon" aria-hidden="true">🎙</div>
                        <strong style={{ fontSize: 20 }}>AI Interviewer</strong>
                        <span style={{ color: aiSpeaking ? '#55d6c2' : '#a9bdca', fontSize: 13 }}>{aiSpeaking ? 'Speaking…' : 'Ready for your interview'}</span>
                      </div>
                      <strong style={{ marginTop: 14 }}>Your JobConnect Interviewer</strong>
                      <p style={{ color: '#a9bdca', lineHeight: 1.6 }}>Your interviewer will welcome you, ask role-based questions and guide you through the interview. Your answers record automatically; a short pause moves to the next question.</p>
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
