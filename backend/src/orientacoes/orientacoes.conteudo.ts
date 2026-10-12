/**
 * Orientações à doadora (UC05). Texto fixo, sem tabela no banco (decisão do modelo relacional).
 * Reescrito em linguagem simples a partir das Normas Técnicas da Rede Brasileira de Bancos de
 * Leite Humano (rBLH/Fiocruz, 2021) e da RDC Anvisa nº 171/2006 (requisitos), indicadas em
 * "fonte" para cada seção poder ser conferida.
 * Funciona como um CMS simples: além do texto, cada passo tem um ícone e cada tema tem um resumo
 * e números em destaque (o app desenha o guia a partir daqui). Mudou alguma orientação? Basta
 * editar aqui e reiniciar a API.
 */

export interface PassoOrientacao {
  texto: string;
  /** Nome de ícone do Ionicons (o app usa um genérico se não conhecer). */
  icone: string;
}

export interface DestaqueOrientacao {
  /** Ex.: "15 dias" */
  valor: string;
  /** Ex.: "no congelador ou freezer" */
  texto: string;
}

export interface SecaoOrientacao {
  /** Identificador estável (o app escolhe a cor e o ícone do tema por ele). */
  id: string;
  titulo: string;
  resumo: string;
  destaques: DestaqueOrientacao[];
  itens: PassoOrientacao[];
  fonte: string;
}

export const FONTE_ORIENTACOES = 'Normas Técnicas da Rede Brasileira de Bancos de Leite Humano (rBLH/Fiocruz), 2021, e RDC Anvisa nº 171/2006: rblh.fiocruz.br/normas-tecnicas-e-manuais';

export const ORIENTACOES: SecaoOrientacao[] = [
  {
    id: 'requisitos',
    titulo: 'Quem pode ser doadora',
    resumo: 'Confira se você pode doar antes de se cadastrar.',
    destaques: [],
    itens: [
      { icone: 'happy-outline', texto: 'Estar amamentando ou retirando leite para o próprio bebê. Doa-se o leite que sobra, sem faltar para ele.' },
      { icone: 'bed-outline', texto: 'Mães de bebês internados que retiram leite só para o próprio filho também são doadoras.' },
      { icone: 'heart-outline', texto: 'Estar saudável. Qualquer problema de saúde é avaliado pela equipe do BLH, que decide se a doação é possível.' },
      { icone: 'document-text-outline', texto: 'Ter exames do pré-natal (ou pós-natal) compatíveis com a doação. Sem os exames, a equipe pode pedir hemograma, VDRL (sífilis), anti-HIV e outros.' },
      { icone: 'ban-outline', texto: 'Não fumar mais de 10 cigarros por dia.' },
      { icone: 'medkit-outline', texto: 'Não usar remédios que não combinam com a amamentação. Na dúvida, pergunte à equipe antes de doar.' },
      { icone: 'wine-outline', texto: 'Não usar álcool nem drogas.' },
    ],
    fonte: 'RDC Anvisa nº 171/2006 e rBLH/NT 09.21 (Doadoras: triagem, seleção e acompanhamento)',
  },
  {
    id: 'preparo',
    titulo: 'Antes de começar',
    resumo: 'Lugar, higiene e cuidados para o leite não ser descartado.',
    destaques: [],
    itens: [
      { icone: 'home-outline', texto: 'Escolha um lugar limpo e tranquilo da casa, com pouca movimentação. Nunca o banheiro.' },
      { icone: 'flask-outline', texto: 'Separe antes o frasco de vidro esterilizado e a etiqueta. Deixe o frasco e a tampa (com a parte de dentro virada para cima) sobre um pano limpo.' },
      { icone: 'person-outline', texto: 'Prenda o cabelo, coloque uma máscara (pode ser de pano) e tire anéis, pulseiras e relógio.' },
      { icone: 'flower-outline', texto: 'Não use perfume nem creme com cheiro: o cheiro pode passar para o leite e ele acaba descartado.' },
      { icone: 'water-outline', texto: 'Lave as mãos e os antebraços com água e sabão, esfregando entre os dedos e embaixo das unhas.' },
      { icone: 'volume-mute-outline', texto: 'Durante a retirada do leite, não converse, não coma, não beba, não fume e não mexa no celular.' },
    ],
    fonte: 'rBLH/NT 12.21 (Higiene e conduta: doadoras) e NT 16.21 (Ordenha)',
  },
  {
    id: 'ordenha',
    titulo: 'Como retirar o leite',
    resumo: 'O passo a passo da retirada, com as mãos ou com bomba.',
    destaques: [{ valor: '5 min', texto: 'em cada mama, depois troque' }],
    itens: [
      { icone: 'sync-outline', texto: 'Massageie a mama da base em direção ao bico, com movimentos circulares.' },
      { icone: 'hand-left-outline', texto: 'Estimule o bico com cuidado, puxando de leve ou girando entre os dedos.' },
      { icone: 'hand-right-outline', texto: 'Coloque o polegar acima da aréola, onde ela termina, e os outros dedos abaixo.' },
      { icone: 'contract-outline', texto: 'Aperte a aréola contra o corpo com o polegar e o indicador.' },
      { icone: 'trash-outline', texto: 'Despreze os primeiros jatos de cada mama: eles levam embora a maior parte das bactérias.' },
      { icone: 'repeat-outline', texto: 'Repita o movimento com ritmo, mudando a posição dos dedos ao redor da aréola para esvaziar todas as partes.' },
      { icone: 'timer-outline', texto: 'Troque de mama a cada 5 minutos ou quando o leite diminuir. É normal a quantidade variar de uma vez para outra.' },
      { icone: 'construct-outline', texto: 'Usando bomba: comece com pressão baixa e aumente aos poucos, com cuidado ao encaixar na mama. Na bomba manual, não deixe o leite encostar na pera de borracha.' },
      { icone: 'shield-checkmark-outline', texto: 'No fim, passe um pouco do próprio leite no bico e na aréola: ele ajuda a proteger a pele.' },
    ],
    fonte: 'rBLH/NT 16.21 (Ordenha: procedimentos higiênico-sanitários)',
  },
  {
    id: 'frasco',
    titulo: 'Frasco e rótulo',
    resumo: 'Como encher, fechar e identificar cada frasco.',
    destaques: [{ valor: '1 cm', texto: 'livre até a borda do frasco' }],
    itens: [
      { icone: 'resize-outline', texto: 'Não encha o frasco até a borda: deixe cerca de 1 cm livre, porque o leite aumenta ao congelar e o vidro pode quebrar.' },
      { icone: 'pricetag-outline', texto: 'Feche bem o frasco e cole o rótulo com o seu nome e a data e a hora da primeira retirada.' },
      { icone: 'add-circle-outline', texto: 'Pode completar o mesmo frasco em outras retiradas: tire o leite num copo de vidro fervido por 15 minutos (já frio) e despeje no frasco que está congelado.' },
      { icone: 'calendar-outline', texto: 'O prazo do leite conta a partir da primeira retirada, mesmo que o frasco seja completado depois.' },
    ],
    fonte: 'rBLH/NT 16.21 (Ordenha) e NT 17.21 (Rotulagem do leite humano ordenhado cru)',
  },
  {
    id: 'armazenamento',
    titulo: 'Como guardar',
    resumo: 'Onde e por quanto tempo o leite pode ficar em casa.',
    destaques: [
      { valor: '15 dias', texto: 'no congelador ou freezer' },
      { valor: '12 h', texto: 'na geladeira, sem congelar' },
    ],
    itens: [
      { icone: 'snow-outline', texto: 'Guarde o frasco no congelador ou freezer logo depois de retirar o leite.' },
      { icone: 'calendar-outline', texto: 'No congelador ou freezer, o leite cru dura no máximo 15 dias.' },
      { icone: 'thermometer-outline', texto: 'Na geladeira (sem congelar), dura no máximo 12 horas.' },
      { icone: 'close-circle-outline', texto: 'Não guarde o frasco na porta da geladeira, onde a temperatura muda mais, e evite que ele encoste em outros alimentos.' },
      { icone: 'sparkles-outline', texto: 'Mantenha o congelador limpo e não deixe a camada de gelo passar de 1 cm.' },
    ],
    fonte: 'rBLH/NT 18.21 (Pré-estocagem do leite humano ordenhado cru)',
  },
  {
    id: 'transporte',
    titulo: 'Na hora da coleta ou da entrega',
    resumo: 'Como o leite sai de casa sem perder a qualidade.',
    destaques: [
      { valor: '3 : 1', texto: 'gelo reciclável para cada parte de leite' },
      { valor: '6 h', texto: 'para chegar ao banco de leite' },
    ],
    itens: [
      { icone: 'snow-outline', texto: 'Deixe os frascos no congelador até a equipe chegar. O leite sai de casa congelado.' },
      { icone: 'cube-outline', texto: 'Se for levar a um posto, use caixa térmica com gelo reciclável: cerca de 3 partes de gelo para cada parte de leite.' },
      { icone: 'swap-horizontal-outline', texto: 'Não leve leite congelado junto com leite só refrigerado: o refrigerado esquenta o congelado.' },
      { icone: 'time-outline', texto: 'O leite precisa chegar ao banco de leite ou ao posto em até 6 horas depois de sair do congelador.' },
    ],
    fonte: 'rBLH/NT 19.21 (Transporte do leite humano ordenhado)',
  },
];
