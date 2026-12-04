export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 bg-zinc-50 px-6 py-24 text-center font-sans dark:bg-black">
      <h1 className="max-w-xl text-4xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
        CRM para oficios
      </h1>
      <p className="max-w-md text-lg leading-8 text-zinc-600 dark:text-zinc-400">
        Siniestros, trabajos, clientes y facturas de tu negocio en un solo
        lugar, desde el ordenador o el móvil.
      </p>
      <p className="text-sm text-zinc-500">Próximamente.</p>
    </main>
  );
}
