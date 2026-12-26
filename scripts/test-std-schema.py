#!/usr/bin/env python3
"""Verify unified std/schema_engine.gs (5 formats: INI/JSON/YAML/TOML/ENV) in CAS."""
import hashlib
import os
import re
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCHEMA_ENGINE_GS = ROOT / "std" / "schema_engine.gs"
SEED = ROOT / "bootstrap" / "gs-seed.x86_64.elf"
STAGES = ROOT / "bootstrap" / "stages"
ELF_PATH = ROOT / ".gs-cache" / "cas" / "schema_engine.elf"
LE8 = b"\x00" * 8
IMPORT_RE = re.compile(r"^\s*import\s+(std/[A-Za-z0-9_/-]+)\s*;?", re.MULTILINE)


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


def collect_required_std_imports(repo_root: Path) -> list[str]:
    """Collect std/* modules imported by std/schema_engine.gs and Pillar-5 apps."""
    sources: list[Path] = [repo_root / "std" / "schema_engine.gs"]
    apps_dir = repo_root / "apps" / "pure-gs"
    if apps_dir.is_dir():
        sources.extend(sorted(apps_dir.glob("*/main.gs")))
    modules: set[str] = set()
    for src in sources:
        if not src.is_file():
            continue
        for m in IMPORT_RE.finditer(src.read_text()):
            modules.add(m.group(1))
    return sorted(modules)


def verify_std_sha256sums(std_dir: Path | None = None) -> int:
    """Guard against silent truncation or drift in std/SHA256SUMS."""
    target_std = std_dir if std_dir is not None else ROOT / "std"
    sums_path = target_std / "SHA256SUMS"
    assert sums_path.is_file(), f"missing {sums_path}"
    entries: dict[str, str] = {}
    for lineno, raw in enumerate(sums_path.read_text().splitlines(), 1):
        line = raw.strip()
        if not line:
            continue
        parts = line.split()
        assert len(parts) == 2 and len(parts[0]) == 64 and all(c in "0123456789abcdefABCDEF" for c in parts[0]), (
            f"malformed std/SHA256SUMS line {lineno}: {raw!r}"
        )
        digest, name = parts
        assert name not in entries, f"duplicate std/SHA256SUMS entry: {name}"
        entries[name] = digest.lower()
    assert len(entries) >= 265, (
        f"std/SHA256SUMS truncated: {len(entries)} entries (< 265)"
    )
    on_disk = sorted(p.name for p in target_std.glob("*.gs"))
    missing = [name for name in on_disk if name not in entries]
    assert not missing, f"std/SHA256SUMS missing {len(missing)} .gs file(s): {missing[:5]}"
    for name, expected in entries.items():
        target = target_std / name
        assert target.is_file(), f"std/SHA256SUMS references missing file: {name}"
        actual = hashlib.sha256(target.read_bytes()).hexdigest()
        assert actual == expected, (
            f"std/SHA256SUMS mismatch for {name}: expected {expected}, got {actual}"
        )
    return len(entries)


def verify_std_manifest_tsv(
    std_dir: Path | None = None,
    required_imports: list[str] | None = None,
) -> tuple[int, int]:
    """Guard against truncation, malformed rows, duplicates, and missing imports in std/manifest.tsv."""
    target_std = std_dir if std_dir is not None else ROOT / "std"
    repo_root = target_std.parent
    manifest_path = target_std / "manifest.tsv"
    assert manifest_path.is_file(), f"missing {manifest_path}"
    rows: dict[str, str] = {}
    for lineno, raw in enumerate(manifest_path.read_text().splitlines(), 1):
        if not raw.strip() or raw.lstrip().startswith("#"):
            continue
        cols = raw.split("\t")
        assert len(cols) >= 7, (
            f"malformed std/manifest.tsv line {lineno}: expected >=7 tab columns, got {len(cols)}"
        )
        module_id, source_path = cols[0].strip(), cols[1].strip()
        assert module_id and source_path, (
            f"empty module_id or source_path in std/manifest.tsv line {lineno}"
        )
        assert module_id not in rows, f"duplicate std/manifest.tsv module_id: {module_id}"
        rows[module_id] = source_path
    assert len(rows) >= 260, (
        f"std/manifest.tsv truncated: {len(rows)} entries (< 260)"
    )
    req = required_imports if required_imports is not None else collect_required_std_imports(repo_root)
    missing_imports = [mod for mod in req if mod not in rows]
    assert not missing_imports, (
        f"std/manifest.tsv missing {len(missing_imports)} imported module(s): {missing_imports[:5]}"
    )
    missing_files = [
        f"{mod}->{src}" for mod, src in rows.items() if not (repo_root / src).is_file()
    ]
    assert not missing_files, (
        f"std/manifest.tsv references {len(missing_files)} missing source file(s): {missing_files[:5]}"
    )
    return len(rows), len(req)


def run_guard_negative_selftest() -> int:
    """Prove both guards fail closed on 1-line and 0-line truncation without mutating repo files."""
    checks = 0
    fake_digest = "0" * 64
    with tempfile.TemporaryDirectory(prefix="gs_std_guard_neg_") as td:
        fake_std = Path(td) / "std"
        fake_std.mkdir(parents=True, exist_ok=True)
        (fake_std / "math.gs").write_text("// stub\n")

        for label, body in [
            ("sums-0", ""),
            ("sums-1", f"{fake_digest}  math.gs\n"),
        ]:
            (fake_std / "SHA256SUMS").write_text(body)
            try:
                verify_std_sha256sums(fake_std)
            except AssertionError:
                checks += 1
            else:
                raise AssertionError(f"negative selftest {label} unexpectedly passed")

        for label, body in [
            ("manifest-0", ""),
            ("manifest-1", "std/math\tstd/math.gs\tcore\t1\t-\tstub\ttier0\n"),
        ]:
            (fake_std / "manifest.tsv").write_text(body)
            try:
                verify_std_manifest_tsv(fake_std, required_imports=["std/math"])
            except AssertionError:
                checks += 1
            else:
                raise AssertionError(f"negative selftest {label} unexpectedly passed")
    assert checks == 4, f"expected 4 negative guard checks, got {checks}"
    return checks


def main() -> None:
    neg_checks = run_guard_negative_selftest()
    sums_count = verify_std_sha256sums()
    manifest_count, imports_count = verify_std_manifest_tsv()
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
    print(
        f"TEST_STD_SCHEMA_ENGINE=PASS sums={sums_count} manifest={manifest_count} "
        f"imports={imports_count} neg_guard={neg_checks}/4 selftest=20/20 "
        f"vectors={len(vectors)}/{len(vectors)} sha256={hashlib.sha256(ELF_PATH.read_bytes()).hexdigest()[:16]}"
    )


if __name__ == "__main__":
    main()
