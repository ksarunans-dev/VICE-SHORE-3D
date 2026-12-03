import React from 'react';
import { Play, RotateCcw, Home, Volume2, VolumeX } from 'lucide-react';
import { ControlMode, HudSnapshot } from '../game/types';
import { PWAInstallButton } from './PWAControls';

interface PauseModalProps {
  hud: HudSnapshot;
  muted: boolean;
  onResume: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
  onQuitToTitle: () => void;
}

const MODE_LABELS: Record<ControlMode, string> = {
  foot: 'On Foot',
  car: 'Vice Coupe',
  bike: 'Scrambler',
  suv: '4x4 SUV',
  supercar: 'Vice GT',
  npc_car: 'City Sedan',
};

export const PauseModal: React.FC<PauseModalProps> = ({
  hud,
  muted,
  onResume,
  onRestart,
  onToggleMute,
  onQuitToTitle,
}) => {
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#061018]/70 p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#0d1c29] p-6 text-white border border-white/15 shadow-2xl">
        <h2 className="font-display text-3xl font-bold tracking-wide text-white">
          World Paused
        </h2>
        <p className="mt-1 text-xs text-slate-300">
          Vice Shore Coastline · Press Esc to resume
        </p>

        <div className="mt-5 grid grid-cols-3 gap-3 rounded-xl bg-black/25 p-4 border border-white/10">
          <div>
            <div className="text-[11px] text-slate-400">Travelled</div>
            <div className="font-mono-tabular text-lg font-semibold text-white">
              {hud.distanceMeters}m
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Mode</div>
            <div className="text-sm font-semibold text-[#49e7db] mt-1">
              {hud.controlMode === 'npc_car' && hud.activeNpcCarLabel
                ? hud.activeNpcCarLabel
                : MODE_LABELS[hud.controlMode]}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Treasures</div>
            <div className="font-mono-tabular text-lg font-semibold text-[#ffd67a]">
              {hud.treasuresFound}/{hud.totalTreasures}
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#27d3c6] px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-[#49e7db] cursor-pointer"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Resume Explore</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-white/10 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/18 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Reset Coastline</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-white/10 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/18 cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            <span>{muted ? 'Unmute Audio' : 'Mute Audio'}</span>
          </button>

          <PWAInstallButton variant="pause" />

          <button
            type="button"
            onClick={onQuitToTitle}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-transparent px-5 py-2 text-xs font-medium text-slate-300 transition-colors hover:text-white cursor-pointer"
          >
            <Home className="h-3.5 w-3.5" />
            <span>Return to Title</span>
          </button>
        </div>
      </div>
    </div>
  );
};
