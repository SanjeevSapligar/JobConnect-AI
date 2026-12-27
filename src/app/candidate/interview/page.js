
'use client';

import { useState } from 'react';

const questions = [
  'Please introduce yourself and describe your experience.',
  'Why do you want to work in the BPO or customer service industry?',
  'How would you handle an angry or dissatisfied customer?',
  'How would you handle a customer whose problem you cannot immediately solve?',
  'Are you comfortable working rotational shifts and meeting performance targets?',
  'What are your strengths, and why should an employer select you?'
];

export default function CandidateInterview() {
  const [answers, setAnswers] = useState(Array(questions.length).fill(''));
  const [current, setCurrent] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [listening, setListening] = useState(false);

  function updateAnswer(value) {
    setAnswers(old => old.map((a, i) => i === current ? value : a));
  }

  function startVoice() {
    const SpeechRecognition =
      typeof window !== 'undefined' &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);

    if (!SpeechRecognition) {
      alert('Voice typing is not supported in this browser. Please type your answer.');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-IN';
    recognition.interimResults = false;
    recognition.onstart = () => setListening(true);
    recognition.onend = () => setListening(false);
    recognition.onerror = () => setListening(false);

    recognition.onresult = event => {
      const spoken = event.results[0][0].transcript;
      updateAnswer(answers[current] ? answers[current] + ' ' + spoken : spoken);
    };

    recognition.start();
  }

  const answered = answers.filter(a => a.trim().length > 0).length;

  function finishInterview() {
    if (answered !== questions.length) {
      alert('Please answer all six questions before submitting.');
      return;
    }
    setCompleted(true);
  }

  const score = Math.round(
    answers.reduce((total, answer) =>
      total + Math.min(answer.trim().split(/\s+/).length / 30, 1), 0
    ) / questions.length * 100
  );

  return (
    <main style={{
      minHeight: '100vh',
      background: '#061522',
      color: '#eef7ff',
      padding: '40px 6%',
      fontFamily: 'Arial, sans-serif'
    }}>
      <a href="/candidate/dashboard" style={{ color: '#55d6c2' }}>
        ← Back to Candidate Dashboard
      </a>

      <div style={{ maxWidth: 850, margin: '45px auto' }}>
        <p style={{ color: '#55d6c2', letterSpacing: 3 }}>
          JOBCONNECT AI
        </p>

        <h1>AI Interview Assessment</h1>
        <p style={{ color: '#b7c9d9' }}>
          Demonstrate your communication skills and professional readiness.
        </p>

        {!completed ? (
          <section style={{
            background: '#11283a',
            border: '1px solid #29465a',
            borderRadius: 18,
            padding: 30,
            marginTop: 30
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <strong>Question {current + 1} of {questions.length}</strong>
              <span>{answered}/{questions.length} answered</span>
            </div>

            <div style={{
              height: 7,
              background: '#29465a',
              borderRadius: 10,
              margin: '18px 0 30px'
            }}>
              <div style={{
                height: 7,
                width: `${((current + 1) / questions.length) * 100}%`,
                background: '#55d6c2',
                borderRadius: 10
              }} />
            </div>

            <h2 style={{ lineHeight: 1.5 }}>
              {questions[current]}
            </h2>

            <p style={{ color: '#b7c9d9' }}>
              Type your answer or use voice typing.
            </p>

            <textarea
              value={answers[current]}
              onChange={e => updateAnswer(e.target.value)}
              placeholder="Write your answer here..."
              rows={7}
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: 16,
                borderRadius: 10,
                background: '#071b2a',
                color: 'white',
                border: '1px solid #426078',
                fontSize: 16,
                resize: 'vertical'
              }}
            />

            <button onClick={startVoice} style={{
              marginTop: 15,
              padding: '12px 18px',
              borderRadius: 8,
              border: '1px solid #55d6c2',
              background: '#123e42',
              color: 'white',
              cursor: 'pointer'
            }}>
              {listening ? 'Listening...' : '🎙 Use Microphone'}
            </button>

            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: 12,
              marginTop: 30
            }}>
              <button
                disabled={current === 0}
                onClick={() => setCurrent(c => c - 1)}
                style={buttonStyle}
              >
                Previous
              </button>

              {current < questions.length - 1 ? (
                <button
                  onClick={() => setCurrent(c => c + 1)}
                  style={primaryStyle}
                >
                  Next Question →
                </button>
              ) : (
                <button onClick={finishInterview} style={primaryStyle}>
                  Submit Interview
                </button>
              )}
            </div>
          </section>
        ) : (
          <section style={{
            background: '#11283a',
            borderRadius: 18,
            padding: 30,
            marginTop: 30
          }}>
            <h2>Interview Completed</h2>
            <h1 style={{ color: '#55d6c2', fontSize: 48 }}>
              {score}%
            </h1>
            <p>Answer completeness indicator</p>
            <p>
              Your responses have been completed. This is a preliminary
              completeness measure, not an AI-generated hiring score.
            </p>
            <p>Answered questions: {answered} / {questions.length}</p>
            <a href="/candidate/dashboard" style={{ color: '#55d6c2' }}>
              Return to Dashboard
            </a>
          </section>
        )}
      </div>
    </main>
  );
}

const buttonStyle = {
  padding: '13px 20px',
  borderRadius: 8,
  border: '1px solid #426078',
  background: '#0a1e2c',
  color: 'white',
  cursor: 'pointer'
};

const primaryStyle = {
  ...buttonStyle,
  background: '#1b9e91',
  border: 'none',
  fontWeight: 'bold'
};
