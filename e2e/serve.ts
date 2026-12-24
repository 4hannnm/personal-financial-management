import { startLocalApp } from "../src/server";

const [path] = Bun.argv.slice(2);
if (!path) throw new Error("Provide a test database path.");
console.log(startLocalApp(path, 0).origin);
