/** Roteiro dos vídeos da semana: cenas, quadros (24 por segundo; 16 por batida a 90 bpm) e textos. A imagem e o som leem daqui.
 * Fundo de cada cena: seq (prato em 3D: pasta e quadro inicial), mosaico (fotos do livro), tel (tela do livro no celular), voto, posto ou mesa (final). */
export const FPS = 24, BPM = 90;
const FIM = { n: 80, fim: 1 };
/** Cortes de uma batida com o gancho parado por cima. */
const cortes = (seqs, textos) => seqs.map(([seq, de], i) => ({ n: 16, seq, de, gancho: textos[Math.min(textos.length - 1, Math.floor((i * textos.length) / seqs.length))], novo: i > 0 && i === Math.ceil(seqs.length / 2) && textos.length > 1 }));
const prato = (seq, de, t, tempo, k, n = 40, nome) => ({ n, seq, de, prato: [k, t, tempo, nome] });
export const VIDEOS = {
  venda: { trilha: 'brasil', cenas: [
    ...cortes([['caprese', 5], ['tacos', 14], ['espaguete', 6], ['pico', 6]], [['Por R$ 27,90,', 'o que você leva?']]),
    { n: 48, mosaico: 'todos', textos: [{ de: 0, t: ['30 receitas', 'de 6 países'] }] },
    { n: 56, tel: 'gel', de: 0, textos: [{ de: 0, t: ['A geladeira que', 'sugere o\u2009 jantar'] }] },
    { n: 56, tel: 'coz', de: 24, textos: [{ de: 0, t: ['Passo a passo', 'com temporizador'] }] },
    { n: 48, tel: 'com', de: 30, textos: [{ de: 0, t: ['Lista de compras', 'do que faltou'] }] },
    { n: 40, seq: 'bruschetta', de: 0, textos: [{ de: 0, t: ['Uma compra,', 'sem mensalidade'] }] },
    FIM,
  ] },
  paises: { trilha: 'viagem', cenas: [
    { n: 56, mosaico: 'mesmo', textos: [{ de: 0, t: ['Você come sempre', 'a mesma coisa?'], sub: '6 países, 30 pratos', gancho: 1 }] },
    { n: 40, mosaico: 'todos', textos: [{ de: 0, t: ['6 países,', '30 pratos'] }] },
    { n: 44, tel: 'via', de: 34, textos: [{ de: 0, t: ['Gire o globo', 'e escolha'] }] },
    prato('acai-v', 0, 'Brasil', '10 min', '1 de 6', 40, 'Açaí com frutas'), prato('caprese', 0, 'Itália', '30 min', '2 de 6', 40, 'Salada caprese'), prato('guacamole-v', 0, 'México', '15 min', '3 de 6', 40, 'Guacamole'),
    prato('tamagoyaki-v', 0, 'Japão', '20 min', '4 de 6', 40, 'Tamagoyaki'), prato('grega', 58, 'Grécia', '15 min', '5 de 6', 40, 'Salada grega'), prato('omelete-v', 0, 'França', '6 min', '6 de 6', 40, 'Omelete'),
    FIM,
  ] },
  rapido: { trilha: 'mexico', cenas: [
    ...cortes([['guacamole-v', 6], ['omelete-v', 6], ['quesadilla-v', 4], ['tapioca-v', 4]], [['Chegou tarde?', '5 pratos rápidos']]),
    prato('omelete-v', 0, 'Omelete francesa', '6 min', '1 de 5'), prato('tapioca-v', 0, 'Tapioca|com queijo', '15 min', '2 de 5'), prato('guacamole-v', 0, 'Guacamole', '15 min', '3 de 5'), prato('grega', 58, 'Salada grega', '15 min', '4 de 5'), prato('quesadilla-v', 0, 'Quesadilla', '20 min', '5 de 5'),
    FIM,
  ] },
  confianca: { trilha: 'geladeira', cenas: [{ n: 224, posto: 1 }, FIM] },
  conversa: { trilha: 'grecia', cenas: [{ n: 176, voto: 1 }, FIM] },
  // Capas em vídeo, com som, dos dois carrosséis (4:5).
  'capa-tomate': { trilha: 'brasil', f: '45', cenas: [{ n: 104, seq: 'grega', de: 0, textos: [{ de: 0, t: ['Sobrou tomate?', '6 pratos para hoje'], gancho: 1 }] }] },
  'capa-rapido': { trilha: 'mexico', f: '45', cenas: [...cortes([['guacamole-v', 6], ['omelete-v', 6], ['quesadilla-v', 4], ['tapioca-v', 4]], [['Chegou tarde?', '5 pratos rápidos']]), { n: 40, seq: 'guacamole-v', de: 0, gancho: ['Chegou tarde?', '5 pratos rápidos'] }] },
};
for (const v of Object.values(VIDEOS)) { let q = 0; v.cenas = v.cenas.map((c) => { const x = { ...c, ini: q }; q += c.n; return x; }); v.total = q; v.f ??= '916'; }
/** Post de confiança: para quem o livro não serve. Post de conversa: qual dos três você faria. */
export const NAO = [['Você quer foto real de comida', 'As imagens são ilustrações em 3D.', -20], ['Você conta calorias', 'O livro não traz esse número.', 56], ['Você só faz receita já testada', 'As nossas ainda não foram testadas.', 108]], SIM = 160;
export const VOTO = [['acai-com-frutas', 'Açaí|com frutas', '10 min', '#4c1d5c', 0], ['espaguete-ao-pomodoro', 'Espaguete|ao pomodoro', '40 min', '#7c2d12', 5], ['yakisoba-de-legumes', 'Yakisoba|de legumes', '35 min', '#14323c', 10]], PEDE = 104;
