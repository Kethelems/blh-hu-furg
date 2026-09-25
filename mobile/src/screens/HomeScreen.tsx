import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Botao } from '../componentes/Botao';
import { Mensagem } from '../componentes/Mensagem';
import { Tela } from '../componentes/Tela';
import { PropsTela } from '../navegacao';
import { useSessao } from '../sessao/SessaoContext';
import { cores, raio } from '../theme';
import { TEXTO_APTIDAO } from '../tipos';

/**
 * Início PROVISÓRIO. Para a doadora: situação do cadastro e acesso ao "Meu cadastro".
 * As Homes completas (doadora e equipe) chegam com os próximos módulos.
 */
export function HomeScreen({ navigation }: PropsTela<'Inicio'>) {
  const { usuario, encerrar } = useSessao();
  const [saindo, setSaindo] = useState(false);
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
          <Botao titulo="Meu cadastro" aoPressionar={() => navigation.navigate('MeuCadastro')} />
        </>
      )}

      {usuario.perfil === 'equipe' && (
        <Mensagem tipo="info" texto="As telas da equipe (gestão de doadoras) chegam na próxima etapa." />
      )}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  sobretitulo: { fontSize: 11, letterSpacing: 1.3, color: cores.tintaSuave, marginTop: 8 },
  titulo: { fontSize: 28, fontWeight: '600', color: cores.tinta, marginTop: 4, marginBottom: 20 },
  cartao: { backgroundColor: cores.branco, borderRadius: raio.medio, borderWidth: 1, borderColor: cores.borda, padding: 16, marginBottom: 12 },
  rotulo: { fontSize: 12, color: cores.tintaSuave },
  status: { fontSize: 20, fontWeight: '600', color: cores.rosaForte, marginTop: 4 },
  detalhe: { fontSize: 14, color: cores.tinta, marginTop: 6 },
});
