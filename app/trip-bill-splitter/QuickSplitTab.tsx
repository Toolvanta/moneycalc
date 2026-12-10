"use client";

import { useState } from "react";
import { formatNumber as f } from "#shared/core";
import { CopyButton, Field, Results, Toggle } from "#shared/ui";
import { quickSplitBill, round2 } from "../../lib/dukandesk/shop";

export function QuickSplitTab() {
  const [qAmount, setQAmount] = useState("4500");
  const [qTax, setQTax] = useState("16");
  const [qTip, setQTip] = useState("10");
  const [qPeople, setQPeople] = useState("4");
  const [qTipPreTax, setQTipPreTax] = useState(true);
  const [qRoundUp, setQRoundUp] = useState(false);

  const qAmtNum = Number(qAmount);
  const qTaxNum = qTax.trim() === "" ? 0 : Number(qTax);
  const qTipNum = qTip.trim() === "" ? 0 : Number(qTip);
  const qPplNum = Number(qPeople);
  const qValid =
    Number.isFinite(qAmtNum) &&
    Number.isFinite(qTaxNum) &&
    Number.isFinite(qTipNum) &&
    Number.isFinite(qPplNum) &&
    qAmtNum >= 0 &&
    qTaxNum >= 0 &&
    qTipNum >= 0 &&
    qPplNum >= 1;

  const qOut = qValid
    ? quickSplitBill({
        amount: qAmtNum,
        taxPercent: qTaxNum,
        tipPercent: qTipNum,
        tipOnPreTax: qTipPreTax,
        people: Math.floor(qPplNum),
      })
    : null;

  return (
    <div className="ss-stack">
      <div className="tk-fields">
        <Field label="Bill subtotal">
          <input
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            value={qAmount}
            onChange={(e) => setQAmount(e.target.value)}
          />
        </Field>
        <Field label="Tax" unit="%">
          <input
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            value={qTax}
            onChange={(e) => setQTax(e.target.value)}
          />
        </Field>
        <Field label="Tip / service charge" unit="%">
          <input
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            value={qTip}
            onChange={(e) => setQTip(e.target.value)}
          />
        </Field>
        <Field label="Split among (people)">
          <input
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            value={qPeople}
            onChange={(e) => setQPeople(e.target.value)}
          />
        </Field>
      </div>

      <div className="ss-row-inline">
        <Toggle label="Calculate tip on pre-tax subtotal" checked={qTipPreTax} onChange={setQTipPreTax} />
        <Toggle label="Round up per person to whole number" checked={qRoundUp} onChange={setQRoundUp} />
      </div>

      {!qValid && (
        <p className="tk-error" role="alert">
          Enter a bill amount of 0 or more and at least 1 person.
        </p>
      )}

      {qOut && (
        <>
          <Results
            items={[
              {
                label: "Each person pays",
                value: f(qRoundUp ? qOut.roundedUpPerPerson : qOut.perPerson),
                main: true,
                hint: qRoundUp ? `Exact: ${f(qOut.perPerson)}` : undefined,
              },
              { label: "Total bill (incl. tax & tip)", value: f(qOut.total) },
              { label: "Tax amount", value: f(qOut.tax) },
              { label: "Tip amount", value: f(qOut.tip), hint: `${f(qOut.tipPerPerson)} per person` },
            ]}
          />
          <div className="tk-actions">
            <CopyButton
              label="Copy quick split"
              text={`Bill: ${f(qOut.subtotal)} + Tax: ${f(qOut.tax)} + Tip: ${f(qOut.tip)} = ${f(qOut.total)}. Split ${Math.floor(qPplNum)} ways = ${f(round2(qRoundUp ? qOut.roundedUpPerPerson : qOut.perPerson))} each.`}
            />
          </div>
        </>
      )}
    </div>
  );
}
