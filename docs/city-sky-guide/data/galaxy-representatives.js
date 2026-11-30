const ccBy = "https://creativecommons.org/licenses/by/4.0/";
const whirlpoolPhoto = "https://esahubble.org/images/heic0506a/";
const m87Photo = "https://esahubble.org/images/heic2411b/";
const ehtPhoto = "https://www.eso.org/public/images/eso1907a/";
const rosseDrawing = "https://commons.wikimedia.org/wiki/File:M51Rosse.png";
const messierCatalog = {
  label: "巴伐利亚州立图书馆 · 梅西耶星表原刊（1781），第 227–267 页",
  url: "https://www.digitale-sammlungen.de/en/view/bsb10538209",
};

export const representativeGalaxyCases = [
  {
    id: "m51",
    title: "涡状星系 M51",
    question: "旋臂最早是怎么被认出来的？",
    answer: "同一团光，梅西耶先记下位置，帕森斯后来辨认出旋涡状的轮廓。今天的照片和光谱让人进一步看见旋臂里的尘埃、年轻恒星和分子气体。",
    photo: {
      file: "m51-hubble.webp",
      alt: "哈勃实拍，M51 的蓝色旋臂、深色尘埃和一旁的伴星系 NGC 5195",
      credit: "NASA, ESA, S. Beckwith (STScI), and The Hubble Heritage Team (STScI/AURA)",
      source: whirlpoolPhoto,
      license: ccBy,
      label: "哈勃实拍",
    },
    model: {
      id: "m51",
      note: "绕着模型看两条主要旋臂、扁平星盘和伴星系 NGC 5195。颜色和距离为结构示意。",
    },
    facts: [
      { title: "两条主要旋臂", text: "我们近乎正对 M51 的星盘，弯曲的亮带容易辨认。换到侧面，旋臂和星盘的关系就更清楚。" },
      { title: "伴星系 NGC 5195", text: "实拍中较小的伴星系在一条旋臂附近。两者的引力相互作用会扰动较大星系里的气体。" },
      { title: "尘埃和新生恒星", text: "暗带显示尘埃吸收背景星光。亮蓝星团和部分粉红色发光区，标出年轻恒星活动的地方。" },
    ],
    records: [
      {
        id: "messier-m51",
        year: "1773 年",
        title: "从追彗星的记录里认出一块淡光",
        person: "夏尔·梅西耶",
        evidence: "梅西耶在 1773 年 10 月 13 日追踪彗星时看到这块微弱的光斑，记录了它的位置。后来的星表条目还写下了两个近邻的亮中心。",
        inference: "星表让后来的人知道该往哪里看，并能把这块淡光和沿天空移动的彗星区分开来。",
        source: messierCatalog,
      },
      {
        id: "rosse",
        year: "1845–1850 年",
        title: "从多次观测中认出旋涡",
        person: "威廉·帕森斯（罗斯伯爵）",
        evidence: "帕森斯用口径约 1.8 米的反射望远镜，在 1845 年辨认出 M51 的旋涡结构。反复观测后，他在 1850 年论文中发表了一幅更细致的图。",
        inference: "观测确认了天空投影中的旋涡结构。要知道它是不是银河系之外的另一个恒星系统，还需要独立的距离证据。",
        source: {
          label: "帕森斯 · 1850 年论文扫描和原始图版 XXXV",
          url: "https://www.sunflower-astronomy.com/Books/Observations_of_the_Nebulae/Observations_of_the_Nebulae.html",
        },
        extraSource: {
          label: "英国皇家学会期刊原文转录（第 505、509 页）",
          url: "https://jimclifford.ca/philosophical-transactions-ocr-1665-1869/articles/jstor-108449/",
        },
        image: {
          file: "m51-rosse.webp",
          alt: "1850 年论文中 M51 的版画，黑白笔触勾勒出双旋臂和伴星系",
          credit: "William Parsons · Philosophical Transactions of the Royal Society, 140 (1850)",
          source: rosseDrawing,
          license: "https://creativecommons.org/publicdomain/mark/1.0/",
          note: "1850 年刊载的观测图版。网页版转为 WebP。",
        },
      },
      {
        id: "m51-hubble",
        year: "2005 年",
        title: "实拍分辨尘埃带、星团与伴星系",
        person: "史蒂文·贝克威思与哈勃遗产团队",
        evidence: "哈勃先进巡天相机用多个波段拍下 M51，影像里可分辨暗色尘埃带、亮蓝的年轻星团、粉红色发光区和旁边的 NGC 5195。",
        inference: "旋臂中能同时看到尘埃和造星活动的线索。伴星系的引力如何影响气体，需要结合观测与动力学研究来解释。",
        source: { label: "ESA/Hubble · 实拍、滤镜和图像说明", url: whirlpoolPhoto },
      },
      {
        id: "m51-paws",
        year: "2013 年",
        title: "用分子谱线给气体画地图",
        person: "Eva Schinnerer 等（PAWS 巡天团队）",
        evidence: "团队用 IRAM 射电望远镜测量一氧化碳的谱线，画出分子气体的分布，再与年轻恒星形成的观测图对照。",
        inference: "在一些地方，分子气体和新生恒星的亮区彼此错开。把不同波段摆在一起，才能追踪原材料与造星活动之间的关系。",
        source: { label: "PAWS 团队 · 2013 年原论文", url: "https://arxiv.org/abs/1304.1801" },
      },
    ],
  },
  {
    id: "m87",
    title: "巨椭圆星系 M87",
    question: "从一束细光，怎么找到星系中心的黑洞？",
    answer: "早期底片先记录从中心伸出的细光。后来的望远镜量出中心邻域的物质运动，并用毫米波观测得到黑洞阴影附近的亮环。",
    photo: {
      file: "m87-hubble.webp",
      alt: "哈勃实拍，M87 的星光在明亮中心周围弥散，蓝白喷流从中心伸向右上方",
      credit: "NASA, ESA, A. Lessing (Stanford University), E. Baltz (Stanford University), M. Shara (AMNH), J. DePasquale (STScI)",
      source: m87Photo,
      license: ccBy,
      label: "哈勃实拍",
    },
    model: {
      id: "m87",
      note: "模型展示厚实的恒星分布与中心喷流。喷流和中心区域做了比例夸张，黑洞尺度请对照毫米波成像。",
    },
    facts: [
      { title: "厚实的恒星分布", text: "照片上，弥散的星光围绕中心逐渐减弱。结合恒星运动，研究者推断 M87 的真实形状呈三轴椭球。" },
      { title: "中心喷流", text: "实拍中细长的亮束从星系中心伸出，主要由高速运动的等离子体形成。" },
      { title: "M87*", text: "这是中心黑洞的名称。毫米波成像中的亮环来自黑洞附近的辐射，中间较暗处是黑洞阴影。" },
    ],
    records: [
      {
        id: "messier-m87",
        year: "1781 年",
        title: "把室女座方向的光斑编入星表",
        person: "夏尔·梅西耶",
        evidence: "1781 年的星表把这块位于室女座方向的微光列为第 87 项，记下它靠近一颗八等星，并留下位置读数。",
        inference: "这条记录让后来的人可以对准同一个天体。关于喷流与中心黑洞的证据，来自随后分辨率更高的观测。",
        source: messierCatalog,
      },
      {
        id: "curtis",
        year: "1918 年",
        title: "从摄影底片里辨出一束细光",
        person: "赫伯·柯蒂斯",
        evidence: "柯蒂斯在分析利克天文台的反射望远镜底片时，在 NGC 4486 的中心旁辨认出一束细直的光。NGC 4486 是 M87 的另一个编号。",
        inference: "底片记录了后来称为喷流的结构。单凭这张底片，当时还无从确认它的动力源。",
        source: {
          label: "利克天文台《星云研究》原刊第 13 卷，第 31 页",
          url: "https://books.google.com/books?id=PWJNAAAAYAAJ&pg=PA31",
        },
        extraSource: {
          label: "Linda Hall 图书馆 · 柯蒂斯原刊引文与图版",
          url: "https://www.lindahall.org/about/news/scientist-of-the-day/heber-curtis/",
        },
      },
      {
        id: "eht",
        year: "2017–2019 年",
        title: "用分布在全球的望远镜看见黑洞阴影",
        person: "事件视界望远镜（EHT）合作团队",
        evidence: "团队在 2017 年联合地面射电望远镜采集毫米波观测。独立小组重建出的影像都有亮环和较暗的中心，结果于 2019 年发表。",
        inference: "亮环和中央暗区的大小、形状，符合超大质量黑洞周围辐射和黑洞阴影的预期。影像由实测信号重建。",
        source: { label: "EHT · 2019 年 M87 黑洞阴影论文", url: "https://arxiv.org/abs/1906.11238" },
        extraSource: { label: "欧洲南方天文台 · EHT 原始发布图", url: ehtPhoto },
        image: {
          file: "m87-eht.webp",
          alt: "M87* 的毫米波成像，橙色亮环包围中央较暗的黑洞阴影",
          credit: "EHT Collaboration",
          source: ehtPhoto,
          license: ccBy,
          note: "EHT 毫米波观测重建图。网页采用缩小的 WebP 版。",
        },
      },
      {
        id: "m87-shape",
        year: "2023 年",
        title: "用恒星的运动推断星系的立体形状",
        person: "艾米莉·利波尔德、马中珮、乔内尔·沃尔什",
        evidence: "研究者用凯克望远镜测量 M87 不同位置恒星沿视线的速度，发现运动的轴线与照片上星光外形的长轴存在夹角。",
        inference: "结合速度图和恒星轨道模型，研究结果支持 M87 的三个主轴长度不同。照片是天空上的投影，速度数据补上了判断立体结构的证据。",
        source: { label: "利波尔德等 · 2023 年凯克观测论文", url: "https://arxiv.org/abs/2302.07884" },
        extraSource: { label: "ESA/Hubble · 实拍与推断出的立体外形", url: "https://esahubble.org/images/opo23011a/" },
      },
    ],
  },
];
