import pyarrow.parquet as pq, fsspec, json, threading
from concurrent.futures import ThreadPoolExecutor
URL="https://huggingface.co/datasets/openfoodfacts/product-database/resolve/main/food.parquet"
fs=fsspec.filesystem("http")
MD=pq.ParquetFile(fs.open(URL, block_size=2**18)).metadata
print('rowgroups',MD.num_row_groups, MD.num_rows, flush=True)
loc=threading.local()
def pf():
    if not hasattr(loc,'pf'): loc.pf=pq.ParquetFile(fs.open(URL, block_size=2**16), metadata=MD)
    return loc.pf
def scan(i):
    err=None
    for t in range(4):
        try:
            tb=pf().read_row_group(i, columns=['code','countries_tags'])
            codes=tb.column(0).to_pylist(); ct=tb.column(1).to_pylist()
            return i,[k for k in range(len(codes)) if (ct[k] and 'en:chile' in ct[k]) or (codes[k] and codes[k].startswith('780') and len(codes[k])==13)]
        except Exception as e: err=e
    print('fail',i,err,flush=True); return i,None
hits={}
with ThreadPoolExecutor(24) as ex:
    for n,(i,ks) in enumerate(ex.map(scan, range(MD.num_row_groups))):
        if ks: hits[i]=ks
        if n%300==0: print(n, sum(len(v) for v in hits.values()), flush=True)
json.dump(hits, open('/home/claude/data/off/hits.json','w'))
print('done products', sum(len(v) for v in hits.values()))
