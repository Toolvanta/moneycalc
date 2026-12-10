"use client";

import { useState } from "react";
import { formatNumber } from "#shared/core";
import { Field, Results, useNumber } from "#shared/ui";
import { goldUnits, goldValue, tolaMashaRatti } from "../../lib/unitdesk/local";
import { UnitConverter } from "../_components/UnitConverter";

function Value({ grams }: { grams: number }) {
  const rate = useNumber("");
  const [per, setPer] = useState<"tola" | "10g">("tola");
  const tmr = tolaMashaRatti(grams);

  return (
    <>
      <Results items={[{ label: "Tola · masha · ratti", value: `${tmr.tola} tola ${tmr.masha} masha ${formatNumber(tmr.ratti)} ratti` }]} />
      <div className="tk-fields">
        <Field label="Gold rate (optional)">
          <input {...rate.props} min={0} />
        </Field>
        <Field label="Rate per">
          <select value={per} onChange={(e) => setPer(e.target.value as typeof per)}>
            <option value="tola">Tola</option>
            <option value="10g">10 grams</option>
          </select>
        </Field>
      </div>
      {rate.value > 0 && <Results items={[{ label: "Value", value: formatNumber(goldValue(grams, rate.value, per)), main: true }]} />}
    </>
  );
}

export function Tool() {
  return (
    <div>
      <UnitConverter units={goldUnits} from="tola" to="g">
        {(grams) => <Value grams={grams} />}
      </UnitConverter>
      <p className="tk-muted">1 tola = 11.6638038 g = 12 masha; 1 masha = 8 ratti. Enter today&apos;s rate to estimate value (making charges not included).</p>
    </div>
  );
}
