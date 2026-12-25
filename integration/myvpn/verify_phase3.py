#!/usr/bin/env python3
"""Build + direct differential parity + negative fail-closed checks for Phase 3 MyVPN GS cores."""
from __future__ import annotations

import hashlib
import os
import struct
import subprocess
import sys
from pathlib import Path
from types import SimpleNamespace

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import release_targets as rt
import provider_warp_policy as pwp

LAUNCHER = "/tmp/gs-revolution/stack98-rc/bin/gs_launcher_p2.elf"
GEN_DIR = "/tmp/gs-revolution/stack98-rc/gen4"

RT_SRC = HERE / "myvpn_release_targets_core.gs"
RT_ELF = HERE / "myvpn_release_targets_core.elf"
PWP_SRC = HERE / "myvpn_provider_warp_policy_core.gs"
PWP_ELF = HERE / "myvpn_provider_warp_policy_core.elf"


def sha256(p: Path) -> str:
    h = hashlib.sha256()
    with p.open("rb") as f:
        for ch in iter(lambda: f.read(65536), b""):
            h.update(ch)
    return h.hexdigest()


def compile_gs(src: Path, out: Path) -> None:
    if out.exists():
        out.unlink()
    cmd = [LAUNCHER, str(src), str(out), "--ordinal", "-1", "--regions", "0", "--bool-mask", "0", "--scalar-result", "--scalars", "8"]
    r = subprocess.run(cmd, env={"PATH": "", "GS_SELFHOST_GEN_DIR": GEN_DIR}, capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(f"compile {src} failed: {r.returncode} {r.stdout} {r.stderr}")
    os.chmod(out, 0o755)


def check_elf(elf: Path) -> tuple[int, int, int]:
    l = subprocess.run(["readelf", "-lW", str(elf)], capture_output=True, text=True).stdout
    d = subprocess.run(["readelf", "-dW", str(elf)], capture_output=True, text=True).stdout
    interp = sum(1 for x in l.splitlines() if "INTERP" in x)
    dyn = sum(1 for x in d.splitlines() if "DYNAMIC" in x)
    needed = sum(1 for x in d.splitlines() if "NEEDED" in x)
    assert interp == 0 and dyn == 0 and needed == 0, (elf, interp, dyn, needed)
    return interp, dyn, needed


def call_elf(elf: Path, mode: int, a: int = 0, b: int = 0, c: int = 0, d: int = 0, e: int = 0, f: int = 0, g: int = 0) -> int:
    inp = struct.pack("<8Q", mode, a, b, c, d, e, f, g)
    r = subprocess.run([str(elf)], input=inp, env={"PATH": ""}, capture_output=True)
    if r.returncode != 0 or len(r.stdout) != 8:
        raise RuntimeError(f"elf {elf} failed rc={r.returncode} len={len(r.stdout)}")
    return struct.unpack("<Q", r.stdout)[0]


def verify_rt() -> tuple[int, str]:
    tmp = RT_ELF.with_suffix(".det2")
    compile_gs(RT_SRC, RT_ELF)
    compile_gs(RT_SRC, tmp)
    h1, h2 = sha256(RT_ELF), sha256(tmp)
    tmp.unlink()
    assert h1 == h2, "release_targets non-deterministic"
    check_elf(RT_ELF)

    checks = 0
    # Mode 6: classify_target_role (64 exhaustive combinations) vs real rt.resolve_targets
    for is_ru in (0, 1):
        for is_ctrl in (0, 1):
            for scope_all in (0, 1):
                for is_eg in (0, 1):
                    for is_pw in (0, 1):
                        for is_rep in (0, 1):
                            roles = []
                            if is_ctrl:
                                roles.append("control")
                            if is_eg:
                                roles.append("egress")
                            if is_pw:
                                roles.append("proxy-writer")
                            nodes = [
                                {"node_id": "ru1", "public_address": "77.222.63.16", "region": "RU", "roles": ["control"]},
                                {
                                    "node_id": "cand",
                                    "public_address": "10.0.0.1",
                                    "region": "RU" if is_ru else "DE",
                                    "roles": roles,
                                    "capabilities": {"release_replica": bool(is_rep)},
                                },
                            ]
                            res = rt.resolve_targets({"schema": "myvpn-topology/v1", "nodes": nodes}, "all" if scope_all else "canonical")
                            m = [r[2] for r in res if r[0] == "cand"]
                            exp = 0 if not m else (1 if m[0] == "canonical" else 2)
                            got = call_elf(RT_ELF, 6, is_ru, is_ctrl, scope_all, is_eg, is_pw, is_rep)
                            assert got == exp, (is_ru, is_ctrl, scope_all, is_eg, is_pw, is_rep, got, exp)
                            checks += 1

    # Mode 0: guard checks (non-dict, missing id/addr, duplicate id)
    assert call_elf(RT_ELF, 0, 0, 1, 1, 0, 1, 1, 1) == 0; checks += 1
    assert call_elf(RT_ELF, 0, 1, 0, 1, 0, 1, 1, 1) == 0; checks += 1
    assert call_elf(RT_ELF, 0, 1, 1, 0, 0, 1, 1, 1) == 0; checks += 1
    assert call_elf(RT_ELF, 0, 1, 1, 1, 1, 1, 1, 1) == 99; checks += 1  # fail-closed dup_id
    assert call_elf(RT_ELF, 0, 1, 1, 1, 0, 1, 1, 1) == 1; checks += 1

    # Mode 1: validate_target_row
    for ip_ok in (0, 1):
        for dup in (0, 1):
            assert call_elf(RT_ELF, 1, ip_ok, dup) == (1 if (ip_ok and not dup) else 0); checks += 1

    # Mode 2: class_rank
    assert call_elf(RT_ELF, 2, 1) == 0; checks += 1
    assert call_elf(RT_ELF, 2, 2) == 1; checks += 1
    assert call_elf(RT_ELF, 2, 0) == 99; checks += 1

    # Mode 3: effective_priority
    assert call_elf(RT_ELF, 3, 0, 0) == 1000; checks += 1
    assert call_elf(RT_ELF, 3, 1, 0) == 1000; checks += 1
    assert call_elf(RT_ELF, 3, 1, 50) == 50; checks += 1

    # Mode 4: validate_topology_gate (negative fail-closed checks vs real ValueError)
    for schema_ok, scope_ok, has_can, exp in [(1, 1, 1, 0), (0, 1, 1, 1), (1, 0, 1, 2), (1, 1, 0, 3)]:
        assert call_elf(RT_ELF, 4, schema_ok, scope_ok, has_can) == exp; checks += 1
    # Verify real Python raises ValueError on all 3 negative cases
    for bad_topo, bad_scope in [
        ({"schema": "bad/v0", "nodes": []}, "all"),
        ({"schema": "myvpn-topology/v1", "nodes": []}, "bad"),
        ({"schema": "myvpn-topology/v1", "nodes": []}, "all"),
    ]:
        raised = False
        try:
            rt.resolve_targets(bad_topo, bad_scope)
        except ValueError:
            raised = True
        assert raised
        checks += 1

    # Mode 5: resolve_ssh_gate
    for mc in (0, 1, 2):
        for ho in (0, 1):
            for ov in (0, 1):
                exp = 0 if mc != 1 else (1 if not ho else (2 if ov else 3))
                assert call_elf(RT_ELF, 5, mc, ho, ov) == exp; checks += 1

    return checks, h1


def verify_pwp() -> tuple[int, str]:
    tmp = PWP_ELF.with_suffix(".det2")
    compile_gs(PWP_SRC, PWP_ELF)
    compile_gs(PWP_SRC, tmp)
    h1, h2 = sha256(PWP_ELF), sha256(tmp)
    tmp.unlink()
    assert h1 == h2, "provider_warp_policy non-deterministic"
    check_elf(PWP_ELF)

    checks = 0
    # Mode 0: ensure_order_valid
    assert call_elf(PWP_ELF, 0, 1, 10, 32767) == 1; checks += 1
    assert call_elf(PWP_ELF, 0, 0, 10, 32767) == 0; checks += 1
    assert call_elf(PWP_ELF, 0, 1, 32767, 32767) == 0; checks += 1
    assert call_elf(PWP_ELF, 0, 1, 40000, 32767) == 0; checks += 1

    # Mode 1: rule_match (16 combos) vs real pwp._rule_present
    fam = pwp.FAMILIES[0]
    for rc_ok in (0, 1):
        for has_fw in (0, 1):
            for has_mk in (0, 1):
                for has_tb in (0, 1):
                    line = (
                        ("fwmark " if has_fw else "")
                        + (f"0x{pwp.MARK:x} " if has_mk else "")
                        + (f"lookup {pwp.TABLE}" if has_tb else "")
                    )
                    def fake_runner(argv, **_kw):
                        return SimpleNamespace(returncode=(0 if rc_ok else 1), stdout=line, stderr="")
                    exp = 1 if pwp._rule_present(fake_runner, fam) else 0
                    got = call_elf(PWP_ELF, 1, rc_ok, has_fw, has_mk, has_tb)
                    assert got == exp, (rc_ok, has_fw, has_mk, has_tb, line, got, exp)
                    checks += 1

    # Mode 2: need_rule_add
    assert call_elf(PWP_ELF, 2, 0) == 1; checks += 1
    assert call_elf(PWP_ELF, 2, 1) == 0; checks += 1

    # Mode 3: verify_family (32 combos) vs real pwp._verify_family
    for iface_present in (0, 1):
        for rc_ok in (0, 1):
            for has_dev_if in (0, 1):
                for has_tab in (0, 1):
                    for has_ord in (0, 1):
                        parts = []
                        if has_dev_if:
                            parts.append(f"dev {pwp.IFACE}")
                        if has_ord:
                            parts.append("dev eth0")
                        if has_tab:
                            parts.append(f"table {pwp.TABLE}")
                        txt = " ".join(parts) or "unreachable"
                        def fake_runner(argv, **_kw):
                            return SimpleNamespace(returncode=(0 if rc_ok else 2), stdout=txt, stderr="")
                        try:
                            res = pwp._verify_family(fake_runner, fam, interface_present=bool(iface_present))
                            exp = 1 if res["mode"] == "warp" else 2
                        except RuntimeError:
                            exp = 99
                        got = call_elf(PWP_ELF, 3, iface_present, rc_ok, has_dev_if, has_tab, has_ord)
                        assert got == exp, (iface_present, rc_ok, has_dev_if, has_tab, has_ord, txt, got, exp)
                        checks += 1

    # Mode 4: overall_policy_ok
    for v4 in (0, 1, 2, 99):
        for v6 in (0, 1, 2, 99):
            exp = 1 if (v4 in (1, 2) and v6 in (1, 2)) else 0
            assert call_elf(PWP_ELF, 4, v4, v6) == exp; checks += 1

    # Mode 5: expected_mode
    assert call_elf(PWP_ELF, 5, 1) == 1; checks += 1
    assert call_elf(PWP_ELF, 5, 0) == 2; checks += 1

    return checks, h1


def main() -> int:
    rt_checks, rt_sha = verify_rt()
    pwp_checks, pwp_sha = verify_pwp()
    print(f"RT_OK checks={rt_checks} gs_b={RT_SRC.stat().st_size} elf_b={RT_ELF.stat().st_size} sha256={rt_sha}")
    print(f"PWP_OK checks={pwp_checks} gs_b={PWP_SRC.stat().st_size} elf_b={PWP_ELF.stat().st_size} sha256={pwp_sha}")
    print(f"PHASE3_TOTAL_PARITY_OK={rt_checks + pwp_checks}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
