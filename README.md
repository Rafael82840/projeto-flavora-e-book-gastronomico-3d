# FLAVORA

**Descubra o sabor do que você tem.**

E-book gastronômico interativo com cenas em 3D, trilha original, geladeira que sugere receitas, viagem por seis países e um modo cozinha feito para usar com as mãos ocupadas. São 30 receitas, tudo em português, sem cadastro e sem servidor.

## Abrir sem servidor

`npm run build:single` gera `dist-arquivo/index.html`: o aplicativo inteiro em um arquivo, que abre com dois cliques e funciona sem internet. Os arquivos compilados não ficam no repositório.

Alguns navegadores guardam os dados de arquivos locais de forma mais restrita. Para uso diário, prefira a versão servida abaixo, que também pode ser instalada na tela inicial do celular.

## Rodar a partir do código

Requer Node 22 ou mais novo.

```bash
npm install
npm run dev            # desenvolvimento, em http://localhost:5173
npm run build          # versão para hospedar, em dist/
npm run preview        # serve dist/ em http://localhost:4173
npm run build:single   # arquivo único, em dist-arquivo/index.html
```

Para testar no celular pela mesma rede Wi-Fi: `npx vite preview --host --port 4173` e abra o endereço mostrado. O uso sem internet e a instalação exigem HTTPS ou `localhost`, por regra dos navegadores.

## Página de vendas

`vendas/` é uma página estática pronta para hospedar, com preço de R$ 27,90. Abra `vendas/index.html` no navegador para ver.

- **Venda:** os botões abrem o checkout da Kiwify, definido em `CHECKOUT`, no fim de `vendas/index.html`, e levam junto a origem do anúncio (`utm_*`, `src`, `sck`). Falta preencher `VENDEDOR` com nome, CPF ou CNPJ e contato. Sem `CHECKOUT`, a página mostra um aviso de prévia no lugar de fingir uma compra.
- **Atualizar as receitas da amostra:** `node tools/vendas.mjs` refaz `dados.js`, miniaturas e fontes a partir da base do aplicativo.
- **Testar:** `npm run test:vendas`.
- **Hospedar:** `npm run site` cria `entrega/flavora-site.zip`, com a página na raiz e o livro em uma pasta de nome sorteado, fora dos buscadores. O nome fica em `entrega/pasta-do-livro.txt` e não vai para o Git. A pasta não tem senha: quem receber o endereço abre o livro. Com o endereço definido, rode `node tools/site.mjs https://seu-endereco` para o link compartilhado mostrar imagem. Confira com `npm run test:site`.

O vídeo sai do próprio aplicativo, com `tools/gravar.mjs`, e a imagem da capa, de `tools/fotos/mesa.py`.

## Divulgação

`divulgacao/` guarda a capa do produto, o vídeo, o carrossel, os textos, os campos do Meta Ads e o calendário. Tudo é feito com os modelos 3D e a trilha do próprio livro:

```bash
node tools/fotos/exportar.mjs <base do vite> <glb>                                   # pratos em GLB
python tools/fotos/filme3d.py <glb> <quadros>/final <cena> 0 200 648 1152 14         # cada cena, no Blender (bpy)
node tools/divulgacao/som.mjs <base do vite> <som.wav>                               # música e efeitos
node tools/divulgacao/filme.mjs <quadros> <saída> <916|45> <reels|anuncio> 0 463     # quadros com texto
node tools/divulgacao/carrossel.mjs <fotos> <saída> <reels|anuncio> [telas] [tomate|rapido|posts]   # telas e posts
node tools/divulgacao/telas-celular.mjs <base do app> <quadros>/tel                   # telas reais do livro para o celular
node tools/divulgacao/serie.mjs <quadros> <saída> <vídeo> [conferir]                  # vídeos da semana (roteiro em series.js)
node tools/divulgacao/som.mjs <base do vite> <som.wav> <trilha> <vídeo>               # som de cada vídeo da semana
```

## Publicar

`dist/` contém só arquivos estáticos com caminhos relativos: serve em qualquer hospedagem, inclusive em subpasta. Nada foi publicado durante o desenvolvimento.

## Testar

```bash
npm test               # testes unitários
npm run build && npm run build:single
npm run test:e2e       # ponta a ponta, em navegador real
```

Os testes de ponta a ponta usam o Playwright, que não vem nas dependências: `npm i -D playwright && npx playwright install chromium`. Aceitam filtro e divisão, por exemplo `node tests/e2e/run.mjs geladeira` ou `--parte=1/2`.

## Documentos

- [Arquitetura](docs/ARQUITETURA.md): como as partes conversam e onde mexer.
- [Inventário](docs/INVENTARIO.md): recursos visuais e sonoros, origem e licença.
- [Relatório de testes e limitações](docs/RELATORIO-TESTES.md).
- [Ficha do projeto](docs/FICHA-DO-PROJETO.md): decisões e pendências.
- [Validação prática](docs/VALIDACAO-PRATICA.md): as 30 receitas que ainda precisam ir ao fogão.
