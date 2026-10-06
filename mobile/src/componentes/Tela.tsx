import { ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { cores } from '../theme';
import { Botao } from './Botao';
import { useEstiloConteudo, useModoPC } from './LayoutWeb';
import { fontes } from '../tipografia';

/** Largura máxima do conteúdo (RNF01). */
export const LARGURA_MAXIMA = 900;

/** Área rolável padrão; o teclado não cobre o campo em edição. */
export function Tela({ children, rodape, larga }: { children: ReactNode; rodape?: ReactNode; larga?: boolean }) {
  // larga: painel e listas usam mais largura no PC.
  const posicao = useEstiloConteudo(larga);
  const modoPC = useModoPC();
  return (
    <SafeAreaView style={estilos.tela} edges={['bottom']}>
      <KeyboardAvoidingView style={estilos.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={[estilos.conteudo, posicao]} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
        {/* No PC, os botões do rodapé ficam lado a lado. */}
        {rodape && <View style={[estilos.rodape, posicao, modoPC && estilos.rodapePC]}>{rodape}</View>}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Indicador de carregamento. */
export function Carregando() {
  return (
    <View style={estilos.centro}>
      <ActivityIndicator size="large" color={cores.rosaForte} accessibilityLabel="Carregando" />
    </View>
  );
}

/** Erro ao carregar, com "Tentar de novo". */
export function ErroAoCarregar({ mensagem, aoTentarDeNovo }: { mensagem: string; aoTentarDeNovo: () => void }) {
  return (
    <View style={estilos.centro}>
      <Text style={estilos.mensagem}>{mensagem}</Text>
      <Botao titulo="Tentar de novo" aoPressionar={aoTentarDeNovo} />
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.creme },
  flex: { flex: 1 },
  conteudo: { padding: 20, paddingBottom: 32 },
  rodape: { paddingHorizontal: 20, paddingVertical: 12, gap: 10, borderTopWidth: 1, borderTopColor: cores.borda },
  rodapePC: { flexDirection: 'row', alignItems: 'center' },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16, backgroundColor: cores.creme },
  mensagem: { fontFamily: fontes.texto, fontSize: 15, color: cores.tinta, textAlign: 'center', lineHeight: 22 },
});
