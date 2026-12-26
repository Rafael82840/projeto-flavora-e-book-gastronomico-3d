/** Montagem conduzida pela rolagem: descer avança o preparo, subir desfaz. */
import { useEffect, useRef, useState } from 'react';
import { audio } from '../../audio/audio';
import { useCalm, useStage, useStageEvent } from '../../hooks/system';
import { recipe } from '../../recipes';
import { stage } from '../../scenes/stage';
import { Icon } from '../icons';
import { Kinetic, Photo } from '../ui';
import { layerSfx } from '../../audio/wire';

interface S { label: string; from: number; to: number; sound: string }
export function Assembly({ id }: { id: string }) {
  const r = recipe(id)!, cine = useStage({ kind: 'assembly', id, ambience: r.ambience }, r.ambience), calm = useCalm(), [stages, setStages] = useState<S[]>([]), [cur, setCur] = useState(-1), [playing, setPlaying] = useState(false), track = useRef<HTMLDivElement>(null), bar = useRef<HTMLElement>(null), raf = useRef(0);
  useStageEvent('assembly:stages', setStages); useStageEvent('assembly:sound', (s) => audio.sfx(layerSfx(s), { gap: 0.18 }));
  const span = () => Math.max(1, (track.current?.offsetHeight ?? 1) - innerHeight);
  useEffect(() => {
    if (!cine) return; const f = () => { const p = Math.min(1, Math.max(0, scrollY / span())); stage.progress(p); if (bar.current) bar.current.style.transform = `scaleY(${p})`; setCur(p < 0.04 ? -1 : p > 0.9 ? stages.length : stages.reduce((n, s, i) => (p >= s.from ? i : n), 0)); };
    f(); addEventListener('scroll', f, { passive: true }); return () => { removeEventListener('scroll', f); stage.progress(0); };
  }, [cine, stages]);
  const stop = () => { cancelAnimationFrame(raf.current); setPlaying(false); };
  useEffect(() => { const s = () => stop(); addEventListener('wheel', s, { passive: true }); addEventListener('touchstart', s, { passive: true }); return () => { cancelAnimationFrame(raf.current); removeEventListener('wheel', s); removeEventListener('touchstart', s); }; }, []);
  const play = () => { if (playing) { stop(); return; } const end = span(), y0 = scrollY > end * 0.97 ? 0 : scrollY, ms = (1 - y0 / end) * (6000 + stages.length * 2200), t0 = performance.now(); setPlaying(true); const f = (t: number) => { const k = Math.min(1, (t - t0) / ms); scrollTo({ top: y0 + (end - y0) * k, behavior: 'instant' }); if (k < 1) raf.current = requestAnimationFrame(f); else setPlaying(false); }; raf.current = requestAnimationFrame(f); };
  const jump = (s: S) => { stop(); scrollTo({ top: Math.min(1, s.to) * span(), behavior: calm ? 'instant' : 'smooth' }); };
  if (!cine) return <main className="page"><header className="page-head"><p className="eyebrow">Montagem</p><h1 tabIndex={-1}>{r.name}</h1><p className="lead">A montagem animada usa 3D, que está desligado neste modo ou não é suportado por este navegador. Aqui está o resultado e a orientação de apresentação.</p></header><div className="flat-assembly"><Photo r={r} eager /><div><p>{r.plating}</p><a className="btn solid big" href={`#cozinha-${id}`}><Icon name="chef" />Abrir passo a passo</a></div></div></main>;
  const end = stages.length > 0 && cur >= stages.length, s = stages[cur];
  return <main className="assembly" ref={track} style={{ height: `${260 + Math.max(4, stages.length) * 75}vh` }}><h1 className="sr">Montagem: {r.name}</h1><div className="assembly-view" data-stage>
    <div className="assembly-text" aria-live="polite">{cur < 0 ? <><p className="eyebrow">Montagem</p><Kinetic as="h2" text={r.name} /><p className="tagline">Role para montar o prato. Suba para desfazer.</p></> : end ? <><p className="eyebrow">Pronto para servir</p><Kinetic as="h2" text={r.name} /><p className="tagline">{r.plating}</p><div className="actions"><a className="btn solid big" href={`#cozinha-${id}`}><Icon name="chef" />Cozinhar</a><a className="btn ghost big" href={`#receita-${id}`}>Ver receita</a></div></> : <><p className="eyebrow">Camada {cur + 1} de {stages.length}</p><Kinetic as="h2" text={s?.label ?? ''} /></>}</div>
    <ol className="rail" data-solid aria-label="Camadas"><i ref={bar} />{stages.map((x, i) => <li key={i}><button type="button" aria-current={i === cur ? 'step' : undefined} className={i < cur ? 'past' : ''} onClick={() => jump(x)}><i /><span>{x.label}</span></button></li>)}</ol>
    <div className="assembly-foot"><a className="icon-btn big" href={`#receita-${id}`} aria-label="Voltar à receita"><Icon name="esquerda" /></a><button type="button" className="btn ghost big" onClick={play} aria-pressed={playing}><Icon name={playing ? 'pausar' : 'tocar'} fill={!playing} />{playing ? 'Pausar' : end ? 'Ver de novo' : 'Assistir'}</button></div>
  </div></main>;
}
