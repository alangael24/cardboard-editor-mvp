import { TRPCError } from "@trpc/server"
import { z } from "zod"

import { protectedProcedure, router } from "@/server/trpc"
import { db } from "@/server/memoryDb"

export const faceRouter = router({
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
        faces: [
          {
            time: 1.2,
            confidence: 0.5,
            bbox: { x: 0.1, y: 0.1, w: 0.2, h: 0.2 }
          }
        ]
      }
    })
})

