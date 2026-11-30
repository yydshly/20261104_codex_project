const ccBy4 = {
  license: "CC BY 4.0",
  licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
  changes: "等比缩小并转为 WebP，网页中的星名由识星功能生成。",
};

export const photoRecognitionSamples = [
  {
    id: "dipper",
    title: "北斗七星",
    asset: "photo-dipper.webp",
    src: new URL("../assets/photo-dipper.webp", import.meta.url).href,
    credit: "Arya Anthony/IAU OAE",
    sourceUrl: "https://zenodo.org/records/7425524",
    ...ccBy4,
  },
  {
    id: "cassiopeia",
    title: "仙后座",
    asset: "photo-cassiopeia.webp",
    src: new URL("../assets/photo-cassiopeia.webp", import.meta.url).href,
    credit: "E. Slawik/NOIRLab/NSF/AURA/M. Zamani",
    sourceUrl: "https://noirlab.edu/public/images/cassiopeia/",
    ...ccBy4,
  },
  {
    id: "summer",
    title: "夏季大三角",
    asset: "photo-summer-triangle.webp",
    src: new URL("../assets/photo-summer-triangle.webp", import.meta.url).href,
    credit: "Kouij Ohnishi/IAU OAE",
    sourceUrl: "https://zenodo.org/records/7425185",
    ...ccBy4,
    changes: "截取天空部分，等比缩小并转为 WebP，网页中的星名由识星功能生成。",
  },
  {
    id: "crux",
    title: "南十字与两颗指针星",
    asset: "photo-southern-cross.webp",
    src: new URL("../assets/photo-southern-cross.webp", import.meta.url).href,
    credit: "ESO/Y. Beletsky",
    sourceUrl: "https://www.eso.org/public/images/yb_southerncross_cc/",
    ...ccBy4,
  },
];
