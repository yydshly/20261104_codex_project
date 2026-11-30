export const roomBetelgeuse = {
  id: "room-betelgeuse",
  title: "在房间里找参宿四",
  narration: "先看看猎户座的腰带。第一颗，参宿一。沿着腰带，第二颗是参宿二，第三颗是参宿三。现在看看猎户的肩膀。那颗橙红色的星，叫参宿四。我们就在这片星空下，安静地待一会儿。",
};

// HIP identifiers and light channels are in narration order. The hardware
// controller's actual pixel indices are supplied at installation.
export const roomStars = [
  { key: "alnitak", hip: 26727, name: "参宿一", color: "#d7e9ff" },
  { key: "alnilam", hip: 26311, name: "参宿二", color: "#d7e9ff" },
  { key: "mintaka", hip: 25930, name: "参宿三", color: "#d7e9ff" },
  { key: "betelgeuse", hip: 27989, name: "参宿四", color: "#ffbe82" },
];

// Media timestamps measured against the MiniMax recording. A null key leaves
// the room at its dim resting level while the narration introduces the view.
export const roomCues = [
  { at: 0, key: null, text: "先看看猎户座的腰带" },
  { at: 3.12, key: "alnitak", text: "参宿一 · 腰带一端" },
  { at: 5.98, key: "alnilam", text: "参宿二 · 腰带中央" },
  { at: 7.57, key: "mintaka", text: "参宿三 · 腰带另一端" },
  { at: 8.72, key: null, text: "离开腰带，看看猎户的肩膀" },
  { at: 13.01, key: "betelgeuse", text: "参宿四 · 猎户肩上的橙红亮星" },
  { at: 14.53, key: null, text: "我们就在这片星空下，安静地待一会儿" },
];
