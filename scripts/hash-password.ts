import { hashPassword } from "../lib/auth-store";

async function main() {
  const password = process.argv[2];

  if (!password) {
    console.error("Uso: npm run auth:hash -- 'contraseña'");
    process.exitCode = 1;
    return;
  }

  console.log(await hashPassword(password));
}

void main();
