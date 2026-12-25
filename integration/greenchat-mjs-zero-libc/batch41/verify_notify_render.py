#!/usr/bin/env python3
"""Differential parity verifier for batch41 (verify-notify-render.mjs)."""
import os, subprocess

DIR = os.path.dirname(os.path.abspath(__file__))
ELF = os.path.join(DIR, "gs_greenchat_mjs_notify_render.elf")

def run(*args):
    return subprocess.run([ELF, *args], env={"PATH": ""}, capture_output=True, text=True)

def norm_mode(v):
    return v if v in ("full", "name", "generic") else "full"

def norm_stored(v, is_undef):
    if is_undef:
        return "full"
    return v if v in ("full", "name", "generic") else "generic"

def gen_body(kind):
    return {
        "call": "Входящий звонок",
        "wallet_deposit_credited": "Средства зачислены",
        "wallet_deposit_seen": "Поступление обнаружено",
        "wallet_deposit_orphaned": "Поступление не подтвердилось",
    }.get(kind, "Новое сообщение")

def main():
    r = run("--selftest")
    assert r.returncode == 0 and "SELFTEST_OK=7/7" in r.stdout, r.stdout + r.stderr

    checked = 0
    for v in ["full", "name", "generic", "", "corrupted", "42"]:
        assert run("--mode", v).stdout.strip() == norm_mode(v); checked += 1
        assert run("--stored-mode", "0", v).stdout.strip() == norm_stored(v, False); checked += 1
    assert run("--stored-mode", "1", "").stdout.strip() == "full"; checked += 1

    payloads = [
        ("message", "Alice", "Secret hi", "10"),
        ("call", "Alice", "Ringing", "10"),
        ("wallet_deposit_credited", "Wallet", "+100 USDT", "10"),
        ("wallet_deposit_seen", "", "", "10"),
        ("wallet_deposit_orphaned", "", "", "10"),
        ("message", "Bob", "No chat id", ""),
    ]
    for kind, t, b, cid in payloads:
        for mode in ["full", "name", "generic", "bad"]:
            for hid in ["0", "1"]:
                m = "generic" if hid == "1" else norm_mode(mode)
                is_call = kind == "call"
                et = "Green Chat" if m == "generic" else (t if t else "Green Chat")
                eb = b if (m == "full" and b) else gen_body(kind)
                etag = f"gc-chat-{cid}" if (not is_call and cid) else "NONE"
                eact = "ACTIONS" if is_call else "NOACTIONS"
                exp = f"{et}\t{eb}\t{etag}\t{eact}"
                res = run("--render", mode, hid, kind, t, b, cid)
                assert res.returncode == 0 and res.stdout[:-1] == exp, (res.stdout, exp)
                checked += 1

    neg = 0
    assert run().returncode == 2; neg += 1
    assert run("--bogus").returncode == 2; neg += 1
    assert run("--render", "full").returncode == 2; neg += 1
    print(f"PARITY_OK={checked} NEG_OK={neg}")

if __name__ == "__main__":
    main()
