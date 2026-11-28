import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Crosshair,
  Eye,
  Grip,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Shield,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AttackType,
  CameraMode,
  CombatHudSnapshot,
  GameSettings,
} from '../types/game';
import { soundEngine } from '../engine/audio';
import { SettingsPanel } from './SettingsPanel';

interface FightHUDProps {
  hud: CombatHudSnapshot;
  playerName: string;
  opponentName: string;
  opponentNickname: string;
  playerCorner?: 'red' | 'blue';
  isCareerFight: boolean;
  isTournamentFight?: boolean;
  purseInfo?: { purse: number; winBonus: number; koBonus: number };
  paused: boolean;
  muted: boolean;
  settings: GameSettings;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onAnalogChange: (x: number, y: number) => void;
  onAttack: (type: AttackType) => void;
  onToggleBodyTarget: () => void;
  onClinch: () => void;
  onCornerFocus: (focus: 'stamina' | 'guard' | 'damage') => void;
  onSkipBetweenRounds: () => void;
  onDodge: () => void;
  onGuardChange: (active: boolean) => void;
  onSkipHighlight: () => void;
  onSkipWalkout?: () => void;
  onSkipCelebration?: () => void;
  onFinishExit: () => void;
  onRematch?: () => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem < 10 ? '0' : ''}${rem}`;
}

function getBroadcastName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'BOXER';
  if (parts.length === 1) return parts[0].toUpperCase();
  return parts[parts.length - 1].toUpperCase();
}

export const FightHUD: React.FC<FightHUDProps> = React.memo(({
  hud,
  playerName,
  opponentName,
  opponentNickname,
  playerCorner = 'red',
  isCareerFight,
  isTournamentFight = false,
  purseInfo,
  paused,
  muted,
  settings,
  onUpdateSettings,
  onToggleMute,
  onTogglePause,
  onAnalogChange,
  onAttack,
  onToggleBodyTarget,
  onClinch,
  onCornerFocus,
  onSkipBetweenRounds,
  onDodge,
  onGuardChange,
  onSkipHighlight,
  onSkipWalkout,
  onSkipCelebration,
  onFinishExit,
  onRematch,
}) => {
  // Virtual Analog Stick State
  const stickRef = useRef<HTMLDivElement | null>(null);
  const stickPointerId = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [guardActive, setGuardActive] = useState(false);
  const [pauseSettingsOpen, setPauseSettingsOpen] = useState(false);

  const MAX_STICK_RADIUS = 44;

  const updateStickFromClient = useCallback(
    (clientX: number, clientY: number) => {
      const el = stickRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > MAX_STICK_RADIUS) {
        dx = (dx / dist) * MAX_STICK_RADIUS;
        dy = (dy / dist) * MAX_STICK_RADIUS;
      }
      setKnobOffset({ x: dx, y: dy });
      // Screen Y is inverted relative to forward (+1 = push up into ring)
      onAnalogChange(dx / MAX_STICK_RADIUS, -dy / MAX_STICK_RADIUS);
    },
    [onAnalogChange],
  );

  const resetStick = useCallback(() => {
    stickPointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onAnalogChange(0, 0);
  }, [onAnalogChange]);

  useEffect(() => {
    const onBlur = () => {
      resetStick();
      setGuardActive(false);
      onGuardChange(false);
    };
    window.addEventListener('blur', onBlur);
    return () => window.removeEventListener('blur', onBlur);
  }, [resetStick, onGuardChange]);

  useEffect(() => {
    if (hud.phase === 'highlight' || hud.phase === 'walkout' || hud.phase === 'celebration') {
      resetStick();
      setGuardActive(false);
      onGuardChange(false);
    }
  }, [hud.phase, resetStick, onGuardChange]);

  useEffect(() => {
    if (!paused) {
      setPauseSettingsOpen(false);
    }
  }, [paused]);

  const playerHpPct = Math.max(0, Math.min(100, (hud.playerHp / Math.max(1, hud.playerMaxHp)) * 100));
  const playerStamPct = Math.max(0, Math.min(100, (hud.playerStamina / Math.max(1, hud.playerMaxStamina)) * 100));
  const playerGuardPct = Math.max(0, Math.min(100, (hud.playerGuard / Math.max(1, hud.playerMaxGuard)) * 100));

  const oppHpPct = Math.max(0, Math.min(100, (hud.oppHp / Math.max(1, hud.oppMaxHp)) * 100));
  const oppStamPct = Math.max(0, Math.min(100, (hud.oppStamina / Math.max(1, hud.oppMaxStamina)) * 100));
  const oppGuardPct = Math.max(0, Math.min(100, (hud.oppGuard / Math.max(1, hud.oppMaxGuard)) * 100));

  // Red Corner is always Left, Blue Corner is always Right
  const playerIsLeft = playerCorner === 'red';
  const leftFighter = playerIsLeft
    ? {
        name: getBroadcastName(playerName),
        hpPct: playerHpPct,
        stamPct: playerStamPct,
        guardPct: playerGuardPct,
        knockdowns: hud.playerKnockdowns,
        isPlayer: true,
      }
    : {
        name: getBroadcastName(opponentName),
        hpPct: oppHpPct,
        stamPct: oppStamPct,
        guardPct: oppGuardPct,
        knockdowns: hud.oppKnockdowns,
        isPlayer: false,
      };

  const rightFighter = playerIsLeft
    ? {
        name: getBroadcastName(opponentName),
        hpPct: oppHpPct,
        stamPct: oppStamPct,
        guardPct: oppGuardPct,
        knockdowns: hud.oppKnockdowns,
        isPlayer: false,
      }
    : {
        name: getBroadcastName(playerName),
        hpPct: playerHpPct,
        stamPct: playerStamPct,
        guardPct: playerGuardPct,
        knockdowns: hud.playerKnockdowns,
        isPlayer: true,
      };

  const calloutColor =
    hud.calloutTone === 'gold'
      ? 'text-amber-400'
      : hud.calloutTone === 'cyan'
        ? 'text-sky-400'
        : hud.calloutTone === 'red'
          ? 'text-red-500'
          : 'text-white';

  const earnedPreview =
    purseInfo && hud.winner
      ? purseInfo.purse +
        (hud.winner === 'player' ? purseInfo.winBonus : 0) +
        (hud.winner === 'player' && (hud.winMethod === 'KO' || hud.winMethod === 'TKO')
          ? purseInfo.koBonus
          : 0)
      : 0;

  const isHighlight = hud.phase === 'highlight';
  const isWalkout = hud.phase === 'walkout';
  const isCelebration = hud.phase === 'celebration';
  const isCinematicBarPhase = isHighlight || isWalkout || isCelebration;
  const celebrationWinnerName = hud.winner === 'player' ? playerName : opponentName;
  const highlightAttackerName =
    hud.highlightAttacker === 'player' ? playerName : opponentName;
  const highlightPunchLabel =
    hud.highlightPunch === 'uppercut'
      ? 'Uppercut'
      : hud.highlightPunch === 'hook'
        ? 'Lead Hook'
        : hud.highlightPunch === 'heavy'
          ? 'Heavy Cross'
          : 'Lead Jab';

  const hitPulse = Math.max(0, Math.min(1, hud.playerHitPulse ?? 0));
  const hitSide = hud.playerHitSide ?? 0;
  const lowHpDanger =
    hud.phase === 'fighting' && playerHpPct > 0 && playerHpPct <= 24
      ? ((24 - playerHpPct) / 24) * 0.42
      : 0;
  const vignetteOpacity = Math.min(0.82, Math.max(hitPulse * 0.72, lowHpDanger));
  const vignetteCenterX = hitSide < 0 ? '25%' : hitSide > 0 ? '75%' : '50%';

  // Center broadcast ruler ticks (visual round/momentum progress strip like UFC 5)
  const totalTicks = 12;
  const activeTicks = Math.max(
    1,
    Math.min(totalTicks, Math.round((hud.round / Math.max(1, hud.maxRounds)) * totalTicks)),
  );

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between px-2 py-1.5 sm:px-4 sm:py-2.5">
      {/* NON-OCCLUDING PERIPHERAL HIT IMPACT & LOW-HP VIGNETTE */}
      {vignetteOpacity > 0.01 && !isCinematicBarPhase && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none transition-opacity duration-75"
          style={{
            opacity: vignetteOpacity,
            background: `radial-gradient(ellipse at ${vignetteCenterX} 50%, rgba(185, 28, 28, 0) 48%, rgba(185, 28, 28, 0.36) 82%, rgba(127, 29, 29, 0.78) 100%)`,
          }}
        />
      )}

      {/* PRE-FIGHT WALKOUT BROADCAST STRIP */}
      {isWalkout && (
        <>
          <div className="fixed top-0 inset-x-0 h-10 sm:h-12 bg-black flex items-center justify-between px-4 sm:px-6 border-b border-white/10">
            <div className="flex items-center gap-2 text-xs sm:text-sm">
              <span className="font-display italic font-black tracking-wider text-[#e11d48]">
                RING WALKOUT
              </span>
              <span className="text-slate-500" aria-hidden="true">·</span>
              <span className="text-slate-300 font-medium">
                {playerCorner === 'blue' ? 'Blue Corner' : 'Red Corner'} & Coach
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-20 sm:w-28 h-1 bg-white/15 overflow-hidden">
                <div
                  className="h-full bg-[#e11d48] transition-[width] duration-75"
                  style={{ width: `${Math.round(hud.phaseProgress * 100)}%` }}
                />
              </div>
            </div>
          </div>

          <div className="fixed bottom-0 inset-x-0 h-11 sm:h-14 bg-black flex items-center justify-between px-4 sm:px-6 border-t border-white/10 pointer-events-auto">
            <div className="flex items-center gap-2 text-xs sm:text-sm truncate">
              <span className="font-display italic font-black tracking-wide text-white uppercase truncate">
                {playerName}
              </span>
              <span className="text-slate-500 uppercase text-[11px]">vs</span>
              <span className="font-display font-bold tracking-wide text-slate-300 uppercase truncate">
                {opponentName}
              </span>
            </div>

            {onSkipWalkout && (
              <button
                type="button"
                onClick={onSkipWalkout}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-white/10 hover:bg-white/18 text-white text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer shrink-0"
              >
                <span>Skip Entrance</span>
                <SkipForward className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </>
      )}

      {/* POST-WIN VICTORY CELEBRATION BROADCAST STRIP */}
      {isCelebration && (
        <>
          <div className="fixed top-0 inset-x-0 h-10 sm:h-12 bg-black flex items-center justify-between px-4 sm:px-6 border-b border-white/10">
            <div className="flex items-center gap-2 text-xs sm:text-sm">
              <span className="font-display italic font-black tracking-wider text-amber-400">
                VICTORY CELEBRATION
              </span>
              <span className="text-slate-500" aria-hidden="true">·</span>
              <span className="text-slate-300 font-medium">
                {hud.winMethod === 'KO'
                  ? 'Knockout'
                  : hud.winMethod === 'TKO'
                    ? 'Technical Knockout'
                    : 'Unanimous Decision'}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-20 sm:w-28 h-1 bg-white/15 overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-[width] duration-75"
                  style={{ width: `${Math.round(hud.phaseProgress * 100)}%` }}
                />
              </div>
            </div>
          </div>

          <div className="fixed bottom-0 inset-x-0 h-11 sm:h-14 bg-black flex items-center justify-between px-4 sm:px-6 border-t border-white/10 pointer-events-auto">
            <div className="flex items-center gap-2 text-xs sm:text-sm truncate">
              <span className="font-display italic font-black tracking-wide text-white uppercase truncate">
                {celebrationWinnerName}
              </span>
              <span className="text-slate-400">—</span>
              <span className="text-amber-300 font-semibold whitespace-nowrap">
                Corner Celebration
              </span>
            </div>

            {onSkipCelebration && (
              <button
                type="button"
                onClick={onSkipCelebration}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer shrink-0"
              >
                <span>Official Results</span>
                <SkipForward className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </>
      )}

      {/* CINEMATIC SLOW-MOTION KNOCKDOWN HIGHLIGHT OVERLAY */}
      {isHighlight && (
        <>
          <div className="fixed top-0 inset-x-0 h-10 sm:h-12 bg-black flex items-center justify-between px-4 sm:px-6 border-b border-white/10">
            <div className="flex items-center gap-2 text-xs sm:text-sm">
              <span className="font-display italic font-black tracking-wider text-amber-400">
                INSTANT REPLAY
              </span>
              <span className="text-slate-500" aria-hidden="true">·</span>
              <span className="text-slate-300 font-medium">Slow Motion</span>
              {hud.highlightIsCounter && (
                <>
                  <span className="text-slate-500" aria-hidden="true">·</span>
                  <span className="text-sky-400 font-semibold">Counter</span>
                </>
              )}
            </div>

            <div className="flex items-center gap-3">
              <div className="w-20 sm:w-28 h-1 bg-white/15 overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-[width] duration-75"
                  style={{ width: `${Math.round(hud.highlightProgress * 100)}%` }}
                />
              </div>
              <span className="font-mono-tabular text-[11px] text-slate-400">0.2x</span>
            </div>
          </div>

          <div className="fixed bottom-0 inset-x-0 h-11 sm:h-14 bg-black flex items-center justify-between px-4 sm:px-6 border-t border-white/10 pointer-events-auto">
            <div className="flex items-center gap-2 text-xs sm:text-sm truncate">
              <span className="font-display italic font-black tracking-wide text-white uppercase truncate">
                {highlightAttackerName}
              </span>
              <span className="text-slate-400">—</span>
              <span className="text-amber-300 font-semibold whitespace-nowrap">
                {hud.highlightIsCounter ? `Counter ${highlightPunchLabel}` : highlightPunchLabel}
              </span>
            </div>

            <button
              type="button"
              onClick={onSkipHighlight}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-white/10 hover:bg-white/18 text-white text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer shrink-0"
            >
              <span>Skip Replay</span>
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>
        </>
      )}

      {/* UFC-STYLE TOP BROADCAST HUD (RED CORNER LEFT · ROUND/CLOCK CENTER · BLUE CORNER RIGHT) */}
      {!isCinematicBarPhase && (
        <div className="w-full max-w-[1160px] mx-auto flex flex-col items-center">
          <div className="w-full flex items-start justify-between gap-2 sm:gap-5 landscape-compact-topbar">
            {/* LEFT FIGHTER: RED CORNER */}
            <div className="flex-1 min-w-0">
              {/* Health Bar + Integrated Broadcast Name */}
              <div className="relative h-[20px] sm:h-[24px] w-full bg-black/70 border border-white/15 overflow-hidden shadow-[0_2px_10px_rgba(0,0,0,0.75)]">
                {/* Crimson Health Fill anchored Left */}
                <div
                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#b91c1c] via-[#ef4444] to-[#dc2626] transition-[width] duration-100"
                  style={{ width: `${leftFighter.hpPct}%` }}
                >
                  <div className="absolute inset-x-0 top-0 h-[1px] bg-white/30" />
                </div>
                {/* Name & Knockdown Pips */}
                <div className="relative z-10 h-full flex items-center justify-between px-2 sm:px-3">
                  <span className="font-display italic font-black text-sm sm:text-lg leading-none tracking-[0.06em] uppercase text-white truncate drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                    {leftFighter.name}
                  </span>
                  {leftFighter.knockdowns > 0 && (
                    <div className="flex items-center gap-1 shrink-0" title="Knockdowns suffered">
                      {Array.from({ length: Math.min(3, leftFighter.knockdowns) }).map((_, i) => (
                        <span
                          key={i}
                          className="w-1.5 h-1.5 bg-amber-300 shadow-[0_0_4px_rgba(252,211,77,0.9)]"
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Neon Lime-Yellow Stamina Bar + Dark Reserve End Cap */}
              <div className="mt-[2px] h-[11px] sm:h-[13px] w-full flex items-stretch gap-[2px]">
                <div className="relative flex-1 bg-black/75 border border-white/15 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#84cc16] via-[#bef264] to-[#65a30d] transition-[width] duration-75"
                    style={{ width: `${leftFighter.stamPct}%` }}
                  />
                  <span className="absolute inset-y-0 left-1.5 flex items-center font-display font-bold text-[8px] sm:text-[9px] tracking-[0.14em] uppercase text-white drop-shadow-[0_1px_2px_rgba(0,0,0,1)] pointer-events-none">
                    STAMINA
                  </span>
                </div>
                {/* Right Reserve / Guard End Cap */}
                <div className="w-3 sm:w-4 bg-black/80 border border-white/25 overflow-hidden flex items-end">
                  <div
                    className="w-full bg-sky-400/80 transition-[height] duration-75"
                    style={{ height: `${leftFighter.guardPct}%` }}
                  />
                </div>
              </div>

              {/* Sub-Row: HEAD/BODY Target + Guard Integrity Bar + Counter Eye (shown for Player side) */}
              {leftFighter.isPlayer ? (
                <div className="mt-1 flex items-center justify-between gap-2 px-0.5">
                  <div className="flex items-center gap-1.5">
                    <span className="font-display font-bold text-[9px] sm:text-[10px] tracking-[0.14em] uppercase text-white/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                      {hud.bodyShotsMode === 'body' ? 'BODY' : 'HEAD'}
                    </span>
                    <div className="w-14 sm:w-20 h-[6px] bg-black/75 border border-white/20 overflow-hidden flex">
                      <div
                        className={`h-full transition-[width] duration-75 ${
                          leftFighter.guardPct > 45
                            ? 'bg-gradient-to-r from-[#dc2626] to-[#ef4444]'
                            : 'bg-amber-400'
                        }`}
                        style={{ width: `${leftFighter.guardPct}%` }}
                      />
                    </div>
                    <Shield
                      className={`w-3 h-3 sm:w-3.5 sm:h-3.5 ${
                        hud.isPlayerGuarding
                          ? 'text-sky-400 drop-shadow-[0_0_5px_rgba(56,189,248,0.9)]'
                          : hud.bodyShotsMode === 'body'
                            ? 'text-amber-400'
                            : 'text-red-500'
                      }`}
                    />
                  </div>
                  <Eye
                    className={`w-3.5 h-3.5 transition-all ${
                      hud.isCounterWindow
                        ? 'text-emerald-300 scale-110 drop-shadow-[0_0_8px_rgba(52,211,153,1)]'
                        : 'text-emerald-500/85 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]'
                    }`}
                  />
                </div>
              ) : (
                (leftFighter.guardPct < 96 || hud.isClinching) && (
                  <div className="mt-1 flex items-center gap-1.5 px-0.5 opacity-85">
                    <span className="font-display font-bold text-[9px] tracking-[0.12em] uppercase text-slate-300">
                      GUARD
                    </span>
                    <div className="w-12 sm:w-16 h-[5px] bg-black/75 border border-white/15 overflow-hidden">
                      <div
                        className="h-full bg-red-500/85 transition-[width] duration-75"
                        style={{ width: `${leftFighter.guardPct}%` }}
                      />
                    </div>
                  </div>
                )
              )}
            </div>

            {/* CENTER: TICK RULER + ROUND BADGE + CLOCK + COMPACT PAUSE/MUTE */}
            <div className="shrink-0 flex flex-col items-center px-1 sm:px-2 pt-0.5">
              <div className="flex items-center gap-1.5">
                <div className="hidden xs:flex sm:flex items-center gap-[2px]" aria-hidden="true">
                  {Array.from({ length: totalTicks }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`w-[1.5px] h-2.5 ${
                        idx < activeTicks ? 'bg-white' : 'bg-white/30'
                      }`}
                    />
                  ))}
                </div>
                <span className="bg-white text-[#090b10] font-display font-black text-[10px] sm:text-xs px-1.5 py-[2px] leading-none tracking-wider shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
                  R{hud.round}
                </span>
              </div>

              <div className="mt-0.5 font-display font-bold text-lg sm:text-2xl text-white tabular-nums leading-none tracking-wide drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
                {formatClock(hud.roundTimer)}
              </div>

              <div className="mt-1 flex items-center gap-1 pointer-events-auto">
                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={muted ? 'Unmute' : 'Mute'}
                  className="px-1.5 py-0.5 rounded bg-black/45 hover:bg-black/75 border border-white/12 text-white/75 hover:text-white transition-colors cursor-pointer"
                >
                  {muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                </button>
                <button
                  type="button"
                  onClick={onTogglePause}
                  aria-label="Pause fight"
                  className="px-1.5 py-0.5 rounded bg-black/45 hover:bg-black/75 border border-white/12 text-white/75 hover:text-white transition-colors cursor-pointer"
                >
                  <Pause className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* RIGHT FIGHTER: BLUE CORNER */}
            <div className="flex-1 min-w-0">
              {/* Health Bar + Integrated Broadcast Name */}
              <div className="relative h-[20px] sm:h-[24px] w-full bg-black/70 border border-white/15 overflow-hidden shadow-[0_2px_10px_rgba(0,0,0,0.75)]">
                {/* Electric Blue Health Fill anchored Right */}
                <div
                  className="absolute inset-y-0 right-0 bg-gradient-to-l from-[#0284c7] via-[#0ea5e9] to-[#0369a1] transition-[width] duration-100"
                  style={{ width: `${rightFighter.hpPct}%` }}
                >
                  <div className="absolute inset-x-0 top-0 h-[1px] bg-white/30" />
                </div>
                {/* Name & Knockdown Pips */}
                <div className="relative z-10 h-full flex items-center justify-between px-2 sm:px-3">
                  {rightFighter.knockdowns > 0 ? (
                    <div className="flex items-center gap-1 shrink-0" title="Knockdowns suffered">
                      {Array.from({ length: Math.min(3, rightFighter.knockdowns) }).map((_, i) => (
                        <span
                          key={i}
                          className="w-1.5 h-1.5 bg-amber-300 shadow-[0_0_4px_rgba(252,211,77,0.9)]"
                        />
                      ))}
                    </div>
                  ) : (
                    <span />
                  )}
                  <span className="font-display italic font-black text-sm sm:text-lg leading-none tracking-[0.06em] uppercase text-white truncate drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                    {rightFighter.name}
                  </span>
                </div>
              </div>

              {/* Neon Lime-Yellow Stamina Bar + Dark Reserve End Cap */}
              <div className="mt-[2px] h-[11px] sm:h-[13px] w-full flex items-stretch gap-[2px]">
                {/* Left Reserve / Guard End Cap */}
                <div className="w-3 sm:w-4 bg-black/80 border border-white/25 overflow-hidden flex items-end">
                  <div
                    className="w-full bg-sky-400/80 transition-[height] duration-75"
                    style={{ height: `${rightFighter.guardPct}%` }}
                  />
                </div>
                <div className="relative flex-1 bg-black/75 border border-white/15 overflow-hidden">
                  <div
                    className="h-full ml-auto bg-gradient-to-l from-[#84cc16] via-[#bef264] to-[#65a30d] transition-[width] duration-75"
                    style={{ width: `${rightFighter.stamPct}%` }}
                  />
                  <span className="absolute inset-y-0 right-1.5 flex items-center font-display font-bold text-[8px] sm:text-[9px] tracking-[0.14em] uppercase text-white drop-shadow-[0_1px_2px_rgba(0,0,0,1)] pointer-events-none">
                    STAMINA
                  </span>
                </div>
              </div>

              {/* Sub-Row on Right: Player indicators if Blue Corner, otherwise clean subtle guard indicator */}
              {rightFighter.isPlayer ? (
                <div className="mt-1 flex items-center justify-between gap-2 px-0.5">
                  <Eye
                    className={`w-3.5 h-3.5 transition-all ${
                      hud.isCounterWindow
                        ? 'text-emerald-300 scale-110 drop-shadow-[0_0_8px_rgba(52,211,153,1)]'
                        : 'text-emerald-500/85 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]'
                    }`}
                  />
                  <div className="flex items-center gap-1.5">
                    <Shield
                      className={`w-3 h-3 sm:w-3.5 sm:h-3.5 ${
                        hud.isPlayerGuarding
                          ? 'text-sky-400 drop-shadow-[0_0_5px_rgba(56,189,248,0.9)]'
                          : hud.bodyShotsMode === 'body'
                            ? 'text-amber-400'
                            : 'text-sky-400'
                      }`}
                    />
                    <div className="w-14 sm:w-20 h-[6px] bg-black/75 border border-white/20 overflow-hidden flex justify-end">
                      <div
                        className={`h-full transition-[width] duration-75 ${
                          rightFighter.guardPct > 45
                            ? 'bg-gradient-to-l from-[#0284c7] to-[#38bdf8]'
                            : 'bg-amber-400'
                        }`}
                        style={{ width: `${rightFighter.guardPct}%` }}
                      />
                    </div>
                    <span className="font-display font-bold text-[9px] sm:text-[10px] tracking-[0.14em] uppercase text-white/90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                      {hud.bodyShotsMode === 'body' ? 'BODY' : 'HEAD'}
                    </span>
                  </div>
                </div>
              ) : (
                (rightFighter.guardPct < 96 || hud.isClinching) && (
                  <div className="mt-1 flex items-center justify-end gap-1.5 px-0.5 opacity-85">
                    <div className="w-12 sm:w-16 h-[5px] bg-black/75 border border-white/15 overflow-hidden flex justify-end">
                      <div
                        className="h-full bg-sky-400/85 transition-[width] duration-75"
                        style={{ width: `${rightFighter.guardPct}%` }}
                      />
                    </div>
                    <span className="font-display font-bold text-[9px] tracking-[0.12em] uppercase text-slate-300">
                      GUARD
                    </span>
                  </div>
                )
              )}
            </div>
          </div>

          {/* Non-occluding upper-band referee 3-second countdown */}
          {hud.phase === 'intro' && hud.refereeCountdown > 0 && (
            <div className="mt-2 flex flex-col items-center">
              <div className="bg-black/80 border border-white/15 px-5 py-1.5 text-center shadow-xl">
                <div className="text-[10px] font-display font-bold tracking-[0.22em] text-slate-300 uppercase">
                  REFEREE COUNTDOWN
                </div>
                <div className="font-display italic font-black text-4xl sm:text-5xl text-white tabular-nums leading-none drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
                  {hud.refereeCountdown}
                </div>
              </div>
            </div>
          )}

          {/* Non-occluding upper-band callouts */}
          {hud.phase !== 'knockdown' &&
            hud.calloutText &&
            !(hud.phase === 'intro' && hud.refereeCountdown > 0) && (
              <div
                className={`mt-1.5 font-display italic font-black text-lg sm:text-2xl uppercase tracking-wider drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)] ${calloutColor}`}
              >
                {hud.calloutText}
              </div>
            )}

          {hud.isCounterWindow && hud.phase === 'fighting' && !hud.calloutText && (
            <div className="mt-1.5 font-display italic font-black text-sm sm:text-base uppercase tracking-[0.16em] text-emerald-300 drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
              COUNTER WINDOW
            </div>
          )}
        </div>
      )}

      {/* CENTER KNOCKDOWN COUNT ONLY (Zero occlusion during active fighting) */}
      {hud.phase === 'knockdown' && (
        <div className="flex flex-col items-center justify-center my-auto">
          <div className="bg-black/85 border-l-4 border-red-500 px-7 py-4 text-center shadow-2xl">
            <div className="text-xs font-display font-bold tracking-[0.2em] uppercase text-red-400 mb-0.5">
              {hud.knockdownTarget === 'player'
                ? 'YOU ARE DOWN'
                : `${opponentName.toUpperCase()} IS DOWN`}
            </div>
            <div className="font-display italic font-black text-5xl sm:text-6xl text-white tabular-nums leading-none">
              {hud.knockdownCount}
            </div>
            {hud.knockdownTarget === 'player' && (
              <div className="text-xs text-amber-300 mt-1.5 font-medium">
                Tap any punch or Dodge button to get back up
              </div>
            )}
          </div>
        </div>
      )}

      {/* BETWEEN ROUNDS CORNER STOOL / CUTMAN ADVICE */}
      {hud.phase === 'between_rounds' && !paused && (
        <div className="my-auto mx-auto w-full max-w-md pointer-events-auto">
          <div className="bg-[#0b0e14]/94 border border-white/15 border-t-2 border-t-[#e11d48] p-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="font-display italic font-black text-lg tracking-wider uppercase text-white">
                CORNER STOOL · ROUND {hud.round} COMPLETE
              </span>
              <span className="font-mono-tabular text-xs font-bold text-amber-400">
                {Math.max(1, Math.ceil(hud.betweenRoundsTimer))}s
              </span>
            </div>
            {hud.cornerAdvice && (
              <p className="text-xs text-slate-200 bg-black/50 border border-white/10 px-3 py-2 mb-3">
                {hud.cornerAdvice}
              </p>
            )}
            <div className="grid grid-cols-3 gap-2 mb-3">
              <button
                type="button"
                disabled={hud.cornerFocusUsed}
                onClick={() => onCornerFocus('stamina')}
                className="py-2 px-2 border border-lime-400/40 bg-lime-500/15 hover:bg-lime-500/25 disabled:opacity-40 text-lime-200 text-xs font-bold uppercase tracking-wide cursor-pointer transition-colors"
              >
                Recover Wind
              </button>
              <button
                type="button"
                disabled={hud.cornerFocusUsed}
                onClick={() => onCornerFocus('guard')}
                className="py-2 px-2 border border-sky-400/40 bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-40 text-sky-200 text-xs font-bold uppercase tracking-wide cursor-pointer transition-colors"
              >
                Restore Guard
              </button>
              <button
                type="button"
                disabled={hud.cornerFocusUsed}
                onClick={() => onCornerFocus('damage')}
                className="py-2 px-2 border border-red-400/40 bg-red-500/15 hover:bg-red-500/25 disabled:opacity-40 text-red-200 text-xs font-bold uppercase tracking-wide cursor-pointer transition-colors"
              >
                Cutman Ice
              </button>
            </div>
            <button
              type="button"
              onClick={onSkipBetweenRounds}
              className="w-full flex items-center justify-center gap-1.5 py-2 bg-[#e11d48] hover:bg-[#f43f5e] text-white text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
            >
              <span>Ready for Round {hud.round + 1}</span>
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* BOTTOM VIRTUAL CONTROLS: ANALOG STICK (LEFT) + PUNCH / DODGE / GUARD (RIGHT) */}
      {hud.phase !== 'finished' && hud.phase !== 'between_rounds' && !isCinematicBarPhase && !paused && (
        <div className="flex items-end justify-between gap-4 w-full max-w-6xl mx-auto pb-1">
          {/* LEFT: VIRTUAL ANALOG STICK */}
          <div className="pointer-events-auto flex flex-col items-center gap-1.5 landscape-compact-hud">
            <div
              ref={stickRef}
              onPointerDown={(e) => {
                e.preventDefault();
                soundEngine.unlock();
                stickPointerId.current = e.pointerId;
                e.currentTarget.setPointerCapture(e.pointerId);
                updateStickFromClient(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (stickPointerId.current === e.pointerId) {
                  updateStickFromClient(e.clientX, e.clientY);
                }
              }}
              onPointerUp={(e) => {
                if (stickPointerId.current === e.pointerId) {
                  resetStick();
                }
              }}
              onPointerCancel={(e) => {
                if (stickPointerId.current === e.pointerId) {
                  resetStick();
                }
              }}
              className="relative w-30 h-30 sm:w-34 sm:h-34 rounded-full bg-black/55 border border-white/20 shadow-xl touch-none flex items-center justify-center cursor-grab active:cursor-grabbing"
              aria-label="Movement analog stick"
            >
              <div className="absolute inset-4 rounded-full border border-white/10 pointer-events-none" />
              <div className="absolute w-px h-full bg-white/10 pointer-events-none" />
              <div className="absolute h-px w-full bg-white/10 pointer-events-none" />
              <span className="absolute top-1.5 text-[9px] font-semibold text-white/45 pointer-events-none">
                IN
              </span>
              <span className="absolute bottom-1.5 text-[9px] font-semibold text-white/45 pointer-events-none">
                OUT
              </span>

              <div
                className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-b from-slate-200 to-slate-400 border-2 border-white shadow-lg pointer-events-none transition-transform duration-75"
                style={{
                  transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
                }}
              />
            </div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-white/70 bg-black/55 px-2 py-0.5 border border-white/10">
              Move · WASD
            </span>
          </div>

          {/* RIGHT: VIRTUAL ACTION BUTTONS */}
          <div className="pointer-events-auto flex items-end gap-2.5 sm:gap-3.5 touch-none landscape-compact-hud-right">
            <div className="flex items-end gap-2">
              <div className="flex flex-col items-center gap-2">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    soundEngine.unlock();
                    onClinch();
                  }}
                  className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full border shadow-lg flex flex-col items-center justify-center transition-transform cursor-pointer touch-none ${
                    hud.isClinching
                      ? 'bg-sky-600/90 border-white text-white scale-95'
                      : 'bg-black/65 border-white/25 hover:border-sky-300 text-slate-100 active:scale-95'
                  }`}
                >
                  <Grip className="w-3.5 h-3.5 mb-0.5" />
                  <span className="font-display font-bold text-[10px] leading-none">CLINCH</span>
                  <span className="text-[9px] text-white/50 font-mono-tabular">R</span>
                </button>

                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    soundEngine.unlock();
                    onToggleBodyTarget();
                  }}
                  className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full border shadow-lg flex flex-col items-center justify-center transition-transform cursor-pointer touch-none ${
                    hud.bodyShotsMode === 'body'
                      ? 'bg-amber-500/95 border-amber-200 text-slate-950 scale-95'
                      : 'bg-black/65 border-white/25 hover:border-amber-300 text-slate-100 active:scale-95'
                  }`}
                >
                  <Crosshair className="w-3.5 h-3.5 mb-0.5" />
                  <span className="font-display font-bold text-[10px] leading-none">
                    {hud.bodyShotsMode === 'body' ? 'BODY' : 'HEAD'}
                  </span>
                  <span
                    className={`text-[9px] font-mono-tabular ${
                      hud.bodyShotsMode === 'body' ? 'text-slate-900' : 'text-white/50'
                    }`}
                  >
                    B
                  </span>
                </button>
              </div>

              <div className="flex flex-col items-center gap-2">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    soundEngine.unlock();
                    onDodge();
                  }}
                  className="w-15 h-15 sm:w-17 sm:h-17 rounded-full bg-black/65 active:scale-95 border border-sky-400/60 hover:border-sky-300 text-sky-100 shadow-lg flex flex-col items-center justify-center transition-transform cursor-pointer touch-none"
                >
                  <span className="font-display font-extrabold text-sm sm:text-base leading-none tracking-wide">
                    DODGE
                  </span>
                  <span className="text-[9px] text-sky-300/85 mt-0.5 font-mono-tabular">SPC</span>
                </button>

                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    soundEngine.unlock();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setGuardActive(true);
                    onGuardChange(true);
                  }}
                  onPointerUp={() => {
                    setGuardActive(false);
                    onGuardChange(false);
                  }}
                  onPointerCancel={() => {
                    setGuardActive(false);
                    onGuardChange(false);
                  }}
                  className={`w-17 h-17 sm:w-19 sm:h-19 rounded-full border shadow-lg flex flex-col items-center justify-center transition-transform cursor-pointer touch-none ${
                    guardActive || hud.isPlayerGuarding
                      ? 'bg-sky-600/90 border-white text-white scale-95'
                      : 'bg-black/65 border-white/30 hover:border-white text-slate-100'
                  }`}
                >
                  <Shield className="w-4 h-4 mb-0.5" />
                  <span className="font-display font-extrabold text-sm sm:text-base leading-none tracking-wide">
                    GUARD
                  </span>
                  <span className="text-[9px] text-white/60 mt-0.5 font-mono-tabular">HOLD · H</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 items-center justify-items-center">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  soundEngine.unlock();
                  onAttack('jab');
                }}
                className="w-14 h-14 sm:w-17 sm:h-17 rounded-full bg-black/65 active:scale-95 border border-amber-400/65 hover:border-amber-300 text-amber-100 shadow-lg flex flex-col items-center justify-center transition-transform cursor-pointer touch-none"
              >
                <span className="font-display font-extrabold text-sm sm:text-base leading-none tracking-wide">
                  JAB
                </span>
                <span className="text-[9px] text-amber-300/85 mt-0.5 font-mono-tabular">J</span>
              </button>

              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  soundEngine.unlock();
                  onAttack('hook');
                }}
                className="w-15 h-15 sm:w-17 sm:h-17 rounded-full bg-black/65 active:scale-95 border border-lime-400/65 hover:border-lime-300 text-lime-100 shadow-lg flex flex-col items-center justify-center transition-transform cursor-pointer touch-none"
              >
                <span className="font-display font-extrabold text-sm sm:text-base leading-none tracking-wide">
                  HOOK
                </span>
                <span className="text-[9px] text-lime-300/85 mt-0.5 font-mono-tabular">U</span>
              </button>

              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  soundEngine.unlock();
                  onAttack('uppercut');
                }}
                className="w-15 h-15 sm:w-17 sm:h-17 rounded-full bg-black/65 active:scale-95 border border-orange-400/65 hover:border-orange-300 text-orange-100 shadow-lg flex flex-col items-center justify-center transition-transform cursor-pointer touch-none"
              >
                <span className="font-display font-extrabold text-xs sm:text-sm leading-none tracking-wide">
                  UPPERCUT
                </span>
                <span className="text-[9px] text-orange-300/85 mt-0.5 font-mono-tabular">L</span>
              </button>

              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  soundEngine.unlock();
                  onAttack('heavy');
                }}
                className="w-16 h-16 sm:w-19 sm:h-19 rounded-full bg-[#330d12]/85 active:scale-95 border border-red-500/80 hover:border-red-300 text-red-50 shadow-xl flex flex-col items-center justify-center transition-transform cursor-pointer touch-none"
              >
                <span className="font-display font-extrabold text-base sm:text-lg leading-none tracking-wide">
                  HEAVY
                </span>
                <span className="text-[9px] text-red-300/90 mt-0.5 font-mono-tabular">K</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAUSE MODAL */}
      {paused && hud.phase !== 'finished' && (
        <div className="fixed inset-0 z-30 bg-black/75 flex items-center justify-center p-4 pointer-events-auto">
          <div className="w-full max-w-sm max-h-[90vh] overflow-y-auto career-scroll bg-[#0d1016] border border-white/15 border-t-2 border-t-[#e11d48] p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-1">
              <h2 className="font-display italic text-3xl font-black uppercase text-white tracking-wide">
                {pauseSettingsOpen ? 'Settings' : 'Bout Paused'}
              </h2>
              {pauseSettingsOpen && (
                <button
                  type="button"
                  onClick={() => setPauseSettingsOpen(false)}
                  className="flex items-center gap-1 text-xs text-slate-300 hover:text-white cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
              )}
            </div>
            <p className="text-xs text-slate-400 mb-4">
              {playerName} vs {opponentName} “{opponentNickname}”
            </p>

            {pauseSettingsOpen ? (
              <SettingsPanel
                settings={settings}
                onUpdateSettings={onUpdateSettings}
                compact
              />
            ) : (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={onTogglePause}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-[#e11d48] hover:bg-[#f43f5e] text-white font-display font-bold uppercase tracking-wider text-lg cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  <span>Resume Fight</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUiClick();
                    const order: CameraMode[] = ['broadcast', 'closeup', 'shoulder'];
                    const next = order[(order.indexOf(settings.cameraMode) + 1) % order.length];
                    onUpdateSettings({ cameraMode: next });
                  }}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-white/10 hover:bg-white/15 text-white text-sm font-medium cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  <span>
                    Camera:{' '}
                    {settings.cameraMode === 'broadcast'
                      ? 'Broadcast'
                      : settings.cameraMode === 'closeup'
                        ? 'Close-Up'
                        : 'Over Shoulder'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playUiClick();
                    setPauseSettingsOpen(true);
                  }}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-white/10 hover:bg-white/15 text-white text-sm font-medium cursor-pointer"
                >
                  <Settings className="w-4 h-4" />
                  <span>Audio & Graphics Settings</span>
                </button>
                <button
                  type="button"
                  onClick={onFinishExit}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-white/8 hover:bg-white/14 text-slate-200 text-sm font-medium cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>
                    {isCareerFight
                      ? 'Forfeit & Return to Gym'
                      : isTournamentFight
                        ? 'Forfeit & Return to Bracket'
                        : 'Exit to Title Screen'}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* POST-FIGHT RESULT MODAL */}
      {hud.phase === 'finished' && (
        <div className="fixed inset-0 z-30 bg-black/78 flex items-center justify-center p-3 sm:p-4 pointer-events-auto">
          <div className="w-full max-w-md max-h-[92vh] overflow-y-auto career-scroll bg-[#0d1016] border border-white/15 border-t-2 border-t-[#e11d48] p-5 sm:p-6 shadow-2xl">
            <div className="text-xs font-display font-bold tracking-[0.2em] uppercase text-[#e11d48] mb-1">
              OFFICIAL DECISION · ROUND {hud.round}
            </div>
            <h2 className="font-display italic text-4xl font-black text-white uppercase tracking-wide mb-1">
              {hud.winner === 'player' ? 'VICTORY' : 'DEFEAT'}
            </h2>
            <p className="text-sm text-slate-300 mb-4">
              {hud.winner === 'player' ? playerName : opponentName} wins by{' '}
              {hud.winMethod === 'KO'
                ? 'Knockout (KO)'
                : hud.winMethod === 'TKO'
                  ? 'Technical Knockout (TKO)'
                  : 'Unanimous Decision'}
            </p>

            {/* CompuBox Fight Stats */}
            <div className="grid grid-cols-2 gap-2.5 bg-black/45 border border-white/10 p-3.5 mb-4 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Landed / Thrown</span>
                <span className="font-mono-tabular text-white font-semibold">
                  {hud.statsSummary.landed} / {hud.statsSummary.thrown}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Accuracy</span>
                <span className="font-mono-tabular text-white font-semibold">
                  {hud.statsSummary.thrown > 0
                    ? Math.round((hud.statsSummary.landed / hud.statsSummary.thrown) * 100)
                    : 0}
                  %
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Counters / Parries</span>
                <span className="font-mono-tabular text-sky-400 font-semibold">
                  {hud.statsSummary.counters} / {hud.statsSummary.parries}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Body Shots</span>
                <span className="font-mono-tabular text-amber-300 font-semibold">
                  {hud.statsSummary.bodyShotsLanded}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Dodges / Blocks</span>
                <span className="font-mono-tabular text-amber-400 font-semibold">
                  {hud.statsSummary.dodges} / {hud.statsSummary.blocks}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Knockdowns</span>
                <span className="font-mono-tabular text-white font-semibold">
                  {hud.oppKnockdowns} - {hud.playerKnockdowns}
                </span>
              </div>
            </div>

            {/* 3-Judge 10-Point Must Scorecard */}
            {hud.roundScores.length > 0 && (
              <div className="bg-black/45 border border-white/10 p-3 mb-4">
                <div className="text-[11px] font-bold tracking-wider text-slate-300 uppercase mb-2">
                  Official Judges&apos; Scorecard
                </div>
                <div className="grid grid-cols-4 gap-1 text-[11px] font-mono-tabular text-center">
                  <div className="text-left text-slate-400">Round</div>
                  <div className="text-slate-400">Judge 1</div>
                  <div className="text-slate-400">Judge 2</div>
                  <div className="text-slate-400">Judge 3</div>
                  {hud.roundScores.map((rs) => (
                    <React.Fragment key={rs.round}>
                      <div className="text-left text-slate-300">R{rs.round}</div>
                      {rs.judges.map(([pj, oj], ji) => (
                        <div
                          key={ji}
                          className={
                            pj > oj
                              ? 'text-amber-300 font-bold'
                              : pj < oj
                                ? 'text-sky-300 font-bold'
                                : 'text-slate-200'
                          }
                        >
                          {pj}-{oj}
                        </div>
                      ))}
                    </React.Fragment>
                  ))}
                  <div className="text-left text-white font-bold border-t border-white/10 pt-1 mt-1">
                    Total
                  </div>
                  {[0, 1, 2].map((ji) => {
                    const pSum = hud.roundScores.reduce((acc, r) => acc + r.judges[ji][0], 0);
                    const oSum = hud.roundScores.reduce((acc, r) => acc + r.judges[ji][1], 0);
                    return (
                      <div
                        key={ji}
                        className="text-white font-bold border-t border-white/10 pt-1 mt-1"
                      >
                        {pSum}-{oSum}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Career Purse Breakdown */}
            {isCareerFight && purseInfo && (
              <div className="bg-amber-500/10 border border-amber-400/30 p-3.5 mb-5">
                <div className="flex items-center justify-between text-xs text-slate-300 mb-1">
                  <span>Show Purse</span>
                  <span className="font-mono-tabular">${purseInfo.purse.toLocaleString()}</span>
                </div>
                {hud.winner === 'player' && (
                  <div className="flex items-center justify-between text-xs text-slate-300 mb-1">
                    <span>Win Bonus</span>
                    <span className="font-mono-tabular">+${purseInfo.winBonus.toLocaleString()}</span>
                  </div>
                )}
                {hud.winner === 'player' && (hud.winMethod === 'KO' || hud.winMethod === 'TKO') && (
                  <div className="flex items-center justify-between text-xs text-amber-300 mb-1">
                    <span>Knockout Bonus</span>
                    <span className="font-mono-tabular">+${purseInfo.koBonus.toLocaleString()}</span>
                  </div>
                )}
                <div className="flex items-center justify-between text-sm font-bold text-amber-400 border-t border-amber-400/20 pt-2 mt-2">
                  <span>Total Fight Earnings</span>
                  <span className="font-mono-tabular text-base">
                    +${earnedPreview.toLocaleString()}
                  </span>
                </div>
              </div>
            )}

            <div className="flex gap-2.5">
              {!isCareerFight && !isTournamentFight && onRematch && (
                <button
                  type="button"
                  onClick={onRematch}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 bg-white/10 hover:bg-white/15 text-white font-display font-bold uppercase tracking-wider text-base cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Rematch</span>
                </button>
              )}
              <button
                type="button"
                onClick={onFinishExit}
                className="flex-1 py-2.5 px-4 bg-[#e11d48] hover:bg-[#f43f5e] text-white font-display font-extrabold uppercase tracking-wider text-lg cursor-pointer"
              >
                {isCareerFight
                  ? 'Return to Career Hub'
                  : isTournamentFight
                    ? 'Return to Bracket'
                    : 'Back to Title'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
