import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { Botao } from '../componentes/Botao';
import { Campo } from '../componentes/Campo';
import { LadoALado } from '../componentes/LadoALado';
import { Mensagem } from '../componentes/Mensagem';
import { Tela } from '../componentes/Tela';
import { MENSAGEM_PEDIR_CODIGO, TELEFONE_EXIBIDO, linkWhatsApp } from '../contatoBlh';
import { avisar } from '../dialogos';
import { cpfValido, mascaraCpf, somenteDigitos } from '../formularios/conversores';
import { mensagemDeErro } from '../hooks';
import { PropsTela } from '../navegacao';
import { primeiroAcesso } from '../services/sessao';
import { useSessao } from '../sessao/SessaoContext';

interface Erros {
  cpf?: string;
  codigo?: string;
  senha?: string;
  confirmacao?: string;
}

/**
 * Criar ou redefinir a senha (RF27): primeiro acesso de quem foi cadastrada pela equipe e "Esqueci
 * minha senha". A doadora informa o CPF e o código de acesso de uso único que a equipe gerou para
 * ela (decisão da autora em 2026-11-24; antes era a data de nascimento, que outras pessoas sabem).
 */
export function PrimeiroAcessoScreen(_props: PropsTela<'PrimeiroAcesso'>) {
  const { entrou } = useSessao();
  const [cpf, setCpf] = useState('');
  const [codigo, setCodigo] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [erros, setErros] = useState<Erros>({});
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function pedirCodigo() {
    try {
      await Linking.openURL(linkWhatsApp(MENSAGEM_PEDIR_CODIGO));
    } catch {
      avisar('Pedir código de acesso', `Não foi possível abrir o WhatsApp. Ligue ou mande mensagem para ${TELEFONE_EXIBIDO}.`);
    }
  }

  async function enviar() {
    if (enviando) return;
    const digitosCodigo = somenteDigitos(codigo);
    const encontrados: Erros = {};
    if (!cpfValido(cpf)) encontrados.cpf = 'Informe um CPF válido.';
    if (digitosCodigo.length !== 6) encontrados.codigo = 'Informe o código de 6 números.';
    if (senha.length < 8) encontrados.senha = 'A senha deve ter pelo menos 8 caracteres.';
    else if (senha.length > 72) encontrados.senha = 'A senha deve ter no máximo 72 caracteres.';
    if (confirmacao !== senha) encontrados.confirmacao = 'As senhas não conferem.';
    setErros(encontrados);
    if (Object.keys(encontrados).length > 0) return;

    setErroEnvio(null);
    setEnviando(true);
    try {
      const usuario = await primeiroAcesso({ cpf: somenteDigitos(cpf), codigo: digitosCodigo, senha });
      entrou(usuario);
    } catch (e) {
      // A API já manda a mensagem certa para cada caso.
      setErroEnvio(mensagemDeErro(e));
      setEnviando(false);
    }
  }

  const limparErro = (campo: keyof Erros) => setErros((e) => ({ ...e, [campo]: undefined }));

  return (
    <Tela rodape={<Botao titulo="Criar senha e entrar" aoPressionar={enviar} carregando={enviando} />} avisoRodape={erroEnvio && <Mensagem texto={erroEnvio} />}>
      <Mensagem
        tipo="info"
        texto="Para criar sua senha pela primeira vez, ou uma nova se esqueceu a antiga, peça à equipe do BLH um código de acesso. Ele vale por 24 horas e só pode ser usado uma vez."
      />
      {/* Espaço abaixo do botão: sem ele, o botão encosta no rótulo "CPF". */}
      <View style={estilos.pedirCodigo}>
        <Botao titulo="Pedir código pelo WhatsApp" variante="secundario" aoPressionar={pedirCodigo} />
      </View>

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
          rotulo="Código de acesso"
          obrigatorio
          value={codigo}
          onChangeText={(t) => {
            setCodigo(somenteDigitos(t).slice(0, 6));
            limparErro('codigo');
          }}
          erro={erros.codigo}
          keyboardType="number-pad"
          placeholder="6 números"
          maxLength={6}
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

const estilos = StyleSheet.create({
  pedirCodigo: { marginBottom: 16 },
});
