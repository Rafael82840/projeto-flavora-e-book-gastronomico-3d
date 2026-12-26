import type { AmbienceId, CountryId, Source } from './types';

export interface Country {
  id: CountryId;
  name: string;
  /** Latitude e longitude do marcador no globo. */
  lat: number; lon: number;
  ambience: AmbienceId;
  intro: string;
  facts: { text: string; source: Source }[];
}

export const COUNTRIES: Country[] = [
  {
    id: 'brasil', name: 'Brasil', lat: -12, lon: -51, ambience: 'tropical',
    intro: 'Mandioca, milho e feijão na base; frutas de sol e um café da manhã que muda a cada região.',
    facts: [
      { text: 'No Pará, o açaí é parte da refeição: vai à mesa sem açúcar, com farinha e peixe frito.', source: { label: 'Diário do Pará', url: 'https://diariodopara.com.br/dr-responde/acai-farinha-e-peixe-a-combinacao-paraense-e-tao-nutritiva-quanto-o-prato-feito/' } },
      { text: 'Antes do arroz, o par mais comum do feijão era a farinha, segundo Câmara Cascudo.', source: { label: 'Embrapa', url: 'https://www.infoteca.cnptia.embrapa.br/infoteca/bitstream/doc/658154/1/cap23-2009-fundamentos.pdf' } },
    ],
  },
  {
    id: 'italia', name: 'Itália', lat: 42.5, lon: 12.5, ambience: 'massas',
    intro: 'Poucos ingredientes, tratados com precisão. Cada região defende a sua forma de fazer.',
    facts: [
      { text: 'Em dezembro de 2025, a cozinha italiana entrou na lista do patrimônio cultural imaterial da Unesco.', source: { label: 'Al Jazeera', url: 'https://www.aljazeera.com/news/2025/12/11/a-gesture-of-love-italys-cuisine-joins-unescos-cultural-heritage-list' } },
      { text: 'Penne é o plural de penna, pena de escrever: a ponta cortada em diagonal lembra o bico.', source: { label: 'Merriam-Webster', url: 'https://www.merriam-webster.com/dictionary/Penne' } },
    ],
  },
  {
    id: 'mexico', name: 'México', lat: 21, lon: -101, ambience: 'mexico',
    intro: 'Milho em mil formas, pimenta como tempero e não como desafio, limão no fim de tudo.',
    facts: [
      { text: 'A nixtamalização, cozimento do milho com cal, está entre as técnicas citadas pela Unesco ao reconhecer a cozinha tradicional mexicana, em 2010.', source: { label: 'Unesco', url: 'https://ich.unesco.org/RL/00400' } },
      { text: 'Na milpa, o milho cresce em rotação com outras culturas no mesmo campo.', source: { label: 'Unesco', url: 'https://ich.unesco.org/RL/00400' } },
    ],
  },
  {
    id: 'japao', name: 'Japão', lat: 36.5, lon: 138, ambience: 'japao',
    intro: 'Corte, tempo e estação. O arroz organiza a mesa e cada tempero tem uma função clara.',
    facts: [
      { text: 'Washoku, a cultura alimentar tradicional japonesa, é patrimônio imaterial da Unesco desde 2013.', source: { label: 'Unesco', url: 'https://ich.unesco.org/en/RL/00869' } },
      { text: 'A inscrição destaca as celebrações de Ano-Novo, com bolos de arroz e pratos de significado simbólico.', source: { label: 'Unesco', url: 'https://ich.unesco.org/en/RL/00869' } },
    ],
  },
  {
    id: 'grecia', name: 'Grécia', lat: 38.5, lon: 23, ambience: 'mediterraneo',
    intro: 'Azeite, orégano e iogurte sob luz forte. Uma cozinha de mesa posta para dividir.',
    facts: [
      { text: 'A dieta mediterrânea é patrimônio imaterial da Unesco, com a Grécia entre os países da candidatura.', source: { label: 'Unesco', url: 'https://en.unesco.org/silkroad/silk-road-themes/intangible-cultural-heritage/mediterranean-diet' } },
      { text: 'A salada grega tradicional não leva alface.', source: { label: 'America’s Test Kitchen', url: 'https://www.americastestkitchen.com/articles/2453-real-greek-salad' } },
    ],
  },
  {
    id: 'franca', name: 'França', lat: 46.6, lon: 2.4, ambience: 'morango',
    intro: 'Manteiga, técnica e bistrô. Preparos curtos que dependem do ponto exato.',
    facts: [
      { text: 'O que a Unesco reconheceu em 2010 foi a refeição gastronômica dos franceses: o costume de celebrar à mesa, não um prato.', source: { label: 'Unesco', url: 'https://ich.unesco.org/RL/gastronomic-meal-of-the-french-00437' } },
      { text: 'O chocolate de Bayonne aparece no primeiro mapa gastronômico da França, de 1809.', source: { label: 'Belambra, Bayonne', url: 'https://www.belambra.fr/guides/destinations/anglet/bayonne-capitale-chocolat' } },
    ],
  },
];

export const country = (id: CountryId) => COUNTRIES.find((c) => c.id === id)!;
