# How top support organizations troubleshoot: findings for the Priority Support Agent

Research run on 2026-12-10 with Claude Fable 5.1 as advisor. The full report, with ~40 sources, is summarized here. The claims marked as recommendations are design opinions, not vendor documentation.

## Why the first version felt generic

| Symptom | Root cause | What the best practice says |
|---|---|---|
| "Work in a test environment" first on every ticket | Static template | Reproduce *the specific failure* ("Make It Fail": [Agans' rules](https://dwheeler.com/essays/debugging-agans.html)) |
| "interface report" classified as Reports | Bag-of-words voting, no confidence | Classify with primary/secondary areas plus a confidence level, and act only on medium or high confidence ([Zendesk intelligent triage](https://support.zendesk.com/hc/en-us/articles/5201262314266-Analyzing-intelligent-triage-classifications)) |
| "40 of 900 lines" ignored | No IS / IS-NOT analysis | Kepner-Tregoe Problem Analysis: the 860 passing lines are the known-good comparison ([KT notes](https://courses.cs.vt.edu/cs2104/Fall13/notes/KTNotes3.pdf)) |
| Excerpts cut mid-sentence | Fixed-length character snippets | Extractive answers: highlight the answering sentence inside its paragraph ([Google](https://docs.cloud.google.com/gemini/enterprise/docs/snippets), [deepset](https://docs.cloud.deepset.ai/docs/extractive-question-answering)) |
| Asks for facts the ticket already gave | Per-category checklists | Slot-filling: ask only for unknowns; "the issue field belongs to the requestor" ([KCS Technique 3.2](https://library.serviceinnovation.org/KCS/Knowledge-Centered_Success_Practices_Guide/201-Solve_Loop/Practice_3_Capture/Technique_3.2)) |

## The checklist every ticket runs through

0. **Search early.** Look for verified fixes using the customer's own words and the exact error ([KCS Solve Loop](https://library.serviceinnovation.org/KCS/Knowledge-Centered_Success_Practices_Guide/201-Solve_Loop/Practice_1_Reuse/Technique_1.3)).
1. **IS / IS-NOT grid** across four dimensions: WHAT, WHERE, WHEN, EXTENT. Facts in the ticket are marked known and are never asked about.
2. **Area classification** with primary/secondary areas and a confidence level. At low confidence, show two candidates.
3. **Hypotheses that explain the extent.** A hypothesis is admissible only if it explains why the failing part fails *and* why the passing part passes.
4. **Reproduce:** a minimal failing case plus a known-good control, with the expected result for each, changing one thing at a time ([minimal reproducer](https://scikit-learn.org/1.1/developers/minimal_reproducer.html)).
5. **Pinpoint:** ask what changed, divide and conquer, and "check the plug" first: closed period, lock date, locale or date format, expired password ([Google SRE troubleshooting](https://sre.google/sre-book/effective-troubleshooting/)).
6. **Guide the customer** with gap-only questions, each naming the hypothesis it discriminates. Prefer asking for artifacts (file, log, screenshot) over asking questions.
7. **Verify the fix:** re-run the minimal repro, then the full case.
8. **Capture** a KCS-structured article in the moment: Issue (in the customer's words), Environment, Cause, Cause test, Resolution, and Internal resolution.

## Failure shape decides the reproduce plan

| Failure shape | Reproduce plan |
|---|---|
| Partial (N of M) | Build a 2-record file: one failing, one passing. Swap fields one at a time. |
| Total, after it used to work | Diff what changed: config, version, credential, period, date. |
| Single user | Same action as a user it works for; swap privileges one at a time. |
| Intermittent or time-based | Correlate with scheduled jobs, period rollover, load. |
| Performance | Same query with a narrower range; compare timings. |

## Worked example: journal import fails on 40 of 900 lines, error mentions transaction date

- **Extent:** 860 lines pass. That rules out the mapping, permissions and the interface definition.
- **Hypotheses:**
  1. The 40 dates fall in a closed or locked period.
  2. Day/month format ambiguity: the lines with day > 12 fail. This also risks silently wrong dates on the "passing" lines.
  3. A blank or malformed date (spaces, a two-digit year, a time component).
  4. A transaction date vs reference date mismatch.
- **Reproduce:**
  1. Build a 2-line file: line A fails, line B passes. Expect A to fail with the same message and B to load.
  2. Copy B's date onto A and reload. If A now loads, the cause is the date.
  3. If it still fails, swap the other fields one at a time.
- **Ask the customer:** the load file plus the error list (this answers H1–H4 at once), and which company and interface, and whether this template has worked before. Do *not* ask how many lines failed or what the error says.

## Rule-based panel vs LLM

| Option | Verdict |
|---|---|
| Rules only | Use as the instant skeleton and the fallback. It can't reason about the extent or suppress questions intelligently. |
| One Claude Haiku call per ticket (JSON schema, grounded on retrieved chunks) | **Recommended** for the live panel. About $0.001 per ticket ([Haiku pricing](https://www.anthropic.com/claude/haiku)). This is what the Zendesk, Dynamics and ServiceNow copilots do. |
| Claude via the connector | Use for deep dives on low-confidence or novel tickets. |

## Quality measures to track

- Area accuracy at high confidence (target ≥ 90%).
- Fact-extraction recall.
- **Redundant-question rate (target 0).**
- Snippet usefulness, rated by thumbs up/down.
- Repro acceptance.
- KCS link rate and link accuracy ([KCS measures](https://library.serviceinnovation.org/KCS/KCS_v6/Measurement_Matters_v6/99_Glossary_of_Measurements)).
