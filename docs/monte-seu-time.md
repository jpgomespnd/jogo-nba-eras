# Monte seu Time — regras (rascunho para aprovar)

Jogo novo do What If Hoops: a pessoa monta um time com jogadores de épocas diferentes e joga com ele no simulador.
Este documento junta o que foi decidido antes de programar. Nada aqui está implementado ainda.

## A ideia

- **Draft:** 8 rodadas. Em cada uma, o jogo sorteia um time e uma temporada (por exemplo, "Bulls 1991-92") e a
  pessoa escolhe 1 jogador da rotação daquele elenco. Os 5 primeiros escolhidos são os titulares; os 3 últimos, o banco.
- **Diário:** todo mundo recebe os mesmos sorteios e enfrenta o mesmo adversário do dia (um time real, em tal ano).
  Uma tentativa por dia, com resultado para comparar e compartilhar.
- **Livre:** com o time montado, joga-se contra qualquer time de qualquer época, quantas vezes quiser. O time pode
  ser remontado sem limite.
- O time fica salvo no navegador (como o progresso dos outros jogos) e pode ir num link para um amigo enfrentar.

## As 8 notas do time

Cada nota sai dos números dos jogadores, comparados com a média da liga na temporada de cada um, e é pesada pelos
minutos (titulares jogam mais que reservas). Cada nota mexe numa parte do que o simulador já calcula.

| Nota | De onde vem | O que muda na partida |
|---|---|---|
| Pontuação | quanto cada um arremessa (uso) e com que aproveitamento (TS%), incluindo lances livres | aproveitamento dos arremessos e lances livres |
| Espaçamento | volume e aproveitamento de 3 | aproveitamento dos arremessos |
| Playmaking | assistências por posse | aproveitamento e erros |
| Cuidado com a bola | erros por posse (pesa contra) | erros |
| Rebotes | rebotes de ataque e de defesa por minuto | rebotes ofensivos dos dois lados |
| Defesa de perímetro | nível de defesa feito à mão (`dados/defesa_manual.csv`) dos armadores e alas, e roubos | aproveitamento e erros do adversário |
| Defesa de garrafão | tocos, rebote de defesa e o nível feito à mão dos pivôs | aproveitamento do adversário |
| Profundidade | força dos 3 reservas | quanto o time cai quando os titulares descansam |

Na tela, depois do draft, as 8 notas aparecem num gráfico ao lado das do adversário.

## Uma regra obrigatória: uma bola só

O uso do time soma sempre 100%. Num time com cestinhas demais, cada um arremessa menos que no time dele; num time
sem quem crie jogadas, alguém precisa arremessar mais. Quem arremessa mais do que estava acostumado perde um pouco
de aproveitamento, e quem arremessa menos ganha. Sem essa regra, juntar cinco cestinhas vira um time imbatível.

## O que os testes com os dados mostraram (dezembro de 2026)

- **Defesa pelo box score:** rebote de defesa, roubos, tocos e faltas explicam cerca de 54% da diferença de defesa
  entre os times (prova fora da amostra, 1973-74 a 2025-26). Medem bem o garrafão e mal o perímetro (Joe Dumars saía
  entre os piores). Por isso o nível feito à mão.
- **Nível feito à mão:** 759 jogadores, de 1 a 5, em `dados/defesa_manual.csv`. Quem não está lá usa a nota do box score.
- **Ataque:** os números de cada jogador na temporada anterior explicam cerca de 50% do ataque do time no ano seguinte
  (1985-86 a 2025-26, prova fora da amostra).
- **Uso e aproveitamento:** jogadores que trocaram de time e passaram a arremessar 3 a 6 pontos de uso a mais
  perderam cerca de 1,3 ponto de TS%; os que arremessaram menos ganharam cerca de 0,4.
- **Espaçamento:** os times que mais chutam de 3 renderam 0,7 ponto acima do previsto; os que menos chutam, 0,4 abaixo.

## Como saber se ficou bom (antes de lançar)

Montar pelo método do draft alguns times reais e conferir se o simulador acerta a força real deles: Bulls 1995-96,
Warriors 2016-17, Pistons 2003-04 (defesa), Lakers 2003-04 (quatro estrelas) e alguns times fracos. Se algum sair
muito errado, o problema aparece antes de alguém jogar.

## Ainda falta decidir

- Pontuação do diário: vencer a série vale quanto? O placar e a margem contam?
- Quais jogadores de cada elenco entram no sorteio (só a rotação, por exemplo os 9 com mais minutos?).
- Se a mesma temporada pode sair duas vezes no draft.
- A era das partidas: a do adversário, a escolhida pela pessoa ou sorteada?
- Jogadores de 1959-60 a 1969-70, que não têm todos os números (sem rebote de ataque, roubos e tocos).

## Cuidados

- Na NBA real nenhum time juntou cinco estrelas como o draft permite. Para times muito acima de tudo o que existiu,
  os números são extrapolação: o efeito de cada nota terá limite.
- O jogo é do mesmo gênero de outros jogos de draft, mas não copia visual, regras nem nome de nenhum deles.
