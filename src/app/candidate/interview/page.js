'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const db = supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;
const LIMIT_SECONDS = 15 * 60;

const questionSets = {
  advisor: [
    'Tell me about yourself. You can include your background, education and work experience.',
    'A customer is upset because their issue has not been resolved. How would you handle the conversation?',
    'What questions would you ask to understand a customer\'s actual need before offering a solution?',
    'Tell us about a time you handled a difficult customer or solved a service problem.',
    'How do you make sure you give accurate information while keeping the conversation clear and professional?',
    'Why are you a good fit for this Advisor role, and what would you like to learn next?',
    'Please answer this question in English: describe your strengths and explain how you would communicate with a customer.'
  ],
  sales: [
    'Tell me about yourself. You can include your background, education and work experience.',
    'How would you build rapport with a customer who is not initially interested?',
    'A prospect says the product is too expensive. How would you respond?',
    'How do you identify customer needs before recommending a product or service?',
    'Tell us about a target or goal you worked towards and how you approached it.',
    'How would you follow up with a lead without making the customer feel pressured?',
    'Please answer this question in English: explain how you would convince a hesitant customer about a suitable product.'
  ],
  collections: [
    'Tell me about yourself. You can include your background, education and work experience.',
    'How would you speak with a customer who cannot pay the full amount today?',
    'A customer becomes angry during a payment reminder. How would you manage the call?',
    'How do you balance recovery targets with respectful and compliant customer treatment?',
    'What steps would you take to verify the account and understand the reason for non-payment?',
    'Describe how you would plan follow-ups and maintain accurate call notes.',
    'Please answer this question in English: explain how you would discuss a pending payment professionally.'
  ],
  leadership: [
    'Tell me about yourself. You can include your background, education and work experience.',
    'How would you support an advisor whose performance has declined for two consecutive weeks?',
    'How do you balance customer experience, productivity and compliance targets?',
    'Describe a process improvement you introduced or would like to introduce.',
    'How would you handle a disagreement between two team members?',
    'What would your first 30 days in this role focus on?',
    'Please answer this question in English: describe your leadership approach and how you communicate expectations.'
  ],
  quality: [
    'Tell me about yourself. You can include your background, education and work experience.',
    'How would you conduct a fair and evidence-based call audit?',
    'An advisor disagrees with your audit finding. How would you handle the calibration?',
    'How would you identify the root cause behind repeated fatal errors?',
    'How would you convert quality observations into an effective coaching plan?',
    'Which metrics would you use to measure sustainable improvement?',
    'Please answer this question in English: explain how you would give constructive feedback to an advisor.'
  ],
  general: [
    'Tell me about yourself. You can include your background, education and work experience.',
    'What interests you about this role and this industry?',
    'Tell us about a challenging situation and how you handled it.',
    'How do you organise your work when you have multiple priorities?',
    'What are your strongest work-related skills, and what are you working to improve?',
    'Why should an employer consider you for this opportunity?',
    'Please answer this question in English: introduce your strengths and explain why you are suitable for this role.'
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


const translatedQuestionSets = {
  advisor: {
    hindi: [
      'कृपया अपना परिचय दें और ग्राहक से सीधे जुड़कर काम करने का अपना अनुभव बताएं।',
      'यदि कोई ग्राहक अपनी समस्या हल न होने के कारण नाराज़ है, तो आप उससे बातचीत कैसे संभालेंगे?',
      'समाधान बताने से पहले ग्राहक की वास्तविक ज़रूरत समझने के लिए आप कौन-से सवाल पूछेंगे?',
      'किसी मुश्किल ग्राहक को संभालने या सेवा संबंधी समस्या हल करने का अपना अनुभव बताएं।',
      'बातचीत को स्पष्ट और पेशेवर रखते हुए सही जानकारी देना आप कैसे सुनिश्चित करेंगे?',
      'आप इस एडवाइज़र भूमिका के लिए उपयुक्त क्यों हैं और आगे क्या सीखना चाहेंगे?'
    ],
    hinglish: [
      'Please apna introduction dijiye aur customers ke saath kaam karne ka experience batayiye.',
      'Agar customer issue resolve na hone ki wajah se upset hai, toh aap conversation kaise handle karenge?',
      'Solution suggest karne se pehle customer ki actual need samajhne ke liye aap kya questions poochhenge?',
      'Kisi difficult customer ko handle karne ya service problem solve karne ka example dijiye.',
      'Conversation ko clear aur professional rakhte hue accurate information kaise denge?',
      'Aap Advisor role ke liye suitable kyun hain aur aage kya seekhna chahenge?'
    ]
  },
  sales: {
    hindi: [
      'कृपया अपना परिचय दें और सेल्स या लीड जनरेशन का अपना अनुभव बताएं।',
      'शुरुआत में रुचि न दिखाने वाले ग्राहक के साथ आप अच्छा संबंध कैसे बनाएंगे?',
      'यदि कोई संभावित ग्राहक कहता है कि उत्पाद बहुत महंगा है, तो आप क्या जवाब देंगे?',
      'उत्पाद या सेवा सुझाने से पहले ग्राहक की ज़रूरत कैसे पहचानेंगे?',
      'किसी लक्ष्य को हासिल करने के अपने अनुभव और अपनाए गए तरीके के बारे में बताएं।',
      'ग्राहक पर दबाव डाले बिना आप लीड का फॉलो-अप कैसे करेंगे?'
    ],
    hinglish: [
      'Please apna introduction dijiye aur sales ya lead generation ka experience batayiye.',
      'Jo customer shuru mein interested nahi hai, uske saath rapport kaise build karenge?',
      'Agar prospect kahe ki product bahut expensive hai, toh aap kya jawab denge?',
      'Product ya service recommend karne se pehle customer ki need kaise identify karenge?',
      'Kisi target ko achieve karne ka experience aur apna approach batayiye.',
      'Customer par pressure dale bina lead ka follow-up kaise karenge?'
    ]
  },
  collections: {
    hindi: [
      'कृपया अपना परिचय दें और कलेक्शन या पेमेंट फॉलो-अप का अनुभव बताएं।',
      'यदि ग्राहक आज पूरी राशि का भुगतान नहीं कर सकता, तो आप उससे कैसे बात करेंगे?',
      'पेमेंट रिमाइंडर के दौरान ग्राहक नाराज़ हो जाए, तो आप कॉल कैसे संभालेंगे?',
      'रिकवरी लक्ष्य और ग्राहक के सम्मानजनक एवं नियमों के अनुरूप व्यवहार में संतुलन कैसे रखेंगे?',
      'भुगतान न होने का कारण समझने और खाते की पुष्टि करने के लिए आप क्या कदम उठाएंगे?',
      'फॉलो-अप की योजना और कॉल नोट्स को सही रखने का तरीका बताएं।'
    ],
    hinglish: [
      'Please apna introduction dijiye aur collections ya payment follow-up ka experience batayiye.',
      'Agar customer aaj full payment nahi kar sakta, toh aap usse kaise baat karenge?',
      'Payment reminder ke dauran customer gussa ho jaye, toh call kaise handle karenge?',
      'Recovery targets aur customer ke saath respectful, compliant behaviour mein balance kaise rakhenge?',
      'Payment pending hone ka reason samajhne aur account verify karne ke liye kya steps lenge?',
      'Follow-ups plan karne aur accurate call notes maintain karne ka tareeka batayiye.'
    ]
  },
  leadership: {
    hindi: [
      'कृपया अपना परिचय दें और टीम या ऑपरेशंस लीडरशिप का अनुभव बताएं।',
      'लगातार दो सप्ताह से कम प्रदर्शन कर रहे एडवाइज़र की मदद कैसे करेंगे?',
      'कस्टमर एक्सपीरियंस, उत्पादकता और अनुपालन के लक्ष्यों में संतुलन कैसे बनाएंगे?',
      'प्रक्रिया में किए गए किसी सुधार या प्रस्तावित सुधार के बारे में बताएं।',
      'टीम के दो सदस्यों के बीच मतभेद हो तो आप कैसे संभालेंगे?',
      'इस भूमिका में आपके पहले 30 दिनों की प्राथमिकताएं क्या होंगी?'
    ],
    hinglish: [
      'Please apna introduction dijiye aur team ya operations leadership ka experience batayiye.',
      'Agar kisi advisor ki performance lagatar do weeks se down hai, toh aap usse kaise support karenge?',
      'Customer experience, productivity aur compliance targets mein balance kaise rakhenge?',
      'Kisi process improvement ke baare mein batayiye jo aapne kiya ya karna chahenge.',
      'Team ke do members ke beech disagreement ho toh aap kaise handle karenge?',
      'Is role mein aapke first 30 days ke key focus areas kya honge?'
    ]
  },
  quality: {
    hindi: [
      'कृपया अपना परिचय दें और क्वालिटी, ट्रेनिंग या प्रोसेस का अनुभव बताएं।',
      'आप निष्पक्ष और प्रमाण-आधारित कॉल ऑडिट कैसे करेंगे?',
      'यदि कोई एडवाइज़र आपके ऑडिट निष्कर्ष से सहमत नहीं है, तो कैलिब्रेशन कैसे करेंगे?',
      'बार-बार होने वाली गंभीर गलतियों का मूल कारण कैसे पहचानेंगे?',
      'क्वालिटी ऑब्जर्वेशन को प्रभावी कोचिंग प्लान में कैसे बदलेंगे?',
      'लगातार सुधार मापने के लिए आप किन मेट्रिक्स का उपयोग करेंगे?'
    ],
    hinglish: [
      'Please apna introduction dijiye aur quality, training ya process ka experience batayiye.',
      'Aap fair aur evidence-based call audit kaise conduct karenge?',
      'Agar advisor audit finding se agree nahi karta, toh calibration kaise handle karenge?',
      'Repeated fatal errors ka root cause kaise identify karenge?',
      'Quality observations ko effective coaching plan mein kaise convert karenge?',
      'Sustainable improvement measure karne ke liye kaunse metrics use karenge?'
    ]
  },
  general: {
    hindi: [
      'कृपया अपना परिचय दें और अपने काम से जुड़ा अनुभव बताएं।',
      'इस भूमिका और इस उद्योग में आपकी रुचि क्यों है?',
      'किसी चुनौतीपूर्ण स्थिति और उसे संभालने के तरीके के बारे में बताएं।',
      'जब आपके पास कई प्राथमिकताएं हों, तो आप अपना काम कैसे व्यवस्थित करते हैं?',
      'आपकी काम से जुड़ी सबसे मजबूत क्षमताएं क्या हैं और आप किसमें सुधार कर रहे हैं?',
      'किसी नियोक्ता को इस अवसर के लिए आपको क्यों चुनना चाहिए?'
    ],
    hinglish: [
      'Please apna introduction dijiye aur apna relevant work experience batayiye.',
      'Is role aur industry mein aapki interest kyun hai?',
      'Kisi challenging situation aur usse handle karne ka example dijiye.',
      'Jab multiple priorities hoti hain, toh aap apna work kaise organise karte hain?',
      'Aapki strongest work-related skills kya hain aur kis area mein improvement kar rahe hain?',
      'Employer ko is opportunity ke liye aapko consider kyun karna chahiye?'
    ]
  }
};

function getQuestionCategory(role = '', expertise = '') {
  const value = (role + ' ' + expertise).toLowerCase();
  if (/sales|lead generation/.test(value)) return 'sales';
  if (/collection/.test(value)) return 'collections';
  if (/quality|trainer/.test(value)) return 'quality';
  if (/team leader|supervisor|manager|head|assistant manager/.test(value)) return 'leadership';
  if (/advisor|customer service|customer experience/.test(value)) return 'advisor';
  return 'general';
}

function getLocalizedQuestions(role, expertise, language) {
  // The interviewer always speaks English. Candidate response language is
  // detected separately and stored for recruiter review.
  const category = getQuestionCategory(role, expertise);
  return questionSets[category];
}

function detectResponseLanguage(transcript = '') {
  const text = transcript.toLowerCase();
  if (!text.trim()) return 'unknown';
  const devanagari = (text.match(/[\u0900-\u097f]/g) || []).length;
  const latin = (text.match(/[a-z]/g) || []).length;
  const mixedWords = (text.match(/\b(mera|meri|mujhe|aap|hum|hain|hai|nahi|nahin|kyunki|kaise|karna|karenge|batayiye|samajh|achha|theek|bahut|aur|lekin|toh|agar|kya)\b/g) || []).length;
  if (devanagari > 0 && latin > 0) return 'hinglish';
  if (devanagari > latin * 0.35) return 'hindi';
  if (mixedWords >= 2) return 'hinglish';
  return latin > 0 ? 'english' : 'unknown';
}

function formatTime(total) {
  const minutes = Math.floor(total / 60).toString().padStart(2, '0');
  const seconds = (total % 60).toString().padStart(2, '0');
  return minutes + ':' + seconds;
}

function isQuestionRepeatRequest(transcript = '') {
  const text = transcript.toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (!text) return false;
  const requests = [
    /\b(can you|could you|would you|please) (repeat|say|tell) (that|it|the question|the last question)?\b/,
    /\b(repeat|say) (that|it|the question|the last question) (again|once more)?\b/,
    /\b(come again|say that again|one more time|once again|repeat the question)\b/,
    /\b(i didnt understand|i did not understand|i dont understand|i do not understand|i couldnt understand|i could not understand)\b/,
    /\b(i didnt catch|i did not catch|i couldnt catch|i could not catch|i missed that|i missed the question)\b/,
    /\b(not clear|not sure what you mean|what do you mean|can you explain|please explain|clarify the question)\b/,
    /\b(pardon me|pardon|what was that|could you clarify|please clarify)\b/,
    /\b(ek baar phir|ek bar phir|dobara bol|phir se bol|question repeat|sawal repeat|sawaal repeat)\b/,
    /\b(samajh nahi aaya|samajh nahin aaya|mujhe samajh nahi|clear nahi hua|clear nahin hua)\b/,
    /\b(kya aap repeat|please dobara|ek baar aur|phir se bata)\b/,
    /\b(repeat kar|repeat kijiye|repeat kariye|samjha sakte)\b/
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
  const readyRecognitionRef = useRef(null);
  const readyAcceptedRef = useRef(false);
  const repeatRequestedRef = useRef(false);
  const transcriptsRef = useRef({});
  const detectedLanguageRef = useRef('english');
  const englishSampleRef = useRef('');

  const [candidate, setCandidate] = useState({ role: '', expertise: '' });
  const [interviewLanguage, setInterviewLanguage] = useState('english');
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [consent, setConsent] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [recording, setRecording] = useState(false);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [videos, setVideos] = useState({});
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [started, setStarted] = useState(false);
  const [questionPromptVisible, setQuestionPromptVisible] = useState(false);
  const [confirmationPending, setConfirmationPending] = useState(false);
  const [remaining, setRemaining] = useState(LIMIT_SECONDS);
  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [aiSpeaking, setAiSpeaking] = useState(false);
  const [voiceLabel, setVoiceLabel] = useState('Female voice not checked yet');
  const [sessionId, setSessionId] = useState('');

  const questions = useMemo(() => getLocalizedQuestions(candidate.role, candidate.expertise, interviewLanguage), [candidate, interviewLanguage]);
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
        const finish = () => {
          if (settled) return;
          settled = true;
          window.speechSynthesis.removeEventListener('voiceschanged', finish);
          resolve();
        };
        window.speechSynthesis.addEventListener('voiceschanged', finish);
        window.setTimeout(finish, 3500);
      });
      voices = window.speechSynthesis.getVoices();
    }

    // Browser voice inventories differ by device. Prefer an Indian-English
    // female voice, then another recognisable English female voice. If the
    // device does not expose gender metadata or a female voice, use an
    // English voice rather than preventing the candidate from completing.
    const englishVoices = voices.filter(voice => /^en(-|_)/i.test(voice.lang || ''));
    const femaleNames = /female|woman|zira|samantha|karen|susan|hazel|sonia|natasha|aria|jenny|neerja|heera|swara|raveena|veena|kalpana|lekha|priya|aarti/i;
    const indianEnglish = englishVoices.filter(voice => /^en[-_]IN$/i.test(voice.lang || ''));
    const femaleIndian = indianEnglish.find(voice => femaleNames.test(voice.name));
    const femaleEnglish = englishVoices.find(voice => femaleNames.test(voice.name));
    const selected = femaleIndian || femaleEnglish || indianEnglish[0] || englishVoices[0] || voices[0] || null;
    return { selected, femaleMatched: Boolean(femaleIndian || femaleEnglish) };
  }

  async function speakText(text, done) {
    if (!('speechSynthesis' in window)) { setError('This browser does not support voice playback. Please use Google Chrome.'); return; }
    window.speechSynthesis.cancel();
    const voiceCheck = await getFemaleEnglishVoice();
    const femaleVoice = voiceCheck?.selected;
    if (!femaleVoice) {
      setVoiceLabel('Voice unavailable');
      setError('This device has not provided a speech voice yet. Please enable text-to-speech in your phone settings, then try again.');
      return;
    }
    setVoiceLabel(voiceCheck.femaleMatched ? (femaleVoice.name + ' · ' + femaleVoice.lang) : ('Device English voice · ' + femaleVoice.lang));
    if (!voiceCheck.femaleMatched) {
      setNotice('A clearly identified female English voice is not available on this device. Using its available English voice so the interview can continue.');
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = femaleVoice.lang || 'en-IN';
    utterance.voice = femaleVoice;
    utterance.rate = 0.94;
    utterance.pitch = 1.0;
    utterance.onstart = () => setAiSpeaking(true);
    utterance.onend = () => { setAiSpeaking(false); if (done) done(); };
    utterance.onerror = () => { setAiSpeaking(false); setError('The selected female voice could not play. Check Windows and Chrome voice settings.'); };
    window.speechSynthesis.speak(utterance);
  }

  async function speakQuestion(index = questionIndex) {
    setQuestionPromptVisible(true);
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
      if (stopReasonRef.current === 'no-response') {
        stopReasonRef.current = 'answer';
        chunksRef.current = [];
        setRecording(false);
        setNotice('No response detected. The interviewer is repeating the question.');
        speakText('There is no response from you. Please answer the question.', () =>
          speakText(questions[index], () => window.setTimeout(() => {
            if (autoModeRef.current && remaining > 0) startRecording(index, true);
          }, 500))
        );
        return;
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
            const detected = detectedLanguageRef.current;
            // Use Roman-script Hinglish for Hindi-preferring candidates so the clearer English voice can pronounce prompts more consistently.
            const nextLanguage = detected === 'hindi' || detected === 'hinglish' ? 'hinglish' : 'english';
            setInterviewLanguage(nextLanguage);
            const nextQuestions = getLocalizedQuestions(candidate.role, candidate.expertise, nextLanguage);
            setQuestionIndex(next);
            setQuestionPromptVisible(true);
            speakText('Thank you. Next question.', () => speakText(nextQuestions[next], () => setTimeout(() => startRecording(next, true), 500)));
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
          answerRecognition.lang = 'hi-IN';
          answerRecognition.continuous = true;
          answerRecognition.interimResults = true;
          answerRecognition.onresult = event => {
            if (repeatRequestedRef.current || recorderRef.current !== recorder || recorder.state !== 'recording') return;
            let heard = '';
            for (let i = event.resultIndex; i < event.results.length; i++) {
              heard += event.results[i][0].transcript + ' ';
            }
            const finalText = Array.from(event.results).filter(result => result.isFinal).map(result => result[0].transcript).join(' ').trim();
            if (finalText) {
              transcriptsRef.current[index] = (transcriptsRef.current[index] || '') + ' ' + finalText;
              const detected = detectResponseLanguage(transcriptsRef.current[index]);
              if (index < questions.length - 1 && detected !== 'unknown') detectedLanguageRef.current = detected;
              if (index === questions.length - 1) englishSampleRef.current = transcriptsRef.current[index];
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
      const answerWaitStartedAt = Date.now();
      let noResponsePrompted = false;
      const checkSilence = () => {
        if (recorderRef.current !== recorder || recorder.state !== 'recording') return;
        analyser.getByteTimeDomainData(samples);
        let energy = 0;
        for (let i = 0; i < samples.length; i++) { const v = (samples[i] - 128) / 128; energy += v * v; }
        const rms = Math.sqrt(energy / samples.length);
        const now = Date.now();
        if (rms > 0.025) { voiceAt = voiceAt || now; quietAt = 0; }
        else if (voiceAt) { quietAt = quietAt || now; if (now - quietAt > 2500 && now - voiceAt > 1800) { recorder.stop(); return; } }
        else if (!noResponsePrompted && now - answerWaitStartedAt > 8000) {
          noResponsePrompted = true;
          stopReasonRef.current = 'no-response';
          recorder.stop();
          return;
        }
        silenceFrameRef.current = requestAnimationFrame(checkSilence);
      };
      silenceFrameRef.current = requestAnimationFrame(checkSilence);
    }
  }

  function confirmInterviewReady() {
    if (readyAcceptedRef.current) return;
    readyAcceptedRef.current = true;
    setConfirmationPending(false);
    try { readyRecognitionRef.current?.stop(); } catch {}
    setNotice('Confirmation received. Starting your interview…');
    speakText('Great. Let us begin.', () => {
      setQuestionPromptVisible(true);
      speakText(questions[0], () => window.setTimeout(() => startRecording(0, true), 500));
    });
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
    transcriptsRef.current = {};
    englishSampleRef.current = '';
    detectedLanguageRef.current = 'english';
    setInterviewLanguage('english');
    setVideos({});
    setQuestionIndex(0);
    setQuestionPromptVisible(false);
    setStarted(true);

    const expertiseLabel = (candidate.expertise || candidate.role || 'your selected').trim();
    const candidateName = (candidate.name || '').trim();
    const personalGreeting = candidateName ? candidateName + ', welcome to JobConnect AI. ' : 'Welcome to JobConnect AI. ';
    const briefing = personalGreeting + 'I am your virtual interviewer. Based on your selected expertise in ' + expertiseLabel + ', I will ask role-related questions. Please answer all questions in English. Explain your thoughts clearly and confidently, using complete answers wherever possible. We will assess your English communication, including fluency, vocabulary, clarity and your ability to maintain English while explaining your ideas. Please answer in English throughout the interview. Are you ready to begin? Please say yes.';

    const recognition = new Recognition();
    recognition.lang = 'en-IN';
    recognition.continuous = true;
    recognition.interimResults = true;
    let accepted = false;
    readyAcceptedRef.current = false;
    setConfirmationPending(false);
    let promptDone = false;
    let fatalError = false;
    let heardAnySpeech = false;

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
      if (!promptDone || accepted || readyAcceptedRef.current) return;
      heardAnySpeech = true;
      // Read the complete current recognition buffer: Chrome may revise an interim
      // result, and Hindi recognition often writes spoken "yes" as "यस".
      const confirmation = Array.from(event.results)
        .map(result => result[0]?.transcript || '')
        .join(' ')
        .trim()
        .toLowerCase();
      const affirmative = /\b(yes|yeah|yep|ready|sure|okay|ok|haan|han|ha|ji|hmm+|hm+|mm+|uh huh|uh-huh|yup|i am ready|let's start|lets start|go ahead)\b/i.test(confirmation)
        || /हाँ|हां|हा|जी|हम्म|हूँ|हूं|यस|येस|हां जी|हाँ जी/.test(confirmation);
      if (affirmative) {
        accepted = true;
        autoModeRef.current = true;
        confirmInterviewReady();
      }
    };

    readyRecognitionRef.current = recognition;
    recognition.onstart = () => setNotice('Listening for your confirmation. Please say “Yes” or tap “I am ready” below.');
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
        if (!heardAnySpeech) {
          setNotice('No response detected. The interviewer will repeat the prompt.');
          speakText('There is no response from you. Please answer yes when you are ready.', () => {
            window.setTimeout(listenForConfirmation, 500);
          });
        } else {
          window.setTimeout(listenForConfirmation, 600);
        }
        heardAnySpeech = false;
      }
    };

    // Keep a manual confirmation path visible even if mobile speech recognition
    // does not return a transcript or the speech callback is delayed.
    setConfirmationPending(true);
    setNotice('The interviewer is asking if you are ready. Say “Yes” or tap “I am ready — start interview”.');
    // Let the interviewer finish speaking before opening speech recognition.
    // This prevents the microphone from hearing the interviewer's own prompt
    // and avoids Chrome timing out while the prompt is playing.
    speakText(briefing, () => {
      promptDone = true;
      setConfirmationPending(true);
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
        paths.push({ question_number: Number(index) + 1, question: questions[Number(index)], path, transcript: transcriptsRef.current[index] || '' });
      }
      const elapsed = LIMIT_SECONDS - remaining;
      const { error: insertError } = await db.from('interview_sessions').insert({
        id, candidate_id: user.id, preferred_role: candidate.role || null,
        expertise: candidate.expertise || null, interview_language: detectedLanguageRef.current, duration_seconds: elapsed,
        language_assessment: { primary_language: detectedLanguageRef.current, english_sample_transcript: englishSampleRef.current, assessment_status: 'PENDING_RECRUITER_REVIEW', english_proficiency: 'PENDING_EVIDENCE_REVIEW', proficiency_scale: ['GOOD', 'AVERAGE', 'POOR'], language_switching_observation: 'PENDING_TRANSCRIPT_REVIEW', assessment_guidance: 'Assess English fluency, vocabulary, clarity and ability to sustain English. Note independent switches to Hindi or Hinglish. Do not penalise accent or minor grammar errors. Recruiter review required; no automatic rejection.' },
        recording_paths: paths, status: 'SUBMITTED', evaluation_status: 'PENDING'
      });
      if (insertError) throw insertError;
      setSessionId(id);
      setSubmitted(true);
      setNotice('Your video interview has been submitted successfully. Your recording and available speech transcript are stored privately. Recruiter evaluation is pending.');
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
        .jc-interviewer-icon{width:76px;height:76px;border-radius:50%;display:grid;place-items:center;background:#1b9e91;color:white;font-size:34px;position:relative;transition:transform .2s ease}
        .jc-interviewer-icon.is-speaking{animation:jc-speaker-pulse .85s ease-in-out infinite}
        .jc-interviewer-icon.is-speaking:before,.jc-interviewer-icon.is-speaking:after{content:"";position:absolute;inset:-9px;border:2px solid #55d6c2;border-radius:50%;animation:jc-sound-ring 1.5s ease-out infinite}
        .jc-interviewer-icon.is-speaking:after{animation-delay:.75s}
        .jc-sound-wave{height:30px;display:flex;align-items:center;justify-content:center;gap:4px;margin-top:2px}
        .jc-sound-wave span{display:block;width:4px;height:7px;border-radius:5px;background:#55d6c2;opacity:.45}
        .jc-sound-wave.is-speaking span{opacity:1;animation:jc-wave .7s ease-in-out infinite}
        .jc-sound-wave.is-speaking span:nth-child(2){animation-delay:.1s}
        .jc-sound-wave.is-speaking span:nth-child(3){animation-delay:.2s}
        .jc-sound-wave.is-speaking span:nth-child(4){animation-delay:.3s}
        .jc-sound-wave.is-speaking span:nth-child(5){animation-delay:.4s}
        .jc-sound-wave.is-speaking span:nth-child(6){animation-delay:.3s}
        .jc-sound-wave.is-speaking span:nth-child(7){animation-delay:.2s}
        @keyframes jc-speaker-pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.09)}}
        @keyframes jc-sound-ring{0%{transform:scale(.85);opacity:.7}100%{transform:scale(1.55);opacity:0}}
        @keyframes jc-wave{0%,100%{height:6px}50%{height:26px}}
        @media(prefers-reduced-motion:reduce){.jc-interviewer-icon.is-speaking,.jc-interviewer-icon.is-speaking:before,.jc-interviewer-icon.is-speaking:after,.jc-sound-wave.is-speaking span{animation:none}}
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
                  <p style={{ color: '#a9bdca', fontSize: 13, lineHeight: 1.5 }}>Please answer all interview questions in English. Your English fluency, vocabulary, clarity and consistency will be assessed. The interview also records whether you independently switch to Hindi or Hinglish while answering. Please do not use translation tools or read prepared answers.</p>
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
                  {questionPromptVisible && <h2 style={{ fontSize: 23, lineHeight: 1.5 }}>{questions[questionIndex]}</h2>}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 16 }}>
                    <div style={{ background: '#071522', borderRadius: 12, padding: 12 }}>
                      <p style={{ color: '#a9bdca', fontSize: 12, fontWeight: 700 }}>YOUR CAMERA</p>
                      <div style={{ position: 'relative', width: '100%', minHeight: 230, borderRadius: 10, overflow: 'hidden', background: '#000' }}>
                        <video ref={videoRef} autoPlay muted playsInline style={{ display: 'block', width: '100%', height: '100%', minHeight: 230, maxHeight: 360, objectFit: 'cover', background: '#000', borderRadius: 10 }} />
                        {!started && !confirmationPending && <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', padding: 14, background: 'linear-gradient(transparent 48%, rgba(0,0,0,.68))', zIndex: 3 }}>
                          <button onClick={startHandsFreeInterview} disabled={!cameraReady || remaining === 0} style={{ ...button, width: '100%', minHeight: 54, background: '#1b9e91', color: 'white', fontWeight: 800, boxShadow: '0 6px 24px rgba(0,0,0,.35)', opacity: cameraReady && remaining > 0 ? 1 : .5 }}>🎙 Start hands-free interview</button>
                        </div>}
                        {confirmationPending && <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', padding: 14, background: 'linear-gradient(transparent 48%, rgba(0,0,0,.68))', zIndex: 3 }}>
                          <button onClick={confirmInterviewReady} style={{ ...button, width: '100%', minHeight: 54, background: '#1b9e91', color: 'white', fontWeight: 800, boxShadow: '0 6px 24px rgba(0,0,0,.35)' }}>I am ready — start interview</button>
                        </div>}
                      </div>
                      <p style={{ color: cameraReady ? '#55d6c2' : '#a9bdca', fontSize: 13 }}>{cameraReady ? 'Camera and microphone ready' : 'Camera not connected'}</p>
                    </div>
                    <div style={{ ...panel, background: '#0b2030', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center' }}>
                      <div className="jc-interviewer-placeholder" aria-label="AI Interviewer">
                        <div className={`jc-interviewer-icon${aiSpeaking ? " is-speaking" : ""}`} aria-hidden="true">🎙</div>
                        <div className={`jc-sound-wave${aiSpeaking ? " is-speaking" : ""}`} aria-label={aiSpeaking ? "Interviewer voice activity" : "Interviewer idle"}>{Array.from({ length: 7 }, (_, i) => <span key={i} />)}</div>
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
