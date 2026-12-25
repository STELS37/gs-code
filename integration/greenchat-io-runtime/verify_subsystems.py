#!/usr/bin/env python3
import hashlib
import hmac
import json
import os
import re
import stat
import subprocess
import tempfile
import time
from pathlib import Path

DIR = Path(__file__).resolve().parent
BIN = str(DIR / "greenchat_subsystems_core.elf")
ENV = {"PATH": ""}

passed = 0
total = 0

def run_gs(*args):
    return subprocess.run([BIN, *args], env=ENV, capture_output=True, text=True)

def check(name, cond, detail=""):
    global passed, total
    total += 1
    if not cond:
        raise AssertionError(f"FAIL {name}: {detail}")
    passed += 1

def run_node(js):
    r = subprocess.run(["node", "-e", js], capture_output=True, text=True, check=True)
    return r.stdout.strip()

# 1. selftest
r = run_gs("--selftest")
check("selftest", r.returncode == 0 and "OK selftest=greenchat_subsystems_core" in r.stdout, r.stdout + r.stderr)

# 2. pow-clz & pow-verify parity vs node:crypto
for salt, nonce in [("0123456789abcdef", "abc123"), ("deadbeef00112233", "0")]:
    dig = hashlib.sha256(f"{salt}:{nonce}".encode()).hexdigest()
    lzb_node = int(run_node(f"""
const b = Buffer.from('{dig}', 'hex');
let n = 0;
for (const x of b) {{ if (x === 0) {{ n += 8; continue; }} n += Math.clz32(x) - 24; break; }}
console.log(n);
"""))
    r = run_gs("pow-clz", dig)
    check(f"pow-clz {salt}", r.returncode == 0 and int(r.stdout.strip()) == lzb_node, r.stdout)

# Find a real nonce with >= 8 leading zero bits
salt = "cafebabe12345678"
good_nonce = None
for n in range(10000):
    d = hashlib.sha256(f"{salt}:{n}".encode()).digest()
    if d[0] == 0:
        good_nonce = str(n)
        break
assert good_nonce is not None
r = run_gs("pow-verify", salt, good_nonce, "8")
check("pow-verify ok", r.returncode == 0 and r.stdout.startswith("OK "), r.stdout)
r = run_gs("pow-verify", salt, "not-a-zero", "24")
check("pow-verify fail-closed", r.returncode == 1 and r.stdout.startswith("FAIL "), r.stdout)
r = run_gs("pow-verify", "BAD_SALT", "1", "4")
check("pow-verify bad-salt", r.returncode == 1, r.stdout + r.stderr)

# 3. totp-code & totp-verify parity vs RFC 6238 / Node HMAC-SHA1
b32 = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"  # "12345678901234567890"
for at_sec in [59, 1111111109, 1234567890, 2000000000]:
    expected = run_node(f"""
const crypto = require('node:crypto');
const key = Buffer.from('12345678901234567890');
const buf = Buffer.alloc(8);
buf.writeBigUInt64BE(BigInt(Math.floor({at_sec}/30)));
const h = crypto.createHmac('sha1', key).update(buf).digest();
const o = h[h.length - 1] & 0x0f;
const b = ((h[o]&0x7f)<<24)|((h[o+1]&0xff)<<16)|((h[o+2]&0xff)<<8)|(h[o+3]&0xff);
console.log(String(b % 1000000).padStart(6, '0'));
""")
    r = run_gs("totp-code", b32, str(at_sec))
    check(f"totp-code {at_sec}", r.returncode == 0 and r.stdout.strip() == expected, f"{r.stdout.strip()} != {expected}")
    rv = run_gs("totp-verify", b32, expected, "1", str(at_sec))
    check(f"totp-verify {at_sec}", rv.returncode == 0 and rv.stdout.strip() == f"OK {at_sec // 30}", rv.stdout)

# Verify wrong code rejected
rv = run_gs("totp-verify", b32, "000000", "0", "59")
check("totp-verify reject wrong", rv.returncode == 1 and rv.stdout.strip() == "FAIL", rv.stdout)

# 4. secret-file-check (valid 0600, bad mode 0644, symlink O_NOFOLLOW)
with tempfile.TemporaryDirectory() as td:
    good = Path(td) / "sec.key"
    good.write_bytes(b"supersecret\n")
    os.chmod(good, 0o600)
    r = run_gs("secret-file-check", str(good))
    check("secret-file valid 0600", r.returncode == 0 and r.stdout.strip() == "OK 11", r.stdout)

    badmode = Path(td) / "bad.key"
    badmode.write_bytes(b"supersecret\n")
    os.chmod(badmode, 0o644)
    r = run_gs("secret-file-check", str(badmode))
    check("secret-file reject 0644", r.returncode == 1 and r.stdout.strip() == "REJECT", r.stdout)

    sym = Path(td) / "sym.key"
    sym.symlink_to(good)
    r = run_gs("secret-file-check", str(sym))
    check("secret-file reject symlink", r.returncode == 1 and r.stdout.strip() == "REJECT", r.stdout)

# 5. ratelimit
r = run_gs("ratelimit-limit", "api_ingress")
check("ratelimit-limit api_ingress", r.returncode == 0 and r.stdout.strip() == "6000 10", r.stdout)
r = run_gs("ratelimit-refill", "5000", "2500", "20", "10")
check("ratelimit-refill", r.returncode == 0 and r.stdout.strip() == "10000", r.stdout)
r = run_gs("ratelimit-refill", "5000", "-500", "20", "10")
check("ratelimit-refill neg-elapsed", r.returncode == 0 and r.stdout.strip() == "5000", r.stdout)
r = run_gs("ratelimit-ttl", "20", "10", "0")
check("ratelimit-ttl empty", r.returncode == 0 and r.stdout.strip() == "10000", r.stdout)
r = run_gs("ratelimit-ttl", "20", "10", "20000")
check("ratelimit-ttl full", r.returncode == 0 and r.stdout.strip() == "1", r.stdout)

# 6. reaction-normalize & reaction-page-int
r = run_gs("reaction-normalize", "👍")
check("reaction ok", r.returncode == 0 and r.stdout.strip() == "OK 1", r.stdout)
r = run_gs("reaction-normalize", "a\u202eb")
check("reaction reject bidi", r.returncode == 1 and r.stdout.strip() == "REJECT", r.stdout)
r = run_gs("reaction-page-int", "offset", "null", "0", "1")
check("reaction-page-int null", r.returncode == 0 and r.stdout.strip() == "0", r.stdout)
r = run_gs("reaction-page-int", "limit", "0", "50", "0")
check("reaction-page-int reject 0", r.returncode == 1 and r.stdout.strip() == "REJECT", r.stdout)

# 7. pay-limit
r = run_gs("pay-limit", "2", "DAILY")
check("pay-limit L2 DAILY", r.returncode == 0 and r.stdout.strip() == "50000000000000", r.stdout)
r = run_gs("pay-limit", "99", "TX")
check("pay-limit fallback L0 TX", r.returncode == 0 and r.stdout.strip() == "200000000000", r.stdout)

# 8. solvency Merkle-sum parity vs SHA-256
lc = "a" * 64
empty_exp = hashlib.sha256(
    b'GREENCHAT-SOLVENCY-LIABILITY-EMPTY-V1\n{"version":1,"asset_id":"GUSD"}'
).hexdigest()
r = run_gs("solvency-empty", "GUSD")
check("solvency-empty", r.returncode == 0 and r.stdout.strip() == f"{empty_exp} 0", r.stdout)

leaf_exp = hashlib.sha256(
    (f'GREENCHAT-SOLVENCY-LIABILITY-LEAF-V1\n{{"version":1,"asset_id":"GUSD","leaf_commitment":"{lc}","amount_nano":"123456789000"}}').encode()
).hexdigest()
r = run_gs("solvency-leaf", "GUSD", lc, "123456789000")
check("solvency-leaf", r.returncode == 0 and r.stdout.strip() == f"{leaf_exp} 123456789000", r.stdout)

node_exp = hashlib.sha256(
    (f'GREENCHAT-SOLVENCY-LIABILITY-NODE-V1\n{{"left_hash":"{leaf_exp}","left_sum_nano":"100","right_hash":"{empty_exp}","right_sum_nano":"50"}}').encode()
).hexdigest()
r = run_gs("solvency-node", leaf_exp, "100", empty_exp, "50")
check("solvency-node", r.returncode == 0 and r.stdout.strip() == f"{node_exp} 150", r.stdout)

unary_exp = hashlib.sha256(
    (f'GREENCHAT-SOLVENCY-LIABILITY-UNARY-V1\n{{"child_hash":"{node_exp}","child_sum_nano":"150"}}').encode()
).hexdigest()
r = run_gs("solvency-unary", node_exp, "150")
check("solvency-unary", r.returncode == 0 and r.stdout.strip() == f"{unary_exp} 150", r.stdout)

# 9. username, msg-kind-mime, msg-physical-kind, msg-draft-gen
r = run_gs("username-check", "Alice_42")
check("username ok", r.returncode == 0 and r.stdout.strip() == "OK alice_42", r.stdout)
r = run_gs("username-check", "greenchat_news")
check("username reserved prefix", r.returncode == 1 and r.stdout.strip() == "RESERVED", r.stdout)
r = run_gs("username-check", "ab")
check("username short", r.returncode == 1 and r.stdout.strip() == "INVALID", r.stdout)

r = run_gs("msg-kind-mime", "photo", "IMAGE/PNG")
check("msg-kind-mime ok", r.returncode == 0 and r.stdout.strip() == "OK", r.stdout)
r = run_gs("msg-kind-mime", "photo", "application/pdf")
check("msg-kind-mime reject", r.returncode == 1 and r.stdout.strip() == "REJECT", r.stdout)
r = run_gs("msg-physical-kind", "audio")
check("msg-physical-kind audio", r.returncode == 0 and r.stdout.strip() == "file", r.stdout)
r = run_gs("msg-draft-gen", "  gen_1  ")
check("msg-draft-gen ok", r.returncode == 0 and r.stdout.strip() == "OK gen_1", r.stdout)

# 10. netguard-ip (IPv4 + IPv6 + transition + fail-closed)
for ip, allow in [
    ("8.8.8.8", True),
    ("1.1.1.1", True),
    ("127.0.0.1", False),
    ("10.0.0.1", False),
    ("169.254.169.254", False),
    ("172.16.5.4", False),
    ("192.168.1.1", False),
    ("100.64.0.1", False),
    ("203.0.113.5", False),
    ("::1", False),
    ("::", False),
    ("fe80::1", False),
    ("fc00::1", False),
    ("2001:db8::1", False),
    ("::ffff:127.0.0.1", False),
    ("::ffff:8.8.8.8", True),
    ("2002:7f00:0001::1", False),
    ("2002:0808:0808::1", True),
    ("2606:4700:4700::1111", True),
    ("not-an-ip", False),
]:
    r = run_gs("netguard-ip", ip)
    if allow:
        check(f"netguard ALLOW {ip}", r.returncode == 0 and r.stdout.strip() == "ALLOW", r.stdout)
    else:
        check(f"netguard FORBIDDEN {ip}", r.returncode == 1 and r.stdout.strip() == "FORBIDDEN", r.stdout)

# 11. ops-lock-timeout
r = run_gs("ops-lock-timeout", "120")
check("ops-lock-timeout 120", r.returncode == 0 and r.stdout.strip() == "120", r.stdout)
r = run_gs("ops-lock-timeout", "99999")
check("ops-lock-timeout clamp", r.returncode == 0 and r.stdout.strip() == "600", r.stdout)

# 12. --verify symlink rejection (O_NOFOLLOW)
with tempfile.TemporaryDirectory() as td:
    real = Path(td) / "real.sums"
    real.write_text("0" * 64 + "  missing\n")
    sym = Path(td) / "sym.sums"
    sym.symlink_to(real)
    r = run_gs("--verify", str(sym))
    check("verify reject symlink", r.returncode != 0, r.stdout + r.stderr)

# 13. Hygiene check
js_cnt = sum(1 for p in DIR.rglob("*") if p.is_file() and p.suffix in (".js", ".mjs"))
bak_cnt = sum(1 for p in DIR.rglob("*") if p.is_file() and ".mcpbackup" in p.name)
check("hygiene js/mjs", js_cnt == 0, str(js_cnt))
check("hygiene mcpbackup", bak_cnt == 0, str(bak_cnt))

# 14. Wall-clock & strace -c benchmark: TOTP RFC 6238 vs Node crypto
t0 = time.perf_counter()
for _ in range(10):
    run_gs("totp-code", b32, "1234567890")
gs_ms = (time.perf_counter() - t0) * 1000.0 / 10.0

t0 = time.perf_counter()
for _ in range(5):
    run_node("""
const crypto = require('node:crypto');
const key = Buffer.from('12345678901234567890');
const buf = Buffer.alloc(8);
buf.writeBigUInt64BE(BigInt(Math.floor(1234567890/30)));
const h = crypto.createHmac('sha1', key).update(buf).digest();
const o = h[h.length - 1] & 0x0f;
const b = ((h[o]&0x7f)<<24)|((h[o+1]&0xff)<<16)|((h[o+2]&0xff)<<8)|(h[o+3]&0xff);
console.log(String(b % 1000000).padStart(6, '0'));
""")
node_ms = (time.perf_counter() - t0) * 1000.0 / 5.0

def count_syscalls(cmd, env=None):
    full = ["/usr/bin/strace", "-c", *cmd]
    if env is not None:
        full = ["/usr/bin/strace", "-c", "/usr/bin/env", "-i", "PATH=", *cmd]
    sr = subprocess.run(full, capture_output=True, text=True)
    for line in sr.stderr.splitlines():
        m = re.search(r"100\.00\s+[\d.]+\s+\d+\s+(\d+)\s+total", line)
        if m:
            return int(m.group(1))
    return -1

gs_sc = count_syscalls([BIN, "totp-code", b32, "1234567890"], env=ENV)
node_sc = count_syscalls(["node", "-e", "const c=require('node:crypto');const b=Buffer.alloc(8);b.writeBigUInt64BE(41152263n);console.log(c.createHmac('sha1',Buffer.from('12345678901234567890')).update(b).digest('hex'));"])

print(f"SUBSYSTEMS_PARITY_AND_NEGATIVE_OK={passed}/{total}")
print(f"JS_MJS_COUNT={js_cnt} MCPBACKUP_COUNT={bak_cnt}")
print(f"BENCH_TOTP gs_wall_ms={gs_ms:.2f} node_wall_ms={node_ms:.2f} wall_speedup={node_ms/gs_ms:.2f}x gs_syscalls={gs_sc} node_syscalls={node_sc} syscall_ratio={node_sc/gs_sc:.2f}x")
