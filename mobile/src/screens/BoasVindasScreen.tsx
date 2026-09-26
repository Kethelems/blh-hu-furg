import { Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Botao } from '../componentes/Botao';
import { PropsTela } from '../navegacao';
import { cores } from '../theme';
import { fontes } from '../tipografia';
import { avisar } from '../dialogos';

// Teleamamentação do HU-FURG (número do protótipo validado com a equipe do BLH).
const TELEFONE_EXIBIDO = '(53) 3233-8880';
const TELEFONE_INTERNACIONAL = '555332338880';

/**
 * Tela de boas-vindas (primeira tela do protótipo). Aparece só para quem está deslogado.
 * Quem já tem sessão entra direto no app.
 */
export function BoasVindasScreen({ navigation }: PropsTela<'BoasVindas'>) {
  async function abrir(url: string) {
    try {
      await Linking.openURL(url);
    } catch {
      // Ex.: aparelho sem WhatsApp ou sem função de telefone (tablet, emulador).
      avisar('Teleamamentação', `Não foi possível abrir automaticamente. Ligue ou mande mensagem para ${TELEFONE_EXIBIDO}.`);
    }
  }

  return (
    <SafeAreaView style={estilos.tela}>
      {/* Degradê do protótipo: linear-gradient(180deg, rosa 0%, creme 60%) */}
      <LinearGradient colors={[cores.rosa, cores.creme]} locations={[0, 0.6]} style={StyleSheet.absoluteFill} />


      <View style={estilos.conteudo}>
        <View style={estilos.circulo}>
          <Image
            source={require('../../assets/boas-vindas.png')}
            style={estilos.imagem}
            resizeMode="contain"
            accessibilityLabel="Logo do Banco de Leite Humano do HU-FURG: mãe amamentando o bebê"
          />
        </View>
        <Text style={estilos.titulo} accessibilityRole="header">
          Doar leite é doar vida
        </Text>
        <Text style={estilos.texto}>
          Aplicativo do Banco de Leite Humano do HU-FURG: cadastro, agendamento de coletas, orientações e acompanhamento das doações.
        </Text>

        <View style={estilos.botoes}>
          <Botao titulo="Já sou doadora" aoPressionar={() => navigation.navigate('Login')} />
          <Botao titulo="Quero ser doadora" variante="secundario" aoPressionar={() => navigation.navigate('Cadastro')} />
        </View>

        {/* Porta discreta para a equipe: quase todo mundo que abre o app é doadora. */}
        <Pressable
          onPress={() => navigation.navigate('Login', { perfil: 'equipe' })}
          style={({ pressed }) => [estilos.equipe, pressed && { opacity: 0.6 }]}
          accessibilityRole="link"
          accessibilityLabel="Sou da equipe do BLH: entrar com o acesso da equipe"
        >
          <Ionicons name="medkit-outline" size={16} color={cores.tintaSuave} />
          <Text style={estilos.textoEquipe}>Sou da equipe do BLH</Text>
          <Ionicons name="chevron-forward" size={14} color={cores.tintaSuave} />
        </Pressable>
      </View>

      <View style={estilos.rodape}>
        <Text style={estilos.info}>
          Consultoria presencial para gestantes ou dificuldade em amamentar, e cursos de gestante: fale com o Teleamamentação.
        </Text>
        <View style={estilos.contatos}>
          <Pressable onPress={() => abrir(`tel:+${TELEFONE_INTERNACIONAL}`)} accessibilityRole="link" accessibilityLabel={`Ligar para o Teleamamentação, ${TELEFONE_EXIBIDO}`}>
            <View style={estilos.contato}>
              <Ionicons name="call-outline" size={17} color={cores.rosaForte} />
              <Text style={estilos.link}>{TELEFONE_EXIBIDO}</Text>
            </View>
          </Pressable>
          <Pressable onPress={() => abrir(`https://wa.me/${TELEFONE_INTERNACIONAL}`)} accessibilityRole="link" accessibilityLabel="Abrir conversa no WhatsApp com o Teleamamentação">
            <View style={estilos.contato}>
              {/* Verde oficial do WhatsApp: é pela cor e pelo logo que as pessoas reconhecem o app. */}
              <Ionicons name="logo-whatsapp" size={18} color="#25D366" />
              <Text style={estilos.link}>WhatsApp</Text>
            </View>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.creme },
  conteudo: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30 },
  circulo: {
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: cores.branco,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    overflow: 'hidden',
  },
  imagem: { width: 120, height: 120 },
  titulo: {
    fontSize: 27,
    color: cores.tinta,
    textAlign: 'center',
    marginBottom: 10,
    fontFamily: fontes.titulo,
  },
  texto: { fontFamily: fontes.texto, fontSize: 14, color: cores.tintaSuave, textAlign: 'center', lineHeight: 21, maxWidth: 290, marginBottom: 28 },
  botoes: { alignSelf: 'stretch', gap: 10 },
  equipe: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 18, paddingVertical: 8, paddingHorizontal: 12 },
  textoEquipe: { fontSize: 14, color: cores.tintaSuave, fontFamily: fontes.medio },
  rodape: { paddingHorizontal: 24, paddingBottom: 16, alignItems: 'center' },
  info: { fontFamily: fontes.texto, fontSize: 12, color: cores.tintaSuave, textAlign: 'center', lineHeight: 18 },
  contatos: { flexDirection: 'row', gap: 20, marginTop: 6 },
  contato: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 },
  link: { color: cores.rosaForte, fontFamily: fontes.semiNegrito, fontSize: 14 },
});
