import { router } from "./trpc";
import { churchRouter } from "./routers/church";

export const appRouter = router({
  church: churchRouter,
});

export type AppRouter = typeof appRouter;
