import { BadRequestException, ValidationError, ValidationPipe } from '@nestjs/common';

/**
 * ValidationPipe global do projeto.
 *
 * - whitelist: remove do corpo qualquer campo que não esteja declarado no DTO.
 * - forbidNonWhitelisted: em vez de só remover, recusa a requisição (400) e avisa qual campo sobrou.
 *   Assim a doadora não consegue, por exemplo, enviar "statusAptidao" no autocadastro.
 * - transform: converte o JSON recebido em instância do DTO (necessário para @Type e para
 *   parâmetros de rota/query virarem número, data etc.).
 *
 * As mensagens do class-validator vêm em inglês por padrão ("cpf must be a string").
 * Por isso os DTOs devem sempre informar `message` em português em cada decorator.
 * Se algum esquecer, a mensagem cai num texto genérico em português, e nunca em inglês.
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
        // Uma mensagem por campo basta para a pessoa corrigir o formulário.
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

// As mensagens padrão do class-validator começam com o nome do campo ("cpf must be...").
function ehMensagemPadraoEmIngles(mensagem: string, propriedade: string): boolean {
  return mensagem.startsWith(`${propriedade} `) || mensagem.startsWith('each value in ');
}
