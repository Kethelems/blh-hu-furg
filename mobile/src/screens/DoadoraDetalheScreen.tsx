import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Botao } from '../componentes/Botao';
import { GrupoBotoes } from '../componentes/LayoutWeb';
import { Campo } from '../componentes/Campo';
import { Mensagem } from '../componentes/Mensagem';
import { GrupoLista, ItemLista } from '../componentes/ItemLista';
import { Opcoes } from '../componentes/Opcoes';
import { Selo } from '../componentes/Selo';
import { Carregando, ErroAoCarregar, Tela } from '../componentes/Tela';
import { isoParaDataBr, mascaraCpf, mascaraTelefone, momentoParaDataHoraBr as dataHoraBr } from '../formularios/conversores';
import { Secao } from '../formularios/Formularios';
import { mensagemDeErro, useCarregar } from '../hooks';
import { PropsTela } from '../navegacao';
import { htmlDoCertificado } from '../certificadoPdf';
import { imprimirOuCompartilhar } from '../pdf';
import { arquivarDoadora, buscarCertificado, buscarDoadora, gerarCodigoAcesso, liberarColeta, reativarDoadora } from '../services/doadoras';
import { definirAptidao, listarDocumentos } from '../services/documentos';
import { cores, raio } from '../theme';
import { StatusAptidao, TEXTO_APTIDAO, TEXTO_CADASTRO } from '../tipos';
import { fontes } from '../tipografia';
import { avisar, confirmar } from '../dialogos';

const COR_APTIDAO = { apta: 'verde', pendente: 'ambar', nao_apta: 'vermelho' } as const;

const OPCOES_APTIDAO = [
  { valor: 'apta', rotulo: 'Apta' },
  { valor: 'pendente', rotulo: 'Em análise' },
  { valor: 'nao_apta', rotulo: 'Não apta' },
] as const;

/** Cadastro da doadora para a equipe (UC09 e UC15): dados, documentos, aptidão, coletas e inativação. */
export function DoadoraDetalheScreen({ navigation, route }: PropsTela<'DoadoraDetalhe'>) {
  const { doadoraId } = route.params;
  const { dados, erro, carregando, recarregar } = useCarregar(() => Promise.all([buscarDoadora(doadoraId), listarDocumentos(doadoraId)]));

  const [aptidao, setAptidao] = useState<StatusAptidao | null>(null);
  const [matricula, setMatricula] = useState('');
  const [motivo, setMotivo] = useState('');
  const [errosAptidao, setErrosAptidao] = useState<{ matricula?: string; motivo?: string; aptidao?: string }>({});
  const [salvandoAptidao, setSalvandoAptidao] = useState(false);
  const [acaoEmCurso, setAcaoEmCurso] = useState(false);
  const [aviso, setAviso] = useState<{ texto: string; tipo: 'sucesso' | 'erro' } | null>(null);
  // Código de acesso recém-gerado: só aparece aqui, uma vez (a API guarda apenas o hash).
  const [codigoGerado, setCodigoGerado] = useState<{ codigo: string; validoAte: string } | null>(null);
  const [emitindo, setEmitindo] = useState(false);

  if (carregando && !dados) return <Carregando />;
  if (erro && !dados) return <ErroAoCarregar mensagem={erro} aoTentarDeNovo={recarregar} />;
  if (!dados) return null;

  const [doadora, documentos] = dados;
  const pendentes = documentos.filter((d) => d.statusAnalise === 'pendente').length;
  const primeiraAprovacao = doadora.matricula === null;
  const inativa = doadora.statusCadastro === 'arquivado';
  // Kit e coleta: apta, ou pendente liberada com exames a atualizar (decisão da autora em 2026-11-19).
  const liberadaComExames = doadora.statusAptidao === 'pendente' && doadora.coletaComExamesAAtualizar;
  const podeTerVisita = !inativa && (doadora.statusAptidao === 'apta' || liberadaComExames);

  async function confirmarAptidao() {
    const erros: typeof errosAptidao = {};
    if (!aptidao) erros.aptidao = 'Escolha a aptidão.';
    if (aptidao === 'apta' && primeiraAprovacao && !matricula.trim()) erros.matricula = 'Informe a matrícula para aprovar o cadastro.';
    if (aptidao === 'nao_apta' && !motivo.trim()) erros.motivo = 'Explique o motivo: ele é enviado à doadora como mensagem.';
    setErrosAptidao(erros);
    if (Object.keys(erros).length > 0 || !aptidao) return;

    setAviso(null);
    setSalvandoAptidao(true);
    try {
      await definirAptidao(doadoraId, {
        statusAptidao: aptidao,
        ...(aptidao === 'apta' && primeiraAprovacao ? { matricula: matricula.trim() } : {}),
        ...(aptidao !== 'apta' && motivo.trim() ? { motivo: motivo.trim() } : {}),
      });
      setAviso({
        tipo: 'sucesso',
        texto:
          aptidao === 'apta'
            ? 'Doadora aprovada. Os exames valem por 6 meses.'
            : aptidao === 'nao_apta'
              ? 'Marcada como não apta. O motivo foi enviado à doadora como mensagem.'
              : 'Aptidão voltou para "em análise".',
      });
      setAptidao(null);
      setMatricula('');
      setMotivo('');
      await recarregar();
    } catch (e) {
      setAviso({ tipo: 'erro', texto: mensagemDeErro(e) });
    } finally {
      setSalvandoAptidao(false);
    }
  }

  async function confirmarInativar() {
    const ok = await confirmar({
      titulo: 'Inativar cadastro',
      mensagem: `${doadora.nome} deixa de aparecer como doadora ativa e perde o acesso ao app. Nada é excluído: matrícula, ficha e histórico ficam guardados e o cadastro pode ser reativado depois.`,
      confirmar: 'Inativar',
      destrutivo: true,
    });
    if (!ok) return;
    const inativou = await executar(() => arquivarDoadora(doadoraId), 'Cadastro inativado. A matrícula e o histórico foram preservados.');
    // Ao sair, a doadora recebe o certificado (decisão da autora em 2026-11-19): já abre para imprimir.
    if (inativou) await emitirCertificado(true);
  }

  async function alterarLiberacao(liberada: boolean) {
    if (liberada) {
      const ok = await confirmar({
        titulo: 'Liberar coleta com exames a atualizar',
        mensagem: 'A equipe poderá entregar o kit e buscar o leite. O leite fica guardado e só pode ser aproveitado depois que a doadora enviar os exames atualizados e for considerada apta.',
        confirmar: 'Liberar',
      });
      if (!ok) return;
    }
    await executar(
      () => liberarColeta(doadoraId, liberada),
      liberada ? 'Coleta liberada. O leite espera os exames para ser aproveitado.' : 'Liberação retirada. Kit e coleta voltam a depender da aptidão.',
    );
  }

  /** Código de acesso (decisão da autora em 2026-11-24): primeiro acesso ou senha esquecida. */
  async function confirmarGerarCodigo() {
    const ok = await confirmar({
      titulo: 'Gerar código de acesso',
      mensagem: 'Confirme antes quem está pedindo (por exemplo, pela conversa no WhatsApp). A doadora usa o código em "Criar senha", com o CPF, em até 24 horas. Um código novo substitui o anterior, e a senha atual continua valendo até ela criar a nova.',
      confirmar: 'Gerar código',
    });
    if (!ok) return;
    setAviso(null);
    setAcaoEmCurso(true);
    try {
      setCodigoGerado(await gerarCodigoAcesso(doadoraId));
      recarregar();
    } catch (e) {
      setAviso({ texto: mensagemDeErro(e), tipo: 'erro' });
    } finally {
      setAcaoEmCurso(false);
    }
  }

  async function confirmarReativar() {
    const ok = await confirmar({
      titulo: 'Reativar cadastro',
      mensagem: 'O cadastro volta a ficar ativo com a mesma matrícula. A aptidão volta para "em análise": a doadora precisa enviar exames atualizados para uma nova validação.',
      confirmar: 'Reativar',
    });
    if (ok) await executar(() => reativarDoadora(doadoraId), 'Cadastro reativado. Aguarde os exames atualizados para validar a aptidão.');
  }

  /** Devolve true se deu certo. */
  async function executar(acao: () => Promise<unknown>, sucesso: string): Promise<boolean> {
    setAviso(null);
    setAcaoEmCurso(true);
    try {
      await acao();
      setAviso({ tipo: 'sucesso', texto: sucesso });
      await recarregar();
      return true;
    } catch (e) {
      setAviso({ tipo: 'erro', texto: mensagemDeErro(e) });
      return false;
    } finally {
      setAcaoEmCurso(false);
    }
  }


  /** UC21: o certificado mostra o volume doado, então só faz sentido depois da primeira coleta. */
  async function emitirCertificado(aoInativar = false) {
    if (emitindo) return;
    setEmitindo(true);
    try {
      const dados = await buscarCertificado(doadoraId);
      if (dados.doacoes === 0) {
        // Ao inativar quem nunca doou leite, não há certificado: não precisa avisar.
        if (aoInativar) return;
        avisar('Sem doações registradas', 'Esta doadora ainda não tem coletas de leite registradas. O certificado mostra o volume doado, então pode ser emitido depois da primeira coleta.');
        return;
      }
      await imprimirOuCompartilhar(htmlDoCertificado(dados), `Certificado de ${dados.nome}`);
    } catch (e) {
      // Em janela: o item fica no fim da tela, e uma mensagem no topo passaria despercebida.
      avisar('Não foi possível gerar o certificado', mensagemDeErro(e));
    } finally {
      setEmitindo(false);
    }
  }
  return (
    <Tela>
      <Text style={estilos.nome}>{doadora.nome}</Text>
      <View style={estilos.selos}>
        {/* Os dois status aparecem separados. */}
        <Selo texto={`Cadastro: ${TEXTO_CADASTRO[doadora.statusCadastro]}`} cor={inativa ? 'cinza' : 'verde'} />
        <Selo texto={TEXTO_APTIDAO[doadora.statusAptidao]} cor={COR_APTIDAO[doadora.statusAptidao]} />
      </View>
      {aviso && <Mensagem tipo={aviso.tipo} texto={aviso.texto} />}

      <View style={estilos.cartao}>
        <Linha rotulo="Matrícula" valor={doadora.matricula ?? 'Ainda não aprovada'} />
        <Linha rotulo="Exames válidos até" valor={doadora.dataValidadeExames ? isoParaDataBr(doadora.dataValidadeExames) : '—'} />
        <Linha rotulo="CPF" valor={mascaraCpf(doadora.cpf)} />
        <Linha rotulo="Nascimento" valor={isoParaDataBr(doadora.dataNascimento)} />
        <Linha rotulo="Telefone" valor={doadora.telefone ? mascaraTelefone(doadora.telefone) : 'Não informado'} />
        <Linha rotulo="E-mail" valor={doadora.email} />
        <Linha rotulo="Endereço" valor={[doadora.endereco, doadora.bairro, doadora.cidade].filter(Boolean).join(' — ') || 'Não informado'} />
        <Linha rotulo="Distância até o HU-FURG" valor={doadora.distanciaKmBlh !== null ? `${String(doadora.distanciaKmBlh).replace('.', ',')} km` : 'Não calculada'} />
      </View>

      <Secao titulo="Documentos" />
      <Text style={estilos.texto}>
        {documentos.length === 0
          ? 'Nenhum documento enviado.'
          : `${documentos.length} ${documentos.length === 1 ? 'enviado' : 'enviados'}${pendentes ? ` · ${pendentes} aguardando análise` : ' · todos analisados'}`}
      </Text>
      <Botao titulo="Ver e analisar documentos" variante="secundario" aoPressionar={() => navigation.navigate('Documentos', { doadoraId })} />

      <Secao titulo="Definir aptidão" />
      <Opcoes<StatusAptidao>
        rotulo="Aptidão"
        opcoes={OPCOES_APTIDAO}
        valor={aptidao}
        aoMudar={(v) => {
          setAptidao(v);
          setErrosAptidao({});
        }}
        erro={errosAptidao.aptidao}
      />
      {aptidao === 'apta' && (
        <>
          {pendentes > 0 && <Mensagem tipo="aviso" texto={`Atenção: ${pendentes} documento(s) ainda aguardando análise.`} />}
          {primeiraAprovacao ? (
            <Campo
              rotulo="Matrícula"
              obrigatorio
              value={matricula}
              onChangeText={(t) => {
                setMatricula(t);
                // Como nos outros formulários: ao corrigir o campo, o erro dele some.
                setErrosAptidao((e) => ({ ...e, matricula: undefined }));
              }}
              erro={errosAptidao.matricula}
              autoCapitalize="characters"
              dica="Primeira aprovação: informe a matrícula que o BLH atribuiu a ela."
            />
          ) : (
            <Text style={estilos.texto}>A matrícula {doadora.matricula} é mantida.</Text>
          )}
          <Text style={estilos.dica}>Ao marcar "Apta", os exames ficam válidos por 6 meses.</Text>
        </>
      )}
      {(aptidao === 'nao_apta' || aptidao === 'pendente') && (
        <Campo
          rotulo={aptidao === 'nao_apta' ? 'Motivo (enviado à doadora por mensagem)' : 'Mensagem para a doadora (opcional)'}
          obrigatorio={aptidao === 'nao_apta'}
          value={motivo}
          onChangeText={(t) => {
            setMotivo(t);
            setErrosAptidao((e) => ({ ...e, motivo: undefined }));
          }}
          erro={errosAptidao.motivo}
          multiline
          style={estilos.motivo}
          placeholder="Ex.: a foto do exame de HTLV ficou cortada. Envie uma nova, por favor."
        />
      )}
      <Botao titulo="Confirmar aptidão" aoPressionar={confirmarAptidao} carregando={salvandoAptidao} desabilitado={!aptidao} />

      <Secao titulo="Coletas" />
      {liberadaComExames && !inativa && (
        <Mensagem tipo="aviso" texto="Coleta liberada com exames a atualizar. O leite só pode ser aproveitado depois que a doadora for considerada apta." />
      )}
      {/* Visita para doadora ativa e apta, ou pendente liberada com exames a atualizar. */}
      {podeTerVisita ? (
        <GrupoBotoes>
          <Botao titulo="Agendar visita (kit ou coleta)" aoPressionar={() => navigation.navigate('NovaVisita', { doadoraId })} />
          <Botao titulo="Ver coletas desta doadora" variante="secundario" aoPressionar={() => navigation.navigate('Coletas', { doadoraId })} />
        </GrupoBotoes>
      ) : (
        <>
          <Text style={estilos.texto}>
            {inativa
              ? 'Cadastro inativo: reative para agendar visitas.'
              : doadora.statusAptidao === 'pendente'
                ? 'Visitas são agendadas depois que a doadora é considerada apta. Se os exames só precisam ser atualizados (por exemplo, exames da gestação vencidos), a coleta pode ser liberada antes.'
                : 'Visitas são agendadas depois que a doadora é considerada apta.'}
          </Text>
          <GrupoBotoes>
            {!inativa && doadora.statusAptidao === 'pendente' && (
              <Botao titulo="Liberar coleta com exames a atualizar" aoPressionar={() => alterarLiberacao(true)} carregando={acaoEmCurso} />
            )}
            <Botao titulo="Ver coletas desta doadora" variante="secundario" aoPressionar={() => navigation.navigate('Coletas', { doadoraId })} />
          </GrupoBotoes>
        </>
      )}
      {liberadaComExames && !inativa && (
        <Botao titulo="Retirar liberação" variante="secundario" aoPressionar={() => alterarLiberacao(false)} carregando={acaoEmCurso} />
      )}

      <Secao titulo="Acesso ao app" />
      {doadora.contaGoogle ? (
        <Text style={estilos.texto}>Esta doadora entra com a conta Google, sem senha.</Text>
      ) : codigoGerado ? (
        <Mensagem
          tipo="sucesso"
          texto={`Código de acesso: ${codigoGerado.codigo.slice(0, 3)} ${codigoGerado.codigo.slice(3)}. Passe à doadora: ela usa em "Criar senha", com o CPF, até ${dataHoraBr(codigoGerado.validoAte)}. O código não aparece de novo.`}
        />
      ) : (
        <>
          <Text style={estilos.texto}>
            {doadora.codigoAcessoValidoAte
              ? `Há um código de acesso válido até ${dataHoraBr(doadora.codigoAcessoValidoAte)}. Se a doadora perdeu o código, gere outro.`
              : 'Para o primeiro acesso de quem foi cadastrada aqui, ou se a doadora esqueceu a senha, gere um código de acesso.'}
          </Text>
          {!inativa && <Botao titulo="Gerar código de acesso" variante="secundario" aoPressionar={confirmarGerarCodigo} carregando={acaoEmCurso} />}
        </>
      )}

      <Secao titulo="Ficha da doadora" />
      <GrupoLista>
        <ItemLista icone="chatbubbles-outline" titulo="Mensagens" descricao="Conversa com a doadora" aoPressionar={() => navigation.navigate('Conversa', { doadoraId, nome: doadora.nome })} />
        <ItemLista icone="create-outline" titulo="Dados pessoais e endereço" descricao="Contato, documentos, endereço e moradia" aoPressionar={() => navigation.navigate('EditarDados', { doadoraId })} />
        <ItemLista icone="heart-outline" titulo="Dados de saúde" descricao="História obstétrica, hábitos e exames do pré-natal" aoPressionar={() => navigation.navigate('Saude', { doadoraId })} />
        <ItemLista icone="happy-outline" titulo="Bebês" descricao="Ficha de lactente" aoPressionar={() => navigation.navigate('Bebes', { doadoraId })} />
        <ItemLista
          icone="ribbon-outline"
          titulo="Certificado de doadora"
          descricao={emitindo ? 'Gerando…' : 'Para imprimir e assinar (volume total doado)'}
          aoPressionar={emitindo ? undefined : () => emitirCertificado()}
          ultimo
        />
      </GrupoLista>

      <Secao titulo="Situação do cadastro" />
      {inativa ? (
        <Botao titulo="Reativar cadastro" aoPressionar={confirmarReativar} carregando={acaoEmCurso} />
      ) : (
        <Botao titulo="Inativar cadastro" variante="perigo" aoPressionar={confirmarInativar} carregando={acaoEmCurso} />
      )}
    </Tela>
  );
}

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <View style={estilos.linha}>
      <Text style={estilos.rotulo}>{rotulo}</Text>
      <Text style={estilos.valor}>{valor}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  nome: { fontSize: 23, fontFamily: fontes.titulo, color: cores.tinta },
  selos: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8, marginBottom: 8 },
  cartao: { backgroundColor: cores.branco, borderRadius: raio.medio, borderWidth: 1, borderColor: cores.borda, padding: 16, marginVertical: 8 },
  linha: { paddingVertical: 5 },
  rotulo: { fontFamily: fontes.texto, fontSize: 12, color: cores.tintaSuave },
  valor: { fontFamily: fontes.texto, fontSize: 15, color: cores.tinta, marginTop: 1 },
  texto: { fontFamily: fontes.texto, fontSize: 14, color: cores.tinta, marginBottom: 10, lineHeight: 20 },
  dica: { fontFamily: fontes.texto, fontSize: 13, color: cores.tintaSuave, marginBottom: 12 },
  motivo: { minHeight: 90, paddingTop: 12, textAlignVertical: 'top' },
});
