import { app } from "./app.js";
import { env } from "./config/env.js";
import { prisma } from "./lib/prisma.js";
import { expireProposals } from "./modules/rescheduler/rescheduler.service.js";
import { processDueReminders } from "./modules/reminders/reminder.service.js";

app.listen(env.BACKEND_PORT, () => {
  console.log(`API listening on http://localhost:${env.BACKEND_PORT}`);
});

void expireProposals();
const expiryTimer = globalThis.setInterval(() => {
  void expireProposals();
}, 60_000);
expiryTimer.unref();

const sessionCleanupTimer = globalThis.setInterval(() => {
  void prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
}, 60 * 60 * 1000);
sessionCleanupTimer.unref();

void processDueReminders();
const reminderTimer = globalThis.setInterval(() => {
  void processDueReminders();
}, 30_000);
reminderTimer.unref();
