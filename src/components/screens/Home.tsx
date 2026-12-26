import { useEffect, useRef, useState } from 'react';
import { useCinema, useStage, useStageEvent } from '../../hooks/system';
import { COUNTRIES, recipe, RECIPES, type Recipe } from '../../recipes';
import { stage } from '../../scenes/stage';
import { act, useApp } from '../../store/store';
import { Icon } from '../icons';
import { countryName, Fav, Kinetic, Meta, Photo, RecipeRow } from '../ui';

/** Sugestão do dia: gira pela base inteira, mudando à meia-noite. */
const ORDER = ['espaguete-ao-pomodoro', 'acai-com-frutas', 'onigiri', 'creme-de-chocolate', 'salada-grega', 'tacos-de-feijao', 'creme-de-ricota-com-morangos', 'yakisoba-de-legumes', 'guacamole', 'crepes-com-morangos'];
const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 864e5) % ORDER.length;
/** Primeira tela com prato: escurece o 3D ao sair e informa o avanço da rolagem. */
export function useHero() {
  const ref = useRef<HTMLElement>(null), cine = useCinema();
  useEffect(() => { const el = ref.current; if (!el || !cine) return; const f = () => stage.progress(Math.min(1, Math.max(0, scrollY / (el.offsetHeight * 0.9)))); f(); addEventListener('scroll', f, { passive: true }); const io = new IntersectionObserver(([e]) => stage.active(e.isIntersecting)); io.observe(el); return () => { removeEventListener('scroll', f); io.disconnect(); stage.progress(0); stage.active(true); }; }, [cine]);
  return ref;
}
export function Home() {
  const [k, setK] = useState(today), r = recipe(ORDER[k])!, [lift, setLift] = useState(false), cine = useStage({ kind: 'dish', id: r.id, ambience: r.ambience, layout: 'hero' }, r.ambience), hero = useHero();
  const { lastCook, cook, history, cooked } = useApp(), last = lastCook ? recipe(lastCook) : null, c = last && cook[last.id], seen = history.map((h) => recipe(h.id)!).filter((x) => x.id !== last?.id).slice(0, 4);
  useStageEvent('dish:lift', setLift);
  const next = (by: number) => { setLift(false); setK((k + by + ORDER.length) % ORDER.length); };
  return <main className="home"><section className="hero" ref={hero} data-stage>
    <div className="hero-text"><p className="eyebrow">{countryName(r)}</p><Kinetic text={r.name} /><p className="tagline">{r.tagline}</p><Meta r={r} /><div className="actions"><a className="btn solid big" href={`#receita-${r.id}`}>Ver receita</a>{cine ? <a className="btn ghost big" href={`#montagem-${r.id}`}><Icon name="camadas" />Montar<span className="wide-only">&nbsp;o prato</span></a> : <a className="btn ghost big" href={`#cozinha-${r.id}`}><Icon name="chef" />Cozinhar</a>}<Fav r={r} /></div></div>
    {!cine && <Photo r={r} eager className="hero-photo" />}
    <div className="hero-foot"><div className="pager"><button type="button" className="icon-btn" aria-label="Prato anterior" data-sfx="girar" onClick={() => next(-1)}><Icon name="esquerda" /></button><span aria-hidden="true">{String(k + 1).padStart(2, '0')}<i />{ORDER.length}</span><button type="button" className="icon-btn" aria-label="Próximo prato" data-sfx="girar" onClick={() => next(1)}><Icon name="direita" /></button></div>
      {cine && <button type="button" className="btn text" aria-pressed={lift} onClick={() => stage.command({ do: 'lift' })}><Icon name="camadas" />{lift ? 'Juntar' : 'Separar'}<span className="wide-only">&nbsp;ingredientes</span></button>}</div>
  </section><div className="sheet">
    {last && c && !c.finished && <section className="resume"><Photo r={last} /><div><p className="eyebrow">Continue de onde parou</p><h2>{last.name}</h2><p>Etapa {c.step + 1} de {last.steps.length}: {last.steps[c.step].title}</p><div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={last.steps.length} aria-valuenow={c.done.length} aria-label="Etapas concluídas"><i style={{ width: `${(c.done.length / last.steps.length) * 100}%` }} /></div><a className="btn solid" href={`#cozinha-${last.id}`}>Continuar</a></div></section>}
    <section className="paths" aria-label="Caminhos">{([['#geladeira', 'O que tem na geladeira?', 'Marque o que você tem e veja o que dá para preparar, o que falta e o que pode ser trocado.', 'salada-caprese'], ['#explorar', 'Gire a mesa', 'Trinta pratos em uma plataforma que muda de luz, cor e som a cada escolha.', 'creme-de-chocolate'], ['#viagem', 'Seis países, cinco receitas cada', COUNTRIES.map((x) => x.name).join(', ') + '.', 'onigiri'], ['#planejamento', 'A semana resolvida', 'Distribua as refeições e receba a lista de compras já somada.', 'arroz-feijao-vinagrete']] as const).map(([href, t, d, id]) => <a key={href} href={href}><Photo r={recipe(id)!} decorative /><span><h2>{t}</h2><p>{d}</p></span><Icon name="direita" size={28} /></a>)}</section>
    {seen.length > 0 && <section className="block"><header><h2>Vistas há pouco</h2><button type="button" className="btn text" onClick={() => act.clearHistory()}>Limpar histórico</button></header>{seen.map((x) => <RecipeRow key={x.id} r={x} />)}</section>}
    <Quick cooked={cooked.length} />
  </div></main>;
}
function Quick({ cooked }: { cooked: number }) {
  const list: Recipe[] = RECIPES.filter((r) => r.prep + r.cook + r.rest <= 15).slice(0, 5);
  return <section className="block"><header><h2>Prontas em até 15 minutos</h2><a className="btn text" href="#catalogo">Ver as {RECIPES.length} receitas</a></header>{list.map((x) => <RecipeRow key={x.id} r={x} />)}{cooked > 0 && <p className="note">Você já concluiu {cooked} {cooked === 1 ? 'preparo' : 'preparos'} neste aparelho.</p>}</section>;
}
