'use client';

import { ROLES } from '@/lib/roles';

export default function LandingPage({ onStart }) {
  function handleRoleClick(role) {
    onStart(role);
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      {/* Hero */}
      <div className="max-w-5xl mx-auto px-4 pt-16 pb-10 text-center">
        <div className="inline-flex items-center gap-2 bg-white/5 border border-white/10 rounded-full px-4 py-1.5 mb-8 text-sm text-white/60">
          <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
          Voice-to-voice AI Interview Simulator
        </div>

        <h1 className="text-5xl md:text-6xl font-black mb-4 leading-tight">
          Practice like it&apos;s{' '}
          <span className="bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
            real.
          </span>
        </h1>
        <p className="text-white/40 text-xl mb-10 max-w-lg mx-auto leading-relaxed">
          Real-time voice interview with an AI hiring manager.
          Hold to speak, get instant feedback, and level up.
        </p>
      </div>

      {/* Role Grid */}
      <div className="max-w-5xl mx-auto px-4 pb-20">
        <p className="text-white/30 text-xs font-medium uppercase tracking-widest text-center mb-6">
          Choose your interview role
        </p>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {ROLES.map((role) => (
            <button
              key={role.id}
              onClick={() => handleRoleClick(role)}
              className={`text-left p-5 rounded-2xl border bg-white/[0.03] ${role.border}
                hover:bg-white/[0.07] hover:scale-[1.02] hover:shadow-lg ${role.glow}
                transition-all duration-200 group`}
            >
              <div className="text-3xl mb-3">{role.icon}</div>
              <div className={`text-sm font-bold bg-gradient-to-r ${role.color} bg-clip-text text-transparent mb-0.5`}>
                {role.title}
              </div>
              <div className="text-white/40 text-xs mb-2">{role.subtitle}</div>
              <div className="text-white/25 text-xs leading-relaxed">{role.focus}</div>
              <div className="mt-3 text-xs text-white/30 group-hover:text-white/50 transition-colors">
                Start interview →
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
