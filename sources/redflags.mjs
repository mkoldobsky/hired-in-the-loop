#!/usr/bin/env node
// Scam and ghost-posting red flags in a posting's text. Deterministic, offline; the company-check skill adds web research.
//   node sources/redflags.mjs applications/<id>/job.md
// Exit 1 if there is a high-severity flag (stop and ask the user before tailoring).
import { readFileSync, existsSync } from "node:fs";

export const FLAGS = [
  ["high", "asks you to pay (fees, training, equipment, starter kit)", /\b(registration|application|training|onboarding|processing)\s+fee\b|\bpay (for|a fee)\b|\bpurchase (your )?(own )?equipment\b|\bstarter kit\b|\bwe will send you a check\b/i],
  ["high", "gift cards, crypto or money transfers", /\b(buy|purchase|pay (with|in|using)|send( us)?)\s+(\w+\s+){0,2}gift ?cards?\b|\bwire (the )?money\b|\bsend money\b|\b(bitcoin|usdt|crypto) (payment|deposit)\b/i],
  ["high", "asks early for sensitive personal or bank data", /\b(ssn|social security( number)?|bank account (number|details)|routing number|passport (number|copy)|copy of your (id|passport)|date of birth|credit card)\b/i],
  ["high", "interview or contact only via chat apps", /\b(interview|contact|reach (us|me)|message)\b[^.\n]{0,40}\b(telegram|whatsapp|signal app|google hangouts|wickr)\b|\b(telegram|whatsapp)\b[^.\n]{0,30}\b(interview|recruiter|hr)\b/i],
  ["medium", "recruiter uses a free email domain", /[\w.+-]+@(gmail|yahoo|outlook|hotmail|aol|proton|protonmail|icloud)\.(com|me)\b/i],
  ["medium", "no interview / hired immediately", /\bno interview\b|\bhired (immediately|on the spot)\b|\bimmediate hire\b/i],
  ["medium", "earnings pitch instead of a salary", /\bearn (up to )?\$?\d[\d,]*\s*(\/|per)\s*(day|week)\b|\bunlimited earning potential\b|\bbe your own boss\b/i],
  ["low", "evergreen / talent pool posting (may not be a live role)", /\b(talent (pool|community|network)|evergreen|future opportunities|general application|always (looking|hiring))\b/i],
  ["low", "reposted or long-running posting", /\breposted\b|\bre-?posted\b/i],
];

export const scan = (text) => {
  const lines = text.split("\n");
  return FLAGS.flatMap(([level, label, re]) => {
    const line = lines.find((l) => re.test(l));
    return line ? [{ level, label, line: line.trim().slice(0, 140) }] : [];
  });
};

const path = process.argv[2];
if (path) {
  if (!existsSync(path)) { console.error(`Not found: ${path}`); process.exit(2); }
  const hits = scan(readFileSync(path, "utf8"));
  if (!hits.length) console.log("✓ no red flags in the posting text (this doesn't check the company: run company-check)");
  for (const h of hits) console.log(`${h.level === "high" ? "✗" : "!"} [${h.level}] ${h.label}\n    "${h.line}"`);
  process.exit(hits.some((h) => h.level === "high") ? 1 : 0);
}
