import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Botao } from '../componentes/Botao';
import { Campo } from '../componentes/Campo';
import { Mensagem } from '../componentes/Mensagem';
import { Opcoes } from '../componentes/Opcoes';
import { Carregando, ErroAoCarregar, Tela } from '../componentes/Tela';
import { isoParaDataBr, mascaraCpf, mascaraTelefone } from '../formularios/conversores';
import { Secao } from '../formularios/Formularios';
import { mensagemDeErro, useCarregar } from '../hooks';
import { PropsTela } from '../navegacao';
import { arquivarDoadora, buscarDoadora, reativarDoadora } from '../services/doadoras';
import { definirAptidao, listarDocumentos } from '../services/documentos';
import { cores, raio } from '../theme';
import { StatusAptidao, TEXTO_APTIDAO, TEXTO_CADASTRO } from '../tipos';
import { fontes } from '../tipografia';

const OPCOES_APTIDAO = [
  { valor: 'apta', rotulo: 'Apta' },
  { valor: 'pendente', rotulo: 'Em análise' },
  { valor: 'nao_apta', rotulo: 'Não apta' },
] as const;

/**
 * Detalhe da doadora para a EQUIPE (UC09 + UC15): dados, documentos, definição de aptidão,
 * edição da ficha e inativar/reativar. A tela só existe na navegação da equipe, e cada ação
 * é conferida de novo pela API (@Roles('equipe')).
 */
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

  if (carregando && !dados) return <Carregando />;
  if (erro && !dados) return <ErroAoCarregar mensagem={erro} aoTentarDeNovo={recarregar} />;
  if (!dados) return null;

  const [doadora, documentos] = dados;
  const pendentes = documentos.filter((d) => d.statusAnalise === 'pendente').length;
  const primeiraAprovacao = doadora.matricula === null;
  const inativa = doadora.statusCadastro === 'arquivado';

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

  function confirmarInativar() {
    Alert.alert(
      'Inativar cadastro',
      `${doadora.nome} deixa de aparecer como doadora ativa e perde o acesso ao app. Nada é excluído: matrícula, ficha e histórico ficam guardados e o cadastro pode ser reativado depois.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Inativar', style: 'destructive', onPress: () => executar(() => arquivarDoadora(doadoraId), 'Cadastro inativado. A matrícula e o histórico foram preservados.') },
      ],
    );
  }

  function confirmarReativar() {
    Alert.alert(
      'Reativar cadastro',
      'O cadastro volta a ficar ativo com a mesma matrícula. A aptidão volta para "em análise": a doadora precisa enviar exames atualizados para uma nova validação.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Reativar', onPress: () => executar(() => reativarDoadora(doadoraId), 'Cadastro reativado. Aguarde os exames atualizados para validar a aptidão.') },
      ],
    );
  }

  async function executar(acao: () => Promise<unknown>, sucesso: string) {
    setAviso(null);
    setAcaoEmCurso(true);
    try {
      await acao();
      setAviso({ tipo: 'sucesso', texto: sucesso });
      await recarregar();
    } catch (e) {
      setAviso({ tipo: 'erro', texto: mensagemDeErro(e) });
    } finally {
      setAcaoEmCurso(false);
    }
  }

  return (
    <Tela>
      <Text style={estilos.nome}>{doadora.nome}</Text>
      <View style={estilos.selos}>
        <Text style={[estilos.selo, inativa ? estilos.seloInativo : estilos.seloAtivo]}>Cadastro: {TEXTO_CADASTRO[doadora.statusCadastro]}</Text>
        <Text style={[estilos.selo, estilos[`selo_${doadora.statusAptidao}`]]}>{TEXTO_APTIDAO[doadora.statusAptidao]}</Text>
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

      <Secao titulo="Definir aptidão (UC09)" />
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
          {pendentes > 0 && <Mensagem tipo="info" texto={`Atenção: ${pendentes} documento(s) ainda aguardando análise.`} />}
          {primeiraAprovacao ? (
            <Campo
              rotulo="Matrícula"
              obrigatorio
              value={matricula}
              onChangeText={setMatricula}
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
          onChangeText={setMotivo}
          erro={errosAptidao.motivo}
          multiline
          style={estilos.motivo}
          placeholder="Ex.: a foto do exame de HTLV ficou cortada. Envie uma nova, por favor."
        />
      )}
      <Botao titulo="Confirmar aptidão" aoPressionar={confirmarAptidao} carregando={salvandoAptidao} desabilitado={!aptidao} />

      <Secao titulo="Ficha da doadora" />
      <Atalho titulo="Dados pessoais e endereço" aoPressionar={() => navigation.navigate('EditarDados', { doadoraId })} />
      <Atalho titulo="Dados de saúde" aoPressionar={() => navigation.navigate('Saude', { doadoraId })} />
      <Atalho titulo="Bebês" aoPressionar={() => navigation.navigate('Bebes', { doadoraId })} />

      <Secao titulo="Cadastro (UC15)" />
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

function Atalho({ titulo, aoPressionar }: { titulo: string; aoPressionar: () => void }) {
  return (
    <Pressable onPress={aoPressionar} style={({ pressed }) => [estilos.atalho, pressed && { opacity: 0.7 }]} accessibilityRole="button">
      <Text style={estilos.atalhoTitulo}>{titulo}</Text>
      <Text style={estilos.seta}>›</Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  nome: { fontSize: 23, fontFamily: fontes.titulo, color: cores.tinta },
  selos: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8, marginBottom: 8 },
  selo: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, fontSize: 12, fontFamily: fontes.semiNegrito, color: cores.tinta, overflow: 'hidden' },
  seloAtivo: { backgroundColor: '#dcefe1' },
  seloInativo: { backgroundColor: cores.cremeEscuro },
  selo_apta: { backgroundColor: '#dcefe1' },
  selo_pendente: { backgroundColor: '#ece7f5' },
  selo_nao_apta: { backgroundColor: cores.erroFundo },
  cartao: { backgroundColor: cores.branco, borderRadius: raio.medio, borderWidth: 1, borderColor: cores.borda, padding: 16, marginVertical: 8 },
  linha: { paddingVertical: 5 },
  rotulo: { fontFamily: fontes.texto, fontSize: 12, color: cores.tintaSuave },
  valor: { fontFamily: fontes.texto, fontSize: 15, color: cores.tinta, marginTop: 1 },
  texto: { fontFamily: fontes.texto, fontSize: 14, color: cores.tinta, marginBottom: 10, lineHeight: 20 },
  dica: { fontFamily: fontes.texto, fontSize: 13, color: cores.tintaSuave, marginBottom: 12 },
  motivo: { minHeight: 90, paddingTop: 12, textAlignVertical: 'top' },
  atalho: { flexDirection: 'row', alignItems: 'center', backgroundColor: cores.branco, borderRadius: raio.pequeno, borderWidth: 1, borderColor: cores.borda, padding: 16, marginBottom: 10 },
  atalhoTitulo: { flex: 1, fontSize: 15, fontFamily: fontes.semiNegrito, color: cores.tinta },
  seta: { fontFamily: fontes.texto, fontSize: 24, color: cores.tintaSuave },
});
