import hashlib, json, os, re, subprocess, pathlib, sys, random, time
import numpy as np
import onnxruntime as ort
from urllib.request import urlretrieve
BASE = 'https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/'
VOCAB = 'https://huggingface.co/hexgrad/Kokoro-82M/resolve/main/config.json'
root=pathlib.Path('audio'); root.mkdir(exist_ok=True)
model=pathlib.Path('/tmp/pd-kokoro'); model.mkdir(exist_ok=True)
def get(url,name):
    f=model/name
    if not f.exists():
        subprocess.run(['curl','-fL','--retry','3','--connect-timeout','20','--max-time','300',url,'-o',str(f)],check=True)
    return f
vocab=json.loads(get(VOCAB,'config.json').read_text())['vocab']
so=ort.SessionOptions(); so.intra_op_num_threads=2; so.inter_op_num_threads=1
session=ort.InferenceSession(str(get(BASE+'onnx/model_quantized.onnx','model_quantized.onnx')),sess_options=so,providers=['CPUExecutionProvider'])
full_session=None
weights={g:np.fromfile(get(BASE+'voices/'+v+'.bin',v+'.bin'),dtype=np.float32).reshape(-1,256) for g,v in [('male','im_nicola'),('female','if_sara')]}
def chunks(text):
    text=re.sub(r'\s+',' ',text).strip()
    while len(text)>150:
        i=text.rfind(' ',0,151)
        if i<1:i=150
        yield text[:i];text=text[i:].strip()
    if text:yield text
def phones(text,lang):
    out=[]
    for p in re.split(r'([;:,.!?…—“”"()])',text):
        if not p.strip() or re.fullmatch(r'[;:,.!?…—“”"()]',p):out.append(p);continue
        ph=subprocess.run(['espeak-ng','-q','--ipa=1','-v','it' if lang=='it' else 'en-gb','--stdin'],input=p.strip(),text=True,capture_output=True,check=True).stdout.strip().replace('\n',' ').replace('_','').replace('\u200d','').replace('ʲ','j')
        if lang!='it':ph=ph.replace('r','ɹ').replace('x','k').replace('ɬ','l')
        out.append((' ' if p[:1].isspace() else '')+ph+(' ' if p[-1:].isspace() else ''))
    return re.sub(r'\s+',' ',''.join(out)).strip()
def render(text,lang,gender):
    global full_session
    def make(chunk):
        global full_session
        p=phones(chunk,lang);tokens=[vocab[c] for c in p if c in vocab]
        if not tokens or len(tokens)>509:raise ValueError('bad tokens '+str(len(tokens)))
        inputs={'input_ids':np.array([[0,*tokens,0]],dtype=np.int64),'style':weights[gender][len(tokens)].reshape(1,256),'speed':np.ones(1,dtype=np.float32)}
        def valid(pcm):return len(pcm)>=2400 and np.isfinite(pcm).all() and np.max(np.abs(pcm))>.005
        def run(m):return m.run(None,inputs)[0].reshape(-1).astype(np.float32)
        pcm=run(session)
        if valid(pcm):return pcm
        if full_session is None:
            full_session=ort.InferenceSession(str(get(BASE+'onnx/model.onnx','model.onnx')),sess_options=so,providers=['CPUExecutionProvider'])
        pcm=run(full_session)
        if valid(pcm):return pcm
        # A rare bad token sequence should not stop the rest of the batch.
        if len(chunk)>28:
            i=chunk.rfind(' ',0,len(chunk)//2+2)
            if i>5:return np.concatenate([make(chunk[:i]),np.zeros(1500,dtype=np.float32),make(chunk[i:].strip())])
        raise ValueError('invalid PCM')
    clips=[]
    for chunk in chunks(text):clips += [make(chunk),np.zeros(1920,dtype=np.float32)]
    return np.concatenate(clips[:-1])
def key(lang,gender,text):
    return hashlib.sha256(json.dumps([lang,gender,text],ensure_ascii=False,separators=(',',':')).encode()).hexdigest()

REPO='https://raw.githubusercontent.com/samaiyowieren-design/prodrive-mj-academy-website/main/'
def read_public(path):
    name=path.replace('/','_')
    return get(REPO+path,name).read_text(encoding='utf-8')
def bundle(c):
    content=read_public('studia/bank-'+c+'.js').strip()
    if not content.startswith('const BUNDLE='):raise ValueError('Unexpected bank '+c)
    data=json.loads(content[len('const BUNDLE='):].rstrip(';'))
    return data['bank'][c]
def patch(c):
    first=read_public('studia/vf/app-bank-'+c.lower()+'-part1.js').strip()
    p=json.loads(first.split('=',1)[1].rstrip(';'))
    changes=p['changes']
    for i in range(2,7 if c=='C' else 5):
        s=read_public('studia/vf/app-bank-'+c.lower()+'-part'+str(i)+'.js').strip()
        arr=s[s.index('...[')+3:s.rindex('])')+1]
        changes.extend(json.loads(arr))
    return [x['record'] for x in changes if x.get('mode')=='record']
def records():
    # The first ten real study questions and test samples are generated first.
    seed=json.loads(pathlib.Path('inputs.json').read_text())
    for item in seed:
        if item['lang']=='it':yield item['lang'],item['text']
    for item in seed:
        if item['lang']!='it':yield item['lang'],item['text']
    all_rows=[]
    for c in ['C','D','Q','M','P','QM','QP']:
        rows=[q for group in bundle(c) for q in group]
        # Include both current reconciled and original question texts for all active routes.
        if c in ['C','D']:rows+=patch(c)
        all_rows.append((c,rows))
    langs=['it','en','pcm']
    for field in ['q','e']:
        for i,lang in enumerate(langs):
            for c,rows in all_rows:
                for q in rows:
                    vals=q.get(field) or []
                    if i<len(vals) and isinstance(vals[i],str) and vals[i].strip():yield lang,vals[i]
    for item in seed:yield item['lang'],item['text']
    for i,text in enumerate(['Il regolamento prevede disposizioni relative ai tempi di guida e di riposo.','Welcome to Prodrive Academy. Today we will study the rules about driving time and rest periods.','Welcome to Prodrive Academy. Today we go learn about driving time and rest periods.']):yield langs[i],text
shard=os.environ['SHARD'].lower()
todo={}
for lang,text in records():
    text=text.strip()
    if not text or len(text)>9000:continue
    for gender in ['male','female']:
        k=key(lang,gender,text)
        if k[0]==shard:todo.setdefault(k,(lang,gender,text))
print('Shard',shard,'unique clips',len(todo),flush=True)
saved=[]
def publish():
    if not saved:return
    subprocess.run(['git','add','--',*saved],check=True)
    if subprocess.run(['git','diff','--cached','--quiet']).returncode:
        subprocess.run(['git','commit','-m',f'Natural AI recordings shard {shard}: {len(saved)} clips'],check=True)
        for attempt in range(15):
            pull=subprocess.run(['git','pull','--rebase','origin','natural-ai-audio-v23'])
            if pull.returncode:raise RuntimeError('Could not rebase cache checkpoint')
            push=subprocess.run(['git','push','origin','HEAD:natural-ai-audio-v23'])
            if push.returncode==0:break
            time.sleep(random.uniform(2,12))
        else:raise RuntimeError('Cache push retry limit')
    saved.clear()
start=time.monotonic();done=0;bad=0
for k,(lang,gender,text) in todo.items():
    path=root/(k+'.mp3')
    if path.exists() and path.stat().st_size>1000:continue
    try:
        pcm=render(text,lang,gender)
        temp=path.with_suffix('.tmp.mp3')
        subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','f32le','-ar','24000','-ac','1','-i','-','-codec:a','libmp3lame','-b:a','24k',str(temp)],input=pcm.tobytes(),check=True)
        if temp.stat().st_size<1000:raise ValueError('too short')
        temp.rename(path);saved.append(str(path));done+=1
        print('READY',shard,done,lang,gender,round(len(pcm)/24000,2),k,flush=True)
    except Exception as e:
        bad+=1;print('SKIP',lang,gender,k,str(e)[:140],flush=True)
    # First five recordings are deployed quickly; later commit batches reduce repository churn.
    if len(saved)>=40 or (done<=5 and saved):publish()
    if time.monotonic()-start>5.3*3600:break
publish()
print('SHARD COMPLETE OR CHECKPOINT',shard,'new',done,'failed',bad,flush=True)
