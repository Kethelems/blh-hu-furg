/**
 * Modelos de mensagem da equipe (RF14/UC13: "a partir de modelos pré-definidos, ex.: lembrete de
 * agendamento"). São só um ponto de partida: a equipe edita o texto antes de enviar. Os cuidados
 * com o leite seguem as mesmas normas da rBLH das orientações.
 */
export const MODELOS_MENSAGEM = [
  {
    id: 'lembrete_agendamento',
    titulo: 'Lembrete de agendamento',
    texto: 'Olá! Passando para lembrar da sua coleta agendada. Deixe os frascos no congelador, bem fechados e com o rótulo preenchido (seu nome, data e hora da primeira retirada), até a equipe chegar.',
  },
  {
    id: 'documentos_pendentes',
    titulo: 'Documentos pendentes',
    texto: 'Olá! Analisamos os seus documentos e ainda falta: ___. Assim que você enviar pelo aplicativo, fazemos uma nova análise.',
  },
  {
    id: 'exames_atualizados',
    titulo: 'Exames atualizados',
    texto: 'Olá! Para continuar doando, precisamos dos seus exames atualizados. Você pode enviar pelo aplicativo, em "Meu cadastro" > "Documentos e exames".',
  },
  {
    id: 'prazo_do_leite',
    titulo: 'Prazo do leite congelado',
    texto: 'Lembrete: o leite congelado dura até 15 dias, contados da primeira retirada. Se algum frasco estiver perto desse prazo, avise a equipe por aqui.',
  },
  {
    id: 'agradecimento',
    titulo: 'Agradecimento',
    texto: 'Muito obrigada pela sua doação! Cada frasco faz diferença para os bebês que dependem do banco de leite.',
  },
] as const;
