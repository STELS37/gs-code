#!/usr/bin/env python3
import os, re, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_chain_destination.elf")

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def check_text(val, pres, max_len):
    if not pres: return (0, "")
    s = val.strip()
    if not s or len(s) > max_len or any(ord(c) < 0x20 or ord(c) == 0x7f for c in s):
        return (-1, "")
    return (1, s)

def ref_eval(ap, addr, idx, mp, memo, tp, tag, qp, qr):
    ar, a = check_text(addr, ap, 256)
    if ar != 1: return "ERR_ADDR"
    if idx < 0: return "ERR_INDEX"
    mr, m = check_text(memo, mp, 256)
    if mr == -1: return "ERR_MEMO"
    tr, t = check_text(tag, tp, 128)
    if tr == -1: return "ERR_TAG"
    if mr == 1 and tr == 1: return "ERR_BOTH"
    if tr == 1 and not re.fullmatch(r"0|[1-9][0-9]{0,19}", t): return "ERR_TAG_FMT"
    qrr, q = check_text(qr, qp, 1024)
    if qrr == -1: return "ERR_QR"
    if mr == 1: return "OK_MEMO_QR" if qrr == 1 else "OK_MEMO_NULLQR"
    if tr == 1: return "OK_TAG_QR" if qrr == 1 else "OK_TAG_NULLQR"
    if qrr == 1 and q != a: return "OK_QR"
    return "OK"

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=6/6" in r.stdout, r.stdout + r.stderr
    cases = [
        (1, "0x71C7656EC7ab88b098defB751B7401B5f6d8976F", 0, 0, "", 0, "", 0, ""),
        (1, "  0x71C7656EC7ab88b098defB751B7401B5f6d8976F  ", 42, 0, "", 0, "", 1, "ethereum:0x71C7"),
        (1, "0xabc", 1, 0, "", 0, "", 1, "0xabc"),
        (1, "EQD123", 3, 1, "user-991", 0, "", 0, ""),
        (1, "EQD123", 3, 1, "  user-991  ", 0, "", 1, "ton://transfer/EQD123?text=user-991"),
        (1, "rDsbeomae4FXwgQTJp9Rs64Qg9vDiTCdBv", 0, 0, "", 1, "0", 0, ""),
        (1, "rDsbeomae4FXwgQTJp9Rs64Qg9vDiTCdBv", 0, 0, "", 1, "1234567890", 0, ""),
        (1, "rDsbeomae4FXwgQTJp9Rs64Qg9vDiTCdBv", 0, 0, "", 1, "99999999999999999999", 0, ""),
        (1, "rDsbeomae4FXwgQTJp9Rs64Qg9vDiTCdBv", 0, 0, "", 1, "100000000000000000000", 0, ""),
        (1, "rDsbeomae4FXwgQTJp9Rs64Qg9vDiTCdBv", 0, 0, "", 1, "01", 0, ""),
        (1, "rDsbeomae4FXwgQTJp9Rs64Qg9vDiTCdBv", 0, 0, "", 1, "-1", 0, ""),
        (1, "rDsbeomae4FXwgQTJp9Rs64Qg9vDiTCdBv", 0, 0, "", 1, "12a", 0, ""),
        (1, "rDsbeomae4FXwgQTJp9Rs64Qg9vDiTCdBv", 0, 1, "m", 1, "1", 0, ""),
        (1, "", 0, 0, "", 0, "", 0, ""),
        (1, "   ", 0, 0, "", 0, "", 0, ""),
        (0, "", 0, 0, "", 0, "", 0, ""),
        (1, "0x1\n2", 0, 0, "", 0, "", 0, ""),
        (1, "0x1\x7f2", 0, 0, "", 0, "", 0, ""),
        (1, "a" * 257, 0, 0, "", 0, "", 0, ""),
        (1, "a" * 256, 0, 0, "", 0, "", 0, ""),
        (1, "0x1", -1, 0, "", 0, "", 0, ""),
        (1, "EQ1", 0, 1, "m" * 257, 0, "", 0, ""),
        (1, "EQ1", 0, 1, "m" * 256, 0, "", 0, ""),
        (1, "0x1", 0, 0, "", 0, "", 1, "q" * 1025),
        (1, "0x1", 0, 0, "", 0, "", 1, "q" * 1024),
        (1, "0x1", 0, 0, "", 0, "", 1, "q\r\n"),
        (1, "EQ1", 0, 1, "   ", 0, "", 0, ""),
        (1, "r1", 0, 0, "", 1, "   ", 0, ""),
    ]
    parity = 0
    for c in cases:
        ap, addr, idx, mp, memo, tp, tag, qp, qr = c
        r = run("--eval", str(ap), addr, str(idx), str(mp), memo, str(tp), tag, str(qp), qr)
        assert r.returncode == 0, r.stderr
        exp = ref_eval(*c)
        assert r.stdout.strip() == exp, (parity, r.stdout.strip(), exp)
        parity += 1
    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--eval", "1", "a").returncode == 2; neg += 1
    assert run("--eval", "bad", "a", "0", "0", "", "0", "", "0", "").returncode == 2; neg += 1
    print(f"PARITY_OK={parity} NEG_OK={neg}")

if __name__ == "__main__":
    main()
