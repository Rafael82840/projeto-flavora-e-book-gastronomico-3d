import { useMemo, useRef, useState } from 'react';
import { audio } from '../../audio/audio';
import { useCinema, useStage, useStageEvent } from '../../hooks/system';
import { ingredient, INGREDIENTS, PANTRY_CATEGORIES, PANTRY_IDS, RECIPES, type IngredientId, type PantryCategory } from '../../recipes';
import { stage } from '../../scenes/stage';
import { act, useApp } from '../../store/store';
import { matchAll, type Match } from '../../utils/match';
import { searchIngredients } from '../../utils/search';
import { Icon } from '../icons';
import { cap, Photo, Ring, Switch } from '../ui';

/** Mesma ordem dos compartimentos do modelo 3D. */
const ORDER: PantryCategory[] = ['temperos', 'laticinios', 'proteinas', 'graos', 'massas', 'frutas', 'outros', 'legumes', 'verduras'];
export function Fridge() {
  const picked = useApp((s) => s.pantry), staples = useApp((s) => s.prefs.staples), can3d = useCinema(), [list, setList] = useState(false), three = can3d && !list, [q, setQ] = useState(''), [cat, setCat] = useState<PantryCategory | null>(null), [door, setDoor] = useState('fechada'), [hot, setHot] = useState<IngredientId | null>(null), results = useRef<HTMLElement>(null);
  useStage(three ? { kind: 'fridge', picked } : null, 'horta');
  const flip = (id: IngredientId) => { const on = act.pantry(id); audio.sfx(on ? 'pegar' : 'remover'); };
  useStageEvent('fridge:pick', flip); useStageEvent('fridge:state', setDoor); useStageEvent('fridge:hover', setHot);
  const matches = useMemo(() => matchAll(RECIPES, new Set(picked), { assumeStaples: staples }), [picked, staples]), group = (s: Match['status']) => (picked.length ? matches.filter((m) => m.status === s && m.percent > 0) : []);
  const ready = group('pronta'), swap = group('troca'), near = group('quase'), far = group('distante').slice(0, 4), open = door === 'aberta' || door === 'abrindo';
  const shown = q ? searchIngredients(PANTRY_IDS, q) : cat ? PANTRY_IDS.filter((id) => INGREDIENTS[id].cat === cat) : PANTRY_IDS;
  const choose = (c: PantryCategory | null) => { setCat(c); setQ(''); if (three) stage.command({ do: 'go', to: c ? ORDER.indexOf(c) : -1 }); };
  const undo = () => { const old = [...picked]; act.clearPantry(); audio.sfx('remover'); act.toast('Seleção esvaziada', { label: 'Desfazer', run: () => act.addPantry(old) }); };
  return <main className={`fridge ${three ? 'three' : 'flat'}`}><section className="fridge-stage" data-stage={three ? '' : undefined}>
      {three && <div className="fridge-ctl"><button type="button" className="btn ghost" onClick={() => { stage.command({ do: open ? 'close' : 'open' }); if (open) setCat(null); }}><Icon name="abrir" />{open ? 'Fechar portas' : 'Abrir geladeira'}</button>{open && cat && <button type="button" className="btn ghost" onClick={() => choose(null)}><Icon name="esquerda" />Ver tudo</button>}</div>}
      {three && hot && <p className="fridge-hot" aria-hidden="true">{cap(ingredient(hot).name)}</p>}</section>
    <div className="fridge-panel" data-solid>
      <div className="fridge-head"><p className="eyebrow">Minha geladeira</p><h1 tabIndex={-1}>O que você tem hoje?</h1></div>
      <div className="fridge-tools"><label className="search"><Icon name="buscar" /><input type="search" value={q} placeholder="Buscar" aria-label="Buscar ingrediente" onChange={(e) => setQ(e.target.value)} /></label>{can3d && <button type="button" className="btn ghost" data-sfx="alternar" aria-pressed={list} onClick={() => { setList(!list); setCat(null); setDoor('fechada'); }}><Icon name={list ? 'geladeira' : 'lista'} />{list ? 'Ver em 3D' : 'Só lista'}</button>}</div>
      <div className="chips scroll" role="group" aria-label="Categorias"><button type="button" className="chip" aria-pressed={!cat} onClick={() => choose(null)}>Tudo</button>{PANTRY_CATEGORIES.map((c) => { const n = picked.filter((id) => INGREDIENTS[id].cat === c.id).length; return <button key={c.id} type="button" className="chip" aria-pressed={cat === c.id} onClick={() => choose(c.id)}>{c.name}{n > 0 && <small>{n}</small>}</button>; })}</div>
      <div className={`pantry ${three && !q && !cat ? 'short' : ''}`} role="group" aria-label="Ingredientes">{shown.map((id) => <button key={id} type="button" data-sfx="none" className="item" aria-pressed={picked.includes(id)} onClick={() => flip(id)}><i>{picked.includes(id) && <Icon name="certo" size={14} />}</i>{cap(ingredient(id).name)}</button>)}{!shown.length && <p className="note">Nenhum ingrediente com esse nome. As receitas usam {PANTRY_IDS.length} itens cadastrados.</p>}</div>
      <div className="picked"><strong role="status">{picked.length === 0 ? 'Nada selecionado' : `${picked.length} ${picked.length === 1 ? 'item selecionado' : 'itens selecionados'}`}</strong>{picked.length > 0 && <><button type="button" className="btn text" data-sfx="none" onClick={undo}>Esvaziar</button><button type="button" className="btn solid jump" onClick={() => results.current?.scrollIntoView({ behavior: 'smooth' })}>{ready.length + swap.length > 0 ? `${ready.length + swap.length} para fazer agora` : 'Ver combinações'}</button></>}</div>
      <Switch on={staples} onChange={(v) => act.pref({ staples: v })} label="Considerar básicos" hint="Sal, pimenta, azeite, óleo e açúcar contam como disponíveis" />
      <section ref={results} className="matches" aria-label="Combinações">{!picked.length && <p className="lead">Selecione o que você tem. As receitas aparecem aqui, das prontas às que pedem mais itens.</p>}
        <Group title="Dá para fazer agora" list={ready} /><Group title="Dá para fazer com troca" list={swap} /><Group title="Faltam até três itens" list={near} />{!ready.length && !swap.length && !near.length && <Group title="Mais próximas" list={far} />}</section>
    </div></main>;
}
function Group({ title, list }: { title: string; list: Match[] }) {
  const [all, setAll] = useState(false); if (!list.length) return null; const show = all ? list : list.slice(0, 5);
  return <div className="match-group"><h2>{title}<small>{list.length}</small></h2>{show.map((m) => { const miss = m.missing.map((x) => ingredient(x.id).name.toLowerCase()); return <article key={m.recipe.id} className="match"><a href={`#receita-${m.recipe.id}`}><Photo r={m.recipe} small decorative /><span className="row-text"><span className="row-name">{m.recipe.name}</span>{miss.length > 0 && <span className="row-sub">Falta {miss.join(', ')}</span>}{m.covered.map((c) => <span key={c.item.id} className="swap"><b>{cap(ingredient(c.item.id).name)}</b> por <b>{ingredient(c.sub.id).name.toLowerCase()}</b>. {c.sub.note}</span>)}{!miss.length && !m.covered.length && <span className="row-sub">Você tem tudo{m.optionalMissing.length ? `. Opcional: ${m.optionalMissing.map((x) => ingredient(x.id).name.toLowerCase()).join(', ')}` : ''}</span>}</span></a><span className="row-side"><Ring percent={m.percent} />{miss.length > 0 && <button type="button" className="icon-btn" title="Levar faltantes à lista de compras" aria-label={`Levar à lista de compras o que falta para ${m.recipe.name}`} onClick={() => { act.shop(m.recipe.id, useApp.getState().servings[m.recipe.id] ?? m.recipe.servings); act.hideOwned(true); act.toast('Itens faltantes na lista de compras', { label: 'Abrir lista', run: () => { location.hash = 'compras'; } }); }}><Icon name="compras" /></button>}</span></article>; })}{list.length > 5 && <button type="button" className="btn text" onClick={() => setAll(!all)}>{all ? 'Mostrar menos' : `Mostrar mais ${list.length - 5}`}</button>}</div>;
}
