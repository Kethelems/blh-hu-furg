import { BadRequestException, ValidationError, ValidationPipe } from '@nestjs/common';

/**
 * ValidationPipe global. forbidNonWhitelisted recusa (400) qualquer campo fora do DTO, então a
 * doadora não consegue, por exemplo, enviar "statusAptidao" no cadastro. Os DTOs trazem as
 * mensagens em português; se faltar alguma, vale um texto genérico em português.
 */
export function criarValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: (erros: ValidationError[]) =>
      new BadRequestException(montarMensagens(erros).join(' ')),
  });
}

function montarMensagens(erros: ValidationError[], prefixo = ''): string[] {
  const mensagens: string[] = [];

  for (const erro of erros) {
    const campo = prefixo ? `${prefixo}.${erro.property}` : erro.property;

    if (erro.constraints) {
      if (erro.constraints.whitelistValidation) {
        mensagens.push(`O campo "${campo}" não é permitido.`);
      } else {
        // Uma mensagem por campo.
        const primeira = Object.values(erro.constraints)[0];
        mensagens.push(ehMensagemPadraoEmIngles(primeira, erro.property) ? `O campo "${campo}" é inválido.` : primeira);
      }
    }

    if (erro.children?.length) {
      mensagens.push(...montarMensagens(erro.children, campo));
    }
  }

  return mensagens.length > 0 ? mensagens : ['Dados inválidos.'];
}

// As mensagens padrão do class-validator vêm em inglês ("cpf must be...").
function ehMensagemPadraoEmIngles(mensagem: string, propriedade: string): boolean {
  return mensagem.startsWith(`${propriedade} `) || mensagem.startsWith('each value in ');
}
