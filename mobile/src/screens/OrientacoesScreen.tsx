import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { temaDe } from '../componentes/Orientacoes';
import { Carregando, ErroAoCarregar, Tela } from '../componentes/Tela';
import { useCarregar } from '../hooks';
import { PropsTela } from '../navegacao';
import { buscarOrientacoes } from '../services/comunicacao';
import { cores, raio } from '../theme';
import { fontes, rotuloMaiusculo } from '../tipografia';

/** Guia da doadora (UC05): os temas em cartões; cada um abre o passo a passo. */
export function OrientacoesScreen({ navigation }: PropsTela<'Orientacoes'>) {
  const { dados, erro, carregando, recarregar } = useCarregar(buscarOrientacoes);

  if (carregando && !dados) return <Carregando />;
  if (erro && !dados) return <ErroAoCarregar mensagem={erro} aoTentarDeNovo={recarregar} />;
  if (!dados) return null;

  return (
    <Tela>
      <LinearGradient colors={[cores.rosaClaro, cores.rosa]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={estilos.abertura}>
        <View style={estilos.iconeAbertura}>
          <Ionicons name="book" size={26} color={cores.rosaForte} />
        </View>
        <Text style={estilos.sobre}>Guia da doadora</Text>
        <Text style={estilos.tituloAbertura}>Tudo para doar com segurança</Text>
        <Text style={estilos.textoAbertura}>Escolha um tema. As orientações seguem as normas da Rede Brasileira de Bancos de Leite Humano (rBLH/Fiocruz) e da Anvisa.</Text>
      </LinearGradient>

      <View style={estilos.grade}>
        {dados.secoes.map((secao, i) => {
          const tema = temaDe(secao.id);
          return (
            <Pressable
              key={secao.id}
              onPress={() => navigation.navigate('Orientacao', { id: secao.id })}
              style={({ pressed }) => [estilos.cartao, { backgroundColor: tema.fundo }, pressed && { opacity: 0.75 }]}
              accessibilityRole="button"
              accessibilityLabel={`${secao.titulo}. ${secao.resumo} ${secao.itens.length} passos.`}
            >
              <View style={estilos.topoCartao}>
                <View style={estilos.iconeCartao}>
                  <Ionicons name={tema.icone} size={26} color={tema.forte} />
                </View>
                <Text style={[estilos.numero, { color: tema.forte }]}>{String(i + 1).padStart(2, '0')}</Text>
              </View>
              <Text style={estilos.tituloCartao}>{secao.titulo}</Text>
              <Text style={estilos.resumoCartao} numberOfLines={3}>
                {secao.resumo}
              </Text>
              <View style={estilos.rodapeCartao}>
                <Text style={[estilos.passos, { color: tema.forte }]}>{secao.itens.length} passos</Text>
                <Ionicons name="arrow-forward" size={16} color={tema.forte} />
              </View>
            </Pressable>
          );
        })}
      </View>
    </Tela>
  );
}

const estilos = StyleSheet.create({
  abertura: { borderRadius: raio.grande, padding: 22, marginBottom: 16, gap: 4 },
  iconeAbertura: { width: 48, height: 48, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.7)', alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  sobre: { ...rotuloMaiusculo, color: cores.tinta },
  tituloAbertura: { fontFamily: fontes.titulo, fontSize: 24, color: cores.tinta, lineHeight: 30 },
  textoAbertura: { fontFamily: fontes.texto, fontSize: 14, color: cores.tinta, lineHeight: 20, marginTop: 4 },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  // Dois por linha; o maxWidth impede um cartão sozinho de esticar na última linha.
  cartao: { flexBasis: '45%', flexGrow: 1, maxWidth: '50%', minHeight: 196, borderRadius: raio.medio, padding: 16, gap: 6 },
  topoCartao: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 },
  iconeCartao: { width: 50, height: 50, borderRadius: 25, backgroundColor: cores.branco, alignItems: 'center', justifyContent: 'center' },
  numero: { fontFamily: fontes.titulo, fontSize: 20 },
  tituloCartao: { fontFamily: fontes.titulo, fontSize: 17, color: cores.tinta, lineHeight: 22 },
  resumoCartao: { fontFamily: fontes.texto, fontSize: 13, color: cores.tinta, lineHeight: 18, flex: 1 },
  rodapeCartao: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  passos: { fontFamily: fontes.semiNegrito, fontSize: 13 },
});
