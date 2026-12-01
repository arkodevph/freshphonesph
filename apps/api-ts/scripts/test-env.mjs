import { config } from "dotenv";
import { fileURLToPath } from "node:url";

// Optional local runtime configuration; explicit shell settings take precedence.
config({
  path: fileURLToPath(new URL("../.env.test", import.meta.url)),
  quiet: true,
});
