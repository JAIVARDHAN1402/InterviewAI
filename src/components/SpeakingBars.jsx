'use client';

export default function SpeakingBars({ color = 'bg-indigo-400' }) {
  return (
    <div className="flex items-end gap-0.5 h-5">
      {[0.4, 0.1, 0.2, 0.15, 0.05].map((delay, i) => (
        <div
          key={i}
          className={`w-1 rounded-full ${color}`}
          style={{
            height: '20px',
            animation: `speaking-pulse 0.7s ease-in-out infinite`,
            animationDelay: `${delay}s`,
          }}
        />
      ))}
    </div>
  );
}
