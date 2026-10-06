import { StyleSheet, Text } from 'react-native';
import { CorSelo, selos } from '../theme';
import { StatusAptidao, StatusCadastro, TEXTO_APTIDAO } from '../tipos';
import { fontes } from '../tipografia';

/** Selo arredondado com texto (.badge do protótipo). */
export function Selo({ texto, cor }: { texto: string; cor: CorSelo }) {
  return <Text style={[estilos.selo, { backgroundColor: selos[cor].fundo, color: selos[cor].texto }]}>{texto}</Text>;
}

const COR_APTIDAO: Record<StatusAptidao, CorSelo> = { apta: 'verde', pendente: 'ambar', nao_apta: 'vermelho' };

/**
 * Selo da situação da doadora. Cadastro inativo tem prioridade na exibição (a aptidão de quem
 * está inativa não é o que interessa naquele momento), mas os dois status continuam separados
 * no banco e na API. "Aguardando kit" é derivado das coletas (kitEntregue), não é um status do banco.
 */
export function SeloSituacao({ statusCadastro, statusAptidao, kitEntregue }: { statusCadastro: StatusCadastro; statusAptidao: StatusAptidao; kitEntregue?: boolean }) {
  if (statusCadastro === 'arquivado') return <Selo texto="Inativa" cor="cinza" />;
  // Apta, mas ainda sem o kit: ainda não pode doar (UC04). kitEntregue undefined = informação não disponível.
  if (statusAptidao === 'apta' && kitEntregue === false) return <Selo texto="Aguardando kit" cor="ambar" />;
  return <Selo texto={TEXTO_APTIDAO[statusAptidao]} cor={COR_APTIDAO[statusAptidao]} />;
}

const estilos = StyleSheet.create({
  selo: {
    fontFamily: fontes.semiNegrito,
    fontSize: 12,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    overflow: 'hidden',
    alignSelf: 'flex-start',
  },
});
