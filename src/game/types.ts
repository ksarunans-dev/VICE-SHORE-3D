export type GamePhase = 'title' | 'playing' | 'paused';

export type CameraPreset = 'closeup' | 'handheld' | 'wide' | 'hood';

export type LightingMood = 'noon' | 'golden' | 'morning';

export type VehicleKind = 'car' | 'bike' | 'suv' | 'supercar';

export type ControlMode = 'foot' | VehicleKind | 'npc_car';

export type VehicleTransitionState = 'none' | 'stopping' | 'npc_exiting' | 'entering' | 'exiting';

export type RegionId =
  | 'megacity'
  | 'village'
  | 'forest'
  | 'snow'
  | 'desert'
  | 'beach'
  | 'industrial'
  | 'airport'
  | 'racing'
  | 'sports';

export type RoadKind = 'highway' | 'city_road' | 'village_road' | 'bridge' | 'mountain_road';

export type PoiCategory =
  | 'region'
  | 'petrol'
  | 'garage'
  | 'hospital'
  | 'police'
  | 'railway'
  | 'bus'
  | 'showroom'
  | 'sports'
  | 'shop'
  | 'residential'
  | 'hotel'
  | 'school'
  | 'bank'
  | 'restaurant'
  | 'supermarket'
  | 'airport';

export type BuildingKind =
  | 'house'
  | 'large_house'
  | 'apartment'
  | 'hospital'
  | 'police'
  | 'supermarket'
  | 'restaurant'
  | 'mall'
  | 'school'
  | 'bank'
  | 'hotel'
  | 'petrol'
  | 'showroom'
  | 'garage'
  | 'railway'
  | 'bus'
  | 'airport'
  | 'sports';

export interface PropertySummary {
  id: string;
  name: string;
  kind: 'house' | 'large_house' | 'apartment';
  sizeLabel: 'Small House' | 'Large House' | 'Apartment';
  price: number;
  dailyDividend: number;
  owned: boolean;
  x: number;
  z: number;
}

export type BuildingTransitionState = 'none' | 'entering' | 'exiting';

export interface NearbyDoorPrompt {
  buildingId: string;
  name: string;
  kind: BuildingKind;
  action: 'enter' | 'exit';
  blockedReason: string | null;
  distance: number;
}

export interface NearbyInteriorObjectPrompt {
  id: string;
  label: string;
  actionLabel: string;
  rewardHint: string;
}

export interface InsideBuildingInfo {
  id: string;
  name: string;
  kind: BuildingKind;
  roomLabel: string;
}

export interface WorldPoi {
  id: string;
  name: string;
  category: PoiCategory;
  region: RegionId;
  x: number;
  z: number;
  tileCol: number;
  tileRow: number;
  subtitle: string;
}

export interface GpsRoutePoint {
  x: number;
  z: number;
  roadKind?: RoadKind;
  label?: string;
}

export interface NearbyCarPrompt {
  targetType: 'player_vehicle' | 'npc_car';
  id: string | number;
  label: string;
  isParked: boolean;
  occupiedByNpc: boolean;
  isBike: boolean;
  available: boolean;
  distance: number;
}

export interface VehicleMapPoint {
  kind: VehicleKind;
  label: string;
  x: number;
  z: number;
}

export interface TrafficMapPoint {
  id: number;
  x: number;
  z: number;
  yaw: number;
  isParked?: boolean;
  isAmbulance?: boolean;
  isPolice?: boolean;
}

export interface TreasureMapPoint {
  id: number;
  x: number;
  z: number;
  collected: boolean;
}

export interface WaypointPoint {
  x: number;
  z: number;
  label: string;
}

export interface ActiveJobInfo {
  title: string;
  targetX: number;
  targetZ: number;
  reward: number;
  timeLeft: number;
  isPoliceMission?: boolean;
}

export type PoliceNpcStationId = 'sergeant_desk' | 'captain_briefing' | 'detective_office';

export interface PoliceDialogueContext {
  stationId: PoliceNpcStationId;
  officerName: string;
  officerTitle: string;
  roomLabel: string;
}

export interface HudSnapshot {
  distanceMeters: number;
  treasuresFound: number;
  totalTreasures: number;
  nearestTreasureDist: number | null;
  inShallowWater: boolean;
  speedMode: 'idle' | 'walk' | 'jog' | 'drive';
  controlMode: ControlMode;
  speedKmh: number;
  nearbyVehicle: VehicleKind | null;
  nearbyCarPrompt: NearbyCarPrompt | null;
  vehicleTransitionState: VehicleTransitionState;
  activeNpcCarLabel: string | null;
  nearbyDoorPrompt: NearbyDoorPrompt | null;
  nearbyInteriorObject: NearbyInteriorObjectPrompt | null;
  insideBuilding: InsideBuildingInfo | null;
  buildingTransitionState: BuildingTransitionState;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  zoneName: string;
  regionId: RegionId;
  regionLabel: string;
  tileCol: number;
  tileRow: number;
  loadedChunks: number;
  activeLodCounts: { lod0: number; lod1: number; lod2: number };
  gpsRoute: GpsRoutePoint[];
  gpsNextInstruction: string | null;
  fuelPct: number;
  cash: number;
  wantedStars: 0 | 1 | 2 | 3;
  heatEvadePct: number;
  boloLabel: string;
  outfitName: string;
  passiveMode: boolean;
  activeJob: ActiveJobInfo | null;
  waypoint: WaypointPoint | null;
  vehicles: VehicleMapPoint[];
  traffic: TrafficMapPoint[];
  police: TrafficMapPoint[];
  treasures: TreasureMapPoint[];
  ownedPropertyIds: string[];
  properties: PropertySummary[];
  radioEnabled: boolean;
  toastMessage: string | null;
}

export interface EngineSettings {
  cameraPreset: CameraPreset;
  lightingMood: LightingMood;
  handheldCamFx: boolean;
  muted: boolean;
  radioEnabled: boolean;
}
