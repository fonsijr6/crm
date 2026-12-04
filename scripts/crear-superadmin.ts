/**
 * Crea un usuario superadministrador (tú) en la base de datos.
 *
 * Uso (en la terminal de VS Code):  npm run crear-superadmin
 *
 * Pide nombre, email y contraseña por teclado. La contraseña no se muestra
 * en pantalla ni se guarda en ningún archivo: solo su hash en la base de datos.
 */
import { neon } from "@neondatabase/serverless";
import { cifrarPassword, validarPassword } from "../src/lib/password.ts";

function preguntar(texto: string): Promise<string> {
  return new Promise((resolve) => {
    process.stdout.write(texto);
    process.stdin.resume();
    process.stdin.setEncoding("utf8");
    process.stdin.once("data", (dato: string) => {
      process.stdin.pause();
      resolve(dato.replace(/\r?\n$/, "").trim());
    });
  });
}

/** Lee una contraseña mostrando asteriscos en lugar de los caracteres. */
function preguntarOculto(texto: string): Promise<string> {
  return new Promise((resolve) => {
    const stdin = process.stdin;
    process.stdout.write(texto);
    stdin.setRawMode?.(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let valor = "";

    const alPulsar = (tecla: string) => {
      for (const c of tecla) {
        if (c === "\r" || c === "\n") {
          stdin.setRawMode?.(false);
          stdin.pause();
          stdin.off("data", alPulsar);
          process.stdout.write("\n");
          resolve(valor);
          return;
        }
        if (c === "\u0003") {
          // Ctrl+C
          process.stdout.write("\n");
          process.exit(1);
        }
        if (c === "\u007f" || c === "\b") {
          if (valor.length > 0) {
            valor = valor.slice(0, -1);
            process.stdout.write("\b \b");
          }
          continue;
        }
        valor += c;
        process.stdout.write("*");
      }
    };
    stdin.on("data", alPulsar);
  });
}

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error("Falta DATABASE_URL. Revisa que exista el archivo .env.local.");
    process.exit(1);
  }
  const sql = neon(process.env.DATABASE_URL);

  console.log("\nCrear usuario superadministrador\n");

  const nombre = await preguntar("Nombre: ");
  if (nombre.length < 2) throw new Error("El nombre es obligatorio.");

  const email = (await preguntar("Email: ")).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("El email no es válido.");

  const existente = await sql`select 1 from usuarios where lower(email) = ${email}`;
  if (existente.length > 0) throw new Error("Ya existe un usuario con ese email.");

  const password = await preguntarOculto("Contraseña (mín. 10 caracteres, letras y números): ");
  const error = validarPassword(password);
  if (error) throw new Error(error);

  const repetir = await preguntarOculto("Repite la contraseña: ");
  if (repetir !== password) throw new Error("Las contraseñas no coinciden.");

  const passwordHash = await cifrarPassword(password);
  await sql`
    insert into usuarios (nombre, email, password_hash, rol, empresa_id, debe_cambiar_password)
    values (${nombre}, ${email}, ${passwordHash}, 'superadmin', null, false)
  `;

  console.log(`\n✓ Superadministrador creado: ${email}`);
  console.log("  Ya puedes entrar en /login con ese email y contraseña.\n");
}

main().catch((e: unknown) => {
  console.error(`\n✗ ${e instanceof Error ? e.message : String(e)}\n`);
  process.exit(1);
});
