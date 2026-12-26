import { useEffect, useRef, useState } from 'react';
import { audio } from './audio/audio';
import { narration } from './audio/narration';
import { SOLO, trackFor, wireSounds } from './audio/wire';
import { Menu, SoundPanel, TabBar, TimerDock, Toasts, TopBar } from './components/Shell';
import { Assembly } from './components/screens/Assembly';
import { Catalog, Explore } from './components/screens/Explore';
import { Fridge } from './components/screens/Fridge';
import { Home } from './components/screens/Home';
import { Intro } from './components/screens/Intro';
import { Kitchen } from './components/screens/Kitchen';
import { Favorites, Planner, Shopping } from './components/screens/Lists';
import { RecipePage } from './components/screens/RecipePage';
import { Settings } from './components/screens/Settings';
import { Voyage } from './components/screens/Voyage';
import { Empty } from './components/ui';
import { AMBIENCES } from './data/ambiences';
import { useRoute, type Route } from './hooks/router';
import { useCalm, useStage, useTimerEngine } from './hooks/system';
import { recipe } from './recipes';
import { stage } from './scenes/stage';
import { useApp } from './store/store';

const TITLES: Partial<Record<Route['name'], string>> = { explorar: 'Explorar receitas', catalogo: 'Todas as receitas', geladeira: 'Minha geladeira', viagem: 'Viagem gastronômica', favoritos: 'Favoritos', planejamento: 'Planejamento semanal', compras: 'Lista de compras', configuracoes: 'Configurações' };
function Lost() { useStage(null, 'dourado'); return <main className="page"><Empty icon="buscar" title="Página não encontrada" text="O endereço não corresponde a nenhuma receita ou seção."><a className="btn solid" href="#inicio">Ir para o início</a></Empty></main>; }
function Screen({ r }: { r: Route }) {
  switch (r.name) {
    case 'inicio': return <Home />; case 'explorar': return <Explore />; case 'catalogo': return <main><Catalog /></main>; case 'geladeira': return <Fridge />; case 'viagem': return <Voyage id={r.country} />; case 'favoritos': return <main><Favorites /></main>; case 'planejamento': return <main><Planner /></main>; case 'compras': return <main><Shopping /></main>; case 'configuracoes': return <main><Settings /></main>;
    case 'receita': return <RecipePage key={r.id} id={r.id} />; case 'montagem': return <Assembly key={r.id} id={r.id} />; case 'cozinha': return <Kitchen key={r.id} id={r.id} />; default: return <Lost />;
  }
}
export function App() {
  const route = useRoute(), prefs = useApp((s) => s.prefs), amb = useApp((s) => s.ambience), calm = useCalm(), canvas = useRef<HTMLCanvasElement>(null), [intro, setIntro] = useState(() => route.name === 'inicio' && !prefs.skipIntro && prefs.mode === 'cinema'), first = useRef(true);
  useTimerEngine(); useEffect(wireSounds, []);
  useEffect(() => { if (canvas.current) stage.attach(canvas.current); }, []);
  useEffect(() => stage.configure({ theme: prefs.theme, quality: prefs.quality, calm }), [prefs.theme, prefs.quality, calm]);
  // Preferência de som guardada: só vale a partir do primeiro gesto desta visita.
  useEffect(() => { audio.volumes(prefs.vol); narration.volume = prefs.vol.muted ? 0 : prefs.vol.voice; narration.rate = prefs.voiceRate; }, [prefs.vol, prefs.voiceRate]);
  useEffect(() => { audio.enabled = prefs.sound; if (!prefs.sound || intro) return; const go = () => { if (useApp.getState().prefs.sound) void audio.unlock(true); }; addEventListener('pointerup', go, { once: true }); addEventListener('keydown', go, { once: true }); return () => { removeEventListener('pointerup', go); removeEventListener('keydown', go); }; }, [prefs.sound, intro]);
  useEffect(() => { audio.play(intro ? null : trackFor(route)); }, [route, intro]);
  useEffect(() => { audio.solo(SOLO[amb]); }, [amb]);
  const pal = AMBIENCES[amb][prefs.theme];
  useEffect(() => {
    const e = document.documentElement, s = e.style; s.setProperty('--bg0', pal.bg0); s.setProperty('--bg1', pal.bg1); s.setProperty('--ink', pal.ink); s.setProperty('--accent', pal.accent); s.setProperty('color-scheme', prefs.theme); s.fontSize = `${prefs.textScale * 100}%`;
    e.dataset.theme = prefs.theme; e.dataset.mode = prefs.mode; e.classList.toggle('contrast', prefs.highContrast); e.classList.toggle('calm', calm); e.classList.toggle('opaque', prefs.reduceTransparency); document.querySelector('meta[name="theme-color"]')?.setAttribute('content', pal.bg0);
  }, [pal, prefs, calm]);
  useEffect(() => {
    const name = 'id' in route ? recipe(route.id)!.name : TITLES[route.name]; document.title = name ? `${name} | FLAVORA` : 'FLAVORA'; if (first.current) { first.current = false; return; }
    // Leitores de tela seguem para o título da nova página.
    if (route.name !== 'cozinha') requestAnimationFrame(() => document.querySelector<HTMLElement>('main h1[tabindex]')?.focus({ preventScroll: true }));
  }, [route]);
  const chrome = !intro && route.name !== 'cozinha';
  return <><canvas ref={canvas} className="stage" aria-hidden="true" />{chrome && <a className="skip-link" href="#conteudo" onClick={(e) => { e.preventDefault(); const m = document.querySelector<HTMLElement>('main'); if (m) { m.tabIndex = -1; m.focus(); } }}>Pular para o conteúdo</a>}
    {intro ? <Intro onDone={() => setIntro(false)} /> : <>{chrome && <TopBar route={route} />}<div className="screen" id="conteudo" key={route.name === 'viagem' ? 'viagem' : JSON.stringify(route)}><Screen r={route} /></div>{chrome && <TabBar route={route} />}</>}
    {!intro && <Menu route={route} />}<SoundPanel />{!intro && <TimerDock route={route} />}<Toasts /></>;
}
