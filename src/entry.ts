import { classicView } from "./lib/appearance";
async function start() {
  if (classicView) await import("./classic/styles");
  else await import("./styles");
  if (location.pathname === "/invitation") {
    const {acceptInvitation} = await import("./pages/Invitation");
    await acceptInvitation();
    return;
  }
  await import("./main");
}
void start();
