import { useEffect, useRef, useState } from 'react';
import { audio } from '../../audio/audio';
import { track } from '../../audio/tracks';
import { trackFor } from '../../audio/wire';
import { go } from '../../hooks/router';
import { useStage, useStageEvent } from '../../hooks/system';
import { COUNTRIES, country, recipe, RECIPES, type CountryId } from '../../recipes';
import { stage } from '../../scenes/stage';
import { useApp } from '../../store/store';
import { Icon } from '../icons';
import { Kinetic, Photo, RecipeRow } from '../ui';
import { Links } from './RecipePage';

export function Voyage({ id }: { id: CountryId | null }) {
  const c = id ? country(id) : null, cine = useStage({ kind: 'globe', country: id }, c?.ambience ?? 'mediterraneo'), [hot, setHot] = useState<CountryId | null>(null), box = useRef<HTMLElement>(null), sound = useApp((s) => s.prefs.sound && !s.prefs.vol.muted && s.prefs.vol.music > 0), t = track(trackFor({ name: 'viagem', country: id }));
  useStageEvent('globe:select', (x) => go(`viagem-${x}`)); useStageEvent('globe:hover', setHot);
  useEffect(() => { audio.sfx('girar'); }, [id]);
  const n = id ? COUNTRIES.findIndex((x) => x.id === id) : -1, jump = (by: number) => go(`viagem-${COUNTRIES[(n + by + COUNTRIES.length) % COUNTRIES.length].id}`);
  useEffect(() => {
    const el = box.current; if (!el || !cine) return; const wheel = (e: WheelEvent) => { if (e.ctrlKey || (e.target as Element).closest('.globe-stage')) { if (innerWidth < 900 && !e.ctrlKey) return; e.preventDefault(); stage.command({ do: 'zoom', by: Math.exp(-e.deltaY * 0.0016) }); } };
    el.addEventListener('wheel', wheel, { passive: false }); return () => el.removeEventListener('wheel', wheel);
  }, [cine]);
  const keys = (e: React.KeyboardEvent) => { const m: Record<string, () => void> = { ArrowLeft: () => stage.command({ do: 'turn', x: -0.7, y: 0 }), ArrowRight: () => stage.command({ do: 'turn', x: 0.7, y: 0 }), ArrowUp: () => stage.command({ do: 'turn', x: 0, y: 0.7 }), ArrowDown: () => stage.command({ do: 'turn', x: 0, y: -0.7 }), '+': () => stage.command({ do: 'zoom', by: 1.2 }), '=': () => stage.command({ do: 'zoom', by: 1.2 }), '-': () => stage.command({ do: 'zoom', by: 0.83 }) }; if (m[e.key]) { e.preventDefault(); m[e.key](); } };
  const five = id ? RECIPES.filter((r) => r.country === id) : [];
  return <main className={`voyage ${cine ? 'three' : 'flat'} ${id ? 'in' : ''}`} ref={box}>
    {cine && <section className="globe-stage" data-stage tabIndex={0} role="application" aria-label="Globo. Use as setas para girar, mais e menos para aproximar. Os países também estão na lista ao lado." onKeyDown={keys}>{hot && hot !== id && <p className="fridge-hot" aria-hidden="true">{country(hot).name}</p>}<div className="zoom" data-solid><button type="button" className="icon-btn" aria-label="Aproximar" onClick={() => stage.command({ do: 'zoom', by: 1.3 })}><Icon name="mais" /></button><button type="button" className="icon-btn" aria-label="Afastar" onClick={() => stage.command({ do: 'zoom', by: 0.77 })}><Icon name="menos" /></button></div></section>}
    <div className="voyage-panel" data-solid>{!c ? <><p className="eyebrow">Viagem gastronômica</p><h1 tabIndex={-1}>Para onde vai a sua fome?</h1><p className="lead">{cine ? 'Gire o globo e toque em um marcador, ou escolha na lista.' : 'Escolha um país.'}</p><ol className="countries">{COUNTRIES.map((x) => <li key={x.id}><a href={`#viagem-${x.id}`}><Photo r={recipe(RECIPES.find((r) => r.country === x.id)!.id)!} small decorative /><span><b>{x.name}</b><small>{x.intro}</small></span><Icon name="direita" /></a></li>)}</ol></>
      : <><div className="voyage-nav"><a className="btn text" href="#viagem"><Icon name="viagem" />Todos os países</a><span><button type="button" className="icon-btn" aria-label="País anterior" onClick={() => jump(-1)}><Icon name="esquerda" /></button><button type="button" className="icon-btn" aria-label="Próximo país" onClick={() => jump(1)}><Icon name="direita" /></button></span></div><Kinetic text={c.name} /><p className="lead">{c.intro}</p><p className="now"><Icon name="musica" size={18} /><span>{sound ? 'Tocando' : 'Trilha'}: <b>{t.name}</b>. {t.about}</span></p>
        <section className="five"><h2>Cinco receitas</h2>{five.map((r) => <RecipeRow key={r.id} r={r}>{r.adaptation && <span className="tag">Adaptada</span>}</RecipeRow>)}</section><section className="c-facts"><h2>Para saber</h2>{c.facts.map((f) => <div key={f.text}><p>{f.text}</p><Links list={[f.source]} /></div>)}</section></>}</div></main>;
}
