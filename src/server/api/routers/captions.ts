import { TRPCError } from "@trpc/server"
import { z } from "zod"

import { protectedProcedure, router } from "@/server/trpc"
import { createId, db, nowIso } from "@/server/memoryDb"

function toCaptions(text: string) {
  const cleaned = text.replace(/\s+/g, " ").trim()
  if (!cleaned) return []

  const parts = cleaned
    .split(/(?<=[.!?])\s+/)
    .map((p) => p.trim())
    .filter(Boolean)

  const captions: { start: number; end: number; text: string }[] = []
  let t = 0
  for (const part of parts.slice(0, 200)) {
    const dur = Math.max(1.5, Math.min(6, part.length / 18))
    captions.push({ start: t, end: t + dur, text: part })
    t += dur
  }
  return captions
}

export const captionsRouter = router({
  generate: protectedProcedure
    .input(
      z.object({
        transcriptionId: z.string().min(1)
      })
    )
    .mutation(({ ctx, input }) => {
      const transcription = db.transcriptionsById.get(input.transcriptionId)
      if (!transcription || transcription.ownerUserId !== ctx.userId) {
        throw new TRPCError({ code: "NOT_FOUND" })
      }

      const id = createId("cap")
      const captions = {
        id,
        ownerUserId: ctx.userId,
        transcriptionId: input.transcriptionId,
        captions: toCaptions(transcription.text),
        createdAt: nowIso()
      }
      db.captionsById.set(id, captions)
      return captions
    })
})

