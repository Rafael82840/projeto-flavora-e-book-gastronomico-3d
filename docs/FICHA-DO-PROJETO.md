# Ficha do projeto

- **Projeto:** FLAVORA, livro de receitas em 3D que abre no navegador. Objetivo: vender o livro por uma página própria.
- **Público:** quem cozinha em casa e quer decidir a partir do que já tem na geladeira.
- **Marca:** slogan "Descubra o sabor do que você tem."; fontes Bodoni Moda e Instrument Sans; cor muda com o prato (paletas em `src/data/ambiences.ts`). Tom direto e honesto, sem promessa de saúde.

## Decisões

| Data | Decisão | Motivo |
| --- | --- | --- |
| 26/12/2026 | Preço de R$ 27,90 | Definido pelo dono do projeto |
| 26/12/2026 | Pagamento único na página | Suposição, a confirmar |
| 27/12/2026 | Produto criado na Kiwify, com checkout `https://pay.kiwify.com.br/ZUYUQPv`, garantia de 7 dias e área de membros | Pedido do dono do projeto |
| 27/12/2026 | O comprador recebe `flavora.zip` na área de membros | A Kiwify não aceita HTML solto. No celular, o livro ainda precisa de um endereço público |
| 27/12/2026 | Tema da divulgação: "Sobrou tomate na sua geladeira? 6 pratos antes de estragar" | Gancho com nota 84,4 na conferência da agência |
| 28/12/2026 | Proposta: divulgação de 04 a 10/01/2027, anúncio de 07 a 10/01 | O perfil está ocupado com outro produto até 03/01. Aguarda ok do dono do projeto |
| 28/12/2026 | O site sai em um ZIP, com o livro em pasta de nome sorteado e fora dos buscadores | Funciona em qualquer hospedagem. Quem tiver o endereço abre o livro: não há senha |
| 26/12/2026 | A página diz que as receitas ainda não foram testadas e que as imagens são ilustrações | É o estado real do livro |

## Pendências

| Tarefa | Responsável |
| --- | --- |
| Hospedar a página de vendas e o livro em endereço público e colocar o endereço na aula "Abrir o FLAVORA" | Dono do projeto envia o ZIP; TI confere e liga os endereços |
| Preencher `VENDEDOR` no fim de `vendas/index.html`: nome, CPF ou CNPJ e contato | Dono do projeto |
| Tornar o repositório privado antes de vender | Dono do projeto |
| Fazer uma compra de teste e abrir o livro no celular | Dono do projeto |
| Ligar uma Página do Facebook à conta de anúncios (hoje não há nenhuma), conectar o Instagram e criar o pixel (`divulgacao/META-ADS.md`) | Dono do projeto |
| Preparar as 30 receitas e registrar em `docs/VALIDACAO-PRATICA.md` | Dono do projeto |
