import { Ionicons } from '@expo/vector-icons';
import { ComponentProps, useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ListaPaginada, TopoLista } from '../componentes/Lista';
import { Mensagem } from '../componentes/Mensagem';
import { momentoCurto } from '../formularios/conversores';
import { mensagemDeErro, useListaPaginada } from '../hooks';
import { PropsTela } from '../navegacao';
import { listarNotificacoes, marcarNotificacaoLida, marcarTodasNotificacoesLidas } from '../services/comunicacao';
import { useSessao } from '../sessao/SessaoContext';
import { cores, raio } from '../theme';
import { Notificacao, TipoNotificacao } from '../tipos';
import { fontes } from '../tipografia';

type NomeIcone = ComponentProps<typeof Ionicons>['name'];
type Navegacao = PropsTela<'Notificacoes'>['navigation'];

/** Título e ícone de cada tipo. O texto da notificação vem pronto da API. */
const APARENCIA: Record<TipoNotificacao, { titulo: string; icone: NomeIcone }> = {
  confirmacao: { titulo: 'Visita agendada', icone: 'calendar-outline' },
  cancelamento: { titulo: 'Visita cancelada', icone: 'close-circle-outline' },
  lembrete_vespera: { titulo: 'Lembrete: é amanhã', icone: 'alarm-outline' },
  lembrete_dia: { titulo: 'Lembrete: é hoje', icone: 'alarm-outline' },
  agradecimento: { titulo: 'Obrigada por doar!', icone: 'heart-outline' },
  nova_mensagem: { titulo: 'Mensagem da equipe', icone: 'chatbubble-ellipses-outline' },
  cadastro_aprovado: { titulo: 'Cadastro aprovado', icone: 'checkmark-circle-outline' },
  kit_entregue: { titulo: 'Kit de coleta entregue', icone: 'cube-outline' },
  resultado_laboratorio: { titulo: 'Resultado do laboratório', icone: 'flask-outline' },
  exames_vencendo: { titulo: 'Exames perto de vencer', icone: 'document-text-outline' },
  exames_vencidos: { titulo: 'Exames vencidos', icone: 'document-text-outline' },
  manual: { titulo: 'Aviso da equipe', icone: 'megaphone-outline' },
};

/** Para onde a notificação leva ao tocar (sem destino: só marca como lida). */
function abrirDestino(tipo: TipoNotificacao, navigation: Navegacao, doadoraId: number) {
  if (tipo === 'nova_mensagem') navigation.navigate('Conversa', { doadoraId });
  else if (['confirmacao', 'cancelamento', 'lembrete_vespera', 'lembrete_dia', 'agradecimento', 'kit_entregue', 'resultado_laboratorio'].includes(tipo)) navigation.navigate('MinhasColetas');
  else if (tipo === 'exames_vencendo' || tipo === 'exames_vencidos') navigation.navigate('Documentos', { doadoraId });
}

/** Notificações da doadora (UC06), da mais recente para a mais antiga. */
export function NotificacoesScreen({ navigation }: PropsTela<'Notificacoes'>) {
  const { usuario } = useSessao();
  const buscar = useCallback((page: number) => listarNotificacoes({ page, pageSize: 20 }), []);
  const lista = useListaPaginada(buscar);
  // Lidas nesta visita: aparecem como lidas sem recarregar a lista.
  const [lidasAgora, setLidasAgora] = useState<Set<number>>(new Set());
  const [erro, setErro] = useState<string | null>(null);
  const [marcando, setMarcando] = useState(false);

  const naoLidas = lista.itens.filter((n) => !n.lida && !lidasAgora.has(n.id)).length;

  function abrir(notificacao: Notificacao) {
    if (!notificacao.lida && !lidasAgora.has(notificacao.id)) {
      setLidasAgora((atual) => new Set(atual).add(notificacao.id));
      // Se falhar, ela volta como não lida na próxima vez; não vale interromper a doadora.
      marcarNotificacaoLida(notificacao.id).catch(() => undefined);
    }
    abrirDestino(notificacao.tipo, navigation, usuario!.id);
  }

  async function marcarTodas() {
    setErro(null);
    setMarcando(true);
    try {
      await marcarTodasNotificacoesLidas();
      setLidasAgora(new Set(lista.itens.map((n) => n.id)));
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setMarcando(false);
    }
  }

  return (
    <View style={estilos.tela}>
      {(naoLidas > 0 || erro) && (
        <TopoLista>
          {erro && <Mensagem texto={erro} />}
          {naoLidas > 0 && (
            <Pressable onPress={marcarTodas} disabled={marcando} style={estilos.marcarTodas} accessibilityRole="button">
              <Ionicons name="checkmark-done-outline" size={18} color={cores.rosaForte} />
              <Text style={estilos.textoMarcarTodas}>{marcando ? 'Marcando…' : 'Marcar todas como lidas'}</Text>
            </Pressable>
          )}
        </TopoLista>
      )}

      <ListaPaginada
        lista={lista}
        contagem={(n) => `${n} ${n === 1 ? 'notificação' : 'notificações'}`}
        vazio="Nenhuma notificação ainda. Os avisos da equipe e das suas coletas aparecem aqui."
        renderItem={(n) => <ItemNotificacao notificacao={n} lida={n.lida || lidasAgora.has(n.id)} aoPressionar={() => abrir(n)} />}
      />
    </View>
  );
}

function ItemNotificacao({ notificacao, lida, aoPressionar }: { notificacao: Notificacao; lida: boolean; aoPressionar: () => void }) {
  const { titulo, icone } = APARENCIA[notificacao.tipo];
  return (
    <Pressable
      onPress={aoPressionar}
      style={({ pressed }) => [estilos.item, !lida && estilos.itemNaoLido, pressed && { opacity: 0.7 }]}
      accessibilityRole="button"
      accessibilityLabel={`${lida ? '' : 'Não lida. '}${titulo}. ${notificacao.mensagem}`}
    >
      <View style={[estilos.icone, !lida && estilos.iconeNaoLido]}>
        <Ionicons name={icone} size={19} color={cores.rosaForte} />
      </View>
      <View style={estilos.textos}>
        <View style={estilos.linhaTitulo}>
          <Text style={[estilos.titulo, !lida && estilos.tituloNaoLido]}>{titulo}</Text>
          <Text style={estilos.quando}>{momentoCurto(notificacao.dataEnvio)}</Text>
        </View>
        <Text style={estilos.mensagem}>{notificacao.mensagem}</Text>
      </View>
      {/* Ponto de "não lida": a cor não é o único sinal (o leitor de tela ouve "Não lida"). */}
      {!lida && <View style={estilos.ponto} />}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.creme },
  marcarTodas: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-end', minHeight: 44 },
  textoMarcarTodas: { fontFamily: fontes.semiNegrito, fontSize: 14, color: cores.rosaForte },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, backgroundColor: cores.cartao, borderRadius: raio.pequeno, borderWidth: 1, borderColor: cores.borda, padding: 14, marginBottom: 8 },
  itemNaoLido: { backgroundColor: cores.branco, borderColor: cores.rosaMedio },
  icone: { width: 38, height: 38, borderRadius: 12, backgroundColor: cores.cremeEscuro, alignItems: 'center', justifyContent: 'center' },
  iconeNaoLido: { backgroundColor: cores.rosaClaro },
  textos: { flex: 1, gap: 3 },
  linhaTitulo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  titulo: { flexShrink: 1, fontFamily: fontes.medio, fontSize: 15, color: cores.tinta },
  tituloNaoLido: { fontFamily: fontes.negrito },
  quando: { fontFamily: fontes.texto, fontSize: 12, color: cores.tintaSuave },
  mensagem: { fontFamily: fontes.texto, fontSize: 14, color: cores.tinta, lineHeight: 20 },
  ponto: { width: 10, height: 10, borderRadius: 5, backgroundColor: cores.rosaForte, marginTop: 6 },
});
