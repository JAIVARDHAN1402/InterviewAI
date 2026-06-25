'use client';

import { useEffect, useRef } from 'react';

const TYPE_STYLES = {
  question: 'bg-indigo-500/10 border border-indigo-500/20',
  feedback: 'bg-green-500/10 border border-green-500/20',
  hint:     'bg-yellow-500/10 border border-yellow-500/20',
  error:    'bg-red-500/10 border border-red-500/20',
  normal:   'bg-white/5 border border-white/5',
};

const TYPE_LABEL_COLOR = {
  question: 'text-indigo-400',
  feedback: 'text-green-400',
  hint:     'text-yellow-400',
  error:    'text-red-400',
};

const TYPE_LABEL_TEXT = {
  question: '🎯 Question',
  feedback: '✓ Feedback',
  hint:     '💡 Hint',
  error:    '⚠ Error',
};

export default function TranscriptView({ messages }) {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  return (
    <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3 min-h-0">
      {messages.length === 0 && (
        <div className="flex items-center justify-center h-full text-white/15 text-sm">
          Waiting for the interview to begin…
        </div>
      )}

      {messages.map((msg) => (
        <div
          key={msg.id}
          className={`flex gap-2.5 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
        >
          <div
            className={`w-7 h-7 rounded-full flex items-center justify-center text-sm
              flex-shrink-0 mt-0.5
              ${msg.role === 'ai' ? 'bg-indigo-600/50' : 'bg-slate-700/50'}`}
          >
            {msg.role === 'ai' ? '🤖' : '👤'}
          </div>

          <div
            className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed
              ${msg.role === 'ai' ? 'rounded-tl-sm' : 'rounded-tr-sm'}
              ${TYPE_STYLES[msg.type] ?? TYPE_STYLES.normal}`}
          >
            {TYPE_LABEL_TEXT[msg.type] && (
              <span className={`text-xs font-medium block mb-1 ${TYPE_LABEL_COLOR[msg.type]}`}>
                {TYPE_LABEL_TEXT[msg.type]}
              </span>
            )}
            <span className="text-white/85">{msg.text}</span>
          </div>
        </div>
      ))}

      <div ref={bottomRef} />
    </div>
  );
}
