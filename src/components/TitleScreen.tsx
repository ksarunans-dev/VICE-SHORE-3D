import React from 'react';
import { Play } from 'lucide-react';
import { PWAInstallButton } from './PWAControls';

interface TitleScreenProps {
  onStart: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({ onStart }) => {
  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-6 md:p-12">
      {/* Upper-left calm sky negative space lockup */}
      <div className="pointer-events-auto max-w-xl">
        <div className="inline-block rounded-2xl bg-[#0b1824]/82 px-7 py-6 text-white shadow-2xl border border-white/15">
          {/* Bespoke Inline SVG Title Lockup */}
          <svg
            viewBox="0 0 460 108"
            className="w-full max-w-[380px] h-auto mb-3"
            role="img"
            aria-label="Vice Shore Open World"
          >
            <defs>
              <linearGradient id="viceSunGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#ffe599" />
                <stop offset="55%" stopColor="#ff9f68" />
                <stop offset="100%" stopColor="#ff5e78" />
              </linearGradient>
              <linearGradient id="viceAquaGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#35e0d4" />
                <stop offset="100%" stopColor="#72f3ea" />
              </linearGradient>
            </defs>
            <circle cx="42" cy="48" r="28" fill="url(#viceSunGrad)" />
            <rect x="12" y="54" width="60" height="3.5" fill="#0b1824" opacity="0.55" />
            <rect x="14" y="62" width="56" height="4" fill="#0b1824" opacity="0.65" />
            <path
              d="M41 74 Q43 52 46 36 M46 36 Q34 31 24 38 M46 36 Q58 28 67 36 M46 36 Q38 23 29 22 M46 36 Q55 21 63 23"
              stroke="#0b1824"
              strokeWidth="2.8"
              strokeLinecap="round"
              fill="none"
            />
            <text
              x="88"
              y="55"
              fill="#ffffff"
              fontFamily="'Barlow Condensed', sans-serif"
              fontWeight="800"
              fontStyle="italic"
              fontSize="46"
              letterSpacing="1.5"
            >
              VICE SHORE
            </text>
            <text
              x="90"
              y="88"
              fill="url(#viceAquaGrad)"
              fontFamily="'Barlow Condensed', sans-serif"
              fontWeight="700"
              fontSize="23"
              letterSpacing="3"
            >
              100-TILE · 100 KM OPEN WORLD
            </text>
          </svg>

          <p className="text-sm text-slate-200 leading-relaxed mb-5 max-w-md">
            Explore 100 connected 10 km × 10 km tiles across 10 regions: Mega City, Beach, Village, Forest, Snow Mountains, Desert, Industrial Zone, Airport, Racing Zone, and Sports Arena — with live GPS routing, LOD streaming, and offline play.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onStart}
              className="inline-flex items-center gap-2.5 rounded-xl bg-[#27d3c6] px-6 py-3 text-sm font-semibold text-slate-950 shadow-lg transition-transform duration-150 hover:bg-[#49e7db] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Enter Open World</span>
            </button>
            <PWAInstallButton variant="title" />
          </div>
        </div>
      </div>

      {/* Single flat control-hint line at bottom */}
      <div className="pointer-events-none flex justify-center">
        <div className="rounded-xl bg-[#0b1824]/82 px-5 py-2.5 text-xs text-slate-200 border border-white/12 tracking-wide">
          WASD Move/Drive · Shift Sprint/Boost · F Enter/Exit Ride · Tab Map · P Phone · R Radio · C Camera · Esc Pause
        </div>
      </div>
    </div>
  );
};
