import type { ReactNode } from "react";

type Part = string | { href: string; label: string };

function parseInline(text: string): Part[] {
  const parts: Part[] = [];
  const re = /\[([^\]]+)\]\(([^)]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    parts.push({ href: m[2], label: m[1] });
    last = re.lastIndex;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

/** Renders the one inline construct approved copy uses: [label](href). */
export function Inline({ text }: { text: string }) {
  return (
    <>
      {parseInline(text).map((p, i) =>
        typeof p === "string" ? (
          <span key={i}>{p}</span>
        ) : (
          <a key={i} href={p.href}>{p.label}</a>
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
