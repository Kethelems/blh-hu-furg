import { Ionicons } from '@expo/vector-icons';
import { ComponentProps, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { mensagemDeErro } from '../hooks';
import { ArquivoEscolhido, ErroApi } from '../services/api';
import { enviarDocumento } from '../services/documentos';
import { OrigemArquivo, escolherArquivo } from '../services/escolherArquivo';
import { cores } from '../theme';
import { TipoDocumento } from '../tipos';
import { fontes } from '../tipografia';

interface Props {
  doadoraId: number;
  tipo: TipoDocumento;
  titulo: string;
  descricao: string;
  icone: ComponentProps<typeof Ionicons>['name'];
  /** Chamado depois de cada envio. */
  aoEnviar?: () => void;
}

type Estado =
  | { tipo: 'parado' }
  | { tipo: 'enviando'; arquivo: ArquivoEscolhido; progresso: number }
  | { tipo: 'enviado'; quantidade: number }
  | { tipo: 'falhou'; mensagem: string; arquivo?: ArquivoEscolhido };

const TODAS_AS_ORIGENS: Array<{ origem: OrigemArquivo; rotulo: string; icone: ComponentProps<typeof Ionicons>['name'] }> = [
  { origem: 'camera', rotulo: 'Foto', icone: 'camera-outline' },
  { origem: 'galeria', rotulo: Platform.OS === 'web' ? 'Imagem' : 'Galeria', icone: 'images-outline' },
  { origem: 'pdf', rotulo: 'PDF', icone: 'document-outline' },
];
// No navegador não há opção de foto.
const ORIGENS = TODAS_AS_ORIGENS.filter((o) => Platform.OS !== 'web' || o.origem !== 'camera');

/**
 * Caixa de envio de um tipo de documento, como no protótipo. As origens (foto, galeria, PDF) ficam
 * na própria caixa porque o alerta do Android aceita só 3 botões. Mostra progresso e permite cancelar.
 */
export function CaixaEnvio({ doadoraId, tipo, titulo, descricao, icone, aoEnviar }: Props) {
  const [estado, setEstado] = useState<Estado>({ tipo: 'parado' });
  const [enviados, setEnviados] = useState(0);
  const cancelamento = useRef<AbortController | null>(null);

  async function escolher(origem: OrigemArquivo) {
    const escolha = await escolherArquivo(origem);
    if (!escolha) return; // cancelou
    if ('aviso' in escolha) {
      setEstado({ tipo: 'falhou', mensagem: escolha.aviso });
      return;
    }
    await enviar(escolha.arquivo);
  }

  async function enviar(arquivo: ArquivoEscolhido) {
    cancelamento.current = new AbortController();
    setEstado({ tipo: 'enviando', arquivo, progresso: 0 });
    try {
      await enviarDocumento(doadoraId, tipo, arquivo, {
        aoProgredir: (progresso) => setEstado((atual) => (atual.tipo === 'enviando' ? { ...atual, progresso } : atual)),
        sinal: cancelamento.current.signal,
      });
      const total = enviados + 1;
      setEnviados(total);
      setEstado({ tipo: 'enviado', quantidade: total });
      aoEnviar?.();
    } catch (e) {
      if (e instanceof ErroApi && e.status === -1) {
        setEstado(enviados > 0 ? { tipo: 'enviado', quantidade: enviados } : { tipo: 'parado' }); // cancelou
        return;
      }
      // 400/413: o arquivo foi recusado, reenviar não adianta.
      const recusado = e instanceof ErroApi && (e.status === 400 || e.status === 413);
      setEstado({ tipo: 'falhou', mensagem: mensagemDeErro(e), arquivo: recusado ? undefined : arquivo });
    } finally {
      cancelamento.current = null;
    }
  }

  const enviado = estado.tipo === 'enviado';

  return (
    <View style={[estilos.caixa, enviado && estilos.caixaEnviada]}>
      <View style={estilos.cabecalho}>
        <Ionicons name={enviado ? 'checkmark-circle' : icone} size={24} color={enviado ? cores.mentaTexto : cores.tinta} />
        <View style={{ flex: 1 }}>
          <Text style={estilos.titulo}>{titulo}</Text>
          <Text style={estilos.descricao}>
            {enviado ? `Enviado${estado.quantidade > 1 ? ` (${estado.quantidade} arquivos)` : ''}. A equipe do BLH vai analisar.` : descricao}
          </Text>
        </View>
      </View>

      {estado.tipo === 'enviando' ? (
        <View style={estilos.progresso} accessibilityLiveRegion="polite">
          <Text style={estilos.descricao}>
            Enviando… {Math.round(estado.progresso * 100)}%
          </Text>
          <View style={estilos.barra}>
            <View style={[estilos.barraCheia, { width: `${Math.round(estado.progresso * 100)}%` }]} />
          </View>
          <Pressable onPress={() => cancelamento.current?.abort()} style={estilos.cancelar} accessibilityRole="button">
            <Text style={estilos.textoCancelar}>Cancelar envio</Text>
          </Pressable>
        </View>
      ) : (
        <>
          {estado.tipo === 'falhou' && (
            <View style={estilos.linhaErro} accessibilityRole="alert">
              <Ionicons name="alert-circle" size={16} color={cores.erro} />
              <Text style={estilos.erro}>{estado.mensagem}</Text>
            </View>
          )}
          {estado.tipo === 'falhou' && estado.arquivo && (
            <Pressable onPress={() => enviar(estado.arquivo!)} style={estilos.cancelar} accessibilityRole="button">
              <Text style={estilos.textoCancelar}>Tentar de novo</Text>
            </Pressable>
          )}
          {enviado && <Text style={estilos.outro}>Enviar outro arquivo deste tipo:</Text>}
          <View style={estilos.origens}>
            {ORIGENS.map(({ origem, rotulo, icone: iconeOrigem }) => (
              <Pressable
                key={origem}
                onPress={() => escolher(origem)}
                style={({ pressed }) => [estilos.origem, pressed && { opacity: 0.6 }]}
                accessibilityRole="button"
                accessibilityLabel={`${titulo}: enviar por ${rotulo.toLowerCase()}`}
              >
                <Ionicons name={iconeOrigem} size={17} color={cores.rosaForte} />
                <Text style={estilos.textoOrigem}>{rotulo}</Text>
              </Pressable>
            ))}
          </View>
        </>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  caixa: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: cores.bordaCampo,
    borderRadius: 18,
    padding: 16,
    backgroundColor: 'rgba(255,255,255,0.5)',
    marginBottom: 12,
    gap: 12,
  },
  caixaEnviada: { borderStyle: 'solid', borderColor: 'transparent', backgroundColor: 'rgba(205,229,212,0.55)' },
  cabecalho: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  titulo: { fontFamily: fontes.semiNegrito, fontSize: 15, color: cores.tinta },
  descricao: { fontFamily: fontes.texto, fontSize: 13, color: cores.tintaSuave, marginTop: 2, lineHeight: 18 },
  outro: { fontFamily: fontes.medio, fontSize: 13, color: cores.tinta },
  origens: { flexDirection: 'row', gap: 8 },
  origem: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: cores.bordaCampo,
    backgroundColor: cores.branco,
  },
  textoOrigem: { fontFamily: fontes.semiNegrito, fontSize: 13, color: cores.rosaForte },
  progresso: { gap: 8 },
  barra: { height: 8, borderRadius: 4, backgroundColor: cores.cremeEscuro, overflow: 'hidden' },
  barraCheia: { height: 8, backgroundColor: cores.rosaForte },
  cancelar: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  textoCancelar: { fontFamily: fontes.semiNegrito, fontSize: 14, color: cores.rosaForte },
  linhaErro: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  erro: { flex: 1, fontFamily: fontes.medio, fontSize: 13, color: cores.erro, lineHeight: 18 },
});
