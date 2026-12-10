/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { deadlineFile } from "./calendar";

const tender = { id: "826634-2026", title: "Prüfung, Beratung; Teil A\\B", from: "Deutsche Bundesbank", deadline: "2026-12-31", url: "https://ted.europa.eu/en/notice/-/detail/826634-2026" };
const unfold = (text: string) => text.replace(/\r\n /g, "").split("\r\n");

describe("deadlineFile", () => {
  test("is an all-day event with the link and a reminder a week before", () => {
    const lines = unfold(deadlineFile(tender, "2026-12-10")!.text);
    expect(lines).toContain("DTSTART;VALUE=DATE:20261231");
    expect(lines).toContain("DTEND;VALUE=DATE:20270101");
    expect(lines).toContain(`URL:${tender.url}`);
    expect(lines).toContain("TRIGGER:-P6DT15H");
    expect(lines[0]).toBe("BEGIN:VCALENDAR");
    expect(lines.slice(-2)).toEqual(["END:VCALENDAR", ""]);
  });

  test("reminds the day before when the deadline is close", () => {
    expect(deadlineFile(tender, "2026-12-24")!.text).toContain("TRIGGER:-PT15H");
    expect(deadlineFile(tender, "2026-12-23")!.text).toContain("TRIGGER:-P6DT15H");
  });

  test("escapes text, and a line break in our data cannot add a field", () => {
    expect(unfold(deadlineFile(tender, "2026-12-10")!.text)).toContain("SUMMARY:Deadline: Prüfung\\, Beratung\\; Teil A\\\\B");
    const lines = unfold(deadlineFile({ ...tender, title: "One\r\nATTENDEE:x", url: "https://a.example/\r\nX:1" }, "2026-12-10")!.text);
    expect(lines).toContain("SUMMARY:Deadline: One\\nATTENDEE:x");
    expect(lines.some((l) => /^(ATTENDEE|X|URL)/.test(l))).toBe(false);
  });

  test("folds long lines at 75 bytes without breaking letters", () => {
    const title = "Überprüfung größerer Gebäude ".repeat(12);
    const { text } = deadlineFile({ ...tender, title }, "2026-12-10")!;
    expect(Math.max(...text.split("\r\n").map((l) => new TextEncoder().encode(l).length))).toBeLessThanOrEqual(75);
    expect(unfold(text)).toContain(`SUMMARY:Deadline: ${title}`);
  });

  test("gives nothing without one clear date that is still ahead", () => {
    for (const deadline of [null, "", "2026-13-45", "ongoing", "2026-12-09"]) expect(deadlineFile({ ...tender, deadline }, "2026-12-10")).toBeNull();
    expect(deadlineFile({ ...tender, deadline: "2026-12-10" }, "2026-12-10")).not.toBeNull();
  });
});
