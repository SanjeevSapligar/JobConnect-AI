
'use client';

import { useEffect, useRef, useState } from 'react';

const questions = [
  'Please introduce yourself and describe your experience.',
  'Why do you want to work in the BPO or customer service industry?',
  'How would you handle an angry or dissatisfied customer?',
  'How would you handle a customer whose problem you cannot immediately solve?',
  'Are you comfortable working rotational shifts and meeting performance targets?',
  'What are your strengths, and why should an employer select you?'
];

export default function CandidateInterview() {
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

  useEffect(() => {
    return () => {
      if (recorderRef.current?.state === 'recording') {
        recorderRef.current.stop();
      }
      streamRef.current?.getTracks().forEach(track => track.stop());
    };
  }, []);

  async function enableCamera() {
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: true
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraReady(true);
    } catch (err) {
      setError('Camera or microphone access was denied. Please allow access in your browser settings and try again.');
    }
  }

  function startRecording() {
    if (!streamRef.current) return;

    setError('');
    chunksRef.current = [];

    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
      ? 'video/webm;codecs=vp8,opus'
      : 'video/webm';

    try {
      const recorder = new MediaRecorder(streamRef.current, { mimeType });
      recorderRef.current = recorder;

      recorder.ondataavailable = event => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType });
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
      };

      recorder.start();
      setRecording(true);
    } catch (err) {
      setError('Recording could not start in this browser. Please try Chrome or Edge.');
    }
  }

  function stopRecording() {
    if (recorderRef.current?.state === 'recording') {
      recorderRef.current.stop();
      setRecording(false);
    }
  }

  function retakeAnswer() {
    setVideos(previous => {
      if (previous[questionIndex]?.url) {
        URL.revokeObjectURL(previous[questionIndex].url);
      }
      const updated = { ...previous };
      delete updated[questionIndex];
      return updated;
    });
  }

  function nextQuestion() {
    if (questionIndex < questions.length - 1) {
      setQuestionIndex(index => index + 1);
    } else {
      setFinished(true);
    }
  }

  function previousQuestion() {
    if (questionIndex > 0) {
      setQuestionIndex(index => index - 1);
    }
  }

  const answeredCount = Object.keys(videos).length;
  const currentVideo = videos[questionIndex];

  const styles = {
    page: { minHeight: '100vh', background: '#061722', color: '#f2f7fb', padding: '35px 18px', fontFamily: 'Arial, sans-serif' },
    container: { maxWidth: 950, margin: 'auto' },
    card: { background: '#132b3d', border: '1px solid #29465a', borderRadius: 20, padding: 28, marginTop: 25 },
    button: { padding: '13px 22px', borderRadius: 9, border: '1px solid #52d5c2', background: '#123f43', color: 'white', fontWeight: 'bold', cursor: 'pointer', margin: '6px' },
    primary: { padding: '14px 25px', borderRadius: 9, border: 0, background: '#20ad9c', color: '#061722', fontWeight: 'bold', cursor: 'pointer', margin: '6px' },
    video: { width: '100%', maxHeight: 440, background: '#020b11', borderRadius: 14, objectFit: 'cover' }
  };

  return (
    <main style={styles.page}>
      <div style={styles.container}>
        <p style={{ color: '#58d9c4', letterSpacing: 4, fontWeight: 'bold' }}>JOBCONNECT AI</p>
        <h1 style={{ fontSize: 34 }}>Video Interview Assessment</h1>
        <p style={{ color: '#b8cbd8', lineHeight: 1.6 }}>
          Answer each question on camera. Your video responses will help recruiters understand your communication and job readiness.
        </p>

        <section style={styles.card}>
          {!finished ? (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                <strong>Question {questionIndex + 1} of 6</strong>
                <strong>{answeredCount}/6 recorded</strong>
              </div>

              <div style={{ background: '#29465a', height: 8, borderRadius: 10, margin: '18px 0' }}>
                <div style={{ background: '#52d5c2', height: 8, borderRadius: 10, width: `${((questionIndex + 1) / 6) * 100}%` }} />
              </div>

              <h2 style={{ fontSize: 25, lineHeight: 1.4 }}>{questions[questionIndex]}</h2>

              {!consent ? (
                <div style={{ marginTop: 25, padding: 20, background: '#0a2030', borderRadius: 12 }}>
                  <h3>Before you begin</h3>
                  <p style={{ color: '#b8cbd8', lineHeight: 1.6 }}>
                    Your camera and microphone will be used to record your answers. Recordings in this initial version remain in this browser session and are not yet uploaded to JobConnect.
                  </p>
                  <label style={{ display: 'flex', gap: 12, alignItems: 'flex-start', lineHeight: 1.5 }}>
                    <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />
                    I agree to use my camera and microphone for this interview recording.
                  </label>
                  <button style={styles.primary} disabled={!consent} onClick={enableCamera}>
                    Continue to Camera
                  </button>
                </div>
              ) : (
                <>
                  <div style={{ marginTop: 22 }}>
                    <video
                      ref={videoRef}
                      autoPlay
                      muted
                      playsInline
                      style={styles.video}
                    />
                    <p style={{ color: '#a9bdca', fontSize: 14 }}>
                      {cameraReady ? 'Camera ready. Position yourself clearly in the frame.' : 'Enable your camera to begin.'}
                    </p>
                  </div>

                  {currentVideo && (
                    <div style={{ marginTop: 20 }}>
                      <h3 style={{ color: '#58d9c4' }}>Recorded answer</h3>
                      <video src={currentVideo.url} controls playsInline style={styles.video} />
                      <button style={styles.button} onClick={retakeAnswer}>Retake Answer</button>
                    </div>
                  )}

                  {cameraReady && !currentVideo && (
                    <div style={{ marginTop: 18 }}>
                      {!recording ? (
                        <button style={styles.primary} onClick={startRecording}>
                          ● Start Video Recording
                        </button>
                      ) : (
                        <button style={{ ...styles.primary, background: '#d84a4a', color: 'white' }} onClick={stopRecording}>
                          ■ Stop Recording
                        </button>
                      )}
                      <p style={{ color: '#a9bdca', fontSize: 14 }}>
                        {recording ? 'Recording in progress. Speak clearly and look towards the camera.' : 'Press Start when you are ready to answer.'}
                      </p>
                    </div>
                  )}
                </>
              )}

              {error && <p style={{ color: '#ff9b9b' }}>{error}</p>}

              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', marginTop: 30 }}>
                <button style={styles.button} disabled={questionIndex === 0 || recording} onClick={previousQuestion}>
                  Previous
                </button>
                <button
                  style={styles.primary}
                  disabled={!currentVideo || recording}
                  onClick={nextQuestion}
                >
                  {questionIndex === 5 ? 'Review Interview' : 'Next Question →'}
                </button>
              </div>
            </>
          ) : (
            <>
              <h2 style={{ color: '#58d9c4' }}>Interview Review</h2>
              <p>You have recorded {answeredCount} of 6 answers.</p>
              {questions.map((question, index) => (
                <div key={index} style={{ padding: 15, margin: '12px 0', background: '#0a2030', borderRadius: 10 }}>
                  <strong>Question {index + 1}: {question}</strong>
                  {videos[index] ? (
                    <video src={videos[index].url} controls playsInline style={{ ...styles.video, marginTop: 12 }} />
                  ) : (
                    <p style={{ color: '#ffbf80' }}>Not recorded</p>
                  )}
                </div>
              ))}
              <p style={{ color: '#ffcf8a' }}>
                Your recordings are currently stored only in this browser session. Secure upload and final submission will be enabled in the next development stage.
              </p>
              <button style={styles.button} onClick={() => { setFinished(false); setQuestionIndex(0); }}>
                Back to Interview
              </button>
            </>
          )}
        </section>

        <p style={{ color: '#829baa', fontSize: 13, marginTop: 25 }}>
          JobConnect AI · Candidate-first recruitment · India
        </p>
      </div>
    </main>
  );
}
