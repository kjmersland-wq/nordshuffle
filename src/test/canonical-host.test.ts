import { describe, expect, it } from "vitest";
import { canonicalRedirect } from "@/lib/canonical-host";

const go = (u: string) => canonicalRedirect(new Request(u));

describe("www er hovedadressen", () => {
  it("sender nordshuffle.com til www med 301 og beholder sti og spørrestreng", () => {
    for (const [from, to] of [
      ["https://nordshuffle.com/", "https://www.nordshuffle.com/"],
      ["https://nordshuffle.com/bands", "https://www.nordshuffle.com/bands"],
      ["https://nordshuffle.com/no/join?x=1", "https://www.nordshuffle.com/no/join?x=1"],
      ["http://nordshuffle.com/about", "https://www.nordshuffle.com/about"],
      ["http://www.nordshuffle.com/de/bands", "https://www.nordshuffle.com/de/bands"],
    ] as const) {
      const r = go(from);
      expect(r?.status).toBe(301);
      expect(r?.headers.get("location")).toBe(to);
    }
  });
  it("lar www over https og andre verter være", () => {
    expect(go("https://www.nordshuffle.com/bands")).toBeNull();
    expect(go("http://localhost:5199/")).toBeNull();
    expect(go("https://nordshuffle.example.workers.dev/")).toBeNull();
  });
});
