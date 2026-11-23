-- Pedidos da equipe do BLH na apresentação de 2026-11-19 (decisões da autora).

-- "Nº do atendimento" deixou de ser usado no registro da coleta.
ALTER TABLE "registro_coleta" DROP COLUMN "numero_atendimento";

-- Dia em que a doadora começou a encher o frasco atual (validade de 15 dias do leite).
ALTER TABLE "doadora" ADD COLUMN "data_inicio_frasco" DATE;

-- Equipe liberou coleta com exames a atualizar (doadora ainda pendente).
ALTER TABLE "doadora" ADD COLUMN "coleta_com_exames_a_atualizar" BOOLEAN NOT NULL DEFAULT false;

-- Lembrete de que o leite do frasco está perto dos 15 dias.
ALTER TYPE "tipo_notificacao_enum" ADD VALUE 'validade_leite';
