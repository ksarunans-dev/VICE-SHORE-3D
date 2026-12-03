import React, { useState } from 'react';
import {
  Bike,
  Camera,
  Car,
  Coffee,
  Compass,
  DollarSign,
  Download,
  MapPin,
  Navigation,
  Paintbrush,
  Radio,
  Shield,
  ShieldAlert,
  Shirt,
  Smartphone,
  Truck,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { EngineSettings, HudSnapshot, VehicleKind } from '../game/types';
import { WORLD_LANDMARKS } from './WorldMapOverlay';

type PhoneTab = 'map' | 'spots' | 'camera' | 'garage' | 'radio';

interface PhoneOverlayProps {
  hud: HudSnapshot;
  settings: EngineSettings;
  onClose: () => void;
  onSummonVehicle: (kind: VehicleKind) => void;
  onExitVehicle: () => void;
  onCapturePhoto: () => string | null;
  onToggleRadio: () => void;
  onToggleMute: () => void;
  onSetWaypoint: (x: number, z: number, label: string) => void;
  onFastTravel: (x: number, z: number, label?: string) => void;
  onStartJob: (title: string, targetX: number, targetZ: number, reward: number, timeLimitSec: number) => void;
  onResprayVehicle: () => void;
  onBuySnack: () => void;
  onChangeOutfit: () => void;
  onTogglePassive: () => void;
}

const COASTAL_JOBS: Array<{
  title: string;
  subtitle: string;
  targetX: number;
  targetZ: number;
  reward: number;
  timeLimitSec: number;
}> = [
  {
    title: 'Pier Rush Delivery',
    subtitle: 'Ocean Drive -> Fishing Pier',
    targetX: 28,
    targetZ: -120,
    reward: 400,
    timeLimitSec: 45,
  },
  {
    title: 'Lighthouse Beacon Run',
    subtitle: 'High-speed coastal sprint north',
    targetX: -4,
    targetZ: -345,
    reward: 550,
    timeLimitSec: 55,
  },
  {
    title: 'Helipad Dropoff',
    subtitle: 'Cut inland to Bayshore Plaza',
    targetX: -178,
    targetZ: -182,
    reward: 650,
    timeLimitSec: 60,
  },
];

const VEHICLE_CATALOG: Array<{
  kind: VehicleKind;
  name: string;
  category: string;
  accent: string;
  topSpeed: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    kind: 'car',
    name: 'Vice Coupe',
    category: 'Convertible Sports',
    accent: '#e6483b',
    topSpeed: '210 km/h',
    Icon: Car,
  },
  {
    kind: 'bike',
    name: 'Coastal Scrambler',
    category: 'Street Moto',
    accent: '#1ca8b8',
    topSpeed: '230 km/h',
    Icon: Bike,
  },
  {
    kind: 'suv',
    name: 'Beach Patrol 4x4',
    category: 'Off-Road Surf Rig',
    accent: '#e6ac2e',
    topSpeed: '175 km/h',
    Icon: Truck,
  },
  {
    kind: 'supercar',
    name: 'Vice GT',
    category: 'Widebody Hypercar',
    accent: '#3b7df0',
    topSpeed: '350 km/h',
    Icon: Zap,
  },
];

const VEHICLE_DOT_COLOR: Record<VehicleKind, string> = {
  car: '#ff6b5e',
  bike: '#2de0d3',
  suv: '#ffc145',
  supercar: '#5e9cff',
};

function mapX(worldX: number): number {
  // World X [-250 .. +45] -> SVG X [0 .. 180]
  return Math.max(4, Math.min(176, ((worldX + 250) / 295) * 180));
}

function mapY(worldZ: number): number {
  // World Z [-420 .. +420] -> SVG Y [0 .. 260]
  return Math.max(4, Math.min(256, ((worldZ + 420) / 840) * 260));
}

export const PhoneOverlay: React.FC<PhoneOverlayProps> = ({
  hud,
  settings,
  onClose,
  onSummonVehicle,
  onExitVehicle,
  onCapturePhoto,
  onToggleRadio,
  onToggleMute,
  onSetWaypoint,
  onFastTravel,
  onStartJob,
  onResprayVehicle,
  onBuySnack,
  onChangeOutfit,
  onTogglePassive,
}) => {
  const [tab, setTab] = useState<PhoneTab>('map');
  const [photos, setPhotos] = useState<string[]>([]);
  const [selectedPhotoIdx, setSelectedPhotoIdx] = useState<number>(0);

  const handleSnap = () => {
    const url = onCapturePhoto();
    if (url) {
      setPhotos((prev) => [url, ...prev].slice(0, 6));
      setSelectedPhotoIdx(0);
    }
  };

  const handleRadarClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;
    const worldX = relX * 295 - 250;
    const worldZ = relY * 840 - 420;
    onSetWaypoint(worldX, worldZ, 'Custom Pin');
  };

  const activePhoto = photos[selectedPhotoIdx] ?? null;

  return (
    <div className="pointer-events-auto fixed bottom-20 right-4 md:right-6 z-20 w-[304px] rounded-[28px] bg-[#0c1722] p-3 text-white border-2 border-white/20 shadow-2xl">
      {/* Phone Top Bezel & Speaker */}
      <div className="flex items-center justify-between px-2 pb-2">
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
          <Smartphone className="h-3.5 w-3.5 text-[#49e7db]" />
          <span className="font-mono-tabular">iVice 5G</span>
        </div>
        <div className="h-1.5 w-14 rounded-full bg-white/15" />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close phone"
          className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-white/10 text-slate-200 hover:bg-white/20 cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Screen Container */}
      <div className="rounded-2xl bg-[#112233] border border-white/10 overflow-hidden">
        {/* App Header */}
        <div className="flex items-center justify-between bg-[#09131d] px-3 py-2 border-b border-white/10 text-xs">
          <span className="font-semibold tracking-wide text-white">
            {tab === 'map'
              ? 'Vice GPS Radar'
              : tab === 'spots'
                ? 'Vice Coastal Guide'
                : tab === 'camera'
                  ? 'Snapmatic 4K'
                  : tab === 'garage'
                    ? 'Coastal Garage'
                    : 'Vice Wave FM'}
          </span>
          <span className="font-mono-tabular text-[11px] text-[#ffd67a]">
            ${hud.cash}
          </span>
        </div>

        {/* App Body */}
        <div className="p-3 min-h-[292px] flex flex-col justify-between">
          {tab === 'map' && (
            <div className="flex flex-col gap-2">
              <div className="relative overflow-hidden rounded-xl border border-white/15 bg-[#153042]">
                <svg
                  viewBox="0 0 180 260"
                  onClick={handleRadarClick}
                  className="w-full h-[222px] block cursor-crosshair"
                >
                  {/* West Palm Meadows */}
                  <rect x="0" y="0" width={mapX(-150)} height="260" fill="#2a4035" />
                  {/* Inland city block */}
                  <rect x={mapX(-150)} y="0" width={mapX(-29) - mapX(-150)} height="260" fill="#23303d" />
                  {/* Sunset Central Park */}
                  <rect
                    x={mapX(-124)}
                    y={mapY(14)}
                    width={mapX(-54) - mapX(-124)}
                    height={mapY(106) - mapY(14)}
                    rx="2"
                    fill="#3a6b48"
                  />
                  {/* Bayshore Helipad Plaza */}
                  <rect
                    x={mapX(-212)}
                    y={mapY(-222)}
                    width={mapX(-152) - mapX(-212)}
                    height={mapY(-152) - mapY(-222)}
                    rx="2"
                    fill="#465362"
                  />
                  {/* Sand Beach */}
                  <rect x={mapX(-29)} y="0" width={mapX(7) - mapX(-29)} height="260" fill="#cbb288" />
                  {/* Ocean Water */}
                  <rect x={mapX(7)} y="0" width={180 - mapX(7)} height="260" fill="#177899" />

                  {/* West Palm Pkwy, Sunset Blvd, Ocean Drive */}
                  <rect x={mapX(-228)} y="0" width="6.5" height="260" fill="#3b434d" />
                  <rect x={mapX(-149)} y="0" width="7.5" height="260" fill="#3b434d" />
                  <rect x={mapX(-44)} y="0" width="7.5" height="260" fill="#3b434d" />

                  {/* 5 Cross streets */}
                  {[-260, -120, 0, 120, 260].map((cz) => (
                    <rect
                      key={cz}
                      x={mapX(-228)}
                      y={mapY(cz) - 2.5}
                      width={mapX(-30) - mapX(-228)}
                      height="5"
                      fill="#3b434d"
                    />
                  ))}
                  {/* Wooden Fishing Pier at z = -120 */}
                  <rect x={mapX(-1)} y={mapY(-120) - 2} width={mapX(37) - mapX(-1)} height="4" fill="#8f6d49" />

                  {/* Moving NPC Traffic, Ambulances & Police Units */}
                  {hud.traffic.map((tc) => (
                    <rect
                      key={`pt-${tc.id}`}
                      x={mapX(tc.x) - 1.4}
                      y={mapY(tc.z) - 2.2}
                      width={tc.isAmbulance || tc.isPolice ? '2.8' : '2.4'}
                      height={tc.isAmbulance || tc.isPolice ? '4.4' : '4'}
                      rx="0.6"
                      fill={tc.isPolice ? '#3b82f6' : tc.isAmbulance ? '#ffffff' : '#e2e8f0'}
                      stroke={tc.isAmbulance ? '#ef4444' : tc.isPolice ? '#ffffff' : 'none'}
                      strokeWidth={tc.isAmbulance || tc.isPolice ? '0.6' : '0'}
                    />
                  ))}

                  {/* Police Patrol Cruisers */}
                  {hud.police.map((pc) => (
                    <g key={`pp-${pc.id}`} transform={`translate(${mapX(pc.x)}, ${mapY(pc.z)})`}>
                      <rect x="-2" y="-2.8" width="4" height="5.6" rx="0.8" fill="#0f172a" stroke="#ffffff" strokeWidth="0.6" />
                      <rect x="-1.6" y="-1" width="1.6" height="2" fill="#ef4444" />
                      <rect x="0" y="-1" width="1.6" height="2" fill="#3b82f6" />
                    </g>
                  ))}

                  {/* Remaining Relics */}
                  {hud.treasures
                    .filter((t) => !t.collected)
                    .map((t) => (
                      <circle
                        key={t.id}
                        cx={mapX(t.x)}
                        cy={mapY(t.z)}
                        r="2.4"
                        fill="#ffd67a"
                        stroke="#0b1824"
                        strokeWidth="0.7"
                      />
                    ))}

                  {/* Vehicles (clickable to summon) */}
                  {hud.vehicles.map((v) => (
                    <g
                      key={v.kind}
                      className="cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSummonVehicle(v.kind);
                      }}
                    >
                      <circle
                        cx={mapX(v.x)}
                        cy={mapY(v.z)}
                        r="4.2"
                        fill={VEHICLE_DOT_COLOR[v.kind]}
                        stroke="#09131d"
                        strokeWidth="1.1"
                      />
                    </g>
                  ))}

                  {/* Active Waypoint */}
                  {hud.waypoint && (
                    <g>
                      <line
                        x1={mapX(hud.playerX)}
                        y1={mapY(hud.playerZ)}
                        x2={mapX(hud.waypoint.x)}
                        y2={mapY(hud.waypoint.z)}
                        stroke="#49e7db"
                        strokeWidth="1.2"
                        strokeDasharray="3 3"
                      />
                      <circle
                        cx={mapX(hud.waypoint.x)}
                        cy={mapY(hud.waypoint.z)}
                        r="4"
                        fill="#49e7db"
                        stroke="#09131d"
                        strokeWidth="1.1"
                      />
                    </g>
                  )}

                  {/* Player Live Triangle */}
                  <g
                    transform={`translate(${mapX(hud.playerX)}, ${mapY(hud.playerZ)}) rotate(${
                      (-hud.playerYaw * 180) / Math.PI + 180
                    })`}
                  >
                    <polygon points="0,-6 4.5,5 0,2.5 -4.5,5" fill="#ffffff" stroke="#09131d" strokeWidth="1.2" />
                  </g>
                </svg>
              </div>
              <div className="flex items-center justify-between text-[10px] text-slate-300 px-0.5">
                <span>Tap map to pin · Tap dot to summon</span>
                <span className="text-[#ffd67a] font-mono-tabular">
                  {hud.totalTreasures - hud.treasuresFound} relics left
                </span>
              </div>
            </div>
          )}

          {tab === 'spots' && (
            <div className="flex flex-col gap-2 max-h-[268px] overflow-y-auto pr-0.5">
              {/* Live Heat / BOLO + Snack Card */}
              <div className="rounded-xl bg-[#0b1824] p-2.5 border border-white/10">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-200">
                    <ShieldAlert className={`h-3.5 w-3.5 ${hud.wantedStars > 0 ? 'text-red-400' : 'text-[#49e7db]'}`} />
                    {hud.wantedStars > 0 ? `Wanted ${'★'.repeat(hud.wantedStars)}` : 'No Police Heat'}
                  </span>
                  <span className="font-mono-tabular text-[#ffd67a] font-semibold">${hud.cash}</span>
                </div>
                <div className="mt-1 text-[10px] text-slate-400 truncate">BOLO: {hud.boloLabel}</div>
                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={onChangeOutfit}
                    className="inline-flex items-center justify-center gap-1 rounded-lg bg-white/10 px-2 py-1.5 text-[10px] font-semibold text-white hover:bg-white/20 cursor-pointer"
                  >
                    <Shirt className="h-3 w-3 text-[#49e7db]" />
                    <span className="truncate">Outfit ({hud.outfitName.split(' ')[0]})</span>
                  </button>
                  <button
                    type="button"
                    onClick={onTogglePassive}
                    className={`inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[10px] font-semibold cursor-pointer ${
                      hud.passiveMode
                        ? 'bg-[#27d3c6] text-slate-950'
                        : 'bg-white/10 text-slate-200 hover:bg-white/20'
                    }`}
                  >
                    <Shield className="h-3 w-3" />
                    <span>{hud.passiveMode ? 'Passive ON' : 'Passive OFF'}</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={onBuySnack}
                  className="mt-1.5 w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#27d3c6]/18 px-2.5 py-1.5 text-[11px] font-semibold text-[#49e7db] border border-[#49e7db]/30 hover:bg-[#27d3c6]/28 cursor-pointer"
                >
                  <Coffee className="h-3.5 w-3.5" />
                  <span>Vice Taco &amp; Espresso ($25 · 14s Boost)</span>
                </button>
              </div>

              {/* Coastal Courier Jobs */}
              <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-300 px-0.5">
                Coastal Jobs (Cash Runs)
              </div>
              {COASTAL_JOBS.map((job) => (
                <div
                  key={job.title}
                  className="flex items-center justify-between rounded-xl px-2.5 py-2 bg-[#0b1824] border border-amber-300/20"
                >
                  <div className="min-w-0 pr-2">
                    <div className="text-xs font-semibold text-white truncate">{job.title}</div>
                    <div className="text-[10px] text-slate-400 truncate">
                      {job.subtitle} · {job.timeLimitSec}s
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onStartJob(job.title, job.targetX, job.targetZ, job.reward, job.timeLimitSec);
                      onClose();
                    }}
                    className="inline-flex items-center gap-0.5 rounded-lg bg-amber-300 px-2 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-amber-200 shrink-0 cursor-pointer"
                  >
                    <DollarSign className="h-3 w-3" />
                    <span>{job.reward}</span>
                  </button>
                </div>
              ))}

              {/* Landmarks */}
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 px-0.5 pt-0.5">
                Vice Shore Landmarks
              </div>
              {WORLD_LANDMARKS.map((lm) => {
                const dist = Math.round(Math.hypot(hud.playerX - lm.x, hud.playerZ - lm.z));
                const isPinned = hud.waypoint?.label === lm.name;
                return (
                  <div
                    key={lm.name}
                    className={`flex items-center justify-between rounded-xl px-2.5 py-2 border ${
                      isPinned
                        ? 'bg-[#27d3c6]/15 border-[#49e7db]/50'
                        : 'bg-[#0b1824] border-white/10'
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <div className="text-xs font-semibold text-white truncate">{lm.name}</div>
                      <div className="text-[10px] text-slate-400 truncate">
                        {lm.subtitle} ·{' '}
                        <span className="font-mono-tabular text-[#49e7db]">
                          {dist >= 1000 ? `${(dist / 1000).toFixed(1)}km` : `${dist}m`}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onSetWaypoint(lm.x, lm.z, lm.name)}
                        title="Pin on GPS"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-[#49e7db] hover:bg-white/20 cursor-pointer"
                      >
                        <MapPin className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onFastTravel(lm.x, lm.z, lm.name)}
                        title="Fast travel"
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#27d3c6] text-slate-950 hover:bg-[#49e7db] cursor-pointer"
                      >
                        <Navigation className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'camera' && (
            <div className="flex flex-col gap-2.5">
              <div className="relative h-[168px] w-full overflow-hidden rounded-xl border border-white/15 bg-[#08111a] flex items-center justify-center">
                {activePhoto ? (
                  <img
                    src={activePhoto}
                    alt="Snapmatic coastal capture"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="text-center px-4 text-xs text-slate-400">
                    Press Take Photo to capture a live 4K frame from your viewpoint.
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSnap}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#27d3c6] px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-[#49e7db] cursor-pointer"
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span>Take Photo</span>
                </button>
                {activePhoto && (
                  <a
                    href={activePhoto}
                    download={`vice-shore-${selectedPhotoIdx + 1}.jpg`}
                    className="inline-flex items-center justify-center gap-1 rounded-xl bg-white/12 px-3 py-2 text-xs font-medium text-white hover:bg-white/22"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Save</span>
                  </a>
                )}
              </div>

              {photos.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pt-0.5">
                  {photos.map((src, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSelectedPhotoIdx(idx)}
                      className={`h-10 w-14 shrink-0 overflow-hidden rounded-lg border cursor-pointer ${
                        idx === selectedPhotoIdx ? 'border-[#49e7db]' : 'border-white/15 opacity-75'
                      }`}
                    >
                      <img src={src} alt={`Shot ${idx + 1}`} className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'garage' && (
            <div className="flex flex-col gap-1.5">
              {VEHICLE_CATALOG.map(({ kind, name, category, accent, topSpeed, Icon }) => {
                const active = hud.controlMode === kind;
                return (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => (active ? onExitVehicle() : onSummonVehicle(kind))}
                    className={`flex items-center justify-between rounded-xl px-3 py-1.5 text-left border transition-colors cursor-pointer ${
                      active
                        ? 'bg-white/15 border-[#49e7db]'
                        : 'bg-[#0b1824] border-white/10 hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-950 shrink-0"
                        style={{ backgroundColor: accent }}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div>
                        <div className="text-xs font-semibold text-white">{name}</div>
                        <div className="text-[10px] text-slate-400">
                          {category} · {topSpeed}
                        </div>
                      </div>
                    </div>
                    <span className="text-[11px] font-semibold text-[#49e7db]">
                      {active ? 'Exit' : 'Call'}
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={onResprayVehicle}
                className="mt-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-300/18 px-3 py-2 text-xs font-semibold text-amber-200 border border-amber-300/35 hover:bg-amber-300/28 cursor-pointer"
              >
                <Paintbrush className="h-3.5 w-3.5" />
                <span>Respray Paint ($100 · Clear BOLO Heat)</span>
              </button>
            </div>
          )}

          {tab === 'radio' && (
            <div className="flex flex-col justify-between gap-3 py-1">
              <div className="rounded-xl bg-[#0b1824] p-3.5 border border-white/10 text-center">
                <div className="mx-auto mb-2 inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#27d3c6]/20 text-[#49e7db]">
                  <Radio className="h-5 w-5" />
                </div>
                <div className="text-sm font-semibold text-white">Vice Wave 88.4 FM</div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  {hud.radioEnabled ? 'Playing coastal synthwave' : 'Station paused'}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={onToggleRadio}
                  className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                    hud.radioEnabled
                      ? 'bg-[#27d3c6] text-slate-950 hover:bg-[#49e7db]'
                      : 'bg-white/12 text-white hover:bg-white/20'
                  }`}
                >
                  <Radio className="h-4 w-4" />
                  <span>{hud.radioEnabled ? 'Turn Radio Off (R)' : 'Play Vice Wave FM (R)'}</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleMute}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-white/18 cursor-pointer"
                >
                  {settings.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  <span>{settings.muted ? 'Unmute All Audio' : 'Mute All Audio'}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Bottom App Navigation Bar */}
        <div className="grid grid-cols-5 border-t border-white/10 bg-[#09131d]">
          {(
            [
              ['map', 'GPS', MapPin],
              ['spots', 'Spots', Compass],
              ['camera', 'Cam', Camera],
              ['garage', 'Ride', Car],
              ['radio', 'FM', Radio],
            ] as [PhoneTab, string, React.ComponentType<{ className?: string }>][]
          ).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-medium transition-colors cursor-pointer ${
                tab === key ? 'text-[#49e7db] bg-white/5' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
