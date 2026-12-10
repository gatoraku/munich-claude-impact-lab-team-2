// A deadline as a calendar file (.ics, RFC 5545) that any calendar app can open. Plain code, no Claude call.

export interface CalendarFile { filename: string; text: string }

const DAY = 86_400_000;
const todayInBerlin = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" });
const compact = (time: number) => new Date(time).toISOString().slice(0, 10).replace(/-/g, "");
const escaped = (text: string) => text.replace(/\\/g, "\\\\").replace(/\r\n?|\n/g, "\\n").replace(/[;,]/g, "\\$&").replace(/\p{Cc}/gu, " ");

/** Lines may have at most 75 bytes. Longer ones go on in the next line after a space. */
function fold(line: string): string {
  let out = "";
  let size = 0;
  for (const char of line) {
    const bytes = new TextEncoder().encode(char).length;
    if (size + bytes > 75) { out += "\r\n "; size = 1; }
    out += char;
    size += bytes;
  }
  return out;
}

/** An all-day event, because our data has dates and no times. Null without one clear date, or when it has passed. */
export function deadlineFile(
  { id, title, from, deadline, url }: { id: string; title: string; from: string; deadline: string | null; url: string },
  today = todayInBerlin(),
): CalendarFile | null {
  if (!deadline || !/^\d{4}-\d{2}-\d{2}$/.test(deadline) || deadline < today) return null;
  const start = Date.parse(deadline);
  if (Number.isNaN(start)) return null;
  const link = /^https?:\/\/\S+$/.test(url) ? url : null;
  // At 9:00, a week before. When that has already passed, the day before.
  const reminder = start - Date.parse(today) > 7 * DAY ? "-P6DT15H" : "-PT15H";
  const safeId = id.replace(/[^\w-]/g, "-");
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Team 2//Tender deadlines//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:deadline-${safeId}@tender-match.invalid`,
    `DTSTAMP:${compact(Date.parse(today))}T000000Z`,
    `DTSTART;VALUE=DATE:${compact(start)}`,
    `DTEND;VALUE=DATE:${compact(start + DAY)}`,
    `SUMMARY:${escaped(`Deadline: ${title}`)}`,
    `DESCRIPTION:${escaped([from, link && `Official page: ${link}`, "Check the exact date and time on the official page. Some parts may close earlier."].filter(Boolean).join("\n"))}`,
    ...(link ? [`URL:${link}`] : []),
    "TRANSP:TRANSPARENT",
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${escaped(`Deadline soon: ${title}`)}`, `TRIGGER:${reminder}`, "END:VALARM",
    "END:VEVENT", "END:VCALENDAR",
  ];
  return { filename: `deadline-${safeId}.ics`, text: lines.map((line) => `${fold(line)}\r\n`).join("") };
}
