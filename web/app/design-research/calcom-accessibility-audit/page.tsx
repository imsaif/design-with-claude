import Link from "next/link";
import { Nav } from "@/components/skills/Nav";
import { Footer } from "@/components/skills/Footer";
import styles from "../research.module.css";
import d from "../after-your-design-becomes-code/drift.module.css";
import t from "./teardown.module.css";

const SITE_URL = "https://www.designwithclaude.com";
const PAGE_PATH = "/design-research/calcom-accessibility-audit";
const PAGE_URL = `${SITE_URL}${PAGE_PATH}`;
const PAGE_TITLE = "What an accessibility audit finds in Cal.com’s open-source code";
const PAGE_DESCRIPTION =
  "We ran one command over Cal.diy, the open-source edition of Cal.com, and checked every finding by hand. Most were real, a few were not, and the most serious problem on the booking page was one the tool missed.";
const DATE_PUBLISHED = "2026-12-03";

const COMMIT = "ae027bb70e694e2d2c44569f398d6cbcee0389b1";
const REPO_URL = "https://github.com/calcom/cal.diy";
const src = (path: string, line?: number) => `${REPO_URL}/blob/${COMMIT}/${path}${line ? `#L${line}` : ""}`;
const WCAG_CONTRAST = "https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html";
const WCAG_NAME = "https://www.w3.org/WAI/WCAG22/Understanding/name-role-value.html";
const WCAG_KEYBOARD = "https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html";

export const metadata = {
  title: `${PAGE_TITLE} · Design Research · designwithclaude`,
  description: PAGE_DESCRIPTION,
  alternates: { canonical: PAGE_PATH },
  openGraph: {
    title: `${PAGE_TITLE} · designwithclaude`,
    description: PAGE_DESCRIPTION,
    url: PAGE_URL,
    type: "article",
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "Article",
  headline: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  author: { "@type": "Person", name: "Imran Mohammed" },
  publisher: { "@type": "Organization", name: "designwithclaude" },
  datePublished: DATE_PUBLISHED,
  dateModified: DATE_PUBLISHED,
  isPartOf: { "@type": "CreativeWorkSeries", name: "Design Research", url: `${SITE_URL}/design-research` },
  url: PAGE_URL,
};

const ext = { target: "_blank", rel: "noopener noreferrer" } as const;

// Each finding was checked by hand in the source at COMMIT.
const FINDINGS = [
  {
    where: "Booking page",
    what: "Duration picker arrows",
    problem:
      "The two scroll buttons contain only a chevron icon and have no name, so a screen reader announces “button” and nothing else.",
    file: "apps/web/modules/bookings/components/event-meta/Duration.tsx",
    line: 107,
  },
  {
    where: "Booking page",
    what: "Number of occurrences",
    problem: "For recurring events, the field that sets how many times the event repeats has no label at all.",
    file: "apps/web/modules/bookings/components/event-meta/Occurences.tsx",
    line: 115,
  },
  {
    where: "Booking form",
    what: "Remove a guest",
    problem:
      "The button that removes an extra guest is an X icon with no name. It has a tooltip, but a tooltip only shows on hover and doesn’t name the button.",
    file: "apps/web/modules/form-builder/components/Components.tsx",
    line: 279,
  },
  {
    where: "App sidebar",
    what: "Search",
    problem: "The button that opens the command bar holds only a search icon.",
    file: "apps/web/modules/shell/Kbar.tsx",
    line: 371,
  },
  {
    where: "App banner",
    what: "Resend email",
    problem:
      "The “resend” action in the unverified-email banner is a link with no destination, so it can’t be reached with the Tab key.",
    file: "apps/web/modules/users/components/VerifyEmailBanner.tsx",
    line: 26,
  },
];

const SCORE = [
  { label: "Real problems", value: 50, kind: "real" },
  { label: "Depends on how the code is used", value: 10, kind: "unclear" },
  { label: "Wrong", value: 1, kind: "wrong" },
] as const;

const MISSES = [
  "It counted five endless animations in one stylesheet. There are two, both loading spinners.",
  "It flagged two unlabelled navigation menus that are really one menu in a desktop and a mobile version.",
  "Where a visible label exists but isn’t connected to its field, it said to add a label. The fix is to connect the one that’s there.",
  "It flagged components that nothing in Cal.diy uses, and shared components whose label comes from the code that uses them.",
  "It missed two more icon-only buttons, and the duration options described above.",
];

export default function CalcomAccessibilityAudit() {
  const total = SCORE.reduce((n, s) => n + s.value, 0);
  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <Nav />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <main id="main-content" className={styles.page}>
        <Link href="/design-research" className={styles.back}>
          ← Design Research
        </Link>
        <p className={styles.eyebrow}>Teardown &middot; December 2026</p>
        <h1 className={styles.title}>{PAGE_TITLE}</h1>
        <p className={styles.lede}>
          Cal.com published its scheduling app as open source, now called Cal.diy, the community edition for people who
          host it themselves. Its booking page is seen by people who never chose to use it. We ran one command over that
          code and then read every finding in the source, to see what an automated audit gets right, what it gets wrong,
          and what it misses.
        </p>
        <div className={styles.meta}>
          <span>By <b>Imran Mohammed</b></span>
          <span>3 December 2026</span>
        </div>

        <section className={styles.section}>
          <h2 className={styles.sectionHead}>The short version</h2>
          <p className={styles.caption}>
            The audit raised {total} accessibility, navigation, motion and copy findings. We checked each one by hand:
          </p>
          <figure className={d.viz}>
            <span className={d.vlabel}>{total} findings, checked by hand</span>
            <div className={t.bar} role="img" aria-label={SCORE.map((s) => `${s.value} ${s.label.toLowerCase()}`).join(", ")}>
              {SCORE.map((s) => (
                <span key={s.kind} className={`${t.seg} ${t[s.kind]}`} style={{ flexGrow: s.value }} />
              ))}
            </div>
            <ul className={t.key}>
              {SCORE.map((s) => (
                <li key={s.kind}>
                  <span className={`${t.dot} ${t[s.kind]}`} aria-hidden="true" />
                  <b>{s.value}</b> {s.label}
                </li>
              ))}
            </ul>
            <figcaption className={d.vcap}>
              &ldquo;Depends&rdquo; means the problem only exists if the code that uses a shared component leaves out a label.
            </figcaption>
          </figure>
          <p className={styles.caption}>
            Separately, the colour check found one text colour that fails contrast across much of the app. The most
            serious problem on the booking page, though, came from reading the code around a finding, not from the tool.
          </p>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionHead}>The booking page</h2>
          <p className={styles.caption}>
            When an event has more than one length, invitees choose one from a row of options, with arrows to scroll it.
            The audit flagged the arrows: they have no name, so a screen reader user hears &ldquo;button&rdquo; twice and
            doesn&rsquo;t know what either does.
          </p>
          <p className={styles.caption}>
            Reading the code around them showed something worse. Each length is a list item that responds to a click and
            nothing else. It has no button role and can&rsquo;t receive focus, so someone using a keyboard can&rsquo;t
            choose a length at all (<a href={WCAG_KEYBOARD} {...ext}>WCAG 2.1.1</a>). The audit didn&rsquo;t catch this,
            because nothing about the element is missing on paper. It&rsquo;s the wrong element.
          </p>
          <p className={styles.caption}>
            Hosted Cal.com has already fixed this. On a test booking page there on 3 December 2026, each length was a
            real button that the keyboard reaches and a screen reader announces as selected. The open-source edition
            still has the version below. The scroll arrows have no name in either. We&rsquo;ve{" "}
            <a href="https://github.com/calcom/cal.diy/issues/30664" {...ext}>reported both to Cal.diy</a>.
          </p>
          <figure className={d.viz}>
            <span className={d.vlabel}>The duration options, in the code</span>
            <div className={d.diff}>
              <p className={d.del}>{`<li`}</p>
              <p className={d.add}>{`  onClick={() => setSelectedDuration(duration)}`}</p>
              <p className={d.del}>{`  className="... cursor-pointer ...">`}</p>
              <p className={d.del}>{`  <div>{getDurationFormatted(duration, t)}</div>`}</p>
              <p className={d.del}>{`</li>`}</p>
            </div>
            <figcaption className={d.vcap}>
              Lightly trimmed from{" "}
              <a href={src("apps/web/modules/bookings/components/event-meta/Duration.tsx", 121)} {...ext}>
                Duration.tsx
              </a>
              . A <code>&lt;button&gt;</code> would get focus, the Enter key and a role for free.
            </figcaption>
          </figure>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionHead}>One grey, used everywhere</h2>
          <p className={styles.caption}>
            The theme has a &ldquo;muted&rdquo; text colour for secondary information. On a white background
            it reaches 2.54:1. WCAG asks for 4.5:1 for normal text (<a href={WCAG_CONTRAST} {...ext}>1.4.3</a>). The class
            that applies it appears in 57 files, including the booking details page.
          </p>
          <figure className={d.viz}>
            <span className={d.vlabel}>The muted colour against what WCAG asks for</span>
            <div className={t.swatches}>
              <div className={t.swatch}>
                <p style={{ color: "#9ca3b0" }}>Secondary details, in the muted grey.</p>
                <span>Cal.diy muted &middot; #9ca3b0 &middot; 2.54:1</span>
              </div>
              <div className={t.swatch}>
                <p style={{ color: "#6b7280" }}>Secondary details, in the muted grey.</p>
                <span>A grey that passes &middot; #6b7280 &middot; 4.83:1</span>
              </div>
            </div>
            <figcaption className={d.vcap}>
              Declared in{" "}
              <a href={src("packages/config/theme/tokens.css", 307)} {...ext}>
                tokens.css
              </a>
              . Ratios calculated on white. Changing the one colour fixes every place that uses it.
            </figcaption>
          </figure>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionHead}>Buttons with no name</h2>
          <p className={styles.caption}>
            Most of the real findings were the same problem: a button that holds only an icon, with no label for screen
            readers (<a href={WCAG_NAME} {...ext}>WCAG 4.1.2</a>). These are the ones people meet most often.
          </p>
          <div className={d.tableWrap}>
            <table className={d.table}>
              <caption className={d.tableCap}>Strongest findings, checked in the source</caption>
              <thead>
                <tr>
                  <th scope="col">Where</th>
                  <th scope="col">What</th>
                  <th scope="col">The problem</th>
                </tr>
              </thead>
              <tbody>
                {FINDINGS.map((f) => (
                  <tr key={f.file + f.line}>
                    <th scope="row">{f.where}</th>
                    <td>
                      <a href={src(f.file, f.line)} {...ext}>
                        {f.what}
                      </a>
                    </td>
                    <td>{f.problem}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className={styles.caption}>
            Each of these is a one-line fix: an <code>aria-label</code> on the button, a label on the field, or a real
            button in place of the link.
          </p>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionHead}>Where the tool was wrong</h2>
          <p className={styles.caption}>
            An audit that reads code can&rsquo;t see the rendered page, and it showed. These are fixed or being fixed in
            dwic:
          </p>
          <ul className={d.list}>
            {MISSES.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
          <p className={styles.caption}>
            Two earlier problems are already fixed. On the first run, the colour check raised 14 errors, 12 of them wrong, and a
            demo page of country flags produced 251 identical errors. The version used here handles both.
          </p>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionHead}>Run it on your own project</h2>
          <p className={styles.caption}>
            The same command works on any project folder. It needs no account and your code stays on your computer:
          </p>
          <pre className={styles.code}>{`npx dwic-audit@1.0.0-alpha.13`}</pre>
          <p className={styles.caption}>
            Treat what it finds as a list to check, not a verdict. Then read the code around each finding, because that is
            where the booking-page problem was.
          </p>
        </section>

        <div className={styles.method}>
          <h3>Method</h3>
          <ul className={d.list}>
            <li>
              Code: <a href={`${REPO_URL}/tree/${COMMIT}`} {...ext}>calcom/cal.diy at {COMMIT.slice(0, 7)}</a> (13 November
              2026), the latest version on 3 December 2026. Cal.diy is the open-source community edition of Cal.com. Hosted
              Cal.com&rsquo;s code isn&rsquo;t public. We checked only the duration picker there, on a test booking page,
              by reading the rendered page; the other findings may or may not apply to it.
            </li>
            <li>Tool: dwic-audit 1.0.0-alpha.13, every file included.</li>
            <li>
              Every finding was opened at its line and judged real, wrong, or dependent on how the code is used. Contrast
              ratios use the WCAG formula on the colours as declared.
            </li>
            <li>
              Related: <Link href="/design-research/ai-generated-frontends">The accessibility of AI-generated UI</Link>.
            </li>
          </ul>
        </div>
      </main>

      <Footer />
    </>
  );
}
