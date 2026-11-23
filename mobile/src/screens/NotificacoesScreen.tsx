import { Ionicons } from '@expo/vector-icons';
import { ComponentProps, useCallback, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Botao } from '../componentes/Botao';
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
  validade_leite: { titulo: 'Validade do leite', icone: 'time-outline' },
  manual: { titulo: 'Aviso da equipe', icone: 'megaphone-outline' },
};

const TIPOS_DE_COLETA: TipoNotificacao[] = ['confirmacao', 'cancelamento', 'lembrete_vespera', 'lembrete_dia', 'agradecimento', 'kit_entregue', 'resultado_laboratorio'];

type Destino = { titulo: string; abrir: () => void };

/** Botão de destino de cada tipo (sem destino: só o "Fechar"). */
function destino(tipo: TipoNotificacao, navigation: Navegacao, doadoraId: number): Destino | null {
  // Conversa e coletas são abas: volta para as abas e abre a certa.
  if (tipo === 'nova_mensagem') return { titulo: 'Abrir conversa', abrir: () => navigation.navigate('Abas', { screen: 'AbaMensagens' }) };
  if (TIPOS_DE_COLETA.includes(tipo)) return { titulo: 'Ver minhas coletas', abrir: () => navigation.navigate('Abas', { screen: 'AbaColetas' }) };
  if (tipo === 'validade_leite') return { titulo: 'Tenho leite disponível', abrir: () => navigation.navigate('InformarDisponibilidade') };
  if (tipo === 'exames_vencendo' || tipo === 'exames_vencidos') return { titulo: 'Enviar documentos', abrir: () => navigation.navigate('Documentos', { doadoraId }) };
  return null;
}

/** O backend junta o recado da equipe ao aviso de agendamento com este marcador. */
const MARCADOR_RECADO = ' Recado da equipe: ';
const separarRecado = (mensagem: string) => {
  const [aviso, recado] = mensagem.split(MARCADOR_RECADO);
  return { aviso, recado: recado ?? null };
};

/** Notificações da doadora (UC06), da mais recente para a mais antiga. */
export function NotificacoesScreen({ navigation }: PropsTela<'Notificacoes'>) {
  const { usuario } = useSessao();
  const buscar = useCallback((page: number) => listarNotificacoes({ page, pageSize: 20 }), []);
  const lista = useListaPaginada(buscar);
  // Lidas nesta visita: aparecem como lidas sem recarregar a lista.
  const [lidasAgora, setLidasAgora] = useState<Set<number>>(new Set());
  const [erro, setErro] = useState<string | null>(null);
  const [marcando, setMarcando] = useState(false);
  // Notificação aberta no painel (mostra o texto inteiro e o recado da equipe em destaque).
  const [aberta, setAberta] = useState<Notificacao | null>(null);

  const naoLidas = lista.itens.filter((n) => !n.lida && !lidasAgora.has(n.id)).length;

  function abrir(notificacao: Notificacao) {
    if (!notificacao.lida && !lidasAgora.has(notificacao.id)) {
      setLidasAgora((atual) => new Set(atual).add(notificacao.id));
      // Se falhar, ela volta como não lida na próxima vez; não vale interromper a doadora.
      marcarNotificacaoLida(notificacao.id).catch(() => undefined);
    }
    setAberta(notificacao);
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

      {aberta && <PainelNotificacao notificacao={aberta} destino={destino(aberta.tipo, navigation, usuario!.id)} aoFechar={() => setAberta(null)} />}

      <ListaPaginada
        lista={lista}
        contagem={(n) => `${n} ${n === 1 ? 'notificação' : 'notificações'}`}
        vazio="Nenhuma notificação ainda. Os avisos da equipe e das suas coletas aparecem aqui."
        renderItem={(n) => <ItemNotificacao notificacao={n} lida={n.lida || lidasAgora.has(n.id)} aoPressionar={() => abrir(n)} />}
      />
    </View>
  );
}

/** A notificação inteira, com o recado da equipe separado e o botão para o lugar relacionado. */
function PainelNotificacao({ notificacao, destino, aoFechar }: { notificacao: Notificacao; destino: Destino | null; aoFechar: () => void }) {
  const { titulo, icone } = APARENCIA[notificacao.tipo];
  const { aviso, recado } = separarRecado(notificacao.mensagem);
  return (
    <Modal transparent animationType="fade" visible onRequestClose={aoFechar}>
      <Pressable style={estilos.fundoPainel} onPress={aoFechar} accessibilityLabel="Fechar">
        {/* Toque dentro do painel não fecha. */}
        <Pressable style={estilos.painel} onPress={() => undefined} accessible={false}>
          <View style={estilos.topoPainel}>
            <View style={[estilos.icone, estilos.iconeNaoLido]}>
              <Ionicons name={icone} size={19} color={cores.rosaForte} />
            </View>
            <View style={estilos.textos}>
              <Text style={[estilos.titulo, estilos.tituloNaoLido]} accessibilityRole="header">
                {titulo}
              </Text>
              <Text style={estilos.quando}>{momentoCurto(notificacao.dataEnvio)}</Text>
            </View>
          </View>
          <Text style={estilos.textoPainel}>{aviso}</Text>
          {recado && (
            <View style={estilos.recado}>
              <Text style={estilos.rotuloRecado}>Recado da equipe</Text>
              <Text style={estilos.textoPainel}>{recado}</Text>
            </View>
          )}
          <View style={estilos.botoesPainel}>
            {destino && (
              <Botao
                titulo={destino.titulo}
                aoPressionar={() => {
                  aoFechar();
                  destino.abrir();
                }}
              />
            )}
            <Botao titulo="Fechar" variante="secundario" aoPressionar={aoFechar} />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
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
  fundoPainel: { flex: 1, backgroundColor: 'rgba(40,32,24,0.45)', justifyContent: 'center', padding: 20 },
  painel: { backgroundColor: cores.creme, borderRadius: raio.medio, padding: 20, gap: 12, width: '100%', maxWidth: 480, alignSelf: 'center' },
  topoPainel: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  textoPainel: { fontFamily: fontes.texto, fontSize: 15, color: cores.tinta, lineHeight: 22 },
  recado: { backgroundColor: cores.branco, borderRadius: raio.pequeno, borderLeftWidth: 4, borderLeftColor: cores.rosaForte, padding: 12, gap: 4 },
  rotuloRecado: { fontFamily: fontes.semiNegrito, fontSize: 12, color: cores.rosaForte, textTransform: 'uppercase', letterSpacing: 1 },
  botoesPainel: { gap: 10, marginTop: 4 },
  ponto: { width: 10, height: 10, borderRadius: 5, backgroundColor: cores.rosaForte, marginTop: 6 },
});
