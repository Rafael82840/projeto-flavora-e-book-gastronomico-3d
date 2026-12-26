/** Catálogo de ingredientes. Fonte única para receitas, geladeira e lista de compras. */
import type { AllergenId } from './types';

export type PantryCategory =
  | 'frutas' | 'verduras' | 'legumes' | 'laticinios' | 'graos'
  | 'massas' | 'proteinas' | 'temperos' | 'outros';

export const PANTRY_CATEGORIES: { id: PantryCategory; name: string }[] = [
  { id: 'frutas', name: 'Frutas' },
  { id: 'verduras', name: 'Verduras' },
  { id: 'legumes', name: 'Legumes' },
  { id: 'laticinios', name: 'Laticínios' },
  { id: 'graos', name: 'Grãos' },
  { id: 'massas', name: 'Massas' },
  { id: 'proteinas', name: 'Proteínas' },
  { id: 'temperos', name: 'Temperos' },
  { id: 'outros', name: 'Outros ingredientes' },
];

export interface IngredientDef {
  name: string;
  /** Plural usado quando a unidade é "un". */
  plural?: string;
  cat: PantryCategory;
  allergens?: AllergenId[];
  /** Peso médio de uma unidade, em gramas. Serve só para mostrar o equivalente aproximado. */
  each?: number;
  /** Itens básicos que quase toda cozinha tem. O usuário pode desligar essa suposição. */
  staple?: boolean;
  /** Termos extras para a busca. */
  alias?: string;
}

const def = <T extends Record<string, IngredientDef>>(t: T) => t;

export const INGREDIENTS = def({
  // Frutas
  morango: { name: 'morango', plural: 'morangos', cat: 'frutas', each: 15 },
  banana: { name: 'banana', plural: 'bananas', cat: 'frutas', each: 100 },
  abacate: { name: 'abacate', plural: 'abacates', cat: 'frutas', each: 200, alias: 'avocado' },
  limao: { name: 'limão-taiti', plural: 'limões-taiti', cat: 'frutas', each: 60, alias: 'limao verde lima' },
  'limao-siciliano': { name: 'limão-siciliano', plural: 'limões-sicilianos', cat: 'frutas', each: 100, alias: 'limao amarelo' },
  acai: { name: 'polpa de açaí congelada', cat: 'frutas', alias: 'acai' },
  // Verduras
  manjericao: { name: 'manjericão fresco', cat: 'verduras' },
  coentro: { name: 'coentro fresco', cat: 'verduras' },
  salsinha: { name: 'salsinha', cat: 'verduras', alias: 'salsa cheiro verde' },
  hortela: { name: 'hortelã', cat: 'verduras', alias: 'menta' },
  cebolinha: { name: 'cebolinha', cat: 'verduras', alias: 'ciboulette cheiro verde' },
  endro: { name: 'endro fresco', cat: 'verduras', alias: 'dill aneto' },
  repolho: { name: 'repolho', cat: 'verduras' },
  brocolis: { name: 'brócolis', cat: 'verduras' },
  // Legumes
  tomate: { name: 'tomate maduro', plural: 'tomates maduros', cat: 'legumes', each: 125 },
  'tomate-cereja': { name: 'tomate-cereja', plural: 'tomates-cereja', cat: 'legumes', each: 12 },
  cebola: { name: 'cebola', plural: 'cebolas', cat: 'legumes', each: 120 },
  'cebola-roxa': { name: 'cebola roxa', plural: 'cebolas roxas', cat: 'legumes', each: 120 },
  alho: { name: 'alho', cat: 'legumes' },
  pepino: { name: 'pepino', plural: 'pepinos', cat: 'legumes', each: 200 },
  cenoura: { name: 'cenoura', plural: 'cenouras', cat: 'legumes', each: 120 },
  'pimentao-verde': { name: 'pimentão verde', plural: 'pimentões verdes', cat: 'legumes', each: 150 },
  'pimentao-vermelho': { name: 'pimentão vermelho', plural: 'pimentões vermelhos', cat: 'legumes', each: 150 },
  milho: { name: 'espiga de milho-verde', plural: 'espigas de milho-verde', cat: 'legumes', each: 220 },
  jalapeno: { name: 'pimenta jalapeño', plural: 'pimentas jalapeño', cat: 'legumes', each: 15, alias: 'pimenta dedo de moca' },
  cogumelo: { name: 'cogumelo-paris', plural: 'cogumelos-paris', cat: 'legumes', each: 18, alias: 'champignon' },
  gengibre: { name: 'gengibre fresco ralado', cat: 'legumes' },
  // Laticínios
  leite: { name: 'leite integral', cat: 'laticinios', allergens: ['leite'] },
  manteiga: { name: 'manteiga', cat: 'laticinios', allergens: ['leite'] },
  'creme-leite': { name: 'creme de leite fresco', cat: 'laticinios', allergens: ['leite'], alias: 'nata' },
  'creme-azedo': { name: 'creme azedo', cat: 'laticinios', allergens: ['leite'], alias: 'sour cream' },
  'queijo-coalho': { name: 'queijo coalho', cat: 'laticinios', allergens: ['leite'] },
  mucarela: { name: 'muçarela', cat: 'laticinios', allergens: ['leite'], alias: 'mussarela mozarela' },
  bufala: { name: 'muçarela de búfala', cat: 'laticinios', allergens: ['leite'], alias: 'mussarela' },
  parmesao: { name: 'parmesão', cat: 'laticinios', allergens: ['leite'], alias: 'queijo ralado' },
  ricota: { name: 'ricota fresca', cat: 'laticinios', allergens: ['leite'] },
  feta: { name: 'queijo feta', cat: 'laticinios', allergens: ['leite'] },
  iogurte: { name: 'iogurte grego natural', cat: 'laticinios', allergens: ['leite'] },
  // Grãos, sementes e farinhas
  arroz: { name: 'arroz branco', cat: 'graos' },
  'arroz-japones': { name: 'arroz japonês', cat: 'graos', alias: 'arroz de sushi grao curto' },
  'feijao-carioca': { name: 'feijão-carioca cru', cat: 'graos', alias: 'feijao' },
  'feijao-preto': { name: 'feijão-preto cozido e escorrido', cat: 'graos', alias: 'feijao' },
  'grao-de-bico': { name: 'grão-de-bico cozido e escorrido', cat: 'graos' },
  flocao: { name: 'flocão de milho', cat: 'graos', alias: 'farinha de milho flocada cuscuz' },
  'goma-tapioca': { name: 'goma de tapioca hidratada', cat: 'graos', alias: 'mandioca polvilho' },
  farinha: { name: 'farinha de trigo', cat: 'graos', allergens: ['gluten'] },
  amido: { name: 'amido de milho', cat: 'graos', alias: 'maisena' },
  granola: { name: 'granola', cat: 'graos', allergens: ['gluten', 'nozes'] },
  gergelim: { name: 'gergelim torrado', cat: 'graos', allergens: ['gergelim'] },
  nozes: { name: 'nozes', cat: 'graos', allergens: ['nozes'] },
  pinoli: { name: 'pinoli', cat: 'graos', allergens: ['nozes'], alias: 'pinhao' },
  // Massas e pães
  espaguete: { name: 'espaguete', cat: 'massas', allergens: ['gluten'] },
  penne: { name: 'penne', cat: 'massas', allergens: ['gluten'] },
  'macarrao-yakisoba': { name: 'macarrão para yakisoba', cat: 'massas', allergens: ['gluten', 'ovo'], alias: 'lamen chukamen' },
  'pao-rustico': { name: 'pão rústico', cat: 'massas', allergens: ['gluten'], alias: 'pao italiano campagne' },
  pita: { name: 'pão pita', plural: 'pães pita', cat: 'massas', allergens: ['gluten'], each: 70, alias: 'pao sirio' },
  'tortilha-milho': { name: 'tortilha de milho', plural: 'tortilhas de milho', cat: 'massas', each: 25 },
  'tortilha-trigo': { name: 'tortilha de trigo', plural: 'tortilhas de trigo', cat: 'massas', allergens: ['gluten'], each: 45 },
  // Proteínas
  ovo: { name: 'ovo', plural: 'ovos', cat: 'proteinas', allergens: ['ovo'], each: 50 },
  tofu: { name: 'tofu firme', cat: 'proteinas', allergens: ['soja'] },
  frango: { name: 'peito de frango', cat: 'proteinas' },
  // Temperos
  sal: { name: 'sal', cat: 'temperos', staple: true },
  pimenta: { name: 'pimenta-do-reino', cat: 'temperos', staple: true },
  azeite: { name: 'azeite de oliva extravirgem', cat: 'temperos', staple: true },
  oleo: { name: 'óleo vegetal', cat: 'temperos', staple: true },
  oregano: { name: 'orégano seco', cat: 'temperos' },
  cominho: { name: 'cominho em pó', cat: 'temperos' },
  paprica: { name: 'páprica defumada', cat: 'temperos' },
  chili: { name: 'pimenta chili em pó', cat: 'temperos' },
  louro: { name: 'louro', cat: 'temperos' },
  tomilho: { name: 'tomilho fresco', cat: 'temperos' },
  canela: { name: 'canela em pó', cat: 'temperos' },
  baunilha: { name: 'extrato de baunilha', cat: 'temperos' },
  shoyu: { name: 'shoyu', cat: 'temperos', allergens: ['soja', 'gluten'], alias: 'molho de soja' },
  vinagre: { name: 'vinagre de vinho branco', cat: 'temperos' },
  'vinagre-arroz': { name: 'vinagre de arroz', cat: 'temperos' },
  mirin: { name: 'mirin', cat: 'temperos', alias: 'saque culinario' },
  dashi: { name: 'caldo dashi', cat: 'temperos', allergens: ['peixe'] },
  mostarda: { name: 'mostarda de Dijon', cat: 'temperos', allergens: ['mostarda'] },
  'oleo-gergelim': { name: 'óleo de gergelim torrado', cat: 'temperos', allergens: ['gergelim'] },
  // Outros
  acucar: { name: 'açúcar', cat: 'outros', staple: true },
  mel: { name: 'mel', cat: 'outros' },
  chocolate: { name: 'chocolate 70% cacau', cat: 'outros', allergens: ['leite', 'soja'] },
  azeitona: { name: 'azeitona kalamata', plural: 'azeitonas kalamata', cat: 'outros', each: 5, alias: 'azeitona preta' },
  maionese: { name: 'maionese', cat: 'outros', allergens: ['ovo'] },
  nori: { name: 'alga nori', cat: 'outros' },
  wakame: { name: 'alga wakame seca', cat: 'outros' },
  umeboshi: { name: 'umeboshi', plural: 'umeboshis', cat: 'outros', each: 10, alias: 'ameixa japonesa em conserva' },
  agua: { name: 'água', cat: 'outros', staple: true },
});

export type IngredientId = keyof typeof INGREDIENTS;
export const INGREDIENT_IDS = Object.keys(INGREDIENTS) as IngredientId[];
export const ingredient = (id: IngredientId): IngredientDef => INGREDIENTS[id];

/** Água não entra na geladeira nem na lista de compras. */
export const PANTRY_IDS = INGREDIENT_IDS.filter((id) => id !== 'agua');
