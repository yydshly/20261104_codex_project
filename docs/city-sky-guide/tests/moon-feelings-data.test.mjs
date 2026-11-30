import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInThisContext } from "node:vm";
import { moonTonight } from "../moon-feelings-data.js";
import { cities } from "../data/cities.js";

runInThisContext(readFileSync(new URL("../vendor/astronomy.browser.min.js", import.meta.url), "utf8"));
const city = (id) => cities.find((item) => item.id === id);

test("Beijing's after-midnight hours belong to the preceding evening", () => {
  const plan = moonTonight(city("beijing"), new Date("2026-11-28T17:00:00Z"));
  assert.equal(plan.nightDate, "2026-11-28");
  assert.equal(plan.nightStart.toISOString(), "2026-11-28T10:00:00.000Z");
  assert.equal(plan.nightEnd.toISOString(), "2026-11-28T22:00:00.000Z");
  const daytime = moonTonight(city("beijing"), new Date("2026-11-28T04:00:00Z"));
  assert.equal(daytime.nightDate, "2026-11-28");
  assert.equal(daytime.current.status === "daylight" || !daytime.current.aboveHorizon, true);
});

test("Sydney's civil 18–06 night honors both DST transitions", () => {
  const spring = moonTonight(city("sydney"), new Date("2026-10-03T07:00:00Z"));
  assert.equal(spring.nightStart.toISOString(), "2026-10-03T08:00:00.000Z");
  assert.equal(spring.nightEnd.toISOString(), "2026-10-03T19:00:00.000Z");
  assert.equal(+spring.nightEnd - +spring.nightStart, 11 * 3600_000);
  const autumn = moonTonight(city("sydney"), new Date("2026-04-04T06:00:00Z"));
  assert.equal(autumn.nightStart.toISOString(), "2026-04-04T07:00:00.000Z");
  assert.equal(autumn.nightEnd.toISOString(), "2026-04-04T20:00:00.000Z");
  assert.equal(+autumn.nightEnd - +autumn.nightStart, 13 * 3600_000);
});

test("Wellington uses its actual civil date and daylight-saving offset", () => {
  const plan = moonTonight(city("wellington"), new Date("2026-11-28T09:30:00Z"));
  assert.equal(plan.nightDate, "2026-11-28");
  assert.equal(plan.nightStart.toISOString(), "2026-11-28T05:00:00.000Z");
  assert.equal(plan.nightEnd.toISOString(), "2026-11-28T17:00:00.000Z");
});

test("All opportunity windows satisfy geometric conditions in northern and southern cities", () => {
  for (const id of ["beijing", "haikou", "sydney", "wellington"]) {
    for (const date of ["2026-11-28T04:00:00Z", "2026-12-09T04:00:00Z", "2027-06-15T04:00:00Z"]) {
      const plan = moonTonight(city(id), new Date(date));
      for (const window of plan.visibleWindows) {
        assert.ok(+window.start >= +plan.nightStart && +window.end <= +plan.nightEnd);
        for (const timestamp of [+window.start, (+window.start + +window.end) / 2, +window.end]) {
          const sample = plan.sampleAt(timestamp);
          assert.ok(sample.alt >= 5 - 0.005, id + " Moon height");
          assert.ok(sample.sunAlt < -6 + 0.005, id + " twilight");
        }
      }
      if (plan.hasRemainingWindow) assert.ok(plan.preview.usable, id + " preview matches window");
      if (plan.nextVisibleAt) {
        assert.ok(plan.nextVisible.usable, id + " next opportunity is valid");
        assert.ok(+plan.nextVisibleAt <= +plan.now + 7 * 86400_000, id + " search is limited to seven days");
      }
      assert.ok(plan.preview.fraction >= 0 && plan.preview.fraction <= 1);
      assert.ok(plan.preview.az >= 0 && plan.preview.az < 360);
      assert.ok(plan.preview.alt >= -90 && plan.preview.alt <= 90);
    }
  }
});

test("A new Moon is not promised as an evening visible Moon", () => {
  const newMoon = Astronomy.SearchMoonPhase(0, new Date("2026-11-01T00:00:00Z"), 40).date;
  const plan = moonTonight(city("beijing"), newMoon);
  // Ecliptic conjunction need not give exactly zero illumination: the Moon's
  // orbit is inclined, so its ecliptic latitude can remain several degrees.
  assert.ok(plan.current.fraction < 0.01);
  assert.equal(plan.hasWindow, false);
  assert.equal(plan.status, "no-window");
  assert.ok(plan.nextVisibleAt);
  assert.ok(+plan.nextVisibleAt > +plan.nightEnd);
});

test("The same instant has the same lunar phase but different local positions", () => {
  const at = new Date("2026-11-28T12:00:00Z");
  const north = moonTonight(city("beijing"), at).current;
  const south = moonTonight(city("sydney"), at).current;
  assert.equal(north.fraction, south.fraction);
  assert.equal(north.phase, south.phase);
  assert.ok(Math.hypot(north.alt - south.alt, north.az - south.az) > 5);
});

test("An observatory handoff preserves the exact minute across time zones", () => {
  const plan = moonTonight(city("wellington"), new Date("2026-11-28T09:30:00Z"));
  const at = new Date("2026-11-28T13:25:00Z");
  const observation = plan.toObservation(at);
  assert.equal(observation.day, "2026-11-28");
  assert.equal(observation.minutes, 21 * 60 + 25);
});

test("An ended evening window remains a replay and gives a later opportunity", () => {
  const now = new Date("2026-11-15T17:00:00Z"); // Beijing, Nov 16 at 01:00.
  const plan = moonTonight(city("beijing"), now);
  assert.equal(plan.nightDate, "2026-11-15");
  assert.equal(plan.hasWindow, true);
  assert.equal(plan.hasRemainingWindow, false);
  assert.equal(plan.status, "past-window");
  assert.ok(+plan.previewAt < +now);
  assert.ok(+plan.nextVisibleAt > +now);
});
