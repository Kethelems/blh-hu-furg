import { StyleSheet, Text } from 'react-native';
import { Botao } from '../componentes/Botao';
import { CartaoColeta, FaixaDaSemana } from '../componentes/Coletas';
import { Mensagem } from '../componentes/Mensagem';
import { Carregando, ErroAoCarregar, Tela } from '../componentes/Tela';
import { hojeIso } from '../formularios/conversores';
import { useCarregar } from '../hooks';
import { PropsTela } from '../navegacao';
import { listarColetas } from '../services/coletas';
import { useSessao } from '../sessao/SessaoContext';
import { cores } from '../theme';
import { Coleta } from '../tipos';
import { fontes, rotuloMaiusculo } from '../tipografia';

const EM_ABERTO = ['solicitada', 'agendada'];

/**
 * Agenda da doadora, como a tela "Agenda" do protótipo: faixa da semana, próximas coletas e
 * histórico. O botão "Tenho leite disponível" só aparece quando ela pode usá-lo (UC04: apta e com
 * o kit recebido, sem outra coleta em aberto); quando não pode, a tela explica por quê.
 * O backend confere tudo de novo ao receber o pedido.
 */
export function MinhasColetasScreen({ navigation }: PropsTela<'MinhasColetas'>) {
  const { usuario } = useSessao();
  const { dados, erro, carregando, recarregar } = useCarregar(() => listarColetas({ page: 1, pageSize: 100 }));

  if (carregando && !dados) return <Carregando />;
  if (erro && !dados) return <ErroAoCarregar mensagem={erro} aoTentarDeNovo={recarregar} />;

  const coletas = dados?.itens ?? [];
  const apta = usuario?.doadora?.statusAptidao === 'apta';
  const kitRecebido = coletas.some((c) => c.tipo === 'entrega_kit' && c.statusColeta === 'realizada');
  const coletaEmAberto = coletas.some((c) => c.tipo === 'coleta_leite' && EM_ABERTO.includes(c.statusColeta));
  const podeInformar = apta && kitRecebido && !coletaEmAberto;

  // Próximas: a mais próxima primeiro (pedido ainda sem data por último).
  const proximas = coletas.filter((c) => EM_ABERTO.includes(c.statusColeta)).sort((a, b) => (a.dataAgendada ?? '9999').localeCompare(b.dataAgendada ?? '9999'));
  const historico = coletas.filter((c) => !EM_ABERTO.includes(c.statusColeta));
  const diasComColeta = new Set(proximas.map((c) => c.dataAgendada).filter((d): d is string => d !== null));
  const abrir = (c: Coleta) => navigation.navigate('ColetaDetalhe', { coletaId: c.id });

  return (
    <Tela rodape={podeInformar ? <Botao titulo="Tenho leite disponível" aoPressionar={() => navigation.navigate('InformarDisponibilidade')} /> : undefined}>
      <FaixaDaSemana hoje={hojeIso()} diasComColeta={diasComColeta} />

      {!apta && <Mensagem tipo="info" texto="Você poderá informar disponibilidade de leite depois que a equipe do BLH validar seus exames." />}
      {apta && !kitRecebido && <Mensagem tipo="info" texto="Você foi aprovada! A equipe vai agendar a entrega do seu kit de coleta. Assim que receber, você já pode avisar aqui quando tiver leite." />}
      {coletaEmAberto && <Mensagem tipo="info" texto="Você já tem uma coleta em aberto. Para alterá-la, fale com a equipe do BLH." />}

      <Text style={estilos.secao}>Coletas marcadas</Text>
      {proximas.length === 0 ? (
        <Text style={estilos.vazio}>Nenhuma coleta marcada.</Text>
      ) : (
        proximas.map((c) => <CartaoColeta key={c.id} coleta={c} paraEquipe={false} aoPressionar={() => abrir(c)} />)
      )}

      {historico.length > 0 && (
        <>
          <Text style={estilos.secao}>Histórico</Text>
          {historico.map((c) => (
            <CartaoColeta key={c.id} coleta={c} paraEquipe={false} aoPressionar={() => abrir(c)} />
          ))}
        </>
      )}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  secao: { ...rotuloMaiusculo, marginTop: 8, marginBottom: 8 },
  vazio: { fontFamily: fontes.texto, fontSize: 14, color: cores.tintaSuave, marginBottom: 12 },
});
