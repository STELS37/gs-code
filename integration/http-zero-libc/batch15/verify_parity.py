#!/usr/bin/env python3
import ipaddress
import os
import subprocess
import sys

ELF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "gs_gc_batch15_validators.elf")
CLEAN_ENV = {"PATH": ""}

passed = 0
failed = 0

def run_elf(args, data=b""):
    return subprocess.run(
        [ELF] + args,
        input=data,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env=CLEAN_ENV,
    )

def check(name, cond, detail=""):
    global passed, failed
    if cond:
        passed += 1
    else:
        failed += 1
        print(f"FAIL {name}: {detail}", file=sys.stderr)

# 1. geo-parse-ip
ip_cases = [
    ("127.0.0.1", "1 4 2130706433 0 0 0"),
    ("  10.20.30.40  ", "1 4 169090600 0 0 0"),
    ("192.168.1.5%eth0", "1 4 3232235781 0 0 0"),
    ("::ffff:192.0.2.128", "1 4 3221226112 0 0 0"),
    ("::FFFF:8.8.8.8", "1 4 134744072 0 0 0"),
    ("::1", "1 6 0 0 0 1"),
    ("2001:db8::1", "1 6 536939960 0 0 1"),
    ("fe80::1%lo", "1 6 4269801472 0 0 1"),
    ("::ffff:10.0.0.1%eth0", "1 4 167772161 0 0 0"),
    ("2001:db8:0:0:0:0:192.0.2.1", "1 6 536939960 0 0 3221225985"),
    ("01.2.3.4", "0 0 0 0 0 0"),
    ("999.0.0.1", "0 0 0 0 0 0"),
    ("1.2.3", "0 0 0 0 0 0"),
    ("2001:db8:::1", "0 0 0 0 0 0"),
    ("2001::db8::1", "0 0 0 0 0 0"),
    ("", "0 0 0 0 0 0"),
    ("   ", "0 0 0 0 0 0"),
]
for i, (s, exp) in enumerate(ip_cases):
    r = run_elf(["geo-parse-ip", s])
    check(f"geo-parse-ip[{i}]", r.returncode == 0 and r.stdout.decode().strip() == exp,
          f"in={s!r} rc={r.returncode} got={r.stdout!r} exp={exp!r}")

# 2. geo-parse-cidr
cidr_cases = [
    ("10.20.30.40/8", "1 4 8 167772160 0 0 0"),
    ("192.168.1.99/24", "1 4 24 3232235776 0 0 0"),
    ("192.168.1.99", "1 4 32 3232235875 0 0 0"),
    ("192.168.1.99/0", "1 4 0 0 0 0 0"),
    ("192.168.1.99/", "1 4 0 0 0 0 0"),
    ("2001:db8:abcd::1/32", "1 6 32 536939960 0 0 0"),
    ("2001:db8::1/128", "1 6 128 536939960 0 0 1"),
    ("10.0.0.1/33", "0 0 0 0 0 0 0"),
    ("2001:db8::1/129", "0 0 0 0 0 0 0"),
    ("10.0.0.1/abc", "0 0 0 0 0 0 0"),
    ("", "0 0 0 0 0 0 0"),
]
for i, (s, exp) in enumerate(cidr_cases):
    r = run_elf(["geo-parse-cidr", s])
    check(f"geo-parse-cidr[{i}]", r.returncode == 0 and r.stdout.decode().strip() == exp,
          f"in={s!r} rc={r.returncode} got={r.stdout!r} exp={exp!r}")

# 3. geo-lookup-batch (first-match operator order)
batch_in = "\n".join([
    "3",
    "10 10.0.0.0/24",
    "20 10.0.0.0/8",
    "30 2001:db8::/32",
    "5",
    "10.0.0.42",
    "10.9.9.9",
    "::ffff:10.0.0.7",
    "2001:db8::dead:beef",
    "8.8.8.8",
]) + "\n"
r = run_elf(["geo-lookup-batch"], batch_in.encode("ascii"))
check("geo-lookup-batch", r.returncode == 0 and r.stdout.decode().splitlines() == ["10", "20", "10", "30", "0"],
      f"rc={r.returncode} got={r.stdout!r}")

# 4. utxo-select parity
def ref_utxo(vals, amount, fee_rate, dust, in_vb, out_vb, ov_vb):
    acc = 0
    for i, v in enumerate(vals):
        cnt = i + 1
        acc += v
        fwc = fee_rate * (ov_vb + cnt * in_vb + 2 * out_vb)
        fnc = fee_rate * (ov_vb + cnt * in_vb + 1 * out_vb)
        if acc - amount - fwc >= dust:
            return cnt * 4 + 1
        if 0 <= acc - amount - fnc < dust:
            return cnt * 4 + 2
    return 0

utxo_cases = [
    ([100000], 50000, 10, 546, 68, 31, 10),         # with change (1*4+1=5)
    ([10000, 20000], 15000, 10, 546, 68, 31, 10),   # 2 inputs with change (2*4+1=9)
    ([5000], 10000, 10, 546, 68, 31, 10),           # insufficient (0)
    ([], 1000, 10, 546, 68, 31, 10),                # empty (0)
    ([11200], 10000, 10, 546, 68, 31, 10),          # no change, dust absorbed (1*4+2=6)
]
for i, (vals, amt, fr, dust, ivb, ovb, ov) in enumerate(utxo_cases):
    exp = str(ref_utxo(vals, amt, fr, dust, ivb, ovb, ov))
    args = ["utxo-select", str(amt), str(fr), str(dust), str(ivb), str(ovb), str(ov)] + [str(v) for v in vals]
    r = run_elf(args)
    check(f"utxo-select[{i}]", r.returncode == 0 and r.stdout.decode().strip() == exp,
          f"rc={r.returncode} got={r.stdout!r} exp={exp!r}")
# Invalid utxo amount=0 -> -1
r = run_elf(["utxo-select", "0", "10", "546", "68", "31", "10", "1000"])
check("utxo-select-invalid", r.returncode == 0 and r.stdout.decode().strip() == "-1", f"got={r.stdout!r}")

# 5. sticker-cutout parity
def ref_blend(a, m):
    return (2 * a * m + 255) // 510

rgba = bytes([10, 20, 30, 255,  40, 50, 60, 128,  70, 80, 90, 0])
mask = bytes([128, 0, 255])
exp_rgba = bytearray(rgba)
vis = 0
chg = 0
for i, m in enumerate(mask):
    a = rgba[i * 4 + 3]
    nx = ref_blend(a, m)
    exp_rgba[i * 4 + 3] = nx
    if a > 0:
        vis += 1
    if a - nx > 32:
        chg += 1
r1 = run_elf(["sticker-apply-mask", rgba.hex(), mask.hex()])
check("sticker-apply-mask", r1.returncode == 0 and r1.stdout.decode().strip() == exp_rgba.hex(),
      f"got={r1.stdout!r} exp={exp_rgba.hex()!r}")
r2 = run_elf(["sticker-mask-stats", rgba.hex(), mask.hex()])
exp_stats = str(vis * 1073741824 + chg)
check("sticker-mask-stats", r2.returncode == 0 and r2.stdout.decode().strip() == exp_stats,
      f"got={r2.stdout!r} exp={exp_stats!r}")
# Mismatched lengths -> -1
r3 = run_elf(["sticker-mask-stats", "000000ff", "ffff"])
check("sticker-mask-stats-mismatch", r3.returncode == 0 and r3.stdout.decode().strip() == "-1", f"got={r3.stdout!r}")

# Exhaustive alpha_blend sample check on boundary pairs
for a in (0, 1, 127, 128, 254, 255):
    for m in (0, 1, 127, 128, 254, 255):
        px = bytes([0, 0, 0, a])
        mk = bytes([m])
        rr = run_elf(["sticker-apply-mask", px.hex(), mk.hex()])
        exp_px = bytes([0, 0, 0, ref_blend(a, m)]).hex()
        check(f"blend_{a}_{m}", rr.returncode == 0 and rr.stdout.decode().strip() == exp_px,
              f"got={rr.stdout!r} exp={exp_px!r}")

# 6. guard-rpc opcodes 1..8 + unknown op
rpc_cases = [
    ([1, 127, 0, 0, 1, 0], "0 1 0 0 0"),       # loopback forbidden
    ([1, 169, 254, 169, 254, 0], "0 1 0 0 0"), # link-local forbidden
    ([1, 8, 8, 8, 8, 0], "0 0 0 0 0"),         # public allowed
    ([2, 1, 15000, 0, 0, 0], "0 12500 2500 0 0"), # fee_split cls=1
    ([2, 2, 10000, 0, 0, 0], "0 8000 2000 0 0"),  # fee_split cls=2
    ([2, 3, 500, 0, 0, 0], "0 500 0 0 0"),        # fee_split cls=3
    ([3, 100, 50, 90, 1, 0], "0 1 3 0 0"),     # yield tier 3
    ([3, 100, 50, 30, 1, 1], "0 0 0 1 0"),     # yield suspended
    ([4, 10, 50, 5, 100, 10000], "0 1 15 5000 0"), # evm ok
    ([4, 50, 10, 5, 100, 10000], "0 0 0 0 0"),     # evm maxF < baseF
    ([5, 1, 1, 1000, 500, 0], "0 1 0 1000 0"),     # econ par swap
    ([5, 1, 0, 1000, 250, 0], "0 0 25 975 0"),     # econ 2.5% fee
    ([5, 1, 0, 1000, 10001, 0], "1 0 0 0 0"),      # econ bad bp
    ([6, 1, 100, 100, 5000, 1024], "0 1 1 0 0"),   # social video ok
    ([6, 2, 100, 3000, 1000, 1024], "0 0 0 0 0"),  # social bad aspect
    ([7, 0, 1, 1, 0, 0], "0 0 0 1 0"),         # notify hidden
    ([7, 2, 1, 1, 0, 0], "0 1 1 0 0"),         # notify full
    ([8, 12, 3600, 1, 0, 0], "0 1 0 0 0"),     # offgrid valid
    ([8, 3, 3600, 1, 0, 0], "0 0 0 0 0"),      # offgrid too short
    ([99, 0, 0, 0, 0, 0], "1 0 0 0 0"),        # unknown opcode -> status 1
]
for i, (args, exp) in enumerate(rpc_cases):
    r = run_elf(["guard-rpc"] + [str(x) for x in args])
    check(f"guard-rpc[{i}]", r.returncode == 0 and r.stdout.decode().strip() == exp,
          f"args={args} rc={r.returncode} got={r.stdout!r} exp={exp!r}")

# 7. Negative fail-closed CLI tests
neg_cases = [
    ([], b""),
    (["unknown-cmd"], b""),
    (["geo-parse-ip"], b""),
    (["geo-parse-cidr", "10.0.0.1/8", "extra"], b""),
    (["geo-lookup-batch", "extra"], b""),
    (["utxo-select", "1", "2"], b""),
    (["sticker-mask-stats", "zz", "00"], b""),
    (["guard-rpc", "1", "2", "3"], b""),
]
for i, (args, data) in enumerate(neg_cases):
    r = run_elf(args, data)
    check(f"neg[{i}]", r.returncode != 0, f"expected nonzero rc for {args}, got {r.returncode}")

total = passed + failed
print(f"PARITY_RESULT {passed}/{total} PASS (failed={failed})")
sys.exit(0 if failed == 0 else 1)
