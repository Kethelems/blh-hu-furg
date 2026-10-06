import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { GrupoLista, ItemLista } from '../componentes/ItemLista';
import { Mensagem } from '../componentes/Mensagem';
import { SeloSituacao } from '../componentes/Selo';
import { Carregando, ErroAoCarregar, Tela } from '../componentes/Tela';
import { isoParaDataBr } from '../formularios/conversores';
import { mensagemDeErro, useCarregar } from '../hooks';
import { PropsTela } from '../navegacao';
import { arquivarDoadora, buscarDoadora } from '../services/doadoras';
import { useSessao } from '../sessao/SessaoContext';
import { cores, raio } from '../theme';
import { TEXTO_APTIDAO, TEXTO_CADASTRO } from '../tipos';
import { fontes } from '../tipografia';
import { confirmar } from '../dialogos';

/**
 * "Meu cadastro" (UC02), no visual da tela "Perfil" do protótipo: cartão de destaque rosa,
 * "Seus dados" em linhas com ícone, validade dos exames e o pedido de inativação (RF28).
 */
export function MeuCadastroScreen({ navigation }: PropsTela<'MeuCadastro'>) {
  const { usuario, encerrar } = useSessao();
  const id = usuario!.id;
  const { dados: doadora, erro, carregando, recarregar } = useCarregar(() => buscarDoadora(id));
  const [inativando, setInativando] = useState(false);
  const [saindo, setSaindo] = useState(false);
  const [erroInativar, setErroInativar] = useState<string | null>(null);

  if (carregando && !doadora) return <Carregando />;
  if (erro && !doadora) return <ErroAoCarregar mensagem={erro} aoTentarDeNovo={recarregar} />;
  if (!doadora) return null;

  async function confirmarInativacao() {
    const ok = await confirmar({
      titulo: 'Não quero mais ser doadora',
      mensagem: 'Você não vai mais aparecer como doadora ativa e sairá do app. Seu cadastro, sua matrícula e seu histórico ficam guardados. Para voltar a doar no futuro, é só pedir à equipe do BLH para reativar.',
      confirmar: 'Inativar meu cadastro',
      destrutivo: true,
    });
    if (ok) await inativar();
  }

  async function inativar() {
    setErroInativar(null);
    setInativando(true);
    try {
      await arquivarDoadora(id);
      // Com o cadastro arquivado, a API passa a recusar esta sessão: sai e explica o porquê.
      await encerrar('Seu cadastro foi inativado. Obrigada por tudo que você já doou! Para voltar a doar, fale com a equipe do BLH.');
    } catch (e) {
      setErroInativar(mensagemDeErro(e));
      setInativando(false);
    }
  }

  const endereco = [doadora.endereco, doadora.bairro].filter(Boolean).join(' — ');
  const distancia = doadora.distanciaKmBlh !== null ? `${String(doadora.distanciaKmBlh).replace('.', ',')} km do HU-FURG` : 'distância não calculada';

  return (
    <Tela>
      {/* Cartão de destaque do protótipo (.hero-rose): degradê rosa, inicial, nome e situação */}
      <LinearGradient colors={[cores.rosaClaro, cores.rosa]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={estilos.destaque}>
        <View style={estilos.inicial}>
          <Text style={estilos.textoInicial}>{doadora.nome.charAt(0).toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={estilos.nome}>{doadora.nome}</Text>
          <Text style={estilos.subtitulo}>Doadora{doadora.cidade ? ` · ${doadora.cidade}` : ''}</Text>
          <SeloSituacao statusCadastro={doadora.statusCadastro} statusAptidao={doadora.statusAptidao} />
        </View>
      </LinearGradient>

      <Text style={estilos.secao}>Seus dados</Text>
      <GrupoLista>
        <ItemLista icone="location-outline" titulo="Endereço de coleta" descricao={endereco ? `${endereco} · ${distancia}` : 'Não informado'} aoPressionar={() => navigation.navigate('EditarDados', { doadoraId: id })} />
        <ItemLista icone="create-outline" titulo="Dados pessoais" descricao="Nome, contato, documentos e moradia" aoPressionar={() => navigation.navigate('EditarDados', { doadoraId: id })} />
        <ItemLista icone="heart-outline" titulo="Dados de saúde" descricao="História obstétrica, hábitos e exames do pré-natal" aoPressionar={() => navigation.navigate('Saude', { doadoraId: id })} />
        <ItemLista icone="happy-outline" titulo="Bebês" descricao="Ficha de lactente" aoPressionar={() => navigation.navigate('Bebes', { doadoraId: id })} />
        <ItemLista icone="document-text-outline" titulo="Documentos e exames" descricao="Carteira de gestante e exames para a validação" aoPressionar={() => navigation.navigate('Documentos', { doadoraId: id })} />
        <ItemLista
          icone="shield-checkmark-outline"
          titulo="Cadastro no BLH"
          descricao={`${doadora.matricula ? `Matrícula ${doadora.matricula}` : 'Matrícula: aguardando aprovação'} · ${TEXTO_CADASTRO[doadora.statusCadastro]} · ${TEXTO_APTIDAO[doadora.statusAptidao]}`}
          ultimo
        />
      </GrupoLista>

      {doadora.dataValidadeExames ? (
        <Mensagem
          tipo="info"
          texto={`Exames válidos até ${isoParaDataBr(doadora.dataValidadeExames)}. A cada 6 meses é preciso reenviar exames atualizados para continuar apta a doar.`}
        />
      ) : (
        <Mensagem tipo="info" texto="Seus exames ainda não foram validados. Envie a carteira de gestante e os exames em “Documentos e exames”." />
      )}

      {erroInativar && <Mensagem texto={erroInativar} />}
      {/* Sair fica aqui (e não na Home): é uma ação rara, então não ocupa o lugar mais visível do app.
          Grupo separado dos dados, para não ser tocado sem querer junto com "editar". */}
      <GrupoLista>
        <ItemLista
          icone="log-out-outline"
          titulo={saindo ? 'Saindo…' : 'Sair da conta'}
          descricao="Você pode entrar de novo quando quiser"
          aoPressionar={
            saindo
              ? undefined
              : async () => {
                  setSaindo(true);
                  await encerrar();
                }
          }
          ultimo
        />
      </GrupoLista>
      <View style={estilos.acoes}>
        {/* Link discreto, como no protótipo; a confirmação explica o que acontece antes de inativar. */}
        <Pressable onPress={confirmarInativacao} disabled={inativando} style={estilos.inativar} accessibilityRole="button">
          {inativando ? <ActivityIndicator color={cores.erro} /> : <Text style={estilos.textoInativar}>Não quero mais ser doadora</Text>}
        </Pressable>
      </View>
    </Tela>
  );
}

const estilos = StyleSheet.create({
  destaque: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: raio.grande, padding: 20, marginBottom: 8 },
  // Texto marrom escuro (e não branco, como no protótipo): branco sobre rosa ficava com 1,6 a 2,5:1,
  // bem abaixo do mínimo de 4,5:1. Com o degradê rosa-claro → rosa, o contraste é de no mínimo 4,9:1.
  inicial: { width: 60, height: 60, borderRadius: 30, backgroundColor: 'rgba(255,255,255,0.6)', alignItems: 'center', justifyContent: 'center' },
  textoInicial: { fontFamily: fontes.negrito, fontSize: 22, color: cores.tinta },
  nome: { fontFamily: fontes.titulo, fontSize: 20, color: cores.tinta },
  subtitulo: { fontFamily: fontes.texto, fontSize: 13, color: cores.tinta },
  secao: { fontFamily: fontes.titulo, fontSize: 17, color: cores.tinta, marginTop: 16, marginBottom: 8 },
  acoes: { marginTop: 16, gap: 4 },
  inativar: { alignItems: 'center', paddingVertical: 14, minHeight: 48, justifyContent: 'center' },
  textoInativar: { fontFamily: fontes.semiNegrito, fontSize: 14, color: cores.erro },
});
