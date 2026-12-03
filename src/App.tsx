import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { PauseModal } from './components/PauseModal';
import { PhoneOverlay } from './components/PhoneOverlay';
import { OfflineIndicator } from './components/PWAControls';
import { PoliceDialogueModal } from './components/PoliceDialogueModal';
import { TitleScreen } from './components/TitleScreen';
import { FullWorldMapModal } from './components/WorldMapOverlay';
import { BeachGameEngine } from './game/engine';
import { CameraPreset, EngineSettings, GamePhase, HudSnapshot, LightingMood, PoliceDialogueContext, VehicleKind } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  distanceMeters: 0,
  treasuresFound: 0,
  totalTreasures: 16,
  nearestTreasureDist: null,
  inShallowWater: false,
  speedMode: 'idle',
  controlMode: 'foot',
  speedKmh: 0,
  nearbyVehicle: null,
  nearbyCarPrompt: null,
  vehicleTransitionState: 'none',
  activeNpcCarLabel: null,
  nearbyDoorPrompt: null,
  nearbyInteriorObject: null,
  insideBuilding: null,
  buildingTransitionState: 'none',
  playerX: -2.5,
  playerZ: 12,
  playerYaw: Math.PI,
  zoneName: 'Vice Central Beach',
  regionId: 'beach',
  regionLabel: 'Beach',
  tileCol: 5,
  tileRow: 5,
  loadedChunks: 0,
  activeLodCounts: { lod0: 0, lod1: 0, lod2: 0 },
  gpsRoute: [],
  gpsNextInstruction: null,
  fuelPct: 100,
  cash: 500,
  wantedStars: 0,
  heatEvadePct: 0,
  boloLabel: 'Tropical Mint · On Foot',
  outfitName: 'Tropical Mint',
  passiveMode: false,
  activeJob: null,
  waypoint: null,
  vehicles: [],
  traffic: [],
  police: [],
  treasures: [],
  radioEnabled: false,
  toastMessage: null,
};

const INITIAL_SETTINGS: EngineSettings = {
  cameraPreset: 'closeup',
  lightingMood: 'noon',
  handheldCamFx: true,
  muted: false,
  radioEnabled: false,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<BeachGameEngine | null>(null);
  const phaseRef = useRef<GamePhase>('title');

  const [phase, setPhase] = useState<GamePhase>('title');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [settings, setSettings] = useState<EngineSettings>(INITIAL_SETTINGS);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [policeDialogue, setPoliceDialogue] = useState<PoliceDialogueContext | null>(null);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new BeachGameEngine(container, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onContextLost: (lost) => setContextLost(lost),
      onPauseToggle: () => {
        setMapOpen((isMapOpen) => {
          if (isMapOpen) return false;
          setPhase((prev) => {
            const next: GamePhase = prev === 'playing' ? 'paused' : 'playing';
            engine.setPhase(next);
            if (next === 'paused') {
              setPhoneOpen(false);
            }
            return next;
          });
          return false;
        });
      },
      onPhoneToggle: () => {
        setMapOpen(false);
        setPoliceDialogue(null);
        setPhoneOpen((prev) => !prev);
      },
      onMapToggle: () => {
        setPhoneOpen(false);
        setPoliceDialogue(null);
        setMapOpen((prev) => !prev);
      },
      onPoliceDialogue: (ctx) => {
        setPhoneOpen(false);
        setMapOpen(false);
        setPoliceDialogue(ctx);
      },
      onSettingsChanged: (nextSettings) => setSettings(nextSettings),
    });

    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStart = useCallback(() => {
    setPhase('playing');
    engineRef.current?.startWalk();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phaseRef.current === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        handleStart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleStart]);

  const handleResume = useCallback(() => {
    setPhase('playing');
    engineRef.current?.setPhase('playing');
  }, []);

  const handlePause = useCallback(() => {
    setPhoneOpen(false);
    setMapOpen(false);
    setPhase('paused');
    engineRef.current?.setPhase('paused');
  }, []);

  const handleRestart = useCallback(() => {
    setPhoneOpen(false);
    setMapOpen(false);
    setPhase('playing');
    engineRef.current?.restartWalk();
  }, []);

  const handleQuitToTitle = useCallback(() => {
    setPhoneOpen(false);
    setMapOpen(false);
    setPhase('title');
    engineRef.current?.setPhase('title');
  }, []);

  const handleSelectCamera = useCallback((preset: CameraPreset) => {
    engineRef.current?.setCameraPreset(preset);
  }, []);

  const handleSelectMood = useCallback((mood: LightingMood) => {
    engineRef.current?.setLightingMood(mood);
  }, []);

  const handleSwitchVehicle = useCallback((target?: VehicleKind) => {
    engineRef.current?.switchVehicleAction(target);
  }, []);

  const handleEnterCar = useCallback(() => {
    engineRef.current?.enterCarAction();
  }, []);

  const handleExitCar = useCallback(() => {
    engineRef.current?.exitCarAction();
  }, []);

  const handleEnterBuilding = useCallback(() => {
    engineRef.current?.enterBuildingAction();
  }, []);

  const handleExitBuilding = useCallback(() => {
    engineRef.current?.exitBuildingAction();
  }, []);

  const handleInteractInterior = useCallback(() => {
    engineRef.current?.interactInteriorObjectAction();
  }, []);

  const handleTouchInput = useCallback((fwd: number, steer: number, boost: boolean) => {
    engineRef.current?.setTouchInput(fwd, steer, boost);
  }, []);

  const handleSummonVehicle = useCallback((kind: VehicleKind) => {
    engineRef.current?.summonVehicle(kind);
  }, []);

  const handleFastTravel = useCallback((x: number, z: number, label?: string) => {
    engineRef.current?.teleportTo(x, z, label);
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#d8ecfa]">
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />
      <OfflineIndicator />

      {contextLost && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0b1824]/90 text-white p-6">
          <div className="max-w-sm text-center">
            <h2 className="font-display text-2xl font-bold">Graphics Context Restoring</h2>
            <p className="mt-2 text-sm text-slate-300">
              WebGL rendering paused temporarily. Reload or wait a moment for the 3D coastline to resume.
            </p>
          </div>
        </div>
      )}

      {phase === 'title' && <TitleScreen onStart={handleStart} />}

      {phase === 'playing' && (
        <>
          <GameHud
            hud={hud}
            settings={settings}
            phoneOpen={phoneOpen}
            mapOpen={mapOpen}
            onTogglePhone={() => {
              setMapOpen(false);
              setPhoneOpen((p) => !p);
            }}
            onToggleMap={() => {
              setPhoneOpen(false);
              setMapOpen((m) => !m);
            }}
            onToggleRadio={() => engineRef.current?.toggleRadio()}
            onHorn={() => engineRef.current?.triggerHornAction()}
            onEnterCar={handleEnterCar}
            onExitCar={handleExitCar}
            onEnterBuilding={handleEnterBuilding}
            onExitBuilding={handleExitBuilding}
            onInteractInterior={handleInteractInterior}
            onTouchInput={handleTouchInput}
            onSwitchVehicle={handleSwitchVehicle}
            onSelectCamera={handleSelectCamera}
            onSelectMood={handleSelectMood}
            onToggleHandheldFx={() => engineRef.current?.toggleHandheldFx()}
            onToggleMute={() => engineRef.current?.toggleMute()}
            onPause={handlePause}
          />
          {phoneOpen && (
            <PhoneOverlay
              hud={hud}
              settings={settings}
              onClose={() => setPhoneOpen(false)}
              onSummonVehicle={handleSummonVehicle}
              onExitVehicle={() => engineRef.current?.exitCarAction()}
              onCapturePhoto={() => engineRef.current?.capturePhotoDataUrl() ?? null}
              onToggleRadio={() => engineRef.current?.toggleRadio()}
              onToggleMute={() => engineRef.current?.toggleMute()}
              onSetWaypoint={(x, z, label) => engineRef.current?.setWaypoint(x, z, label)}
              onFastTravel={handleFastTravel}
              onStartJob={(title, tx, tz, reward, timeSec) =>
                engineRef.current?.startCoastalJob(title, tx, tz, reward, timeSec)
              }
              onResprayVehicle={() => engineRef.current?.resprayActiveVehicle()}
              onBuySnack={() => engineRef.current?.buyCoastalSnack()}
              onChangeOutfit={() => engineRef.current?.changeOutfit()}
              onTogglePassive={() => engineRef.current?.togglePassiveMode()}
            />
          )}
          {mapOpen && (
            <FullWorldMapModal
              hud={hud}
              onClose={() => setMapOpen(false)}
              onSummonVehicle={handleSummonVehicle}
              onFastTravel={handleFastTravel}
              onSetWaypoint={(x, z, label) => engineRef.current?.setWaypoint(x, z, label)}
              onClearWaypoint={() => engineRef.current?.clearWaypoint()}
            />
          )}
          {policeDialogue && (
            <PoliceDialogueModal
              context={policeDialogue}
              hud={hud}
              onClose={() => setPoliceDialogue(null)}
              onClearWanted={(payBail) => engineRef.current?.clearWantedLevel(payBail)}
              onTriggerPracticeWanted={(stars) => engineRef.current?.triggerPracticeWanted(stars)}
              onTogglePassive={() => engineRef.current?.togglePassiveMode()}
              onStartPoliceMission={(title, tx, tz, reward, timeSec) =>
                engineRef.current?.startPoliceMission(title, tx, tz, reward, timeSec)
              }
              onCancelMission={() => engineRef.current?.cancelActiveJob()}
            />
          )}
        </>
      )}

      {phase === 'paused' && (
        <PauseModal
          hud={hud}
          muted={settings.muted}
          onResume={handleResume}
          onRestart={handleRestart}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onQuitToTitle={handleQuitToTitle}
        />
      )}
    </main>
  );
}
