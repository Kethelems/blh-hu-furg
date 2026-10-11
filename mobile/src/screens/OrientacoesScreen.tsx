import { Ionicons } from '@expo/vector-icons';
import { ComponentProps } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Mensagem } from '../componentes/Mensagem';
import { Carregando, ErroAoCarregar, Tela } from '../componentes/Tela';
import { useCarregar } from '../hooks';
import { buscarOrientacoes } from '../services/comunicacao';
import { cores, raio } from '../theme';
import { fontes } from '../tipografia';

type NomeIcone = ComponentProps<typeof Ionicons>['name'];

/** Ícone de cada seção (o texto vem da API). */
const ICONES: Record<string, NomeIcone> = {
  preparo: 'hand-left-outline',
  ordenha: 'water-outline',
  frasco: 'pricetag-outline',
  armazenamento: 'snow-outline',
  transporte: 'car-outline',
};

const SITE_RBLH = 'https://rblh.fiocruz.br/normas-tecnicas-e-manuais';

/** Orientações de retirada, armazenamento e transporte do leite (UC05), com a fonte de cada parte. */
export function OrientacoesScreen() {
  const { dados, erro, carregando, recarregar } = useCarregar(buscarOrientacoes);

  if (carregando && !dados) return <Carregando />;
  if (erro && !dados) return <ErroAoCarregar mensagem={erro} aoTentarDeNovo={recarregar} />;
  if (!dados) return null;

  return (
    <Tela>
      <Mensagem tipo="info" texto="Orientações da Rede Brasileira de Bancos de Leite Humano (rBLH/Fiocruz), referência nacional para a doação de leite. Em caso de dúvida, fale com a equipe do BLH." />

      {dados.secoes.map((secao) => (
        <View key={secao.id} style={estilos.cartao}>
          <View style={estilos.topo}>
            <View style={estilos.icone}>
              <Ionicons name={ICONES[secao.id] ?? 'information-circle-outline'} size={20} color={cores.rosaForte} />
            </View>
            <Text style={estilos.titulo} accessibilityRole="header">
              {secao.titulo}
            </Text>
          </View>
          {secao.itens.map((item, i) => (
            <View key={i} style={estilos.item}>
              <Text style={estilos.numero}>{i + 1}</Text>
              <Text style={estilos.texto}>{item}</Text>
            </View>
          ))}
          <Text style={estilos.fonte}>Fonte: {secao.fonte}</Text>
        </View>
      ))}

      <Pressable onPress={() => void Linking.openURL(SITE_RBLH)} style={estilos.link} accessibilityRole="link">
        <Text style={estilos.textoLink}>Ver as normas completas no site da rBLH</Text>
        <Ionicons name="open-outline" size={16} color={cores.rosaForte} />
      </Pressable>
    </Tela>
  );
}

const estilos = StyleSheet.create({
  cartao: { backgroundColor: cores.branco, borderRadius: raio.medio, borderWidth: 1, borderColor: cores.borda, padding: 18, marginBottom: 14, gap: 10 },
  topo: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 2 },
  icone: { width: 38, height: 38, borderRadius: 12, backgroundColor: cores.rosaClaro, alignItems: 'center', justifyContent: 'center' },
  titulo: { flex: 1, fontFamily: fontes.titulo, fontSize: 19, color: cores.tinta },
  item: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  numero: { width: 22, height: 22, borderRadius: 11, backgroundColor: cores.cremeEscuro, textAlign: 'center', lineHeight: 22, fontFamily: fontes.semiNegrito, fontSize: 12, color: cores.tinta, overflow: 'hidden' },
  texto: { flex: 1, fontFamily: fontes.texto, fontSize: 15, color: cores.tinta, lineHeight: 22 },
  fonte: { fontFamily: fontes.texto, fontSize: 12, color: cores.tintaSuave, marginTop: 4, fontStyle: 'italic' },
  link: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 48, marginBottom: 8 },
  textoLink: { fontFamily: fontes.semiNegrito, fontSize: 14, color: cores.rosaForte },
});
