-- CreateEnum
CREATE TYPE "status_aptidao_enum" AS ENUM ('apta', 'nao_apta', 'pendente');

-- CreateEnum
CREATE TYPE "status_cadastro_enum" AS ENUM ('ativo', 'arquivado');

-- CreateEnum
CREATE TYPE "tipo_parto_enum" AS ENUM ('vaginal', 'cesarea', 'domiciliar');

-- CreateEnum
CREATE TYPE "resultado_exame_enum" AS ENUM ('negativo', 'positivo', 'nao_informado');

-- CreateEnum
CREATE TYPE "motivo_busca_enum" AS ENUM ('doacao', 'ordenha', 'orientacao', 'estimulo', 'complicacao', 'ignorado');

-- CreateEnum
CREATE TYPE "sexo_enum" AS ENUM ('feminino', 'masculino');

-- CreateEnum
CREATE TYPE "tipo_documento_enum" AS ENUM ('carteira_gestante', 'exame_laboratorial', 'outro');

-- CreateEnum
CREATE TYPE "status_analise_enum" AS ENUM ('pendente', 'analisado');

-- CreateEnum
CREATE TYPE "tipo_coleta_enum" AS ENUM ('coleta_leite', 'entrega_kit');

-- CreateEnum
CREATE TYPE "periodo_enum" AS ENUM ('manha', 'tarde');

-- CreateEnum
CREATE TYPE "local_coleta_enum" AS ENUM ('domiciliar', 'posto');

-- CreateEnum
CREATE TYPE "status_coleta_enum" AS ENUM ('solicitada', 'agendada', 'realizada', 'cancelada');

-- CreateEnum
CREATE TYPE "tipo_frasco_enum" AS ENUM ('plastico', 'vidro');

-- CreateEnum
CREATE TYPE "freezer_enum" AS ENUM ('freezer1');

-- CreateEnum
CREATE TYPE "gaveta_enum" AS ENUM ('gaveta1', 'gaveta2', 'gaveta3', 'gaveta4');

-- CreateEnum
CREATE TYPE "status_conformidade_enum" AS ENUM ('conforme', 'descartado');

-- CreateEnum
CREATE TYPE "resultado_lab_enum" AS ENUM ('aguardando', 'aproveitado', 'descartado');

-- CreateEnum
CREATE TYPE "tipo_notificacao_enum" AS ENUM ('confirmacao', 'cancelamento', 'lembrete_vespera', 'lembrete_dia', 'agradecimento', 'nova_mensagem', 'cadastro_aprovado', 'kit_entregue', 'resultado_laboratorio', 'exames_vencendo', 'exames_vencidos', 'manual');

-- CreateEnum
CREATE TYPE "remetente_enum" AS ENUM ('doadora', 'equipe');

-- CreateTable
CREATE TABLE "usuario" (
    "id" SERIAL NOT NULL,
    "nome" VARCHAR(150) NOT NULL,
    "email" VARCHAR(160) NOT NULL,
    "senha_hash" VARCHAR(255),
    "telefone" VARCHAR(20),
    "tipo" VARCHAR(20) NOT NULL,
    "criado_em" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "doadora" (
    "id" INTEGER NOT NULL,
    "cpf" VARCHAR(11) NOT NULL,
    "matricula" VARCHAR(20),
    "nome_mae" VARCHAR(150),
    "prontuario" VARCHAR(30),
    "cns" VARCHAR(20),
    "cor_raca" VARCHAR(30),
    "estado_civil" VARCHAR(30),
    "escolaridade" VARCHAR(50),
    "profissao" VARCHAR(100),
    "naturalidade" VARCHAR(100),
    "data_nascimento" DATE NOT NULL,
    "cep" VARCHAR(9),
    "endereco" VARCHAR(255),
    "complemento" VARCHAR(100),
    "bairro" VARCHAR(100),
    "cidade" VARCHAR(100),
    "ponto_referencia" VARCHAR(150),
    "renda_familiar" VARCHAR(50),
    "agua_encanada" BOOLEAN NOT NULL,
    "rede_esgoto" BOOLEAN NOT NULL,
    "possui_freezer" BOOLEAN NOT NULL,
    "energia_eletrica" BOOLEAN NOT NULL,
    "distancia_km_blh" DECIMAL(6,2),
    "ja_doou_antes" BOOLEAN,
    "data_doacao_anterior" DATE,
    "data_validade_exames" DATE,
    "status_aptidao" "status_aptidao_enum" NOT NULL DEFAULT 'pendente',
    "status_cadastro" "status_cadastro_enum" NOT NULL DEFAULT 'ativo',

    CONSTRAINT "doadora_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "profissional_blh" (
    "id" INTEGER NOT NULL,
    "matricula" VARCHAR(20),
    "cargo" VARCHAR(50),

    CONSTRAINT "profissional_blh_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "historico_saude" (
    "id" SERIAL NOT NULL,
    "doadora_id" INTEGER NOT NULL,
    "tipo_parto" "tipo_parto_enum",
    "data_parto" DATE,
    "local_pre_natal" VARCHAR(150),
    "numero_consultas_pre_natal" INTEGER,
    "rede_pre_natal" VARCHAR(100),
    "idade_gestacional_parto" VARCHAR(20),
    "altura" DECIMAL(4,2),
    "peso_gestacional_inicial" DECIMAL(5,2),
    "peso_gestacional_final" DECIMAL(5,2),
    "tabagismo" BOOLEAN,
    "etilismo" BOOLEAN,
    "drogas_ilicitas" BOOLEAN,
    "medicacao_uso" BOOLEAN,
    "transfusao_sanguinea" BOOLEAN,
    "intercorrencias_gestacao" BOOLEAN,
    "exame_hiv" "resultado_exame_enum",
    "exame_sifilis" "resultado_exame_enum",
    "exame_hbsag" "resultado_exame_enum",
    "exame_htlv" "resultado_exame_enum",
    "hemoglobina" DECIMAL(4,1),
    "hematocrito" DECIMAL(4,1),
    "teste_rapido_co" "resultado_exame_enum",
    "fta_abs" "resultado_exame_enum",
    "motivo_busca" "motivo_busca_enum",
    "declara_leite_excedente" BOOLEAN,

    CONSTRAINT "historico_saude_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lactente" (
    "id" SERIAL NOT NULL,
    "doadora_id" INTEGER NOT NULL,
    "nome" VARCHAR(150),
    "data_nascimento" DATE,
    "sexo" "sexo_enum",
    "idade_gestacional" VARCHAR(20),
    "peso_nascer" DECIMAL(5,3),
    "comprimento" DECIMAL(4,1),
    "amamentacao_materna" BOOLEAN,
    "cns" VARCHAR(20),
    "po" VARCHAR(30),

    CONSTRAINT "lactente_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "documento_exame" (
    "id" SERIAL NOT NULL,
    "doadora_id" INTEGER NOT NULL,
    "arquivo" BYTEA NOT NULL,
    "tipo_documento" "tipo_documento_enum" NOT NULL,
    "data_envio" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status_analise" "status_analise_enum" NOT NULL DEFAULT 'pendente',

    CONSTRAINT "documento_exame_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "coleta" (
    "id" SERIAL NOT NULL,
    "doadora_id" INTEGER NOT NULL,
    "tipo" "tipo_coleta_enum" NOT NULL,
    "data_agendada" DATE,
    "periodo" "periodo_enum",
    "local_coleta" "local_coleta_enum" NOT NULL,
    "posto_selecionado" VARCHAR(100),
    "endereco" VARCHAR(255),
    "bairro" VARCHAR(100),
    "quantidade_frascos" INTEGER,
    "status_coleta" "status_coleta_enum" NOT NULL DEFAULT 'solicitada',
    "observacoes" TEXT,
    "criado_em" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "coleta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "registro_coleta" (
    "id" SERIAL NOT NULL,
    "coleta_id" INTEGER NOT NULL,
    "data_realizada" TIMESTAMPTZ(6),
    "data_primeira_coleta" DATE,
    "volume_ml" DECIMAL(6,1),
    "numero_frasco" VARCHAR(20),
    "tipo_frasco" "tipo_frasco_enum",
    "numero_atendimento" VARCHAR(30),
    "freezer" "freezer_enum",
    "gaveta" "gaveta_enum",
    "numero_caixa" VARCHAR(20),
    "status_conformidade" "status_conformidade_enum",
    "volume_descartado_ml" DECIMAL(6,1),
    "data_pasteurizacao" DATE,
    "resultado_laboratorio" "resultado_lab_enum",
    "observacoes" TEXT,

    CONSTRAINT "registro_coleta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "relatorio_rota" (
    "id" SERIAL NOT NULL,
    "data" DATE NOT NULL,
    "placa_veiculo" VARCHAR(10),
    "profissional_1" VARCHAR(150),
    "profissional_2" VARCHAR(150),
    "km_inicial" INTEGER,
    "km_final" INTEGER,
    "hora_saida" TIME(6),
    "hora_retorno" TIME(6),
    "temperatura_saida_veiculo" DECIMAL(4,1),
    "temperatura_chegada_veiculo" DECIMAL(4,1),
    "total_visitas_efetuadas" INTEGER,
    "volume_total_leite_ml" DECIMAL(7,1),
    "observacoes" TEXT,

    CONSTRAINT "relatorio_rota_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "caixa_termica" (
    "id" SERIAL NOT NULL,
    "relatorio_rota_id" INTEGER NOT NULL,
    "numero" INTEGER,
    "temperatura_saida" DECIMAL(4,1),
    "temperatura_chegada" DECIMAL(4,1),

    CONSTRAINT "caixa_termica_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "meta_mensal" (
    "id" SERIAL NOT NULL,
    "mes_referencia" VARCHAR(7) NOT NULL,
    "litros_meta" DECIMAL(6,2) NOT NULL,

    CONSTRAINT "meta_mensal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "banner_campanha" (
    "id" SERIAL NOT NULL,
    "texto" VARCHAR(255),
    "imagem_url" VARCHAR(255),
    "ativo" BOOLEAN NOT NULL,

    CONSTRAINT "banner_campanha_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notificacao" (
    "id" SERIAL NOT NULL,
    "doadora_id" INTEGER NOT NULL,
    "tipo" "tipo_notificacao_enum" NOT NULL,
    "mensagem" TEXT NOT NULL,
    "lida" BOOLEAN NOT NULL DEFAULT false,
    "data_envio" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "enviada_por" INTEGER,

    CONSTRAINT "notificacao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mensagem" (
    "id" SERIAL NOT NULL,
    "doadora_id" INTEGER NOT NULL,
    "profissional_blh_id" INTEGER NOT NULL,
    "remetente" "remetente_enum" NOT NULL,
    "conteudo" TEXT NOT NULL,
    "lida" BOOLEAN NOT NULL DEFAULT false,
    "data_envio" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mensagem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuario_email_key" ON "usuario"("email");

-- CreateIndex
CREATE UNIQUE INDEX "doadora_cpf_key" ON "doadora"("cpf");

-- CreateIndex
CREATE UNIQUE INDEX "doadora_matricula_key" ON "doadora"("matricula");

-- CreateIndex
CREATE UNIQUE INDEX "profissional_blh_matricula_key" ON "profissional_blh"("matricula");

-- CreateIndex
CREATE UNIQUE INDEX "historico_saude_doadora_id_key" ON "historico_saude"("doadora_id");

-- CreateIndex
CREATE UNIQUE INDEX "registro_coleta_coleta_id_key" ON "registro_coleta"("coleta_id");

-- CreateIndex
CREATE UNIQUE INDEX "meta_mensal_mes_referencia_key" ON "meta_mensal"("mes_referencia");

-- AddForeignKey
ALTER TABLE "doadora" ADD CONSTRAINT "doadora_id_fkey" FOREIGN KEY ("id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "profissional_blh" ADD CONSTRAINT "profissional_blh_id_fkey" FOREIGN KEY ("id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "historico_saude" ADD CONSTRAINT "historico_saude_doadora_id_fkey" FOREIGN KEY ("doadora_id") REFERENCES "doadora"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lactente" ADD CONSTRAINT "lactente_doadora_id_fkey" FOREIGN KEY ("doadora_id") REFERENCES "doadora"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documento_exame" ADD CONSTRAINT "documento_exame_doadora_id_fkey" FOREIGN KEY ("doadora_id") REFERENCES "doadora"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "coleta" ADD CONSTRAINT "coleta_doadora_id_fkey" FOREIGN KEY ("doadora_id") REFERENCES "doadora"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "registro_coleta" ADD CONSTRAINT "registro_coleta_coleta_id_fkey" FOREIGN KEY ("coleta_id") REFERENCES "coleta"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "caixa_termica" ADD CONSTRAINT "caixa_termica_relatorio_rota_id_fkey" FOREIGN KEY ("relatorio_rota_id") REFERENCES "relatorio_rota"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notificacao" ADD CONSTRAINT "notificacao_doadora_id_fkey" FOREIGN KEY ("doadora_id") REFERENCES "doadora"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notificacao" ADD CONSTRAINT "notificacao_enviada_por_fkey" FOREIGN KEY ("enviada_por") REFERENCES "profissional_blh"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mensagem" ADD CONSTRAINT "mensagem_doadora_id_fkey" FOREIGN KEY ("doadora_id") REFERENCES "doadora"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mensagem" ADD CONSTRAINT "mensagem_profissional_blh_id_fkey" FOREIGN KEY ("profissional_blh_id") REFERENCES "profissional_blh"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
