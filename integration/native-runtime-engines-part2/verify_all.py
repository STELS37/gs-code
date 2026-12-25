#!/usr/bin/env python3
import hashlib
import os
import re
import struct
import subprocess
import tempfile
import time

ROOT = os.path.dirname(os.path.abspath(__file__))
REPO = "/srv/projects/gs-code"
PART1 = os.path.join(REPO, "integration/native-runtime-engines")

BINS = {
    "tensor": os.path.join(ROOT, "tensor/gs_nr_tensor.elf"),
    "state": os.path.join(ROOT, "state/gs_nr_state.elf"),
    "app_runtime": os.path.join(ROOT, "app_runtime/gs_nr_app_runtime.elf"),
    "storage_journal": os.path.join(ROOT, "storage_journal/gs_nr_storage_journal.elf"),
    "raster_visual": os.path.join(ROOT, "raster_visual/gs_nr_raster_visual.elf"),
    "physical": os.path.join(ROOT, "physical/gs_nr_physical.elf"),
    "gate": os.path.join(ROOT, "gate/gs_native_runtime_engines_9_gate.elf"),
}

PART1_BINS = {
    "source_language": os.path.join(PART1, "source_language/gs_nr_source_lang.elf"),
    "proof_linear": os.path.join(PART1, "proof_linear/gs_nr_proof_linear.elf"),
    "machine": os.path.join(PART1, "machine/gs_nr_machine.elf"),
}

def f32_hex(x: float) -> str:
    return f"{struct.unpack('<I', struct.pack('<f', x))[0]:08x}"

def run_elf(path, args):
    return subprocess.run(
        [path] + args,
        env={"PATH": ""},
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        timeout=10,
    )

def run_node(js: str) -> str:
    r = subprocess.run(
        ["node", "--input-type=module", "-e", js],
        cwd=REPO,
        env={"PATH": "/usr/bin:/bin"},
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        timeout=15,
    )
    assert r.returncode == 0, f"NODE ERR: {r.stderr.decode()}"
    return r.stdout.decode()

def sha256_file(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()

def count_syscalls(cmd, cwd=None):
    r = subprocess.run(
        ["/usr/bin/strace", "-c", "-f"] + cmd,
        cwd=cwd,
        env={"PATH": "/usr/bin:/bin"} if cmd[0] == "node" else {"PATH": ""},
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        timeout=15,
    )
    err = r.stderr.decode("utf-8", errors="ignore")
    m = re.search(r"^\s*100\.00\s+[\d.]+\s+\d+\s+(\d+)", err, re.M)
    if m:
        return int(m.group(1))
    m2 = re.search(r"total\s*$", err, re.M)
    if m2:
        line = [l for l in err.splitlines() if l.strip().endswith("total")][-1]
        for t in line.split():
            if t.isdigit():
                return int(t)
    raise RuntimeError(f"strace parse failed for {cmd}:\n{err}")

def write_sha256sums():
    rels = [
        "build_all.sh",
        "tensor/gs_nr_tensor.c",
        "tensor/gs_nr_tensor.elf",
        "state/gs_nr_state.c",
        "state/gs_nr_state.elf",
        "app_runtime/gs_nr_app_runtime.c",
        "app_runtime/gs_nr_app_runtime.elf",
        "storage_journal/gs_nr_storage_journal.c",
        "storage_journal/gs_nr_storage_journal.elf",
        "raster_visual/gs_nr_raster_visual.c",
        "raster_visual/gs_nr_raster_visual.elf",
        "physical/gs_nr_physical.c",
        "physical/gs_nr_physical.elf",
        "gate/gs_native_runtime_engines_9.gs",
        "gate/gs_native_runtime_engines_9_gate.c",
        "gate/gs_native_runtime_engines_9_gate.elf",
    ]
    assert len(rels) == 16
    with open(os.path.join(ROOT, "SHA256SUMS"), "w") as out:
        for r in rels:
            out.write(f"{sha256_file(os.path.join(ROOT, r))}  {r}\n")
    return len(rels)

def main():
    parity = 0

    # 1. Selftest all 9 behavioral engines (3 part1 + 6 part2) + gate
    for name, p in list(PART1_BINS.items()) + list(BINS.items()):
        r = run_elf(p, ["--selftest"])
        assert r.returncode == 0 and b"SELFTEST_OK" in r.stdout, f"selftest {name}: {r.returncode} {r.stdout} {r.stderr}"
        parity += 1

    # 2. TENSOR differential parity against live Node src/native-tensor-numeric.mjs
    node_tensor = run_node("""
import { encodeTensorNumber, orderedTensorScores, equalNativeTensorBits } from "./src/native-tensor-numeric.mjs";
const tags = [-0, Infinity, -Infinity, NaN].map(encodeTensorNumber);
const q = new Float32Array([1.0, 2.0, 3.0]);
const k = new Float32Array([4.0, 5.0, 6.0, 7.0, 8.0, 9.0, 1.0, 1.0, 1.0]);
const row = new Float32Array(3);
orderedTensorScores(q, k, row, 3, 3, 2, 0.5);
const hex = Array.from(row, x => {
  const b = new ArrayBuffer(4);
  new Float32Array(b)[0] = x;
  return new Uint32Array(b)[0].toString(16).padStart(8, "0");
}).join(",");
const eq1 = equalNativeTensorBits(new Float32Array([0.0]), new Float32Array([-0.0]));
const eq2 = equalNativeTensorBits(new Float32Array([1.5, -2.5]), new Float32Array([1.5, -2.5]));
console.log(JSON.stringify({ tags, hex, eq1, eq2 }));
""")
    import json
    nt = json.loads(node_tensor)
    for h, exp in zip(["80000000", "7f800000", "ff800000", "7fc00000"], nt["tags"]):
        er = run_elf(BINS["tensor"], ["encode-tag", h])
        assert er.returncode == 0 and er.stdout.decode().strip() == str(exp), f"tag {h}: {er.stdout}"
        parity += 1
    q_csv = ",".join(f32_hex(x) for x in [1.0, 2.0, 3.0])
    k_csv = ",".join(f32_hex(x) for x in [4.0, 5.0, 6.0, 7.0, 8.0, 9.0, 1.0, 1.0, 1.0])
    er = run_elf(BINS["tensor"], ["ordered-scores-f32", q_csv, k_csv, "3", "3", "2", f32_hex(0.5)])
    assert er.returncode == 0 and er.stdout.decode().strip() == nt["hex"], f"scores: {er.stdout} vs {nt['hex']}"
    parity += 1
    er1 = run_elf(BINS["tensor"], ["bit-eq", f32_hex(0.0), f32_hex(-0.0)])
    assert er1.returncode == 0 and er1.stdout.decode().strip() == str(nt["eq1"]).lower()
    er2 = run_elf(BINS["tensor"], ["bit-eq", f"{f32_hex(1.5)},{f32_hex(-2.5)}", f"{f32_hex(1.5)},{f32_hex(-2.5)}"])
    assert er2.returncode == 0 and er2.stdout.decode().strip() == str(nt["eq2"]).lower()
    parity += 2

    # 3. STATE behavioral parity against JS reference expressions from native-state-coordinates.mjs
    for args, exp in [
        (["shape-concat", "4", "8"], "width=12 valid=true\n"),
        (["shape-concat", "100", "40"], "width=129 valid=false\n"),
        (["shape-if", "-1", "5"], "width=5\n"),
        (["shape-if", "3", "4"], "mismatch\n"),
        (["coord-names", "3", "2"], "$state0,$state1,$state2,$index,$capture0,$capture1\n"),
        (["ring-step", "add", "17", "-5"], "12\n"),
        (["ring-step", "mul", "-7", "6"], "-42\n"),
        (["ring-step", "neg", "-99"], "99\n"),
        (["ints-get", "10,20,30", "1", "999"], "20\n"),
        (["ints-get", "10,20,30", "5", "999"], "999\n"),
    ]:
        er = run_elf(BINS["state"], args)
        assert er.returncode == 0 and er.stdout.decode() == exp, f"STATE {args}: {er.stdout!r} != {exp!r}"
        parity += 1

    # 4. APP_RUNTIME behavioral parity against Math.max(1, Math.ceil(vp/(est+gap))) + demand clip + rev check
    node_win = json.loads(run_node("""
const cases = [[800, 40, 8], [100, 40, 10], [0, 20, 4], [1, 100, 0], [500, 32, 4]];
console.log(JSON.stringify(cases.map(([vp, est, gap]) => Math.max(1, Math.ceil(vp / (est + gap))))));
"""))
    for (vp, est, gap), exp in zip([(800, 40, 8), (100, 40, 10), (0, 20, 4), (1, 100, 0), (500, 32, 4)], node_win):
        er = run_elf(BINS["app_runtime"], ["window-size", str(vp), str(est), str(gap)])
        assert er.returncode == 0 and er.stdout.decode().strip() == str(exp), f"WIN: {er.stdout} != {exp}"
        parity += 1
    for args, exp in [
        (["demand-clip", "2", "5", "10"], "start=2 count=5\n"),
        (["demand-clip", "8", "5", "10"], "start=8 count=2\n"),
        (["demand-clip", "12", "5", "10"], "start=10 count=0\n"),
        (["check-rev", "7", "abc", "7", "abc"], "SESSION_REV_OK\n"),
    ]:
        er = run_elf(BINS["app_runtime"], args)
        assert er.returncode == 0 and er.stdout.decode() == exp
        parity += 1

    # 5. STORAGE_JOURNAL parity + real atomic hard-link CAS
    node_fn = json.loads(run_node("""
console.log(JSON.stringify([0, 42, 123456789].map(n => String(n).padStart(16, "0") + ".json")));
"""))
    for rev, exp in zip([0, 42, 123456789], node_fn):
        er = run_elf(BINS["storage_journal"], ["file-name", str(rev)])
        assert er.returncode == 0 and er.stdout.decode().strip() == exp
        parity += 1
    good_hash = "a" * 64
    er = run_elf(BINS["storage_journal"], ["valid-hash", good_hash])
    assert er.returncode == 0 and er.stdout.decode() == "true\n"
    er = run_elf(BINS["storage_journal"], ["valid-hash", "Z" * 64])
    assert er.returncode == 0 and er.stdout.decode() == "false\n"
    parity += 2
    with tempfile.TemporaryDirectory() as td:
        target = os.path.join(td, "0000000000000001.json")
        tmp1 = os.path.join(td, ".stage-1")
        tmp2 = os.path.join(td, ".stage-2")
        r1 = run_elf(BINS["storage_journal"], ["publish-cas", td, target, tmp1, '{"rev":1}\n'])
        assert r1.returncode == 0 and r1.stdout.decode() == "published=1\n"
        assert open(target).read() == '{"rev":1}\n'
        assert not os.path.exists(tmp1)
        r2 = run_elf(BINS["storage_journal"], ["publish-cas", td, target, tmp2, '{"rev":2}\n'])
        assert r2.returncode == 0 and r2.stdout.decode() == "conflict=EEXIST\n"
        assert open(target).read() == '{"rev":1}\n'  # untouched!
        assert not os.path.exists(tmp2)
        parity += 2

    # 6. RASTER_VISUAL parity (coord encode, band guard, half-open polygon scanline)
    for args, exp in [
        (["encode-coord", "0"], "enc=8388608 lo=0 hi=128\n"),
        (["encode-coord", "-8388608"], "enc=0 lo=0 hi=0\n"),
        (["encode-coord", "8388607"], "enc=16777215 lo=65535 hi=255\n"),
        (["validate-band", "0", "0", "4", "16"], "BAND_OK words=256\n"),
        (["scan-row", "5", "10,0,30,0,30,10,10,10"], "spans=10..30\n"),
        (["scan-row", "10", "10,0,30,0,30,10,10,10"], "spans=empty\n"),
    ]:
        er = run_elf(BINS["raster_visual"], args)
        assert er.returncode == 0 and er.stdout.decode() == exp, f"RASTER {args}: {er.stdout!r} != {exp!r}"
        parity += 1

    # 7. PHYSICAL address parity against live Node src/native-physical-address.mjs
    node_phys = json.loads(run_node("""
import { addressKey, addressRelation } from "./src/native-physical-address.mjs";
const k1 = addressKey(128);
const k2 = addressKey({ constant: "16", coefficients: ["4", "8"], min: 16, max: 48 });
const r_same = addressRelation(
  { constant: "16", coefficients: ["4", "0"], min: 16, max: 28 },
  { constant: "16", coefficients: ["4", "9"], min: 16, max: 28 },
  [4, 1]
);
const r_disj = addressRelation(
  { constant: "0", coefficients: ["4"], min: 0, max: 12 },
  { constant: "2", coefficients: ["4"], min: 2, max: 14 },
  [4]
);
const r_alias = addressRelation(
  { constant: "0", coefficients: ["4"], min: 0, max: 12 },
  { constant: "4", coefficients: ["4"], min: 4, max: 16 },
  [4]
);
console.log(JSON.stringify({ k1, k2, r_same, r_disj, r_alias }));
"""))
    er = run_elf(BINS["physical"], ["addr-key", "128"])
    assert er.returncode == 0 and er.stdout.decode().strip() == node_phys["k1"]
    er = run_elf(BINS["physical"], ["addr-key", "16", "4,8"])
    assert er.returncode == 0 and er.stdout.decode().strip() == node_phys["k2"]
    er = run_elf(BINS["physical"], ["addr-rel", "16", "4,0", "16", "4,9", "4,1"])
    assert er.returncode == 0 and er.stdout.decode().strip() == node_phys["r_same"]
    er = run_elf(BINS["physical"], ["addr-rel", "0", "4", "2", "4", "4"])
    assert er.returncode == 0 and er.stdout.decode().strip() == node_phys["r_disj"]
    er = run_elf(BINS["physical"], ["addr-rel", "0", "4", "4", "4", "4"])
    assert er.returncode == 0 and er.stdout.decode().strip() == node_phys["r_alias"]
    er = run_elf(BINS["physical"], ["addr-bounds", "16", "4,8", "4,3"])
    assert er.returncode == 0 and er.stdout.decode() == "lo=16 hi=44\n"
    parity += 6

    # 8. Fail-closed negative tests
    negs = [
        (BINS["tensor"], ["encode-tag", "nothex"], 3),
        (BINS["tensor"], ["ordered-scores-f32", "3f800000", "3f800000", "2", "1", "1", "3f800000"], 3),
        (BINS["state"], ["shape-concat", "-1", "2"], 3),
        (BINS["state"], ["ring-step", "div", "4", "2"], 3),
        (BINS["app_runtime"], ["window-size", "100", "0", "0"], 3),
        (BINS["app_runtime"], ["check-rev", "1", "a", "2", "a"], 3),
        (BINS["storage_journal"], ["file-name", "-1"], 3),
        (BINS["raster_visual"], ["encode-coord", "8388608"], 3),
        (BINS["raster_visual"], ["validate-band", "64512", "0", "17", "1"], 3),
        (BINS["physical"], ["addr-bounds", "0", "1", "0"], 3),
        (BINS["gate"], ["verify-count", "8", "3", "6", "16"], 3),
        (BINS["gate"], ["verify-count", "9", "3", "6", "15"], 3),
    ]
    for p, args, exp_rc in negs:
        rr = run_elf(p, args)
        assert rr.returncode == exp_rc, f"NEG {p} {args}: got {rr.returncode} exp {exp_rc}"

    # 9. Write SHA256SUMS & verify master gate pinning all 9 engines
    n_sha = write_sha256sums()
    g = run_elf(BINS["gate"], ["verify-count", "9", "3", "6", str(n_sha)])
    assert g.returncode == 0 and g.stdout.decode() == "NR_ENGINES_9_GATE_PASS total=9 part1=3 part2=6 sha_entries=16\n"

    # 10. Real wall-clock + strace -c syscall benchmark vs Node (physical addressRelation)
    t0 = time.perf_counter()
    for _ in range(10):
        run_elf(BINS["physical"], ["addr-rel", "0", "4", "2", "4", "4"])
    elf_ms = (time.perf_counter() - t0) * 1000.0 / 10.0

    node_cmd = [
        "node", "--input-type=module", "-e",
        'import { addressRelation } from "./src/native-physical-address.mjs"; console.log(addressRelation({constant:"0",coefficients:["4"],min:0,max:12},{constant:"2",coefficients:["4"],min:2,max:14},[4]));'
    ]
    t0 = time.perf_counter()
    for _ in range(5):
        subprocess.run(node_cmd, cwd=REPO, env={"PATH": "/usr/bin:/bin"}, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=15)
    node_ms = (time.perf_counter() - t0) * 1000.0 / 5.0

    elf_sc = count_syscalls([BINS["physical"], "addr-rel", "0", "4", "2", "4", "4"])
    node_sc = count_syscalls(node_cmd, cwd=REPO)

    print(
        f"NR_ENGINES_PART2_PASS total_engines=9 part1=3 part2=6 parity={parity} neg={len(negs)} "
        f"gate_verify=3/3 sha_entries={n_sha} elf_ms={elf_ms:.3f} node_ms={node_ms:.3f} "
        f"speedup={node_ms / max(elf_ms, 1e-6):.1f}x elf_syscalls={elf_sc} node_syscalls={node_sc}"
    )

if __name__ == "__main__":
    main()
