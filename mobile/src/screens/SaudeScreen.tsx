import { useEffect, useState } from 'react';
import { Botao } from '../componentes/Botao';
import { Mensagem } from '../componentes/Mensagem';
import { Carregando, ErroAoCarregar, Tela } from '../componentes/Tela';
import { EstadoSaude, Erros, saudeDeHistorico, saudeParaApi, validarSaude, valido } from '../formularios/ficha';
import { FormSaude } from '../formularios/Formularios';
import { avisar } from '../dialogos';
import { mensagemDeErro, useAvisoAoSair, useCarregar } from '../hooks';
import { PropsTela } from '../navegacao';
import { buscarHistorico, salvarHistorico } from '../services/doadoras';

/** Dados de saúde (dado sensível, rota própria). Se ainda não foram preenchidos, a tela abre vazia. */
export function SaudeScreen({ navigation, route }: PropsTela<'Saude'>) {
  const id = route.params.doadoraId;
  const { dados: historico, erro, carregando, recarregar } = useCarregar(() => buscarHistorico(id));

  const [saude, setSaude] = useState<EstadoSaude | null>(null);
  const [erros, setErros] = useState<Erros<EstadoSaude>>({});
  const [alterado, setAlterado] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erroSalvar, setErroSalvar] = useState<string | null>(null);

  useEffect(() => {
    if (historico !== undefined && !saude) setSaude(saudeDeHistorico(historico));
  }, [historico, saude]);

  useAvisoAoSair(alterado && !salvando);

  if (carregando && !saude) return <Carregando />;
  if (erro && !saude) return <ErroAoCarregar mensagem={erro} aoTentarDeNovo={recarregar} />;
  if (!saude) return null;

  async function salvar() {
    if (salvando || !saude) return;
    const encontrados = validarSaude(saude);
    setErros(encontrados);
    if (!valido(encontrados)) {
      setErroSalvar('Confira os campos destacados.');
      return;
    }
    setErroSalvar(null);
    setSalvando(true);
    try {
      await salvarHistorico(id, saudeParaApi(saude));
      setAlterado(false);
      avisar('Pronto!', 'Dados de saúde salvos.');
      navigation.goBack();
    } catch (e) {
      setErroSalvar(mensagemDeErro(e));
      setSalvando(false);
    }
  }

  return (
    <Tela rodape={<Botao titulo="Salvar dados de saúde" aoPressionar={salvar} carregando={salvando} />} avisoRodape={erroSalvar && <Mensagem texto={erroSalvar} />}>
      {historico === null && <Mensagem tipo="info" texto="Você ainda não preencheu seus dados de saúde. Preencha o que souber." />}
      <FormSaude
        valores={saude}
        erros={erros}
        alterar={(campo, valor) => {
          setSaude((atual) => (atual ? { ...atual, [campo]: valor } : atual));
          setErros((e) => ({ ...e, [campo]: undefined }));
          setAlterado(true);
        }}
      />
    </Tela>
  );
}
