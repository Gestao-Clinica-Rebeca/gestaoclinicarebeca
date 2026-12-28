# Clínica · decisões

Toda decisão nova entra aqui, com data e porquê. Antes de construir, a arquitetura passou por um **estrategista independente** (cujo papel é discordar) e por uma **pesquisa de mercado** (Simples Dental, Clinicorp, Codental, Clínica nas Nuvens, apps de finanças por voz).

## Decisões tomadas

| Data | Decisão | Por quê |
|---|---|---|
| nov/2026 | **PWA estático**, sem servidor, dados só no aparelho (IndexedDB) | MVP rápido e de custo zero. Sem banco de terceiros, há menos exposição de dados de saúde (LGPD). |
| nov/2026 | **Backup como função central**: arquivo criptografado com senha (AES-GCM), Web Share para o Drive, aviso na tela inicial depois de 7 dias | Dado só no celular some se o celular quebrar. O estrategista apontou que backup manual "não acontece" se não for lembrado. |
| nov/2026 | **Registros prontos para sincronizar**: UUID, `atualizadoEm` e exclusão lógica | A sincronização em nuvem (fase 2) não vai exigir migração. |
| nov/2026 | **Interpretador local é o caminho principal**; a IA é opcional, desligada por padrão, com aviso de privacidade | Ela não precisa criar conta para começar. Não há transferência de dados de saúde para o exterior sem ela saber. Funciona sem internet. |
| nov/2026 | IA com `claude-opus-5-5`, esforço baixo, saída em JSON com esquema e troca automática de modelo em caso de recusa | Lê notas e boletos com precisão. O JSON com esquema evita respostas fora do formato. |
| nov/2026 | **Ditado:** microfone do próprio app quando o navegador permite; senão, o 🎤 do teclado | O reconhecimento de voz do navegador é instável no iPhone instalado, e o ditado do teclado funciona em todo celular. |
| nov/2026 | **Retornos também na agenda do celular** (.ics no iPhone, Google Agenda no Android) | Sem servidor não há notificação push. A agenda do celular avisa no dia, com o app fechado. |
| nov/2026 | **Taxa da maquininha no cálculo do lucro**, por forma de pagamento | Estética vende muito no cartão parcelado. Sem a taxa, a margem fica inflada. |
| nov/2026 | **Mensagem de WhatsApp sem citar o procedimento** | A prévia aparece na tela bloqueada do paciente. Discrição (cartilha LGPD da SBCP). |
| nov/2026 | Retornos sugeridos: botox 4 meses, preenchimento labial 9, harmonização 5, bioestimulador 45 dias, skinbooster 30 dias, limpeza 6 meses, siso 7 dias, restauração e clareamento 6 meses, canal 30 dias | Bulas de toxina, SBCP, Manual MSD. Tudo editável em Ajustes. |
| nov/2026 | **PIN é só tela de privacidade**, e o app diz isso | Criptografar com o PIN faria um esquecimento apagar tudo. A segurança real é o bloqueio do celular. |
| nov/2026 | **Ponto de equilíbrio em número de atendimentos** ("faltam X para pagar o mês") | É mais fácil de entender do que um percentual. Pesquisa: concorrentes quase não mostram. |
| nov/2026 | "Retirada pessoal" fica **fora** do lucro | Pró-labore não é custo da clínica. Misturar esconderia se o negócio dá lucro. |
| nov/2026 | **Endereço próprio:** o app mora na organização Gestao-Clinica-Rebeca (`gestao-clinica-rebeca.github.io/gestaoclinicarebeca/`) | Dados do navegador são separados por origem, não por pasta. No endereço antigo (`freddalla.github.io/Site/clinica/`), o site da Rebeca e o Dipa dividiriam a origem com os dados de saúde. O endereço antigo agora leva para o novo. |
| nov/2026 | Títulos em EB Garamond | A Cormorant Garamond servida pelo Google Fonts desloca os acentos no Chrome. |
| nov/2026 | Apagar paciente **anonimiza** (nome, telefone e observação) e mantém os valores | Atende ao pedido de exclusão (LGPD) sem quebrar as contas. |
| dez/2026 | **Estoque calculado, não guardado**: saldo = compras ligadas ao insumo − material dos atendimentos + acertos de contagem | O saldo sempre bate com os lançamentos, e a sincronização futura não precisa resolver conflito de "saldo". Compra continua sendo despesa (uma coisa só para lançar). |
| dez/2026 | Insumo tem **embalagem e unidade de uso** (frasco de 100 U de toxina) e custo pela média das compras | Toxina é comprada por frasco e gasta em unidades; sem isso o custo por procedimento fica errado. |
| dez/2026 | **Taxas da maquininha da Rebeca**: crédito 1x 3,59% até 10x 12,18%, boleto R$ 2,50 cada, entrada de 30% no Pix sem taxa; débito 1,5% provisório | Valores passados por ela. A taxa é gravada em R$ no atendimento, para o histórico não mudar quando a taxa mudar. |
| dez/2026 | **Pró-labore, cursos e reinvestimento saem do lucro**, não do custo; nova categoria "Reinvestimento" | Ela quer ver o lucro real da clínica e depois decidir quanto se pagar e quanto reinvestir. |
| dez/2026 | **Precificação por hora clínica**: (fixos + pró-labore) ÷ horas do mês × tempo + material, ÷ (1 − imposto − margem) | Método usado em odontologia (custo da hora clínica). Mostra também o preço em 10x que deixa o mesmo líquido. |
| dez/2026 | Referências de mercado como **faixas acessível/premium**, com fonte e "estimativa" onde não há fonte de 2026 | Pesquisa achou pouco dado confiável (sem tabela oficial; VRPO 2026 não encontrada). Melhor declarar a incerteza que inventar precisão. |
| dez/2026 | Cursos sugeridos por **regras explicadas** (mais feito, mais receita, melhor lucro por hora, próximo passo, segurança) | Ela entende o porquê de cada sugestão; não depende de IA. |
| dez/2026 | Aba **Finanças** junta Resumo e Lançamentos; barra com Início, Pacientes, Finanças, +, Estoque, Preços | Seis destinos não cabem como abas separadas num celular. |
| dez/2026 | Mensagem de retorno continua **um toque por paciente** (wa.me), sem envio automático | Envio automático exige a API oficial do WhatsApp Business (Meta), servidor, modelos aprovados e custo por mensagem. Fica para a fase 2. |
| dez/2026 | **Taxa embutida no preço**: o preço do procedimento é o do Pix; no cartão, débito ou boleto o valor do atendimento sobe para ela receber o mesmo líquido (com botão para não repassar) | Pedido da Rebeca: repassar o juros ao paciente em vez de aceitar lucro menor. Fórmula: total × (entrada + resto × (1 − taxa)) = preço do Pix; boleto soma R$ 2,50 por boleto. |
| dez/2026 | **Orçamento paciente a paciente**: material, tempo (avaliação + procedimento + retorno) e lucro % ajustáveis por caso; cada procedimento guarda só o padrão, com tempos e lucro próprios. O custo da hora continua geral | Pedido do Fred: o tempo e o lucro mudam de paciente para paciente. A hora clínica fica geral porque aluguel, condomínio e secretária custam o mesmo no mês, seja qual for o caso. Do orçamento sai a mensagem de WhatsApp e o lançamento do atendimento, com material e tempo já preenchidos. |

## Perguntas em aberto

1. **Carnê-leão / livro-caixa.** Se ela atende como pessoa física, o carnê-leão pede o CPF de quem pagou. Vale perguntar ao contador antes de acrescentar o campo.
2. **Fase 2:** sincronização em nuvem (por exemplo, Supabase com criptografia), lembrete automático por notificação envio automático pela API do WhatsApp Business.
3. **Taxa do débito** da maquininha (está 1,5% provisório) e **imposto** (Simples? carnê-leão?) para a precificação.
