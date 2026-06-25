'use client';

export default function MicButton({ onHold, onRelease, isListening, disabled }) {
  const stop = (e) => e.preventDefault();

  return (
    <button
      onPointerDown={(e) => { stop(e); if (!disabled && e.button !== 2) onHold(e); }}
      onPointerUp={(e) => { stop(e); onRelease(); }}
      onPointerCancel={(e) => { stop(e); onRelease(); }}
      disabled={disabled}
      className={`flex items-center gap-2.5 px-6 py-3 rounded-xl font-semibold text-sm
        transition-all duration-150 select-none touch-none
        ${isListening
          ? 'bg-red-500 text-white scale-95 shadow-lg shadow-red-500/30'
          : disabled
            ? 'bg-white/5 text-white/20 cursor-not-allowed'
            : 'bg-white/10 hover:bg-white/15 active:scale-95 text-white border border-white/10'
        }`}
    >
      <span className="text-lg">{isListening ? '🔴' : '🎤'}</span>
      <span>{isListening ? 'Release to Submit' : 'Hold to Speak'}</span>
    </button>
  );
}
