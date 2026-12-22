#!/usr/bin/env python3
import hashlib, json, subprocess
from pathlib import Path

ROOT=Path(__file__).resolve().parents[3]; OUT=ROOT/"word-book/qa/art-fixes-1009"; BASE="1e67f9c7ca7c61936bece1de8638a0a034c201f5"
PARTNER_BEFORE="ed6caa903"
ATTEMPTS={"opinion.personal-view":2,"partner.paired-person":3,"planet.space-world":2,"real.not-imaginary":1,"sharp.cutting-edge":2,"sleepy.ready-for-sleep":1,"snowflake.snow-crystal":1,"storybook.story-collection":1}
REJECTS=[
 {"sense":"opinion.personal-view","attempt":1,"reason":"visible pointing fingers were not all unambiguous"},
 {"sense":"partner.paired-person","attempt":1,"reason":"four visible puzzle hands did not all have unambiguous finger counts"},
 {"sense":"partner.paired-person","attempt":2,"reason":"owner rejected the completed puzzle picture as upside down from the viewer's point of view"},
 {"sense":"planet.space-world","attempt":1,"reason":"the card-holding hand did not show every finger unambiguously"},
 {"sense":"sharp.cutting-edge","attempt":1,"reason":"an adult hand was unnecessary and its full finger count was not visible"},
]
def sha(b): return hashlib.sha256(b).hexdigest()
def fsha(p): return sha(p.read_bytes())
def oldsha(s):
    rev=PARTNER_BEFORE if s=="partner.paired-person" else BASE
    return sha(subprocess.check_output(["git","show",f"{rev}:word-book/assets/words/{s}.webp"],cwd=ROOT))
def main():
    outputs=[]
    for s,a in ATTEMPTS.items():
        master=ROOT/f"shared-data/dictionary/art/incoming/art-fixes-1009/_filed/{s}.png"; runtime=ROOT/f"word-book/assets/words/{s}.webp"
        outputs.append({"sense":s,"accepted_attempt":a,"tool":"Codex built-in image generation","mode":"new illustration constrained to existing dictionary style","master":str(master.relative_to(ROOT)),"master_sha256":fsha(master),"runtime":str(runtime.relative_to(ROOT)),"runtime_sha256":fsha(runtime),"supersedes_runtime_sha256":oldsha(s),"qa":"PASS without caveat at master size and exact 480x360 filed runtime size"})
    payload={"date":"2026-10-09","task":"coordination/tasks/2026-10-09-1139-codex-wordbook-art-fixes-1009.md","base_commit":BASE,"generated_outputs":outputs,"rejected_attempts":REJECTS,"sentence_change":{"sense":"sharp.cutting-edge","old":"Dad keeps the sharp knife out of reach.","new":"The pencil has a sharp point after Mum sharpens it.","audio":"deferred; see AUDIO-TO-RENDER.md"},"qa_artifacts_sha256":{"before-after.webp":fsha(OUT/"before-after.webp")}}
    (OUT/"provenance.json").write_text(json.dumps(payload,indent=2)+"\n")
if __name__ == "__main__": main()
