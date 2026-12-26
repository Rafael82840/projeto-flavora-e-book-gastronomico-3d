import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { audio } from '../../audio/audio';
import { useStage, useStageEvent } from '../../hooks/system';
import { go } from '../../hooks/router';
import { CATEGORIES, COUNTRIES, DIFFICULTIES, recipe, RECIPES, type AmbienceId, type CategoryId, type CountryId, type Difficulty, type Recipe } from '../../recipes';
import { stage } from '../../scenes/stage';
import { searchRecipes, NO_FILTERS, type Filters } from '../../utils/search';
import { Icon } from '../icons';
import { countryName, Empty, Fav, Kinetic, Meta, Photo, RecipeRow } from '../ui';

const pick = (...a: AmbienceId[]) => RECIPES.filter((r) => a.includes(r.ambience)).map((r) => r.id);
export const RINGS: { id: string; name: string; ids: string[] }[] = [
  { id: 'destaques', name: 'Destaques', ids: ['creme-de-ricota-com-morangos', 'espaguete-ao-pomodoro', 'onigiri', 'acai-com-frutas', 'creme-de-chocolate', 'salada-grega', 'guacamole'] },
  { id: 'morango', name: 'Morango', ids: ['crepes-com-morangos', 'creme-de-ricota-com-morangos', 'acai-com-frutas', 'creme-de-chocolate'] },
  { id: 'massas', name: 'Massas', ids: ['espaguete-ao-pomodoro', 'penne-ao-pesto', 'bruschetta', 'salada-caprese'] },
  { id: 'japonesas', name: 'Japonesas', ids: pick('japao') }, { id: 'tropicais', name: 'Tropicais', ids: [...pick('tropical', 'acai'), 'creme-de-abacate'] },
  { id: 'chocolate', name: 'Chocolate', ids: ['creme-de-chocolate', 'crepes-com-morangos', 'iogurte-com-mel-e-nozes', 'creme-de-abacate'] }, { id: 'sol', name: 'Milho e sol', ids: pick('mexico', 'mediterraneo', 'horta').filter((x) => !['creme-de-abacate', 'penne-ao-pesto'].includes(x)) }, { id: 'casa', name: 'Mesa de casa', ids: pick('dourado') },
];
const Tabs = ({ on }: { on: 'mesa' | 'catalogo' }) => <nav className="seg tabs" aria-label="Formas de explorar"><a href="#explorar" aria-current={on === 'mesa' ? 'page' : undefined}>Mesa giratória</a><a href="#catalogo" aria-current={on === 'catalogo' ? 'page' : undefined}>Catálogo</a></nav>;
/** Seleção lembrada enquanto o aplicativo está aberto. */
const memo = { ring: 0, index: 0 };

export function Explore() {
  const [ring, setRing] = useState(memo.ring), [i, setI] = useState(memo.index), ids = RINGS[ring].ids, r = recipe(ids[Math.min(i, ids.length - 1)])!, root = useRef<HTMLElement>(null), rail = useRef<HTMLDivElement>(null);
  const cine = useStage({ kind: 'carousel', ids, index: memo.ring === ring ? memo.index : 0, ambiences: ids.map((x) => recipe(x)!.ambience) }, r.ambience);
  memo.ring = ring;
  const choose = (n: number) => { memo.index = n; setI(n); };
  const step = (by: number) => { if (cine) stage.command({ do: 'step', by }); else { const n = (i + by + ids.length) % ids.length; choose(n); rail.current?.children[n]?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); } audio.sfx('girar', { gap: 0.2 }); };
  const goTo = (n: number) => { if (cine) stage.command({ do: 'go', to: n }); else choose(n); audio.sfx('girar', { gap: 0.2 }); };
  useStageEvent('carousel:index', (n) => { if (n !== i) audio.sfx('dente', { gap: 0.06 }); choose(n); });
  useStageEvent('carousel:drag', (v) => { audio.sfx('dente', { gap: 0.09, v: Math.min(1, 0.3 + Math.abs(v)) }); });
  useStageEvent('carousel:open', (n) => { audio.sfx('pagina'); go(`receita-${ids[n]}`); });
  const live = useRef({ step, goTo, n: ids.length }); live.current = { step, goTo, n: ids.length };
  useEffect(() => {
    let acc = 0, lock = 0; const el = root.current!;
    const wheel = (e: WheelEvent) => { if ((e.target as Element).closest('[data-solid]')) return; e.preventDefault(); const now = performance.now(); if (now < lock) return; acc += Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX; if (Math.abs(acc) > 50) { live.current.step(Math.sign(acc)); acc = 0; lock = now + 260; } };
    const key = (e: KeyboardEvent) => { if ((e.target as Element).closest?.('input, textarea, select, dialog') || e.metaKey || e.ctrlKey) return; const k = e.key; if (k === 'ArrowRight' || k === 'PageDown') live.current.step(1); else if (k === 'ArrowLeft' || k === 'PageUp') live.current.step(-1); else if (k === 'Home') live.current.goTo(0); else if (k === 'End') live.current.goTo(live.current.n - 1); else return; e.preventDefault(); };
    el.addEventListener('wheel', wheel, { passive: false }); addEventListener('keydown', key); return () => { el.removeEventListener('wheel', wheel); removeEventListener('keydown', key); };
  }, []);
  return <main className="carousel" ref={root} data-stage><h1 className="sr">Explorar receitas</h1>
    <div className="carousel-top"><Tabs on="mesa" /><div className="chips" role="group" aria-label="Coleções" data-solid>{RINGS.map((x, n) => <button key={x.id} type="button" className="chip" aria-pressed={n === ring} onClick={() => { memo.index = 0; setI(0); setRing(n); }}>{x.name}</button>)}</div></div>
    {!cine && <div className="photo-rail" ref={rail} data-solid onScroll={(e) => { const el = e.currentTarget, w = (el.children[0] as HTMLElement).offsetWidth, n = Math.min(ids.length - 1, Math.max(0, Math.round(el.scrollLeft / w))); if (n !== i) choose(n); }}>{ids.map((x) => <a key={x} href={`#receita-${x}`} aria-label={recipe(x)!.name}><Photo r={recipe(x)!} decorative /></a>)}</div>}
    <div className="carousel-text" aria-live="polite"><p className="eyebrow">{countryName(r)}</p><Kinetic as="h2" text={r.name} /><p className="tagline">{r.tagline}</p><Meta r={r} /><div className="actions"><a className="btn solid big" href={`#receita-${r.id}`}>Abrir receita</a><Fav r={r} /></div></div>
    <div className="carousel-nav" data-solid><button type="button" className="icon-btn big" data-sfx="none" aria-label="Prato anterior" onClick={() => step(-1)}><Icon name="esquerda" /></button><div className="dots" role="group" aria-label="Pratos">{ids.map((x, n) => <button key={x} type="button" data-sfx="none" aria-label={recipe(x)!.name} aria-current={n === i ? 'true' : undefined} onClick={() => goTo(n)}><i /></button>)}</div><button type="button" className="icon-btn big" data-sfx="none" aria-label="Próximo prato" onClick={() => step(1)}><Icon name="direita" /></button></div>
  </main>;
}
const saved: { f: Filters } = { f: NO_FILTERS };
export function Catalog() {
  const [f, setF] = useState(saved.f), q = useDeferredValue(f), list = useMemo(() => searchRecipes(RECIPES, q), [q]); saved.f = f; useStage(null, 'dourado');
  const put = (p: Partial<Filters>) => setF({ ...f, ...p }), active = f.country || f.category || f.difficulty || f.maxMinutes || f.query;
  const Pick = <T extends string>({ label, value, map, on }: { label: string; value: T | null; map: [T, string][]; on: (v: T | null) => void }) => <label className="select"><span>{label}</span><select value={value ?? ''} onChange={(e) => on((e.target.value || null) as T | null)}><option value="">Todos</option>{map.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>;
  return <div className="page catalog"><header className="page-head"><Tabs on="catalogo" /><h1 tabIndex={-1}>Todas as receitas</h1></header>
    <div className="filters" role="search"><label className="search"><Icon name="buscar" /><input type="search" placeholder="Nome ou ingrediente" aria-label="Buscar por nome ou ingrediente" value={f.query} onChange={(e) => put({ query: e.target.value })} enterKeyHint="search" /></label>
      <div className="filter-row">{Pick<CountryId>({ label: 'País', value: f.country, map: COUNTRIES.map((c) => [c.id, c.name]), on: (country) => put({ country }) })}{Pick<CategoryId>({ label: 'Categoria', value: f.category, map: Object.entries(CATEGORIES) as [CategoryId, string][], on: (category) => put({ category }) })}{Pick<Difficulty>({ label: 'Dificuldade', value: f.difficulty, map: Object.entries(DIFFICULTIES) as [Difficulty, string][], on: (difficulty) => put({ difficulty }) })}{Pick<string>({ label: 'Tempo ativo', value: f.maxMinutes ? String(f.maxMinutes) : null, map: [['10', 'Até 10 min'], ['20', 'Até 20 min'], ['30', 'Até 30 min'], ['60', 'Até 1 hora']], on: (v) => put({ maxMinutes: v ? Number(v) : null }) })}</div></div>
    <div className="count" role="status">{list.length === 1 ? '1 receita' : `${list.length} receitas`}{active && <button type="button" className="btn text" onClick={() => setF(NO_FILTERS)}>Limpar filtros</button>}</div>
    {list.length ? <div className="gallery">{list.map((r: Recipe) => <RecipeRow key={r.id} r={r} />)}</div> : <Empty icon="buscar" title="Nada com esses filtros" text="Tente outro ingrediente ou retire um dos filtros." />}
  </div>;
}
