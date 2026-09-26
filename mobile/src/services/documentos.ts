import { Doadora, Documento, StatusAptidao, TipoDocumento } from '../tipos';
import { ArquivoEscolhido, baixarArquivo, enviarArquivo, requisicao } from './api';

/**
 * Chamadas do módulo Documentos e Aptidão. O backend confere quem pode o quê: doadora só os
 * próprios documentos; análise e aptidão só a equipe.
 */
export const listarDocumentos = (doadoraId: number) =>
  requisicao<Documento[]>(`/doadoras/${doadoraId}/documentos`, { autenticada: true });

export const enviarDocumento = (
  doadoraId: number,
  tipoDocumento: TipoDocumento,
  arquivo: ArquivoEscolhido,
  opcoes: { aoProgredir?: (fracao: number) => void; sinal?: AbortSignal },
) => enviarArquivo<Documento>(`/doadoras/${doadoraId}/documentos`, arquivo, { tipoDocumento }, opcoes);

/** Baixa para a pasta temporária; a tela apaga o arquivo ao sair. */
export const baixarDocumento = (documentoId: number) => baixarArquivo(`/documentos/${documentoId}/arquivo`);

export const analisarDocumento = (documentoId: number, statusAnalise: Documento['statusAnalise']) =>
  requisicao<Documento>(`/documentos/${documentoId}/analisar`, { metodo: 'PATCH', corpo: { statusAnalise }, autenticada: true });

export const definirAptidao = (doadoraId: number, dados: { statusAptidao: StatusAptidao; matricula?: string; motivo?: string }) =>
  requisicao<Doadora>(`/doadoras/${doadoraId}/aptidao`, { metodo: 'PATCH', corpo: dados, autenticada: true });
