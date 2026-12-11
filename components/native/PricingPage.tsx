import type { PageContent } from "@/lib/content";
import type { SiteConfig } from "@/lib/site-config";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";

import { RichText } from "./PageSections";

type PricingProps = {
  content: PageContent;
  config: SiteConfig;
  language?: string;
};

type TableRow = { cells?: string[] };
type TableShape = {
  caption?: string;
  columns?: string[];
  rows?: TableRow[];
  lastCheckedAt?: string;
};

type Plan = {
  key: string;
  name: string;
  price: string;
  priceNote: string;
  priceMeta?: string;
  copy: string;
  points: string[];
  action: { label: string; href: string; product: string } | null;
  lead: boolean;
};

/** The paid ways in, in the contract's own numbers. */
const PAID: Record<string, { price: string; note: string; meta?: string; points: string[] }> = {
  pro: {
    price: "$8",
    note: "/ month",
    meta: "or $80 a year, billed yearly ($6.67 a month)",
    points: ["590 cloud generations a month", "Results from the cloud, not your device", "Every format in the tool", "Cancel anytime"],
  },
  "pro-annual": {
    price: "$80",
    note: "/ year",
    meta: "billed yearly, $6.67 a month",
    points: ["590 cloud generations a month", "One payment a year", "Every format in the tool", "Cancel anytime"],
  },
  pack: {
    price: "$3.99",
    note: "once",
    meta: "no renewal, credits never expire",
    points: ["140 cloud generations", "Nothing renews", "Every format in the tool", "No subscription"],
  },
};

const FREE_POINTS = ["Every tool, on your device", "No sign-in to blend", "No limit on local blends", "0 cloud generations"];

function cellText(section: { body?: unknown } | undefined): string {
  return typeof section?.body === "string" ? section.body : "";
}

export function PricingPage({ content, config, language }: PricingProps) {
  const t = uiStringsFor(language ?? config.language);
  const sections = content.sections ?? [];
  const plansSection = sections.find((s) => s.id === "plans");
  const comparison = sections.find((s) => s.id === "comparison");
  const faqSection = sections.find((s) => s.id === "faq");
  const table = (comparison?.table ?? undefined) as TableShape | undefined;
  const columns = table?.columns ?? [];
  const rows = (table?.rows ?? []).filter((row) => (row.cells ?? []).length > 0);

  const paidPlans: Plan[] = (["pro", "pro-annual", "pack"] as const).map((id) => {
    const spec = PAID[id];
    const label = (content.ctas ?? []).find((c) => c.product === id)?.label;
    const free = (plansSection?.items ?? []).find((item) =>
      id === "pack" ? /pack/i.test(item.title) : /pro/i.test(item.title),
    );
    return {
      key: id,
      name: id === "pro" ? "Pro" : id === "pro-annual" ? "Pro, billed yearly" : "Credit pack",
      price: spec.price,
      priceNote: spec.note,
      priceMeta: spec.meta,
      copy: free?.body ?? "",
      points: spec.points,
      action: { label: label ?? "Subscribe", href: `/api/pay/checkout?plan=${id}`, product: id },
      lead: id === "pro",
    };
  });

  return (
    <>
      <SiteHeader config={config} language={language} />
      <main id="main">
        <section className="pg-hero pg-hero--paper">
          <div className="pg-container pg-hero-inner">
            <h1 className="pg-h1">{content.h1}</h1>
            {content.heroText ? (
              <p className="pg-lede">
                <RichText text={content.heroText} />
              </p>
            ) : null}
          </div>
        </section>

        <section className="pg-sec" id="plans" aria-labelledby="plans-h">
          <div className="pg-container pg-sec-inner">
            <h2 className="pg-h2" id="plans-h">
              {plansSection?.title ?? "Plans"}
            </h2>
            {cellText(plansSection) ? <p className="pg-lede">{cellText(plansSection)}</p> : null}
            <p className="pg-lede">
              Already paying? Manage or cancel your subscription in the{" "}
              <a href="/api/pay/portal" data-shipsite-billing-portal="true">
                billing portal
              </a>
              .
            </p>
            <div className="plan-grid">
              <article className="plan-card">
                <h3>{t.freePlanName}</h3>
                <p className="plan-price">
                  $0<small> forever</small>
                </p>
                <ul className="plan-list">
                  {FREE_POINTS.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
                <a className="plan-free" href="/#tool">
                  {t.useFreeNow}
                </a>
              </article>
              {paidPlans.map((plan) => (
                <article className={plan.lead ? "plan-card plan-card--lead" : "plan-card"} key={plan.key}>
                  <h3>{plan.name}</h3>
                  <p className="plan-price">
                    {plan.price}
                    <small> {plan.priceNote}</small>
                  </p>
                  {plan.priceMeta ? <p className="plan-note">{plan.priceMeta}</p> : null}
                  <ul className="plan-list">
                    {plan.points.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                  {plan.action ? (
                    <a
                      className="plan-buy"
                      href={plan.action.href}
                      data-shipsite-checkout
                      data-product={plan.action.product}
                    >
                      {plan.action.label}
                    </a>
                  ) : null}
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="pg-sec pg-sec--band" id="comparison" aria-labelledby="comparison-h">
          <div className="pg-container pg-sec-inner">
            <h2 className="pg-h2" id="comparison-h">
              {comparison?.title ?? "What separates the plans"}
            </h2>
            {cellText(comparison) ? <p className="pg-lede">{cellText(comparison)}</p> : null}
            <figure className="pg-table-wrap">
              {table?.caption ? <figcaption className="pg-table-caption">{table.caption}</figcaption> : null}
              <div className="pg-table-scroll">
                <table className="pg-table">
                  <thead>
                    <tr>
                      <th scope="col"> </th>
                      {columns.map((column) => (
                        <th scope="col" key={column}>
                          {column}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => {
                      const cells = row.cells ?? [];
                      return (
                        <tr key={cells[0]}>
                          <th scope="row">{cells[0]}</th>
                          {columns.map((column, index) => (
                            <td key={column}>{cells[index + 1] ?? "—"}</td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {table?.lastCheckedAt ? (
                <p className="pg-table-note">
                  Checked <time dateTime={table.lastCheckedAt}>{table.lastCheckedAt}</time>.
                </p>
              ) : null}
            </figure>
          </div>
        </section>

        <section className="pg-sec" id="faq" aria-labelledby="faq-h">
          <div className="pg-container pg-sec-inner">
            <h2 className="pg-h2" id="faq-h">
              {faqSection?.title ?? "Billing questions"}
            </h2>
            {cellText(faqSection) ? <p className="pg-lede">{cellText(faqSection)}</p> : null}
            <div className="pg-faq-list">
              {(content.faq ?? []).map((entry) => (
                <details className="pg-faq-item" key={entry.question}>
                  <summary>{entry.question}</summary>
                  <p>
                    <RichText text={entry.answer} />
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="pg-close">
          <div className="pg-container pg-close-inner">
            <h2>Blend two names on your own device, free.</h2>
            <a className="pg-primary" href="/#tool">
              {t.blendNames}
            </a>
          </div>
        </section>
      </main>
      <SiteFooter config={config} language={language} />
    </>
  );
}

export default PricingPage;
