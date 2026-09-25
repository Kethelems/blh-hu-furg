import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Usuario } from '../services/sessao';
import { cores, raio } from '../theme';

interface Props {
  usuario: Usuario;
  onSair: () => Promise<void>;
}

// Textos para a doadora ler (os valores do banco, como "nao_apta", não aparecem crus na tela).
const TEXTO_APTIDAO = { pendente: 'Em análise', apta: 'Apta para doar', nao_apta: 'Pendências nos exames' } as const;
const TEXTO_CADASTRO = { ativo: 'Ativo', arquivado: 'Inativo' } as const;

/**
 * Home PROVISÓRIA: só confirma que o login funcionou de ponta a ponta e mostra o que veio de
 * GET /auth/me. As Homes reais (doadora e equipe) entram nos próximos módulos.
 */
export function HomeScreen({ usuario, onSair }: Props) {
  const [saindo, setSaindo] = useState(false);
  const primeiroNome = usuario.nome.split(' ')[0];

  async function sair() {
    setSaindo(true);
    await onSair();
  }

  return (
    <SafeAreaView style={estilos.tela}>
      <View style={estilos.conteudo}>
        <Text style={estilos.sobretitulo}>{usuario.perfil === 'equipe' ? 'EQUIPE BLH' : 'DOADORA'}</Text>
        <Text style={estilos.titulo}>Olá, {primeiroNome}!</Text>

        <View style={estilos.cartao}>
          <Linha rotulo="E-mail" valor={usuario.email} />
          {usuario.doadora && (
            <>
              {/* matrícula só existe depois que a equipe aprova o cadastro (regra de negócio) */}
              <Linha rotulo="Matrícula" valor={usuario.doadora.matricula ?? 'Aguardando aprovação da equipe'} />
              {/* Dois status independentes, mostrados separados (nunca misturados num só) */}
              <Linha rotulo="Cadastro" valor={TEXTO_CADASTRO[usuario.doadora.statusCadastro]} />
              <Linha rotulo="Aptidão" valor={TEXTO_APTIDAO[usuario.doadora.statusAptidao]} />
            </>
          )}
        </View>

        <Text style={estilos.aviso}>Tela provisória: as funcionalidades do app chegam nas próximas etapas.</Text>
      </View>

      <Pressable
        onPress={sair}
        disabled={saindo}
        style={({ pressed }) => [estilos.botao, pressed && estilos.pressionado]}
        accessibilityRole="button"
      >
        {saindo ? <ActivityIndicator color={cores.tinta} /> : <Text style={estilos.textoBotao}>Sair da conta</Text>}
      </Pressable>
    </SafeAreaView>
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

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.creme, padding: 24 },
  conteudo: { flex: 1, justifyContent: 'center' },
  sobretitulo: { fontSize: 11, letterSpacing: 1.3, color: cores.tintaSuave },
  titulo: { fontSize: 28, fontWeight: '600', color: cores.tinta, marginTop: 4, marginBottom: 20 },
  cartao: { backgroundColor: cores.branco, borderRadius: raio.medio, borderWidth: 1, borderColor: cores.borda, padding: 16 },
  linha: { paddingVertical: 8 },
  rotulo: { fontSize: 12, color: cores.tintaSuave },
  valor: { fontSize: 15, color: cores.tinta, marginTop: 2 },
  aviso: { fontSize: 13, color: cores.tintaSuave, marginTop: 16, lineHeight: 19 },
  botao: {
    height: 50,
    borderRadius: 999,
    backgroundColor: cores.cremeEscuro,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressionado: { opacity: 0.75 },
  textoBotao: { color: cores.tinta, fontSize: 15, fontWeight: '600' },
});
