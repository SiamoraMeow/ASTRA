from pathlib import Path
import struct,resvg_py
base=Path(__file__).resolve().parent
a=(base.parent/'ui/mark.svg').read_text().split('>')[1].split('<path')[1]
svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" rx="30" fill="#030406"/><g transform="translate(14 14)"><path'+a+'></g></svg>'
(base/'icon.svg').write_text(svg)
sizes=[16,20,24,32,40,48,64,128,256]
head=struct.pack('<HHH',0,1,len(sizes))
data=b''
for n in sizes:
    pic=resvg_py.svg_to_bytes(svg_string=svg,width=n,height=n)
    (base/f'icon{n}.png').write_bytes(pic)
    head+=struct.pack('<BBBBHHII',n%256,n%256,0,0,1,32,len(pic),6+16*len(sizes)+len(data))
    data+=pic
(base/'Astra.ico').write_bytes(head+data)
