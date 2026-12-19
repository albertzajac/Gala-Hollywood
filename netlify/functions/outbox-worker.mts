import runOutbox from "../../src/lib/mail/worker.ts";

export default async function outboxWorker() {
  await runOutbox();
}

export const config = { schedule: "* * * * *" };
