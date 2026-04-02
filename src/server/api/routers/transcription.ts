import { TRPCError } from "@trpc/server"
import { z } from "zod"

import { protectedProcedure, router } from "@/server/trpc"
import { createId, db, nowIso } from "@/server/memoryDb"

export const transcriptionRouter = router({
  create: protectedProcedure
    .input(
      z.object({
        assetId: z.string().min(1),
        language: z.string().min(2).max(16).optional(),
        text: z.string().max(200_000).optional()
      })
    )
    .mutation(({ ctx, input }) => {
      const asset = db.assetsById.get(input.assetId)
      if (!asset || asset.ownerUserId !== ctx.userId) throw new TRPCError({ code: "NOT_FOUND" })

      const id = createId("tsc")
      const transcription = {
        id,
        ownerUserId: ctx.userId,
        assetId: input.assetId,
        language: input.language ?? null,
        text: input.text ?? "",
        createdAt: nowIso()
      }
      db.transcriptionsById.set(id, transcription)
      return transcription
    }),

  get: protectedProcedure.input(z.object({ transcriptionId: z.string().min(1) })).query(({ ctx, input }) => {
    const t = db.transcriptionsById.get(input.transcriptionId)
    if (!t || t.ownerUserId !== ctx.userId) throw new TRPCError({ code: "NOT_FOUND" })
    return t
  })
})

