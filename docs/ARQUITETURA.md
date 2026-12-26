# Arquitetura

## Visão geral

```
recipes/  dados e regras das receitas        ┐
utils/    porções, combinação, compras, tempo ├─ sem React e sem 3D: testáveis sozinhos
data/     paletas e ambientes                 ┘
store/    estado e gravação no aparelho
components/  telas e controles (React)
hooks/    rota, sistema, temporizadores
audio/    instrumentos, trilhas, efeitos, narração
scenes/   motor e cenas 3D  ── models/  geometrias ── shaders/  GLSL ── animations/  queda e pouso
styles/   CSS          assets/  imagens, logotipo          tests/  tools/
```

A interface nunca importa Three.js. Ela descreve o que quer ver com `stage.show(...)`, em `scenes/stage.ts`, e o motor é baixado só quando há uma cena para mostrar. Por isso o modo cozinha abre sem carregar nada de 3D.

## Decisões

| Decisão | Motivo |
| --- | --- |
| Vite, em vez de Next.js | Não há servidor nem conteúdo dinâmico. O resultado é estático e abre até do disco |
| Three.js direto, sem React Three Fiber nem Drei | Um único canvas persistente entre telas, com controle do laço, da qualidade e da memória |
| Animação própria, sem GSAP nem Framer Motion | A montagem precisa ser função exata da rolagem, para frente e para trás. Molas e curvas ocupam poucas linhas, e o restante é CSS |
| Som sintetizado, sem arquivos | Trilhas originais, sem licença de terceiros e sem download. São 12 músicas e 27 efeitos em código |
| `localStorage`, em vez de IndexedDB | O estado tem poucos KB e a leitura imediata evita piscar na abertura |
| Rotas por `#` | Funcionam em qualquer hospedagem e em arquivo local |

## Motor 3D

- `scenes/engine.ts` mantém um renderizador, troca de cena com transição, suspende o laço quando a área sai da tela ou a aba é escondida e mede a fluidez.
- `scenes/quality.ts` define os níveis Econômico, Equilibrado e Cinematográfico. No automático, o nível inicial depende do aparelho e cai sozinho se a animação perder fluidez.
- `scenes/post.ts` e `shaders/post.ts` cuidam de brilho, profundidade de campo, desfoque de movimento, vinheta e granulação.
- `models/dishes.ts` descreve cada prato em camadas. A mesma descrição serve ao início, ao carrossel, à montagem, ao globo e às ilustrações.
- `animations/settle.ts` simula a queda uma vez e grava a trajetória. A rolagem só escolhe o instante, por isso a montagem é reversível.
- `models/batch.ts` junta os itens parados da geladeira em uma malha por material.
- `models/height.ts` calcula onde cada peça pousa.

## Áudio

O contexto de áudio só nasce depois de um gesto da pessoa. `audio/player.ts` agenda notas com antecedência, faz a passagem entre trilhas e abaixa a música durante a narração. Música, efeitos, narração e alarmes têm volumes próprios. O alarme é agendado no relógio do áudio e toca mesmo com a música em zero.

## Temporizadores

Guardam o horário de término, e não uma contagem. Trocar de tela, bloquear o celular ou recarregar não altera o tempo. A lógica está em `utils/timer.ts`.

## Combinação com a geladeira

`utils/match.ts` compara o que a pessoa tem com os ingredientes obrigatórios de cada receita. Ingrediente presente vale 1, substituto adequado vale parte e opcional não penaliza. O resultado separa o que dá para fazer agora, o que dá com troca e o que pede poucos itens.

## Sem internet

Na compilação, `vite.config.ts` gera `sw.js` com a lista exata de arquivos. Depois do primeiro carregamento completo, tudo abre sem rede. Uma versão nova só assume quando está inteira no aparelho.

## Tarefas comuns

- **Receita nova:** inclua em `recipes/<país>.ts`, desenhe o prato em `models/dishes.ts` e gere a imagem com `tools/fotos`. Os testes unitários acusam campo faltando, medida incoerente ou alergênico não declarado.
- **Ingrediente novo:** `recipes/ingredients.ts` e o modelo em `models/pantry.ts`.
- **Cor ou ambiente:** `data/ambiences.ts` muda interface, luz e partículas juntas.
- **Trilha:** `audio/tracks.ts`. `node tools/som.mjs <id>` mede volume e distorção.
- **Inventário e lista de validação:** `node tools/documentos.mjs`.
