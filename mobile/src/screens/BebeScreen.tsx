import { useState } from 'react';
import { Botao } from '../componentes/Botao';
import { Mensagem } from '../componentes/Mensagem';
import { Carregando, ErroAoCarregar, Tela } from '../componentes/Tela';
import { EstadoBebe, Erros, bebeDeLactente, bebeEstaVazio, bebeParaApi, bebeVazio, validarBebe, valido } from '../formularios/ficha';
import { FormBebe } from '../formularios/Formularios';
import { mensagemDeErro, useAvisoAoSair, useCarregar } from '../hooks';
import { PropsTela } from '../navegacao';
import { adicionarLactente, atualizarLactente, listarLactentes } from '../services/doadoras';
import { Lactente } from '../tipos';

/**
 * Adicionar (sem lactenteId) ou editar um bebê. Para editar, a tela busca o bebê na API pelo id,
 * em vez de receber o objeto da tela anterior. A API não tem rota de "um bebê só", então busca a
 * lista da doadora (poucos itens) e acha o bebê nela.
 */
export function BebeScreen({ navigation, route }: PropsTela<'Bebe'>) {
  const { doadoraId, lactenteId } = route.params;
  const { dados: lactentes, erro, recarregar } = useCarregar(() =>
    lactenteId === undefined ? Promise.resolve([]) : listarLactentes(doadoraId),
  );

  if (lactenteId === undefined) return <FormularioBebe doadoraId={doadoraId} aoSalvar={() => navigation.goBack()} />;
  if (erro && !lactentes) return <ErroAoCarregar mensagem={erro} aoTentarDeNovo={recarregar} />;
  if (!lactentes) return <Carregando />;

  const existente = lactentes.find((l) => l.id === lactenteId);
  if (!existente) return <ErroAoCarregar mensagem="Não encontramos este bebê." aoTentarDeNovo={recarregar} />;
  return <FormularioBebe doadoraId={doadoraId} existente={existente} aoSalvar={() => navigation.goBack()} />;
}

/**
 * O formulário em si. Fica separado porque o useState só usa o valor inicial na PRIMEIRA
 * renderização: ele só pode aparecer depois que o bebê a editar já chegou da API.
 */
function FormularioBebe({ doadoraId, existente, aoSalvar }: { doadoraId: number; existente?: Lactente; aoSalvar: () => void }) {
  const [bebe, setBebe] = useState<EstadoBebe>(existente ? bebeDeLactente(existente) : bebeVazio());
  const [erros, setErros] = useState<Erros<EstadoBebe>>({});
  const [alterado, setAlterado] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erroSalvar, setErroSalvar] = useState<string | null>(null);

  useAvisoAoSair(alterado && !salvando);

  async function salvar() {
    if (salvando) return;
    const encontrados = validarBebe(bebe);
    setErros(encontrados);
    if (!valido(encontrados)) return;
    if (!existente && bebeEstaVazio(bebe)) {
      setErroSalvar('Preencha pelo menos um dado do bebê.');
      return;
    }

    setErroSalvar(null);
    setSalvando(true);
    try {
      const dados = bebeParaApi(bebe);
      if (existente) await atualizarLactente(doadoraId, existente.id, dados);
      else await adicionarLactente(doadoraId, dados);
      setAlterado(false);
      aoSalvar();
    } catch (e) {
      setErroSalvar(mensagemDeErro(e));
      setSalvando(false);
    }
  }

  return (
    <Tela rodape={<Botao titulo={existente ? 'Salvar alterações' : 'Adicionar bebê'} aoPressionar={salvar} carregando={salvando} />}>
      {erroSalvar && <Mensagem texto={erroSalvar} />}
      <FormBebe
        valores={bebe}
        erros={erros}
        alterar={(campo, valor) => {
          setBebe((atual) => ({ ...atual, [campo]: valor }));
          setErros((e) => ({ ...e, [campo]: undefined }));
          setAlterado(true);
        }}
      />
    </Tela>
  );
}
