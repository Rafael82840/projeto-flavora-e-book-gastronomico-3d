/** Moldura: barra superior, abas do celular, menu, painel de som, temporizadores e avisos. */
import { useEffect, useRef, useState } from 'react';
import { audio } from '../audio/audio';
import { useNow, webgl } from '../hooks/system';
import type { Route } from '../hooks/router';
import { act, useApp } from '../store/store';
import { clock, remaining, type Timer } from '../utils/timer';
import { Icon, type IconName } from './icons';
import { Slider, Switch, Wordmark } from './ui';

const LINKS: { href: string; name: string; short: string; icon: IconName; on: Route['name'][] }[] = [
  { href: '#inicio', name: 'Início', short: 'Início', icon: 'inicio', on: ['inicio'] }, { href: '#explorar', name: 'Explorar receitas', short: 'Explorar', icon: 'explorar', on: ['explorar', 'catalogo'] }, { href: '#geladeira', name: 'Minha geladeira', short: 'Geladeira', icon: 'geladeira', on: ['geladeira'] }, { href: '#viagem', name: 'Viagem gastronômica', short: 'Viagem', icon: 'viagem', on: ['viagem'] },
  { href: '#favoritos', name: 'Favoritos', short: 'Favoritos', icon: 'coracao', on: ['favoritos'] }, { href: '#planejamento', name: 'Planejamento semanal', short: 'Semana', icon: 'agenda', on: ['planejamento'] }, { href: '#compras', name: 'Lista de compras', short: 'Compras', icon: 'compras', on: ['compras'] }, { href: '#configuracoes', name: 'Configurações', short: 'Ajustes', icon: 'ajustes', on: ['configuracoes'] },
];
export async function toggleSound() {
  const { prefs } = useApp.getState(), on = !(prefs.sound && !prefs.vol.muted);
  act.pref({ sound: on, vol: { ...prefs.vol, muted: false } });
  if (on) { await audio.unlock(true); audio.sfx('alternar'); } else audio.enabled = false, audio.volumes({ ...prefs.vol, music: 0 });
}
export function setMode(mode: 'cinema' | 'cozinha') { act.pref({ mode }); act.toast(mode === 'cinema' ? 'Modo cinematográfico: cenas em 3D' : 'Modo cozinha: visual leve, sem 3D'); }

export function TopBar({ route }: { route: Route }) {
  const { prefs, menu, panel } = useApp(), sound = prefs.sound && !prefs.vol.muted, cinema = prefs.mode === 'cinema', [low, setLow] = useState(false);
  useEffect(() => { const f = () => setLow(scrollY > 60); f(); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f); }, []);
  return <header className={`topbar ${(low && route.name !== 'montagem') || route.name === 'geladeira' ? 'low' : ''}`}><a href="#inicio" className="brand" aria-label="FLAVORA, ir para o início"><Wordmark /></a>
    <nav aria-label="Principal" className="topnav">{LINKS.slice(0, 4).map((l) => <a key={l.href} href={l.href} aria-current={l.on.includes(route.name) ? 'page' : undefined}>{l.name}</a>)}</nav>
    <div className="topside">
      {webgl && <button type="button" className="icon-btn" data-sfx="alternar" onClick={() => setMode(cinema ? 'cozinha' : 'cinema')} aria-label={cinema ? 'Mudar para o modo cozinha' : 'Mudar para o modo cinematográfico'} title={cinema ? 'Modo cozinha' : 'Modo cinematográfico'}><Icon name={cinema ? 'chef' : 'cinema'} /></button>}
      <button type="button" className="icon-btn" onClick={() => act.panel(!panel)} aria-expanded={panel} aria-controls="painel-som" aria-label={`Som e tema. Som ${sound ? 'ligado' : 'desligado'}`} title="Som e tema"><Icon name={sound ? 'som' : 'mudo'} /></button>
      <button type="button" className="icon-btn menu-btn" data-sfx="none" onClick={() => act.menu(!menu)} aria-expanded={menu} aria-controls="menu" aria-label="Menu"><Icon name="menu" /></button>
    </div></header>;
}
export function TabBar({ route }: { route: Route }) {
  const menu = useApp((s) => s.menu);
  return <nav className="tabbar" aria-label="Atalhos">{LINKS.slice(0, 4).map((l) => <a key={l.href} href={l.href} aria-current={l.on.includes(route.name) ? 'page' : undefined}><Icon name={l.icon} /><span>{l.short}</span></a>)}<button type="button" data-sfx="none" onClick={() => act.menu(!menu)} aria-expanded={menu} aria-controls="menu"><Icon name="menu" /><span>Menu</span></button></nav>;
}
export function Menu({ route }: { route: Route }) {
  const open = useApp((s) => s.menu), ref = useRef<HTMLDialogElement>(null), fav = useApp((s) => s.favorites.length), plan = useApp((s) => s.plan.length);
  useEffect(() => { const d = ref.current; if (!d) return; if (open && !d.open) { d.showModal(); audio.sfx('menuAbrir'); } if (!open && d.open) { d.close(); audio.sfx('menuFechar'); } }, [open]);
  useEffect(() => { act.menu(false); }, [route]);
  return <dialog id="menu" ref={ref} className="menu" aria-label="Menu" onClose={() => act.menu(false)} onClick={(e) => { if (e.target === ref.current) act.menu(false); }}>
    <div className="menu-in"><div className="menu-top"><Wordmark /><button type="button" className="icon-btn" data-sfx="none" aria-label="Fechar menu" onClick={() => act.menu(false)}><Icon name="fechar" /></button></div>
      <nav aria-label="Menu completo"><ol>{LINKS.map((l, i) => <li key={l.href} style={{ '--i': i } as React.CSSProperties}><a href={l.href} onClick={() => act.menu(false)} aria-current={l.on.includes(route.name) ? 'page' : undefined}><Icon name={l.icon} size={26} /><span>{l.name}</span>{l.icon === 'coracao' && fav > 0 && <small>{fav}</small>}{l.icon === 'agenda' && plan > 0 && <small>{plan}</small>}</a></li>)}</ol></nav>
      <p className="menu-foot">Descubra o sabor do que você tem.</p></div></dialog>;
}
/** Volumes independentes e tema, sempre a um toque de distância. */
export function Mixer() {
  const { sound, vol } = useApp((s) => s.prefs); const v = act.volume, ensure = () => { if (!sound) act.pref({ sound: true }); void audio.unlock(true); };
  return <div className="mixer"><Switch on={sound && !vol.muted} onChange={() => void toggleSound()} label="Som ligado" hint="Silencia música, efeitos, narração e alarmes" />
    <Slider icon="musica" label="Música" value={vol.music} onChange={(x) => { ensure(); v({ music: x }); }} /><Slider icon="tocar" label="Efeitos" value={vol.fx} onChange={(x) => { ensure(); v({ fx: x }); audio.sfx('selecionar', { gap: 0.15 }); }} />
    <Slider icon="voz" label="Narração" value={vol.voice} onChange={(x) => v({ voice: x })} /><Slider icon="tempo" label="Alarmes" value={vol.alarm} onChange={(x) => { ensure(); v({ alarm: x }); }} />
    <button type="button" className="btn text" data-sfx="none" onClick={() => { void audio.unlock(false).then(() => audio.previewAlarm()); }}>Ouvir o alarme</button></div>;
}
export function SoundPanel() {
  const { panel, prefs } = useApp(), ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!panel) return; const f = (e: PointerEvent) => { if (!(e.target as Element).closest('.sound-panel, [aria-controls="painel-som"]')) act.panel(false); }, k = (e: KeyboardEvent) => { if (e.key === 'Escape') { act.panel(false); document.querySelector<HTMLElement>('[aria-controls="painel-som"]')?.focus(); } }; document.addEventListener('pointerdown', f); document.addEventListener('keydown', k); ref.current?.querySelector<HTMLElement>('button, input')?.focus({ preventScroll: true }); return () => { document.removeEventListener('pointerdown', f); document.removeEventListener('keydown', k); }; }, [panel]);
  if (!panel) return null;
  return <div id="painel-som" ref={ref} className="sound-panel glass" role="region" aria-label="Som e tema" data-solid><Mixer /><div className="panel-row"><button type="button" className="btn ghost" data-sfx="alternar" onClick={() => act.pref({ theme: prefs.theme === 'dark' ? 'light' : 'dark' })}><Icon name={prefs.theme === 'dark' ? 'sol' : 'lua'} />{prefs.theme === 'dark' ? 'Tema claro' : 'Tema escuro'}</button><a className="btn text" href="#configuracoes" onClick={() => act.panel(false)}>Mais ajustes</a></div></div>;
}
export function TimerControls({ t, now, big = false }: { t: Timer; now: number; big?: boolean }) {
  const left = remaining(t, now), done = t.state === 'concluido', run = t.state === 'correndo';
  const start = () => { void audio.unlock(false); act.startTimer(t.id); if ('Notification' in window && Notification.permission === 'default' && t.duration >= 60000) void Notification.requestPermission().catch(() => undefined); };
  return <div className={`timer ${big ? 'big' : ''} ${t.state}`} style={{ '--p': 1 - left / t.duration } as React.CSSProperties}><div className="timer-info"><strong>{t.label}</strong>{!big && <small>{t.recipeName}</small>}</div><output className="timer-clock" role="timer" aria-label={`${t.label}: ${clock(left)}`}>{clock(left)}</output>
    <div className="timer-btns">{done ? <><button type="button" className="btn solid" onClick={() => act.ackTimer(t.id)} disabled={t.acknowledged}>{t.acknowledged ? 'Concluído' : 'Parar alarme'}</button><button type="button" className="icon-btn" aria-label="Mais 1 minuto" title="Mais 1 minuto" onClick={() => act.plusTimer(t.id, 60000)}><Icon name="mais" /></button></>
      : run ? <button type="button" className="icon-btn solid" aria-label={`Pausar ${t.label}`} onClick={() => act.pauseTimer(t.id)}><Icon name="pausar" /></button> : <button type="button" className="icon-btn solid" aria-label={`${t.state === 'pausado' ? 'Continuar' : 'Iniciar'} ${t.label}`} onClick={start}><Icon name="tocar" fill /></button>}
      <button type="button" className="icon-btn" aria-label={`Reiniciar ${t.label}`} title="Reiniciar" onClick={() => act.resetTimer(t.id)}><Icon name="reiniciar" /></button><button type="button" className="icon-btn" aria-label={`Remover ${t.label}`} title="Remover" onClick={() => act.dropTimer(t.id)}><Icon name="fechar" /></button></div></div>;
}
/** Temporizadores ativos seguem visíveis em qualquer tela. */
export function TimerDock({ route }: { route: Route }) {
  const all = useApp((s) => s.timers), live = all.filter((t) => t.state === 'correndo' || t.state === 'pausado' || (t.state === 'concluido' && !t.acknowledged)), now = useNow(live.some((t) => t.state === 'correndo')), [open, setOpen] = useState(false), ring = live.find((t) => t.state === 'concluido');
  if (!live.length || (route.name === 'cozinha' && !ring)) return null;
  const next = ring ?? [...live].sort((a, b) => remaining(a, now) - remaining(b, now))[0];
  return <aside className={`dock glass ${ring ? 'ringing' : ''}`} aria-label="Temporizadores" data-solid>{open && live.length > 0 && <div className="dock-list">{live.map((t) => <TimerControls key={t.id} t={t} now={now} />)}<a className="btn text" href={`#cozinha-${next.recipeId}`}>Voltar ao preparo</a></div>}
    <div className="dock-bar"><button type="button" className="dock-main" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="tempo" /><b>{ring ? 'Tempo concluído' : clock(remaining(next, now))}</b><span>{next.label}{live.length > 1 ? ` e mais ${live.length - 1}` : ''}</span></button>{ring && <button type="button" className="btn solid" onClick={() => act.ackTimer(ring.id)}>Parar alarme</button>}</div></aside>;
}
export function Toasts() { const list = useApp((s) => s.toasts); return <div className="toasts" role="status" aria-live="polite">{list.map((t) => <div key={t.key} className="toast glass"><span>{t.text}</span>{t.action && <button type="button" onClick={() => { t.action!.run(); act.dismiss(t.key); }}>{t.action.label}</button>}</div>)}</div>; }
