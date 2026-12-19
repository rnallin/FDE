Os melhores alvos de automação são as tarefas que ocupam as pessoas sem envolver ninguém. Procure a cola humana:

- Onde alguém copia e cola entre dois sistemas?
- Onde alguém redigita um dado que não tem dono?
- Onde o trabalho passa de mão em mão por e-mail, mensagem ou planilha?

## Mapeie o processo real

O processo que as pessoas acham que seguem raramente é o que acontece. Antes de automatizar, junte três fontes:

1. **As pessoas.** Escolha um departamento e faça cinco perguntas: Por que é feito assim? Quem decide? Que etapa é só teatro? O que acontece na exceção? Com que frequência?
2. **Os sistemas.** Peça três a quatro semanas de acesso de leitura ao ERP e ao CRM. Veja que dado entra, quem corrige e quantas vezes.
3. **O que vive fora dos sistemas.** Pastas, planilhas, e-mails e grupos de mensagem.

Um caso relatado pela Varick Agents, consultoria de automação, mostra o tamanho da diferença. Uma empresa de software acreditava que sua cotação tinha 7 etapas. A mineração do CRM achou 20 etapas e 7 voltas de retrabalho.

## Quatro testes

Passe cada tarefa por estes filtros:

| Teste | Pergunta |
|---|---|
| Repetitiva | O mesmo tipo de trabalho volta todo dia ou toda semana? |
| Tem regra | Uma pessoa experiente escreveria a lógica em uma página, com as exceções? |
| Tem volume | Cinco minutos por item viram horas no mês? |
| Erro barato | Se a automação errar, dá para perceber e desfazer sem prejuízo? |

Comece por onde as quatro respostas são "sim". Se a resposta sobre a regra for "depende do contexto", deixe para depois.

## Os quatro destinos

Cada etapa do processo recebe um destino, e só um:

- **Eliminar.** A etapa não deveria existir: reunião de status, visto em papel, cópia entre planilhas.
- **Código.** Não há julgamento. Se X, então Y.
- **Agente.** Há julgamento, e há histórico para aprender. Uma nota que diz "monitores" costuma ser material de escritório, menos para alguns fornecedores.
- **Humano.** Errar sai caro demais: aprovação, negociação, assinatura e pagamento. Um agente que paga faturas sozinho é um convite à fraude.

A ordem importa. Em 1990, num [artigo da Harvard Business Review](https://hbr.org/1990/07/reengineering-work-dont-automate-obliterate), Michael Hammer contou o caso de uma seguradora em que uma proposta levava 22 dias para atravessar a empresa e recebia 17 minutos de trabalho. Dobrar a velocidade de cada etapa economizaria uns 8 minutos. Os dias estavam nas filas entre as etapas.

## Um exemplo com dados

Na base sintética de contas a pagar do nosso repositório há 46 faturas. As regras fixas resolvem assim:

| Resultado | Faturas | Motivo |
|---|---|---|
| Segue para pagamento | 26 | Pedido, valor e cadastro conferem |
| Vai para uma pessoa | 16 | 6 sem pedido, 6 com valor diferente, 4 de fornecedor fora do cadastro |
| Rejeitada | 4 | Fatura duplicada |

Nenhuma dessas decisões usou IA. O agente entra depois, para ler o e-mail do fornecedor que explica a divergência.

## Para praticar

Peça a três pessoas que anotem, por uma semana, as tarefas que se repetem, o tempo de cada uma e o quanto incomodam. Você não procura a mais difícil. Procura a mais chata que siga um padrão.
