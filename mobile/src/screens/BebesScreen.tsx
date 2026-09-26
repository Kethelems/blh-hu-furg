import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Botao } from '../componentes/Botao';
import { Carregando, ErroAoCarregar, Tela } from '../componentes/Tela';
import { isoParaDataBr } from '../formularios/conversores';
import { useCarregar } from '../hooks';
import { PropsTela } from '../navegacao';
import { listarLactentes } from '../services/doadoras';
import { cores, raio } from '../theme';
import { fontes } from '../tipografia';

/** Lista dos bebês da doadora (a própria ou, para a equipe, qualquer uma). Lista vazia mostra uma mensagem, e não uma tela em branco. */
export function BebesScreen({ navigation, route }: PropsTela<'Bebes'>) {
  const { doadoraId } = route.params;
  const { dados: bebes, erro, carregando, recarregar } = useCarregar(() => listarLactentes(doadoraId));

  if (carregando && !bebes) return <Carregando />;
  if (erro && !bebes) return <ErroAoCarregar mensagem={erro} aoTentarDeNovo={recarregar} />;

  return (
    <Tela rodape={<Botao titulo="Adicionar bebê" aoPressionar={() => navigation.navigate('Bebe', { doadoraId })} />}>
      {bebes?.length === 0 && (
        <View style={estilos.vazio}>
          <Text style={estilos.vazioTitulo}>Nenhum bebê cadastrado</Text>
          <Text style={estilos.vazioTexto}>Adicione os dados do seu bebê para completar a ficha de lactente.</Text>
        </View>
      )}
      {bebes?.map((bebe) => (
        <Pressable
          key={bebe.id}
          onPress={() => navigation.navigate('Bebe', { doadoraId, lactente: bebe })}
          style={({ pressed }) => [estilos.item, pressed && { opacity: 0.7 }]}
          accessibilityRole="button"
          accessibilityLabel={`Editar ${bebe.nome ?? 'bebê sem nome'}`}
        >
          <View style={{ flex: 1 }}>
            <Text style={estilos.nome}>{bebe.nome ?? 'Bebê (sem nome informado)'}</Text>
            <Text style={estilos.detalhe}>{bebe.dataNascimento ? `Nascimento: ${isoParaDataBr(bebe.dataNascimento)}` : 'Data de nascimento não informada'}</Text>
          </View>
          <Text style={estilos.seta}>›</Text>
        </Pressable>
      ))}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  vazio: { alignItems: 'center', paddingVertical: 48, gap: 8 },
  vazioTitulo: { fontSize: 16, fontFamily: fontes.semiNegrito, color: cores.tinta },
  vazioTexto: { fontFamily: fontes.texto, fontSize: 14, color: cores.tintaSuave, textAlign: 'center', lineHeight: 20 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: cores.branco,
    borderRadius: raio.pequeno,
    borderWidth: 1,
    borderColor: cores.borda,
    padding: 16,
    marginBottom: 10,
  },
  nome: { fontSize: 15, fontFamily: fontes.semiNegrito, color: cores.tinta },
  detalhe: { fontFamily: fontes.texto, fontSize: 13, color: cores.tintaSuave, marginTop: 2 },
  seta: { fontFamily: fontes.texto, fontSize: 24, color: cores.tintaSuave },
});
