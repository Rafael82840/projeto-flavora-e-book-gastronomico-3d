# Relatório de testes e limitações

Resultados da versão 1.0.0, medidos em 26 de dezembro de 2026 no Chromium, em um computador Linux sem placa de vídeo.

## Resultado

| Conjunto | Resultado |
| --- | --- |
| Testes unitários (`npm test`) | 103 de 103 |
| Ponta a ponta, interface | 35 de 35 |
| Ponta a ponta, cenas 3D | 9 de 9 |
| Página de vendas (`npm run test:vendas`) | 18 de 18 |
| Erros no console durante os testes | nenhum |

## O que cada pedido cobriu

| Pedido | Como foi verificado |
| --- | --- |
| Todos os botões | 174 botões acionados em 11 telas no modo cozinha, cada um com efeito observado. Nas cenas 3D, os controles principais têm casos próprios |
| Navegação e links | 76 páginas percorridas, nenhum link interno quebrado. As 100 citações externas tiveram só o formato conferido |
| Áudio e volumes | Sinal medido na saída: silêncio antes do primeiro toque, música em zero sem afetar o alarme, silenciar tudo |
| Favoritos e preferências | Mantidos após recarregar. Dados corrompidos não impedem a abertura |
| Porções | 1 a 12, com troca de unidade (400 g, 1,2 kg, 2,4 kg) |
| Combinação de ingredientes | Compatibilidade, itens faltantes e substituições, pela lista e pelo toque na cena |
| Temporizadores | Iniciar, pausar, continuar, reiniciar, troca de tela e alarme |
| Responsividade e toque | 320, 390, 820 e 1440 px: nada sobra na largura, alvos de pelo menos 44 px. Pontos do carrossel, da barra de etapas e da montagem são menores, e há botões grandes para a mesma ação |
| Sem internet | Recarregamento com a rede desligada, incluindo imagens. O arquivo único abre do disco |
| Acessibilidade | axe-core, regras WCAG 2.1 A e AA, em 13 telas e nos dois temas, sem violações. Movimento reduzido respeitado |
| Sem WebGL | Ilustrações no lugar das cenas e aviso claro |

## Desempenho

O que não depende de placa de vídeo, medido na versão compilada:

| Cena | Econômico | Equilibrado | Cinematográfico |
| --- | --- | --- | --- |
| Início | 9 desenhos, 0,9 ms | 30 desenhos, 1,4 ms | 47 desenhos, 3,0 ms |
| Carrossel | 24 desenhos, 1,1 ms | 74 desenhos, 4,4 ms | 125 desenhos, 14,0 ms |
| Montagem | 11 desenhos, 0,8 ms | 25 desenhos, 2,1 ms | 37 desenhos, 2,5 ms |
| Geladeira aberta | 105 desenhos, 2,9 ms | 235 desenhos, 6,9 ms | 562 desenhos, 11,4 ms |
| Globo | 34 desenhos, 0,9 ms | 42 desenhos, 1,2 ms | 44 desenhos, 1,2 ms |

"Desenhos" são chamadas por quadro, e o tempo é o de JavaScript por quadro. Para 60 quadros por segundo, tudo precisa caber em 16,7 ms, incluindo o trabalho da placa de vídeo, que **não** está nesta tabela. Fora da área visível, o motor faz zero desenhos.

Carregamento com rede de 1,6 Mbps e processador quatro vezes mais lento: modo cozinha legível em 1,9 s com 228 KB. No modo cinematográfico, texto em 1,8 s e cena 3D em 5,7 s com 520 KB.

Para repetir: `node tools/desempenho.mjs cenas globo` e `node tools/desempenho.mjs carga`.

## Defeitos encontrados e corrigidos nesta etapa

- Pontos do carrossel e teclas Home e End não moviam a mesa em 3D.
- Giros de várias posições podiam parar no meio.
- No carrossel sem 3D, a imagem cobria o botão "Mesa de casa".
- A geladeira fazia de 408 a 1.020 desenhos por quadro. Agora faz de 105 a 562.
- A montagem do prato mais pesado levava 238 ms. Agora leva 37 ms.
- No fim da montagem, louças claras estouravam de brilho. A luz final foi reduzida.
- Peças grandes atravessavam o fundo de tigelas, até 0,20 na salada grega. Agora a forma real é conferida ao assentar (`tools/encaixe.mjs` mede os 30 pratos).
- Em celular com a barra do navegador aberta (390 x 664), o título final cobria o prato. O prato agora sobe para o espaço livre.
- Em quadro isolado ou com armazenamento bloqueado, o aplicativo não abria. Agora abre e avisa que as escolhas valem só até fechar.
- O alarme se movia tanto que dificultava tocar no botão de parar.

## Limitações

**Não verificado**

- Nenhum aparelho físico foi usado. A fluidez no iPhone 14, em Android intermediário e em computadores com placa de vídeo **não foi medida**, então a meta de 60 quadros por segundo não está comprovada. O nível automático reduz a qualidade se a animação perder fluidez.
- Só o Chromium foi testado. Safari e Firefox precisam de conferência, em especial som e tela acesa no iPhone.
- A música foi conferida por medição de volume, distorção e silêncio, e não por audição humana.
- A narração foi testada com uma voz simulada, porque o navegador de teste não tem voz em português.
- Nenhuma receita foi preparada. Veja [Validação prática](VALIDACAO-PRATICA.md).
- As fontes das curiosidades e da conservação vieram de busca, e as páginas não foram abertas uma a uma. Confira antes de publicar.

**Por natureza da tecnologia**

- As imagens dos pratos são renderizações 3D, não fotografias, e os modelos são estilizados.
- A música é sintetizada no aparelho e não substitui gravação com instrumentistas.
- A voz da narração depende do aparelho. Sem voz em português, vale o texto.
- Com o celular bloqueado, o sistema pode suspender o navegador e o alarme pode não tocar na hora. O tempo continua certo quando a tela volta. O modo cozinha pede para manter a tela acesa.
- No iPhone, a chave de silencioso pode calar o som de páginas da web.
- Uso sem internet e instalação na tela inicial exigem HTTPS ou `localhost`. O arquivo único dispensa isso.
- Os dados ficam só no aparelho. Para trocar de celular, use Configurações, Baixar cópia.

**Fora do escopo**

- Nada foi publicado, contratado ou comprado.
- Não há informação nutricional nem alegação de saúde.
- As texturas do globo são de terceiros. Veja o [inventário](INVENTARIO.md).
