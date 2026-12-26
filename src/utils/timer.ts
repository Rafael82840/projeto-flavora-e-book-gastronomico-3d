/**
 * Temporizador como dado puro. O tempo restante sai da diferença entre relógios,
 * nunca da soma de ticks, então trocar de tela ou de aba não atrasa a contagem.
 */
export type TimerState = 'parado' | 'correndo' | 'pausado' | 'concluido';

export interface Timer {
  id: string;
  recipeId: string;
  recipeName: string;
  label: string;
  /** Duração total em ms. */
  duration: number;
  state: TimerState;
  /** Horário de término (Date.now), só quando está correndo. */
  endAt: number | null;
  /** Restante guardado quando está parado ou pausado. */
  left: number;
  /** O alarme já tocou e foi dispensado. */
  acknowledged: boolean;
}

export const createTimer = (t: Pick<Timer, 'id' | 'recipeId' | 'recipeName' | 'label' | 'duration'>): Timer => ({
  ...t, state: 'parado', endAt: null, left: t.duration, acknowledged: false,
});

export const remaining = (t: Timer, now: number): number =>
  t.state === 'correndo' ? Math.max(0, t.endAt! - now) : t.left;

export const start = (t: Timer, now: number): Timer =>
  t.state === 'correndo' ? t
    : { ...t, state: 'correndo', acknowledged: false, endAt: now + (t.state === 'concluido' ? t.duration : t.left) };

export const pause = (t: Timer, now: number): Timer =>
  t.state !== 'correndo' ? t : { ...t, state: 'pausado', left: remaining(t, now), endAt: null };

export const reset = (t: Timer): Timer =>
  ({ ...t, state: 'parado', endAt: null, left: t.duration, acknowledged: false });

export const addTime = (t: Timer, ms: number, now: number): Timer =>
  t.state === 'correndo' ? { ...t, endAt: Math.max(now, t.endAt! + ms) }
    : t.state === 'concluido' ? { ...t, state: 'correndo', endAt: now + ms, acknowledged: false }
      : { ...t, left: Math.max(1000, t.left + ms) };

/** Passa para "concluído" quando o horário de término já passou. */
export const settle = (t: Timer, now: number): Timer =>
  t.state === 'correndo' && now >= t.endAt! ? { ...t, state: 'concluido', endAt: null, left: 0 } : t;

export function clock(ms: number): string {
  const s = Math.ceil(ms / 1000);
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(h ? 2 : 1, '0');
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}
