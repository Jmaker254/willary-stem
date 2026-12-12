#!/usr/bin/env node
/**
 * Set (or recover) a staff password from this computer, without it ever being
 * typed into a website or a chat.
 *
 *   node --env-file=.env scripts/set-admin-password.mjs
 *
 * - Asks which email to sign in with. If no staff account has it and there is
 *   exactly one admin, offers to move that admin to the new email.
 * - Asks for the new password twice (hidden, 12+ characters).
 * - Signs the account out everywhere and clears any lockout.
 *   2-step login is left as it is (set it up after signing in).
 */
import readline from "node:readline";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

function ask(question, { hidden = false } = {}) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      // Print the prompt, then swallow the echoed keystrokes.
      rl._writeToOutput = (s) => {
        if (s.includes(question)) rl.output.write(question);
        else if (s === "\r\n" || s === "\n") rl.output.write("\n");
      };
    }
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write("\n");
      resolve(answer.trim());
    });
  });
}

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL isn't set. Run it like this:\n  node --env-file=.env scripts/set-admin-password.mjs");
    process.exit(1);
  }

  const staff = await prisma.user.findMany({ select: { id: true, email: true, name: true, role: true }, orderBy: { createdAt: "asc" } });
  console.log("\nStaff accounts:");
  for (const s of staff) console.log(`  - ${s.email} (${s.name}, ${s.role})`);
  console.log("");

  const email = (await ask("Email to sign in with: ")).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("That isn't a valid email address.");

  let user = staff.find((s) => s.email.toLowerCase() === email);
  if (!user) {
    const admins = staff.filter((s) => s.role === "ADMIN");
    if (admins.length !== 1) throw new Error("No staff account has that email. Use one of the emails listed above.");
    const yes = (await ask(`No account uses ${email}. Move ${admins[0].email} to ${email}? (y/n) `)).toLowerCase();
    if (yes !== "y" && yes !== "yes") throw new Error("Nothing changed.");
    user = admins[0];
  }

  const pw = await ask("New password (12+ characters, hidden): ", { hidden: true });
  if (pw.length < 12) throw new Error("Use at least 12 characters.");
  const again = await ask("Type it again: ", { hidden: true });
  if (pw !== again) throw new Error("The two passwords don't match. Nothing changed.");

  await prisma.user.update({
    where: { id: user.id },
    data: {
      email,
      passwordHash: await bcrypt.hash(pw, 12),
      sessionVersion: { increment: 1 },
      failedLogins: 0,
      lockedUntil: null,
    },
  });
  await prisma.auditLog.create({ data: { userId: user.id, action: "password-set-from-console", entity: "User", entityId: user.id } });

  console.log(`\nDone. Sign in at https://www.willarystem.com/admin/login with ${email}.`);
  console.log("You'll be asked to set up 2-step login straight away — have your phone ready.\n");
}

main()
  .catch((e) => {
    console.error(`\n${e.message}\n`);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
