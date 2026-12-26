/** Rotas por hash: funcionam em servidor, offline e abrindo o arquivo direto do disco. */
import { useSyncExternalStore } from 'react';
import { recipe, COUNTRIES, type CountryId } from '../recipes';

const PLAIN = ['inicio', 'explorar', 'catalogo', 'geladeira', 'viagem', 'favoritos', 'planejamento', 'compras', 'configuracoes'] as const;
export type Plain = (typeof PLAIN)[number];
export type Route = { name: Exclude<Plain, 'viagem'> } | { name: 'viagem'; country: CountryId | null } | { name: 'receita' | 'montagem' | 'cozinha'; id: string } | { name: 'perdida' };
export function parse(hash: string): Route {
  let h = hash.replace(/^#\/?/, ''); try { h = decodeURIComponent(h); } catch { return { name: 'perdida' }; }
  if (!h) return { name: 'inicio' }; if (h === 'viagem') return { name: 'viagem', country: null };
  if ((PLAIN as readonly string[]).includes(h)) return { name: h as Exclude<Plain, 'viagem'> };
  const m = /^(receita|montagem|cozinha|viagem)-(.+)$/.exec(h); if (!m) return { name: 'perdida' };
  if (m[1] === 'viagem') { const c = COUNTRIES.find((x) => x.id === m[2]); return c ? { name: 'viagem', country: c.id } : { name: 'perdida' }; }
  return recipe(m[2]) ? { name: m[1] as 'receita', id: m[2] } : { name: 'perdida' };
}
const scrolls = new Map<string, number>(); let forward = false, at = typeof location === 'undefined' ? '' : location.hash, current = parse(at);
const subs = new Set<() => void>();
if (typeof window !== 'undefined') {
  history.scrollRestoration = 'manual';
  document.addEventListener('click', (e) => { if ((e.target as Element | null)?.closest?.('a[href^="#"]')) forward = true; }, true);
  addEventListener('scroll', () => { scrolls.set(at, scrollY); }, { passive: true });
  addEventListener('hashchange', () => {
    const same = parse(location.hash), was = current; at = location.hash; current = same; const y = forward ? 0 : scrolls.get(at) ?? 0; forward = false; subs.forEach((f) => f());
    // Trocar de país não é trocar de página: mantém a posição.
    if (!(was.name === 'viagem' && same.name === 'viagem')) requestAnimationFrame(() => scrollTo({ top: y, behavior: 'instant' }));
  });
}
export const useRoute = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => current);
export function go(hash: string, replace = false) { forward = true; if (replace) location.replace(`#${hash}`); else location.hash = hash; }
export function back(fallback: string) { if (history.length > 1 && document.referrer === '' && scrolls.size > 1) history.back(); else go(fallback); }
