import { useState } from 'react';
import { Botao } from '../componentes/Botao';
import { Campo } from '../componentes/Campo';
import { LadoALado } from '../componentes/LadoALado';
import { Mensagem } from '../componentes/Mensagem';
import { Tela } from '../componentes/Tela';
import { cpfValido, dataBrParaIso, dataNoFuturo, mascaraCpf, mascaraData, somenteDigitos } from '../formularios/conversores';
import { mensagemDeErro } from '../hooks';
import { PropsTela } from '../navegacao';
import { primeiroAcesso } from '../services/sessao';
import { useSessao } from '../sessao/SessaoContext';

interface Erros {
  cpf?: string;
  dataNascimento?: string;
  senha?: string;
  confirmacao?: string;
}

/**
 * Primeiro acesso (RF27): a doadora cadastrada no BLH (pelo app ou presencialmente pela equipe)
 * que nunca criou senha confirma CPF + data de nascimento e cria a senha, sem repetir o cadastro.
 */
export function PrimeiroAcessoScreen(_props: PropsTela<'PrimeiroAcesso'>) {
  const { entrou } = useSessao();
  const [cpf, setCpf] = useState('');
  const [nascimento, setNascimento] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [erros, setErros] = useState<Erros>({});
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar() {
    if (enviando) return;
    const iso = dataBrParaIso(nascimento);
    const encontrados: Erros = {};
    if (!cpfValido(cpf)) encontrados.cpf = 'Informe um CPF válido.';
    if (!iso || dataNoFuturo(iso)) encontrados.dataNascimento = 'Informe a data no formato dd/mm/aaaa.';
    if (senha.length < 8) encontrados.senha = 'A senha deve ter pelo menos 8 caracteres.';
    else if (senha.length > 72) encontrados.senha = 'A senha deve ter no máximo 72 caracteres.';
    if (confirmacao !== senha) encontrados.confirmacao = 'As senhas não conferem.';
    setErros(encontrados);
    if (Object.keys(encontrados).length > 0 || !iso) return;

    setErroEnvio(null);
    setEnviando(true);
    try {
      const usuario = await primeiroAcesso({ cpf: somenteDigitos(cpf), dataNascimento: iso, senha });
      entrou(usuario); // o App troca para as telas de quem está logado
    } catch (e) {
      // 401 (dados não conferem), 409 (já tem senha), 403 (inativo), 429 (tentativas): a API já manda a mensagem certa.
      setErroEnvio(mensagemDeErro(e));
      setEnviando(false);
    }
  }

  const limparErro = (campo: keyof Erros) => setErros((e) => ({ ...e, [campo]: undefined }));

  return (
    <Tela rodape={<Botao titulo="Criar senha e entrar" aoPressionar={enviar} carregando={enviando} />}>
      <Mensagem
        tipo="info"
        texto="Se você já é cadastrada no BLH, pelo aplicativo ou por atendimento presencial, mas nunca criou uma senha, confirme os dados abaixo para criar seu acesso."
      />
      {erroEnvio && <Mensagem texto={erroEnvio} />}

      <LadoALado>
        <Campo
          rotulo="CPF"
          obrigatorio
          value={cpf}
          onChangeText={(t) => {
            setCpf(mascaraCpf(t));
            limparErro('cpf');
          }}
          erro={erros.cpf}
          keyboardType="number-pad"
          placeholder="000.000.000-00"
        />
        <Campo
          rotulo="Data de nascimento"
          obrigatorio
          value={nascimento}
          onChangeText={(t) => {
            setNascimento(mascaraData(t));
            limparErro('dataNascimento');
          }}
          erro={erros.dataNascimento}
          keyboardType="number-pad"
          placeholder="dd/mm/aaaa"
        />
      </LadoALado>
      <Campo
        rotulo="Criar senha"
        obrigatorio
        value={senha}
        onChangeText={(t) => {
          setSenha(t);
          limparErro('senha');
        }}
        erro={erros.senha}
        secureTextEntry
        autoComplete="new-password"
        placeholder="mínimo 8 caracteres"
      />
      <Campo
        rotulo="Confirmar senha"
        obrigatorio
        value={confirmacao}
        onChangeText={(t) => {
          setConfirmacao(t);
          limparErro('confirmacao');
        }}
        erro={erros.confirmacao}
        secureTextEntry
        autoComplete="new-password"
        placeholder="repita a senha"
      />
    </Tela>
  );
}
