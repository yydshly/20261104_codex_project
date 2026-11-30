// WGS84 city reference points from the GeoNames cities15000 extract. The ID links
// each record to https://www.geonames.org/{geonamesId}/ for verification.
// GeoNames, CC BY 4.0, https://www.geonames.org/export/ ; Chinese display names added.
// Mainland presets, including Ürümqi, display Beijing time (Asia/Shanghai).
export const cities = [
  { id: 'beijing', name: '北京', lat: 39.9075, lon: 116.39723, geonamesId: 1816670, timeZone: 'Asia/Shanghai' },
  { id: 'shanghai', name: '上海', lat: 31.22222, lon: 121.45806, geonamesId: 1796236, timeZone: 'Asia/Shanghai' },
  { id: 'guangzhou', name: '广州', lat: 23.11667, lon: 113.25, geonamesId: 1809858, timeZone: 'Asia/Shanghai' },
  { id: 'chengdu', name: '成都', lat: 30.66667, lon: 104.06667, geonamesId: 1815286, timeZone: 'Asia/Shanghai' },
  { id: 'hongkong', name: '香港', lat: 22.27832, lon: 114.17469, geonamesId: 1819729, timeZone: 'Asia/Hong_Kong' },
  { id: 'haikou', name: '海口', lat: 20.03421, lon: 110.34651, geonamesId: 1809078, timeZone: 'Asia/Shanghai' },
  { id: 'wuhan', name: '武汉', lat: 30.58333, lon: 114.26667, geonamesId: 1791247, timeZone: 'Asia/Shanghai' },
  { id: 'nanjing', name: '南京', lat: 32.06167, lon: 118.77778, geonamesId: 1799962, timeZone: 'Asia/Shanghai' },
  { id: 'kunming', name: '昆明', lat: 25.03889, lon: 102.71833, geonamesId: 1804651, timeZone: 'Asia/Shanghai' },
  { id: 'harbin', name: '哈尔滨', lat: 45.75, lon: 126.65, geonamesId: 2037013, timeZone: 'Asia/Shanghai' },
  { id: 'lhasa', name: '拉萨', lat: 29.65, lon: 91.1, geonamesId: 1280737, timeZone: 'Asia/Shanghai' },
  { id: 'urumqi', name: '乌鲁木齐', lat: 43.80096, lon: 87.60046, geonamesId: 1529102, timeZone: 'Asia/Shanghai' },
  { id: 'sydney', name: '悉尼', lat: -33.86785, lon: 151.20732, geonamesId: 2147714, timeZone: 'Australia/Sydney' },
  { id: 'tokyo', name: '东京', lat: 35.68950, lon: 139.69171, geonamesId: 1850147, timeZone: 'Asia/Tokyo' },
  { id: 'wellington', name: '惠灵顿', lat: -41.28664, lon: 174.77557, geonamesId: 2179537, timeZone: 'Pacific/Auckland' },
];
