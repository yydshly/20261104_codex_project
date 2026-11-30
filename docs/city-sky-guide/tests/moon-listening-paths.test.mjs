import test from "node:test";
import assert from "node:assert/strict";
import { MOON_THEME_GUIDES, buildMoonListeningPaths } from "../data/moon-listening-paths.js";

const step = (id, theme, scene = "culture") => ({ id, theme, scene, title: id });
const catalog = [
  step("moon-feelings-tonight", undefined, "sky"),
  step("moon-feelings-position", undefined, "sky"),
  step("moon-feelings-phase", undefined, "phase"),
  step("moon-feelings-dufu", "family"), step("moon-feelings-stevenson", "family"),
  step("moon-feelings-libai", "home"), step("moon-feelings-nakamaro", "home"),
  step("moon-feelings-kaguya", "parting"), step("moon-feelings-shelley", "parting"),
  step("moon-feelings-sushi", "wish", "history"), step("moon-feelings-wish", "wish", "history"),
  step("moon-feelings-selene", "wish"),
  step("moon-feelings-letter", undefined, "reflection"),
  { ...step("moon-feelings-your-words", undefined, "reflection"), returnToLife: true },
  ...MOON_THEME_GUIDES,
];
const paths = buildMoonListeningPaths(catalog);
const byId = new Map(catalog.map((item) => [item.id, item]));

test("each independent theme stays within its own theme and ends in the user's sky", () => {
  assert.deepEqual(paths.themes.map((path) => path.id), ["family", "home", "parting", "wish"]);
  for (const path of paths.themes) {
    assert.equal(byId.get(path.stepIds[0]).guideRole, "intro");
    assert.equal(byId.get(path.stepIds.at(-1)).guideRole, "outro");
    assert.equal(byId.get(path.stepIds.at(-1)).returnToLife, true);
    assert.ok(path.stepIds.every((id) => byId.get(id).theme === path.id));
    assert.equal(new Set(path.stepIds).size, path.stepIds.length);
  }
});

test("single stories are bounded, with Su Shi's two parts grouped together", () => {
  const stories = paths.themes.flatMap((path) => path.stories);
  const sushi = stories.find((story) => story.id === "moon-feelings-sushi");
  assert.deepEqual(sushi.stepIds, ["moon-feelings-sushi", "moon-feelings-wish", "moon-feelings-wish-outro"]);
  assert.equal(stories.length, 8);
  for (const story of stories) {
    assert.equal(byId.get(story.stepIds.at(-1)).returnToLife, true);
    assert.ok(story.stepIds.every((id) => byId.get(id).theme === story.theme));
    assert.ok(story.contentStepIds.length <= 2);
  }
});

test("the optional all path covers every story once, without repeated theme intros or outros", () => {
  const all = paths.all.stepIds;
  assert.equal(new Set(all).size, all.length);
  assert.equal(all.at(-1), "moon-feelings-your-words");
  assert.ok(all.every((id) => !byId.get(id).guideRole));
  const expectedStories = catalog.filter((item) => ["culture", "history"].includes(item.scene)).map((item) => item.id);
  assert.deepEqual(new Set(all.filter((id) => expectedStories.includes(id))), new Set(expectedStories));
  assert.deepEqual(paths.sky.stepIds, ["moon-feelings-tonight", "moon-feelings-position", "moon-feelings-phase", "moon-feelings-your-words"]);
});

test("broken catalogs fail before a path can silently skip its return segment", () => {
  assert.throws(() => buildMoonListeningPaths(catalog.filter((item) => item.id !== "moon-feelings-home-outro")), /missing/);
  assert.throws(() => buildMoonListeningPaths([...catalog, catalog[0]]), /duplicate/);
});
