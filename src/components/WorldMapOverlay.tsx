import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Compass,
  Map as MapIcon,
  Maximize2,
  Navigation,
  Route,
  X,
  ZoomIn,
} from 'lucide-react';
import { HudSnapshot, PoiCategory, VehicleKind } from '../game/types';
import {
  GRID_SIZE,
  POI_CATEGORY_META,
  REGION_GRID,
  REGION_META,
  TILE_SIZE,
  WORLD_MIN,
  WORLD_POIS,
  WORLD_ROAD_SEGMENTS,
} from '../game/worldGrid';

const VEHICLE_DOT_COLOR: Record<VehicleKind, string> = {
  car: '#ff6b5e',
  bike: '#2de0d3',
  suv: '#ffc145',
  supercar: '#5e9cff',
};

export const WORLD_LANDMARKS: Array<{
  name: string;
  subtitle: string;
  x: number;
  z: number;
}> = [
  { name: 'Vice Metro Hospital', subtitle: 'ER, reception, waiting lounge & doctors', x: -175, z: 138 },
  { name: 'Vice Metro Police HQ', subtitle: 'Precinct desk, offices, briefings & squad cars', x: -172, z: -242 },
  { name: 'West Palm Villa', subtitle: 'Large two-wing family villa (For Sale · $650)', x: -175, z: -296 },
  { name: 'Coral Key Residence', subtitle: 'Coastal small family house (For Sale · $350)', x: -198, z: -296 },
  { name: 'Sunset Palms Apartments', subtitle: 'Multi-story apartments & suite (For Sale · $850)', x: -188, z: 86 },
  { name: 'Palm Breeze Cottage', subtitle: 'Cozy starter cottage (For Sale · $250)', x: -196, z: 368 },
  { name: 'Ocean Fishing Pier', subtitle: 'Coastal boardwalk & surf overlook', x: 18, z: -120 },
  { name: 'Vice Motors Showroom', subtitle: 'Sports & coastal car gallery', x: -185, z: 32 },
  { name: 'Ocean Drive Petrol Station', subtitle: 'Drive-in fuel & nitro boost', x: -168, z: -18 },
  { name: 'Mega City Central Plaza', subtitle: 'Skyscraper downtown hub (-10km)', x: -10000, z: 0 },
  { name: 'Vice Olympic Sports Arena', subtitle: '65,000-seat stadium (-20km)', x: -20000, z: 0 },
  { name: 'Vice International Airport', subtitle: 'Runways, hangars & terminal (+20km)', x: 20000, z: 0 },
  { name: 'Grand Prix Racing Zone', subtitle: 'Asphalt speedway circuit (+10km,-20km)', x: 10000, z: -20000 },
  { name: 'Frostpeak Snow Mountains', subtitle: 'Alpine peaks & mountain roads (-10km,-40km)', x: -10000, z: -40000 },
  { name: 'Palmwood Village Square', subtitle: 'Countryside cottages & market (-30km,-20km)', x: -30000, z: -20000 },
  { name: 'Whispering Pines Forest', subtitle: 'Woodland trails & ranger cabin (-40km,-30km)', x: -40000, z: -30000 },
  { name: 'Sunstone Desert Oasis', subtitle: 'Dunes, mesas & oasis fuel (-40km,+10km)', x: -40000, z: 10000 },
  { name: 'Southport Industrial Zone', subtitle: 'Factories, rail yard & silos (-30km,+20km)', x: -30000, z: 20000 },
];

interface MiniMapProps {
  hud: HudSnapshot;
  onExpand: () => void;
}

export const MiniMap: React.FC<MiniMapProps> = ({ hud, onExpand }) => {
  const halfSpan = 210;
  const vx = hud.playerX - halfSpan;
  const vz = hud.playerZ - halfSpan;
  const size = halfSpan * 2;

  const wpDist = hud.waypoint
    ? Math.round(Math.hypot(hud.playerX - hud.waypoint.x, hud.playerZ - hud.waypoint.z))
    : null;

  const nearbyRoads = useMemo(() => {
    const pad = 600;
    return WORLD_ROAD_SEGMENTS.filter((seg) => {
      const minX = Math.min(seg.a.x, seg.b.x) - pad;
      const maxX = Math.max(seg.a.x, seg.b.x) + pad;
      const minZ = Math.min(seg.a.z, seg.b.z) - pad;
      const maxZ = Math.max(seg.a.z, seg.b.z) + pad;
      return hud.playerX >= minX && hud.playerX <= maxX && hud.playerZ >= minZ && hud.playerZ <= maxZ;
    });
  }, [hud.playerX, hud.playerZ]);

  const nearbyPois = useMemo(
    () => WORLD_POIS.filter((p) => Math.hypot(p.x - hud.playerX, p.z - hud.playerZ) < 420),
    [hud.playerX, hud.playerZ],
  );

  const routePointsAttr =
    hud.gpsRoute.length >= 2 ? hud.gpsRoute.map((pt) => `${pt.x},${pt.z}`).join(' ') : '';

  const regionColor = REGION_META[hud.regionId]?.mapColor ?? '#253340';

  return (
    <button
      type="button"
      onClick={onExpand}
      aria-label="Open 100-tile interactive world map"
      className="pointer-events-auto group relative flex flex-col overflow-hidden rounded-2xl bg-[#0b1824] border-2 border-white/20 shadow-2xl transition-colors hover:border-[#49e7db]/70 cursor-pointer shrink-0 w-[144px] sm:w-[168px]"
    >
      <div className="relative h-[116px] sm:h-[132px] w-full overflow-hidden bg-[#153042]">
        <svg viewBox={`${vx} ${vz} ${size} ${size}`} className="h-full w-full block">
          {/* Active Region Backdrop */}
          <rect x={vx - 50} y={vz - 50} width={size + 100} height={size + 100} fill={regionColor} opacity="0.55" />

          {/* Vice Shore Hub Detailed Landmarks */}
          <rect x="-340" y="-470" width="190" height="940" fill="#2e4538" />
          <rect x="-150" y="-470" width="121" height="940" fill="#253340" />
          <rect x="-124" y="14" width="70" height="92" rx="4" fill="#3a6b48" />
          <rect x="-212" y="-222" width="60" height="70" rx="4" fill="#465362" />
          <rect x="-29" y="-470" width="39" height="940" fill="#d4ba90" />
          <rect x="10" y="-470" width="720" height="940" fill="#187b9c" />

          {/* Core Vice Shore Streets */}
          <rect x="-228" y="-470" width="12" height="940" fill="#3c454f" />
          <rect x="-149" y="-470" width="14" height="940" fill="#3c454f" />
          <rect x="-44" y="-470" width="14" height="940" fill="#3c454f" />
          {[-260, -120, 0, 120, 260].map((cz) => (
            <rect key={cz} x="-230" y={cz - 6} width="200" height="12" fill="#3c454f" />
          ))}
          <rect x="-1" y="-122.7" width="38" height="5.4" fill="#8f6b47" />

          {/* Streamed Regional Highways, Bridges & Roads */}
          {nearbyRoads.map((seg) => (
            <line
              key={seg.id}
              x1={seg.a.x}
              y1={seg.a.z}
              x2={seg.b.x}
              y2={seg.b.z}
              stroke={
                seg.kind === 'bridge'
                  ? '#94a3b8'
                  : seg.kind === 'highway'
                    ? '#475569'
                    : seg.kind === 'mountain_road'
                      ? '#64748b'
                      : '#57534e'
              }
              strokeWidth={seg.width}
              strokeLinecap="round"
            />
          ))}

          {/* Nearby POIs (Petrol, Garage, Hospital, Police, Rail, Bus, Showroom, Sports) */}
          {nearbyPois.map((p) => (
            <circle
              key={p.id}
              cx={p.x}
              cy={p.z}
              r="7.5"
              fill={POI_CATEGORY_META[p.category].color}
              stroke="#09131d"
              strokeWidth="2.2"
            />
          ))}

          {/* Moving NPC Traffic, Ambulances & Police Units */}
          {hud.traffic.map((tc) => (
            <rect
              key={`tr-${tc.id}`}
              x={tc.x - (tc.isAmbulance || tc.isPolice ? 2.8 : 2.2)}
              y={tc.z - (tc.isAmbulance || tc.isPolice ? 4.2 : 3.6)}
              width={tc.isAmbulance || tc.isPolice ? '5.6' : '4.4'}
              height={tc.isAmbulance || tc.isPolice ? '8.4' : '7.2'}
              rx="1.2"
              fill={tc.isPolice ? '#3b82f6' : tc.isAmbulance ? '#ffffff' : '#e2e8f0'}
              stroke={tc.isPolice ? '#ffffff' : tc.isAmbulance ? '#ef4444' : 'none'}
              strokeWidth={tc.isAmbulance || tc.isPolice ? '1.8' : '0'}
              opacity="0.95"
            />
          ))}

          {/* Police Cruisers */}
          {hud.police.map((pc) => (
            <circle key={`pol-${pc.id}`} cx={pc.x} cy={pc.z} r="4.5" fill="#ef4444" stroke="#3b82f6" strokeWidth="2" />
          ))}

          {/* Drivable Player Vehicles */}
          {hud.vehicles.map((v) => (
            <circle
              key={v.kind}
              cx={v.x}
              cy={v.z}
              r="6.2"
              fill={VEHICLE_DOT_COLOR[v.kind]}
              stroke="#09131d"
              strokeWidth="1.8"
            />
          ))}

          {/* Active GPS Navigation Route Polyline */}
          {routePointsAttr && (
            <polyline
              points={routePointsAttr}
              fill="none"
              stroke={hud.activeJob ? '#fbbf24' : '#49e7db'}
              strokeWidth="5.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {hud.waypoint && (
            <circle
              cx={hud.waypoint.x}
              cy={hud.waypoint.z}
              r="9"
              fill={hud.activeJob ? '#fbbf24' : '#49e7db'}
              stroke="#09131d"
              strokeWidth="2.5"
            />
          )}

          {/* Player Directional Marker */}
          <g
            transform={`translate(${hud.playerX}, ${hud.playerZ}) rotate(${
              (-hud.playerYaw * 180) / Math.PI + 180
            })`}
          >
            <polygon points="0,-13 9.5,10 0,4.5 -9.5,10" fill="#ffffff" stroke="#09131d" strokeWidth="2.2" />
          </g>
        </svg>

        <div className="absolute top-1.5 left-1.5 rounded bg-[#09131d]/90 px-1.5 py-0.5 text-[9px] font-semibold tracking-wider text-[#49e7db] border border-white/15">
          T[{hud.tileCol},{hud.tileRow}]
        </div>
        <div className="absolute top-1.5 right-1.5 rounded bg-[#09131d]/90 p-1 text-slate-200 border border-white/15 group-hover:text-[#49e7db]">
          <Maximize2 className="h-2.5 w-2.5" />
        </div>
      </div>

      <div className="flex items-center justify-between bg-[#09131d] px-2.5 py-1.5 text-[10px] border-t border-white/10">
        <span className="truncate font-medium text-white">
          {wpDist !== null
            ? `${hud.waypoint?.label} (${wpDist >= 1000 ? `${(wpDist / 1000).toFixed(1)}km` : `${wpDist}m`})`
            : hud.regionLabel}
        </span>
        <span className="ml-1.5 shrink-0 font-mono-tabular text-[#49e7db]">Tab</span>
      </div>
    </button>
  );
};

type MapTab = 'world' | 'local' | 'guide';
type FilterCat = 'all' | PoiCategory;

interface FullWorldMapModalProps {
  hud: HudSnapshot;
  onClose: () => void;
  onSummonVehicle: (kind: VehicleKind) => void;
  onFastTravel: (x: number, z: number, label?: string) => void;
  onSetWaypoint: (x: number, z: number, label: string) => void;
  onClearWaypoint: () => void;
}

export const FullWorldMapModal: React.FC<FullWorldMapModalProps> = ({
  hud,
  onClose,
  onSummonVehicle,
  onFastTravel,
  onSetWaypoint,
  onClearWaypoint,
}) => {
  const [tab, setTab] = useState<MapTab>('world');
  const [clickAction, setClickAction] = useState<'gps' | 'teleport'>('gps');
  const [catFilter, setCatFilter] = useState<FilterCat>('all');

  // 100-Tile World coordinates: [-55,000 .. +45,000] mapped into SVG [0 .. 600]
  const toWorldSvgX = (x: number) => ((x - WORLD_MIN) / (GRID_SIZE * TILE_SIZE)) * 600;
  const toWorldSvgY = (z: number) => ((z - WORLD_MIN) / (GRID_SIZE * TILE_SIZE)) * 600;

  // Local GPS Sector view around player (2400m x 1600m)
  const localSpanX = 1200;
  const localSpanZ = 800;
  const lvx = hud.playerX - localSpanX;
  const lvz = hud.playerZ - localSpanZ;

  const handleWorldSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;
    const worldX = WORLD_MIN + relX * GRID_SIZE * TILE_SIZE;
    const worldZ = WORLD_MIN + relY * GRID_SIZE * TILE_SIZE;
    if (clickAction === 'gps') {
      onSetWaypoint(worldX, worldZ, 'Map GPS Pin');
    } else {
      onFastTravel(worldX, worldZ, 'World Map Point');
      onClose();
    }
  };

  const handleLocalSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;
    const worldX = lvx + relX * localSpanX * 2;
    const worldZ = lvz + relY * localSpanZ * 2;
    if (clickAction === 'gps') {
      onSetWaypoint(worldX, worldZ, 'Sector GPS Pin');
    } else {
      onFastTravel(worldX, worldZ, 'Local Sector Point');
      onClose();
    }
  };

  const filteredPois = useMemo(() => {
    if (catFilter === 'all') return WORLD_POIS;
    return WORLD_POIS.filter((p) => p.category === catFilter);
  }, [catFilter]);

  const worldRouteAttr =
    hud.gpsRoute.length >= 2
      ? hud.gpsRoute.map((pt) => `${toWorldSvgX(pt.x)},${toWorldSvgY(pt.z)}`).join(' ')
      : '';
  const localRouteAttr =
    hud.gpsRoute.length >= 2 ? hud.gpsRoute.map((pt) => `${pt.x},${pt.z}`).join(' ') : '';

  return (
    <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#061018]/84 p-3 md:p-5">
      <div className="w-full max-w-6xl max-h-[94vh] flex flex-col rounded-2xl bg-[#0c1722] text-white border border-white/20 shadow-2xl overflow-hidden">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#09131d] px-4 py-3 border-b border-white/12">
          <div className="flex items-center gap-2.5">
            <MapIcon className="h-5 w-5 text-[#49e7db]" />
            <div>
              <h2 className="font-display text-lg md:text-xl font-bold tracking-wide text-white leading-none">
                100-TILE OPEN WORLD ATLAS · 100 km × 100 km
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-300">
                10×10 Tiles (10 km each) · Active Tile [{hud.tileCol},{hud.tileRow}] {hud.regionLabel} · Streaming {hud.loadedChunks} Chunks (LOD0:{hud.activeLodCounts.lod0} / LOD1:{hud.activeLodCounts.lod1} / LOD2:{hud.activeLodCounts.lod2})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTab('world')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                tab === 'world' ? 'bg-[#27d3c6] text-slate-950' : 'bg-white/10 text-slate-200 hover:bg-white/20'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" />
              <span>100-Tile World</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('local')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                tab === 'local' ? 'bg-[#27d3c6] text-slate-950' : 'bg-white/10 text-slate-200 hover:bg-white/20'
              }`}
            >
              <ZoomIn className="h-3.5 w-3.5" />
              <span>Local GPS</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('guide')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                tab === 'guide' ? 'bg-[#27d3c6] text-slate-950' : 'bg-white/10 text-slate-200 hover:bg-white/20'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Architecture &amp; Beginner Guide</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close world map"
              className="ml-1 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-slate-200 hover:bg-white/20 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Main Content */}
        {tab === 'guide' ? (
          <div className="overflow-y-auto p-5 bg-[#0e1e2c] grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-200 leading-relaxed">
            <div className="rounded-xl bg-[#09131d] p-4 border border-white/12">
              <h3 className="font-display text-base font-bold text-[#49e7db] mb-2">
                How This Explorable 100-Tile World Works (Live in Browser)
              </h3>
              <ol className="list-decimal list-inside space-y-2">
                <li>
                  <strong>Step 1 — 100-Tile Coordinate Grid (`worldGrid.ts`):</strong> The 100 km × 100 km map is divided into a 10×10 grid (`GRID_SIZE = 10`, `TILE_SIZE = 10,000 m`). Tile `[5,5]` is centered on Vice Shore Beach `(0,0)` so you spawn directly inside a detailed coastal hub and can drive outward in any direction.
                </li>
                <li>
                  <strong>Step 2 — 10 Distinct Regions &amp; Smooth Biome Blending:</strong> Each tile maps to one of 10 regions (Mega City, Beach, Village, Forest, Snow Mountains, Desert, Industrial Zone, Airport, Racing Zone, Sports Arena) with smooth bilinear height interpolation across tile borders.
                </li>
                <li>
                  <strong>Step 3 — Connected Roads, Bridges &amp; A* GPS:</strong> Highways, city avenues, village lanes, Grand Bay suspension bridges, and graded mountain roads connect all 100 tiles. Clicking any POI runs an A* pathfinder to draw the route on the GPS mini-map, atlas, and 3D ground chevrons.
                </li>
                <li>
                  <strong>Step 4 — Additive Streaming &amp; 3-Tier LOD (`worldStreamer.ts`):</strong> Around the player, 500 m × 500 m chunks load dynamically (max 2 chunks/frame): <strong>LOD 0</strong> (&lt;950 m) builds full buildings &amp; colliders, <strong>LOD 1</strong> (&lt;2.3 km) builds mid-poly silhouettes, <strong>LOD 2</strong> (&lt;4.2 km) renders horizon terrain, and chunks &gt;4.6 km dispose cleanly.
                </li>
                <li>
                  <strong>Step 5 — Offline Play &amp; Cross-Platform Support:</strong> Service Worker caching (`vite-plugin-pwa`) + localStorage saves let you install and play offline on Android, iOS, Windows, and macOS.
                </li>
              </ol>
            </div>

            <div className="rounded-xl bg-[#09131d] p-4 border border-white/12">
              <h3 className="font-display text-base font-bold text-amber-300 mb-2">
                Beginner Blueprint for Unity 6 (Terrain + Addressables + Additive Scenes + LOD)
              </h3>
              <ol className="list-decimal list-inside space-y-2">
                <li>
                  <strong>100 Terrain Tiles (10×10 km each):</strong> In Unity 6, start with <em>Terrain Tools → Create Neighbor Terrains</em> or generate a 10×10 grid of `TerrainData` assets (`10000 × 10000 m` each). Build Region `[5,5]` (Beach + Mega City) first and test driving physics before cloning/sculpting the other 99 tiles.
                </li>
                <li>
                  <strong>Additive Scene Streaming (`Addressables`):</strong> Save each 10×10 km tile as its own sub-scene (`Tile_C_R.unity`), mark each scene as an <strong>Addressable</strong>, and stream the nearest 3×3 tiles using `Addressables.LoadSceneAsync(key, LoadSceneMode.Additive)` and unload distant tiles via `UnloadSceneAsync`.
                </li>
                <li>
                  <strong>3-Tier `LODGroup` &amp; `Terrain.basemapDistance`:</strong> Attach a `LODGroup` component to every building, showroom, stadium, and tree prefab (`LOD0` 0–300m, `LOD1` 300–900m, `LOD2` billboard/impostor &gt;900m, Culled &gt;2.5km), and enable GPU Instancing on foliage/rocks.
                </li>
                <li>
                  <strong>Roads, Bridges &amp; POIs:</strong> Use Unity <em>Splines</em> + Road meshes on a dedicated spline layer so terrain height conforms smoothly under highways and mountain switchbacks, and place Trigger Colliders at Petrol Stations &amp; Garages.
                </li>
                <li>
                  <strong>Platform Optimization (Android, iOS, Windows, macOS):</strong> Use URP (Universal Render Pipeline) with Forward+ on Desktop and Balanced Mobile URP on Android/iOS, ASTC texture compression, Occlusion Culling, and IL2CPP builds.
                </li>
              </ol>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_310px] min-h-0 flex-1 overflow-hidden">
            {/* Interactive Map Canvas */}
            <div className="p-3 md:p-4 bg-[#0e1e2c] flex flex-col justify-between overflow-y-auto">
              {/* Click Action Bar */}
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-300">Map Click Mode:</span>
                  <button
                    type="button"
                    onClick={() => setClickAction('gps')}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                      clickAction === 'gps' ? 'bg-[#27d3c6] text-slate-950' : 'bg-white/10 text-slate-200'
                    }`}
                  >
                    <Route className="h-3 w-3" />
                    <span>Set GPS Route</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setClickAction('teleport')}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                      clickAction === 'teleport' ? 'bg-amber-300 text-slate-950' : 'bg-white/10 text-slate-200'
                    }`}
                  >
                    <Navigation className="h-3 w-3" />
                    <span>Fast Travel</span>
                  </button>
                </div>

                {hud.waypoint && (
                  <div className="flex items-center gap-2">
                    <span className="text-[#49e7db] font-medium">
                      GPS: {hud.waypoint.label} {hud.gpsNextInstruction ? `· ${hud.gpsNextInstruction}` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={onClearWaypoint}
                      className="rounded bg-rose-500/25 px-2 py-0.5 text-[10px] font-semibold text-rose-200 hover:bg-rose-500/40 cursor-pointer"
                    >
                      Clear Route
                    </button>
                  </div>
                )}
              </div>

              {tab === 'world' ? (
                <div className="relative overflow-hidden rounded-xl border border-white/15 bg-[#0a1926] aspect-square max-h-[540px] mx-auto w-full max-w-[540px]">
                  <svg
                    viewBox="0 0 600 600"
                    onClick={handleWorldSvgClick}
                    className="w-full h-full block cursor-crosshair"
                    role="img"
                    aria-label="Interactive 100-Tile 100km x 100km World Map"
                  >
                    {/* 10 x 10 Region Tiles */}
                    {REGION_GRID.map((rowArr, r) =>
                      rowArr.map((reg, c) => {
                        const isPlayerTile = hud.tileCol === c && hud.tileRow === r;
                        return (
                          <g key={`tile-${c}-${r}`}>
                            <rect
                              x={c * 60}
                              y={r * 60}
                              width="60"
                              height="60"
                              fill={REGION_META[reg].mapColor}
                              fillOpacity={isPlayerTile ? 0.95 : 0.78}
                              stroke={isPlayerTile ? '#49e7db' : '#09131d'}
                              strokeWidth={isPlayerTile ? 1.8 : 0.7}
                            />
                            <text x={c * 60 + 3} y={r * 60 + 10} fill="#ffffff" fillOpacity="0.55" fontSize="6.5" fontWeight="700">
                              {c},{r}
                            </text>
                          </g>
                        );
                      }),
                    )}

                    {/* All Inter-Regional Highways, Bridges & Mountain Roads */}
                    {WORLD_ROAD_SEGMENTS.map((seg) => (
                      <line
                        key={seg.id}
                        x1={toWorldSvgX(seg.a.x)}
                        y1={toWorldSvgY(seg.a.z)}
                        x2={toWorldSvgX(seg.b.x)}
                        y2={toWorldSvgY(seg.b.z)}
                        stroke={
                          seg.kind === 'bridge'
                            ? '#e2e8f0'
                            : seg.kind === 'highway'
                              ? '#fbbf24'
                              : seg.kind === 'mountain_road'
                                ? '#7dd3fc'
                                : '#cbd5e1'
                        }
                        strokeWidth={seg.kind === 'highway' ? 2.1 : 1.3}
                        strokeOpacity="0.8"
                      />
                    ))}

                    {/* Filtered POIs */}
                    {filteredPois.map((poi) => (
                      <g
                        key={poi.id}
                        className="cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (clickAction === 'gps') {
                            onSetWaypoint(poi.x, poi.z, poi.name);
                          } else {
                            onFastTravel(poi.x, poi.z, poi.name);
                            onClose();
                          }
                        }}
                      >
                        <circle
                          cx={toWorldSvgX(poi.x)}
                          cy={toWorldSvgY(poi.z)}
                          r={poi.category === 'region' ? 5.2 : 3.6}
                          fill={POI_CATEGORY_META[poi.category].color}
                          stroke="#09131d"
                          strokeWidth="1.2"
                        />
                        {poi.category === 'region' && (
                          <text
                            x={toWorldSvgX(poi.x)}
                            y={toWorldSvgY(poi.z) - 7}
                            textAnchor="middle"
                            fill="#ffffff"
                            fontSize="7"
                            fontWeight="800"
                            stroke="#09131d"
                            strokeWidth="2"
                            paintOrder="stroke"
                          >
                            {REGION_META[poi.region].label}
                          </text>
                        )}
                      </g>
                    ))}

                    {/* GPS Navigation Route Polyline */}
                    {worldRouteAttr && (
                      <polyline
                        points={worldRouteAttr}
                        fill="none"
                        stroke="#49e7db"
                        strokeWidth="3"
                        strokeDasharray="6 3"
                        strokeLinecap="round"
                      />
                    )}

                    {/* Waypoint Pin */}
                    {hud.waypoint && (
                      <circle
                        cx={toWorldSvgX(hud.waypoint.x)}
                        cy={toWorldSvgY(hud.waypoint.z)}
                        r="6"
                        fill="#49e7db"
                        stroke="#09131d"
                        strokeWidth="1.8"
                      />
                    )}

                    {/* Player Arrow */}
                    <g
                      transform={`translate(${toWorldSvgX(hud.playerX)}, ${toWorldSvgY(hud.playerZ)}) rotate(${
                        (-hud.playerYaw * 180) / Math.PI + 180
                      })`}
                    >
                      <polygon points="0,-8 6,6 0,2.8 -6,6" fill="#ffffff" stroke="#09131d" strokeWidth="1.4" />
                    </g>
                  </svg>
                </div>
              ) : (
                <div className="relative overflow-hidden rounded-xl border border-white/15 bg-[#153042] aspect-[3/2] max-h-[500px] w-full">
                  <svg
                    viewBox={`${lvx} ${lvz} ${localSpanX * 2} ${localSpanZ * 2}`}
                    onClick={handleLocalSvgClick}
                    className="w-full h-full block cursor-crosshair"
                    role="img"
                    aria-label="Local Sector GPS View"
                  >
                    <rect
                      x={lvx - 100}
                      y={lvz - 100}
                      width={localSpanX * 2 + 200}
                      height={localSpanZ * 2 + 200}
                      fill={REGION_META[hud.regionId].mapColor}
                      opacity="0.45"
                    />
                    <rect x="-340" y="-470" width="190" height="940" fill="#2e4538" />
                    <rect x="-150" y="-470" width="121" height="940" fill="#253340" />
                    <rect x="-29" y="-470" width="39" height="940" fill="#d4ba90" />
                    <rect x="10" y="-470" width="720" height="940" fill="#187b9c" />

                    {WORLD_ROAD_SEGMENTS.map((seg) => (
                      <line
                        key={seg.id}
                        x1={seg.a.x}
                        y1={seg.a.z}
                        x2={seg.b.x}
                        y2={seg.b.z}
                        stroke={seg.kind === 'bridge' ? '#cbd5e1' : '#475569'}
                        strokeWidth={seg.width}
                        strokeLinecap="round"
                      />
                    ))}

                    {filteredPois.map((poi) => (
                      <g key={`l-${poi.id}`}>
                        <circle
                          cx={poi.x}
                          cy={poi.z}
                          r="16"
                          fill={POI_CATEGORY_META[poi.category].color}
                          stroke="#09131d"
                          strokeWidth="4"
                        />
                        <text
                          x={poi.x}
                          y={poi.z - 22}
                          textAnchor="middle"
                          fill="#ffffff"
                          fontSize="24"
                          fontWeight="700"
                          stroke="#09131d"
                          strokeWidth="6"
                          paintOrder="stroke"
                        >
                          {poi.name}
                        </text>
                      </g>
                    ))}

                    {hud.vehicles.map((v) => (
                      <circle
                        key={`lv-${v.kind}`}
                        cx={v.x}
                        cy={v.z}
                        r="14"
                        fill={VEHICLE_DOT_COLOR[v.kind]}
                        stroke="#09131d"
                        strokeWidth="4"
                      />
                    ))}

                    {localRouteAttr && (
                      <polyline
                        points={localRouteAttr}
                        fill="none"
                        stroke="#49e7db"
                        strokeWidth="12"
                        strokeLinecap="round"
                      />
                    )}

                    <g
                      transform={`translate(${hud.playerX}, ${hud.playerZ}) rotate(${
                        (-hud.playerYaw * 180) / Math.PI + 180
                      })`}
                    >
                      <polygon points="0,-28 20,22 0,10 -20,22" fill="#ffffff" stroke="#09131d" strokeWidth="4" />
                    </g>
                  </svg>
                </div>
              )}

              {/* Region Color Legend */}
              <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-300">
                {Object.values(REGION_META).map((rm) => (
                  <span key={rm.id} className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-sm border border-white/25" style={{ backgroundColor: rm.mapColor }} />
                    {rm.label}
                  </span>
                ))}
              </div>
            </div>

            {/* Right Sidebar: Filterable Locations + Vehicle Summon */}
            <div className="flex flex-col justify-between gap-3 border-t lg:border-t-0 lg:border-l border-white/12 bg-[#09131d] p-3.5 min-h-0 overflow-hidden">
              <div className="flex flex-col min-h-0 flex-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  <Compass className="h-3.5 w-3.5 text-[#49e7db]" />
                  <span>Regions, Services &amp; POIs ({filteredPois.length})</span>
                </div>

                {/* Category Filter Chips */}
                <div className="flex flex-wrap gap-1 mb-2.5">
                  {(
                    [
                      ['all', 'All'],
                      ['region', 'Regions'],
                      ['petrol', 'Petrol'],
                      ['garage', 'Garage'],
                      ['hospital', 'Hospital'],
                      ['police', 'Police'],
                      ['railway', 'Rail'],
                      ['bus', 'Bus'],
                      ['showroom', 'Showroom'],
                      ['sports', 'Sports'],
                      ['shop', 'Mall'],
                      ['supermarket', 'Market'],
                      ['restaurant', 'Dining'],
                      ['hotel', 'Hotel'],
                      ['bank', 'Bank'],
                      ['school', 'School'],
                      ['residential', 'Homes'],
                      ['airport', 'Airport'],
                    ] as [FilterCat, string][]
                  ).map(([cat, label]) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCatFilter(cat)}
                      className={`rounded px-2 py-0.5 text-[10px] font-semibold cursor-pointer ${
                        catFilter === cat
                          ? 'bg-[#27d3c6] text-slate-950'
                          : 'bg-white/8 text-slate-300 hover:bg-white/16'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Scrollable POI List */}
                <div className="flex flex-col gap-1.5 overflow-y-auto pr-1 min-h-0 flex-1">
                  {filteredPois.map((poi) => {
                    const distM = Math.round(Math.hypot(hud.playerX - poi.x, hud.playerZ - poi.z));
                    const distLabel = distM >= 1000 ? `${(distM / 1000).toFixed(1)}km` : `${distM}m`;
                    return (
                      <div
                        key={poi.id}
                        className="rounded-lg bg-white/6 px-2.5 py-2 border border-white/8 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className="h-2 w-2 rounded-full shrink-0"
                              style={{ backgroundColor: POI_CATEGORY_META[poi.category].color }}
                            />
                            <span className="truncate text-[11px] font-semibold text-white">{poi.name}</span>
                          </div>
                          <div className="text-[9px] text-slate-400 truncate">
                            T[{poi.tileCol},{poi.tileRow}] · {REGION_META[poi.region].label} · {distLabel}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onSetWaypoint(poi.x, poi.z, poi.name)}
                            className="rounded bg-[#27d3c6]/20 px-1.5 py-1 text-[10px] font-semibold text-[#49e7db] hover:bg-[#27d3c6]/35 cursor-pointer"
                            title="Set GPS Route"
                          >
                            GPS
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onFastTravel(poi.x, poi.z, poi.name);
                              onClose();
                            }}
                            className="rounded bg-white/12 px-1.5 py-1 text-[10px] font-semibold text-white hover:bg-white/22 cursor-pointer"
                            title="Fast Travel"
                          >
                            Go
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 border-t border-white/10">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  Summon Vehicle
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {hud.vehicles.map((v) => (
                    <button
                      key={v.kind}
                      type="button"
                      onClick={() => {
                        onSummonVehicle(v.kind);
                        onClose();
                      }}
                      className="flex items-center gap-1.5 rounded-lg bg-white/8 px-2 py-1.5 text-[11px] font-medium text-white hover:bg-white/16 transition-colors cursor-pointer"
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: VEHICLE_DOT_COLOR[v.kind] }}
                      />
                      <span className="truncate">{v.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
