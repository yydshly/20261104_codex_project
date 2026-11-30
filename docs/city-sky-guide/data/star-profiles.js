// Distances are rounded estimates for the profiles. The sky view uses the HIP catalogue for positions.
const qixi = {
  label: "国家航天局 · 七夕与夏季星空",
  url: "https://www.cnsa.gov.cn/n6758968/n6758973/c6807093/content.html",
};
const orion = {
  label: "NASA · 认识猎户座",
  url: "https://science.nasa.gov/universe/stories/quick-reads/discovering-the-universe-through-the-constellation-orion/",
};
const leo = {
  label: "NASA · 辨认春夜里的狮子座",
  url: "https://science.nasa.gov/solar-system/skywatching/night-sky-network/celestial-wonders-in-leo/",
};
const greatSquare = {
  label: "国际天文学联合会 · 飞马大四边形的四颗星",
  url: "https://iauarchive.eso.org/public/images/detail/iau1603b/",
};

export const starProfiles = [
  {
    id: 11767,
    constellation: "小熊座",
    distance: "约 450 光年",
    description: "北极星很靠近北天极，一夜之间在天空中移动得很少。我们看到的主星是一颗造父变星，亮度会随恒星脉动而变化，周期接近四天。",
    observing: "先找北斗的斗口，从天璇朝天枢延长约五倍两星间距，找到小熊座尾端的北极星。",
    story: null,
    sources: [
      {
        label: "NASA · 用北斗寻找北极星",
        url: "https://science.nasa.gov/solar-system/what-is-the-north-star-and-how-do-you-find-it/",
      },
      {
        label: "Evans 等 · 北极星的轨道与距离",
        url: "https://arxiv.org/abs/2407.09641",
      },
    ],
  },
  {
    id: 91262,
    constellation: "天琴座",
    distance: "约 25 光年",
    description: "织女星呈蓝白色。哈勃和韦布望远镜发现它周围有一圈很宽的尘埃盘，可以用来研究恒星周围的物质怎样分布。",
    observing: "先找夏季大三角中看起来最亮的那一角。夜空足够暗时，可以在它旁边辨认天琴座的四颗暗星围成的小平行四边形。",
    story: "又名织女一。七夕传说里，织女隔着银河望向牛郎。她身旁的四颗小星也被想象成织布的梭子。",
    sources: [
      {
        label: "NASA · 织女星的距离与尘埃盘",
        url: "https://science.nasa.gov/photojournal/tiny-particles-so-far-away/",
      },
      {
        label: "NASA · 哈勃和韦布观测织女星",
        url: "https://science.nasa.gov/missions/hubble/nasas-hubble-webb-probe-surprisingly-smooth-disk-around-vega/",
      },
      qixi,
    ],
  },
  {
    id: 97649,
    constellation: "天鹰座",
    distance: "约 17 光年",
    description: "牛郎星自转很快，赤道比两极更鼓。天文学家把几台望远镜收集到的光合并，直接拍出了它略扁的轮廓。",
    observing: "从织女星越过银河，寻找另一侧一颗两边各有一颗较暗星的亮星。居中的亮点就是牛郎星。",
    story: "又名河鼓二。民间把它身旁的两颗小星想象成牛郎挑在肩头的两个孩子。",
    sources: [
      {
        label: "NASA · 牛郎星的距离和自转",
        url: "https://science.nasa.gov/resource/whats-up-september-2021/",
      },
      {
        label: "Monnier 等 · 牛郎星的直接成像",
        url: "https://doi.org/10.1126/science.1143205",
      },
      qixi,
    ],
  },
  {
    id: 102098,
    constellation: "天鹅座",
    distance: "超过 1,000 光年（估计）",
    description: "天津四是一颗蓝白色超巨星。它离我们比织女星和牛郎星远得多，仍能成为肉眼可见的亮星，因为它自身发出的光非常强。不同研究对它的距离估计有差异。",
    observing: "找到牛郎星和织女星后，找出夏季大三角的第三个顶点。天津四也是天鹅尾部的亮星，沿天鹅身躯向三角形里看，可以找出北十字的长轴。",
    story: "英文星名 Deneb 来自阿拉伯语里表示尾巴的词，和它在天鹅座的位置相呼应。",
    sources: [
      {
        label: "NASA · 夏季大三角中的天津四",
        url: "https://science.nasa.gov/solar-system/skywatching/night-sky-network/summer-triangle-corner-deneb/",
      },
      {
        label: "NASA · 天津四的本征亮度",
        url: "https://science.nasa.gov/resource/whats-up-october-2021/",
      },
      {
        label: "Chesneau 等 · 天津四的不同距离估计",
        url: "https://doi.org/10.1051/0004-6361/201014509",
      },
    ],
  },
  {
    id: 32349,
    constellation: "大犬座",
    distance: "约 8.6 光年",
    description: "天狼星是地球夜空中看起来最亮的恒星，离我们很近。它是一个双星系统，我们肉眼主要看到明亮的天狼星 A，暗得多的天狼星 B 是一颗白矮星。",
    observing: "先找猎户座腰带上排成直线的三颗星。从参宿三朝参宿一的方向继续延伸，找一颗格外醒目的白色亮星。",
    story: null,
    sources: [
      {
        label: "NASA · 天狼星与它的白矮星伴星",
        url: "https://science.nasa.gov/asset/hubble/the-dog-star-sirius-and-its-tiny-companion/",
      },
      {
        label: "NASA · 从猎户座找天狼星",
        url: "https://science.nasa.gov/resource/whats-up-march-2020-video/",
      },
    ],
  },
  {
    id: 27989,
    constellation: "猎户座",
    distance: "数百光年（估计）",
    description: "参宿四是一颗橙红色的红超巨星，亮度会随时间改变。它在 2019 年末明显变暗，后续观测发现，从星体抛出的物质冷却成尘埃，挡住了一部分星光。",
    observing: "认出猎户座腰带后，找猎户肩部偏橙红的亮星。再与斜对角脚边蓝白色的参宿七比较颜色。",
    story: null,
    sources: [
      {
        label: "NASA · 参宿四与大变暗",
        url: "https://science.nasa.gov/universe/what-is-betelgeuse-inside-the-strange-volatile-star/",
      },
      orion,
    ],
  },
  {
    id: 24436,
    constellation: "猎户座",
    distance: "约 860 光年",
    description: "参宿七是猎户脚边的蓝白色超巨星。它比参宿四更远，自己发出的光却更强，两颗星从地球看都很醒目。它的表面比橙红的参宿四更热。",
    observing: "从猎户腰带看向与参宿四相对的那只脚，蓝白色的亮点就是参宿七。",
    story: null,
    sources: [orion],
  },
  {
    id: 69673,
    constellation: "牧夫座",
    distance: "约 37 光年",
    description: "大角星是牧夫座里最亮的恒星。它是一颗橙色巨星，估计年龄约 70 至 80 亿年，比太阳更老。",
    observing: "顺着北斗斗柄弯曲的方向延伸，找到第一颗醒目的橙色亮星。",
    story: null,
    sources: [
      {
        label: "NASA · 大角星的距离、颜色与年龄",
        url: "https://science.nasa.gov/resource/whats-up-june-2023-skywatching-tips-from-nasa/",
      },
      {
        label: "NASA · 沿着北斗斗柄找大角星",
        url: "https://science.nasa.gov/resource/whats-up-september-2021/",
      },
    ],
  },
  {
    id: 24608,
    constellation: "御夫座",
    distance: "约 43 光年",
    description: "五车二看起来是一个亮点。观测显示，它最亮的两个成员都是巨星，绕着共同的重心运行一圈约需 104 天。",
    observing: "在北半球的冬夜寻找御夫座最亮的星。它是冬季大六边形的一角，附近还有三颗较暗的星围成小三角。",
    story: null,
    sources: [
      {
        label: "NASA · 冬夜中的五车二",
        url: "https://science.nasa.gov/image-article/apod-2021-february-6-a-northern-winter-night/",
      },
      {
        label: "NASA · 御夫座及五车二附近的三颗暗星",
        url: "https://science.nasa.gov/resource/whats-up-february-2023-skywatching-tips-from-nasa/",
      },
      {
        label: "Torres 等 · 五车二双星轨道",
        url: "https://doi.org/10.1088/0004-637X/807/1/26",
      },
    ],
  },
  {
    id: 80763,
    constellation: "天蝎座",
    distance: "约 550 光年（估计）",
    description: "心宿二是天蝎座中显眼的红超巨星。欧洲南方天文台用干涉仪观测到它的大气，发现离星面很远的气体仍在湍动。",
    observing: "在北半球夏夜辨认天蝎弯向长尾的轮廓，找到蝎身中那颗偏红的亮星。",
    story: null,
    sources: [
      {
        label: "NASA · 在天蝎座寻找心宿二",
        url: "https://science.nasa.gov/solar-system/skywatching/night-sky-network/july2025-night-sky-notes/",
      },
      {
        label: "ESO · 心宿二的大气观测",
        url: "https://www.eso.org/public/news/eso1726/",
      },
      {
        label: "Ohnaka 等 · 心宿二的距离估计",
        url: "https://www.eso.org/public/archives/releases/sciencepapers/eso1726/eso1726a.pdf",
      },
    ],
  },
  {
    id: 49669,
    constellation: "狮子座",
    distance: "约 79 光年",
    description: "轩辕十四是狮子座最亮的蓝白色恒星。它自转很快，赤道比两极更鼓。天文学家把多台望远镜的观测合在一起，测出了这种形变。",
    observing: "春夜先找狮子头部像反问号的弯弯星列。反问号底下那颗最亮的星是轩辕十四，在传统狮子座图案中标出狮子的心脏。",
    story: null,
    sources: [
      leo,
      {
        label: "NASA · 从反问号认出狮子的心脏",
        url: "https://science.nasa.gov/resource/whats-up-april-2021-video/",
      },
      {
        label: "Che 等 · 轩辕十四的距离与自转形变",
        url: "https://chara.gsu.edu/files/papers/2011_Che_ApJ_732_68.pdf",
      },
    ],
  },
  {
    id: 57632,
    constellation: "狮子座",
    distance: "约 36 光年",
    description: "五帝座一是狮子尾端的白色亮星。红外望远镜发现它周围有尘埃盘，也能借此研究恒星周围的小天体如何产生新的尘埃。",
    observing: "从狮子头部的弯钩沿着狮身找向尾端。在勾勒狮子后半身的三颗星里，找最亮的那一颗。",
    story: "英文名 Denebola 来自阿拉伯语，意思是狮子的尾巴。",
    sources: [
      leo,
      {
        label: "NASA · 狮子尾端的名字",
        url: "https://science.nasa.gov/wp-content/uploads/2023/10/NASA_Fun_Pad.pdf",
      },
      {
        label: "Defrère 等 · 五帝座一的距离和尘埃盘",
        url: "https://doi.org/10.3847/1538-3881/abe3ff",
      },
    ],
  },
  {
    id: 65474,
    constellation: "室女座",
    distance: "约 250 光年",
    description: "角宿一是室女座最亮的恒星。肉眼看到的一个蓝白色亮点，其实来自两颗紧靠的恒星，它们绕共同的重心运行一圈约需四天。",
    observing: "顺着北斗斗柄的弯曲方向先找到橙色的大角星，再沿弧线向南找下一颗醒目的蓝白亮星。",
    story: "在中国传统星官中，角宿一属于东方苍龙的角。它在春日傍晚从东方升起，也是解释「二月二，龙抬头」的一条观星线索。",
    sources: [
      {
        label: "南京大学天文与空间科学学院 · 角宿一与春季认星",
        url: "https://astronomy.nju.edu.cn/twdt/cggs/20220228/i218794.html",
      },
      {
        label: "Cotton 等 · 角宿一双星的观测",
        url: "https://arxiv.org/abs/1904.01195",
      },
      {
        label: "SIMBAD · 角宿一的视差测量",
        url: "https://simbad.cds.unistra.fr/simbad/sim-basic?Ident=Spica",
      },
      {
        label: "中国科学院 · 天文台讲解龙抬头",
        url: "https://www.cas.cn/cm/202604/t20260414_5106942.shtml",
      },
    ],
  },
  {
    id: 677,
    constellation: "仙女座",
    distance: "约 97 光年",
    description: "壁宿二位于秋季四边形的一角，属于仙女座。肉眼看起来是一个亮点，实际是一对互相绕转的恒星。",
    observing: "先认出秋夜里四颗亮星围成的大方框。方框有一角接着一串向外延伸的亮星，这个拐角就是壁宿二。沿这串亮星，能看出仙女座的轮廓。",
    story: null,
    sources: [
      greatSquare,
      {
        label: "NASA · 用大四边形找到仙女座",
        url: "https://science.nasa.gov/solar-system/skywatching/night-sky-network/catch-andromeda-rising/",
      },
      {
        label: "Branham · 壁宿二双星的轨道和视差",
        url: "https://academic.oup.com/mnras/article/464/1/1095/2268699",
      },
    ],
  },
  {
    id: 113963,
    constellation: "飞马座",
    distance: "约 133 光年",
    description: "室宿一是飞马座的一颗蓝白色亮星，也是秋季四边形的一角。它比斜对角的壁宿二离地球更远。从地球看，处在不同距离上的亮星也能排出同一个图案。",
    observing: "先辨认飞马大四边形，再找到接着仙女座星列的壁宿二。和壁宿二隔着整个方框、位于斜对角的亮点就是室宿一。",
    story: null,
    sources: [
      greatSquare,
      {
        label: "SIMBAD · 室宿一的光谱与视差",
        url: "https://simbad.cds.unistra.fr/simbad/sim-id?Ident=alf+Peg",
      },
    ],
  },
];
