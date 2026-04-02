export default function HomePage() {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 p-8">
      <h1 className="text-3xl font-semibold">Video Editor (MVP scaffold)</h1>
      <p className="text-zinc-300">
        Scaffold inspirado en la arquitectura del reporte: Next.js + tRPC + Clerk
        + AI + colaboración.
      </p>
      <a
        href="/app"
        className="inline-flex w-fit rounded-md bg-white px-4 py-2 font-medium text-zinc-900"
      >
        Ir al editor →
      </a>
      <p className="text-sm text-zinc-400">
        Nota: /app será protegido cuando se active Clerk en los siguientes pasos.
      </p>
    </main>
  )
}

