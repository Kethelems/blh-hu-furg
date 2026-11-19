import { StyleSheet, Text } from 'react-native';
import { Campo } from '../componentes/Campo';
import { EscolhaBairro } from '../componentes/EscolhaBairro';
import { LadoALado } from '../componentes/LadoALado';
import { Mensagem } from '../componentes/Mensagem';
import { Opcoes, SimNao } from '../componentes/Opcoes';
import { cores } from '../theme';
import {
  CIDADES,
  CORES_RACA,
  ESCOLARIDADES,
  ESTADOS_CIVIS,
  MOTIVOS_BUSCA,
  RENDAS_FAMILIARES,
  RESULTADOS_EXAME,
  SEXOS,
  TIPOS_PARTO,
} from '../tipos';
import { mascaraCep, mascaraCpf, mascaraData, mascaraTelefone } from './conversores';
import { EstadoBebe, EstadoMoradia, EstadoSaude, EstadoVoce, PropsFormulario } from './ficha';
import { fontes } from '../tipografia';

/** Formulários de cada etapa da ficha, usados no cadastro e na edição. A validação fica em ficha.ts. */

export function Secao({ titulo }: { titulo: string }) {
  return <Text style={estilos.secao}>{titulo}</Text>;
}

// ---------------------------------------------------------------------------

interface PropsVoce extends PropsFormulario<EstadoVoce> {
  /** CPF e nascimento: depois do cadastro, só a equipe altera. */
  identidadeEditavel: boolean;
  /** Cadastro com Google: o e-mail é o da conta Google e não pode ser trocado. */
  emailDoGoogle?: boolean;
}

export function FormVoce({ valores: v, alterar, erros, identidadeEditavel, emailDoGoogle }: PropsVoce) {
  return (
    <>
      <Secao titulo="Identificação" />
      <Campo rotulo="Nome completo" obrigatorio value={v.nome} onChangeText={(t) => alterar('nome', t)} erro={erros.nome} autoComplete="name" placeholder="Maria Eduarda Lima" />
      <Campo rotulo="E-mail" obrigatorio value={v.email} onChangeText={(t) => alterar('email', t)} erro={erros.email} keyboardType="email-address" autoCapitalize="none" autoComplete="email" placeholder="maria@email.com" editable={!emailDoGoogle} dica={emailDoGoogle ? 'E-mail da sua conta Google.' : undefined} />
      <LadoALado>
      <Campo
        rotulo="CPF"
        obrigatorio
        value={v.cpf}
        onChangeText={(t) => alterar('cpf', mascaraCpf(t))}
        erro={erros.cpf}
        keyboardType="number-pad"
        placeholder="000.000.000-00"
        editable={identidadeEditavel}
        dica={identidadeEditavel ? undefined : 'Para corrigir o CPF, fale com a equipe do BLH.'}
      />
      <Campo
        rotulo="Data de nascimento"
        obrigatorio
        value={v.dataNascimento}
        onChangeText={(t) => alterar('dataNascimento', mascaraData(t))}
        erro={erros.dataNascimento}
        keyboardType="number-pad"
        placeholder="dd/mm/aaaa"
        editable={identidadeEditavel}
      />
      </LadoALado>
      <Campo rotulo="Telefone" value={v.telefone} onChangeText={(t) => alterar('telefone', mascaraTelefone(t))} erro={erros.telefone} keyboardType="phone-pad" placeholder="(53) 90000-0000" />
      <Campo rotulo="Nome da mãe (filiação)" value={v.nomeMae} onChangeText={(t) => alterar('nomeMae', t)} />
      <Campo rotulo="Prontuário" value={v.prontuario} onChangeText={(t) => alterar('prontuario', t)} placeholder="ex: 000123" />
      <Campo rotulo="Cartão SUS (CNS)" value={v.cns} onChangeText={(t) => alterar('cns', t)} erro={erros.cns} keyboardType="number-pad" placeholder="15 dígitos" />
      <Opcoes rotulo="Cor/raça" opcoes={CORES_RACA} valor={v.corRaca} aoMudar={(x) => alterar('corRaca', x)} />
      <Opcoes rotulo="Estado civil" opcoes={ESTADOS_CIVIS} valor={v.estadoCivil} aoMudar={(x) => alterar('estadoCivil', x)} />
      <Opcoes rotulo="Escolaridade" opcoes={ESCOLARIDADES} valor={v.escolaridade} aoMudar={(x) => alterar('escolaridade', x)} />
      <LadoALado>
        <Campo rotulo="Profissão" value={v.profissao} onChangeText={(t) => alterar('profissao', t)} />
        <Campo rotulo="Naturalidade" value={v.naturalidade} onChangeText={(t) => alterar('naturalidade', t)} placeholder="Cidade/UF" />
      </LadoALado>
      <SimNao rotulo="Já doou no BLH/HU antes?" valor={v.jaDoouAntes} aoMudar={(x) => alterar('jaDoouAntes', x)} />
      {v.jaDoouAntes && (
        <Campo rotulo="Em qual data?" value={v.dataDoacaoAnterior} onChangeText={(t) => alterar('dataDoacaoAnterior', mascaraData(t))} erro={erros.dataDoacaoAnterior} keyboardType="number-pad" placeholder="dd/mm/aaaa" />
      )}
    </>
  );
}

// ---------------------------------------------------------------------------

// Só Rio Grande tem coleta em casa por rota de bairro; Pelotas e São José do Norte entregam no posto.
const CIDADE_COM_LISTA = 'Rio Grande/RS';

export function FormMoradia({ valores: m, alterar, erros }: PropsFormulario<EstadoMoradia>) {
  return (
    <>
      <Secao titulo="Endereço para coleta domiciliar" />
      <Campo rotulo="CEP" value={m.cep} onChangeText={(t) => alterar('cep', mascaraCep(t))} erro={erros.cep} keyboardType="number-pad" placeholder="96200-000" />
      <Campo rotulo="Endereço" value={m.endereco} onChangeText={(t) => alterar('endereco', t)} placeholder="Rua General Osório, 320" autoComplete="street-address" />
      {/* A cidade vem antes do bairro: em Rio Grande o bairro é escolhido numa lista (RN01). */}
      <Opcoes rotulo="Cidade" opcoes={CIDADES} valor={m.cidade} aoMudar={(x) => alterar('cidade', x)} />
      <LadoALado>
        {m.cidade === CIDADE_COM_LISTA ? (
          <EscolhaBairro valor={m.bairro} aoMudar={(t) => alterar('bairro', t)} />
        ) : (
          <Campo rotulo="Bairro" value={m.bairro} onChangeText={(t) => alterar('bairro', t)} placeholder="Centro" />
        )}
        <Campo rotulo="Complemento" value={m.complemento} onChangeText={(t) => alterar('complemento', t)} placeholder="Apto 402" />
      </LadoALado>
      <Campo rotulo="Ponto de referência" value={m.pontoReferencia} onChangeText={(t) => alterar('pontoReferencia', t)} placeholder="Ex: perto do mercado X" />
      <Mensagem tipo="info" texto="A distância até o HU-FURG é calculada automaticamente a partir deste endereço quando você salvar (não precisa preencher)." />

      <Secao titulo="Condições de moradia" />
      <SimNao rotulo="Água encanada" obrigatorio valor={m.aguaEncanada} aoMudar={(x) => alterar('aguaEncanada', x)} erro={erros.aguaEncanada} />
      <SimNao rotulo="Rede de esgoto (ou poço/fossa)" obrigatorio valor={m.redeEsgoto} aoMudar={(x) => alterar('redeEsgoto', x)} erro={erros.redeEsgoto} />
      <SimNao rotulo="Refrigerador/freezer em casa" obrigatorio valor={m.possuiFreezer} aoMudar={(x) => alterar('possuiFreezer', x)} erro={erros.possuiFreezer} />
      <SimNao rotulo="Energia elétrica" obrigatorio valor={m.energiaEletrica} aoMudar={(x) => alterar('energiaEletrica', x)} erro={erros.energiaEletrica} />
      <Opcoes rotulo="Renda familiar" opcoes={RENDAS_FAMILIARES} valor={m.rendaFamiliar} aoMudar={(x) => alterar('rendaFamiliar', x)} />
      <Mensagem tipo="info" texto="A coleta em casa segue a rota do seu bairro: os dias aparecem quando a coleta for agendada. Você também pode entregar o leite no BLH." />
    </>
  );
}

// ---------------------------------------------------------------------------

export function FormSaude({ valores: s, alterar, erros }: PropsFormulario<EstadoSaude>) {
  const decimal = 'decimal-pad' as const;
  return (
    <>
      <Text style={estilos.aviso}>
        Seus dados de saúde são usados só pela equipe do BLH para avaliar sua aptidão como doadora e não são compartilhados com mais ninguém.
      </Text>

      <Secao titulo="História obstétrica" />
      <Opcoes rotulo="Tipo de parto" opcoes={TIPOS_PARTO} valor={s.tipoParto} aoMudar={(x) => alterar('tipoParto', x)} />
      <Campo rotulo="Data do parto" value={s.dataParto} onChangeText={(t) => alterar('dataParto', mascaraData(t))} erro={erros.dataParto} keyboardType="number-pad" placeholder="dd/mm/aaaa" />
      <Campo rotulo="Onde realizou o pré-natal / parto" value={s.localPreNatal} onChangeText={(t) => alterar('localPreNatal', t)} placeholder="HU-FURG" />
      <Campo rotulo="Nº de consultas pré-natal" value={s.numeroConsultasPreNatal} onChangeText={(t) => alterar('numeroConsultasPreNatal', t)} erro={erros.numeroConsultasPreNatal} keyboardType="number-pad" placeholder="ex: 7" />
      <Opcoes rotulo="Rede de pré-natal" opcoes={['Pública', 'Privada']} valor={s.redePreNatal} aoMudar={(x) => alterar('redePreNatal', x)} />
      <Campo rotulo="Idade gestacional no parto" value={s.idadeGestacionalParto} onChangeText={(t) => alterar('idadeGestacionalParto', t)} placeholder="ex: 38 sem + 2 dias" />
      <Campo rotulo="Altura (m)" value={s.altura} onChangeText={(t) => alterar('altura', t)} erro={erros.altura} keyboardType={decimal} placeholder="1,65" />
      <LadoALado>
      <Campo rotulo="Peso gestacional inicial (kg)" value={s.pesoGestacionalInicial} onChangeText={(t) => alterar('pesoGestacionalInicial', t)} erro={erros.pesoGestacionalInicial} keyboardType={decimal} placeholder="ex: 58" />
      <Campo rotulo="Peso gestacional final (kg)" value={s.pesoGestacionalFinal} onChangeText={(t) => alterar('pesoGestacionalFinal', t)} erro={erros.pesoGestacionalFinal} keyboardType={decimal} placeholder="ex: 68" />
      </LadoALado>

      <Secao titulo="Hábitos e histórico atual" />
      <SimNao rotulo="Tabagismo" valor={s.tabagismo} aoMudar={(x) => alterar('tabagismo', x)} />
      <SimNao rotulo="Etilismo" valor={s.etilismo} aoMudar={(x) => alterar('etilismo', x)} />
      <SimNao rotulo="Uso de drogas ilícitas" valor={s.drogasIlicitas} aoMudar={(x) => alterar('drogasIlicitas', x)} />
      <SimNao rotulo="Medicação em uso" valor={s.medicacaoUso} aoMudar={(x) => alterar('medicacaoUso', x)} />
      <SimNao rotulo="Transfusão sanguínea (últimos 5 anos)" valor={s.transfusaoSanguinea} aoMudar={(x) => alterar('transfusaoSanguinea', x)} />
      <SimNao rotulo="Intercorrências na gestação" valor={s.intercorrenciasGestacao} aoMudar={(x) => alterar('intercorrenciasGestacao', x)} />

      <Secao titulo="Exames do pré-natal" />
      <Opcoes rotulo="HIV" opcoes={RESULTADOS_EXAME} valor={s.exameHiv} aoMudar={(x) => alterar('exameHiv', x)} />
      <Opcoes rotulo="Sífilis (VDRL)" opcoes={RESULTADOS_EXAME} valor={s.exameSifilis} aoMudar={(x) => alterar('exameSifilis', x)} />
      <Opcoes rotulo="Hepatite B (HBsAg)" opcoes={RESULTADOS_EXAME} valor={s.exameHbsag} aoMudar={(x) => alterar('exameHbsag', x)} />
      <Opcoes rotulo="HTLV" opcoes={RESULTADOS_EXAME} valor={s.exameHtlv} aoMudar={(x) => alterar('exameHtlv', x)} />
      <LadoALado>
      <Campo rotulo="Hemoglobina (g/dL)" value={s.hemoglobina} onChangeText={(t) => alterar('hemoglobina', t)} erro={erros.hemoglobina} keyboardType={decimal} />
      <Campo rotulo="Hematócrito (%)" value={s.hematocrito} onChangeText={(t) => alterar('hematocrito', t)} erro={erros.hematocrito} keyboardType={decimal} />
      </LadoALado>
      <Opcoes rotulo="Teste rápido (CO)" opcoes={RESULTADOS_EXAME} valor={s.testeRapidoCo} aoMudar={(x) => alterar('testeRapidoCo', x)} />
      <Opcoes rotulo="FTA-ABS" opcoes={RESULTADOS_EXAME} valor={s.ftaAbs} aoMudar={(x) => alterar('ftaAbs', x)} />

      <Secao titulo="Motivo de busca pelo BLH" />
      <Opcoes rotulo="Motivo" opcoes={MOTIVOS_BUSCA} valor={s.motivoBusca} aoMudar={(x) => alterar('motivoBusca', x)} />
      <SimNao rotulo="Tenho leite excedente após amamentar meu bebê" valor={s.declaraLeiteExcedente} aoMudar={(x) => alterar('declaraLeiteExcedente', x)} />
    </>
  );
}

// ---------------------------------------------------------------------------

export function FormBebe({ valores: b, alterar, erros }: PropsFormulario<EstadoBebe>) {
  return (
    <>
      <Campo rotulo="Nome do bebê" value={b.nome} onChangeText={(t) => alterar('nome', t)} placeholder="Nome do recém-nascido" />
      <Campo rotulo="Data de nascimento" value={b.dataNascimento} onChangeText={(t) => alterar('dataNascimento', mascaraData(t))} erro={erros.dataNascimento} keyboardType="number-pad" placeholder="dd/mm/aaaa" />
      <Opcoes rotulo="Sexo" opcoes={SEXOS} valor={b.sexo} aoMudar={(x) => alterar('sexo', x)} />
      <Campo rotulo="Idade gestacional (IG)" value={b.idadeGestacional} onChangeText={(t) => alterar('idadeGestacional', t)} placeholder="sem + dia(s)" />
      <LadoALado>
      <Campo rotulo="Peso ao nascer (kg)" value={b.pesoNascer} onChangeText={(t) => alterar('pesoNascer', t)} erro={erros.pesoNascer} keyboardType="decimal-pad" placeholder="ex: 3,250" />
      <Campo rotulo="Comprimento (cm)" value={b.comprimento} onChangeText={(t) => alterar('comprimento', t)} erro={erros.comprimento} keyboardType="decimal-pad" placeholder="ex: 49,5" />
      </LadoALado>
      <SimNao rotulo="Amamentação materna" valor={b.amamentacaoMaterna} aoMudar={(x) => alterar('amamentacaoMaterna', x)} />
      <Campo rotulo="Cartão SUS do bebê (CNS)" value={b.cns} onChangeText={(t) => alterar('cns', t)} erro={erros.cns} keyboardType="number-pad" placeholder="opcional" />
      <Campo rotulo="PO (prontuário/óbito, se houver)" value={b.po} onChangeText={(t) => alterar('po', t)} placeholder="opcional" />
    </>
  );
}

const estilos = StyleSheet.create({
  secao: { fontSize: 17, fontFamily: fontes.titulo, color: cores.tinta, marginTop: 8, marginBottom: 12 },
  aviso: { fontFamily: fontes.texto, fontSize: 13, color: cores.tintaSuave, lineHeight: 19, marginBottom: 8 },
});
