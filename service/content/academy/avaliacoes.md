Um agente que funciona na demonstração não está pronto. Avaliação é o hábito de provar, com casos reais, que ele acerta o bastante para o seu negócio, e de saber onde erra.

## O método

1. **Escreva 30 perguntas antes de construir**, com as respostas que você aceitaria. Se não conseguir, ainda não entendeu o trabalho.
2. **Leia os erros um por um.** Rode de 50 a 100 casos e anote, com as suas palavras, o que deu errado em cada um. É a parte mais chata e a que mais ensina.
3. **Agrupe em tipos de falha.** As anotações costumam cair em três ou quatro grupos, e raramente são os que você imaginava.
4. **Automatize a nota e desconfie dela.** Se outro modelo dá a nota, compare primeiro com as suas próprias notas.
5. **Mude uma coisa e meça de novo.** Fique só com o que mexeu no número.

## Acerto não é tudo

Um agente acerta 94% dos campos que extrai. O negócio tolera um erro em 500. Então ele não pode decidir sozinho, por melhor que 94% pareça.

Há dois caminhos: melhorar até o limite tolerado ou mudar o desenho, com os casos duvidosos indo para uma pessoa. O segundo quase sempre chega antes.

## A conta que quase ninguém faz

Um agente que acerta 90% das vezes, usado em cinco etapas seguidas, acerta todas em 59% das vezes (0,9 elevado a 5). Os erros se multiplicam ao longo do caminho.

Por isso vale testar o percurso inteiro e repetir o mesmo caso várias vezes. O pass^k, proposto pela Sierra, mede exatamente isso: a chance de acertar em todas as *k* tentativas.

## Como o Forward aplica

- Nenhuma automação vai ao ar sem um conjunto de avaliação feito com dados rotulados do cliente.
- Se a taxa de acerto fica abaixo do limite, a implantação não chega nem a ser proposta.
- Depois de no ar, o acerto é medido de novo todo dia e comparado com o valor aprovado.

## Para ler

- [Hamel Husain, Field Guide](https://hamel.dev/blog/posts/field-guide): como melhorar produtos de IA olhando os erros.
- [Eugene Yan, LLM Evaluators](https://eugeneyan.com/writing/llm-evaluators): o que a pesquisa diz sobre usar modelos como avaliadores.
- [Sierra, Benchmarking AI Agents](https://sierra.ai/blog/benchmarking-ai-agents): a origem do pass^k.

## Para praticar

Pegue 20 resultados de qualquer automação que você já usa. Leia todos, anote os erros e agrupe. Você provavelmente vai terminar com uma correção óbvia que nenhum painel mostrava.
