/**
 * Hardware profile for the universal Willary home-automation firmware.
 *
 * One firmware runs on every board. What's actually soldered on (which
 * temperature sensor, which screen, how many relays, which pins) is this
 * profile — edited in the admin, pulled by the board from /api/iot/sync, saved
 * on the board, and applied with a quick restart. No reflashing.
 *
 * Pure module (no server imports) so the admin editor can use it too.
 */
import { z } from "zod";

export const FIRMWARE_FAMILY = "willary-home";
export const MAX_RELAYS = 8;

export const CLIMATE_TYPES = {
  none: "None",
  dht11: "DHT11 (blue)",
  dht22: "DHT22 / AM2302 (white)",
} as const;

export const DISPLAY_TYPES = {
  none: "None",
  ssd1306: "OLED 0.96″ (SSD1306, I²C)",
  sh1106: "OLED 1.3″ (SH1106, I²C)",
  lcd1602: "LCD 16×2 with I²C backpack",
  lcd2004: "LCD 20×4 with I²C backpack",
} as const;

export const LEVEL_TYPES = {
  none: "None",
  ultrasonic: "Ultrasonic (JSN-SR04T / HC-SR04)",
} as const;

/** ESP32-WROOM GPIOs that can drive an output (6–11 are the flash chip; 1/3 are USB serial). */
export const OUTPUT_PINS = [2, 4, 5, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 23, 25, 26, 27, 32, 33] as const;
/** Input-only pins — fine for the ultrasonic echo, nothing else. */
export const INPUT_ONLY_PINS = [34, 35, 36, 39] as const;
/** Pins that affect booting if pulled the wrong way at power-on. Allowed, but flagged. */
export const STRAPPING_PINS = [2, 12, 15] as const;

const pin = z.coerce.number().int();
const hexAddr = z.coerce.number().int().min(0x03).max(0x77);

export const profileSchema = z.object({
  climate: z.object({
    type: z.enum(Object.keys(CLIMATE_TYPES) as [keyof typeof CLIMATE_TYPES]),
    pin,
  }),
  display: z.object({
    type: z.enum(Object.keys(DISPLAY_TYPES) as [keyof typeof DISPLAY_TYPES]),
    addr: hexAddr,
  }),
  i2c: z.object({ sda: pin, scl: pin }),
  level: z.object({
    type: z.enum(Object.keys(LEVEL_TYPES) as [keyof typeof LEVEL_TYPES]),
    trig: pin,
    echo: pin,
    /** Distance from sensor to water when the tank is empty / full (cm). */
    emptyCm: z.coerce.number().min(5).max(800),
    fullCm: z.coerce.number().min(2).max(800),
    /** Optional: litres when full, to show volume too. 0 = off. */
    litres: z.coerce.number().min(0).max(1_000_000).default(0),
  }),
  relays: z
    .array(
      z.object({
        name: z.string().trim().min(1, "Name each relay").max(24),
        pin,
        /** Most cheap relay boards switch ON when the pin goes LOW. */
        activeLow: z.boolean(),
      }),
    )
    .max(MAX_RELAYS),
});
export type DeviceProfile = z.infer<typeof profileSchema>;

/** The common Willary board: DHT22 on 4, OLED on 21/22, ultrasonic on 5/18, 4 relays. */
export const DEFAULT_PROFILE: DeviceProfile = {
  climate: { type: "dht22", pin: 4 },
  display: { type: "ssd1306", addr: 0x3c },
  i2c: { sda: 21, scl: 22 },
  level: { type: "ultrasonic", trig: 5, echo: 18, emptyCm: 120, fullCm: 20, litres: 0 },
  relays: [
    { name: "Relay 1", pin: 26, activeLow: true },
    { name: "Relay 2", pin: 27, activeLow: true },
    { name: "Relay 3", pin: 25, activeLow: true },
    { name: "Relay 4", pin: 33, activeLow: true },
  ],
};

/** Read a stored profile; anything unreadable falls back to the default. */
export function readProfile(raw: unknown): DeviceProfile {
  const p = profileSchema.safeParse(raw);
  return p.success ? p.data : DEFAULT_PROFILE;
}

const usesI2c = (p: DeviceProfile) => p.display.type !== "none";

/** Problems that would stop the board working. Empty = OK. */
export function profileErrors(p: DeviceProfile): string[] {
  const errs: string[] = [];
  const used = new Map<number, string>();
  const isOut = (n: number) => (OUTPUT_PINS as readonly number[]).includes(n);
  const isIn = (n: number) => (INPUT_ONLY_PINS as readonly number[]).includes(n);
  const take = (n: number, what: string, inputOk = false) => {
    if (!isOut(n) && !(inputOk && isIn(n))) {
      errs.push(`${what}: GPIO ${n} can't be used${isIn(n) ? " (input-only pin)" : ""}.`);
      return;
    }
    const prev = used.get(n);
    if (prev) errs.push(`${what} and ${prev} are both on GPIO ${n}.`);
    else used.set(n, what);
  };
  if (p.climate.type !== "none") take(p.climate.pin, "Temperature sensor");
  if (usesI2c(p)) {
    take(p.i2c.sda, "Screen SDA");
    take(p.i2c.scl, "Screen SCL");
  }
  if (p.level.type !== "none") {
    take(p.level.trig, "Level TRIG");
    take(p.level.echo, "Level ECHO", true);
    if (p.level.fullCm >= p.level.emptyCm) errs.push("Tank: the 'full' distance must be shorter than the 'empty' distance.");
  }
  p.relays.forEach((r, i) => take(r.pin, `${r.name || `Relay ${i + 1}`}`));
  return errs;
}

/** Worth knowing, but won't stop it working. */
export function profileWarnings(p: DeviceProfile): string[] {
  const w: string[] = [];
  const pins: [number, string][] = [
    ...(p.climate.type !== "none" ? [[p.climate.pin, "Temperature sensor"] as [number, string]] : []),
    ...(p.level.type !== "none" ? [[p.level.trig, "Level TRIG"] as [number, string]] : []),
    ...p.relays.map((r) => [r.pin, r.name] as [number, string]),
  ];
  for (const [n, what] of pins)
    if ((STRAPPING_PINS as readonly number[]).includes(n))
      w.push(`${what} is on GPIO ${n}, a boot pin — if the board won't start with it connected, move it.`);
  if (p.level.type === "ultrasonic")
    w.push("Ultrasonic ECHO is 5 V on most modules — use a voltage divider (1 kΩ + 2 kΩ) into the ESP32.");
  return w;
}

/** Readings this profile produces — created on the dashboard as soon as it's saved. */
export function profileMetrics(p: DeviceProfile) {
  const m: { key: string; label: string; unit: string; decimals: number; hidden?: boolean }[] = [];
  if (p.climate.type !== "none") {
    m.push({ key: "temp", label: "Temperature", unit: "°C", decimals: 1 });
    m.push({ key: "hum", label: "Humidity", unit: "%", decimals: 0 });
  }
  if (p.level.type !== "none") {
    m.push({ key: "level", label: "Tank level", unit: "%", decimals: 0 });
    if (p.level.litres > 0) m.push({ key: "litres", label: "Water in tank", unit: "L", decimals: 0 });
  }
  p.relays.forEach((r, i) => m.push({ key: `relay${i + 1}`, label: r.name, unit: "", decimals: 0, hidden: true }));
  return m;
}

export type WireRow = { part: string; partPin: string; esp: string; note?: string };

/** Wiring table (also drawn as the picture in the admin). */
export function wiring(p: DeviceProfile): { group: string; rows: WireRow[] }[] {
  const out: { group: string; rows: WireRow[] }[] = [];
  if (p.climate.type !== "none")
    out.push({
      group: CLIMATE_TYPES[p.climate.type],
      rows: [
        { part: "Sensor", partPin: "VCC (+)", esp: "3V3" },
        { part: "Sensor", partPin: "DATA", esp: `GPIO ${p.climate.pin}`, note: "10 kΩ pull-up to 3V3 if it's a bare sensor" },
        { part: "Sensor", partPin: "GND (−)", esp: "GND" },
      ],
    });
  if (p.display.type !== "none")
    out.push({
      group: DISPLAY_TYPES[p.display.type],
      rows: [
        { part: "Screen", partPin: "VCC", esp: p.display.type.startsWith("lcd") ? "5V (VIN)" : "3V3" },
        { part: "Screen", partPin: "GND", esp: "GND" },
        { part: "Screen", partPin: "SDA", esp: `GPIO ${p.i2c.sda}` },
        { part: "Screen", partPin: "SCL", esp: `GPIO ${p.i2c.scl}`, note: `I²C address 0x${p.display.addr.toString(16).toUpperCase()}` },
      ],
    });
  if (p.level.type !== "none")
    out.push({
      group: LEVEL_TYPES[p.level.type],
      rows: [
        { part: "Level", partPin: "VCC", esp: "5V (VIN)" },
        { part: "Level", partPin: "TRIG", esp: `GPIO ${p.level.trig}` },
        { part: "Level", partPin: "ECHO", esp: `GPIO ${p.level.echo}`, note: "through a 1 kΩ + 2 kΩ divider" },
        { part: "Level", partPin: "GND", esp: "GND" },
      ],
    });
  if (p.relays.length)
    out.push({
      group: `Relay board (${p.relays.length} channel${p.relays.length > 1 ? "s" : ""})`,
      rows: [
        { part: "Relays", partPin: "VCC", esp: "5V (VIN)" },
        { part: "Relays", partPin: "GND", esp: "GND" },
        ...p.relays.map((r, i) => ({
          part: "Relays",
          partPin: `IN${i + 1}`,
          esp: `GPIO ${r.pin}`,
          note: `${r.name} · ${r.activeLow ? "on when LOW" : "on when HIGH"}`,
        })),
      ],
    });
  return out;
}

/** Relay bits ("0101") sized to the profile; missing = off. */
export function fitRelayBits(bits: string | null | undefined, count: number): string {
  const b = (bits ?? "").replace(/[^01]/g, "");
  return b.slice(0, count).padEnd(count, "0");
}
