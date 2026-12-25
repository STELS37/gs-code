#!/usr/bin/env python3
"""Differential parity, fail-closed negative tests, and Node/JS vs zero-libc ELF64 benchmark for Wave 2."""
import hashlib, json, os, subprocess, tempfile, time

DIR = os.path.dirname(os.path.abspath(__file__))

def run_elf(name, args):
    p = subprocess.run(
        ["env", "-i", "PATH=", os.path.join(DIR, f"{name}.elf")] + args,
        stdout=subprocess.PIPE, stderr=subprocess.PIPE
    )
    return p.returncode, p.stdout.decode("utf-8", "replace").strip(), p.stderr.decode("utf-8", "replace").strip()

def check(cond, msg):
    if not cond:
        raise AssertionError(msg)

tests = 0

# 1. freeze_statx_cache
for args, exp in [
    (["1000", "500", "1000", "0"], "CACHE_HIT_MISS"),
    (["1500", "500", "1000", "0"], "STATX_NEEDED"),
    (["600", "500", "1000", "1"], "FROZEN_BYPASS_CACHE"),
    (["400", "500", "1000", "0"], "STATX_NEEDED"),
]:
    rc, out, _ = run_elf("gc_io2_freeze_statx_cache_core", ["--eval"] + args)
    check(rc == 0 and out == exp, f"statx cache {args}: {rc} {out}")
    tests += 1

# 2. wal_pragma_advisor
for args, exp in [
    (["512", "0"], "NORMAL,2000,67108864,-16384,MEMORY"),
    (["4096", "0"], "NORMAL,2000,67108864,-65536,MEMORY"),
    (["16384", "1"], "FULL,2000,67108864,-131072,MEMORY"),
]:
    rc, out, _ = run_elf("gc_io2_wal_pragma_advisor_core", ["--profile"] + args)
    check(rc == 0 and out == exp, f"wal pragma {args}: {rc} {out}")
    tests += 1
rc, _, _ = run_elf("gc_io2_wal_pragma_advisor_core", ["--profile", "0", "0"])
check(rc == 2, f"wal pragma zero ram: {rc}")
tests += 1

# 3. session_token_hash
tok = "gc_sess_0123456789abcdef_prod"
exp_h = hashlib.sha256(tok.encode()).hexdigest()
rc, out, _ = run_elf("gc_io2_session_token_hash_core", ["--derive", tok])
check(rc == 0 and out == exp_h, f"sess hash: {rc} {out}")
tests += 1
for bad in ["short", "bad token!!", "a" * 300]:
    rc, _, _ = run_elf("gc_io2_session_token_hash_core", ["--derive", bad])
    check(rc == 2, f"sess bad {bad[:12]}: {rc}")
    tests += 1

# 4. attachment_mime_allow
for args, exp_rc, exp_out in [
    (["png", "1024", "1048576"], 0, "ALLOW"),
    (["exe", "1024", "1048576"], 1, "DENY_EXT"),
    (["pdf", "0", "1048576"], 1, "DENY_EMPTY"),
    (["mp4", "2000000", "1048576"], 1, "DENY_SIZE"),
]:
    rc, out, _ = run_elf("gc_io2_attachment_mime_allow_core", ["--check"] + args)
    check(rc == exp_rc and out == exp_out, f"attach {args}: {rc} {out}")
    tests += 1

# 5. msg_envelope_validate
for args, exp_rc, exp_out in [
    (["16", "128", "4096", "1", "10", "5", "6"], 0, "OK"),
    (["0", "128", "4096", "0", "10", "5", "6"], 1, "ERR_ROOM_ID"),
    (["16", "0", "4096", "0", "10", "5", "6"], 1, "ERR_EMPTY"),
    (["16", "5000", "4096", "0", "10", "5", "6"], 1, "ERR_BODY_SIZE"),
    (["16", "128", "4096", "11", "10", "5", "6"], 1, "ERR_ATTACH_COUNT"),
    (["16", "128", "4096", "0", "10", "6", "6"], 1, "ERR_SEQ_REPLAY"),
]:
    rc, out, _ = run_elf("gc_io2_msg_envelope_validate_core", ["--check"] + args)
    check(rc == exp_rc and out == exp_out, f"msg env {args}: {rc} {out}")
    tests += 1

# 6. search_tok_norm
q = "  Green   CHAT\tWave2  "
exp_norm = "green chat wave2"
exp_qh = hashlib.sha256(exp_norm.encode()).hexdigest()
rc, out, _ = run_elf("gc_io2_search_tok_norm_core", ["--norm", q])
check(rc == 0 and out == f"{exp_qh} {exp_norm}", f"search norm: {rc} {out}")
tests += 1

# 7. lru_cache_evict
for args, exp in [
    (["100", "50", "200"], "INSERT 0"),
    (["180", "50", "200"], "EVICT 30"),
    (["0", "250", "200"], "SKIP_TOO_LARGE 0"),
]:
    rc, out, _ = run_elf("gc_io2_lru_cache_evict_core", ["--eval"] + args)
    check(rc == 0 and out == exp, f"lru {args}: {rc} {out}")
    tests += 1

# 8. fsync_coalesce
for args, exp in [
    (["0", "0", "9999", "65536", "64", "100"], "DEFER"),
    (["65536", "1", "0", "65536", "64", "100"], "FLUSH_BYTES"),
    (["100", "64", "0", "65536", "64", "100"], "FLUSH_OPS"),
    (["100", "1", "100", "65536", "64", "100"], "FLUSH_AGE"),
    (["100", "1", "50", "65536", "64", "100"], "DEFER"),
]:
    rc, out, _ = run_elf("gc_io2_fsync_coalesce_core", ["--decide"] + args)
    check(rc == 0 and out == exp, f"coalesce {args}: {rc} {out}")
    tests += 1

# 9. Gate symlink O_NOFOLLOW negative test
with tempfile.TemporaryDirectory() as td:
    fake_sums = os.path.join(td, "SHA256SUMS")
    real = os.path.join(td, "real.bin")
    sym = os.path.join(td, "sym.bin")
    open(real, "wb").write(b"wave2")
    os.symlink(real, sym)
    h = hashlib.sha256(b"wave2").hexdigest()
    open(fake_sums, "w").write(f"{h}  {sym}\n")
    rc, out, _ = run_elf("greenchat_io_wave2_suite_gate", ["--verify", fake_sums])
    check(rc == 1 and "GATE_FAIL" in out, f"gate symlink fail: {rc} {out}")
    tests += 1

# Benchmark: SHA-256 session token derivation + statx cache check (Node vs zero-libc ELF64)
def bench_cmd(cmd):
    t0 = time.perf_counter()
    p = subprocess.run(["strace", "-c"] + cmd, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    calls = 0
    for line in p.stderr.decode("utf-8", "replace").splitlines():
        parts = line.split()
        if parts and parts[-1] == "total":
            calls = int(parts[3])
    t1 = time.perf_counter()
    subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    wall_ms = (time.perf_counter() - t1) * 1000.0
    return round(wall_ms, 2), calls

node_js = f"const c=require('crypto');console.log(c.createHash('sha256').update('{tok}').digest('hex'));"
node_ms, node_sys = bench_cmd(["node", "-e", node_js])
elf_ms, elf_sys = bench_cmd(["env", "-i", "PATH=", os.path.join(DIR, "gc_io2_session_token_hash_core.elf"), "--derive", tok])

print(f"PARITY_AND_NEGATIVE_OK={tests}/{tests}")
print("BENCH_JSON=" + json.dumps({
    "op": "session_token_sha256_derive",
    "node_total_syscalls": node_sys,
    "elf_total_syscalls": elf_sys,
    "syscall_reduction_x": round(node_sys / max(elf_sys, 1), 1),
    "node_wall_ms": node_ms,
    "elf_wall_ms": elf_ms,
    "speedup_x": round(node_ms / max(elf_ms, 0.01), 1),
}))
