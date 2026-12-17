import { setupServer } from "msw/node";

// Empty by default. Tests add handlers with `server.use(...)`.
export const server = setupServer();
