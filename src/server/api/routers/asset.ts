import { z } from "zod"

import { protectedProcedure, router } from "@/server/trpc"
import { db } from "@/server/memoryDb"

export const assetRouter = router({
  list: protectedProcedure
    .input(
      z
        .object({
          projectId: z.string().min(1).optional()
        })
        .optional()
    )
    .query(({ ctx, input }) => {
      const projectId = input?.projectId ?? null
      return Array.from(db.assetsById.values())
        .filter((a) => a.ownerUserId === ctx.userId)
        .filter((a) => (projectId ? a.projectId === projectId : true))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    })
})

