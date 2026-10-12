import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { BannerCampanha } from '../componentes/BannerCampanha';
import { Botao } from '../componentes/Botao';
import { Campo } from '../componentes/Campo';
import { GrupoBotoes } from '../componentes/LayoutWeb';
import { Mensagem } from '../componentes/Mensagem';
import { Carregando, ErroAoCarregar, Tela } from '../componentes/Tela';
import { confirmar } from '../dialogos';
import { textoOuNulo } from '../formularios/conversores';
import { mensagemDeErro, useCarregar } from '../hooks';
import { buscarBanner, desativarBanner, publicarBanner } from '../services/configuracao';
import { fontes, rotuloMaiusculo } from '../tipografia';
import { cores } from '../theme';

/** Banner de campanha (UC20): a equipe publica uma frase (e imagem por link) na Home da doadora. */
export function BannerScreen() {
  const { dados: atual, erro, carregando, recarregar } = useCarregar(buscarBanner);
  const [texto, setTexto] = useState('');
  const [imagemUrl, setImagemUrl] = useState('');
  const [erros, setErros] = useState<{ texto?: string; imagemUrl?: string }>({});
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const [sucesso, setSucesso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState<'publicar' | 'retirar' | null>(null);

  if (carregando && atual === undefined) return <Carregando />;
  if (erro && atual === undefined) return <ErroAoCarregar mensagem={erro} aoTentarDeNovo={recarregar} />;

  async function publicar() {
    if (enviando) return;
    const link = imagemUrl.trim();
    const encontrados = {
      texto: texto.trim() ? undefined : 'Escreva a frase da campanha.',
      imagemUrl: link && !link.startsWith('https://') ? 'O link da imagem precisa começar com https://.' : undefined,
    };
    setErros(encontrados);
    if (encontrados.texto || encontrados.imagemUrl) return;
    const ok = await confirmar({ titulo: 'Publicar banner?', mensagem: 'Ele substitui o banner atual na tela inicial de todas as doadoras.', confirmar: 'Publicar' });
    if (!ok) return;

    setErroEnvio(null);
    setSucesso(null);
    setEnviando('publicar');
    try {
      await publicarBanner({ texto: texto.trim(), imagemUrl: textoOuNulo(link) });
      setTexto('');
      setImagemUrl('');
      setSucesso('Banner publicado. Ele já aparece na tela inicial das doadoras.');
      await recarregar();
    } catch (e) {
      setErroEnvio(mensagemDeErro(e));
    } finally {
      setEnviando(null);
    }
  }

  async function retirar() {
    if (enviando) return;
    const ok = await confirmar({ titulo: 'Retirar o banner?', mensagem: 'Ele deixa de aparecer para as doadoras. O registro continua guardado.', confirmar: 'Retirar', destrutivo: true });
    if (!ok) return;
    setErroEnvio(null);
    setSucesso(null);
    setEnviando('retirar');
    try {
      await desativarBanner();
      setSucesso('Banner retirado da tela das doadoras.');
      await recarregar();
    } catch (e) {
      setErroEnvio(mensagemDeErro(e));
    } finally {
      setEnviando(null);
    }
  }

  return (
    <Tela
      avisoRodape={erroEnvio ? <Mensagem texto={erroEnvio} /> : sucesso ? <Mensagem tipo="sucesso" texto={sucesso} /> : undefined}
      rodape={<Botao titulo="Publicar banner" aoPressionar={publicar} carregando={enviando === 'publicar'} />}
    >
      <Text style={estilos.rotulo}>No ar agora</Text>
      {atual ? (
        <>
          <BannerCampanha texto={atual.texto} imagemUrl={atual.imagemUrl} />
          <GrupoBotoes>
            <Botao titulo="Retirar banner" variante="perigo" carregando={enviando === 'retirar'} aoPressionar={retirar} />
          </GrupoBotoes>
        </>
      ) : (
        <Text style={estilos.vazio}>Nenhum banner publicado. As doadoras não veem campanha na tela inicial.</Text>
      )}

      <Text style={[estilos.rotulo, estilos.novo]}>Novo banner</Text>
      <Campo rotulo="Frase da campanha" obrigatorio value={texto} onChangeText={setTexto} erro={erros.texto} placeholder="Ex.: Agosto Dourado: doe leite humano!" multiline maxLength={255} />
      <Campo
        rotulo="Link da imagem (opcional)"
        value={imagemUrl}
        onChangeText={setImagemUrl}
        erro={erros.imagemUrl}
        dica="Endereço de uma imagem já publicada na internet, começando com https://."
        placeholder="https://..."
        autoCapitalize="none"
        keyboardType="url"
        maxLength={255}
      />
      {texto.trim() ? (
        <>
          <Text style={estilos.rotulo}>Prévia</Text>
          <BannerCampanha texto={texto.trim()} imagemUrl={imagemUrl.trim().startsWith('https://') ? imagemUrl.trim() : null} />
        </>
      ) : null}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  rotulo: { ...rotuloMaiusculo, marginBottom: 8, marginTop: 4 },
  novo: { marginTop: 16 },
  vazio: { fontFamily: fontes.texto, fontSize: 14, color: cores.tintaSuave, marginBottom: 8 },
});
