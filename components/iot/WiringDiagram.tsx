import { wiring, type DeviceProfile } from "@/lib/iot-profile";

/**
 * The wiring "picture" for a profile: ESP32 on the left, each part on the
 * right, one straight wire per connection. Red = power, grey = ground,
 * brand colours = signals (one per part).
 */
const PART_COLORS = ["#2A7BEF", "#7B1AB7", "#F99B0B", "#D34964", "#1618C3"];
const W = 680;
const ESP_X = 16;
const ESP_W = 170;
const PART_X = 470;
const PART_W = 194;
const ROW = 26;

function wireColor(esp: string, fallback: string) {
  if (/^GND/.test(esp)) return "#64748b";
  if (/^(3V3|5V)/.test(esp)) return "#dc2626";
  return fallback;
}

/** Positions for each part box and wire (top to bottom). */
function layout(groups: ReturnType<typeof wiring>) {
  let y = 44;
  const laid = groups.map((g, gi) => {
    const top = y;
    y += 30;
    const rows = g.rows.map((r) => {
      const ry = y + ROW / 2;
      y += ROW;
      return { ...r, y: ry };
    });
    const bottom = y + 8;
    y = bottom + 16;
    return { ...g, top, bottom, rows, color: PART_COLORS[gi % PART_COLORS.length] };
  });
  return { laid, H: y };
}

export default function WiringDiagram({ profile }: { profile: DeviceProfile }) {
  const groups = wiring(profile);
  if (groups.length === 0) return <p className="iot-wiring__empty">Nothing connected yet — choose parts above.</p>;
  const { laid, H } = layout(groups);

  return (
    <figure className="iot-wiring">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Wiring diagram">
        <rect x={ESP_X} y={12} width={ESP_W} height={H - 24} rx={14} className="iot-wiring__esp" />
        <text x={ESP_X + 16} y={36} className="iot-wiring__title">ESP32</text>
        {laid.map((g) => (
          <g key={g.group}>
            <rect x={PART_X} y={g.top} width={PART_W} height={g.bottom - g.top} rx={12} className="iot-wiring__part" style={{ stroke: g.color }} />
            <text x={PART_X + 12} y={g.top + 20} className="iot-wiring__ptitle" style={{ fill: g.color }}>
              {g.group.length > 30 ? g.group.slice(0, 29) + "…" : g.group}
            </text>
            {g.rows.map((r) => {
              const c = wireColor(r.esp, g.color);
              return (
                <g key={r.partPin + r.esp}>
                  <text x={ESP_X + ESP_W - 12} y={r.y + 4} textAnchor="end" className="iot-wiring__pin">{r.esp}</text>
                  <line x1={ESP_X + ESP_W} y1={r.y} x2={PART_X} y2={r.y} stroke={c} strokeWidth={2.5} strokeLinecap="round" />
                  <circle cx={ESP_X + ESP_W} cy={r.y} r={3.5} fill={c} />
                  <circle cx={PART_X} cy={r.y} r={3.5} fill={c} />
                  <text x={PART_X + 12} y={r.y + 4} className="iot-wiring__pin">{r.partPin}</text>
                  {r.note && (
                    <text x={(ESP_X + ESP_W + PART_X) / 2} y={r.y - 5} textAnchor="middle" className="iot-wiring__note">
                      {r.note.length > 44 ? r.note.slice(0, 43) + "…" : r.note}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        ))}
      </svg>
      <figcaption>
        <span><i style={{ background: "#dc2626" }} /> power</span>
        <span><i style={{ background: "#64748b" }} /> ground</span>
        <span><i style={{ background: "var(--brand-grad)" }} /> signal</span>
        <span>All grounds connect together.</span>
      </figcaption>
    </figure>
  );
}
