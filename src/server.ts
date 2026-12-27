import { openDatabase, resolveDatabasePath } from "./db";
import { createRequestHandler } from "./routes";

export function startLocalApp(path: string, port = 3000) {
  const db = openDatabase(path);
  try {
    let handle: ReturnType<typeof createRequestHandler> | undefined;
    const server = Bun.serve({
      hostname: "127.0.0.1",
      port,
      maxRequestBodySize: 16 * 1024,
      fetch(request, boundServer) {
        handle ??= createRequestHandler(db, `http://127.0.0.1:${boundServer.port}`);
        return handle(request);
      },
    });
    return {
      origin: `http://127.0.0.1:${server.port}`,
      async stop() {
        await server.stop();
        db.close();
      },
    };
  } catch (error) {
    db.close();
    throw error;
  }
}

if (import.meta.main) {
  try {
    const app = startLocalApp(resolveDatabasePath(process.env.LOCALAPPDATA ?? ""));
    console.log(`Buka ${app.origin}`);
    const stop = async () => {
      await app.stop();
      process.exit(0);
    };
    process.once("SIGINT", stop);
    process.once("SIGTERM", stop);
  } catch (error) {
    console.error("Aplikasi gagal dijalankan:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
