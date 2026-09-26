import { Pressable, StyleSheet, Text, View } from 'react-native';
import { cores } from '../theme';
import { fontes, rotuloMaiusculo } from '../tipografia';

interface Opcao<T> {
  valor: T;
  rotulo: string;
}

interface Props<T> {
  rotulo: string;
  opcoes: readonly Opcao<T>[] | readonly string[];
  valor: T | null;
  aoMudar: (valor: T | null) => void;
  erro?: string;
  obrigatorio?: boolean;
}

/**
 * Escolha única entre poucas opções, em "chips" (como no protótipo). Tocar de novo na opção
 * marcada desmarca, o que só vale para campo opcional: volta a "não informado".
 * Aceita lista simples de textos (valor = rótulo) ou pares { valor, rotulo } (enums do banco).
 */
export function Opcoes<T extends string | boolean>({ rotulo, opcoes, valor, aoMudar, erro, obrigatorio }: Props<T>) {
  const lista = opcoes.map((o) => (typeof o === 'string' ? { valor: o as unknown as T, rotulo: o } : o)) as Opcao<T>[];

  return (
    <View style={estilos.bloco} accessibilityRole="radiogroup" accessibilityLabel={rotulo}>
      <Text style={estilos.rotulo}>
        {rotulo}
        {obrigatorio && <Text style={estilos.obrigatorio}> *</Text>}
      </Text>
      <View style={estilos.linha}>
        {lista.map((opcao) => {
          const marcada = opcao.valor === valor;
          return (
            <Pressable
              key={String(opcao.valor)}
              onPress={() => aoMudar(marcada && !obrigatorio ? null : opcao.valor)}
              hitSlop={{ top: 2, bottom: 2 }} // 44 px de altura + 4 px de toque = 48 px (mínimo do Android)
              style={[estilos.chip, marcada && estilos.chipMarcado, erro ? estilos.chipComErro : null]}
              accessibilityRole="radio"
              accessibilityState={{ checked: marcada }}
              accessibilityLabel={opcao.rotulo}
            >
              <Text style={[estilos.textoChip, marcada && estilos.textoChipMarcado]}>{opcao.rotulo}</Text>
            </Pressable>
          );
        })}
      </View>
      {erro && <Text style={estilos.erro}>{erro}</Text>}
    </View>
  );
}

const SIM_NAO = [
  { valor: true, rotulo: 'Sim' },
  { valor: false, rotulo: 'Não' },
] as const;

/** Pergunta de sim/não (condições de moradia, hábitos). */
export function SimNao(props: Omit<Props<boolean>, 'opcoes'>) {
  return <Opcoes<boolean> {...props} opcoes={SIM_NAO} />;
}

const estilos = StyleSheet.create({
  bloco: { marginBottom: 14 },
  rotulo: { ...rotuloMaiusculo, marginBottom: 8 },
  obrigatorio: { color: cores.erro },
  linha: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 16,
    minHeight: 44, // área de toque mínima recomendada
    justifyContent: 'center',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: cores.bordaCampo,
    backgroundColor: cores.cartao,
  },
  chipMarcado: { backgroundColor: cores.rosaForte, borderColor: cores.rosaForte },
  chipComErro: { borderColor: cores.erro, borderWidth: 2 },
  textoChip: { color: cores.tinta, fontFamily: fontes.texto, fontSize: 14 },
  textoChipMarcado: { color: cores.branco, fontFamily: fontes.semiNegrito },
  erro: { color: cores.erro, fontFamily: fontes.medio, fontSize: 13, marginTop: 6 },
});
