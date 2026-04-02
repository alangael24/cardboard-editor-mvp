import { z } from "zod"

import { protectedProcedure, router } from "@/server/trpc"
import { createId, db, nowIso } from "@/server/memoryDb"

export const shareRouter = router({
  link: protectedProcedure
    .input(
      z.object({
        projectId: z.string().min(1)
      })
    )
    .mutation(({ ctx, input }) => {
      const id = createId("share")
      const link = {
        id,
        ownerUserId: ctx.userId,
        projectId: input.projectId,
        url: `http://localhost:3000/share/${id}`,
        createdAt: nowIso()
      }
      db.sharesById.set(id, link)
      return link
    })
})

