-- Quando a doadora informou (ou corrigiu) a data de início do frasco (decisão da autora em 2026-11-23).
-- O aviso dos 15 dias só conta como enviado se saiu depois desse momento; assim, corrigir a data
-- faz o aviso valer para a data nova, sem apagar nenhuma notificação antiga.
ALTER TABLE "doadora" ADD COLUMN "inicio_frasco_informado_em" TIMESTAMPTZ(6);
