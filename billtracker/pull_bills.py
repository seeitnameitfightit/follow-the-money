#!/usr/bin/env python3
"""Pull every 90R bill history file from the Texas Legislature FTP site into one CSV."""
import csv, ftplib, io, os, sys, time
import xml.etree.ElementTree as ET

HOST = os.environ.get("TLO_HOST", "ftp.legis.state.tx.us")
PORT = int(os.environ.get("TLO_PORT", "21"))
ROOT = "/bills/90R/billhistory"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "legislature", "tx90_bills.csv")

def connect():
    f = ftplib.FTP()
    f.connect(HOST, PORT, timeout=60)
    f.login()
    f.voidcmd("TYPE I")
    return f

def names(f, path):
    f.cwd(path)
    return sorted(n.rsplit("/", 1)[-1] for n in f.nlst())

def furthest_stage(actions):
    """0 filed, 1 in committee, 2 out of committee, 3 passed one chamber,
    4 passed both, 5 law/adopted, 6 vetoed. Read from the whole history, so it never slips back."""
    best, passed = 0, set()
    for a in actions:
        num = a.findtext("actionNumber") or ""
        d = (a.findtext("description") or "").lower()
        if "vetoed" in d:
            return 6
        if d.startswith(("signed by the governor", "filed without the governor", "effective", "filed with the secretary of state")):
            best = 5
        elif d.startswith(("reported enrolled", "sent to the governor", "sent to the comptroller")):
            best = max(best, 4)
        elif d in ("passed", "passed as amended", "adopted", "adopted as amended"):
            passed.add(num[:1])
            best = max(best, 4 if {"H", "S"} <= passed else 3)
        elif d.startswith("reported favorably"):
            best = max(best, 2)
        elif d.startswith("referred to"):
            best = max(best, 1)
    return best

def hearings(actions):
    """Public hearings in the history as "H 3/4/2027", dropping ones later cancelled.
    The history carries the hearing date, not the time or room."""
    out, last = [], {}
    for a in actions:
        ch = (a.findtext("actionNumber") or "")[:1]
        d = (a.findtext("description") or "").lower()
        if d.startswith("scheduled for"):
            item = f"{ch} {a.findtext('date')}" if "public hearing" in d else None
            last[ch] = item
            if item and item not in out:
                out.append(item)
        elif "cancel" in d and last.get(ch) in out:
            out.remove(last.pop(ch))
    return "; ".join(out)

def parse(data):
    r = ET.fromstring(data)
    def text(tag):
        return (r.findtext(tag) or "").strip()
    def joined(tag):
        return "; ".join(s.text.strip() for s in r.findall(f"{tag}/*") if s.text)
    com = {}
    for ch in ("house", "senate"):
        c = r.find(f"committees/{ch}")
        a = c.attrib if c is not None else {}
        com[f"{ch}_committee"] = a.get("name", "")
        com[f"{ch}_committee_status"] = a.get("status", "")
        com[f"{ch}_committee_vote"] = (f"{a.get('ayeVotes')}-{a.get('nayVotes')}" if a.get("name") else "")
    actions = r.findall("actions/action")
    return {
        "bill": r.get("bill", "").replace("90(R) ", ""),
        "caption": text("caption"),
        "authors": text("authors"),
        "coauthors": text("coauthors"),
        "sponsors": text("sponsors"),
        "cosponsors": text("cosponsors"),
        "last_action": text("lastaction"),
        "filed_date": next((a.findtext("date") for a in actions if (a.findtext("description") or "") == "Filed"), ""),
        "action_count": len(actions),
        "stage": furthest_stage(actions),
        "hearings": hearings(actions),
        **com,
        "subjects": joined("subjects"),
        "companions": "; ".join(t.strip() for e in r.findall("companions") for t in e.itertext() if t.strip()),
        "text_url": r.findtext("billtext/docTypes/bill/versions/version/WebHTMLURL") or "",
        "file_updated": r.get("lastUpdate", ""),
    }

def main():
    f = connect()
    rows, failed = [], []
    for kind in names(f, ROOT):
        if "." in kind:
            continue
        for group in names(f, f"{ROOT}/{kind}"):
            folder = f"{ROOT}/{kind}/{group}"
            files = [n for n in names(f, folder) if n.lower().endswith(".xml")]
            print(f"{kind}/{group}: {len(files)} files", flush=True)
            for name in files:
                for attempt in (1, 2, 3):
                    try:
                        buf = io.BytesIO()
                        f.retrbinary(f"RETR {folder}/{name}", buf.write)
                        rows.append(parse(buf.getvalue()))
                        break
                    except ET.ParseError:
                        failed.append(name); break
                    except ftplib.all_errors:
                        if attempt == 3:
                            failed.append(name)
                        time.sleep(3)
                        try:
                            f = connect()
                        except ftplib.all_errors:
                            pass
    if not rows:
        sys.exit("No bills retrieved; CSV not written.")
    # Never replace good data with a partial pull.
    before = 0
    if os.path.exists(OUT):
        with open(OUT, newline="", encoding="utf-8-sig") as fh:
            before = sum(1 for _ in csv.DictReader(fh))
    if len(rows) < before * 0.98 or len(failed) > len(rows) * 0.01:
        sys.exit(f"Partial pull ({len(rows)} bills, previously {before}, {len(failed)} failed); CSV not replaced.")
    with open(OUT, "w", newline="", encoding="utf-8-sig") as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0]))
        w.writeheader(); w.writerows(rows)
    print(f"\n{len(rows)} bills saved to {OUT}")
    if failed:
        print(f"{len(failed)} files failed:", ", ".join(failed[:20]))

if __name__ == "__main__":
    main()
