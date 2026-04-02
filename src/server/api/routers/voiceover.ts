import { z } from "zod"

import { protectedProcedure, router } from "@/server/trpc"
import { createId, db, nowIso } from "@/server/memoryDb"

export const voiceoverRouter = router({
  generate: protectedProcedure
    .input(
      z.object({
        projectId: z.string().min(1),
        text: z.string().min(1).max(10_000),
        voice: z.string().min(1).max(80).optional()
      })
    )
    .mutation(({ ctx, input }) => {
      const assetId = createId("voice")
      const asset = {
        id: assetId,
        ownerUserId: ctx.userId,
        projectId: input.projectId,
        name: `voiceover_${assetId}.wav`,
        mimeType: "audio/wav",
        sizeBytes: null,
        createdAt: nowIso()
      }
      db.assetsById.set(assetId, asset)

      return {
        asset,
        note:
          "Stub: en producción esto generaría audio real (TTS) y devolvería la URL del archivo."
      }
    })
})

