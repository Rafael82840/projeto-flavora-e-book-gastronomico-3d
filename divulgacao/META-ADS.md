# FLAVORA no Meta Ads: tudo pronto para colar

**Status: rascunho. Nada foi criado, ativado ou pago.** A conta de anúncios foi lida em 28/12/2026 pelo Adspirer Social Ads: conectada, sem campanhas, sem Página do Facebook ligada e sem pixel. Sem Página, a Meta não aceita nenhum anúncio. Os campos estão na ordem do Gerenciador de Anúncios.

## Antes de ativar

- [ ] Página de vendas e livro em um endereço público (pacote pronto: `npm run site`; falta enviar para a hospedagem)
- [ ] Endereço do livro na área de membros da Kiwify, para quem compra pelo celular
- [ ] Nome, CPF ou CNPJ e contato de quem vende no rodapé da página
- [ ] Repositório do GitHub privado (hoje qualquer pessoa baixa o livro de graça)
- [ ] Página do Facebook ligada à conta de anúncios, e o Adspirer reconectado com a Página marcada
- [ ] Pixel da Meta no produto da Kiwify e evento de teste recebido
- [ ] Uma compra de teste, com acesso ao livro no celular
- [ ] Vídeo ou carrossel já publicado no perfil
- [x] Vídeo em 9:16 e 4:5 e carrossel de nove telas, dentro das margens seguras
- [x] Mesmo nome, preço e imagem na página, no checkout e nos criativos
- [x] Todos os botões da página levam ao checkout, com a origem do anúncio

## Campanha

| Campo | Valor |
|---|---|
| Nome | FLAVORA_TRAFEGO_2027-01-07 |
| Objetivo | Tráfego |
| Categoria especial | Nenhuma |
| Orçamento | Total do conjunto: **R$ 43,00** |
| Cobrança estimada com impostos | R$ 48,22 (43,00 × 1,1215) |
| Início | Quinta, 07/01/2027, 8h |
| Fim | Domingo, 10/01/2027, 22h |

Com pixel testado na página, otimize para "Visualizações da página de destino". Sem pixel na página, use "Cliques no link". O objetivo Vendas fica para depois das primeiras compras registradas.

## Conjunto de anúncios

| Campo | Valor |
|---|---|
| Nome | BR_25-55_AMPLO |
| Local | Brasil |
| Idade | 25 a 55 |
| Gênero | Todos |
| Interesses | Nenhum. Com esta verba, dividir o público atrapalha |
| Posicionamentos | Advantage+ |

## Anúncios (2)

**FLAVORA_SOBROUTOMATE_VIDEO_V1**
Arquivos: `video-anuncio-9x16.mp4` (Reels e Stories) e `video-anuncio-4x5.mp4` (Feed)

**FLAVORA_SOBROUTOMATE_CARROSSEL_V1**
Arquivos: pasta `carrossel-anuncio`, 9 cartões em 4:5

| Campo | Texto |
|---|---|
| Texto principal | Sobrou tomate na sua geladeira? Ele vira jantar antes de estragar. A FLAVORA é um livro com 30 receitas em 3D: você marca o que tem e ela mostra o que dá para fazer. R$ 27,90, pagamento único. |
| Título | Sobrou tomate? 6 pratos para hoje |
| Descrição | 30 receitas em 3D, R$ 27,90 |
| Botão | Saiba mais |
| URL do site | [CONFIRMAR: endereço público da página de vendas] |
| Parâmetros do vídeo | `utm_source=meta&utm_medium=pago&utm_campaign=flavora_2027-01-07&utm_content=VIDEO_V1` |
| Parâmetros do carrossel | `utm_source=meta&utm_medium=pago&utm_campaign=flavora_2027-01-07&utm_content=CARROSSEL_V1` |

Se a Meta pedir telefone, use o que você informou na conversa. Ele não fica salvo aqui porque o repositório é público. Senha, código e cartão são só com você.

## A conta

- Preço R$ 27,90, menos a taxa da Kiwify (8,99% + R$ 2,49): sobram cerca de **R$ 22,90 por venda**.
- Gasto de R$ 48,22: são precisas **3 vendas** para empatar.
- Nenhuma venda é garantida. A primeira semana serve para descobrir qual peça traz visita mais barata.

## Regras da semana

1. De quinta a domingo, ninguém mexe em público, texto ou verba.
2. Pausar antes só se a página cair, o checkout falhar ou a Meta reprovar a peça.
3. No domingo, comparar as duas peças por CTR, custo por visita e vendas com a origem `utm_content`.
4. Fica a melhor. Uma mudança por semana.
