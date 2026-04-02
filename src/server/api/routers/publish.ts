import { z } from "zod"

import { protectedProcedure, router } from "@/server/trpc"
import { createId, db, nowIso } from "@/server/memoryDb"

export const publishRouter = router({
  youtube: protectedProcedure
    .input(
      z.object({
        projectId: z.string().min(1),
        title: z.string().max(200).optional(),
        description: z.string().max(5000).optional()
      })
    )
    .mutation(({ ctx, input }) => {
      const id = createId("pub")
      const ts = nowIso()
      const job = {
        id,
        ownerUserId: ctx.userId,
        projectId: input.projectId,
        platform: "youtube" as const,
        status: "queued" as const,
        createdAt: ts,
        updatedAt: ts
      }
      db.publishJobsById.set(id, job)
      return job
    })
})

