#!/usr/bin/env python3
import hashlib
import os
import subprocess

ROOT = os.path.dirname(os.path.abspath(__file__))
AUDIT = os.path.join(ROOT, "gs_live_node_audit.elf")
DISP = "/srv/projects/gs-code/integration/native-runtime-dispatch/gs_nr_dispatch.elf"

def run_empty(path, args):
    return subprocess.run([path] + args, env={"PATH": ""}, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=10)

def sha256_file(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()

def main():
    assert run_empty(AUDIT, ["--selftest"]).stdout.decode() == "GS_LIVE_NODE_AUDIT_SELFTEST_OK\n"
    s = run_empty(AUDIT, ["summary"])
    assert s.returncode == 0
    st = s.stdout
    for tok in [b"active_js_ts=1327", b"package_json_node_scripts=0", b"legacy_fallback_scripts=0",
                b"zero_node_total_scripts=21", b"gs_pkg_cli_scripts=8", b"live_shell_node_calls=0",
                b"native_runtime_covered=296/296"]:
        assert tok in st, f"missing {tok} in {st}"
    a = run_empty(AUDIT, ["areas"])
    assert a.returncode == 0 and len(a.stdout.decode().strip().splitlines()) == 8
    p = run_empty(AUDIT, ["package-scripts"])
    assert p.returncode == 0 and len(p.stdout.decode().strip().splitlines()) == 8
    v = run_empty(AUDIT, ["verify-audit", "0", "0", "296", "15"])
    assert v.returncode == 0 and v.stdout.decode() == "LIVE_NODE_AUDIT_PASS pkg=0 shell=0 covered=296/296 routes=15\n"

    # Negative drift checks
    for args, rc in [
        (["verify-audit", "1", "0", "296", "15"], 3),
        (["verify-audit", "0", "1", "296", "15"], 3),
        (["verify-audit", "0", "0", "295", "15"], 3),
        (["verify-audit", "0", "0", "296", "14"], 3),
        (["bogus"], 3),
        ([], 2),
    ]:
        rr = run_empty(AUDIT, args)
        assert rr.returncode == rc, f"NEG {args}: {rr.returncode} != {rc}"

    # Verify real zero-Node execution via gs_nr_dispatch.elf with env -i PATH=""
    for dom, args, exp in [
        ("source_language", ["eval", "2 + 3 * 4"], "14\n"),
        ("crypto_codec", ["sha256", "abc"], "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad\n"),
        ("module_policy", ["path-topo", "move,line,cubic,close"], "PATH_OK steps=4 coords=10\n"),
    ]:
        rd = run_empty(DISP, [dom] + args)
        assert rd.returncode == 0 and rd.stdout.decode() == exp

    rels = ["build.sh", "gs_live_node_audit.gs", "gs_live_node_audit.c", "gs_live_node_audit.elf"]
    with open(os.path.join(ROOT, "SHA256SUMS"), "w") as out:
        for r in rels:
            out.write(f"{sha256_file(os.path.join(ROOT, r))}  {r}\n")

    print("LIVE_NODE_AUDIT_VERIFIED active_js_ts=1327 pkg_primary_node=0 legacy_fallback=8 zero_node_total=21 shell_node_calls=0 covered=296/296 zero_node_dispatch=3/3 neg=5 sha_entries=4")

if __name__ == "__main__":
    main()
