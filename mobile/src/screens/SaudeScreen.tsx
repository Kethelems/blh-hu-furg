import { useEffect, useState } from 'react';
import { Botao } from '../componentes/Botao';
import { Mensagem } from '../componentes/Mensagem';
import { Carregando, ErroAoCarregar, Tela } from '../componentes/Tela';
import { EstadoSaude, Erros, saudeDeHistorico, saudeParaApi, validarSaude, valido } from '../formularios/ficha';
import { FormSaude } from '../formularios/Formularios';
import { mensagemDeErro, useAvisoAoSair, useCarregar } from '../hooks';
import { PropsTela } from '../navegacao';
import { buscarHistorico, salvarHistorico } from '../services/doadoras';
import { useSessao } from '../sessao/SessaoContext';

/**
 * Dados de saúde da própria doadora (rota separada do cadastro, dado sensível).
 * Se ainda não preencheu, a tela abre vazia com um aviso, em vez de dar erro.
 */
export function SaudeScreen(_props: PropsTela<'Saude'>) {
  const { usuario } = useSessao();
  const id = usuario!.id;
  const { dados: historico, erro, carregando, recarregar } = useCarregar(() => buscarHistorico(id));

  const [saude, setSaude] = useState<EstadoSaude | null>(null);
  const [erros, setErros] = useState<Erros<EstadoSaude>>({});
  const [alterado, setAlterado] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erroSalvar, setErroSalvar] = useState<string | null>(null);
  const [salvo, setSalvo] = useState(false);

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
      setSalvo(true); // confirma na própria tela, em vez de voltar em silêncio
    } catch (e) {
      setErroSalvar(mensagemDeErro(e));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Tela rodape={<Botao titulo="Salvar dados de saúde" aoPressionar={salvar} carregando={salvando} />}>
      {historico === null && !salvo && <Mensagem tipo="info" texto="Você ainda não preencheu seus dados de saúde. Preencha o que souber." />}
      {erroSalvar && <Mensagem texto={erroSalvar} />}
      {salvo && !alterado && <Mensagem tipo="sucesso" texto="Dados de saúde salvos." />}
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
