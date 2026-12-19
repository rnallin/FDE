Escolher o modelo é a decisão que mais gera debate e a que menos trava projetos. O difícil quase sempre é o processo. Ainda assim, uma escolha ruim custa dinheiro todo mês.

## Use a ferramenta menos inteligente que resolve

1. Dá para eliminar a etapa? Elimine.
2. Uma regra fixa resolve? Escreva código. É mais barato, mais rápido e fácil de testar.
3. É uma classificação simples? Use um modelo pequeno.
4. Exige juntar contexto e argumentar? Aí use um modelo maior.

Contar, somar e calcular ficam sempre no código. Modelos de linguagem erram conta com a mesma confiança com que acertam.

## Fechado ou aberto

| Prefira um modelo fechado, por API, quando… | Prefira um modelo aberto, hospedado por você, quando… |
|---|---|
| Precisa do melhor raciocínio disponível | O dado não pode sair do ambiente do cliente |
| Quer um protótipo nesta semana | Precisa rodar sem internet |
| O caso ainda é uma hipótese | Há dados do domínio para ajustar o modelo |
| Não tem equipe para manter infraestrutura | Precisa congelar a versão para auditoria |

Um padrão que funciona: prove a ideia com um modelo fechado. Se o piloto der certo e o cliente exigir residência de dados ou custo menor, planeje a mudança.

## Escolha por tarefa, não por empresa

Uma auditoria tem tarefas bem diferentes. Classificar o tema de um documento é barato e acontece milhares de vezes. Escrever o diagnóstico é caro e acontece uma vez. Usar o mesmo modelo nas duas desperdiça dinheiro em uma ou qualidade na outra.

No Forward, tarefas de classificar e pontuar vão para um modelo pequeno, e o diagnóstico vai para um modelo maior. Cada chamada registra o custo, e a organização define um teto mensal.

## E os agentes prontos?

Assistentes pessoais que navegam, leem e-mail e fazem tarefas em segundo plano mostram o que é possível. Para um processo com dado sensível, eles costumam falhar em três pontos: trilha de auditoria, controle de acesso e regra de aprovação.

Por isso a resposta do FDE costuma ser um agente mais estreito, que pertence ao cliente, com os mesmos conectores, aprovação humana e registro.

## Para praticar

Escreva um memorando de uma página: qual tarefa, quais modelos você comparou, com quantos casos reais, quanto custou cada um por item e o que faria você trocar. Se não houver casos reais para comparar, volte uma casa e monte a lista.
