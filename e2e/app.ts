import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

export function testDatabase() {
  const directory = mkdtempSync(join(tmpdir(), "finance-e2e-"));
  return { path: join(directory, "test.sqlite3"), remove: () => rmSync(directory, { recursive: true, force: true }) };
}

export async function startTestApp(path: string) {
  const entry = fileURLToPath(new URL("./serve.ts", import.meta.url));
  const child = spawn("bun", [entry, path], { stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
  let errors = "";
  child.stderr.on("data", (value) => { errors += String(value); });
  const output = createInterface({ input: child.stdout });
  const stop = async () => {
    if (child.exitCode !== null || child.signalCode !== null) return;
    const exited = once(child, "exit");
    child.kill();
    await exited;
  };
  try {
    const [line] = await once(output, "line", { signal: AbortSignal.timeout(10_000) });
    if (typeof line !== "string" || !/^http:\/\/127\.0\.0\.1:\d+$/.test(line)) throw new Error("Invalid local test address.");
    return { origin: line, stop };
  } catch (error) {
    await stop();
    throw new Error(`Local test application did not start. ${errors}`, { cause: error });
  } finally {
    output.close();
  }
}
