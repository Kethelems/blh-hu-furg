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
docs/      Regras de negócio, convenções técnicas e diagramas (casos de uso, classes, modelo relacional)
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
- [x] Autenticação: cadastro de doadora, login por e-mail ou CPF, primeiro acesso (criar senha por CPF + data de nascimento), sessão com JWT, limite de tentativas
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
