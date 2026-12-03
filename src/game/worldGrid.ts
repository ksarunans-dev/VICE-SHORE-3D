import * as THREE from 'three';
import { groundHeightAt } from './terrain';
import { GpsRoutePoint, PoiCategory, RegionId, RoadKind, WorldPoi } from './types';

export const GRID_SIZE = 10;
export const TILE_SIZE = 10_000; // 10 km x 10 km per tile
export const WORLD_MIN = -55_000; // Tile (0,0) starts at (-55km, -55km)
export const WORLD_MAX = 45_000; // Tile (9,9) ends at (+45km, +45km) => 100 km x 100 km total
// Note: Tile (5, 5) spans [-5000..+5000, -5000..+5000], centered at (0, 0) where Vice Shore Beach starts!

export interface RegionMeta {
  id: RegionId;
  label: string;
  mapColor: string;
  groundHex: number;
  accentHex: number;
  description: string;
}

export const REGION_META: Record<RegionId, RegionMeta> = {
  beach: {
    id: 'beach',
    label: 'Beach',
    mapColor: '#d9bf8e',
    groundHex: 0xdec7a0,
    accentHex: 0x26c7bd,
    description: 'Sunlit coastline, fishing pier, resorts, and Atlantic boardwalk.',
  },
  megacity: {
    id: 'megacity',
    label: 'Mega City',
    mapColor: '#364d63',
    groundHex: 0xa6a39c,
    accentHex: 0x4da6ff,
    description: 'High-rise downtown skyline, shops, hospitals, showrooms, and transit.',
  },
  village: {
    id: 'village',
    label: 'Village',
    mapColor: '#6d9454',
    groundHex: 0x7da35d,
    accentHex: 0xe6a15c,
    description: 'Countryside cottages, farm markets, clinic, and scenic lanes.',
  },
  forest: {
    id: 'forest',
    label: 'Forest',
    mapColor: '#2a6342',
    groundHex: 0x456b42,
    accentHex: 0x74c476,
    description: 'Dense pine & oak groves, ranger cabins, and winding woodland trails.',
  },
  snow: {
    id: 'snow',
    label: 'Snow Mountains',
    mapColor: '#cbdce8',
    groundHex: 0xeef5fa,
    accentHex: 0x7dd3fc,
    description: 'High-altitude alpine peaks, ski lodges, and switchback mountain roads.',
  },
  desert: {
    id: 'desert',
    label: 'Desert',
    mapColor: '#c98e4e',
    groundHex: 0xd6a469,
    accentHex: 0xf59e0b,
    description: 'Golden sand dunes, red-rock mesas, canyon highways, and oasis fuel stops.',
  },
  industrial: {
    id: 'industrial',
    label: 'Industrial Zone',
    mapColor: '#5c5855',
    groundHex: 0x807b74,
    accentHex: 0xf97316,
    description: 'Heavy factories, freight rail yard, fuel silos, and logistics depots.',
  },
  airport: {
    id: 'airport',
    label: 'Airport',
    mapColor: '#4c5f73',
    groundHex: 0x9aa3ad,
    accentHex: 0x38bdf8,
    description: 'Vice International Airport with paved runways, tower, hangars, and terminal.',
  },
  racing: {
    id: 'racing',
    label: 'Racing Zone',
    mapColor: '#8c3b4a',
    groundHex: 0x6b7075,
    accentHex: 0xf43f5e,
    description: 'Grand Prix speedway circuit, pit garages, grandstands, and showroom.',
  },
  sports: {
    id: 'sports',
    label: 'Sports Arena',
    mapColor: '#2f7a6d',
    groundHex: 0x5c8c58,
    accentHex: 0x34d399,
    description: 'Olympic Stadium bowl, floodlight towers, outdoor courts, and fan plaza.',
  },
};

/**
 * 10 x 10 Tile Region Map (row 0 = North -55..-45km, row 9 = South +35..+45km;
 * col 0 = West -55..-45km, col 9 = East +35..+45km).
 * Total: 100 tiles, each 10 km x 10 km.
 */
export const REGION_GRID: RegionId[][] = [
  // col: 0         1           2           3           4           5           6           7           8         9
  ['forest', 'forest', 'snow', 'snow', 'snow', 'snow', 'snow', 'snow', 'forest', 'beach'], // row 0 (-55..-45km)
  ['forest', 'forest', 'snow', 'snow', 'snow', 'snow', 'snow', 'forest', 'forest', 'beach'], // row 1 (-45..-35km)
  ['forest', 'forest', 'forest', 'village', 'village', 'megacity', 'racing', 'racing', 'beach', 'beach'], // row 2 (-35..-25km)
  ['forest', 'village', 'village', 'village', 'megacity', 'megacity', 'racing', 'racing', 'beach', 'beach'], // row 3 (-25..-15km)
  ['desert', 'village', 'village', 'sports', 'megacity', 'megacity', 'sports', 'racing', 'beach', 'beach'], // row 4 (-15..-5km)
  ['desert', 'desert', 'village', 'sports', 'megacity', 'beach', 'megacity', 'airport', 'beach', 'beach'], // row 5 (-5..+5km) <-- Tile (5,5) is Origin!
  ['desert', 'desert', 'industrial', 'sports', 'megacity', 'megacity', 'airport', 'airport', 'beach', 'beach'], // row 6 (+5..+15km)
  ['desert', 'desert', 'industrial', 'industrial', 'industrial', 'megacity', 'airport', 'airport', 'beach', 'beach'], // row 7 (+15..+25km)
  ['desert', 'industrial', 'industrial', 'industrial', 'industrial', 'industrial', 'airport', 'beach', 'beach', 'beach'], // row 8 (+25..+35km)
  ['desert', 'desert', 'industrial', 'village', 'village', 'sports', 'beach', 'beach', 'beach', 'beach'], // row 9 (+35..+45km)
];

export function tileFromWorld(x: number, z: number): { col: number; row: number } {
  const col = THREE.MathUtils.clamp(Math.floor((x - WORLD_MIN) / TILE_SIZE), 0, GRID_SIZE - 1);
  const row = THREE.MathUtils.clamp(Math.floor((z - WORLD_MIN) / TILE_SIZE), 0, GRID_SIZE - 1);
  return { col, row };
}

export function tileCenter(col: number, row: number): { x: number; z: number } {
  return {
    x: WORLD_MIN + (col + 0.5) * TILE_SIZE,
    z: WORLD_MIN + (row + 0.5) * TILE_SIZE,
  };
}

export function getRegionAt(x: number, z: number): RegionId {
  // Within Tile (5,5) Vice Shore Hub: east of Ocean Drive is Beach, west is Mega City
  if (x >= -1500 && x <= 1000 && z >= -1500 && z <= 1500) {
    return x < -29 ? 'megacity' : 'beach';
  }
  const { col, row } = tileFromWorld(x, z);
  return REGION_GRID[row][col];
}

export interface RoadNode {
  id: string;
  x: number;
  z: number;
  label?: string;
}

export interface RoadSegment {
  id: string;
  a: RoadNode;
  b: RoadNode;
  kind: RoadKind;
  width: number;
}

export const WORLD_ROAD_NODES: RoadNode[] = [];
export const WORLD_ROAD_SEGMENTS: RoadSegment[] = [];

const _nodeMap = new Map<string, RoadNode>();
function ensureNode(id: string, x: number, z: number, label?: string): RoadNode {
  const existing = _nodeMap.get(id);
  if (existing) return existing;
  const node: RoadNode = { id, x, z, label };
  _nodeMap.set(id, node);
  WORLD_ROAD_NODES.push(node);
  return node;
}

function addRoadSeg(a: RoadNode, b: RoadNode, kind: RoadKind, width?: number): void {
  const defaultWidth =
    kind === 'highway'
      ? 22
      : kind === 'bridge'
        ? 16
        : kind === 'city_road'
          ? 14
          : kind === 'mountain_road'
            ? 12
            : 10;
  WORLD_ROAD_SEGMENTS.push({
    id: `${a.id}__${b.id}`,
    a,
    b,
    kind,
    width: width ?? defaultWidth,
  });
}

// Build 10x10 Tile Spine Road Network + Core Vice Shore Hub Connectors
(function initRoadNetwork() {
  // 1. Tile Center Nodes (T_col_row) for all 100 tiles
  // Note: Tile (5,5) center is (0,0), slightly shifted to x=-142 (Sunset Blvd) so the beach sand stays clear!
  for (let row = 0; row < GRID_SIZE; row++) {
    for (let col = 0; col < GRID_SIZE; col++) {
      const c = tileCenter(col, row);
      const nx = col === 5 && row === 5 ? -142 : c.x;
      const nz = col === 5 && row === 5 ? 0 : c.z;
      ensureNode(`T_${col}_${row}`, nx, nz, `Tile [${col},${row}] ${REGION_META[REGION_GRID[row][col]].label}`);
    }
  }

  // 2. Vice Shore Core Hub Connectors (connecting existing streets cleanly to the 100-tile grid!)
  const nNorthGate = ensureNode('CORE_N', -142, -480, 'North Coastal Interchange');
  const nSouthGate = ensureNode('CORE_S', -142, 480, 'South Coastal Interchange');
  const nWestGate = ensureNode('CORE_W', -520, 0, 'West Mega City Expressway');
  const nEastBridgeN = ensureNode('BRIDGE_NE', 900, -480, 'North Bay Bridge East');
  const nEastBridgeS = ensureNode('BRIDGE_SE', 900, 480, 'South Bay Bridge East');

  const coreCenter = _nodeMap.get('T_5_5')!;
  addRoadSeg(coreCenter, nNorthGate, 'city_road', 14);
  addRoadSeg(coreCenter, nSouthGate, 'city_road', 14);
  addRoadSeg(coreCenter, nWestGate, 'city_road', 14);

  // Grand Bay Suspension Bridges crossing over the eastern Vice Shore bay channel (x = -37..+900)
  const oceanDriveN = ensureNode('OD_N', -37, -480);
  const oceanDriveS = ensureNode('OD_S', -37, 480);
  addRoadSeg(nNorthGate, oceanDriveN, 'city_road', 14);
  addRoadSeg(nSouthGate, oceanDriveS, 'city_road', 14);
  addRoadSeg(oceanDriveN, nEastBridgeN, 'bridge', 16);
  addRoadSeg(oceanDriveS, nEastBridgeS, 'bridge', 16);

  // Connect Core West & East bridges to surrounding tile highways
  const t45 = _nodeMap.get('T_4_5')!;
  const t65 = _nodeMap.get('T_6_5')!;
  const t54 = _nodeMap.get('T_5_4')!;
  const t56 = _nodeMap.get('T_5_6')!;
  addRoadSeg(nWestGate, t45, 'highway', 22);
  addRoadSeg(nEastBridgeN, t65, 'highway', 22);
  addRoadSeg(nEastBridgeS, t65, 'highway', 22);
  addRoadSeg(nNorthGate, t54, 'highway', 22);
  addRoadSeg(nSouthGate, t56, 'highway', 22);

  // 3. Connect all 100 Tile Hubs (North-South and East-West)
  for (let row = 0; row < GRID_SIZE; row++) {
    for (let col = 0; col < GRID_SIZE; col++) {
      const curr = _nodeMap.get(`T_${col}_${row}`)!;
      const regA = REGION_GRID[row][col];

      // East neighbor
      if (col < GRID_SIZE - 1) {
        if (!(col === 5 && row === 5) && !(col === 4 && row === 5)) {
          const next = _nodeMap.get(`T_${col + 1}_${row}`)!;
          const regB = REGION_GRID[row][col + 1];
          const kind: RoadKind =
            regA === 'snow' || regB === 'snow'
              ? 'mountain_road'
              : regA === 'beach' && regB === 'beach' && col >= 7
                ? 'bridge'
                : regA === 'village' || regB === 'village' || regA === 'forest' || regB === 'forest'
                  ? 'village_road'
                  : 'highway';
          addRoadSeg(curr, next, kind);
        }
      }

      // South neighbor
      if (row < GRID_SIZE - 1) {
        if (!(col === 5 && (row === 4 || row === 5))) {
          const next = _nodeMap.get(`T_${col}_${row + 1}`)!;
          const regB = REGION_GRID[row + 1][col];
          const kind: RoadKind =
            regA === 'snow' || regB === 'snow'
              ? 'mountain_road'
              : regA === 'village' && regB === 'village'
                ? 'village_road'
                : col === 4 || col === 5 || row === 4 || row === 5
                  ? 'highway'
                  : regA === 'megacity' || regB === 'megacity' || regA === 'airport' || regA === 'racing'
                    ? 'highway'
                    : 'village_road';
          addRoadSeg(curr, next, kind);
        }
      }
    }
  }
})();

/**
 * Curated 44+ Named POIs across all 10 regions (buildings, shops, petrol, garages,
 * hospitals, police stations, railway stations, bus terminals, vehicle showrooms, sports arena).
 */
export const WORLD_POIS: WorldPoi[] = (() => {
  const raw: Array<Omit<WorldPoi, 'tileCol' | 'tileRow'>> = [
    // --- Starting Hub: Tile (5, 5) Vice Shore Beach & Downtown ---
    { id: 'poi-pier', name: 'Ocean Fishing Pier', category: 'region', region: 'beach', x: 18, z: -120, subtitle: 'Coastal wooden pier & surf overlook' },
    { id: 'poi-park', name: 'Sunset Central Park', category: 'sports', region: 'megacity', x: -90, z: 60, subtitle: 'Fountain plaza & shaded park' },
    { id: 'poi-helipad', name: 'Bayshore Helipad Plaza', category: 'region', region: 'megacity', x: -178, z: -182, subtitle: 'Rescue chopper pad & stunt ramp' },
    { id: 'poi-lighthouse', name: 'North Cove Lighthouse', category: 'region', region: 'beach', x: -4, z: -345, subtitle: 'Coastal beacon & north cove' },
    { id: 'poi-volleyball', name: 'South Volleyball Beach', category: 'sports', region: 'beach', x: -12, z: 245, subtitle: 'Beach volleyball court & surf' },
    { id: 'poi-showroom-vice', name: 'Vice Motors Showroom', category: 'showroom', region: 'megacity', x: -185, z: 32, subtitle: 'Luxury sports & coastal vehicle gallery' },
    { id: 'poi-petrol-ocean', name: 'Ocean Drive Petrol Station', category: 'petrol', region: 'megacity', x: -168, z: -18, subtitle: 'Drive-in fuel & free nitro recharge' },
    { id: 'poi-garage-sunset', name: 'Sunset Customs Garage', category: 'garage', region: 'megacity', x: -188, z: -102, subtitle: 'Full service repair & custom respray' },
    { id: 'poi-hospital-vice', name: 'Vice Metro Hospital', category: 'hospital', region: 'megacity', x: -175, z: 138, subtitle: '24/7 coastal emergency trauma center' },
    { id: 'poi-police-vice', name: 'Vice Metro Police HQ', category: 'police', region: 'megacity', x: -172, z: -242, subtitle: 'City precinct & patrol dispatch' },
    { id: 'poi-rail-vice', name: 'Vice Central Railway Station', category: 'railway', region: 'megacity', x: -202, z: 242, subtitle: 'Regional coastal rail terminal' },
    { id: 'poi-bus-vice', name: 'Sunset Bus Terminal', category: 'bus', region: 'megacity', x: -168, z: 242, subtitle: 'Inter-city coach bays & shuttle stop' },
    { id: 'poi-shop-ocean', name: 'Ocean Mall & Surf Shop', category: 'shop', region: 'megacity', x: -68, z: -16, subtitle: 'Boardwalk shopping mall & boutique' },
    { id: 'core-house-coral', name: 'Coral Key Residence', category: 'residential', region: 'megacity', x: -198, z: -296, subtitle: 'Enterable small coastal house ($350)' },
    { id: 'core-house-palm', name: 'West Palm Villa', category: 'residential', region: 'megacity', x: -175, z: -296, subtitle: 'Large two-wing family villa ($650)' },
    { id: 'core-apt-sunset', name: 'Sunset Palms Apartments', category: 'residential', region: 'megacity', x: -188, z: 86, subtitle: 'Multi-story apartments & suite ($850)' },
    { id: 'core-house-breeze', name: 'Palm Breeze Cottage', category: 'residential', region: 'megacity', x: -196, z: 368, subtitle: 'Cozy starter cottage ($250)' },
    { id: 'core-supermarket-vice', name: 'Vice Fresh Supermarket', category: 'supermarket', region: 'megacity', x: -188, z: -78, subtitle: 'Groceries, chilled drinks & checkout' },
    { id: 'core-restaurant-bistro', name: 'Ocean Bistro & Grill', category: 'restaurant', region: 'megacity', x: -68, z: -36, subtitle: 'Coastal dining room & open kitchen' },
    { id: 'core-school-vice', name: 'Vice Shore College & Academy', category: 'school', region: 'megacity', x: -188, z: 202, subtitle: 'Lecture hall, library & trophy wing' },
    { id: 'core-bank-reserve', name: 'Vice National Reserve Bank', category: 'bank', region: 'megacity', x: -198, z: -32, subtitle: 'Marble teller hall & steel bullion vault' },
    { id: 'core-hotel-ocean-palm', name: 'Ocean Palm Grand Hotel', category: 'hotel', region: 'megacity', x: -46, z: -75, subtitle: 'Art Deco hotel lobby & VIP ocean suite' },
    { id: 'core-hotel-coral-bay', name: 'Coral Bay Suites Hotel', category: 'hotel', region: 'megacity', x: -46, z: 135, subtitle: 'Boardwalk resort hotel & valet desk' },
    { id: 'core-airport-skyway', name: 'Vice Shore Skyway Terminal', category: 'airport', region: 'megacity', x: -188, z: 294, subtitle: 'Regional charter terminal & gate lounge' },
    { id: 'core-sports-club', name: 'Vice Shore Athletic Arena', category: 'sports', region: 'megacity', x: -190, z: -372, subtitle: 'Indoor locker tunnel & arena VIP deck' },

    // --- Mega City Core (Tile 4,5 & 5,4 & 4,4) ---
    { id: 'poi-megacity-hub', name: 'Mega City Central Plaza', category: 'region', region: 'megacity', x: -10000, z: 0, subtitle: 'Skyscraper financial district & avenues' },
    { id: 'poi-megacity-showroom', name: 'Apex Hypercar Showroom', category: 'showroom', region: 'megacity', x: -9850, z: -220, subtitle: 'Supercars & city cruisers on display' },
    { id: 'poi-megacity-hospital', name: 'Metro General Hospital', category: 'hospital', region: 'megacity', x: -10220, z: 190, subtitle: 'Mega City trauma tower & helipad' },
    { id: 'poi-megacity-rail', name: 'Grand Metro Rail Hub', category: 'railway', region: 'megacity', x: -9850, z: 320, subtitle: 'High-speed express rail hub' },
    { id: 'poi-megacity-shop', name: 'Vice Galleria Shops', category: 'shop', region: 'megacity', x: -200, z: -10000, subtitle: 'North Mega City shopping arcade' },
    { id: 'poi-megacity-petrol', name: 'North Expressway Petrol', category: 'petrol', region: 'megacity', x: -120, z: -9750, subtitle: 'Highway 101 service station' },

    // --- Sports Arena (Tile 3,5 & 6,4) ---
    { id: 'poi-sports-arena', name: 'Vice Olympic Sports Arena', category: 'sports', region: 'sports', x: -20000, z: 0, subtitle: '65,000-seat stadium bowl & floodlights' },
    { id: 'poi-sports-bus', name: 'Arena Metro Bus Terminal', category: 'bus', region: 'sports', x: -19780, z: 220, subtitle: 'Stadium transit & shuttle hub' },
    { id: 'poi-sports-east', name: 'Eastside Athletic Complex', category: 'sports', region: 'sports', x: 10000, z: -10000, subtitle: 'Track & field arena and tennis courts' },

    // --- Airport (Tile 7,5 & 6,6) ---
    { id: 'poi-airport-hub', name: 'Vice International Airport', category: 'region', region: 'airport', x: 20000, z: 0, subtitle: 'Runway, control tower, hangars & jets' },
    { id: 'poi-airport-bus', name: 'Airport Shuttle Terminal', category: 'bus', region: 'airport', x: 19780, z: -180, subtitle: 'Terminal departures & coach bays' },
    { id: 'poi-airport-police', name: 'Airport Security Precinct', category: 'police', region: 'airport', x: 19820, z: 190, subtitle: 'Runway & customs patrol HQ' },
    { id: 'poi-airport-petrol', name: 'AeroJet Fuel & Petrol', category: 'petrol', region: 'airport', x: 20220, z: 140, subtitle: 'Aviation & highway fuel depot' },

    // --- Racing Zone (Tile 6,3 & 7,3) ---
    { id: 'poi-racing-hub', name: 'Grand Prix Racing Zone', category: 'region', region: 'racing', x: 10000, z: -20000, subtitle: 'Asphalt speedway circuit & grandstands' },
    { id: 'poi-racing-garage', name: 'Paddock Pit Garage', category: 'garage', region: 'racing', x: 10180, z: -19820, subtitle: 'Trackside tuning & tire repair bay' },
    { id: 'poi-racing-showroom', name: 'Trackside GT Showroom', category: 'showroom', region: 'racing', x: 9840, z: -19850, subtitle: 'Race-spec supercars & bikes' },
    { id: 'poi-racing-petrol', name: 'Speedway Octane Station', category: 'petrol', region: 'racing', x: 10160, z: -20220, subtitle: 'High-octane racing fuel pumps' },

    // --- Industrial Zone (Tile 2,7 & 3,7) ---
    { id: 'poi-industrial-hub', name: 'Southport Industrial Zone', category: 'region', region: 'industrial', x: -30000, z: 20000, subtitle: 'Steelworks, silos & shipping yards' },
    { id: 'poi-industrial-rail', name: 'Freight Rail Terminal', category: 'railway', region: 'industrial', x: -29780, z: 19840, subtitle: 'Heavy cargo rail depot & cranes' },
    { id: 'poi-industrial-garage', name: 'Heavy Diesel Garage', category: 'garage', region: 'industrial', x: -30190, z: 20160, subtitle: 'Industrial repair & fleet service' },
    { id: 'poi-industrial-petrol', name: 'Southport Truck Petrol', category: 'petrol', region: 'industrial', x: -29820, z: 20210, subtitle: '24h diesel & highway pumps' },

    // --- Village (Tile 2,3 & 3,3) ---
    { id: 'poi-village-hub', name: 'Palmwood Village Square', category: 'region', region: 'village', x: -30000, z: -20000, subtitle: 'Cozy country cottages & village roads' },
    { id: 'poi-village-shop', name: 'Village Farmers Market', category: 'shop', region: 'village', x: -29850, z: -20120, subtitle: 'Fresh local goods & village bakery' },
    { id: 'poi-village-hospital', name: 'Palmwood Country Clinic', category: 'hospital', region: 'village', x: -30150, z: -19880, subtitle: 'Rural health clinic & ambulance' },
    { id: 'poi-village-petrol', name: 'Countryside Fuel & Mart', category: 'petrol', region: 'village', x: -29820, z: -19840, subtitle: 'Village pumps & road snacks' },
    { id: 'poi-village-police', name: 'Village Sheriff Post', category: 'police', region: 'village', x: -30160, z: -20150, subtitle: 'Rural patrol outpost' },

    // --- Forest (Tile 1,1 & 1,2) ---
    { id: 'poi-forest-hub', name: 'Whispering Pines Forest', category: 'region', region: 'forest', x: -40000, z: -30000, subtitle: 'Dense pine timberlands & ranger lodge' },
    { id: 'poi-forest-shop', name: 'Timberline Trading Post', category: 'shop', region: 'forest', x: -39850, z: -29880, subtitle: 'Camp supplies & trail outpost' },

    // --- Snow Mountains (Tile 4,1 & 5,0) ---
    { id: 'poi-snow-hub', name: 'Frostpeak Snow Mountains', category: 'region', region: 'snow', x: -10000, z: -40000, subtitle: 'Alpine summit, ski lodge & mountain pass' },
    { id: 'poi-snow-hospital', name: 'Alpine Rescue Hospital', category: 'hospital', region: 'snow', x: -9820, z: -39850, subtitle: 'Mountain ski patrol medical post' },
    { id: 'poi-snow-rail', name: 'Glacier Express Station', category: 'railway', region: 'snow', x: -10190, z: -39850, subtitle: 'High-altitude scenic railway depot' },
    { id: 'poi-snow-petrol', name: 'Summit Pass Fuel Stop', category: 'petrol', region: 'snow', x: -9840, z: -40180, subtitle: 'Heated mountain petrol station' },

    // --- Desert (Tile 1,6 & 0,7) ---
    { id: 'poi-desert-hub', name: 'Sunstone Desert Oasis', category: 'region', region: 'desert', x: -40000, z: 10000, subtitle: 'Red-rock mesas, dunes & canyon highway' },
    { id: 'poi-desert-petrol', name: 'Route 66 Oasis Petrol', category: 'petrol', region: 'desert', x: -39840, z: 10160, subtitle: 'Desert crossroads fuel & diner' },
    { id: 'poi-desert-garage', name: 'Dustbowl Pit Garage', category: 'garage', region: 'desert', x: -40160, z: 9850, subtitle: 'Off-road suspension & engine repair' },

    // --- Eastern Resort Beach (Tile 8,5) ---
    { id: 'poi-beach-east', name: 'Coral Key Resort Beach', category: 'region', region: 'beach', x: 30000, z: 0, subtitle: 'Eastern barrier island boardwalk & surf' },
  ];

  return raw.map((item) => {
    const { col, row } = tileFromWorld(item.x, item.z);
    return { ...item, tileCol: col, tileRow: row };
  });
})();

/**
 * Computes minimum squared distance from point (px, pz) to segment (a -> b).
 */
function distToSegment(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): { dist: number; t: number } {
  const vx = bx - ax;
  const vz = bz - az;
  const wx = px - ax;
  const wz = pz - az;
  const lenSq = vx * vx + vz * vz;
  const t = lenSq > 0.0001 ? THREE.MathUtils.clamp((wx * vx + wz * vz) / lenSq, 0, 1) : 0;
  const cx = ax + vx * t;
  const cz = az + vz * t;
  return { dist: Math.hypot(px - cx, pz - cz), t };
}

/**
 * Checks if world coordinates lie on a bridge span over water/canyon channels.
 */
export function bridgeHeightAt(x: number, z: number): number | null {
  // North & South Grand Bay Suspension Bridges connecting Ocean Drive (-37) across bay (+16..+720) to +900
  const nearNorthBridge = Math.abs(z - -480) <= 8.5 && x >= -40 && x <= 905;
  const nearSouthBridge = Math.abs(z - 480) <= 8.5 && x >= -40 && x <= 905;
  if (nearNorthBridge || nearSouthBridge) {
    const t = THREE.MathUtils.clamp((x - -40) / 945, 0, 1);
    return 2.05 + Math.sin(t * Math.PI) * 5.2;
  }
  return null;
}

/**
 * Fast road surface query for terrain coloring, height carving, and GPS snap.
 */
export function getRoadInfoAt(x: number, z: number): { kind: RoadKind; dist: number; halfWidth: number } | null {
  // Quick grid-line check first so we only inspect nearby segments
  let bestKind: RoadKind | null = null;
  let bestDist = Infinity;
  let bestHalf = 0;

  for (let i = 0; i < WORLD_ROAD_SEGMENTS.length; i++) {
    const seg = WORLD_ROAD_SEGMENTS[i];
    const pad = seg.width * 0.75 + 4;
    const minX = Math.min(seg.a.x, seg.b.x) - pad;
    const maxX = Math.max(seg.a.x, seg.b.x) + pad;
    if (x < minX || x > maxX) continue;
    const minZ = Math.min(seg.a.z, seg.b.z) - pad;
    const maxZ = Math.max(seg.a.z, seg.b.z) + pad;
    if (z < minZ || z > maxZ) continue;

    const { dist } = distToSegment(x, z, seg.a.x, seg.a.z, seg.b.x, seg.b.z);
    const halfW = seg.width * 0.5;
    if (dist <= halfW + 4.5 && dist < bestDist) {
      bestDist = dist;
      bestKind = seg.kind;
      bestHalf = halfW;
    }
  }

  return bestKind ? { kind: bestKind, dist: bestDist, halfWidth: bestHalf } : null;
}

function rawRegionHeight(region: RegionId, x: number, z: number): number {
  switch (region) {
    case 'megacity':
    case 'airport':
    case 'racing':
    case 'sports':
    case 'industrial':
      return 2.05;
    case 'village':
      return (
        2.05 +
        Math.max(0, Math.sin(x * 0.0045) * Math.cos(z * 0.0045) * 3.8 + Math.sin((x + z) * 0.009) * 1.4)
      );
    case 'forest':
      return (
        2.8 +
        Math.sin(x * 0.0038) * 5.2 +
        Math.cos(z * 0.0042) * 4.8 +
        Math.sin(x * 0.011 - z * 0.009) * 2.2
      );
    case 'desert': {
      const dune = Math.sin(x * 0.007 + Math.sin(z * 0.0035) * 1.8) * 4.5 + Math.cos(z * 0.0055) * 2.8;
      // Flat mesa zones periodically
      const mesaMask = THREE.MathUtils.smoothstep(Math.sin(x * 0.0011) * Math.cos(z * 0.0013), 0.55, 0.85);
      return 2.6 + Math.max(0, dune) + mesaMask * 14.0;
    }
    case 'snow': {
      const ridge1 = Math.abs(Math.sin(x * 0.0022 + z * 0.0015)) * 42;
      const ridge2 = Math.abs(Math.cos(x * 0.0035 - z * 0.0028)) * 28;
      const peak = Math.pow(Math.max(0, Math.sin(x * 0.0012) * Math.cos(z * 0.0014)), 2) * 46;
      return 6.0 + ridge1 + ridge2 + peak;
    }
    case 'beach': {
      // Far eastern shore drops smoothly into ocean past x = 41,000
      if (x > 40_500) {
        const t = THREE.MathUtils.clamp((x - 40_500) / 1800, 0, 1);
        return THREE.MathUtils.lerp(2.0, -3.5, t);
      }
      return 1.85 + Math.sin(x * 0.014) * 0.4 + Math.cos(z * 0.011) * 0.35;
    }
  }
}

/**
 * Continuous world elevation across all 100 tiles (100 km x 100 km),
 * preserving exact original Vice Shore coastline heights inside the core hub
 * and smoothly blending biome transitions, bridges, and graded mountain roads.
 */
export function worldHeightAt(x: number, z: number): number {
  // 1. Bridge deck override
  const bH = bridgeHeightAt(x, z);
  if (bH !== null) return bH;

  // 2. Exact Vice Shore core hub (unchanged so existing buildings/pier/ramps sit flush)
  if (x >= -265 && x <= 90 && z >= -465 && z <= 465) {
    return groundHeightAt(x, z);
  }

  // 3. Vice Shore coastal bay water channel just east of beach outside bridge
  if (x > 16 && x < 740 && z >= -520 && z <= 520) {
    const t = THREE.MathUtils.smoothstep(Math.min(x - 16, 740 - x), 0, 80);
    return THREE.MathUtils.lerp(0.2, -5.5, t);
  }

  // 4. Smooth bilinear blend across tile borders (blend band 1,400m at tile edges)
  const fx = (x - WORLD_MIN) / TILE_SIZE - 0.5;
  const fz = (z - WORLD_MIN) / TILE_SIZE - 0.5;
  const c0 = THREE.MathUtils.clamp(Math.floor(fx), 0, GRID_SIZE - 1);
  const r0 = THREE.MathUtils.clamp(Math.floor(fz), 0, GRID_SIZE - 1);
  const c1 = THREE.MathUtils.clamp(c0 + 1, 0, GRID_SIZE - 1);
  const r1 = THREE.MathUtils.clamp(r0 + 1, 0, GRID_SIZE - 1);

  const tx = THREE.MathUtils.smoothstep(fx - c0, 0.36, 0.64);
  const tz = THREE.MathUtils.smoothstep(fz - r0, 0.36, 0.64);

  const h00 = rawRegionHeight(REGION_GRID[r0][c0], x, z);
  const h10 = rawRegionHeight(REGION_GRID[r0][c1], x, z);
  const h01 = rawRegionHeight(REGION_GRID[r1][c0], x, z);
  const h11 = rawRegionHeight(REGION_GRID[r1][c1], x, z);

  let h = THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(h00, h10, tx),
    THREE.MathUtils.lerp(h01, h11, tx),
    tz,
  );

  // Smooth transition out of Core Hub border around (-265..90, -465..465)
  if (x > -420 && x < 920 && z > -640 && z < 640 && x <= 16) {
    const edgeDist = Math.max(
      Math.max(0, -265 - x),
      Math.max(0, Math.abs(z) - 465),
    );
    const blend = THREE.MathUtils.smoothstep(edgeDist, 0, 140);
    h = THREE.MathUtils.lerp(2.05, h, blend);
  }

  // 5. Road grade flattening (highways/city roads flat at ~2.05m; mountain roads smoothly graded!)
  const road = getRoadInfoAt(x, z);
  if (road) {
    const roadBlend = 1 - THREE.MathUtils.smoothstep(road.dist, road.halfWidth * 0.75, road.halfWidth + 4.5);
    const targetRoadH = road.kind === 'mountain_road' ? Math.min(h, 28 + Math.sin(x * 0.0008 + z * 0.0008) * 14) : 2.05;
    h = THREE.MathUtils.lerp(h, targetRoadH, roadBlend);
  }

  return h;
}

/**
 * Computes whether a position is blocked by deep ocean water (outside bridges & pier).
 */
export function isDeepOceanBlocked(x: number, z: number): boolean {
  if (bridgeHeightAt(x, z) !== null) return false;
  // Pier in Vice Shore
  if (Math.abs(z - -120) <= 2.6 && x >= -2 && x <= 35.5) return false;
  // Eastern Vice Shore Bay Channel (x in 11..730, z in -465..+465)
  if (x > 10.5 && x < 725 && z > -465 && z < 465) return true;
  // Far Eastern Atlantic Coastline beyond x = 42,200
  if (x > 42_200) return true;
  return false;
}

/**
 * Lightweight A* shortest-path GPS router over WORLD_ROAD_NODES + WORLD_ROAD_SEGMENTS.
 * Returns a polyline of GpsRoutePoint[] from player's current position to destination.
 */
const _adj = new Map<string, Array<{ to: RoadNode; cost: number; kind: RoadKind }>>();
function ensureAdjacency(): void {
  if (_adj.size > 0) return;
  for (let i = 0; i < WORLD_ROAD_NODES.length; i++) {
    _adj.set(WORLD_ROAD_NODES[i].id, []);
  }
  for (let i = 0; i < WORLD_ROAD_SEGMENTS.length; i++) {
    const seg = WORLD_ROAD_SEGMENTS[i];
    const dist = Math.hypot(seg.b.x - seg.a.x, seg.b.z - seg.a.z);
    // Prefer highways slightly over village/mountain roads
    const weight = seg.kind === 'highway' || seg.kind === 'bridge' ? 0.85 : seg.kind === 'city_road' ? 0.95 : 1.1;
    const cost = dist * weight;
    _adj.get(seg.a.id)!.push({ to: seg.b, cost, kind: seg.kind });
    _adj.get(seg.b.id)!.push({ to: seg.a, cost, kind: seg.kind });
  }
}

function nearestRoadNode(x: number, z: number): RoadNode {
  let best = WORLD_ROAD_NODES[0];
  let bestD = Infinity;
  for (let i = 0; i < WORLD_ROAD_NODES.length; i++) {
    const n = WORLD_ROAD_NODES[i];
    const d = (n.x - x) * (n.x - x) + (n.z - z) * (n.z - z);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}

export function computeGpsRoute(
  startX: number,
  startZ: number,
  goalX: number,
  goalZ: number,
  goalLabel?: string,
): GpsRoutePoint[] {
  ensureAdjacency();
  const directDist = Math.hypot(goalX - startX, goalZ - startZ);
  if (directDist < 650) {
    return [
      { x: startX, z: startZ },
      { x: goalX, z: goalZ, label: goalLabel },
    ];
  }

  const startNode = nearestRoadNode(startX, startZ);
  const goalNode = nearestRoadNode(goalX, goalZ);

  const open = new Set<string>([startNode.id]);
  const cameFrom = new Map<string, { id: string; kind: RoadKind }>();
  const gScore = new Map<string, number>([[startNode.id, 0]]);
  const fScore = new Map<string, number>([
    [startNode.id, Math.hypot(goalNode.x - startNode.x, goalNode.z - startNode.z)],
  ]);

  while (open.size > 0) {
    let currentId = '';
    let lowestF = Infinity;
    open.forEach((id) => {
      const f = fScore.get(id) ?? Infinity;
      if (f < lowestF) {
        lowestF = f;
        currentId = id;
      }
    });

    if (currentId === goalNode.id) break;
    open.delete(currentId);

    const neighbors = _adj.get(currentId) ?? [];
    const currentG = gScore.get(currentId) ?? Infinity;

    for (let i = 0; i < neighbors.length; i++) {
      const edge = neighbors[i];
      const tentativeG = currentG + edge.cost;
      if (tentativeG < (gScore.get(edge.to.id) ?? Infinity)) {
        cameFrom.set(edge.to.id, { id: currentId, kind: edge.kind });
        gScore.set(edge.to.id, tentativeG);
        fScore.set(edge.to.id, tentativeG + Math.hypot(goalNode.x - edge.to.x, goalNode.z - edge.to.z));
        open.add(edge.to.id);
      }
    }
  }

  const nodePath: Array<{ node: RoadNode; kind?: RoadKind }> = [];
  let walkId: string | undefined = goalNode.id;
  while (walkId) {
    const node = _nodeMap.get(walkId);
    if (!node) break;
    const prev = cameFrom.get(walkId);
    nodePath.unshift({ node, kind: prev?.kind });
    walkId = prev?.id;
  }

  const route: GpsRoutePoint[] = [{ x: startX, z: startZ }];
  for (let i = 0; i < nodePath.length; i++) {
    const item = nodePath[i];
    if (Math.hypot(item.node.x - startX, item.node.z - startZ) > 40) {
      route.push({ x: item.node.x, z: item.node.z, roadKind: item.kind, label: item.node.label });
    }
  }
  route.push({ x: goalX, z: goalZ, label: goalLabel });
  return route;
}

export const POI_CATEGORY_META: Record<PoiCategory, { label: string; color: string }> = {
  region: { label: 'Region Hub', color: '#49e7db' },
  petrol: { label: 'Petrol Station', color: '#f97316' },
  garage: { label: 'Repair Garage', color: '#eab308' },
  hospital: { label: 'Hospital', color: '#ef4444' },
  police: { label: 'Police Station', color: '#3b82f6' },
  railway: { label: 'Railway Station', color: '#a855f7' },
  bus: { label: 'Bus Terminal', color: '#06b6d4' },
  showroom: { label: 'Showroom', color: '#ec4899' },
  sports: { label: 'Sports Arena', color: '#22c55e' },
  shop: { label: 'Shopping Mall', color: '#f59e0b' },
  residential: { label: 'Houses & Apts', color: '#84cc16' },
  hotel: { label: 'Hotels', color: '#14b8a6' },
  school: { label: 'Schools & Colleges', color: '#fb923c' },
  bank: { label: 'Banks', color: '#facc15' },
  restaurant: { label: 'Restaurants', color: '#f43f5e' },
  supermarket: { label: 'Supermarkets', color: '#10b981' },
  airport: { label: 'Airports', color: '#38bdf8' },
};
