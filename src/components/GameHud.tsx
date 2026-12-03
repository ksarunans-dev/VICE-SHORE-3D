import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bike,
  Building2,
  Camera,
  Car,
  ChevronDown,
  ChevronUp,
  DoorOpen,
  Gamepad2,
  LogOut,
  Map,
  Pause,
  Radio,
  Smartphone,
  Sparkles,
  Sun,
  Truck,
  Video,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  BuildingKind,
  BuildingTransitionState,
  CameraPreset,
  ControlMode,
  EngineSettings,
  HudSnapshot,
  LightingMood,
  VehicleKind,
  VehicleTransitionState,
} from '../game/types';
import { MiniMap } from './WorldMapOverlay';

interface GameHudProps {
  hud: HudSnapshot;
  settings: EngineSettings;
  phoneOpen: boolean;
  mapOpen: boolean;
  onTogglePhone: () => void;
  onToggleMap: () => void;
  onToggleRadio: () => void;
  onHorn: () => void;
  onEnterCar: () => void;
  onExitCar: () => void;
  onEnterBuilding: () => void;
  onExitBuilding: () => void;
  onInteractInterior: () => void;
  onTouchInput: (fwd: number, steer: number, boost: boolean) => void;
  onSwitchVehicle: (target?: VehicleKind) => void;
  onSelectCamera: (preset: CameraPreset) => void;
  onSelectMood: (mood: LightingMood) => void;
  onToggleHandheldFx: () => void;
  onToggleMute: () => void;
  onPause: () => void;
}

const MODE_LABELS: Record<ControlMode, string> = {
  foot: 'On Foot',
  car: 'Vice Coupe',
  bike: 'Coastal Scrambler',
  suv: 'Beach Patrol 4x4',
  supercar: 'Vice GT Supercar',
  npc_car: 'City Sedan',
};

const TRANSITION_LABELS: Record<VehicleTransitionState, string> = {
  none: '',
  stopping: 'Stopping vehicle...',
  npc_exiting: 'NPC driver exiting...',
  entering: 'Entering driver seat...',
  exiting: 'Parking & exiting vehicle...',
};

const BUILDING_KIND_LABELS: Record<BuildingKind, string> = {
  house: 'Residential House',
  apartment: 'Apartment Lobby',
  hospital: 'Hospital',
  police: 'Police Station',
  supermarket: 'Supermarket',
  restaurant: 'Restaurant',
  mall: 'Shopping Mall',
  school: 'School & College',
  bank: 'Bank',
  hotel: 'Hotel',
  petrol: 'Petrol Station',
  showroom: 'Vehicle Showroom',
  garage: 'Service Garage',
  railway: 'Railway Station',
  bus: 'Bus Terminal',
  airport: 'Airport Terminal',
  sports: 'Sports Stadium',
};

const BUILDING_TRANSITION_LABELS: Record<BuildingTransitionState, string> = {
  none: '',
  entering: 'Opening door & entering building...',
  exiting: 'Opening door & exiting building...',
};

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  settings,
  phoneOpen,
  mapOpen,
  onTogglePhone,
  onToggleMap,
  onToggleRadio,
  onHorn,
  onEnterCar,
  onExitCar,
  onEnterBuilding,
  onExitBuilding,
  onInteractInterior,
  onTouchInput,
  onSwitchVehicle,
  onSelectCamera,
  onSelectMood,
  onToggleHandheldFx,
  onToggleMute,
  onPause,
}) => {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [touchVisible, setTouchVisible] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
  });

  const stickRef = useRef({ fwd: 0, steer: 0 });
  const pedalRef = useRef({ gas: false, brake: false, boost: false });
  const padRef = useRef<HTMLDivElement | null>(null);
  const padActiveRef = useRef(false);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [touchBoostActive, setTouchBoostActive] = useState(false);

  const syncTouchInput = useCallback(() => {
    const p = pedalRef.current;
    const s = stickRef.current;
    const pedalFwd = (p.gas ? 1 : 0) - (p.brake ? 1 : 0);
    const fwd = pedalFwd !== 0 ? pedalFwd : s.fwd;
    onTouchInput(fwd, s.steer, p.boost);
  }, [onTouchInput]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyH' && !e.repeat) {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!touchVisible) {
      setKnobOffset({ x: 0, y: 0 });
      setTouchBoostActive(false);
      stickRef.current = { fwd: 0, steer: 0 };
      pedalRef.current = { gas: false, brake: false, boost: false };
      onTouchInput(0, 0, false);
    }
  }, [touchVisible, onTouchInput]);

  const updateStickFromPointer = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, maxR);
    const nx = dist > 0.001 ? (dx / dist) * (clamped / maxR) : 0;
    const ny = dist > 0.001 ? (dy / dist) * (clamped / maxR) : 0;
    setKnobOffset({ x: nx * maxR, y: ny * maxR });
    stickRef.current = { fwd: -ny, steer: -nx };
    syncTouchInput();
  };

  const resetStick = () => {
    padActiveRef.current = false;
    setKnobOffset({ x: 0, y: 0 });
    stickRef.current = { fwd: 0, steer: 0 };
    syncTouchInput();
  };

  const activeModeLabel =
    hud.controlMode === 'npc_car' && hud.activeNpcCarLabel
      ? hud.activeNpcCarLabel
      : MODE_LABELS[hud.controlMode];

  const prompt = hud.nearbyCarPrompt;
  const doorPrompt = hud.nearbyDoorPrompt;
  const interiorObj = hud.nearbyInteriorObject;
  const insideBuilding = hud.insideBuilding;
  const isTransitioning = hud.vehicleTransitionState !== 'none';
  const isBuildingTransitioning = hud.buildingTransitionState !== 'none';

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 md:p-5">
      {/* Top Perimeter Status Row */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left Clean Unboxed Metrics Cluster */}
        <div className="pointer-events-auto rounded-xl bg-[#0b1824]/86 px-4 py-2.5 text-white border border-white/12 shadow-lg">
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs">
            <div className="flex items-baseline gap-1.5">
              <span className="text-slate-300">Speed</span>
              <span className="font-mono-tabular font-semibold text-sm text-[#49e7db]">
                {hud.speedKmh} km/h
              </span>
            </div>
            <span className="text-white/25" aria-hidden="true">/</span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-slate-300">Cash</span>
              <span className="font-mono-tabular font-semibold text-sm text-emerald-300">
                ${hud.cash}
              </span>
            </div>
            <span className="text-white/25" aria-hidden="true">/</span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-slate-300">Distance</span>
              <span className="font-mono-tabular font-semibold text-sm text-white">
                {hud.distanceMeters}m
              </span>
            </div>
            <span className="text-white/25" aria-hidden="true">/</span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-slate-300">Relics</span>
              <span className="font-mono-tabular font-semibold text-sm text-[#ffd67a]">
                {hud.treasuresFound}/{hud.totalTreasures}
              </span>
            </div>
            {hud.wantedStars > 0 && (
              <>
                <span className="text-white/25" aria-hidden="true">/</span>
                <div className="flex items-baseline gap-1.5">
                  <span className="font-semibold text-sm tracking-wider text-red-400">
                    {'★'.repeat(hud.wantedStars)}
                  </span>
                  <span className="text-[11px] font-medium text-sky-300 font-mono-tabular">
                    {hud.heatEvadePct > 5 ? `Evading ${hud.heatEvadePct}%` : 'Pursuit'}
                  </span>
                </div>
              </>
            )}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-300">
            <span>{insideBuilding ? `Inside ${insideBuilding.name}` : activeModeLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-200">
              {insideBuilding ? insideBuilding.roomLabel : hud.zoneName}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular text-[#49e7db]">
              Tile [{hud.tileCol},{hud.tileRow}] · {hud.regionLabel}
            </span>
            {hud.controlMode !== 'foot' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular text-amber-300">Fuel {hud.fuelPct}%</span>
              </>
            )}
            {hud.passiveMode && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#49e7db] font-medium">Passive Mode</span>
              </>
            )}
            {hud.wantedStars > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-red-300 font-medium">BOLO: {hud.boloLabel}</span>
              </>
            )}
            {hud.activeJob && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-300 font-semibold font-mono-tabular">
                  {hud.activeJob.title} ({Math.ceil(hud.activeJob.timeLeft)}s · +${hud.activeJob.reward})
                </span>
              </>
            )}
            {insideBuilding && interiorObj && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-300 font-medium">
                  Press E: {interiorObj.actionLabel}
                </span>
              </>
            )}
            {insideBuilding && !interiorObj && doorPrompt?.action === 'exit' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#49e7db] font-medium">
                  Press F: Exit {insideBuilding.name}
                </span>
              </>
            )}
            {!insideBuilding && doorPrompt?.action === 'enter' && (
              <>
                <span aria-hidden="true">·</span>
                <span className={doorPrompt.blockedReason ? 'text-amber-300 font-medium' : 'text-[#49e7db] font-medium'}>
                  {doorPrompt.blockedReason
                    ? doorPrompt.blockedReason
                    : `Press F/E: Enter ${doorPrompt.name}`}
                </span>
              </>
            )}
            {!insideBuilding && !doorPrompt && prompt && hud.controlMode === 'foot' && (
              <>
                <span aria-hidden="true">·</span>
                <span className={prompt.available ? 'text-[#49e7db] font-medium' : 'text-rose-300 font-medium'}>
                  {prompt.available
                    ? `Press F/E: Enter ${prompt.label}`
                    : `${prompt.label} Unavailable`}
                </span>
              </>
            )}
            {!insideBuilding && !doorPrompt && !prompt && !hud.activeJob && hud.waypoint && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#49e7db] tabular-nums">
                  GPS {hud.waypoint.label}{' '}
                  {hud.gpsNextInstruction ? `(${hud.gpsNextInstruction})` : ''}
                </span>
              </>
            )}
            {!insideBuilding && !doorPrompt && !prompt && !hud.activeJob && !hud.waypoint && hud.nearestTreasureDist !== null && hud.nearestTreasureDist < 36 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#ffd67a] tabular-nums">
                  Nearest relic {hud.nearestTreasureDist}m
                </span>
              </>
            )}
          </div>
        </div>

        {/* Top-Right Compact Utility Actions */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMap}
            aria-label="Toggle world map"
            className={`inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-medium border transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
              mapOpen
                ? 'bg-[#27d3c6] text-slate-950 border-[#49e7db]'
                : 'bg-[#0b1824]/86 text-white border-white/12 hover:bg-[#142a3d]'
            }`}
          >
            <Map className="h-3.5 w-3.5" />
            <span>Map (Tab)</span>
          </button>
          <button
            type="button"
            onClick={onTogglePhone}
            aria-label="Toggle smartphone"
            className={`inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-medium border transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
              phoneOpen
                ? 'bg-[#27d3c6] text-slate-950 border-[#49e7db]'
                : 'bg-[#0b1824]/86 text-white border-white/12 hover:bg-[#142a3d]'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" />
            <span>Phone (P)</span>
          </button>
          <button
            type="button"
            onClick={onToggleRadio}
            aria-label="Toggle radio"
            className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border transition-colors duration-150 cursor-pointer ${
              hud.radioEnabled
                ? 'bg-[#27d3c6]/25 text-[#49e7db] border-[#49e7db]/40'
                : 'bg-[#0b1824]/86 text-white border-white/12 hover:bg-[#142a3d]'
            }`}
          >
            <Radio className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={settings.muted ? 'Unmute audio' : 'Mute audio'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#0b1824]/86 text-white border border-white/12 transition-colors duration-150 hover:bg-[#142a3d] cursor-pointer"
          >
            {settings.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onPause}
            aria-label="Pause game"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#0b1824]/86 px-3 text-xs font-medium text-white border border-white/12 transition-colors duration-150 hover:bg-[#142a3d] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Pause className="h-3.5 w-3.5" />
            <span>Pause</span>
          </button>
        </div>
      </div>

      {/* Bottom Row: Android Touch Controls + Live Vehicle Action Prompt + Minimap + Control Dock */}
      <div className="flex flex-col gap-2">
        {/* Android Touch Controls Overlay (Auto on touchscreens or toggled via Pad button) */}
        {touchVisible && (
          <div className="flex items-end justify-between px-1 pb-1">
            {/* Left Virtual Steering / Movement Joystick + Directional Pad */}
            <div className="pointer-events-auto flex items-center gap-3">
              <div
                ref={padRef}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  padActiveRef.current = true;
                  updateStickFromPointer(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (!padActiveRef.current) return;
                  e.stopPropagation();
                  updateStickFromPointer(e.clientX, e.clientY);
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  resetStick();
                }}
                onPointerCancel={resetStick}
                aria-label="Touch steering and movement joystick"
                className="relative h-28 w-28 rounded-full bg-[#0b1824]/82 border-2 border-white/25 shadow-xl touch-none select-none flex items-center justify-center"
              >
                <ArrowUp className="absolute top-1.5 h-3.5 w-3.5 text-slate-400" />
                <ArrowDown className="absolute bottom-1.5 h-3.5 w-3.5 text-slate-400" />
                <ArrowLeft className="absolute left-1.5 h-3.5 w-3.5 text-slate-400" />
                <ArrowRight className="absolute right-1.5 h-3.5 w-3.5 text-slate-400" />
                <div
                  className="h-11 w-11 rounded-full bg-[#27d3c6] border-2 border-white shadow-lg"
                  style={{
                    transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
                  }}
                />
              </div>
            </div>

            {/* Right Touch Action Buttons */}
            <div className="pointer-events-auto flex flex-col items-end gap-2 touch-none select-none">
              <div className="flex items-center gap-2">
                {insideBuilding && (
                  <>
                    {interiorObj && (
                      <button
                        type="button"
                        disabled={isBuildingTransitioning}
                        onClick={onInteractInterior}
                        className="inline-flex h-12 items-center gap-2 rounded-2xl bg-amber-300 px-4 text-xs font-bold tracking-wide text-slate-950 border-2 border-white shadow-xl active:bg-amber-200 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Sparkles className="h-4 w-4" />
                        <span>{interiorObj.actionLabel}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isBuildingTransitioning}
                      onClick={onExitBuilding}
                      className="inline-flex h-12 items-center gap-2 rounded-2xl bg-[#e6483b] px-4 text-xs font-bold tracking-wide text-white border-2 border-white/80 shadow-xl active:bg-[#ff5f52] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>EXIT</span>
                    </button>
                  </>
                )}

                {!insideBuilding && hud.controlMode === 'foot' && doorPrompt?.action === 'enter' && (
                  <button
                    type="button"
                    disabled={Boolean(doorPrompt.blockedReason) || isTransitioning || isBuildingTransitioning}
                    onClick={onEnterBuilding}
                    className={`inline-flex h-12 items-center gap-2 rounded-2xl px-4 text-xs font-bold tracking-wide border-2 shadow-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      !doorPrompt.blockedReason && !isTransitioning && !isBuildingTransitioning
                        ? 'bg-[#27d3c6] text-slate-950 border-white hover:bg-[#49e7db]'
                        : 'bg-slate-800 text-slate-400 border-white/15 cursor-not-allowed'
                    }`}
                  >
                    <Building2 className="h-4 w-4" />
                    <span>ENTER</span>
                  </button>
                )}

                {!insideBuilding && hud.controlMode === 'foot' && prompt && (
                  <button
                    type="button"
                    disabled={!prompt.available || isTransitioning || isBuildingTransitioning}
                    onClick={onEnterCar}
                    className={`inline-flex h-12 items-center gap-2 rounded-2xl px-4 text-xs font-bold tracking-wide border-2 shadow-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      prompt.available && !isTransitioning && !isBuildingTransitioning
                        ? 'bg-[#27d3c6] text-slate-950 border-white hover:bg-[#49e7db]'
                        : 'bg-slate-800 text-slate-400 border-white/15 cursor-not-allowed'
                    }`}
                  >
                    <DoorOpen className="h-4 w-4" />
                    <span>ENTER CAR</span>
                  </button>
                )}

                {!insideBuilding && hud.controlMode !== 'foot' && (
                  <>
                    <button
                      type="button"
                      onClick={onHorn}
                      className="inline-flex h-11 items-center justify-center rounded-2xl bg-[#0b1824]/90 px-3.5 text-xs font-semibold text-white border border-white/25 shadow-lg active:bg-white/20 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      HORN
                    </button>
                    <button
                      type="button"
                      disabled={isTransitioning}
                      onClick={onExitCar}
                      className="inline-flex h-12 items-center gap-2 rounded-2xl bg-[#e6483b] px-4 text-xs font-bold tracking-wide text-white border-2 border-white/80 shadow-xl active:bg-[#ff5f52] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>EXIT CAR</span>
                    </button>
                  </>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setTouchBoostActive(true);
                    pedalRef.current.boost = true;
                    syncTouchInput();
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    setTouchBoostActive(false);
                    pedalRef.current.boost = false;
                    syncTouchInput();
                  }}
                  onPointerCancel={() => {
                    setTouchBoostActive(false);
                    pedalRef.current.boost = false;
                    syncTouchInput();
                  }}
                  className={`inline-flex h-11 items-center gap-1 rounded-2xl px-4 text-xs font-bold border shadow-lg cursor-pointer ${
                    touchBoostActive
                      ? 'bg-amber-300 text-slate-950 border-white'
                      : 'bg-[#0b1824]/88 text-amber-200 border-amber-300/40'
                  }`}
                >
                  <Zap className="h-3.5 w-3.5" />
                  <span>{hud.controlMode === 'foot' ? 'RUN' : 'BOOST'}</span>
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    pedalRef.current.brake = true;
                    syncTouchInput();
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    pedalRef.current.brake = false;
                    syncTouchInput();
                  }}
                  onPointerCancel={() => {
                    pedalRef.current.brake = false;
                    syncTouchInput();
                  }}
                  className="inline-flex h-12 w-16 items-center justify-center rounded-2xl bg-[#0b1824]/88 text-xs font-bold text-rose-200 border border-rose-300/40 shadow-lg active:bg-rose-500/40 cursor-pointer"
                >
                  BRAKE
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    pedalRef.current.gas = true;
                    syncTouchInput();
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    pedalRef.current.gas = false;
                    syncTouchInput();
                  }}
                  onPointerCancel={() => {
                    pedalRef.current.gas = false;
                    syncTouchInput();
                  }}
                  className="inline-flex h-14 w-16 items-center justify-center rounded-2xl bg-emerald-400 text-xs font-extrabold text-slate-950 border-2 border-white shadow-xl active:bg-emerald-300 cursor-pointer"
                >
                  {hud.controlMode === 'foot' ? 'WALK' : 'GAS'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Building & Vehicle Interaction Action Bars */}
        {isTransitioning && (
          <div className="self-center rounded-xl bg-[#0b1824]/92 px-4 py-2 text-xs font-semibold text-[#49e7db] border border-[#49e7db]/45 shadow-lg">
            {TRANSITION_LABELS[hud.vehicleTransitionState]}
          </div>
        )}

        {!isTransitioning && isBuildingTransitioning && (
          <div className="self-center rounded-xl bg-[#0b1824]/92 px-4 py-2 text-xs font-semibold text-[#49e7db] border border-[#49e7db]/45 shadow-lg">
            {BUILDING_TRANSITION_LABELS[hud.buildingTransitionState]}
          </div>
        )}

        {!isTransitioning && !isBuildingTransitioning && insideBuilding && (
          <div className="pointer-events-auto self-center flex flex-wrap items-center justify-center gap-2.5">
            {interiorObj && (
              <div className="flex items-center gap-3 rounded-2xl bg-[#0b1824]/94 px-4 py-2 text-white border border-amber-300/55 shadow-2xl">
                <div className="text-xs">
                  <div className="font-semibold text-white">{interiorObj.label}</div>
                  <div className="text-[10px] text-amber-200">{interiorObj.rewardHint} · Press E</div>
                </div>
                <button
                  type="button"
                  onClick={onInteractInterior}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-300 px-3.5 py-2 text-xs font-bold tracking-wide text-slate-950 transition-colors hover:bg-amber-200 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{interiorObj.actionLabel} (E)</span>
                </button>
              </div>
            )}

            <div
              className={`flex items-center gap-3 rounded-2xl bg-[#0b1824]/92 px-3.5 py-2 text-white shadow-xl border ${
                doorPrompt?.action === 'exit' ? 'border-[#49e7db]/65' : 'border-white/18'
              }`}
            >
              <div className="text-xs">
                <div className="font-semibold text-white">{insideBuilding.name}</div>
                <div className="text-[10px] text-slate-300">
                  {BUILDING_KIND_LABELS[insideBuilding.kind]} · {insideBuilding.roomLabel}
                </div>
              </div>
              <button
                type="button"
                onClick={onExitBuilding}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#e6483b] px-3.5 py-1.5 text-xs font-bold tracking-wide text-white transition-colors hover:bg-[#f05c4f] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>EXIT BUILDING (F)</span>
              </button>
            </div>
          </div>
        )}

        {!isTransitioning && !isBuildingTransitioning && !insideBuilding && doorPrompt?.action === 'enter' && (
          <div className="pointer-events-auto self-center flex items-center gap-3 rounded-2xl bg-[#0b1824]/94 px-4 py-2 text-white border border-[#49e7db]/55 shadow-2xl">
            <div className="text-xs">
              <div className="font-semibold text-white">
                {doorPrompt.name}{' '}
                <span className="text-[11px] font-normal text-slate-300">
                  · {BUILDING_KIND_LABELS[doorPrompt.kind]}
                </span>
              </div>
              <div className="text-[10px] text-slate-300">
                {doorPrompt.blockedReason
                  ? doorPrompt.blockedReason
                  : 'Open door & explore interior (F / E)'}
              </div>
            </div>
            <button
              type="button"
              disabled={Boolean(doorPrompt.blockedReason)}
              onClick={onEnterBuilding}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                !doorPrompt.blockedReason
                  ? 'bg-[#27d3c6] text-slate-950 hover:bg-[#49e7db]'
                  : 'bg-slate-700 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              <span>ENTER (F)</span>
            </button>
          </div>
        )}

        {!isTransitioning && !isBuildingTransitioning && !insideBuilding && hud.controlMode === 'foot' && prompt && (
          <div className="pointer-events-auto self-center flex items-center gap-3 rounded-2xl bg-[#0b1824]/92 px-4 py-2 text-white border border-[#49e7db]/45 shadow-2xl">
            <div className="text-xs">
              <div className="font-semibold text-white">
                {prompt.label}{' '}
                <span className="text-[11px] font-normal text-slate-300">
                  · {prompt.isParked ? (prompt.occupiedByNpc ? 'Parked (Occupied)' : 'Parked') : 'Moving Traffic'}
                </span>
              </div>
              <div className="text-[10px] text-slate-300">
                {prompt.available
                  ? prompt.occupiedByNpc
                    ? 'Stops car, NPC exits safely, then you drive (F / E)'
                    : 'Enter driver seat & drive (F / E)'
                  : 'Vehicle occupied or unavailable'}
              </div>
            </div>
            <button
              type="button"
              disabled={!prompt.available}
              onClick={onEnterCar}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                prompt.available
                  ? 'bg-[#27d3c6] text-slate-950 hover:bg-[#49e7db]'
                  : 'bg-slate-700 text-slate-400 cursor-not-allowed'
              }`}
            >
              <DoorOpen className="h-3.5 w-3.5" />
              <span>ENTER CAR</span>
            </button>
          </div>
        )}

        {!isTransitioning && !isBuildingTransitioning && !insideBuilding && hud.controlMode !== 'foot' && (
          <div className="pointer-events-auto self-center flex items-center gap-3 rounded-2xl bg-[#0b1824]/90 px-3.5 py-1.5 text-white border border-white/18 shadow-xl">
            <span className="text-xs font-medium text-slate-200">
              Driving <span className="font-semibold text-[#49e7db]">{activeModeLabel}</span>
            </span>
            <button
              type="button"
              onClick={onExitCar}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#e6483b] px-3 py-1.5 text-xs font-bold tracking-wide text-white transition-colors hover:bg-[#f05c4f] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>EXIT CAR (F)</span>
            </button>
          </div>
        )}

        {hud.toastMessage && (
          <div className="self-center rounded-lg bg-[#0b1824]/90 px-4 py-1.5 text-xs font-medium text-slate-100 border border-white/15 shadow-md">
            {hud.toastMessage}
          </div>
        )}

        <div className="flex items-end justify-between gap-3">
          {/* Bottom-Left Live Radar Minimap */}
          <MiniMap hud={hud} onExpand={onToggleMap} />

          {/* Center Collapsible Control Dock */}
          <div className="pointer-events-auto flex flex-col items-center mx-auto max-w-[min(880px,78vw)]">
            <button
              type="button"
              onClick={() => setDockCollapsed((c) => !c)}
              className="inline-flex items-center gap-1.5 rounded-t-lg bg-[#0b1824]/88 px-3 py-1 text-[11px] font-medium text-slate-200 border border-b-0 border-white/12 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              {dockCollapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              <span>{dockCollapsed ? 'Show Controls (H)' : 'Hide Controls (H)'}</span>
            </button>

            {!dockCollapsed && (
              <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-2xl bg-[#0b1824]/90 px-3 py-2 text-white border border-white/15 shadow-2xl">
                {/* 4 Vehicles Quick Switch */}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onSwitchVehicle('car')}
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                      hud.controlMode === 'car'
                        ? 'bg-[#e6483b] text-white'
                        : 'bg-white/10 text-slate-100 hover:bg-white/20'
                    }`}
                  >
                    <Car className="h-3.5 w-3.5" />
                    <span>{hud.controlMode === 'car' ? 'Exit (F)' : 'Coupe'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSwitchVehicle('bike')}
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                      hud.controlMode === 'bike'
                        ? 'bg-[#1ca8b8] text-slate-950'
                        : 'bg-white/10 text-slate-100 hover:bg-white/20'
                    }`}
                  >
                    <Bike className="h-3.5 w-3.5" />
                    <span>{hud.controlMode === 'bike' ? 'Exit (F)' : 'Bike'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSwitchVehicle('suv')}
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                      hud.controlMode === 'suv'
                        ? 'bg-[#e6ac2e] text-slate-950'
                        : 'bg-white/10 text-slate-100 hover:bg-white/20'
                    }`}
                  >
                    <Truck className="h-3.5 w-3.5" />
                    <span>{hud.controlMode === 'suv' ? 'Exit (F)' : 'SUV'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSwitchVehicle('supercar')}
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                      hud.controlMode === 'supercar'
                        ? 'bg-[#3b7df0] text-white'
                        : 'bg-white/10 text-slate-100 hover:bg-white/20'
                    }`}
                  >
                    <Zap className="h-3.5 w-3.5" />
                    <span>{hud.controlMode === 'supercar' ? 'Exit (F)' : 'GT'}</span>
                  </button>
                  {hud.controlMode !== 'foot' && (
                    <button
                      type="button"
                      onClick={onHorn}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#27d3c6] px-2 py-1.5 text-xs font-semibold text-slate-950 transition-colors duration-150 hover:bg-[#49e7db] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>Horn</span>
                    </button>
                  )}
                </div>

                <div className="hidden md:block h-5 w-px bg-white/15" />

                {/* Camera Angle Segmented Controls */}
                <div className="flex items-center gap-0.5 rounded-lg bg-black/30 p-1">
                  <Camera className="h-3.5 w-3.5 text-slate-300 mx-1 shrink-0" />
                  {(
                    [
                      ['closeup', 'Close-Up'],
                      ['handheld', 'Handheld'],
                      ['wide', 'Wide'],
                      ['hood', 'Hood'],
                    ] as [CameraPreset, string][]
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => onSelectCamera(key)}
                      className={`rounded-md px-2 py-1 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                        settings.cameraPreset === key
                          ? 'bg-white text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Sunlight Mood Segmented Controls */}
                <div className="flex items-center gap-0.5 rounded-lg bg-black/30 p-1">
                  <Sun className="h-3.5 w-3.5 text-amber-300 mx-1 shrink-0" />
                  {(
                    [
                      ['noon', 'Noon'],
                      ['golden', 'Golden'],
                      ['morning', 'Morning'],
                    ] as [LightingMood, string][]
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => onSelectMood(key)}
                      className={`rounded-md px-2 py-1 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                        settings.lightingMood === key
                          ? 'bg-amber-300 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* 4K Handheld Monitor Optics Toggle */}
                <button
                  type="button"
                  onClick={onToggleHandheldFx}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                    settings.handheldCamFx
                      ? 'bg-sky-400/25 text-sky-200 border border-sky-300/35'
                      : 'bg-white/8 text-slate-300 border border-white/10 hover:text-white'
                  }`}
                >
                  <Video className="h-3.5 w-3.5" />
                  <span>4K Lens</span>
                </button>

                {/* Android Touch Controls Toggle */}
                <button
                  type="button"
                  onClick={() => setTouchVisible((v) => !v)}
                  aria-label="Toggle Android touch controls"
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                    touchVisible
                      ? 'bg-[#27d3c6]/25 text-[#49e7db] border border-[#49e7db]/40'
                      : 'bg-white/8 text-slate-300 border border-white/10 hover:text-white'
                  }`}
                >
                  <Gamepad2 className="h-3.5 w-3.5" />
                  <span>Touch</span>
                </button>
              </div>
            )}
          </div>

          {/* Bottom-Right iVice Phone Quick-Access Card (balanced symmetrically with MiniMap) */}
          <button
            type="button"
            onClick={onTogglePhone}
            aria-label="Open iVice smartphone"
            className={`pointer-events-auto hidden md:flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-left border-2 shadow-2xl transition-colors cursor-pointer shrink-0 w-[156px] ${
              phoneOpen
                ? 'bg-[#27d3c6] text-slate-950 border-[#49e7db]'
                : 'bg-[#0b1824] text-white border-white/20 hover:border-[#49e7db]/70'
            }`}
          >
            <span
              className={`inline-flex h-8 w-8 items-center justify-center rounded-xl shrink-0 ${
                phoneOpen ? 'bg-slate-950/15 text-slate-950' : 'bg-[#27d3c6]/20 text-[#49e7db]'
              }`}
            >
              <Smartphone className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-semibold leading-tight truncate">iVice 5G</div>
              <div
                className={`text-[10px] leading-tight truncate ${
                  phoneOpen
                    ? 'text-slate-900 font-medium'
                    : hud.wantedStars > 0
                      ? 'text-red-300 font-medium'
                      : 'text-slate-300'
                }`}
              >
                {phoneOpen
                  ? 'Close (P)'
                  : hud.wantedStars > 0
                    ? `${'★'.repeat(hud.wantedStars)} Heat · Jobs (P)`
                    : `$${hud.cash} · Jobs & GPS (P)`}
              </div>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};
