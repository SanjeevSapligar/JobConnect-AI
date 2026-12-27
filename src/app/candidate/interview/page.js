
'use client';

import { useEffect, useRef, useState } from 'react';

const questions = [
  'Please introduce yourself and describe your experience.',
  'Why are you interested in working in the BPO or customer service industry?',
  'How would you handle an angry or dissatisfied customer?',
  'Describe a situation where you solved a difficult problem.',
  'What are your strengths and areas you would like to improve?',
  'Why should a recruiter consider you for this role?'
];

export default function InterviewPage() {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);

  const [consent, setConsent] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [recording, setRecording] = useState(false);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [videos, setVideos] = useState({});
  const [error, setError] = useState('');
  const [finished, setFinished] = useState(false);
  const [starting, setStarting] = useState(false);
  const [welcome, setWelcome] = useState(true);
  const [aiSpeaking, setAiSpeaking] = useState(false);

  useEffect(() => {
    return () => {
      if (recorderRef.current?.state === 'recording') {
        recorderRef.current.stop();
      }
      streamRef.current?.getTracks().forEach(track => track.stop());
      Object.values(videos).forEach(item => {
        if (item?.url) URL.revokeObjectURL(item.url);
      });
    };
  }, []);

  function speakQuestion(index = questionIndex) {
    if (!('speechSynthesis' in window)) {
      setError('Spoken questions are not supported in this browser. Please use the latest Google Chrome.');
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(questions[index]);
    utterance.lang = 'en-IN';
    utterance.rate = 0.9;
    utterance.pitch = 1.15;
    const voices = window.speechSynthesis.getVoices();
    const femaleVoice = voices.find(voice => /en-IN/i.test(voice.lang) && /female|woman|heera|priya|neerja/i.test(voice.name))
      || voices.find(voice => /en-IN/i.test(voice.lang))
      || voices.find(voice => /^en/i.test(voice.lang) && /female|woman|zira|samantha|ava|jenny/i.test(voice.name));
    if (femaleVoice) utterance.voice = femaleVoice;
    utterance.onstart = () => { setError(''); setAiSpeaking(true); };
    utterance.onend = () => setAiSpeaking(false);
    utterance.onerror = () => { setAiSpeaking(false); setError('The question could not be played. Please press “Repeat Question”.'); };
    window.speechSynthesis.speak(utterance);
  }

  useEffect(() => {
    if (cameraReady && !finished) {
      speakQuestion(questionIndex);
    }
    return () => {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };
  }, [cameraReady, questionIndex, finished]);

  function startWelcome() {
    const welcomeMessage = 'Hello and welcome to JobConnect AI. Thank you for spending your valuable time with us and for participating in this interview. We appreciate your interest. All the very best for your AI interview. Let us begin.';
    setWelcome(false);
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(welcomeMessage);
      utterance.lang = 'en-IN';
      utterance.rate = 0.9;
      utterance.pitch = 1.15;
      const voices = window.speechSynthesis.getVoices();
      const femaleVoice = voices.find(voice => /en-IN/i.test(voice.lang) && /female|woman|heera|priya|neerja/i.test(voice.name))
        || voices.find(voice => /en-IN/i.test(voice.lang))
        || voices.find(voice => /^en/i.test(voice.lang) && /female|woman|zira|samantha|ava|jenny/i.test(voice.name));
      if (femaleVoice) utterance.voice = femaleVoice;
      utterance.onstart = () => setAiSpeaking(true);
      utterance.onend = () => setAiSpeaking(false);
      utterance.onerror = () => setAiSpeaking(false);
      window.speechSynthesis.speak(utterance);
    }
  }

  async function enableCamera() {
    setError('');
    setStarting(true);

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Camera access is not supported. Please use the latest Chrome browser and open this page using HTTPS.');
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: true
      });

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setCameraReady(true);
    } catch (err) {
      setError(
        err.name === 'NotAllowedError'
          ? 'Camera or microphone permission was denied. Allow both permissions for this JobConnect website and refresh the page.'
          : err.name === 'NotFoundError'
          ? 'No camera or microphone was detected. Connect a device and try again.'
          : err.message || 'Unable to start your camera. Please try again.'
      );
    } finally {
      setStarting(false);
    }
  }

  function startRecording() {
    setError('');

    if (!streamRef.current) {
      setError('Please enable your camera first.');
      return;
    }

    try {
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : 'video/webm';

      chunksRef.current = [];

      const recorder = new MediaRecorder(streamRef.current, { mimeType });
      recorderRef.current = recorder;

      recorder.ondataavailable = event => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const url = URL.createObjectURL(blob);

        setVideos(previous => {
          if (previous[questionIndex]?.url) {
            URL.revokeObjectURL(previous[questionIndex].url);
          }

          return {
            ...previous,
            [questionIndex]: { blob, url }
          };
        });

        setRecording(false);
      };

      recorder.start();
      setRecording(true);
    } catch (err) {
      setError('Recording could not start. Please check your browser permissions and try again.');
    }
  }

  function stopRecording() {
    if (recorderRef.current?.state === 'recording') {
      recorderRef.current.stop();
    }
  }

  function goNext() {
    if (recording) {
      setError('Please stop recording before moving to the next question.');
      return;
    }

    setError('');

    if (questionIndex < questions.length - 1) {
      setQuestionIndex(index => index + 1);
    } else if (Object.keys(videos).length === questions.length) {
      setFinished(true);
      streamRef.current?.getTracks().forEach(track => track.stop());
      streamRef.current = null;
      setCameraReady(false);
    } else {
      setError('Please record an answer for every question before submitting.');
    }
  }

  function goPrevious() {
    if (recording) {
      setError('Please stop recording before moving to another question.');
      return;
    }

    setError('');
    setQuestionIndex(index => Math.max(0, index - 1));
  }

  const recordedCount = Object.keys(videos).length;
  const currentVideo = videos[questionIndex];

  return (
    <main style={styles.page}>
      <style>{`
        @keyframes jobconnectLipTalk {
          0% { transform: scaleY(0.7); }
          100% { transform: scaleY(3.1); }
        }
      `}</style>
      <div style={styles.container}>
        <div style={styles.brand}>JOBCONNECT AI</div>
        <h1 style={styles.heading}>Video Interview Assessment</h1>
        <p style={styles.subtitle}>
          Answer each question on camera. Your video responses will help recruiters understand your communication and job readiness.
        </p>

        <section style={styles.card}>
          {finished ? (
            <>
              <h2>Assessment completed</h2>
              <p>You have recorded {recordedCount} of 6 answers.</p>
              <p>Your recordings remain in this browser session. They have not been uploaded to JobConnect.</p>
            </>
          ) : welcome ? (
            <div style={styles.welcomePanel}>
              <div style={styles.avatarLarge}>
                <FemaleInterviewer speaking={aiSpeaking} />
              </div>
              <p style={styles.welcomeEyebrow}>YOUR AI INTERVIEWER</p>
              <h2 style={styles.welcomeHeading}>Welcome to JobConnect AI!</h2>
              <p style={styles.welcomeText}>
                Thank you for spending your valuable time with us. We appreciate your interest in JobConnect AI.
                This is your opportunity to showcase your experience, expertise and customer-handling skills.
              </p>
              <p style={styles.welcomeWish}>All the very best for your AI interview!</p>
              <button style={styles.primaryButton} onClick={startWelcome}>
                Start Interview
              </button>
            </div>
          ) : (
            <>
              <div style={styles.progressRow}>
                <strong>Question {questionIndex + 1} of 6</strong>
                <strong>{recordedCount}/6 recorded</strong>
              </div>

              <div style={styles.progressTrack}>
                <div style={{
                  ...styles.progressFill,
                  width: `${((questionIndex + 1) / questions.length) * 100}%`
                }} />
              </div>

              <h2 style={styles.question}>Listen to the question</h2>
              {cameraReady && (
                <button
                  type="button"
                  style={styles.secondaryButton}
                  onClick={() => speakQuestion(questionIndex)}
                >
                  🔊 Repeat Question
                </button>
              )}

              {!consent ? (
                <div style={styles.consentBox}>
                  <h3>Before you begin</h3>
                  <p>
                    Your camera and microphone will be used to record your answers.
                    Recordings in this initial version remain in this browser session
                    and are not uploaded to JobConnect.
                  </p>
                  <label style={styles.consentLabel}>
                    <input
                      type="checkbox"
                      checked={consent}
                      onChange={event => setConsent(event.target.checked)}
                    />
                    I agree to use my camera and microphone for this interview recording.
                  </label>
                  <button
                    style={styles.primaryButton}
                    disabled={!consent}
                    onClick={enableCamera}
                  >
                    Continue to Camera
                  </button>
                </div>
              ) : (
                <>
                  <div style={styles.interviewGrid}>
                    <div style={styles.participantPanel}>
                      <div style={styles.panelLabel}>YOU · CANDIDATE</div>
                      <video
                        ref={videoRef}
                        autoPlay
                        muted
                        playsInline
                        style={styles.video}
                      />
                      <p style={styles.cameraStatus}>
                        {starting ? 'Starting camera...' : cameraReady ? 'Camera and microphone ready' : 'Camera preview'}
                      </p>
                    </div>
                    <div style={styles.interviewerPanel}>
                      <div style={styles.panelLabel}>JOBCONNECT AI · INTERVIEWER</div>
                      <div style={styles.avatarStage}>
                        <FemaleInterviewer speaking={aiSpeaking} />
                      </div>
                      <div style={styles.speakingIndicator}>
                        <span style={styles.statusDot} />
                        AI interviewer
                      </div>
                      <p style={styles.interviewerCaption}>Your professional AI interviewer will ask each question aloud.</p>
                    </div>
                  </div>

                  <p style={styles.cameraStatus}>
                    {starting
                      ? 'Starting camera...'
                      : cameraReady
                      ? 'Camera ready. Position yourself clearly in the frame.'
                      : 'Enable your camera to begin.'}
                  </p>

                  {error && <p style={styles.error}>{error}</p>}

                  {!cameraReady && (
                    <button
                      style={styles.primaryButton}
                      onClick={enableCamera}
                      disabled={starting}
                    >
                      {starting ? 'Please wait...' : 'Enable Camera'}
                    </button>
                  )}

                  {cameraReady && (
                    <div style={styles.controls}>
                      {!recording ? (
                        <button style={styles.recordButton} onClick={startRecording}>
                          {currentVideo ? 'Record Again' : 'Start Recording'}
                        </button>
                      ) : (
                        <button style={styles.stopButton} onClick={stopRecording}>
                          Stop Recording
                        </button>
                      )}
                    </div>
                  )}

                  {currentVideo && !recording && (
                    <div style={styles.playback}>
                      <h3>Recorded answer</h3>
                      <video
                        src={currentVideo.url}
                        controls
                        playsInline
                        style={styles.video}
                      />
                    </div>
                  )}

                  <div style={styles.navigation}>
                    <button
                      style={styles.secondaryButton}
                      onClick={goPrevious}
                      disabled={questionIndex === 0 || recording}
                    >
                      Previous
                    </button>
                    <button
                      style={styles.primaryButton}
                      onClick={goNext}
                      disabled={recording}
                    >
                      {questionIndex === 5 ? 'Finish Assessment' : 'Next Question →'}
                    </button>
                  </div>
                </>
              )}
            </>
          )}
        </section>

        <footer style={styles.footer}>
          JobConnect AI · Candidate-first recruitment · India
        </footer>
      </div>
    </main>
  );
}

function FemaleInterviewer({ speaking = false }) {
  return (
    <svg viewBox="0 0 320 360" role="img" aria-label="Professional female AI interviewer avatar" style={{width:'100%',height:'100%'}}>
      <defs>
        <linearGradient id="avatarBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1e5263" />
          <stop offset="100%" stopColor="#102b40" />
        </linearGradient>
        <linearGradient id="jacket" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#e8f0f3" />
          <stop offset="100%" stopColor="#a9c3cf" />
        </linearGradient>
      </defs>
      <rect width="320" height="360" rx="24" fill="url(#avatarBg)" />
      <circle cx="160" cy="128" r="88" fill="#d8a17f" opacity=".16" />
      <path d="M75 360c7-83 43-122 85-122s78 39 85 122" fill="#203c59" />
      <path d="M98 119c-7-62 24-96 65-96 52 0 76 41 60 112l-12 56c-9 37-31 57-52 57-30 0-55-31-60-68z" fill="#30202a" />
      <ellipse cx="160" cy="139" rx="58" ry="72" fill="#c98768" />
      <path d="M102 128c-5-56 20-91 62-91 44 0 68 31 58 89-11-24-24-38-47-43-24 19-44 26-73 25z" fill="#30202a" />
      <path d="M116 132c10-8 20-8 29-2M175 130c10-7 20-7 29 1" stroke="#4a2c2b" strokeWidth="5" strokeLinecap="round" fill="none" />
      <ellipse cx="132" cy="145" rx="5" ry="6" fill="#2c2930" />
      <ellipse cx="189" cy="145" rx="5" ry="6" fill="#2c2930" />
      <path d="M160 148l-5 22 10 2" stroke="#9b5f4d" strokeWidth="3" strokeLinecap="round" fill="none" />
      <ellipse cx="160" cy="188" rx="13" ry="3.5" fill="#813b43"
        style={{ transformOrigin: '160px 188px', animation: speaking ? 'jobconnectLipTalk 180ms ease-in-out infinite alternate' : 'none' }} />
      <path d="M99 360c8-65 28-97 61-97s54 32 61 97" fill="url(#jacket)" />
      <path d="M137 264l23 32 23-32-23-17z" fill="#ffffff" />
      <path d="M153 296h14l10 64h-34z" fill="#1eb3a2" />
      <circle cx="101" cy="151" r="7" fill="#d8b35d" />
      <circle cx="219" cy="151" r="7" fill="#d8b35d" />
      <path d="M105 108c-13 32-7 79 13 108M215 105c14 38 8 79-12 109" stroke="#30202a" strokeWidth="12" strokeLinecap="round" fill="none" />
    </svg>
  );
}

const styles = {
  page: {
    minHeight: '100vh',
    background: '#061720',
    color: '#f4f7fb',
    padding: '35px 20px',
    fontFamily: 'Arial, sans-serif'
  },
  container: {
    maxWidth: '1200px',
    margin: '0 auto'
  },
  brand: {
    color: '#55d6c2',
    letterSpacing: '6px',
    fontWeight: 'bold',
    marginBottom: '28px'
  },
  heading: {
    fontSize: '42px',
    marginBottom: '18px'
  },
  subtitle: {
    color: '#c1d0db',
    fontSize: '18px',
    lineHeight: 1.6,
    marginBottom: '38px'
  },
  welcomePanel: {
    textAlign: 'center',
    maxWidth: '680px',
    margin: '0 auto',
    padding: '12px 10px 24px'
  },
  avatarLarge: {
    width: '150px',
    height: '165px',
    margin: '0 auto 18px',
    overflow: 'hidden',
    borderRadius: '22px',
    border: '1px solid #3d6577'
  },
  welcomeEyebrow: {
    color: '#55d6c2',
    letterSpacing: '3px',
    fontSize: '12px',
    fontWeight: 'bold'
  },
  welcomeHeading: {
    fontSize: '32px',
    margin: '12px 0'
  },
  welcomeText: {
    color: '#c1d0db',
    fontSize: '17px',
    lineHeight: 1.7
  },
  welcomeWish: {
    color: '#55d6c2',
    fontSize: '20px',
    fontWeight: 'bold',
    margin: '24px 0'
  },
  interviewGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: '18px',
    marginTop: '24px'
  },
  participantPanel: {
    background: '#092332',
    border: '1px solid #345064',
    borderRadius: '16px',
    padding: '14px',
    minWidth: 0
  },
  interviewerPanel: {
    background: '#092332',
    border: '1px solid #345064',
    borderRadius: '16px',
    padding: '14px',
    minWidth: 0,
    textAlign: 'center'
  },
  panelLabel: {
    color: '#9fb7c5',
    fontSize: '12px',
    letterSpacing: '1.5px',
    fontWeight: 'bold',
    marginBottom: '12px'
  },
  avatarStage: {
    height: '300px',
    maxWidth: '100%',
    overflow: 'hidden',
    borderRadius: '12px',
    background: '#102b40'
  },
  speakingIndicator: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    gap: '8px',
    color: '#d8e7ed',
    marginTop: '14px',
    fontSize: '14px'
  },
  statusDot: {
    width: '9px',
    height: '9px',
    borderRadius: '50%',
    background: '#55d6c2',
    display: 'inline-block'
  },
  interviewerCaption: {
    color: '#9fb7c5',
    fontSize: '13px',
    lineHeight: 1.5
  },
  card: {
    background: '#132f43',
    border: '1px solid #29475b',
    borderRadius: '25px',
    padding: '38px',
    minHeight: '480px'
  },
  progressRow: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: '15px',
    fontSize: '18px'
  },
  progressTrack: {
    height: '11px',
    background: '#29475b',
    borderRadius: '20px',
    margin: '22px 0 35px',
    overflow: 'hidden'
  },
  progressFill: {
    height: '100%',
    background: '#55d6c2',
    borderRadius: '20px'
  },
  question: {
    fontSize: '30px',
    lineHeight: 1.35,
    marginBottom: '28px'
  },
  video: {
    display: 'block',
    width: '100%',
    maxWidth: '100%',
    maxHeight: '300px',
    minHeight: '220px',
    margin: '0 auto',
    background: '#02090d',
    borderRadius: '16px',
    objectFit: 'cover'
  },
  cameraStatus: {
    color: '#b8cbd8',
    margin: '18px 0'
  },
  consentBox: {
    background: '#092332',
    borderRadius: '16px',
    padding: '28px',
    lineHeight: 1.7
  },
  consentLabel: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: '12px',
    margin: '25px 0'
  },
  controls: {
    marginTop: '20px'
  },
  primaryButton: {
    background: '#1eb3a2',
    color: '#03171b',
    border: 'none',
    borderRadius: '12px',
    padding: '16px 25px',
    fontSize: '16px',
    fontWeight: 'bold',
    cursor: 'pointer'
  },
  recordButton: {
    background: '#d94b59',
    color: 'white',
    border: 'none',
    borderRadius: '12px',
    padding: '15px 25px',
    fontSize: '16px',
    fontWeight: 'bold',
    cursor: 'pointer'
  },
  stopButton: {
    background: '#e0a33a',
    color: '#17202a',
    border: 'none',
    borderRadius: '12px',
    padding: '15px 25px',
    fontSize: '16px',
    fontWeight: 'bold',
    cursor: 'pointer'
  },
  secondaryButton: {
    background: 'transparent',
    color: '#f4f7fb',
    border: '1px solid #55d6c2',
    borderRadius: '12px',
    padding: '15px 25px',
    fontSize: '16px',
    cursor: 'pointer'
  },
  navigation: {
    display: 'flex',
    justifyContent: 'space-between',
    gap: '15px',
    marginTop: '35px'
  },
  playback: {
    marginTop: '28px'
  },
  error: {
    color: '#ff9c9c',
    background: '#49252b',
    padding: '12px',
    borderRadius: '8px'
  },
  footer: {
    color: '#91a8b8',
    marginTop: '35px'
  }
};
