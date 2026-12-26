import { Fragment, useEffect, useId, useRef, type CSSProperties, type ReactNode } from 'react';
import { LETTERS, SPROUT, SYMBOL, WORDMARK_WIDTH } from '../assets/logo';
import { audio } from '../audio/audio';
import { activeMinutes, COUNTRIES, DIFFICULTIES, type Recipe } from '../recipes';
import { act, useApp } from '../store/store';
import { formatMinutes } from '../utils/quantity';
import { Icon, type IconName } from './icons';

const O = LETTERS.find((l) => l.c === 'O')!;
export function Wordmark({ className = '', draw = false }: { className?: string; draw?: boolean }) {
  return <svg className={`wordmark ${draw ? 'draw' : ''} ${className}`} viewBox={`-6 -4 ${WORDMARK_WIDTH + 12} 110`} role="img" aria-label="FLAVORA">
    {LETTERS.map((l, i) => <path key={i} d={l.d} pathLength={1} style={{ '--i': i } as CSSProperties} />)}
    <g className="sprout" transform={`translate(${O.x + O.w / 2} 50)`}>{SPROUT.map((d, i) => <path key={i} d={d} />)}</g>
  </svg>;
}
export function Emblem({ size = 64 }: { size?: number }) {
  return <svg className="emblem" viewBox="0 0 100 100" width={size} height={size} aria-hidden="true"><circle cx="50" cy="50" r="47" fill="none" stroke="var(--gold)" strokeWidth="2" /><circle cx="50" cy="50" r="41.5" fill="none" stroke="var(--gold)" strokeWidth=".7" /><path d={SYMBOL.stem} fill="var(--gold)" /><path d={SYMBOL.leafTop} fill="#8fae6b" /><path d={SYMBOL.leafMid} fill="#8fae6b" /><circle cx={SYMBOL.berry.x} cy={SYMBOL.berry.y} r={SYMBOL.berry.r} fill="#ac1936" /></svg>;
}
/** Título cinético: cada letra entra em seu tempo. Leitores de tela recebem o texto inteiro. */
export function Kinetic({ text, as: As = 'h1', className = '', id }: { text: string; as?: 'h1' | 'h2' | 'p'; className?: string; id?: string }) {
  let n = 0; const size = text.length > 24 ? 'xl' : text.length > 15 ? 'l' : 'm';
  return <As className={`kinetic ${className}`} data-size={size} id={id}><span className="sr">{text}</span><span aria-hidden="true" key={text}>{text.split(' ').map((w, i) => <Fragment key={i}>{i > 0 && ' '}<span className="w">{[...w].map((c, k) => <span key={k} className="c" style={{ '--i': n++ } as CSSProperties}>{c}</span>)}</span></Fragment>)}</span></As>;
}
const photos = import.meta.glob<string>('../assets/fotos/*.webp', { eager: true, query: '?url', import: 'default' });
export const photoUrl = (id: string, small = false) => photos[`../assets/fotos/${id}${small ? '-p' : ''}.webp`] ?? null;
export function Photo({ r, small = false, eager = false, className = '', decorative = false }: { r: Recipe; small?: boolean; eager?: boolean; className?: string; decorative?: boolean }) {
  const src = photoUrl(r.id, small), s = small ? 320 : 960;
  return <span className={`photo ${className}`}>{src && <img src={src} width={s} height={s} alt={decorative ? '' : `Ilustração em 3D de ${r.name}`} loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false} />}</span>;
}
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const countryName = (r: Recipe) => COUNTRIES.find((c) => c.id === r.country)!.name;
export function Meta({ r, servings }: { r: Recipe; servings?: number }) {
  return <ul className="meta">
    <li><Icon name="tempo" /><span><b>{formatMinutes(activeMinutes(r))}</b><small>{r.rest ? `+ ${formatMinutes(r.rest)} de descanso` : 'de preparo'}</small></span></li>
    <li><Icon name="faca" /><span><b>{DIFFICULTIES[r.difficulty]}</b><small>dificuldade</small></span></li>
    <li><Icon name="porcoes" /><span><b>{servings ?? r.servings}</b><small>{(servings ?? r.servings) === 1 ? 'porção' : 'porções'}</small></span></li>
  </ul>;
}
export function Fav({ r, label = false }: { r: Recipe; label?: boolean }) {
  const on = useApp((s) => s.favorites.includes(r.id));
  return <button type="button" data-sfx="none" className={`fav ${label ? 'btn ghost' : 'icon-btn'} ${on ? 'on' : ''}`} aria-pressed={on} aria-label={on ? `Remover ${r.name} dos favoritos` : `Guardar ${r.name} nos favoritos`} onClick={(e) => { e.preventDefault(); const now = act.favorite(r.id); audio.sfx(now ? 'favoritar' : 'remover'); }}><Icon name="coracao" fill={on} />{label && <span>{on ? 'Nos favoritos' : 'Favoritar'}</span>}</button>;
}
export function Stepper({ value, onChange, label, min = 1, max = 12 }: { value: number; onChange: (n: number) => void; label: string; min?: number; max?: number }) {
  return <div className="stepper" role="group" aria-label={label}><button type="button" aria-label="Diminuir" disabled={value <= min} onClick={() => onChange(value - 1)}><Icon name="menos" /></button><output aria-live="polite">{value}<small>{value === 1 ? 'porção' : 'porções'}</small></output><button type="button" aria-label="Aumentar" disabled={value >= max} onClick={() => onChange(value + 1)}><Icon name="mais" /></button></div>;
}
export function Switch({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  const id = useId(); return <div className="switch-row"><span><label htmlFor={id}>{label}</label>{hint && <small id={`${id}h`}>{hint}</small>}</span><button id={id} type="button" role="switch" data-sfx="alternar" aria-checked={on} aria-describedby={hint ? `${id}h` : undefined} className="switch" onClick={() => onChange(!on)}><i /></button></div>;
}
export function Slider({ value, onChange, label, icon, disabled }: { value: number; onChange: (v: number) => void; label: string; icon?: IconName; disabled?: boolean }) {
  const id = useId(); return <div className="slider-row">{icon && <Icon name={icon} />}<label htmlFor={id}>{label}</label><input id={id} type="range" min={0} max={100} step={5} value={Math.round(value * 100)} disabled={disabled} style={{ '--v': `${value * 100}%` } as CSSProperties} onChange={(e) => onChange(Number(e.target.value) / 100)} aria-valuetext={`${Math.round(value * 100)}%`} /><output>{Math.round(value * 100)}</output></div>;
}
export function Seg<T extends string | number>({ value, options, onChange, label }: { value: T; options: { id: T; name: string }[]; onChange: (v: T) => void; label: string }) {
  return <div className="seg" role="group" aria-label={label}>{options.map((o) => <button key={o.id} type="button" data-sfx="alternar" aria-pressed={o.id === value} onClick={() => onChange(o.id)}>{o.name}</button>)}</div>;
}
export function Ring({ percent, size = 52 }: { percent: number; size?: number }) {
  return <span className="ring" style={{ width: size, height: size }} role="img" aria-label={`${percent}% compatível`}><svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="19" /><circle cx="22" cy="22" r="19" pathLength={100} strokeDasharray={`${percent} 100`} /></svg><b aria-hidden="true">{percent}<i>%</i></b></span>;
}
export function Dialog({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId();
  useEffect(() => { const d = ref.current; if (!d) return; if (open && !d.open) { d.showModal(); audio.sfx('menuAbrir'); } if (!open && d.open) { d.close(); audio.sfx('menuFechar'); } }, [open]);
  return <dialog ref={ref} className={`dialog ${wide ? 'wide' : ''}`} aria-labelledby={id} data-solid onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}>{open && <div className="dialog-in"><header><h2 id={id}>{title}</h2><button type="button" className="icon-btn" data-sfx="none" aria-label="Fechar" onClick={onClose}><Icon name="fechar" /></button></header>{children}</div>}</dialog>;
}
/** Linha editorial de receita: foto, nome e dados essenciais. */
export function RecipeRow({ r, children, extra, href }: { r: Recipe; children?: ReactNode; extra?: ReactNode; href?: string }) {
  return <article className="row"><a className="row-main" href={href ?? `#receita-${r.id}`}><Photo r={r} small decorative /><span className="row-text"><span className="row-name">{r.name}</span><span className="row-sub">{countryName(r)}<i />{formatMinutes(activeMinutes(r))}<i />{DIFFICULTIES[r.difficulty]}</span>{children}</span></a><span className="row-side">{extra ?? <Fav r={r} />}</span></article>;
}
export function Empty({ icon, title, text, children }: { icon: IconName; title: string; text: string; children?: ReactNode }) { return <div className="empty"><Icon name={icon} size={40} /><h2>{title}</h2><p>{text}</p>{children}</div>; }
export function Page({ title, eyebrow, lead, actions, children, className = '' }: { title: string; eyebrow?: string; lead?: string; actions?: ReactNode; children: ReactNode; className?: string }) { return <div className={`page ${className}`}><header className="page-head">{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h1 tabIndex={-1}>{title}</h1>{lead && <p className="lead">{lead}</p>}{actions && <div className="actions">{actions}</div>}</header>{children}</div>; }
