# Convenções Técnicas — App BLH

Este documento define como o código deve se comportar de forma consistente em todos os módulos. Toda funcionalidade nova deve seguir as convenções definidas aqui.

## Stack e camadas

```
React Native (Expo/TypeScript)
        ↓ HTTP/REST (JSON)
      NestJS
        ↓
  Controller → Service → Prisma
        ↓
     PostgreSQL
```

- Controller: só recebe requisição, valida via DTO, chama o Service, devolve resposta. Sem regra de negócio aqui.
- Service: contém a regra de negócio.
- Prisma: acesso a dados. Nenhuma outra camada acessa o banco diretamente.

## Padrão de resposta de sucesso

```json
{
  "data": { ... },
  "message": "opcional, só quando ajuda a UX (ex: 'Coleta agendada com sucesso')"
}
```

Listagens paginadas:

```json
{
  "data": [ ... ],
  "meta": { "total": 42, "page": 1, "pageSize": 20 }
}
```

## Padrão de resposta de erro

Erro nunca é texto solto nem stack trace. Usar um `HttpExceptionFilter` global do NestJS retornando sempre:

```json
{
  "statusCode": 404,
  "error": "NOT_FOUND",
  "message": "Doadora não encontrada."
}
```

Exceção única: quando o app precisa reconhecer um erro sem depender do texto, a resposta traz também o campo opcional `codigo`. Hoje só existe `"codigo": "CADASTRO_INATIVO"` (403 de doadora arquivada), que faz o app encerrar a sessão.

Tabela de uso de status HTTP:

| Status | Quando usar |
|---|---|
| 400 | Dado de entrada inválido (formato errado, campo faltando) |
| 401 | Não autenticado (token ausente/expirado/inválido) |
| 403 | Autenticado, mas sem permissão para essa ação (ex: doadora tentando acessar rota da equipe) |
| 404 | Recurso não existe (id não encontrado) |
| 409 | Conflito (ex: CPF ou matrícula já cadastrados) |
| 422 | Regra de negócio violada apesar do dado ser sintaticamente válido (ex: agendar coleta em bairro/dia não permitido pela RN01) |
| 500 | Erro inesperado — nunca expor detalhe interno/stack trace ao cliente, só logar no servidor |

Mensagens de erro sempre em português, claras para quem vai usar o app (doadora ou equipe), nunca com termos técnicos ("Prisma error", "null constraint violation" etc.).

## Validação (DTOs)

- Toda entrada de rota passa por DTO com `class-validator` + `class-transformer`, com `ValidationPipe` global (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`) para rejeitar campos não esperados (erro 400) e converter o JSON recebido na classe do DTO.
- DTOs de criação e de atualização são separados (`CriarDoadoraDto`, `AtualizarDoadoraDto`), já que atualização geralmente tem campos opcionais.
- Validações de formato: CPF (11 dígitos + validação de dígito verificador), CEP, datas (`ISO 8601`), enums restritos aos valores definidos no `schema.prisma`.

## Autenticação e autorização

- JWT no header `Authorization: Bearer <token>`.
- Guard global (`JwtAuthGuard`) em todas as rotas exceto login/cadastro/health-check.
- Guard de perfil (`RolesGuard` ou decorator `@Roles('doadora' | 'equipe')`) em cada rota que é exclusiva de um perfil.
- Nunca confiar em checagem feita só no app (esconder botão não é controle de acesso) — toda regra de quem pode fazer o quê é reforçada no backend.
- Dado sensível (ex: `historico_saude`, `documento_exame`) só retorna para a própria doadora ou para a equipe autenticada — nunca em resposta de rota pública.

## Nomenclatura

- Nomes de entidades, tabelas e campos seguem exatamente o que já está fechado no modelo relacional (português, `snake_case` no banco): `usuario`, `doadora`, `profissional_blh`, `historico_saude`, `lactente`, `documento_exame`, `coleta`, `registro_coleta`, `relatorio_rota`, `caixa_termica`, `meta_mensal`, `banner_campanha`, `notificacao`, `mensagem`.
- No código TypeScript, usar `camelCase` para variáveis/métodos e manter o Prisma fazendo o mapeamento nome-de-coluna ↔ nome-de-campo quando necessário (`@map`), sem inventar nomes alternativos.
- Não renomear, não adicionar coluna nova, não remover coluna sem que isso seja uma decisão explícita de modelagem (atualizando o modelo relacional).

## Rotas REST

- Recursos no plural: `/doadoras`, `/coletas`, `/documentos`.
- Sub-recursos aninhados quando a relação é de posse direta: `/doadoras/:id/documentos`.
- Ações que não são CRUD puro usam verbo no final: `/doadoras/:id/arquivar`, `/coletas/:id/agendar`, `/coletas/:id/cancelar`.

## Logs e privacidade

- Nunca logar senha (mesmo com hash), token JWT completo, conteúdo de documentos ou dados de `historico_saude`.
- Logs de erro incluem contexto técnico (rota, id, tipo de erro), nunca dado clínico ou pessoal sensível.

## Testes

- Jest para testes unitários de Service (regra de negócio) e testes de integração dos Controllers principais.
- Todo módulo novo inclui pelo menos: 1 teste de caminho feliz, 1 teste de validação (dado inválido → 400), 1 teste de regra de negócio (violação → 409/422), 1 teste de permissão (perfil errado → 403).

## Plataformas (RNF01)

- Mesma base de código React Native + Expo para Android, iOS e web (Expo for Web).
- A interface da **equipe** também roda no **navegador** (PC do BLH), com layout adaptado a telas maiores. A interface da **doadora** é só para celular: no navegador, a entrada é direto pelo acesso da equipe.
- No navegador, o token fica só enquanto a aba estiver aberta (`sessionStorage`): a conta da equipe é compartilhada e os PCs são do hospital.
- Toda tela nova da equipe deve funcionar no celular **e** no navegador (confirmações, envio de arquivos e layout).
- A mesma conta da equipe pode estar logada em vários aparelhos ao mesmo tempo (cada login gera um token independente).

## Limite de tentativas

- Login: 10 tentativas por minuto por IP + conta, bloqueio de 1 minuto (brando porque a conta da equipe é compartilhada e os PCs do hospital saem pelo mesmo IP).
- Primeiro acesso (criar senha por CPF + nascimento): 5 por minuto por IP + CPF, bloqueio de 5 minutos.
- Cadastro: 10 por minuto por IP. Resposta 429 com mensagem em português.