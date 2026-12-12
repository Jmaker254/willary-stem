"use client";

import { useState, type ReactNode } from "react";

/** Description / Specifications tabs on the product page. */
export default function InfoTabs({ tabs }: { tabs: { key: string; label: string; content: ReactNode }[] }) {
  const [active, setActive] = useState(tabs[0]?.key);
  if (tabs.length === 0) return null;
  return (
    <div className="itabs">
      <div className="ptabs__bar" role="tablist">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={t.key === active}
            aria-controls={`ipanel-${t.key}`}
            id={`itab-${t.key}`}
            className={`ptabs__tab${t.key === active ? " is-on" : ""}`}
            onClick={() => setActive(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tabs.map((t) => (
        <div key={t.key} id={`ipanel-${t.key}`} role="tabpanel" aria-labelledby={`itab-${t.key}`} hidden={t.key !== active} className="itabs__panel">
          {t.content}
        </div>
      ))}
    </div>
  );
}
