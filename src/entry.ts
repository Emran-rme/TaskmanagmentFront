import { classicView } from "./lib/appearance";
async function start() {
  if (classicView) await import("./classic/styles");
  else await import("./styles");
  await import("./main");
}
void start();
