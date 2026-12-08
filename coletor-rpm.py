#!/usr/bin/env python3
"""RPM local collector. Python 3.10+. No credentials in website.
collect: download public source files, not classified question records.
generate: use authorized monthly scope, OpenAI API (separate billing).
All API output is provisional and requires review before import.
"""
import argparse, json, os, pathlib, time, urllib.request, urllib.parse, hashlib
from datetime import datetime, timezone

BASE = "https://coringa-jpg.github.io/RPM-Aprovacao-PRO/"
BOARDS = {"FCC", "FGV", "CESPE/Cebraspe"}
HOSTS = {"conhecimento.fgv.br","cdn.cebraspe.org.br","www.cebraspe.org.br","www.concursosfcc.com.br","concursosfcc.com.br"}
def read(path):
    return json.loads(pathlib.Path(path).read_text(encoding="utf-8-sig"))
def write(path, obj):
    p=pathlib.Path(path)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(obj, ensure_ascii=False, indent=2), encoding="utf-8")
def public_pdf(url, dest):
    if urllib.parse.urlparse(url).scheme != "https" or urllib.parse.urlparse(url).hostname not in HOSTS:
        raise ValueError("Fonte fora dos domínios autorizados.")
    request=urllib.request.Request(url, headers={"User-Agent":"RPM Study Collector/1.0"})
    with urllib.request.urlopen(request, timeout=45) as response:
        if urllib.parse.urlparse(response.geturl()).hostname not in HOSTS:
            raise ValueError("Redirecionamento fora da lista de fontes.")
        data=response.read(30*1024*1024+1)
    if len(data)>30*1024*1024 or not data.startswith(b"%PDF-"):
        raise ValueError("Resposta não é PDF válido ou excede 30 MB.")
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(data)
    return {"file":str(dest),"sha256":hashlib.sha256(data).hexdigest(),"url":url}
def collect(a):
    root=pathlib.Path(a.out); result=[]
    for x in read(a.sources)["sources"]:
        if x["board"] not in BOARDS or x.get("year") not in (None,2024,2025,2026): continue
        if a.board and x["board"]!=a.board: continue
        if a.id and x["id"]!=a.id: continue
        row={**x,"documents":{},"status":"links_only"}
        if x.get("paper") and x.get("key"):
            try:
                for field in ("paper","key"):
                    row["documents"][field]=public_pdf(x[field],root/x["id"]/(field+".pdf"))
                    time.sleep(0.5)
                row["status"]="downloaded_pending_classification"
            except Exception as e:
                row["status"]="download_failed"
                row["error"]=str(e)
        result.append(row)
        print(x["id"],row["status"])
        write(root/"manifest.json",{"sources":result})
    if not result: print("Nenhuma fonte correspondente.")
def normalize(s): return " ".join(s.casefold().split())
def validate_scope(path):
    scope=read(path); topics=scope.get("topics",[])
    if not isinstance(topics,list): raise ValueError("Escopo inválido.")
    for t in topics:
        if not all(isinstance(t.get(k),str) and t[k].strip() for k in ("subject","topic")) or t.get("level") not in ("Fácil","Médio","Difícil") or not isinstance(t.get("need"),int) or not 1<=t["need"]<=15:
            raise ValueError("Tópico ou quantidade inválida.")
    return topics
def api_json(prompt):
    key=os.getenv("OPENAI_API_KEY")
    model=os.getenv("OPENAI_MODEL")
    if not key or not model: raise ValueError("Configure OPENAI_API_KEY e OPENAI_MODEL no ambiente local.")
    payload={"model":model,"input":prompt,"text":{"format":{"type":"json_object"}},"max_output_tokens":9000}
    req=urllib.request.Request("https://api.openai.com/v1/responses",data=json.dumps(payload).encode(),headers={"Authorization":"Bearer "+key,"Content-Type":"application/json"},method="POST")
    with urllib.request.urlopen(req,timeout=180) as r: response=json.load(r)
    if response.get("status")!="completed": raise ValueError("Resposta incompleta.")
    chunks=[c["text"] for o in response.get("output",[]) for c in o.get("content",[]) if c.get("type")=="output_text"]
    return json.loads("".join(chunks))
def generate(a):
    topics=validate_scope(a.scope)
    if not a.accept_api_cost: raise ValueError("Chamadas pagas exigem --accept-api-cost.")
    out=pathlib.Path(a.out)
    result=[]
    if out.exists(): result=read(out).get("questions",[])
    for t in topics[:a.max_topics]:
        seen={normalize(x["question"]) for x in result if (x["subject"],x["topic"],x["level"])==(t["subject"],t["topic"],t["level"])}
        existing={normalize(x) for x in t.get("existing",[]) if isinstance(x,str)}
        need=max(0,t["need"]-len(seen-existing))
        if not need: continue
        prompt=("Produza JSON {questions:[...]} com "+str(need)+" questões originais em português, sem copiar provas. "
                "Não invente jurisprudência nem dispositivos. Use referências jurídicas que possam ser conferidas. "
                "Nível fácil: enunciado curto, quatro opções curtas, comentário breve por alternativa. "
                "Cada objeto: question, options (4), correct (índice 0 a 3), comments (4), memo, reference. "
                "Se não tiver segurança jurídica, omita a questão. Assunto exato, sem misturar tópicos. "
                "Escopo e enunciados a evitar: "+json.dumps({**t,"need":need,"existing":list(seen|existing)},ensure_ascii=False))
        raw=api_json(prompt)
        added=0
        for q in raw.get("questions",[]):
            if not isinstance(q,dict) or not all(isinstance(q.get(k),str) and q[k].strip() for k in ("question","reference")): continue
            opts=q.get("options"); comments=q.get("comments"); correct=q.get("correct")
            if not isinstance(opts,list) or len(opts)!=4 or not all(isinstance(x,str) and x.strip() for x in opts): continue
            if len({normalize(x) for x in opts})!=4 or not isinstance(comments,list) or len(comments)!=4 or not all(isinstance(x,str) and x.strip() for x in comments): continue
            if type(correct)!=int or not 0<=correct<4: continue
            k=normalize(q["question"])
            if k in seen or k in existing: continue
            seen.add(k)
            result.append({**{z:t[z] for z in ("subject","topic","level")},**{z:q[z] for z in ("question","options","correct","comments","reference")},"memo":str(q.get("memo","")),"origin":{"kind":"ai","model":os.environ["OPENAI_MODEL"],"reference":q["reference"],"reviewed":False}})
            added+=1
            if added>=need: break
        write(out,{"questions":result})
        print(t["subject"],t["topic"],"geradas:",added,"de",need,"(revisão jurídica pendente)")
def main():
    p=argparse.ArgumentParser(description=__doc__); sub=p.add_subparsers(dest="action",required=True)
    c=sub.add_parser("collect");c.add_argument("--sources",default="fontes-provas.json");c.add_argument("--out",default="provas-locais");c.add_argument("--board",choices=sorted(BOARDS));c.add_argument("--id");c.set_defaults(fn=collect)
    g=sub.add_parser("generate");g.add_argument("--scope",required=True);g.add_argument("--out",default="questoes-ia-revisar.json");g.add_argument("--max-topics",type=int,default=1,choices=range(1,21));g.add_argument("--accept-api-cost",action="store_true");g.set_defaults(fn=generate)
    a=p.parse_args();a.fn(a)
if __name__=="__main__": main()
