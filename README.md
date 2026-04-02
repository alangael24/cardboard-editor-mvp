# Cardboard-style Video Editor (MVP scaffold)

Scaffold inspirado en la arquitectura del reporte `Desktop/cardboard_architecture_report.md`.

## Qué incluye (MVP)

- Next.js (App Router) + Tailwind UI
- tRPC + Zod (API layer)
- Clerk (auth)
- Colaboración CRDT (Yjs + y-websocket): cursores + undo/redo distribuido
- Preview con Canvas/WebGL (efectos básicos) + export `.webm`
- Export `.mp4` (experimental): VideoEncoder + `mp4-muxer` (depende del navegador)

## Quick start

1) Crea `cardboard-editor-mvp/.env.local` desde `.env.example`

Clerk es requerido para entrar a `/app`:
```bash
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_live_...
CLERK_SECRET_KEY=sk_live_...
```

2) Instala dependencias:
```bash
cd cardboard-editor-mvp
npm install
```

3) (Opcional, recomendado) corre el servidor WS local para colaboración (Yjs):
```bash
npm run ws
```

4) Corre el dev server:
```bash
npm run dev
```

## Notes

- Esto es un scaffold: no hay demux/mux completo ni render farm; el storage/DB es in-memory.
- AI commands: agrega `ANTHROPIC_API_KEY` (si no, responde con plan “fallback”).
- Export `.mp4 (exp)`: si tu browser no soporta H.264 encode con WebCodecs, usa `.webm`.
- En Vercel normalmente usarías un proveedor realtime (Ably/Pusher/Liveblocks/etc.) en lugar de `npm run ws`.

## tRPC (lo que ya viene)

- Core: `project.*`, `timeline.*`
- Media: `storage.upload`, `media.upload`, `media.search`, `asset.list`
- Transcription/captions: `transcription.create`, `captions.generate`
- Audio: `audio.normalize`, `audio.ducking`, `music.add`, `voiceover.generate`
- Effects: `effect.list/apply`, `transition.list/add`, `color.grade`
- Render/export/sharing: `render.*`, `export.*`, `share.link`, `publish.youtube`
- AI: `ai.commands`, `ai.firstCut`, `ai.reorder`, `ai.trim`, `ai.highlight`, `ai.broll`
- Analysis: `scene.detect`, `face.detect`

