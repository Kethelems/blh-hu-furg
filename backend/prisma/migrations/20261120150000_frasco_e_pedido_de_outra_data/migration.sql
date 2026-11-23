-- Pedidos da equipe do BLH (decisões da autora em 2026-11-20).

-- Tipos de frasco: Vidro Nescafé, Pote Maionese e Saco. Os registros antigos são convertidos
-- (vidro -> vidro_nescafe, plastico -> saco); só havia dados fictícios.
ALTER TYPE "tipo_frasco_enum" RENAME VALUE 'vidro' TO 'vidro_nescafe';
ALTER TYPE "tipo_frasco_enum" RENAME VALUE 'plastico' TO 'saco';
ALTER TYPE "tipo_frasco_enum" ADD VALUE 'pote_maionese';

-- Quando a doadora pediu outra data (sinal para a equipe na agenda).
ALTER TABLE "coleta" ADD COLUMN "pediu_outra_data_em" TIMESTAMPTZ(6);
