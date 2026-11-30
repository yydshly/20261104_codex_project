import { cities } from "./data/cities.js";
import { seasons } from "./data/seasons.js";
import { stellarRegions } from "./data/stellar-regions.js";
import { mountStellarGuideScene } from "./stellar-guide-scenes.js";

const winter = seasons.find(({ id }) => id === "winter");
const beijing = cities.find(({ id }) => id === "beijing");
const orion = stellarRegions.find(({ id }) => id === "orion");
const observation = { state: { city: beijing, day: winter.day, minutes: winter.minutes }, region: orion };

// Phrase boundaries in the recorded 24.4-second MiniMax introduction.
const shots = [
  { at: 0, phase: "galaxy", view: "galaxy-disk", text: "先看看我们所在的银河系" },
  { at: 2.26, phase: "galaxy", view: "galaxy-overview", text: "镜头转到上方，看银盘和旋臂" },
  { at: 4.27, phase: "galaxy", view: "galaxy-sun", text: "蓝色标记是太阳系，金色标记是银心" },
  { at: 6.42, phase: "city", view: "city-east", text: "回到北京冬夜，金线是地平线" },
  { at: 8.62, phase: "city", view: "city-southeast", text: "从东转向东南 135°" },
  { at: 11.35, phase: "region", view: "orion-belt", text: "抬头认出排成一线的猎户座腰带三星" },
  { at: 14.53, phase: "region", view: "orion-betelgeuse", text: "顺着虚线找到橙红色的参宿四" },
  { at: 18.37, text: "接下来跟着参宿四认星，最后查看你所在城市的今晚星空" },
];

export function learnIntroScene(stage, poster) {
  let phase;
  let scene;

  return {
    autoAction: true,
    detachWithin: false,
    preload: ["guide-stellar-galaxy"],
    introCues: shots.map(({ at, phase: next, view, text }) => ({
      at, text, target: stage,
      run({ reducedMotion }) {
        if (!next) return;
        stage.hidden = false;
        poster.hidden = true;
        const changed = phase !== next;
        if (changed) {
          scene?.();
          phase = next;
          scene = mountStellarGuideScene(stage, phase, observation);
        }
        scene.cue(view, { immediate: reducedMotion || at === 0 || (changed && phase === "city") });
      },
    })),
    onPause() { scene?.hold(); },
    onClose() {
      scene?.();
      scene = phase = undefined;
      stage.hidden = true;
      poster.hidden = false;
    },
  };
}
