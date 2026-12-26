/** Acabamentos físicos compartilhados. Poucos materiais, muitos alimentos: menos trocas na GPU. */
import * as THREE from 'three';
import * as T from './textures';

export type Material = THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial;
let simple = false;
const cache = new Map<string, Material>();

/** No nível econômico, sem verniz nem brilho aveludado. Precisa ser chamado antes de montar as cenas. */
export function setSimpleMaterials(on: boolean) { simple = on; }

export function make(key: string, p: THREE.MeshPhysicalMaterialParameters): Material {
  let m = cache.get(key);
  if (!m) {
    if (simple && !p.transparent) {
      const { clearcoat, clearcoatRoughness, sheen, sheenColor, sheenRoughness, transmission, thickness, ior, iridescence, ...std } = p;
      m = new THREE.MeshStandardMaterial({ ...std, roughness: Math.max(0.15, (std.roughness ?? 0.5) * (clearcoat ? 0.8 : 1)) });
    } else m = new THREE.MeshPhysicalMaterial(p);
    m.name = key;
    cache.set(key, m);
  }
  return m;
}

const V = { vertexColors: true, color: 0xffffff } as const;
export const M = {
  /** Superfícies molhadas: frutas cortadas, tomate, molho. */
  wet: () => make('wet', { ...V, roughness: 0.32, clearcoat: 0.85, clearcoatRoughness: 0.14 }),
  /** Cascas lisas e enceradas. */
  skin: () => make('skin', { ...V, roughness: 0.4, clearcoat: 0.55, clearcoatRoughness: 0.22 }),
  soft: () => make('soft', { ...V, roughness: 0.62 }),
  dry: () => make('dry', { ...V, roughness: 0.92 }),
  gloss: () => make('gloss', { ...V, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05 }),
  cream: () => make('cream', { ...V, roughness: 0.44, clearcoat: 0.3, clearcoatRoughness: 0.35, sheen: 0.4, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xffffff) }),
  grainy: (key: string, colors: string[], cells = 32, repeat = 2) => make(`grainy-${key}`, {
    map: T.mottled(key, colors, cells, 3, repeat, 1.5), normalMap: T.normalFrom('grain', 32, 6, repeat, 9), roughness: 0.86,
  }),
  cut: (key: string, map: THREE.Texture, roughness = 0.34, coat = 0.8) => make(`cut-${key}`, { map, roughness, clearcoat: coat, clearcoatRoughness: 0.16 }),
  leaf: (key: string, map: THREE.Texture) => make(`leaf-${key}`, { map, roughness: 0.46, side: THREE.DoubleSide, clearcoat: 0.35, clearcoatRoughness: 0.3 }),
  baked: (key: string, map: THREE.Texture) => make(`baked-${key}`, { map, roughness: 0.82, side: THREE.DoubleSide, normalMap: T.normalFrom('crumb', 16, 5, 2, 4) }),
  /** Folhas e lâminas finas coloridas por vértice. */
  leafVertex: () => make('leafVertex', { ...V, roughness: 0.5, side: THREE.DoubleSide }),
  sheet: (key: string, roughness: number) => make(`sheet-${key}`, { ...V, roughness, side: THREE.DoubleSide, clearcoat: 0.3, clearcoatRoughness: 0.3 }),
  drop: () => make('drop', { color: 0xffffff, roughness: 0.02, transparent: true, opacity: 0.32, clearcoat: 1, clearcoatRoughness: 0.02 }),
  // Louças e objetos
  porcelain: () => make('porcelain', { color: 0xf6f1e8, roughness: 0.22, clearcoat: 0.8, clearcoatRoughness: 0.08 }),
  stoneware: (key: string, colors: string[]) => make(`stoneware-${key}`, {
    map: T.mottled(`sw-${key}`, colors, 64, 17, 3, 1.6), roughness: 0.52, clearcoat: 0.35, clearcoatRoughness: 0.3, normalMap: T.normalFrom('glaze', 8, 1.6, 2, 6),
  }),
  terracotta: () => make('terracotta', { map: T.mottled('terra', ['#a5512c', '#c26a3c', '#b45c33'], 16, 8, 2), roughness: 0.88, normalMap: T.normalFrom('glaze', 8, 2, 3, 6) }),
  basalt: () => make('basalt', { map: T.mottled('basalt', ['#2a2826', '#4c4844', '#35322f'], 64, 9, 3, 2), roughness: 0.96, normalMap: T.normalFrom('basalt', 32, 11, 3, 12) }),
  slate: () => make('slate', { map: T.mottled('slate', ['#17181a', '#26282b', '#1d1f21'], 8, 14, 1), roughness: 0.62, normalMap: T.normalFrom('slate', 8, 4, 1, 15) }),
  wood: () => make('wood', { map: T.wood(), roughness: 0.58, clearcoat: 0.15, clearcoatRoughness: 0.5 }),
  darkWood: () => make('darkWood', { map: T.wood('dark', '#6b4326', '#2f1b10'), roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.4 }),
  gold: () => make('gold', { color: 0xe3b566, metalness: 1, roughness: 0.24 }),
  steel: () => make('steel', { color: 0xd6d8d9, metalness: 1, roughness: 0.28 }),
  glass: () => make('glass', { color: 0xffffff, roughness: 0.03, transparent: true, opacity: 0.2, clearcoat: 1, clearcoatRoughness: 0.02, side: THREE.DoubleSide, depthWrite: false }),
  honey: () => make('honey', { color: 0xe08a12, roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.86 }),
  oil: () => make('oil', { color: 0xc9b01e, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.55 }),
  syrup: () => make('syrup', { color: 0xb0122a, roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.85 }),
};
