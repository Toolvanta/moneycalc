"use client";

import { useMemo, useState } from "react";
import { downloadText, toCsv } from "#shared/core";
import { Field } from "#shared/ui";
import {
  batchConvert,
  chequeDate,
  chequeWords,
  chequeWordsUrdu,
  DEFAULT_OPTIONS,
  lakhNumeric,
  parseChequeAmount,
  type ChequeOptions,
} from "../../lib/cheque-words/words";
import { ExampleBanner, Headline } from "../_components/mp/ui";

const EXAMPLES = ["1,250", "15,000", "1,25,000", "10,00,000"];

function CopyBtn({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="tk-btn tk-btn-ghost tk-btn-sm"
      disabled={!text}
      onClick={() => {
        void navigator.clipboard.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        });
      }}
    >
      {done ? "Copied" : label}
    </button>
  );
}

export function Tool() {
  const [amount, setAmount] = useState("1,25,000");
  const [example, setExample] = useState(true);
  const [opts, setOpts] = useState<ChequeOptions>(DEFAULT_OPTIONS);
  const [payee, setPayee] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [batch, setBatch] = useState("");
  const set = (patch: Partial<ChequeOptions>) => setOpts((o) => ({ ...o, ...patch }));

  const parsed = parseChequeAmount(amount);
  const english = parsed.ok ? chequeWords(parsed.rupees, parsed.paisa, opts) : "";
  const urdu = parsed.ok ? chequeWordsUrdu(parsed.rupees, parsed.paisa, opts) : "";
  const numeric = parsed.ok ? lakhNumeric(parsed.rupees, parsed.paisa) : "";
  const dmy = date ? chequeDate(new Date(`${date}T00:00:00`)) : "";
  const rows = useMemo(() => batchConvert(batch, opts), [batch, opts]);

  return (
    <div className="mp-tool">
      {example && (
        <ExampleBanner
          onClear={() => {
            setAmount("");
            setExample(false);
          }}
        />
      )}

      <section className="mp-panel" aria-labelledby="cq-in">
        <h2 id="cq-in">Amount</h2>
        <div className="mp-grid">
          <Field label="Amount" unit="Rs" hint="Up to 99,99,99,99,999.99. Commas and Urdu digits are fine.">
            <input
              type="text"
              inputMode="decimal"
              className="mp-ltr"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setExample(false);
              }}
            />
          </Field>
          <Field label="Style">
            <select value={opts.style} onChange={(e) => set({ style: e.target.value as ChequeOptions["style"] })}>
              <option value="lakh">Lakh and crore</option>
              <option value="international">Million and billion</option>
            </select>
          </Field>
          <Field label="Case">
            <select value={opts.case} onChange={(e) => set({ case: e.target.value as ChequeOptions["case"] })}>
              <option value="title">Title Case</option>
              <option value="upper">UPPER CASE</option>
            </select>
          </Field>
          <Field label="Paisa">
            <select value={opts.paisa} onChange={(e) => set({ paisa: e.target.value as ChequeOptions["paisa"] })}>
              <option value="words">In words</option>
              <option value="fraction">As 50/100</option>
              <option value="ignore">Leave out</option>
            </select>
          </Field>
          <Field label="Currency word">
            <select value={opts.currency} onChange={(e) => set({ currency: e.target.value as ChequeOptions["currency"] })}>
              <option value="Rupees">Rupees</option>
              <option value="PKR">PKR</option>
              <option value="none">None</option>
            </select>
          </Field>
          <label className="mp-check">
            <input type="checkbox" checked={opts.only} onChange={(e) => set({ only: e.target.checked })} />
            Add &quot;Only&quot; at the end
          </label>
        </div>
        <p className="mp-row mp-noprint" style={{ margin: "8px 0 0" }}>
          <span className="tk-muted">Try:</span>
          {EXAMPLES.map((x) => (
            <button key={x} type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => setAmount(x)}>
              {x}
            </button>
          ))}
        </p>
      </section>

      <section className="mp-panel is-result" aria-labelledby="cq-out">
        <h2 id="cq-out" className="tk-sr-only">
          Amount in words
        </h2>
        {parsed.ok ? (
          <Headline label="In words" value={english} sub={<span className="mp-ltr">Rs {numeric}</span>} />
        ) : (
          <>
            <Headline label="In words" value="-" />
            {amount.trim() !== "" && <p className="mp-err">{parsed.error}</p>}
          </>
        )}
        {parsed.ok && (
          <>
            <p className="cq-urdu" dir="rtl" lang="ur">
              {urdu}
            </p>
            <p className="mp-note is-warn">
              The Urdu number words are waiting for review by a native Urdu writer. Check the spelling before you write it on a
              cheque.
            </p>
            <div className="mp-row mp-noprint" style={{ marginTop: 8 }}>
              <CopyBtn text={english} label="Copy English" />
              <CopyBtn text={urdu} label="Copy Urdu" />
              <CopyBtn text={numeric} label="Copy number" />
              <button type="button" className="tk-btn tk-btn-ghost tk-btn-sm" onClick={() => window.print()}>
                Print preview
              </button>
            </div>
          </>
        )}
      </section>

      <section className="mp-panel" aria-labelledby="cq-prev">
        <h2 id="cq-prev">Cheque preview</h2>
        <div className="mp-grid mp-noprint">
          <Field label="Pay to (optional)">
            <input value={payee} onChange={(e) => setPayee(e.target.value)} />
          </Field>
          <Field label="Date">
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        <div className="cq-cheque" aria-label="Cheque preview">
          <div className="cq-date mp-ltr">{dmy}</div>
          <div className="cq-line">
            <span className="cq-k">Pay</span> {payee || " "}
          </div>
          <div className="cq-line">
            <span className="cq-k">Rupees</span> {english || " "}
          </div>
          <div className="cq-box mp-ltr">Rs {numeric || " "}</div>
          <p className="cq-hint">Preview only. Write the cheque by hand in the bank&apos;s own format.</p>
        </div>
      </section>

      <details className="mp-panel mp-adv mp-noprint">
        <summary>Batch mode: many amounts at once</summary>
        <Field label="One amount per line">
          <textarea rows={5} value={batch} onChange={(e) => setBatch(e.target.value)} placeholder={"1250\n15,000\n1,25,000.50"} />
        </Field>
        {rows.length > 0 && (
          <>
            <div className="mp-table-wrap" style={{ marginTop: 8 }}>
              <table className="mp-table">
                <thead>
                  <tr>
                    <th scope="col">Amount</th>
                    <th scope="col">In words</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i}>
                      <td className="mp-ltr">{r.numeric || r.input}</td>
                      <td style={{ whiteSpace: "normal" }}>{r.error ? <span className="mp-err">{r.error}</span> : r.words}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button
              type="button"
              className="tk-btn tk-btn-ghost tk-btn-sm"
              style={{ marginTop: 8 }}
              onClick={() =>
                downloadText(
                  `﻿${toCsv([["Input", "Amount", "English", "Urdu", "Error"], ...rows.map((r) => [r.input, r.numeric, r.words, r.urdu, r.error])])}`,
                  "amounts-in-words.csv",
                  "text/csv",
                )
              }
            >
              Download CSV
            </button>
          </>
        )}
      </details>
      <p className="tk-muted" style={{ margin: 0 }}>
        Nothing you type here is saved or sent anywhere.
      </p>
    </div>
  );
}
