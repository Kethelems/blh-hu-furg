-- Código de acesso de uso único, gerado pela equipe para a doadora criar ou redefinir a senha
-- (decisão da autora em 2026-11-24). Substitui a confirmação por data de nascimento no primeiro acesso.
ALTER TABLE "doadora" ADD COLUMN "codigo_acesso_hash" VARCHAR(100);
ALTER TABLE "doadora" ADD COLUMN "codigo_acesso_expira_em" TIMESTAMPTZ(6);
