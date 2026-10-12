import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Botao } from '../componentes/Botao';
import { Campo } from '../componentes/Campo';
import { LadoALado } from '../componentes/LadoALado';
import { Mensagem } from '../componentes/Mensagem';
import { Tela } from '../componentes/Tela';
import { avisar } from '../dialogos';
import { dataBrParaIso, hojeIso, isoParaDataBr, mascaraData, mascaraHora, numeroBrParaNumero, numeroParaTextoBr, textoOuNulo } from '../formularios/conversores';
import { Secao } from '../formularios/Formularios';
import { mensagemDeErro, useAvisoAoSair } from '../hooks';
import { PropsTela } from '../navegacao';
import { buscarSugestaoRota, criarRelatorioRota } from '../services/relatoriosRota';
import { cores } from '../theme';
import { fontes } from '../tipografia';

type Caixa = { chave: number; numero: string; saida: string; chegada: string };

const MAXIMO_CAIXAS = 10; // mesmo limite da API

/** Número digitado: vazio = null; texto que não é número = NaN (vira erro no campo). */
const numero = (texto: string) => numeroBrParaNumero(texto);
const invalido = (valor: number | null) => valor !== null && Number.isNaN(valor);

/**
 * Relatório da rota (UC18), no fim da rota do dia. Visitas e volume vêm preenchidos com as
 * coletas em casa registradas na data (a equipe pode corrigir).
 */
export function NovoRelatorioRotaScreen({ navigation }: PropsTela<'NovoRelatorioRota'>) {
  const [data, setData] = useState(isoParaDataBr(hojeIso()));
  const [placa, setPlaca] = useState('');
  const [profissional1, setProfissional1] = useState('');
  const [profissional2, setProfissional2] = useState('');
  const [kmInicial, setKmInicial] = useState('');
  const [kmFinal, setKmFinal] = useState('');
  const [horaSaida, setHoraSaida] = useState('');
  const [horaRetorno, setHoraRetorno] = useState('');
  const [tempSaida, setTempSaida] = useState('');
  const [tempChegada, setTempChegada] = useState('');
  const [visitas, setVisitas] = useState('');
  const [volume, setVolume] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const proximaChave = useRef(2);
  const [caixas, setCaixas] = useState<Caixa[]>([{ chave: 1, numero: '1', saida: '', chegada: '' }]);
  const [erros, setErros] = useState<Record<string, string | undefined>>({});
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [alterado, setAlterado] = useState(false);
  // Visitas e volume editados à mão não são sobrescritos pela sugestão.
  const editouTotais = useRef(false);

  useAvisoAoSair(alterado && !enviando);
  const dataIso = dataBrParaIso(data);

  // Sugestão de visitas e volume sempre que a data muda (até a equipe editar esses campos).
  useEffect(() => {
    if (!dataIso || editouTotais.current) return;
    buscarSugestaoRota(dataIso)
      .then((s) => {
        if (editouTotais.current) return;
        setVisitas(String(s.totalVisitasEfetuadas));
        setVolume(numeroParaTextoBr(s.volumeTotalLeiteMl));
      })
      .catch(() => undefined); // sem sugestão, a equipe digita
  }, [dataIso]);

  const alterar = (set: (v: string) => void, campo: string) => (valor: string) => {
    set(valor);
    setAlterado(true);
    setErros((e) => ({ ...e, [campo]: undefined }));
  };
  const alterarTotal = (set: (v: string) => void, campo: string) => (valor: string) => {
    editouTotais.current = true;
    alterar(set, campo)(valor);
  };

  function alterarCaixa(chave: number, campo: 'numero' | 'saida' | 'chegada', valor: string) {
    setCaixas((atuais) => atuais.map((c) => (c.chave === chave ? { ...c, [campo]: valor } : c)));
    setAlterado(true);
    setErros((e) => ({ ...e, [`caixa${chave}`]: undefined }));
  }

  function validar() {
    const encontrados: Record<string, string | undefined> = {};
    if (!dataIso) encontrados.data = 'Informe a data (dd/mm/aaaa).';
    else if (dataIso > hojeIso()) encontrados.data = 'A data da rota não pode ser no futuro.';
    if (!profissional1.trim()) encontrados.profissional1 = 'Informe quem fez a rota.';
    const [ki, kf] = [numero(kmInicial), numero(kmFinal)];
    if (invalido(ki)) encontrados.kmInicial = 'Só números.';
    if (invalido(kf)) encontrados.kmFinal = 'Só números.';
    else if (ki !== null && kf !== null && !invalido(ki) && kf < ki) encontrados.kmFinal = 'Não pode ser menor que a inicial.';
    if (horaSaida && horaSaida.length !== 5) encontrados.horaSaida = 'Use HH:MM.';
    if (horaRetorno && horaRetorno.length !== 5) encontrados.horaRetorno = 'Use HH:MM.';
    else if (horaSaida.length === 5 && horaRetorno.length === 5 && horaRetorno < horaSaida) encontrados.horaRetorno = 'Não pode ser antes da saída.';
    for (const [campo, texto] of [['tempSaida', tempSaida], ['tempChegada', tempChegada], ['visitas', visitas], ['volume', volume]] as const) {
      if (invalido(numero(texto))) encontrados[campo] = 'Só números.';
    }
    for (const c of caixas) if ([c.numero, c.saida, c.chegada].some((t) => invalido(numero(t)))) encontrados[`caixa${c.chave}`] = 'Use só números (ex.: -2 ou 4,5).';
    setErros(encontrados);
    return Object.values(encontrados).every((v) => v === undefined);
  }

  async function salvar() {
    if (enviando) return;
    if (!validar()) {
      setErroEnvio('Confira os campos destacados.');
      return;
    }
    setErroEnvio(null);
    setEnviando(true);
    try {
      await criarRelatorioRota({
        data: dataIso,
        placaVeiculo: textoOuNulo(placa),
        profissional1: profissional1.trim(),
        profissional2: textoOuNulo(profissional2),
        kmInicial: numero(kmInicial),
        kmFinal: numero(kmFinal),
        horaSaida: textoOuNulo(horaSaida),
        horaRetorno: textoOuNulo(horaRetorno),
        temperaturaSaidaVeiculo: numero(tempSaida),
        temperaturaChegadaVeiculo: numero(tempChegada),
        totalVisitasEfetuadas: numero(visitas),
        volumeTotalLeiteMl: numero(volume),
        observacoes: textoOuNulo(observacoes),
        // Caixa sem nenhum dado não é enviada.
        caixas: caixas
          .filter((c) => c.saida.trim() || c.chegada.trim())
          .map((c) => ({ numero: numero(c.numero), temperaturaSaida: numero(c.saida), temperaturaChegada: numero(c.chegada) })),
      });
      avisar('Pronto!', 'Relatório da rota registrado.');
      navigation.goBack();
    } catch (e) {
      setErroEnvio(mensagemDeErro(e));
      setEnviando(false);
    }
  }

  const decimal = 'numbers-and-punctuation' as const; // permite o sinal de menos nas temperaturas

  return (
    <Tela rodape={<Botao titulo="Salvar relatório" aoPressionar={salvar} carregando={enviando} />} avisoRodape={erroEnvio && <Mensagem texto={erroEnvio} />}>
      <Secao titulo="Rota" />
      <Campo rotulo="Data da rota" obrigatorio value={data} onChangeText={(t) => alterar(setData, 'data')(mascaraData(t))} erro={erros.data} keyboardType="number-pad" maxLength={10} />
      <Campo rotulo="Placa do veículo" value={placa} onChangeText={alterar(setPlaca, 'placa')} placeholder="ABC1D23" autoCapitalize="characters" maxLength={8} />
      <LadoALado>
        <Campo rotulo="Profissional 1" obrigatorio value={profissional1} onChangeText={alterar(setProfissional1, 'profissional1')} erro={erros.profissional1} placeholder="Nome" />
        <Campo rotulo="Profissional 2" value={profissional2} onChangeText={alterar(setProfissional2, 'profissional2')} placeholder="Nome (opcional)" />
      </LadoALado>

      <Secao titulo="Horários e quilometragem" />
      <LadoALado>
        <Campo rotulo="Hora de saída" value={horaSaida} onChangeText={(t) => alterar(setHoraSaida, 'horaSaida')(mascaraHora(t))} erro={erros.horaSaida} placeholder="13:30" keyboardType="number-pad" maxLength={5} />
        <Campo rotulo="Hora de retorno" value={horaRetorno} onChangeText={(t) => alterar(setHoraRetorno, 'horaRetorno')(mascaraHora(t))} erro={erros.horaRetorno} placeholder="17:10" keyboardType="number-pad" maxLength={5} />
      </LadoALado>
      <LadoALado>
        <Campo rotulo="Km inicial" value={kmInicial} onChangeText={alterar(setKmInicial, 'kmInicial')} erro={erros.kmInicial} keyboardType="number-pad" />
        <Campo rotulo="Km final" value={kmFinal} onChangeText={alterar(setKmFinal, 'kmFinal')} erro={erros.kmFinal} keyboardType="number-pad" />
      </LadoALado>

      <Secao titulo="Temperatura do veículo (°C)" />
      <LadoALado>
        <Campo rotulo="Na saída" value={tempSaida} onChangeText={alterar(setTempSaida, 'tempSaida')} erro={erros.tempSaida} placeholder="ex.: 4" keyboardType={decimal} />
        <Campo rotulo="Na chegada" value={tempChegada} onChangeText={alterar(setTempChegada, 'tempChegada')} erro={erros.tempChegada} placeholder="ex.: 5" keyboardType={decimal} />
      </LadoALado>

      <Secao titulo="Caixas térmicas (°C)" />
      {caixas.map((c) => (
        <View key={c.chave} style={estilos.caixa}>
          <View style={estilos.topoCaixa}>
            <Text style={estilos.tituloCaixa}>Caixa {c.numero || '?'}</Text>
            {caixas.length > 1 && (
              <Pressable onPress={() => setCaixas((atuais) => atuais.filter((x) => x.chave !== c.chave))} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Remover caixa ${c.numero}`}>
                <Text style={estilos.remover}>Remover</Text>
              </Pressable>
            )}
          </View>
          <LadoALado>
            <Campo rotulo="Nº" value={c.numero} onChangeText={(t) => alterarCaixa(c.chave, 'numero', t)} keyboardType="number-pad" />
            <Campo rotulo="Na saída" value={c.saida} onChangeText={(t) => alterarCaixa(c.chave, 'saida', t)} placeholder="ex.: -2" keyboardType={decimal} />
            <Campo rotulo="Na chegada" value={c.chegada} onChangeText={(t) => alterarCaixa(c.chave, 'chegada', t)} placeholder="ex.: 1,5" keyboardType={decimal} erro={erros[`caixa${c.chave}`]} />
          </LadoALado>
        </View>
      ))}
      {caixas.length < MAXIMO_CAIXAS && (
        <Pressable
          onPress={() => {
            const chave = proximaChave.current++;
            setCaixas((atuais) => [...atuais, { chave, numero: String(atuais.length + 1), saida: '', chegada: '' }]);
          }}
          style={estilos.adicionar}
          accessibilityRole="button"
        >
          <Text style={estilos.link}>+ Adicionar outra caixa</Text>
        </Pressable>
      )}

      <Secao titulo="Totais do dia" />
      <Text style={estilos.dica}>Preenchidos com as coletas em casa registradas nesta data. Corrija se precisar.</Text>
      <LadoALado>
        <Campo rotulo="Visitas efetuadas" value={visitas} onChangeText={alterarTotal(setVisitas, 'visitas')} erro={erros.visitas} keyboardType="number-pad" />
        <Campo rotulo="Volume de leite (ml)" value={volume} onChangeText={alterarTotal(setVolume, 'volume')} erro={erros.volume} keyboardType="decimal-pad" />
      </LadoALado>
      <Campo rotulo="Observações (opcional)" value={observacoes} onChangeText={alterar(setObservacoes, 'observacoes')} multiline maxLength={500} />
    </Tela>
  );
}

const estilos = StyleSheet.create({
  caixa: { borderWidth: 1, borderColor: cores.borda, borderRadius: 14, padding: 12, marginBottom: 10, backgroundColor: cores.cartao },
  topoCaixa: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  tituloCaixa: { fontFamily: fontes.semiNegrito, fontSize: 14, color: cores.tinta },
  remover: { fontFamily: fontes.semiNegrito, fontSize: 13, color: cores.erro },
  adicionar: { minHeight: 44, justifyContent: 'center', marginBottom: 8 },
  link: { fontFamily: fontes.semiNegrito, fontSize: 14, color: cores.rosaForte },
  dica: { fontFamily: fontes.texto, fontSize: 13, color: cores.tintaSuave, marginBottom: 8 },
});
