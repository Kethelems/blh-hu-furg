import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { ComponentProps, ReactNode, useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Botao } from '../componentes/Botao';
import { AcaoCartao, CartaoColeta, SeloColeta, janelaHorario, ondeColeta, quandoColeta } from '../componentes/Coletas';
import { useModoPC } from '../componentes/LayoutWeb';
import { GrupoLista, ItemLista } from '../componentes/ItemLista';
import { Carregando, ErroAoCarregar, Tela } from '../componentes/Tela';
import { agoraNoBlh, hojeIso } from '../formularios/conversores';
import { useCarregar } from '../hooks';
import { PropsTela } from '../navegacao';
import { listarColetas } from '../services/coletas';
import { listarDoadoras } from '../services/doadoras';
import { buscarUsuarioLogado } from '../services/sessao';
import { useSessao } from '../sessao/SessaoContext';
import { cores, raio, selos } from '../theme';
import { NOME_TIPO_COLETA, Usuario } from '../tipos';
import { fontes, rotuloMaiusculo } from '../tipografia';

type Navegacao = PropsTela<'Inicio'>['navigation'];
type NomeIcone = ComponentProps<typeof Ionicons>['name'];

/** Início do degradê do cartão de situação: um tom mais claro da mesma cor (o fim é o fundo do selo). */
const DEGRADE_CLARO = { verde: '#f0f8f2', ambar: '#fdf5e3', vermelho: '#fcefee' } as const;

/** "Bom dia" / "Boa tarde" / "Boa noite" (como no protótipo), pela hora de Rio Grande. */
function saudacao(): string {
  const { hora } = agoraNoBlh();
  return hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
}

/**
 * Início. Doadora: a Home do protótipo (situação, próxima coleta, "Tenho leite disponível" e
 * atalhos). Equipe: atalhos de gestão (a Home completa da equipe, com o painel do dia, vem com
 * os indicadores).
 */
export function HomeScreen({ navigation }: PropsTela<'Inicio'>) {
  const { usuario, encerrar, atualizarUsuario } = useSessao();
  const [saindo, setSaindo] = useState(false);
  const largo = useModoPC(); // PC da equipe (RNF01): barra lateral, painel largo e tabelas

  // Atualiza a situação sempre que a Home volta a aparecer: se a equipe aprovou o cadastro
  // enquanto isso, a doadora vê "Apta" e a matrícula sem precisar sair e entrar de novo.
  // Falha aqui não atrapalha a tela (mostra o último dado conhecido); sessão caída é tratada no api.ts.
  useFocusEffect(
    useCallback(() => {
      buscarUsuarioLogado()
        .then((atual) => atual && atualizarUsuario(atual))
        .catch(() => undefined);
    }, [atualizarUsuario]),
  );
  if (!usuario) return null;

  const primeiroNome = usuario.nome.split(' ')[0];

  async function sairDaConta() {
    setSaindo(true);
    await encerrar();
  }

  return (
    // PC da equipe: "Sair" fica na barra lateral, e o painel usa a largura maior.
    // Doadora: "Sair" fica em "Meu cadastro" (ação rara não ocupa a Home). Equipe no PC: na barra
    // lateral. Equipe em tela estreita (sem barra nem "Meu cadastro"): continua no rodapé.
    <Tela larga={largo} rodape={usuario.perfil === 'equipe' && !largo ? <Botao titulo="Sair da conta" variante="secundario" carregando={saindo} aoPressionar={sairDaConta} /> : undefined}>
      {/* A equipe tem o próprio topo no painel ("Equipe" é o nome da conta compartilhada, não de uma pessoa). */}
      {usuario.doadora && (
        <>
          <Text style={estilos.sobretitulo}>DOADORA</Text>
          <Text style={estilos.titulo}>
            {saudacao()}, {primeiroNome}!
          </Text>
          <InicioDoadora usuario={usuario} doadora={usuario.doadora} navigation={navigation} />
        </>
      )}

      {usuario.perfil === 'equipe' && <PainelEquipe navigation={navigation} largo={largo} />}
    </Tela>
  );
}

/**
 * Home da doadora, como no protótipo. O botão "Tenho leite disponível" fica SEMPRE à vista;
 * quando ela ainda não pode usá-lo (UC04: apta e com o kit recebido, sem outra coleta em aberto),
 * ele fica desabilitado com o motivo escrito embaixo, em vez de simplesmente sumir.
 */
function InicioDoadora({ usuario, doadora, navigation }: { usuario: Usuario; doadora: NonNullable<Usuario['doadora']>; navigation: Navegacao }) {
  // As coletas dizem se o kit já foi entregue e qual é a próxima. Recarrega ao voltar para a Home.
  const { dados, erro, carregando, recarregar } = useCarregar(() => listarColetas({ page: 1, pageSize: 100 }));
  const coletas = dados?.itens;

  const apta = doadora.statusAptidao === 'apta';
  const kitRecebido = coletas?.some((c) => c.tipo === 'entrega_kit' && c.statusColeta === 'realizada') ?? false;
  // A mais próxima primeiro: agendadas por data; pedido ainda sem data por último.
  const proxima = coletas
    ?.filter((c) => c.statusColeta === 'solicitada' || c.statusColeta === 'agendada')
    .sort((a, b) => (a.dataAgendada ?? '9999').localeCompare(b.dataAgendada ?? '9999'))[0];
  const leiteEmAberto = coletas?.some((c) => c.tipo === 'coleta_leite' && (c.statusColeta === 'solicitada' || c.statusColeta === 'agendada')) ?? false;

  // Situação, nos estados do protótipo: em análise, pendências, aguardando kit, apta.
  // Situação, nos estados do protótipo, com a cor pelo SIGNIFICADO (verde = liberada,
  // âmbar = aguardando, vermelho = pendência) e um ícone, para não depender só da cor.
  const visualApta = { tom: 'verde', icone: 'checkmark-circle' } as const;
  const situacao: { titulo: string; texto: string; tom: 'verde' | 'ambar' | 'vermelho'; icone: NomeIcone } =
    doadora.statusAptidao === 'pendente'
      ? { titulo: 'Em análise', texto: 'A equipe do BLH vai analisar seus documentos e avisar quando sua aptidão for definida.', tom: 'ambar', icone: 'time' }
      : doadora.statusAptidao === 'nao_apta'
        ? { titulo: 'Pendências nos exames', texto: 'A equipe enviou uma mensagem explicando o que falta. Depois de corrigir, envie os documentos de novo.', tom: 'vermelho', icone: 'alert-circle' }
        : // Só diz "aguardando kit" depois que as coletas chegaram (antes disso, não se sabe).
          coletas && !kitRecebido
          ? { titulo: 'Aguardando kit', texto: 'Você foi aprovada! A equipe vai agendar a entrega do seu kit de coleta (frascos e orientações).', tom: 'ambar', icone: 'cube' }
          : leiteEmAberto
            ? // Com coleta em andamento, o texto não pode mandar "avisar aqui" (o botão está bloqueado).
              proxima?.dataAgendada
              ? { titulo: 'Apta para doar', texto: 'Sua próxima coleta já está marcada. Mantenha os frascos congelados até lá.', ...visualApta }
              : { titulo: 'Apta para doar', texto: 'Seu pedido foi enviado. A equipe vai agendar a coleta e avisar você.', ...visualApta }
            : { titulo: 'Apta para doar', texto: 'Quando tiver leite congelado para doar, é só avisar aqui.', ...visualApta };

  // Motivo do botão desabilitado (null = pode usar). Enquanto as coletas carregam, fica desabilitado sem texto.
  const motivoBloqueio = !coletas
    ? ''
    : !apta
      ? 'Disponível depois que a equipe validar seus exames.'
      : !kitRecebido
        ? 'Disponível depois que você receber o kit de coleta.'
        : leiteEmAberto
          ? 'Você já tem uma coleta em aberto. Para alterá-la, fale com a equipe do BLH.'
          : null;

  return (
    <>
      {/* Cartão de destaque do protótipo (.hero-rose): situação e matrícula. */}
      {/* Cartão de destaque do protótipo (degradê pastel), na cor da situação. */}
      <LinearGradient colors={[DEGRADE_CLARO[situacao.tom], selos[situacao.tom].fundo]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={estilos.destaque}>
        <Text style={estilos.rotuloDestaque}>Situação</Text>
        <View style={estilos.linhaSituacao}>
          <Ionicons name={situacao.icone} size={26} color={selos[situacao.tom].texto} />
          <Text style={[estilos.situacao, { color: selos[situacao.tom].texto }]}>{situacao.titulo}</Text>
        </View>
        <Text style={estilos.textoDestaque}>{situacao.texto}</Text>
        {/* matrícula só existe depois que a equipe aprova o cadastro (regra de negócio) */}
        {doadora.matricula && <Text style={estilos.matricula}>Matrícula {doadora.matricula}</Text>}
      </LinearGradient>

      {proxima && (
        <Pressable
          onPress={() => navigation.navigate('ColetaDetalhe', { coletaId: proxima.id })}
          style={({ pressed }) => [estilos.cartao, pressed && { opacity: 0.7 }]}
          accessibilityRole="button"
          accessibilityLabel={`Próxima coleta: ${quandoColeta(proxima)}`}
        >
          <View style={estilos.linhaCartao}>
            <Text style={estilos.rotulo}>Próxima {proxima.tipo === 'entrega_kit' ? 'visita' : 'coleta'}</Text>
            <SeloColeta status={proxima.statusColeta} />
          </View>
          <Text style={estilos.quando}>{proxima.dataAgendada ? quandoColeta(proxima) : 'A equipe vai agendar'}</Text>
          {/* Só as horas ("entre 13h30 e 17h"): o período já aparece na linha de cima. */}
          {proxima.dataAgendada && janelaHorario(proxima)?.split(' · ')[1] && <Text style={estilos.janela}>{janelaHorario(proxima)!.split(' · ')[1]}</Text>}
          <Text style={estilos.detalhe}>
            {NOME_TIPO_COLETA[proxima.tipo]} · {ondeColeta(proxima)}
          </Text>
        </Pressable>
      )}

      <Botao titulo="Tenho leite disponível" aoPressionar={() => navigation.navigate('InformarDisponibilidade')} desabilitado={motivoBloqueio !== null} />
      {erro && !coletas ? (
        // Sem as coletas não dá para saber se ela pode informar disponibilidade: explica e oferece tentar de novo.
        <Pressable onPress={recarregar} disabled={carregando} accessibilityRole="button" style={estilos.tentar}>
          <Text style={estilos.motivo}>Não foi possível carregar suas coletas.</Text>
          <Text style={estilos.link}>{carregando ? 'Carregando…' : 'Tentar de novo'}</Text>
        </Pressable>
      ) : motivoBloqueio ? (
        <Text style={estilos.motivo}>{motivoBloqueio}</Text>
      ) : null}

      <View style={estilos.atalhos}>
        <GrupoLista>
          <ItemLista icone="calendar-outline" titulo="Minhas coletas" descricao="Agenda e histórico de doações" aoPressionar={() => navigation.navigate('MinhasColetas')} />
          <ItemLista icone="person-outline" titulo="Meu cadastro" descricao="Dados pessoais, saúde e bebês" aoPressionar={() => navigation.navigate('MeuCadastro')} />
          <ItemLista icone="document-text-outline" titulo="Documentos e exames" descricao="Carteira de gestante e exames" aoPressionar={() => navigation.navigate('Documentos', { doadoraId: usuario.id })} ultimo />
        </GrupoLista>
      </View>
    </>
  );
}

/**
 * Painel da equipe: o que PRECISA DE ATENÇÃO (pedidos a agendar, cadastros em análise, kits a
 * entregar, frascos no laboratório), a rota de hoje e as próximas coletas. Cada número leva
 * direto à lista certa. "Litros captados no mês" fica para o módulo de Indicadores.
 */
function PainelEquipe({ navigation, largo }: { navigation: Navegacao; largo: boolean }) {
  // Todos os pedidos vão juntos (Promise.all). Para os totais, basta 1 item por página:
  // a API já devolve a contagem em meta.total.
  const { dados, erro, carregando, recarregar } = useCarregar(async () => {
    const hoje = hojeIso();
    const [ativas, triagem, kit, pedidos, laboratorio, rota, proximas] = await Promise.all([
      listarDoadoras({ statusCadastro: 'ativo', page: 1, pageSize: 1 }),
      listarDoadoras({ statusCadastro: 'ativo', statusAptidao: 'pendente', page: 1, pageSize: 1 }),
      listarDoadoras({ aguardandoKit: true, page: 1, pageSize: 1 }),
      listarColetas({ statusColeta: 'solicitada', page: 1, pageSize: 1 }),
      listarColetas({ statusColeta: 'realizada', tipo: 'coleta_leite', resultadoLaboratorio: 'aguardando', page: 1, pageSize: 1 }),
      listarColetas({ dataInicio: hoje, dataFim: hoje, page: 1, pageSize: 100 }),
      listarColetas({ statusColeta: 'agendada', dataInicio: amanha(hoje), page: 1, pageSize: 5 }),
    ]);
    return {
      ativas: ativas.meta.total,
      triagem: triagem.meta.total,
      kit: kit.meta.total,
      pedidos: pedidos.meta.total,
      laboratorio: laboratorio.meta.total,
      // Rota do dia: as visitas de hoje, menos as canceladas (já vêm na ordem da rota).
      rotaHoje: rota.itens.filter((c) => c.statusColeta !== 'cancelada'),
      proximas: proximas.itens,
    };
  });

  const topo = (
    <View style={[estilos.topoPainel, largo && estilos.topoPainelPC]}>
      <View style={{ flex: 1 }}>
        <Text style={estilos.sobretitulo}>{dataPorExtenso()}</Text>
        <Text style={estilos.titulo}>{saudacao()}!</Text>
        {dados && <Text style={estilos.resumo}>{dados.ativas === 1 ? '1 doadora ativa' : `${dados.ativas} doadoras ativas`} no Banco de Leite</Text>}
      </View>
      <Botao titulo="+ Cadastrar doadora" aoPressionar={() => navigation.navigate('CadastrarDoadora')} />
    </View>
  );

  if (!dados) {
    return (
      <>
        {topo}
        {erro ? <ErroAoCarregar mensagem={erro} aoTentarDeNovo={recarregar} /> : carregando ? <Carregando /> : null}
      </>
    );
  }

  const rotaDeHoje = (
    <Quadro titulo="Rota de hoje" acao={{ texto: 'Ver agenda', aoPressionar: () => navigation.navigate('Coletas', { aba: 'agendadas' }) }}>
      {dados.rotaHoje.length === 0 ? (
        <Vazio icone="car-outline" texto="Nenhuma coleta marcada para hoje." />
      ) : (
        dados.rotaHoje.map((c) => (
          <CartaoColeta
            key={c.id}
            coleta={c}
            paraEquipe
            aoPressionar={() => navigation.navigate('ColetaDetalhe', { coletaId: c.id })}
            acoes={c.statusColeta === 'agendada' ? <AcaoCartao titulo="Registrar" principal aoPressionar={() => navigation.navigate('RegistrarColeta', { coletaId: c.id })} /> : undefined}
          />
        ))
      )}
    </Quadro>
  );

  const proximasColetas = (
    <Quadro titulo="Próximas coletas">
      {dados.proximas.length === 0 ? (
        <Vazio icone="calendar-clear-outline" texto="Nenhuma coleta agendada para os próximos dias." />
      ) : (
        dados.proximas.map((c, i) => (
          <Pressable
            key={c.id}
            onPress={() => navigation.navigate('ColetaDetalhe', { coletaId: c.id })}
            style={({ pressed }) => [estilos.proxima, i < dados.proximas.length - 1 && estilos.divisoria, pressed && { opacity: 0.6 }]}
            accessibilityRole="button"
          >
            <Text style={estilos.proximaData}>{quandoColeta(c)}</Text>
            <Text style={estilos.proximaNome} numberOfLines={1}>
              {c.doadora.nome}
            </Text>
            <Text style={estilos.proximaDetalhe} numberOfLines={1}>
              {NOME_TIPO_COLETA[c.tipo]} · {c.localColeta === 'posto' ? c.nomePosto : c.bairro}
            </Text>
          </Pressable>
        ))
      )}
    </Quadro>
  );

  return (
    <>
      {topo}

      <Text style={estilos.rotuloSecao}>Precisa de atenção</Text>
      <View style={estilos.indicadores}>
        <Indicador largo={largo} icone="calendar-outline" valor={dados.pedidos} rotulo="Pedidos a agendar" aoPressionar={() => navigation.navigate('Coletas', { aba: 'agendar' })} />
        <Indicador largo={largo} icone="document-text-outline" valor={dados.triagem} rotulo="Cadastros em análise" aoPressionar={() => navigation.navigate('Doadoras', { aba: 'analise' })} />
        <Indicador largo={largo} icone="cube-outline" valor={dados.kit} rotulo="Kits a entregar" aoPressionar={() => navigation.navigate('Doadoras', { aba: 'kit' })} />
        <Indicador largo={largo} icone="flask-outline" valor={dados.laboratorio} rotulo="No laboratório" aoPressionar={() => navigation.navigate('Coletas', { aba: 'laboratorio' })} />
      </View>

      {largo ? (
        <View style={estilos.colunas}>
          <View style={estilos.colunaDia}>{rotaDeHoje}</View>
          <View style={estilos.colunaAcoes}>{proximasColetas}</View>
        </View>
      ) : (
        <>
          {rotaDeHoje}
          {proximasColetas}
        </>
      )}
    </>
  );
}



/**
 * Cartão de "Precisa de atenção": ícone, número grande e o que é. Leva à lista certa.
 * Âmbar quando há algo pendente; cinza quando está zerado (padrão de cor por significado).
 */
function Indicador({ icone, valor, rotulo, aoPressionar, largo }: { icone: NomeIcone; valor: number; rotulo: string; aoPressionar: () => void; largo: boolean }) {
  const tom = valor > 0 ? selos.ambar : selos.cinza;
  return (
    <Pressable
      onPress={aoPressionar}
      style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [estilos.indicador, largo ? estilos.indicadorPC : estilos.indicadorCelular, (pressed || hovered) && estilos.indicadorAtivo]}
      accessibilityRole="button"
      accessibilityLabel={`${rotulo}: ${valor}`}
    >
      <View style={[estilos.iconeIndicador, { backgroundColor: tom.fundo }]}>
        <Ionicons name={icone} size={20} color={tom.texto} />
      </View>
      <Text style={[estilos.valorIndicador, valor === 0 && estilos.valorZerado]}>{valor}</Text>
      <Text style={estilos.rotuloIndicador}>{rotulo}</Text>
    </Pressable>
  );
}

/** Cartão branco com título (e link opcional à direita) que agrupa um bloco do painel. */
function Quadro({ titulo, acao, children }: { titulo: string; acao?: { texto: string; aoPressionar: () => void }; children: ReactNode }) {
  return (
    <View style={estilos.quadro}>
      <View style={estilos.linhaSecao}>
        <Text style={estilos.tituloQuadro}>{titulo}</Text>
        {acao && (
          <Pressable onPress={acao.aoPressionar} hitSlop={8} accessibilityRole="link">
            <Text style={estilos.link}>{acao.texto}</Text>
          </Pressable>
        )}
      </View>
      {children}
    </View>
  );
}

/** Estado vazio com ícone: a área não parece "quebrada" quando não há nada. */
function Vazio({ icone, texto }: { icone: NomeIcone; texto: string }) {
  return (
    <View style={estilos.vazioQuadro}>
      <Ionicons name={icone} size={28} color={cores.tintaSuave} />
      <Text style={estilos.vazio}>{texto}</Text>
    </View>
  );
}

const DIAS_SEMANA = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** "Terça-feira, 6 de outubro" (data de Rio Grande, como a saudação). */
function dataPorExtenso(): string {
  const data = new Date(`${hojeIso()}T00:00:00Z`);
  return `${DIAS_SEMANA[data.getUTCDay()]}, ${data.getUTCDate()} de ${MESES[data.getUTCMonth()]}`;
}

/** O dia seguinte, "AAAA-MM-DD". */
function amanha(hoje: string): string {
  const data = new Date(`${hoje}T00:00:00Z`);
  data.setUTCDate(data.getUTCDate() + 1);
  return data.toISOString().slice(0, 10);
}

const estilos = StyleSheet.create({
  // --- Painel da equipe ---
  topoPainel: { gap: 12, marginBottom: 8 },
  topoPainelPC: { flexDirection: 'row', alignItems: 'center' },
  resumo: { fontFamily: fontes.texto, fontSize: 14, color: cores.tintaSuave, marginTop: -10 },
  rotuloSecao: { ...rotuloMaiusculo, marginTop: 20, marginBottom: 10 },
  indicadores: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 20 },
  indicador: { backgroundColor: cores.branco, borderRadius: raio.medio, borderWidth: 1, borderColor: cores.borda, padding: 16, gap: 6 },
  indicadorPC: { flex: 1, minWidth: 170 },
  indicadorCelular: { width: '47%', flexGrow: 1 },
  indicadorAtivo: { borderColor: cores.rosaMedio, backgroundColor: '#fffdf8' },
  iconeIndicador: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  valorIndicador: { fontFamily: fontes.titulo, fontSize: 30, color: cores.tinta, lineHeight: 34 },
  valorZerado: { color: cores.tintaSuave },
  rotuloIndicador: { fontFamily: fontes.medio, fontSize: 13, color: cores.tintaSuave },
  quadro: { backgroundColor: cores.branco, borderRadius: raio.medio, borderWidth: 1, borderColor: cores.borda, padding: 18, marginBottom: 16 },
  tituloQuadro: { fontFamily: fontes.titulo, fontSize: 19, color: cores.tinta },
  linhaSecao: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  vazioQuadro: { alignItems: 'center', gap: 8, paddingVertical: 24 },
  vazio: { fontFamily: fontes.texto, fontSize: 14, color: cores.tintaSuave, textAlign: 'center' },
  proxima: { paddingVertical: 10, gap: 2 },
  divisoria: { borderBottomWidth: 1, borderBottomColor: cores.borda },
  proximaData: { fontFamily: fontes.semiNegrito, fontSize: 13, color: cores.rosaForte },
  proximaNome: { fontFamily: fontes.semiNegrito, fontSize: 15, color: cores.tinta },
  proximaDetalhe: { fontFamily: fontes.texto, fontSize: 13, color: cores.tintaSuave },
  colunas: { flexDirection: 'row', gap: 20, alignItems: 'flex-start' },
  colunaDia: { flex: 3 },
  colunaAcoes: { flex: 2 },
  // --- Comum e Home da doadora ---
  sobretitulo: { ...rotuloMaiusculo, marginTop: 8 },
  titulo: { fontSize: 28, fontFamily: fontes.titulo, color: cores.tinta, marginTop: 4, marginBottom: 16 },
  destaque: { borderRadius: raio.grande, padding: 20, marginBottom: 12, gap: 4 },
  rotuloDestaque: { ...rotuloMaiusculo, color: cores.tinta },
  situacao: { flex: 1, fontFamily: fontes.titulo, fontSize: 24, color: cores.tinta },
  linhaSituacao: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  textoDestaque: { fontFamily: fontes.texto, fontSize: 14, color: cores.tinta, lineHeight: 20 },
  matricula: { fontFamily: fontes.semiNegrito, fontSize: 13, color: cores.tinta, marginTop: 6 },
  cartao: { backgroundColor: cores.branco, borderRadius: raio.medio, borderWidth: 1, borderColor: cores.borda, padding: 16, marginBottom: 12, gap: 4 },
  linhaCartao: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  rotulo: { ...rotuloMaiusculo },
  quando: { fontFamily: fontes.titulo, fontSize: 20, color: cores.tinta, marginTop: 4 },
  detalhe: { fontFamily: fontes.texto, fontSize: 14, color: cores.tintaSuave },
  janela: { fontFamily: fontes.semiNegrito, fontSize: 15, color: cores.tinta },
  motivo: { fontFamily: fontes.texto, fontSize: 13, color: cores.tintaSuave, textAlign: 'center', marginTop: 8, lineHeight: 18 },
  tentar: { alignItems: 'center', minHeight: 48, justifyContent: 'center' },
  link: { fontFamily: fontes.semiNegrito, fontSize: 14, color: cores.rosaForte },
  atalhos: { marginTop: 16 },
});
