#!/usr/bin/env python3
import os
import re
import subprocess
import tempfile
import time

DIR = os.path.dirname(os.path.abspath(__file__))
BIN = os.path.join(DIR, "greenchat_finance_core.elf")
ENV = {}

def gs(args):
    return subprocess.run([BIN] + args, capture_output=True, env=ENV, timeout=10)

def node_eval(expr):
    r = subprocess.run(["node", "-e", f"console.log(({expr}).toString())"], capture_output=True, timeout=10)
    assert r.returncode == 0, f"node failed: {r.stderr.decode()}"
    return r.stdout.decode().strip()

def check(name, args, expect_rc, expect_out=None):
    r = gs(args)
    out = r.stdout.decode("utf-8", errors="replace").strip()
    assert r.returncode == expect_rc, f"{name}: rc={r.returncode} != {expect_rc} out={out!r} err={r.stderr!r}"
    if expect_out is not None:
        assert out == expect_out, f"{name}: out={out!r} != {expect_out!r}"

def main():
    passed = 0
    check("selftest", ["--selftest"], 0, "OK selftest=greenchat_finance_core cmds=19"); passed += 1

    # 1. notional vs Node BigInt (incl. >2^64 product)
    q, p = 1234567890123456789, 987654321098
    exp = node_eval(f"({q}n * {p}n) / 1000000000n")
    check("notional_big", ["notional", str(q), str(p)], 0, exp); passed += 1

    # 2. fee ceilDiv
    exp = node_eval("(10001n * 15n + 9999n) / 10000n")
    check("fee_ceil", ["fee", "10001", "15"], 0, exp); passed += 1
    check("fee_zero", ["fee", "10001", "0"], 0, "0"); passed += 1

    # 3. fiat-minor-to-nano exact & non-exact negative
    check("fiat_usd", ["fiat-minor-to-nano", "12345", "100"], 0, "123450000000"); passed += 1
    check("fiat_nonexact_deny", ["fiat-minor-to-nano", "100", "3"], 1); passed += 1

    # 4. fiat-nano-to-usd-nano ceilDiv
    exp = node_eval("(123450000000n * 1000000000n + 919999999n) / 920000000n")
    check("fiat_to_usd", ["fiat-nano-to-usd-nano", "123450000000", "920000000"], 0, exp); passed += 1

    # 5. apply-fx-markup
    exp = node_eval("1000000000n + ((1000000000n * 175n + 9999n) / 10000n)")
    check("fx_markup", ["apply-fx-markup", "1000000000", "175"], 0, exp); passed += 1

    # 6. card-fx composite
    fn = 10000 * 10**9 // 100
    un = (fn * 10**9 + 920000000 - 1) // 920000000
    gn = un + (un * 250 + 9999) // 10000
    check("card_fx", ["card-fx", "10000", "100", "920000000", "150", "100"], 0, f"{fn} {un} {gn}"); passed += 1

    # 7. split-pro-rata remainder conservation
    check("pro_rata", ["split-pro-rata", "100", "0", "1", "1", "1"], 0, "34 33 33"); passed += 1
    check("pro_rata_neg", ["split-pro-rata", "100", "5", "1", "1"], 2); passed += 1

    # 8. envelope-share-fixed
    check("env_mid", ["envelope-share-fixed", "1000", "3", "0", "0"], 0, "333"); passed += 1
    check("env_last", ["envelope-share-fixed", "1000", "3", "2", "666"], 0, "334"); passed += 1

    # 9-11. chain scale floor / ceil / exact
    check("c2n_floor", ["chain-to-nano-floor", "1234567890123456789", "18"], 0, "1234567890 123456789"); passed += 1
    check("c2n_ceil", ["chain-to-nano-ceil", "1234567890123456789", "18"], 0, "1234567891"); passed += 1
    check("n2c_ok", ["nano-to-chain-exact", "1234500000", "6"], 0, "1234500"); passed += 1
    check("n2c_deny", ["nano-to-chain-exact", "1234500001", "6"], 1); passed += 1

    # 12. withdrawal-fee-total
    check("wf_total_mark", ["withdrawal-fee-total", "1000000", "5000", "500"], 0, "1500000"); passed += 1
    check("wf_total_floor", ["withdrawal-fee-total", "100", "5000", "500"], 0, "500"); passed += 1

    # 13. split-fee (exact rational 25/150 = 1/6 for gcoin!)
    check("split_fee_gcn", ["split-fee", "gcoin", "150", "5000", "2000"], 0, "125 25"); passed += 1
    check("split_fee_ord", ["split-fee", "ordinary", "1000", "5000", "2000"], 0, "800 200"); passed += 1
    check("split_fee_demo", ["split-fee", "demo", "1000", "5000", "2000"], 0, "1000 0"); passed += 1

    # 14. split-withdrawal-fee (odd nano goes to buyback)
    check("swf_even", ["split-withdrawal-fee", "other", "150", "5000"], 0, "100 0 25 25"); passed += 1
    check("swf_odd", ["split-withdrawal-fee", "other", "151", "5000"], 0, "101 0 25 25"); passed += 1
    check("swf_demo", ["split-withdrawal-fee", "demo", "150", "5000"], 0, "0 150 0 0"); passed += 1

    # 15-16. exact_amount
    check("asset_notional", ["asset-notional-nano", "1500000000000000000", "18", "2500000000"], 0, "3750000000"); passed += 1
    check("rescale_up", ["rescale-exact", "1234", "6", "18"], 0, "1234000000000000"); passed += 1
    check("rescale_deny", ["rescale-exact", "12345", "9", "6"], 1); passed += 1

    # 17. backing-coverage
    check("bak_surplus", ["backing-coverage", "1200", "1000"], 0, "12000 0 SURPLUS"); passed += 1
    check("bak_deficit", ["backing-coverage", "900", "1000"], 1, "9000 100 DEFICIT"); passed += 1

    # 18. buyback-quote
    check("bb_buy", ["buyback-quote", "5000000000", "2000000000", "100000000"], 0, "2500000000 5000000000 0 BUY"); passed += 1
    check("bb_skip", ["buyback-quote", "50000000", "2000000000", "100000000"], 0, "0 0 50000000 SKIP_BELOW_MIN"); passed += 1

    # 19. portfolio-pnl (signed)
    check("pnl_pos", ["portfolio-pnl", "2000000000", "1500000000", "1000000000"], 0, "2000000000 500000000"); passed += 1
    check("pnl_neg", ["portfolio-pnl", "2000000000", "2500000000", "1000000000"], 0, "2000000000 -500000000"); passed += 1

    # Negative O_NOFOLLOW symlink check on --verify
    with tempfile.TemporaryDirectory() as td:
        sym = os.path.join(td, "SUMS_SYM")
        os.symlink(os.path.join(DIR, "SHA256SUMS"), sym)
        check("verify_symlink_deny", ["--verify", sym], 2); passed += 1

    # Hygiene
    entries = os.listdir(DIR)
    js_count = sum(1 for f in entries if f.endswith((".js", ".mjs")))
    bak_count = sum(1 for f in entries if ".mcpbackup." in f)
    assert js_count == 0 and bak_count == 0

    # Benchmark vs Node BigInt
    def bench(cmd):
        t0 = time.perf_counter()
        p = subprocess.run(["strace", "-f", "-c"] + cmd, capture_output=True)
        dt = (time.perf_counter() - t0) * 1000.0
        err = p.stderr.decode("utf-8", errors="replace")
        m = re.search(r"^\s*[\d.]+\s+[\d.]+\s+\d+\s+(\d+)\s+\d*\s*total\s*$", err, re.M)
        return dt, int(m.group(1)) if m else -1

    def wall(cmd):
        t0 = time.perf_counter()
        subprocess.run(cmd, capture_output=True)
        return (time.perf_counter() - t0) * 1000.0

    _, gs_sysc = bench([BIN, "card-fx", "10000", "100", "920000000", "150", "100"])
    _, nd_sysc = bench(["node", "-e", "const fn=10000n*1000000000n/100n;const un=(fn*1000000000n+919999999n)/920000000n;const gn=un+(un*250n+9999n)/10000n;console.log(`${fn} ${un} ${gn}`)"]);
    gw = wall([BIN, "card-fx", "10000", "100", "920000000", "150", "100"])
    nw = wall(["node", "-e", "const fn=10000n*1000000000n/100n;const un=(fn*1000000000n+919999999n)/920000000n;const gn=un+(un*250n+9999n)/10000n;console.log(`${fn} ${un} ${gn}`)"]);

    print(f"FINANCE_PARITY_AND_NEGATIVE_OK={passed}/{passed}")
    print(f"JS_MJS_COUNT={js_count} MCPBACKUP_COUNT={bak_count}")
    print(
        f"BENCH_CARD_FX gs_wall_ms={gw:.2f} node_wall_ms={nw:.2f} wall_speedup={nw/max(gw,0.01):.2f}x "
        f"gs_syscalls={gs_sysc} node_syscalls={nd_sysc} syscall_ratio={nd_sysc/max(gs_sysc,1):.2f}x"
    )

if __name__ == "__main__":
    main()
