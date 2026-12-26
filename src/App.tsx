import { useEffect, useRef, useState } from 'react';
import {
  Crosshair,
  Bomb,
  Radar,
  Shield,
  Volume2,
  VolumeX,
  Pause,
  Play,
  RotateCcw,
  Eye,
  Wrench,
  SlidersHorizontal,
  Sun,
  Plane,
  Package,
  Map as MapIcon,
  ShoppingBag,
  X,
} from 'lucide-react';
import { Minimap } from './components/Minimap';
import { StrikepointEngine } from './game/engine';
import { VERDANSK_MAP_URL, VERDANSK_POIS } from './game/verdansk';
import {
  CameraPerspective,
  computeEffectiveWeapon,
  ControlSettings,
  createDefaultAttachmentMap,
  DEFAULT_CONTROLS,
  DEFAULT_PROFILE,
  HudSnapshot,
  LoadoutConfig,
  MatchMode,
  MinimapObstacle,
  MUZZLE_LIST,
  MuzzleId,
  MUZZLES,
  SavedProfile,
  SIGHT_LIST,
  SightId,
  SIGHTS,
  WEAPON_LIST,
  WeaponId,
  WEAPONS,
  ZOMBIE_WEAPON_PRICES,
} from './game/types';

const STORAGE_KEY = 'strikepoint_profile_v2';

function loadProfile(): SavedProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    const p = JSON.parse(raw) as Partial<SavedProfile>;
    const baseAtt = createDefaultAttachmentMap();
    if (p.attachments && typeof p.attachments === 'object') {
      for (const w of WEAPON_LIST) {
        const entry = (p.attachments as Record<string, { sight?: string; muzzle?: string }>)[w.id];
        if (entry) {
          baseAtt[w.id] = {
            sight: entry.sight && entry.sight in SIGHTS ? (entry.sight as SightId) : w.defaultAttachments.sight,
            muzzle: entry.muzzle && entry.muzzle in MUZZLES ? (entry.muzzle as MuzzleId) : w.defaultAttachments.muzzle,
          };
        }
      }
    }
    const rawCtrl = p.controls as Partial<ControlSettings> | undefined;
    const clampNum = (v: unknown, min: number, max: number, fallback: number) =>
      typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
    const controls: ControlSettings = {
      lookSens: clampNum(rawCtrl?.lookSens, 0.2, 2.5, DEFAULT_CONTROLS.lookSens),
      adsSens: clampNum(rawCtrl?.adsSens, 0.2, 1.8, DEFAULT_CONTROLS.adsSens),
      aimAssistEnabled:
        typeof rawCtrl?.aimAssistEnabled === 'boolean'
          ? rawCtrl.aimAssistEnabled
          : DEFAULT_CONTROLS.aimAssistEnabled,
      aimAssistStrength: clampNum(rawCtrl?.aimAssistStrength, 0, 1, DEFAULT_CONTROLS.aimAssistStrength),
    };
    const rawMode = p.mode as string | undefined;
    const mode: MatchMode =
      rawMode === 'frontline'
        ? 'frontline'
        : rawMode === 'br'
        ? 'br'
        : rawMode === 'zombies' || rawMode === 'survival'
        ? 'zombies'
        : 'tdm';
    const validLoadoutWeapon = (id: WeaponId | undefined, fallback: WeaponId): WeaponId =>
      id && id in WEAPONS && !WEAPONS[id].mysteryOnly ? id : fallback;
    return {
      bestKills: typeof p.bestKills === 'number' ? p.bestKills : 0,
      bestWave: typeof p.bestWave === 'number' ? p.bestWave : 1,
      wins: typeof p.wins === 'number' ? p.wins : 0,
      totalElims: typeof p.totalElims === 'number' ? p.totalElims : 0,
      primary: validLoadoutWeapon(p.primary, 'm4v'),
      secondary: validLoadoutWeapon(p.secondary, 'deagle'),
      mode,
      perspective: p.perspective === 'fpp' ? 'fpp' : 'tpp',
      attachments: baseAtt,
      controls,
    };
  } catch {
    return DEFAULT_PROFILE;
  }
}

function saveProfile(p: SavedProfile) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {
    // ignore storage errors
  }
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? '0' : ''}${rem}`;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<StrikepointEngine | null>(null);
  const recordedMatchRef = useRef<boolean>(false);

  const [profile, setProfile] = useState<SavedProfile>(() => loadProfile());
  const [loadout, setLoadout] = useState<LoadoutConfig>(() => {
    const p = loadProfile();
    return {
      primary: p.primary,
      secondary: p.secondary,
      mode: p.mode,
      perspective: p.perspective,
      attachments: p.attachments,
    };
  });
  const [controls, setControls] = useState<ControlSettings>(() => loadProfile().controls);
  const [lobbyTab, setLobbyTab] = useState<'loadout' | 'gunsmith' | 'aim'>('loadout');
  const [activeEditSlot, setActiveEditSlot] = useState<'primary' | 'secondary'>('primary');
  const [obstacles, setObstacles] = useState<MinimapObstacle[]>([]);
  const [arenaHalf, setArenaHalf] = useState<number>(34);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [tacMapOpen, setTacMapOpen] = useState<boolean>(false);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const engine = new StrikepointEngine(
      el,
      loadout,
      (snap) => {
        setHud(snap);
      },
      controls,
    );
    engineRef.current = engine;
    setObstacles(engine.getMinimapObstacles());
    setArenaHalf(engine.getArenaHalfSize());

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // Intentionally initialize WebGL engine strictly once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Toggle expanded Verdansk Tac-Map on M or Tab during BR matches
  useEffect(() => {
    const isBrPlaying = hud?.mode === 'br' && hud.phase === 'playing';
    if (!isBrPlaying) {
      setTacMapOpen(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === 'KeyM' || e.code === 'Tab') {
        e.preventDefault();
        setTacMapOpen((open) => !open);
      } else if (e.code === 'Escape') {
        setTacMapOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hud?.mode, hud?.phase]);

  // Persist stats when match ends
  useEffect(() => {
    if (!hud) return;
    if (hud.phase === 'playing') {
      recordedMatchRef.current = false;
      return;
    }
    if ((hud.phase === 'victory' || hud.phase === 'defeat') && !recordedMatchRef.current) {
      recordedMatchRef.current = true;
      setProfile((prev) => {
        const next: SavedProfile = {
          ...prev,
          bestKills: Math.max(prev.bestKills, hud.playerKills),
          bestWave: Math.max(prev.bestWave, hud.waveNumber),
          wins: prev.wins + (hud.phase === 'victory' ? 1 : 0),
          totalElims: prev.totalElims + hud.playerKills,
          primary: loadout.primary,
          secondary: loadout.secondary,
          mode: loadout.mode,
          perspective: hud.perspective,
          attachments: loadout.attachments,
          controls,
        };
        saveProfile(next);
        return next;
      });
    }
  }, [hud, loadout, controls]);

  const syncEnginePreview = (next: LoadoutConfig, tab: 'loadout' | 'gunsmith' | 'aim', slot: 'primary' | 'secondary') => {
    const weaponId = slot === 'primary' ? next.primary : next.secondary;
    engineRef.current?.updateLoadoutPreview(next, weaponId, tab === 'gunsmith');
  };

  const persistLoadout = (next: LoadoutConfig) => {
    setProfile((p) => {
      const saved = {
        ...p,
        primary: next.primary,
        secondary: next.secondary,
        mode: next.mode,
        perspective: next.perspective,
        attachments: next.attachments,
      };
      saveProfile(saved);
      return saved;
    });
  };

  const handleUpdateControls = (patch: Partial<ControlSettings>) => {
    setControls((prev) => {
      const next: ControlSettings = { ...prev, ...patch };
      engineRef.current?.setControls(next);
      setProfile((p) => {
        const saved = { ...p, controls: next };
        saveProfile(saved);
        return saved;
      });
      return next;
    });
  };

  const handleResetControls = () => {
    const next = { ...DEFAULT_CONTROLS };
    setControls(next);
    engineRef.current?.setControls(next);
    setProfile((p) => {
      const saved = { ...p, controls: next };
      saveProfile(saved);
      return saved;
    });
  };

  const handleSwitchLobbyTab = (tab: 'loadout' | 'gunsmith' | 'aim') => {
    setLobbyTab(tab);
    syncEnginePreview(loadout, tab, activeEditSlot);
  };

  const handleSelectSlot = (slot: 'primary' | 'secondary') => {
    setActiveEditSlot(slot);
    syncEnginePreview(loadout, lobbyTab, slot);
  };

  const handleSelectWeapon = (id: WeaponId) => {
    setLoadout((prev) => {
      const next: LoadoutConfig = { ...prev };
      if (activeEditSlot === 'primary') {
        if (next.secondary === id) next.secondary = prev.primary;
        next.primary = id;
      } else {
        if (next.primary === id) next.primary = prev.secondary;
        next.secondary = id;
      }
      syncEnginePreview(next, lobbyTab, activeEditSlot);
      persistLoadout(next);
      return next;
    });
  };

  const handleSelectSight = (sight: SightId) => {
    const wId = activeEditSlot === 'primary' ? loadout.primary : loadout.secondary;
    setLoadout((prev) => {
      const next: LoadoutConfig = {
        ...prev,
        attachments: {
          ...prev.attachments,
          [wId]: { ...prev.attachments[wId], sight },
        },
      };
      syncEnginePreview(next, lobbyTab, activeEditSlot);
      persistLoadout(next);
      return next;
    });
  };

  const handleSelectMuzzle = (muzzle: MuzzleId) => {
    const wId = activeEditSlot === 'primary' ? loadout.primary : loadout.secondary;
    setLoadout((prev) => {
      const next: LoadoutConfig = {
        ...prev,
        attachments: {
          ...prev.attachments,
          [wId]: { ...prev.attachments[wId], muzzle },
        },
      };
      syncEnginePreview(next, lobbyTab, activeEditSlot);
      persistLoadout(next);
      return next;
    });
  };

  const handleSelectMode = (mode: MatchMode) => {
    setLoadout((prev) => {
      const next = { ...prev, mode };
      syncEnginePreview(next, lobbyTab, activeEditSlot);
      persistLoadout(next);
      return next;
    });
  };

  const handleSelectPerspective = (perspective: CameraPerspective) => {
    setLoadout((prev) => {
      const next = { ...prev, perspective };
      syncEnginePreview(next, lobbyTab, activeEditSlot);
      persistLoadout(next);
      return next;
    });
  };

  const handleToggleInMatchPerspective = () => {
    engineRef.current?.toggleCameraMode();
  };

  const handlePlay = () => {
    recordedMatchRef.current = false;
    engineRef.current?.startMatch(loadout);
  };

  const handleResume = () => {
    engineRef.current?.resumeMatch();
  };

  const handleBackToLobby = () => {
    setLobbyTab('loadout');
    engineRef.current?.returnToLobby();
  };

  const handleToggleMute = () => {
    engineRef.current?.toggleMute();
  };

  const isKarambit = hud?.activeSlot === 2;
  const activeWeaponId = hud
    ? hud.activeSlot === 1
      ? hud.secondaryWeapon
      : hud.primaryWeapon
    : loadout.primary;
  const activeWeapon = WEAPONS[activeWeaponId];
  const activeSightSpec = hud ? SIGHTS[hud.activeSight] : SIGHTS[loadout.attachments[loadout.primary].sight];
  const activeMuzzleSpec = hud ? MUZZLES[hud.activeMuzzle] : MUZZLES[loadout.attachments[loadout.primary].muzzle];

  const inspectedWeaponId = activeEditSlot === 'primary' ? loadout.primary : loadout.secondary;
  const inspectedAtt = loadout.attachments[inspectedWeaponId] || WEAPONS[inspectedWeaponId].defaultAttachments;
  const effectiveInspected = computeEffectiveWeapon(inspectedWeaponId, inspectedAtt);

  const isScope3x = Boolean(
    hud?.phase === 'playing' &&
      !isKarambit &&
      hud.isAds &&
      hud.activeSight === 'scope3x',
  );
  const isSniperScope = Boolean(
    isScope3x && (activeWeapon.id === 'ksr50' || activeWeapon.id === 'dlq33'),
  );
  const hideHipCrosshair = Boolean(
    hud?.phase === 'playing' &&
      !isKarambit &&
      hud.perspective === 'fpp' &&
      hud.isAds &&
      !isScope3x,
  );

  const hitmarkerColor =
    hud?.hitmarkerKind === 'kill'
      ? '#ef4444'
      : hud?.hitmarkerKind === 'break'
      ? '#38bdf8'
      : hud?.hitmarkerKind === 'head'
      ? '#f59e0b'
      : '#f4f6f8';

  const accuracyPct =
    hud && hud.stats.shotsFired > 0
      ? Math.round((hud.stats.shotsHit / hud.stats.shotsFired) * 100)
      : 0;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#11161c] select-none">
      {/* Dedicated isolated WebGL canvas container */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full z-0" />

      {/* Hurt red edge flash */}
      {hud && hud.phase === 'playing' && hud.hurtFlash > 0.01 && (
        <div
          className="fixed inset-0 z-10 pointer-events-none"
          style={{
            boxShadow: `inset 0 0 110px 38px rgba(239, 68, 68, ${hud.hurtFlash * 0.58})`,
          }}
        />
      )}

      {/* Battle Royale Warzone Toxic Gas green edge warning */}
      {hud && hud.phase === 'playing' && hud.brInStorm && (
        <div
          className="fixed inset-0 z-10 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 115px 34px rgba(132, 204, 22, 0.46)',
          }}
        />
      )}

      {/* Frontline spawn shield subtle tint */}
      {hud && hud.phase === 'playing' && hud.respawnShield && (
        <div
          className="fixed inset-0 z-10 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 65px 12px rgba(56, 189, 248, 0.28)',
          }}
        />
      )}

      {/* Flashbang blind white flash */}
      {hud && hud.phase === 'playing' && hud.blindFlash > 0.01 && (
        <div
          className="fixed inset-0 z-10 pointer-events-none bg-white"
          style={{ opacity: Math.min(0.88, hud.blindFlash) }}
        />
      )}

      {/* Tactical 3x Scope / Sniper Scope Overlay (works cleanly on ALL weapons!) */}
      {isScope3x && (
        <div className="fixed inset-0 z-10 pointer-events-none">
          <div
            className="w-full h-full"
            style={{
              background: isSniperScope
                ? 'radial-gradient(circle at center, transparent 29%, rgba(8,11,15,0.93) 34%, #080b0f 100%)'
                : 'radial-gradient(circle at center, transparent 34%, rgba(10,14,19,0.72) 41%, rgba(6,9,13,0.96) 56%, #06090d 100%)',
            }}
          />
          {isSniperScope ? (
            <>
              <div className="absolute left-1/2 top-1/2 w-[54vh] h-[1px] bg-white/55 -translate-x-1/2 -translate-y-1/2" />
              <div className="absolute left-1/2 top-1/2 h-[54vh] w-[1px] bg-white/55 -translate-x-1/2 -translate-y-1/2" />
              {/* Mildot ticks */}
              {[-18, -12, -6, 6, 12, 18].map((off) => (
                <div
                  key={`h${off}`}
                  className="absolute left-1/2 top-1/2 w-[1px] h-2 bg-white/65 -translate-x-1/2 -translate-y-1/2"
                  style={{ marginLeft: `${off}vh` }}
                />
              ))}
              {[-12, -6, 6, 12, 18].map((off) => (
                <div
                  key={`v${off}`}
                  className="absolute left-1/2 top-1/2 h-[1px] w-2.5 bg-white/65 -translate-x-1/2 -translate-y-1/2"
                  style={{ marginTop: `${off}vh` }}
                />
              ))}
              <div className="absolute left-1/2 top-1/2 w-2 h-2 rounded-full bg-lime-400 -translate-x-1/2 -translate-y-1/2 shadow" />
            </>
          ) : (
            <>
              {/* Subtle crisp optic ring bezel */}
              <div className="absolute left-1/2 top-1/2 w-[68vh] h-[68vh] rounded-full border-[3px] border-white/15 -translate-x-1/2 -translate-y-1/2" />
              {/* Horizontal tactical stadia lines leaving open center */}
              <div className="absolute left-1/2 top-1/2 w-[16vh] h-[1.5px] bg-white/70 -translate-y-1/2" style={{ marginLeft: '5vh' }} />
              <div className="absolute left-1/2 top-1/2 w-[16vh] h-[1.5px] bg-white/70 -translate-y-1/2 -translate-x-full" style={{ marginLeft: '-5vh' }} />
              {/* Vertical BDC post & drop hashes */}
              <div className="absolute left-1/2 top-1/2 w-[1.5px] h-[20vh] bg-white/70 -translate-x-1/2" style={{ marginTop: '3.2vh' }} />
              {[6.5, 10.5, 14.5].map((off) => (
                <div
                  key={`bdc${off}`}
                  className="absolute left-1/2 top-1/2 h-[1.5px] w-4 bg-white/65 -translate-x-1/2"
                  style={{ marginTop: `${off}vh` }}
                />
              ))}
              {/* Illuminated tactical 3x chevron + dot */}
              <svg
                viewBox="0 0 32 32"
                className="absolute left-1/2 top-1/2 w-6 h-6 -translate-x-1/2 -translate-y-1/2"
              >
                <path d="M10 19 L16 13 L22 19" fill="none" stroke="#a3e635" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="16" cy="16" r="1.4" fill="#a3e635" />
              </svg>
            </>
          )}
        </div>
      )}

      {/* ================= LOBBY / LOADOUT & GUNSMITH OVERLAY ================= */}
      {(!hud || hud.phase === 'lobby') && (
        <div
          className="fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-8 pointer-events-none"
          style={{
            background:
              'linear-gradient(90deg, rgba(13,18,24,0.9) 0%, rgba(13,18,24,0.72) 40%, rgba(13,18,24,0.08) 72%, rgba(13,18,24,0.0) 100%)',
          }}
        >
          {/* Top bar */}
          <div className="flex items-center justify-between pointer-events-auto">
            <div className="flex items-baseline gap-4">
              <h1
                className="text-4xl md:text-5xl font-extrabold tracking-tight text-white leading-none"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                STRIKEPOINT
              </h1>
              <span className="text-xs font-medium text-white/65 tracking-wide hidden sm:inline">
                TPP / FPP tactical shooter · 16 weapons · 4 modes
              </span>
            </div>

            <button
              onClick={handleToggleMute}
              className="flex items-center justify-center w-10 h-10 rounded-md bg-[rgba(17,22,28,0.82)] text-white/85 hover:text-white border border-white/10 transition-colors"
              aria-label={hud?.muted ? 'Unmute audio' : 'Mute audio'}
            >
              {hud?.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>

          {/* Left-anchored Loadout / Gunsmith / Aim panel */}
          <div className="w-full max-w-[460px] flex flex-col gap-3.5 pointer-events-auto my-auto py-2">
            {/* Primary Tabs: Loadout | Gunsmith | Aim */}
            <div className="grid grid-cols-3 gap-1 p-1 rounded-md bg-[rgba(15,20,27,0.9)] border border-white/10">
              <button
                onClick={() => handleSwitchLobbyTab('loadout')}
                className={`py-2 px-2.5 rounded text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                  lobbyTab === 'loadout'
                    ? 'bg-white/14 text-white'
                    : 'text-white/65 hover:text-white'
                }`}
              >
                <Crosshair className="w-3.5 h-3.5" />
                Loadout
              </button>
              <button
                onClick={() => handleSwitchLobbyTab('gunsmith')}
                className={`py-2 px-2.5 rounded text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                  lobbyTab === 'gunsmith'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-white/65 hover:text-white'
                }`}
              >
                <Wrench className="w-3.5 h-3.5" />
                Gunsmith
              </button>
              <button
                onClick={() => handleSwitchLobbyTab('aim')}
                className={`py-2 px-2.5 rounded text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                  lobbyTab === 'aim'
                    ? 'bg-sky-400 text-slate-950'
                    : 'text-white/65 hover:text-white'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Aim
              </button>
            </div>

            {/* Active Primary / Secondary Slot Selector (shown for Loadout & Gunsmith) */}
            {lobbyTab !== 'aim' && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => handleSelectSlot('primary')}
                  className={`text-left px-3 py-2 rounded-md border transition-colors ${
                    activeEditSlot === 'primary'
                      ? 'bg-[rgba(24,32,42,0.94)] border-amber-500'
                      : 'bg-[rgba(15,20,27,0.82)] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="text-[10px] text-white/55">Primary · Key 1</div>
                  <div
                    className="text-lg font-bold text-white leading-tight truncate"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {WEAPONS[loadout.primary].name}
                  </div>
                  <div className="text-[10px] text-white/55 truncate">
                    {SIGHTS[loadout.attachments[loadout.primary].sight].name} · {MUZZLES[loadout.attachments[loadout.primary].muzzle].name}
                  </div>
                </button>
                <button
                  onClick={() => handleSelectSlot('secondary')}
                  className={`text-left px-3 py-2 rounded-md border transition-colors ${
                    activeEditSlot === 'secondary'
                      ? 'bg-[rgba(24,32,42,0.94)] border-amber-500'
                      : 'bg-[rgba(15,20,27,0.82)] border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="text-[10px] text-white/55">Secondary · Key 2</div>
                  <div
                    className="text-lg font-bold text-white leading-tight truncate"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {WEAPONS[loadout.secondary].name}
                  </div>
                  <div className="text-[10px] text-white/55 truncate">
                    {SIGHTS[loadout.attachments[loadout.secondary].sight].name} · {MUZZLES[loadout.attachments[loadout.secondary].muzzle].name}
                  </div>
                </button>
              </div>
            )}

            {lobbyTab === 'loadout' ? (
              <>
                {/* 12-Weapon Grid */}
                <div className="grid grid-cols-2 gap-1.5 max-h-[224px] overflow-y-auto pr-1">
                  {WEAPON_LIST.map((w) => {
                    const selected =
                      activeEditSlot === 'primary'
                        ? loadout.primary === w.id
                        : loadout.secondary === w.id;
                    return (
                      <button
                        key={w.id}
                        onClick={() => handleSelectWeapon(w.id)}
                        className={`px-3 py-1.5 rounded text-left border transition-colors ${
                          selected
                            ? 'bg-white/14 border-amber-400 text-white'
                            : 'bg-[rgba(15,20,27,0.78)] border-white/10 text-white/75 hover:text-white hover:border-white/25'
                        }`}
                      >
                        <div className="text-xs font-semibold truncate">{w.name}</div>
                        <div className="text-[10px] text-white/55 truncate">{w.category}</div>
                      </button>
                    );
                  })}
                </div>

                {/* Match mode (4 modes) & Starting perspective */}
                <div className="flex flex-col gap-2">
                  <div className="flex flex-col gap-1">
                    <span className="text-[11px] text-white/55">Match mode</span>
                    <div className="grid grid-cols-2 gap-1 p-0.5 rounded bg-[rgba(15,20,27,0.88)] border border-white/10">
                      {(
                        [
                          ['tdm', 'Team Deathmatch'],
                          ['frontline', 'Frontline'],
                          ['br', 'BR · Verdansk'],
                          ['zombies', 'Zombies · Box'],
                        ] as const
                      ).map(([mId, label]) => (
                        <button
                          key={mId}
                          onClick={() => handleSelectMode(mId)}
                          className={`py-1.5 px-2 rounded text-[11px] font-semibold transition-colors whitespace-nowrap ${
                            loadout.mode === mId
                              ? mId === 'zombies'
                                ? 'bg-lime-400 text-slate-950'
                                : mId === 'br'
                                ? 'bg-emerald-400 text-slate-950'
                                : 'bg-amber-500 text-slate-950'
                              : 'text-white/75 hover:text-white'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-white/55">Camera view [F]</span>
                    <div className="grid grid-cols-2 gap-1 p-0.5 rounded bg-[rgba(15,20,27,0.88)] border border-white/10 w-[210px]">
                      <button
                        onClick={() => handleSelectPerspective('tpp')}
                        className={`py-1 rounded text-[11px] font-semibold transition-colors whitespace-nowrap ${
                          loadout.perspective === 'tpp'
                            ? 'bg-sky-400 text-slate-950'
                            : 'text-white/75 hover:text-white'
                        }`}
                      >
                        3rd Person
                      </button>
                      <button
                        onClick={() => handleSelectPerspective('fpp')}
                        className={`py-1 rounded text-[11px] font-semibold transition-colors whitespace-nowrap ${
                          loadout.perspective === 'fpp'
                            ? 'bg-sky-400 text-slate-950'
                            : 'text-white/75 hover:text-white'
                        }`}
                      >
                        1st Person
                      </button>
                    </div>
                  </div>
                </div>
              </>
            ) : lobbyTab === 'gunsmith' ? (
              /* === GUNSMITH CUSTOMIZATION PANEL === */
              <div className="flex flex-col gap-3">
                {/* Optic / Sight Picker */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-baseline justify-between">
                    <span className="text-[11px] font-medium text-white/70">Optic / Sight</span>
                    <span className="text-[11px] text-amber-400">{effectiveInspected.sight.name}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {SIGHT_LIST.map((s) => {
                      const active = inspectedAtt.sight === s.id;
                      return (
                        <button
                          key={s.id}
                          onClick={() => handleSelectSight(s.id)}
                          className={`px-3 py-2 rounded text-left border transition-colors ${
                            active
                              ? 'bg-amber-500/20 border-amber-400 text-white'
                              : 'bg-[rgba(15,20,27,0.82)] border-white/10 text-white/75 hover:text-white hover:border-white/25'
                          }`}
                        >
                          <div className="text-xs font-semibold">{s.name}</div>
                          <div className="text-[10px] text-white/55 truncate">{s.shortDesc}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Muzzle Picker */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-baseline justify-between">
                    <span className="text-[11px] font-medium text-white/70">Muzzle Attachment</span>
                    <span className="text-[11px] text-sky-400">{effectiveInspected.muzzle.name}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {MUZZLE_LIST.map((m) => {
                      const active = inspectedAtt.muzzle === m.id;
                      return (
                        <button
                          key={m.id}
                          onClick={() => handleSelectMuzzle(m.id)}
                          className={`px-3 py-2 rounded text-left border transition-colors ${
                            active
                              ? 'bg-sky-500/20 border-sky-400 text-white'
                              : 'bg-[rgba(15,20,27,0.82)] border-white/10 text-white/75 hover:text-white hover:border-white/25'
                          }`}
                        >
                          <div className="text-xs font-semibold">{m.name}</div>
                          <div className="text-[10px] text-white/55 truncate">{m.shortDesc}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              /* === CAMERA SENSITIVITY & AIM ASSIST PANEL === */
              <div className="p-4 rounded-md bg-[rgba(15,20,27,0.88)] border border-white/10 flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">Camera & Aim Control</span>
                  <button
                    onClick={handleResetControls}
                    className="text-[11px] text-white/55 hover:text-amber-400 transition-colors"
                  >
                    Reset defaults
                  </button>
                </div>

                {/* Look Sensitivity */}
                <label className="flex flex-col gap-1.5">
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="text-white/75">Look Sensitivity (Hipfire)</span>
                    <span className="font-mono text-amber-400 tabular-nums">{controls.lookSens.toFixed(2)}×</span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={2.5}
                    step={0.05}
                    value={controls.lookSens}
                    onChange={(e) => handleUpdateControls({ lookSens: parseFloat(e.target.value) })}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </label>

                {/* ADS Sensitivity */}
                <label className="flex flex-col gap-1.5">
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="text-white/75">ADS Aim Sensitivity</span>
                    <span className="font-mono text-amber-400 tabular-nums">{controls.adsSens.toFixed(2)}×</span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={1.8}
                    step={0.05}
                    value={controls.adsSens}
                    onChange={(e) => handleUpdateControls({ adsSens: parseFloat(e.target.value) })}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </label>

                <div className="h-[1px] bg-white/10" />

                {/* Aim Assist Toggle */}
                <div className="flex items-center justify-between">
                  <div className="flex flex-col">
                    <span className="text-xs font-semibold text-white">Tactical Aim Assist</span>
                    <span className="text-[11px] text-white/50">
                      Slowdown & soft tracking on visible targets
                    </span>
                  </div>
                  <button
                    onClick={() => handleUpdateControls({ aimAssistEnabled: !controls.aimAssistEnabled })}
                    className={`px-3 py-1 rounded text-xs font-semibold transition-colors ${
                      controls.aimAssistEnabled
                        ? 'bg-sky-400 text-slate-950'
                        : 'bg-white/10 text-white/65 hover:text-white'
                    }`}
                  >
                    {controls.aimAssistEnabled ? 'On' : 'Off'}
                  </button>
                </div>

                {/* Aim Assist Strength */}
                <label
                  className={`flex flex-col gap-1.5 transition-opacity ${
                    controls.aimAssistEnabled ? 'opacity-100' : 'opacity-40'
                  }`}
                >
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="text-white/75">Assist Strength</span>
                    <span className="font-mono text-sky-400 tabular-nums">
                      {Math.round(controls.aimAssistStrength * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    disabled={!controls.aimAssistEnabled}
                    value={controls.aimAssistStrength}
                    onChange={(e) => handleUpdateControls({ aimAssistStrength: parseFloat(e.target.value) })}
                    className="w-full accent-sky-400 cursor-pointer disabled:cursor-not-allowed"
                  />
                </label>

                <p className="text-[11px] text-white/48 leading-relaxed">
                  You can also tune sensitivity and aim assist anytime from the Pause menu (Esc).
                </p>
              </div>
            )}

            {/* Effective Weapon Stat Bars (shown for Loadout & Gunsmith) */}
            {lobbyTab !== 'aim' && (
              <div className="p-3 rounded-md bg-[rgba(15,20,27,0.84)] border border-white/10 flex flex-col gap-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-white">{effectiveInspected.base.name}</span>
                  <span className="text-[11px] text-white/55 tabular-nums">
                    {effectiveInspected.base.magSize} rd mag · {effectiveInspected.sight.name}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 pt-0.5">
                  {(
                    [
                      ['Damage', effectiveInspected.displayStats.dmg, '#f59e0b'],
                      ['Fire Rate', effectiveInspected.displayStats.rof, '#f59e0b'],
                      ['Control', effectiveInspected.displayStats.ctl, '#38bdf8'],
                      ['Mobility', effectiveInspected.displayStats.mob, '#a3e635'],
                    ] as const
                  ).map(([label, val, col]) => (
                    <div key={label} className="flex items-center gap-2">
                      <span className="text-[11px] text-white/55 w-14 shrink-0">{label}</span>
                      <div className="flex-1 h-1.5 bg-white/10 rounded-sm overflow-hidden">
                        <div
                          className="h-full transition-[width] duration-150"
                          style={{ width: `${val}%`, backgroundColor: col }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Primary CTA */}
            <div className="flex items-center gap-4 pt-1">
              <button
                onClick={handlePlay}
                className="flex items-center justify-center gap-2.5 px-8 py-3 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-base tracking-wide transition-colors whitespace-nowrap shrink-0"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                <Play className="w-4 h-4 fill-slate-950" />
                Play Match
              </button>

              <div className="flex items-center gap-3 text-xs text-white/70 tabular-nums">
                <div>
                  <span className="text-white/45 mr-1">Best</span>
                  <span className="font-mono font-semibold text-white">{profile.bestKills}</span>
                </div>
                <span aria-hidden="true" className="text-white/25">·</span>
                <div>
                  <span className="text-white/45 mr-1">Wins</span>
                  <span className="font-mono font-semibold text-white">{profile.wins}</span>
                </div>
                <span aria-hidden="true" className="text-white/25">·</span>
                <div>
                  <span className="text-white/45 mr-1">Wave</span>
                  <span className="font-mono font-semibold text-white">{profile.bestWave}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom compact control strip */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/68 pointer-events-none">
            <span><strong className="text-white font-mono">WASD</strong> Move</span>
            <span><strong className="text-white font-mono">Shift</strong> Tac Sprint</span>
            <span><strong className="text-white font-mono">C</strong> Crouch / Slide</span>
            <span><strong className="text-white font-mono">Z</strong> Dive</span>
            <span><strong className="text-white font-mono">Space</strong> Jump / Mantle</span>
            <span><strong className="text-white font-mono">3</strong> Karambit</span>
            <span><strong className="text-white font-mono">X</strong> Blast Jump</span>
            <span><strong className="text-white font-mono">F</strong> 1st / 3rd</span>
            <span><strong className="text-white font-mono">E</strong> Plate / Crate</span>
            <span><strong className="text-white font-mono">G</strong> Frag</span>
            <span><strong className="text-white font-mono">T</strong> Flash</span>
            <span><strong className="text-white font-mono">V</strong> Recon</span>
            <span><strong className="text-emerald-300 font-mono">M</strong> Map</span>
            <span><strong className="text-lime-300 font-mono">B</strong> Mystery Box</span>
          </div>
        </div>
      )}

      {/* ================= ACTIVE IN-MATCH HUD ================= */}
      {hud && hud.phase === 'playing' && (
        <div className="fixed inset-0 z-20 pointer-events-none">
          {/* Top-Left Minimap + Live View Toggle */}
          <div className="absolute top-4 left-4 flex flex-col gap-2">
            <Minimap
              obstacles={obstacles}
              arenaHalf={hud.mode === 'br' ? hud.brMapHalf : arenaHalf}
              entities={hud.minimapEntities}
              playerX={hud.playerX}
              playerZ={hud.playerZ}
              playerYaw={hud.playerYaw}
              uavActive={hud.uavActiveTimer > 0}
              mapImageUrl={hud.mode === 'br' ? VERDANSK_MAP_URL : undefined}
              brZone={
                hud.mode === 'br'
                  ? {
                      radius: hud.brZoneRadius,
                      targetRadius: hud.brZoneTargetRadius,
                      cx: hud.brZoneCenterX,
                      cz: hud.brZoneCenterZ,
                    }
                  : undefined
              }
              brPlane={
                hud.mode === 'br' && hud.brPlaneProgress < 1
                  ? {
                      sx: hud.brPlaneStartX,
                      sz: hud.brPlaneStartZ,
                      ex: hud.brPlaneEndX,
                      ez: hud.brPlaneEndZ,
                      x: hud.brPlaneX,
                      z: hud.brPlaneZ,
                      yaw: hud.brPlaneYaw,
                      active: true,
                    }
                  : undefined
              }
            />
            <div className="flex items-center gap-1.5 pointer-events-auto">
              <button
                onClick={handleToggleInMatchPerspective}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[rgba(13,18,24,0.84)] border border-white/14 text-[11px] font-mono text-white/90 hover:border-amber-400 transition-colors"
              >
                <Eye className="w-3 h-3 text-sky-400" />
                <span>{hud.perspective === 'fpp' ? 'FPP' : 'TPP'} [F]</span>
              </button>
              {hud.mode === 'br' ? (
                <button
                  onClick={() => setTacMapOpen((open) => !open)}
                  className="flex items-center gap-1 px-2 py-1 rounded bg-[rgba(13,18,24,0.84)] border border-white/14 text-[11px] font-mono text-emerald-300 hover:border-emerald-400 transition-colors"
                >
                  <MapIcon className="w-3 h-3" />
                  <span>[M]</span>
                </button>
              ) : (
                hud.perspective === 'tpp' && (
                  <span className="text-[10px] font-mono text-white/70">
                    {hud.shoulderSide === 1 ? 'R' : 'L'} [Q]
                  </span>
                )
              )}
            </div>
          </div>

          {/* Top-Center Scoreboard */}
          <div className="absolute top-4 left-1/2 -translate-x-1/2 flex items-center gap-4 px-5 py-2 rounded-md bg-[rgba(13,18,24,0.84)] border border-white/12 tabular-nums">
            {hud.mode === 'tdm' || hud.mode === 'frontline' ? (
              <>
                <div className="flex items-baseline gap-2">
                  <span className="text-[11px] text-sky-400 font-semibold">Team</span>
                  <span
                    className="text-2xl font-bold text-white leading-none"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {hud.allyKills}
                  </span>
                </div>
                <div className="flex flex-col items-center px-2.5 border-x border-white/12">
                  <span className="text-xs font-mono text-white/85">{formatClock(hud.matchTime)}</span>
                  <span className="text-[10px] text-white/50">
                    {hud.mode === 'frontline' ? 'Frontline' : 'TDM'} · Goal {hud.targetKills}
                  </span>
                </div>
                <div className="flex items-baseline gap-2">
                  <span
                    className="text-2xl font-bold text-red-400 leading-none"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {hud.enemyKills}
                  </span>
                  <span className="text-[11px] text-red-400/90 font-semibold">Enemy</span>
                </div>
              </>
            ) : hud.mode === 'br' ? (
              <>
                <div className="flex items-baseline gap-2">
                  <span className="text-[11px] text-lime-400 font-semibold">Alive</span>
                  <span
                    className="text-2xl font-bold text-white leading-none"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {hud.brAlive}
                  </span>
                </div>
                <div className="h-6 w-[1px] bg-white/12" />
                <div className="flex items-baseline gap-2">
                  <span className="text-[11px] text-white/60">Elims</span>
                  <span className="text-lg font-mono font-bold text-amber-400">{hud.playerKills}</span>
                </div>
                <div className="h-6 w-[1px] bg-white/12" />
                <div className="flex items-baseline gap-1">
                  <span className="text-xs font-mono font-bold text-emerald-400">
                    ${hud.brCash.toLocaleString()}
                  </span>
                </div>
                <div className="h-6 w-[1px] bg-white/12" />
                <span className="text-xs font-mono text-white/85 whitespace-nowrap">
                  {hud.brInStorm ? (
                    <span className="text-lime-400 font-bold">GAS</span>
                  ) : (
                    hud.brPoiName
                  )}
                </span>
              </>
            ) : (
              <>
                <div className="flex items-baseline gap-2">
                  <span className="text-[11px] text-lime-400 font-semibold">Wave</span>
                  <span
                    className="text-2xl font-bold text-white leading-none"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {hud.waveNumber}
                  </span>
                </div>
                <div className="h-6 w-[1px] bg-white/12" />
                <div className="flex items-baseline gap-1.5">
                  <span className="text-[11px] text-white/60">Points</span>
                  <span className="text-lg font-mono font-bold text-amber-300">{hud.zombiePoints}</span>
                </div>
                <div className="h-6 w-[1px] bg-white/12" />
                <div className="flex items-baseline gap-1.5">
                  <span className="text-[11px] text-white/60">
                    {hud.waveBreakTimer > 0 ? 'Break' : 'Left'}
                  </span>
                  <span
                    className={`text-lg font-mono font-bold ${
                      hud.waveBreakTimer > 0 ? 'text-emerald-400' : 'text-lime-300'
                    }`}
                  >
                    {hud.waveBreakTimer > 0
                      ? `${Math.ceil(hud.waveBreakTimer)}s`
                      : hud.zombiesLeft}
                  </span>
                </div>
                <div className="h-6 w-[1px] bg-white/12" />
                <span className="text-xs font-mono text-white/80">{formatClock(hud.matchTime)}</span>
              </>
            )}
          </div>

          {/* Top-Right Kill Feed & Controls */}
          <div className="absolute top-4 right-4 flex flex-col items-end gap-2">
            <div className="flex items-center gap-1.5 pointer-events-auto">
              <button
                onClick={handleToggleMute}
                className="w-8 h-8 flex items-center justify-center rounded bg-[rgba(13,18,24,0.78)] border border-white/10 text-white/80 hover:text-white"
                aria-label="Toggle audio"
              >
                {hud.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={() => {
                  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
                }}
                className="h-8 px-2.5 flex items-center gap-1.5 rounded bg-[rgba(13,18,24,0.78)] border border-white/10 text-xs text-white/80 hover:text-white"
              >
                <Pause className="w-3.5 h-3.5" />
                <span className="font-mono text-[11px]">Esc</span>
              </button>
            </div>

            <div className="flex flex-col items-end gap-1 mt-1">
              {hud.killFeed.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[rgba(13,18,24,0.8)] border border-white/10 text-[11px] font-mono"
                >
                  <span className={item.killer === 'You' ? 'text-amber-400 font-semibold' : 'text-red-400'}>
                    {item.killer}
                  </span>
                  <span className="text-white/45">{item.headshot ? 'HS' : '·'}</span>
                  <span className="text-white/60">{item.weapon}</span>
                  <span className="text-white/45">→</span>
                  <span className={item.victim === 'You' ? 'text-amber-300' : 'text-white/90'}>
                    {item.victim}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* 3D Projected Enemy Overhead Markers */}
          {hud.markers.map((m) => (
            <div
              key={m.id}
              className="absolute -translate-x-1/2 -translate-y-full flex flex-col items-center"
              style={{ left: `${m.x}%`, top: `${m.y}%` }}
            >
              <span className="text-[10px] font-mono text-white/90 leading-none mb-0.5 drop-shadow">
                {m.name} · {m.distance}m
              </span>
              <div className="w-11 h-1 bg-black/70 overflow-hidden mb-[1px]">
                <div className="h-full bg-sky-400" style={{ width: `${m.armorRatio * 100}%` }} />
              </div>
              <div className="w-11 h-1.5 bg-black/70 overflow-hidden">
                <div className="h-full bg-red-500" style={{ width: `${m.hpRatio * 100}%` }} />
              </div>
              {m.revealed && (
                <div className="w-2 h-2 border-r border-b border-red-400 rotate-45 -mt-0.5 opacity-85" />
              )}
            </div>
          ))}

          {/* Floating Damage Numbers */}
          {hud.floatingDamages.map((f) => (
            <div
              key={f.id}
              className="absolute font-mono font-bold text-sm tabular-nums drop-shadow"
              style={{
                left: `${f.x}%`,
                top: `${f.y}%`,
                color: f.armorBreak ? '#38bdf8' : f.headshot ? '#f59e0b' : '#ffffff',
                animation: 'dmg-float 0.72s ease-out forwards',
              }}
            >
              {f.amount}
            </div>
          ))}

          {/* Directional Red Damage Arc */}
          {hud.damageDirAlpha > 0.02 && hud.damageDirAngle !== null && (
            <div
              className="absolute left-1/2 top-1/2 w-44 h-44 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
              style={{
                opacity: hud.damageDirAlpha,
                transform: `translate(-50%, -50%) rotate(${(-hud.damageDirAngle * 180) / Math.PI}deg)`,
              }}
            >
              <div className="w-16 h-1.5 bg-red-500 rounded-full mx-auto shadow-[0_0_12px_rgba(239,68,68,0.85)]" />
            </div>
          )}

          {/* Dynamic Center Crosshair (hidden in ADS optic & while airborne in BR) */}
          {!isScope3x &&
            !hideHipCrosshair &&
            !(hud.mode === 'br' && hud.brStage !== 'ground') && (
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
              {isKarambit ? (
                <div className="w-1.5 h-1.5 rounded-full bg-amber-300 shadow" />
              ) : (
                <div className="relative w-1 h-1">
                  <div
                    className={`absolute left-1/2 top-1/2 w-[3px] h-[3px] -translate-x-1/2 -translate-y-1/2 rounded-full shadow transition-colors duration-75 ${
                      hud.aimAssistActive ? 'bg-amber-400' : 'bg-white'
                    }`}
                  />
                  <div
                    className={`absolute left-1/2 w-[2px] h-2.5 -translate-x-1/2 shadow transition-colors duration-75 ${
                      hud.aimAssistActive ? 'bg-amber-300' : 'bg-white'
                    }`}
                    style={{ bottom: `${6 + hud.spreadNorm * 18}px` }}
                  />
                  <div
                    className={`absolute left-1/2 w-[2px] h-2.5 -translate-x-1/2 shadow transition-colors duration-75 ${
                      hud.aimAssistActive ? 'bg-amber-300' : 'bg-white'
                    }`}
                    style={{ top: `${6 + hud.spreadNorm * 18}px` }}
                  />
                  <div
                    className={`absolute top-1/2 h-[2px] w-2.5 -translate-y-1/2 shadow transition-colors duration-75 ${
                      hud.aimAssistActive ? 'bg-amber-300' : 'bg-white'
                    }`}
                    style={{ right: `${6 + hud.spreadNorm * 18}px` }}
                  />
                  <div
                    className={`absolute top-1/2 h-[2px] w-2.5 -translate-y-1/2 shadow transition-colors duration-75 ${
                      hud.aimAssistActive ? 'bg-amber-300' : 'bg-white'
                    }`}
                    style={{ left: `${6 + hud.spreadNorm * 18}px` }}
                  />
                </div>
              )}
            </div>
          )}

          {/* Subtle center precision dot when ADS through 3x scope in FPP on non-sniper guns */}
          {hideHipCrosshair && hud.activeSight === 'scope3x' && (
            <div className="absolute left-1/2 top-1/2 w-1.5 h-1.5 rounded-full bg-lime-400 -translate-x-1/2 -translate-y-1/2 shadow" />
          )}

          {/* Hitmarker X */}
          {hud.hitmarkerKind !== 'none' && hud.hitmarkerSeq > 0 && (
            <div
              key={hud.hitmarkerSeq}
              className="absolute left-1/2 top-1/2 w-8 h-8"
              style={{ animation: 'hitmarker-pop 0.22s ease-out forwards' }}
            >
              <svg viewBox="0 0 32 32" className="w-full h-full">
                <line x1="6" y1="6" x2="12" y2="12" stroke={hitmarkerColor} strokeWidth={hud.hitmarkerKind === 'kill' ? '3' : '2.2'} strokeLinecap="round" />
                <line x1="26" y1="6" x2="20" y2="12" stroke={hitmarkerColor} strokeWidth={hud.hitmarkerKind === 'kill' ? '3' : '2.2'} strokeLinecap="round" />
                <line x1="6" y1="26" x2="12" y2="20" stroke={hitmarkerColor} strokeWidth={hud.hitmarkerKind === 'kill' ? '3' : '2.2'} strokeLinecap="round" />
                <line x1="26" y1="26" x2="20" y2="20" stroke={hitmarkerColor} strokeWidth={hud.hitmarkerKind === 'kill' ? '3' : '2.2'} strokeLinecap="round" />
              </svg>
            </div>
          )}

          {/* Reload / Armor Plate Center Progress Bar */}
          {(hud.reloadingProgress > 0 || hud.platingProgress > 0) && (
            <div className="absolute left-1/2 top-[59%] -translate-x-1/2 flex flex-col items-center gap-1 w-36">
              <span className="text-[11px] font-mono font-semibold text-white">
                {hud.platingProgress > 0 ? 'Inserting plate' : 'Reloading'}
              </span>
              <div className="w-full h-1.5 bg-black/70 rounded-sm overflow-hidden">
                <div
                  className={`h-full ${hud.platingProgress > 0 ? 'bg-sky-400' : 'bg-amber-400'}`}
                  style={{ width: `${(hud.platingProgress > 0 ? hud.platingProgress : hud.reloadingProgress) * 100}%` }}
                />
              </div>
            </div>
          )}

          {/* Streak Callout */}
          {hud.streak >= 3 && (
            <div className="absolute top-20 left-1/2 -translate-x-1/2 text-xs font-mono font-bold tracking-wider text-amber-400">
              {hud.streak} Elimination Streak
            </div>
          )}

          {/* Frontline Spawn Shield Badge */}
          {hud.respawnShield && (
            <div className="absolute top-24 left-1/2 -translate-x-1/2 px-3 py-1 rounded bg-[rgba(14,165,233,0.22)] border border-sky-400/60 text-[11px] font-mono font-semibold text-sky-200">
              Spawn Shield Active
            </div>
          )}

          {/* BR Outside Safe Zone Gas Alert */}
          {hud.mode === 'br' && hud.brInStorm && (
            <div className="absolute top-24 left-1/2 -translate-x-1/2 px-3.5 py-1 rounded bg-[rgba(101,163,13,0.34)] border border-lime-400/80 text-xs font-mono font-bold text-lime-100">
              Move out of the Gas Zone
            </div>
          )}

          {/* Warzone C-130 Cargo Plane Drop Prompt */}
          {hud.mode === 'br' && hud.brStage === 'plane' && (
            <div className="absolute bottom-28 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 px-6 py-3 rounded-md bg-[rgba(13,18,24,0.9)] border border-amber-400/60 shadow-xl">
              <div className="flex items-center gap-2 text-xs font-mono text-white/75 tracking-wide">
                <Plane className="w-4 h-4 text-amber-400" />
                <span>C-130 OVER {hud.brPoiName.toUpperCase()}</span>
              </div>
              <div className="text-lg font-extrabold tracking-wider text-white" style={{ fontFamily: 'var(--font-display)' }}>
                JUMP <span className="text-amber-400 font-mono">[SPACE]</span>
              </div>
              <div className="w-56 h-1.5 bg-white/15 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-[width] duration-75"
                  style={{ width: `${Math.min(100, Math.max(0, hud.brPlaneProgress * 100))}%` }}
                />
              </div>
            </div>
          )}

          {/* Warzone Skydive / Parachute Altimeter */}
          {hud.mode === 'br' && (hud.brStage === 'freefall' || hud.brStage === 'parachute') && (
            <div className="absolute right-6 top-1/2 -translate-y-1/2 flex items-center gap-3 px-3.5 py-3 rounded-md bg-[rgba(13,18,24,0.88)] border border-white/14">
              <div className="relative w-2.5 h-32 bg-white/12 rounded-full overflow-hidden flex flex-col justify-end">
                <div
                  className={`w-full transition-[height] duration-75 ${
                    hud.brStage === 'parachute' ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                  style={{ height: `${Math.min(100, Math.max(0, (hud.brAltitude / 150) * 100))}%` }}
                />
              </div>
              <div className="flex flex-col gap-1 tabular-nums">
                <span className="text-[10px] font-mono text-white/55 uppercase">
                  {hud.brStage === 'parachute' ? 'Parachute' : 'Freefall'}
                </span>
                <span className="text-xl font-mono font-bold text-white leading-none">
                  {Math.round(hud.brAltitude)}m
                </span>
                <span className="text-xs font-mono text-sky-300">
                  {Math.round(hud.brSpeed)} m/s
                </span>
                <span className="mt-1 text-[10px] font-mono font-bold text-amber-300 whitespace-nowrap">
                  {hud.brStage === 'parachute' ? 'CUT [SPACE]' : 'CHUTE [SPACE]'}
                </span>
              </div>
            </div>
          )}

          {/* Warzone Supply Box Loot Prompt */}
          {hud.mode === 'br' && hud.brStage === 'ground' && hud.nearSupplyBox && (
            <div className="absolute bottom-28 left-1/2 -translate-x-1/2 flex items-center gap-2 px-4 py-2 rounded-md bg-[rgba(13,18,24,0.9)] border border-amber-400/75 text-xs font-mono font-bold text-white shadow-lg">
              <Package className="w-4 h-4 text-amber-400" />
              <span>Supply Box</span>
              <span className="text-amber-400">[E]</span>
            </div>
          )}

          {/* Warzone BR Random Weapon + Random Sight Loot Banner */}
          {hud.mode === 'br' && hud.brLootBanner && (
            <div
              className={`absolute top-20 left-1/2 -translate-x-1/2 flex flex-col items-center gap-0.5 px-5 py-2.5 rounded-md bg-[rgba(13,18,24,0.92)] border shadow-xl ${
                hud.brLootBanner.rarity === 'epic'
                  ? 'border-purple-400/80'
                  : hud.brLootBanner.rarity === 'rare'
                  ? 'border-sky-400/80'
                  : 'border-amber-400/70'
              }`}
            >
              <span
                className={`text-sm font-extrabold tracking-wide ${
                  hud.brLootBanner.rarity === 'epic'
                    ? 'text-purple-300'
                    : hud.brLootBanner.rarity === 'rare'
                    ? 'text-sky-300'
                    : 'text-amber-300'
                }`}
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {hud.brLootBanner.weaponName}
              </span>
              <span className="text-[11px] font-mono text-white/80">
                {hud.brLootBanner.sightName} · {hud.brLootBanner.muzzleName} · +$1,500
              </span>
            </div>
          )}

          {/* Zombies 5-Second Wave Break Banner */}
          {hud.mode === 'zombies' && hud.waveBreakTimer > 0 && !hud.gunShopOpen && (
            <div className="absolute top-20 left-1/2 -translate-x-1/2 flex flex-col items-center gap-0.5 px-5 py-2 rounded-md bg-[rgba(13,18,24,0.92)] border border-emerald-400/70 shadow-lg">
              <span className="text-xs font-mono font-bold text-emerald-300 tracking-wide">
                WAVE {hud.waveNumber} CLEAR · NEXT WAVE IN {Math.ceil(hud.waveBreakTimer)}s
              </span>
              <span className="text-[10px] font-mono text-white/70">
                Visit the Gun Shop on the west side [E] or Mystery Box [B]
              </span>
            </div>
          )}

          {/* Zombies Side Gun Shop Prompt */}
          {hud.mode === 'zombies' && hud.nearGunShop && !hud.gunShopOpen && (
            <div className="absolute bottom-28 left-1/2 -translate-x-1/2 flex items-center gap-2 px-4 py-2 rounded-md bg-[rgba(13,18,24,0.92)] border border-emerald-400/80 text-xs font-mono font-bold text-white shadow-lg">
              <ShoppingBag className="w-4 h-4 text-emerald-400" />
              <span>Gun Shop</span>
              <span className="text-emerald-400">[E]</span>
            </div>
          )}

          {/* Zombies Mystery Box Prompt & Wonder Weapon Reward Banner */}
          {hud.mode === 'zombies' && (hud.mysteryBoxState !== 'idle' || hud.nearMysteryBox) && (
            <div className="absolute bottom-24 left-1/2 -translate-x-1/2 flex flex-col items-center gap-0.5 px-5 py-2.5 rounded-md border shadow-lg text-center bg-[rgba(13,18,24,0.92)] border-amber-400/60">
              {hud.mysteryBoxState === 'spinning' ? (
                <>
                  <span className="text-xs font-mono font-bold text-amber-300 tracking-wide">
                    Mystery Box Spinning...
                  </span>
                  <span className="text-[10px] text-white/60">1% Ray Gun · Ray Shotgun · Laser Gun</span>
                </>
              ) : hud.mysteryBoxState === 'won_wonder' ? (
                <>
                  <span className="text-sm font-mono font-extrabold text-cyan-300 tracking-wide">
                    WONDER WEAPON · {hud.mysteryBoxLabel}
                  </span>
                  <span className="text-[10px] text-amber-300">Equipped with full ammo</span>
                </>
              ) : hud.mysteryBoxState === 'won_gun' ? (
                <>
                  <span className="text-xs font-mono font-bold text-amber-300">
                    Mystery Box · {hud.mysteryBoxLabel}
                  </span>
                  <span className="text-[10px] text-white/60">Equipped to active slot</span>
                </>
              ) : (
                <>
                  <span className="text-xs font-mono font-bold text-white">
                    Mystery Box ·{' '}
                    <span className={hud.zombiePoints >= hud.mysteryBoxCost ? 'text-amber-300' : 'text-red-400'}>
                      {hud.mysteryBoxCost} pts
                    </span>{' '}
                    {hud.zombiePoints >= hud.mysteryBoxCost && (
                      <span className="text-lime-300">[B]</span>
                    )}
                  </span>
                  <span className="text-[10px] text-white/60">
                    1% Ray Gun · Ray Shotgun · Laser Gun
                  </span>
                </>
              )}
            </div>
          )}

          {/* Bottom-Left Health, Segmented Armor Plates & Tac Sprint Stamina */}
          <div className="absolute bottom-5 left-5 flex flex-col gap-2 w-64 p-3 rounded-md bg-[rgba(13,18,24,0.84)] border border-white/12">
            <div className="flex items-center justify-between text-[11px]">
              <div className="flex items-center gap-1.5 text-sky-400 font-semibold">
                <Shield className="w-3.5 h-3.5" />
                <span>Armor</span>
              </div>
              <span className="font-mono text-white/80 tabular-nums">
                {hud.plates}/{hud.maxPlates} plates [E]
              </span>
            </div>
            <div
              className="grid gap-1.5"
              style={{
                gridTemplateColumns: `repeat(${Math.max(2, Math.round(hud.maxArmor / 50))}, minmax(0, 1fr))`,
              }}
            >
              {Array.from({ length: Math.max(2, Math.round(hud.maxArmor / 50)) }, (_, seg) => {
                const segVal = Math.max(0, Math.min(50, hud.armor - seg * 50));
                return (
                  <div key={seg} className="h-2.5 bg-white/10 rounded-xs overflow-hidden">
                    <div
                      className="h-full bg-sky-400 transition-[width] duration-75"
                      style={{ width: `${(segVal / 50) * 100}%` }}
                    />
                  </div>
                );
              })}
            </div>

            <div className="flex items-center gap-2.5 pt-0.5">
              <div className="flex-1 h-3 bg-white/10 rounded-xs overflow-hidden">
                <div
                  className={`h-full transition-[width] duration-75 ${
                    hud.hp < 35 ? 'bg-red-500' : 'bg-white'
                  }`}
                  style={{ width: `${(hud.hp / hud.maxHp) * 100}%` }}
                />
              </div>
              <span className="font-mono font-bold text-sm text-white w-8 text-right tabular-nums">
                {hud.hp}
              </span>
            </div>

            {hud.mode === 'br' && (
              <div className="flex items-center gap-2 pt-0.5">
                <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-[width] duration-75 ${
                      hud.isTacSprinting ? 'bg-amber-400' : 'bg-white/65'
                    }`}
                    style={{ width: `${Math.max(0, Math.min(100, hud.brStamina))}%` }}
                  />
                </div>
                <span className="text-[9px] font-mono font-semibold text-white/65 tracking-wider uppercase min-w-[54px] text-right">
                  {hud.isDiving
                    ? 'Dive'
                    : hud.isMantling
                    ? 'Mantle'
                    : hud.isSliding
                    ? 'Slide'
                    : hud.isTacSprinting
                    ? 'Tac Spr'
                    : hud.isCrouching
                    ? 'Crouch'
                    : 'Stamina'}
                </span>
              </div>
            )}
          </div>

          {/* Bottom-Right Weapon, Attachments, Ammo & Tacticals */}
          <div className="absolute bottom-5 right-5 flex flex-col items-end gap-2">
            <div className="flex items-center gap-2">
              <div className="relative flex flex-col overflow-hidden rounded-md bg-[rgba(13,18,24,0.84)] border border-white/12">
                <div className="flex items-center gap-2 px-3 py-1.5 text-xs">
                  <Bomb className={`w-3.5 h-3.5 ${hud.grenades > 0 ? 'text-amber-400' : 'text-white/35'}`} />
                  <span className="font-mono font-semibold text-white tabular-nums">
                    {hud.grenades}/{hud.maxGrenades}
                  </span>
                  <span className="font-mono text-[11px] text-white/50">[G / X]</span>
                </div>
                {hud.grenades < hud.maxGrenades && (
                  <div className="h-[2px] w-full bg-white/10">
                    <div
                      className="h-full bg-sky-400 transition-[width] duration-75"
                      style={{ width: `${Math.max(0, Math.min(1, hud.grenadeRecharge)) * 100}%` }}
                    />
                  </div>
                )}
              </div>

              <div className="relative flex flex-col overflow-hidden rounded-md bg-[rgba(13,18,24,0.84)] border border-white/12">
                <div className="flex items-center gap-2 px-3 py-1.5 text-xs">
                  <Sun className={`w-3.5 h-3.5 ${hud.flashes > 0 ? 'text-yellow-300' : 'text-white/35'}`} />
                  <span className="font-mono font-semibold text-white tabular-nums">
                    {hud.flashes}/{hud.maxFlashes}
                  </span>
                  <span className="font-mono text-[11px] text-white/50">[T]</span>
                </div>
                {hud.flashes < hud.maxFlashes && (
                  <div className="h-[2px] w-full bg-white/10">
                    <div
                      className="h-full bg-yellow-300 transition-[width] duration-75"
                      style={{ width: `${Math.max(0, Math.min(1, hud.flashRecharge)) * 100}%` }}
                    />
                  </div>
                )}
              </div>

              <div
                className={`flex items-center gap-2 px-3 py-1.5 rounded-md border text-xs ${
                  hud.uavCharge >= 100
                    ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                    : 'bg-[rgba(13,18,24,0.84)] border-white/12 text-white/75'
                }`}
              >
                <Radar className="w-3.5 h-3.5" />
                <span className="font-mono font-semibold tabular-nums">
                  {hud.uavActiveTimer > 0
                    ? `${Math.ceil(hud.uavActiveTimer)}s`
                    : `${hud.uavCharge}%`}
                </span>
                <span className="font-mono text-[11px] opacity-70">[V]</span>
              </div>
            </div>

            <div className="flex flex-col gap-1.5 min-w-[272px] p-3.5 rounded-md bg-[rgba(13,18,24,0.86)] border border-white/12">
              <div className="flex items-baseline justify-between gap-4">
                <div className="flex flex-col">
                  <span
                    className={`text-xl font-bold leading-none ${
                      !isKarambit && activeWeapon.wonder ? 'text-cyan-300' : 'text-white'
                    }`}
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    {isKarambit ? 'Karambit' : activeWeapon.name}
                  </span>
                  <span className="text-[10px] text-white/55 mt-0.5">
                    {isKarambit
                      ? 'Damascus · Melee · +18% Speed'
                      : activeWeapon.wonder
                      ? 'Wonder Weapon · Mystery Box'
                      : `${activeSightSpec.name} · ${activeMuzzleSpec.name}`}
                  </span>
                </div>
                {isKarambit ? (
                  <div className="flex flex-col items-end tabular-nums">
                    <span className="text-2xl font-bold font-mono leading-none text-amber-300">∞</span>
                    <span className="text-[10px] font-mono text-white/50 mt-0.5">RMB Spin</span>
                  </div>
                ) : (
                  <div className="flex items-baseline gap-1 tabular-nums">
                    <span
                      className={`text-3xl font-bold font-mono leading-none ${
                        hud.ammoInMag === 0 ? 'text-red-400' : 'text-white'
                      }`}
                    >
                      {hud.ammoInMag}
                    </span>
                    <span className="text-sm font-mono text-white/50">/ {hud.reserveAmmo}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2.5 pt-1 border-t border-white/10 text-[11px] font-mono">
                <span className={hud.activeSlot === 0 ? 'text-amber-400 font-semibold truncate' : hud.hasPrimary ? 'text-white/45 truncate' : 'text-white/25 italic truncate'}>
                  1 {hud.hasPrimary ? WEAPONS[hud.primaryWeapon].name : hud.mode === 'br' ? 'Empty (Loot)' : 'Empty (Shop)'}
                </span>
                <span className={hud.activeSlot === 1 ? 'text-amber-400 font-semibold truncate' : hud.hasSecondary ? 'text-white/45 truncate' : 'text-white/25 italic truncate'}>
                  2 {hud.hasSecondary ? WEAPONS[hud.secondaryWeapon].name : hud.mode === 'br' ? 'Empty (Loot)' : 'Empty (Shop)'}
                </span>
                <span className={hud.activeSlot === 2 ? 'text-amber-400 font-semibold shrink-0' : 'text-white/45 shrink-0'}>
                  3 Karambit
                </span>
              </div>
            </div>
          </div>

          {/* Zombies Gun Shop Modal (west wall kiosk) */}
          {hud.mode === 'zombies' && hud.gunShopOpen && (
            <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/68 p-6 pointer-events-auto">
              <div className="w-full max-w-2xl p-5 rounded-lg bg-[#10171d] border border-emerald-400/50 shadow-2xl flex flex-col gap-3.5 max-h-[88vh]">
                <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                  <div className="flex items-center gap-2.5">
                    <ShoppingBag className="w-5 h-5 text-emerald-400" />
                    <h2
                      className="text-2xl font-bold text-white tracking-wide"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      GUN SHOP
                    </h2>
                    <span className="px-2.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 font-mono text-xs font-bold text-amber-300">
                      {hud.zombiePoints} pts
                    </span>
                  </div>
                  <button
                    onClick={() => engineRef.current?.setGunShopOpen(false)}
                    className="flex items-center gap-1 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-xs font-mono text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Close [E]</span>
                  </button>
                </div>

                {/* Quick refills */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    disabled={hud.zombiePoints < 300 || (!hud.hasPrimary && !hud.hasSecondary)}
                    onClick={() => engineRef.current?.buyGunShopAmmo()}
                    className="flex items-center justify-between px-3.5 py-2 rounded border border-sky-400/40 bg-sky-500/12 hover:bg-sky-500/22 disabled:opacity-40 text-xs font-mono text-white transition-colors"
                  >
                    <span>Max Ammo Refill</span>
                    <span className="text-amber-300 font-bold">300 pts</span>
                  </button>
                  <button
                    disabled={hud.zombiePoints < 250}
                    onClick={() => engineRef.current?.buyGunShopPlates()}
                    className="flex items-center justify-between px-3.5 py-2 rounded border border-emerald-400/40 bg-emerald-500/12 hover:bg-emerald-500/22 disabled:opacity-40 text-xs font-mono text-white transition-colors"
                  >
                    <span>+2 Armor Plates & Full Vest</span>
                    <span className="text-amber-300 font-bold">250 pts</span>
                  </button>
                </div>

                {/* Weapon catalog */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 overflow-y-auto pr-1">
                  {WEAPON_LIST.map((w) => {
                    const price = ZOMBIE_WEAPON_PRICES[w.id];
                    const canAfford = hud.zombiePoints >= price;
                    const owned =
                      (hud.hasPrimary && hud.primaryWeapon === w.id) ||
                      (hud.hasSecondary && hud.secondaryWeapon === w.id);
                    return (
                      <button
                        key={w.id}
                        disabled={!canAfford}
                        onClick={() => engineRef.current?.buyGunShopWeapon(w.id)}
                        className={`flex flex-col items-start gap-0.5 p-2.5 rounded border text-left transition-colors ${
                          owned
                            ? 'bg-emerald-500/15 border-emerald-400/60 text-white'
                            : canAfford
                            ? 'bg-white/6 border-white/15 hover:border-emerald-400 text-white'
                            : 'bg-black/25 border-white/8 text-white/40 cursor-not-allowed'
                        }`}
                      >
                        <div className="w-full flex items-center justify-between gap-1">
                          <span className="text-xs font-bold truncate">{w.name}</span>
                          <span className={`text-[10px] font-mono font-bold shrink-0 ${canAfford ? 'text-amber-300' : 'text-red-400/70'}`}>
                            {price}
                          </span>
                        </div>
                        <span className="text-[10px] text-white/55 truncate w-full">
                          {owned ? 'Equipped · Refill' : w.category}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {!hud.pointerLocked && !tacMapOpen && !hud.gunShopOpen && (
            <div className="absolute bottom-5 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded bg-[rgba(13,18,24,0.86)] border border-white/15 text-xs text-white/85 whitespace-nowrap">
              Click arena to lock aim · Drag mouse to look
            </div>
          )}

          {/* Expanded Warzone Verdansk Tac-Map (M or Tab) */}
          {tacMapOpen && hud.mode === 'br' && (
            <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/58 pointer-events-auto">
              <div className="flex flex-col gap-2.5 p-4 rounded-lg bg-[#10161d] border border-emerald-400/40 shadow-2xl">
                <div className="flex items-center justify-between">
                  <div className="flex items-baseline gap-2.5">
                    <span
                      className="text-xl font-bold text-white tracking-wide"
                      style={{ fontFamily: 'var(--font-display)' }}
                    >
                      VERDANSK
                    </span>
                    <span className="text-[11px] font-mono text-emerald-400">
                      {hud.brPoiName} · ${hud.brCash.toLocaleString()}
                    </span>
                  </div>
                  <button
                    onClick={() => setTacMapOpen(false)}
                    className="flex items-center gap-1 px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] font-mono text-white/85"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>[M]</span>
                  </button>
                </div>
                <Minimap
                  obstacles={[]}
                  arenaHalf={hud.brMapHalf}
                  entities={hud.minimapEntities}
                  playerX={hud.playerX}
                  playerZ={hud.playerZ}
                  playerYaw={hud.playerYaw}
                  uavActive={hud.uavActiveTimer > 0}
                  mapImageUrl={VERDANSK_MAP_URL}
                  size={420}
                  poiLabels={VERDANSK_POIS}
                  brZone={{
                    radius: hud.brZoneRadius,
                    targetRadius: hud.brZoneTargetRadius,
                    cx: hud.brZoneCenterX,
                    cz: hud.brZoneCenterZ,
                  }}
                  brPlane={
                    hud.brPlaneProgress < 1
                      ? {
                          sx: hud.brPlaneStartX,
                          sz: hud.brPlaneStartZ,
                          ex: hud.brPlaneEndX,
                          ez: hud.brPlaneEndZ,
                          x: hud.brPlaneX,
                          z: hud.brPlaneZ,
                          yaw: hud.brPlaneYaw,
                          active: true,
                        }
                      : undefined
                  }
                />
                <div className="flex items-center justify-between text-[11px] font-mono text-white/60">
                  <span>Yellow dots = Supply Boxes · Green ring = Gas</span>
                  <span>Press M or Tab to close</span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= PAUSE OVERLAY ================= */}
      {hud && hud.phase === 'paused' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/62 p-6">
          <div className="w-full max-w-md p-6 rounded-lg bg-[#141a21] border border-white/12 flex flex-col gap-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2
                className="text-3xl font-bold text-white"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Paused
              </h2>
              <span className="text-xs font-mono text-white/55 tabular-nums">
                {formatClock(hud.matchTime)}
              </span>
            </div>

            {/* Live Mid-Match Sensitivity & Aim Assist Controls */}
            <div className="p-3.5 rounded-md bg-black/25 border border-white/10 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white/90">Camera & Aim Assist</span>
                <button
                  onClick={handleResetControls}
                  className="text-[11px] text-white/50 hover:text-amber-400 transition-colors"
                >
                  Reset
                </button>
              </div>
              <label className="flex flex-col gap-1">
                <div className="flex items-baseline justify-between text-[11px]">
                  <span className="text-white/70">Look Sensitivity</span>
                  <span className="font-mono text-amber-400 tabular-nums">{controls.lookSens.toFixed(2)}×</span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={2.5}
                  step={0.05}
                  value={controls.lookSens}
                  onChange={(e) => handleUpdateControls({ lookSens: parseFloat(e.target.value) })}
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </label>
              <label className="flex flex-col gap-1">
                <div className="flex items-baseline justify-between text-[11px]">
                  <span className="text-white/70">ADS Sensitivity</span>
                  <span className="font-mono text-amber-400 tabular-nums">{controls.adsSens.toFixed(2)}×</span>
                </div>
                <input
                  type="range"
                  min={0.2}
                  max={1.8}
                  step={0.05}
                  value={controls.adsSens}
                  onChange={(e) => handleUpdateControls({ adsSens: parseFloat(e.target.value) })}
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </label>
              <div className="flex items-center justify-between pt-0.5">
                <span className="text-[11px] text-white/75">Aim Assist</span>
                <button
                  onClick={() => handleUpdateControls({ aimAssistEnabled: !controls.aimAssistEnabled })}
                  className={`px-2.5 py-0.5 rounded text-[11px] font-semibold transition-colors ${
                    controls.aimAssistEnabled
                      ? 'bg-sky-400 text-slate-950'
                      : 'bg-white/10 text-white/65 hover:text-white'
                  }`}
                >
                  {controls.aimAssistEnabled ? 'On' : 'Off'}
                </button>
              </div>
              <label
                className={`flex flex-col gap-1 transition-opacity ${
                  controls.aimAssistEnabled ? 'opacity-100' : 'opacity-40'
                }`}
              >
                <div className="flex items-baseline justify-between text-[11px]">
                  <span className="text-white/70">Assist Strength</span>
                  <span className="font-mono text-sky-400 tabular-nums">
                    {Math.round(controls.aimAssistStrength * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  disabled={!controls.aimAssistEnabled}
                  value={controls.aimAssistStrength}
                  onChange={(e) => handleUpdateControls({ aimAssistStrength: parseFloat(e.target.value) })}
                  className="w-full accent-sky-400 cursor-pointer disabled:cursor-not-allowed"
                />
              </label>
            </div>

            <div className="flex flex-col gap-2">
              <button
                onClick={handleResume}
                className="w-full py-2.5 px-4 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Play className="w-4 h-4 fill-slate-950" />
                Resume Match
              </button>
              <button
                onClick={handleToggleInMatchPerspective}
                className="w-full py-2.5 px-4 rounded bg-white/10 hover:bg-white/16 text-white font-medium text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Eye className="w-4 h-4 text-sky-400" />
                Switch to {hud.perspective === 'tpp' ? 'First-Person' : 'Third-Person'}
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={handlePlay}
                  className="py-2.5 px-3 rounded bg-white/10 hover:bg-white/16 text-white font-medium text-sm flex items-center justify-center gap-1.5 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Restart
                </button>
                <button
                  onClick={handleBackToLobby}
                  className="py-2.5 px-3 rounded bg-white/6 hover:bg-white/12 text-white/80 font-medium text-sm transition-colors"
                >
                  Lobby
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MATCH END SUMMARY ================= */}
      {hud && (hud.phase === 'victory' || hud.phase === 'defeat') && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-6">
          <div className="w-full max-w-md p-7 rounded-lg bg-[#141a21] border border-white/14 flex flex-col gap-6 shadow-2xl">
            <div className="flex flex-col gap-1">
              <span
                className={`text-xs font-semibold ${
                  hud.phase === 'victory' ? 'text-amber-400' : 'text-red-400'
                }`}
              >
                {hud.mode === 'zombies'
                  ? `Zombies · Wave ${hud.waveNumber}`
                  : hud.mode === 'br'
                  ? 'Battle Royale'
                  : hud.mode === 'frontline'
                  ? 'Frontline Complete'
                  : 'Team Deathmatch Complete'}
              </span>
              <h2
                className="text-5xl font-extrabold text-white leading-none"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {hud.phase === 'victory'
                  ? hud.mode === 'br'
                    ? 'Victory Royale'
                    : 'Victory'
                  : hud.mode === 'zombies'
                  ? 'Run Over'
                  : hud.mode === 'br'
                  ? 'Eliminated'
                  : 'Defeat'}
              </h2>
            </div>

            <div className="grid grid-cols-3 gap-y-4 gap-x-3 py-4 border-y border-white/10 tabular-nums">
              <div>
                <div className="text-xs text-white/55">Eliminations</div>
                <div className="text-2xl font-mono font-bold text-white">{hud.playerKills}</div>
              </div>
              <div>
                <div className="text-xs text-white/55">Headshots</div>
                <div className="text-2xl font-mono font-bold text-amber-400">{hud.stats.headshots}</div>
              </div>
              <div>
                <div className="text-xs text-white/55">Damage</div>
                <div className="text-2xl font-mono font-bold text-white">{hud.stats.damageDealt}</div>
              </div>
              <div>
                <div className="text-xs text-white/55">Accuracy</div>
                <div className="text-xl font-mono font-semibold text-white">{accuracyPct}%</div>
              </div>
              <div>
                <div className="text-xs text-white/55">Best Streak</div>
                <div className="text-xl font-mono font-semibold text-white">{hud.stats.longestStreak}</div>
              </div>
              <div>
                <div className="text-xs text-white/55">Time</div>
                <div className="text-xl font-mono font-semibold text-white">{formatClock(hud.matchTime)}</div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={handlePlay}
                className="flex-1 py-3 px-4 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Crosshair className="w-4 h-4" />
                Play Again
              </button>
              <button
                onClick={handleBackToLobby}
                className="py-3 px-5 rounded bg-white/10 hover:bg-white/16 text-white font-semibold text-sm transition-colors"
              >
                Gunsmith
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
