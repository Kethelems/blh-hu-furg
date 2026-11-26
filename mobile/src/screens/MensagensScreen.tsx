import { Ionicons } from '@expo/vector-icons';
import { useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Botao } from '../componentes/Botao';
import { ListaPaginada, TopoLista } from '../componentes/Lista';
import { ContadorNaoLidas, Selo } from '../componentes/Selo';
import { momentoCurto } from '../formularios/conversores';
import { useListaPaginada } from '../hooks';
import { PropsTela } from '../navegacao';
import { listarConversas } from '../services/comunicacao';
import { cores, raio } from '../theme';
import { Conversa } from '../tipos';
import { fontes } from '../tipografia';

/**
 * Caixa de entrada da equipe (UC16): uma linha por doadora, pela mensagem mais recente. "Aguardando
 * resposta" quando a última mensagem é da doadora, como no protótipo.
 */
export function MensagensScreen({ navigation }: PropsTela<'Mensagens'>) {
  const buscar = useCallback((page: number) => listarConversas(page, 20), []);
  const lista = useListaPaginada(buscar);

  return (
    <View style={estilos.tela}>
      <TopoLista>
        <View style={estilos.acoes}>
          {/* Começar uma conversa sem esperar a doadora escrever primeiro. */}
          <View style={estilos.acao}>
            <Botao titulo="Nova mensagem" aoPressionar={() => navigation.navigate('Doadoras', { paraMensagem: true })} />
          </View>
          <View style={estilos.acao}>
            <Botao titulo="Aviso para um grupo" variante="secundario" aoPressionar={() => navigation.navigate('AvisoGrupo')} />
          </View>
        </View>
      </TopoLista>
      <ListaPaginada
        lista={lista}
        contagem={(n) => `${n} ${n === 1 ? 'conversa' : 'conversas'}`}
        vazio="Nenhuma conversa ainda. Para escrever a uma doadora, toque em Nova mensagem."
        renderItem={(c) => <LinhaConversa conversa={c} aoPressionar={() => navigation.navigate('Conversa', { doadoraId: c.doadoraId, nome: c.nome })} />}
      />
    </View>
  );
}

function LinhaConversa({ conversa, aoPressionar }: { conversa: Conversa; aoPressionar: () => void }) {
  const { ultimaMensagem, naoLidas } = conversa;
  const aguardando = ultimaMensagem.remetente === 'doadora';
  return (
    <Pressable
      onPress={aoPressionar}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [estilos.linha, naoLidas > 0 && estilos.linhaNaoLida, (pressed || hovered) && estilos.linhaDestacada]}
      accessibilityRole="button"
      accessibilityLabel={`Conversa com ${conversa.nome}. ${naoLidas > 0 ? `${naoLidas} não lidas. ` : ''}${aguardando ? 'Aguardando resposta.' : 'Respondida.'}`}
    >
      <View style={estilos.avatar}>
        <Text style={estilos.inicial}>{conversa.nome.charAt(0).toUpperCase()}</Text>
      </View>
      <View style={estilos.textos}>
        <View style={estilos.linhaTopo}>
          <Text style={[estilos.nome, naoLidas > 0 && estilos.nomeNaoLido]} numberOfLines={1}>
            {conversa.nome}
          </Text>
          <Text style={estilos.quando}>{momentoCurto(ultimaMensagem.dataEnvio)}</Text>
        </View>
        <Text style={estilos.previa} numberOfLines={2}>
          {aguardando ? '' : 'Equipe: '}
          {ultimaMensagem.conteudo}
        </Text>
        <View style={estilos.linhaSelos}>
          <Selo texto={aguardando ? 'Aguardando resposta' : 'Respondida'} cor={aguardando ? 'ambar' : 'verde'} />
          {conversa.matricula && <Text style={estilos.matricula}>Matrícula {conversa.matricula}</Text>}
        </View>
      </View>
      {naoLidas > 0 ? (
        <ContadorNaoLidas valor={naoLidas} rotulo="não lidas" />
      ) : (
        <Ionicons name="chevron-forward" size={16} color={cores.tintaSuave} />
      )}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.creme },
  acoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  acao: { minWidth: 200 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: cores.cartao, borderRadius: raio.pequeno, borderWidth: 1, borderColor: cores.borda, padding: 14, marginBottom: 8 },
  linhaNaoLida: { backgroundColor: cores.branco, borderColor: cores.rosaMedio },
  linhaDestacada: { backgroundColor: cores.cremeEscuro },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: cores.rosaClaro, alignItems: 'center', justifyContent: 'center' },
  inicial: { fontFamily: fontes.negrito, fontSize: 17, color: cores.tinta },
  textos: { flex: 1, gap: 4 },
  linhaTopo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  nome: { flexShrink: 1, fontFamily: fontes.semiNegrito, fontSize: 15, color: cores.tinta },
  nomeNaoLido: { fontFamily: fontes.negrito },
  quando: { fontFamily: fontes.texto, fontSize: 12, color: cores.tintaSuave },
  previa: { fontFamily: fontes.texto, fontSize: 14, color: cores.tintaSuave, lineHeight: 19 },
  linhaSelos: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 2 },
  matricula: { fontFamily: fontes.texto, fontSize: 12, color: cores.tintaSuave },
});
