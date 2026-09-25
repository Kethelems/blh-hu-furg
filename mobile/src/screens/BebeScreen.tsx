import { useState } from 'react';
import { Botao } from '../componentes/Botao';
import { Mensagem } from '../componentes/Mensagem';
import { Tela } from '../componentes/Tela';
import { EstadoBebe, Erros, bebeDeLactente, bebeEstaVazio, bebeParaApi, bebeVazio, validarBebe, valido } from '../formularios/ficha';
import { FormBebe } from '../formularios/Formularios';
import { mensagemDeErro, useAvisoAoSair } from '../hooks';
import { PropsTela } from '../navegacao';
import { adicionarLactente, atualizarLactente } from '../services/doadoras';
import { useSessao } from '../sessao/SessaoContext';

/** Adicionar ou editar um bebê. O bebê a editar vem da lista (não precisa buscar de novo). */
export function BebeScreen({ navigation, route }: PropsTela<'Bebe'>) {
  const { usuario } = useSessao();
  const existente = route.params.lactente;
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
      if (existente) await atualizarLactente(usuario!.id, existente.id, dados);
      else await adicionarLactente(usuario!.id, dados);
      setAlterado(false);
      navigation.goBack();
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
