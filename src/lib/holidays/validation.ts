export interface HolidayInput {
  holiday_date: string;
  name: string;
  holiday_type: string;
  description?: string;
}

export interface ValidatedHoliday {
  holiday_date: string;
  year: number;
  name: string;
  holiday_type: string;
  description: string | null;
}

export function validateHolidayInput(raw: HolidayInput): {
  ok: boolean;
  data?: ValidatedHoliday;
  error?: string;
} {
  const holiday_date = raw.holiday_date.trim();
  const name = raw.name.trim();
  const holiday_type = raw.holiday_type.trim() || "government";
  const description = raw.description?.trim() || null;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(holiday_date)) {
    return { ok: false, error: "Holiday date must be in YYYY-MM-DD format." };
  }

  const parsed = new Date(`${holiday_date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) {
    return { ok: false, error: "Holiday date is invalid." };
  }

  if (!name || name.length < 2 || name.length > 150) {
    return {
      ok: false,
      error: "Holiday name must be between 2 and 150 characters.",
    };
  }

  return {
    ok: true,
    data: {
      holiday_date,
      year: Number(holiday_date.slice(0, 4)),
      name,
      holiday_type,
      description,
    },
  };
}

/**
 * Parses either a JSON array of { holiday_date, name, holiday_type? }
 * or CSV lines: YYYY-MM-DD, Holiday Name, optional_type
 */
export function parseHolidayImportText(text: string): {
  ok: boolean;
  items: ValidatedHoliday[];
  error?: string;
} {
  const trimmed = text.trim();
  if (!trimmed) {
    return { ok: false, items: [], error: "Import text is empty." };
  }

  const items: ValidatedHoliday[] = [];

  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed) as Array<Record<string, unknown>>;
      if (!Array.isArray(parsed)) {
        return { ok: false, items: [], error: "JSON must be an array." };
      }
      for (const entry of parsed) {
        const res = validateHolidayInput({
          holiday_date: String(entry.holiday_date ?? entry.date ?? ""),
          name: String(entry.name ?? ""),
          holiday_type: String(entry.holiday_type ?? entry.type ?? "government"),
          description: entry.description ? String(entry.description) : undefined,
        });
        if (!res.ok || !res.data) {
          return { ok: false, items: [], error: res.error };
        }
        items.push(res.data);
      }
      return { ok: true, items };
    } catch {
      return { ok: false, items: [], error: "Invalid JSON format." };
    }
  }

  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  for (const line of lines) {
    // Skip optional CSV header
    if (/^date|^holiday_date/i.test(line)) continue;
    const parts = line.split(",").map((p) => p.trim());
    if (parts.length < 2) {
      return {
        ok: false,
        items: [],
        error: `Invalid CSV line: "${line}". Expected "YYYY-MM-DD, Holiday Name".`,
      };
    }
    const res = validateHolidayInput({
      holiday_date: parts[0],
      name: parts[1],
      holiday_type: parts[2] || "government",
    });
    if (!res.ok || !res.data) {
      return { ok: false, items: [], error: res.error };
    }
    items.push(res.data);
  }

  if (items.length === 0) {
    return { ok: false, items: [], error: "No valid holiday rows found." };
  }

  return { ok: true, items };
}
