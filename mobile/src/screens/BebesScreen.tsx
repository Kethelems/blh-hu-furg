import { StyleSheet, Text, View } from 'react-native';
import { Botao } from '../componentes/Botao';
import { GrupoLista, ItemLista } from '../componentes/ItemLista';
import { Carregando, ErroAoCarregar, Tela } from '../componentes/Tela';
import { isoParaDataBr } from '../formularios/conversores';
import { useCarregar } from '../hooks';
import { PropsTela } from '../navegacao';
import { listarLactentes } from '../services/doadoras';
import { cores } from '../theme';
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
      {bebes && bebes.length > 0 && (
        <GrupoLista>
          {bebes.map((bebe, i) => (
            <ItemLista
              key={bebe.id}
              icone="happy-outline"
              titulo={bebe.nome ?? 'Bebê (sem nome informado)'}
              descricao={bebe.dataNascimento ? `Nascimento: ${isoParaDataBr(bebe.dataNascimento)}` : 'Data de nascimento não informada'}
              aoPressionar={() => navigation.navigate('Bebe', { doadoraId, lactenteId: bebe.id })}
              ultimo={i === bebes.length - 1}
            />
          ))}
        </GrupoLista>
      )}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  vazio: { alignItems: 'center', paddingVertical: 48, gap: 8 },
  vazioTitulo: { fontSize: 16, fontFamily: fontes.semiNegrito, color: cores.tinta },
  vazioTexto: { fontFamily: fontes.texto, fontSize: 14, color: cores.tintaSuave, textAlign: 'center', lineHeight: 20 },
});
