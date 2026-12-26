/**
 * Ponte entre a interface e o motor 3D. Não importa Three.js: o motor só é baixado
 * quando uma tela cinematográfica é aberta.
 */
import type { AmbienceId, CountryId } from '../recipes/types';
import type { IngredientId } from '../recipes/ingredients';
import type { QualityPref, Tier } from './quality';

export type ViewSpec =
  | { kind: 'intro' }
  | { kind: 'dish'; id: string; ambience: AmbienceId; layout: 'hero' | 'page' }
  | { kind: 'carousel'; ids: string[]; index: number; ambiences: AmbienceId[] }
  | { kind: 'assembly'; id: string; ambience: AmbienceId }
  | { kind: 'fridge'; picked: IngredientId[] }
  | { kind: 'globe'; country: CountryId | null };

export interface StageEvents {
  /** Motor pronto e primeira imagem desenhada. */
  ready: ViewSpec['kind'];
  'intro:beat': 'ar' | 'nota' | 'impacto' | 'fim';
  'carousel:index': number;
  'carousel:drag': number;
  'carousel:open': number;
  'assembly:stages': { label: string; from: number; to: number; sound: string }[];
  'assembly:sound': string;
  'fridge:state': 'fechada' | 'abrindo' | 'aberta' | 'fechando';
  'fridge:pick': IngredientId;
  'fridge:land': IngredientId;
  'fridge:hover': IngredientId | null;
  'globe:select': CountryId;
  'globe:hover': CountryId | null;
  'globe:drag': number;
  'dish:lift': boolean;
  stats: { fps: number; tier: Tier; scale: number };
  failed: string;
}
type Handler<K extends keyof StageEvents> = (v: StageEvents[K]) => void;

export interface StageSettings { theme: 'dark' | 'light'; quality: QualityPref; calm: boolean }
export interface EngineApi {
  show(v: ViewSpec | null): void;
  configure(s: StageSettings): void;
  /** 0 a 1: rolagem da abertura da tela, montagem ou aproximação. */
  progress(p: number): void;
  command(c: Command): void;
  active(on: boolean): void;
  readonly tier: Tier;
}
export type Command = { do: 'step'; by: number } | { do: 'go'; to: number } | { do: 'impulse'; v: number } | { do: 'zoom'; by: number } | { do: 'open' } | { do: 'close' } | { do: 'take'; id: IngredientId } | { do: 'return'; id: IngredientId } | { do: 'lift' } | { do: 'skip' } | { do: 'turn'; x: number; y: number };

class Stage {
  private map = new Map<string, Set<(v: never) => void>>();
  private engine: EngineApi | null = null;
  private loading: Promise<void> | null = null;
  private spec: ViewSpec | null = null;
  private settings: StageSettings = { theme: 'dark', quality: 'auto', calm: false };
  private canvas: HTMLCanvasElement | null = null;
  private on_ = true;
  private queue: Command[] = [];
  failed = false;

  on<K extends keyof StageEvents>(k: K, f: Handler<K>): () => void {
    let s = this.map.get(k); if (!s) this.map.set(k, (s = new Set()));
    s.add(f as never); return () => { s.delete(f as never); };
  }
  emit<K extends keyof StageEvents>(k: K, v: StageEvents[K]) { this.map.get(k)?.forEach((f) => (f as Handler<K>)(v)); }

  attach(c: HTMLCanvasElement) { this.canvas = c; }
  configure(s: StageSettings) { this.settings = s; this.engine?.configure(s); }
  show(v: ViewSpec | null) {
    this.spec = v;
    if (this.engine) { this.engine.show(v); return; }
    if (v && !this.failed) void this.load();
  }
  private load() {
    this.loading ??= import('./engine').then(({ Engine }) => {
      if (!this.canvas) return;
      this.engine = new Engine(this.canvas, this.settings, (k, v) => this.emit(k as never, v as never));
      this.engine.active(this.on_);
      this.engine.show(this.spec);
      this.queue.splice(0).forEach((c) => this.engine?.command(c));
    }).catch((e: unknown) => { this.failed = true; this.emit('failed', String(e)); });
    return this.loading;
  }
  progress(p: number) { this.engine?.progress(p); }
  /** Comandos enviados antes de o motor chegar ficam na fila. */
  command(c: Command) { if (this.engine) this.engine.command(c); else if (this.spec) this.queue.push(c); }
  active(on: boolean) { this.on_ = on; this.engine?.active(on); }
  get ready() { return !!this.engine; }
  get tier(): Tier | null { return this.engine?.tier ?? null; }
}
export const stage = new Stage();
