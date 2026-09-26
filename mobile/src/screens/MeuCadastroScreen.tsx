import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Botao } from '../componentes/Botao';
import { Mensagem } from '../componentes/Mensagem';
import { Carregando, ErroAoCarregar, Tela } from '../componentes/Tela';
import { mensagemDeErro, useCarregar } from '../hooks';
import { PropsTela } from '../navegacao';
import { arquivarDoadora, buscarDoadora } from '../services/doadoras';
import { useSessao } from '../sessao/SessaoContext';
import { cores, raio } from '../theme';
import { TEXTO_APTIDAO, TEXTO_CADASTRO } from '../tipos';
import { fontes } from '../tipografia';

/** "Meu cadastro" (UC02): resumo, atalhos para editar cada parte e o pedido de inativação (RF28). */
export function MeuCadastroScreen({ navigation }: PropsTela<'MeuCadastro'>) {
  const { usuario, encerrar } = useSessao();
  const id = usuario!.id;
  const { dados: doadora, erro, carregando, recarregar } = useCarregar(() => buscarDoadora(id));
  const [inativando, setInativando] = useState(false);
  const [erroInativar, setErroInativar] = useState<string | null>(null);

  if (carregando && !doadora) return <Carregando />;
  if (erro && !doadora) return <ErroAoCarregar mensagem={erro} aoTentarDeNovo={recarregar} />;
  if (!doadora) return null;

  function confirmarInativacao() {
    Alert.alert(
      'Não quero mais ser doadora',
      'Você não vai mais aparecer como doadora ativa e sairá do app. Seu cadastro, sua matrícula e seu histórico ficam guardados. Para voltar a doar no futuro, é só pedir à equipe do BLH para reativar.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Inativar meu cadastro', style: 'destructive', onPress: inativar },
      ],
    );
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

  const endereco = [doadora.endereco, doadora.bairro, doadora.cidade].filter(Boolean).join(' — ');

  return (
    <Tela>
      <View style={estilos.cartao}>
        <Linha rotulo="Matrícula" valor={doadora.matricula ?? 'Aguardando aprovação da equipe'} />
        <Linha rotulo="Cadastro" valor={TEXTO_CADASTRO[doadora.statusCadastro]} />
        <Linha rotulo="Aptidão" valor={TEXTO_APTIDAO[doadora.statusAptidao]} />
        <Linha rotulo="Endereço de coleta" valor={endereco || 'Não informado'} />
        <Linha
          rotulo="Distância até o HU-FURG"
          valor={doadora.distanciaKmBlh !== null ? `${String(doadora.distanciaKmBlh).replace('.', ',')} km` : 'Não calculada (confira o endereço)'}
        />
      </View>

      <Atalho titulo="Dados pessoais e endereço" descricao="Nome, contato, endereço, moradia" aoPressionar={() => navigation.navigate('EditarDados', { doadoraId: id })} />
      <Atalho titulo="Dados de saúde" descricao="História obstétrica, hábitos e exames do pré-natal" aoPressionar={() => navigation.navigate('Saude', { doadoraId: id })} />
      <Atalho titulo="Bebês" descricao="Ficha de lactente" aoPressionar={() => navigation.navigate('Bebes', { doadoraId: id })} />
      <Atalho titulo="Documentos e exames" descricao="Carteira de gestante e exames para a validação" aoPressionar={() => navigation.navigate('Documentos', { doadoraId: id })} />

      {erroInativar && <Mensagem texto={erroInativar} />}
      <View style={estilos.inativar}>
        <Botao titulo="Não quero mais ser doadora" variante="perigo" aoPressionar={confirmarInativacao} carregando={inativando} />
      </View>
    </Tela>
  );
}

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <View style={estilos.linha}>
      <Text style={estilos.rotulo}>{rotulo}</Text>
      <Text style={estilos.valor}>{valor}</Text>
    </View>
  );
}

function Atalho({ titulo, descricao, aoPressionar }: { titulo: string; descricao: string; aoPressionar: () => void }) {
  return (
    <Pressable onPress={aoPressionar} style={({ pressed }) => [estilos.atalho, pressed && { opacity: 0.7 }]} accessibilityRole="button" accessibilityLabel={titulo}>
      <View style={{ flex: 1 }}>
        <Text style={estilos.atalhoTitulo}>{titulo}</Text>
        <Text style={estilos.atalhoDescricao}>{descricao}</Text>
      </View>
      <Text style={estilos.seta}>›</Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  cartao: { backgroundColor: cores.branco, borderRadius: raio.medio, borderWidth: 1, borderColor: cores.borda, padding: 16, marginBottom: 16 },
  linha: { paddingVertical: 6 },
  rotulo: { fontFamily: fontes.texto, fontSize: 12, color: cores.tintaSuave },
  valor: { fontFamily: fontes.texto, fontSize: 15, color: cores.tinta, marginTop: 2 },
  atalho: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: cores.branco,
    borderRadius: raio.pequeno,
    borderWidth: 1,
    borderColor: cores.borda,
    padding: 16,
    marginBottom: 10,
  },
  atalhoTitulo: { fontSize: 15, fontFamily: fontes.semiNegrito, color: cores.tinta },
  atalhoDescricao: { fontFamily: fontes.texto, fontSize: 13, color: cores.tintaSuave, marginTop: 2 },
  seta: { fontFamily: fontes.texto, fontSize: 24, color: cores.tintaSuave, marginLeft: 8 },
  inativar: { marginTop: 24 },
});
