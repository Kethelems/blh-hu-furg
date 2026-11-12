import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { bairroDaLista, filtrarBairros } from '../bairrosRioGrande';
import { cores, raio } from '../theme';
import { fontes, rotuloMaiusculo } from '../tipografia';
import { Campo } from './Campo';

interface Props {
  valor: string;
  aoMudar: (bairro: string) => void;
  erro?: string;
}

/**
 * Bairro de Rio Grande escolhido numa lista com busca (são muitos para chips).
 * "Meu bairro não está na lista" troca para um campo de texto livre.
 */
export function EscolhaBairro({ valor, aoMudar, erro }: Props) {
  const [aberta, setAberta] = useState(false);
  const [busca, setBusca] = useState('');
  // Bairro já salvo que não está na lista (cadastro antigo ou "Outro") abre no modo digitar.
  const [digitando, setDigitando] = useState(valor !== '' && !bairroDaLista(valor));

  const escolher = (bairro: string) => {
    aoMudar(bairro);
    setDigitando(false);
    setAberta(false);
    setBusca('');
  };

  const outro = () => {
    aoMudar('');
    setDigitando(true);
    setAberta(false);
    setBusca('');
  };

  return (
    <View>
      {digitando ? (
        <>
          <Campo rotulo="Bairro" value={valor} onChangeText={aoMudar} erro={erro} placeholder="Digite o seu bairro" />
          <Pressable onPress={() => setAberta(true)} accessibilityRole="button" style={estilos.voltar}>
            <Text style={estilos.link}>Escolher da lista</Text>
          </Pressable>
        </>
      ) : (
        <View style={estilos.bloco}>
          <Text style={estilos.rotulo}>Bairro</Text>
          <Pressable
            onPress={() => setAberta(true)}
            style={[estilos.campo, erro ? estilos.campoComErro : null]}
            accessibilityRole="button"
            accessibilityLabel={`Bairro: ${valor || 'não escolhido'}. Toque para escolher`}
          >
            <Text style={[estilos.texto, !valor && estilos.vazio]} numberOfLines={1}>
              {valor || 'Toque para escolher'}
            </Text>
            <Ionicons name="chevron-down" size={18} color={cores.tintaSuave} />
          </Pressable>
          {erro && <Text style={estilos.erro}>{erro}</Text>}
        </View>
      )}

      <Modal visible={aberta} transparent animationType="fade" onRequestClose={() => setAberta(false)}>
        <View style={estilos.fundo}>
          <View style={estilos.janela}>
            <View style={estilos.topo}>
              <Text style={estilos.titulo}>Escolha o seu bairro</Text>
              <Pressable onPress={() => setAberta(false)} accessibilityRole="button" accessibilityLabel="Fechar" hitSlop={12}>
                <Ionicons name="close" size={24} color={cores.tinta} />
              </Pressable>
            </View>
            <Campo rotulo="Buscar" value={busca} onChangeText={setBusca} placeholder="Ex: Cassino" autoCorrect={false} />
            <FlatList
              data={filtrarBairros(busca)}
              keyExtractor={(b) => b}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => escolher(item)}
                  style={estilos.item}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: item === valor }}
                >
                  <Text style={[estilos.texto, item === valor && estilos.marcado]}>{item}</Text>
                  {item === valor && <Ionicons name="checkmark" size={20} color={cores.rosaForte} />}
                </Pressable>
              )}
              ListEmptyComponent={<Text style={estilos.nada}>Nenhum bairro encontrado.</Text>}
              ListFooterComponent={
                <Pressable onPress={outro} style={estilos.item} accessibilityRole="button">
                  <Text style={estilos.link}>Meu bairro não está na lista</Text>
                </Pressable>
              }
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const estilos = StyleSheet.create({
  bloco: { marginBottom: 14 },
  rotulo: { ...rotuloMaiusculo, marginBottom: 6 },
  campo: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: cores.campo,
    borderWidth: 1,
    borderColor: cores.bordaCampo,
    borderRadius: raio.pequeno,
    paddingHorizontal: 14,
  },
  campoComErro: { borderColor: cores.erro, borderWidth: 2, paddingHorizontal: 13 },
  texto: { flex: 1, fontFamily: fontes.texto, fontSize: 15, color: cores.tinta },
  vazio: { color: cores.tintaSuave },
  marcado: { fontFamily: fontes.semiNegrito, color: cores.rosaForte },
  erro: { fontFamily: fontes.texto, fontSize: 13, color: cores.erro, marginTop: 4 },
  voltar: { marginTop: -8, marginBottom: 14, alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center' },
  link: { fontFamily: fontes.semiNegrito, fontSize: 15, color: cores.rosaForte, textDecorationLine: 'underline' },
  fundo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 16 },
  janela: {
    backgroundColor: cores.creme,
    borderRadius: raio.medio,
    padding: 16,
    height: '85%', // altura fixa: a caixa de busca não pula enquanto a lista filtra
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  topo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  titulo: { fontFamily: fontes.titulo, fontSize: 18, color: cores.tinta },
  item: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: cores.borda,
    paddingHorizontal: 4,
  },
  nada: { fontFamily: fontes.texto, fontSize: 15, color: cores.tintaSuave, paddingVertical: 12 },
});
