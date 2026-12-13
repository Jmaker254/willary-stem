"use client";

import { startTransition, useActionState, useState } from "react";
import { saveDeviceProfile } from "@/actions/admin/iot";
import { IDLE } from "@/lib/form";
import {
  CLIMATE_TYPES,
  DISPLAY_TYPES,
  INPUT_ONLY_PINS,
  LEVEL_TYPES,
  MAX_RELAYS,
  OUTPUT_PINS,
  STRAPPING_PINS,
  profileErrors,
  profileWarnings,
  type DeviceProfile,
} from "@/lib/iot-profile";
import FormMessage from "@/components/forms/FormMessage";
import WiringDiagram from "@/components/iot/WiringDiagram";

function PinSelect({
  id,
  value,
  onChange,
  inputOk = false,
}: {
  id: string;
  value: number;
  onChange: (n: number) => void;
  inputOk?: boolean;
}) {
  const pins: number[] = [...OUTPUT_PINS, ...(inputOk ? INPUT_ONLY_PINS : [])];
  return (
    <select id={id} value={value} onChange={(e) => onChange(Number(e.target.value))}>
      {pins.map((p) => (
        <option key={p} value={p}>
          GPIO {p}
        </option>
      ))}
    </select>
  );
}

/** Choose what's on the board; the wiring picture updates as you go. */
export default function DeviceProfileForm({
  deviceId,
  initial,
  disabled,
}: {
  deviceId: string;
  initial: DeviceProfile;
  disabled?: boolean;
}) {
  const [state, action, saving] = useActionState(saveDeviceProfile.bind(null, deviceId), IDLE);
  const [p, setP] = useState<DeviceProfile>(initial);
  const set = <K extends keyof DeviceProfile>(k: K, v: Partial<DeviceProfile[K]>) =>
    setP((cur) => ({ ...cur, [k]: { ...(cur[k] as object), ...v } }));
  const setRelay = (i: number, v: Partial<DeviceProfile["relays"][number]>) =>
    setP((cur) => ({ ...cur, relays: cur.relays.map((r, j) => (j === i ? { ...r, ...v } : r)) }));
  const freePin = () => OUTPUT_PINS.find((n) => !(STRAPPING_PINS as readonly number[]).includes(n) && ![p.climate.pin, p.i2c.sda, p.i2c.scl, p.level.trig, p.level.echo, ...p.relays.map((r) => r.pin)].includes(n)) ?? 32;

  const errors = profileErrors(p);
  const warnings = profileWarnings(p);
  const isLcd = p.display.type.startsWith("lcd");

  return (
    <form
      className="admin-form iot-profile"
      onSubmit={(e) => {
        // Submit by hand: a form action would reset the (controlled) fields afterwards.
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
    >
      <input type="hidden" name="profile" value={JSON.stringify(p)} />
      <fieldset disabled={disabled}>
        <div className="iot-profile__grid">
          <section>
            <h3>🌡 Temperature &amp; humidity</h3>
            <div className="field">
              <label htmlFor="pf-climate">Sensor</label>
              <select id="pf-climate" value={p.climate.type} onChange={(e) => set("climate", { type: e.target.value as DeviceProfile["climate"]["type"] })}>
                {Object.entries(CLIMATE_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            {p.climate.type !== "none" && (
              <div className="field">
                <label htmlFor="pf-climate-pin">Data pin</label>
                <PinSelect id="pf-climate-pin" value={p.climate.pin} onChange={(n) => set("climate", { pin: n })} />
              </div>
            )}
          </section>

          <section>
            <h3>🖥 Screen</h3>
            <div className="field">
              <label htmlFor="pf-display">Type</label>
              <select
                id="pf-display"
                value={p.display.type}
                onChange={(e) => {
                  const type = e.target.value as DeviceProfile["display"]["type"];
                  // Sensible default address when switching between OLED and LCD.
                  const addr = type.startsWith("lcd") ? (p.display.addr === 0x3c ? 0x27 : p.display.addr) : (p.display.addr === 0x27 || p.display.addr === 0x3f ? 0x3c : p.display.addr);
                  set("display", { type, addr });
                }}
              >
                {Object.entries(DISPLAY_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            {p.display.type !== "none" && (
              <div className="iot-profile__row">
                <div className="field">
                  <label htmlFor="pf-addr">I²C address</label>
                  <select id="pf-addr" value={p.display.addr} onChange={(e) => set("display", { addr: Number(e.target.value) })}>
                    {(isLcd ? [0x27, 0x3f] : [0x3c, 0x3d]).map((a) => (
                      <option key={a} value={a}>0x{a.toString(16).toUpperCase()}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="pf-sda">SDA</label>
                  <PinSelect id="pf-sda" value={p.i2c.sda} onChange={(n) => set("i2c", { sda: n })} />
                </div>
                <div className="field">
                  <label htmlFor="pf-scl">SCL</label>
                  <PinSelect id="pf-scl" value={p.i2c.scl} onChange={(n) => set("i2c", { scl: n })} />
                </div>
              </div>
            )}
          </section>

          <section>
            <h3>💧 Tank level</h3>
            <div className="field">
              <label htmlFor="pf-level">Sensor</label>
              <select id="pf-level" value={p.level.type} onChange={(e) => set("level", { type: e.target.value as DeviceProfile["level"]["type"] })}>
                {Object.entries(LEVEL_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            {p.level.type !== "none" && (
              <>
                <div className="iot-profile__row">
                  <div className="field">
                    <label htmlFor="pf-trig">TRIG</label>
                    <PinSelect id="pf-trig" value={p.level.trig} onChange={(n) => set("level", { trig: n })} />
                  </div>
                  <div className="field">
                    <label htmlFor="pf-echo">ECHO</label>
                    <PinSelect id="pf-echo" value={p.level.echo} onChange={(n) => set("level", { echo: n })} inputOk />
                  </div>
                </div>
                <div className="iot-profile__row">
                  <div className="field">
                    <label htmlFor="pf-empty">Distance when empty (cm)</label>
                    <input id="pf-empty" type="number" min={5} max={800} value={p.level.emptyCm} onChange={(e) => set("level", { emptyCm: Number(e.target.value) })} />
                  </div>
                  <div className="field">
                    <label htmlFor="pf-full">Distance when full (cm)</label>
                    <input id="pf-full" type="number" min={2} max={800} value={p.level.fullCm} onChange={(e) => set("level", { fullCm: Number(e.target.value) })} />
                  </div>
                  <div className="field">
                    <label htmlFor="pf-litres">Tank size (L, optional)</label>
                    <input id="pf-litres" type="number" min={0} value={p.level.litres} onChange={(e) => set("level", { litres: Number(e.target.value) })} />
                  </div>
                </div>
                <p className="iot-profile__hint">Measure from the sensor down to the water: once with the tank empty, once full.</p>
              </>
            )}
          </section>

          <section className="iot-profile__relays">
            <h3>🔌 Relays ({p.relays.length})</h3>
            {p.relays.map((r, i) => (
              <div key={i} className="iot-profile__relay">
                <input aria-label={`Relay ${i + 1} name`} value={r.name} maxLength={24} placeholder={`Relay ${i + 1}`} onChange={(e) => setRelay(i, { name: e.target.value })} />
                <PinSelect id={`pf-r${i}`} value={r.pin} onChange={(n) => setRelay(i, { pin: n })} />
                <label title="Most relay boards switch on when the pin is LOW">
                  <input type="checkbox" checked={r.activeLow} onChange={(e) => setRelay(i, { activeLow: e.target.checked })} /> on = LOW
                </label>
                <button type="button" className="btn-link" onClick={() => setP((c) => ({ ...c, relays: c.relays.filter((_, j) => j !== i) }))}>
                  remove
                </button>
              </div>
            ))}
            {p.relays.length < MAX_RELAYS && (
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => setP((c) => ({ ...c, relays: [...c.relays, { name: `Relay ${c.relays.length + 1}`, pin: freePin(), activeLow: true }] }))}
              >
                + Add relay
              </button>
            )}
            <p className="iot-profile__hint">Names show on the client&apos;s switches (e.g. &ldquo;Pump&rdquo;, &ldquo;Security lights&rdquo;).</p>
          </section>
        </div>

        {errors.length > 0 && (
          <ul className="iot-profile__errors" role="alert">
            {errors.map((e) => <li key={e}>{e}</li>)}
          </ul>
        )}
        {warnings.length > 0 && (
          <ul className="iot-profile__warns">
            {warnings.map((w) => <li key={w}>{w}</li>)}
          </ul>
        )}

        <h3 style={{ marginTop: 18 }}>Wiring</h3>
        <WiringDiagram profile={p} />

        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginTop: 14 }}>
          <button type="submit" className="btn btn--primary" disabled={saving || errors.length > 0}>
            {saving ? "Saving…" : "Save & send to board"}
          </button>
          <FormMessage state={state} />
        </div>
      </fieldset>
    </form>
  );
}
