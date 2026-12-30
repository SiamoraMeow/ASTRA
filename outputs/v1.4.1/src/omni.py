import io,struct,zipfile
def read_jar(path):
    raw=path.read_bytes()
    if raw[4:8]==b'PK\x01\x02':
        size=struct.unpack('<I',raw[-10:-6])[0]
        raw=raw[:-22]+raw[4:4+size]+raw[-22:-6]+struct.pack('<I',len(raw)-22)+raw[-2:]
    return zipfile.ZipFile(io.BytesIO(raw))
if __name__=='__main__':
    from pathlib import Path
    for jar in ('browser/omni.ja','omni.ja'):
        z=read_jar(Path('work/clean/core')/jar)
        z.extractall(Path('work/inspect')/jar.split('/')[0])

