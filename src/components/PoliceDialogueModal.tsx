import React, { useEffect, useState } from 'react';
import { CheckCircle2, Navigation, Shield, ShieldAlert, Siren, X } from 'lucide-react';
import { HudSnapshot, PoliceDialogueContext } from '../game/types';

export interface PoliceMissionSpec {
  id: string;
  title: string;
  briefing: string;
  locationLabel: string;
  targetX: number;
  targetZ: number;
  reward: number;
  timeLimitSec: number;
}

export const POLICE_MISSIONS: readonly PoliceMissionSpec[] = [
  {
    id: 'pm-speedtrap',
    title: 'Highway Speed Trap Intercept',
    briefing: 'Respond to high-speed street racers reported along north Ocean Drive.',
    locationLabel: 'North Ocean Drive (-38, -260)',
    targetX: -38,
    targetZ: -260,
    reward: 450,
    timeLimitSec: 60,
  },
  {
    id: 'pm-pier',
    title: 'Harbor Pier Security Check',
    briefing: 'Investigate suspicious late-hour vessel activity at the Fishing Pier.',
    locationLabel: 'Ocean Fishing Pier (18, -120)',
    targetX: 18,
    targetZ: -120,
    reward: 550,
    timeLimitSec: 65,
  },
  {
    id: 'pm-airport',
    title: 'Skyway Terminal Escort',
    briefing: 'Reinforce perimeter patrol outside Vice Shore Skyway Terminal.',
    locationLabel: 'Skyway Terminal (-188, 294)',
    targetX: -188,
    targetZ: 294,
    reward: 700,
    timeLimitSec: 75,
  },
];

interface PoliceDialogueModalProps {
  context: PoliceDialogueContext;
  hud: HudSnapshot;
  onClose: () => void;
  onClearWanted: (payBail: boolean) => void;
  onTriggerPracticeWanted: (stars: 1 | 2 | 3) => void;
  onTogglePassive: () => void;
  onStartPoliceMission: (
    title: string,
    targetX: number,
    targetZ: number,
    reward: number,
    timeLimitSec: number,
  ) => void;
  onCancelMission: () => void;
}

export const PoliceDialogueModal: React.FC<PoliceDialogueModalProps> = ({
  context,
  hud,
  onClose,
  onClearWanted,
  onTriggerPracticeWanted,
  onTogglePassive,
  onStartPoliceMission,
  onCancelMission,
}) => {
  const getInitialGreeting = (): string => {
    if (hud.wantedStars > 0) {
      return `Dispatcher flagged an active ${hud.wantedStars}-star BOLO matching "${hud.boloLabel}". You can settle your municipal citation right here at the precinct or toggle Passive Mode.`;
    }
    if (hud.activeJob?.isPoliceMission) {
      return `Unit is already assigned to "${hud.activeJob.title}". Grab a patrol cruiser in the east parking bay and follow the GPS route.`;
    }
    if (context.stationId === 'captain_briefing') {
      return 'Welcome to the Tactical Briefing Room. Review the Vice Shore incident board and select a patrol dispatch mission when ready.';
    }
    if (context.stationId === 'detective_office') {
      return 'We keep all open case dossiers and BOLO logs synced across every precinct. Need a background clearance check or drill?';
    }
    return 'Welcome to Vice Metro Police HQ. Citizens can clear municipal fines, review precinct briefings, or volunteer for coastal patrol routes.';
  };

  const [dialogueLine, setDialogueLine] = useState<string>(getInitialGreeting);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const bailCost = hud.wantedStars * 75;

  const handleTopicOps = () => {
    if (context.stationId === 'captain_briefing') {
      setDialogueLine(
        'Our patrol cruisers are parked just outside the east precinct apron. Once you accept a dispatch call, use the cruiser siren with Space or Horn.',
      );
    } else if (context.stationId === 'detective_office') {
      setDialogueLine(
        'Detectives coordinate cross-region alerts with the Hospital ER and Bayshore Helipad. Keep your vehicle resprayed or outfit fresh if you draw heat.',
      );
    } else {
      setDialogueLine(
        'Front lobby stays open 24/7. Offices and holding cells are on the west wing, and Tactical Briefings run in the east conference hall.',
      );
    }
  };

  const handleTopicRecord = () => {
    if (hud.wantedStars > 0) {
      setDialogueLine(
        `Current BOLO lists "${hud.boloLabel}" at ${hud.wantedStars} star${hud.wantedStars > 1 ? 's' : ''}. Clearing bail resets all pursuing units immediately.`,
      );
    } else if (hud.passiveMode) {
      setDialogueLine(
        `Citizen record for "${hud.outfitName}" is spotless, and Passive Mode is active so patrol heat stays off.`,
      );
    } else {
      setDialogueLine(
        `No active warrants on file. Current identity profile: "${hud.boloLabel}". Patrol units remain on standard routine watch.`,
      );
    }
  };

  const handleTopicMissions = () => {
    setDialogueLine(
      'We have three live dispatch calls queued below: highway speed intercept, harbor pier security check, and airport terminal escort.',
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060f18]/82 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#0b1824] p-5 sm:p-6 text-white border border-white/15 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
              {context.officerName}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-300">
              <span>{context.officerTitle}</span>
              <span aria-hidden="true">·</span>
              <span>{context.roomLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular text-emerald-300 font-semibold">${hud.cash}</span>
              <span aria-hidden="true">·</span>
              <span className={hud.wantedStars > 0 ? 'text-red-400 font-semibold' : 'text-[#49e7db]'}>
                {hud.wantedStars > 0 ? `Wanted ${'★'.repeat(hud.wantedStars)}` : 'Clean Citizen Record'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close police dialogue"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-slate-200 hover:bg-white/20 hover:text-white transition-colors shrink-0 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Officer Spoken Dialogue + Conversation Choices */}
        <div className="mt-4 rounded-xl bg-[#112233] p-4 border border-white/10">
          <p className="text-sm leading-relaxed text-slate-100">
            &ldquo;{dialogueLine}&rdquo;
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleTopicOps}
              className="rounded-lg bg-white/10 px-3 py-2 text-xs font-medium text-slate-100 hover:bg-white/18 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Ask about Precinct Operations
            </button>
            <button
              type="button"
              onClick={handleTopicRecord}
              className="rounded-lg bg-white/10 px-3 py-2 text-xs font-medium text-slate-100 hover:bg-white/18 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Check BOLO &amp; Record
            </button>
            <button
              type="button"
              onClick={handleTopicMissions}
              className="rounded-lg bg-white/10 px-3 py-2 text-xs font-medium text-slate-100 hover:bg-white/18 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Discuss Patrol Missions
            </button>
          </div>
        </div>

        {/* Fictional Wanted-Level Management */}
        <div className="mt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-white">Wanted-Level Management</h3>
            <span className="text-xs text-slate-300 font-mono-tabular">
              BOLO: {hud.boloLabel}
            </span>
          </div>

          <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                onClearWanted(true);
                setDialogueLine(
                  hud.wantedStars > 0
                    ? 'Citation cleared and BOLO closed. Pursuit units are standing down.'
                    : 'Record checked — no active warrants on your citizen file.',
                );
              }}
              className="flex items-center justify-between rounded-xl bg-[#112233] px-3.5 py-2.5 text-left border border-white/10 hover:border-[#49e7db]/50 transition-colors cursor-pointer"
            >
              <div>
                <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#49e7db]" />
                  <span>{hud.wantedStars > 0 ? 'Clear Wanted Level' : 'Verify Clean Record'}</span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-300 font-mono-tabular">
                  {hud.wantedStars > 0
                    ? hud.cash >= bailCost
                      ? `Municipal Bail: $${bailCost}`
                      : 'Free Citizen Waiver'
                    : '0 Active Stars'}
                </div>
              </div>
              <span className="text-xs font-semibold text-[#49e7db] whitespace-nowrap">Clear</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onTogglePassive();
                setDialogueLine(
                  hud.passiveMode
                    ? 'Passive Mode disabled. Standard city traffic and patrol alert monitoring resumed.'
                    : 'Passive Mode enabled. Police pursuit heat is now suspended citywide.',
                );
              }}
              className="flex items-center justify-between rounded-xl bg-[#112233] px-3.5 py-2.5 text-left border border-white/10 hover:border-[#49e7db]/50 transition-colors cursor-pointer"
            >
              <div>
                <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <Shield className="h-3.5 w-3.5 text-sky-400" />
                  <span>{hud.passiveMode ? 'Passive Mode Active' : 'Enable Passive Mode'}</span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-300">
                  {hud.passiveMode ? 'Click to restore normal heat' : 'Disables all police pursuit triggers'}
                </div>
              </div>
              <span className="text-xs font-semibold text-sky-300 whitespace-nowrap">
                {hud.passiveMode ? 'On' : 'Off'}
              </span>
            </button>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#0e1c2b] px-3.5 py-2.5 border border-white/10">
            <div className="flex items-center gap-2 text-xs text-slate-200">
              <ShieldAlert className="h-3.5 w-3.5 text-amber-300 shrink-0" />
              <span>Test Dispatch Alert Drill (triggers pursuit outside)</span>
            </div>
            <div className="flex items-center gap-1.5">
              {([1, 2, 3] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => {
                    onTriggerPracticeWanted(lvl);
                    setDialogueLine(
                      `Simulated ${lvl}-star training alert issued! Head outside to outrun cruisers or clear it here.`,
                    );
                  }}
                  className="rounded-lg bg-amber-400/18 px-2.5 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-400/28 transition-colors font-mono-tabular whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {lvl}★ Drill
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Police Patrol Missions */}
        <div className="mt-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-white">Police Patrol Missions</h3>
            {hud.activeJob && (
              <button
                type="button"
                onClick={() => {
                  onCancelMission();
                  setDialogueLine('Current assignment stood down. Dispatch slots are clear.');
                }}
                className="text-xs font-medium text-rose-300 hover:text-rose-200 cursor-pointer whitespace-nowrap"
              >
                Cancel Active Mission
              </button>
            )}
          </div>

          <div className="mt-2.5 flex flex-col gap-2">
            {POLICE_MISSIONS.map((m) => {
              const isCurrent = hud.activeJob?.title === m.title;
              return (
                <div
                  key={m.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-[#112233] px-4 py-3 border border-white/10"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-semibold text-white">
                      <Siren className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                      <span className="truncate">{m.title}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-300">{m.briefing}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-400 font-mono-tabular">
                      <span>{m.locationLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-emerald-300">+${m.reward}</span>
                      <span aria-hidden="true">·</span>
                      <span>{m.timeLimitSec}s limit</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onStartPoliceMission(m.title, m.targetX, m.targetZ, m.reward, m.timeLimitSec);
                      onClose();
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isCurrent
                        ? 'bg-sky-400 text-slate-950'
                        : 'bg-[#27d3c6] text-slate-950 hover:bg-[#49e7db]'
                    }`}
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    <span>{isCurrent ? 'Active' : 'Start Mission'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
