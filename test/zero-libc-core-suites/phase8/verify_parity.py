#!/usr/bin/env python3
"""Differential parity & negative fail-closed tests for collaboration_core_harness.elf."""
import os
import struct
import subprocess
import sys

ELF = os.path.join(os.path.dirname(os.path.abspath(__file__)), "collaboration_core_harness.elf")

CMD_PROPOSE = 1
CMD_ACCEPT = 2
CMD_INTEGRATE = 3
CMD_FORGET = 4

RC_OK = 0
RC_ALREADY = 1
RC_NOT_FOUND = 2
RC_CONFLICT_REJECT = 3


def run_seq(cmds) -> tuple:
    payload = b"".join(struct.pack("<4Q", c, i, a0, 0) for c, i, a0 in cmds)
    r = subprocess.run(
        [ELF, "--op", "run"],
        input=payload,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        env={"PATH": ""},
        check=False,
    )
    if r.returncode != 0:
        return (r.returncode, None)
    return (0, struct.unpack("<6Q", r.stdout))


def main() -> int:
    passed = 0

    # 1. Canonical handoff per intent (duplicate propose deduped)
    rc, st = run_seq([(CMD_PROPOSE, 10, 0), (CMD_PROPOSE, 10, 0)])
    assert rc == 0 and st == (RC_ALREADY, 0, 1, 0, 0, 0)
    passed += 1

    # 2. Disjoint propose + accept + integrate
    rc, st = run_seq([
        (CMD_PROPOSE, 10, 0),
        (CMD_PROPOSE, 11, 1),
        (CMD_ACCEPT, 10, 0),
        (CMD_INTEGRATE, 11, 0),
    ])
    assert rc == 0 and st == (RC_OK, 2, 0, 2, 0, 2)
    passed += 1

    # 3. Exactly-once integration across 3 concurrent agents
    rc, st = run_seq([
        (CMD_PROPOSE, 20, 0),
        (CMD_INTEGRATE, 20, 0),
        (CMD_INTEGRATE, 20, 0),
        (CMD_INTEGRATE, 20, 0),
    ])
    assert rc == 0 and st == (RC_ALREADY, 1, 0, 1, 0, 1)
    passed += 1

    # 4. Racing forget cannot delete accepted/integrated proposal
    rc, st = run_seq([
        (CMD_PROPOSE, 30, 0),
        (CMD_ACCEPT, 30, 0),
        (CMD_FORGET, 30, 0),
    ])
    assert rc == 0 and st == (RC_CONFLICT_REJECT, 1, 0, 1, 0, 1)
    passed += 1

    # 5. Racing integrate cannot publish forgotten proposal
    rc, st = run_seq([
        (CMD_PROPOSE, 40, 0),
        (CMD_FORGET, 40, 0),
        (CMD_INTEGRATE, 40, 0),
    ])
    assert rc == 0 and st == (RC_CONFLICT_REJECT, 0, 0, 0, 1, 0)
    passed += 1

    # 6. Stale expected_rev rejected
    rc, st = run_seq([
        (CMD_PROPOSE, 50, 0),
        (CMD_ACCEPT, 50, 5),
    ])
    assert rc == 0 and st == (RC_CONFLICT_REJECT, 0, 1, 0, 0, 0)
    passed += 1

    # 7. Forget idempotent
    rc, st = run_seq([
        (CMD_PROPOSE, 60, 0),
        (CMD_FORGET, 60, 0),
        (CMD_FORGET, 60, 0),
    ])
    assert rc == 0 and st == (RC_ALREADY, 0, 0, 0, 1, 0)
    passed += 1

    # 8. Unknown handoff id returns NOT_FOUND
    rc, st = run_seq([(CMD_INTEGRATE, 999, 0)])
    assert rc == 0 and st == (RC_NOT_FOUND, 0, 0, 0, 0, 0)
    passed += 1

    # 9. Zero handoff id rejected
    rc, st = run_seq([(CMD_PROPOSE, 0, 0)])
    assert rc == 0 and st == (RC_CONFLICT_REJECT, 0, 0, 0, 0, 0)
    passed += 1

    # 10. Negative fail-closed: unknown cmd
    rc, _ = run_seq([(99, 1, 0)])
    assert rc == 2
    passed += 1

    # 11. Negative fail-closed: truncated payload
    r = subprocess.run([ELF, "--op", "run"], input=b"\x01" * 16,
                       stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={"PATH": ""}, check=False)
    assert r.returncode == 2
    passed += 1

    # 12. Negative fail-closed: empty sequence
    r = subprocess.run([ELF, "--op", "run"], input=b"",
                       stdout=subprocess.PIPE, stderr=subprocess.PIPE, env={"PATH": ""}, check=False)
    assert r.returncode == 3
    passed += 1

    print(f"FULL_PARITY_PASS={passed}/{passed}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
