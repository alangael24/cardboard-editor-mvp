import { TRPCError, initTRPC } from "@trpc/server"
import superjson from "superjson"
import { z } from "zod"
// import { auth } from "@clerk/nextjs/server"  // BYPASS: deshabilitado para testing

export type TRPCContext = {
  userId: string | null
}

export function createTRPCContext(): TRPCContext {
  // BYPASS: userId fijo para testing
  return { userId: "test-user-123" }
}

const t = initTRPC.context<TRPCContext>().create({
  transformer: superjson
})

export const router = t.router
export const publicProcedure = t.procedure

export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
  // BYPASS: usar userId fake para testing sin auth
  const userId = ctx.userId ?? "test-user-123"
  return next({
    ctx: {
      ...ctx,
      userId
    }
  })
})

export const zProjectId = z.object({ projectId: z.string().min(1) })

