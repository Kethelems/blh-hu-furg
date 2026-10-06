import { StyleSheet, Text } from 'react-native';
import { CorSelo, selos } from '../theme';
import { StatusAptidao, StatusCadastro, TEXTO_APTIDAO } from '../tipos';
import { fontes } from '../tipografia';

/** Selo com texto, como no protótipo. */
export function Selo({ texto, cor }: { texto: string; cor: CorSelo }) {
  return <Text style={[estilos.selo, { backgroundColor: selos[cor].fundo, color: selos[cor].texto }]}>{texto}</Text>;
}

const COR_APTIDAO: Record<StatusAptidao, CorSelo> = { apta: 'verde', pendente: 'ambar', nao_apta: 'vermelho' };

/**
 * Situação da doadora. Cadastro inativo aparece primeiro, mas os dois status continuam separados
 * no banco. "Aguardando kit" vem das coletas, não é um status.
 */
export function SeloSituacao({ statusCadastro, statusAptidao, kitEntregue }: { statusCadastro: StatusCadastro; statusAptidao: StatusAptidao; kitEntregue?: boolean }) {
  if (statusCadastro === 'arquivado') return <Selo texto="Inativa" cor="cinza" />;
  // Apta sem kit ainda não pode doar (UC04).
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
