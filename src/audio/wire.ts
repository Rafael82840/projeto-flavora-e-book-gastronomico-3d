/** Liga telas e cenas aos sons. */
import type { AmbienceId, CountryId } from '../recipes';
import type { Route } from '../hooks/router';
import { stage } from '../scenes/stage';
import { audio } from './audio';
import type { SfxId } from './sfx';
import { SFX } from './sfx';
import type { LAYERS, TrackId } from './tracks';

const BY_LAYER: Record<string, SfxId> = { verter: 'creme', fio: 'liquido', grave: 'grave', leve: 'leve', granulado: 'granulado', folha: 'folha' };
export const layerSfx = (s: string): SfxId => BY_LAYER[s] ?? 'leve';
export const SOLO: Record<AmbienceId, (typeof LAYERS)[number]> = { morango: 'morango', horta: 'morango', massas: 'massas', mediterraneo: 'massas', japao: 'japao', tropical: 'tropical', acai: 'tropical', mexico: 'tropical', chocolate: 'chocolate', dourado: 'chocolate' };
const COUNTRY: Record<CountryId, TrackId> = { brasil: 'brasil', italia: 'italia', mexico: 'mexico', japao: 'japao', grecia: 'grecia', franca: 'franca' };
export function trackFor(r: Route): TrackId { switch (r.name) { case 'geladeira': return 'geladeira'; case 'explorar': case 'montagem': return 'carrossel'; case 'cozinha': return 'cozinha'; case 'viagem': return r.country ? COUNTRY[r.country] : 'viagem'; default: return 'inicio'; } }

/** Efeitos de interface por delegação: um ouvinte para o aplicativo inteiro. */
export function wireSounds(): () => void {
  const target = (e: Event) => (e.target as Element | null)?.closest?.<HTMLElement>('button:not(:disabled), a[href], [role="checkbox"], select, summary') ?? null;
  const click = (e: MouseEvent) => { const el = target(e); if (!el) return; const k = el.dataset.sfx; if (k === 'none') return; audio.sfx(k && k in SFX ? (k as SfxId) : el.getAttribute('href')?.startsWith('#') ? 'pagina' : el.getAttribute('role') === 'checkbox' ? 'selecionar' : 'tocar'); };
  let last: Element | null = null; const over = (e: PointerEvent) => { if (e.pointerType !== 'mouse') return; const el = target(e); if (el && el !== last) audio.sfx('passar', { gap: 0.07 }); last = el; };
  document.addEventListener('click', click); document.addEventListener('pointerover', over);
  const off = [stage.on('fridge:state', (s) => { if (s === 'abrindo') audio.sfx('portaAbrir'); if (s === 'fechada') audio.sfx('portaFechar'); }), stage.on('fridge:land', () => audio.sfx('pousar')), stage.on('fridge:hover', (id) => { if (id) audio.sfx('passar', { gap: 0.09 }); }), stage.on('globe:drag', (v) => { if (v > 25) audio.sfx('girar', { gap: 0.5, v: Math.min(0.8, v / 160) }); }), stage.on('dish:lift', (on) => audio.sfx(on ? 'pegar' : 'pousar'))];
  return () => { document.removeEventListener('click', click); document.removeEventListener('pointerover', over); off.forEach((f) => f()); };
}
