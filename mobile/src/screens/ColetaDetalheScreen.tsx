import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Botao } from '../componentes/Botao';
import { Campo } from '../componentes/Campo';
import { CartaoHorario, Dado, SeloColeta, horarioDaRota, ondeColeta, quandoColeta } from '../componentes/Coletas';
import { Mensagem } from '../componentes/Mensagem';
import { GrupoBotoes } from '../componentes/LayoutWeb';
import { Carregando, ErroAoCarregar, Tela } from '../componentes/Tela';
import { confirmar } from '../dialogos';
import { dataBrParaIso, dataNoFuturo, hojeIso, isoParaDataBr, mascaraData } from '../formularios/conversores';
import { mensagemDeErro, useCarregar } from '../hooks';
import { PropsTela } from '../navegacao';
import { buscarColeta, cancelarColeta, registrarResultado } from '../services/coletas';
import { useSessao } from '../sessao/SessaoContext';
import { cores, raio } from '../theme';
import { CONFORMIDADES, Coleta, FREEZERS, GAVETAS, NOME_RESULTADO_LAB, NOME_TIPO_COLETA, POSTOS, TIPOS_FRASCO, rotuloDe } from '../tipos';
import { fontes, rotuloMaiusculo } from '../tipografia';

/** Resultado do laboratório pelo significado: aguardando = âmbar, aproveitado = verde, descartado = vermelho. */
const COR_RESULTADO = { aguardando: 'ambar', aproveitado: 'verde', descartado: 'vermelho' } as const;

const ml = (valor: number | null) => (valor === null ? null : `${String(valor).replace('.', ',')} ml`);

/**
 * Detalhe de uma coleta. A doadora só vê; a equipe age conforme a situação:
 * a agendar → agendar/cancelar; agendada → registrar/remarcar/cancelar;
 * realizada (leite) → resultado do laboratório, que é um passo SEPARADO do registro (UC17).
 */
export function ColetaDetalheScreen({ navigation, route }: PropsTela<'ColetaDetalhe'>) {
  const { coletaId } = route.params;
  const { usuario } = useSessao();
  const ehEquipe = usuario?.perfil === 'equipe';
  const { dados: coleta, erro, carregando, recarregar } = useCarregar(() => buscarColeta(coletaId));
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  const [cancelando, setCancelando] = useState(false);

  if (carregando && !coleta) return <Carregando />;
  if (erro && !coleta) return <ErroAoCarregar mensagem={erro} aoTentarDeNovo={recarregar} />;
  if (!coleta) return null;

  async function cancelar() {
    const ok = await confirmar({
      titulo: 'Cancelar coleta?',
      mensagem: `A doadora ${coleta!.doadora.nome} será avisada pelo aplicativo. A coleta continua no histórico como cancelada.`,
      confirmar: 'Cancelar coleta',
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

  const posto = POSTOS.find((p) => p.valor === coleta.postoSelecionado);
  const status = coleta.statusColeta;
  const emAberto = status === 'solicitada' || status === 'agendada';

  return (
    <Tela>
      <View style={estilos.cabecalho}>
        <Text style={estilos.titulo}>{NOME_TIPO_COLETA[coleta.tipo]}</Text>
        <SeloColeta status={status} />
      </View>
      {erroAcao && <Mensagem texto={erroAcao} />}

      <View style={estilos.cartao}>
        {ehEquipe && <Dado rotulo="Doadora" valor={`${coleta.doadora.nome}${coleta.doadora.matricula ? ` (${coleta.doadora.matricula})` : ''}`} />}
        {/* Realizada: a data real aparece em "Realizada em"; aqui fica a que tinha sido agendada. */}
        <Dado rotulo={status === 'realizada' || status === 'cancelada' ? 'Agendada para' : 'Quando'} valor={coleta.dataAgendada ? quandoColeta(coleta) : 'A equipe vai agendar'} />
        <Dado rotulo="Onde" valor={ondeColeta(coleta)} />
        <Dado rotulo="Endereço" valor={coleta.localColeta === 'posto' ? posto?.endereco : coleta.endereco} />
        <Dado rotulo="Frascos informados" valor={coleta.quantidadeFrascos} />
        <Dado rotulo="Observações" valor={coleta.observacoes} />
      </View>

      {coleta.localColeta === 'posto' && posto && emAberto && (
        <CartaoHorario titulo="Quando entregar" dias={posto.dias} horario={posto.horario} observacao={posto.observacao} />
      )}
      {coleta.localColeta === 'domiciliar' && !ehEquipe && emAberto && (
        <CartaoHorario titulo="Quando a equipe passa" {...horarioDaRota(coleta.rota)} observacao="Você não escolhe o horário exato: a equipe organiza a rota do dia." />
      )}
      {/* Para a equipe, a regra da rota (RN01) de ESTA coleta, calculada pelo backend. */}
      {ehEquipe && emAberto && <Mensagem tipo="info" texto={`Rota: ${coleta.rota.descricao}.`} />}

      {coleta.registro && <Registro coleta={coleta} />}

      {ehEquipe && status === 'realizada' && coleta.tipo === 'coleta_leite' && coleta.registro && (
        <ResultadoLaboratorio coleta={coleta} aoSalvar={recarregar} />
      )}

      {ehEquipe && emAberto && (
        <GrupoBotoes>
          {status === 'agendada' && <Botao titulo="Registrar coleta" aoPressionar={() => navigation.navigate('RegistrarColeta', { coletaId })} />}
          <Botao
            titulo={status === 'agendada' ? 'Remarcar' : 'Agendar'}
            variante={status === 'agendada' ? 'secundario' : 'principal'}
            aoPressionar={() => navigation.navigate('AgendarColeta', { coletaId })}
          />
          <Botao titulo={status === 'solicitada' ? 'Cancelar pedido' : 'Cancelar coleta'} variante="perigo" carregando={cancelando} aoPressionar={cancelar} />
        </GrupoBotoes>
      )}
      {ehEquipe && (
        <Botao titulo="Ver cadastro da doadora" variante="secundario" aoPressionar={() => navigation.navigate('DoadoraDetalhe', { doadoraId: coleta.doadora.id })} />
      )}
    </Tela>
  );
}

/** Dados registrados na coleta (UC12) e, depois, o resultado do laboratório (UC17). */
function Registro({ coleta }: { coleta: Coleta }) {
  const r = coleta.registro!;
  return (
    <>
      <Text style={estilos.secao}>{coleta.tipo === 'entrega_kit' ? 'Entrega' : 'Registro da coleta'}</Text>
      <View style={estilos.cartao}>
        <Dado rotulo="Realizada em" valor={r.dataRealizada && isoParaDataBr(r.dataRealizada)} />
        <Dado rotulo="Volume" valor={ml(r.volumeMl)} />
        <Dado rotulo="Frasco" valor={r.numeroFrasco && `${r.numeroFrasco}${r.tipoFrasco ? ` · ${rotuloDe(TIPOS_FRASCO, r.tipoFrasco)}` : ''}`} />
        <Dado rotulo="Nº do atendimento" valor={r.numeroAtendimento} />
        <Dado rotulo="1ª ordenha" valor={r.dataPrimeiraColeta && isoParaDataBr(r.dataPrimeiraColeta)} />
        <Dado rotulo="Armazenamento" valor={[rotuloDe(FREEZERS, r.freezer), rotuloDe(GAVETAS, r.gaveta), r.numeroCaixa && `Caixa ${r.numeroCaixa}`].filter(Boolean).join(' · ')} />
        <Dado rotulo="Conformidade" valor={rotuloDe(CONFORMIDADES, r.statusConformidade)} cor={r.statusConformidade === 'descartado' ? 'vermelho' : 'verde'} />
        <Dado rotulo="Volume descartado" valor={ml(r.volumeDescartadoMl)} />
        <Dado rotulo="Pasteurização" valor={r.dataPasteurizacao && isoParaDataBr(r.dataPasteurizacao)} />
        <Dado rotulo="Laboratório" valor={r.resultadoLaboratorio && NOME_RESULTADO_LAB[r.resultadoLaboratorio]} cor={r.resultadoLaboratorio ? COR_RESULTADO[r.resultadoLaboratorio] : undefined} />
        <Dado rotulo="Observações" valor={r.observacoes} />
      </View>
    </>
  );
}

/**
 * Resultado da análise de acidez pós-pasteurização (UC17), como a tela "Resultado do
 * laboratório" do protótipo. Fica separado do registro: é feito dias depois da coleta.
 */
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
    if (salvando) return; // um resultado por vez (evita clique duplo nos dois botões)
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
        <Botao titulo="Aproveitado" carregando={salvando === 'aproveitado'} aoPressionar={() => salvar('aproveitado')} />
        <Botao titulo="Descartado" variante="perigo" carregando={salvando === 'descartado'} aoPressionar={() => salvar('descartado')} />
      </GrupoBotoes>
    </View>
  );
}

const estilos = StyleSheet.create({
  cabecalho: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12 },
  titulo: { flex: 1, fontFamily: fontes.titulo, fontSize: 22, color: cores.tinta },
  cartao: { backgroundColor: cores.branco, borderRadius: raio.medio, borderWidth: 1, borderColor: cores.borda, paddingHorizontal: 16, paddingVertical: 8, marginBottom: 12 },
  secao: { ...rotuloMaiusculo, marginTop: 8, marginBottom: 8 },
  ajuda: { fontFamily: fontes.texto, fontSize: 13, color: cores.tintaSuave, lineHeight: 19, marginBottom: 10 },
  laboratorio: { marginBottom: 12 },
});
