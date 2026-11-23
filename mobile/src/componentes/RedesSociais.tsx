import { Ionicons } from '@expo/vector-icons';
import { ComponentProps } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { avisar } from '../dialogos';
import { cores, raio } from '../theme';
import { fontes, rotuloMaiusculo } from '../tipografia';

/** Perfis oficiais do BLH HU-FURG (pedido da equipe do BLH em 2026-11-19). */
export const REDES_DO_BLH = [
  { nome: 'Instagram', url: 'https://www.instagram.com/blh_hufurghubrasil/', icone: 'logo-instagram', cor: '#C13584' },
  { nome: 'Facebook', url: 'https://www.facebook.com/blhhufurg', icone: 'logo-facebook', cor: '#1877F2' },
] as const;

async function abrir(nome: string, url: string) {
  try {
    await Linking.openURL(url);
  } catch {
    avisar(nome, `Não foi possível abrir automaticamente. Procure por ${url.replace('https://www.', '')}.`);
  }
}

/** "Siga o BLH": atalhos para o Instagram e o Facebook, como o do WhatsApp na tela de boas-vindas. */
export function RedesSociais() {
  return (
    <View style={estilos.bloco}>
      <Text style={estilos.rotulo}>Siga o BLH</Text>
      <View style={estilos.linha}>
        {REDES_DO_BLH.map((rede) => (
          <Pressable
            key={rede.nome}
            onPress={() => abrir(rede.nome, rede.url)}
            accessibilityRole="link"
            accessibilityLabel={`Abrir o ${rede.nome} do Banco de Leite do HU-FURG`}
            style={({ pressed }) => [estilos.botao, pressed && { opacity: 0.7 }]}
          >
            {/* Cor oficial de cada rede, como o verde do WhatsApp. */}
            <Ionicons name={rede.icone as ComponentProps<typeof Ionicons>['name']} size={22} color={rede.cor} />
            <Text style={estilos.texto}>{rede.nome}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  bloco: { marginTop: 16, gap: 8 },
  rotulo: { ...rotuloMaiusculo },
  linha: { flexDirection: 'row', gap: 10 },
  botao: {
    flex: 1,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: cores.branco,
    borderRadius: raio.medio,
    borderWidth: 1,
    borderColor: cores.borda,
  },
  texto: { fontFamily: fontes.semiNegrito, fontSize: 15, color: cores.tinta },
});
