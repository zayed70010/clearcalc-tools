from pathlib import Path
import re,json,html
base=Path('../dec23-baseline/dist');new=Path('dist')
pages=list(new.rglob('index.html'));issues=[];changed=[];titles=[];descriptions=[]
for p in pages:
 rel=p.relative_to(new);x=p.read_text();y=(base/rel).read_text()
 def get(pat,s):
  m=re.search(pat,s,re.S);return m.group(1) if m else None
 if get(r'rel="canonical" href="([^"]+)"',x)!=get(r'rel="canonical" href="([^"]+)"',y):issues.append((str(rel),'canonical'))
 if len(re.findall(r'<h1(?:\s[^>]*)?>',x))!=1:issues.append((str(rel),'h1'))
 if re.search(r'<meta name="robots"[^>]*noindex',x):issues.append((str(rel),'robots'))
 titles.append(get(r'<title>(.*?)</title>',x)); descriptions.append(get(r'name="description" content="([^"]+)"',x))
 if 'calculators/' in str(rel):
  crumb=get(r'<nav class="tool-breadcrumb"[^>]*>(.*?)</nav>',x);links=re.findall(r'<a href="([^"]+)"',crumb);assert len(links)==2
  for a in links:assert (new/a.lstrip('/')/'index.html').exists(),a
  data=[json.loads(i) for i in re.findall(r'<script type="application/ld\+json">(.*?)</script>',x,re.S)]
  crumb=[z for d in data for z in d.get('@graph',[]) if z.get('@type')=='BreadcrumbList'][0]
  assert len(crumb['itemListElement'])==3;assert crumb['itemListElement'][1]['item']=='https://clearcalctools.com'+links[1]
 if re.findall(r'data-adsterra-slot="[^"]+" data-frame-document="[^"]+"',x)!=re.findall(r'data-adsterra-slot="[^"]+" data-frame-document="[^"]+"',y):issues.append((str(rel),'ads'))
 if get(r'<main[^>]*>(.*?)</main>',x)!=get(r'<main[^>]*>(.*?)</main>',y):changed.append(str(rel))
print('pages',len(pages),'changed main',len(changed),'unique titles',len(set(titles)),'unique descriptions',len(set(descriptions)),'issues',issues)
print('sitemap same', (new/'sitemap-0.xml').read_bytes()==(base/'sitemap-0.xml').read_bytes())
assert not issues
assert len(set(titles))==len(pages) and len(set(descriptions))==len(pages)
