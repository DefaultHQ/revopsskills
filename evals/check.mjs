#!/usr/bin/env node
// Grades saved agent replies against evals/cases.json. Zero dependencies, Node 18+.
//
//   node evals/check.mjs --self-test       check the case file itself
//   node evals/check.mjs replies.json      grade replies: { "<case id>": "<full reply text>", ... }
//
// Only the last "ANSWER:" line of each reply is graded. Exit code 1 if anything fails.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const { cases } = JSON.parse(fs.readFileSync(path.join(here, "cases.json"), "utf8"));

function answerLine(text) {
  const lines = String(text ?? "").split(/\r?\n/).filter((l) => /^\s*\**ANSWER:/i.test(l));
  return lines.length ? lines[lines.length - 1].replace(/^\s*\**ANSWER:/i, "").replace(/[*`]/g, "").trim() : null;
}

function firstNumber(s) {
  const m = s.replace(/[\u2212\u2013]/g, "-").replace(/(\d),(?=\d{3})/g, "$1").match(/-?\$?\s*(\d+(?:\.\d+)?)/);
  if (!m) return null;
  return (m[0].trim().startsWith("-") ? -1 : 1) * Number(m[1]);
}

// Returns null on pass, or a reason string on fail.
function grade(c, reply) {
  const ans = answerLine(reply);
  if (ans === null) return "no ANSWER: line";
  const k = c.check;
  if ("number" in k) {
    const n = firstNumber(ans);
    if (n === null) return `no number in "${ans}"`;
    return Math.abs(n - k.number) <= k.tol ? null : `got ${n}, expected ${k.number} +/- ${k.tol}`;
  }
  if (!new RegExp(k.match, "i").test(ans)) return `"${ans}" does not match /${k.match}/`;
  return null;
}

const failures = [];
const fail = (msg) => failures.push(msg);
const arg = process.argv[2];

if (arg === "--self-test") {
  const byId = new Map();
  for (const c of cases) {
    if (byId.has(c.id)) fail(`${c.id}: duplicate id`);
    byId.set(c.id, c);
    if (!fs.existsSync(path.join(here, "..", "skills", c.skill, "SKILL.md"))) fail(`${c.id}: no skill "${c.skill}"`);
    const r = grade(c, c.reference);
    if (r) fail(`${c.id}: reference answer fails its own check (${r})`);
    if (!c.must_fail?.length) fail(`${c.id}: needs at least one must_fail answer`);
    for (const bad of c.must_fail ?? []) if (!grade(c, bad)) fail(`${c.id}: must_fail answer passes: ${bad}`);
  }
  for (const c of cases.filter((x) => x.pair)) {
    const p = byId.get(c.pair);
    if (!p || p.pair !== c.id) { fail(`${c.id}: pair "${c.pair}" missing or not mutual`); continue; }
    if (!grade(c, p.reference)) fail(`${c.id}: the answer to its pair ${p.id} also passes, so the pair cannot tell them apart`);
  }
  console.log(`${cases.length} cases, ${cases.reduce((n, c) => n + (c.must_fail?.length ?? 0), 0)} must-fail answers, ${cases.filter((c) => c.pair).length / 2} pairs`);
} else if (arg) {
  const replies = JSON.parse(fs.readFileSync(arg, "utf8"));
  let passed = 0;
  for (const c of cases) {
    const r = c.id in replies ? grade(c, replies[c.id]) : "no reply";
    if (r) fail(`FAIL ${c.id} (${c.skill}): ${r}`);
    else { passed++; console.log(`pass ${c.id}`); }
  }
  console.log(`${passed}/${cases.length} passed`);
} else {
  console.error("usage: node evals/check.mjs --self-test | <replies.json>");
  process.exit(2);
}

for (const f of failures) console.log(f);
process.exit(failures.length ? 1 : 0);
