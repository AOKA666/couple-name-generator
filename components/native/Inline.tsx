import type { ReactNode } from "react";

type Part = string | { href: string; label: string } | { bold: string };

function parseInline(text: string): Part[] {
  const parts: Part[] = [];
  const re = /\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    if (m[3] !== undefined) {
      parts.push({ bold: m[3] });
    } else {
      parts.push({ href: m[2], label: m[1] });
    }
    last = re.lastIndex;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

/** Renders the two inline constructs approved copy uses: [label](href) and
 * **bold** (frozen copy marks emphasis this way; the asterisks are markup,
 * never visible text). */
export function Inline({ text }: { text: string }) {
  return (
    <>
      {parseInline(text).map((p, i) =>
        typeof p === "string" ? (
          <span key={i}>{p}</span>
        ) : "href" in p ? (
          <a key={i} href={p.href}>{p.label}</a>
        ) : (
          <strong key={i}>{p.bold}</strong>
        ),
      )}
    </>
  );
}

/** Splits a body string on blank lines into paragraphs. */
export function Paragraphs({ text }: { text: string }): ReactNode {
  return (
    <>
      {text.split(/\n\n+/).map((para, i) => (
        <p key={i}>
          <Inline text={para} />
        </p>
      ))}
    </>
  );
}
