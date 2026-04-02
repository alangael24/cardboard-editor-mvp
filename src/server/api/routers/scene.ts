import { TRPCError } from "@trpc/server"
import { z } from "zod"

import { protectedProcedure, router } from "@/server/trpc"
import { db } from "@/server/memoryDb"

export const sceneRouter = router({
  detect: protectedProcedure
    .input(
      z.object({
        assetId: z.string().min(1)
      })
    )
    .query(({ ctx, input }) => {
      const asset = db.assetsById.get(input.assetId)
      if (!asset || asset.ownerUserId !== ctx.userId) throw new TRPCError({ code: "NOT_FOUND" })

      return {
        assetId: asset.id,
        scenes: [
          {
            start: 0,
            end: 10,
            label: "scene-1 (stub)"
          }
        ]
      }
    })
})

