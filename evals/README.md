# Evals

Known-answer questions for four skills: pipeline-coverage, forecasting, metrics-dictionary and deal-desk. Each question has one correct answer worked out by hand from the skill's own formulas and rules, so you can check whether an agent with the skill loaded applies them correctly. This folder sits outside `skills/`, so installing the skills does not install it.

## What a case holds

Each entry in [`cases.json`](cases.json) has:

| Field | Meaning |
|---|---|
| `prompt` | The question to ask, with every input stated |
| `worked` | The hand calculation, including the common wrong path |
| `check` | The pass rule: a number with a tolerance, or a pattern the answer must start with |
| `reference` | An answer that passes |
| `must_fail` | Answers that must fail: the advice the skill exists to prevent, for example 3x coverage at a 20% dollar win rate, or new logos counted in net revenue retention (NRR) |
| `pair` | Optional. Two cases that differ in one input and have different answers, so an agent that ignores that input fails one of them |

The four pairs: dollar win rate 20% vs 25%, a sandbagging run of three qualifying quarters vs two, expansion $1.2M vs $0.2M in NRR, and a 15% discount with and without two free months.

## Running it

1. Ask each `prompt` to an agent with the relevant skill installed, adding the `answer_instruction` from `cases.json` so the reply ends with a line like `ANSWER: 4x`.
2. Save the replies as JSON, keyed by case id: `{ "pc-gap": "<full reply>", ... }`.
3. Grade them:

```bash
node evals/check.mjs replies.json
```

Only the last `ANSWER:` line is graded, so a reply can explain why 3x is wrong without failing. The checker needs Node 18 or later and nothing else. It exits 1 if any case fails.

## Changing the cases

Run the self-test after any edit:

```bash
node evals/check.mjs --self-test
```

It fails if a reference answer does not pass its own rule, if a `must_fail` answer passes, if a case has no `must_fail` answer, if a pair is not mutual, or if one pair member's answer also passes the other's rule. It also checks that each case names a skill that exists.

If you change a formula or threshold in a skill, update the matching `worked`, `check` and `reference` in the same pull request.

## Not covered

No model replies are included; the checker grades replies you collect. Benchmark ranges are not tested, because they are meant to change as better data arrives. The questions test arithmetic and rules only, not judgment calls such as which mitigation to recommend.
