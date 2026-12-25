#!/usr/bin/env python3
import json
import subprocess
import sys
from pathlib import Path

DIR = Path(__file__).resolve().parent
ELF = DIR / "native_tier_disjunction_gate.elf"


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
    assert st_obj["ok"] is True and st_obj["selftest"] == "12/12"

    # Differential parity cases from verify-v10-evolution.mjs + boundaries
    cases = [
        (7, 8, 1, 50, True),
        (7, 8, 2, 50, True),
        (7, 8, 3, 50, True),
        (7, 8, 9, 10 ** 30, True),
        (7, 8, 9, 50, False),
        (7, 8, 0, 10, True),
        (7, 8, -4, 10, True),
    ]
    for net, f, tier, amt, enforced in cases:
        res = run_elf("--fee", str(net), str(f), str(tier), str(amt), "true" if enforced else "false")
        assert res.returncode == 0, f"fee failed: {res.stdout} {res.stderr}"
        obj = json.loads(res.stdout)
        assert obj["ok"] is True and obj["tag"] == 53 and obj["caller"] == 53
        if enforced:
            ef = 1 if tier in (1, 2) else (5 if tier == 3 else 10)
            assert obj["fee"] == ef and obj["net"] == amt - ef
        else:
            assert obj["net"] == net and obj["fee"] == f

        v = run_elf(
            "--verify",
            str(net),
            str(f),
            str(tier),
            str(amt),
            "true" if enforced else "false",
            str(obj["net"]),
            str(obj["fee"]),
            str(obj["tag"]),
        )
        assert v.returncode == 0 and json.loads(v.stdout)["verified"] is True

    neg_logic = [
        ("--fee", "7", "8", "1", "9", "true"),
        ("--verify", "7", "8", "1", "50", "true", "45", "5", "53"),
        ("--verify", "7", "8", "3", "50", "true", "40", "10", "53"),
        ("--verify", "7", "8", "9", "50", "false", "40", "10", "53"),
        ("--verify", "7", "8", "1", "50", "true", "49", "1", "52"),
        ("--verify", "7", "8", "9", "50", "true", "49", "1", "53"),
    ]
    for args in neg_logic:
        res = run_elf(*args)
        assert res.returncode == 3 and json.loads(res.stdout)["ok"] is False

    neg_cli = [
        (),
        ("--unknown",),
        ("--fee", "abc", "8", "1", "50", "true"),
        ("--fee", "7", "8", "1", "50", "maybe"),
        ("--fee", "7", "8", "1", "9" * 40, "true"),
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
        f"SELFTEST_OK=1/1 FEE_PARITY={len(cases)}/{len(cases)} "
        f"NEG_LOGIC_OK={len(neg_logic)}/{len(neg_logic)} "
        f"NEG_CLI_OK={len(neg_cli)}/{len(neg_cli)} FORBIDDEN_FILES={len(forbidden)}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
