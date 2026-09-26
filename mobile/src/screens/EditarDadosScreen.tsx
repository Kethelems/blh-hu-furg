import { useEffect, useState } from 'react';
import { Botao } from '../componentes/Botao';
import { Mensagem } from '../componentes/Mensagem';
import { Carregando, ErroAoCarregar, Tela } from '../componentes/Tela';
import {
  EstadoMoradia,
  EstadoVoce,
  moradiaDeDoadora,
  moradiaParaApi,
  validarMoradia,
  validarVoce,
  voceDeDoadora,
  voceParaApi,
} from '../formularios/ficha';
import { FormMoradia, FormVoce } from '../formularios/Formularios';
import { mensagemDeErro, useAvisoAoSair, useCarregar } from '../hooks';
import { PropsTela } from '../navegacao';
import { atualizarDoadora, buscarDoadora } from '../services/doadoras';
import { useSessao } from '../sessao/SessaoContext';

/**
 * Editar dados pessoais e endereço: pela doadora (UC02) ou pela equipe (UC15). CPF e data de
 * nascimento só a equipe altera; para a doadora eles aparecem bloqueados (e a API recusaria com 403).
 * Se o endereço mudar, a API recalcula a distância até o BLH (RF26).
 */
export function EditarDadosScreen({ route }: PropsTela<'EditarDados'>) {
  const { usuario, atualizarUsuario } = useSessao();
  const id = route.params.doadoraId;
  const ehEquipe = usuario?.perfil === 'equipe';
  const { dados: doadora, erro, carregando, recarregar } = useCarregar(() => buscarDoadora(id));

  const [voce, setVoce] = useState<EstadoVoce | null>(null);
  const [moradia, setMoradia] = useState<EstadoMoradia | null>(null);
  const [erros, setErros] = useState<Record<string, string | undefined>>({});
  const [alterado, setAlterado] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erroSalvar, setErroSalvar] = useState<string | null>(null);
  const [salvo, setSalvo] = useState<string | null>(null);

  // Preenche o formulário quando os dados chegam (só na primeira vez, para não apagar a edição).
  useEffect(() => {
    if (doadora && !voce) {
      setVoce(voceDeDoadora(doadora));
      setMoradia(moradiaDeDoadora(doadora));
    }
  }, [doadora, voce]);

  useAvisoAoSair(alterado && !salvando);

  if (carregando && !voce) return <Carregando />;
  if (erro && !voce) return <ErroAoCarregar mensagem={erro} aoTentarDeNovo={recarregar} />;
  if (!voce || !moradia) return null;

  const alterador =
    <T,>(set: React.Dispatch<React.SetStateAction<T | null>>) =>
    <K extends keyof T>(campo: K, valor: T[K]) => {
      set((atual) => (atual ? { ...atual, [campo]: valor } : atual));
      setErros((e) => ({ ...e, [campo]: undefined }));
      setAlterado(true);
    };

  async function salvar() {
    if (salvando || !voce || !moradia) return;
    const encontrados = { ...validarVoce(voce), ...validarMoradia(moradia) };
    setErros(encontrados);
    if (Object.keys(encontrados).length > 0) {
      setErroSalvar('Confira os campos destacados.');
      return;
    }

    setErroSalvar(null);
    setSalvando(true);
    try {
      // CPF e data de nascimento só vão quando quem edita é a equipe (a API recusaria da doadora).
      const { cpf, dataNascimento, ...dadosPessoais } = voceParaApi(voce);
      const atualizada = await atualizarDoadora(id, { ...dadosPessoais, ...moradiaParaApi(moradia), ...(ehEquipe ? { cpf, dataNascimento } : {}) });
      // Se a doadora editou o próprio cadastro, atualiza o nome/e-mail mostrados no app.
      if (id === usuario?.id) atualizarUsuario({ nome: atualizada.nome, email: atualizada.email, telefone: atualizada.telefone });
      setAlterado(false);
      // Fica na tela e confirma, em vez de voltar em silêncio: a pessoa VÊ que salvou.
      setSalvo(atualizada.distanciaKmBlh === null && atualizada.endereco
        ? 'Dados salvos. Não conseguimos calcular a distância até o BLH com esse endereço; confira a rua e a cidade.'
        : 'Dados salvos.');
    } catch (e) {
      setErroSalvar(mensagemDeErro(e));
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Tela rodape={<Botao titulo="Salvar alterações" aoPressionar={salvar} carregando={salvando} />}>
      {erroSalvar && <Mensagem texto={erroSalvar} />}
      {salvo && !alterado && <Mensagem tipo="sucesso" texto={salvo} />}
      <FormVoce valores={voce} alterar={alterador(setVoce)} erros={erros} identidadeEditavel={ehEquipe} />
      <FormMoradia valores={moradia} alterar={alterador(setMoradia)} erros={erros} />
    </Tela>
  );
}
