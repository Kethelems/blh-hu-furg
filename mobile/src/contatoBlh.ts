/**
 * Contato do Teleamamentação do HU-FURG, que também recebe os pedidos de código de acesso
 * (decisão da autora em 2026-11-24). Um lugar só, usado pela tela de boas-vindas e pela de senha.
 */
export const TELEFONE_EXIBIDO = '(53) 3233-8880';
export const TELEFONE_INTERNACIONAL = '555332338880';

/** Mensagem pronta para pedir o código de acesso pelo WhatsApp (sem CPF: a equipe confirma na conversa). */
export const MENSAGEM_PEDIR_CODIGO =
  'Olá! Preciso de um código de acesso para criar ou redefinir minha senha no aplicativo do Banco de Leite. Meu nome é: ';

export const linkWhatsApp = (mensagem?: string) =>
  `https://wa.me/${TELEFONE_INTERNACIONAL}${mensagem ? `?text=${encodeURIComponent(mensagem)}` : ''}`;
