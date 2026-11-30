# 星空数据来源

本目录的 `stars.js` 包含两个经筛选和转换的数据集，以 [Creative Commons Attribution–ShareAlike 4.0 International](https://creativecommons.org/licenses/by-sa/4.0/) 许可再分发。本页是衍生星表和连线数据的归属声明。

## 恒星位置和亮度

David Nash（Astronexus）的 [HYG Stellar Database](https://github.com/astronexus/HYG-Database/blob/main/hyg/README.md) 汇集了 Hipparcos、Yale Bright Star Catalogue 和 Gliese 等星表。此版本取 HYG v4.0 内含 HIP 编号且视星等 V ≤ 6.0 的全部 5,041 行，以亮度排序。太阳未纳入此恒星子集。

每行依次为 Hipparcos 编号、J2000.0 赤经（将小时乘 15 后以度存储）、J2000.0 赤纬（度）、星表视星等和 B−V 色指数。缺失色指数保留为空值。星等为星表值；变星的实测亮度会随时间变化。英文名取 HYG 的 proper 字段，常用中文星名参考[香港太空馆亮星中英对照表](https://hk.space.museum/sc/web/spm/resources/teachers-corner/constellations-and-myths/glossary-of-bright-stars.html)及[四季星空](https://hk.space.museum/sc/web/spm/resources/teachers-corner/starry-sky-of-the-four-seasons.html)。

[原始星表（固定版本）](https://raw.githubusercontent.com/astronexus/HYG-Database/e4fd9c95381c6b5f34e465259cb4d2e1a7ff2e09/hyg/CURRENT/hygdata_v40.csv.gz) · [HYG 数据许可](https://github.com/astronexus/HYG-Database/blob/main/hyg/CURRENT/LICENSE)

星空故事和实拍识星用到的天关、昴宿六、十字架一至四、南门二和马腹一，以 HIP 编号补入译名和英文标识。[《重编国语辞典修订本》天关星](https://dict.revised.moe.edu.tw/dictView.jsp?ID=53033&la=1&powerMode=0) · [国家天文科学数据中心 昴宿六](https://nadc.china-vo.org/astrodict/termdetails?id=142) · [香港太空馆亮星中英对照表](https://hk.space.museum/sc/web/spm/resources/teachers-corner/constellations-and-myths/glossary-of-bright-stars.html) · [香港中文大学物理系南十字座图鉴](https://www.phy.cuhk.edu.hk/astroworld/constellations/detail/crux.html)

## 星座和星群连线

Stellarium 团队的 Modern sky culture 提供了 HIP 编号折线。本项目选取北斗七星、夏季大三角、秋季四边形和 17 组星座连线，并将每条折线展开为相邻 HIP 编号对，保留两端均在上述亮星子集中的线段。这些线用于辨认夜空图案。星座区域另有正式天区边界。

[Stellarium 连线原始数据（固定版本）](https://raw.githubusercontent.com/Stellarium/stellarium/daace2add6a1bf886e8ee1934f51e9c69f818d18/skycultures/modern/index.json) · [作者与数据许可](https://github.com/Stellarium/stellarium/blob/daace2add6a1bf886e8ee1934f51e9c69f818d18/skycultures/modern/description.md#license)

## 全天 88 个星座

`constellations.js` 的拉丁名和三字母缩写按 [国际天文学联合会星座表](https://www.iau.org/IAU/Astronomy-FAQs/Constellations.aspx) 收录，简体中文名参考 [中国科学院国家天文台天文学名词库](https://nadc.china-vo.org/astrodict/dictbrowseresult?tag=%E6%98%9F%E5%BA%A7)。J2000 取景参考点主要选自 Olaf Frohn 的 [d3-celestial 星座标签坐标（固定版本）](https://github.com/ofrohn/d3-celestial/blob/7e720a3de062059d4c5400a379146a601d9010e0/data/constellations.json)。南十字座和雕具座选取了距离边界更远的点，便于在小屏地图点选。所有参考点的天区归属均依据 [Roman 1987 星座归属表（VizieR VI/42）](https://vizier.cfa.harvard.edu/viz-bin/VizieR?-source=VI/42) 核验。[d3-celestial 的 BSD 3-Clause 许可](d3-celestial-LICENSE)

`constellation-boundaries.js` 的闭合外轮廓由 Davenhall 和 Leggett 的 [星座边界星表原始角点（VizieR VI/49，bound_18.dat）](https://vizier.cfa.harvard.edu/vizier/ftp/cats/6/49/bound_18.dat) 转换。构建时沿 B1875 的等赤经或等赤纬边界以至多 1° 的坐标间隔插值，再以 IAU 1976 岁差模型转到 J2000，赤经规范化至 0°–360°。巨蛇座保留蛇头与蛇尾两个独立天区，南极座去除了仅为某些平面投影添加的极点接缝。每个天区的取景参考点和边界均可离线使用。[星表论文与格式说明](https://vizier.cfa.harvard.edu/vizier/ftp/cats/6/49/constell.txt)

## 复现

从上方两个固定版本链接下载 gzip 星表和 JSON 连线文件，在子项目目录执行：

```sh
python scripts/build-star-catalog.py hygdata_v40.csv.gz index.json
```

脚本使用 Python 标准库，先核对原文件的 SHA-256，再生成浏览器使用的 ES 模块。运行网站时全部星表数据直接从本地资产加载。
