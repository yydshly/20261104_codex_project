"""Add the brand film to both the public research page and the local evidence hub."""
from pathlib import Path
import json, hashlib

HERE = Path(__file__).resolve().parent
META = json.loads((HERE/'publication.json').read_text(encoding='utf-8'))
FILMS = HERE.parents[1]/'docs'/META['slug']/'film'
SOURCE = HERE/'source/cinema'

def incorporate(data, page, css, js, prefix=''):
    def record(key, title, name, kind, status):
        content = (FILMS/name).read_bytes()
        info = dict(id=key, title=title, key='film:'+name, category='film',
                    href=prefix+'film/'+name, kind=kind, status=status, bytes=len(content),
                    extension=name.split('.')[-1], sha256=hashlib.sha256(content).hexdigest())
        if kind == 'text': info['content'] = content.decode('utf-8')
        return info
    items = [
        record('feature36','山白 · 青山一盏｜36 秒网页横版','shanbai.mp4','video','九镜头 · 有声品牌概念片'),
        record('portrait20','山白 · 青山一盏｜20 秒抖音竖屏样片','shanbai-vertical.mp4','video','八镜头 · 未投放'),
        record('filmCover','青山一盏 · 竖屏封面','shanbai-cover.jpg','image','独立排版'),
        record('filmStill','青山一盏 · 横版茶器画面','shanbai.jpg','image','成片抽帧'),
        record('filmMethod','青山一盏 · 分镜、取景、声音设计与复用清单','production.md','text','制作与能力记录')]
    items[0]['poster']=items[3]['href']
    items[1]['poster']=items[2]['href']
    data['resources'] = items + [r for r in data['resources'] if r['category']!='film']
    data['meta'].update(updated=META['date']+' · 增补品牌影像',publicationDate=META['date'],
                        sourcePost=META['source'],filmCount=2,filmUpdate=META['date'])
    data['understanding']={k:META[k] for k in ('title','summary','direction','implementation','value','extension')}
    cur = data['curation']
    cur['conclusion']='同一组青花素材已做成横竖两版品牌影像、上新样板与网页模板。真实商品保真、平台传播和商业转化仍待验证。'
    caps=[
        dict(id='film-creative',title='品牌概念片与声音设计',state='checked',label='已验收',
             evidence='36 秒、九个镜头。程序水面、AI 瀑布与茶烟、静帧特写、原创器乐和环境声共同完成从山水到器物的叙事。',
             limit='横版已解码并核对转场与声音。适用范围为这组素材，声音为后期重混。',refs=['feature36','filmMethod']),
        dict(id='film-portrait',title='同素材竖屏改编',state='sample',label='已有样本',
             evidence='为信息流重排八个镜头，重做构图、字版、声音和封面。成片 20 秒，1080×1920，24 fps。',
             limit='仅制作并检查本例。未在抖音投放，缺少真机遮挡、平台转码、留存与咨询数据。',refs=['portrait20','filmCover','filmMethod'])]
    cur['capabilities']=caps+[x for x in cur['capabilities'] if not x['id'].startswith('film-')]
    cur['value'][0].update(title='一组素材，多种交付',fact='横版交代气韵，竖版从瀑布切入，网页承接细节和证据。提案时可直接对照画幅、声音和叙事差异。')
    cur['scenarios'].insert(0,dict(title='茶品牌形象提案与短视频试剪',supported='用 36 秒影片展示整体气质，用 20 秒竖版测试信息流叙事，展示页承接器形与品牌故事。',basis='两支成片、独立竖屏封面、九镜头记录和概念上新页。',boundary='虚构品牌设计样板，尚无真实茶品、投放或转化验证。'))
    panel=(SOURCE/'film.html').read_text(encoding='utf-8').replace('="film/', '="'+prefix+'film/')
    page=page.replace('<section id="overview"',panel+'\n  <section id="overview"',1)
    page=page.replace('<a href="#overview" aria-current="location">','<a href="#film" aria-current="location"><span>序</span>青山一盏</a><a href="#making"><span>映</span>创作手记</a><a href="#portrait"><span>竖</span>竖屏推广</a><a href="#overview">',1)
    page=page.replace('<option value="overview">','<option value="film">开场影片</option><option value="making">创作手记</option><option value="portrait">竖屏推广</option><option value="overview">',1)
    page=page.replace('class="hub-brand" href="#overview"','class="hub-brand" href="#film"').replace('href="#overview">青白造境 · 总览','href="#film">青白造境 · 总览')
    page=page.replace('本页只整理、播放和查阅。<br>不提交生成任务。','山白 · 春日茶席系列<br>品牌概念影像与研究记录')
    page=page.replace('从参考效果、实际验证，到当前可交付的成品。','从三题材试作到横竖两版影片与茶品牌上新页。')
    css+='\n'+(SOURCE/'film.css').read_text(encoding='utf-8').replace("url('film/","url('"+prefix+"film/")
    js=js.replace('const categories = { source:',"const categories = { film: '品牌影像与制作方法', source:")
    js=js.replace('function posterFor(record) {','function posterFor(record) {\n    if (record.poster) return record.poster;')
    js=js.replace('video.muted = true;', "video.muted = record.category !== 'film';")
    js+='\n'+(SOURCE/'film.js').read_text(encoding='utf-8')
    return page,css,js
