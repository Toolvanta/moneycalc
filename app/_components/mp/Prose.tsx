import Link from "next/link";
import type { ReactNode } from "react";

export type ProseBlock = { h2?: string; h3?: string; p?: string[]; list?: string[]; table?: { head: string[]; rows: string[][] } };

// Turns "[text](/slug/)" into links and "**bold**" into strong. Nothing else is parsed.
function inline(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1]) {
      const href = m[2];
      out.push(
        href.startsWith("/") ? (
          <Link key={`${keyBase}-${i++}`} href={href}>
            {m[1]}
          </Link>
        ) : (
          <a key={`${keyBase}-${i++}`} href={href} rel="noopener" target="_blank">
            {m[1]}
          </a>
        ),
      );
    } else {
      out.push(<strong key={`${keyBase}-${i++}`}>{m[3]}</strong>);
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Renders the text-only explainer blocks stored in messages/<locale>/<slug>.json. Server component. */
export function Prose({ blocks }: { blocks: ProseBlock[] }) {
  return (
    <>
      {blocks.map((b, bi) => (
        <div key={bi}>
          {b.h2 && <h2>{b.h2}</h2>}
          {b.h3 && <h3>{b.h3}</h3>}
          {b.p?.map((para, pi) => (
            <p key={pi}>{inline(para, `${bi}-${pi}`)}</p>
          ))}
          {b.list && (
            <ul>
              {b.list.map((li, li2) => (
                <li key={li2}>{inline(li, `${bi}-l${li2}`)}</li>
              ))}
            </ul>
          )}
          {b.table && (
            <div className="tk-table-wrap">
              <table className="tk-table">
                <thead>
                  <tr>
                    {b.table.head.map((h) => (
                      <th key={h} scope="col">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {b.table.rows.map((r, ri) => (
                    <tr key={ri}>
                      {r.map((c, ci) => (
                        <td key={ci}>{inline(c, `${bi}-t${ri}-${ci}`)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ))}
    </>
  );
}
