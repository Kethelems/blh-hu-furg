import { Ionicons } from '@expo/vector-icons';
import { ComponentProps, ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { cores, raio } from '../theme';
import { fontes } from '../tipografia';

type NomeIcone = ComponentProps<typeof Ionicons>['name'];

interface Props {
  icone: NomeIcone;
  titulo: string;
  descricao?: string;
  /** Algo à direita no lugar da seta (ex.: selo de status). */
  direita?: ReactNode;
  aoPressionar?: () => void;
  /** Última linha do grupo: sem a linha divisória embaixo. */
  ultimo?: boolean;
}

/**
 * Linha de lista do protótipo (.list-row): ícone num quadradinho rosa, título, descrição e
 * seta ›. É o "item de lista" padrão dos guias do Android e do iPhone.
 * Usa ícones de verdade (Ionicons) no lugar dos emojis do protótipo.
 */
export function ItemLista({ icone, titulo, descricao, direita, aoPressionar, ultimo }: Props) {
  return (
    <Pressable
      onPress={aoPressionar}
      disabled={!aoPressionar}
      style={({ pressed }) => [estilos.linha, !ultimo && estilos.divisoria, pressed && { opacity: 0.6 }]}
      accessibilityRole={aoPressionar ? 'button' : undefined}
      accessibilityLabel={descricao ? `${titulo}. ${descricao}` : titulo}
    >
      <View style={estilos.icone}>
        <Ionicons name={icone} size={18} color={cores.rosaForte} />
      </View>
      <View style={estilos.textos}>
        <Text style={estilos.titulo}>{titulo}</Text>
        {descricao ? <Text style={estilos.descricao} numberOfLines={2}>{descricao}</Text> : null}
      </View>
      {direita ?? (aoPressionar ? <Ionicons name="chevron-forward" size={16} color={cores.tintaSuave} /> : null)}
    </Pressable>
  );
}

/** Cartão branco que agrupa linhas (.card-solid do protótipo). */
export function GrupoLista({ children }: { children: ReactNode }) {
  return <View style={estilos.grupo}>{children}</View>;
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, minHeight: 56 },
  divisoria: { borderBottomWidth: 1, borderBottomColor: cores.borda },
  // Cores da marca (rosa e vinho): o ícone identifica o item, não indica situação. Contraste 5,8:1.
  icone: { width: 38, height: 38, borderRadius: 12, backgroundColor: cores.rosaClaro, alignItems: 'center', justifyContent: 'center' },
  textos: { flex: 1 },
  titulo: { fontFamily: fontes.semiNegrito, fontSize: 15, color: cores.tinta },
  descricao: { fontFamily: fontes.texto, fontSize: 13, color: cores.tintaSuave, marginTop: 1 },
  grupo: { backgroundColor: cores.branco, borderRadius: raio.medio, borderWidth: 1, borderColor: cores.borda, paddingHorizontal: 16, paddingVertical: 2, marginBottom: 12 },
});
