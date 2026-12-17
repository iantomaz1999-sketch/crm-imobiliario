/** Montar e ler eventos no formato iCalendar (.ics), usado pelo Calendário do iPhone e pelo iCloud. */

export const AGENDA_TZ = "America/Sao_Paulo";

export type IcsEventInput = {
  uid: string;
  start: Date;
  end: Date;
  allDay?: boolean;
  summary: string;
  location?: string | null;
  description?: string | null;
  url?: string | null;
  /** Lembrete N minutos antes */
  alarmMinutes?: number | null;
};

export type ParsedEvent = {
  uid: string;
  recurrenceId: string | null;
  summary: string;
  location: string | null;
  description: string | null;
  start: Date;
  end: Date | null;
  allDay: boolean;
  cancelled: boolean;
};

function escText(v: string) {
  return v.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

function unescText(v: string) {
  return v.replace(/\\([\\;,nN])/g, (_, c: string) => (c === "n" || c === "N" ? "\n" : c));
}

/** Quebra linhas longas (limite de 75 bytes do padrão). */
function fold(line: string) {
  const out: string[] = [];
  let cur = "";
  let bytes = 0;
  for (const ch of line) {
    const b = Buffer.byteLength(ch);
    if (bytes + b > 74) {
      out.push(cur);
      cur = " ";
      bytes = 1;
    }
    cur += ch;
    bytes += b;
  }
  out.push(cur);
  return out.join("\r\n");
}

export function fmtUtc(d: Date) {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function fmtDate(d: Date) {
  // Dia no fuso de Brasília
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: AGENDA_TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  return p.replace(/-/g, "");
}

export function eventLines(e: IcsEventInput): string[] {
  const lines = ["BEGIN:VEVENT", `UID:${e.uid}`, `DTSTAMP:${fmtUtc(new Date())}`];
  if (e.allDay) {
    lines.push(`DTSTART;VALUE=DATE:${fmtDate(e.start)}`, `DTEND;VALUE=DATE:${fmtDate(new Date(e.end.getTime()))}`);
  } else {
    lines.push(`DTSTART:${fmtUtc(e.start)}`, `DTEND:${fmtUtc(e.end)}`);
  }
  lines.push(`SUMMARY:${escText(e.summary)}`);
  if (e.location) lines.push(`LOCATION:${escText(e.location)}`);
  if (e.description) lines.push(`DESCRIPTION:${escText(e.description)}`);
  if (e.url) lines.push(`URL:${e.url}`);
  if (e.alarmMinutes != null && !e.allDay) {
    lines.push("BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${escText(e.summary)}`, `TRIGGER:-PT${e.alarmMinutes}M`, "END:VALARM");
  }
  lines.push("END:VEVENT");
  return lines;
}

export function calendarIcs(events: IcsEventInput[], name?: string) {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//CRM Imobiliario//Agenda//PT-BR", "CALSCALE:GREGORIAN"];
  if (name) {
    lines.push(`X-WR-CALNAME:${escText(name)}`, `X-WR-TIMEZONE:${AGENDA_TZ}`, "REFRESH-INTERVAL;VALUE=DURATION:PT15M", "X-PUBLISHED-TTL:PT15M");
  }
  for (const e of events) lines.push(...eventLines(e));
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

// ---------- Leitura ----------

/** Diferença (ms) entre o horário local do fuso e o UTC num instante. */
function tzOffset(ts: number, tz: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(ts));
  const g = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute"), g("second")) - ts;
}

function zonedToUtc(y: number, mo: number, d: number, h: number, mi: number, s: number, tz: string) {
  let zone = tz;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
  } catch {
    zone = AGENDA_TZ;
  }
  const guess = Date.UTC(y, mo - 1, d, h, mi, s);
  let ts = guess - tzOffset(guess, zone);
  ts = guess - tzOffset(ts, zone);
  return new Date(ts);
}

function parseDate(value: string, params: Record<string, string>): { date: Date; allDay: boolean } | null {
  const m = value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/);
  if (!m) return null;
  const [, y, mo, d, h, mi, s, z] = m;
  if (!h || params.VALUE === "DATE") {
    return { date: zonedToUtc(+y, +mo, +d, 0, 0, 0, AGENDA_TZ), allDay: true };
  }
  if (z) return { date: new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +s)), allDay: false };
  return { date: zonedToUtc(+y, +mo, +d, +h, +mi, +s, params.TZID ?? AGENDA_TZ), allDay: false };
}

function parseLine(line: string) {
  let inQuote = false;
  let colon = -1;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') inQuote = !inQuote;
    else if (c === ":" && !inQuote) {
      colon = i;
      break;
    }
  }
  if (colon < 0) return null;
  const [name, ...rawParams] = line.slice(0, colon).split(";");
  const params: Record<string, string> = {};
  for (const p of rawParams) {
    const eq = p.indexOf("=");
    if (eq > 0) params[p.slice(0, eq).toUpperCase()] = p.slice(eq + 1).replace(/^"|"$/g, "");
  }
  return { name: name.toUpperCase(), params, value: line.slice(colon + 1) };
}

/** Lê os eventos (VEVENT) de um texto .ics. */
export function parseIcs(ics: string): ParsedEvent[] {
  const lines = ics.replace(/\r?\n[ \t]/g, "").split(/\r?\n/);
  const events: ParsedEvent[] = [];
  let cur: Partial<ParsedEvent> | null = null;
  let nested = 0;
  for (const raw of lines) {
    const line = parseLine(raw);
    if (!line) continue;
    if (line.name === "BEGIN") {
      if (line.value === "VEVENT") {
        cur = { recurrenceId: null, location: null, description: null, end: null, allDay: false, cancelled: false, summary: "" };
      } else if (cur) nested++;
      continue;
    }
    if (line.name === "END") {
      if (line.value === "VEVENT" && cur) {
        if (cur.uid && cur.start) events.push(cur as ParsedEvent);
        cur = null;
        nested = 0;
      } else if (cur) nested--;
      continue;
    }
    if (!cur || nested > 0) continue;
    switch (line.name) {
      case "UID":
        cur.uid = line.value;
        break;
      case "RECURRENCE-ID":
        cur.recurrenceId = line.value;
        break;
      case "SUMMARY":
        cur.summary = unescText(line.value);
        break;
      case "LOCATION":
        cur.location = unescText(line.value) || null;
        break;
      case "DESCRIPTION":
        cur.description = unescText(line.value) || null;
        break;
      case "STATUS":
        cur.cancelled = line.value.toUpperCase() === "CANCELLED";
        break;
      case "DTSTART": {
        const d = parseDate(line.value, line.params);
        if (d) {
          cur.start = d.date;
          cur.allDay = d.allDay;
        }
        break;
      }
      case "DTEND": {
        const d = parseDate(line.value, line.params);
        if (d) cur.end = d.date;
        break;
      }
    }
  }
  return events;
}
