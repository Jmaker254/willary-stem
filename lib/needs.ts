/** Fundraising shopping-list lines (shared by server and browser code). */
export interface Need {
  item: string;
  priceKes: number | null;
  done: boolean;
}

/** "3D printer (Bambu A1) | 60000 | done" → { item, priceKes, done } */
export function parseNeeds(lines: string[]): Need[] {
  return lines
    .map((line) => {
      const [item = "", price = "", flag = ""] = line.split("|").map((s) => s.trim());
      const n = parseInt(price.replace(/[^\d]/g, ""), 10);
      return {
        item,
        priceKes: Number.isFinite(n) && n > 0 ? n : null,
        done: /^(done|got|bought|yes|✓|x)$/i.test(flag),
      };
    })
    .filter((n) => n.item);
}
