import { createApp } from "../server/_core/app";

/** Vercel invokes this catch-all handler for OAuth, storage proxy, and tRPC requests. */
const app = createApp();

export default app;
