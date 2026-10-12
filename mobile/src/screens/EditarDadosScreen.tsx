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
import { avisar } from '../dialogos';
import { mensagemDeErro, useAvisoAoSair, useCarregar } from '../hooks';
import { PropsTela } from '../navegacao';
import { atualizarDoadora, buscarDoadora } from '../services/doadoras';
import { useSessao } from '../sessao/SessaoContext';

/** Edição de dados pessoais e endereço (UC02 e UC15). CPF e nascimento só a equipe altera. */
export function EditarDadosScreen({ navigation, route }: PropsTela<'EditarDados'>) {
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

  // Preenche o formulário só na primeira carga, para não apagar a edição.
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
      // CPF e nascimento só são enviados pela equipe.
      const { cpf, dataNascimento, ...dadosPessoais } = voceParaApi(voce);
      const atualizada = await atualizarDoadora(id, { ...dadosPessoais, ...moradiaParaApi(moradia), ...(ehEquipe ? { cpf, dataNascimento } : {}) });
      // Atualiza nome e e-mail exibidos no app.
      if (id === usuario?.id) atualizarUsuario({ nome: atualizada.nome, email: atualizada.email, telefone: atualizada.telefone });
      setAlterado(false);
      // Volta para a tela anterior e confirma (como no "Tenho leite disponível").
      avisar(
        'Pronto!',
        atualizada.distanciaKmBlh === null && atualizada.endereco
          ? 'Dados salvos. Não conseguimos calcular a distância até o BLH com esse endereço; confira a rua e a cidade.'
          : 'Dados salvos.',
      );
      navigation.goBack();
    } catch (e) {
      setErroSalvar(mensagemDeErro(e));
      setSalvando(false);
    }
  }

  return (
    <Tela rodape={<Botao titulo="Salvar alterações" aoPressionar={salvar} carregando={salvando} />} avisoRodape={erroSalvar && <Mensagem texto={erroSalvar} />}>
      <FormVoce valores={voce} alterar={alterador(setVoce)} erros={erros} identidadeEditavel={ehEquipe} />
      <FormMoradia valores={moradia} alterar={alterador(setMoradia)} erros={erros} />
    </Tela>
  );
}
