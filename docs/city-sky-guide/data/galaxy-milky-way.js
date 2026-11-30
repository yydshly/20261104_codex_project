const gaiaImage = "https://www.esa.int/ESA_Multimedia/Images/2020/12/The_colour_of_the_sky_from_Gaia_s_Early_Data_Release_3";

export const milkyWayCase = {
  id: "milky-way",
  title: "银河系",
  question: "我们身在银河系里面，怎么画出它的样子？",
  answer: "沿银盘看去，许多恒星的光叠成夜空中的银河。天文学家从内部测量恒星、星团和气体的位置，才逐步画出了银盘、旋臂和太阳的位置。",
  photo: {
    file: "milky-way-gaia.webp",
    alt: "盖亚望远镜的全天彩色观测图，银河的明亮星带横跨画面，中间是银心，深色条带是遮挡背景星光的尘埃。",
    credit: "ESA/Gaia/DPAC · 鸣谢 A. Moitinho · 《The colour of the sky from Gaia’s Early Data Release 3》 · 等比缩小并转为 WebP",
    source: gaiaImage,
    license: "https://creativecommons.org/licenses/by-sa/3.0/igo/",
  },
  model: {
    id: "milky-way",
    note: "转到侧面，会看到银盘比它的宽度薄得多。再转到正面，找找银心、旋臂，以及偏离中心的太阳系。这是根据观测建立的结构示意。",
  },
  facts: [
    { title: "从里面看是一条光带", text: "沿银盘望去，视线穿过密集的恒星，叠在一起就像一条淡白色的光带。暗带可由前方尘埃遮挡星光形成。" },
    { title: "太阳离银心约 2.7 万光年", text: "星团的空间分布帮助找到银心的方向。现代测量把太阳到银心的距离定在大约 8 千秒差距。" },
    { title: "用不同波段补齐地图", text: "可见光里有被尘埃藏住的区域。射电观测能穿过其中许多区域，找到氢气的分布和运动。" },
  ],
  records: [
    {
      id: "galileo",
      year: "1610 年",
      title: "望远镜把银河的光带分解成恒星",
      person: "伽利略·伽利莱",
      evidence: "伽利略把望远镜对准银河的几个区域，在《星际信使》中记录了肉眼无法逐一辨认的密集恒星。",
      inference: "银河的弥散微光中有大量恒星的光。这一步说明了光带的组成，还没有量出这些星在空间中的位置。",
      source: {
        label: "史密森学会图书馆 · 1610 年《星际信使》原书",
        url: "https://library.si.edu/digital-library/book/sidereusnuncius00gali",
      },
    },
    {
      id: "herschel",
      year: "1785 年",
      title: "数不同方向的星，画出早期银河系横截面",
      person: "威廉·赫歇尔",
      evidence: "他记录望远镜在各个方向看到的恒星数，用星数估计看到的范围，并发表了扁平而不规则的银河系剖面图。",
      inference: "计数揭示恒星沿银河方向集中。赫歇尔的图把太阳放在靠近中心的位置，后来知道尘埃遮光和望远镜的探测范围都会影响计数。",
      source: {
        label: "英国皇家学会 · 《论诸天的构造》附原始手绘剖面",
        url: "https://catalogues.royalsociety.org/CalmView/Record.aspx?id=L%26P%2F8%2F130%2F3&src=CalmView.Catalog",
      },
      extraSource: { label: "1785 年论文", url: "https://doi.org/10.1098/rstl.1785.0012" },
    },
    {
      id: "shapley",
      year: "1918 年",
      title: "用球状星团找到偏离太阳的银河系中心",
      person: "哈洛·沙普利",
      evidence: "沙普利用部分星团中的变星，以及亮星和星团的其他观测量，估计了 69 个球状星团的距离，画出它们在空间中的分布。",
      inference: "这群星团的中心在射手座方向，离太阳很远，支持太阳不在银河系中心。早期距离估计后来经过修正。",
      source: {
        label: "沙普利 · 1918 年《69 个球状星团的距离、空间分布和大小》原文",
        url: "https://articles.adsabs.harvard.edu/pdf/1918ApJ....48..154S",
      },
      extraSource: {
        label: "ESA · 现代地图上的太阳位置",
        url: "https://www.esa.int/media/top-down-view-of-the-milky-way",
      },
    },
    {
      id: "radio-hydrogen",
      year: "1951–1958 年",
      title: "从射电信号追出旋臂",
      person: "哈罗德·尤恩、爱德华·珀塞尔；扬·奥尔特、弗兰克·克尔、加特·韦斯特豪特等",
      evidence: "尤恩和珀塞尔检测到银河系中中性氢的 21 厘米谱线。随后，奥尔特等人综合南北半球射电观测，根据谱线和气体速度描绘气体的分布。",
      inference: "射电波穿过尘埃的能力让我们看到许多被可见光漏掉的区域。气体分布为旋臂结构提供了证据。",
      source: { label: "《自然》 · 1951 年探测报告", url: "https://www.nature.com/articles/168356a0" },
      extraSource: {
        label: "奥尔特、克尔与韦斯特豪特 · 1958 年银河系射电图论文",
        url: "https://articles.adsabs.harvard.edu/pdf/1958MNRAS.118..379O",
      },
    },
    {
      id: "gaia",
      year: "2020 年",
      title: "反复测星，建立更精细的银河系地图",
      person: "欧洲空间局盖亚任务；安东尼·布朗等盖亚合作组成员",
      evidence: "盖亚早期第三批数据发布给出约 18 亿个光源的位置与亮度，还为其中近 15 亿个光源给出视差和自行。视差是从不同位置看同一目标时显出的微小位移。",
      inference: "视差可用于估计恒星距离，自行告诉我们恒星在天空中的移动。把这些读数合起来，就能研究银河系内部的三维分布和运动。",
      source: { label: "盖亚合作组 · 早期第三批数据论文预印本", url: "https://arxiv.org/abs/2012.01533" },
      extraSource: { label: "ESA · 盖亚全天彩色观测图与说明", url: gaiaImage },
    },
  ],
};
