/**
 * Seed: cria a conta ÚNICA e compartilhada da equipe do BLH (regra "Conta administrativa").
 *
 * Por que um seed e não uma rota? A conta da equipe dá acesso a dados de saúde de todas
 * as doadoras. Não pode existir forma pública de criá-la. Ela nasce aqui, com dados do .env.
 *
 * Rodar: npx prisma db seed
 * Rodar de novo é seguro: o upsert não duplica a conta e não troca a senha de uma conta existente.
 */
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { CUSTO_BCRYPT } from '../src/auth/auth.service';

const prisma = new PrismaClient();

async function main() {
  const nome = process.env.EQUIPE_NOME ?? 'Equipe BLH HU-FURG';
  const email = process.env.EQUIPE_EMAIL?.trim().toLowerCase();
  const senha = process.env.EQUIPE_SENHA;

  if (!email || !senha || senha.length < 8) {
    throw new Error('Defina EQUIPE_EMAIL e EQUIPE_SENHA (mínimo 8 caracteres) no backend/.env antes de rodar o seed.');
  }

  const senhaHash = await bcrypt.hash(senha, CUSTO_BCRYPT);

  const usuario = await prisma.usuario.upsert({
    where: { email },
    update: {}, // conta já existe: não mexe (não sobrescreve senha trocada depois)
    create: {
      nome,
      email,
      senhaHash,
      tipo: 'equipe',
      profissionalBlh: { create: {} }, // matricula e cargo são opcionais no modelo
    },
    select: { id: true, email: true },
  });

  console.log(`Conta da equipe pronta: ${usuario.email} (id ${usuario.id}).`);
}

main()
  .catch((erro) => {
    console.error(erro instanceof Error ? erro.message : erro);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
