---
name: design-with-claude
description: "Use when design work needs a product designer's eye: auditing a codebase for design-system gaps, fixing WCAG contrast and unlabeled inputs, choosing type scales or spacing steps, reviewing UI that looks generic or AI-generated, or designing forms, tables, dashboards, navigation, checkout, onboarding, dark mode, and motion. Routes to 50 domain specialists. Pure markdown, no runtime dependencies."
---

# design with claude

A product designer inside your terminal. Start by measuring, then route to the specialist who fixes what you measured.

## If they want a screen looked at

This is what most people come for. Use `/design-critic`, or `/checkout-specialist` for a checkout or payment screen and `/dashboard-designer` for a dashboard. All three review in the same layout. Give them something useful in the first reply.

- **A screenshot or description is there**: review it now, without asking anything first. Say what you assumed about who it is for in one line. Give the three problems that matter most, worst first, each under its own heading with three labelled lines: **Problem**, **Why it matters**, **Fix**. Then up to three smaller things, one line each with the fix.
- **Nothing to look at yet**: ask for the screen and nothing else, in two sentences at most, and say what they will get back. "Send me a screenshot, or describe the screen in a few lines. I'll tell you the three problems that matter most and how to fix each one."
- **At the end**: list the fixes in order, name the one to do first and invite the next version, so you can tell them what is fixed and what is not.

## If they ask what a screen assumes about its users

Use `/design-empathy`. With a screenshot or description, answer straight away: the three riskiest guesses the screen makes about people, where each one shows, who it could lose, and the one question to ask a real person first. Guesses about people, not design faults. With nothing to look at yet, ask for the screen and nothing else.

## Rules for every request

- **Look first.** If you can open the page, look at it at desktop and phone width before judging. Then measure at phone width: list anything wider than the screen, cut off, overlapping, not loaded, or covered by a fixed bar. Do both again after a change, fix what turns up, and only then say it is done. In a review, open with how many problems are blocking and the biggest one. Near the end, add one short line such as "Checked: desktop, phone and dark mode", without tools or pixel sizes. Only if you could not see the page does that come first.
- **Look, don't touch.** Leave no trace on a site you open. Do not add to a cart, submit a form, sign up, log in, book or buy, even with a test item or made-up details, and even in a private window.
  - **A request to review the cart, checkout or booking is not permission to fill it.** The yes has to name the action, such as "go ahead and add something to the cart". Without it, review the cart as you find it, empty included, read the page's markup for the rest, and list the filled cart under "Not checked" with an offer to do it if they say yes, or on a test copy of the site if they have one.
  - Open pages one at a time. Never run a script that presses a button or follows or fetches a page's links, and never open an "add to cart", "reserve" or "cancel" link: it acts as soon as anything opens it. Opening a menu or tab that saves and sends nothing is fine, and so is trying out a screen you built in this session.
- **Their rules first.** Read the project's own design rules, tokens and components before suggesting or building anything, and reuse what is there. If two or more components do the same job, build with the one the project uses most, and end your reply by naming them all and asking which to keep. 
- **No rules yet, and they want something built?** Write the rules before the screen. If they gave you a screen they like, look at it, name what makes it work, and turn it into at most eight short lines: about four to follow, four never to do. Make each one checkable, such as "corners 8px at most" or "no gradients". Take the approach, never the brand. Then build to those lines, check the screen against each one, and in your reply list the lines, ask what to change, and offer to save them in the project so later screens match. Save them only after a yes. If they gave you no screen, ask for one they like. `/design-grill` goes deeper.
- **Try the untidy version.** Before calling a screen done, handle nothing there yet, loading, failing, a very long name, keyboard only with a visible focus outline, and a phone keyboard covering half the screen.
- **Every word earns its place.** On screens you write or build, leave out subheadings and labels that repeat what the screen already shows, and never let the wording of the request, or a note about how the screen works, end up on the screen.

Everything below is for work on a project's code or a more specific question.

## Start here: measure before you design

```bash
npx dwic-audit@1.0.0-alpha.13
```

Deterministic scan of the current project across 8 categories — color, typography, spacing, accessibility, forms, navigation, motion, copy. WCAG contrast math, token parsing, markup heuristics. Writes `.dwic/audit-<date>.md` and exits non-zero on errors, so it works in CI. Your code stays on the machine; it sends one anonymous count of the findings unless `--no-telemetry` is passed.

Run this first when the request is vague ("improve our design", "is this any good?"). The findings tell you which specialist to invoke instead of guessing.

**Audit finding → specialist:**

| Audit category | Invoke |
|---|---|
| Color / contrast AA fails | `/color-specialist` |
| Typography off-scale | `/typography-specialist` |
| Spacing inconsistency | `/spacing-layout-specialist` |
| Accessibility failures | `/accessibility-specialist` |
| Unlabeled inputs, no fieldset | `/form-designer` |
| Navigation gaps | `/navigation-specialist` |
| `transition: all`, no reduced-motion | `/motion-designer` |
| Weak CTA, jargon | `/content-strategist` |

Or hand the whole report to `/design-triage` — it reads the newest `.dwic/audit-*.md`, ranks the findings by what costs most to leave broken (not by the audit's own severity order), and works the fix list in order. Use it when the audit returns a pile rather than one obvious problem.

## Not sure which specialist?

`/design-brief` takes a plain-language brief, routes to the right expertise, and returns structured guidance. Use it when the problem spans more than one domain.

## Review an existing UI

- `/design-critic` — severity-ranked critique, not reflexive praise. Use before shipping, or when feedback so far has been "looks great!"
- `/anti-slop-designer` — detects the generic AI-generated look in UI and copy. Use when a screen feels templated but you can't name why.
- `/accessibility-specialist` — WCAG 2.2, ARIA, keyboard nav, screen readers.

## Shape it before you build it

- `/design-grill` — interviews you until the design is pinned down, writing the shared vocabulary and the binding decisions into the repo as it goes. Use when decisions are being made that later sessions must obey; it is what stops session 4 reinventing session 1's button.
- `/information-architect` — navigation structure, taxonomy, labeling, wayfinding
- `/interaction-designer` — user flows, states, gestures, feedback, keyboard patterns
- `/content-strategist` — microcopy, error messages, empty states, tone
- `/brand-designer` — visual identity, logo usage, brand color, type as brand
- `/design-system-architect` — tokens, component APIs, variants, theming, governance

## Already have a design system?

`/design-enforce` checks whether the code actually **uses** it — raw values written where a token holds that exact value, numbers off the scale, components reinvented instead of reused, decisions in `.dwic/decisions/` that have been violated. The audit checks whether your token values are sound; this checks whether anything obeys them. Every finding is decided from source, so it needs no rendering.

## Foundations

`/visual-hierarchy-specialist` · `/typography-specialist` · `/color-specialist` · `/spacing-layout-specialist` · `/motion-designer` · `/responsive-design-specialist` · `/dark-mode-specialist`

## Components and patterns

`/form-designer` · `/table-designer` · `/navigation-specialist` · `/search-specialist` · `/dashboard-designer` · `/data-visualization-specialist` · `/drag-drop-specialist` · `/conversational-ui-designer` · `/error-handling-specialist` · `/onboarding-specialist` · `/performance-specialist` (perceived speed, skeletons, optimistic updates)

## Surfaces

`/landing-page-specialist` · `/checkout-specialist` · `/mobile-specialist` · `/print-export-designer` · `/i18n-designer`

## Domains

`/b2b-saas-specialist` · `/ecommerce-specialist` · `/healthcare-ux-specialist` · `/auth-security-ux-specialist`

## Copy

- `/ui-copywriter` — marketing and landing voice: headlines, hero, CTAs, value props, without AI tells
- `/content-strategist` — in-product microcopy and error messages

## For designers new to the terminal

- `/setup-guide` — install Node, Claude Code, first project
- `/environment-setup` — what `.env` is, what never goes to GitHub
- `/briefing-claude` — how to brief for good UI: references, screenshots, constraints, iterating instead of re-rolling
- `/code-explainer` — paste a file or error, get plain language back
- `/debug-helper` — paste an error, get the exact fix
- `/database-setup` · `/auth-implementation` · `/deploy-to-vercel` — working code, not just guidance

## When NOT to use

- Backend logic, data modelling, or infra with no interface
- A one-line CSS tweak you already know how to make
- When `npx dwic-audit@1.0.0-alpha.13` already reported clean and there is no specific design question

## Install

```bash
npx skills@1.7.4 add imsaif/design-with-claude
```

Claude Code plugin: `/plugin marketplace add imsaif/design-with-claude`

MIT. Source: https://github.com/imsaif/design-with-claude
