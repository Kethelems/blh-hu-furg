import { useLayoutEffect, useState } from 'react';
import { Botao } from '../componentes/Botao';
import { Campo } from '../componentes/Campo';
import { LadoALado } from '../componentes/LadoALado';
import { Mensagem } from '../componentes/Mensagem';
import { Opcoes } from '../componentes/Opcoes';
import { Carregando, ErroAoCarregar, Tela } from '../componentes/Tela';
import { dataBrParaIso, dataNoFuturo, hojeIso, isoParaDataBr, mascaraData, numeroBrParaNumero, textoOuNulo } from '../formularios/conversores';
import { mensagemDeErro, useAvisoAoSair, useCarregar } from '../hooks';
import { PropsTela } from '../navegacao';
import { buscarColeta, registrarColeta } from '../services/coletas';
import { buscarDoadora } from '../services/doadoras';
import { CONFORMIDADES, Coleta, FREEZERS, GAVETAS, RegistroColeta, TIPOS_FRASCO } from '../tipos';

type Conformidade = NonNullable<RegistroColeta['statusConformidade']>;

/** UC12: registrar a coleta, como no protótipo. */
export function RegistrarColetaScreen({ navigation, route }: PropsTela<'RegistrarColeta'>) {
  const { coletaId } = route.params;
  // Na coleta de leite, busca também o dia em que a doadora começou o frasco, para já preencher
  // a "Data da 1ª ordenha" (decisão da autora em 2026-11-19).
  const { dados, erro, recarregar } = useCarregar(async () => {
    const encontrada = await buscarColeta(coletaId);
    const doadora = encontrada.tipo === 'coleta_leite' ? await buscarDoadora(encontrada.doadora.id) : null;
    return { coleta: encontrada, inicioFrasco: doadora?.dataInicioFrasco ?? null };
  });
  const coleta = dados?.coleta;

  // A mesma tela registra coleta de leite e entrega de kit: o título acompanha o tipo da visita.
  useLayoutEffect(() => {
    if (coleta) navigation.setOptions({ title: coleta.tipo === 'entrega_kit' ? 'Registrar entrega do kit' : 'Registrar coleta' });
  }, [coleta?.tipo, navigation]);

  if (erro && !coleta) return <ErroAoCarregar mensagem={erro} aoTentarDeNovo={recarregar} />;
  if (!coleta) return <Carregando />;
  return <FormularioRegistro coleta={coleta} inicioFrasco={dados?.inicioFrasco ?? null} aoSalvar={() => navigation.goBack()} />;
}

/**
 * Entrega de kit só tem data e observações (sem dados de leite). Coleta de leite tem volume, frasco,
 * armazenamento e conformidade; o resultado do laboratório é registrado depois (UC17).
 */
function FormularioRegistro({ coleta, inicioFrasco, aoSalvar }: { coleta: Coleta; inicioFrasco: string | null; aoSalvar: () => void }) {
  const ehLeite = coleta.tipo === 'coleta_leite';
  const [v, setV] = useState({
    dataRealizada: isoParaDataBr(hojeIso()),
    volumeMl: '',
    numeroFrasco: '',
    tipoFrasco: null as RegistroColeta['tipoFrasco'],
    dataPrimeiraColeta: inicioFrasco ? isoParaDataBr(inicioFrasco) : '',
    freezer: 'freezer1' as RegistroColeta['freezer'], // o BLH tem um freezer só
    gaveta: null as RegistroColeta['gaveta'],
    numeroCaixa: '',
    statusConformidade: 'conforme' as Conformidade,
    volumeDescartadoMl: '',
    observacoes: '',
  });
  const [erros, setErros] = useState<Partial<Record<keyof typeof v, string>>>({});
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [alterado, setAlterado] = useState(false);
  useAvisoAoSair(alterado && !salvando);

  function alterar<C extends keyof typeof v>(campo: C, valor: (typeof v)[C]) {
    setV((atual) => ({ ...atual, [campo]: valor }));
    setErros((e) => ({ ...e, [campo]: undefined }));
    setAlterado(true);
  }

  /** Mesmas regras do backend, para o erro aparecer no campo. */
  function validar() {
    const e: typeof erros = {};
    const realizada = dataBrParaIso(v.dataRealizada);
    if (!realizada || dataNoFuturo(realizada)) e.dataRealizada = `Informe a data da ${ehLeite ? 'coleta' : 'entrega'} (hoje ou antes).`;
    if (ehLeite) {
      const volume = numeroBrParaNumero(v.volumeMl);
      if (volume === null || Number.isNaN(volume) || volume <= 0) e.volumeMl = 'Informe o volume coletado, em ml.';
      if (!v.numeroFrasco.trim()) e.numeroFrasco = 'Informe o número do frasco.';
      if (!v.tipoFrasco) e.tipoFrasco = 'Escolha o tipo do frasco.';
      if (v.dataPrimeiraColeta) {
        const primeira = dataBrParaIso(v.dataPrimeiraColeta);
        if (!primeira || (realizada && primeira > realizada)) e.dataPrimeiraColeta = 'A 1ª ordenha deve ser uma data até o dia da coleta.';
      }
      if (v.statusConformidade === 'descartado') {
        const descartado = numeroBrParaNumero(v.volumeDescartadoMl);
        if (descartado === null || Number.isNaN(descartado) || descartado <= 0) e.volumeDescartadoMl = 'Informe o volume descartado, em ml.';
        else if (volume !== null && descartado > volume) e.volumeDescartadoMl = 'Não pode ser maior que o volume coletado.';
      }
    }
    setErros(e);
    return Object.keys(e).length === 0;
  }

  async function salvar() {
    if (salvando || !validar()) return;
    setErro(null);
    setSalvando(true);
    const comum = { dataRealizada: dataBrParaIso(v.dataRealizada), observacoes: textoOuNulo(v.observacoes) };
    const leite = ehLeite
      ? {
          volumeMl: numeroBrParaNumero(v.volumeMl),
          numeroFrasco: v.numeroFrasco.trim(),
          tipoFrasco: v.tipoFrasco,
          dataPrimeiraColeta: v.dataPrimeiraColeta ? dataBrParaIso(v.dataPrimeiraColeta) : null,
          freezer: v.freezer,
          gaveta: v.gaveta,
          numeroCaixa: textoOuNulo(v.numeroCaixa),
          statusConformidade: v.statusConformidade,
          volumeDescartadoMl: v.statusConformidade === 'descartado' ? numeroBrParaNumero(v.volumeDescartadoMl) : null,
        }
      : {};
    try {
      await registrarColeta(coleta.id, { ...comum, ...leite });
      setAlterado(false);
      aoSalvar();
    } catch (e) {
      setErro(mensagemDeErro(e));
      setSalvando(false);
    }
  }

  return (
    <Tela rodape={<Botao titulo="Salvar registro" aoPressionar={salvar} carregando={salvando} />} avisoRodape={erro && <Mensagem texto={erro} />}>
      <Mensagem tipo="info" texto={`${coleta.doadora.nome}${coleta.doadora.matricula ? ` · matrícula ${coleta.doadora.matricula}` : ''}\n${coleta.endereco ?? coleta.nomePosto ?? ''}`} />

      <Campo rotulo={ehLeite ? 'Data da coleta' : 'Data da entrega'} value={v.dataRealizada} onChangeText={(t) => alterar('dataRealizada', mascaraData(t))} placeholder="dd/mm/aaaa" keyboardType="number-pad" erro={erros.dataRealizada} obrigatorio />

      {!ehLeite && <Mensagem tipo="info" texto="Entrega inicial de frascos e etiquetas: sem leite para registrar. Ao salvar, a doadora passa a poder informar disponibilidade de leite." />}

      {ehLeite && (
        <>
          <LadoALado>
            <Campo rotulo="Volume (ml)" value={v.volumeMl} onChangeText={(t) => alterar('volumeMl', t)} keyboardType="decimal-pad" placeholder="150" erro={erros.volumeMl} obrigatorio />
            <Campo rotulo="Nº do frasco" value={v.numeroFrasco} onChangeText={(t) => alterar('numeroFrasco', t)} placeholder="001/10/26" dica="Nº/mês/ano, recomeça em 001 a cada mês" erro={erros.numeroFrasco} maxLength={20} obrigatorio />
          </LadoALado>
          <Opcoes rotulo="Tipo de frasco" opcoes={TIPOS_FRASCO} valor={v.tipoFrasco} aoMudar={(t) => alterar('tipoFrasco', t)} erro={erros.tipoFrasco} obrigatorio />
          <Campo
            rotulo="Data da 1ª ordenha"
            value={v.dataPrimeiraColeta}
            onChangeText={(t) => alterar('dataPrimeiraColeta', mascaraData(t))}
            placeholder="dd/mm/aaaa"
            keyboardType="number-pad"
            erro={erros.dataPrimeiraColeta}
            dica={inicioFrasco ? 'Preenchida com o dia que a doadora informou no app.' : undefined}
          />
          <Opcoes rotulo="Freezer" opcoes={FREEZERS} valor={v.freezer} aoMudar={(t) => alterar('freezer', t)} />
          <Opcoes rotulo="Gaveta" opcoes={GAVETAS} valor={v.gaveta} aoMudar={(t) => alterar('gaveta', t)} />
          <Campo rotulo="Nº da caixa" value={v.numeroCaixa} onChangeText={(t) => alterar('numeroCaixa', t)} maxLength={20} />
          <Opcoes<Conformidade> rotulo="Conformidade" opcoes={CONFORMIDADES} valor={v.statusConformidade} aoMudar={(t) => t && alterar('statusConformidade', t)} obrigatorio />
          {v.statusConformidade === 'descartado' && (
            <Campo rotulo="Volume descartado (ml)" value={v.volumeDescartadoMl} onChangeText={(t) => alterar('volumeDescartadoMl', t)} keyboardType="decimal-pad" erro={erros.volumeDescartadoMl} obrigatorio />
          )}
        </>
      )}

      <Campo rotulo="Observações (opcional)" value={v.observacoes} onChangeText={(t) => alterar('observacoes', t)} multiline maxLength={500} />
      {ehLeite && <Mensagem tipo="info" texto="O resultado do laboratório é registrado depois da pasteurização, no detalhe da coleta." />}
    </Tela>
  );
}
