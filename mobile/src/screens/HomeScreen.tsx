import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { ComponentProps, useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BannerCampanha } from '../componentes/BannerCampanha';
import { Botao } from '../componentes/Botao';
import { CartaoFrasco } from '../componentes/CartaoFrasco';
import { AcaoCartao, CartaoColeta, SeloColeta, janelaHorario, ondeColeta, quandoColeta, resumoColetasDoadora } from '../componentes/Coletas';
import { GrupoBotoes, useModoPC } from '../componentes/LayoutWeb';
import { GrupoLista, ItemLista } from '../componentes/ItemLista';
import { Quadro } from '../componentes/Quadro';
import { RedesSociais } from '../componentes/RedesSociais';
import { ContadorNaoLidas } from '../componentes/Selo';
import { Carregando, ErroAoCarregar, Tela } from '../componentes/Tela';
import { agoraNoBlh, dataPorExtenso, hojeIso, litros, numeroParaTextoBr, somarDias } from '../formularios/conversores';
import { useCarregar } from '../hooks';
import { PropsTela } from '../navegacao';
import { listarColetas } from '../services/coletas';
import { contarMensagensNaoLidas, contarNotificacoesNaoLidas } from '../services/comunicacao';
import { buscarBanner } from '../services/configuracao';
import { buscarResumo } from '../services/indicadores';
import { buscarDoadora, listarDoadoras } from '../services/doadoras';
import { buscarUsuarioLogado } from '../services/sessao';
import { useSessao } from '../sessao/SessaoContext';
import { cores, raio, selos } from '../theme';
import { NOME_TIPO_COLETA, Usuario } from '../tipos';
import { fontes, rotuloMaiusculo } from '../tipografia';

type Navegacao = PropsTela<'Inicio'>['navigation'];
type NomeIcone = ComponentProps<typeof Ionicons>['name'];

/** Início do degradê do cartão de situação (tom mais claro da mesma cor). */
const DEGRADE_CLARO = { verde: '#f0f8f2', ambar: '#fdf5e3', vermelho: '#fcefee' } as const;

/** Saudação pela hora de Rio Grande. */
function saudacao(): string {
  const { hora } = agoraNoBlh();
  return hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
}

/** Tela inicial: Home da doadora ou painel da equipe. */
export function HomeScreen({ navigation }: PropsTela<'Inicio'>) {
  const { usuario, encerrar, atualizarUsuario } = useSessao();
  const [saindo, setSaindo] = useState(false);
  const largo = useModoPC(); // equipe no navegador do PC (RNF01)

  // Atualiza a situação ao voltar para a Home (ex.: a equipe aprovou o cadastro nesse meio-tempo).
  // Se falhar, a tela continua com o último dado.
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
    // "Sair" fica em Meu cadastro (doadora) ou na barra lateral (equipe no PC). Só a equipe em
    // tela estreita tem o botão no rodapé.
    <Tela larga={largo} rodape={usuario.perfil === 'equipe' && !largo ? <Botao titulo="Sair da conta" variante="secundario" carregando={saindo} aoPressionar={sairDaConta} /> : undefined}>
      {/* O painel da equipe tem o próprio topo. */}
      {usuario.doadora && <InicioDoadora doadoraId={usuario.id} doadora={usuario.doadora} primeiroNome={primeiroNome} navigation={navigation} />}

      {usuario.perfil === 'equipe' && <PainelEquipe navigation={navigation} largo={largo} />}
    </Tela>
  );
}

/**
 * Home da doadora. "Tenho leite disponível" fica sempre visível; quando ela ainda não pode usar
 * (UC04: apta, com kit e sem coleta em aberto), aparece bloqueado com o motivo.
 */
function InicioDoadora({
  doadoraId,
  doadora,
  primeiroNome,
  navigation,
}: {
  doadoraId: number;
  doadora: NonNullable<Usuario['doadora']>;
  primeiroNome: string;
  navigation: Navegacao;
}) {
  // As coletas dizem se o kit foi entregue e qual é a próxima.
  const { dados, erro, carregando, recarregar } = useCarregar(() => listarColetas({ page: 1, pageSize: 100 }));
  const coletas = dados?.itens;
  // Cadastro completo: início do frasco e liberação com exames a atualizar (decisões de 2026-11-19).
  // Complementar: se falhar, a Home segue como antes.
  const { dados: cadastro, recarregar: recarregarCadastro } = useCarregar(() => buscarDoadora(doadoraId));

  const liberadaComExames = doadora.statusAptidao === 'pendente' && cadastro?.coletaComExamesAAtualizar === true;
  // Pode receber kit e doar: apta, ou pendente com a coleta liberada pela equipe.
  const apta = doadora.statusAptidao === 'apta' || liberadaComExames;
  const resumo = coletas ? resumoColetasDoadora(coletas) : null;
  const kitRecebido = resumo?.kitRecebido ?? false;
  const leiteEmAberto = resumo?.leiteEmAberto ?? false;
  const proxima = resumo?.abertas[0];
  // Avisos novos; se falhar, o atalho aparece sem o número.
  const { dados: notificacoesNovas } = useCarregar(contarNotificacoesNaoLidas);
  // Campanha do BLH (UC20). É complementar: se falhar, a Home segue sem ela.
  const { dados: banner } = useCarregar(buscarBanner);

  // Situação com cor pelo significado e ícone, para não depender só da cor.
  const visualApta = { tom: 'verde', icone: 'checkmark-circle' } as const;
  const situacao: { titulo: string; texto: string; tom: 'verde' | 'ambar' | 'vermelho'; icone: NomeIcone } =
    liberadaComExames
      ? {
          titulo: 'Exames a atualizar',
          texto: 'A equipe liberou a entrega do kit e a coleta. Envie seus exames atualizados em "Documentos e exames": o leite só vai para os bebês depois que eles forem validados.',
          tom: 'ambar',
          icone: 'document-text',
        }
      : doadora.statusAptidao === 'pendente'
      ? { titulo: 'Em análise', texto: 'A equipe do BLH vai analisar seus documentos e avisar quando sua aptidão for definida.', tom: 'ambar', icone: 'time' }
      : doadora.statusAptidao === 'nao_apta'
        ? // Neutro de propósito (decisão da autora em 2026-11-20): pode ser algo a corrigir ou um
          // impedimento definitivo; nos dois casos, quem explica é a equipe do BLH, pessoalmente.
          { titulo: 'Aguardando contato da equipe', texto: 'A equipe do BLH vai falar com você sobre o seu cadastro. Se tiver dúvidas, veja suas mensagens.', tom: 'ambar', icone: 'chatbubble-ellipses' }
        : // Só mostra "aguardando kit" depois que as coletas carregaram.
          coletas && !kitRecebido
          ? {
              titulo: 'Aguardando kit',
              // Com a entrega já marcada, não diz mais que "a equipe vai agendar".
              texto:
                proxima?.tipo === 'entrega_kit' && proxima.statusColeta === 'agendada'
                  ? 'Você foi aprovada! A entrega do seu kit de coleta já está marcada: veja o dia logo abaixo.'
                  : 'Você foi aprovada! A equipe vai agendar a entrega do seu kit de coleta (frascos e orientações).',
              tom: 'ambar',
              icone: 'cube',
            }
          : leiteEmAberto
            ? // Com coleta em andamento, o botão está bloqueado.
              proxima?.dataAgendada
              ? { titulo: 'Apta para doar', texto: 'Sua próxima coleta já está marcada. Mantenha os frascos congelados até lá.', ...visualApta }
              : { titulo: 'Apta para doar', texto: 'Seu pedido foi enviado. A equipe vai agendar a coleta e avisar você.', ...visualApta }
            : { titulo: 'Apta para doar', texto: 'Quando tiver leite congelado para doar, é só avisar aqui.', ...visualApta };

  // Motivo do bloqueio (null = liberado; vazio enquanto carrega).
  const motivoBloqueio = !coletas
    ? ''
    : !apta
      ? 'Disponível depois que a equipe validar seus exames.'
      : !kitRecebido
        ? 'Disponível depois que você receber o kit de coleta.'
        : leiteEmAberto
          ? 'Você já tem uma coleta em aberto. Se não puder na data marcada, abra a coleta. Para outras mudanças, fale com a equipe do BLH.'
          : null;

  return (
    <>
      <View style={estilos.topoDoadora}>
        <View style={estilos.flex}>
          <Text style={estilos.sobretitulo}>DOADORA</Text>
          <Text style={estilos.titulo}>
            {saudacao()}, {primeiroNome}!
          </Text>
        </View>
        {/* Sininho das notificações, como no protótipo; a bolinha mostra quantas são novas. */}
        <Pressable
          onPress={() => navigation.navigate('Notificacoes')}
          hitSlop={6}
          style={({ pressed }) => [estilos.sino, pressed && { opacity: 0.6 }]}
          accessibilityRole="button"
          accessibilityLabel={notificacoesNovas ? `Notificações: ${notificacoesNovas} novas` : 'Notificações'}
        >
          <Ionicons name="notifications-outline" size={22} color={cores.tinta} />
          {notificacoesNovas ? (
            <View style={estilos.bolinhaSino}>
              <ContadorNaoLidas valor={notificacoesNovas} rotulo="notificações novas" />
            </View>
          ) : null}
        </Pressable>
      </View>

      {/* Cartão de destaque do protótipo, na cor da situação. */}
      <LinearGradient colors={[DEGRADE_CLARO[situacao.tom], selos[situacao.tom].fundo]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={estilos.destaque}>
        <Text style={estilos.rotuloDestaque}>Situação</Text>
        <View style={estilos.linhaSituacao}>
          <Ionicons name={situacao.icone} size={26} color={selos[situacao.tom].texto} />
          <Text style={[estilos.situacao, { color: selos[situacao.tom].texto }]}>{situacao.titulo}</Text>
        </View>
        <Text style={estilos.textoDestaque}>{situacao.texto}</Text>
        {/* A matrícula só existe depois da aprovação (regra de negócio). */}
        {doadora.matricula && <Text style={estilos.matricula}>Matrícula {doadora.matricula}</Text>}
      </LinearGradient>

      {banner && <BannerCampanha texto={banner.texto} imagemUrl={banner.imagemUrl} />}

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
          {/* Só as horas: o período já está na linha de cima. */}
          {proxima.dataAgendada && janelaHorario(proxima)?.split(' · ')[1] && <Text style={estilos.janela}>{janelaHorario(proxima)!.split(' · ')[1]}</Text>}
          <Text style={estilos.detalhe}>
            {NOME_TIPO_COLETA[proxima.tipo]} · {ondeColeta(proxima)}
          </Text>
        </Pressable>
      )}

      {/* Validade de 15 dias do leite: depois do kit, enquanto não há coleta de leite em aberto. */}
      {apta && kitRecebido && cadastro && <CartaoFrasco doadoraId={doadoraId} inicioFrasco={cadastro.dataInicioFrasco} aoSalvar={recarregarCadastro} />}

      <Botao titulo="Tenho leite disponível" aoPressionar={() => navigation.navigate('InformarDisponibilidade')} desabilitado={motivoBloqueio !== null} />
      {erro && !coletas ? (
        // Sem as coletas não dá para saber se ela pode doar.
        <Pressable onPress={recarregar} disabled={carregando} accessibilityRole="button" style={estilos.tentar}>
          <Text style={estilos.motivo}>Não foi possível carregar suas coletas.</Text>
          <Text style={estilos.link}>{carregando ? 'Carregando…' : 'Tentar de novo'}</Text>
        </Pressable>
      ) : motivoBloqueio ? (
        <Text style={estilos.motivo}>{motivoBloqueio}</Text>
      ) : null}

      {/* O resto (coletas, mensagens, perfil) está nas abas. Orientações fica à mão aqui também. */}
      <View style={estilos.atalhos}>
        <GrupoLista>
          <ItemLista icone="book-outline" titulo="Orientações" descricao="Como retirar, guardar e transportar o leite" aoPressionar={() => navigation.navigate('Orientacoes')} ultimo />
        </GrupoLista>
      </View>
      <RedesSociais />
    </>
  );
}

/**
 * Painel da equipe: pendências (pedidos a agendar, cadastros em análise, kits a entregar,
 * laboratório), rota de hoje e próximas coletas. Cada número abre a lista correspondente.
 */
function PainelEquipe({ navigation, largo }: { navigation: Navegacao; largo: boolean }) {
  // Pedidos em paralelo. Para os totais basta 1 item: a contagem vem em meta.total.
  const { dados, erro, carregando, recarregar } = useCarregar(async () => {
    const hoje = hojeIso();
    const [ativas, triagem, kit, pedidos, laboratorio, rota, proximas, mensagens, resumoMes] = await Promise.all([
      listarDoadoras({ statusCadastro: 'ativo', page: 1, pageSize: 1 }),
      listarDoadoras({ statusCadastro: 'ativo', statusAptidao: 'pendente', page: 1, pageSize: 1 }),
      listarDoadoras({ aguardandoKit: true, page: 1, pageSize: 1 }),
      listarColetas({ statusColeta: 'solicitada', page: 1, pageSize: 1 }),
      listarColetas({ statusColeta: 'realizada', tipo: 'coleta_leite', resultadoLaboratorio: 'aguardando', page: 1, pageSize: 1 }),
      listarColetas({ dataInicio: hoje, dataFim: hoje, page: 1, pageSize: 100 }),
      listarColetas({ statusColeta: 'agendada', dataInicio: somarDias(hoje, 1), page: 1, pageSize: 5 }),
      contarMensagensNaoLidas(),
      // Litros do mês: se falhar, o painel segue sem esse número.
      buscarResumo().catch(() => null),
    ]);
    return {
      ativas: ativas.meta.total,
      triagem: triagem.meta.total,
      kit: kit.meta.total,
      pedidos: pedidos.meta.total,
      laboratorio: laboratorio.meta.total,
      mensagens: mensagens.mensagens,
      captadoNoMes: resumoMes ? { ml: resumoMes.volumeColetadoMl, metaLitros: resumoMes.meta.litros } : null,
      // Visitas de hoje, menos as canceladas.
      rotaHoje: rota.itens.filter((c) => c.statusColeta !== 'cancelada'),
      proximas: proximas.itens,
    };
  });

  const topo = (
    <View style={[estilos.topoPainel, largo && estilos.topoPainelPC]}>
      <View style={{ flex: 1 }}>
        <Text style={estilos.sobretitulo}>{dataPorExtenso(hojeIso())}</Text>
        <Text style={estilos.titulo}>{saudacao()}!</Text>
        {dados && (
          <Text style={estilos.resumo}>
            {dados.ativas === 1 ? '1 doadora ativa' : `${dados.ativas} doadoras ativas`}
            {dados.captadoNoMes && ` · ${litros(dados.captadoNoMes.ml)} captados no mês${dados.captadoNoMes.metaLitros ? ` (meta: ${numeroParaTextoBr(dados.captadoNoMes.metaLitros)} L)` : ''}`}
          </Text>
        )}
      </View>
      <GrupoBotoes>
        <Botao titulo="+ Cadastrar doadora" aoPressionar={() => navigation.navigate('CadastrarDoadora')} />
        <Botao titulo="Relatórios" variante="secundario" aoPressionar={() => navigation.navigate('Relatorios')} />
      </GrupoBotoes>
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

  // Ações menos frequentes da equipe, como no protótipo (UC18, UC20, UC22). Só no celular.
  const maisAcoes = (
    <Quadro titulo="Mais ações">
      <ItemLista icone="car-outline" titulo="Relatório da rota" descricao="Veículo, km, horários e caixas térmicas do dia" aoPressionar={() => navigation.navigate('RelatoriosRota')} />
      <ItemLista icone="megaphone-outline" titulo="Banner de campanha" descricao="Frase ou imagem na tela inicial da doadora" aoPressionar={() => navigation.navigate('Banner')} />
      <ItemLista icone="person-add-outline" titulo="Cadastrar administrador" descricao="Conta de backup ou transição da equipe" aoPressionar={() => navigation.navigate('Administradores')} ultimo />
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
        <Indicador largo={largo} icone="chatbubbles-outline" valor={dados.mensagens} rotulo="Mensagens não lidas" aoPressionar={() => navigation.navigate('Mensagens')} />
      </View>

      {largo ? (
        <View style={estilos.colunas}>
          <View style={estilos.colunaDia}>{rotaDeHoje}</View>
          {/* No PC, "Mais ações" está na barra lateral (grupo Gestão). */}
          <View style={estilos.colunaAcoes}>{proximasColetas}</View>
        </View>
      ) : (
        <>
          {rotaDeHoje}
          {proximasColetas}
          {maisAcoes}
        </>
      )}
    </>
  );
}



/** Cartão de pendência: âmbar quando há algo a fazer, cinza quando está zerado. */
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

/** Estado vazio com ícone. */
function Vazio({ icone, texto }: { icone: NomeIcone; texto: string }) {
  return (
    <View style={estilos.vazioQuadro}>
      <Ionicons name={icone} size={28} color={cores.tintaSuave} />
      <Text style={estilos.vazio}>{texto}</Text>
    </View>
  );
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
  // Dois por linha; o maxWidth impede que um indicador sozinho na última linha estique.
  indicadorCelular: { flexBasis: '45%', flexGrow: 1, maxWidth: '50%' },
  indicadorAtivo: { borderColor: cores.rosaMedio, backgroundColor: '#fffdf8' },
  iconeIndicador: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  valorIndicador: { fontFamily: fontes.titulo, fontSize: 30, color: cores.tinta, lineHeight: 34 },
  valorZerado: { color: cores.tintaSuave },
  rotuloIndicador: { fontFamily: fontes.medio, fontSize: 13, color: cores.tintaSuave },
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
  topoDoadora: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  flex: { flex: 1 },
  sino: { width: 46, height: 46, borderRadius: 23, backgroundColor: cores.branco, borderWidth: 1, borderColor: cores.borda, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  bolinhaSino: { position: 'absolute', top: -6, right: -6 },
});
