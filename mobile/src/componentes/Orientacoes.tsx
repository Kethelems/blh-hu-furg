import { Ionicons } from '@expo/vector-icons';
import { ComponentProps } from 'react';
import { cores, selos } from '../theme';

type NomeIcone = ComponentProps<typeof Ionicons>['name'];

/** Cor e ícone de cada tema do guia (o texto vem da API). */
export const TEMAS: Record<string, { fundo: string; forte: string; icone: NomeIcone }> = {
  requisitos: { fundo: cores.menta, forte: cores.mentaTexto, icone: 'checkmark-circle-outline' },
  preparo: { fundo: cores.azul, forte: selos.azul.texto, icone: 'hand-left-outline' },
  ordenha: { fundo: cores.rosaClaro, forte: cores.rosaForte, icone: 'water-outline' },
  frasco: { fundo: cores.lilas, forte: selos.neutro.texto, icone: 'pricetag-outline' },
  armazenamento: { fundo: selos.azul.fundo, forte: selos.azul.texto, icone: 'snow-outline' },
  transporte: { fundo: selos.ambar.fundo, forte: selos.ambar.texto, icone: 'car-outline' },
};
const TEMA_PADRAO = { fundo: cores.cremeEscuro, forte: cores.tinta, icone: 'information-circle-outline' as NomeIcone };

export const temaDe = (id: string) => TEMAS[id] ?? TEMA_PADRAO;

/** O ícone de cada passo vem da API; se o nome não existir no Ionicons, usa um genérico. */
export const iconeSeguro = (nome: string): NomeIcone => (nome in Ionicons.glyphMap ? (nome as NomeIcone) : 'ellipse-outline');
