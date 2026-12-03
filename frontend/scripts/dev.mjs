import { spawn } from "node:child_process";

const supplied = process.argv.slice(2);
const args = supplied.filter(arg => arg !== "--strictPort").map(arg => arg === "--host" ? "--hostname" : arg);
if (!args.some(arg => arg === "--hostname" || arg === "-H" || arg.startsWith("--hostname="))) {
  args.push("--hostname", "127.0.0.1");
}
const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", ...args], {
  stdio: "inherit",
  env: { ...process.env, NEUROTRACE_DEV: "1", NEXT_TELEMETRY_DISABLED: "1" },
});
for (const signal of ["SIGTERM", "SIGINT"]) process.on(signal, () => child.kill(signal));
child.on("exit", code => process.exit(code ?? 1));
