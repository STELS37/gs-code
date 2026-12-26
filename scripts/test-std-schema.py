#!/usr/bin/env python3
"""Verify unified std/schema_engine.gs (5 formats: INI/JSON/YAML/TOML/ENV) in CAS."""
import hashlib
import os
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCHEMA_ENGINE_GS = ROOT / "std" / "schema_engine.gs"
SEED = ROOT / "bootstrap" / "gs-seed.x86_64.elf"
STAGES = ROOT / "bootstrap" / "stages"
ELF_PATH = ROOT / ".gs-cache" / "cas" / "schema_engine.elf"
LE8 = b"\x00" * 8


def compile_engine() -> None:
    ELF_PATH.parent.mkdir(parents=True, exist_ok=True)
    env = {
        **os.environ,
        "GS_SELFHOST_GEN_DIR": str(STAGES),
        "GS_LAUNCHER_PATH": str(STAGES / "gs_launcher_p2.elf"),
    }
    r = subprocess.run(
        [str(SEED), "--det-compile", str(SCHEMA_ENGINE_GS), str(ELF_PATH)],
        env=env, capture_output=True, text=True, timeout=60,
    )
    if r.returncode != 0:
        raise RuntimeError(f"compile failed: {r.stdout} {r.stderr}")
    os.chmod(ELF_PATH, 0o755)


def run_engine(args: list[str]) -> subprocess.CompletedProcess:
    return subprocess.run(
        [str(ELF_PATH), *args],
        input=LE8, capture_output=True, env={"PATH": ""}, timeout=10,
    )


def main() -> None:
    compile_engine()
    st = run_engine(["--selftest"])
    assert st.returncode == 0, f"selftest rc={st.returncode} out={st.stdout!r} err={st.stderr!r}"
    assert b"SCHEMA_TEST 20/20" in st.stdout, f"unexpected selftest output: {st.stdout!r}"

    vectors = [
        ("ini", "[sec]\nport=8080\n", True),
        ("json", "{\"a\":1,\"b\":\"ok\"}\n", True),
        ("yaml", "a: 1\nb: ok\n", True),
        ("toml", "[svc]\nport = 8080\n", True),
        ("env", "FOO=bar\n", True),
        ("json", "{bad json\n", False),
        ("env", "123BAD=x\n", False),
    ]
    with tempfile.TemporaryDirectory(prefix="gs_schema_engine_") as td:
        for idx, (fmt, body, expect_ok) in enumerate(vectors):
            p = Path(td) / f"v{idx}.{fmt}"
            p.write_text(body)
            res = run_engine([fmt, str(p)])
            if expect_ok:
                assert res.returncode == 0, f"{fmt} ok failed: rc={res.returncode} out={res.stdout!r}"
                assert b"SCHEMA_OK" in res.stdout, f"{fmt} missing SCHEMA_OK: {res.stdout!r}"
            else:
                assert res.returncode != 0, f"{fmt} negative unexpectedly passed: {body!r}"
    print(f"TEST_STD_SCHEMA_ENGINE=PASS selftest=20/20 vectors={len(vectors)}/{len(vectors)} sha256={hashlib.sha256(ELF_PATH.read_bytes()).hexdigest()[:16]}")


if __name__ == "__main__":
    main()
