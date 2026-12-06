// Rendering pieces shared by the pages: approved copy in, markup out.
// Markdown links ([contact page](/contact/)) and **bold** are the only markup
// the content files use.
import type { ReactNode } from "react";

export type Cta = { label: string; href: string; primary?: boolean };
/** A section's points: a titled card, or one plain line (the pricing comparison). */
export type Item = { title?: string; body?: string } | string;
export type Step = { title?: string; body?: string };
export type TableBlock = {
  caption?: string;
  columns?: (string | { label?: string; key?: string })[];
  rows?: (string[] | Record<string, unknown>)[];
};
export type Section = {
  id: string;
  title: string;
  body?: string;
  items?: Item[];
  steps?: Step[];
  table?: TableBlock;
  image?: { src: string; alt?: string; caption?: string };
};
export type FaqItem = { question: string; answer: string };
export type PageContent = {
  title?: string;
  description?: string;
  h1?: string;
  heroText?: string;
  eyebrow?: string;
  ctas?: Cta[];
  sections?: Section[];
  faq?: FaqItem[];
  closingText?: string;
  lastCheckedAt?: string;
  schema?: unknown;
};

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;
const BOLD = /\*\*([^*]+)\*\*/g;

/** A sentence of approved copy, with its links and bold runs as markup. */
export function Prose({ text }: { text: string }) {
  const links: ReactNode[] = [];
  let rest = text;
  let match: RegExpExecArray | null;
  const pieces: ReactNode[] = [];
  let last = 0;
  LINK.lastIndex = 0;
  while ((match = LINK.exec(text)) !== null) {
    if (match.index > last) pieces.push(bold(text.slice(last, match.index), pieces.length));
    pieces.push(
      <a key={`l${match.index}`} href={match[2]}>
        {match[1]}
      </a>,
    );
    last = match.index + match[0].length;
  }
  if (last < text.length) pieces.push(bold(text.slice(last), pieces.length));
  rest = "";
  void rest;
  void links;
  return <>{pieces}</>;
}

function bold(text: string, keyBase: number): ReactNode {
  const out: ReactNode[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  BOLD.lastIndex = 0;
  while ((match = BOLD.exec(text)) !== null) {
    if (match.index > last) out.push(text.slice(last, match.index));
    out.push(<strong key={`b${keyBase}-${match.index}`}>{match[1]}</strong>);
    last = match.index + match[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out.length === 1 ? out[0] : <span key={`s${keyBase}`}>{out}</span>;
}

function columnLabel(column: string | { label?: string; key?: string }): string {
  if (typeof column === "string") return column;
  return column.label ?? column.key ?? "";
}

function cellText(row: string[] | Record<string, unknown>, column: string, index: number): string {
  if (Array.isArray(row)) return String(row[index] ?? "");
  const value = row[column] ?? row[column.toLowerCase()] ?? row[column.replace(/\s+/g, "")];
  return value == null ? "" : String(value);
}

/** A real table from a content block; the checked date prints once beside it. */
export function DataTable({ table, lastCheckedAt }: { table: TableBlock; lastCheckedAt?: string }) {
  const columns = table.columns ?? [];
  const rows = table.rows ?? [];
  return (
    <figure className="table-figure">
      <table className="table">
        {table.caption ? <caption>{table.caption}</caption> : null}
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={columnLabel(column)} scope="col">
                {columnLabel(column)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              {columns.map((column, columnIndex) => (
                <td key={columnLabel(column)}>{cellText(row, columnLabel(column), columnIndex)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {lastCheckedAt ? (
        <figcaption className="table-checked">
          Checked <time dateTime={lastCheckedAt}>{formatDate(lastCheckedAt)}</time>
        </figcaption>
      ) : null}
    </figure>
  );
}

export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

/** One section of approved copy, in the shape its content has. */
export function SectionBlock({ section, index }: { section: Section; index: number }) {
  const tone = index % 2 === 1 ? "band band-paper" : "band";
  return (
    <section className={tone} id={section.id}>
      <div className="wrap">
        <div className="split-5-7">
          <div className="section-head">
            <h2>{section.title}</h2>
          </div>
          <div className="section-body">
            {section.body ? (
              <p className="prose">
                <Prose text={section.body} />
              </p>
            ) : null}
            {section.steps?.length ? (
              <ol className="steps">
                {section.steps.map((step, stepIndex) => (
                  <li key={stepIndex}>
                    {step.title ? <h3>{step.title}</h3> : null}
                    {step.body ? (
                      <p>
                        <Prose text={step.body} />
                      </p>
                    ) : null}
                  </li>
                ))}
              </ol>
            ) : null}
            {section.items?.length ? (
              section.items.every((item) => typeof item === "string") ? (
                <ul className="item-list">
                  {section.items
                    .filter((item): item is string => typeof item === "string")
                    .map((item, itemIndex) => (
                      <li key={itemIndex}>
                        <Prose text={item} />
                      </li>
                    ))}
                </ul>
              ) : (
                <div className="item-grid">
                  {section.items.map((item, itemIndex) => {
                    if (typeof item === "string") {
                      return (
                        <p className="item" key={itemIndex}>
                          <Prose text={item} />
                        </p>
                      );
                    }
                    return (
                      <div className="item" key={itemIndex}>
                        {item.title ? <h3>{item.title}</h3> : null}
                        {item.body ? (
                          <p>
                            <Prose text={item.body} />
                          </p>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )
            ) : null}
            {section.table ? <DataTable table={section.table} lastCheckedAt={undefined} /> : null}
            {section.table ? (
              <p className="table-note">
                Sam and Alex are placeholder names showing what each method does to a pair; they are not real people.
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}

/** The questions once the page has made its case. */
export function Faq({ items, title }: { items: FaqItem[]; title: string }) {
  if (!items.length) return null;
  return (
    <section className="band" id="questions">
      <div className="wrap">
        <div className="split-4-8">
          <div className="section-head">
            <h2>{title}</h2>
          </div>
          <div className="section-body">
            {items.map((item) => (
              <details className="faq-item" key={item.question}>
                <summary>{item.question}</summary>
                <p>
                  <Prose text={item.answer} />
                </p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/** The page's last band: one action, in the tool's own verb, back to the tool. */
export function ClosingBand({ title, body, label }: { title: string; body?: string; label: string }) {
  return (
    <section className="band band-closing" id="blend">
      <div className="wrap closing">
        <h2>{title}</h2>
        {body ? <p>{body}</p> : null}
        <a className="btn btn-primary closing-btn" href="#blender">
          {label}
        </a>
      </div>
    </section>
  );
}
