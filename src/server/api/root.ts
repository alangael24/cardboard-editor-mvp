import { router } from "@/server/trpc"
import { aiRouter } from "@/server/api/routers/ai"
import { aiAgentRouter } from "@/server/api/routers/ai-agent"
import { assetRouter } from "@/server/api/routers/asset"
import { audioRouter } from "@/server/api/routers/audio"
import { captionsRouter } from "@/server/api/routers/captions"
import { colorRouter } from "@/server/api/routers/color"
import { effectRouter } from "@/server/api/routers/effect"
import { exportRouter } from "@/server/api/routers/export"
import { faceRouter } from "@/server/api/routers/face"
import { mediaRouter } from "@/server/api/routers/media"
import { musicRouter } from "@/server/api/routers/music"
import { projectRouter } from "@/server/api/routers/project"
import { publishRouter } from "@/server/api/routers/publish"
import { renderRouter } from "@/server/api/routers/render"
import { sceneRouter } from "@/server/api/routers/scene"
import { shareRouter } from "@/server/api/routers/share"
import { storageRouter } from "@/server/api/routers/storage"
import { timelineRouter } from "@/server/api/routers/timeline"
import { transcriptionRouter } from "@/server/api/routers/transcription"
import { transitionRouter } from "@/server/api/routers/transition"
import { userRouter } from "@/server/api/routers/user"
import { voiceoverRouter } from "@/server/api/routers/voiceover"
import { workflowRouter } from "@/server/api/routers/workflow"

export const appRouter = router({
  user: userRouter,
  project: projectRouter,
  timeline: timelineRouter,
  ai: aiRouter,
  aiAgent: aiAgentRouter,

  // Media
  storage: storageRouter,
  media: mediaRouter,
  asset: assetRouter,

  // Transcription & captions
  transcription: transcriptionRouter,
  captions: captionsRouter,

  // Audio
  audio: audioRouter,
  music: musicRouter,
  voiceover: voiceoverRouter,
  workflow: workflowRouter,

  // Effects
  effect: effectRouter,
  transition: transitionRouter,
  color: colorRouter,

  // Render / export / sharing
  render: renderRouter,
  export: exportRouter,
  share: shareRouter,
  publish: publishRouter,

  // Analysis
  scene: sceneRouter,
  face: faceRouter
})

export type AppRouter = typeof appRouter
