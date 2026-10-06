/**
 * Cria a conta única e compartilhada da equipe, com os dados do .env (npx prisma db seed).
 * É um seed, e não uma rota, porque essa conta acessa dados de saúde e não pode ser criada
 * publicamente. Rodar de novo não duplica a conta nem troca a senha.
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
    update: {}, // se já existe, não altera
    create: {
      nome,
      email,
      senhaHash,
      tipo: 'equipe',
      profissionalBlh: { create: {} },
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
