'use client';

export default function FeedbackScreen({ results, role, onRetry, onChangeRole }) {
  const good = results.filter((r) => r.verdict === 'good').length;
  const score = results.length > 0 ? Math.round((good / results.length) * 10) : 0;

  const scoreColor =
    score >= 8 ? 'text-green-400' : score >= 6 ? 'text-yellow-400' : 'text-red-400';

  const scoreBg =
    score >= 8
      ? 'from-green-500/10 to-transparent border-green-500/20'
      : score >= 6
        ? 'from-yellow-500/10 to-transparent border-yellow-500/20'
        : 'from-red-500/10 to-transparent border-red-500/20';

  const scoreLabel =
    score >= 8 ? 'Excellent' : score >= 6 ? 'Good' : score >= 4 ? 'Fair' : 'Needs Work';

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white py-12 px-4">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="text-center mb-10">
          <div className="text-5xl mb-4">🎯</div>
          <h1 className="text-3xl font-black mb-2">Interview Complete</h1>
          <p className="text-white/40">
            {role.icon} {role.title} — Performance Summary
          </p>
        </div>

        {/* Score Card */}
        <div className={`bg-gradient-to-br ${scoreBg} border rounded-2xl p-8 mb-6 text-center`}>
          <div className={`text-7xl font-black mb-1 ${scoreColor}`}>
            {score}
            <span className="text-4xl">/10</span>
          </div>
          <div className="text-white/50 text-base mb-4">{scoreLabel}</div>
          <div className="flex justify-center gap-6">
            <div className="text-center">
              <div className="text-2xl font-bold text-green-400">{good}</div>
              <div className="text-white/40 text-xs">Good Answers</div>
            </div>
            <div className="w-px bg-white/10" />
            <div className="text-center">
              <div className="text-2xl font-bold text-yellow-400">{results.length - good}</div>
              <div className="text-white/40 text-xs">Need Work</div>
            </div>
            <div className="w-px bg-white/10" />
            <div className="text-center">
              <div className="text-2xl font-bold text-white/70">{results.length}</div>
              <div className="text-white/40 text-xs">Total Asked</div>
            </div>
          </div>
        </div>

        {/* Breakdown */}
        {results.length > 0 && (
          <div className="mb-8 space-y-3">
            <h2 className="text-white/30 text-xs uppercase tracking-widest mb-4">
              Question Breakdown
            </h2>
            {results.map((r, i) => (
              <div
                key={i}
                className={`rounded-xl p-4 border ${
                  r.verdict === 'good'
                    ? 'bg-green-500/5 border-green-500/15'
                    : 'bg-yellow-500/5 border-yellow-500/15'
                }`}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`text-base flex-shrink-0 mt-0.5 font-bold ${
                      r.verdict === 'good' ? 'text-green-400' : 'text-yellow-400'
                    }`}
                  >
                    {r.verdict === 'good' ? '✓' : '△'}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-white/65 text-sm mb-1 font-medium">
                      Q{i + 1}: {r.question}
                    </p>
                    <p className="text-white/35 text-xs mb-2 truncate">
                      Your answer: &ldquo;{r.answer.slice(0, 100)}
                      {r.answer.length > 100 ? '…' : ''}&rdquo;
                    </p>
                    <p
                      className={`text-xs font-medium ${
                        r.verdict === 'good' ? 'text-green-400' : 'text-yellow-400'
                      }`}
                    >
                      {r.feedback}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Buttons */}
        <div className="flex gap-4">
          <button
            onClick={onRetry}
            className="flex-1 bg-white/8 hover:bg-white/12 border border-white/10
              text-white font-semibold py-3.5 rounded-xl transition-colors text-sm"
          >
            Try Again Same Role
          </button>
          <button
            onClick={onChangeRole}
            className="flex-1 bg-indigo-600 hover:bg-indigo-500
              text-white font-semibold py-3.5 rounded-xl transition-colors text-sm"
          >
            Pick Another Role
          </button>
        </div>
      </div>
    </div>
  );
}
