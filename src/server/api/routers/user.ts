import { protectedProcedure, router } from "@/server/trpc"

export const userRouter = router({
  me: protectedProcedure.query(({ ctx }) => {
    return { userId: ctx.userId }
  })
})

