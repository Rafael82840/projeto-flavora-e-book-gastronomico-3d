/** Paleta de cada ambiência, nas versões escura e clara. Interface, cenas e fotos usam a mesma fonte. */
import type { AmbienceId } from '../recipes/types';

export interface Palette { bg0: string; bg1: string; ink: string; accent: string }
export interface Ambience {
  dark: Palette; light: Palette;
  /** Luz principal, contraluz e intensidade. */
  key: string; rim: string;
  /** Peças que flutuam ao fundo. */
  floaters: string[];
  /** Partícula fina e seu comportamento. */
  dust: { color: string; motion: 'cai' | 'sobe' | 'flutua'; };
  /** Personalidade da transição. */
  motion: { ease: 'suave' | 'preciso' | 'elastico' | 'cremoso'; spin: number };
}

export const AMBIENCES: Record<AmbienceId, Ambience> = {
  dourado: {
    dark: { bg0: '#0d0b09', bg1: '#3a2c18', ink: '#fff8ed', accent: '#ebc782' },
    light: { bg0: '#fff8ed', bg1: '#f0d9ac', ink: '#1b1610', accent: '#7d5010' },
    key: '#fff0d6', rim: '#ebc782', floaters: ['manjericao', 'tomate-cereja', 'limao-siciliano', 'pinoli', 'morango'],
    dust: { color: '#ebc782', motion: 'flutua' }, motion: { ease: 'suave', spin: 1 },
  },
  morango: {
    dark: { bg0: '#25050c', bg1: '#8c1530', ink: '#fff4f0', accent: '#ffa3a8' },
    light: { bg0: '#fbe3e1', bg1: '#f0a9ae', ink: '#38060f', accent: '#ac1936' },
    key: '#ffe9e4', rim: '#ff8fa3', floaters: ['morango', 'gota', 'hortela', 'morango', 'gota', 'petala'],
    dust: { color: '#ffc2c8', motion: 'cai' }, motion: { ease: 'suave', spin: 1.1 },
  },
  massas: {
    dark: { bg0: '#260e07', bg1: '#91401f', ink: '#fff4e6', accent: '#ffb98c' },
    light: { bg0: '#f8e4d1', bg1: '#e8a67b', ink: '#38160a', accent: '#97340f' },
    key: '#ffe0b8', rim: '#ff9a5c', floaters: ['manjericao', 'tomate-cereja', 'parmesao', 'manjericao', 'penne', 'tomate-inteiro'],
    dust: { color: '#ffd9a8', motion: 'flutua' }, motion: { ease: 'suave', spin: 0.9 },
  },
  japao: {
    dark: { bg0: '#0a0b0d', bg1: '#262a32', ink: '#f6f1e8', accent: '#f0808c' },
    light: { bg0: '#eeeae3', bg1: '#c9c1b5', ink: '#15161a', accent: '#a3142f' },
    key: '#eef2ff', rim: '#d02c40', floaters: ['petala', 'cebolinha', 'petala', 'pepino-fino', 'gergelim'],
    dust: { color: '#ffffff', motion: 'cai' }, motion: { ease: 'preciso', spin: 0.5 },
  },
  tropical: {
    dark: { bg0: '#2e1b02', bg1: '#c98207', ink: '#fffaf0', accent: '#ffe08a' },
    light: { bg0: '#ffefb8', bg1: '#ffc834', ink: '#352100', accent: '#7a4300' },
    key: '#fff3c4', rim: '#ffd23f', floaters: ['folha-tropical', 'limao', 'gota', 'banana', 'gota', 'folha-tropical'],
    dust: { color: '#fff0a8', motion: 'sobe' }, motion: { ease: 'elastico', spin: 1.4 },
  },
  acai: {
    dark: { bg0: '#150516', bg1: '#5c2263', ink: '#fdf2fb', accent: '#f0b6e0' },
    light: { bg0: '#f6e7f4', bg1: '#cf9dce', ink: '#28082a', accent: '#6c1f68' },
    key: '#ffeefa', rim: '#d987d4', floaters: ['banana', 'morango', 'granola', 'folha-tropical', 'gota'],
    dust: { color: '#f3c6ec', motion: 'sobe' }, motion: { ease: 'elastico', spin: 1.2 },
  },
  chocolate: {
    dark: { bg0: '#150a05', bg1: '#54290f', ink: '#fff3e2', accent: '#ebc782' },
    light: { bg0: '#f2e3d3', bg1: '#cda07a', ink: '#28120a', accent: '#6f3511' },
    key: '#ffe3bd', rim: '#ebb45c', floaters: ['chocolate', 'chocolate', 'morango', 'nozes', 'chocolate'],
    dust: { color: '#ebc782', motion: 'cai' }, motion: { ease: 'cremoso', spin: 0.8 },
  },
  horta: {
    dark: { bg0: '#0f160b', bg1: '#465a3b', ink: '#fbf7ea', accent: '#cfdf9a' },
    light: { bg0: '#f1f2e0', bg1: '#b9c793', ink: '#1a2412', accent: '#46583b' },
    key: '#fff6dc', rim: '#b9cf7a', floaters: ['salsinha', 'cenoura-fatia', 'tomilho', 'cogumelo', 'manjericao'],
    dust: { color: '#e6efc0', motion: 'flutua' }, motion: { ease: 'suave', spin: 0.9 },
  },
  mediterraneo: {
    dark: { bg0: '#06182a', bg1: '#1f5f88', ink: '#f4faf9', accent: '#a9dcf0' },
    light: { bg0: '#ecf5f6', bg1: '#a9d2e2', ink: '#0a2334', accent: '#175377' },
    key: '#ffffff', rim: '#8fd0ee', floaters: ['folha-oliveira', 'azeitona', 'limao-siciliano', 'pepino', 'folha-oliveira'],
    dust: { color: '#ffffff', motion: 'flutua' }, motion: { ease: 'suave', spin: 0.9 },
  },
  mexico: {
    dark: { bg0: '#25071d', bg1: '#ab2f58', ink: '#fff5ea', accent: '#ffc067' },
    light: { bg0: '#ffe8d6', bg1: '#ff9d70', ink: '#360b1f', accent: '#97194a' },
    key: '#ffe6c2', rim: '#ff7a3c', floaters: ['limao', 'jalapeno', 'coentro', 'tomate-cereja', 'nacho', 'milho'],
    dust: { color: '#ffd08a', motion: 'sobe' }, motion: { ease: 'elastico', spin: 1.3 },
  },
};
