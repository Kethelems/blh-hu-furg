# App BLH — Banco de Leite Humano HU-FURG

Aplicativo de gestão de doações de leite humano para o Banco de Leite Humano do Hospital Universitário da FURG (Rio Grande/RS), desenvolvido como Trabalho de Conclusão de Curso (IFRS/FURG).

## Arquitetura

```
App mobile (React Native + Expo + TypeScript)
        ↓ HTTP/REST (JSON)
API (NestJS + TypeScript)  →  Controller → Service → Prisma
        ↓
PostgreSQL
```

| Camada | Tecnologias |
|---|---|
| Mobile | React Native, Expo, TypeScript |
| Backend | NestJS, TypeScript, Prisma, JWT + bcrypt, Swagger |
| Banco de dados | PostgreSQL |
| Testes | Jest (backend: unitários e de integração das rotas; app: Testing Library) |

## Estrutura

```
backend/   API NestJS (módulos, Prisma schema e migrations, testes)
mobile/    App Expo (testes em src/__testes__)
docs/      Regras de negócio e convenções técnicas
```

## Como rodar

Pré-requisitos: Node.js 20+, PostgreSQL 15+ e, para o app, o Expo Go no celular ou um emulador Android.

### Backend

```bash
cd backend
npm install
cp .env.example .env          # preencha DATABASE_URL, JWT_SECRET e os dados da conta da equipe
npx prisma migrate dev        # cria as tabelas
npx prisma db seed            # cria a conta única da equipe do BLH
npm run start:dev             # API em http://localhost:3000
```

- Documentação da API (Swagger): http://localhost:3000/docs
- Testes: `npm test` (unitários, com o banco simulado)
- Teste de ponta a ponta: `npm run test:e2e`. Sobe a API inteira num banco **só de teste** (`blh_teste`, no mesmo servidor do `.env`, ou `DATABASE_URL_TESTE`) e percorre a jornada da doadora: cadastro, exame, aprovação, kit, coleta, laboratório, indicadores, mensagens, certificado e arquivamento. O banco de teste é apagado e recriado a cada execução; por segurança, o teste se recusa a rodar se o nome do banco não tiver "teste".

### Mobile

```bash
cd mobile
npm install
cp .env.example .env          # não precisa editar: o app acha a API pelo IP do computador
npx expo start                # a = emulador Android, w = navegador (versão web da equipe)
```

- Testes: `npm test` (funções, componentes e telas, com a API simulada)

A interface da **equipe** também roda no navegador do PC (Expo for Web, RNF01), com a mesma base de código. A interface da doadora é só para celular.

## Funcionalidades implementadas

- [x] Fundação: schema completo do modelo relacional, tratamento de erros padronizado, validação global, Swagger
- [x] Autenticação: cadastro de doadora, login por e-mail ou CPF, primeiro acesso e "esqueci minha senha" com CPF + código de acesso de uso único gerado pela equipe, sessão com JWT, limite de tentativas
- [x] Doadora: autocadastro em etapas, cadastro presencial pela equipe, edição, saúde, bebês, inativar/reativar, lista e detalhe para a equipe
- [x] Versão web da equipe (RNF01): mesma base de código no navegador, layout para telas largas
- [x] Documentos e aptidão: envio de fotos/PDF, análise pela equipe, definição de aptidão com matrícula e mensagem de motivo
- [x] Coletas: disponibilidade informada pela doadora, agendamento pela equipe respeitando a rota (bairro + dia + período), entrega de kit, registro da coleta e resultado do laboratório
- [x] Orientações e comunicação: orientações baseadas nas normas da rBLH, conversa entre doadora e equipe, notificações, aviso para um grupo com modelos prontos e lembretes automáticos de véspera e do dia da coleta
- [x] Indicadores: relatório por período, bairro e cidade (atendimentos, volume coletado, descarte na coleta e no laboratório, volume por dia e por bairro), meta de captação do mês definida pela equipe e exibida à doadora
- [x] Login com Google (RF27) para a doadora
- [x] Relatório da rota com caixas térmicas (UC18), banner de campanha (UC20), certificado de doadora em PDF (UC21) e cadastro de administrador (UC22)
- [x] Vencimento automático dos exames com aviso 15 dias antes (RF30)
- [x] Relatório de indicadores em PDF, guia visual de orientações e navegação por abas no app da doadora
- [x] Validade do leite guardado: a doadora informa o dia em que começou o frasco, vê até quando ele vale (15 dias) e é avisada 3 dias antes (RF32)
- [x] Confirmação da visita pela doadora ("Posso nesse dia" / "Não posso nesse dia"), que devolve a coleta para novo agendamento (RF31)
- [x] Agendamento fora da rota pela equipe, com motivo obrigatório enviado à doadora (RF34)
- [x] Liberação da coleta com exames a atualizar: o leite só pode ser aproveitado depois que a doadora for considerada apta (RF33)
- [x] "Nova mensagem": a equipe pode iniciar uma conversa com qualquer doadora

## Testes

- Backend: 384 testes automatizados em 30 arquivos (Services, Controllers, regras de negócio e permissões), com cobertura de 92% das linhas
- App e sistema web: 79 testes em 15 arquivos, com a API simulada
- Ponta a ponta: jornada completa da doadora em 15 etapas, sobre um banco de teste

## Publicação

Para testes e demonstração, a API foi publicada no Render e o banco PostgreSQL no Neon, em planos gratuitos, com **dados fictícios**. O sistema trata dados pessoais e de saúde (LGPD); o uso com doadoras reais depende de uma hospedagem definida com o HU-FURG.

## Licença

Todos os direitos reservados à autora. O código é disponibilizado para consulta e avaliação acadêmica; uso, cópia ou modificação dependem de autorização.
