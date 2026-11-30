const asterisms = {
  label: "NASA · 怎样辨认常见星群",
  url: "https://science.nasa.gov/solar-system/skywatching/what-are-asterisms/",
};
const northStar = {
  label: "NASA · 用北极星和南十字辨向",
  url: "https://science.nasa.gov/solar-system/skywatching/what-is-the-north-star-and-how-do-you-find-it/",
};
const northRoute = {
  label: "NASA · 斗口的两颗指极星",
  url: "https://pwg.gsfc.nasa.gov/stargaze/Spolaris.htm",
};
const autumn = {
  label: "NASA · 秋夜星空路标",
  url: "https://imagine.gsfc.nasa.gov/educators/galaxies/imagine/page26.html",
};
const spring = {
  label: "NASA · 春季星群与大钻石",
  url: "https://science.nasa.gov/solar-system/skywatching/night-sky-network/connecting-the-dots-with-asterisms/",
};
const springRoute = {
  label: "NASA 夜空网络 · 从北斗找到大角星和角宿一",
  url: "https://nightsky.jpl.nasa.gov/media/documents/resources/2024April.pdf",
};
const south = {
  label: "NASA · 南半球的亮星和星座",
  url: "https://science.nasa.gov/resource/whats-up-may-2023-skywatching-tips-from-nasa/",
};
const southernMilkyWay = {
  label: "NASA · 认识天蝎座和人马座",
  url: "https://science.nasa.gov/solar-system/skywatching/whats-up-september-2026-skywatching-tips-from-nasa/",
};
const iauCharts = {
  label: "国际天文学联合会 · 星座图与边界",
  url: "https://www.iau.org/IAU/Astronomy-FAQs/Constellations.aspx",
};

const chart = (id, chinese = false) => ({
  label: "IAU 天文教育办公室 · 星座图",
  url: "https://astro4edu.org/" + (chinese ? "zh-hans/" : "") + "resources/diagram/" + id + "/",
});

const messier = (number, name) => ({
  label: "NASA 哈勃 · " + name,
  url: "https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-" + number + "/",
});

export const constellationGuide = {
  UMa: {
    description: "先在大熊座里找北斗七星。从斗口的天璇经过天枢向外延伸约五倍斗口间距，能找到北极星。",
    sources: [northRoute, asterisms],
  },
  UMi: {
    description: "从北极星开始找。它在小熊座的尾端，也是小北斗斗柄的末端。附近的星比北极星暗，光污染少时更容易看清整个小北斗。",
    sources: [northStar, asterisms],
  },
  Cas: {
    description: "五颗主要亮星连成醒目的 W。随着天空转动，它也会像个 M。仙后座和北斗分处北极星的两侧，可以彼此帮忙定位。",
    sources: [autumn, northRoute],
  },
  Cep: {
    description: "在仙后座旁找像斜屋顶和墙壁的五边形。这里的造父一会周期性变亮、变暗，天文学家用同类变星的亮度变化周期来测量距离。",
    sources: [
      iauCharts,
      {
        label: "NASA · 造父变星与宇宙距离",
        url: "https://science.nasa.gov/universe/glossary-3/a-g/",
      },
    ],
  },
  Dra: {
    description: "天龙座的星链在大小熊座之间弯曲。几千年前，这里的右枢曾经靠近北天极，是那个时代的北极星。",
    sources: [
      iauCharts,
      {
        label: "NASA · 曾经的北极星右枢",
        url: "https://science.nasa.gov/universe/stories/quick-reads/cosmic-couples-and-devastating-breakups/",
      },
    ],
  },
  Boo: {
    description: "沿北斗斗柄的弧线往外延伸，能遇到偏橙色的大角星。它在牧夫座，也是春季大钻石的四个顶点之一。",
    sources: [springRoute, spring],
  },
  Leo: {
    description: "先找亮星轩辕十四。它与上方弯成镰刀的一串星勾出狮头和前胸，东侧另有一组三角形勾出狮子的后身。",
    sources: [iauCharts, spring],
  },
  Vir: {
    description: "沿北斗斗柄的弧线找到大角星后，继续顺势找角宿一，就到了室女座。室女座的方向还聚集着许多星系，包括椭圆星系 M87。",
    sources: [
      springRoute,
      {
        label: "NASA · 春夜寻找 M87",
        url: "https://science.nasa.gov/solar-system/skywatching/night-sky-network/mar2025-night-sky-notes/",
      },
    ],
  },
  Cnc: {
    description: "双子座与狮子座之间的这片天区整体偏暗。暗夜里，蜂巢星团 M44 像一团淡光，用双筒望远镜看会散开成许多星点。",
    sources: [{
      label: "NASA · 巨蟹座与蜂巢星团",
      url: "https://science.nasa.gov/solar-system/skywatching/night-sky-network/dim-delights-in-cancer/",
    }],
  },
  Hya: {
    description: "长蛇座是按面积算最大的星座。蛇头在巨蟹座南边，蛇身越过六分仪座和巨爵座一带，蛇尾一直延伸到室女座南侧。",
    sources: [
      iauCharts,
      {
        label: "国际天文学联合会星名工作组 · 长蛇座",
        url: "https://ase.exopla.net/index.php/Hydra",
      },
    ],
  },
  CrB: {
    description: "在牧夫座与武仙座之间找一圈半圆形的星，像一顶小皇冠。贯索四是半圈里格外亮的一点。",
    sources: [iauCharts],
  },
  Cyg: {
    description: "夏季大三角的一角天津四在天鹅座。以天津四为起点沿银河找一长一短两道星链，会遇到像十字的「北十字」星群。",
    sources: [autumn, asterisms],
  },
  Lyr: {
    description: "从织女星开始找，旁边四颗较暗的星勾成一个小平行四边形。天琴座还有环状星云 M57，适合用望远镜看。",
    sources: [
      iauCharts,
      {
        label: "NASA · 天琴座的环状星云",
        url: "https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-57/",
      },
    ],
  },
  Aql: {
    description: "先认出夏季大三角里的牛郎星，也就是河鼓二。它与两旁稍暗的河鼓一、河鼓三排成短短一列，是认天鹰座的线索。",
    sources: [asterisms, iauCharts],
  },
  Sco: {
    description: "先找橙红色的心宿二，再顺着一串星向南、向东找弯成钩的蝎尾。中纬度的北半球观星者可留意夏夜南方低空。",
    sources: [southernMilkyWay, iauCharts],
  },
  Sgr: {
    description: "在人马座里找带壶嘴和壶柄的「茶壶」。暗夜里，壶嘴附近的银河像升起的蒸汽。沿这束亮带望去，就是银河系中心所在的方向。",
    sources: [southernMilkyWay, asterisms],
  },
  Her: {
    description: "先在织女星和大角星之间找四颗围成梯形的星。这是武仙座常用的辨认线索，球状星团 M13 位于梯形的一条边附近。",
    sources: [{
      label: "NASA · 在武仙座寻找 M13",
      url: "https://science.nasa.gov/resource/whats-up-june-2022/",
    }],
  },
  Oph: {
    description: "在天蝎座北侧、武仙座南侧找蛇夫座。按现代星座边界，太阳在天空中一年的视运动路径也会经过这里。",
    sources: [
      iauCharts,
      {
        label: "国际天文学联合会 · 黄道经过哪些星座",
        url: "https://iau.org/IAU/Astronomy-FAQs/FAQs.aspx",
      },
    ],
  },
  Ser: {
    description: "巨蛇座被蛇夫座隔成两块。一边标作蛇头，另一边标作蛇尾，两块在国际天文学联合会的划分里共用一个星座名称。",
    sources: [iauCharts],
  },
  Peg: {
    description: "秋夜先找四颗比较分散的星围成的大方框。这个星群叫飞马四边形，其中三颗星在飞马座，东北角的壁宿二归仙女座。",
    sources: [autumn, iauCharts],
  },
  And: {
    description: "从飞马四边形东北角向东北找一串星，就到了仙女座。光污染很少时，距离约 250 万光年的仙女座星系 M31 像一抹淡光。",
    sources: [{
      label: "NASA · 怎样找到仙女座星系",
      url: "https://science.nasa.gov/solar-system/skywatching/night-sky-network/catch-andromeda-rising/",
    }],
  },
  Per: {
    description: "在仙后座与金牛座之间找英仙座。附近的双星团适合用双筒望远镜看。英仙座流星雨的名字，也来自流星划过天空时看起来汇聚的方向。",
    sources: [
      {
        label: "NASA · 英仙座的双星团",
        url: "https://science.nasa.gov/solar-system/skywatching/night-sky-network/night-sky-notes-march2024/",
      },
      {
        label: "NASA · 英仙座流星雨",
        url: "https://science.nasa.gov/solar-system/meteors-meteorites/perseids/",
      },
    ],
  },
  Psc: {
    description: "双鱼座的星整体偏暗。先找到飞马四边形，再沿它南缘和东缘外找两串细长的星链，两条线在一个较暗的星点处汇合。",
    sources: [iauCharts],
  },
  PsA: {
    description: "北半球中纬度的秋夜，向南方低空找一颗孤零零的亮星北落师门。它标出南鱼座的位置，这片天区在宝瓶座南边。",
    sources: [iauCharts],
  },
  Ori: {
    description: "三颗亮星几乎排成直线，标出猎户的腰带。两旁容易认出的亮星包括偏红的参宿四和偏蓝白的参宿七。「剑」的中段有猎户座大星云。",
    sources: [{
      label: "NASA 哈勃 · 猎户座与大星云",
      url: "https://science.nasa.gov/asset/hubble/orion-constellation/",
    }],
  },
  Tau: {
    description: "先找偏橙色的毕宿五和它附近 V 形的毕星团，再去找聚成一小撮的昴星团。毕宿五位于毕星团前方，两者从地球看几乎挨在一起。",
    sources: [{
      label: "NASA · 在金牛座找毕星团和昴星团",
      url: "https://science.nasa.gov/solar-system/skywatching/night-sky-network/spot-the-young-stars-of-the-hyades-and-pleiades/",
    }],
  },
  Gem: {
    description: "北河二和北河三像双子并排的头。沿参宿七经过猎户腰带和参宿四往外延伸，能找到这两颗相邻的亮星。",
    sources: [{
      label: "NASA · 从猎户座寻找双子座",
      url: "https://science.nasa.gov/solar-system/skywatching/night-sky-network/gemini-constellation/",
    }],
  },
  CMa: {
    description: "顺猎户腰带的一端向东南延伸，能找到夜空看起来最亮的恒星天狼星。它是寻找大犬座的路标。",
    sources: [{
      label: "NASA 夜空网络 · 从猎户腰带找到天狼星",
      url: "https://nightsky.jpl.nasa.gov/media/documents/resources/2024January.pdf",
    }],
  },
  CMi: {
    description: "先认白亮的南河三，再找它旁边稍暗的南河二。南河三、天狼星和参宿四连起来，组成冬季大三角。",
    sources: [asterisms, iauCharts],
  },
  Aur: {
    description: "五车二是御夫座最醒目的亮星，也是冬季大六边形的一角。秋冬夜可以从昴星团往天球北侧找它。",
    sources: [asterisms, autumn, iauCharts],
  },
  Cru: {
    description: "南十字座的四颗主星呈十字形。沿十字的长轴朝最亮的一端向外延伸约四倍半长轴距离，可以估计南天极的位置。",
    sources: [
      {
        label: "NASA · 用南十字座指向南天极",
        url: "https://science.nasa.gov/image-article/apod-2021-january-25-southern-cross-over-chilean-volcano/",
      },
      {
        label: "西澳州图书馆 · 南十字辨向图",
        url: "https://library.dbca.wa.gov.au/Journals/080575/080575-2008.pdf",
      },
    ],
  },
  Cen: {
    description: "南门二与附近的马腹一很亮，可作寻找南十字座的路标。南门二所在的恒星系统里，还有离太阳最近的恒星比邻星。",
    sources: [
      iauCharts,
      {
        label: "NASA · 半人马座的南门二",
        url: "https://science.nasa.gov/resource/alpha-centauri-in-the-constellation-of-centaurus-the-centaur/",
      },
      south,
    ],
  },
  Car: {
    description: "船底座最容易认的是老人星。它的视亮度在夜空恒星中仅次于天狼星，向南旅行会更容易看见它升离地平线。",
    sources: [south, iauCharts],
  },
  Dor: {
    description: "剑鱼座包含大麦哲伦云的一部分。一大片南天暗夜里看起来像云雾的光，来自银河系的邻居。在那里还有恒星正在形成的蜘蛛星云。",
    sources: [{
      label: "NASA 哈勃 · 大麦哲伦云里的蜘蛛星云",
      url: "https://science.nasa.gov/missions/hubble/hubble-captures-a-tarantula/",
    }],
  },
  Tuc: {
    description: "小麦哲伦云是一座邻近星系，在南半球的暗夜里看起来像一团淡雾。哈勃望远镜拍到了其中的星团。",
    sources: [{
      label: "NASA 哈勃 · 小麦哲伦云的星团",
      url: "https://science.nasa.gov/missions/hubble/gemstones-in-the-southern-sky/",
    }],
  },
  Oct: {
    description: "南天极落在南极座的范围里。它附近没有像北极星那样醒目的亮星，辨向时可以借更明亮的南十字座估计南天极。",
    sources: [northStar, iauCharts],
  },
  Ant: {
    description: "先在星图上找到长蛇座与船帆座，唧筒座就在两者之间。这里的星普遍偏暗，认出两边的路标后，再用两颗较亮的星确认位置。",
    sources: [chart("jt94wy56J970", true)],
  },
  Aps: {
    description: "从南三角座往南天极方向移一小段，可在星图上遇到天燕座。这片靠近南天极的天区还有球状星团 NGC 6101。",
    sources: [chart("Df427a55Gc18", true)],
  },
  Aqr: {
    description: "宝瓶座方向有螺旋星云 NGC 7293。一颗类似太阳的恒星在演化晚期向太空抛出外层气体，形成了这圈发光的云。",
    sources: [{
      label: "NASA 哈勃 · 螺旋星云",
      url: "https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-caldwell-catalog/caldwell-63/",
    }],
  },
  Ara: {
    description: "天坛座里的 NGC 6397 是离地球较近的球状星团之一。南半球暗夜中可用双筒望远镜尝试寻找，哈勃的照片还能分辨团中的许多恒星。",
    sources: [{
      label: "NASA 哈勃 · 球状星团 NGC 6397",
      url: "https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-caldwell-catalog/caldwell-86/",
    }],
  },
  Ari: {
    description: "从金牛座往双鱼座方向看，可以用 Hamal、Sheratan 和 Mesarthim 三颗星连成的短弧辨认白羊座，Hamal 是其中最醒目的一颗。",
    sources: [
      chart("4V79cV84bK15", true),
      {
        label: "IAU · 三颗亮星的正式名称",
        url: "https://www.iau.org/static/science/scientific_bodies/working_groups/280/WGSN_bulletin2.pdf",
      },
    ],
  },
  Cae: {
    description: "雕具座是波江座与天鸽座之间的一小片暗星区。先对照两个邻座，再用星图把视线缩到雕具座，暗夜里才比较容易辨认。",
    sources: [chart("5I77w99xf40", true)],
  },
  Cam: {
    description: "从北极星往御夫座的五车二一带扫视，途中会经过鹿豹座。它占的天区很大，但缺少特别醒目的亮星，适合借两端的亮星定位置。",
    sources: [chart("1v1540710v51")],
  },
  CVn: {
    description: "北斗勺柄末端附近的猎犬座方向有涡状星系 M51。哈勃照片中，大星系的两条旋臂很清楚，其中一条看起来连向旁边的伴星系。",
    sources: [{
      label: "NASA 哈勃 · 涡状星系 M51",
      url: "https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-51/",
    }],
  },
  Cap: {
    description: "摩羯座的球状星团 M30 中心聚集着大量恒星。哈勃还在星团中分辨出蓝离散星，它们看起来比周围的老恒星更年轻。",
    sources: [{
      label: "NASA 哈勃 · 球状星团 M30",
      url: "https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-30/",
    }],
  },
  Cet: {
    description: "鲸鱼座的刍蒿增二又叫 Mira，是一颗会周期性变亮、变暗的红巨星。隔一段时间重看同一位置，有机会见到它从肉眼可辨变到需要望远镜。",
    sources: [{
      label: "美国变星观测者协会 · Mira 长期观测",
      url: "https://mintaka.aavso.org/vsots_mira2",
    }],
  },
  Cha: {
    description: "蝘蜓座方向有一片正在形成恒星的云，叫蝘蜓座 I。可见光照片里它多是暗云，红外望远镜却能看到云里发光的年轻恒星。",
    sources: [{
      label: "欧洲航天局 · 蝘蜓座恒星诞生区",
      url: "https://www.esa.int/ESA_Multimedia/Images/2017/11/Star_formation_in_the_Chamaeleon",
    }],
  },
  Cir: {
    description: "先找南天的半人马座 α 星，再往南天极方向挪几度，可找亮度较低的圆规座 α 星。两颗星相距很近，用星图对照更容易确认。",
    sources: [chart("SL46pQ44Fw15")],
  },
  Col: {
    description: "认出猎户座后，先在它的脚下找天兔座，再把视线往南移。天兔座和大犬座旁的这片星空就是天鸽座。",
    sources: [chart("Jy70Y283R666")],
  },
  Com: {
    description: "从狮子尾巴的五帝座一向大角星一侧偏北找，那里是后发座。用望远镜还能找 M64 黑眼星系，它的亮核旁有一条显眼的暗尘带。",
    sources: [
      chart("gf94TA162L55"),
      {
        label: "NASA 哈勃 · 黑眼星系 M64",
        url: "https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-64/",
      },
    ],
  },
  CrA: {
    description: "找出人马座的茶壶形，再看壶的南边。南冕座的几颗星排成一段弧，像一顶小冠，暗一点的天空更容易看清整条弧线。",
    sources: [chart("sH69IF82FF61")],
  },
  Crv: {
    description: "乌鸦座的四颗较亮恒星组成一个略歪的四边形。先找室女座的角宿一，再向它的西南方对照这组小四边形。",
    sources: [chart("dg43mu83oJ36")],
  },
  Crt: {
    description: "巨爵座方向的 NGC 3981 是一座螺旋星系。欧洲南方天文台的照片能看见它的旋臂向外伸展，其中有尘埃和正在形成恒星的区域。",
    sources: [{
      label: "欧洲南方天文台 · 巨爵座的 NGC 3981",
      url: "https://www.eso.org/public/news/eso1830/",
    }],
  },
  Del: {
    description: "从牛郎星往东北找，四颗星围成一个小菱形，旁边还有一颗尾星。这是海豚座，整个图案比夏季大三角小得多。",
    sources: [chart("Sk61ZE32Db17")],
  },
  Equ: {
    description: "先认出海豚座的小菱形，再看菱形东边、飞马座前方的暗星。那里是小马座，只有几颗较显眼的星，最好逐颗与星图对照。",
    sources: [chart("df72rx5Xk69")],
  },
  Eri: {
    description: "把猎户座的参宿七当作入口，沿星图上弯曲的星列往南追，就走进了波江座。远在南边的亮星水委一标出这条天河的另一端。",
    sources: [
      chart("S17mH11yL78"),
      {
        label: "欧洲南方天文台 · 波江座亮星水委一",
        url: "https://www.eso.org/public/news/eso0316/",
      },
    ],
  },
  For: {
    description: "天炉座的亮星不多，深处却有天炉座星系团。用小望远镜可以尝试看见其中较亮的成员，呈现为一小团一小团朦胧的光。",
    sources: [{
      label: "欧洲南方天文台 · 天炉座星系团位置",
      url: "https://www.eso.org/public/images/eso1612c/",
    }],
  },
  Gru: {
    description: "先以南鱼座的亮星北落师门为路标，再看偏南的两颗亮星。它们是天鹤座的 α 星和 β 星，在星图上相隔一小段。",
    sources: [chart("ad16OT55f845")],
  },
  Hor: {
    description: "时钟座有一团约在五万光年之外的恒星，叫球状星团 NGC 1261。哈勃在多个波段拍过它，研究团中恒星的运动和成分。",
    sources: [{
      label: "NASA 哈勃 · 时钟座球状星团 NGC 1261",
      url: "https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-caldwell-catalog/caldwell-87/",
    }],
  },
  Hyi: {
    description: "在南天认出小麦哲伦云和波江座的亮星水委一后，可以在两者一带沿星图找水蛇座。水蛇座靠近南天极，和横跨许多天区的长蛇座相隔很远。",
    sources: [chart("W9519s40VX19")],
  },
  Ind: {
    description: "印第安座 ε 星有一颗气态巨行星。韦布望远镜挡住母星的光后，在红外图像里把这颗系外行星拍成了旁边的一个小光点。",
    sources: [{
      label: "NASA 韦伯 · 印第安座 ε 星的行星影像",
      url: "https://science.nasa.gov/asset/webb/epsilon-indi-ab-exoplanet-miri-image/",
    }],
  },
  Lac: {
    description: "蝎虎座夹在天鹅座与仙女座之间，较亮的几颗星连成一小段曲折的线。认完图案还可以在这片天区找疏散星团 NGC 7243。",
    sources: [chart("YQ69V022qi60")],
  },
  LMi: {
    description: "先认出狮子座像镰刀的头部，再沿星图往北，找狮子座与大熊座之间的一小片天区。小狮座的几颗主要恒星比两边的路标暗，先照着星图对位置会更容易。",
    sources: [chart("iR46NN4KF54")],
  },
  Lep: {
    description: "猎户座的双脚下方就是天兔座。这里有球状星团 M79，密密的老恒星靠引力聚在一起。用小望远镜看，它像一团中心较亮的柔光。",
    sources: [chart("LL452w49Xj30"), messier(79, "球状星团 M79")],
  },
  Lib: {
    description: "天秤座夹在室女座与天蝎座之间。它的 α 星和 β 星古称南螯和北螯，今天仍保留着这个名字。先找角宿一和心宿二，再在两颗亮星之间认出这对较暗的星。",
    sources: [
      chart("9P17by35Gr8", true),
      { label: "NASA · 南螯星与附近天区", url: "https://science.nasa.gov/image-article/apod-2004-may-14-zubenelgenubi-and-friends/" },
    ],
  },
  Lup: {
    description: "豺狼座在半人马座和天蝎座之间。公元 1006 年，人们曾在这片天区看到一颗突然变亮的星。今天，天文学家还在用望远镜追踪那次超新星爆发留下的扩张物质。",
    sources: [
      chart("Ck48oK73mu66"),
      { label: "钱德拉 X 射线天文台 · SN 1006", url: "https://chandra.harvard.edu/photo/2023/sn1006/index.html" },
    ],
  },
  Lyn: {
    description: "天猫座的星不太亮，图形像一条曲线，从大熊座旁伸向双子座附近。它的方向上还有遥远的球状星团 NGC 2419，哈勃能分辨出团中密集的恒星。",
    sources: [
      chart("1r6Xl65Db25"),
      { label: "ESA／哈勃 · 球状星团 NGC 2419", url: "https://esahubble.org/images/potw1908a/" },
    ],
  },
  Men: {
    description: "山案座靠近南天极，以南非的桌山命名。在南半球的暗夜，大麦哲伦云是容易定位的光斑，其中一小片延伸进了山案座。",
    sources: [
      chart("oL80G389rz37"),
      { label: "ESO · 大麦哲伦云", url: "https://eso.org/public/images/eso1914a/" },
    ],
  },
  Mic: {
    description: "显微镜座贴着摩羯座的南边，位于人马座与南鱼座之间。它的恒星普遍较暗，先找到摩羯座的边缘，再对照星图辨认下方的小天区。",
    sources: [chart("1036AS67IH81")],
  },
  Mon: {
    description: "认出参宿四、天狼星和南河三围成的冬季大三角，就可以在三角形内寻找麒麟座。这里有玫瑰星云，年轻恒星发出的辐射和恒星风在发光气体里吹出了中央空腔。",
    sources: [
      chart("2157TM62JL65"),
      { label: "斯皮策太空望远镜 · 玫瑰星云中央空腔", url: "https://www.spitzer.caltech.edu/image/ssc2007-08a-heart-of-the-rosette-nebula" },
    ],
  },
  Mus: {
    description: "在南十字座靠南的一侧找苍蝇座。它所在的银河星野里，有一道细长的暗尘云挡住了后面的星光，旁边的球状星团 NGC 4372 在照片里则亮成一团。",
    sources: [
      chart("bO379985GO52"),
      { label: "NASA 每日一天文图 · 暗尘云与 NGC 4372", url: "https://science.nasa.gov/image-article/apod/apod-2026-july-31-ngc-4372-and-the-dark-doodad/" },
    ],
  },
  Nor: {
    description: "矩尺座靠近天蝎座的尾部，处在南天银河的一片密集星野里。天区里的 NGC 6067 是一个疏散星团，团中的恒星有共同的形成历史。",
    sources: [
      chart("ra899185pS79"),
      { label: "NGC 6067 · 原研究的公开版本", url: "https://arxiv.org/abs/1704.01548" },
    ],
  },
  Pav: {
    description: "孔雀座位于南天，最亮的 α 星可用作找图形的起点。星座里还有球状星团 NGC 6752，双筒镜下可找它的朦胧光斑，望远镜能进一步分出一些恒星。",
    sources: [
      chart("2p48cz1Ud25"),
      { label: "NASA 哈勃 · 球状星团 NGC 6752", url: "https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-caldwell-catalog/caldwell-93/" },
    ],
  },
  Phe: {
    description: "在南天找凤凰座，可以先认最亮的凤凰座 α 星（Ankaa）。同一方向上还有遥远的凤凰星系团，钱德拉和韦布望远镜用不同波段研究其中的热气体和新生恒星。",
    sources: [
      chart("Q717fJ577l56", true),
      { label: "钱德拉 X 射线天文台 · 凤凰星系团", url: "https://www.chandra.harvard.edu/press/25_releases/press_021325.html" },
    ],
  },
  Pic: {
    description: "绘架座靠近船底座的亮星老人星。天区里的绘架座 β 星有行星与尘埃盘，韦布望远镜在其中拍到一条弯曲的尘埃结构，形状像猫尾。",
    sources: [
      chart("zF97Dc8Sp10"),
      { label: "NASA 韦布 · 绘架座 β 星的尘埃盘", url: "https://science.nasa.gov/missions/webb/nasas-webb-discovers-dusty-cats-tail-in-beta-pictoris-system/" },
    ],
  },
  Pup: {
    description: "从天狼星向天球东边移约 14°，可以在船尾座找疏散星团 M46。哈勃照片上，星团前面还叠着一团气体，那是更近的行星状星云 NGC 2438。",
    sources: [messier(46, "M46 与前景星云")],
  },
  Pyx: {
    description: "在船尾座与船帆座附近找一列较暗的星，就到罗盘座一带。这里的罗盘座 T 星是著名的再发新星，会隔一段时间突然变亮，哈勃还拍到了历次爆发抛出的物质。",
    sources: [
      chart("uo79Ly54Ou16"),
      { label: "ESA／哈勃 · 再发新星罗盘座 T", url: "https://esahubble.org/images/opo9729c/" },
    ],
  },
  Ret: {
    description: "网罟座位于剑鱼座旁，天区里的一组暗星可以连成小四边形。望向这片天区，还能看到遥远的棒旋星系 NGC 1559，它的旋臂里有许多恒星形成区。",
    sources: [
      chart("kQ42I655ma97", true),
      { label: "ESA／哈勃 · 棒旋星系 NGC 1559", url: "https://esahubble.org/images/potw1806a/" },
    ],
  },
  Sge: {
    description: "在牛郎星以北的银河星野里找一支由几颗暗星连起来的小箭。箭身的方向上还能用双筒镜寻找 M71，它在星野中像一小团淡淡的光。",
    sources: [chart("fA66kX67Mh92"), messier(71, "球状星团 M71")],
  },
  Scl: {
    description: "玉夫座位于南鱼座与凤凰座附近，天区中有外形狭长的星系 NGC 253。红外望远镜能穿透部分尘埃，看到这座星系内部形成新恒星的区域。",
    sources: [
      chart("ZO82p521KX42", true),
      { label: "NASA · 玉夫座星系的红外图像", url: "https://science.nasa.gov/photojournal/the-many-infrared-personalities-of-the-sculptor-galaxy/" },
    ],
  },
  Sct: {
    description: "盾牌座是天鹰座与人马座之间的一小片银河天区。这里的 M11 叫野鸭星团，较亮的成员大致排出字母 V。双筒镜下，它先呈现为一团三角形的光。",
    sources: [chart("ge882097hM44"), messier(11, "野鸭星团 M11")],
  },
  Sex: {
    description: "从狮子座的轩辕十四沿星图向南找，就是较暗的六分仪座。在这片天区方向上的纺锤星系 NGC 3115，中心的黑洞正在吸积周围的热气体。",
    sources: [
      chart("8n24fA64M880"),
      { label: "钱德拉 X 射线天文台 · 纺锤星系", url: "https://chandra.harvard.edu/photo/2011/n3115/" },
    ],
  },
  Tel: {
    description: "沿星图从人马座南缘向南，是亮星稀少的望远镜座。这里的 NGC 6861 是个透镜状星系，哈勃拍到了在星系明亮中心前横过的暗色尘埃带。",
    sources: [
      chart("yP47FR3OE40"),
      { label: "ESA／哈勃 · 透镜状星系 NGC 6861", url: "https://esahubble.org/images/potw1502a/" },
    ],
  },
  Tri: {
    description: "仙女座旁边的三颗星排成狭长三角形，圈出三角座的辨认图案。这片天区有约 300 万光年外的三角座星系 M33，哈勃在旋臂上拍到了成片的恒星诞生区。",
    sources: [chart("PH823i56VA27"), messier(33, "三角座星系 M33")],
  },
  TrA: {
    description: "在南天先找半人马座最亮的南门二，再沿星图向东南找三颗较亮的星，它们围出南三角座。三角形一角的 α 星最亮，名叫 Atria。",
    sources: [chart("U7931q78GV19")],
  },
  Vel: {
    description: "船帆座和船底座、船尾座相邻，南天银河从船帆座经过。这里有船帆座超新星遗迹，气体像一大片细丝展开，爆发还留下了一颗会快速转动的脉冲星。",
    sources: [
      chart("V9551l81HI74"),
      { label: "NASA 哈勃 · 船帆座超新星遗迹", url: "https://science.nasa.gov/asset/hubble/supercosmos-h-alpha-survey-shs-image-of-vela-supernova-remnant/" },
      { label: "钱德拉 X 射线天文台 · 船帆座脉冲星", url: "https://chandra.harvard.edu/photo/2001/velawv/" },
    ],
  },
  Vol: {
    description: "飞鱼座在船底座南边，主要由几颗较暗的星围成。指向这片天区还能看到棒旋星系 NGC 2442，它的一条旋臂明显弯向外侧，像一枚肉钩。",
    sources: [
      chart("gB4aW93Ve96", true),
      { label: "ESA／哈勃 · NGC 2442 的不对称旋臂", url: "https://esahubble.org/news/heic1108/" },
    ],
  },
  Vul: {
    description: "狐狸座位于夏季大三角内的银河星野。它的代表天体是哑铃星云 M27。用望远镜找它时，可以留意像哑铃两端的两团亮气体，那是恒星演化晚期抛出的外层物质。",
    sources: [chart("Yy23vm81eD90", true), messier(27, "哑铃星云 M27")],
  },
};
