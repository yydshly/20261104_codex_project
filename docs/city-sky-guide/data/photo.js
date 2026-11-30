// Coordinates are normalized against the entire uncropped square image.
export const photoExample = {
  title: '猎户座实拍',
  src: new URL('../assets/photo-orion.webp', import.meta.url).href,
  width: 1400,
  height: 1400,
  description: '三颗排成短斜线的亮星是猎户座的腰带。左上方偏暖的参宿四和右下方偏蓝的参宿七，分别标出猎人的肩与足。',
  credit: 'E. Slawik/NOIRLab/NSF/AURA/M. Zamani',
  sourceUrl: 'https://noirlab.edu/public/images/orion/',
  referenceUrl: 'https://noirlab.edu/public/images/orion-ann/',
  license: 'CC BY 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
  changes: '网页版本经等比缩小与 WebP 编码，中文标注单独叠加。',
  markers: [
    { name: '参宿四', en: 'Betelgeuse', hip: 27989, x: 0.394985, y: 0.421890 },
    { name: '参宿五', en: 'Bellatrix', hip: 25336, x: 0.560791, y: 0.445773 },
    { name: '参宿一', en: 'Alnitak', hip: 26727, x: 0.473781, y: 0.630483 },
    { name: '参宿二', en: 'Alnilam', hip: 26311, x: 0.499296, y: 0.613919 },
    { name: '参宿三', en: 'Mintaka', hip: 25930, x: 0.523066, y: 0.593199 },
    { name: '参宿六', en: 'Saiph', hip: 27366, x: 0.433971, y: 0.801774 },
    { name: '参宿七', en: 'Rigel', hip: 24436, x: 0.621284, y: 0.768808 }
  ]
};
