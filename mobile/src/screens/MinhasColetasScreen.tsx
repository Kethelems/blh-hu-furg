import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Botao } from '../componentes/Botao';
import { CartaoColeta, FaixaDaSemana, resumoColetasDoadora } from '../componentes/Coletas';
import { Mensagem } from '../componentes/Mensagem';
import { Carregando, ErroAoCarregar, Tela } from '../componentes/Tela';
import { hojeIso, isoParaDataBr } from '../formularios/conversores';
import { useCarregar } from '../hooks';
import { PropsTela } from '../navegacao';
import { buscarDoadora } from '../services/doadoras';
import { listarColetas } from '../services/coletas';
import { useSessao } from '../sessao/SessaoContext';
import { cores, raio } from '../theme';
import { Coleta } from '../tipos';
import { fontes, rotuloMaiusculo } from '../tipografia';

/**
 * Agenda da doadora, como no protótipo. "Tenho leite disponível" só aparece quando ela pode usar
 * (UC04); quando não pode, a tela explica o motivo.
 */
export function MinhasColetasScreen({ navigation }: PropsTela<'MinhasColetas'>) {
  const { usuario } = useSessao();
  const { dados, erro, carregando, recarregar } = useCarregar(() => listarColetas({ page: 1, pageSize: 100 }));
  // Liberação com exames a atualizar (decisão de 2026-11-19). Complementar: se falhar, vale só a aptidão.
  const { dados: cadastro } = useCarregar(() => buscarDoadora(usuario!.id));

  if (carregando && !dados) return <Carregando />;
  if (erro && !dados) return <ErroAoCarregar mensagem={erro} aoTentarDeNovo={recarregar} />;

  const coletas = dados?.itens ?? [];
  const liberadaComExames = usuario?.doadora?.statusAptidao === 'pendente' && cadastro?.coletaComExamesAAtualizar === true;
  const apta = usuario?.doadora?.statusAptidao === 'apta' || liberadaComExames;
  const { kitRecebido, leiteEmAberto: coletaEmAberto, abertas: proximas, historico } = resumoColetasDoadora(coletas);
  const podeInformar = apta && kitRecebido && !coletaEmAberto;
  const diasComColeta = new Set(proximas.map((c) => c.dataAgendada).filter((d): d is string => d !== null));
  const abrir = (c: Coleta) => navigation.navigate('ColetaDetalhe', { coletaId: c.id });

  return (
    <Tela rodape={podeInformar ? <Botao titulo="Tenho leite disponível" aoPressionar={() => navigation.navigate('InformarDisponibilidade')} /> : undefined}>
      <FaixaDaSemana hoje={hojeIso()} diasComColeta={diasComColeta} />

      {!apta && <Mensagem tipo="info" texto="Você poderá informar disponibilidade de leite depois que a equipe do BLH validar seus exames." />}
      {apta && !kitRecebido && (
        <Mensagem
          tipo="info"
          texto={
            liberadaComExames
              ? 'A equipe liberou a entrega do seu kit enquanto você atualiza os exames. Assim que receber, você já pode avisar aqui quando tiver leite.'
              : 'Você foi aprovada! A equipe vai agendar a entrega do seu kit de coleta. Assim que receber, você já pode avisar aqui quando tiver leite.'
          }
        />
      )}
      {coletaEmAberto && <Mensagem tipo="info" texto="Você já tem uma coleta em aberto. Se não puder na data marcada, abra a coleta. Para outras mudanças, fale com a equipe do BLH." />}

      <Text style={estilos.secao}>Coletas marcadas</Text>
      {proximas.length === 0 ? (
        <Text style={estilos.vazio}>Nenhuma coleta marcada.</Text>
      ) : (
        proximas.map((c) => <CartaoColeta key={c.id} coleta={c} paraEquipe={false} aoPressionar={() => abrir(c)} />)
      )}

      {historico.length > 0 && (
        <>
          <Text style={estilos.secao}>Histórico</Text>
          {historico.map((c) =>
            // A entrega do kit é o marco do início das doações (como no protótipo).
            c.tipo === 'entrega_kit' && c.statusColeta === 'realizada' ? (
              <MarcoKit key={c.id} coleta={c} aoPressionar={() => abrir(c)} />
            ) : (
              <CartaoColeta key={c.id} coleta={c} paraEquipe={false} aoPressionar={() => abrir(c)} />
            ),
          )}
        </>
      )}
    </Tela>
  );
}

function MarcoKit({ coleta, aoPressionar }: { coleta: Coleta; aoPressionar: () => void }) {
  const dia = coleta.registro?.dataRealizada ?? coleta.dataAgendada;
  return (
    <Pressable onPress={aoPressionar} style={({ pressed }) => [estilos.marco, pressed && { opacity: 0.7 }]} accessibilityRole="button" accessibilityLabel={`Marco: kit de coleta entregue${dia ? ` em ${isoParaDataBr(dia)}` : ''}`}>
      <View style={estilos.iconeMarco}>
        <Ionicons name="gift-outline" size={22} color={cores.rosaForte} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={estilos.tituloMarco}>Kit de coleta entregue</Text>
        <Text style={estilos.textoMarco}>{dia ? `${isoParaDataBr(dia)} · ` : ''}o começo da sua jornada como doadora</Text>
      </View>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  marco: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: cores.rosaClaro, borderRadius: raio.medio, padding: 14, marginBottom: 10 },
  iconeMarco: { width: 42, height: 42, borderRadius: 21, backgroundColor: cores.branco, alignItems: 'center', justifyContent: 'center' },
  tituloMarco: { fontFamily: fontes.semiNegrito, fontSize: 15, color: cores.tinta },
  textoMarco: { fontFamily: fontes.texto, fontSize: 13, color: cores.tinta },
  secao: { ...rotuloMaiusculo, marginTop: 8, marginBottom: 8 },
  vazio: { fontFamily: fontes.texto, fontSize: 14, color: cores.tintaSuave, marginBottom: 12 },
});
