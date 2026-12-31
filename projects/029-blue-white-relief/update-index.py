"""Replace project 029 in place, preserving the rest of the catalog."""
from pathlib import Path
import html, json, re
project = Path(__file__).resolve().parent
root = project.parent.parent
m = json.loads((project/'publication.json').read_text(encoding='utf-8'))
slug, summary, site = m['slug'], m['summary'], m['site']
title = '青白造境 · 从青花山水到品牌影像'
def replace_one(text, pattern, new):
    result, n = re.subn(pattern, lambda match: new, text, flags=re.M)
    if n != 1: raise RuntimeError(f'Expected one 029 entry, found {n}')
    return result
md = root/'README.md'
s = md.read_text(encoding='utf-8')
row = f'| 029 | [{title}](projects/{slug}/README.md) | [Zidan 子丹原帖]({m["source"]}) · 影像创作与网页交付 | {summary} | [研究引导图](#blue-white-relief-guide) | [36 秒开场片]({site}#film) · [竖屏样片]({site}#portrait) |'
s = replace_one(s, r'^\| 029 \|.*$', row)
article = f"""<a id="blue-white-relief-guide"></a>

### 029 · {title}

{summary}

[播放《山白·青山一盏》]({site}#film) · [分镜与制作手记]({site}#making) · [竖屏样片与封面]({site}#portrait) · [研究与能力边界]({site}#capabilities) · [上新样板]({site}tea/) · [模板编辑器]({site}tea/studio.html) · [完整研究摘要](projects/{slug}/README.md)

![青白造境研究引导图，含山水与茶器效果、网页交付、现实扩展与价值](projects/{slug}/{m['guide']})

**研究方向**　{m['direction']}

**现有成果**　{m['implementation']}

**复用价值**　{m['value']}

**现实应用**　{m['extension']}

已有五段 AI 原片累计 375 积分。横竖屏影片取材于既有画面，使用程序水面、后期剪辑与原创声音。原引导图记录的是影片制作前的研究快照。

"""
s = replace_one(s, r'^<a id="blue-white-relief-guide"></a>[\s\S]*?(?=^<a id="|\Z)', article)
page = root/'docs/index.html'
p = page.read_text(encoding='utf-8')
row = f'<tr><td>029</td><td><a href="{slug}/">{title}</a></td><td>{html.escape(summary)}</td><td><a href="{slug}/#film">开场影片 ↗</a> · <a href="{slug}/#portrait">竖屏版 ↗</a></td></tr>'
p = replace_one(p,r'<tr><td>029</td>[\s\S]*?</tr>',row)
card = f'<article id="blue-white-relief-overview"><a class="cover" href="{slug}/#guide-image"><img src="{slug}/{m["guide"]}" loading="lazy" width="2800" height="2366" alt="青白造境研究引导图"></a><div><span class="number">029 / 青白造境 · 影像与网页交付</span><h2>从一幅青花山水，到《山白·青山一盏》</h2><p>{html.escape(summary)}</p><p>{html.escape(m["value"])}</p><p class="links"><a href="{slug}/#film">播放品牌片</a><a href="{slug}/#making">创作手记</a><a href="{slug}/#portrait">20 秒竖版</a><a href="{slug}/#guide-image">研究引导图</a><a href="{slug}/#capabilities">能力与边界</a><a href="{slug}/tea/">概念展示页</a><a href="{slug}/tea/studio.html">模板编辑器</a><a href="https://github.com/{m["repository"]}/tree/main/projects/{slug}">完整摘要</a></p></div></article>'
p = replace_one(p,r'<article id="blue-white-relief-overview">[\s\S]*?</article>',card)
md.write_text(s,encoding='utf-8',newline='\n')
page.write_text(p,encoding='utf-8',newline='\n')
