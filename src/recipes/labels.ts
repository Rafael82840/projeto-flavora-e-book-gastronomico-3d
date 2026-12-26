import type { AllergenId, CategoryId, Difficulty } from './types';

export const ALLERGENS: Record<AllergenId, string> = {
  gluten: 'Glúten (trigo)', leite: 'Leite', ovo: 'Ovo', soja: 'Soja',
  nozes: 'Castanhas e nozes', gergelim: 'Gergelim', peixe: 'Peixe', mostarda: 'Mostarda',
};
export const CATEGORIES: Record<CategoryId, string> = {
  cafe: 'Café da manhã', entrada: 'Entrada', principal: 'Prato principal',
  acompanhamento: 'Acompanhamento', lanche: 'Lanche', sobremesa: 'Sobremesa',
};
export const DIFFICULTIES: Record<Difficulty, string> = {
  facil: 'Fácil', media: 'Média', avancada: 'Avançada',
};
