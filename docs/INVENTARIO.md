# Inventário de recursos

Gerado por `node tools/documentos.mjs` a partir dos arquivos e dados do projeto.

## Visuais criados para a FLAVORA

| Recurso | Quantidade | Onde | Como foi feito |
| --- | --- | --- | --- |
| Logotipo e símbolo | 1 | `src/assets/logo.ts` | Vetores próprios, com contornos partindo da Bodoni Moda (OFL). Gerador em `tools/logo` |
| Ícones da interface | 1 conjunto | `src/components/icons.tsx` | SVG desenhado à mão |
| Ícones do aplicativo | 5 | `public/` | Gerados do símbolo por `tools/icones.mjs` |
| Pratos 3D em camadas | 30 | `src/models/dishes.ts` | Geometria procedural, montada peça por peça |
| Ingredientes 3D da geladeira | 89 | `src/models/pantry.ts` | Geometria e rótulos procedurais |
| Texturas de alimentos e materiais | todas | `src/models/textures.ts` | Ruído e desenho em tela, sem arquivos |
| Ilustrações dos pratos | 30 em 2 tamanhos | `src/assets/fotos` (736 KB) | Os mesmos modelos 3D renderizados no Blender Cycles. São renderizações, não fotografias |
| Capa da página de vendas | 2 formatos | `vendas/img/capa-*.webp` | Nove e oito pratos em uma mesa, no Blender Cycles (`tools/fotos/mesa.py`) |
| Vídeo da página de vendas | 2 formatos | `vendas/img/montagem*` | Gravação quadro a quadro do próprio aplicativo (`tools/gravar.mjs`), sem som |

## Visuais de terceiros

| Recurso | Origem | Licença |
| --- | --- | --- |
| `globo/dia.webp` (168 KB) | `earth-blue-marble.jpg`, do pacote three-globe 2.45.7. O nome indica a imagem Blue Marble da NASA | MIT (pacote) |
| `globo/noite.webp` (13 KB) | `earth-night.jpg`, do mesmo pacote | MIT (pacote) |
| `globo/dados.webp` (98 KB) | Relevo, água e nuvens do mesmo pacote, combinados em um arquivo | MIT (pacote) |
| Fonte Bodoni Moda | Fontsource 6.0.0 | SIL OFL 1.1 |
| Fonte Instrument Sans | Fontsource 6.0.0 | SIL OFL 1.1 |

O pacote three-globe não documenta a autoria original de cada imagem. Se o projeto for vendido, vale confirmar esse ponto ou trocar as três texturas. Os textos das licenças aparecem no aplicativo em Configurações, Créditos.

## Trilhas originais

Composição, harmonia e arranjo escritos para este projeto em `src/audio/tracks.ts`. O som é sintetizado no aparelho, sem arquivos de áudio nem amostras.

| Trilha | Uso | Descrição | Andamento |
| --- | --- | --- | --- |
| Mesa posta | inicio | Bossa suave com violão, baixo, vassourinha e piano elétrico. | 128 bpm |
| Luz fria | geladeira | Ambiente delicado com celesta, harpa e colchão harmônico. | 70 bpm |
| Roda de sabores | carrossel | Groove leve; o instrumento solista muda conforme o prato em destaque. | 106 bpm |
| Fogo baixo | cozinha | Violão dedilhado e baixo macio, discreto para acompanhar o preparo. | 82 bpm |
| Rota do sal | viagem | Cordas amplas, harpa e tambores graves para explorar o globo. | 78 bpm |
| Quintal | brasil | Inspirada no choro e no samba: cavaquinho, violão de baixarias e pandeiro. | 88 bpm |
| Terrazza | italia | Inspirada nas serenatas do sul da Itália: bandolim em trêmulo e compasso 6/8. | 176 bpm |
| Patio de papel | mexico | Inspirada no son e no huapango: marimba, violão rasgueado e troca entre 3/4 e 6/8. | 200 bpm |
| Jardim de pedra | japao | Inspirada na música para koto: escala in-sen, silêncio e sopro. | 62 bpm |
| Ilha branca | grecia | Inspirada no kalamatianós: bouzouki e compasso 7/8 dividido em 3+2+2. | 224 bpm |
| Rua molhada | franca | Inspirada na valsa musette: sanfona, violão e contrabaixo. | 164 bpm |
| Bom apetite | final | Pequena celebração ao concluir uma receita. | 116 bpm |

A trilha do carrossel tem 5 camadas de solista, uma por ambiente: morango, massas, japao, tropical, chocolate.

## Efeitos sonoros

27 efeitos sintetizados em `src/audio/sfx.ts`, com variação de volume e afinação a cada uso.

| Efeito | Quando toca |
| --- | --- |
| passar | passar o mouse |
| tocar | botões |
| alternar | chaves e abas |
| menuAbrir | abrir menu |
| menuFechar | fechar menu |
| pagina | trocar de página |
| girar | girar mesa e globo |
| dente | cada prato que passa |
| selecionar | marcar ingrediente |
| remover | desmarcar |
| favoritar | favoritar |
| etapa | concluir etapa |
| portaAbrir | abrir geladeira |
| portaFechar | fechar geladeira |
| pegar | ingrediente sai da prateleira |
| pousar | ingrediente toca o balcão |
| granulado | montagem: grãos |
| creme | montagem: cremes |
| leve | montagem: peças leves |
| folha | montagem: folhas |
| grave | montagem: peças pesadas |
| liquido | montagem: caldas |
| crocante | montagem: crocantes |
| ar | abertura |
| nota | abertura |
| impacto | abertura, chegada do logotipo |
| alarme | temporizador |

## Bibliotecas no aplicativo

React, React DOM e Scheduler, Zustand e Three.js, todas MIT.
