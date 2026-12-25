#!/usr/bin/env python3
"""Differential parity, fail-closed negative tests, and Node/JS vs zero-libc ELF64 benchmark."""
import hashlib, os, subprocess, tempfile, time, json

DIR = os.path.dirname(os.path.abspath(__file__))

def run_elf(name, args, stdin_bytes=None):
    p = subprocess.run(
        ["env", "-i", "PATH=", os.path.join(DIR, f"{name}.elf")] + args,
        input=stdin_bytes, stdout=subprocess.PIPE, stderr=subprocess.PIPE
    )
    return p.returncode, p.stdout.decode("utf-8", "replace").strip(), p.stderr.decode("utf-8", "replace").strip()

def check(cond, msg):
    if not cond:
        raise AssertionError(msg)

tests = 0

# 1. gc_io_storage_quota_core
for used, inc, qmb in [(0, 1024, 0), (1048575, 1, 1), (1048576, 1, 1), (5000000, 5000000, 10), (10485760, 1, 10)]:
    ex = 0 if qmb == 0 else (1 if used + inc > qmb * 1048576 else 0)
    rc, out, _ = run_elf("gc_io_storage_quota_core", ["--quota", str(used), str(inc), str(qmb)])
    check(rc == ex and out.startswith("EXCEEDED " if ex else "OK "), f"quota mismatch {(used,inc,qmb)}: {rc} {out}")
    tests += 1
rc, out, _ = run_elf("gc_io_storage_quota_core", ["--disk", "2097152", "524288", "524288", "1"])
check(rc == 0 and out == "ADMIT 1048576", f"disk admit: {rc} {out}")
tests += 1
rc, out, _ = run_elf("gc_io_storage_quota_core", ["--disk", "2097152", "524288", "524289", "1"])
check(rc == 1 and out.startswith("DENY "), f"disk deny: {rc} {out}")
tests += 1
# Negative: bad input & overflow
rc, _, _ = run_elf("gc_io_storage_quota_core", ["--quota", "-1", "1", "1"])
check(rc == 2, f"neg quota: {rc}")
tests += 1

# 2. gc_io_freeze_marker_core (incl. symlink O_NOFOLLOW negative test)
with tempfile.TemporaryDirectory() as td:
    mf = os.path.join(td, "FREEZE")
    rc, out, _ = run_elf("gc_io_freeze_marker_core", ["--create", mf, "frozen=1"])
    check(rc == 0 and out == "created" and open(mf).read() == "frozen=1", f"freeze create: {rc} {out}")
    tests += 1
    rc, out, _ = run_elf("gc_io_freeze_marker_core", ["--create", mf, "frozen=2"])
    check(rc == 3 and out == "preexisting-entry", f"freeze preexisting: {rc} {out}")
    tests += 1
    sym = os.path.join(td, "FREEZE_SYM")
    os.symlink(mf, sym)
    rc, out, _ = run_elf("gc_io_freeze_marker_core", ["--create", sym, "x"])
    check(rc == 3 and out == "preexisting-entry", f"freeze symlink rejected: {rc} {out}")
    tests += 1

# 3. gc_io_blob_path_hash_core
sample = b"greenchat-io-wave1-blob"
exp_hex = hashlib.sha256(sample).hexdigest()
rc, out, _ = run_elf("gc_io_blob_path_hash_core", ["--hash-cstr", sample.decode()])
check(rc == 0 and out == f"{exp_hex} {exp_hex[:2]}/{exp_hex[2:4]}/{exp_hex}", f"blob hash: {rc} {out}")
tests += 1
for bad in ["../../etc/passwd", exp_hex.upper(), exp_hex[:-1], "zzzz"]:
    rc, _, _ = run_elf("gc_io_blob_path_hash_core", ["--shard", bad])
    check(rc == 2, f"blob bad rejected {bad}: {rc}")
    tests += 1

# 4. gc_io_chunk_frame_core
rc, out, _ = run_elf("gc_io_chunk_frame_core", ["--frame", "1", "65536", "34464", "100000"])
check(rc == 0 and out == "1,65536,34464,100000,1", f"chunk ok: {rc} {out}")
tests += 1
rc, _, _ = run_elf("gc_io_chunk_frame_core", ["--frame", "1", "65536", "34465", "100000"])
check(rc == 3, f"chunk overflow rejected: {rc}")
tests += 1

# 5. gc_io_gc_sweep_filter_core
for args, exp in [
    (["9999", "600", "0", "1", "4096"], "KEEP_PINNED 0"),
    (["9999", "600", "2", "0", "4096"], "KEEP_REFERENCED 0"),
    (["599", "600", "0", "0", "4096"], "KEEP_GRACE 0"),
    (["600", "600", "0", "0", "4096"], "DELETE 4096"),
]:
    rc, out, _ = run_elf("gc_io_gc_sweep_filter_core", ["--eval"] + args)
    check(rc == 0 and out == exp, f"gc sweep {args}: {rc} {out}")
    tests += 1

# 6. gc_io_wal_checkpoint_policy_core
mb = 1024 * 1024
for args, exp in [
    ([str(10*mb), "0", "0", "64", "256"], "NONE"),
    ([str(64*mb), "0", "0", "64", "256"], "PASSIVE"),
    ([str(64*mb), "0", "1", "64", "256"], "PASSIVE_DEFERRED"),
    ([str(256*mb), "0", "0", "64", "256"], "TRUNCATE"),
    ([str(256*mb), "1", "0", "64", "256"], "RESTART"),
]:
    rc, out, _ = run_elf("gc_io_wal_checkpoint_policy_core", ["--decide"] + args)
    check(rc == 0 and out == exp, f"wal {args}: {rc} {out}")
    tests += 1
rc, _, _ = run_elf("gc_io_wal_checkpoint_policy_core", ["--decide", "100", "0", "0", "256", "64"])
check(rc == 3, f"wal bad thresholds: {rc}")
tests += 1

# 7. gc_io_buffered_jsonl_batch_core parity
payload = ("".join(f'{{"seq":{i},"ev":"msg","bytes":128}}\n' for i in range(2000))).encode()
p = subprocess.run(["env", "-i", "PATH=", os.path.join(DIR, "gc_io_buffered_jsonl_batch_core.elf"), "--batch"],
                   input=payload, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
check(p.returncode == 0 and p.stdout == payload, "jsonl batch parity failed")
tests += 1

# 8. Gate symlink O_NOFOLLOW negative test
with tempfile.TemporaryDirectory() as td:
    fake_sums = os.path.join(td, "SHA256SUMS")
    target = os.path.join(td, "real.bin")
    sym = os.path.join(td, "sym.bin")
    open(target, "wb").write(b"abc")
    os.symlink(target, sym)
    h = hashlib.sha256(b"abc").hexdigest()
    open(fake_sums, "w").write(f"{h}  {sym}\n")
    rc, out, _ = run_elf("greenchat_io_wave1_suite_gate", ["--verify", fake_sums])
    check(rc == 1 and "GATE_FAIL" in out, f"gate symlink should fail: {rc} {out}")
    tests += 1

# Benchmark: 2000 JSONL lines write() syscalls & latency — Node per-line writeSync vs zero-libc buffered ELF64
bench = {"payload_bytes": len(payload), "lines": 2000}
def count_writes(cmd, data):
    t0 = time.perf_counter()
    p = subprocess.run(["strace", "-e", "trace=write", "-c"] + cmd,
                       input=data, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    dt_ms = (time.perf_counter() - t0) * 1000.0
    calls = 0
    for line in p.stderr.decode("utf-8", "replace").splitlines():
        parts = line.split()
        if parts and parts[-1] == "write":
            calls = int(parts[3])
    return dt_ms, calls

node_js = "const fs=require('fs');const d=fs.readFileSync(0,'utf8').split('\\n');for(const l of d){if(l)fs.writeSync(1,l+'\\n');}"
node_ms, node_writes = count_writes(["node", "-e", node_js], payload)
elf_ms, elf_writes = count_writes(["env", "-i", "PATH=", os.path.join(DIR, "gc_io_buffered_jsonl_batch_core.elf"), "--batch"], payload)
# Direct wall time without strace overhead
t0 = time.perf_counter()
subprocess.run(["node", "-e", node_js], input=payload, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
node_wall_ms = (time.perf_counter() - t0) * 1000.0
t0 = time.perf_counter()
subprocess.run(["env", "-i", "PATH=", os.path.join(DIR, "gc_io_buffered_jsonl_batch_core.elf"), "--batch"], input=payload, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
elf_wall_ms = (time.perf_counter() - t0) * 1000.0

bench.update({
    "node_write_syscalls": node_writes,
    "elf_write_syscalls": elf_writes,
    "write_syscall_reduction_x": round(node_writes / max(elf_writes, 1), 1),
    "node_wall_ms": round(node_wall_ms, 2),
    "elf_wall_ms": round(elf_wall_ms, 2),
    "speedup_x": round(node_wall_ms / max(elf_wall_ms, 0.01), 1),
})

print(f"PARITY_AND_NEGATIVE_OK={tests}/{tests}")
print("BENCH_JSON=" + json.dumps(bench))
