import { useNavigation } from '@react-navigation/native';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Botao } from '../componentes/Botao';
import { CaixaEnvio } from '../componentes/CaixaEnvio';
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
import { Usuario } from '../tipos';
import { fontes } from '../tipografia';
import { confirmar } from '../dialogos';

const ETAPAS = ['Você', 'Moradia', 'Saúde', 'Bebê', 'Documentos'] as const;
const ETAPA_BEBE = 3;
const ETAPA_DOCUMENTOS = 4;

/** Um bebê da etapa Bebê: a chave identifica o bebê na lista (key e erros), mesmo se outro for removido. */
type BebeNaLista = { chave: number; valores: EstadoBebe };

/**
 * Autocadastro da doadora (UC01/UC02/UC03), em etapas como no protótipo: Você, Moradia, Saúde,
 * Bebê e Documentos.
 *
 * - Cada "Continuar" valida só a etapa atual: o erro aparece onde a pessoa está.
 * - A ficha inteira (etapas 1 a 4) é enviada numa chamada só, no "Continuar" do Bebê: se a
 *   internet cair, não sobra cadastro pela metade no banco.
 * - Os documentos vêm DEPOIS, na etapa 5, porque o envio de arquivo exige a conta já criada
 *   (o documento fica ligado à doadora). Se um envio falhar, o cadastro já está salvo.
 * - A API devolve o token no cadastro; ela só "entra" no app ao concluir a etapa 5.
 */
export function CadastroScreen(_props: PropsTela<'Cadastro'>) {
  const { entrou } = useSessao();
  const usuarioCriado = useRef<Usuario | null>(null);
  return (
    <AssistenteCadastro
      modo="doadora"
      criarConta={async (ficha) => {
        usuarioCriado.current = await cadastrar(ficha);
        return usuarioCriado.current.id;
      }}
      concluir={() => usuarioCriado.current && entrou(usuarioCriado.current)}
    />
  );
}

/**
 * Cadastro presencial pela equipe (UC08/RF09): a MESMA ficha, sem senha, para a doadora que não
 * tem acesso ao app. Na etapa 5 a equipe já anexa os documentos; ao concluir, abre o detalhe da doadora.
 */
export function CadastrarDoadoraScreen({ navigation }: PropsTela<'CadastrarDoadora'>) {
  return (
    <AssistenteCadastro
      modo="equipe"
      criarConta={async (ficha) => (await cadastrarDoadora(ficha)).id}
      concluir={(doadoraId) => navigation.replace('DoadoraDetalhe', { doadoraId })}
    />
  );
}

interface PropsAssistente {
  modo: 'doadora' | 'equipe';
  /** Grava a ficha (etapas 1 a 4) e devolve o id da doadora criada. */
  criarConta: (ficha: Record<string, unknown>) => Promise<number>;
  /** Depois da etapa 5: a doadora entra no app; a equipe abre o detalhe da doadora. */
  concluir: (doadoraId: number) => void;
}

function AssistenteCadastro({ modo, criarConta, concluir }: PropsAssistente) {
  const navigation = useNavigation();
  const comSenha = modo === 'doadora';
  const [etapa, setEtapa] = useState(0);
  const [voce, setVoce] = useState(voceVazio);
  const [senha, setSenha] = useState({ senha: '', confirmacao: '' });
  const [moradia, setMoradia] = useState(moradiaVazia);
  const [saude, setSaude] = useState(saudeVazia);
  // Cada bebê tem uma "chave" própria, que não muda. A posição na lista não serve para
  // identificar: ao remover o 2º bebê, o 3º viraria o 2º e herdaria os erros dele.
  const proximaChave = useRef(1);
  const [bebes, setBebes] = useState<BebeNaLista[]>([{ chave: 0, valores: bebeVazio() }]);

  const [erros, setErros] = useState<Record<string, string | undefined>>({});
  const [errosBebes, setErrosBebes] = useState<Record<number, Erros<EstadoBebe>>>({});
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  // id da doadora depois que a ficha foi gravada (etapa 5 em diante)
  const [doadoraCriada, setDoadoraCriada] = useState<number | null>(null);
  const concluindo = useRef(false);

  // Antes de gravar: "descartar alterações?" ao tentar sair com a ficha preenchida.
  const comecouAPreencher = voce.nome !== '' || voce.email !== '' || voce.cpf !== '';
  useAvisoAoSair(comecouAPreencher && doadoraCriada === null);

  // Depois de gravar (etapa 5): o "voltar" não pode só fechar a tela, porque a conta já existe.
  // Avisa e oferece concluir, deixando os documentos para depois.
  useEffect(() => {
    if (doadoraCriada === null) return;
    return navigation.addListener('beforeRemove', (evento) => {
      if (concluindo.current) return;
      evento.preventDefault();
      void confirmar({
        titulo: 'Seu cadastro já foi criado',
        mensagem: comSenha
          ? 'Você pode enviar os documentos depois, em "Documentos e exames".'
          : 'Os documentos podem ser anexados depois, no detalhe da doadora.',
        confirmar: 'Enviar depois',
        cancelar: 'Continuar aqui',
      }).then((sair) => sair && finalizar());
    });
  }, [doadoraCriada, navigation]); // o efeito é refeito quando a doadora é criada, com o id certo

  function finalizar() {
    if (doadoraCriada === null) return;
    concluindo.current = true;
    concluir(doadoraCriada);
  }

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
      const porBebe = Object.fromEntries(bebes.map((b) => [b.chave, validarBebe(b.valores)]));
      setErrosBebes(porBebe);
      if (!Object.values(porBebe).every(valido)) return false;
    }
    setErros(encontrados);
    return Object.values(encontrados).every((v) => v === undefined);
  }

  function avancar() {
    setErroEnvio(null);
    if (validarEtapa(etapa)) setEtapa((e) => e + 1);
  }

  async function enviar() {
    if (enviando || !validarEtapa(ETAPA_BEBE)) return;
    setErroEnvio(null);
    setEnviando(true);
    try {
      const bebesPreenchidos = bebes.map((b) => b.valores).filter((b) => !bebeEstaVazio(b));
      const id = await criarConta({
        ...voceParaApi(voce),
        ...moradiaParaApi(moradia),
        ...(comSenha ? { senha: senha.senha } : {}),
        ...(saudeEstaVazia(saude) ? {} : { historicoSaude: saudeParaApi(saude) }),
        ...(bebesPreenchidos.length ? { lactentes: bebesPreenchidos.map(bebeParaApi) } : {}),
      });
      setDoadoraCriada(id);
      setEtapa(ETAPA_DOCUMENTOS);
      setEnviando(false);
    } catch (e) {
      setErroEnvio(mensagemDeErro(e));
      // E-mail ou CPF já cadastrado: volta para a etapa em que esses campos estão.
      if (e instanceof ErroApi && e.status === 409) setEtapa(0);
      setEnviando(false);
    }
  }

  return (
    <Tela
      rodape={
        etapa === ETAPA_DOCUMENTOS ? (
          // Sem "Voltar": a ficha já foi gravada (correções pelo "Meu cadastro" / detalhe da doadora).
          <Botao titulo="Concluir" aoPressionar={finalizar} />
        ) : (
          <>
            {etapa === ETAPA_BEBE ? (
              <Botao titulo="Continuar" aoPressionar={enviar} carregando={enviando} />
            ) : (
              <Botao titulo="Continuar" aoPressionar={avancar} />
            )}
            {etapa > 0 && <Botao titulo="Voltar" variante="secundario" aoPressionar={() => setEtapa((e) => e - 1)} desabilitado={enviando} />}
          </>
        )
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
          {bebes.map(({ chave, valores }, i) => (
            <View key={chave} style={i > 0 ? estilos.outroBebe : undefined}>
              {bebes.length > 1 && <Secao titulo={`Bebê ${i + 1}`} />}
              <FormBebe
                valores={valores}
                erros={errosBebes[chave] ?? {}}
                alterar={(campo, valor) => {
                  setBebes((lista) => lista.map((b) => (b.chave === chave ? { ...b, valores: { ...b.valores, [campo]: valor } } : b)));
                  setErrosBebes((atuais) => ({ ...atuais, [chave]: { ...atuais[chave], [campo]: undefined } }));
                }}
              />
              {i > 0 && (
                <Pressable onPress={() => setBebes((lista) => lista.filter((b) => b.chave !== chave))} accessibilityRole="button">
                  <Text style={estilos.link}>Remover este bebê</Text>
                </Pressable>
              )}
            </View>
          ))}
          <Pressable
            onPress={() => {
              // A chave é gerada fora do setBebes: a função passada ao set pode rodar mais de uma
              // vez (modo de desenvolvimento do React) e geraria duas chaves.
              const chave = proximaChave.current++;
              setBebes((lista) => [...lista, { chave, valores: bebeVazio() }]);
            }}
            accessibilityRole="button"
          >
            <Text style={estilos.link}>+ Adicionar outro bebê (gemelar)</Text>
          </Pressable>
          <Mensagem
            tipo="info"
            texto={
              comSenha
                ? 'Ao continuar, seu cadastro é enviado. Na próxima etapa você envia os documentos.'
                : 'Ao continuar, o cadastro é salvo. Na próxima etapa você anexa os documentos da doadora. Ela cria a própria senha depois, em "Criar senha" na tela de entrar.'
            }
          />
        </>
      )}

      {etapa === ETAPA_DOCUMENTOS && doadoraCriada !== null && (
        <>
          <Mensagem
            tipo="sucesso"
            texto={comSenha ? 'Cadastro enviado! Agora envie fotos dos documentos para a equipe validar sua aptidão.' : 'Cadastro salvo. Anexe os documentos da doadora.'}
          />
          <CaixaEnvio doadoraId={doadoraCriada} tipo="carteira_gestante" titulo="Enviar carteira de gestante" descricao="Foto das páginas com os exames do pré-natal" icone="id-card-outline" />
          <CaixaEnvio doadoraId={doadoraCriada} tipo="exame_laboratorial" titulo="Enviar exames laboratoriais" descricao="HIV, sífilis, hepatites, HTLV" icone="flask-outline" />
          <Text style={estilos.opcional}>
            {comSenha
              ? 'Não está com os documentos agora? Toque em "Concluir" e envie depois, em "Documentos e exames". A equipe do BLH vai analisar e avisar quando sua aptidão for definida.'
              : 'Os documentos também podem ser anexados depois, no detalhe da doadora.'}
          </Text>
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
