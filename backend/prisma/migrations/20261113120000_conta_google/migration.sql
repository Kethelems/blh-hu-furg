-- Login com Google pelo id fixo da conta ("sub"), e não pelo e-mail do cadastro.
ALTER TABLE "usuario" ADD COLUMN "google_sub" VARCHAR(255);
CREATE UNIQUE INDEX "usuario_google_sub_key" ON "usuario"("google_sub");
