import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { HomeScreen } from './src/screens/HomeScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { ErroApi } from './src/services/api';
import { Usuario, buscarUsuarioLogado, sair } from './src/services/sessao';
import { cores } from './src/theme';

/**
 * Decide qual tela mostrar. Com só duas telas, um estado simples basta. A biblioteca de
 * navegação entra quando houver mais telas (próximos módulos), e não antes por antecipação.
 *
 * Ao abrir o app, se já existe token guardado, pergunta à API quem é o usuário:
 * - token válido → Home direto (não precisa digitar a senha de novo);
 * - 401 (token expirado ou inválido) → apaga o token e mostra o Login;
 * - 403 (cadastro arquivado) → apaga o token e mostra o Login com o aviso do motivo;
 * - sem conexão ou erro do servidor → mostra aviso com "Tentar de novo", SEM apagar o token.
 *   Cair a internet não é motivo para deslogar a pessoa.
 */
type Estado =
  | { tipo: 'carregando' }
  | { tipo: 'deslogado'; aviso?: string }
  | { tipo: 'logado'; usuario: Usuario }
  | { tipo: 'semConexao'; mensagem: string };

export default function App() {
  const [estado, setEstado] = useState<Estado>({ tipo: 'carregando' });

  const verificarSessao = useCallback(async () => {
    setEstado({ tipo: 'carregando' });
    try {
      const usuario = await buscarUsuarioLogado();
      setEstado(usuario ? { tipo: 'logado', usuario } : { tipo: 'deslogado' });
    } catch (e) {
      // Só o 401 quer dizer "esta sessão não vale mais". Falha de conexão ou erro momentâneo
      // do servidor (500) mostram o aviso com "Tentar de novo" e mantêm o token guardado.
      if (e instanceof ErroApi && e.status === 401) {
        await sair();
        setEstado({ tipo: 'deslogado' });
        return;
      }
      // 403 = cadastro arquivado pela equipe (regra de negócio): desloga e explica o motivo.
      if (e instanceof ErroApi && e.status === 403) {
        await sair();
        setEstado({ tipo: 'deslogado', aviso: e.message });
        return;
      }
      const mensagem = e instanceof ErroApi ? e.message : 'Ocorreu um erro inesperado. Tente novamente.';
      setEstado({ tipo: 'semConexao', mensagem });
    }
  }, []);

  useEffect(() => {
    void verificarSessao();
  }, [verificarSessao]);

  async function encerrarSessao() {
    await sair();
    setEstado({ tipo: 'deslogado' });
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {estado.tipo === 'carregando' && (
        <View style={estilos.centro}>
          <ActivityIndicator size="large" color={cores.rosaForte} />
        </View>
      )}
      {estado.tipo === 'semConexao' && (
        <View style={estilos.centro}>
          <Text style={estilos.mensagem}>{estado.mensagem}</Text>
          <Pressable onPress={verificarSessao} style={estilos.botao} accessibilityRole="button">
            <Text style={estilos.textoBotao}>Tentar de novo</Text>
          </Pressable>
        </View>
      )}
      {estado.tipo === 'deslogado' && (
        <LoginScreen aviso={estado.aviso} onEntrou={(usuario) => setEstado({ tipo: 'logado', usuario })} />
      )}
      {estado.tipo === 'logado' && <HomeScreen usuario={estado.usuario} onSair={encerrarSessao} />}
    </SafeAreaProvider>
  );
}

const estilos = StyleSheet.create({
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.creme, padding: 24 },
  mensagem: { fontSize: 15, color: cores.tinta, textAlign: 'center', lineHeight: 22, marginBottom: 20 },
  botao: { backgroundColor: cores.rosaForte, borderRadius: 999, paddingHorizontal: 28, height: 48, justifyContent: 'center' },
  textoBotao: { color: cores.branco, fontWeight: '600', fontSize: 15 },
});
