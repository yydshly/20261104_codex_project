import json
from argparse import ArgumentParser
from collections import Counter
from html import escape
from pathlib import Path
from shutil import copyfile


ROOT = Path(__file__).resolve().parent
SNAPSHOT = Path('data/2026-11-30.json')
SUPPLEMENT = Path('data/2026-11-30-subtitle-revision.json')
DISCOVERY = Path('data/2026-11-30-demand-discovery.json')
OUTCOMES = Path('data/2026-11-30-outcome-discovery.json')
OVERVIEW = Path('assets/040-demand-research-overview.png')
PUBLIC_URL = 'https://yydshly.github.io/20261104_codex_project/040-overseas-demand-sources/'
SOURCE_URL = 'https://github.com/yydshly/20261104_codex_project/tree/main/projects/040-overseas-demand-sources'
DESCRIPTION = '用 12 个海外公开来源，从必须完成的任务出发，核对重复问题、实际代价、现有解法和付费证据。适合跨行业选题、竞品对照和付费试点设计。'

EVIDENCE_GROUPS = (
    ('problems', '哪些问题反复出现'),
    ('tools', '现有工具做到了哪一步'),
    ('payment', '能查到什么付费证据'),
)
OUTCOME_GROUPS = (
    ('problems', '反复发生了什么，代价有多大'),
    ('tools', '现有办法和仍待核对的缺口'),
    ('payment', '付款方和付费证据'),
)

GUIDE = (
    ('Reddit', '社区经验', 'https://www.reddit.com/',
     '具体操作、遇到的问题、同行回复和临时绕法。',
     '从不同人的做法里找重复发生的麻烦，记录现有办法要花多少工夫。', 'reddit'),
    ('Adobe Community', '官方反馈', 'https://community.adobe.com/p/premiere',
     'Premiere Pro 的版本、问题报告、需求和员工或社区回复。',
     '核对一个问题出现在什么版本，是否已有设置、替代步骤或更新能解决。', 'official'),
    ('GitHub Issues', '官方反馈', 'https://github.com/search?type=issues',
     '开源项目的问题单、复现步骤、维护者回复和关联改动。',
     '用输入文件和步骤做可重复的测试，回查故障是否真有修复证据。', 'official'),
    ('Upwork', '客户招单', 'https://www.upwork.com/freelance-jobs/',
     '客户给的输入材料、交付格式、验收标准、周期和部分挂牌预算。',
     '看哪些工作已经有人花时间寻求外包，并用任务范围和预算检验收费假设。', 'upwork'),
    ('G2', '软件评价', 'https://www.g2.com/',
     '企业软件评价及评论者的岗位、行业和使用场景。',
     '找同类用户重复提到的麻烦，区分团队协作需求与个人使用感受。', ''),
    ('AlternativeTo', '竞品与替代', 'https://alternativeto.net/',
     '软件替代清单、支持平台、许可类型和社区推荐。',
     '快速查免费或开源替代，再去官网核对它能否完成同一个任务。', ''),
    ('Google Trends', '搜索热度', 'https://trends.google.com/trends/',
     '关键词在不同时间和地区的相对搜索热度。',
     '比较用户用哪种措辞找办法，再用具体反馈核对他们的任务。', ''),
    ('TrustMRR', '收入核验', 'https://trustmrr.com/faq',
     '接入支付平台的产品收入及相应统计口径。',
     '为创始人自报的案例找另一种核验路径，估算时按收入日期和口径比较。', ''),
)


def link(url, label):
    return f'<a href="{escape(url)}">{escape(label)}</a>'


def table(headers, rows):
    heading = ''.join(f'<th scope="col">{escape(header)}</th>' for header in headers)
    return f'<div class="scroll"><table><thead><tr>{heading}</tr></thead><tbody>{"".join(rows)}</tbody></table></div>'


def row(*cells):
    return '<tr>' + ''.join(f'<td>{cell}</td>' for cell in cells) + '</tr>'


def number(value):
    return '—' if value is None else f'{value:,}'


def validate(snapshot):
    feedback = snapshot['feedback']
    ids = [entry['id'] for entry in (*feedback, *snapshot['examples'])]
    if len(ids) != len(set(ids)):
        raise ValueError('样本编号重复')

    actual = Counter((entry['source'], entry['product']) for entry in feedback)
    expected = Counter()
    for source, method in snapshot['feedback_sources'].items():
        for page in method['pages']:
            if page['included']:
                expected[source, page['product']] = page['included']
                if page['visible'] is None or page['included'] > page['visible']:
                    raise ValueError(f'样本数超出可见范围 {page["product"]}')
    if actual != expected:
        raise ValueError(f'纳入样本与各页统计不符 {actual} != {expected}')
    if set(entry['category'] for entry in (*feedback, *snapshot['examples'])) - snapshot['categories'].keys():
        raise ValueError('反馈分类未定义')


def validate_supplement(supplement, categories):
    records = supplement['records']
    ids = {entry['id'] for entry in records}
    urls = {entry['url'] for entry in records}
    if len(records) != len(ids) or len(records) != len(urls) or any(not url.startswith('https://') for url in urls):
        raise ValueError('追加样本需要互异的编号和原文链接')
    if {entry['category'] for entry in records} - categories.keys():
        raise ValueError('追加样本的反馈分类未定义')
    counts = Counter(entry['source'] for entry in records)
    expected = {key: source['included'] for key, source in supplement['sources'].items()}
    if counts != expected:
        raise ValueError(f'追加样本与来源计数不符 {counts} != {expected}')
    for source in supplement['sources'].values():
        if not 0 <= source['included'] <= source['eligible'] <= source['screened']:
            raise ValueError(f'来源的筛查口径不符 {source["name"]}')


def validate_discovery(discovery):
    expected = {'Product Hunt', 'AppSumo', 'Exploding Topics', 'Indie Hackers'} | {entry[0] for entry in GUIDE}
    sources = [entry['name'] for entry in discovery['sources']]
    if len(sources) != len(expected) or set(sources) != expected:
        raise ValueError('跨场景调研需要覆盖 12 个来源')
    ids = [entry['id'] for entry in discovery['directions']]
    if len(ids) != len(set(ids)):
        raise ValueError('候选方向的页面编号重复')
    for direction in discovery['directions']:
        validate_direction(direction, EVIDENCE_GROUPS)


def validate_direction(direction, groups):
    for key, _ in groups:
        evidence = direction[key]
        if not evidence or any(not item['url'].startswith('https://') for item in evidence):
            raise ValueError(f'候选方向缺少原文链接 {direction["id"]} / {key}')
    if len({item['url'] for item in direction['problems']}) < 2:
        raise ValueError(f'重复问题至少需保留两条原文 {direction["id"]}')


def feedback_cards(entries, sources, categories):
    cards = []
    for entry in entries:
        follow_up = entry.get('follow_up')
        follow_up_html = f'<p class="follow-up small muted">{escape(follow_up)}</p>' if follow_up else ''
        cards.append(f'''
<article class="evidence" id="{escape(entry['id'])}" data-source="{escape(entry['source'])}" data-category="{escape(entry['category'])}">
  <div class="evidence-head">
    <h3>{escape(entry['product'])}</h3>
    <span class="theme">{escape(categories[entry['category']])}</span>
  </div>
  <p class="context small muted">{escape(sources[entry['source']]['name'])} · {escape(entry['date'])} · {escape(entry['status'])}</p>
  <p class="observation">{escape(entry['observation'])}</p>
  {follow_up_html}
  <div class="evidence-foot">
    {link(entry['url'], '查看原文')}
    <span class="localizer">{escape(entry['id'])} · {escape(entry['locator'])}</span>
  </div>
</article>''')
    return f'<div class="cards">{"".join(cards)}</div>'


def feedback_chart(feedback, sources, categories):
    counts = Counter(entry['category'] for entry in feedback)
    by_source = Counter((entry['category'], entry['source']) for entry in feedback)
    scale = max(counts.values(), default=1)
    bars = []
    for category, count in counts.most_common():
        label = categories[category]
        segments = []
        descriptions = []
        for source, details in sources.items():
            amount = by_source[category, source]
            if amount:
                color = 'ph-color' if source == 'product-hunt' else 'app-color'
                segments.append(f'<span class="{color}" style="width:{amount / scale:.8%}"></span>')
                descriptions.append(f'{details["name"]} {amount} 条')
        description = f'{label} {count} 条，' + '，'.join(descriptions)
        bars.append(f'''
<li><button type="button" data-topic="{escape(category)}" aria-pressed="false" aria-controls="feedback-list" aria-label="{escape(description)}">
  <span>{escape(label)}</span><span class="bar" aria-hidden="true">{"".join(segments)}</span><strong aria-hidden="true">{count}</strong>
</button></li>''')
    return ''.join(bars)


def options(labels):
    return '<option value="">全部</option>' + ''.join(
        f'<option value="{escape(key)}">{escape(label)}</option>' for key, label in labels.items()
    )


def guide_cards():
    cards = []
    for name, group, url, lookup, value, source in GUIDE:
        example = (
            f'<a href="#supplement-list" data-set-source="{escape(source)}" data-target="supplement">看示例记录</a>'
            if source else ''
        )
        cards.append(f'''
<article class="guide-card">
  <div class="evidence-head"><h3>{escape(name)}</h3><span class="small muted">{escape(group)}</span></div>
  <dl><dt>能查什么</dt><dd>{escape(lookup)}</dd><dt>对我们有什么用</dt><dd>{escape(value)}</dd></dl>
  <div class="guide-links">{link(url, '打开网站')}{example}</div>
</article>''')
    return ''.join(cards)


def filter_list(records, sources, categories, key):
    source_labels = {name: detail['name'] for name, detail in sources.items()}
    seen_categories = {entry['category'] for entry in records}
    theme_labels = {code: name for code, name in categories.items() if code in seen_categories}
    return f'''
<div class="feedback-list" id="{key}-list">
  <h3>按原文查回去</h3>
  <div class="filters">
    <div class="filter"><label for="{key}-source">来源</label><select id="{key}-source" data-role="source">{options(source_labels)}</select></div>
    <div class="filter"><label for="{key}-category">主题</label><select id="{key}-category" data-role="category">{options(theme_labels)}</select></div>
    <button class="reset" data-role="reset" type="button" disabled>清除筛选</button>
    <span role="status">显示 {len(records)} / {len(records)} 条</span>
  </div>
  <p class="empty" data-role="empty" hidden>这个来源没有收录该主题。可以换一个来源，或清除筛选。</p>
  {feedback_cards(records, sources, categories)}
</div>'''


def supplement_section(supplement, categories):
    sources = supplement['sources']
    records = supplement['records']
    totals = Counter(entry['category'] for entry in records)
    counts = Counter((entry['category'], entry['source']) for entry in records)
    matrix = table(['主要主题', *(source['short'] for source in sources.values())], [
        row(f'<button type="button" class="theme-link" data-topic="{escape(theme)}" aria-pressed="false" '
            f'aria-controls="supplement-list">{escape(categories[theme])}</button>',
            *(str(counts[theme, key]) for key in sources))
        for theme, _ in totals.most_common()
    ])
    source_cards = ''.join(f'''
<article class="sample-source">
  <h3>{escape(source['name'])}</h3>
  <p><strong>{source['included']}</strong> {escape(source['unit'])}</p>
  <span class="small muted">筛查 {source['screened']} 条，{source['eligible']} 条符合条件。</span>
</article>''' for source in sources.values())
    rules = ''.join(f'''
<h3>{escape(source['name'])}</h3>
<p>{escape(source['method'])}</p>
<ul class="query-list">{''.join(f'<li><code>{escape(query)}</code></li>' for query in source['queries'])}</ul>'''
        for source in sources.values())
    findings = ''.join(f'<li>{escape(item)}</li>' for item in supplement['findings'])
    return f'''
<section class="case-section" id="supplement" aria-labelledby="supplement-title" data-filter-section>
  <div class="section-heading">
    <h3 id="supplement-title">第二轮 · 用户讨论、官方反馈与招单</h3>
    <p>{escape(supplement['date'])} 查看公开讨论、官方反馈和客户招单，聚焦已生成或已有字幕的纠错、分行、时间轴和交接。</p>
  </div>
  <div class="sample-sources">{source_cards}</div>
  <p class="sample-access small muted">Upwork 招单按公开搜索索引核对，原帖直开返回 403。每条都保留原链接。</p>
  <div class="feedback-overview supplement-overview">
    <div class="chart-box">
      <h3>各来源记录了哪些主题？</h3>
      {matrix}
      <p class="small muted chart-hint">一帖、一个反馈单或一条招单计一条，只记一个主要主题。点主题可筛选下方原文。</p>
    </div>
    <aside class="takeaway">
      <h4>这个案例可以怎样核对</h4>
      <ul class="findings">{findings}</ul>
    </aside>
  </div>
  <details class="evidence-detail" id="supplement-method">
    <summary>展开第二轮的查询词、筛查口径和覆盖</summary>
    <div class="method-description">{rules}</div>
    <p class="small muted">这是一次定向抽样。来源和统计单位不同，按列阅读；Upwork 公开招单和挂牌预算表达的是交付需求，成交情况需另行核对。</p>
  </details>
  {filter_list(records, sources, categories, 'supplement')}
</section>'''


def evidence_items(entries):
    return ''.join(
        f'<li><p>{escape(entry["summary"])}</p>{link(entry["url"], entry["label"])}</li>'
        for entry in entries
    )


def direction_card(direction, key, groups):
    evidence = ''.join(f'''
          <div class="direction-evidence">
            <h4>{label}</h4>
            <ul>{evidence_items(direction[group])}</ul>
          </div>''' for group, label in groups)
    return f'''
        <article class="direction" id="{escape(key)}">
          <header class="direction-header">
            <h3>{escape(direction['title'])}</h3>
            <span class="direction-status">{escape(direction['status'])}</span>
          </header>
          <p class="small muted">{escape(direction['audience'])}</p>
          <p class="direction-impact">{escape(direction['impact'])}</p>
          <p class="direction-hypothesis">{escape(direction['hypothesis'])}</p>
          <div class="direction-grid">{evidence}</div>
          <div class="direction-test">
            <p><strong>怎么验证</strong>　{escape(direction['test'])}</p>
            <p><strong>什么时候停</strong>　{escape(direction['stop'])}</p>
          </div>
        </article>'''


def screened_cards(entries):
    return ''.join(f'''
      <article><h4>{escape(item['title'])}</h4><p>{escape(item['reason'])}</p>
      <ul>{evidence_items(item['evidence'])}</ul></article>''' for item in entries)


def discovery_section(discovery):
    impact = discovery['impact_review']
    directions = discovery['directions']
    jump_links = ''.join(link(f'#direction-{item["id"]}', item['short']) for item in directions)
    cards = ''.join(direction_card(item, f'direction-{item["id"]}', EVIDENCE_GROUPS) for item in directions)

    source_notes = ''.join(f'''
      <div class="scan-note">
        <h4>{link(source['url'], source['name'])}</h4>
        <p>{escape(source['method'])}</p>
        <p class="muted">{escape(source['result'])}</p>
        {f'<ul class="query-list">{"".join(f"<li><code>{escape(query)}</code></li>" for query in source["queries"])}</ul>' if source.get('queries') else ''}
      </div>''' for source in discovery['sources'])
    screened = screened_cards(discovery['screened_out'])
    return f'''
  <section class="section" id="directions" aria-labelledby="directions-title">
    <div class="section-heading">
      <h2 id="directions-title">前一轮 · 从软件返工找需求线索</h2>
      <p>{escape(discovery['date'])} · 从公开问题、工具评价和客户任务开始搜集，找到重复问题后再查替代方案和付费迹象。</p>
    </div>
    <p class="discovery-result">{escape(discovery['summary'])}</p>
    <aside class="impact-review" aria-labelledby="impact-review-title">
      <h3 id="impact-review-title">把返工放回完整任务里</h3>
      <p>{escape(impact['summary'])}</p>
      <ul>{evidence_items(impact['evidence'])}</ul>
    </aside>
    <nav class="direction-links" aria-label="需求线索">{link(OVERVIEW.as_posix(), '查看前一轮研究总览图')}{jump_links}</nav>
    <div class="direction-list">{cards}</div>
    <details class="evidence-detail" id="discovery-screened">
      <summary>查看暂缓的方向及依据</summary>
      <div class="screened-grid">{screened}</div>
    </details>
    <details class="evidence-detail" id="discovery-sources">
      <summary>查看 12 个网站怎么查、查到了什么</summary>
      <div class="method-description">
        <p>{escape(discovery['method'])}</p>
        <div class="scan-grid">{source_notes}</div>
      </div>
      {link(DISCOVERY.as_posix(), '查看前一轮完整记录')}
    </details>
  </section>'''


def outcome_section(outcomes):
    directions = outcomes['directions']
    jump_links = ''.join(link(f'#outcome-{item["id"]}', item['short']) for item in directions)
    cards = ''.join(direction_card(item, f'outcome-{item["id"]}', OUTCOME_GROUPS) for item in directions)
    screened = screened_cards(outcomes['screened_out'])
    passes = ''.join(f'''
      <div class="scan-note">
        <h4>{escape(entry['title'])}</h4><p>{escape(entry['scope'])}</p>
        <ul class="query-list">{''.join(f'<li><code>{escape(query)}</code></li>' for query in entry['queries'])}</ul>
      </div>''' for entry in outcomes['passes'])
    return f'''
  <section class="section" id="outcomes" aria-labelledby="outcomes-title">
    <div class="section-heading">
      <h2 id="outcomes-title">从必须交付的整件事找需求</h2>
      <p>{escape(outcomes['date'])} · 从交期、回款、损失与责任人追查多个行业。</p>
    </div>
    <p class="discovery-result">{escape(outcomes['summary'])}</p>
    <nav class="direction-links" aria-label="本轮候选">{jump_links}</nav>
    <div class="direction-list">{cards}</div>
    <details class="evidence-detail" id="outcomes-screened">
      <summary>查看影响明显、暂缓推进的任务</summary>
      <div class="screened-grid">{screened}</div>
    </details>
    <details class="evidence-detail" id="outcomes-method">
      <summary>查看本轮检索范围与证据口径</summary>
      <div class="method-description">
        <p>{escape(outcomes['method'])}</p>
        <div class="scan-grid">{passes}</div>
      </div>
      {link(OUTCOMES.as_posix(), '查看完整记录与原文链接')}
    </details>
  </section>'''


def render(snapshot, supplement, discovery, outcomes, published=False):
    sources = snapshot['feedback_sources']
    feedback = snapshot['feedback']
    categories = snapshot['categories']
    trends = snapshot['trends']
    revenue = snapshot['revenue']
    history = snapshot['examples']
    css = (ROOT / 'report.css').read_text(encoding='utf-8')
    summary_url = SOURCE_URL if published else 'README.md'
    research_index_url = '../#research-index' if published else '../../README.md#研究索引'

    source_counts = Counter(entry['source'] for entry in feedback)
    ph = source_counts['product-hunt']
    buyers = source_counts['appsumo']
    positive = sum((entry['amount'] or 0) > 0 for entry in revenue)
    rendercut = next(entry for entry in history if entry['id'] == 'AS-X01')
    captionbolt = next(entry for entry in feedback if entry['id'] == 'AS07')

    method = ''.join(
        f'<h3>{escape(source["name"])}</h3><p>{escape(source["rule"])}</p>' for source in sources.values()
    )
    coverage = table(['页面', '可见条数', '收录条数', '覆盖说明'], [
        row(link(page['url'], page['product']), number(page['visible']), number(page['included']), escape(page['note']))
        for source in sources.values() for page in source['pages']
    ])
    trend_table = table(['查询词', '范围', '页面搜索量', '两年变化', '状态及限制'], [
        row(
            link(entry['url'], entry['term']) if entry['volume'] is not None else escape(entry['term']),
            escape(entry['group']),
            number(entry['volume']),
            '未找到' if entry['growth'] is None else f'{entry["growth"]:+g}%',
            escape(entry['note']),
        )
        for entry in trends
    ])
    revenue_table = table(['产品', '收入披露日', '原始金额', '核验与范围'], [
        row(link(entry['url'], entry['product']), escape(entry['date']), escape(entry['display']), escape(entry['note']))
        for entry in revenue
    ])
    markup = f'''<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>海外需求研究库 · 从完整任务找产品方向 · 040</title>
<meta name="description" content="{escape(DESCRIPTION)}">
<link rel="canonical" href="{PUBLIC_URL}">
<meta property="og:type" content="website">
<meta property="og:title" content="海外需求研究库 · 040">
<meta property="og:description" content="{escape(DESCRIPTION)}">
<meta property="og:url" content="{PUBLIC_URL}">
<meta property="og:image" content="{PUBLIC_URL}{OVERVIEW.as_posix()}">
<style>
{css}</style>
</head>
<body>
<a class="skip" href="#main">跳到正文</a>
<header class="site-header">
  <div class="wrap">
    <span class="brand">040 · 海外产品需求研究</span>
    <nav class="nav" aria-label="报告目录">
      <a href="#overview">能力与用途</a>
      <a href="#outcomes">最新候选</a>
      <a href="#directions">前一轮线索</a>
      <a href="#sources">网站指南</a>
      <a href="#case-study">调研示例</a>
    </nav>
  </div>
</header>

<main class="wrap" id="main">
  <section class="hero" aria-labelledby="page-title">
    <div>
      <h1 id="page-title">海外需求研究库</h1>
      <p class="hero-subtitle">从完整任务找产品方向</p>
      <p class="intro">先问用户必须交出什么，再查反复失败的代价、现有办法还剩多少人工、谁在为结果付钱。保留原文，供选题、竞品对照和试单前复核。</p>
      <div class="actions">
        <a class="primary-link" href="#outcomes">看本轮候选与证据</a>
        <a href="#sources">看网站指南</a>
      </div>
    </div>
    <figure class="guide-figure" id="guide-image">
      <a class="guide-figure-link" href="{OVERVIEW.as_posix()}">
        <span class="guide-image-preview">
          <img src="{OVERVIEW.as_posix()}" width="2880" height="5480" alt="海外需求研究原引导图，展示 12 个来源、前一轮案例和筛选问题">
        </span>
        <span class="guide-figure-action">研究引导图 <span>查看高清原图 ↗</span></span>
      </a>
      <figcaption>这张原图记录了前一轮的 4 条返工线索和 3 项暂缓，供对照研究过程。</figcaption>
    </figure>
  </section>

  <section class="section" id="overview" aria-labelledby="approach">
    <div class="section-heading">
      <h2 id="approach">这个研究库怎样用</h2>
    </div>
    <div class="overview-grid">
      <article>
        <h3>能力与价值</h3>
        <p>按用途整理 {4 + len(GUIDE)} 个公开网站，再用采购记录、调查和具名案例补查。每条候选记录把原帖、代价、现有解法和付费证据放在一起，便于复核问题是否值得专门解决。</p>
        {link('#sources', '按问题类型找来源')}
      </article>
      <article>
        <h3>适用场景</h3>
        <ul>
          <li>进入陌生行业时，找有人负责、重复发生的交付任务。</li>
          <li>准备立项时，核对用现有工具之后还剩下什么成本。</li>
          <li>做访谈或付费试点时，定义买家、验收指标和何时停止。</li>
        </ul>
      </article>
      <article>
        <h3>当前可验证的方向</h3>
        <ul>
          <li>{link('#outcome-grant-reporting', '拨款报告和报销交件包')}，先做一次固定价试单。</li>
          <li>{link('#outcome-medical-refunds', '医疗退款结案')}，与账单代理对照。</li>
          <li>{link('#outcome-airline-debit-memos', '旅行代理扣款核对')}，有样本和付费买家时推进。</li>
        </ul>
      </article>
    </div>
    <p class="overview-note">截至 {escape(outcomes['date'])} 的公开调研快照，样本以美国为主。案例和采购记录可做验证依据，独立方案的实际成交和市场规模仍待核实。</p>
  </section>

  {outcome_section(outcomes)}

  {discovery_section(discovery)}

  <section class="section" id="sources" aria-labelledby="sources-title">
    <div class="section-heading">
      <h2 id="sources-title">到哪里找海外需求证据？</h2>
    </div>
    <div class="platforms">
      <article class="platform platform--ph">
        <h3>Product Hunt</h3>
        <p>查新品、采用前的问题和开发者回应。</p>
        <span class="small muted">看同类工具怎样定位，用户想补哪些功能。</span>
        {link('https://www.producthunt.com/', '打开 Product Hunt')}
      </article>
      <article class="platform platform--app">
        <h3>AppSumo</h3>
        <p>查交易套餐、已购评价和客户问答。</p>
        <span class="small muted">看付费后还剩哪些麻烦，有没有人已为某种解法买单。</span>
        {link('https://appsumo.com/', '打开 AppSumo')}
      </article>
      <article class="platform">
        <h3>Exploding Topics</h3>
        <p>查公开主题的搜索量和热度变化。</p>
        <span class="small muted">比较哪些任务用词值得继续追查，结合用户原帖判断具体需求。</span>
        {link('https://explodingtopics.com/topic', '打开 Exploding Topics')}
      </article>
      <article class="platform">
        <h3>Indie Hackers</h3>
        <p>查创始人更新、产品定位和收入披露。</p>
        <span class="small muted">找面向类似人群的商业案例，核对披露日期和验证状态。</span>
        {link('https://www.indiehackers.com/products', '打开 Indie Hackers')}
      </article>
    </div>
    <div class="guide-heading">
      <h3>另外 {len(GUIDE)} 个网站能补什么？</h3>
      <p class="muted">补上重复问题、首选替代和客户预算，帮我们检验候选方向。</p>
    </div>
    <div class="guide-grid">{guide_cards()}</div>
  </section>

  <section class="section" id="case-study" aria-labelledby="case-title">
    <div class="section-heading">
      <h2 id="case-title">调研示例 · 字幕返修</h2>
      <p>选这项任务是因为我们熟悉口播后期，可以拿同一个问题到不同网站查证，看看用户反馈、已有解法和挂牌预算能分别确认什么。样本用来演示调研方法，字幕产品的市场与可行性仍待验证。</p>
    </div>
    <div class="case-intro">
      <p><strong>演示用的具体问题</strong>　导出字幕、改字、再导入后，能否保住分行和时间？RenderCut 有买家描述过回导后字幕变成长句的经历。{link(rendercut['url'], '看原评')}</p>
      <nav class="nav" aria-label="示例材料">
        <a href="#feedback">首轮 {len(feedback)} 条反馈</a>
        <a href="#supplement">第二轮 {len(supplement['records'])} 条样本</a>
        <a href="#market">趋势、收入与缺项</a>
        <a href="#method">取样方法</a>
      </nav>
    </div>

  <section class="case-section" id="feedback" aria-labelledby="feedback-title" data-filter-section>
    <div class="section-heading">
      <h3 id="feedback-title">首轮 · 发布讨论和已购评价</h3>
      <p>{ph} 条发布讨论，{buyers} 条已购评价。每条只计一个主要主题，图里的数字只代表这批样本。</p>
    </div>
    <div class="feedback-overview">
      <div class="chart-box">
        <div class="legend" aria-label="来源图例">
          <span><i class="ph-color" aria-hidden="true"></i>Product Hunt</span>
          <span><i class="app-color" aria-hidden="true"></i>AppSumo</span>
        </div>
        <ul class="chart" aria-label="各主题的反馈条数">
          {feedback_chart(feedback, sources, categories)}
        </ul>
        <p class="chart-hint small muted">点一个主题，筛选下方原文。</p>
      </div>
      <aside class="takeaway">
        <h4>怎样核对已有解法</h4>
        <p>用同一段素材导出字幕、改字、再导入，检查现有工具能否保住<strong>分行和出现时间</strong>。如果仍要返工，再调查有同样任务的人遇到的频率和代价。</p>
        <p class="small">已有买家用 CaptionBolt 导出透明字幕层，再到别的软件剪辑。可编辑字幕文件和透明字幕层需要分别测试。{link(captionbolt['url'], '看这条评价')}</p>
      </aside>
    </div>
    <nav class="nav" aria-label="首轮来源">
      <a href="#feedback-list" data-set-source="product-hunt" data-target="feedback">看发布讨论</a>
      <a href="#feedback-list" data-set-source="appsumo" data-target="feedback">看买家评价</a>
    </nav>
    {filter_list(feedback, sources, categories, 'feedback')}
  </section>

  {supplement_section(supplement, categories)}

  <section class="case-section" id="market" aria-labelledby="market-title">
    <div class="section-heading">
      <h3 id="market-title">趋势与收入 · 哪些判断仍待验证</h3>
      <p>搜索热度反映一个词有人关注。历史收入反映某个产品的经营情况。要理解字幕返工的规模和购买动机，还需要更直接的观察。</p>
    </div>
    <div class="secondary">
      <article id="trends">
        <h3>搜索热度</h3>
        <p>四个固定查询里，只有宽泛的「AI 视频生成器」查到公开数据。字幕生成器、自动字幕、视频转写这三个词未核到公开主题页。</p>
        <details class="evidence-detail data-details" id="trend-details">
          <summary>查看 {len(trends)} 个查询词及缺项</summary>
          <p class="small muted">{escape(snapshot['trend_method'])}</p>
          {trend_table}
        </details>
      </article>
      <article id="revenue">
        <h3>项目收入</h3>
        <p>{len(revenue)} 个案例里，{positive} 个创始人报过正收入，{len(revenue) - positive} 个当时没有收入。它们的年份和业务范围不同。</p>
        <details class="evidence-detail data-details" id="revenue-details">
          <summary>查看 {len(revenue)} 个案例、日期和原文</summary>
          <p class="small muted">{escape(snapshot['revenue_method'])}</p>
          {revenue_table}
        </details>
      </article>
    </div>
  </section>

  <section class="case-section" id="method" aria-labelledby="method-title">
    <div class="section-heading">
      <h3 id="method-title">首轮怎么选样本</h3>
      <p>选定相关产品，检查公开页面的前几条讨论和评价。这批小样本用来发现具体操作和返工线索。</p>
    </div>
    <details class="data-details">
      <summary>展开取样规则和页面覆盖</summary>
      <div class="method-description">{method}</div>
      {coverage}
    </details>
    <details class="evidence-detail" id="examples">
      <summary>查看另外 {len(history)} 条历史案例</summary>
      <p class="small muted">这 {len(history)} 条是按问题另外找到的例子，图表的 {len(feedback)} 条来自按固定规则收录的页面样本。</p>
      <div class="evidence-detail">{feedback_cards(history, sources, categories)}</div>
    </details>
  </section>
  </section>

  <footer>
    {link(summary_url, '完整研究记录与源码')}
    <a href="{OUTCOMES.as_posix()}">整件事调研记录</a>
    <a href="{DISCOVERY.as_posix()}">跨场景调研记录</a>
    <a href="{SNAPSHOT.as_posix()}">首轮样本</a>
    <a href="{SUPPLEMENT.as_posix()}">第二轮样本</a>
    {link(research_index_url, '返回研究总库')}
  </footer>
</main>

<script>
for (const section of document.querySelectorAll('[data-filter-section]')) {{
  const source = section.querySelector('[data-role="source"]');
  const category = section.querySelector('[data-role="category"]');
  const reset = section.querySelector('[data-role="reset"]');
  const empty = section.querySelector('[data-role="empty"]');
  const visible = section.querySelector('[role="status"]');
  const cards = [...section.querySelectorAll('.feedback-list .evidence')];
  const topics = [...section.querySelectorAll('[data-topic]')];

  function applyFilters() {{
    let count = 0;
    for (const card of cards) {{
      const matchSource = !source.value || source.value === card.dataset.source;
      const matchCategory = !category.value || category.value === card.dataset.category;
      card.hidden = !(matchSource && matchCategory);
      if (!card.hidden) count += 1;
    }}
    visible.textContent = '显示 ' + count + ' / ' + cards.length + ' 条';
    empty.hidden = count !== 0;
    reset.disabled = !source.value && !category.value;
    for (const button of topics) {{
      button.setAttribute('aria-pressed', String(button.dataset.topic === category.value));
    }}
  }}

  source.addEventListener('change', applyFilters);
  category.addEventListener('change', applyFilters);
  reset.addEventListener('click', () => {{
    source.value = '';
    category.value = '';
    applyFilters();
    source.focus();
  }});
  for (const button of topics) {{
    button.addEventListener('click', () => {{
      category.value = category.value === button.dataset.topic ? '' : button.dataset.topic;
      applyFilters();
    }});
  }}
  for (const platform of document.querySelectorAll('[data-set-source][data-target="' + section.id + '"]')) {{
    platform.addEventListener('click', () => {{
      source.value = platform.dataset.setSource;
      category.value = '';
      applyFilters();
    }});
  }}
  applyFilters();
}}
</script>
</body>
</html>
'''
    return '\n'.join(line.rstrip() for line in markup.splitlines()) + '\n'

def main():
    parser = ArgumentParser(description='Build the 040 research report.')
    parser.add_argument('--publish-to', type=Path, help='Also build a GitHub Pages copy in this directory.')
    args = parser.parse_args()
    if args.publish_to and args.publish_to.resolve() == ROOT:
        parser.error('--publish-to must differ from the project source directory')

    data = json.loads((ROOT / SNAPSHOT).read_text(encoding='utf-8'))
    extra = json.loads((ROOT / SUPPLEMENT).read_text(encoding='utf-8'))
    discovery = json.loads((ROOT / DISCOVERY).read_text(encoding='utf-8'))
    outcomes = json.loads((ROOT / OUTCOMES).read_text(encoding='utf-8'))
    validate(data)
    validate_supplement(extra, data['categories'])
    validate_discovery(discovery)
    for direction in outcomes['directions']:
        validate_direction(direction, OUTCOME_GROUPS)
    (ROOT / 'index.html').write_text(render(data, extra, discovery, outcomes), encoding='utf-8', newline='\n')
    if args.publish_to:
        for asset in (SNAPSHOT, SUPPLEMENT, DISCOVERY, OUTCOMES, OVERVIEW):
            target = args.publish_to / asset
            target.parent.mkdir(parents=True, exist_ok=True)
            copyfile(ROOT / asset, target)
        page = render(data, extra, discovery, outcomes, published=True)
        (args.publish_to / 'index.html').write_text(page, encoding='utf-8', newline='\n')


if __name__ == '__main__':
    main()
