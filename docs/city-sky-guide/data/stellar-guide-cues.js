// Seconds measured against the existing MiniMax recordings. Cue changes follow
// the player's media time so buffering, seeking and replay use the same visuals.
export const stellarGuideCues = {
  galaxy: [
    { at: 0, label: "银河全貌", scene: "galaxy-overview", note: "从上方辨认银盘和旋臂。" },
    { at: 4.54, label: "银心", scene: "galaxy-center", note: "中央的标记是银心，旋臂围绕这一带展开。" },
    { at: 6.04, label: "太阳系", scene: "galaxy-sun", note: "沿银盘向外看，太阳系的标记在银心之外。" },
    { at: 8.62, label: "银盘侧面", scene: "galaxy-disk", note: "转到侧面，从这里可以比较银盘的宽度和厚度。" },
    { at: 15.48, label: "银河光带", scene: "galaxy-sightline", note: "从太阳系沿银盘看出去，远近不同的星光集中在一条带里。" },
  ],
  city: [
    { at: 0, label: "北京冬夜", scene: "city-overview", note: "回到北京的地面视角，先认出远处的地平线。" },
    { at: 2.86, label: "地平线", scene: "city-horizon", note: "仰角从金色地平线上的 0° 开始量。" },
    { at: 4.60, label: "朝哪边看", scene: "city-bearing", note: "沿着地平线转，方位读数会随方向改变。" },
    { at: 6.78, label: "抬头多高", scene: "city-elevation", note: "从地平线往上量到标记处，就是这个方向的仰角。" },
  ],
  region: [
    { at: 0, label: "猎户座在哪", scene: "orion-region", note: "镜头从同一晚的城市夜空缩到猎户座边界。" },
    { at: 2.94, label: "腰带三星", scene: "orion-belt", note: "按顺序看清参宿一、参宿二、参宿三，三颗星排成短线。" },
    { at: 13.48, label: "从腰带到短剑", scene: "orion-sword", note: "顺着标出的路径，由腰带转向短剑中央的 M42。" },
  ],
  m42: [
    { at: 0, label: "星图位置", scene: "object-location", note: "虚线圈落在猎户短剑里，标出 M42 的实际天球位置。" },
    { at: 3.98, label: "气体和尘埃", scene: "object-detail", illustration: "cloud", note: "先看示意，辨认星云内的气体、尘埃和星点。" },
    { at: 7.28, label: "年轻恒星", scene: "object-detail", illustration: "new-stars", note: "观察年轻恒星怎样照亮附近的气体。" },
    { at: 12.42, label: "多波段实拍", scene: "object-detail", illustration: "photo", note: "看望远镜用多个波段记录下来的颜色和气体结构。" },
    { at: 17.12, label: "双筒里怎么看", scene: "object-detail", illustration: "finder", note: "对比观察时的淡云斑和旁边清晰的恒星点。" },
  ],
  m45: [
    { at: 0, label: "星图位置", scene: "object-location", note: "从金牛座找到虚线圈里的那一簇星。" },
    { at: 4.24, label: "恒星聚成一团", scene: "object-detail", illustration: "group", note: "用聚集关系示意，理解昴星团成员在空间里彼此靠近。" },
    { at: 9.98, label: "数一数亮星", scene: "object-detail", illustration: "dust", note: "在真实照片上辨认几颗醒目的蓝白亮星，再对照较暗的星点。" },
  ],
  "mizar-alcor": [
    { at: 0, label: "北斗斗柄", scene: "object-location", note: "在北斗斗柄中间找到开阳，再把镜头缩近。" },
    { at: 3.96, label: "放大看两颗", scene: "object-detail", note: "放大到能把亮一些的开阳和旁边的辅星分开。" },
    { at: 8.32, label: "望远镜实拍", scene: "object-detail", illustration: "close", note: "在同一张望远镜照片里对照两颗星的位置。" },
    { at: 10.88, label: "跟满月比角距", scene: "object-detail", illustration: "pair", note: "把两星间隔和满月的视直径放在同一把角尺度上比较。" },
  ],
};
