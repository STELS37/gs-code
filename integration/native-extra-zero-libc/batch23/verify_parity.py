#!/usr/bin/env python3
import json
import subprocess
import sys
from pathlib import Path

DIR = Path(__file__).resolve().parent
ELF = DIR / "native_settle_exact_gate.elf"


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

    # Differential parity cases from verify-v11-evolution.mjs + boundaries
    cases = [
        (100, 0, True),
        (100, 7, True),
        (10 ** 30, 0, True),
        (10 ** 30, 5, True),
        (100, 7, False),
        (0, 0, True),
        (5, 5, True),
    ]
    for x, fee, enforced in cases:
        res = run_elf("--settle", str(x), str(fee), "true" if enforced else "false")
        assert res.returncode == 0, f"settle failed: {res.stdout} {res.stderr}"
        obj = json.loads(res.stdout)
        assert obj["ok"] is True and obj["tag"] == 61 and obj["caller"] == 61
        expected_net = (x if fee == 0 else x - fee) if enforced else x
        assert obj["net"] == expected_net

        v = run_elf(
            "--verify",
            str(x),
            str(fee),
            "true" if enforced else "false",
            str(obj["net"]),
            str(obj["tag"]),
        )
        assert v.returncode == 0 and json.loads(v.stdout)["verified"] is True

    neg_logic = [
        ("--settle", "100", "-1", "true"),
        ("--settle", "5", "6", "true"),
        ("--verify", "100", "7", "true", "100", "61"),
        ("--verify", "100", "7", "false", "93", "61"),
        ("--verify", "100", "0", "true", "100", "60"),
        ("--verify", "100", "7", "true", "92", "61"),
    ]
    for args in neg_logic:
        res = run_elf(*args)
        assert res.returncode == 3 and json.loads(res.stdout)["ok"] is False

    neg_cli = [
        (),
        ("--unknown",),
        ("--settle", "abc", "7", "true"),
        ("--settle", "100", "7", "maybe"),
        ("--settle", "9" * 40, "0", "true"),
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
