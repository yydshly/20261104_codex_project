export const isMoonAtmosphereStep = step => ['culture', 'history', 'reflection'].includes(step?.scene)
  || Boolean(step?.guideRole || step?.returnToLife);

export function moonStoryPresentation(step) {
  if (step.guideRole || step.returnToLife || step.scene === 'reflection') return {
    title: step.title, kind: step.guideRole || step.returnToLife ? '原创生活引导' : '原创情境讲述',
    boundary: step.evidence ?? '本段是星野手记原创的生活引导，不是诗人原话。星空使用所选城市与时刻的计算结果，现场能否看到还要看天气与遮挡。',
  };
  const type = step.culture?.type ?? (step.scene === 'history' ? 'history' : 'poem');
  const kind = {history:'有据背景 · 原诗与解读',poem:'原诗与原创解读',legend:'古典虚构 · 原创联想',myth:'希腊神话 · 原创联想'}[type];
  const title = ['moon-feelings-sushi','moon-feelings-wish'].includes(step.id)
    ? '苏轼 ·《水调歌头》' : step.title.replace(/^(亲情|故乡|离别|祝愿)\s*·\s*/, '');
  return {title, kind, boundary: step.evidence + ' 当前画面是所选城市今晚的计算星空，不是故事当夜的复原。',
    quoteKind: ['legend','myth'].includes(type) ? '作品与文献条目' : '原作摘句', type};
}
