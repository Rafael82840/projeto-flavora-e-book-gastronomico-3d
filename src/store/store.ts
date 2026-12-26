/**
 * Estado do aplicativo, salvo no próprio aparelho.
 * São poucos quilobytes de JSON lidos inteiros na abertura; localStorage resolve de forma
 * síncrona, sem tela piscando com preferências erradas. IndexedDB não traria ganho aqui.
 */
import { create } from 'zustand';
import type { Volumes } from '../audio/audio';
import { PANTRY_IDS, recipe, type AmbienceId, type IngredientId } from '../recipes';
import { clampServings } from '../utils/quantity';
import { addTime, createTimer, pause, reset, settle, start, type Timer } from '../utils/timer';
import type { QualityPref } from '../scenes/quality';

export interface Prefs {
  theme: 'dark' | 'light'; mode: 'cinema' | 'cozinha'; quality: QualityPref; reduceMotion: boolean; textScale: 1 | 1.12 | 1.25; highContrast: boolean; reduceTransparency: boolean;
  /** Escolha da pessoa na abertura: som permitido ou não. */
  sound: boolean; vol: Volumes; staples: boolean; skipIntro: boolean; keepAwake: boolean; autoNarrate: boolean; voiceRate: number;
}
export interface Cook { step: number; done: number[]; checked: string[]; at: number; finished: boolean }
export const DAYS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'] as const;
export const SLOTS = ['Café', 'Almoço', 'Jantar'] as const;
export interface Meal { key: string; day: number; slot: number; id: string; servings: number }
export interface Saved {
  prefs: Prefs; favorites: string[]; history: { id: string; at: number }[]; cooked: { id: string; at: number }[]; pantry: IngredientId[]; notes: Record<string, string>; servings: Record<string, number>;
  cook: Record<string, Cook>; lastCook: string | null; plan: Meal[]; extra: { id: string; servings: number }[]; manual: { key: string; text: string; done: boolean }[]; bought: string[]; hideOwned: boolean; timers: Timer[];
}
export interface Toast { key: number; text: string; action?: { label: string; run: () => void } }
interface State extends Saved { ambience: AmbienceId; toasts: Toast[]; menu: boolean; panel: boolean }

/** O escuro é o visual da marca; quem prefere claro troca em um toque. */
const KEY = 'flavora:v1', uid = () => Math.random().toString(36).slice(2, 10);
const DEFAULTS: Saved = {
  prefs: { theme: 'dark', mode: 'cinema', quality: 'auto', reduceMotion: false, textScale: 1, highContrast: false, reduceTransparency: false, sound: false, vol: { music: 0.6, fx: 0.7, voice: 0.9, alarm: 1, muted: false }, staples: true, skipIntro: false, keepAwake: true, autoNarrate: false, voiceRate: 1 },
  favorites: [], history: [], cooked: [], pantry: [], notes: {}, servings: {}, cook: {}, lastCook: null, plan: [], extra: [], manual: [], bought: [], hideOwned: true, timers: [],
};
/** Aceita só o que ainda existe na base, para um dado antigo nunca quebrar a tela. */
export function sanitize(raw: unknown): Saved {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<Saved>, d = structuredClone(DEFAULTS), list = <T,>(v: unknown, ok: (x: T) => boolean): T[] => (Array.isArray(v) ? (v as T[]).filter((x) => x && ok(x)) : []), obj = <T,>(v: unknown, ok: (k: string, x: T) => boolean) => Object.fromEntries(Object.entries((v && typeof v === 'object' ? v : {}) as Record<string, T>).filter(([k, x]) => ok(k, x)));
  const known = (id: unknown): id is string => typeof id === 'string' && !!recipe(id), pantry = new Set<string>(PANTRY_IDS);
  return {
    prefs: { ...d.prefs, ...r.prefs, vol: { ...d.prefs.vol, ...r.prefs?.vol } },
    favorites: list<string>(r.favorites, known), history: list<{ id: string; at: number }>(r.history, (x) => known(x.id)).slice(0, 24), cooked: list<{ id: string; at: number }>(r.cooked, (x) => known(x.id)).slice(0, 60),
    pantry: list<IngredientId>(r.pantry, (x) => pantry.has(x)), notes: obj<string>(r.notes, (k, x) => known(k) && typeof x === 'string'), servings: obj<number>(r.servings, (k, x) => known(k) && x >= 1 && x <= 12),
    cook: obj<Cook>(r.cook, (k, x) => known(k) && Array.isArray(x.done) && Array.isArray(x.checked) && x.step >= 0 && x.step < recipe(k)!.steps.length), lastCook: known(r.lastCook) ? r.lastCook : null,
    plan: list<Meal>(r.plan, (x) => known(x.id) && x.day >= 0 && x.day < 7 && x.slot >= 0 && x.slot < 3), extra: list<{ id: string; servings: number }>(r.extra, (x) => known(x.id)), manual: list<{ key: string; text: string; done: boolean }>(r.manual, (x) => typeof x.text === 'string'), bought: list<string>(r.bought, (x) => typeof x === 'string'),
    hideOwned: r.hideOwned ?? true, timers: list<Timer>(r.timers, (t) => typeof t.duration === 'number' && t.duration > 0),
  };
}
let memory: string | null = null;
export let storageOk = true;
/** Só de tocar em `localStorage`, um quadro isolado ou um navegador com dados bloqueados já lança erro. */
const stored = (): string | null => { try { return localStorage.getItem(KEY); } catch { storageOk = false; return memory; } };
const read = (): Saved => { try { return sanitize(JSON.parse(stored() ?? 'null')); } catch { return structuredClone(DEFAULTS); } };
const KEYS = Object.keys(DEFAULTS) as (keyof Saved)[];
export const snapshot = (s: Saved = useApp.getState()): Saved => Object.fromEntries(KEYS.map((k) => [k, s[k]])) as unknown as Saved;

export const useApp = create<State>()(() => ({ ...read(), ambience: 'dourado', toasts: [], menu: false, panel: false }));
const set = useApp.setState, get = useApp.getState;
let due = 0, own = false;
const flush = () => { clearTimeout(due); due = 0; const s = JSON.stringify(snapshot()); memory = s; try { localStorage.setItem(KEY, s); } catch { storageOk = false; } };
useApp.subscribe((a, b) => { if (!own && KEYS.some((k) => a[k] !== b[k])) { clearTimeout(due); due = window.setTimeout(flush, 120); } });
if (typeof window !== 'undefined') {
  addEventListener('pagehide', () => { if (due) flush(); });
  // Outra aba mudou algo: acompanha sem regravar.
  addEventListener('storage', (e) => { if (e.key === KEY && e.newValue) { own = true; try { set(sanitize(JSON.parse(e.newValue))); } finally { own = false; } } });
}

const pref = (p: Partial<Prefs>) => set((s) => ({ prefs: { ...s.prefs, ...p } }));
const freshCook = (): Cook => ({ step: 0, done: [], checked: [], at: Date.now(), finished: false });
const cook = (id: string, f: (c: Cook) => Partial<Cook>) => set((s) => { const c = s.cook[id] ?? freshCook(); return { lastCook: id, cook: { ...s.cook, [id]: { ...c, at: Date.now(), ...f(c) } } }; });
const timer = (id: string, f: (t: Timer) => Timer) => set((s) => ({ timers: s.timers.map((t) => (t.id === id ? f(t) : t)) }));
let toastKey = 0;

export const act = {
  pref, volume: (v: Partial<Volumes>) => set((s) => ({ prefs: { ...s.prefs, vol: { ...s.prefs.vol, ...v } } })),
  ambience: (ambience: AmbienceId) => { if (get().ambience !== ambience) set({ ambience }); },
  menu: (menu: boolean) => set({ menu, panel: false }), panel: (panel: boolean) => set({ panel }),
  toast(text: string, action?: Toast['action']) { const key = ++toastKey; set((s) => ({ toasts: [...s.toasts.slice(-2), { key, text, action }] })); setTimeout(() => act.dismiss(key), action ? 7000 : 3800); },
  dismiss: (key: number) => set((s) => ({ toasts: s.toasts.filter((t) => t.key !== key) })),
  favorite(id: string) { const on = !get().favorites.includes(id); set((s) => ({ favorites: on ? [id, ...s.favorites] : s.favorites.filter((x) => x !== id) })); return on; },
  visit: (id: string) => set((s) => ({ history: [{ id, at: Date.now() }, ...s.history.filter((h) => h.id !== id)].slice(0, 24) })),
  clearHistory: () => set({ history: [] }),
  note: (id: string, text: string) => set((s) => { const notes = { ...s.notes }; if (text.trim()) notes[id] = text; else delete notes[id]; return { notes }; }),
  servings: (id: string, n: number) => set((s) => ({ servings: { ...s.servings, [id]: clampServings(n) } })),
  pantry(id: IngredientId) { const on = !get().pantry.includes(id); set((s) => ({ pantry: on ? [...s.pantry, id] : s.pantry.filter((x) => x !== id) })); return on; },
  addPantry: (ids: IngredientId[]) => set((s) => ({ pantry: [...new Set([...s.pantry, ...ids])] })), clearPantry: () => set({ pantry: [] }),
  // Modo cozinha
  openCook: (id: string) => cook(id, () => ({})), step: (id: string, step: number) => cook(id, () => ({ step })),
  mark: (id: string, n: number, on?: boolean) => cook(id, (c) => { const has = c.done.includes(n), to = on ?? !has; return { done: to === has ? c.done : to ? [...c.done, n].sort((a, b) => a - b) : c.done.filter((x) => x !== n) }; }),
  check: (id: string, ing: string) => cook(id, (c) => ({ checked: c.checked.includes(ing) ? c.checked.filter((x) => x !== ing) : [...c.checked, ing] })),
  finish: (id: string) => { cook(id, () => ({ finished: true, done: recipe(id)!.steps.map((_, i) => i) })); set((s) => ({ cooked: [{ id, at: Date.now() }, ...s.cooked].slice(0, 60), timers: s.timers.filter((t) => t.recipeId !== id || t.state === 'correndo') })); },
  restart: (id: string) => set((s) => ({ cook: { ...s.cook, [id]: freshCook() }, lastCook: id })),
  // Temporizadores
  addTimer(t: { id?: string; recipeId: string; recipeName: string; label: string; seconds: number }, run = true) { const id = t.id ?? uid(), now = Date.now(); set((s) => { const old = s.timers.find((x) => x.id === id), base = old ?? createTimer({ id, recipeId: t.recipeId, recipeName: t.recipeName, label: t.label, duration: t.seconds * 1000 }); return { timers: [...s.timers.filter((x) => x.id !== id), run ? start(base, now) : base] }; }); return id; },
  startTimer: (id: string) => timer(id, (t) => start(t, Date.now())), pauseTimer: (id: string) => timer(id, (t) => pause(t, Date.now())), resetTimer: (id: string) => timer(id, reset), plusTimer: (id: string, ms: number) => timer(id, (t) => addTime(t, ms, Date.now())),
  ackTimer: (id: string) => timer(id, (t) => ({ ...t, acknowledged: true })), dropTimer: (id: string) => set((s) => ({ timers: s.timers.filter((t) => t.id !== id) })),
  settleTimers() { const now = Date.now(), before = get().timers, after = before.map((t) => settle(t, now)), done = after.filter((t, i) => t !== before[i]); if (done.length) set({ timers: after }); return done; },
  // Planejamento e compras
  addMeal: (m: Omit<Meal, 'key'>) => set((s) => ({ plan: [...s.plan, { ...m, key: uid() }] })), mealServings: (key: string, n: number) => set((s) => ({ plan: s.plan.map((m) => (m.key === key ? { ...m, servings: clampServings(n) } : m)) })), dropMeal: (key: string) => set((s) => ({ plan: s.plan.filter((m) => m.key !== key) })), clearPlan: () => set({ plan: [] }), restorePlan: (plan: Meal[]) => set({ plan }),
  shop: (id: string, servings: number) => set((s) => ({ extra: [...s.extra.filter((x) => x.id !== id), { id, servings }] })), unshop: (id: string) => set((s) => ({ extra: s.extra.filter((x) => x.id !== id) })),
  buy: (id: string) => set((s) => ({ bought: s.bought.includes(id) ? s.bought.filter((x) => x !== id) : [...s.bought, id] })), hideOwned: (hideOwned: boolean) => set({ hideOwned }),
  store(ids: IngredientId[]) { set((s) => ({ pantry: [...new Set([...s.pantry, ...ids])], bought: s.bought.filter((x) => !ids.includes(x as IngredientId)) })); },
  addManual: (text: string) => set((s) => ({ manual: [...s.manual, { key: uid(), text, done: false }] })), toggleManual: (key: string) => set((s) => ({ manual: s.manual.map((m) => (m.key === key ? { ...m, done: !m.done } : m)) })), dropManual: (key: string) => set((s) => ({ manual: s.manual.filter((m) => m.key !== key) })),
  erase() { set({ ...structuredClone(DEFAULTS) }); flush(); }, load(raw: unknown) { set(sanitize(raw)); flush(); },
};
