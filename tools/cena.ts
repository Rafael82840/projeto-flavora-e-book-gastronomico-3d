/** Ferramenta de desenvolvimento: uma cena sozinha, controlada pelo endereço. */
import { stage, type ViewSpec } from '../src/scenes/stage';
import { recipe, RECIPES } from '../src/recipes';
const q = new URLSearchParams(location.search), kind = q.get('k') ?? 'dish', id = q.get('id') ?? 'acai-com-frutas', r = recipe(id)!;
stage.attach(document.querySelector('canvas')!);
stage.configure({ theme: (q.get('t') as 'dark') ?? 'dark', quality: (q.get('q') as 'auto') ?? 'cinematografico', calm: q.has('calm') });
const ids = RECIPES.map((x) => x.id);
const spec = ({
  intro: { kind: 'intro' }, dish: { kind: 'dish', id, ambience: r.ambience, layout: q.get('l') ?? 'hero' },
  carousel: { kind: 'carousel', ids, ambiences: RECIPES.map((x) => x.ambience), index: ids.indexOf(id) },
  assembly: { kind: 'assembly', id, ambience: r.ambience }, fridge: { kind: 'fridge', picked: [] }, globe: { kind: 'globe', country: q.get('c') },
} as Record<string, ViewSpec>)[kind];
(window as any).stage = stage;
stage.on('failed', (e) => console.error(e));
stage.on('stats', (s) => { (window as any).report = s; });
stage.on('ready', () => { stage.progress(Number(q.get('p') ?? 0)); setTimeout(() => { (window as any).done = true; }, Number(q.get('w') ?? 1500)); });
for (const e of ['intro:beat', 'fridge:state', 'fridge:pick', 'globe:select', 'carousel:index', 'assembly:stages'] as const) stage.on(e, (v) => { ((window as any).log ??= []).push([e, v]); });
stage.show(spec);
for (const [k, v] of q.entries()) if (k === 'cmd') { const [c, x] = v.split(':'); stage.command((c === 'go' ? { do: 'go', to: Number(x) } : { do: c }) as never); }
if (q.has('pick')) setTimeout(() => stage.show({ kind: 'fridge', picked: q.get('pick')!.split(',') as never }), 2500);
