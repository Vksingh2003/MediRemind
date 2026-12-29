import { test, expect } from "vitest";
import { utc, day, schedule } from "../backend/src/jobs";
test("Kolkata midnight crosses UTC day", () =>
  expect(utc("2026-04-15T00:00", "Asia/Kolkata")).toBe(
    Date.parse("2026-04-14T18:30Z"),
  ));
test("local day", () =>
  expect(day(Date.parse("2026-04-14T21:30Z"), "Asia/Kolkata")).toBe(
    "2026-04-15",
  ));
test("spring gap excluded", () =>
  expect(utc("2026-03-08T02:30", "America/New_York")).toBeNaN());
test("winter offset", () =>
  expect(utc("2026-02-01T12:30", "America/New_York")).toBe(
    Date.parse("2026-02-01T17:30Z"),
  ));
test("summer offset", () =>
  expect(utc("2026-07-01T12:30", "America/New_York")).toBe(
    Date.parse("2026-07-01T16:30Z"),
  ));
test("no scheduled doses as needed", () =>
  expect(
    schedule({}, { status: "Active", spec: '{"times":""}' }, "UTC", Date.now()),
  ).toEqual([]));
