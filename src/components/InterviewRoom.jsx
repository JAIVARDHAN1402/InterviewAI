'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import SpeakingBars from './SpeakingBars';
import MicButton from './MicButton';
import TranscriptView from './TranscriptView';
import { TOTAL_QUESTIONS } from '@/lib/roles';

function parseJSON(raw) {
  if (!raw || typeof raw !== 'string') return null;

  // Strip markdown code fences if present
  let cleaned = raw.replace(/```(?:json)?\s*/gi, '').replace(/```\s*$/g, '').trim();

  // Try parsing the whole thing first
  try { return JSON.parse(cleaned); } catch { /* continue */ }

  // Try extracting the first {...} block
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (match) {
    try { return JSON.parse(match[0]); } catch { /* continue */ }
  }

  // Fallback: build a response object from the raw text
  return {
    verdict: 'good',
    feedback: cleaned.slice(0, 120),
    hint: '',
    next_question: '',
  };
}

function fmtTime(s) {
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export default function InterviewRoom({ role, onEnd, onComplete }) {
  const [transcript, setTranscript] = useState([]);
  const [isAISpeaking, setIsAISpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [status, setStatus] = useState('Starting your interview…');
  const [timer, setTimer] = useState(0);
  const [qNum, setQNum] = useState(0);
  const [sessionResults, setSessionResults] = useState([]);
  const [currentQ, setCurrentQ] = useState('');
  const [isStarted, setIsStarted] = useState(false);
  const [typedAnswer, setTypedAnswer] = useState('');
  const [speechSupported, setSpeechSupported] = useState(true);
  const [liveText, setLiveText] = useState('');

  // Refs to avoid stale closures in async callbacks
  const synthRef = useRef(null);
  const recognitionRef = useRef(null);
  const spokenRef = useRef('');
  const pressActiveRef = useRef(false);
  const resultsRef = useRef([]);
  const currentQRef = useRef('');
  const qNumRef = useRef(0);
  const isMounted = useRef(true);
  const speechSupportedRef = useRef(true);
  const processAnswerRef = useRef(null);

  // Sync refs with state
  useEffect(() => { resultsRef.current = sessionResults; }, [sessionResults]);
  useEffect(() => { currentQRef.current = currentQ; }, [currentQ]);
  useEffect(() => { qNumRef.current = qNum; }, [qNum]);

  // Timer
  useEffect(() => {
    const id = setInterval(() => setTimer((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    isMounted.current = true;
    synthRef.current = window.speechSynthesis;

    const SR = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    speechSupportedRef.current = Boolean(SR);

    if (!SR) {
      window.setTimeout(() => {
        if (isMounted.current) setSpeechSupported(false);
      }, 0);
    }

    return () => {
      isMounted.current = false;
synthRef.current?.cancel();
      recognitionRef.current?.abort();
    };
  }, []);

  const readyStatus = useCallback(() => {
    return speechSupportedRef.current ? 'Hold mic to answer' : 'Type your answer below';
  }, []);

  // ── Mic hold / release ─────────────────────────────────────────────────────
  const handleMicHold = useCallback(() => {
    if (isAISpeaking || isProcessing || !isStarted) return;

    const SR = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!SR) {
      speechSupportedRef.current = false;
      setSpeechSupported(false);
      return;
    }

    synthRef.current?.cancel();
    setIsAISpeaking(false);
    spokenRef.current = '';
    setLiveText('');
    pressActiveRef.current = true;

    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = 'en-US';

    rec.onresult = (e) => {
      let txt = '';
      for (let i = 0; i < e.results.length; i++) {
        txt += e.results[i][0].transcript + ' ';
      }
      spokenRef.current = txt.trim();
      setLiveText(txt.trim());
    };

    rec.onerror = (ev) => {
      if (!isMounted.current) return;
      if (ev.error === 'not-allowed') {
        pressActiveRef.current = false;
        speechSupportedRef.current = false;
        setSpeechSupported(false);
        setIsListening(false);
        setStatus('Mic blocked — allow mic in browser settings and refresh.');
      }
    };

    // Chrome auto-stops after silence — restart the same rec object while holding
    rec.onend = () => {
      if (pressActiveRef.current) {
        try { rec.start(); } catch { /* ignore */ }
      }
    };

    recognitionRef.current = rec;
    try {
      rec.start();
      setIsListening(true);
      setStatus('Listening… release to submit');
    } catch {
      pressActiveRef.current = false;
      setStatus('Mic error — try again.');
    }
  }, [isAISpeaking, isProcessing, isStarted]);

  // ── Gemini API call ────────────────────────────────────────────────────────
  const callGemini = useCallback(async (messages, systemPrompt) => {
    const res = await fetch('/api/gemini', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages, systemPrompt }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error ?? `API error ${res.status}`);
    return data.text;
  }, []);

  // ── TTS speak ──────────────────────────────────────────────────────────────
  const speak = useCallback((text, onDone) => {
    const synth = synthRef.current;
    if (!synth) return onDone?.();

    synth.cancel();
    const utt = new SpeechSynthesisUtterance(text);
    utt.rate = 0.92;
    utt.pitch = 1.0;

    const voices = synth.getVoices();
    const pick =
      voices.find((v) => v.name.includes('Google') && v.lang === 'en-US') ||
      voices.find((v) => v.lang === 'en-US') ||
      voices[0];
    if (pick) utt.voice = pick;

    utt.onstart = () => { if (isMounted.current) setIsAISpeaking(true); };
    utt.onend = () => { if (isMounted.current) { setIsAISpeaking(false); onDone?.(); } };
    utt.onerror = () => { if (isMounted.current) { setIsAISpeaking(false); onDone?.(); } };

    synth.speak(utt);
  }, []);

  // ── Add transcript message ─────────────────────────────────────────────────
  const addMsg = useCallback((role, text, type = 'normal') => {
    setTranscript((t) => [...t, { id: Date.now() + Math.random(), role, text, type }]);
  }, []);

  // ── Process user answer ────────────────────────────────────────────────────
  const processAnswer = useCallback(async (answerText) => {
    if (!answerText.trim()) {
      speak("I didn't catch that. Please try again.", () => {
        if (isMounted.current) setStatus(readyStatus());
      });
      return;
    }

    addMsg('user', answerText);
    setIsProcessing(true);
    setStatus('Evaluating your answer…');

    const q = currentQRef.current;
    const qN = qNumRef.current;

    const systemPrompt = `You are a hiring manager interviewing for ${role.title}. Evaluate for fresher/junior level.
RESPOND WITH ONLY THIS JSON AND NOTHING ELSE — no markdown, no explanation, no code fences:
{"verdict":"good","feedback":"brief sentence","hint":"hint if needs_improvement else empty","next_question":"next question if good else empty"}
verdict must be "good" or "needs_improvement". feedback under 25 words. hint under 15 words.`;

    try {
      const raw = await callGemini(
        [{ role: 'user', content: `Question: ${q}\nAnswer: ${answerText}\nEvaluate.` }],
        systemPrompt
      );

      const parsed = parseJSON(raw);
      const { verdict, feedback, hint, next_question } = parsed;
      const isGood = verdict === 'good';

      const newResult = { question: q, answer: answerText, verdict, feedback };
      const newResults = [...resultsRef.current, newResult];
      setSessionResults(newResults);
      setIsProcessing(false);

      if (isGood) {
        addMsg('ai', feedback, 'feedback');

        if (qN >= TOTAL_QUESTIONS) {
          setStatus('Interview complete!');
          speak(
            `${feedback} That completes our interview! Preparing your results now.`,
            () => { if (isMounted.current) onComplete(newResults); }
          );
        } else {
          const nq = next_question || `Tell me about a challenging ${role.title} problem you solved.`;
          setCurrentQ(nq);
          setQNum(qN + 1);
          addMsg('ai', nq, 'question');
          setStatus('AI is speaking…');
          speak(`${feedback} Next question: ${nq}`, () => {
            if (isMounted.current) setStatus(readyStatus());
          });
        }
      } else {
        const h = hint || 'Think about the core concepts and be more specific.';
        addMsg('ai', h, 'hint');
        setStatus('AI is speaking…');
        speak(`${feedback} Hint: ${h}. Please try again.`, () => {
          if (isMounted.current) setStatus(readyStatus());
        });
      }
    } catch (err) {
      setIsProcessing(false);
      addMsg('ai', `Error: ${err.message}`, 'error');
      setStatus('API error — check your key and try again.');
    }
  }, [role, callGemini, speak, addMsg, onComplete, readyStatus]);

  processAnswerRef.current = processAnswer;

  // ── Start interview on mount (guarded — runs exactly once) ─────────────────
  const startedOnce = useRef(false);
  useEffect(() => {
    if (startedOnce.current) return;
    startedOnce.current = true;

    async function start() {
      try {
        setStatus('Preparing your interview…');
        const raw = await callGemini(
          [{ role: 'user', content: `Start a ${role.title} interview. Give the first question.` }],
          `You are a professional hiring manager starting a voice interview for ${role.title}.
Return ONLY this JSON:
{ "question": "your opening interview question here" }
Make it a good opening question. Keep it under 30 words.`
        );

        const parsed = parseJSON(raw);
        const q = parsed?.question ?? `Tell me about yourself and why you want the ${role.title} role.`;

        setCurrentQ(q);
        setQNum(1);
        addMsg('ai', q, 'question');
        setStatus('AI is speaking…');
        setIsStarted(true);

        // Small delay so voices can finish loading
        await new Promise((r) => setTimeout(r, 350));
        speak(q, () => {
          if (isMounted.current) setStatus(readyStatus());
        });
      } catch (err) {
        setStatus(`Error: ${err.message}`);
        addMsg('ai', `Failed to start: ${err.message}`, 'error');
      }
    }
    start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleMicRelease = useCallback(() => {
    if (!pressActiveRef.current) return;
    pressActiveRef.current = false;
    setIsListening(false);

    try {
      recognitionRef.current?.stop();
      recognitionRef.current = null;
    } catch { /* already stopped */ }

    setTimeout(() => {
      const text = spokenRef.current.trim();
      if (text) {
        processAnswerRef.current?.(text);
      } else if (isMounted.current) {
        setStatus("Didn't catch that. Hold the mic and speak clearly.");
      }
    }, 300);
  }, []);

  function handleTypedSubmit(e) {
    e.preventDefault();
    if (isAISpeaking || isProcessing || !isStarted) return;

    const answer = typedAnswer.trim();
    if (!answer) {
      setStatus('Type an answer before submitting.');
      return;
    }

    setTypedAnswer('');
    processAnswer(answer);
  }

  // ── End interview ──────────────────────────────────────────────────────────
  function handleEnd() {
    synthRef.current?.cancel();
    recognitionRef.current?.abort();
    onEnd();
  }

  // ── Progress bar color per slot ───────────────────────────────────────────
  function barColor(i) {
    if (i < sessionResults.length) {
      return sessionResults[i]?.verdict === 'good' ? 'bg-green-400' : 'bg-yellow-400';
    }
    if (i === qNum - 1) return 'bg-indigo-400 animate-pulse';
    return 'bg-white/10';
  }

  // ─────────────────────────────────────────────────────────────────────────
  const controlsDisabled = isAISpeaking || isProcessing || !isStarted;

  return (
    <div className="h-screen bg-[#111118] text-white flex flex-col overflow-hidden">
      {/* Top Bar */}
      <div className="flex items-center justify-between px-5 py-3 bg-black/30 border-b border-white/5 flex-shrink-0">
        <div className="flex items-center gap-3">
          <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
          <span className="font-semibold text-sm">InterviewAI</span>
          <span className="bg-white/8 border border-white/10 text-white/50 text-xs px-2.5 py-1 rounded-full">
            {role.icon} {role.title}
          </span>
        </div>
        <div className="flex items-center gap-4">
          <span className="font-mono text-white/40 text-sm">⏱ {fmtTime(timer)}</span>
          <button
            onClick={handleEnd}
            className="bg-red-500/10 hover:bg-red-500/25 border border-red-500/20
              text-red-400 text-xs px-3 py-1.5 rounded-lg transition-colors"
          >
            End Session
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 min-h-0">
        {/* Sidebar — avatars + progress */}
        <div className="w-60 flex-shrink-0 flex flex-col bg-black/20 border-r border-white/5">
          {/* AI Avatar */}
          <div className="flex flex-col items-center py-7 px-4">
            <div
              className={`relative w-20 h-20 rounded-2xl bg-gradient-to-br from-indigo-600 to-purple-700
                flex items-center justify-center text-3xl transition-all duration-300
                ${isAISpeaking ? 'ai-speaking scale-105' : ''}`}
            >
              🤖
              {isAISpeaking && (
                <div className="absolute -bottom-5 left-1/2 -translate-x-1/2">
                  <SpeakingBars color="bg-indigo-400" />
                </div>
              )}
            </div>
            <p className="text-white/80 text-sm font-semibold mt-6">AI Interviewer</p>
            <p className={`text-xs mt-1 transition-colors ${isAISpeaking ? 'text-indigo-400' : 'text-white/25'}`}>
              {isAISpeaking ? '● Speaking' : '○ Waiting'}
            </p>
          </div>

          <div className="border-t border-white/5 mx-4" />

          {/* Candidate Avatar */}
          <div className="flex flex-col items-center py-7 px-4">
            <div
              className={`relative w-20 h-20 rounded-2xl bg-gradient-to-br from-slate-700 to-slate-800
                flex items-center justify-center text-3xl transition-all duration-300
                ${isListening ? 'ring-2 ring-red-400 ring-offset-2 ring-offset-[#111118]' : ''}`}
            >
              👤
              {isListening && (
                <div className="absolute -bottom-5 left-1/2 -translate-x-1/2">
                  <SpeakingBars color="bg-red-400" />
                </div>
              )}
            </div>
            <p className="text-white/80 text-sm font-semibold mt-6">You</p>
            <p className={`text-xs mt-1 transition-colors ${isListening ? 'text-red-400' : 'text-white/25'}`}>
              {isListening ? '● Recording' : '○ Hold to speak'}
            </p>
          </div>

          {/* Progress */}
          <div className="mt-auto p-4 border-t border-white/5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-white/30 text-xs">Question</span>
              <span className="text-white/50 text-xs font-mono">{qNum}/{TOTAL_QUESTIONS}</span>
            </div>
            <div className="flex gap-1">
              {Array.from({ length: TOTAL_QUESTIONS }).map((_, i) => (
                <div key={i} className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${barColor(i)}`} />
              ))}
            </div>
          </div>
        </div>

        {/* Main — transcript + controls */}
        <div className="flex-1 flex flex-col min-h-0">
          {/* Transcript header */}
          <div className="px-5 py-2.5 border-b border-white/5 flex items-center gap-3 flex-shrink-0">
            <span className="text-white/25 text-xs uppercase tracking-widest">Live Transcript</span>
            {isProcessing && (
              <div className="flex items-center gap-1.5 text-indigo-400 text-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" />
                Evaluating…
              </div>
            )}
          </div>

          <TranscriptView messages={transcript} />

          {/* Controls bar */}
          <div className="border-t border-white/5 bg-black/20 px-5 py-4 flex-shrink-0">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span
                  className={`w-2 h-2 rounded-full flex-shrink-0 ${
                    isListening  ? 'bg-red-400 animate-pulse'     :
                    isAISpeaking ? 'bg-indigo-400 animate-pulse'  :
                    isProcessing ? 'bg-yellow-400 animate-pulse'  :
                                   'bg-white/15'
                  }`}
                />
                <span className="text-white/40 text-sm truncate max-w-xs">{status}</span>
              </div>
              {/* Live speech debug — shows what mic is hearing */}
              {isListening && (
                <div className="w-full max-w-xl mb-2 px-4 py-3 rounded-xl bg-yellow-500/10 border border-yellow-500/30 text-yellow-200 text-sm min-h-[48px]">
                  <span className="text-yellow-500/60 text-xs font-mono mr-2">🎙 LIVE:</span>
                  {liveText || <span className="text-white/30 italic">listening...</span>}
                </div>
              )}
              {speechSupported ? (
                <MicButton
                  onHold={(e) => {
                    if (e?.currentTarget?.setPointerCapture && typeof e.pointerId === 'number') {
                      try {
                        e.currentTarget.setPointerCapture(e.pointerId);
                      } catch {
                        // ignore capture failures and continue
                      }
                    }
                    handleMicHold();
                  }}
                  onRelease={handleMicRelease}
                  isListening={isListening}
                  disabled={controlsDisabled}
                />
              ) : (
                <form onSubmit={handleTypedSubmit} className="flex flex-1 max-w-xl items-center gap-2">
                  <input
                    value={typedAnswer}
                    onChange={(e) => setTypedAnswer(e.target.value)}
                    disabled={controlsDisabled}
                    placeholder="Type your answer..."
                    className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/8 px-3 py-2.5
                      text-sm text-white placeholder:text-white/25 outline-none transition-colors
                      focus:border-indigo-400/60 disabled:cursor-not-allowed disabled:opacity-50"
                  />
                  <button
                    type="submit"
                    disabled={controlsDisabled}
                    className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white
                      transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed
                      disabled:bg-white/5 disabled:text-white/25"
                  >
                    Submit
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
