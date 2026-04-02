import { z } from "zod"

import { protectedProcedure, router } from "@/server/trpc"

export const audioRouter = router({
  normalize: protectedProcedure
    .input(
      z.object({
        projectId: z.string().min(1),
        targetLufs: z.number().min(-40).max(-5).optional()
      })
    )
    .mutation(({ input }) => {
      return {
        ok: true,
        operations: [
          {
            type: "audio.normalize",
            payload: { projectId: input.projectId, targetLufs: input.targetLufs ?? -16 }
          }
        ]
      }
    }),

  ducking: protectedProcedure
    .input(
      z.object({
        projectId: z.string().min(1),
        amountDb: z.number().min(0).max(30).optional()
      })
    )
    .mutation(({ input }) => {
      return {
        ok: true,
        operations: [
          {
            type: "audio.ducking",
            payload: { projectId: input.projectId, amountDb: input.amountDb ?? 12 }
          }
        ]
      }
    })
})

