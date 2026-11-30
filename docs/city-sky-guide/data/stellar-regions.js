import { emuStoryArchive } from "./emu-story-archive.js";
import { photoExample } from "./photo.js";
import { photoRecognitionSamples } from "./photo-recognition-samples.js";

const summerPhoto = photoRecognitionSamples.find(({ id }) => id === "summer");
const coalsack = emuStoryArchive;
const innerMilkyWay = emuStoryArchive.wide;

function archivePhoto({ file, alt, credit, source, license, licenseUrl }) {
  return { src: "./assets/" + file, alt, credit, sourceUrl: source, license, licenseUrl };
}

export const stellarRegions = [
  {
    id: "orion",
    title: "猎户座与猎户座大星云",
    constellationId: "Ori",
    overview: "猎户腰带由三颗看起来排成一线的恒星组成。腰带旁的猎户座大星云 M42 是银河系里的气体和尘埃云，里面有正在形成和刚形成不久的恒星。腰带和星云都能用来找路，它们在天空上挨得近，实际离我们的距离各不相同。",
    observe: "先找间距近似、排成一行的腰带三星，再找橙红色的参宿四。从腰带向猎户短剑一侧看，在暗夜里可能看见 M42 的朦胧亮斑。双筒望远镜更容易看出它与点状恒星的不同。",
    stars: [
      { id: 26311, cue: "参宿二在腰带三星正中。" },
      { id: 27989, cue: "参宿四呈橙红色，在猎户的肩膀一侧。" },
      { id: 24436, cue: "参宿七偏蓝白，在腰带另一侧的脚边。" },
    ],
    stories: [
      { id: "shen-shang", label: "参商为什么难相见" },
      { id: "greek-orion", label: "猎人俄里翁和蝎子" },
    ],
    photo: { ...photoExample, src: "./assets/photo-orion.webp", alt: "猎户座实拍。三颗亮星排成腰带，星云位于短剑一带。" },
    references: [
      { label: "NASA 哈勃 · 猎户座大星云近照", url: "https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-42/" },
    ],
  },
  {
    id: "summer-triangle",
    title: "天鹅座与夏季大三角",
    constellationId: "Cyg",
    overview: "天津四、织女星、牛郎星分别属于天鹅座、天琴座和天鹰座。三颗星在地球视角里围成一个大三角，实际距离各不相同。天鹅座横过银河光带，适合对照城市里能看见的亮星和暗夜里才容易看见的银河。",
    observe: "先找三颗亮星围成的三角，再从天津四顺着一长一短两条星链认出北十字。城市里可以先用亮星定位置，银河光带需要更暗、更清朗的天空。",
    stars: [
      { id: 102098, cue: "天津四在天鹅的尾端，也是北十字长轴的一端。" },
      { id: 91262, cue: "织女星是三角里从地球看起来最亮的一颗，在天琴座。" },
      { id: 97649, cue: "牛郎星在天鹰座。暗夜里可试找它身旁的两颗较暗恒星。" },
    ],
    stories: [
      { id: "summer", label: "银河两岸的七夕" },
      { id: "japanese-tanabata", label: "日本七夕的纸笺与天河" },
    ],
    photo: { ...summerPhoto, alt: "日本长野实拍的夏季大三角，三个顶点附近是银河星野。" },
    references: [
      { label: "ESA／哈勃 · 夏季大三角的另一张实拍", url: "https://esahubble.org/images/heic0720c/" },
    ],
  },
  {
    id: "scorpius",
    title: "天蝎座与银河内侧方向",
    constellationId: "Sco",
    overview: "橙红色的心宿二是一颗红超巨星。从它出发，沿天蝎座弯曲的尾巴找到银河密集的一带，再往人马座方向就会接近银心所在的天区。心宿二、银河背景里的恒星和银心沿着不同视线、分布在不同距离。",
    observe: "在中国中纬度城市的夏夜，先找南方一带颜色偏暖的心宿二，再沿弯曲星链找蝎尾。低空容易被楼宇、山峦和雾霾挡住。更偏南的城市能从更高处看这片天区，具体高度以当地当时的星图为准。",
    stars: [
      { id: 80763, cue: "心宿二是蝎身中央的亮星。也可以用双筒望远镜比较它与周围恒星的颜色。" },
      { id: 85927, name: "尾宿八 · Shaula", cue: "尾宿八在蝎尾末端，可和旁边较暗的星一起认出尾钩。" },
    ],
    stories: [
      { id: "antares-atmosphere", label: "人类怎样看见心宿二的大气" },
      { id: "shen-shang", label: "参商为什么难相见" },
    ],
    photo: archivePhoto(innerMilkyWay),
    references: [
      { label: "ESO · 心宿二在天蝎座中的位置实拍", url: "https://www.eso.org/public/images/eso1726d/" },
      { label: "NASA · 人马座方向的银河中央隆起", url: "https://science.nasa.gov/image-detail/image1hubble-2/" },
      { label: "国家天文科学数据中心 · 尾宿八", url: "https://nadc.china-vo.org/astrodict/termdetails?id=114" },
    ],
  },
  {
    id: "crux",
    title: "南十字座与煤袋暗星云",
    constellationId: "Cru",
    overview: "南十字座有四颗明亮的主星。十字旁边的煤袋暗星云是一团星际尘埃，从地球看，它遮弱了后方银河恒星的光，呈现一片暗斑。在一些澳大利亚原住民族的传统里，这片暗斑是天空鸸鹋的头部。",
    observe: "试着在悉尼等南半球城市找南十字。沿十字长轴从十字架一指向十字架二，再向外延伸约四倍半长轴，可以估计南天极。暗空里，还可以比较十字旁的煤袋暗星云和明亮的银河背景。",
    stars: [
      { id: 61084, cue: "十字架一和十字架二构成长轴。先认出这两个端点。" },
      { id: 60718, cue: "十字架二是指向南天极方向的长轴端点。" },
      { id: 71683, cue: "南门二在相邻的半人马座。它和附近的马腹一是寻找南十字的路标。" },
    ],
    stories: [
      { id: "sky-emu", label: "银河的暗处藏着一只鸸鹋" },
      { id: "hokulea", label: "在海上跟着星星认路" },
    ],
    photo: archivePhoto(coalsack),
    references: [
      { label: "ESO · 煤袋暗星云在南十字附近的位置", url: "https://www.eso.org/public/images/eso1539b/" },
    ],
  },
];
