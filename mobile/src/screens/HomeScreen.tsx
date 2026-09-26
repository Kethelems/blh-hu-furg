import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Botao } from '../componentes/Botao';
import { Mensagem } from '../componentes/Mensagem';
import { Tela } from '../componentes/Tela';
import { PropsTela } from '../navegacao';
import { buscarUsuarioLogado } from '../services/sessao';
import { useSessao } from '../sessao/SessaoContext';
import { cores, raio } from '../theme';
import { TEXTO_APTIDAO } from '../tipos';
import { fontes } from '../tipografia';

/**
 * Início PROVISÓRIO. Doadora: situação do cadastro, "Meu cadastro" e documentos.
 * Equipe: gestão de doadoras e cadastro presencial.
 * As Homes completas (doadora e equipe) chegam com os próximos módulos.
 */
export function HomeScreen({ navigation }: PropsTela<'Inicio'>) {
  const { usuario, encerrar, atualizarUsuario } = useSessao();
  const [saindo, setSaindo] = useState(false);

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
  const doadora = usuario.doadora;

  return (
    <Tela
      rodape={
        <Botao
          titulo="Sair da conta"
          variante="secundario"
          carregando={saindo}
          aoPressionar={async () => {
            setSaindo(true);
            await encerrar();
          }}
        />
      }
    >
      <Text style={estilos.sobretitulo}>{usuario.perfil === 'equipe' ? 'EQUIPE BLH' : 'DOADORA'}</Text>
      <Text style={estilos.titulo}>Olá, {primeiroNome}!</Text>

      {doadora && (
        <>
          <View style={estilos.cartao}>
            <Text style={estilos.rotulo}>Situação do cadastro</Text>
            <Text style={estilos.status}>{TEXTO_APTIDAO[doadora.statusAptidao]}</Text>
            {/* matrícula só existe depois que a equipe aprova o cadastro (regra de negócio) */}
            <Text style={estilos.detalhe}>{doadora.matricula ? `Matrícula ${doadora.matricula}` : 'Matrícula: aguardando aprovação da equipe'}</Text>
          </View>
          {doadora.statusAptidao === 'pendente' && (
            <Mensagem tipo="info" texto="A equipe do BLH vai analisar seu cadastro e avisar quando sua aptidão for definida." />
          )}
          <View style={estilos.botoes}>
            <Botao titulo="Meu cadastro" aoPressionar={() => navigation.navigate('MeuCadastro')} />
            <Botao titulo="Documentos e exames" variante="secundario" aoPressionar={() => navigation.navigate('Documentos', { doadoraId: usuario.id })} />
          </View>
        </>
      )}

      {usuario.perfil === 'equipe' && (
        <View style={estilos.botoes}>
          <Botao titulo="Doadoras" aoPressionar={() => navigation.navigate('Doadoras')} />
          <Botao titulo="Cadastrar doadora" variante="secundario" aoPressionar={() => navigation.navigate('CadastrarDoadora')} />
        </View>
      )}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  sobretitulo: { fontFamily: fontes.texto, fontSize: 11, letterSpacing: 1.3, color: cores.tintaSuave, marginTop: 8 },
  titulo: { fontSize: 28, fontFamily: fontes.titulo, color: cores.tinta, marginTop: 4, marginBottom: 20 },
  cartao: { backgroundColor: cores.branco, borderRadius: raio.medio, borderWidth: 1, borderColor: cores.borda, padding: 16, marginBottom: 12 },
  rotulo: { fontFamily: fontes.texto, fontSize: 12, color: cores.tintaSuave },
  status: { fontSize: 20, fontFamily: fontes.semiNegrito, color: cores.rosaForte, marginTop: 4 },
  detalhe: { fontFamily: fontes.texto, fontSize: 14, color: cores.tinta, marginTop: 6 },
  botoes: { gap: 10 },
});
