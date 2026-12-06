// Pricing: the blend is free and this page says so plainly. The paid plans are
// listed with their prices, but they are not open yet: their call to action is
// a non-interactive "Coming soon", never a checkout. Nothing is charged today.
import type { SiteConfig } from "../../lib/site-config";
import { uiStringsFor } from "../../lib/ui-strings";
import { SiteFooter, SiteHeader } from "../site/SiteChrome";
import { Faq, Prose, SectionBlock, type PageContent } from "./Blocks";

type PlanPrice = { main: string; suffix?: string; note?: string };
type Plan = {
  id: string;
  name: string;
  kind: "free" | "paid" | "pack";
  recommended?: boolean;
  tagline?: string;
  runs?: string;
  monthly?: PlanPrice;
  features?: string[];
  cta: { label: string; href?: string };
};

type PricingContent = PageContent & { plans?: Plan[] };

type Props = {
  route: { path: string };
  content: PricingContent;
  config: SiteConfig;
};

function PlanCard({ plan }: { plan: Plan }) {
  return (
    <article className="pr-card pr-card-lead" id={`plan-${plan.id}`}>
      <div className="pr-card-head">
        <h3 className="pr-name">{plan.name}</h3>
      </div>
      {plan.tagline ? <p className="pr-tagline">{plan.tagline}</p> : null}

      <div className="pr-prices">
        {plan.monthly ? (
          <p className="pr-price">
            <span className="pr-amount">{plan.monthly.main}</span>
            {plan.monthly.suffix ? <span className="pr-suffix">{plan.monthly.suffix}</span> : null}
          </p>
        ) : null}
        {plan.monthly?.note ? <p className="pr-note">{plan.monthly.note}</p> : null}
      </div>

      {plan.cta.href ? (
        <a
          className={plan.kind === "free" ? "btn btn-quiet pr-cta" : "btn btn-primary pr-cta"}
          href={plan.cta.href}
        >
          {plan.cta.label}
        </a>
      ) : (
        <span className="pr-soon">{plan.cta.label}</span>
      )}

      {plan.runs ? <p className="pr-runs">{plan.runs}</p> : null}

      {plan.features?.length ? (
        <ul className="pr-list">
          {plan.features.map((feature) => (
            <li key={feature}>{feature}</li>
          ))}
        </ul>
      ) : null}
    </article>
  );
}

export default function PricingPage({ route, content, config }: Props) {
  const language = config.language || "en";
  const t = uiStringsFor(language);
  const sections = content.sections ?? [];
  const plans = content.plans ?? [];

  return (
    <>
      <SiteHeader config={config} currentPath={route.path} language={language} />
      <main id="main">
        <section className="field-band band-short">
          <div className="wrap">
            <h1>{content.h1}</h1>
            {content.heroText ? (
              <p className="lede">
                <Prose text={content.heroText} />
              </p>
            ) : null}
            {content.ctas?.length ? (
              <p className="pr-hero-ctas">
                {content.ctas.map((cta) => (
                  <a
                    key={cta.label}
                    className={cta.primary ? "btn btn-primary" : "btn btn-quiet"}
                    href={cta.href}
                  >
                    {cta.label}
                  </a>
                ))}
              </p>
            ) : null}
          </div>
        </section>

        {sections.map((section, index) =>
          section.id === "plans" ? (
            <section className="band" id="plans" key={section.id}>
              <div className="wrap">
                <div className="pr-head">
                  <h2>{section.title}</h2>
                  {section.body ? (
                    <p className="pr-lede">
                      <Prose text={section.body} />
                    </p>
                  ) : null}
                </div>
                <div className="pr-grid">
                  {plans.map((plan) => (
                    <PlanCard key={plan.id} plan={plan} />
                  ))}
                </div>
              </div>
            </section>
          ) : (
            <SectionBlock key={section.id} section={section} index={index} />
          ),
        )}

        <Faq items={content.faq ?? []} title={t.faqTitle} />
      </main>
      <SiteFooter config={config} currentPath={route.path} language={language} />
    </>
  );
}
