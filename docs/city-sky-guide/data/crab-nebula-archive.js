export const crabNebulaArchive = {
  width: 1440,
  height: 1440,
  images: [
    {
      file: "crab-nebula-1999.webp",
      label: "1999–2000 年",
      instrument: "哈勃 WFPC2",
      source: "https://esahubble.org/images/heic2607b/",
    },
    {
      file: "crab-nebula-2024.webp",
      label: "2024 年",
      instrument: "哈勃 WFC3",
      source: "https://esahubble.org/images/heic2607a/",
    },
  ],
  credit: "NASA, ESA, STScI, W. Blair (JHU). Image Processing: J. DePasquale (STScI)",
  license: "CC BY 4.0",
  licenseUrl: "https://esahubble.org/public/copyright/",
  source: "https://science.nasa.gov/missions/hubble/nasas-hubble-revisits-crab-nebula-to-track-25-years-of-expansion/",
  research: "https://doi.org/10.3847/1538-4357/ae2adc",
  methods: "https://arxiv.org/html/2512.11103v1#S3.SS1",
  imageNotes: "两期哈勃可见光照片按同一片星空对齐，由多幅曝光拼接、按滤镜分色。用背景恒星作参照，能看见外围丝状气体向外移。两期相机和滤镜有差异，颜色与亮度也会受影响。",
  history: [
    {
      title: "《宋史》卷十二 · 仁宗本纪",
      quote: "客星晨出東方，守天關，至是沒。",
      source: "https://zh.wikisource.org/wiki/%E5%AE%8B%E5%8F%B2/%E5%8D%B7012#%E5%98%89%E7%A5%90%E5%85%83%E5%B9%B4",
    },
    {
      title: "《宋史》卷五十六 · 天文志",
      quote: "至和元年五月己丑，出天關東南，可數寸，歲餘稍沒。",
      source: "https://www.shidianguji.com/zh/book/SK0729/chapter/1l9zchg0zu6nm",
      scan: {
        file: "crab-nebula-song-history.webp",
        width: 1800,
        height: 1423,
        source: "https://www.digital.archives.go.jp/img/en/4114728#25",
        credit: "日本国立公文书馆 · 《宋史》明万历北监本，第十二册第 25 图（281-0021）",
        licenseUrl: "https://www.digital.archives.go.jp/secondary-use",
        // The passage continues from the foot of the right column to the head of the left column.
        boxes: [
          { x: 0.230, y: 0.587, width: 0.033, height: 0.270 },
          { x: 0.192, y: 0.146, width: 0.035, height: 0.409 },
        ],
      },
    },
  ],
  historyResearch: "https://articles.adsabs.harvard.edu/pdf/2006JAHH....9...77P",
  historicalIdentification: "https://doi.org/10.1086/125410",
  positionNote: "《宋史·仁宗本纪》记下客星在天关附近。《宋史·天文志》写的是天关东南，现代蟹状星云在天关西北约 1.1°。天文学家用位置邻近、亮度、可见时长和遗迹的膨胀年代来判断两者的联系。",
};
