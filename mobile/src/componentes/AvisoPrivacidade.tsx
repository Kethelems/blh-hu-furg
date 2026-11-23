import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { cores, raio } from '../theme';
import { fontes } from '../tipografia';

/**
 * Aviso de privacidade do cadastro (LGPD). A base legal é a tutela da saúde (art. 11, II, f),
 * não o consentimento: por isso é só um aviso em linguagem simples, sem caixa de "aceito"
 * (regra em docs/regras-de-negocio.md, seção LGPD). O texto descreve só o que o app faz.
 */
export const SECOES_PRIVACIDADE: { titulo: string; texto: string }[] = [
  {
    titulo: 'Quais dados pedimos',
    texto:
      'Identificação (nome, CPF, data de nascimento, Cartão SUS), contato (telefone e e-mail), endereço, ' +
      'condições da moradia (água, esgoto, energia, freezer), dados de saúde da gestação e do parto, dados do bebê ' +
      'e as fotos da carteira de gestante e dos exames. Se você entrar com o Google, recebemos só o seu nome e e-mail.',
  },
  {
    titulo: 'Para que usamos',
    texto:
      'Para avaliar se você pode doar, agendar a entrega do kit e as coletas na sua casa ou no posto, ' +
      'falar com você pelo app e registrar o leite doado, como exigem as normas dos bancos de leite.',
  },
  {
    titulo: 'Quem tem acesso',
    texto:
      'Só você e a equipe do Banco de Leite Humano do HU-FURG. Seus exames e o seu histórico de saúde não ficam ' +
      'abertos a ninguém fora disso. Os relatórios da equipe mostram só números, sem o nome das doadoras.',
  },
  {
    titulo: 'Seus direitos',
    texto:
      'Você pode ver e corrigir seus dados em "Meu cadastro". Se quiser parar de doar, avise a equipe: o cadastro ' +
      'é arquivado (não fica mais ativo), mas não é apagado, porque o registro das doações precisa ser guardado.',
  },
];

interface Props {
  /** Cadastro feito pela equipe: o aviso é para ler junto com a doadora. */
  paraEquipe?: boolean;
}

export function AvisoPrivacidade({ paraEquipe = false }: Props) {
  const [aberto, setAberto] = useState(false);

  return (
    <View style={estilos.caixa}>
      <View style={estilos.linha}>
        <Ionicons name="lock-closed-outline" size={18} color={cores.tinta} style={estilos.icone} />
        <Text style={estilos.texto}>
          {paraEquipe
            ? 'Leia para a doadora: os dados dela são usados só pelo BLH HU-FURG para avaliar a doação, agendar as coletas e falar com ela.'
            : 'Seus dados são usados só pelo BLH HU-FURG para avaliar a doação, agendar as coletas e falar com você.'}
        </Text>
      </View>
      <Pressable onPress={() => setAberto(true)} accessibilityRole="button" style={estilos.botaoLink}>
        <Text style={estilos.link}>Ler o aviso de privacidade completo</Text>
      </Pressable>

      <Modal visible={aberto} transparent animationType="fade" onRequestClose={() => setAberto(false)}>
        <View style={estilos.fundo}>
          <View style={estilos.janela}>
            <View style={estilos.topo}>
              <Text style={estilos.titulo} accessibilityRole="header">
                Aviso de privacidade
              </Text>
              <Pressable onPress={() => setAberto(false)} accessibilityRole="button" accessibilityLabel="Fechar" hitSlop={12}>
                <Ionicons name="close" size={24} color={cores.tinta} />
              </Pressable>
            </View>
            <ScrollView>
              {SECOES_PRIVACIDADE.map((s) => (
                <View key={s.titulo} style={estilos.secao}>
                  <Text style={estilos.subtitulo}>{s.titulo}</Text>
                  <Text style={estilos.paragrafo}>{s.texto}</Text>
                </View>
              ))}
              <Text style={estilos.lei}>Tratamento de dados conforme a Lei Geral de Proteção de Dados (Lei nº 13.709/2018).</Text>
            </ScrollView>
            <Pressable onPress={() => setAberto(false)} accessibilityRole="button" style={estilos.entendi}>
              <Text style={estilos.entendiTexto}>Entendi</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const estilos = StyleSheet.create({
  caixa: { borderRadius: 18, paddingVertical: 12, paddingHorizontal: 14, marginBottom: 14, borderWidth: 1, borderColor: cores.borda, backgroundColor: 'rgba(189,218,230,0.45)' },
  linha: { flexDirection: 'row', gap: 8 },
  icone: { marginTop: 1 },
  texto: { flex: 1, fontFamily: fontes.texto, fontSize: 14, lineHeight: 20, color: cores.tinta },
  botaoLink: { minHeight: 36, justifyContent: 'center', marginLeft: 26 },
  link: { fontFamily: fontes.semiNegrito, fontSize: 14, color: cores.rosaForte, textDecorationLine: 'underline' },
  fundo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 16 },
  janela: { backgroundColor: cores.creme, borderRadius: raio.medio, padding: 16, maxHeight: '85%', width: '100%', maxWidth: 520, alignSelf: 'center' },
  topo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  titulo: { fontFamily: fontes.titulo, fontSize: 18, color: cores.tinta },
  secao: { marginTop: 10 },
  subtitulo: { fontFamily: fontes.semiNegrito, fontSize: 15, color: cores.tinta, marginBottom: 4 },
  paragrafo: { fontFamily: fontes.texto, fontSize: 14, lineHeight: 21, color: cores.tinta },
  lei: { fontFamily: fontes.texto, fontSize: 12, color: cores.tintaSuave, marginTop: 14 },
  entendi: { marginTop: 12, minHeight: 48, borderRadius: 99, backgroundColor: cores.rosaForte, alignItems: 'center', justifyContent: 'center' },
  entendiTexto: { fontFamily: fontes.semiNegrito, fontSize: 15, color: '#fff' },
});
