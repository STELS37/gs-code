#!/usr/bin/env python3
import json
import os
import subprocess
import sys

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_vscode_manifest_contract.elf")
PKG = os.path.join(DIR, "..", "vscode", "package.json")
CLEAN_ENV = {"PATH": ""}

passed = 0
failed = 0

def run_elf(args, data=b""):
    return subprocess.run([ELF] + args, input=data, stdout=subprocess.PIPE, stderr=subprocess.PIPE, env=CLEAN_ENV)

def check(name, cond, detail=""):
    global passed, failed
    if cond:
        passed += 1
    else:
        failed += 1
        print(f"FAIL {name}: {detail}", file=sys.stderr)

# 1. Built-in selftest
r = run_elf(["selftest"])
check("selftest", r.returncode == 0 and b"SELFTEST 12/12 PASS" in r.stdout, f"rc={r.returncode} out={r.stdout!r}")

# 2. Real package.json check
raw_pkg = open(PKG, "rb").read()
pkg = json.loads(raw_pkg.decode("utf-8"))
r = run_elf(["check-manifest"], raw_pkg)
check("check-manifest-real", r.returncode == 0 and r.stdout == b"1\n", f"got={r.stdout!r}")

# 3. Malformed / tampered manifests -> 0
check("check-manifest-empty", run_elf(["check-manifest"], b"").stdout == b"0\n")
check("check-manifest-broken-json", run_elf(["check-manifest"], raw_pkg[:-2]).stdout == b"0\n")
check("check-manifest-missing-machine", run_elf(["check-manifest"], raw_pkg.replace(b'"machine"', b'"resource"')).stdout == b"0\n")
check("check-manifest-missing-cmd", run_elf(["check-manifest"], raw_pkg.replace(b"gsCode.openCanonical", b"gsCode.removed")).stdout == b"0\n")

# 4. Commands differential parity against real package.json
cmds = [c["command"] for c in pkg["contributes"]["commands"]]
for c in cmds:
    check(f"cmd-ok:{c}", run_elf(["check-command", c]).stdout == b"1\n")
check("cmd-bad", run_elf(["check-command", "gsCode.unknown"]).stdout == b"0\n")

# 5. Activation events parity against real package.json
for ev in pkg["activationEvents"]:
    check(f"act-ok:{ev}", run_elf(["check-activation", ev]).stdout == b"1\n")
check("act-bad", run_elf(["check-activation", "*"]).stdout == b"0\n")

# 6. Configuration properties parity against real package.json
for k, spec in pkg["contributes"]["configuration"]["properties"].items():
    t = spec["type"]
    check(f"cfg-ok:{k}:{t}", run_elf(["check-config", k, t]).stdout == b"1\n")
    wrong = "number" if t != "number" else "string"
    check(f"cfg-bad-type:{k}", run_elf(["check-config", k, wrong]).stdout == b"0\n")
check("cfg-unknown", run_elf(["check-config", "gsCode.foo", "string"]).stdout == b"0\n")

# 7. Negative fail-closed CLI cases
for i, args in enumerate([[], ["unknown"], ["check-command"], ["check-activation"], ["check-config", "a"], ["check-manifest", "extra"]]):
    rr = run_elf(args)
    check(f"neg[{i}]", rr.returncode != 0, f"args={args} rc={rr.returncode}")

total = passed + failed
print(f"PARITY_RESULT {passed}/{total} PASS (failed={failed})")
sys.exit(0 if failed == 0 else 1)
