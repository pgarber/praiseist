import { router } from "./trpc";
import { churchRouter } from "./routers/church";
import { peopleRouter } from "./routers/people";
import { givingRouter } from "./routers/giving";

export const appRouter = router({
  church: churchRouter,
  people: peopleRouter,
  giving: givingRouter,
});

export type AppRouter = typeof appRouter;
