import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { cores, raio } from '../theme';
import { fontes } from '../tipografia';

/** Banner de campanha (UC20). Se a imagem não carregar (link quebrado), fica só a frase. */
export function BannerCampanha({ texto, imagemUrl }: { texto: string; imagemUrl: string | null }) {
  const [imagemFalhou, setImagemFalhou] = useState(false);
  return (
    <View style={estilos.banner} accessible accessibilityLabel={`Campanha do BLH: ${texto}`}>
      {imagemUrl && !imagemFalhou && (
        <Image source={{ uri: imagemUrl }} style={estilos.imagem} resizeMode="cover" onError={() => setImagemFalhou(true)} accessibilityIgnoresInvertColors />
      )}
      <View style={estilos.linha}>
        <Ionicons name="megaphone-outline" size={20} color={cores.rosaForte} />
        <Text style={estilos.texto}>{texto}</Text>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  banner: { backgroundColor: cores.branco, borderRadius: raio.medio, borderWidth: 1, borderColor: cores.rosaMedio, overflow: 'hidden', marginBottom: 12 },
  imagem: { width: '100%', aspectRatio: 2.4, backgroundColor: cores.cremeEscuro },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 },
  texto: { flex: 1, fontFamily: fontes.semiNegrito, fontSize: 15, color: cores.tinta, lineHeight: 21 },
});
