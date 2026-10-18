import { execSync } from 'node:child_process';
import { config } from 'dotenv';

/**
 * Banco só de teste para o teste de ponta a ponta. Usa o mesmo servidor, usuário e senha do .env,
 * trocando só o nome do banco por "blh_teste" (ou DATABASE_URL_TESTE, se definido). A cada
 * execução o banco é apagado e recriado pelas migrations, por isso a trava: só roda num banco
 * cujo nome tem "teste". O banco do dia a dia nunca é tocado.
 */
export function prepararBancoDeTeste(): string {
  config({ quiet: true }); // lê o backend/.env (sem mostrar nada no terminal)

  const url = process.env.DATABASE_URL_TESTE ?? trocarNomeDoBanco(process.env.DATABASE_URL, 'blh_teste');
  const nomeDoBanco = new URL(url).pathname.slice(1);
  if (!nomeDoBanco.includes('teste')) {
    throw new Error(`Recusado: o teste de ponta a ponta apaga o banco "${nomeDoBanco}". Use um banco com "teste" no nome.`);
  }

  // Apaga, recria e aplica as migrations (cria o banco se não existir). Sem seed: o teste cria o que usa.
  execSync('npx prisma migrate reset --force --skip-seed', { env: { ...process.env, DATABASE_URL: url }, stdio: 'pipe' });

  // O PrismaService da API lê DATABASE_URL: daqui em diante, tudo usa o banco de teste.
  process.env.DATABASE_URL = url;
  return url;
}

function trocarNomeDoBanco(url: string | undefined, nome: string): string {
  if (!url) throw new Error('DATABASE_URL não encontrada no backend/.env.');
  const endereco = new URL(url);
  endereco.pathname = `/${nome}`;
  return endereco.toString();
}
