#!/usr/bin/env python3
"""Canonical fail-closed WARP carrier policy for RU-local egress adapters.

Portable provider adapters mark every provider-facing socket with PROVIDER_MARK.
Those sockets must either route through the RU Cloudflare WARP interface or fail;
they must never fall through to the ordinary RU main table.

The dedicated routing table therefore always contains an ``unreachable default``.
When the WARP interface exists, a lower-metric default via that interface wins.
If the interface disappears, the kernel removes the device route but the
unreachable fallback remains, so policy lookup terminates instead of continuing
to ``main``.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
from dataclasses import dataclass
from typing import Callable, Sequence

IP = os.environ.get("MYVPN_IP_BIN", "/usr/sbin/ip")
IFACE = os.environ.get("MYVPN_PROVIDER_WARP_IFACE", "cfw")
TABLE = int(os.environ.get("MYVPN_PROVIDER_WARP_TABLE", "51901"))
MARK = int(os.environ.get("MYVPN_PROVIDER_WARP_MARK", "0x78"), 0)
PRIORITY = int(os.environ.get("MYVPN_PROVIDER_WARP_PRIORITY", "103"))
WARP_METRIC = int(os.environ.get("MYVPN_PROVIDER_WARP_METRIC", "10"))
FAIL_METRIC = int(os.environ.get("MYVPN_PROVIDER_FAIL_METRIC", "32767"))
V4_PROBE = "1.1.1.1"
V6_PROBE = "2606:4700:4700::1111"

Runner = Callable[..., subprocess.CompletedProcess]


@dataclass(frozen=True)
class Family:
    flag: str
    probe: str


FAMILIES = (Family("-4", V4_PROBE), Family("-6", V6_PROBE))


def _run(runner: Runner, argv: Sequence[str], *, check: bool = False) -> subprocess.CompletedProcess:
    return runner(list(argv), stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, check=check)


def _iface_exists(runner: Runner) -> bool:
    proc = _run(runner, [IP, "link", "show", "dev", IFACE])
    return int(proc.returncode) == 0


def _rule_present(runner: Runner, family: Family) -> bool:
    proc = _run(runner, [IP, family.flag, "rule", "show"])
    if int(proc.returncode) != 0:
        return False
    mark = f"0x{MARK:x}"
    table = str(TABLE)
    for line in str(proc.stdout or "").splitlines():
        if "fwmark" not in line:
            continue
        if mark not in line.lower():
            continue
        if re.search(rf"\b(?:lookup\s+)?{re.escape(table)}\b", line):
            return True
    return False


def _ensure_family(runner: Runner, family: Family, *, interface_present: bool) -> None:
    # Install the terminal fallback first. This is the property that prevents a
    # missing WARP device/table from turning into an implicit main-route lookup.
    _run(
        runner,
        [IP, family.flag, "route", "replace", "unreachable", "default", "table", str(TABLE), "metric", str(FAIL_METRIC)],
        check=True,
    )
    if interface_present:
        _run(
            runner,
            [IP, family.flag, "route", "replace", "default", "dev", IFACE, "table", str(TABLE), "metric", str(WARP_METRIC)],
            check=True,
        )
    if not _rule_present(runner, family):
        _run(
            runner,
            [
                IP,
                family.flag,
                "rule",
                "add",
                "fwmark",
                f"0x{MARK:x}/0xffffffff",
                "lookup",
                str(TABLE),
                "priority",
                str(PRIORITY),
            ],
            check=True,
        )


def _verify_family(runner: Runner, family: Family, *, interface_present: bool) -> dict[str, object]:
    proc = _run(runner, [IP, family.flag, "route", "get", family.probe, "mark", f"0x{MARK:x}"])
    text = (str(proc.stdout or "") + " " + str(proc.stderr or "")).strip()
    if interface_present:
        ok = int(proc.returncode) == 0 and f"dev {IFACE}" in text and f"table {TABLE}" in text
        if not ok:
            raise RuntimeError(f"marked {family.flag} route is not WARP-carried: {text[:300]}")
        mode = "warp"
    else:
        # An unreachable lookup normally returns non-zero. Accept an explicit
        # textual unreachable result too, but never an ordinary device route.
        ordinary = re.search(r"\bdev\s+(?!" + re.escape(IFACE) + r"\b)\S+", text)
        ok = int(proc.returncode) != 0 and ordinary is None
        if not ok:
            raise RuntimeError(f"marked {family.flag} route failed open: {text[:300]}")
        mode = "unreachable"
    return {"family": family.flag, "mode": mode, "detail": text[:300]}


def ensure_policy(*, runner: Runner = subprocess.run) -> dict[str, object]:
    present = _iface_exists(runner)
    for family in FAMILIES:
        _ensure_family(runner, family, interface_present=present)
    checks = [_verify_family(runner, family, interface_present=present) for family in FAMILIES]
    return {
        "schema": "myvpn-provider-warp-policy/v1",
        "ok": True,
        "interface": IFACE,
        "interface_present": present,
        "table": TABLE,
        "mark": f"0x{MARK:x}",
        "priority": PRIORITY,
        "checks": checks,
    }


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Ensure fail-closed RU provider->WARP policy routing")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)
    result = ensure_policy()
    if args.json:
        print(json.dumps(result, ensure_ascii=False, sort_keys=True))
    else:
        modes = ", ".join(f"{row['family']}={row['mode']}" for row in result["checks"])
        print(f"provider-warp-policy OK mark={result['mark']} table={result['table']} {modes}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
