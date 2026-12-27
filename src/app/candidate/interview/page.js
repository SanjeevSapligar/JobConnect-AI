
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
    utterance.pitch = 1;
    utterance.onstart = () => setError('');
    utterance.onerror = () => setError('The question could not be played. Please press “Repeat Question”.');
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
                  <video
                    ref={videoRef}
                    autoPlay
                    muted
                    playsInline
                    style={styles.video}
                  />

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
    maxWidth: '900px',
    maxHeight: '360px',
    minHeight: '220px',
    margin: '18px auto',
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
