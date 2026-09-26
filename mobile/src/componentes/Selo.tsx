import { StyleSheet, Text } from 'react-native';
import { CorSelo, selos } from '../theme';
import { StatusAptidao, StatusCadastro, TEXTO_APTIDAO } from '../tipos';
import { fontes } from '../tipografia';

/** Selo arredondado com texto (.badge do protótipo). */
export function Selo({ texto, cor }: { texto: string; cor: CorSelo }) {
  return <Text style={[estilos.selo, { backgroundColor: selos[cor].fundo, color: selos[cor].texto }]}>{texto}</Text>;
}

const COR_APTIDAO: Record<StatusAptidao, CorSelo> = { apta: 'menta', pendente: 'creme', nao_apta: 'rosa' };

/**
 * Selo da situação da doadora. Cadastro inativo tem prioridade na exibição (a aptidão de quem
 * está inativa não é o que interessa naquele momento), mas os dois status continuam separados
 * no banco e na API.
 */
export function SeloSituacao({ statusCadastro, statusAptidao }: { statusCadastro: StatusCadastro; statusAptidao: StatusAptidao }) {
  if (statusCadastro === 'arquivado') return <Selo texto="Inativa" cor="creme" />;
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
