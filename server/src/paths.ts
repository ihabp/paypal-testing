import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

export const SERVER_ROOT =
  import.meta.url?.startsWith("file:") &&
  !import.meta.url.includes("node_modules")
    ? fileURLToPath(new URL("..", import.meta.url))
    : process.cwd();

export const serverPath = (...parts: string[]) =>
  resolve(SERVER_ROOT, ...parts);
