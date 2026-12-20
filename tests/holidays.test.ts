import test from "node:test";
import assert from "node:assert/strict";
import {
  parseHolidayImportText,
  validateHolidayInput,
} from "../src/lib/holidays/validation.ts";

test("validateHolidayInput validates date, year extraction, and name", () => {
  const res = validateHolidayInput({
    holiday_date: "2026-12-16",
    name: "Victory Day",
    holiday_type: "government",
  });
  assert.equal(res.ok, true);
  assert.equal(res.data?.year, 2026);
  assert.equal(res.data?.name, "Victory Day");

  assert.equal(
    validateHolidayInput({
      holiday_date: "16-12-2026",
      name: "Victory Day",
      holiday_type: "government",
    }).ok,
    false
  );
});

test("parseHolidayImportText parses CSV and JSON holiday lists", () => {
  const csv = `date,name,type
2026-02-21,Language Martyrs Day,government
2026-03-26,Independence Day,government`;
  const csvRes = parseHolidayImportText(csv);
  assert.equal(csvRes.ok, true);
  assert.equal(csvRes.items.length, 2);
  assert.equal(csvRes.items[0].year, 2026);

  const json = JSON.stringify([
    { holiday_date: "2026-05-01", name: "May Day", holiday_type: "government" },
  ]);
  const jsonRes = parseHolidayImportText(json);
  assert.equal(jsonRes.ok, true);
  assert.equal(jsonRes.items.length, 1);
  assert.equal(jsonRes.items[0].name, "May Day");
});
