# Plumiks

CRM para autónomos y pymes de oficios: trabajos y siniestros, partes firmados, presupuestos, avisos por WhatsApp, cobros, valoraciones y registro de jornada (fichaje). Next.js + PostgreSQL (Neon) + Drizzle, desplegado en Vercel.

## Puesta en marcha

```bash
npm install
npm run db:migrate        # aplica las migraciones de drizzle/
npm run crear-superadmin  # crea tu usuario de administración
npm run dev
```

## Variables de entorno (`.env.local` y Vercel)

| Variable | Obligatoria | Para qué |
| --- | --- | --- |
| `DATABASE_URL` | Sí | Conexión a PostgreSQL (Neon). |
| `BLOB_READ_WRITE_TOKEN` o `BLOB_STORE_ID` | Sí, para fotos y firmas | Almacén privado de Vercel Blob. |
| `RESEND_API_KEY` | No | Envío de presupuestos por email con el PDF adjunto ([Resend](https://resend.com)). |
| `CORREO_REMITENTE` | No (con la anterior) | Dirección del dominio verificado en Resend, p. ej. `avisos@tudominio.es`. |

Sin `RESEND_API_KEY`, el botón de email abre el correo del propio autónomo con el mensaje ya escrito.

### Configurar el email (una vez)

1. Crea una cuenta en Resend y añade tu dominio (Domains → Add domain).
2. Copia los registros DNS que te da (SPF, DKIM) en el DNS del dominio (en Vercel: Domains → tu dominio → DNS Records) y espera a que Resend lo marque como verificado.
3. Crea una API key con permiso de envío y añade en Vercel `RESEND_API_KEY` y `CORREO_REMITENTE`. Vuelve a desplegar.

Los correos salen con el nombre de cada empresa como remitente y las respuestas del cliente le llegan al email de la empresa.

## Comandos

- `npm run db:generate`: genera una migración tras cambiar `src/db/schema.ts`.
- `npm run db:studio`: explora la base de datos.
- `npm run lint` / `npm run build`: comprobaciones antes de subir.
