-- Índices das buscas mais usadas (RNF10). Só acelera consultas; nenhum dado ou regra muda.
-- O Prisma cria índice sozinho apenas para campos únicos (CPF, e-mail, matrícula).

-- Telas da doadora e detalhe da doadora na equipe: tudo é buscado pela doadora.
CREATE INDEX "lactente_doadora_id_idx" ON "lactente"("doadora_id");
CREATE INDEX "documento_exame_doadora_id_idx" ON "documento_exame"("doadora_id");
CREATE INDEX "coleta_doadora_id_idx" ON "coleta"("doadora_id");
CREATE INDEX "notificacao_doadora_id_idx" ON "notificacao"("doadora_id");
CREATE INDEX "mensagem_doadora_id_idx" ON "mensagem"("doadora_id");

-- Agenda da equipe: filtra pela situação da coleta e ordena pela data.
CREATE INDEX "coleta_status_coleta_data_agendada_idx" ON "coleta"("status_coleta", "data_agendada");

-- Relatório da rota com as suas caixas térmicas.
CREATE INDEX "caixa_termica_relatorio_rota_id_idx" ON "caixa_termica"("relatorio_rota_id");
