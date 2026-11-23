import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { dataBrParaIso, dataNoFuturo, diaMes, hojeIso, isoParaDataBr, mascaraData, somarDias } from '../formularios/conversores';
import { mensagemDeErro } from '../hooks';
import { informarInicioFrasco } from '../services/doadoras';
import { cores, raio, selos } from '../theme';
import { fontes, rotuloMaiusculo } from '../tipografia';
import { Botao } from './Botao';
import { Campo } from './Campo';
import { Mensagem } from './Mensagem';

/** O leite vale 15 dias a partir do primeiro dia no frasco; o lembrete vai 3 dias antes (backend). */
export const DIAS_VALIDADE_LEITE = 15;
const DIAS_ALERTA = 3;

/** Quantos dias faltam para o leite vencer (negativo = já passou) e o dia do vencimento. */
export function validadeDoLeite(inicioIso: string, hoje = hojeIso()) {
  const vence = somarDias(inicioIso, DIAS_VALIDADE_LEITE);
  const faltam = Math.round((Date.parse(vence) - Date.parse(hoje)) / 86_400_000);
  return { vence, faltam };
}

interface Props {
  doadoraId: number;
  inicioFrasco: string | null;
  /** Depois de salvar, a Home busca o cadastro de novo. */
  aoSalvar: () => Promise<void> | void;
}

/**
 * Validade do leite no frasco (pedido da equipe do BLH, decisão da autora em 2026-11-19). Depois de
 * receber o kit, a doadora informa o dia em que começou a guardar o leite; o cartão mostra até
 * quando ele vale. Quando a equipe registra a coleta, a data some e ela informa a do próximo frasco.
 */
export function CartaoFrasco({ doadoraId, inicioFrasco, aoSalvar }: Props) {
  const [editando, setEditando] = useState(false);
  const [data, setData] = useState(isoParaDataBr(inicioFrasco ?? hojeIso()));
  const [erroData, setErroData] = useState<string | undefined>();
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  async function salvar() {
    if (salvando) return;
    const iso = dataBrParaIso(data);
    if (!iso || dataNoFuturo(iso)) {
      setErroData('Informe o dia em que você começou a guardar o leite (hoje ou antes).');
      return;
    }
    setErro(null);
    setSalvando(true);
    try {
      await informarInicioFrasco(doadoraId, iso);
      setEditando(false);
      await aoSalvar();
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setSalvando(false);
    }
  }

  const formulario = (
    <>
      {erro && <Mensagem texto={erro} />}
      <Campo
        rotulo="Comecei a guardar o leite em"
        value={data}
        onChangeText={(t) => {
          setData(mascaraData(t));
          setErroData(undefined);
        }}
        placeholder="dd/mm/aaaa"
        keyboardType="number-pad"
        erro={erroData}
      />
      <Botao titulo="Salvar data" aoPressionar={salvar} carregando={salvando} />
      {inicioFrasco && (
        <Pressable onPress={() => setEditando(false)} accessibilityRole="button" style={estilos.linkBotao}>
          <Text style={estilos.link}>Cancelar</Text>
        </Pressable>
      )}
    </>
  );

  if (!inicioFrasco) {
    return (
      <View style={estilos.cartao}>
        <Text style={estilos.rotulo}>Validade do leite</Text>
        <Text style={estilos.texto}>
          O leite pode ficar no freezer por até {DIAS_VALIDADE_LEITE} dias, contando do primeiro dia no frasco. Informe quando você começou a guardar, e o app avisa antes de vencer.
        </Text>
        {formulario}
      </View>
    );
  }

  const { vence, faltam } = validadeDoLeite(inicioFrasco);
  const tom = faltam < 0 ? 'vermelho' : faltam <= DIAS_ALERTA ? 'ambar' : 'verde';
  const situacao =
    faltam < 0
      ? `Passou dos ${DIAS_VALIDADE_LEITE} dias. Fale com a equipe do BLH antes de entregar.`
      : faltam === 0
        ? 'Vence hoje. Peça a coleta e fale com a equipe do BLH.'
        : `Vale até ${diaMes(vence)}: ${faltam === 1 ? 'falta 1 dia' : `faltam ${faltam} dias`}.`;

  return (
    <View style={estilos.cartao}>
      <Text style={estilos.rotulo}>Validade do leite</Text>
      <Text style={estilos.texto}>Guardando leite desde {isoParaDataBr(inicioFrasco)}.</Text>
      <View style={[estilos.selo, { backgroundColor: selos[tom].fundo }]}>
        <Ionicons name={tom === 'verde' ? 'time-outline' : 'alert-circle-outline'} size={18} color={selos[tom].texto} />
        <Text style={[estilos.textoSelo, { color: selos[tom].texto }]}>{situacao}</Text>
      </View>
      {editando ? (
        formulario
      ) : (
        <Pressable onPress={() => setEditando(true)} accessibilityRole="button" style={estilos.linkBotao}>
          <Text style={estilos.link}>Corrigir a data</Text>
        </Pressable>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  cartao: { backgroundColor: cores.branco, borderRadius: raio.medio, borderWidth: 1, borderColor: cores.borda, padding: 16, marginBottom: 12, gap: 6 },
  rotulo: { ...rotuloMaiusculo },
  texto: { fontFamily: fontes.texto, fontSize: 14, color: cores.tinta, lineHeight: 20 },
  selo: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: raio.pequeno, paddingVertical: 10, paddingHorizontal: 12 },
  textoSelo: { flex: 1, fontFamily: fontes.semiNegrito, fontSize: 14, lineHeight: 19 },
  linkBotao: { minHeight: 40, justifyContent: 'center', alignSelf: 'flex-start' },
  link: { fontFamily: fontes.semiNegrito, fontSize: 14, color: cores.rosaForte, textDecorationLine: 'underline' },
});
