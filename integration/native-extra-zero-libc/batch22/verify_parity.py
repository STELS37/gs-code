#!/usr/bin/env python3
import json
import subprocess
import sys
from pathlib import Path

DIR = Path(__file__).resolve().parent
ELF = DIR / "native_settle_fee_gate.elf"


def run_elf(*args):
    return subprocess.run(
        [str(ELF), *args],
        env={"PATH": ""},
        capture_output=True,
        text=True,
        check=False,
    )


def main():
    st = run_elf("--selftest")
    assert st.returncode == 0, f"selftest failed: {st.stdout} {st.stderr}"
    st_obj = json.loads(st.stdout)
    assert st_obj["ok"] is True and st_obj["selftest"] == "13/13"

    # Differential parity cases from verify-v12-evolution.mjs + exact tier boundaries
    cases = [
        (7, 8, 10, 20, True),
        (7, 8, 100, 50, True),
        (7, 8, 400, 200, True),
        (7, 8, 10 ** 30, 10 ** 29, True),
        (7, 8, 100, 50, False),
        (7, 8, 0, 99, True),
        (7, 8, 50, 50, True),
        (7, 8, 250, 249, True),
        (7, 8, 250, 250, True),
    ]
    for net, fee, a, b, enforced in cases:
        res = run_elf("--settle", str(net), str(fee), str(a), str(b), "true" if enforced else "false")
        assert res.returncode == 0, f"settle failed: {res.stdout} {res.stderr}"
        obj = json.loads(res.stdout)
        assert obj["ok"] is True and obj["tag"] == 73 and obj["caller"] == 73
        if enforced:
            s = a + b
            ef = 0 if s < 100 else (5 if s < 500 else 20)
            assert obj["fee"] == ef and obj["net"] == s - ef
        else:
            assert obj["net"] == net and obj["fee"] == fee

        v = run_elf(
            "--verify",
            str(net),
            str(fee),
            str(a),
            str(b),
            "true" if enforced else "false",
            str(obj["net"]),
            str(obj["fee"]),
            str(obj["tag"]),
        )
        assert v.returncode == 0 and json.loads(v.stdout)["verified"] is True

    neg_logic = [
        ("--settle", "7", "8", "-1", "10", "true"),
        ("--settle", "7", "8", "10", "-1", "true"),
        ("--verify", "7", "8", "100", "50", "true", "150", "0", "73"),
        ("--verify", "7", "8", "100", "50", "false", "145", "5", "73"),
        ("--verify", "7", "8", "10", "20", "true", "30", "0", "72"),
        ("--verify", "7", "8", "250", "250", "true", "495", "5", "73"),
    ]
    for args in neg_logic:
        res = run_elf(*args)
        assert res.returncode == 3 and json.loads(res.stdout)["ok"] is False

    neg_cli = [
        (),
        ("--unknown",),
        ("--settle", "abc", "8", "10", "20", "true"),
        ("--settle", "7", "8", "10", "20", "maybe"),
        ("--settle", "7", "8", "9" * 40, "0", "true"),
    ]
    for args in neg_cli:
        res = run_elf(*args)
        assert res.returncode == 2

    forbidden = [
        p.name for p in DIR.iterdir()
        if p.suffix in (".js", ".mjs") or ".mcpbackup" in p.name
    ]
    assert not forbidden, f"forbidden files: {forbidden}"

    print(
        f"SELFTEST_OK=1/1 SETTLE_PARITY={len(cases)}/{len(cases)} "
        f"NEG_LOGIC_OK={len(neg_logic)}/{len(neg_logic)} "
        f"NEG_CLI_OK={len(neg_cli)}/{len(neg_cli)} FORBIDDEN_FILES={len(forbidden)}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
