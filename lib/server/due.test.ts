import assert from "node:assert/strict";
import { test } from "node:test";
import { duePrayers, nearbyDayKeys, nearbyMonths } from "./due.ts";

const at = (iso: string) => Date.parse(iso);

// Makkah on 3 December 2026, taken from the live API.
const day = {
  fajr: at("2026-12-03T05:22:00+03:00"),
  sunrise: at("2026-12-03T06:43:00+03:00"),
  dhuhr: at("2026-12-03T12:10:00+03:00"),
  asr: at("2026-12-03T15:17:00+03:00"),
  maghrib: at("2026-12-03T17:38:00+03:00"),
  isha: at("2026-12-03T19:08:00+03:00"),
  hijri: "23 Jumada al-akhirah 1448",
  tz: "Asia/Riyadh",
  method: "Umm Al-Qura University, Makkah",
};

test("nothing is due before a prayer starts", () => {
  const now = at("2026-12-03T15:16:59+03:00");
  assert.deepEqual(duePrayers([day], now - 60_000, now), []);
});

test("a prayer is due the moment it starts", () => {
  const now = day.asr;
  const due = duePrayers([day], now - 30_000, now);
  assert.equal(due.length, 1);
  assert.equal(due[0].prayer, "asr");
  assert.equal(due[0].at, day.asr);
  assert.equal(due[0].tz, "Asia/Riyadh");
});

test("a prayer is still due a few seconds late", () => {
  const now = day.asr + 25_000;
  assert.equal(duePrayers([day], day.asr - 5_000, now).length, 1);
});

test("a prayer is not sent twice", () => {
  const now = day.asr + 60_000;
  // sentUpTo is set to the prayer's own time after the first send.
  assert.deepEqual(duePrayers([day], day.asr, now), []);
});

test("a prayer more than ten minutes old is dropped", () => {
  const now = day.asr + 10 * 60_000 + 1;
  assert.deepEqual(duePrayers([day], day.asr - 60_000, now), []);
});

test("a prayer exactly ten minutes old is still sent", () => {
  const now = day.asr + 10 * 60_000;
  assert.equal(duePrayers([day], day.asr - 60_000, now).length, 1);
});

test("a phone that joined after a prayer started is not told about it", () => {
  const joined = day.asr + 60_000;
  assert.deepEqual(duePrayers([day], joined, joined + 30_000), []);
});

test("sunrise is never sent", () => {
  const now = day.sunrise;
  assert.deepEqual(duePrayers([day], now - 60_000, now), []);
});

test("the same day listed twice gives one reminder", () => {
  const now = day.maghrib;
  assert.equal(duePrayers([day, { ...day }], now - 60_000, now).length, 1);
});

test("broken times are ignored", () => {
  const bad = { ...day, asr: Number.NaN };
  assert.deepEqual(duePrayers([bad], day.asr - 60_000, day.asr), []);
});

test("nearby days cover yesterday, today and tomorrow in UTC", () => {
  assert.deepEqual(nearbyDayKeys(at("2026-12-03T12:00:00Z")), [
    "2026-12-02",
    "2026-12-03",
    "2026-12-04",
  ]);
});

test("nearby days find the local date at both ends of the world", () => {
  const now = at("2026-12-03T11:00:00Z");
  const keys = nearbyDayKeys(now);
  // UTC+14 is already on 4 December. UTC-12 is still on 2 December.
  assert.ok(keys.includes("2026-12-04"));
  assert.ok(keys.includes("2026-12-02"));
});

test("nearby months are one month in the middle of a month", () => {
  assert.deepEqual(nearbyMonths(at("2026-12-15T12:00:00Z")), ["2026-12"]);
});

test("nearby months are two months at a month edge", () => {
  assert.deepEqual(nearbyMonths(at("2026-12-01T03:00:00Z")), ["2026-11", "2026-12"]);
  assert.deepEqual(nearbyMonths(at("2026-12-31T20:00:00Z")), ["2026-12", "2027-01"]);
});
