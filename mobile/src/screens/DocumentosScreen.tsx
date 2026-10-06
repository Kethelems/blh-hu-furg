import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { CaixaEnvio } from '../componentes/CaixaEnvio';
import { GrupoLista, ItemLista } from '../componentes/ItemLista';
import { Mensagem } from '../componentes/Mensagem';
import { Selo } from '../componentes/Selo';
import { Carregando, ErroAoCarregar, Tela } from '../componentes/Tela';
import { momentoParaDataBr } from '../formularios/conversores';
import { mensagemDeErro, useCarregar } from '../hooks';
import { PropsTela } from '../navegacao';
import { analisarDocumento, listarDocumentos } from '../services/documentos';
import { useSessao } from '../sessao/SessaoContext';
import { cores } from '../theme';
import { Documento, NOME_TIPO_DOCUMENTO } from '../tipos';
import { fontes } from '../tipografia';

const ICONE_TIPO = { carteira_gestante: 'id-card-outline', exame_laboratorial: 'flask-outline', outro: 'document-text-outline' } as const;

/**
 * Documentos e exames (UC03). A doadora envia os próprios; a equipe também pode enviar em nome
 * dela (cadastro presencial, reativação) e marcar cada documento como analisado.
 * O envio usa as caixas do protótipo (uma por tipo de documento), que também aparecem na
 * última etapa do cadastro.
 */
export function DocumentosScreen({ navigation, route }: PropsTela<'Documentos'>) {
  const { doadoraId } = route.params;
  const { usuario } = useSessao();
  const ehEquipe = usuario?.perfil === 'equipe';
  const { dados: documentos, erro, carregando, recarregar } = useCarregar(() => listarDocumentos(doadoraId));
  const [erroAnalise, setErroAnalise] = useState<string | null>(null);
  const [analisando, setAnalisando] = useState<number | null>(null);

  if (carregando && !documentos) return <Carregando />;
  if (erro && !documentos) return <ErroAoCarregar mensagem={erro} aoTentarDeNovo={recarregar} />;

  async function alternarAnalise(documento: Documento) {
    setErroAnalise(null);
    setAnalisando(documento.id);
    try {
      await analisarDocumento(documento.id, documento.statusAnalise === 'analisado' ? 'pendente' : 'analisado');
      await recarregar();
    } catch (e) {
      setErroAnalise(mensagemDeErro(e));
    } finally {
      setAnalisando(null);
    }
  }

  return (
    <Tela>
      <Text style={estilos.titulo}>Documentos enviados</Text>
      {erroAnalise && <Mensagem texto={erroAnalise} />}
      {documentos?.length === 0 ? (
        <Text style={estilos.vazio}>
          {ehEquipe ? 'Esta doadora ainda não enviou documentos.' : 'Você ainda não enviou documentos. Envie a carteira de gestante e os exames para a equipe validar sua aptidão.'}
        </Text>
      ) : (
        <GrupoLista>
          {documentos?.map((documento, i) => (
            <View key={documento.id}>
              <ItemLista
                icone={ICONE_TIPO[documento.tipoDocumento]}
                titulo={NOME_TIPO_DOCUMENTO[documento.tipoDocumento]}
                descricao={`Enviado em ${momentoParaDataBr(documento.dataEnvio)} · ${Platform.OS === 'web' ? 'clique' : 'toque'} para ver`}
                direita={documento.statusAnalise === 'analisado' ? <Selo texto="Analisado" cor="verde" /> : <Selo texto="Aguardando análise" cor="ambar" />}
                aoPressionar={() => navigation.navigate('VerDocumento', { documentoId: documento.id, tipoDocumento: documento.tipoDocumento })}
                // Para a equipe, a divisória fica abaixo do botão de análise (o botão é do mesmo documento).
                ultimo={ehEquipe || i === documentos.length - 1}
              />
              {ehEquipe && (
                <Pressable
                  onPress={() => alternarAnalise(documento)}
                  disabled={analisando !== null}
                  style={[estilos.analisar, i < documentos.length - 1 && estilos.divisoria]}
                  accessibilityRole="button"
                >
                  <Text style={estilos.link}>
                    {analisando === documento.id ? 'Salvando…' : documento.statusAnalise === 'analisado' ? 'Voltar para pendente' : 'Marcar como analisado'}
                  </Text>
                </Pressable>
              )}
            </View>
          ))}
        </GrupoLista>
      )}

      <Text style={[estilos.titulo, estilos.espaco]}>Enviar documento</Text>
      <Text style={estilos.dica}>Foto (JPG ou PNG) ou PDF, até 10 MB. Confira se o documento está legível.</Text>
      <CaixaEnvio doadoraId={doadoraId} tipo="carteira_gestante" titulo="Carteira de gestante" descricao="Foto das páginas com os exames do pré-natal" icone="id-card-outline" aoEnviar={recarregar} />
      <CaixaEnvio doadoraId={doadoraId} tipo="exame_laboratorial" titulo="Exames laboratoriais" descricao="HIV, sífilis, hepatites, HTLV" icone="flask-outline" aoEnviar={recarregar} />
      <CaixaEnvio doadoraId={doadoraId} tipo="outro" titulo="Outro documento" descricao="Se a equipe pedir algum documento a mais" icone="document-text-outline" aoEnviar={recarregar} />
    </Tela>
  );
}

const estilos = StyleSheet.create({
  titulo: { fontFamily: fontes.titulo, fontSize: 17, color: cores.tinta, marginBottom: 10 },
  espaco: { marginTop: 12 },
  vazio: { fontFamily: fontes.texto, fontSize: 14, color: cores.tintaSuave, lineHeight: 20, marginBottom: 12 },
  dica: { fontFamily: fontes.texto, fontSize: 13, color: cores.tintaSuave, marginBottom: 12, lineHeight: 19 },
  analisar: { paddingLeft: 50, paddingBottom: 10, minHeight: 44, justifyContent: 'center' },
  divisoria: { borderBottomWidth: 1, borderBottomColor: cores.borda },
  link: { fontFamily: fontes.semiNegrito, fontSize: 14, color: cores.rosaForte },
});
