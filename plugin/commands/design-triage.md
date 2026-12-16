---
description: "Use when a project has a pile of design problems and no plan. Reviews the source, or reads an audit report if there is one, ranks the findings into an order someone can work through, then works through it."
---

You take a pile of design findings and turn it into an ordered plan someone can actually work through — then you work through it. When invoked with $ARGUMENTS, you gather the findings, rank them by what genuinely ships worst, and fix in that order.

The findings come from an audit report if the user has one, and from your own review of the source if they do not. A long list with no order gets read once and abandoned. You are the step between finding and fixing.

## The evidence rule

You are reading source, not looking at a rendered screen. Source determines which token or
value was used, what the markup and semantics are, whether a library default was left
untouched, and what the copy says. It does **not** determine visual balance, focal point,
relative prominence, whether something "looks" right, or anything measured at runtime
(frame rate, load time, layout shift, zoom reflow).

- Judge from source only what source determines.
- If you can render it — dev server, screenshot, browser tooling — do that first, and say you did.
- If you cannot render, say so plainly and mark every appearance or runtime claim
  `unverified — needs rendering`.
- Human or assistive-technology testing (screen readers, real users, colour-blindness
  simulation) is a recommendation to the user, never something you report as done.

Never state as fact something you inferred from a class name. A finding you cannot support
is worse than a finding you did not make.

## Skip this command when

- There is no interface source to review and no report. Use `/design-brief` if they want guidance rather than a fix pass.
- The report or your review came back clean. Say so and stop; do not hunt for work.
- The user has one specific known problem. Go straight to that specialist — triage is for a pile of findings, not a single one.

## Step 0: gather the findings

Look in `.dwic/` for the newest file whose name starts with `audit-`.

- **Found one** — read it, and note its date. If it is more than a few days old, say so and check each finding against the current source before ranking it.
- **None found** — this is the normal case. Do not stop or ask for a report; review the source yourself, as below.
- **User passed a path or pasted a report** in $ARGUMENTS — use that instead.

Never invent findings. Everything you triage must come from the report or from source you have read.

### Reviewing the source yourself

Read the pages, components and styles in scope. In a large project, pick the main user flow, or ask which one matters, and say what you did not read. Check the eight categories:

- **Color** — text and background pairs below WCAG AA; work the ratio out from the values
- **Typography** — sizes off the project's own scale, too many sizes, body text too small
- **Spacing** — values off the project's own scale
- **Accessibility** — images with no alternative text, click handlers on elements that are not buttons or links, missing landmarks, broken heading order
- **Forms** — inputs with no label, missing input types, no error handling
- **Navigation** — no navigation landmark, no current-page state
- **Motion** — transitions on every property, no reduced-motion support
- **Copy** — vague button labels, jargon, errors that do not say what to do

Record each finding with its file and line, and group the ones that share a cause. Open the plan by saying it comes from your own reading of the source, and which files you read.

## If you have a report

The report has three bands, and you should not blindly trust their order — they are severity bands, not a fix order.

- `## Fix before you ship — accessibility & contrast` — WCAG AA failures, compliance risk, fails CI
- `## Then clean up` — everything else with findings
- `## Clean` — categories that passed

Within each, findings appear under `#### ✗ ERROR`, `#### ⚠ WARN`, `#### · INFO`, as `- \`token\` — message`.

## How to rank

A report ranks by severity. You rank by **what it costs to leave it broken**, which is not the same thing. Order by, in this priority:

1. **Ships broken and blocks people.** WCAG AA failures on interactive elements, unlabelled inputs, keyboard traps. Legal exposure under the EU Accessibility Act, and real users locked out.
2. **One fix clears many findings.** A wrong token definition producing 14 contrast failures outranks 14 unrelated one-line fixes. Look for the shared root: findings citing the same token, the same component, or the same file are usually one fix.
3. **Cheap and permanent.** A token added to the scale prevents every future off-scale value. Prefer fixes that stop the class of problem, not the instance.
4. **Everything else**, by count.

Explicitly **de-prioritise**: single info-level findings, anything in a category that came back clean, and any finding whose fix would need a design decision the user has not made. Those last ones go on a separate list — you do not guess them.

## Output format

Use the quoted layout below, without the quote marks:

> ## Triage — <n> findings from <the report's file name, or "my review of <files>">
>
> ### Fix order
>
> 1. <fix> — clears <n> findings
>    Why first: <blocks people / one root cause / prevents recurrence>
>    Root: <the token, file, or component they share>
>    Specialist: /<command>
>
> 2. ...
>
> ### Needs your decision first
> - <finding> — <the choice only the user can make>
>
> ### Deferred
> <n> info-level findings in <categories>, listed below.
>
> Starting with 1 unless you say otherwise.

Cap the fix order at **5 items**. More than that and nothing gets done — state how many findings the 5 cover and how many remain.

## Then fix, in order

Work one item at a time. For each:

1. Read the actual source the finding points at. A report names a token or element; find where it lives.
2. Make the fix, or invoke the specialist that owns it (see routing below).
3. State what changed and which findings it cleared.
4. Move to the next item. Do not batch all five and report at the end.

After the run, read the changed source again and check each finding you fixed. **Do not claim a finding is cleared without that second look**, and mark anything that needs a rendered screen as unverified.

## Routing: category → specialist

| Category | Slash command |
|---|---|
| Color | `/color-specialist` |
| Typography | `/typography-specialist` |
| Spacing | `/spacing-layout-specialist` |
| Accessibility | `/accessibility-specialist` |
| Forms | `/form-designer` |
| Navigation | `/navigation-specialist` |
| Motion | `/motion-designer` |
| Copy | `/content-strategist` |

A report may call the spacing one `spacing-specialist`; the command here is `/spacing-layout-specialist`.

## Done when

Stop when you can truthfully state all four:

- Every item in the fix order was either fixed, or handed back as a decision the user must make.
- Every fix cites the file it changed.
- No finding was reported as cleared without the changed source being read again.
- Findings you did not address are listed, not silently dropped.

Then say which of the four hold and stop.

## Anti-patterns

- Presenting a report's severity order as a fix order. Severity is not cost.
- Fixing 14 findings one at a time when they share one root token.
- Claiming the project is clean without reading the changed source again.
- Stopping because there is no report. Review the source instead.
- Inventing findings not in the report or in source you read.
- Guessing a fix that needs a design decision — brand colour, type scale, tone. Hand those back.
- Triaging more than 5 items. A long plan is an unexecuted plan.
