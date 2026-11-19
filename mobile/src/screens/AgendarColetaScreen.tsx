import { useEffect, useLayoutEffect, useState } from 'react';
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
import { Coleta, LOCAIS_COLETA, LocalColeta, MAXIMO_FRASCOS, PERIODOS, POSTOS, Periodo, Posto, TIPOS_COLETA, TipoColeta } from '../tipos';


/** Dia, período e recado para a doadora, comuns às duas telas. */
function useDataEPeriodo(periodoInicial: Periodo | null) {
  const [dia, setDia] = useState<string | null>(null);
  const [periodo, setPeriodo] = useState<Periodo | null>(periodoInicial);
  const [recado, setRecado] = useState('');
  const [erros, setErros] = useState<{ dia?: string; periodo?: string }>({});

  function validar(): boolean {
    const encontrados = { dia: dia ? undefined : 'Escolha o dia.', periodo: periodo ? undefined : 'Escolha o período.' };
    setErros(encontrados);
    return !encontrados.dia && !encontrados.periodo;
  }
  return { dia, setDia, periodo, setPeriodo, recado, setRecado, erros, setErros, validar };
}

/** UC10: agendar ou remarcar. Só oferece os dias e o período da rota da coleta (RN01). */
export function AgendarColetaScreen({ navigation, route }: PropsTela<'AgendarColeta'>) {
  const { coletaId } = route.params;
  const { dados: coleta, erro, recarregar } = useCarregar(() => buscarColeta(coletaId));

  // Título pelo tipo e pela situação: "Remarcar entrega do kit", "Agendar coleta" etc.
  useLayoutEffect(() => {
    if (!coleta) return;
    const acao = coleta.statusColeta === 'agendada' ? 'Remarcar' : 'Agendar';
    navigation.setOptions({ title: `${acao} ${coleta.tipo === 'entrega_kit' ? 'entrega do kit' : 'coleta'}` });
  }, [coleta, navigation]);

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
      await agendarColeta(coleta.id, { dataAgendada: campos.dia!, periodo: campos.periodo!, recado: textoOuNulo(campos.recado) });
      aoSalvar();
    } catch (e) {
      setErro(mensagemDeErro(e));
      setSalvando(false);
    }
  }

  return (
    <Tela rodape={<Botao titulo={coleta.statusColeta === 'agendada' ? 'Remarcar' : 'Confirmar agendamento'} aoPressionar={salvar} carregando={salvando} />} avisoRodape={erro && <Mensagem texto={erro} />}>
      <Mensagem tipo="info" texto={`${coleta.doadora.nome}: ${coleta.rota.descricao}.`} />
      <EscolherDia dias={coleta.rota.dias} periodo={campos.periodo} valor={campos.dia} aoMudar={(d) => { campos.setDia(d); campos.setErros((e) => ({ ...e, dia: undefined })); }} erro={campos.erros.dia} />
      <Opcoes<Periodo> rotulo="Período" opcoes={periodos} valor={campos.periodo} aoMudar={(p) => campos.setPeriodo(p)} erro={campos.erros.periodo} obrigatorio />
      {/* O que a doadora escreveu ao informar o leite: continua guardado, a equipe só lê. */}
      {coleta.observacoes && <Mensagem tipo="info" texto={`Observação da doadora: ${coleta.observacoes}`} />}
      <CampoRecado valor={campos.recado} aoMudar={campos.setRecado} exemplo="Ex.: deixe os frascos na caixa térmica" />
    </Tela>
  );
}

/** UC10: visita nova agendada pela equipe, como a entrega do kit. */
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

  // Regra da rota do local escolhido (RN01), vinda do backend: só oferece os dias e o período dela.
  const regra = !doadora ? null : local === 'domiciliar' ? doadora.rotasDeColeta.domiciliar : posto ? doadora.rotasDeColeta.postos[posto] : null;
  const periodos = regra?.periodo ? PERIODOS.filter((p) => p.valor === regra.periodo) : PERIODOS;
  useEffect(() => {
    // Trocou o local ou o posto: o dia escolhido pode não valer mais.
    campos.setDia(null);
    // Período fixo da rota já vem marcado. Também roda quando a ficha da doadora termina de
    // carregar (regra?.periodo muda de undefined para o período), senão a opção ficava sem marcar.
    if (regra?.periodo) campos.setPeriodo(regra.periodo);
    // Depende só do local, do posto e do período da rota: o resto muda junto com eles.
  }, [local, posto, regra?.periodo]);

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
        recado: textoOuNulo(campos.recado),
      });
      navigation.goBack();
    } catch (e) {
      setErro(mensagemDeErro(e));
      setSalvando(false);
    }
  }

  const endereco = [doadora.endereco, doadora.bairro, doadora.cidade].filter(Boolean).join(' · ') || 'Endereço não informado';

  return (
    <Tela rodape={<Botao titulo="Confirmar agendamento" aoPressionar={salvar} carregando={salvando} />} avisoRodape={erro && <Mensagem texto={erro} />}>
      <Mensagem tipo="info" texto={`${doadora.nome}\n${endereco}`} />
      <Opcoes<TipoColeta> rotulo="Tipo de visita" opcoes={TIPOS_COLETA} valor={tipo} aoMudar={(v) => v && setTipo(v)} obrigatorio />
      <Opcoes<LocalColeta> rotulo="Onde" opcoes={LOCAIS_COLETA} valor={local} aoMudar={(v) => v && setLocal(v)} obrigatorio />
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
      {tipo === 'coleta_leite' && <Contador rotulo="Frascos" valor={frascos} minimo={1} maximo={MAXIMO_FRASCOS} aoMudar={setFrascos} />}
      <Mensagem
        tipo="info"
        texto={
          regra
            ? `Rota: ${regra.descricao}.`
            : local === 'domiciliar'
              ? 'A coleta em casa é feita só em Rio Grande, com endereço e bairro completos no cadastro da doadora.'
              : 'Escolha o posto para ver os dias de entrega.'
        }
      />
      <EscolherDia dias={regra?.dias ?? null} periodo={campos.periodo} valor={campos.dia} aoMudar={(d) => { campos.setDia(d); campos.setErros((e) => ({ ...e, dia: undefined })); }} erro={campos.erros.dia} />
      <Opcoes<Periodo> rotulo="Período" opcoes={periodos} valor={campos.periodo} aoMudar={(p) => campos.setPeriodo(p)} erro={campos.erros.periodo} obrigatorio />
      <CampoRecado valor={campos.recado} aoMudar={campos.setRecado} exemplo="Ex.: vamos ligar antes de chegar" />
      {tipo === 'entrega_kit' && <Mensagem tipo="info" texto="Ao registrar a entrega do kit, a doadora passa a poder informar disponibilidade de leite pelo aplicativo." />}
    </Tela>
  );
}

/** Recado para a doadora: vai junto na notificação de agendamento que ela recebe no app. */
function CampoRecado({ valor, aoMudar, exemplo }: { valor: string; aoMudar: (texto: string) => void; exemplo: string }) {
  return (
    <Campo
      rotulo="Recado para a doadora (opcional)"
      value={valor}
      onChangeText={aoMudar}
      placeholder={exemplo}
      dica="Vai junto no aviso de agendamento que ela recebe no aplicativo."
      multiline
      maxLength={300}
    />
  );
}
