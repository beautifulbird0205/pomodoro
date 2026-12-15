# Usage: python3 -I tools/ink_weight.py reference/2026-12-15.png /tmp/datecard-compare/new_2026-12-15.png
# Prints stroke-ink coverage difference per element (new vs reference); keep each within about ±2%.
import sys
from PIL import Image
R={'quote':((300,240,1080,300),(0xE3,0xE1,0xDD)),'year':((310,565,470,625),(0xC9,0x8A,0x3A)),'DEC':((770,580,1060,625),(0x5C,0x62,0x73)),
   'labels':((100,1240,1280,1285),(0x5C,0x62,0x73)),'hyear':((90,1560,200,1870),(0xF0,0xB4,0x29)),'values':((100,1305,1280,1365),(0xF4,0xF2,0xEC)),'htext':((270,1560,1280,1870),(0xDD,0xDC,0xD7))}
def ink(p):
    im=Image.open(p).convert('RGB'); out={}
    for k,(box,c) in R.items():
        px=im.crop(box).load(); w,h=box[2]-box[0],box[3]-box[1]; bg=px[0,0]; s=0
        for y in range(h):
            for x in range(w):
                q=px[x,y]; d=sum(abs(q[i]-bg[i]) for i in range(3)); full=sum(abs(c[i]-bg[i]) for i in range(3))
                s+=min(1,d/full)
        out[k]=s
    return out
a=ink(sys.argv[1]); b=ink(sys.argv[2])
print(' '.join('%s %+.1f%%'%(k,100*(b[k]/a[k]-1)) for k in a))
