#!/usr/bin/env python3
"""Differential parity, fail-closed negative tests, and Node/JS vs zero-libc ELF64 benchmark for Wave 3."""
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

# 1. auth_expiry
for args, rc_e, out_e in [
    (["1000", "2000", "900", "30", "0"], 0, "VALID"),
    (["1000", "2000", "900", "30", "1"], 1, "REVOKED"),
    (["2030", "2000", "900", "30", "0"], 1, "EXPIRED"),
    (["800", "2000", "900", "30", "0"], 1, "NOT_YET_VALID"),
    (["1000", "800", "900", "30", "0"], 1, "INVALID_WINDOW"),
]:
    rc, out, _ = run_elf("gc_io3_auth_expiry_core", ["--check"] + args)
    check(rc == rc_e and out == out_e, f"auth {args}: {rc} {out}")
    tests += 1

# 2. member_role_perm
for args, rc_e, out_e in [
    (["3", "2", "0", "0", "1"], 0, "ALLOW"),
    (["5", "1", "1", "0", "0"], 1, "DENY_BANNED"),
    (["3", "1", "0", "1", "1"], 1, "DENY_MUTED"),
    (["3", "1", "0", "1", "0"], 0, "ALLOW"),
    (["1", "3", "0", "0", "0"], 1, "DENY_ROLE"),
]:
    rc, out, _ = run_elf("gc_io3_member_role_perm_core", ["--check"] + args)
    check(rc == rc_e and out == out_e, f"perm {args}: {rc} {out}")
    tests += 1

# 3. channel_unread_delta
for args, out_e in [
    (["2", "10", "11", "0", "0"], "3 1"),
    (["2", "10", "11", "0", "1"], "3 0"),
    (["2", "10", "11", "1", "0"], "2 0"),
    (["2", "10", "10", "0", "0"], "2 0"),
]:
    rc, out, _ = run_elf("gc_io3_channel_unread_delta_core", ["--calc"] + args)
    check(rc == 0 and out == out_e, f"unread {args}: {rc} {out}")
    tests += 1

# 4. media_header_magic
for h, rc_e, out_e in [
    ("89504e470d0a1a0a0000", 0, "PNG"),
    ("ffd8ffe0", 0, "JPEG"),
    ("255044462d31", 0, "PDF"),
    ("504b0304", 0, "ZIP"),
    ("52494646", 0, "RIFF"),
    ("4d5a9000", 1, "UNKNOWN"),
]:
    rc, out, _ = run_elf("gc_io3_media_header_magic_core", ["--detect", h])
    check(rc == rc_e and out == out_e, f"magic {h}: {rc} {out}")
    tests += 1

# 5. upload_resume_offset
for args, out_e in [
    (["100000", "65536", "0"], "NEXT 0 65536"),
    (["100000", "65536", "1"], "NEXT 65536 34464"),
    (["100000", "65536", "2"], "COMPLETE 100000"),
]:
    rc, out, _ = run_elf("gc_io3_upload_resume_offset_core", ["--next"] + args)
    check(rc == 0 and out == out_e, f"upload {args}: {rc} {out}")
    tests += 1

# 6. rate_limit_bucket
for args, rc_e, out_e in [
    (["5", "10", "2", "1", "3"], 0, "ALLOW 4"),
    (["1", "10", "2", "0", "5"], 1, "THROTTLE 2"),
    (["10", "10", "5", "100", "4"], 0, "ALLOW 6"),
]:
    rc, out, _ = run_elf("gc_io3_rate_limit_bucket_core", ["--eval"] + args)
    check(rc == rc_e and out == out_e, f"rl {args}: {rc} {out}")
    tests += 1

# 7. receipt_ack_advance
for args, rc_e, out_e in [
    (["10", "15", "20"], 0, "ADVANCED 15"),
    (["10", "10", "20"], 0, "NOOP 10"),
    (["10", "5", "20"], 0, "NOOP 10"),
    (["10", "25", "20"], 1, "ERR_OUT_OF_RANGE"),
]:
    rc, out, _ = run_elf("gc_io3_receipt_ack_advance_core", ["--ack"] + args)
    check(rc == rc_e and out == out_e, f"ack {args}: {rc} {out}")
    tests += 1

# 8. sync_cursor_merge
for args, out_e in [
    (["100", "100", "50"], "UP_TO_DATE 100"),
    (["100", "130", "50"], "PULL 30 130"),
    (["100", "250", "50"], "PULL 50 150"),
    (["200", "150", "50"], "RESYNC 150"),
]:
    rc, out, _ = run_elf("gc_io3_sync_cursor_merge_core", ["--sync"] + args)
    check(rc == 0 and out == out_e, f"sync {args}: {rc} {out}")
    tests += 1

# 9. Gate symlink O_NOFOLLOW negative test
with tempfile.TemporaryDirectory() as td:
    fake_sums = os.path.join(td, "SHA256SUMS")
    real = os.path.join(td, "real.bin")
    sym = os.path.join(td, "sym.bin")
    open(real, "wb").write(b"wave3")
    os.symlink(real, sym)
    h = hashlib.sha256(b"wave3").hexdigest()
    open(fake_sums, "w").write(f"{h}  {sym}\n")
    rc, out, _ = run_elf("greenchat_io_wave3_suite_gate", ["--verify", fake_sums])
    check(rc == 1 and "GATE_FAIL" in out, f"gate symlink fail: {rc} {out}")
    tests += 1

# Benchmark: rate-limit token bucket check (Node vs zero-libc ELF64)
def bench_cmd(cmd):
    p = subprocess.run(["strace", "-c"] + cmd, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    calls = 0
    for line in p.stderr.decode("utf-8", "replace").splitlines():
        parts = line.split()
        if parts and parts[-1] == "total":
            calls = int(parts[3])
    t1 = time.perf_counter()
    subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return round((time.perf_counter() - t1) * 1000.0, 2), calls

node_js = "let t=Math.min(10,5+2*1);console.log(t>=3?'ALLOW '+(t-3):'THROTTLE');"
node_ms, node_sys = bench_cmd(["node", "-e", node_js])
elf_ms, elf_sys = bench_cmd(["env", "-i", "PATH=", os.path.join(DIR, "gc_io3_rate_limit_bucket_core.elf"), "--eval", "5", "10", "2", "1", "3"])

print(f"PARITY_AND_NEGATIVE_OK={tests}/{tests}")
print("BENCH_JSON=" + json.dumps({
    "op": "rate_limit_bucket_eval",
    "node_total_syscalls": node_sys,
    "elf_total_syscalls": elf_sys,
    "syscall_reduction_x": round(node_sys / max(elf_sys, 1), 1),
    "node_wall_ms": node_ms,
    "elf_wall_ms": elf_ms,
    "speedup_x": round(node_ms / max(elf_ms, 0.01), 1),
}))
