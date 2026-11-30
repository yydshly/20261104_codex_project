// These are semantic beats of ONE recording, not separate synthesis requests.
// Documented background and the original poem are distinguished from our reading.
export const SUSHI_STORY_SEGMENTS = [
  {id:'remembering', beat:'remembering', label:'想念弟弟 · 词序里的“兼怀子由”', pauseAfter:.65,
    text:'一零七六年中秋，苏轼在密州写下水调歌头。词前的小序里有一句，兼怀子由。子由就是他的弟弟苏辙。兄弟多年没有相见。读到这几个字，月亮之外，我们也看见了一份对亲人的惦记。'},
  {id:'separation', beat:'separation', label:'不舍 · 何事长向别时圆', pauseAfter:.75,
    text:'词里，他问月亮，不应有恨，何事长向别时圆？人还隔着距离，月亮却这样圆。这几句追问，让人读到团圆的盼望，也读到不能相聚的不舍。'},
  {id:'acceptance', beat:'acceptance', label:'圆缺与聚散 · 原词与原创解读', pauseAfter:.65,
    text:'接着，词里的目光慢慢转开。人有悲欢离合，月有阴晴圆缺，此事古难全。圆缺是月亮的变化，聚散是人的经历。读到这里，或许可以给不圆满留一点位置。'},
  {id:'blessing', beat:'blessing', label:'祝愿 · 但愿人长久，千里共婵娟', pauseAfter:.9,
    text:'最后，他把牵挂写成了祝愿。但愿人长久，千里共婵娟。相隔千里，仍愿亲人平安长久。那份想念并没有消失，只是有了一个温柔的去处。'},
  {id:'return-local', beat:'return-local', label:'回到你的城市 · 留一句自己的话',
    text:'现在，回到你选的城市，和画面标出的今晚。月亮未必正圆，窗外也未必看得见它。如果你也想起了谁，可以留一句自己的话。一声问候，一句祝愿，或者只是，今晚，我想起了你。'},
];

export const SUSHI_STORY_NARRATION = SUSHI_STORY_SEGMENTS.map(part => part.text).join('');
export const SUSHI_STORY_TTS_TEXT = SUSHI_STORY_SEGMENTS.map((part,index) =>
  part.text + (index < SUSHI_STORY_SEGMENTS.length - 1 ? `<#${part.pauseAfter}#>\n` : '')).join('');
export const SUSHI_STORY_ASSET_ID = 'moon-feelings-sushi-complete';
export const SUSHI_STORY = {
  id:'moon-feelings-sushi', audioId:SUSHI_STORY_ASSET_ID, title:'苏轼 · 从想念弟弟到月下祝愿',
  scene:'history', theme:'wish', kind:'有据经历 · 原词与原创解读', continuousNarration:true,
  selfContainedReturn:true, narration:SUSHI_STORY_NARRATION,
  quote:'兼怀子由。\n不应有恨，何事长向别时圆？\n人有悲欢离合，月有阴晴圆缺，此事古难全。\n但愿人长久，千里共婵娟。',
  evidence:'《水调歌头》作于1076年中秋，苏轼在密州（今山东诸城），词序“兼怀子由”中的子由是弟弟苏辙，兄弟多年未见。“不舍、接纳、祝愿”的变化依据原词作文学理解；“给不圆满留一点位置”“温柔的去处”及生活提问是星野手记原创解读，不是苏轼心理实录。当前星空按所选城市与当地时刻计算，不复原1076年中秋的天气或月位；共享月光的文学祝愿不保证任意两地同时见月。',
  storyBeats:SUSHI_STORY_SEGMENTS.map(({id,beat,label}) => ({id,beat,label})),
};
