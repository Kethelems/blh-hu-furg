import { useNavigation } from '@react-navigation/native';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AvisoPrivacidade } from '../componentes/AvisoPrivacidade';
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

/** Bebê da etapa Bebê. A chave identifica o bebê na lista e nos erros. */
type BebeNaLista = { chave: number; valores: EstadoBebe };

/** Nome de cada campo validado, igual ao rótulo da tela, para o aviso acima do botão. */
const NOMES_CAMPOS: Record<string, string> = {
  nome: 'Nome completo',
  email: 'E-mail',
  cpf: 'CPF',
  dataNascimento: 'Data de nascimento',
  telefone: 'Telefone',
  cns: 'Cartão SUS (CNS)',
  dataDoacaoAnterior: 'Data da doação anterior',
  senha: 'Criar senha',
  confirmacao: 'Confirmar senha',
  cep: 'CEP',
  aguaEncanada: 'Água encanada',
  redeEsgoto: 'Rede de esgoto',
  possuiFreezer: 'Refrigerador/freezer em casa',
  energiaEletrica: 'Energia elétrica',
  dataParto: 'Data do parto',
  numeroConsultasPreNatal: 'Nº de consultas pré-natal',
  altura: 'Altura',
  pesoGestacionalInicial: 'Peso gestacional inicial',
  pesoGestacionalFinal: 'Peso gestacional final',
  hemoglobina: 'Hemoglobina',
  hematocrito: 'Hematócrito',
  'bebe.dataNascimento': 'Data de nascimento do bebê',
  'bebe.pesoNascer': 'Peso ao nascer',
  'bebe.comprimento': 'Comprimento',
  'bebe.cns': 'Cartão SUS do bebê',
};

/**
 * Aviso acima do botão "Continuar" quando a etapa tem erro. O campo com erro pode estar fora da
 * tela (ex.: a senha, no fim da etapa 1); sem este aviso, parece que o botão não funcionou.
 */
export function avisoDosCampos(chaves: string[]): string | null {
  const nomes = [...new Set(chaves.map((c) => NOMES_CAMPOS[c]).filter(Boolean))];
  if (chaves.length === 0) return null;
  if (nomes.length === 0) return 'Confira os campos destacados em vermelho.';
  const lista = nomes.length === 1 ? nomes[0] : `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`;
  return nomes.length === 1 ? `Confira o campo destacado em vermelho: ${lista}.` : `Confira os campos destacados em vermelho: ${lista}.`;
}

/**
 * Autocadastro em etapas, como no protótipo (UC01 a UC03). As etapas 1 a 4 são enviadas numa
 * chamada só, para não sobrar cadastro pela metade. Os documentos vêm na etapa 5 porque o envio
 * precisa da conta já criada.
 */
export function CadastroScreen({ route }: PropsTela<'Cadastro'>) {
  const { entrou } = useSessao();
  const usuarioCriado = useRef<Usuario | null>(null);
  const google = route.params?.google;
  return (
    <AssistenteCadastro
      modo="doadora"
      google={google}
      criarConta={async (ficha) => {
        // Com Google, o token vai no lugar da senha (o backend confere o e-mail com o Google).
        usuarioCriado.current = await cadastrar(google ? { ...ficha, googleIdToken: google.idToken } : ficha);
        return usuarioCriado.current.id;
      }}
      concluir={() => usuarioCriado.current && entrou(usuarioCriado.current)}
    />
  );
}

/** Cadastro presencial pela equipe (UC08): a mesma ficha, sem senha. */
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
  /** Cadastro vindo do "Entrar com Google": nome e e-mail já preenchidos, sem senha. */
  google?: { nome: string; email: string };
  /** Grava a ficha (etapas 1 a 4) e devolve o id da doadora criada. */
  criarConta: (ficha: Record<string, unknown>) => Promise<number>;
  /** Depois da etapa 5: a doadora entra no app; a equipe abre o cadastro dela. */
  concluir: (doadoraId: number) => void;
}

function AssistenteCadastro({ modo, google, criarConta, concluir }: PropsAssistente) {
  const navigation = useNavigation();
  // Senha só no autocadastro sem Google: a equipe cria depois, e a conta Google não precisa (RF27).
  const ehDoadora = modo === 'doadora';
  const comSenha = ehDoadora && !google;
  const [etapa, setEtapa] = useState(0);
  const [voce, setVoce] = useState(() => (google ? { ...voceVazio(), nome: google.nome, email: google.email } : voceVazio()));
  const [senha, setSenha] = useState({ senha: '', confirmacao: '' });
  const [moradia, setMoradia] = useState(moradiaVazia);
  const [saude, setSaude] = useState(saudeVazia);
  // Cada bebê tem uma chave fixa: pela posição, ao remover um bebê o seguinte herdaria os erros dele.
  const proximaChave = useRef(1);
  const [bebes, setBebes] = useState<BebeNaLista[]>([{ chave: 0, valores: bebeVazio() }]);

  const [erros, setErros] = useState<Record<string, string | undefined>>({});
  const [errosBebes, setErrosBebes] = useState<Record<number, Erros<EstadoBebe>>>({});
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  // id da doadora depois que a ficha foi gravada
  const [doadoraCriada, setDoadoraCriada] = useState<number | null>(null);
  const concluindo = useRef(false);

  // Antes de gravar: pergunta se quer descartar ao sair.
  const comecouAPreencher = voce.nome !== '' || voce.email !== '' || voce.cpf !== '';
  useAvisoAoSair(comecouAPreencher && doadoraCriada === null);

  // Depois de gravar, a conta já existe: o "voltar" oferece concluir e enviar os documentos depois.
  useEffect(() => {
    if (doadoraCriada === null) return;
    return navigation.addListener('beforeRemove', (evento) => {
      if (concluindo.current) return;
      evento.preventDefault();
      void confirmar({
        titulo: 'Seu cadastro já foi criado',
        mensagem: ehDoadora
          ? 'Você pode enviar os documentos depois, em "Documentos e exames".'
          : 'Os documentos podem ser anexados depois, no detalhe da doadora.',
        confirmar: 'Enviar depois',
        cancelar: 'Continuar aqui',
      }).then((sair) => sair && finalizar());
    });
  }, [doadoraCriada, navigation]);

  function finalizar() {
    if (doadoraCriada === null) return;
    concluindo.current = true;
    concluir(doadoraCriada);
  }

  // Altera um campo e apaga o erro dele.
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
      // Senha só no autocadastro; no cadastro pela equipe ela cria depois.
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
      // E-mail ou CPF repetido: volta para a etapa desses campos.
      if (e instanceof ErroApi && e.status === 409) setEtapa(0);
      setEnviando(false);
    }
  }

  // Calculado dos erros atuais: ao corrigir um campo, o erro dele some e o aviso se atualiza sozinho.
  const camposComErro = [
    ...Object.entries(erros).filter(([, v]) => v).map(([k]) => k),
    ...Object.values(errosBebes).flatMap((e) => Object.entries(e).filter(([, v]) => v).map(([k]) => 'bebe.' + k)),
  ];
  const aviso = erroEnvio ?? avisoDosCampos(camposComErro);

  return (
    <Tela
      chaveRolagem={etapa}
      avisoRodape={aviso && <Mensagem texto={aviso} />}
      rodape={
        etapa === ETAPA_DOCUMENTOS ? (
          // Sem "Voltar": a ficha já foi gravada.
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
            {/* 1 linha: em tela estreita "Documentos" não cabia e quebrava em "Documento" + "s". */}
            <Text style={[estilos.nomeEtapa, i <= etapa && estilos.nomeEtapaAtiva]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
              {nome}
            </Text>
          </View>
        ))}
      </View>


      {etapa === 0 && (
        <>
          {/* Antes dos campos: a doadora sabe para que servem os dados antes de digitar (LGPD). */}
          <AvisoPrivacidade paraEquipe={!ehDoadora} />
          {google && <Mensagem tipo="info" texto="Você está se cadastrando com a sua conta Google: não precisa criar senha. Para entrar depois, use “Entrar com Google”." />}
          <FormVoce valores={voce} alterar={alterador(setVoce)} erros={erros} identidadeEditavel emailDoGoogle={!!google} />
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
                <Pressable
                  onPress={() => {
                    setBebes((lista) => lista.filter((b) => b.chave !== chave));
                    // Os erros do bebê removido saem junto, senão o aviso do rodapé continuaria citando-os.
                    setErrosBebes(({ [chave]: _removido, ...resto }) => resto);
                  }}
                  accessibilityRole="button"
                >
                  <Text style={estilos.link}>Remover este bebê</Text>
                </Pressable>
              )}
            </View>
          ))}
          <Pressable
            onPress={() => {
              // Fora do setBebes, que pode rodar duas vezes em desenvolvimento.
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
              ehDoadora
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
            texto={ehDoadora ? 'Cadastro enviado! Agora envie fotos dos documentos para a equipe validar sua aptidão.' : 'Cadastro salvo. Anexe os documentos da doadora.'}
          />
          <CaixaEnvio doadoraId={doadoraCriada} tipo="carteira_gestante" titulo="Enviar carteira de gestante" descricao="Foto das páginas com os exames do pré-natal" icone="id-card-outline" />
          <CaixaEnvio doadoraId={doadoraCriada} tipo="exame_laboratorial" titulo="Enviar exames laboratoriais" descricao="HIV, sífilis, hepatites, HTLV" icone="flask-outline" />
          <Text style={estilos.opcional}>
            {ehDoadora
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
  barraAtiva: { backgroundColor: cores.rosaMedio },
  nomeEtapa: { fontFamily: fontes.texto, fontSize: 12, color: cores.tintaSuave, marginTop: 5 },
  nomeEtapaAtiva: { color: cores.tinta, fontFamily: fontes.semiNegrito },
  opcional: { fontFamily: fontes.texto, fontSize: 13, color: cores.tintaSuave, marginBottom: 12, lineHeight: 19 },
  outroBebe: { borderTopWidth: 1, borderTopColor: cores.borda, paddingTop: 12, marginTop: 4 },
  link: { color: cores.rosaForte, fontFamily: fontes.semiNegrito, fontSize: 14, paddingVertical: 10 },
});
