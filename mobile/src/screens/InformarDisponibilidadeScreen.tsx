import { useEffect, useState } from 'react';
import { Botao } from '../componentes/Botao';
import { Campo } from '../componentes/Campo';
import { CartaoHorario, Contador, horarioDaRota } from '../componentes/Coletas';
import { Mensagem } from '../componentes/Mensagem';
import { Opcoes } from '../componentes/Opcoes';
import { Tela } from '../componentes/Tela';
import { avisar } from '../dialogos';
import { textoOuNulo } from '../formularios/conversores';
import { mensagemDeErro, useCarregar } from '../hooks';
import { PropsTela } from '../navegacao';
import { buscarMinhaRota, informarDisponibilidade } from '../services/coletas';
import { LocalColeta, POSTOS, Posto } from '../tipos';

const LOCAIS = [
  { valor: 'domiciliar', rotulo: 'Em casa' },
  { valor: 'posto', rotulo: 'No posto' },
] as const;

/**
 * "Tenho leite disponível" (UC04), como a tela "Informar disponibilidade" do protótipo.
 * A doadora diz onde entrega e quantos frascos tem; a DATA é a equipe que marca, seguindo a rota
 * do bairro (RN01). Por isso aqui não se escolhe dia: os textos só explicam como a rota funciona.
 */
export function InformarDisponibilidadeScreen({ navigation }: PropsTela<'InformarDisponibilidade'>) {
  const [local, setLocal] = useState<LocalColeta>('domiciliar');
  const [posto, setPosto] = useState<Posto | null>(null);
  const [frascos, setFrascos] = useState(2);
  const [observacoes, setObservacoes] = useState('');
  const [erroPosto, setErroPosto] = useState<string | undefined>();
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  // Rota dela pelo bairro do cadastro (RN01 calculada pelo backend): o app só mostra.
  const { dados: minhaRota, erro: erroRota } = useCarregar(buscarMinhaRota);
  // Se ela não pode receber em casa (fora de Rio Grande ou sem bairro), a tela já começa no posto.
  useEffect(() => {
    if (minhaRota && !minhaRota.domiciliar) setLocal('posto');
  }, [minhaRota]);

  const postoEscolhido = POSTOS.find((p) => p.valor === posto);

  async function confirmar() {
    if (enviando) return;
    if (local === 'posto' && !posto) {
      setErroPosto('Escolha o posto onde você vai entregar o leite.');
      return;
    }
    setErro(null);
    setEnviando(true);
    try {
      await informarDisponibilidade({ localColeta: local, postoSelecionado: local === 'posto' ? posto : null, quantidadeFrascos: frascos, observacoes: textoOuNulo(observacoes) });
      avisar('Pronto!', 'A equipe do BLH vai agendar a coleta e avisar você pelo aplicativo.');
      navigation.goBack();
    } catch (e) {
      setErro(mensagemDeErro(e));
      setEnviando(false);
    }
  }

  return (
    <Tela rodape={<Botao titulo="Confirmar disponibilidade" aoPressionar={confirmar} carregando={enviando} />}>
      {erro && <Mensagem texto={erro} />}

      <Opcoes<LocalColeta> rotulo="Como você vai entregar?" opcoes={LOCAIS} valor={local} aoMudar={(v) => v && setLocal(v)} obrigatorio />

      {local === 'domiciliar' ? (
        minhaRota?.domiciliar ? (
          <CartaoHorario
            titulo="Quando a equipe passa"
            {...horarioDaRota(minhaRota.domiciliar)}
            detalhe={minhaRota.bairro ? `Rota do bairro ${minhaRota.bairro}` : null}
            observacao="Você não escolhe o horário exato: a equipe organiza a rota do dia."
          />
        ) : minhaRota?.motivo ? (
          <Mensagem tipo="aviso" texto={minhaRota.motivo} />
        ) : erroRota ? (
          // Sem a rota dela (falha de rede): o texto geral, para nunca ficar sem a informação.
          <Mensagem
            tipo="info"
            texto="A equipe passa na sua casa conforme a rota do seu bairro: em Rio Grande, segundas e quartas, entre 13h30 e 17h; na Quinta e no Povo Novo, sextas, saída às 9h."
          />
        ) : null
      ) : (
        <>
          <Opcoes<Posto>
            rotulo="Posto de entrega"
            opcoes={POSTOS}
            valor={posto}
            aoMudar={(v) => {
              setPosto(v);
              setErroPosto(undefined);
            }}
            erro={erroPosto}
            obrigatorio
          />
          {postoEscolhido && (
            <CartaoHorario titulo="Quando entregar" dias={postoEscolhido.dias} horario={postoEscolhido.horario} detalhe={postoEscolhido.endereco} observacao={postoEscolhido.observacao} />
          )}
        </>
      )}

      <Contador rotulo="Frascos a doar" dica="A equipe confere o volume exato na coleta" valor={frascos} minimo={1} maximo={12} aoMudar={setFrascos} />

      <Campo rotulo="Observações (opcional)" value={observacoes} onChangeText={setObservacoes} placeholder="Ex.: prefiro que liguem antes de chegar" multiline maxLength={500} />

      <Mensagem tipo="info" texto="Mantenha os frascos congelados e etiquetados com a data e o horário da ordenha até a entrega." />
    </Tela>
  );
}
