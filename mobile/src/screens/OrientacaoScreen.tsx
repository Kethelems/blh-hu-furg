import { Ionicons } from '@expo/vector-icons';
import { useLayoutEffect } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { iconeSeguro, temaDe } from '../componentes/Orientacoes';
import { Carregando, ErroAoCarregar, Tela } from '../componentes/Tela';
import { useCarregar } from '../hooks';
import { PropsTela } from '../navegacao';
import { buscarOrientacoes } from '../services/comunicacao';
import { cores, raio } from '../theme';
import { fontes, rotuloMaiusculo } from '../tipografia';

const SITE_RBLH = 'https://rblh.fiocruz.br/normas-tecnicas-e-manuais';

/**
 * Um tema do guia: topo colorido, números para memorizar e os passos numa linha do tempo, com
 * ícone em cada um. No fim, a fonte (norma) e o próximo tema.
 */
export function OrientacaoScreen({ navigation, route }: PropsTela<'Orientacao'>) {
  // O conteúdo é pequeno e fixo: buscar de novo é simples e evita passar o texto pela navegação.
  const { dados, erro, carregando, recarregar } = useCarregar(buscarOrientacoes);
  const indice = dados?.secoes.findIndex((s) => s.id === route.params.id) ?? -1;
  const secao = dados?.secoes[indice];
  const proxima = dados?.secoes[indice + 1];

  useLayoutEffect(() => {
    if (secao) navigation.setOptions({ title: secao.titulo });
  }, [navigation, secao]);

  if (carregando && !dados) return <Carregando />;
  if (erro && !dados) return <ErroAoCarregar mensagem={erro} aoTentarDeNovo={recarregar} />;
  if (!secao) return <ErroAoCarregar mensagem="Este tema não foi encontrado." aoTentarDeNovo={() => navigation.goBack()} />;

  const tema = temaDe(secao.id);

  return (
    <Tela>
      <View style={[estilos.topo, { backgroundColor: tema.fundo }]}>
        <View style={estilos.iconeTopo}>
          <Ionicons name={tema.icone} size={34} color={tema.forte} />
        </View>
        <Text style={[estilos.sobre, { color: tema.forte }]}>
          Tema {indice + 1} de {dados!.secoes.length}
        </Text>
        <Text style={estilos.titulo} accessibilityRole="header">
          {secao.titulo}
        </Text>
        <Text style={estilos.resumo}>{secao.resumo}</Text>
      </View>

      {secao.destaques.length > 0 && (
        <View style={estilos.destaques}>
          {secao.destaques.map((d) => (
            <View key={d.valor} style={[estilos.destaque, { borderColor: tema.fundo }]} accessible accessibilityLabel={`${d.valor} ${d.texto}`}>
              <Text style={[estilos.valorDestaque, { color: tema.forte }]}>{d.valor}</Text>
              <Text style={estilos.textoDestaque}>{d.texto}</Text>
            </View>
          ))}
        </View>
      )}

      <Text style={estilos.rotulo}>Passo a passo</Text>
      <View>
        {secao.itens.map((passo, i) => {
          const ultimo = i === secao.itens.length - 1;
          return (
            <View key={i} style={estilos.passo} accessible accessibilityLabel={`Passo ${i + 1}: ${passo.texto}`}>
              {/* Linha do tempo: ícone do passo e um traço até o próximo. */}
              <View style={estilos.trilha}>
                <View style={[estilos.iconePasso, { backgroundColor: tema.fundo }]}>
                  <Ionicons name={iconeSeguro(passo.icone)} size={20} color={tema.forte} />
                </View>
                {!ultimo && <View style={[estilos.linha, { backgroundColor: tema.fundo }]} />}
              </View>
              <View style={[estilos.conteudoPasso, ultimo && { paddingBottom: 0 }]}>
                <Text style={[estilos.numeroPasso, { color: tema.forte }]}>Passo {i + 1}</Text>
                <Text style={estilos.textoPasso}>{passo.texto}</Text>
              </View>
            </View>
          );
        })}
      </View>

      <View style={estilos.fonte}>
        <Ionicons name="library-outline" size={18} color={cores.tintaSuave} />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={estilos.textoFonte}>Fonte: {secao.fonte}</Text>
          <Pressable onPress={() => void Linking.openURL(SITE_RBLH)} hitSlop={8} accessibilityRole="link">
            <Text style={estilos.link}>Ver as normas no site da rBLH</Text>
          </Pressable>
        </View>
      </View>

      {proxima && (
        <Pressable
          onPress={() => navigation.replace('Orientacao', { id: proxima.id })}
          style={({ pressed }) => [estilos.proximo, { backgroundColor: temaDe(proxima.id).fundo }, pressed && { opacity: 0.75 }]}
          accessibilityRole="button"
          accessibilityLabel={`Próximo tema: ${proxima.titulo}`}
        >
          <View style={{ flex: 1 }}>
            <Text style={estilos.sobreProximo}>Próximo tema</Text>
            <Text style={estilos.tituloProximo}>{proxima.titulo}</Text>
          </View>
          <Ionicons name="arrow-forward-circle" size={32} color={temaDe(proxima.id).forte} />
        </Pressable>
      )}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  topo: { borderRadius: raio.grande, padding: 22, gap: 4, marginBottom: 14 },
  iconeTopo: { width: 64, height: 64, borderRadius: 32, backgroundColor: cores.branco, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  sobre: { ...rotuloMaiusculo },
  titulo: { fontFamily: fontes.titulo, fontSize: 26, color: cores.tinta, lineHeight: 32 },
  resumo: { fontFamily: fontes.texto, fontSize: 15, color: cores.tinta, lineHeight: 21 },
  destaques: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  destaque: { flex: 1, backgroundColor: cores.branco, borderRadius: raio.medio, borderWidth: 2, padding: 14, alignItems: 'center', gap: 2 },
  valorDestaque: { fontFamily: fontes.titulo, fontSize: 28 },
  textoDestaque: { fontFamily: fontes.medio, fontSize: 13, color: cores.tinta, textAlign: 'center' },
  rotulo: { ...rotuloMaiusculo, marginBottom: 10 },
  passo: { flexDirection: 'row', gap: 14 },
  trilha: { alignItems: 'center', width: 42 },
  iconePasso: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  linha: { width: 3, flex: 1, borderRadius: 2, marginVertical: 2 },
  conteudoPasso: { flex: 1, paddingBottom: 20, gap: 2, paddingTop: 2 },
  numeroPasso: { fontFamily: fontes.semiNegrito, fontSize: 12, textTransform: 'uppercase', letterSpacing: 1 },
  textoPasso: { fontFamily: fontes.texto, fontSize: 15, color: cores.tinta, lineHeight: 22 },
  fonte: { flexDirection: 'row', gap: 10, backgroundColor: cores.cartao, borderRadius: raio.pequeno, borderWidth: 1, borderColor: cores.borda, padding: 14, marginTop: 12 },
  textoFonte: { fontFamily: fontes.texto, fontSize: 12, color: cores.tintaSuave, lineHeight: 17 },
  link: { fontFamily: fontes.semiNegrito, fontSize: 13, color: cores.rosaForte },
  proximo: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: raio.medio, padding: 16, marginTop: 14, marginBottom: 8 },
  sobreProximo: { ...rotuloMaiusculo, color: cores.tinta },
  tituloProximo: { fontFamily: fontes.titulo, fontSize: 18, color: cores.tinta },
});
