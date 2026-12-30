import { app } from "./app.js";
import { env } from "./config/env.js";
import { expireProposals } from "./modules/rescheduler/rescheduler.service.js";

app.listen(env.BACKEND_PORT, () => {
  console.log(`API listening on http://localhost:${env.BACKEND_PORT}`);
});

void expireProposals();
const expiryTimer = globalThis.setInterval(() => {
  void expireProposals();
}, 60_000);
expiryTimer.unref();
