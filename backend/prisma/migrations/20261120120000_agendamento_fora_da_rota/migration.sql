-- Agendamento fora da rota (feriado, ponto facultativo...), com o motivo. Decisão da autora em 2026-11-20.
ALTER TABLE "coleta" ADD COLUMN "motivo_fora_da_rota" VARCHAR(200);
