import { ReactNode, useEffect, useRef } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { cores } from '../theme';
import { Botao } from './Botao';
import { useEstiloConteudo, useModoPC } from './LayoutWeb';
import { useAjusteTeclado } from '../hooks';
import { fontes } from '../tipografia';

/** Largura máxima do conteúdo (RNF01). */
export const LARGURA_MAXIMA = 900;

/**
 * Área rolável padrão; o teclado não cobre o campo em edição. avisoRodape: mensagem logo acima dos
 * botões do rodapé (ex.: erro ao salvar), visível em qualquer ponto da rolagem. chaveRolagem: quando
 * muda, volta ao topo (ex.: a etapa do cadastro; sem isso a etapa nova abriria no meio da página).
 */
export function Tela({
  children,
  rodape,
  avisoRodape,
  larga,
  chaveRolagem,
}: {
  children: ReactNode;
  rodape?: ReactNode;
  avisoRodape?: ReactNode;
  larga?: boolean;
  chaveRolagem?: string | number;
}) {
  // larga: painel e listas usam mais largura no PC.
  const posicao = useEstiloConteudo(larga);
  const modoPC = useModoPC();
  const ajusteTeclado = useAjusteTeclado();
  const rolagem = useRef<ScrollView>(null);
  useEffect(() => {
    rolagem.current?.scrollTo({ y: 0, animated: false });
  }, [chaveRolagem]);
  return (
    <SafeAreaView style={estilos.tela} edges={['bottom']}>
      <KeyboardAvoidingView style={estilos.flex} {...ajusteTeclado}>
        <ScrollView ref={rolagem} contentContainerStyle={[estilos.conteudo, posicao]} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
        {rodape && (
          <View style={[estilos.rodape, posicao]}>
            {avisoRodape}
            {/* No PC, os botões do rodapé ficam lado a lado. */}
            <View style={modoPC ? estilos.botoesPC : estilos.botoes}>{rodape}</View>
          </View>
        )}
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
  botoes: { gap: 10 },
  botoesPC: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16, backgroundColor: cores.creme },
  mensagem: { fontFamily: fontes.texto, fontSize: 15, color: cores.tinta, textAlign: 'center', lineHeight: 22 },
});
