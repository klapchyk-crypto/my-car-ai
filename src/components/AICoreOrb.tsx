import React from 'react';

export type AICoreState = 'idle' | 'listening' | 'processing' | 'responding';

interface AICoreOrbProps {
  state?: AICoreState;
  size?: 'sm' | 'md' | 'lg';
  label?: string;
}

export const AICoreOrb: React.FC<AICoreOrbProps> = ({
  state = 'idle',
  size = 'md',
  label,
}) => {
  const dims =
    size === 'sm'
      ? 'w-20 h-20'
      : size === 'lg'
        ? 'w-44 h-44 sm:w-52 sm:h-52'
        : 'w-32 h-32';

  const coreGlow =
    state === 'listening'
      ? 'from-sky-400/55 via-blue-500/35 to-transparent'
      : state === 'processing'
        ? 'from-cyan-300/60 via-sky-500/40 to-transparent'
        : state === 'responding'
          ? 'from-slate-100/50 via-sky-400/40 to-transparent'
          : 'from-sky-400/35 via-blue-500/20 to-transparent';

  return (
    <div className="flex flex-col items-center justify-center select-none">
      <div className={`relative flex items-center justify-center ${dims}`}>
        {/* Ambient radial light field */}
        <div
          className={`absolute inset-0 rounded-full bg-radial ${coreGlow} blur-2xl transition-opacity duration-500 ${
            state === 'idle' ? 'opacity-65 animate-ai-breathe' : 'opacity-100'
          }`}
        />

        {/* Outer brushed titanium optical ring */}
        <div
          className={`absolute inset-1 rounded-full border border-white/15 ${
            state === 'processing'
              ? 'animate-ai-rotate [animation-duration:5s]'
              : 'animate-ai-rotate'
          }`}
          style={{
            background:
              'conic-gradient(from 0deg, rgba(248,250,252,0.45), rgba(56,189,248,0.12) 30%, rgba(255,255,255,0.03) 65%, rgba(59,130,246,0.45) 100%)',
            WebkitMask:
              'radial-gradient(farthest-side, transparent calc(100% - 1.5px), #000 calc(100% - 1px))',
            mask: 'radial-gradient(farthest-side, transparent calc(100% - 1.5px), #000 calc(100% - 1px))',
          }}
        />

        {/* Secondary counter-rotating refraction ring */}
        <div
          className="absolute inset-4 rounded-full border border-sky-200/20 animate-ai-rotate-reverse"
          style={{
            background:
              'conic-gradient(from 180deg, rgba(56,189,248,0.45), transparent 45%, rgba(226,232,240,0.35) 85%, transparent)',
            WebkitMask:
              'radial-gradient(farthest-side, transparent calc(100% - 1.5px), #000 calc(100% - 1px))',
            mask: 'radial-gradient(farthest-side, transparent calc(100% - 1.5px), #000 calc(100% - 1px))',
          }}
        />

        {/* Smoked Liquid Glass Core Sphere */}
        <div
          className={`relative z-10 flex items-center justify-center rounded-full backdrop-blur-2xl border border-white/25 transition-transform duration-300 ${
            size === 'sm' ? 'w-12 h-12' : size === 'lg' ? 'w-28 h-28 sm:w-32 sm:h-32' : 'w-20 h-20'
          } ${state === 'processing' ? 'scale-105' : 'scale-100'}`}
          style={{
            background:
              'radial-gradient(circle at 32% 28%, rgba(255,255,255,0.28) 0%, rgba(56,189,248,0.18) 38%, rgba(9,13,22,0.88) 85%)',
            boxShadow:
              'inset 0 1px 1px rgba(255,255,255,0.45), inset 0 -10px 24px rgba(59,130,246,0.28), 0 16px 36px -12px rgba(56,189,248,0.38)',
          }}
        >
          {state === 'listening' || state === 'responding' ? (
            <div className="flex items-center gap-1 h-7" aria-hidden="true">
              {[0, 1, 2, 3, 4].map((bar) => (
                <span
                  key={bar}
                  className="w-1 rounded-full bg-sky-200 animate-ai-wave"
                  style={{
                    height: bar === 2 ? '24px' : bar === 1 || bar === 3 ? '18px' : '11px',
                    animationDelay: `${bar * 120}ms`,
                  }}
                />
              ))}
            </div>
          ) : (
            <svg
              viewBox="0 0 36 36"
              className={size === 'sm' ? 'w-5 h-5' : size === 'lg' ? 'w-11 h-11' : 'w-8 h-8'}
              aria-hidden="true"
            >
              <path
                d="M8 23 L13 13 L18 19.5 L23 13 L28 23"
                fill="none"
                stroke="#F8FAFC"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="18" cy="9" r="2" fill="#38BDF8" />
            </svg>
          )}
        </div>
      </div>

      {label && (
        <span className="mt-3 text-xs font-medium tracking-wide text-slate-300">
          {label}
        </span>
      )}
    </div>
  );
};
