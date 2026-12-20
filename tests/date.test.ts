import test from "node:test";
import assert from "node:assert/strict";
import { formatDateDisplay, formatDateTimeDisplay } from "../src/lib/date.ts";

test("formatDateDisplay formats YYYY-MM-DD as dd-Mmm-yyyy", () => {
  assert.equal(formatDateDisplay("2027-01-01"), "01-Jan-2027");
  assert.equal(formatDateDisplay("2026-12-20"), "20-Dec-2026");
  assert.equal(formatDateDisplay(null), "—");
});

test("formatDateTimeDisplay formats ISO timestamps as dd-Mmm-yyyy HH:MM:SS", () => {
  assert.equal(
    formatDateTimeDisplay("2026-12-20T14:30:05.000Z"),
    "20-Dec-2026 14:30:05"
  );
});
