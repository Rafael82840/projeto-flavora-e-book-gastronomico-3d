import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { audio } from '../audio/audio';
import { stage, type StageEvents, type ViewSpec } from '../scenes/stage';
import { hasWebGL } from '../scenes/quality';
import type { AmbienceId } from '../recipes';
import { act, useApp } from '../store/store';

export const webgl = typeof document !== 'undefined' && hasWebGL();
let broken = false; const broke = new Set<() => void>();
stage.on('failed', () => { broken = true; broke.forEach((f) => f()); });
/** O motor 3D está em uso? Falso no modo cozinha, sem WebGL ou depois de uma falha. */
export function useCinema() { const mode = useApp((s) => s.prefs.mode), bad = useSyncExternalStore((f) => { broke.add(f); return () => { broke.delete(f); }; }, () => broken); return mode === 'cinema' && webgl && !bad; }
export function useMedia(q: string) { return useSyncExternalStore((f) => { const m = matchMedia(q); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, () => matchMedia(q).matches); }
export function useCalm() { const p = useApp((s) => s.prefs.reduceMotion), m = useMedia('(prefers-reduced-motion: reduce)'); return p || m; }
export function useStage(spec: ViewSpec | null, ambience?: AmbienceId) {
  const cine = useCinema(), key = JSON.stringify(spec);
  useEffect(() => { stage.show(cine ? (JSON.parse(key) as ViewSpec | null) : null); if (cine && key !== 'null') stage.active(true); }, [key, cine]);
  useEffect(() => { if (ambience) act.ambience(ambience); }, [ambience]);
  return cine;
}
export function useStageEvent<K extends keyof StageEvents>(k: K, f: (v: StageEvents[K]) => void) { useEffect(() => stage.on(k, f)); }
/** Atualiza a cada `ms` enquanto `on` for verdadeiro. */
export function useNow(on: boolean, ms = 250) { const [now, set] = useState(Date.now); useEffect(() => { if (!on) return; set(Date.now()); const t = setInterval(() => set(Date.now()), ms); return () => clearInterval(t); }, [on, ms]); return now; }

/** Conclusão de temporizadores: alarme no relógio de áudio, vibração, aviso e título da aba. */
export function useTimerEngine() {
  const timers = useApp((s) => s.timers), running = timers.some((t) => t.state === 'correndo'), ringing = timers.some((t) => t.state === 'concluido' && !t.acknowledged);
  useEffect(() => { for (const t of timers) if (t.state === 'correndo') audio.alarm(t.id, t.endAt); else if (t.state !== 'concluido' || t.acknowledged) audio.alarm(t.id, null); }, [timers]);
  const ids = useMemo(() => timers.map((t) => t.id).join(), [timers]);
  useEffect(() => { const list = ids.split(',').filter(Boolean); return () => { const left = new Set(useApp.getState().timers.map((t) => t.id)); list.forEach((id) => { if (!left.has(id)) audio.alarm(id, null); }); }; }, [ids]);
  useEffect(() => {
    if (!running) return;
    const check = () => { for (const t of act.settleTimers()) { navigator.vibrate?.([300, 120, 300, 120, 600]); if (document.hidden && 'Notification' in window && Notification.permission === 'granted') try { new Notification('FLAVORA: tempo concluído', { body: `${t.label}. ${t.recipeName}`, tag: t.id }); } catch { /* alguns celulares só aceitam via service worker */ } } };
    check(); const i = setInterval(check, 200); return () => clearInterval(i);
  }, [running]);
  useEffect(() => { if (!ringing) return; const old = document.title; let k = 0; const i = setInterval(() => { document.title = k++ % 2 ? old : 'Tempo concluído'; }, 900); return () => { clearInterval(i); document.title = old; }; }, [ringing]);
}
/** Mantém a tela acesa durante o preparo, quando o navegador permite. */
export function useWakeLock(on: boolean) {
  const [held, set] = useState(false);
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return; let lock: WakeLockSentinel | null = null, dead = false;
    const ask = async () => { if (document.hidden || dead) return; try { lock = await navigator.wakeLock.request('screen'); if (dead) void lock.release(); else { set(true); lock.addEventListener('release', () => set(false)); } } catch { set(false); } };
    void ask(); document.addEventListener('visibilitychange', ask); return () => { dead = true; document.removeEventListener('visibilitychange', ask); void lock?.release(); set(false); };
  }, [on]);
  return held;
}
