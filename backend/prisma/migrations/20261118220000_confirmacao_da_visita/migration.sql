-- "Posso nesse dia": quando a doadora confirmou a visita agendada (opcional).
ALTER TABLE "coleta" ADD COLUMN "confirmada_em" TIMESTAMPTZ(6);
