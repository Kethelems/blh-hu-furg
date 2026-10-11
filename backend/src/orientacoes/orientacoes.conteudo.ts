/**
 * Orientações à doadora (UC05). Texto fixo, sem tabela no banco (decisão do modelo relacional).
 * Reescrito em linguagem simples a partir das Normas Técnicas da Rede Brasileira de Bancos de
 * Leite Humano (rBLH/Fiocruz, 2021), indicadas em "fonte" para cada seção poder ser conferida.
 * Mudou alguma orientação? Basta editar aqui e reiniciar a API.
 */

export interface SecaoOrientacao {
  /** Identificador estável (o app escolhe o ícone por ele). */
  id: string;
  titulo: string;
  itens: string[];
  fonte: string;
}

export const FONTE_ORIENTACOES = 'Normas Técnicas da Rede Brasileira de Bancos de Leite Humano (rBLH/Fiocruz), 2021: rblh.fiocruz.br/normas-tecnicas-e-manuais';

export const ORIENTACOES: SecaoOrientacao[] = [
  {
    id: 'preparo',
    titulo: 'Antes de começar',
    itens: [
      'Escolha um lugar limpo e tranquilo da casa, com pouca movimentação. Nunca o banheiro.',
      'Separe antes o frasco de vidro esterilizado e a etiqueta. Deixe o frasco e a tampa (com a parte de dentro virada para cima) sobre um pano limpo.',
      'Prenda o cabelo, coloque uma máscara (pode ser de pano) e tire anéis, pulseiras e relógio.',
      'Não use perfume nem creme com cheiro: o cheiro pode passar para o leite e ele acaba descartado.',
      'Lave as mãos e os antebraços com água e sabão, esfregando entre os dedos e embaixo das unhas.',
      'Durante a retirada do leite, não converse, não coma, não beba, não fume e não mexa no celular.',
    ],
    fonte: 'rBLH/NT 12.21 (Higiene e conduta: doadoras) e NT 16.21 (Ordenha)',
  },
  {
    id: 'ordenha',
    titulo: 'Como retirar o leite',
    itens: [
      'Massageie a mama da base em direção ao bico, com movimentos circulares.',
      'Estimule o bico com cuidado, puxando de leve ou girando entre os dedos.',
      'Coloque o polegar acima da aréola, onde ela termina, e os outros dedos abaixo.',
      'Aperte a aréola contra o corpo com o polegar e o indicador.',
      'Despreze os primeiros jatos de cada mama: eles levam embora a maior parte das bactérias.',
      'Repita o movimento com ritmo, mudando a posição dos dedos ao redor da aréola para esvaziar todas as partes.',
      'Troque de mama a cada 5 minutos ou quando o leite diminuir. É normal a quantidade variar de uma vez para outra.',
      'Usando bomba: comece com pressão baixa e aumente aos poucos, com cuidado ao encaixar na mama. Na bomba manual, não deixe o leite encostar na pera de borracha.',
      'No fim, passe um pouco do próprio leite no bico e na aréola: ele ajuda a proteger a pele.',
    ],
    fonte: 'rBLH/NT 16.21 (Ordenha: procedimentos higiênico-sanitários)',
  },
  {
    id: 'frasco',
    titulo: 'Frasco e rótulo',
    itens: [
      'Não encha o frasco até a borda: deixe cerca de 1 cm livre, porque o leite aumenta ao congelar e o vidro pode quebrar.',
      'Feche bem o frasco e cole o rótulo com o seu nome e a data e a hora da primeira retirada.',
      'Pode completar o mesmo frasco em outras retiradas: tire o leite num copo de vidro fervido por 15 minutos (já frio) e despeje no frasco que está congelado.',
      'O prazo do leite conta a partir da primeira retirada, mesmo que o frasco seja completado depois.',
    ],
    fonte: 'rBLH/NT 16.21 (Ordenha) e NT 17.21 (Rotulagem do leite humano ordenhado cru)',
  },
  {
    id: 'armazenamento',
    titulo: 'Como guardar',
    itens: [
      'Guarde o frasco no congelador ou freezer logo depois de retirar o leite.',
      'No congelador ou freezer, o leite cru dura no máximo 15 dias.',
      'Na geladeira (sem congelar), dura no máximo 12 horas.',
      'Não guarde o frasco na porta da geladeira, onde a temperatura muda mais, e evite que ele encoste em outros alimentos.',
      'Mantenha o congelador limpo e não deixe a camada de gelo passar de 1 cm.',
    ],
    fonte: 'rBLH/NT 18.21 (Pré-estocagem do leite humano ordenhado cru)',
  },
  {
    id: 'transporte',
    titulo: 'Na hora da coleta ou da entrega',
    itens: [
      'Deixe os frascos no congelador até a equipe chegar. O leite sai de casa congelado.',
      'Se for levar a um posto, use caixa térmica com gelo reciclável: cerca de 3 partes de gelo para cada parte de leite.',
      'Não leve leite congelado junto com leite só refrigerado: o refrigerado esquenta o congelado.',
      'O leite precisa chegar ao banco de leite ou ao posto em até 6 horas depois de sair do congelador.',
    ],
    fonte: 'rBLH/NT 19.21 (Transporte do leite humano ordenhado)',
  },
];
