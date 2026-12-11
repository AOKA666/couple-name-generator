import type { PageSection, PageTable } from "@/lib/content";

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;

/** Copy that may carry markdown links renders as prose with real anchors. */
export function RichText({ text }: { text: string }) {
  const parts: Array<string | { label: string; href: string }> = [];
  let last = 0;
  const re = new RegExp(LINK.source, "g");
  let match: RegExpExecArray | null = re.exec(text);
  while (match) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    parts.push({ label: match[1], href: match[2] });
    last = match.index + match[0].length;
    match = re.exec(text);
  }
  if (last < text.length) parts.push(text.slice(last));
  return (
    <>
      {parts.map((part, index) =>
        typeof part === "string" ? (
          <span key={index}>{part}</span>
        ) : (
          <a key={index} href={part.href}>
            {part.label}
          </a>
        ),
      )}
    </>
  );
}

export function Paragraphs({ text }: { text: string }) {
  const paragraphs = String(text ?? "")
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean);
  return (
    <>
      {paragraphs.map((paragraph, index) => (
        <p key={index}>
          <RichText text={paragraph} />
        </p>
      ))}
    </>
  );
}

export function DataTable({ table }: { table: PageTable }) {
  return (
    <figure className="pg-table-wrap">
      {table.caption ? <figcaption className="pg-table-caption">{table.caption}</figcaption> : null}
      <div className="pg-table-scroll">
        <table className="pg-table">
          <thead>
            <tr>
              {table.columns.map((column) => (
                <th key={column} scope="col">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {row.cells.map((cell, cellIndex) =>
                  cellIndex === 0 ? (
                    <th key={cellIndex} scope="row">
                      {cell}
                    </th>
                  ) : (
                    <td key={cellIndex}>{cell}</td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {table.lastCheckedAt ? (
        <p className="pg-table-note">
          Checked <time dateTime={table.lastCheckedAt}>{table.lastCheckedAt}</time>
        </p>
      ) : null}
    </figure>
  );
}

export function PageSectionView({ section, plain = false }: { section: PageSection; plain?: boolean }) {
  const titleId = `${section.id}-title`;
  return (
    <section className={plain ? "pg-doc-sec" : "pg-sec"} id={section.id} aria-labelledby={titleId}>
      <div className={plain ? "pg-doc-sec-inner" : "pg-container pg-sec-inner"}>
        <h2 className={plain ? "pg-h3" : "pg-h2"} id={titleId}>
          {section.title}
        </h2>
        {section.body ? (
          <div className="pg-prose">
            <Paragraphs text={section.body} />
          </div>
        ) : null}
        {section.items?.length ? (
          <ul className="pg-items">
            {section.items.map((item, index) => (
              <li className="pg-item" key={index}>
                {item.title ? <h3 className="pg-item-title">{item.title}</h3> : null}
                <p className="pg-item-body">
                  <RichText text={item.body} />
                </p>
              </li>
            ))}
          </ul>
        ) : null}
        {section.steps?.length ? (
          <ol className="pg-steps">
            {section.steps.map((step, index) => (
              <li className="pg-step" key={index}>
                <h3 className="pg-step-title">{step.title}</h3>
                <p className="pg-step-body">
                  <RichText text={step.body} />
                </p>
              </li>
            ))}
          </ol>
        ) : null}
        {section.table ? <DataTable table={section.table} /> : null}
        {section.image ? (
          <figure className="pg-figure">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={section.image.src} alt={section.image.alt} loading="lazy" decoding="async" />
            {section.image.caption ? <figcaption>{section.image.caption}</figcaption> : null}
          </figure>
        ) : null}
      </div>
    </section>
  );
}

export function PageSections({ sections }: { sections: PageSection[] }) {
  return (
    <>
      {sections.map((section) => (
        <PageSectionView key={section.id} section={section} />
      ))}
    </>
  );
}

export function FaqList({ items, plain = false }: { items?: { question: string; answer: string }[]; plain?: boolean }) {
  if (!items?.length) return null;
  return (
    <section className={plain ? "pg-doc-sec" : "pg-sec pg-faq"} id="faq" aria-labelledby="faq-title">
      <div className={plain ? "pg-doc-sec-inner" : "pg-container pg-sec-inner"}>
        <h2 className={plain ? "pg-h3" : "pg-h2"} id="faq-title">
          Questions
        </h2>
        <div className="pg-faq-list">
          {items.map((item, index) => (
            <details className="pg-faq-item" key={index}>
              <summary>{item.question}</summary>
              <p>
                <RichText text={item.answer} />
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
