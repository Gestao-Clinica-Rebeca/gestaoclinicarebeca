# Clínica · gestão do consultório da Dra. Rebeca

**Endereço do app:** https://gestao-clinica-rebeca.github.io/gestaoclinicarebeca/

App de celular (PWA) para:

- lançar **despesas** e **receitas** falando, escrevendo ou tirando foto da nota ou do boleto;
- ver **receita, despesas, lucro líquido e margem** de cada mês;
- acompanhar os **retornos** dos pacientes, com o botão de WhatsApp no dia certo.

Não tem servidor. Os dados ficam **só no celular dela**, e o backup é um arquivo criptografado.

## Como ela usa

| Quero… | Onde |
|---|---|
| Lançar qualquer coisa | Botão **+**. Fale ("atendi a Maria, botox, 1.500 no pix"), escreva ou tire foto. O app preenche e ela confere antes de salvar. |
| Lançar aluguel, condomínio etc. | **+ → Custos fixos do mês**. A lista e os valores de sempre ficam em Ajustes. |
| Ver quem precisa de retorno | **Início**. Retornos de hoje e atrasados, com o botão **WhatsApp** e a mensagem pronta. |
| Mudar a data de um retorno | No retorno, toque em **⋯ → Mudar a data**. Também dá para editar no atendimento. |
| Ser avisada com o app fechado | **⋯ → Pôr na agenda do celular**. No iPhone baixa um .ics; no Android abre o Google Agenda. |
| Saber quanto tem de cada insumo | **Estoque**. Comece tocando em cada item → **Contei o estoque**. Compras (+ → Compra para o estoque, ou "comprei 2 frascos de botox por 3.000") somam; o material de cada atendimento desconta. Avisa quando chega no mínimo. |
| Saber quanto cobrar | **Preços**. Hora clínica (custos fixos + pró-labore ÷ horas do mês), custo de cada procedimento (ficha de material + tempo), preço sugerido no Pix e em 10x, e a faixa do mercado (acessível e premium). |
| Lançar cartão parcelado ou boleto | No atendimento: **Crédito** com 1x a 10x (taxa de cada parcela) ou **Boleto** com nº de boletos e entrada de 30% no Pix. A taxa sai em R$ e o lucro já vem líquido. |
| Dividir o lucro | **Finanças → Resumo → Divisão do lucro**: pró-labore, reinvestimento, cursos (em % ou R$) e reserva. Cursos sugeridos pelo histórico. |
| Ver se está valendo a pena | **Finanças → Resumo**. Lucro, margem, ponto de equilíbrio ("faltam X atendimentos"), procedimentos, para onde foi o dinheiro e os últimos 6 meses. |
| Mandar para o contador | **Lançamentos** ou **Resumo → Baixar planilha do mês** (CSV que abre no Excel). |
| Não perder nada | **Ajustes → Fazer backup**, toda semana. A tela inicial avisa quando passa de 7 dias. |

### Como o lucro é calculado

```
Receita (valor cobrado nos atendimentos do mês)
− Taxas: crédito 1x 3,59% … 10x 12,18% sobre o que não foi entrada; débito %; R$ 2,50 por boleto
− Custos fixos (aluguel, condomínio, contas…) e variáveis (insumos, laboratório, marketing…)
= Lucro líquido          Margem = lucro ÷ receita
  → dividido em pró-labore, reinvestimento, cursos e reserva
```

Pró-labore, cursos e reinvestimento **não** contam como custo: saem do lucro e aparecem na divisão.
A taxa de cada atendimento é guardada em R$ no dia do lançamento; mudar as taxas em Ajustes vale para os próximos.

O mês é o da **data** do atendimento ou da despesa, não a do pagamento. Uma venda parcelada entra inteira no mês do atendimento.
O vencimento serve para a lista de contas a pagar.

## Instalar no celular

1. Abra https://gestao-clinica-rebeca.github.io/gestaoclinicarebeca/ no **Safari** (iPhone) ou no **Chrome** (Android).
2. iPhone: **Compartilhar → Adicionar à Tela de Início**. Android: **Instalar app**.
3. Abra sempre pelo ícone. No iPhone, isso evita que o sistema apague os dados de sites que ficam sem uso.

## Leitura com IA (opcional)

Sem IA, o app entende frases simples sozinho (`interpretador.js`, sem internet) e guarda as fotos como anexo.
Com IA, ele também **lê a foto** da nota, do cupom ou do boleto (valor, data, vencimento, fornecedor) e entende frases mais soltas.

1. Crie uma conta em console.anthropic.com, cadastre um cartão e gere uma chave de API.
2. No app, abra **Ajustes → Leitura com IA**, cole a chave e toque em **Testar**.

- **Custo:** cada leitura de foto custa por volta de 1 a 3 centavos de dólar.
- **Modelo:** `claude-opus-5-5`, com esforço baixo e troca automática de modelo se a leitura for recusada.
- **Privacidade:** a chave fica só no celular. O texto e as fotos enviados para leitura passam pela Anthropic, nos EUA. O app avisa isso antes de ligar.

## Para quem mantém o código

```
(raiz do repositório)
  index.html, app.css, app.js   telas
  dados.js                      categorias, procedimentos, retornos, contas do mês
  interpretador.js              entende frases em português sem internet
  ia.js                         leitura com IA (Claude), carregada só quando ligada
  db.js                         IndexedDB, backup criptografado (AES-GCM + PBKDF2)
  sw.js, manifest.webmanifest   funciona sem internet e instala como app
  vendor/anthropic-sdk-1.5.0.js SDK oficial da Anthropic, empacotado para o navegador
  testes/                       node testes/interpretador.test.js
```

- **Sem build.** É HTML, CSS e JS puro, servido pelo GitHub Pages a partir da `main`.
- **Ao publicar mudanças:** aumente `VERSAO` em `sw.js`, para os celulares baixarem a versão nova.
- **Prévia com dados de exemplo:** `demo.js`, usado só quando a página define `window.CLINICA_DEMO = true`.
- **Testes:** `npm test`.
- **Regra para as frases:** ao mudar o interpretador, acrescente a frase real que falhou como um caso em `testes/interpretador.test.js`.
- **Registros:** todo registro tem `id` (UUID), `criadoEm`, `atualizadoEm` e `excluido`. A sincronização em nuvem da fase 2 não vai exigir migração.

As decisões e o porquê de cada uma estão em [`DECISOES.md`](DECISOES.md).
