import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Botao } from '../componentes/Botao';
import { Campo } from '../componentes/Campo';
import { Mensagem } from '../componentes/Mensagem';
import { Tela } from '../componentes/Tela';
import {
  EstadoBebe,
  Erros,
  bebeEstaVazio,
  bebeParaApi,
  bebeVazio,
  moradiaParaApi,
  moradiaVazia,
  saudeEstaVazia,
  saudeParaApi,
  saudeVazia,
  validarBebe,
  validarMoradia,
  validarSaude,
  validarVoce,
  valido,
  voceParaApi,
  voceVazio,
} from '../formularios/ficha';
import { FormBebe, FormMoradia, FormSaude, FormVoce, Secao } from '../formularios/Formularios';
import { mensagemDeErro, useAvisoAoSair } from '../hooks';
import { PropsTela } from '../navegacao';
import { ErroApi } from '../services/api';
import { cadastrarDoadora } from '../services/doadoras';
import { cadastrar } from '../services/sessao';
import { useSessao } from '../sessao/SessaoContext';
import { cores } from '../theme';
import { fontes } from '../tipografia';

const ETAPAS = ['Você', 'Moradia', 'Saúde', 'Bebê'] as const;

/**
 * Autocadastro da doadora (UC01/UC02), em etapas como no protótipo: Você, Moradia, Saúde, Bebê.
 * (A etapa "Documentos" entra com o módulo de Documentos e Aptidão.)
 *
 * - Cada "Continuar" valida só a etapa atual: o erro aparece onde a pessoa está.
 * - A ficha inteira é enviada numa chamada só, no fim: se a internet cair, não sobra cadastro
 *   pela metade no banco, e ela pode tentar de novo sem perder o que digitou.
 * - A API devolve o token junto: depois de enviar, ela já entra no app.
 */
export function CadastroScreen(_props: PropsTela<'Cadastro'>) {
  const { entrou } = useSessao();
  return <AssistenteCadastro modo="doadora" enviarFicha={async (ficha) => entrou(await cadastrar(ficha))} />;
}

/**
 * Cadastro presencial pela equipe (UC08/RF09): a MESMA ficha, sem senha, para a doadora que não
 * tem acesso ao app. Ao terminar, abre o detalhe da doadora criada (para seguir com documentos e aptidão).
 */
export function CadastrarDoadoraScreen({ navigation }: PropsTela<'CadastrarDoadora'>) {
  return (
    <AssistenteCadastro
      modo="equipe"
      enviarFicha={async (ficha) => {
        const doadora = await cadastrarDoadora(ficha);
        navigation.replace('DoadoraDetalhe', { doadoraId: doadora.id });
      }}
    />
  );
}

interface PropsAssistente {
  modo: 'doadora' | 'equipe';
  enviarFicha: (ficha: Record<string, unknown>) => Promise<void>;
}

function AssistenteCadastro({ modo, enviarFicha }: PropsAssistente) {
  const comSenha = modo === 'doadora';
  const [etapa, setEtapa] = useState(0);
  const [voce, setVoce] = useState(voceVazio);
  const [senha, setSenha] = useState({ senha: '', confirmacao: '' });
  const [moradia, setMoradia] = useState(moradiaVazia);
  const [saude, setSaude] = useState(saudeVazia);
  const [bebes, setBebes] = useState<EstadoBebe[]>([bebeVazio()]);

  const [erros, setErros] = useState<Record<string, string | undefined>>({});
  const [errosBebes, setErrosBebes] = useState<Erros<EstadoBebe>[]>([]);
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);

  const comecouAPreencher = voce.nome !== '' || voce.email !== '' || voce.cpf !== '';
  useAvisoAoSair(comecouAPreencher && !enviado);

  // Setter genérico: altera um campo e apaga o erro daquele campo (a pessoa está corrigindo).
  const alterador =
    <T,>(set: React.Dispatch<React.SetStateAction<T>>) =>
    <K extends keyof T>(campo: K, valor: T[K]) => {
      set((atual) => ({ ...atual, [campo]: valor }));
      setErros((e) => ({ ...e, [campo]: undefined }));
    };

  function validarEtapa(indice: number): boolean {
    let encontrados: Record<string, string | undefined> = {};
    if (indice === 0) {
      encontrados = { ...validarVoce(voce) };
      // Senha só no autocadastro; no cadastro pela equipe ela cria a própria senha depois.
      if (comSenha) {
        if (senha.senha.length < 8) encontrados.senha = 'A senha deve ter pelo menos 8 caracteres.';
        else if (senha.senha.length > 72) encontrados.senha = 'A senha deve ter no máximo 72 caracteres.';
        if (senha.confirmacao !== senha.senha) encontrados.confirmacao = 'As senhas não conferem.';
      }
    }
    if (indice === 1) encontrados = { ...validarMoradia(moradia) };
    if (indice === 2) encontrados = { ...validarSaude(saude) };
    if (indice === 3) {
      const porBebe = bebes.map(validarBebe);
      setErrosBebes(porBebe);
      if (!porBebe.every(valido)) return false;
    }
    setErros(encontrados);
    return Object.values(encontrados).every((v) => v === undefined);
  }

  function avancar() {
    setErroEnvio(null);
    if (validarEtapa(etapa)) setEtapa((e) => e + 1);
  }

  async function enviar() {
    if (enviando || !validarEtapa(3)) return;
    setErroEnvio(null);
    setEnviando(true);
    try {
      const bebesPreenchidos = bebes.filter((b) => !bebeEstaVazio(b));
      setEnviado(true); // antes do envio: ao concluir, a tela é trocada sem perguntar "descartar?"
      await enviarFicha({
        ...voceParaApi(voce),
        ...moradiaParaApi(moradia),
        ...(comSenha ? { senha: senha.senha } : {}),
        ...(saudeEstaVazia(saude) ? {} : { historicoSaude: saudeParaApi(saude) }),
        ...(bebesPreenchidos.length ? { lactentes: bebesPreenchidos.map(bebeParaApi) } : {}),
      });
    } catch (e) {
      setEnviado(false);
      setErroEnvio(mensagemDeErro(e));
      // E-mail ou CPF já cadastrado: volta para a etapa em que esses campos estão.
      if (e instanceof ErroApi && e.status === 409) setEtapa(0);
      setEnviando(false);
    }
  }

  const ultimaEtapa = etapa === ETAPAS.length - 1;

  return (
    <Tela
      rodape={
        <>
          {ultimaEtapa ? (
            <Botao titulo={comSenha ? 'Enviar cadastro' : 'Salvar cadastro'} aoPressionar={enviar} carregando={enviando} />
          ) : (
            <Botao titulo="Continuar" aoPressionar={avancar} />
          )}
          {etapa > 0 && <Botao titulo="Voltar" variante="secundario" aoPressionar={() => setEtapa((e) => e - 1)} desabilitado={enviando} />}
        </>
      }
    >
      <View style={estilos.etapas} accessibilityLabel={`Etapa ${etapa + 1} de ${ETAPAS.length}: ${ETAPAS[etapa]}`}>
        {ETAPAS.map((nome, i) => (
          <View key={nome} style={estilos.etapa}>
            <View style={[estilos.barra, i <= etapa && estilos.barraAtiva]} />
            <Text style={[estilos.nomeEtapa, i <= etapa && estilos.nomeEtapaAtiva]}>{nome}</Text>
          </View>
        ))}
      </View>

      {erroEnvio && <Mensagem texto={erroEnvio} />}

      {etapa === 0 && (
        <>
          <FormVoce valores={voce} alterar={alterador(setVoce)} erros={erros} identidadeEditavel />
          {comSenha && (
          <>
          <Secao titulo="Acesso ao app" />
          <Campo rotulo="Criar senha" obrigatorio value={senha.senha} onChangeText={(t) => alterador(setSenha)('senha', t)} erro={erros.senha} secureTextEntry autoComplete="new-password" placeholder="mínimo 8 caracteres" />
          <Campo rotulo="Confirmar senha" obrigatorio value={senha.confirmacao} onChangeText={(t) => alterador(setSenha)('confirmacao', t)} erro={erros.confirmacao} secureTextEntry autoComplete="new-password" placeholder="repita a senha" />
          </>
          )}
        </>
      )}

      {etapa === 1 && <FormMoradia valores={moradia} alterar={alterador(setMoradia)} erros={erros} />}

      {etapa === 2 && (
        <>
          <Text style={estilos.opcional}>Preencha o que souber. Você pode completar depois em "Meu cadastro".</Text>
          <FormSaude valores={saude} alterar={alterador(setSaude)} erros={erros} />
        </>
      )}

      {etapa === 3 && (
        <>
          <Text style={estilos.opcional}>Dados do bebê (ficha de lactente). Você pode completar depois.</Text>
          {bebes.map((bebe, i) => (
            <View key={i} style={i > 0 ? estilos.outroBebe : undefined}>
              {bebes.length > 1 && <Secao titulo={`Bebê ${i + 1}`} />}
              <FormBebe
                valores={bebe}
                erros={errosBebes[i] ?? {}}
                alterar={(campo, valor) => {
                  setBebes((lista) => lista.map((b, j) => (j === i ? { ...b, [campo]: valor } : b)));
                  setErrosBebes((lista) => lista.map((e, j) => (j === i ? { ...e, [campo]: undefined } : e)));
                }}
              />
              {i > 0 && (
                <Pressable onPress={() => setBebes((lista) => lista.filter((_, j) => j !== i))} accessibilityRole="button">
                  <Text style={estilos.link}>Remover este bebê</Text>
                </Pressable>
              )}
            </View>
          ))}
          <Pressable onPress={() => setBebes((lista) => [...lista, bebeVazio()])} accessibilityRole="button">
            <Text style={estilos.link}>+ Adicionar outro bebê (gemelar)</Text>
          </Pressable>
          <Mensagem
            tipo="info"
            texto={
              comSenha
                ? 'Depois de enviar, envie seus documentos e exames em "Meu cadastro". A equipe do BLH analisa e avisa quando sua aptidão for definida.'
                : 'Depois de salvar, você pode anexar os documentos e definir a aptidão no detalhe da doadora. Ela fica sem senha: o "Primeiro acesso" para criar a senha ainda vai ser implementado.'
            }
          />
        </>
      )}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  etapas: { flexDirection: 'row', gap: 6, marginBottom: 16 },
  etapa: { flex: 1 },
  barra: { height: 5, borderRadius: 99, backgroundColor: cores.cremeEscuro },
  barraAtiva: { backgroundColor: cores.rosaMedio }, // .stepper .bar.done do protótipo
  nomeEtapa: { fontFamily: fontes.texto, fontSize: 12, color: cores.tintaSuave, marginTop: 5 },
  nomeEtapaAtiva: { color: cores.tinta, fontFamily: fontes.semiNegrito },
  opcional: { fontFamily: fontes.texto, fontSize: 13, color: cores.tintaSuave, marginBottom: 12, lineHeight: 19 },
  outroBebe: { borderTopWidth: 1, borderTopColor: cores.borda, paddingTop: 12, marginTop: 4 },
  link: { color: cores.rosaForte, fontFamily: fontes.semiNegrito, fontSize: 14, paddingVertical: 10 },
});
