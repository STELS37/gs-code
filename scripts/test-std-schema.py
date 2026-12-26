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


def verify_std_sha256sums() -> int:
    """Guard against silent truncation or drift in std/SHA256SUMS."""
    std_dir = ROOT / "std"
    sums_path = std_dir / "SHA256SUMS"
    assert sums_path.is_file(), f"missing {sums_path}"
    entries: dict[str, str] = {}
    for lineno, raw in enumerate(sums_path.read_text().splitlines(), 1):
        line = raw.strip()
        if not line:
            continue
        parts = line.split()
        assert len(parts) == 2 and len(parts[0]) == 64, (
            f"malformed std/SHA256SUMS line {lineno}: {raw!r}"
        )
        digest, name = parts
        assert name not in entries, f"duplicate std/SHA256SUMS entry: {name}"
        entries[name] = digest
    assert len(entries) >= 265, (
        f"std/SHA256SUMS truncated: {len(entries)} entries (< 265)"
    )
    on_disk = sorted(p.name for p in std_dir.glob("*.gs"))
    missing = [name for name in on_disk if name not in entries]
    assert not missing, f"std/SHA256SUMS missing {len(missing)} .gs file(s): {missing[:5]}"
    for name, expected in entries.items():
        target = std_dir / name
        assert target.is_file(), f"std/SHA256SUMS references missing file: {name}"
        actual = hashlib.sha256(target.read_bytes()).hexdigest()
        assert actual == expected, (
            f"std/SHA256SUMS mismatch for {name}: expected {expected}, got {actual}"
        )
    return len(entries)


def main() -> None:
    sums_count = verify_std_sha256sums()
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
    print(f"TEST_STD_SCHEMA_ENGINE=PASS sums={sums_count} selftest=20/20 vectors={len(vectors)}/{len(vectors)} sha256={hashlib.sha256(ELF_PATH.read_bytes()).hexdigest()[:16]}")


if __name__ == "__main__":
    main()
