/**
 * Cria a conta única e compartilhada da equipe, com os dados do .env (npx prisma db seed).
 * É um seed, e não uma rota, porque essa conta acessa dados de saúde e não pode ser criada
 * publicamente. Rodar de novo não duplica a conta nem troca a senha.
 *
 * Exceção: com EQUIPE_REDEFINIR_SENHA=sim, a senha da conta da equipe passa a ser a de
 * EQUIPE_SENHA. Serve para recuperar o acesso quando a senha foi esquecida ou trocada no painel
 * depois da criação. Depois de entrar, desligue a chave (apague a variável).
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

  if (process.env.EQUIPE_REDEFINIR_SENHA === 'sim') {
    // Só troca a senha se o e-mail for mesmo da conta da equipe (nunca de uma doadora).
    const existente = await prisma.usuario.findUnique({ where: { email }, select: { id: true, profissionalBlh: { select: { id: true } } } });
    if (existente && !existente.profissionalBlh) {
      throw new Error(`O e-mail ${email} não é da conta da equipe; a senha não foi alterada.`);
    }
    if (existente) {
      await prisma.usuario.update({ where: { id: existente.id }, data: { senhaHash } });
      console.log(`Senha da conta da equipe (${email}) redefinida. Apague EQUIPE_REDEFINIR_SENHA depois de entrar.`);
      return;
    }
  }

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
