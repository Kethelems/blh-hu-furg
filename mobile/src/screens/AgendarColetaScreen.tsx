import { useState } from 'react';
import { Botao } from '../componentes/Botao';
import { Campo } from '../componentes/Campo';
import { Contador, EscolherDia } from '../componentes/Coletas';
import { Mensagem } from '../componentes/Mensagem';
import { Opcoes } from '../componentes/Opcoes';
import { Carregando, ErroAoCarregar, Tela } from '../componentes/Tela';
import { textoOuNulo } from '../formularios/conversores';
import { mensagemDeErro, useCarregar } from '../hooks';
import { PropsTela } from '../navegacao';
import { agendarColeta, buscarColeta, criarVisita } from '../services/coletas';
import { buscarDoadora } from '../services/doadoras';
import { Coleta, LocalColeta, NOME_PERIODO, POSTOS, Periodo, Posto, TipoColeta } from '../tipos';

const PERIODOS = [
  { valor: 'manha', rotulo: 'Manhã' },
  { valor: 'tarde', rotulo: 'Tarde' },
] as const;
const TIPOS = [
  { valor: 'entrega_kit', rotulo: 'Entrega de kit' },
  { valor: 'coleta_leite', rotulo: 'Coleta de leite' },
] as const;
const LOCAIS = [
  { valor: 'domiciliar', rotulo: 'Em casa' },
  { valor: 'posto', rotulo: 'No posto' },
] as const;

/** Dia + período + observações: a parte comum de agendar, remarcar e nova visita. */
function useDataEPeriodo(periodoInicial: Periodo | null) {
  const [dia, setDia] = useState<string | null>(null);
  const [periodo, setPeriodo] = useState<Periodo | null>(periodoInicial);
  const [observacoes, setObservacoes] = useState('');
  const [erros, setErros] = useState<{ dia?: string; periodo?: string }>({});

  function validar(): boolean {
    const encontrados = { dia: dia ? undefined : 'Escolha o dia.', periodo: periodo ? undefined : 'Escolha o período.' };
    setErros(encontrados);
    return !encontrados.dia && !encontrados.periodo;
  }
  return { dia, setDia, periodo, setPeriodo, observacoes, setObservacoes, erros, setErros, validar };
}

/**
 * Agendar (pedido da doadora) ou remarcar uma coleta (UC10). Os dias oferecidos são só os da rota
 * desta coleta (RN01, calculada pelo backend); se a rota fixa o período, só ele é oferecido.
 */
export function AgendarColetaScreen({ navigation, route }: PropsTela<'AgendarColeta'>) {
  const { coletaId } = route.params;
  const { dados: coleta, erro, recarregar } = useCarregar(() => buscarColeta(coletaId));

  if (erro && !coleta) return <ErroAoCarregar mensagem={erro} aoTentarDeNovo={recarregar} />;
  if (!coleta) return <Carregando />;
  return <FormularioAgendar coleta={coleta} aoSalvar={() => navigation.goBack()} />;
}

function FormularioAgendar({ coleta, aoSalvar }: { coleta: Coleta; aoSalvar: () => void }) {
  const campos = useDataEPeriodo(coleta.rota.periodo);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const periodos = coleta.rota.periodo ? PERIODOS.filter((p) => p.valor === coleta.rota.periodo) : PERIODOS;

  async function salvar() {
    if (salvando || !campos.validar()) return;
    setErro(null);
    setSalvando(true);
    try {
      await agendarColeta(coleta.id, { dataAgendada: campos.dia!, periodo: campos.periodo!, observacoes: textoOuNulo(campos.observacoes) });
      aoSalvar();
    } catch (e) {
      setErro(mensagemDeErro(e));
      setSalvando(false);
    }
  }

  return (
    <Tela rodape={<Botao titulo={coleta.statusColeta === 'agendada' ? 'Remarcar' : 'Confirmar agendamento'} aoPressionar={salvar} carregando={salvando} />}>
      <Mensagem tipo="info" texto={`${coleta.doadora.nome}: ${coleta.rota.descricao}.`} />
      {erro && <Mensagem texto={erro} />}
      <EscolherDia dias={coleta.rota.dias} valor={campos.dia} aoMudar={(d) => { campos.setDia(d); campos.setErros((e) => ({ ...e, dia: undefined })); }} erro={campos.erros.dia} />
      <Opcoes<Periodo> rotulo="Período" opcoes={periodos} valor={campos.periodo} aoMudar={(p) => campos.setPeriodo(p)} erro={campos.erros.periodo} obrigatorio />
      <Campo rotulo="Observações (opcional)" value={campos.observacoes} onChangeText={campos.setObservacoes} placeholder="Ex.: levar frascos extras" multiline maxLength={500} />
      <Mensagem tipo="info" texto="A doadora recebe o aviso do agendamento pelo aplicativo." />
    </Tela>
  );
}

/**
 * Visita nova, agendada pela equipe a partir do cadastro da doadora (UC10): em especial a entrega
 * do kit, que libera a doadora para avisar quando tiver leite (UC04).
 */
export function NovaVisitaScreen({ navigation, route }: PropsTela<'NovaVisita'>) {
  const { doadoraId } = route.params;
  const { dados: doadora, erro: erroCarregar, recarregar } = useCarregar(() => buscarDoadora(doadoraId));
  const [tipo, setTipo] = useState<TipoColeta>('entrega_kit');
  const [local, setLocal] = useState<LocalColeta>('domiciliar');
  const [posto, setPosto] = useState<Posto | null>(null);
  const [frascos, setFrascos] = useState(2);
  const campos = useDataEPeriodo(null);
  const [erroPosto, setErroPosto] = useState<string | undefined>();
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  if (erroCarregar && !doadora) return <ErroAoCarregar mensagem={erroCarregar} aoTentarDeNovo={recarregar} />;
  if (!doadora) return <Carregando />;

  async function salvar() {
    const dataOk = campos.validar();
    const postoOk = local !== 'posto' || posto !== null;
    if (!postoOk) setErroPosto('Escolha o posto.');
    if (salvando || !dataOk || !postoOk) return;
    setErro(null);
    setSalvando(true);
    try {
      await criarVisita(doadoraId, {
        tipo,
        localColeta: local,
        postoSelecionado: local === 'posto' ? posto : null,
        quantidadeFrascos: tipo === 'coleta_leite' ? frascos : null,
        dataAgendada: campos.dia!,
        periodo: campos.periodo!,
        observacoes: textoOuNulo(campos.observacoes),
      });
      navigation.goBack();
    } catch (e) {
      setErro(mensagemDeErro(e));
      setSalvando(false);
    }
  }

  const endereco = [doadora.endereco, doadora.bairro, doadora.cidade].filter(Boolean).join(' · ') || 'Endereço não informado';

  return (
    <Tela rodape={<Botao titulo="Confirmar agendamento" aoPressionar={salvar} carregando={salvando} />}>
      <Mensagem tipo="info" texto={`${doadora.nome}\n${endereco}`} />
      {erro && <Mensagem texto={erro} />}
      <Opcoes<TipoColeta> rotulo="Tipo de visita" opcoes={TIPOS} valor={tipo} aoMudar={(v) => v && setTipo(v)} obrigatorio />
      <Opcoes<LocalColeta> rotulo="Onde" opcoes={LOCAIS} valor={local} aoMudar={(v) => v && setLocal(v)} obrigatorio />
      {local === 'posto' && (
        <Opcoes<Posto>
          rotulo="Posto"
          opcoes={POSTOS}
          valor={posto}
          aoMudar={(v) => {
            setPosto(v);
            setErroPosto(undefined);
          }}
          erro={erroPosto}
          obrigatorio
        />
      )}
      {tipo === 'coleta_leite' && <Contador rotulo="Frascos" valor={frascos} minimo={1} maximo={12} aoMudar={setFrascos} />}
      <EscolherDia dias={null} valor={campos.dia} aoMudar={(d) => { campos.setDia(d); campos.setErros((e) => ({ ...e, dia: undefined })); }} erro={campos.erros.dia} />
      <Opcoes<Periodo> rotulo="Período" opcoes={PERIODOS} valor={campos.periodo} aoMudar={(p) => campos.setPeriodo(p)} erro={campos.erros.periodo} obrigatorio />
      <Mensagem
        tipo="info"
        texto={`Rotas: em casa, Rio Grande às segundas e quartas (${NOME_PERIODO.tarde.toLowerCase()}); Quinta e Povo Novo às sextas (${NOME_PERIODO.manha.toLowerCase()}); hidroviária às sextas (${NOME_PERIODO.tarde.toLowerCase()}). Fora da rota, o sistema avisa.`}
      />
      <Campo rotulo="Observações (opcional)" value={campos.observacoes} onChangeText={campos.setObservacoes} placeholder="Ex.: doadora prefere que liguem antes" multiline maxLength={500} />
      {tipo === 'entrega_kit' && <Mensagem tipo="info" texto="Ao registrar a entrega do kit, a doadora passa a poder informar disponibilidade de leite pelo aplicativo." />}
    </Tela>
  );
}
