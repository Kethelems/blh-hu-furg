import { RelatorioRota } from '../tipos';
import { requisicao, requisicaoPaginada } from './api';

/** Relatório da rota (UC18), só da equipe (conferido no backend). */

export const listarRelatoriosRota = (page: number, pageSize: number) => requisicaoPaginada<RelatorioRota>(`/relatorios-rota?page=${page}&pageSize=${pageSize}`);

/** Visitas em casa realizadas no dia e o volume, para preencher o formulário. */
export const buscarSugestaoRota = (data: string) =>
  requisicao<{ data: string; totalVisitasEfetuadas: number; volumeTotalLeiteMl: number }>(`/relatorios-rota/sugestao?data=${data}`, { autenticada: true });

export const criarRelatorioRota = (dados: Record<string, unknown>) => requisicao<RelatorioRota>('/relatorios-rota', { metodo: 'POST', corpo: dados, autenticada: true });
