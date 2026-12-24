#!/usr/bin/env python3
"""Turn legislature/tx90_bills.csv into legislature/index.html."""
import unicodedata
import csv, datetime as dt, json, os, re

HERE = os.path.dirname(os.path.abspath(__file__))

# district, name, party, chamber of the bill, author strings as the Legislature writes them
# Every seat: [seat, name, party, author strings as the Legislature writes them, in Tarrant delegation,
# TEC filer ID for the campaign finance page, or a site path such as a race page ("" if none)].
# Edit roster.json when a seat changes hands.
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "roster.json"), encoding="utf-8") as _f:
    ROSTER = json.load(_f)

def norm(s):
    return "".join(c for c in unicodedata.normalize("NFD", s) if not unicodedata.combining(c)).lower().replace("-", " ").strip()
STAGES = ["Filed", "In committee", "Out of committee", "Passed one chamber", "Passed both", "Law / adopted", "Vetoed"]

# topic name -> pattern searched in the caption. Add your own lines here.
TOPICS = {
    "Education savings accounts (vouchers)": r"education savings account",
    "Medicaid expansion": r"eligibility for medicaid|medicaid to certain individuals|medicaid expansion",
    "Data centers": r"data center",
    "Property tax and appraisal": r"ad valorem|apprais",
    "Minimum wage": r"minimum wage",
    "Abortion": r"abortion",
    "Elections and voting": r"\b(elections?|voting|voters?|ballots?)\b",
    "Diversity, equity and inclusion": r"diversity, equity",
}

def similar_key(caption):
    """Same key = captions that differ only in small wording (repeal of / repealing)."""
    t = caption.lower().replace("\u2019", "'").rstrip(". ")
    t = re.sub(r"\brepeal of\b", "repealing", t)
    t = re.sub(r"\btexas' |\b(the|certain)\b ?", "", t)
    return " ".join(t.split())

def group_bills(bills):
    """Bills share a group if the Legislature lists them as Identical or Duplicate,
    or if their captions are near-identical."""
    parent = {b["b"]: b["b"] for b in bills}
    def root(n):
        while parent[n] != n:
            parent[n] = parent[parent[n]]
            n = parent[n]
        return n
    by_caption = {}
    for b in bills:
        first = by_caption.setdefault(b["q"], b["b"])
        parent[root(b["b"])] = root(first)
        for entry in b["cm"].split(" | "):
            other, how = entry.split(" by ")[0].strip(), entry.rsplit(",", 1)[-1].strip()
            if how in ("Identical", "Duplicate") and other in parent:
                parent[root(b["b"])] = root(other)
    for b in bills:
        b["q"] = root(b["b"])

# Session calendar. "expected" = not on the published calendar; worked out from the
# day-of-session limits in past House rules. Check after the 90th adopts its rules.
CALENDAR = [
    ("2027-01-12", "Session opens. Governor's emergency items can be passed at any time", False),
    ("2027-01-19", "Inauguration Day: Gov. Hinojosa takes office", False),
    ("2027-03-12", "Day 60: last day to file most bills", False),
    ("2027-03-13", "Day 61: floor votes on non-emergency bills can begin", False),
    ("2027-05-10", "House committees: last day to report House bills", True),
    ("2027-05-13", "House: last 2nd reading of House bills", True),
    ("2027-05-14", "House: last day to pass House bills", False),
    ("2027-05-20", "Practical: Senate bills need to reach the House by now", True),
    ("2027-05-22", "House committees: last day to report Senate bills", True),
    ("2027-05-25", "House: last 2nd reading of Senate bills", True),
    ("2027-05-26", "Last day to pass Senate bills (House) and any bill (Senate)", False),
    ("2027-05-30", "Last day to adopt conference reports", False),
    ("2027-05-31", "Session ends (sine die)", False),
    ("2027-06-20", "Governor's deadline to sign or veto", False),
]

def next_deadline(bill, g, house_reported):
    """The next date this bill has to beat, as (date, what it must do). None if nothing applies."""
    kind = bill.split()[0]
    if kind not in ("HB", "SB", "HJR", "SJR") or g >= 4:
        return None
    if kind.startswith("H"):
        if g <= 1: return ("2027-05-10", "get out of House committee")
        if g == 2: return ("2027-05-14", "pass the House")
        return ("2027-05-26", "pass the Senate")
    if g < 3: return ("2027-05-26", "pass the Senate")
    if not house_reported: return ("2027-05-22", "get out of House committee")
    return ("2027-05-26", "pass the House")

# Formally the Senate has until May 26, but a Senate bill arriving in the House
# on or after the 130th day (May 21) has no realistic path through it.
PRACTICAL = "2027-05-20"

def practical_date(bill, g):
    return PRACTICAL if bill.split()[0] in ("SB", "SJR") and g < 3 else ""

def stage(x):
    last = x["last_action"].lower()
    st = (x["house_committee_status"] + " " + x["senate_committee_status"]).lower()
    if "vetoed" in last: return 6
    if "effective" in last or "filed with the secretary of state" in last or "signed by the governor" in last: return 5
    if "sent to the governor" in last or "sent to the comptroller" in last: return 4
    if "passed" in last or "engross" in last or "received from the" in last: return 3
    if "out of committee" in st or "reported" in st: return 2
    if x["house_committee"] or x["senate_committee"]: return 1
    return 0

def iso(s):
    try: return dt.datetime.strptime(s.split()[0], "%m/%d/%Y").date().isoformat()
    except (ValueError, IndexError): return ""

def main():
    with open(os.path.join(HERE, "..", "legislature", "tx90_bills.csv"), encoding="utf-8-sig", newline="") as fh:
        rows = list(csv.DictReader(fh))
    bills = []
    index, unknown = {"S": {}, "H": {}}, set()
    for i, (seat, _, _, keys, *_) in enumerate(ROSTER):
        for k in keys:
            index[seat[0]][norm(k)] = i
    for x in rows:
        authors = [a.strip() for a in x["authors"].split("|") if a.strip()]
        other = "S" if x["bill"].startswith("H") else "H"
        ch = x["bill"][0]
        own = index[ch]
        mine = sorted({own[norm(a)] for a in authors if norm(a) in own})
        unknown.update(f"{ch}: {a}" for a in authors if norm(a) not in own)
        names = {k: [a.strip() for a in x[k].split("|") if a.strip()] for k in ("coauthors", "sponsors", "cosponsors")}
        # coauthors sit in the bill's own chamber, sponsors and cosponsors in the other
        hit = {own.get(norm(a)) for a in names["coauthors"]} | {index[other].get(norm(a)) for a in names["sponsors"] + names["cosponsors"]}
        joined = sorted(i for i in hit if i is not None and i not in mine)
        coms = []
        for side in ("house", "senate"):
            if x[f"{side}_committee"]:
                vote = x[f"{side}_committee_vote"]
                parts = [x[f"{side}_committee"], x[f"{side}_committee_status"], "" if vote in ("", "0-0") else "vote " + vote]
                coms.append(side.title() + " committee: " + " · ".join(p for p in parts if p))
        subs = [s.rsplit(" (", 1)[0].strip() for s in x["subjects"].split("; ") if s.strip()]
        action = x["last_action"].split(" ", 1)
        g = int(x["stage"]) if x.get("stage") else stage(x)
        nd = next_deadline(x["bill"], g, x["house_committee_status"] == "Out of committee")
        heard = []
        for item in (x.get("hearings") or "").split("; "):
            side, _, when = item.partition(" ")
            if side in ("H", "S") and iso(when):
                side = "House" if side == "H" else "Senate"
                heard.append([iso(when), side, x[f"{side.lower()}_committee"]])
        bills.append({
            "h": heard,
            "b": x["bill"], "c": x["caption"], "q": similar_key(x["caption"]),
            "t": [n for n, pat in TOPICS.items() if re.search(pat, x["caption"], re.I)], "a": authors, "m": mine, "s": subs,
            "j": joined, "co": names["coauthors"], "sp": names["sponsors"], "cs": names["cosponsors"],
            "cm": x["companions"], "k": coms, "g": g, "nd": nd, "p": practical_date(x["bill"], g), "d": iso(x["last_action"]), "l": action[-1],
            "u": x["text_url"].replace("http://", "https://", 1) if x["text_url"].startswith("http://capitol.texas.gov/") else "",
        })
    group_bills(bills)
    for a in sorted(unknown):
        print(f"::warning::Author not matched to roster.json: {a}")
    asof = max((iso(x["file_updated"]) for x in rows), default="")
    for b in bills:
        b["x"] = bool(b["nd"]) and asof > b["nd"][0]
        b["r"] = bool(b["p"]) and asof > b["p"] and not b["x"]
    by_id = {b["b"]: b for b in bills}
    for b in bills:
        b["alive"] = ""
        if b["x"]:
            for entry in b["cm"].split(" | "):
                other = entry.split(" by ")[0].strip()
                if entry.rsplit(",", 1)[-1].strip() in ("Identical", "Duplicate") and other in by_id and not by_id[other]["x"]:
                    b["alive"] = other
                    break
    bills.sort(key=lambda b: (b["d"], b["b"]), reverse=True)
    data = {
        "asof": max((iso(x["file_updated"]) for x in rows), default=""),
        "members": [{"d": d, "n": n, "p": p, "t": t, "f": f} for d, n, p, _, t, f in ROSTER],
        "stages": STAGES, "cal": CALENDAR, "topics": list(TOPICS), "bills": bills,
    }
    blob = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    with open(os.path.join(HERE, "..", "legislature", "index.html"), "w", encoding="utf-8") as fh:
        fh.write(PAGE.replace("__DATA__", blob))
    print(f"legislature/index.html: {len(bills)} bills, {sum(1 for b in bills if any(ROSTER[i][4] for i in b['m']))} by the Tarrant delegation")

PAGE = r"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Texas 90th Legislature Bill Tracker · See It. Name It. Fight It.</title>
<meta name="description" content="Bills filed in the Texas 90th Legislature: what is moving, who filed it, and the deadlines it has to beat, with the Tarrant County delegation up front.">
<meta property="og:title" content="Texas 90th Legislature Bill Tracker"><meta property="og:type" content="website"><meta property="og:url" content="https://data.seeitnameitfightit.com/legislature/">
<meta property="og:site_name" content="See It. Name It. Fight It."><meta property="og:description" content="Which bills are moving, who filed them, and the deadlines they face."><meta property="og:image" content="https://data.seeitnameitfightit.com/assets/social/legislature.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="The 90th session, bill by bill"><meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Zilla+Slab:wght@600;700&family=Libre+Franklin:wght@400;500;600;700&display=swap">
<link rel="stylesheet" href="../assets/style.css"><script src="../assets/nav.js?v=f1de2f26" defer></script>
<style>
:root{--card:var(--surface);--mut:var(--ink-2);--line:var(--rule);--acc:#9a3412;--d:var(--dem);--r:var(--rep)}
@media(prefers-color-scheme:dark){:root{--acc:#f59e66}}
main{max-width:880px;margin:auto;padding:20px 14px 60px}h1{margin:6px 0 4px}
.mut{color:var(--mut);font-size:13px}
button,select,input{font:inherit;font-family:var(--body);color:var(--ink);background:var(--card);border:1px solid var(--line);border-radius:8px;padding:8px 10px}
button{cursor:pointer}button[aria-pressed=true]{border-color:var(--acc);box-shadow:inset 0 0 0 1px var(--acc)}
.bar{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}.bar>input{flex:1 1 220px}.bar>select{flex:1 1 160px;max-width:100%}
#members{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin:12px 0}
#members button{text-align:left;border-left:4px solid var(--line)}#members .D{border-left-color:var(--d)}#members .R{border-left-color:var(--r)}
#members b{display:block;font-size:20px}
#stages button{font-size:13px;padding:5px 9px}
article{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px;margin:8px 0}
article a,article strong{color:var(--acc);font-weight:700;text-decoration:none}
article p{margin:5px 0}details{border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin:8px 0}summary{cursor:pointer}
#roster summary{font-weight:700}
#roster .r,#roster .h{display:grid;grid-template-columns:1fr 64px;gap:8px;align-items:stretch;border-top:1px solid var(--line)}
#roster .h{border:0;padding-top:8px}
#roster button,#roster .h>span:first-child{display:grid;grid-template-columns:52px 1fr 18px 34px;gap:6px;align-items:baseline;width:100%;text-align:left}
#roster button{border:0;border-radius:0;background:none;padding:9px 4px}
#roster button[aria-pressed=true]{box-shadow:inset 3px 0 0 var(--acc);background:var(--chip)}
#roster button:disabled{cursor:default;color:var(--mut)}
#roster a,#picked a{color:var(--acc);font-size:13px;font-weight:600;align-self:center;text-decoration:none}#roster a{padding:9px 0;text-align:right}
#picked{align-items:center}
#roster .n{text-align:right;font-variant-numeric:tabular-nums}#roster .D{color:var(--d);font-weight:700}#roster .R{color:var(--r);font-weight:700}
.due{font-size:13px;font-weight:600}.risk{font-size:13px;font-weight:700;color:var(--acc)}.miss{font-size:13px;font-weight:700;color:var(--r)}
.hear{font-size:13px;font-weight:700;color:var(--d)}
#grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;margin:8px 0}
#grid>span{text-align:center}#grid button{padding:4px 0;min-height:48px;display:flex;flex-direction:column;align-items:center;gap:1px;font-size:14px}
#grid button.key{background:var(--chip);border-color:var(--acc);font-weight:700}#grid button.now{text-decoration:underline}
#grid small{font-size:11px;font-weight:700;color:var(--d);line-height:1.1}#grid i{width:6px;height:6px;border-radius:50%;background:var(--acc)}
.month{display:flex;justify-content:space-between;align-items:center;margin-top:10px}
#day p{margin:8px 0 2px}#day .item{margin:4px 0 4px 10px;font-size:14px}#day a,#day .item b{color:var(--acc);font-weight:700;text-decoration:none}
.tag{display:inline-block;border:1px solid var(--line);border-radius:99px;padding:1px 8px;font-size:12px;color:var(--mut);margin:2px 3px 0 0}
</style></head><body><main>
<p class="crumb"><a href="../index.html">Home</a> › Legislature</p>
<h1>Texas 90th Legislature Bill Tracker</h1>
<div class="mut" id="asof"></div>
<details id="cal"><summary id="next"></summary>
<div class="month"><button id="prev" aria-label="Previous month">‹</button><strong id="mon"></strong><button id="nextm" aria-label="Next month">›</button></div>
<div id="grid"></div>
<div class="mut">Dot = session date. Number = bills set for a public hearing, following your filters below. Tap a day.</div>
<div id="day" aria-live="polite"></div>
<details><summary>All session dates</summary><div id="dates"></div></details>
</details>
<div class="bar"><button id="tar" aria-pressed="true">Tarrant delegation</button><button id="all" aria-pressed="false">All bills</button></div>
<div id="members"></div>
<div id="roster"></div>
<div class="bar" id="picked" hidden></div>
<div class="bar" id="stages"></div>
<div class="bar"><input id="q" type="search" placeholder="Search caption, bill number or author" aria-label="Search"><select id="top" aria-label="Topic"></select><select id="sub" aria-label="Subject"></select></div>
<div class="bar"><button id="grp" aria-pressed="false">Group similar bills</button><button id="dead" aria-pressed="false">Missed a deadline</button><button id="risk" aria-pressed="false">At risk</button><button id="hrg" aria-pressed="false">Hearing scheduled</button></div>
<div class="mut" id="count"></div><div id="list"></div>
<div class="bar"><button id="more">Show more</button></div>
<p class="mut"><a href="tx90_bills.csv" download>Download all bills (CSV)</a></p>
</main><script>
const D=__DATA__,$=id=>document.getElementById(id);
let tar=true,mem=null,st=null,shown=50,grp=false,dead=false,risk=false,hrg=false,month=null,sel=null;
const el=(t,txt,cls)=>{const e=document.createElement(t);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;return e};
const day=s=>s?new Date(s+"T12:00").toLocaleDateString("en-US",{month:"short",day:"numeric"}):"";
$("asof").textContent="Source: Texas Legislative Council FTP, checked daily; latest change "+day(D.asof)+". Not an official record.";
const subs={};D.bills.forEach(b=>b.s.forEach(s=>subs[s]=(subs[s]||0)+1));
$("sub").append(new Option("All subjects",""),...Object.keys(subs).sort().map(s=>new Option(s+" ("+subs[s]+")",s)));
$("top").append(new Option("All topics",""),...D.topics.map(t=>new Option(t+" ("+D.bills.filter(b=>b.t.includes(t)).length+")",t)));
const now=new Date(),today=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate());
const left=s=>Math.round((Date.parse(s)-today)/864e5);
const inDays=n=>n===0?"today":n===1?"tomorrow":n+" days";
const upcoming=D.cal.find(c=>left(c[0])>=0);
$("next").textContent=upcoming?"Calendar · "+upcoming[1]+": "+inDays(left(upcoming[0])):"Session calendar";
const todayIso=new Date(today).toISOString().slice(0,10);
const ahead=b=>b.h.filter(h=>h[0]>=todayIso).sort();
const firstDate=[...D.cal.map(c=>c[0]),...D.bills.flatMap(b=>b.h.map(h=>h[0]))].filter(d=>d>=todayIso).sort()[0]||todayIso;
month=firstDate.slice(0,7);
const move=n=>{const [y,m]=month.split("-").map(Number);month=new Date(Date.UTC(y,m-1+n,1)).toISOString().slice(0,7);sel=null;draw()};
$("prev").onclick=()=>move(-1);$("nextm").onclick=()=>move(1);
const long=s=>new Date(s+"T12:00").toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric"});
function calendar(list){
  const byDay={};list.forEach(b=>b.h.forEach(h=>{(byDay[h[0]]=byDay[h[0]]||[]).push([b,h])}));
  const [y,m]=month.split("-").map(Number);
  $("mon").textContent=new Date(y,m-1,1).toLocaleDateString("en-US",{month:"long",year:"numeric"});
  const cells=["S","M","T","W","T","F","S"].map(d=>el("span",d,"mut"));
  for(let i=0;i<new Date(y,m-1,1).getDay();i++)cells.push(el("span"));
  for(let n=1;n<=new Date(y,m,0).getDate();n++){
    const d=month+"-"+String(n).padStart(2,"0"),keys=D.cal.filter(c=>c[0]===d),set=new Set((byDay[d]||[]).map(v=>v[0].b)).size;
    const x=el("button",null,(keys.length?"key":"")+(d===todayIso?" now":""));
    x.append(el("span",n));if(keys.length)x.append(el("i"));if(set)x.append(el("small",set));
    x.setAttribute("aria-pressed",sel===d);
    x.setAttribute("aria-label",long(d)+(keys.length?", "+keys.map(c=>c[1]).join(", "):"")+(set?", "+set+" bills set for hearing":""));
    x.onclick=()=>{sel=sel===d?null:d;draw()};cells.push(x)}
  $("grid").replaceChildren(...cells);
  const out=[];
  if(sel){
    out.push(el("p",long(sel)));out[0].style.fontWeight=700;
    D.cal.filter(c=>c[0]===sel).forEach(c=>out.push(el("div",c[1]+(c[2]?" (expected)":""),"due")));
    const g=new Map();(byDay[sel]||[]).forEach(([b,h])=>{const k=h[1]+(h[2]?" "+h[2]:" committee");if(!g.has(k))g.set(k,[]);g.get(k).push(b)});
    [...g.keys()].sort().forEach(k=>{out.push(el("p",k+" · public hearing"));g.get(k).forEach(b=>{
      const r=el("div",null,"item"),h=el(b.u?"a":"b",b.b);if(b.u){h.href=b.u;h.target="_blank";h.rel="noopener"}
      r.append(h,el("span"," · "+b.c));out.push(r)})});
    if(out.length===1)out.push(el("div","Nothing on this day.","mut"));
  }
  $("day").replaceChildren(...out);
}
$("dates").append(...D.cal.map(c=>el("div",day(c[0])+" · "+c[1]+(c[2]?" (expected)":"")+(left(c[0])<0?" · passed":" · "+inDays(left(c[0]))),"mut")));
const nAuth=D.members.map(()=>0),nJoin=D.members.map(()=>0),rows=[];
D.bills.forEach(b=>{b.m.forEach(i=>nAuth[i]++);b.j.forEach(i=>nJoin[i]++)});
const money=(m,t)=>{const a=el("a",t);a.href=m.f.includes("/")?"../"+m.f:"../explorer/index.html#"+m.f;a.setAttribute("aria-label","Campaign finance for "+m.n);return a};
const pick=i=>{mem=mem===i?null:i;shown=50;draw()};
[["Texas Senate","SD"],["Texas House","HD"]].forEach(([title,pre])=>{
  const list=D.members.map((m,i)=>[m,i]).filter(([m])=>m.d.startsWith(pre));
  const d=el("details"),head=el("div",null,"h mut");
  const cols=el("span");cols.append(el("span","Seat"),el("span","Legislator"),el("span",""),el("span","Bills","n"));head.append(cols,el("span",""));
  d.append(el("summary",title+" ("+list.length+" seats)"),head,...list.map(([m,i])=>{
    const x=el("button");
    x.append(el("span",m.d,"mut"),el("span",m.n),el("span",m.p,m.p),el("span",m.p?nAuth[i]:"","n"));
    if(m.p){rows[i]=x;x.onclick=()=>{pick(i);if(mem===i)$("picked").scrollIntoView({behavior:"smooth"})}}else x.disabled=true;
    const r=el("div",null,"r");r.append(x);if(m.f)r.append(money(m,"Money →"));return r}));
  $("roster").append(d)});
function draw(){
  const q=$("q").value.trim().toLowerCase(),s=$("sub").value,tp=$("top").value;
  const base=D.bills.filter(b=>(mem!=null?b.m.includes(mem)||b.j.includes(mem):!tar||[...b.m,...b.j].some(i=>D.members[i].t))&&(!s||b.s.includes(s))&&(!tp||b.t.includes(tp))&&(!q||(b.b+" "+b.c+" "+[...b.a,...b.co,...b.sp,...b.cs].join(" ")).toLowerCase().includes(q)));
  const hit=base.filter(b=>(st==null||b.g===st)&&(!dead||b.x)&&(!risk||b.r)&&(!hrg||ahead(b).length));
  calendar(base);
  $("hrg").textContent="Hearing scheduled "+base.filter(b=>ahead(b).length).length;$("hrg").setAttribute("aria-pressed",hrg);
  $("risk").textContent="At risk "+base.filter(b=>b.r).length;$("risk").setAttribute("aria-pressed",risk);
  $("dead").textContent="Missed a deadline "+base.filter(b=>b.x).length;$("dead").setAttribute("aria-pressed",dead);
  $("tar").setAttribute("aria-pressed",tar);$("all").setAttribute("aria-pressed",!tar);
  $("members").replaceChildren(...(tar?D.members.map((m,i)=>{
    if(!m.t)return null;
    const x=el("button",null,m.p);
    x.append(el("b",nAuth[i]),el("span",m.n),el("div",m.d+(m.p?" · "+m.p:""),"mut"));
    if(nJoin[i])x.append(el("div","+"+nJoin[i]+" joined","mut"));
    x.setAttribute("aria-pressed",mem===i);x.onclick=()=>pick(i);return x}).filter(Boolean):[]));
  rows.forEach((x,i)=>x&&x.setAttribute("aria-pressed",mem===i));
  $("picked").hidden=mem==null;
  if(mem!=null){const m=D.members[mem],x=el("button","Showing "+m.n+" ("+m.d+") · clear ✕");x.onclick=()=>pick(mem);$("picked").replaceChildren(x,...(m.f?[money(m,"Campaign finance →")]:[]))}
  $("stages").replaceChildren(...D.stages.map((name,i)=>{
    const x=el("button",name+" "+base.filter(b=>b.g===i).length);x.setAttribute("aria-pressed",st===i);
    x.onclick=()=>{st=st===i?null:i;shown=50;draw()};return x}));
  $("count").textContent=hit.length.toLocaleString()+" bills and resolutions";
  const card=b=>{
    const a=el("article"),h=el(b.u?"a":"strong",b.b);if(b.u){h.href=b.u;h.target="_blank";h.rel="noopener"}
    const who=b.a.length>4?b.a.slice(0,4).join(", ")+" +"+(b.a.length-4):b.a.join(", ");
    a.append(h,el("span"," · "+who,"mut"),el("p",b.c),el("div",D.stages[b.g]+" · "+b.l+" "+day(b.d),"mut"));
    [["Coauthors",b.co],["Sponsors",b.sp],["Cosponsors",b.cs]].forEach(([t,v])=>{if(v.length)a.append(el("div",t+": "+(v.length>6?v.slice(0,6).join(", ")+" +"+(v.length-6):v.join(", ")),"mut"))});
    if(b.cm)a.append(el("div","Companion: "+b.cm,"mut"));
    b.k.forEach(k=>a.append(el("div",k,"mut")));
    ahead(b).forEach(h=>a.append(el("div","Public hearing "+(h[0]===todayIso?"today":day(h[0]))+" · "+h[1]+(h[2]?" "+h[2]:" committee"),"hear")));
    if(b.x)a.append(el("div","Missed deadline to "+b.nd[1]+" ("+day(b.nd[0])+")"+(b.alive?" · identical bill "+b.alive+" still alive":" · likely dead"),"miss"));
    else if(b.r)a.append(el("div","At risk: not through the Senate by "+day(b.p)+", too late to be realistic in the House (formal deadline "+day(b.nd[0])+")","risk"));
    else if(b.p&&left(b.p)>=0){const n=left(b.p);a.append(el("div",(n<2?inDays(n)[0].toUpperCase()+inDays(n).slice(1):n+" days")+" left to pass the Senate in practice ("+day(b.p)+"; formally "+day(b.nd[0])+")","due"))}
    else if(b.nd){const n=left(b.nd[0]);a.append(el("div",n>=0?(n<2?inDays(n)[0].toUpperCase()+inDays(n).slice(1):n+" days")+" left to "+b.nd[1]+" ("+day(b.nd[0])+")":"Deadline of "+day(b.nd[0])+" has passed; pull fresh data","due"))}
    const t=el("div");b.s.slice(0,3).forEach(x=>t.append(el("span",x,"tag")));a.append(t);return a};
  let items,total;
  if(grp){
    const g=new Map();hit.forEach(b=>{if(!g.has(b.q))g.set(b.q,[]);g.get(b.q).push(b)});
    const all=[...g.values()].sort((x,y)=>y.length-x.length);total=all.length;
    items=all.slice(0,shown).map(v=>{
      if(v.length===1)return card(v[0]);
      const d=el("details"),m=el("summary");
      m.append(el("strong",v.length+" bills"),el("span"," · "+v[0].c));
      const nc=new Set(v.map(b=>b.c)).size;
      if(nc>1)m.append(el("div","Linked bills with "+nc+" different captions","mut"));
      d.append(m,...v.map(card));return d});
    $("count").textContent+=" in "+total.toLocaleString()+" groups";
  }else{total=hit.length;items=hit.slice(0,shown).map(card)}
  $("grp").setAttribute("aria-pressed",grp);
  $("list").replaceChildren(...items);
  $("more").hidden=total<=shown;
}
$("tar").onclick=()=>{tar=true;shown=50;draw()};
$("all").onclick=()=>{tar=false;mem=null;shown=50;draw()};
$("risk").onclick=()=>{risk=!risk;shown=50;draw()};
$("hrg").onclick=()=>{hrg=!hrg;shown=50;draw()};
$("dead").onclick=()=>{dead=!dead;shown=50;draw()};
$("grp").onclick=()=>{grp=!grp;shown=50;draw()};
$("q").oninput=$("sub").onchange=$("top").onchange=()=>{shown=50;draw()};
$("more").onclick=()=>{shown+=50;draw()};
draw();
</script></body></html>
"""

if __name__ == "__main__":
    main()
