import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Botao } from '../componentes/Botao';
import { Campo } from '../componentes/Campo';
import { CartaoHorario, Dado, SeloColeta, horarioDaRota, ondeColeta, quandoColeta } from '../componentes/Coletas';
import { Mensagem } from '../componentes/Mensagem';
import { GrupoBotoes } from '../componentes/LayoutWeb';
import { Carregando, ErroAoCarregar, Tela } from '../componentes/Tela';
import { confirmar } from '../dialogos';
import { dataBrParaIso, dataNoFuturo, hojeIso, isoParaDataBr, mascaraData, volumeMl } from '../formularios/conversores';
import { mensagemDeErro, useCarregar } from '../hooks';
import { PropsTela } from '../navegacao';
import { buscarColeta, cancelarColeta, confirmarColeta, pedirOutraData, registrarResultado } from '../services/coletas';
import { useSessao } from '../sessao/SessaoContext';
import { cores, raio } from '../theme';
import { CONFORMIDADES, Coleta, FREEZERS, GAVETAS, NOME_RESULTADO_LAB, NOME_TIPO_COLETA, POSTOS, TEXTO_ALERTA_DOADORA, TIPOS_FRASCO, rotuloDe } from '../tipos';
import { fontes, rotuloMaiusculo } from '../tipografia';

/** Cor do resultado do laboratório. */
const COR_RESULTADO = { aguardando: 'ambar', aproveitado: 'verde', descartado: 'vermelho' } as const;


/**
 * Detalhe da coleta. A doadora vê e, com a visita agendada (coleta ou kit), pode pedir outra data; a equipe
 * agenda, registra ou cancela conforme a situação e, depois da coleta, registra o resultado do
 * laboratório (UC17), separado do registro.
 */
export function ColetaDetalheScreen({ navigation, route }: PropsTela<'ColetaDetalhe'>) {
  const { coletaId } = route.params;
  const { usuario } = useSessao();
  const ehEquipe = usuario?.perfil === 'equipe';
  const { dados: coleta, erro, carregando, recarregar } = useCarregar(() => buscarColeta(coletaId));
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  const [cancelando, setCancelando] = useState(false);
  const [pedindoData, setPedindoData] = useState(false);
  const [confirmando, setConfirmando] = useState(false);

  if (carregando && !coleta) return <Carregando />;
  if (erro && !coleta) return <ErroAoCarregar mensagem={erro} aoTentarDeNovo={recarregar} />;
  if (!coleta) return null;

  async function cancelar() {
    const nome = coleta!.tipo === 'entrega_kit' ? 'entrega do kit' : 'coleta';
    const ok = await confirmar({
      titulo: `Cancelar ${nome}?`,
      mensagem: `A doadora ${coleta!.doadora.nome} será avisada pelo aplicativo. A visita continua no histórico como cancelada.`,
      confirmar: `Cancelar ${nome}`,
      cancelar: 'Voltar',
      destrutivo: true,
    });
    if (!ok) return;
    setErroAcao(null);
    setCancelando(true);
    try {
      await cancelarColeta(coletaId);
      await recarregar();
    } catch (e) {
      setErroAcao(mensagemDeErro(e));
    } finally {
      setCancelando(false);
    }
  }

  /** "Posso nesse dia": confirma a visita; a equipe vê que ela confirmou. */
  async function possoNesseDia() {
    setErroAcao(null);
    setConfirmando(true);
    try {
      await confirmarColeta(coletaId);
      await recarregar();
    } catch (e) {
      setErroAcao(mensagemDeErro(e));
    } finally {
      setConfirmando(false);
    }
  }

  async function naoPossoNesseDia() {
    const ok = await confirmar({
      titulo: 'Não pode nesse dia?',
      mensagem:
        coleta?.tipo === 'entrega_kit'
          ? 'A equipe do BLH vai escolher outra data para entregar o kit e avisar você.'
          : 'A equipe do BLH vai escolher outra data e avisar você. Se não tem mais leite para doar, avise a equipe pelo chat.',
      confirmar: 'Pedir outra data',
      cancelar: 'Voltar',
    });
    if (!ok) return;
    setErroAcao(null);
    setPedindoData(true);
    try {
      await pedirOutraData(coletaId);
      await recarregar();
    } catch (e) {
      setErroAcao(mensagemDeErro(e));
    } finally {
      setPedindoData(false);
    }
  }

  const posto = POSTOS.find((p) => p.valor === coleta.postoSelecionado);
  const status = coleta.statusColeta;
  const emAberto = status === 'solicitada' || status === 'agendada';

  return (
    <Tela>
      <View style={estilos.cabecalho}>
        <Text style={estilos.titulo}>{NOME_TIPO_COLETA[coleta.tipo]}</Text>
        <SeloColeta status={status} />
      </View>
      {ehEquipe && coleta.pediuOutraData && (
        <Mensagem tipo="aviso" texto="Pediu outra data: a doadora avisou que não pode na data marcada. Escolha um novo dia para a visita." />
      )}
      {erroAcao && <Mensagem texto={erroAcao} />}

      <View style={estilos.cartao}>
        {ehEquipe && <Dado rotulo="Doadora" valor={`${coleta.doadora.nome}${coleta.doadora.matricula ? ` (${coleta.doadora.matricula})` : ''}`} />}
        {/* Na realizada, a data real aparece em "Realizada em". */}
        <Dado rotulo={status === 'realizada' || status === 'cancelada' ? 'Agendada para' : 'Quando'} valor={coleta.dataAgendada ? quandoColeta(coleta) : 'A equipe vai agendar'} />
        {coleta.motivoForaDaRota && <Dado rotulo="Fora da rota" valor={coleta.motivoForaDaRota} cor="ambar" />}
        <Dado rotulo="Onde" valor={ondeColeta(coleta)} />
        <Dado rotulo="Endereço" valor={coleta.localColeta === 'posto' ? posto?.endereco : coleta.endereco} />
        <Dado rotulo="Frascos informados" valor={coleta.quantidadeFrascos} />
        <Dado rotulo={ehEquipe ? 'Observação da doadora' : 'Sua observação'} valor={coleta.observacoes} />
        {ehEquipe && status === 'agendada' && (
          <Dado rotulo="Confirmação" valor={coleta.confirmadaPelaDoadora ? 'Confirmada pela doadora' : 'Ainda não confirmou'} cor={coleta.confirmadaPelaDoadora ? 'verde' : 'ambar'} />
        )}
      </View>

      {coleta.localColeta === 'posto' && posto && emAberto && (
        <CartaoHorario titulo="Quando entregar" dias={posto.dias} horario={posto.horario} observacao={posto.observacao} />
      )}
      {coleta.localColeta === 'domiciliar' && !ehEquipe && emAberto && !coleta.motivoForaDaRota && (
        <CartaoHorario titulo="Quando a equipe passa" {...horarioDaRota(coleta.rota)} observacao="Você não escolhe o horário exato: a equipe organiza a rota do dia." />
      )}
      {/* Regra da rota desta coleta (RN01), calculada pelo backend. */}
      {ehEquipe && emAberto && <Mensagem tipo="info" texto={`Rota: ${coleta.rota.descricao}.`} />}
      {/* Decisão da autora: a coleta não é cancelada nem bloqueada, só sinalizada para a equipe. */}
      {ehEquipe && coleta.alertaDoadora && (
        <Mensagem tipo="aviso" texto={`${TEXTO_ALERTA_DOADORA[coleta.alertaDoadora]}. A coleta continua de pé: confira com a doadora antes de ir.`} />
      )}

      {coleta.registro && <Registro coleta={coleta} />}

      {ehEquipe && status === 'realizada' && coleta.tipo === 'coleta_leite' && coleta.registro && (
        <ResultadoLaboratorio coleta={coleta} aoSalvar={recarregar} />
      )}

      {/* Coleta de leite e entrega do kit (decisões da autora em 2026-11-18). Confirmar é opcional, e
          mesmo depois de confirmar ela ainda pode avisar que não pode. */}
      {!ehEquipe && status === 'agendada' && coleta.confirmadaPelaDoadora && (
        <Mensagem tipo="sucesso" texto={'Você confirmou este dia. Se surgir um imprevisto, toque em "Não posso nesse dia".'} />
      )}
      {!ehEquipe && status === 'agendada' && (
        <GrupoBotoes>
          {!coleta.confirmadaPelaDoadora && <Botao titulo="Posso nesse dia" carregando={confirmando} aoPressionar={possoNesseDia} />}
          <Botao titulo="Não posso nesse dia" variante="secundario" carregando={pedindoData} aoPressionar={naoPossoNesseDia} />
        </GrupoBotoes>
      )}

      {ehEquipe && emAberto && (
        <GrupoBotoes>
          {status === 'agendada' && <Botao titulo={coleta.tipo === 'entrega_kit' ? 'Registrar entrega' : 'Registrar coleta'} aoPressionar={() => navigation.navigate('RegistrarColeta', { coletaId })} />}
          <Botao
            titulo={status === 'agendada' ? 'Remarcar' : 'Agendar'}
            variante={status === 'agendada' ? 'secundario' : 'principal'}
            aoPressionar={() => navigation.navigate('AgendarColeta', { coletaId })}
          />
          <Botao titulo={status === 'solicitada' ? 'Cancelar pedido' : coleta.tipo === 'entrega_kit' ? 'Cancelar entrega' : 'Cancelar coleta'} variante="perigo" carregando={cancelando} aoPressionar={cancelar} />
        </GrupoBotoes>
      )}
      {ehEquipe && (
        // Em grupo próprio, com espaço acima: sem isso ficava colado no botão anterior.
        <View style={estilos.acaoFinal}>
          <GrupoBotoes>
            <Botao titulo="Ver cadastro da doadora" variante="secundario" aoPressionar={() => navigation.navigate('DoadoraDetalhe', { doadoraId: coleta.doadora.id })} />
          </GrupoBotoes>
        </View>
      )}
    </Tela>
  );
}

/** Registro da coleta (UC12) e resultado do laboratório (UC17). */
function Registro({ coleta }: { coleta: Coleta }) {
  const r = coleta.registro!;
  return (
    <>
      <Text style={estilos.secao}>{coleta.tipo === 'entrega_kit' ? 'Entrega' : 'Registro da coleta'}</Text>
      <View style={estilos.cartao}>
        <Dado rotulo="Realizada em" valor={r.dataRealizada && isoParaDataBr(r.dataRealizada)} />
        <Dado rotulo="Volume" valor={volumeMl(r.volumeMl)} />
        <Dado rotulo="Frasco" valor={r.numeroFrasco && `${r.numeroFrasco}${r.tipoFrasco ? ` · ${rotuloDe(TIPOS_FRASCO, r.tipoFrasco)}` : ''}`} />
        <Dado rotulo="1ª ordenha" valor={r.dataPrimeiraColeta && isoParaDataBr(r.dataPrimeiraColeta)} />
        <Dado rotulo="Armazenamento" valor={[rotuloDe(FREEZERS, r.freezer), rotuloDe(GAVETAS, r.gaveta), r.numeroCaixa && `Caixa ${r.numeroCaixa}`].filter(Boolean).join(' · ')} />
        <Dado rotulo="Conformidade" valor={rotuloDe(CONFORMIDADES, r.statusConformidade)} cor={r.statusConformidade === 'descartado' ? 'vermelho' : 'verde'} />
        <Dado rotulo="Volume descartado" valor={volumeMl(r.volumeDescartadoMl)} />
        <Dado rotulo="Pasteurização" valor={r.dataPasteurizacao && isoParaDataBr(r.dataPasteurizacao)} />
        <Dado
          rotulo="Laboratório"
          valor={r.aguardandoExames ? 'Aguardando os exames da doadora' : r.resultadoLaboratorio && NOME_RESULTADO_LAB[r.resultadoLaboratorio]}
          cor={r.resultadoLaboratorio ? COR_RESULTADO[r.resultadoLaboratorio] : undefined}
        />
        <Dado rotulo="Observações" valor={r.observacoes} />
      </View>
    </>
  );
}

/** UC17: resultado da análise de acidez, registrado dias depois da coleta. */
function ResultadoLaboratorio({ coleta, aoSalvar }: { coleta: Coleta; aoSalvar: () => Promise<void> }) {
  const registro = coleta.registro!;
  const jaTemResultado = registro.resultadoLaboratorio !== 'aguardando';
  const [corrigindo, setCorrigindo] = useState(false);
  const [data, setData] = useState(isoParaDataBr(registro.dataPasteurizacao ?? hojeIso()));
  const [erroData, setErroData] = useState<string | undefined>();
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState<'aproveitado' | 'descartado' | null>(null);

  if (jaTemResultado && !corrigindo) {
    return <Botao titulo="Corrigir resultado do laboratório" variante="secundario" aoPressionar={() => setCorrigindo(true)} />;
  }

  async function salvar(resultado: 'aproveitado' | 'descartado') {
    if (salvando) return; // evita clique duplo
    const iso = dataBrParaIso(data);
    if (!iso || dataNoFuturo(iso)) {
      setErroData('Informe a data da pasteurização (hoje ou antes).');
      return;
    }
    setErro(null);
    setSalvando(resultado);
    try {
      await registrarResultado(registro.id, { resultadoLaboratorio: resultado, dataPasteurizacao: iso });
      setCorrigindo(false);
      await aoSalvar();
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setSalvando(null);
    }
  }

  return (
    <View style={estilos.laboratorio}>
      <Text style={estilos.secao}>Resultado do laboratório</Text>
      <Text style={estilos.ajuda}>Depois da pasteurização, registre se o frasco foi aproveitado ou precisou ser descartado na análise de acidez (Dornic).</Text>
      {registro.aguardandoExames && (
        // Coleta liberada com exames a atualizar (decisão de 2026-11-19): o backend também recusa (422).
        <Mensagem tipo="aviso" texto="A doadora ainda não enviou os exames atualizados. Este leite só pode ser aproveitado depois que ela for considerada apta. O descarte pode ser registrado." />
      )}
      {erro && <Mensagem texto={erro} />}
      <Campo
        rotulo="Data da pasteurização"
        value={data}
        onChangeText={(t) => {
          setData(mascaraData(t));
          setErroData(undefined);
        }}
        placeholder="dd/mm/aaaa"
        keyboardType="number-pad"
        erro={erroData}
        obrigatorio
      />
      <GrupoBotoes>
        <Botao titulo="Aproveitado" carregando={salvando === 'aproveitado'} desabilitado={registro.aguardandoExames} aoPressionar={() => salvar('aproveitado')} />
        <Botao titulo="Descartado" variante="perigo" carregando={salvando === 'descartado'} aoPressionar={() => salvar('descartado')} />
      </GrupoBotoes>
    </View>
  );
}

const estilos = StyleSheet.create({
  acaoFinal: { marginTop: 12 },
  cabecalho: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12 },
  titulo: { flex: 1, fontFamily: fontes.titulo, fontSize: 22, color: cores.tinta },
  cartao: { backgroundColor: cores.branco, borderRadius: raio.medio, borderWidth: 1, borderColor: cores.borda, paddingHorizontal: 16, paddingVertical: 8, marginBottom: 12 },
  secao: { ...rotuloMaiusculo, marginTop: 8, marginBottom: 8 },
  ajuda: { fontFamily: fontes.texto, fontSize: 13, color: cores.tintaSuave, lineHeight: 19, marginBottom: 10 },
  laboratorio: { marginBottom: 12 },
});
