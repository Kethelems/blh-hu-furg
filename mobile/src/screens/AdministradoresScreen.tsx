import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { Botao } from '../componentes/Botao';
import { Campo } from '../componentes/Campo';
import { GrupoLista, ItemLista } from '../componentes/ItemLista';
import { LadoALado } from '../componentes/LadoALado';
import { Mensagem } from '../componentes/Mensagem';
import { Carregando, ErroAoCarregar, Tela } from '../componentes/Tela';
import { avisar } from '../dialogos';
import { emailValido, momentoParaDataBr, textoOuNulo } from '../formularios/conversores';
import { Secao } from '../formularios/Formularios';
import { mensagemDeErro, useAvisoAoSair, useCarregar } from '../hooks';
import { criarContaEquipe, listarContasEquipe } from '../services/configuracao';
import { cores } from '../theme';
import { fontes } from '../tipografia';

const vazio = { nome: '', email: '', senha: '', confirmacao: '', cargo: '', matricula: '' };

/**
 * Cadastrar administrador (UC22): nova conta da equipe para backup ou transição. Não há editar
 * nem desativar: a conta é compartilhada (decisão do BLH, sem coluna "ativo").
 */
export function AdministradoresScreen() {
  const { dados: contas, erro, carregando, recarregar } = useCarregar(listarContasEquipe);
  const [campos, setCampos] = useState(vazio);
  const [erros, setErros] = useState<Partial<Record<keyof typeof vazio, string>>>({});
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const alterado = Object.values(campos).some((v) => v !== '');
  useAvisoAoSair(alterado && !enviando);

  if (carregando && !contas) return <Carregando />;
  if (erro && !contas) return <ErroAoCarregar mensagem={erro} aoTentarDeNovo={recarregar} />;

  const alterar = (campo: keyof typeof vazio) => (valor: string) => {
    setCampos((c) => ({ ...c, [campo]: valor }));
    setErros((e) => ({ ...e, [campo]: undefined }));
  };

  async function criar() {
    if (enviando) return;
    const encontrados = {
      nome: campos.nome.trim().length < 3 ? 'Informe o nome completo.' : undefined,
      email: emailValido(campos.email) ? undefined : 'Informe um e-mail válido.',
      senha: campos.senha.length < 8 ? 'A senha deve ter pelo menos 8 caracteres.' : campos.senha.length > 72 ? 'A senha deve ter no máximo 72 caracteres.' : undefined,
      confirmacao: campos.confirmacao !== campos.senha ? 'As senhas não conferem.' : undefined,
    };
    setErros(encontrados);
    if (Object.values(encontrados).some(Boolean)) {
      setErroEnvio('Confira os campos destacados.');
      return;
    }
    setErroEnvio(null);
    setEnviando(true);
    try {
      const conta = await criarContaEquipe({
        nome: campos.nome.trim(),
        email: campos.email.trim(),
        senha: campos.senha,
        cargo: textoOuNulo(campos.cargo),
        matricula: textoOuNulo(campos.matricula),
      });
      setCampos(vazio);
      avisar('Conta criada', `${conta.nome} já pode entrar com o e-mail ${conta.email} e a senha inicial. Passe a senha pessoalmente, não por mensagem.`);
      await recarregar();
    } catch (e) {
      setErroEnvio(mensagemDeErro(e));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Tela rodape={<Botao titulo="Criar conta" aoPressionar={criar} carregando={enviando} />} avisoRodape={erroEnvio && <Mensagem texto={erroEnvio} />}>
      <Mensagem tipo="info" texto="Use para criar um acesso de backup ou numa troca da equipe. As contas não são editadas nem desativadas pelo app (conta compartilhada do BLH)." />

      <Secao titulo="Contas da equipe" />
      <GrupoLista>
        {(contas ?? []).map((c, i) => (
          <ItemLista
            key={c.id}
            icone="person-circle-outline"
            titulo={c.nome}
            descricao={[c.email, c.cargo, c.matricula && `Matrícula ${c.matricula}`, `desde ${momentoParaDataBr(c.criadoEm)}`].filter(Boolean).join(' · ')}
            ultimo={i === (contas?.length ?? 0) - 1}
          />
        ))}
      </GrupoLista>

      <Secao titulo="Nova conta" />
      <Campo rotulo="Nome completo" obrigatorio value={campos.nome} onChangeText={alterar('nome')} erro={erros.nome} autoComplete="name" />
      <Campo rotulo="E-mail" obrigatorio value={campos.email} onChangeText={alterar('email')} erro={erros.email} keyboardType="email-address" autoCapitalize="none" autoComplete="off" />
      <LadoALado>
        <Campo rotulo="Cargo (opcional)" value={campos.cargo} onChangeText={alterar('cargo')} placeholder="Ex.: Enfermeira" maxLength={50} />
        <Campo rotulo="Matrícula (opcional)" value={campos.matricula} onChangeText={alterar('matricula')} maxLength={20} />
      </LadoALado>
      <Campo rotulo="Senha inicial" obrigatorio value={campos.senha} onChangeText={alterar('senha')} erro={erros.senha} secureTextEntry autoComplete="new-password" placeholder="mínimo 8 caracteres" />
      <Campo rotulo="Confirmar senha" obrigatorio value={campos.confirmacao} onChangeText={alterar('confirmacao')} erro={erros.confirmacao} secureTextEntry autoComplete="new-password" />
      <Text style={estilos.dica}>A senha é guardada de forma protegida (hash). Passe-a pessoalmente para a pessoa.</Text>
    </Tela>
  );
}

const estilos = StyleSheet.create({
  dica: { fontFamily: fontes.texto, fontSize: 13, color: cores.tintaSuave, marginTop: 4 },
});
