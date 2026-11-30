const andromedaSurvey = {
  label: "NASA · 哈勃仙女座星系全景研究",
  url: "https://science.nasa.gov/missions/hubble/nasas-hubble-traces-hidden-history-of-andromeda-galaxy/",
};

const rotationPaper = {
  label: "鲁宾与福特 · 1970 年自转测量论文",
  url: "https://www.physics.rutgers.edu/~saurabh/690/Rubin-Ford-1970.pdf",
};

export const galaxyHistory = [
  {
    id: "al-sufi",
    year: "约 964 年",
    title: "记录夜空中的一小片云",
    person: "阿卜杜勒·拉赫曼·苏菲",
    evidence: "苏菲在《恒星书》中记录了仙女座方向的一片淡淡的「小云」。牛津保存的数字化手稿是后世抄本。",
    inference: "这留下了如今称为仙女座星系的早期观测记录。当时还无法确定这片光来自多远。",
    source: {
      label: "牛津博德利图书馆 · 《恒星书》抄本",
      url: "https://digital.bodleian.ox.ac.uk/objects/c1caa84c-f6d2-483f-9eb4-2439cccdc801/",
    },
    extraSource: {
      label: "美国国会图书馆 · 仙女座的早期记录",
      url: "https://www.loc.gov/static/collections/finding-our-place-in-the-cosmos-with-carl-sagan/articles-and-essays/modeling-the-cosmos/the-milky-way-one-of-the-many-galaxies.html",
    },
  },
  {
    id: "marius",
    year: "1612 年",
    title: "第一次有记录的望远镜观测",
    person: "西蒙·马里乌斯",
    evidence: "马里乌斯在 1612 年用望远镜观测这片光斑，并把观测写进 1614 年出版的《木星世界》。",
    inference: "望远镜让人看清光斑的外形，但当时还分辨不出其中的恒星。",
    source: {
      label: "巴伐利亚州立图书馆 · 1614 年原书",
      url: "https://www.digitale-sammlungen.de/en/view/bsb10873865",
    },
    extraSource: {
      label: "莱斯大学 · 马里乌斯的望远镜观测",
      url: "https://galileo.library.rice.edu/sci/marius.html",
    },
  },
  {
    id: "messier",
    year: "1764 年",
    title: "编入星表，编号 M31",
    person: "夏尔·梅西耶",
    evidence: "梅西耶在 1764 年 8 月 3 日至 4 日夜间用几种仪器观察光斑并测定位置。记录进入法国皇家科学院 1771 年度文集，文集于 1774 年印行。",
    inference: "星表让不同观测者可以核对同一个目标。M31 中的 31 就是它在梅西耶星表中的编号。",
    source: {
      label: "梅西耶星表 · M31 原文",
      url: "https://astronomie.quebec/Messier1771.php",
    },
    extraSource: {
      label: "俄克拉荷马大学 · 原版星表馆藏",
      url: "https://galileo.ou.edu/exhibits/catalog-nebulae-and-star-clusters.html",
    },
  },
  {
    id: "leavitt",
    year: "1912 年",
    title: "找到用恒星测距离的方法",
    person: "亨丽埃塔·斯旺·勒维特",
    evidence: "勒维特用小麦哲伦云中 25 颗变星的数据发现，这类造父变星的明暗周期越长，通常就越亮。",
    inference: "先用周期推算恒星本身有多亮，再与它看起来的亮度比较，就能估算距离。这项关系经过校准后成为测量附近星系距离的工具。",
    source: {
      label: "哈佛天文台 · 第 173 号通报原文",
      url: "https://imagine.gsfc.nasa.gov/educators/programs/cosmictimes/downloads/lessons/1929/leavitt_paper.pdf",
    },
    extraSource: {
      label: "哈佛天文底片档案 · 勒维特的测量",
      url: "https://platestacks.cfa.harvard.edu/henrietta-swan-leavitt/variable-stars",
    },
  },
  {
    id: "slipher",
    year: "1912–1913 年",
    title: "从光谱读出接近速度",
    person: "维斯托·斯莱弗",
    evidence: "斯莱弗在 1912 年拍到可用于测量的光谱，在 1913 年报告谱线向短波方向偏移。据此，他测得这片光斑沿视线方向以约每秒 300 公里接近太阳系。",
    inference: "光谱给出了它沿视线如何运动，并把距离留作另一个待测的问题。",
    source: {
      label: "洛厄尔天文台通报 · 1913 年论文",
      url: "https://www.roe.ac.uk/~jap/slipher/slipher_1913.pdf",
    },
    extraSource: {
      label: "洛厄尔天文台档案 · 1912 年光谱观测",
      url: "https://collectionslowellobservatory.omeka.net/exhibits/show/slipherbrothers/biography--vm-slipher-/career-at-lowell-observatory/research-and-recognition",
    },
  },
  {
    id: "debate",
    year: "1920 年",
    title: "争论光斑在银河系的哪一边",
    person: "哈洛·沙普利、赫伯·柯蒂斯",
    evidence: "两人讨论银河系的尺度。沙普利提出更大的银河系，柯蒂斯则利用螺旋星云里的新星等线索，主张这类光斑可能各自是一个星系。",
    inference: "两种想法对距离有不同预测。后来测出仙女座星系的距离，才有办法把这一对象的位置判定清楚。",
    source: {
      label: "《宇宙的尺度》 · 1921 年刊载原文",
      url: "https://science.nasa.gov/apod/nrc-transcripts-of-the-great-debate/",
    },
  },
  {
    id: "opik",
    year: "1922 年",
    title: "用自转和亮度估算距离",
    person: "恩斯特·厄皮克",
    evidence: "厄皮克结合已测到的自转和亮度，并假设它每单位质量发出的光与银河系相近，估得约 45 万秒差距，约 147 万光年。",
    inference: "这个早于哈勃的独立估算支持它位于银河系之外。估算值依赖他对质量与亮度关系的假设。",
    source: {
      label: "塔尔图大学图书馆 · 1922 年论文影印",
      url: "https://dspace.ut.ee/items/9ec4c091-c950-4191-ae94-30365662348a",
    },
  },
  {
    id: "hubble",
    year: "1923–1929 年",
    title: "找到造父变星，证实银河系外还有星系",
    person: "埃德温·哈勃",
    evidence: "哈勃在 1923 年拍下仙女座底片，起初把一个光点当成新星。比较多次拍摄后，他认出它有规律地变亮变暗，在底片上改记为「VAR!」。1924 年他写信告知沙普利，1925 年发表结果，1929 年发表 M31 的详细研究。",
    inference: "用勒维特建立的关系测距，哈勃当时估得约 90 万光年，远超当时估算的银河系大小。后来的校准把这个距离修正到了约 250 万光年。",
    source: {
      label: "卡内基科学研究所 · 1923 年 VAR! 玻璃底片",
      url: "https://carnegiescience.edu/about/history/archives/plate-archives/m31var",
    },
    extraSource: {
      label: "亨廷顿图书馆 · 《螺旋星云中的造父变星》手稿",
      url: "https://hdl.huntington.org/digital/collection/p15150coll7/id/4185/",
    },
    finalSource: {
      label: "亨廷顿图书馆 · 1924 年哈勃致沙普利",
      url: "https://www.huntington.org/collections/lib-msshub-1-1098-aspace-d93084bc5d7084b00a639a576841e13b",
    },
  },
  {
    id: "rubin",
    year: "1970 年",
    title: "量出星系不同位置的自转",
    person: "薇拉·鲁宾、肯特·福特",
    evidence: "两人记录 M31 不同位置发光气体的光谱，从谱线位移测出自转速度，画出了从内到外的旋转曲线。",
    inference: "气体的运动反映引力的分布。包括这项工作在内的旋转曲线研究，为检验可见物质之外是否还有额外质量提供了依据。",
    source: rotationPaper,
  },
  {
    id: "panorama",
    year: "2025 年",
    title: "把淡淡的光分解成约两亿颗星",
    person: "Zhuo Chen、Benjamin F. Williams 等巡天团队成员",
    evidence: "研究团队拼接约十年的哈勃空间望远镜观测，公开了分辨出约两亿颗恒星的 M31 全景，能看到年轻星团、尘埃带和邻近的卫星星系。",
    inference: "把不同年龄的恒星和它们的位置放在一起，可以研究星系各处造星的历史，并检验与卫星星系相互作用的线索。",
    source: andromedaSurvey,
    extraSource: {
      label: "《天体物理学杂志》 · 2025 年南区巡天论文",
      url: "https://doi.org/10.3847/1538-4357/AD7E2B",
    },
  },
];

export const galaxyValues = [
  {
    title: "量出宇宙尺度，看到过去",
    text: "仙女座星系离我们约 250 万光年，所以现在进入眼睛或望远镜的光，约在 250 万年前就已出发。用造父变星给附近星系定距，也能校准测量更远处的其他方法。",
    source: {
      label: "2021 年 · 仙女座造父变星距离研究",
      url: "https://arxiv.org/abs/2107.08029",
    },
  },
  {
    title: "从运动推断哪里有质量",
    text: "谱线位移能告诉我们发光气体的速度。逐处测量这些速度，再与恒星和气体提供的引力比较，可以寻找额外质量的线索。星系旋转曲线是暗物质研究的重要证据之一。",
    source: {
      label: "NASA · 星系旋转与暗物质",
      url: "https://science.nasa.gov/mission/hubble/science/science-behind-the-discoveries/hubble-dark-matter/",
    },
  },
  {
    title: "比较星系怎样长成今天的样子",
    text: "仙女座星系足够近，能够分辨大量单颗恒星。科学家用星团、尘埃和卫星星系提供的线索重建它的造星历史，也有了方便和银河系对照的样本。",
    source: andromedaSurvey,
  },
];
