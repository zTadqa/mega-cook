"""Local helpers. Run with --help. Originals are read-only."""
import argparse, collections, hashlib, os, re, subprocess, sys
import csv, fnmatch, math, stat
from functools import lru_cache
from pathlib import Path

def place(name):
    """The file or folder they mean, however its letters were typed: Windows keeps one accent written in two ways as two names."""
    if name.isascii() or os.path.exists(name): return Path(name)
    ask='console.log(require(process.argv[1]).room(process.argv[2]))'
    found=subprocess.run(['node','-e',ask,str(Path(__file__).with_name('keep.cjs')),name],capture_output=True,encoding='utf-8').stdout.strip()
    return Path(found or name)

def grid(out, paths):
    from PIL import Image, ImageDraw, ImageOps
    if out.exists() or out.suffix.lower()!='.png':
        raise ValueError('Choose a new PNG path')
    cols=min(4,len(paths))
    sheet=Image.new('RGB',(cols*400,((len(paths)+cols-1)//cols)*270),'#222222')
    for i,p in enumerate(paths):
        with Image.open(p) as img:
            im=ImageOps.exif_transpose(img).convert('RGBA')
            im.thumbnail((396,244))
            x,y=i%cols*400,i//cols*270
            sheet.paste(im,(x,y),im)
            ImageDraw.Draw(sheet).text((x,y+245),str(i+1)+'  '+p.name.encode('ascii','replace').decode()[:47],fill='white')
    with out.open('xb') as f:
        sheet.save(f,format='PNG')

def cover(a):
    # A cover the way it is met: on the shelf, in a shop's list, in the hand. 96 dots per inch is true size on an ordinary screen.
    from PIL import Image, ImageDraw
    w, h = a.mm
    if a.spine_mm is not None and not a.spine:
        raise ValueError('--spine-mm cần --spine kèm ảnh gáy')
    if not (20 <= w <= 1000 and 20 <= h <= 1000):
        raise ValueError('--mm takes width and height of the front after trimming, in millimetres')
    px, say = (lambda mm: round(mm/25.4*96)), []
    front = image(a.front)
    def fit(name, im, wide):
        dpi = im.height/(h/25.4)
        if abs(im.width/im.height-wide/h) > .01*wide/h+.002:
            say.append('%s: %s is %.1f x %.0f mm in shape, expected %.1f' % (name, dimensions(im), im.width/im.height*h, h, wide))
        if dpi < 295:
            say.append('%s prints at %d dots per inch, 300 are needed' % (name, dpi))
        return im.resize((max(1,px(im.width/im.height*h)), px(h)), Image.Resampling.LANCZOS)
    parts = []
    if a.back:
        parts.append(('back', fit('back', image(a.back), w)))
    if a.spine:
        spine = image(a.spine)
        thick = spine.width/spine.height*h
        parts.append(('spine', fit('spine', spine, thick)))
        if a.spine_mm is None:
            print('Gáy %.1f mm, chưa đối chiếu với nhà in.' % thick)
        elif not (0 < a.spine_mm < math.inf):
            raise ValueError('--spine-mm cần số dương')
        elif abs(thick-a.spine_mm) > .3+1e-9:
            say.append('Gáy %.1f mm, nhà in cần %g mm.' % (thick,a.spine_mm))
        else:
            print('Gáy %.1f mm.' % thick)
        if thick < 6:
            say.append('spine %.1f mm: too thin for words, leave it plain' % thick)
    parts.append(('front', fit('front', front, w)))
    small = []
    for tall in (240, 120, 64):
        im = front.convert('RGBA')
        im.thumbnail((tall*2, tall), Image.Resampling.LANCZOS)
        small.append(('%d px' % tall, im))
    small.append(('no colour', small[0][1].convert('LA').convert('RGBA')))
    if a.spine:
        small.append(('on the shelf', parts[-2][1].resize((max(1,parts[-2][1].width//3), px(h)//3), Image.Resampling.LANCZOS)))
    top = px(h)+34
    width = max(sum(im.width for _,im in parts), sum(im.width+24 for _,im in small))+32
    sheet = Image.new('RGB', (width, top+290), '#dcdcdc')
    draw, x = ImageDraw.Draw(sheet), 16
    for name, im in parts:
        sheet.paste(im, (x,24), im)
        draw.text((x,8), name, fill='black')
        safe = px(3)
        if im.width > 4*safe:
            draw.rectangle((x+safe,24+safe,x+im.width-safe-1,24+im.height-safe-1), outline='#00c8ff')
        x += im.width
    x = 16
    for name, im in small:
        sheet.paste(im, (x,top+24), im)
        draw.text((x,top+8), name, fill='black')
        x += im.width+24
    save_png(a.out, sheet)
    print('Ảnh xem trước trên màn hình, không phải bản in.', a.out, dimensions(sheet))
    print('\n'.join(say) or ('sizes fit (chưa tính gáy)' if a.spine and a.spine_mm is None else 'sizes fit'))
    print('Judge it cold: title readable at 64 px and without colour, nothing that matters outside the blue line (3 mm, the knife wanders),'
          ' light and drawing run on over the edges between back, spine and front, words on the spine read from top to bottom.')
    return int(bool(say))

def image(path):
    from PIL import Image, ImageOps
    with Image.open(path) as src:
        return ImageOps.exif_transpose(src).convert('RGBA')

def save_png(out, im):
    with out.open('xb') as stream:
        im.save(stream, format='PNG')

def dimensions(im):
    return '%dx%d' % im.size

def region(coords, dpr, im):
    x, y, w, h = coords
    if not all(math.isfinite(v) for v in (*coords, dpr)) or min(x,y)<0 or min(w,h,dpr)<=0:
        raise ValueError('Invalid region or DPR')
    # Map both edges so adjacent CSS regions share the same image edge.
    if (x+w)*dpr > im.width or (y+h)*dpr > im.height:
        raise ValueError('Outside image')
    left, top, right, bottom = (math.floor(v*dpr+.5) for v in (x,y,x+w,y+h))
    if not (left < right <= im.width and top < bottom <= im.height):
        raise ValueError('Empty region or outside image')
    return left, top, right, bottom

def bbox(box):
    if not box:
        return 'none'
    l,t,r,b = box
    return '%d,%d,%d,%d' % (l,t,r-l,b-t)

def diff(a):
    from PIL import ImageChops, ImageDraw, ImageEnhance
    before, after = image(a.a), image(a.b)
    if before.size != after.size:
        print('size-mismatch', dimensions(before), dimensions(after))
        return 2
    if not 0 <= a.tol <= 255 or not math.isfinite(a.dpr) or a.dpr <= 0:
        raise ValueError('Expected tolerance 0..255 and positive DPR')
    boxes = [region(tuple(map(float,box.split(','))),a.dpr,after) for box in a.allow]
    def differences(a_img,b_img):
        channels = ImageChops.difference(a_img,b_img).split()
        delta = channels[0]
        for channel in channels[1:]:
            delta = ImageChops.lighter(delta,channel)
        return delta.point(lambda v: 255 if v > a.tol else 0)
    mask = differences(before,after)
    required = [region(tuple(map(float,b.split(','))),a.dpr,after) for b in a.require]
    missing = [b for b in required if not mask.crop(b).getbbox()]
    if missing:
        print('unchanged required regions',missing)
    wrong = []
    if a.expect:
        if not required:raise ValueError('--expect needs at least one --require region')
        expected=image(a.expect)
        if expected.size!=after.size:raise ValueError('reference size mismatch')
        wrong=[b for b in required if differences(after.crop(b),expected.crop(b)).getbbox()]
        if wrong:print('target mismatch',wrong)
    changed = mask.histogram()[255]
    bounds = bbox(mask.getbbox())
    result = ImageEnhance.Brightness(after.convert('RGB')).enhance(.4)
    draw = ImageDraw.Draw(result)
    for l,t,r,b in boxes:
        draw.rectangle((l,t,r-1,b-1),outline='#00ffff')
    result.paste('red',(0,0,*after.size),mask)
    for box in boxes:
        mask.paste(0,box)
    outside = mask.histogram()[255]
    save_png(a.out,result)
    print('changed',changed,'pct','%.6f' % (100*changed/(after.width*after.height)),'bbox',bounds)
    print('outside',outside,'bbox',bbox(mask.getbbox()))
    return int(bool(outside or missing or wrong))

def globs(patterns):
    parts = []
    for pattern in patterns:
        pattern = pattern.replace('\\','/').removeprefix('./')
        if not pattern or pattern.startswith('/') or ':' in pattern or '..' in pattern.split('/'):
            raise ValueError('Expected relative glob')
        parts.append(pattern.split('/'))
    def matches_path(name):
        path = name.split('/')
        def match(pattern):
            @lru_cache(None)
            def visit(i,j):
                if j == len(pattern):
                    return i == len(path)
                if pattern[j] == '**':
                    return visit(i,j+1) or (i<len(path) and visit(i+1,j))
                return i<len(path) and fnmatch.fnmatchcase(path[i],pattern[j]) and visit(i+1,j+1)
            return visit(0,0)
        return any(match(pattern) for pattern in parts)
    return matches_path

def scope(a):
    ignored = globs(a.ignore)
    snap = a.tsv.absolute()
    files = {}
    def scan(folder):
        for p in folder.iterdir():
            name = p.relative_to(a.root).as_posix()
            if p.name == '.git' or p.absolute() == snap or ignored(name):
                continue
            st = p.lstat()
            if stat.S_ISLNK(st.st_mode) or getattr(p,'is_junction',lambda:False)():
                digest = hashlib.sha256(os.fsencode(os.readlink(p)))
            elif stat.S_ISDIR(st.st_mode):
                scan(p)
                continue
            elif stat.S_ISREG(st.st_mode):
                with p.open('rb') as f:
                    digest = hashlib.file_digest(f,'sha256')
            else:
                raise ValueError('Unsupported file: '+name)
            files[name] = (st.st_size,digest.hexdigest())
    if not stat.S_ISDIR(a.root.lstat().st_mode) or getattr(a.root,'is_junction',lambda:False)():
        raise ValueError('Expected a directory, not a link')
    scan(a.root)
    if a.mode == 'snap':
        with snap.open('x',encoding='utf-8',newline='') as f:
            csv.writer(f,delimiter='\t',lineterminator='\n').writerows(
                (name,*files[name]) for name in sorted(files))
        return 0
    allowed = globs(a.allow)
    old = {}
    with snap.open(encoding='utf-8',newline='') as f:
        for name,size,digest in csv.reader(f,delimiter='\t'):
            if not size.isdecimal() or not re.fullmatch('[0-9a-f]{64}',digest) or name in old:
                raise ValueError('Invalid snapshot')
            parts = name.split('/')
            if '.git' not in parts and not any(ignored('/'.join(parts[:i])) for i in range(1,len(parts)+1)):
                old[name] = (int(size),digest)
    count = errors = 0
    for name in sorted(old.keys() | files.keys()):
        if files.get(name) == old.get(name):
            continue
        if allowed(name):
            count += 1
        else:
            print('added' if name not in old else 'deleted' if name not in files else 'modified',name)
            errors += 1
    print('inscope',count)
    return int(bool(errors))

def run(a):
    code = a.path.with_suffix('.exit')
    if not a.command or sys.argv[3:4] != ['--'] or a.path == code or os.path.lexists(code):
        raise ValueError('Expected run LOG -- CMD ARGS... and a new .exit file')
    with a.path.open('xb') as output, code.open('x',encoding='ascii') as status:
        a.exitcode = subprocess.run(a.command,stdout=output,stderr=subprocess.STDOUT,shell=False).returncode
        print(a.exitcode,file=status)

def main():
    ap=argparse.ArgumentParser()
    sub=ap.add_subparsers(dest='action',required=True)
    p=sub.add_parser('grid',help='make a numbered PNG contact sheet')
    p.add_argument('out',type=place)
    p.add_argument('images',type=place,nargs='+')
    p=sub.add_parser('log',help='summarize a log and return its exit code')
    p.add_argument('path',type=place)
    p.add_argument('exitcode',type=int)
    p=sub.add_parser('run',help='run LOG -- CMD ARGS... and record LOG and its .exit')
    p.add_argument('path',type=place)
    p.add_argument('command',nargs=argparse.REMAINDER)
    p=sub.add_parser('scope',help='snap or check a directory against a TSV manifest')
    modes=p.add_subparsers(dest='mode',required=True)
    for mode,help_text in [('snap','record file sizes and hashes'),('check','list changes outside allowed globs')]:
        p=modes.add_parser(mode,help=help_text)
        p.add_argument('root',type=place)
        p.add_argument('tsv',type=place)
        p.add_argument('--ignore',action='append',default=[])
        if mode=='check':
            p.add_argument('--allow',action='extend',nargs='+',required=True)
    p=sub.add_parser('cover',help='front, spine and back at true size, on the shelf, as a thumbnail and without colour')
    p.add_argument('out',type=place)
    p.add_argument('front',type=place)
    p.add_argument('--mm',type=float,nargs=2,required=True,metavar=('W','H'))
    p.add_argument('--spine',type=place)
    p.add_argument('--spine-mm',type=float)
    p.add_argument('--back',type=place)
    for action,help_text in [('thumb','downscale to a long edge'),('crop','extract a 1:1 region'),('diff','highlight changes outside allowed regions')]:
        p=sub.add_parser(action,help=help_text)
        p.add_argument('out',type=place)
        if action=='diff':
            p.add_argument('a',type=place)
            p.add_argument('b',type=place)
            p.add_argument('--allow',action='append',default=[],metavar='X,Y,W,H')
            p.add_argument('--expect',type=place,help='aligned reference for required regions')
            p.add_argument('--require',action='append',default=[],metavar='X,Y,W,H')
            p.add_argument('--tol',type=int,default=8)
        else:
            p.add_argument('img',type=place)
        if action=='thumb':
            p.add_argument('--long',type=int,default=1024)
        else:
            p.add_argument('--dpr',type=float,default=1)
        if action=='crop':
            for coord in 'xywh':
                p.add_argument(coord,type=float)
    a=ap.parse_args()
    if a.action=='thumb':
        if a.long<1:
            ap.error('Expected a positive long edge')
        im=image(a.img)
        original=dimensions(im)
        im.thumbnail((a.long,a.long))
        save_png(a.out,im)
        print('thumb',a.out,dimensions(im),'from',original)
    elif a.action=='crop':
        im=image(a.img)
        box=region((a.x,a.y,a.w,a.h),a.dpr,im)
        save_png(a.out,im.crop(box))
        print('crop',a.out,bbox(box))
    elif a.action=='cover':
        return cover(a)
    elif a.action=='diff':
        return diff(a)
    elif a.action=='scope':
        return scope(a)
    elif a.action=='grid':
        grid(a.out,a.images)
    else:
        if a.action=='run':
            run(a)
        hits=collections.Counter()
        with a.path.open(encoding='utf8',errors='replace') as f:
            for line in f:
                if re.search(r'error|fail|exception|warn|assert|lỗi|timeout',line,re.I):
                    hits[line.strip()]+=1
        print('exit',a.exitcode,'groups',len(hits),'lines',sum(hits.values()))
        for msg in list(hits)[:12]:
            print(hits[msg],msg[:240])
        sys.exit(a.exitcode)

if __name__=='__main__':
    try:
        sys.exit(main())
    except (OSError,ValueError,OverflowError,csv.Error,ImportError) as error:
        print(error,file=sys.stderr)
        sys.exit(2)
