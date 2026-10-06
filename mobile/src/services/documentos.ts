import { Doadora, Documento, StatusAptidao, TipoDocumento } from '../tipos';
import { ArquivoEscolhido, baixarArquivo, enviarArquivo, requisicao } from './api';

/** Chamadas do módulo Documentos e Aptidão. As permissões são conferidas no backend. */
export const listarDocumentos = (doadoraId: number) =>
  requisicao<Documento[]>(`/doadoras/${doadoraId}/documentos`, { autenticada: true });

export const enviarDocumento = (
  doadoraId: number,
  tipoDocumento: TipoDocumento,
  arquivo: ArquivoEscolhido,
  opcoes: { aoProgredir?: (fracao: number) => void; sinal?: AbortSignal },
) => enviarArquivo<Documento>(`/doadoras/${doadoraId}/documentos`, arquivo, { tipoDocumento }, opcoes);

/** Baixa para a pasta temporária; a tela apaga ao sair. */
export const baixarDocumento = (documentoId: number) => baixarArquivo(`/documentos/${documentoId}/arquivo`);

export const analisarDocumento = (documentoId: number, statusAnalise: Documento['statusAnalise']) =>
  requisicao<Documento>(`/documentos/${documentoId}/analisar`, { metodo: 'PATCH', corpo: { statusAnalise }, autenticada: true });

export const definirAptidao = (doadoraId: number, dados: { statusAptidao: StatusAptidao; matricula?: string; motivo?: string }) =>
  requisicao<Doadora>(`/doadoras/${doadoraId}/aptidao`, { metodo: 'PATCH', corpo: dados, autenticada: true });
