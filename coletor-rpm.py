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
                "Não invente jurisprudência nem dispositivos. Consulte fontes jurídicas oficiais vigentes, confira gabarito, cada alternativa e comentário, e indique artigo/norma ou julgado preciso. Descarte qualquer questão cuja correção, vigência ou referência não puder ser confirmada. "
                "Nível fácil: enunciado curto, quatro opções curtas, comentário breve por alternativa. "
                "Cada objeto: question, options (4), correct (índice 0 a 3), comments (4), memo, reference. "
                "Se não tiver segurança jurídica, omita a questão. Assunto exato, sem misturar tópicos. O resultado será submetido a auditoria independente antes de entrar no banco. "
                "Escopo e enunciados a evitar: "+json.dumps({**t,"need":need,"existing":list(seen|existing)},ensure_ascii=False))
        raw=api_json(prompt)
        added=0
        candidates=[]
        for q in raw.get("questions",[]):
            if not isinstance(q,dict) or not all(isinstance(q.get(k),str) and q[k].strip() for k in ("question","reference")): continue
            opts=q.get("options"); comments=q.get("comments"); correct=q.get("correct")
            if not isinstance(opts,list) or len(opts)!=4 or not all(isinstance(x,str) and x.strip() for x in opts): continue
            if len({normalize(x) for x in opts})!=4 or not isinstance(comments,list) or len(comments)!=4 or not all(isinstance(x,str) and x.strip() for x in comments): continue
            if type(correct)!=int or not 0<=correct<4: continue
            k=normalize(q["question"])
            if k in seen or k in existing: continue
            seen.add(k)
            candidates.append({**{z:t[z] for z in ("subject","topic","level")},**{z:q[z] for z in ("question","options","correct","comments","reference")},"memo":str(q.get("memo","")),"origin":{"kind":"ai","model":os.environ["OPENAI_MODEL"],"reference":q["reference"],"reviewed":False}})
            added+=1
            if added>=need: break
        # Separate auditor resolves the answer without seeing the proposed key and searches official sources.
        import runpy
        auditor=runpy.run_path(str(pathlib.Path(__file__).with_name("verificador-rpm.py")))
        if candidates:
            write(out.with_name(out.stem+"-pendentes.json"),{"questions":candidates})
            audit=auditor["audit_batch"](candidates)
            passed=[]
            for item in audit["approved"]:
                q=candidates[item["index"]]
                q["origin"]["audit"]=item["audit"]
                result.append(q)
                passed.append(item["index"])
            write(out,{"questions":result})
            write(out.with_name(out.stem+"-pendentes.json"),{"questions":[q for i,q in enumerate(candidates) if i not in passed]})
            print(t["subject"],t["topic"],"aprovadas automaticamente:",len(passed),"de",need,"; pendentes:",len(candidates)-len(passed))
        else:
            print(t["subject"],t["topic"],"nenhuma candidata válida")

def classify(a):
    """Local extraction/classification, only for authorized topics, with human confirmation.
    Gabarito map must be transcribed from the matched definitive answer key.
    No guesses about question numbers or annulments are accepted.
    """
    if not a.accept_api_cost: raise ValueError("Chamadas pagas exigem --accept-api-cost.")
    if not a.authorized_material: raise ValueError("Confirme o direito de processar o material com --authorized-material.")
    topics=validate_scope(a.scope)
    if not topics: raise ValueError("O escopo não tem tópicos pendentes.")
    meta=read(a.meta)
    if meta.get("board") not in BOARDS or meta.get("year") not in (2024,2025,2026) or not all(isinstance(meta.get(x),str) and meta[x].strip() for x in ("exam","role","sourceDocument")):
        raise ValueError("Metadados da prova incompletos: banca, ano de aplicação, cargo, concurso e documento exatos.")
    keys=read(a.answers)
    if not isinstance(keys,dict) or not keys: raise ValueError("Forneça um mapa JSON de número da questão para resposta definitiva (A-E, C/E conforme a prova, ou X para anulada).")
    try:
        import fitz
    except ImportError:
        raise ValueError("Instale PyMuPDF: python -m pip install pymupdf")
    import re
    doc=fitz.open(a.paper)
    # Keep page-level text, not guessed item boundaries. Models classify only from these pages.
    pages=[]
    for i,page in enumerate(doc):
        text=page.get_text("text",sort=False)
        if text.strip(): pages.append({"page":i+1,"text":text})
    if not pages: raise ValueError("PDF sem camada de texto; faça OCR local antes.")
    allowed={(t["subject"],t["topic"],t["level"]):t["need"] for t in topics}
    existing={(t["subject"],t["topic"],t["level"]):{normalize(x) for x in t.get("existing",[]) if isinstance(x,str)} for t in topics}
    # Use small chunks and one overlapping page to recover items split across pages.
    results=[]; seen=set()
    for start in range(0,len(pages),3):
        if not any(allowed.values()): break
        block=pages[max(0,start-1):start+4]
        active=[{"subject":k[0],"topic":k[1],"level":k[2],"need":v} for k,v in allowed.items() if v>0]
        prompt=("Classifique apenas questões OBJETIVAS integralmente visíveis no material fornecido e pertinentes a um tópico exato autorizado. "
          "Não crie questões, não reescreva o enunciado, não invente numeração. Se a questão exigir texto/contexto ausente, omita-a. "
          "Transcreva literalmente o enunciado e alternativas da prova autorizada. Use options ['Certo','Errado'] para itens de julgamento. "
          "Apenas números do gabarito definitivo fornecido; X significa anulada, omita. Não decida o gabarito por conhecimento próprio. "
          "Use o número e a página reais e indique a classificação exata; se incerta, omita. Comentários próprios de IA, curtos, com referências conferíveis. "
          "Responda JSON {questions:[{number,page,subject,topic,level,question,options,comments,memo,reference}]}."
          "\nTópicos autorizados: "+json.dumps(active,ensure_ascii=False)
          +"\nGabarito definitivo transcrito e conferido pelo usuário: "+json.dumps(keys,ensure_ascii=False)
          +"\nPáginas: "+json.dumps(block,ensure_ascii=False))
        raw=api_json(prompt)
        for q in raw.get("questions",[]):
            if not isinstance(q,dict): continue
            n=str(q.get("number","")).strip(); key=str(keys.get(n,"")).strip().upper()
            if not key or key in {"X","*","ANULADA","ANULADO"} or n in seen: continue
            scope=(q.get("subject"),q.get("topic"),q.get("level"))
            if not allowed.get(scope,0): continue
            question=q.get("question"); opts=q.get("options"); comments=q.get("comments"); page=q.get("page")
            if not isinstance(question,str) or not question.strip() or type(page)!=int or page not in {p["page"] for p in block}: continue
            # Conservative literal evidence: normalized stem must be contained in a source chunk.
            def evidence(x): return re.sub(r"\s+"," ",x).strip().casefold()
            joined=evidence(" ".join(p["text"] for p in block))
            if evidence(question) not in joined: continue
            if not isinstance(opts,list) or len(opts) not in (2,4,5) or not all(isinstance(x,str) and x.strip() for x in opts): continue
            if len(opts)==2 and [normalize(x) for x in opts]==["certo","errado"]:
                correct={"C":0,"E":1}.get(key)
            elif len(opts) in (4,5) and all(evidence(x) in joined for x in opts):
                correct=ord(key)-65 if len(key)==1 and key in "ABCDE" else None
            else: continue
            if correct is None or not 0<=correct<len(opts): continue
            if not isinstance(comments,list) or len(comments)!=len(opts) or not all(isinstance(x,str) and x.strip() for x in comments): continue
            if normalize(question) in existing[scope]: continue
            seen.add(n); existing[scope].add(normalize(question)); allowed[scope]-=1
            reference=str(q.get("reference",""))
            results.append({"subject":scope[0],"topic":scope[1],"level":scope[2],"question":question,"options":opts,"correct":correct,"comments":comments,"memo":"Comentários de IA; conferir classificação e transcrição. "+str(q.get("memo","")),"reference":reference,"origin":{"kind":"official","board":meta["board"],"year":meta["year"],"role":meta["role"],"exam":meta["exam"],"questionNumber":n,"sourceURL":meta.get("sourceURL",""),"sourceDocument":meta["sourceDocument"]+" / página "+str(page),"reviewed":False,"reference":reference}})
        write(a.out,{"questions":results})
        print("Candidatas para revisão:",len(results))
    write(a.out,{"questions":results})
    print("Conferir TODOS os registros antes da importação. Nenhum item anulado incluído deliberadamente.")

def main():
    p=argparse.ArgumentParser(description=__doc__); sub=p.add_subparsers(dest="action",required=True)
    c=sub.add_parser("collect");c.add_argument("--sources",default="fontes-provas.json");c.add_argument("--out",default="provas-locais");c.add_argument("--board",choices=sorted(BOARDS));c.add_argument("--id");c.set_defaults(fn=collect)
    g=sub.add_parser("generate");g.add_argument("--scope",required=True);g.add_argument("--out",default="questoes-ia-revisar.json");g.add_argument("--max-topics",type=int,default=1,choices=range(1,21));g.add_argument("--accept-api-cost",action="store_true");g.set_defaults(fn=generate)
    x=sub.add_parser("classify");x.add_argument("--scope",required=True);x.add_argument("--paper",required=True);x.add_argument("--meta",required=True);x.add_argument("--answers",required=True);x.add_argument("--out",default="questoes-oficiais-revisar.json");x.add_argument("--accept-api-cost",action="store_true");x.add_argument("--authorized-material",action="store_true");x.set_defaults(fn=classify)
    a=p.parse_args();a.fn(a)
if __name__=="__main__": main()
