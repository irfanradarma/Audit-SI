"""Build the local, standalone Domain 1-3 assignment draft from the supplied manual."""
from pathlib import Path
import json,re,hashlib,base64
import fitz

ROOT=Path(__file__).resolve().parents[2]
source=ROOT/'Externals/CISA Review Manual 27th Edition-2019.pdf'
doc=fitz.open(source)
toc='\n'.join(doc[i].get_text() for i in range(9,31))
major={x[1].split(' ',1)[0]:(x[1].split(' ',1)[1],x[2]) for x in doc.get_toc() if re.match(r'^[123]\.\d+\s',x[1])}
titles={1:'Information System Auditing Process',2:'Governance and Management of IT',3:'Information Systems Acquisition, Development and Implementation'}
parts={1:[('A · Planning',range(1,6)),('B · Execution',range(6,12))],2:[('A · IT Governance',range(1,9)),('B · IT Management',range(9,13))],3:[('A · Acquisition and Development',range(1,5)),('B · Implementation',range(5,9))]}
children={}
for line in toc.splitlines():
    m=re.match(r'^([123]\.\d+\.\d+)\s+(.+)',line.strip())
    if m:
        title=m[2].replace('\ufffd',"'")
        if m[1]=='1.1.4':title='ITAF'
        if m[1]=='3.7.4':title='System Change Procedures and the Program Migration Process'
        children.setdefault(m[1].rsplit('.',1)[0],[]).append({'id':m[1],'title':title})
domains=[]
for n,title in titles.items():
    chapters=[]
    for part,nums in parts[n]:
        for num in nums:
            id=f'{n}.{num}';label,page=major[id]
            leaves=children.get(id,[{'id':id,'title':label}])
            for leaf in leaves:leaf['page']=page
            chapters.append({'id':id,'title':label,'part':part,'page':page,'sections':leaves})
    domains.append({'id':n,'title':title,'chapters':chapters})
data={'edition':'CISA Review Manual 27th Edition (2019)','sourceSha256':hashlib.sha256(source.read_bytes()).hexdigest(),'due':'2026-12-25T16:59:59+00:00','limit':1000,'domains':domains}
(ROOT/'tmp/cisa-resume').mkdir(parents=True,exist_ok=True)
(ROOT/'tmp/cisa-resume/outline.json').write_text(json.dumps(data,ensure_ascii=False),encoding='utf-8')
template=(ROOT/'scripts/generators/cisa-resume-prototype.template.html').read_text(encoding='utf-8')
output=ROOT/'docs/cisa-domain-1-3-resume-prototype.html'
template=template.replace('/*__OUTLINE__*/',json.dumps(data,ensure_ascii=False).replace('</','<\\/'))
xlsx=ROOT/'docs/template-resume-cisa-domain-1-3.xlsx'
template=template.replace('/*__EXCEL_TEMPLATE__*/',json.dumps(base64.b64encode(xlsx.read_bytes()).decode()))
template=template.replace('/*__XLSX_LIBRARY__*/',(ROOT/'vendor/xlsx.full.min.js').read_text(encoding='utf-8').replace('</script','<\\/script'))
template=template.replace('/*__EXTRAS__*/',(ROOT/'scripts/generators/cisa-resume-extras.js').read_text(encoding='utf-8') if (ROOT/'scripts/generators/cisa-resume-extras.js').exists() else '')
output.write_text(template,encoding='utf-8')
live=template.replace("const KEY='audit-si-cisa-resume-d1-d3-prototype-v1'","const KEY='audit-si-cisa-resume-live-'+new URLSearchParams(location.search).get('assignment')+'-'+new URLSearchParams(location.search).get('student')")
live=live.replace('\nboot();','\n'+(ROOT/'scripts/generators/cisa-resume-live.js').read_text(encoding='utf-8'))
(ROOT/'docs/cisa-domain-1-3-resume.html').write_text(live,encoding='utf-8')
print(json.dumps({'output':str(output),'domains':[{ 'domain':d['id'],'chapters':len(d['chapters']),'editableSections':sum(len(c['sections']) for c in d['chapters'])} for d in domains]}))
