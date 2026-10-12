import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Botao } from '../componentes/Botao';
import { Campo } from '../componentes/Campo';
import { EscolherDia } from '../componentes/Coletas';
import { Mensagem } from '../componentes/Mensagem';
import { ModelosRapidos } from '../componentes/ModelosRapidos';
import { Opcoes } from '../componentes/Opcoes';
import { Tela } from '../componentes/Tela';
import { avisar, confirmar } from '../dialogos';
import { dataCurta, textoOuNulo } from '../formularios/conversores';
import { mensagemDeErro, useCarregar } from '../hooks';
import { PropsTela } from '../navegacao';
import { buscarModelos, enviarAvisoEmGrupo, GrupoAviso } from '../services/comunicacao';
import { rotuloMaiusculo } from '../tipografia';

const GRUPOS = [
  { valor: 'aptas', rotulo: 'Todas as doadoras aptas' },
  { valor: 'coleta_no_dia', rotulo: 'Quem tem coleta num dia' },
] as const;

/**
 * Aviso da equipe para um grupo de doadoras (RF18/UC13). Cada doadora recebe uma notificação do
 * tipo "manual". Para conversar com uma doadora só, o caminho é o chat (Mensagens).
 */
export function AvisoGrupoScreen({ navigation }: PropsTela<'AvisoGrupo'>) {
  const [grupo, setGrupo] = useState<GrupoAviso>('aptas');
  const [dia, setDia] = useState<string | null>(null);
  const [bairro, setBairro] = useState('');
  const [texto, setTexto] = useState('');
  const [erros, setErros] = useState<{ dia?: string; texto?: string }>({});
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const { dados: modelos } = useCarregar(buscarModelos);

  async function enviar() {
    if (enviando) return;
    const novosErros = {
      dia: grupo === 'coleta_no_dia' && !dia ? 'Escolha o dia das coletas.' : undefined,
      texto: !texto.trim() ? 'Escreva o aviso.' : undefined,
    };
    setErros(novosErros);
    if (novosErros.dia || novosErros.texto) return;

    // Vai para várias pessoas de uma vez: confirma antes.
    const quem = grupo === 'aptas' ? 'todas as doadoras aptas' : `quem tem coleta em ${dataCurta(dia!)}`;
    const ok = await confirmar({
      titulo: 'Enviar aviso?',
      mensagem: `O aviso vai para ${quem}${bairro.trim() ? ` no bairro ${bairro.trim()}` : ''}. Não dá para desfazer depois de enviado.`,
      confirmar: 'Enviar aviso',
    });
    if (!ok) return;

    setErro(null);
    setEnviando(true);
    try {
      const { enviadas } = await enviarAvisoEmGrupo({ grupo, data: grupo === 'coleta_no_dia' ? dia! : undefined, bairro: textoOuNulo(bairro), mensagem: texto.trim() });
      avisar('Aviso enviado', `${enviadas} ${enviadas === 1 ? 'doadora recebeu' : 'doadoras receberam'} o aviso no aplicativo.`);
      navigation.goBack();
    } catch (e) {
      // Ex.: 422 quando ninguém está no grupo.
      setErro(mensagemDeErro(e));
      setEnviando(false);
    }
  }

  return (
    <Tela rodape={<Botao titulo="Enviar aviso" aoPressionar={enviar} carregando={enviando} />} avisoRodape={erro && <Mensagem texto={erro} />}>
      <Mensagem tipo="info" texto="Confirmações, cancelamentos, lembretes de véspera e do dia e o agradecimento já são enviados automaticamente. Use o aviso para recados fora do padrão." />

      <Opcoes<GrupoAviso> rotulo="Quem recebe" opcoes={GRUPOS} valor={grupo} aoMudar={(v) => v && setGrupo(v)} obrigatorio />
      {grupo === 'coleta_no_dia' && <EscolherDia dias={null} valor={dia} aoMudar={setDia} erro={erros.dia} />}
      <Campo rotulo="Bairro (opcional)" value={bairro} onChangeText={setBairro} placeholder="Ex.: Cassino" dica="Deixe em branco para enviar a todos os bairros." maxLength={100} />

      {modelos && modelos.length > 0 && (
        <View style={estilos.blocoModelos}>
          <Text style={estilos.rotulo}>Modelos rápidos</Text>
          <ModelosRapidos modelos={modelos} aoEscolher={setTexto} />
        </View>
      )}
      <Campo rotulo="Aviso" value={texto} onChangeText={setTexto} placeholder="Ex.: A rota de amanhã vai atrasar cerca de uma hora." multiline maxLength={1000} erro={erros.texto} obrigatorio />
    </Tela>
  );
}

const estilos = StyleSheet.create({
  blocoModelos: { marginBottom: 14, gap: 8 },
  rotulo: { ...rotuloMaiusculo },
});
