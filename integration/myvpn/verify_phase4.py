#!/usr/bin/env python3
"""Build + direct differential parity + fail-closed checks for Phase 4 MyVPN GS cores."""
from __future__ import annotations

import hashlib
import os
import re
import struct
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent

LAUNCHER = "/tmp/gs-revolution/stack98-rc/bin/gs_launcher_p2.elf"
GEN_DIR = "/tmp/gs-revolution/stack98-rc/gen4"

KSU_PY = HERE / "kernelsu_module_update_policy.py"
KSU_SRC = HERE / "myvpn_kernelsu_module_update_policy_core.gs"
KSU_ELF = HERE / "myvpn_kernelsu_module_update_policy_core.elf"

PAA_PY = HERE / "personal_agent_authority.py"
PAA_SRC = HERE / "myvpn_personal_agent_authority_core.gs"
PAA_ELF = HERE / "myvpn_personal_agent_authority_core.elf"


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


def check_elf(elf: Path) -> None:
    l = subprocess.run(["readelf", "-lW", str(elf)], capture_output=True, text=True).stdout
    d = subprocess.run(["readelf", "-dW", str(elf)], capture_output=True, text=True).stdout
    interp = sum(1 for x in l.splitlines() if "INTERP" in x)
    dyn = sum(1 for x in d.splitlines() if "DYNAMIC" in x)
    needed = sum(1 for x in d.splitlines() if "NEEDED" in x)
    assert interp == 0 and dyn == 0 and needed == 0, (elf, interp, dyn, needed)


def call_elf(elf: Path, mode: int, a: int = 0, b: int = 0, c: int = 0, d: int = 0, e: int = 0, f: int = 0, g: int = 0) -> int:
    inp = struct.pack("<8Q", mode, a, b, c, d, e, f, g)
    r = subprocess.run([str(elf)], input=inp, env={"PATH": ""}, capture_output=True)
    if r.returncode != 0 or len(r.stdout) != 8:
        raise RuntimeError(f"elf {elf} failed rc={r.returncode} len={len(r.stdout)}")
    return struct.unpack("<Q", r.stdout)[0]


def verify_constants_match_real_sources() -> None:
    ksu_txt = KSU_PY.read_text(encoding="utf-8")
    assert "MAX_DEVICES = 2048" in ksu_txt
    assert "MAX_MODULES_PER_DEVICE = 96" in ksu_txt
    assert 'if action not in {"get", "set_global", "set_module"}:' in ksu_txt
    assert 'auth.get("auth_kind") != "phone_session"' in ksu_txt

    paa_txt = PAA_PY.read_text(encoding="utf-8")
    assert "MAX_BYTES = 12_288" in paa_txt
    assert "TIMESTAMP_WINDOW = 45" in paa_txt
    assert "len(shared_secret) < 32" in paa_txt
    assert "len(secret) < 48" in paa_txt
    assert "len(ts) > 12" in paa_txt
    assert "TIMESTAMP_WINDOW * 2" in paa_txt


def verify_ksu() -> tuple[int, str]:
    tmp = KSU_ELF.with_suffix(".det2")
    compile_gs(KSU_SRC, KSU_ELF)
    compile_gs(KSU_SRC, tmp)
    h1, h2 = sha256(KSU_ELF), sha256(tmp)
    tmp.unlink()
    assert h1 == h2, "ksu non-det"
    check_elf(KSU_ELF)

    checks = 0
    # Mode 0: auth_gate
    for is_d in (0, 1):
        for ad in (0, 1):
            for ap in (0, 1):
                exp = 400 if not is_d else (401 if not (ad and ap) else 0)
                assert call_elf(KSU_ELF, 0, is_d, ad, ap) == exp; checks += 1
    # Mode 1: binding_gate
    for ia in (0, 1):
        for ds in (0, 1):
            for dr in (0, 1):
                exp = 0 if (ia and ds and dr) else 400
                assert call_elf(KSU_ELF, 1, ia, ds, dr) == exp; checks += 1
    # Mode 2: request_gate
    for ac in (0, 1, 2, 3, 4):
        for eb in (0, 1):
            for ms in (0, 1):
                for mr in (0, 1):
                    if ac == 1:
                        exp = 0
                    elif ac == 2:
                        exp = 0 if eb else 2
                    elif ac == 3:
                        exp = 2 if not eb else (0 if (ms and mr) else 3)
                    else:
                        exp = 1
                    assert call_elf(KSU_ELF, 2, ac, eb, ms, mr) == exp; checks += 1
    # Mode 3: module_mutation_gate
    for mm in (0, 1):
        for mc in (0, 95, 96, 100):
            for mp in (0, 1):
                exp = 1 if not mm else (2 if (mc >= 96 and not mp) else 0)
                assert call_elf(KSU_ELF, 3, mm, mc, mp) == exp; checks += 1
    # Mode 4: validate_doc_limits
    for sk in (0, 1):
        for ml in (0, 96, 97):
            for mu in (0, 1):
                for dl in (0, 2048, 2049):
                    exp = 1 if not sk else (2 if (ml > 96 or not mu) else (3 if dl > 2048 else 0))
                    assert call_elf(KSU_ELF, 4, sk, ml, mu, dl) == exp; checks += 1
    # Mode 5: validate_record_gate
    for rd in (0, 1):
        for eb in (0, 1):
            for md in (0, 1):
                for ml in (0, 96, 97):
                    for ti in (0, 1):
                        for tn in (0, 1):
                            exp = 1 if (not rd or not eb) else (2 if (not md or ml > 96) else (3 if (not ti or not tn) else 0))
                            assert call_elf(KSU_ELF, 5, rd, eb, md, ml, ti, tn) == exp; checks += 1
    return checks, h1


def verify_paa() -> tuple[int, str]:
    tmp = PAA_ELF.with_suffix(".det2")
    compile_gs(PAA_SRC, PAA_ELF)
    compile_gs(PAA_SRC, tmp)
    h1, h2 = sha256(PAA_ELF), sha256(tmp)
    tmp.unlink()
    assert h1 == h2, "paa non-det"
    check_elf(PAA_ELF)

    checks = 0
    # Mode 0: secret_len_gate
    for ib in (0, 1):
        for lb in (0, 31, 32, 64):
            assert call_elf(PAA_ELF, 0, ib, lb) == (1 if (ib and lb >= 32) else 0); checks += 1
    # Mode 1: configured_secret_gate
    for lb in (0, 32, 47, 48, 64):
        assert call_elf(PAA_ELF, 1, lb) == (1 if lb >= 48 else 0); checks += 1
    # Mode 2: request_envelope_gate
    for ij in (0, 1):
        for cp in (0, 1):
            for cb in (0, 12288, 12289):
                for rb in (0, 12288, 12289):
                    exp = 415 if not ij else (413 if ((cp and cb > 12288) or rb > 12288) else 0)
                    assert call_elf(PAA_ELF, 2, ij, cp, cb, rb) == exp; checks += 1
    # Mode 3: auth_header_gate
    for ta in (0, 1):
        for td in (0, 1):
            for tl in (0, 10, 12, 13):
                for no in (0, 1):
                    for so in (0, 1):
                        exp = 0 if (ta and td and 1 <= tl <= 12 and no and so) else 401
                        assert call_elf(PAA_ELF, 3, ta, td, tl, no, so) == exp; checks += 1
    # Mode 4: timestamp_window_gate
    for now in (1000, 1700000000):
        for delta in (-46, -45, 0, 45, 46):
            exp = 0 if abs(delta) <= 45 else 401
            assert call_elf(PAA_ELF, 4, now, now + delta) == exp; checks += 1
    # Mode 5: mac_and_replay_gate
    for mo in (0, 1):
        for ni in (0, 1):
            exp = 401 if not mo else (0 if ni else 409)
            assert call_elf(PAA_ELF, 5, mo, ni) == exp; checks += 1
    # Mode 6: nonce_prune_cutoff
    for now, exp in [(0, 0), (89, 0), (90, 0), (1000, 910)]:
        assert call_elf(PAA_ELF, 6, now) == exp; checks += 1
    # Mode 7: rpc_body_gate
    for bd in (0, 1):
        for ek in (0, 1):
            for ov in (0, 1):
                for pd in (0, 1):
                    for ea in (0, 1):
                        exp = 1 if (not bd or not ek) else (2 if (not ov or not pd) else (3 if ea else 0))
                        assert call_elf(PAA_ELF, 7, bd, ek, ov, pd, ea) == exp; checks += 1
    return checks, h1


def main() -> int:
    verify_constants_match_real_sources()
    kc, ks = verify_ksu()
    pc, ps = verify_paa()
    print(f"KSU_OK checks={kc} gs_b={KSU_SRC.stat().st_size} elf_b={KSU_ELF.stat().st_size} sha256={ks}")
    print(f"PAA_OK checks={pc} gs_b={PAA_SRC.stat().st_size} elf_b={PAA_ELF.stat().st_size} sha256={ps}")
    print(f"PHASE4_TOTAL_PARITY_OK={kc + pc}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
