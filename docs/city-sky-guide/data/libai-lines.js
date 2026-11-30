// Original poetic storytelling for the listening experience. Apart from the
// marked poem excerpts, these are not Li Bai's words or claims about his life.
export const LIBAI_SENTENCES = [
  { id: "moon-feelings-libai-line-01", beat: "moonlight", text: "夜深了。诗里的远行人，看见月光落在床前。" },
  { id: "moon-feelings-libai-line-02", beat: "moonlight", text: "白白的一片，像霜。越是安静，越容易想起远方。" },
  { id: "moon-feelings-libai-line-03", beat: "look-up", text: "他慢慢抬起头，望向明月：举头望明月。" },
  { id: "moon-feelings-libai-line-04", beat: "look-up", text: "月亮挂在天上，故乡却在心里，一下子近了。" },
  { id: "moon-feelings-libai-line-05", beat: "look-down", text: "他又低下头：低头思故乡。" },
  { id: "moon-feelings-libai-line-06", beat: "look-down", text: "想起的也许不是山川，是一顿家常饭，是有人喊你回家的声音。" },
  { id: "moon-feelings-libai-line-07", beat: "home", text: "如果今晚，也有一个人、一个地方让你挂念，就在心里多留一会儿。" },
  { id: "moon-feelings-libai-line-08", beat: "home", text: "现在，回到你所在城市今晚的月亮，留一句想说的话。" },
];

export const LIBAI_NARRATION = LIBAI_SENTENCES.map((line) => line.text).join("");
