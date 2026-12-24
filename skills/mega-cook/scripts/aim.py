"""Resolve a host-observed design map. Coordinates are native pixel edges."""
import json, math, re, sys, unicodedata
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from tools import place

def load(file):
    path=place(file)
    if path.stat().st_size>2_000_000: raise ValueError('oversized input')
    return json.loads(path.read_text(encoding='utf-8-sig'))

def norm(s):
    return ' '.join(re.findall(r'\w+',unicodedata.normalize('NFC',s).casefold()))

def contains(q, phrase):
    return bool(phrase) and f' {phrase} ' in f' {q} '

def gap(a,b):
    for x,y in [(0,1),(1,0)]:
        left,right=sorted((a,b),key=lambda r:r[x])
        lo,hi=max(a[y],b[y]),min(a[y+2],b[y+2])
        if left[x+2]<right[x] and lo<hi:
            box=[left[x+2],lo,right[x],hi]
            return box if x==0 else [lo,box[0],hi,box[2]]

def hit(box,x,y):
    return box and box[0]<=x<box[2] and box[1]<=y<box[3]

def gap_axis_blocked(g,r,x,y):
    return (r[0]<=x<r[2] and r[1]<g[3] and r[3]>g[1]) or (r[1]<=y<r[3] and r[0]<g[2] and r[2]>g[0])

def circle(original,marked,expected=None):
    """Single red outline on a registered, lossless screenshot pair."""
    from PIL import ImageChops
    from tools import image
    if expected:
        import hashlib
        with open(original,'rb') as f:
            if hashlib.sha256(f.read()).hexdigest()!=expected:return None
    a,b=image(original),image(marked)
    if a.size!=b.size:return None
    r,g,blue,_=b.split()
    red=ImageChops.subtract(r,ImageChops.lighter(g,blue)).point(lambda v:255 if v>80 else 0)
    channels=ImageChops.difference(a,b).split()
    delta=channels[0]
    for channel in channels[1:]:delta=ImageChops.lighter(delta,channel)
    changed=delta.point(lambda v:255 if v else 0)
    mask=ImageChops.multiply(red,changed)
    # Lossless pairs only. Reject a second edit even at the same resolution.
    if ImageChops.subtract(changed,mask).getbbox():return None
    bounds=mask.getbbox()
    if not bounds:return None
    l,t,r,b=bounds
    w,h=r-l,b-t
    if min(w,h)<8:return None
    # Require an empty centre and a continuous outline in both projections.
    if mask.crop((l+w//3,t+h//3,r-w//3,b-h//3)).getbbox():return None
    if not all(all(axis) for axis in mask.crop(bounds).getprojection()):return None
    return [(l+r)/2,(t+b)/2]

def neighbor(nodes, candidates, anchor, direction):
    # Nearest facing edge with overlap on the other axis. Never choose a tie.
    axis=int(direction in ('trên','dưới'))
    cross=1-axis
    forward=direction in ('phải','dưới')
    a=nodes[anchor]['box']
    distances=[]
    for i in candidates:
        b=nodes[i]['box']
        if min(a[cross+2],b[cross+2])<=max(a[cross],b[cross]):continue
        distance=b[axis]-a[axis+2] if forward else a[axis]-b[axis+2]
        if distance>=0:distances.append((distance,i))
    distances.sort()
    if not distances or len(distances)>1 and distances[0][0]==distances[1][0]:
        return []
    return [distances[0][1]]

def resolve(d,stage=4):
    q=norm(d['q'])
    scope=d['scope']
    nodes={n['id']:n for n in d['nodes']}
    if not q or len(q)>4096 or not scope.strip() or len(nodes)!=len(d['nodes']) or len(nodes)>512:
        raise ValueError('invalid scope, query or IDs')
    for key,n in nodes.items():
        l,t,r,b=n['box']
        if key=='*' or not key.strip() or not all(map(math.isfinite,n['box'])) or not (0<=l<r and 0<=t<b):
            raise ValueError('invalid node')
    locks=set(d.get('locks',[]))
    if not locks<=nodes.keys():raise ValueError('unknown lock')
    # Control phrases have at most three words. Match arbitrary labels separately.
    words=q.split()
    phrases=set(words)
    for size in (2,3):
        phrases.update(' '.join(words[i:i+size]) for i in range(len(words)-size+1))
    def has(*terms):return not phrases.isdisjoint(terms)
    previous=d.get('previous') or {}
    follow=has('nó','vẫn thế','cái này','chỗ đó','vẫn bị','sát hơn','như cũ','vẫn vậy','vẫn y nguyên','vẫn như thế','cái vừa rồi','vẫn còn','chỗ vừa rồi','cái đó','phần vừa nãy','cái lúc nãy','chưa hết lỗi')
    same=stage>=4 and previous.get('scope')==scope
    if same:
        locks.update(previous.get('locks',[]))
        if not locks<=nodes.keys():raise ValueError('stale lock')
    attrs={
        'tracking':('khoảng cách chữ','giãn chữ'), 'weight':('độ đậm chữ','nét chữ đậm'),
        'depth':('chiều sâu','chiều sâu ảnh'), 'geometry':('bị xuyên','méo hình','hở cạnh'),
        'hierarchy':('phân cấp','điểm nhấn'), 'composition':('bố cục','tổng thể'),
        'gap':('khoảng','sát','thưa','bí','giãn cách'),
        'size':('cỡ','kích thước','to hơn','nhỏ hơn'),
        'sharpness':('mờ','nét','nhòe','nhoè','vỡ hạt'),
        'color':('màu','tông'), 'alignment':('canh','căn','lệch'),
        'type':('font','kiểu chữ','phông chữ'), 'contrast':('tương phản',),
        'lighting':('ánh sáng','độ sáng','quá tối','cháy sáng'), 'shadow':('bóng',),
        'motion':('khựng','giật','chuyển động'), 'material':('chất liệu','vật liệu'),
    }
    attr=next((k for k,v in attrs.items() if has(*v)),None)
    if attr=='gap' and has('theo dõi sát'):
        rest=q.replace('theo dõi sát',' ')
        attr=next((k for k,v in attrs.items() if any(contains(rest,w) for w in v)),None)
    # A button called “Máy khoan” says nothing about whether to wait.
    intent=' '+q+' '
    names={norm(s) for n in nodes.values() for s in [n['name'],*n.get('aliases',[])]}
    for name in sorted(names,key=len,reverse=True):
        if ' ' not in name and q.startswith(name+' '):continue  # “k đổi” still says no on a page with a button K
        if name and contains(q,name):intent=intent.replace(' '+name+' ',' # ')
    change=r'(?:sửa|sua|thu|tăng|tang|giảm|giam|chỉnh|chinh|dịch|dich|đổi|doi|nét lên|net len|kéo|keo|canh|căn lại|can lai|làm rõ|lam ro)\b'
    read_only=has('xem','coi','nhận xét','giữ nguyên','chỉ hỏi',
                  'chi hoi','mới sửa','đã sửa','sửa rồi','sửa xong','sửa mấy lần','vẫn bị')
    read_only=read_only or re.search(r'(?<!\d )\bkg?\b|\b(không|đừng|ko|hông|hong|hem|hok|khong|khỏi|khoi|khoan)\b',intent)
    read_only=read_only or re.search(r'\b(?:dừng|dung|chưa|chua)(?: có| co| tự ý| tu y)? '+change,intent)
    # “Chưa được, sửa lại” asks for it, “chưa được sửa” forbids it: only the comma tells.
    read_only=read_only or any(re.search(r'\b(?:chưa|chua) (?:cần|can|được|duoc|phải|phai|nên|nen|muốn|muon|vội|voi)(?: phải| phai)? '+change,norm(p)) for p in re.split(r'[,.;!?\n]',d['q']))
    request=re.search(r'\b'+change,intent)
    action='edit' if request and not read_only else 'inspect'
    def result(ids,why,region=None):
        if action=='edit' and locks.intersection(ids):
            ids,why=[], 'locked'
        return dict(scope=scope,ids=ids,reason=why,action=action if ids else 'clarify',
                    attribute=attr,region=region,locks=sorted(locks))
    if any(contains(intent,w) for w in ('không phải','đừng đổi','đừng chỉnh','không được')):
        return result([],'check exclusions')
    if words.count('thứ')>1 or has('từ phải','từ dưới'):
        return result([],'ambiguous order')
    if stage>=3 and 'mark' in d and not d['mark']:return result([],'unresolved annotation')
    def labels(phrase):
        matches={}
        for i,n in nodes.items():
            terms=[norm(n['name']),*map(norm,n.get('aliases',[]))]
            found=[w for w in terms if contains(phrase,w)]
            if found:matches[i]=found
        # Prefer a full label over a fragment of that same label.
        if len(matches)>1 and len({nodes[i]['name'] for i in matches})==1:
            exact={i:[w for w in words if w!=norm(nodes[i]['name'])] for i,words in matches.items()}
            full=[w for words in exact.values() for w in words]
            if full:
                return [i for i,words in exact.items() if any(
                    not any(v!=w and contains(v,w) for v in full) for w in words)]
        return list(matches)
    named=labels(q)
    if has('cỡ chữ','kiểu chữ','phông chữ','màu chữ','khoảng cách chữ','độ đậm chữ') and not has('trên','dưới','trái','phải','giữa'):
        named=labels(re.sub(r'\b(cỡ|kiểu|phông|màu|khoảng cách|độ đậm) chữ\b','',q)) or named
    if not named and has('toàn trang','tổng thể','toàn bộ trang') and 'mark' not in d:
        if action=='edit':return result([],'confirm global scope')
        return result(['*'],'whole design')
    if has('hay','hoặc') or (has('bên trái') and has('bên phải')):
        return result([],'alternatives')
    if 'và các' in phrases:
        # A named exemplar plus all same-kind peers strictly below it, even in a grid.
        group=re.fullmatch(r'(.+?) và các (.+?) (?:ở|phía|bên) dưới(?: cũng (?:vậy|v|thế)(?: .*)?)?',q)
        if not group or has('trừ','giống','thứ') or q.count(' và ')!=1 or len(named)!=1:
            return result([],'check group')
        key=named[0]
        n=nodes[key]
        if (norm(n['name'])!=group[2] or labels(group[1])!=[key]
            or not any(contains(group[1],norm(a)) for a in n.get('aliases',[]))
            or 'mark' in d and not hit(n['box'],*d['mark'])):
            return result([],'check group anchor')
        peers=[i for i,x in nodes.items() if norm(x['name'])==group[2] and x['box'][1]>=n['box'][3]]
        if not peers:return result([],'no matching peers')
        return result([key,*peers],'group below')
    if has('giống') and not has('trừ'):
        parts=re.split(r'\bgiống\b',q)
        if len(parts)!=2 or not attr:return result([],'unclear comparison')
        targets,refs=map(labels,parts)
        if len(targets)!=1 or len(refs)!=1 or targets==refs:
            return result([],'check reference')
        if 'mark' in d and not hit(nodes[targets[0]]['box'],*d['mark']):
            return result([],'reference conflict')
        locks.update(refs)
        return dict(result(targets,'reference'),reference=refs[0])
    total=has('tất cả','toàn bộ')
    if has('trừ'):
        parts=re.split(r'\b(?:ngoại )?trừ\b',q)
        if len(parts)!=2 or not total or 'mark' in d:return result([],'check exclusions')
        group=labels(parts[0])
        if len(group)<2 or len({nodes[i]['name'] for i in group})>1:
            return result([],'unclear group')
        keep=resolve(dict(scope=scope,nodes=d['nodes'],q=parts[1]),stage)['ids']
        if not keep or not set(keep)<set(group):return result([],'unknown exception')
        locks.update(keep)
        return result([i for i in group if i not in locks],'except')
    if stage>=2 and not has('khoảng','giãn cách'):
        relation=re.search(r'\b(?:(?:phía|bên|ngay) )?(trên|dưới|trái|phải) (.+)',q)
        if relation and labels(relation[2]) and not re.search(r'\b(canh|căn) $',q[:relation.start()]):
            # The anchor is a reference, never the edit target.
            candidates=labels(q[:relation.start()])
            if not candidates or re.search(r'\b(trên|dưới|trái|phải) ',relation[2]):
                return result([],'ambiguous relation')
            anchor=resolve(dict(scope=scope,nodes=d['nodes'],q=relation[2]),stage)['ids']
            if len(anchor)!=1:return result([],'ambiguous anchor')
            ids=neighbor(nodes,candidates,anchor[0],relation[1])
            if ids and 'mark' in d and not hit(nodes[ids[0]]['box'],*d['mark']):
                return result([],'mark conflicts with relation')
            return result(ids,'relative' if ids else 'missing neighbor')
    if stage>=3 and 'mark' in d:
        x,y=d['mark']
        if named and has('thứ','đầu tiên','cuối cùng','bên trái','bên phải','ở giữa','trên cùng','dưới cùng'):
            # Independent text and point must agree. A point cannot silently override an ordinal.
            text=resolve({k:v for k,v in d.items() if k!='mark'},stage)
            if len(text['ids'])!=1 or not hit(nodes[text['ids'][0]]['box'],x,y):
                return result([],'mark conflicts with words')
            return text
        direct=[i for i in nodes if hit(nodes[i]['box'],x,y)]
        if direct:
            choices=[i for i in direct if not named or i in named]
            return result(choices,'mark') if len(choices)==1 else result([],'conflicting or overlapping')
        # Trace horizontal and vertical rays from the point to facing edges.
        pairs=[]
        for axis,point,across in ((0,x,y),(1,y,x)):
            edges=[(i,n['box'][axis],n['box'][axis+2]) for i,n in nodes.items()
                   if n['box'][1-axis]<=across<n['box'][3-axis]]
            before=max((r for _,_,r in edges if r<=point),default=None)
            after=min((l for _,l,_ in edges if l>point),default=None)
            if before is None or after is None:continue
            left=[i for i,_,r in edges if r==before]
            right=[i for i,l,_ in edges if l==after]
            if len(left)!=1 or len(right)!=1:return result([],'overlapping edges')
            a,b=left[0],right[0]
            g=gap(nodes[a]['box'],nodes[b]['box'])
            if set(named)<={a,b} and not any(gap_axis_blocked(g,n['box'],x,y) for n in nodes.values()):
                pairs.append((a,b,g))
        if len(pairs)==1:
            a,b,g=pairs[0]
            attr='gap'
            return result([a,b],'gap-mark',g)
        return result([],'ambiguous mark')
    if stage>=2 and len(named)==2 and attr=='gap':
        g=gap(*(nodes[i]['box'] for i in named))
        if g:
            x,y=(g[0]+g[2])/2,(g[1]+g[3])/2
            if not any(gap_axis_blocked(g,n['box'],x,y) for i,n in nodes.items() if i not in named):
                return result(named,'gap',g)
        return result([],'no clear gap')
    if len(named)==1:
        n=nodes[named[0]]
        # A named button is not interchangeable with the sole visible button.
        if norm(n['name'])=='nút' and 'nút ' in q and not any(contains(q,norm(a)) for a in n.get('aliases',[])):
            if not has('thứ nhất','đầu tiên','cuối cùng','bên phải','bên trái','nút này','nút đó'):
                return result([],'unknown control label')
        if has('thứ') and not has('thứ nhất','thứ 1'):
            return result([],'ordinal out of range')
        return result(named,'label')
    if stage>=1 and len(named)>1 and len({nodes[i]['name'] for i in named})==1:
        vertical=has('trên cùng','dưới cùng')
        horizontal=has('bên trái','trái nhất','bên phải','phải nhất')
        def one_line(axis):
            return max(nodes[i]['box'][1-axis] for i in named)<min(nodes[i]['box'][3-axis] for i in named)
        axis=int(vertical or not horizontal and not one_line(0))
        if not one_line(axis) or (vertical and horizontal):return result([],'multiple rows')
        named.sort(key=lambda i:nodes[i]['box'][axis])
        boxes=[nodes[i]['box'] for i in named]
        if all(a[axis+2]<=b[axis] for a,b in zip(boxes,boxes[1:])):
            if has('thứ','đầu tiên','cuối cùng'):
                for pos,word in enumerate(['nhất','hai','ba','tư','năm','sáu','bảy','tám','chín','mười'],1):
                    if has('thứ '+word,'thứ '+str(pos)) and pos<=len(named):
                        return result([named[pos-1]],'ordinal')
                if has('đầu tiên','cuối cùng'):return result([named[0 if has('đầu tiên') else -1]],'ordinal')
                return result([],'ordinal out of range')
            count=next((n for n,w in enumerate(['một','hai','ba','bốn','năm'],1) if has(w,str(n))),1)
            if total or has('cả') and count==len(named):
                return result(named,'all')
            if count<=len(named):
                if has('bên trái','trái nhất','trên cùng'):return result(named[:count],'first')
                if has('bên phải','phải nhất','dưới cùng'):return result(named[-count:],'last')
                if has('giữa') and (len(named)-count)%2==0:
                    start=(len(named)-count)//2
                    return result(named[start:start+count],'middle')
    if not named and same and follow and not has('cái khác','cái kia','bên kia','cái khác đi'):
        ids=previous.get('ids',[])
        if isinstance(ids,list) and ids and set(ids)<=nodes.keys():
            attr=attr or previous.get('attribute')
            return result(ids,'follow-up',previous.get('region'))
    return result([],'unresolved')

def verify_gap(before,after,rule):
    """One explicit gap move. All other mapped boxes and labels must be stable."""
    def reject(why):
        return dict(ok=False,reason=why)
    if not before.get('view') or before['view']!=after.get('view'):
        return reject('viewport mismatch')
    if (any(not isinstance(m.get('scope'),str) or not m['scope'].strip() for m in (before,after))
            or before['scope']!=rule['scope'] or before['scope']==after['scope']):
        return reject('stale scope')
    a,b=rule['anchor'],rule['target']
    axis=rule['axis']
    wanted=rule['gap']
    if axis not in ('x','y') or not math.isfinite(wanted) or wanted<0 or a==b or b in before.get('locks',[]):
        return reject('invalid goal or locked target')
    if a.startswith('@') or b.startswith('@'):
        return reject('use stable IDs')
    maps=[]
    for scene in [before,after]:
        rows={n['id']:n for n in scene['nodes']}
        if len(rows)!=len(scene['nodes']) or not {a,b}<=rows.keys():
            return reject('missing or ambiguous target')
        maps.append(rows)
    old,new=maps
    if old.keys()!=new.keys() or any(old[k]!=new[k] for k in old if k!=b):
        return reject('unrelated layout change')
    j=int(axis=='y')
    prev,curr=old[b]['box'],new[b]['box']
    delta=curr[j]-prev[j]
    if not delta or any(curr[k]-prev[k]!=(delta if k%2==j else 0) for k in range(4)):
        return reject('not a pure move')
    if dict(old[b],box=curr)!=new[b]:return reject('target label changed')
    fixed=old[a]['box']
    lo,hi=1-j,3-j
    if max(fixed[lo],prev[lo])>=min(fixed[hi],prev[hi]):return reject('no shared span')
    if prev[j]>=fixed[j+2]:
        start,end=prev[j]-fixed[j+2],curr[j]-fixed[j+2]
    elif prev[j+2]<=fixed[j]:
        start,end=fixed[j]-prev[j+2],fixed[j]-curr[j+2]
    else:return reject('ambiguous initial order')
    return dict(ok=end>=0 and abs(end-wanted)<=0.5 and abs(start-wanted)>0.5,
                before=start,after=end,expected=wanted)

def with_lessons(scene,records):
    """Explicit, scoped vocabulary only. Never carry old IDs, positions or actions."""
    scope=('owner','project','revision')
    if not all(isinstance(scene.get(k),str) and scene[k].strip() for k in scope):
        raise ValueError('missing lesson scope')
    nodes=scene['nodes']
    existing={norm(v) for n in nodes for v in [n['name'],*n.get('aliases',[])]}
    hints={}
    for card in records:
        if not isinstance(card,dict) or any(card.get(k)!=scene[k] for k in scope):continue
        if not all(isinstance(card.get(k),str) and 0<len(card[k].strip())<=128 for k in ('term','kind','source')):continue
        term=norm(card['term'])
        if term in existing or not term:continue
        if card.get('approved') is not True or card.get('superseded') or card.get('revoked'):
            if card.get('revoked'):hints.setdefault(term,set()).add(None)
            continue
        hints.setdefault(term,set()).add(norm(card['kind']))
    def enrich(n):
        extra=[term for term,kinds in hints.items() if kinds=={norm(n['name'])}]
        return dict(n,aliases=[*n.get('aliases',[]),*extra]) if extra else n
    return dict(scene,nodes=[enrich(n) for n in nodes])

def batch(scene,requests):
    if not isinstance(requests,list) or not 1<=len(requests)<=512:raise ValueError('1..512 requests')
    scene={k:v for k,v in scene.items() if k not in ('q','mark','previous')}
    for r in requests:
        if not isinstance(r,dict) or 'q' not in r or set(r)-{'q','mark','previous','locks'}:
            raise ValueError('invalid request')
        yield resolve({**scene,**r,'locks':scene.get('locks',[])+r.get('locks',[])})

if __name__=='__main__':
    import argparse
    parser=argparse.ArgumentParser()
    parser.add_argument('map')
    mode=parser.add_mutually_exclusive_group()
    mode.add_argument('--query')
    mode.add_argument('--batch',metavar='REQUESTS')
    mode.add_argument('--verify-gap',nargs=2,metavar=('AFTER','RULE'))
    parser.add_argument('--lessons',help='explicit scoped vocabulary JSON')
    parser.add_argument('--previous',help='confirmed aim result JSON')
    parser.add_argument('--mark',nargs=2,type=float)
    parser.add_argument('--lock',action='append',default=[])
    parser.add_argument('--circle',nargs=2,metavar=('ORIGINAL','MARKED'))
    args=parser.parse_args()
    data=load(args.map)
    if args.lessons:
        if args.verify_gap:parser.error('do not modify evidence maps')
        data=with_lessons(data,load(args.lessons))
    if args.batch or args.verify_gap:
        if args.previous or args.mark or args.circle or args.lock:parser.error('provide flags inside the input')
        if args.verify_gap:
            r=verify_gap(data,*map(load,args.verify_gap))
            print(json.dumps(r))
            sys.exit(0 if r['ok'] else 1)
        print(json.dumps(list(batch(data,load(args.batch))),separators=(',',':')))
        sys.exit(0)
    if args.query is not None:data['q']=args.query
    if 'q' not in data:parser.error('provide --query or q')
    if args.previous:data['previous']=load(args.previous)
    if args.lock:data['locks']=data.get('locks',[])+args.lock
    if sum(('mark' in data,bool(args.circle),bool(args.mark)))>1:parser.error('choose one mark source')
    if args.mark:data['mark']=args.mark
    if args.circle:data['mark']=circle(*map(place,args.circle),expected=data.get('imageHash'))
    print(json.dumps(resolve(data),separators=(',',':')))


