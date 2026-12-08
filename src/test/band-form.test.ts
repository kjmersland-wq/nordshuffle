import { describe, expect, it } from "vitest";
import { isYouTube, validateBand } from "@/components/pages/JoinPage";

const ok = (): FormData => {
  const fd = new FormData();
  const v: Record<string, string> = {
    bandName: "Sørlandsk Shuffle",
    region: "Kristiansand, Agder",
    description: "Vi er fire fra Kristiansand som spiller tung blues.",
    memberCount: "3",
    member0Name: "Ola",
    member0Role: "gitar og vokal",
    video1: "https://www.youtube.com/watch?v=abc",
    photoLink: "https://example.com/band.jpg",
    photographer: "Kari Foto",
    people: "4",
    contactPerson: "Ola",
    email: "ola@example.no",
  };
  for (const [k, val] of Object.entries(v)) fd.set(k, val);
  return fd;
};

describe("bandskjemaet", () => {
  it("godtar et komplett skjema", () => {
    expect(validateBand(ok())).toEqual({});
  });

  it("krever bandnavn, by, beskrivelse, livevideo, antall, navn og e-post", () => {
    const e = validateBand(new FormData());
    for (const k of [
      "bandName",
      "region",
      "description",
      "video1",
      "people",
      "contactPerson",
      "email",
    ])
      expect(e[k], k).toBeTruthy();
  });

  it("godtar bare YouTube-lenker for video og låter", () => {
    const fd = ok();
    fd.set("video1", "https://vimeo.com/1");
    fd.set("video2", "https://youtu.be/xyz");
    fd.set("songs", "https://youtu.be/a\nhttps://open.spotify.com/track/1");
    const e = validateBand(fd);
    expect(e["video1"]).toBeTruthy();
    expect(e["video2"]).toBeUndefined();
    expect(e["songs"]).toBeTruthy();
    expect(isYouTube("http://youtube.com/watch?v=1")).toBe(false);
    expect(isYouTube("https://m.youtube.com/watch?v=1")).toBe(true);
  });

  it("krever bilde med fotograf", () => {
    const fd = ok();
    fd.delete("photoLink");
    expect(validateBand(fd)["photoFile"]).toBeTruthy();
    const fd2 = ok();
    fd2.delete("photographer");
    expect(validateBand(fd2)["photographer"]).toBeTruthy();
  });

  it("krever minst ett medlem med navn og instrument", () => {
    const fd = ok();
    fd.delete("member0Name");
    expect(validateBand(fd)["member0Name"]).toBeTruthy();
    const fd2 = ok();
    fd2.set("member1Name", "Per");
    expect(validateBand(fd2)["member1Role"]).toBeTruthy();
  });
});
