import hashlib, json, os, re, subprocess, pathlib, sys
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
    clips=[]
    for chunk in chunks(text):
        p=phones(chunk,lang);tokens=[vocab[c] for c in p if c in vocab]
        if not tokens or len(tokens)>509:raise ValueError('bad tokens '+str(len(tokens)))
        pcm=session.run(None,{'input_ids':np.array([[0,*tokens,0]],dtype=np.int64),'style':weights[gender][len(tokens)].reshape(1,256),'speed':np.ones(1,dtype=np.float32)})[0].reshape(-1).astype(np.float32)
        if len(pcm)<2400 or not np.isfinite(pcm).all():raise ValueError('bad PCM')
        clips += [pcm,np.zeros(1920,dtype=np.float32)]
    return np.concatenate(clips[:-1])
def key(lang,gender,text):
    return hashlib.sha256(json.dumps([lang,gender,text],ensure_ascii=False,separators=(',',':')).encode()).hexdigest()
data=json.loads(pathlib.Path('inputs.json').read_text())
for i,d in enumerate(data):
    text=d['text'].strip();lang=d['lang']
    for gender in ['male','female']:
        k=key(lang,gender,text);path=root/(k+'.mp3')
        if path.exists() and path.stat().st_size>1000:continue
        pcm=render(text,lang,gender)
        temp=path.with_suffix('.tmp.mp3')
        subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','f32le','-ar','24000','-ac','1','-i','-','-codec:a','libmp3lame','-b:a','32k',str(temp)],input=pcm.tobytes(),check=True)
        if temp.stat().st_size<1000:raise ValueError('too short')
        temp.rename(path)
        print(i,gender,lang,len(pcm)/24000,path,flush=True)
    keys=sorted(p.stem for p in root.glob('*.mp3'))
    (root/'index.json').write_text(json.dumps({'engine':'Kokoro-82M im_nicola if_sara','keys':keys},separators=(',',':')))
    if i==0 or (i+1)%10==0 or i==len(data)-1:
        subprocess.run(['git','add','audio'],check=True)
        if subprocess.run(['git','diff','--cached','--quiet']).returncode:
            subprocess.run(['git','commit','-m',f'Prepared natural audio through item {i+1}'],check=True)
            subprocess.run(['git','push'],check=True)
