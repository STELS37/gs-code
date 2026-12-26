#!/usr/bin/env python3
"""Verify unified std/schema_engine.gs (5 formats: INI/JSON/YAML/TOML/ENV) in CAS."""
import hashlib
import os
import re
import struct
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


def compile_engine(out_path: Path | None = None, no_fast_launcher: bool = False) -> Path:
    target = out_path if out_path is not None else ELF_PATH
    target.parent.mkdir(parents=True, exist_ok=True)
    env = {
        **os.environ,
        "GS_SELFHOST_GEN_DIR": str(STAGES),
    }
    if no_fast_launcher:
        env["GS_NO_FAST_LAUNCHER"] = "1"
        env.pop("GS_LAUNCHER_PATH", None)
    else:
        env["GS_LAUNCHER_PATH"] = str(STAGES / "gs_launcher_p2.elf")
        env.pop("GS_NO_FAST_LAUNCHER", None)
    r = subprocess.run(
        [str(SEED), "--det-compile", str(SCHEMA_ENGINE_GS), str(target)],
        env=env, capture_output=True, text=True, timeout=60,
    )
    if r.returncode != 0:
        raise RuntimeError(f"compile failed (no_fast={no_fast_launcher}): {r.stdout} {r.stderr}")
    os.chmod(target, 0o755)
    return target


def verify_zero_libc_elf(elf_path: Path) -> None:
    """Assert ELF64 has no PT_INTERP (3) or PT_DYNAMIC (2) program headers."""
    data = elf_path.read_bytes()
    assert len(data) >= 64 and data[:4] == b"\x7fELF", f"invalid ELF: {elf_path}"
    assert data[4] == 2, f"expected ELF64: {elf_path}"
    e_phoff = struct.unpack_from("<Q", data, 32)[0]
    e_phentsize, e_phnum = struct.unpack_from("<HH", data, 54)
    for i in range(e_phnum):
        off = e_phoff + i * e_phentsize
        p_type = struct.unpack_from("<I", data, off)[0]
        assert p_type not in (2, 3), f"ELF {elf_path} has dynamic/interp phdr p_type={p_type}"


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
    assert len(entries) >= 259, (
        f"std/SHA256SUMS truncated: {len(entries)} entries (< 258)"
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
    assert len(rows) >= 258, (
        f"std/manifest.tsv truncated: {len(rows)} entries (< 258)"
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
            ("sums-258", "".join(f"{fake_digest}  math.gs\n" if i == 0 else f"{fake_digest}  m{i}.gs\n" for i in range(260))),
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
            ("manifest-257", "std/math\tstd/math.gs\tcore\t1\t-\tstub\ttier0\n" + "".join(f"std/m{i}\tstd/math.gs\tcore\t1\t-\tstub\ttier0\n" for i in range(256))),
        ]:
            (fake_std / "manifest.tsv").write_text(body)
            try:
                verify_std_manifest_tsv(fake_std, required_imports=["std/math"])
            except AssertionError:
                checks += 1
            else:
                raise AssertionError(f"negative selftest {label} unexpectedly passed")
    assert checks == 6, f"expected 6 negative guard checks, got {checks}"
    return checks


def main() -> None:
    neg_checks = run_guard_negative_selftest()
    sums_count = verify_std_sha256sums()
    manifest_count, imports_count = verify_std_manifest_tsv()
    sums_names = {
        ln.split()[1] for ln in (ROOT / "std" / "SHA256SUMS").read_text().splitlines()
        if ln.strip() and len(ln.split()) == 2
    }
    for ln in (ROOT / "std" / "manifest.tsv").read_text().splitlines():
        if not ln.strip() or ln.lstrip().startswith("#"):
            continue
        src = ln.split("\t")[1].strip()
        if src.startswith("std/") and src.endswith(".gs"):
            assert src[4:] in sums_names, f"manifest module missing from std/SHA256SUMS: {src}"
    fast_elf = compile_engine(no_fast_launcher=False)
    verify_zero_libc_elf(fast_elf)
    fast_sha = hashlib.sha256(fast_elf.read_bytes()).hexdigest()

    with tempfile.TemporaryDirectory(prefix="gs_schema_det_") as dtd:
        s1s5_elf = compile_engine(Path(dtd) / "schema_engine_s1s5.elf", no_fast_launcher=True)
        verify_zero_libc_elf(s1s5_elf)
        s1s5_sha = hashlib.sha256(s1s5_elf.read_bytes()).hexdigest()
    assert fast_sha == s1s5_sha, f"DET parity mismatch: fast={fast_sha} s1s5={s1s5_sha}"

    def seed_json(args: list[str], expect_rc_zero: bool = True) -> bytes:
        res = subprocess.run(
            [str(SEED), *args, "--json"],
            capture_output=True, env={"PATH": ""}, cwd=str(ROOT), timeout=15,
        )
        if expect_rc_zero:
            assert res.returncode == 0 and res.stdout.strip(), (
                f"seed {args} --json failed: rc={res.returncode} out={res.stdout!r} err={res.stderr!r}"
            )
        else:
            assert res.returncode != 0 and res.stdout.strip(), (
                f"seed {args} --json unexpected rc={res.returncode} out={res.stdout!r}"
            )
        return res.stdout

    st = run_engine(["--selftest"])
    assert st.returncode == 0, f"selftest rc={st.returncode} out={st.stdout!r} err={st.stderr!r}"
    assert b"SCHEMA_TEST 20/20" in st.stdout, f"unexpected selftest output: {st.stdout!r}"

    import json as _json
    with tempfile.TemporaryDirectory(prefix="gs_rva_tamper_") as rva_td:
        rva_dir = Path(rva_td)
        cdir = rva_dir / "consumer1"
        cdir.mkdir()
        (cdir / "receipts.jsonl").write_text('{"seq":1,"prev_sha256":"0000"}\n', encoding="utf-8")
        rva_tamper_res = subprocess.run(
            ["env", "-i", "PATH=", str(ROOT / "bootstrap/gs-seed.x86_64.elf"), "receipts-verify-all", "--json", str(rva_dir)],
            capture_output=True, check=False,
        )
        live_rva_tamper = rva_tamper_res.stdout
    assert live_rva_tamper.startswith(b"{"), f"unexpected rva tamper out: {live_rva_tamper!r}"
    doc_live = subprocess.run(
        ["env", "-i", "PATH=", str(ROOT / "bootstrap/gs-seed.x86_64.elf"), "doctor", "--json"],
        capture_output=True, check=False,
    ).stdout
    doc_obj = _json.loads(doc_live.decode("utf-8"))
    for _k in ("status",):
        assert _k in doc_obj, f"doctor --json missing key {_k}: {doc_obj}"

    with tempfile.TemporaryDirectory(prefix="gs_cas_pop_") as cas_td:
        cas_path = Path(cas_td)
        blob = b"hello-cas-blob"
        import hashlib as _hl
        blob_sha = _hl.sha256(blob).hexdigest()
        (cas_path / blob_sha).write_bytes(blob)
        live_cs_pop = subprocess.run(
            ["env", "-i", "PATH=", str(ROOT / "bootstrap/gs-seed.x86_64.elf"), "cache-stats", str(cas_path), "--json"],
            capture_output=True, check=False,
        ).stdout
        live_gc_pop = subprocess.run(
            ["env", "-i", "PATH=", str(ROOT / "bootstrap/gs-seed.x86_64.elf"), "cache-gc", str(cas_path), "--max-bytes", "1", "--min-age", "0", "--dry-run", "--json"],
            capture_output=True, check=False,
        ).stdout
    live_pp_bogus = subprocess.run(
        ["env", "-i", "PATH=", str(ROOT / "bootstrap/gs-seed.x86_64.elf"), "pins-prune", "--bogus-flag", "--json"],
        capture_output=True, check=False,
    ).stdout
    assert live_cs_pop.startswith(b"{"), f"unexpected cache-stats pop out: {live_cs_pop!r}"
    assert live_gc_pop.startswith(b"{"), f"unexpected cache-gc pop out: {live_gc_pop!r}"

    vectors: list[tuple[str, str, bytes, int | None]] = [
        ("ini-ok", "ini", b"[sec]\nport=8080\n", None),
        ("json-ok", "json", b"{\"a\":1,\"b\":\"ok\"}\n", None),
        ("yaml-ok", "yaml", b"a: 1\nb: ok\n", None),
        ("toml-ok", "toml", b"[svc]\nport = 8080\n", None),
        ("env-ok", "env", b"FOO=bar\n", None),
        ("json-syntax", "json", b"{bad json\n", 105),
        ("env-bad-key", "env", b"123BAD=x\n", 105),
        ("ini-empty", "ini", b"", 102),
        ("env-oversize", "env", b"A=" + b"x" * 65540 + b"\n", 102),
        ("env-max-keys", "env", "".join(f"K{i}=1\n" for i in range(1025)).encode(), 103),
        ("json-depth-cap", "json", b"[" * 33 + b"1" + b"]" * 33, 104),
        ("toml-depth-cap", "toml", b"a = " + b"{" * 9 + b"}" * 9 + b"\n", 104),
        ("yaml-tab-indent", "yaml", b"\ta: 1\n", 105),
        ("json-trailing-comma", "json", b"{\"a\":1,}\n", 105),
        ("ini-unclosed-sec", "ini", b"[sec\nport=8080\n", 105),
        ("ini-unclosed-quote", "ini", b"k=\"unterminated\n", 106),
        ("json-ctrl-byte", "json", b"{\"a\":\"\x01\"}\n", 106),
        ("env-raw-cr", "env", b"FOO=bar\r\n", 106),
        ("ini-nul-byte", "ini", b"a=1\x00\n", 106),
        ("unknown-fmt", "bogusfmt", b"a=1\n", -1),
        ("env-exact-cap", "env", (b"A=" + b"x" * 65533 + b"\n"), None),
        ("ini-exact-cap", "ini", (b"a=" + b"x" * 65533 + b"\n"), None),
        ("ini-cap-plus1", "ini", (b"a=" + b"x" * 65534 + b"\n"), 102),
        ("json-depth-32-ok", "json", b"[" * 32 + b"1" + b"]" * 32, None),
        ("toml-depth-8-ok", "toml", b"a = " + b"{" * 8 + b"}" * 8 + b"\n", None),
        ("json-bad-escape", "json", rb'{"a":"\q"}' + b"\n", 105),
        ("json-bad-unicode", "json", rb'{"a":"\u123G"}' + b"\n", 105),
        ("ini-crlf-ok", "ini", b"[sec]\r\nport=8080\r\n", None),
        ("yaml-crlf-ok", "yaml", b"a: 1\r\nb: ok\r\n", None),
        ("toml-crlf-ok", "toml", b"[svc]\r\nport = 8080\r\n", None),
        ("mix-json-as-env", "env", b'{"a":1}\n', 105),
        ("mix-ini-as-json", "json", b"[sec]\nport=8080\n", 105),
        ("mix-yaml-as-json", "json", b"a: 1\nb: ok\n", 105),
        ("live-mandatory-checks", "json", (ROOT / "ci" / "mandatory-checks.json").read_bytes(), None),
        ("live-ci-catalog", "json", (ROOT / "evolution" / "ci-mandatory-catalog.json").read_bytes(), None),
        ("ini-empty-key", "ini", b"=val\n", 105),
        ("yaml-empty-key", "yaml", b": 1\n", 105),
        ("toml-empty-key", "toml", b"= 1\n", 105),
        ("env-empty-key", "env", b"=val\n", 105),
        ("toml-empty-value", "toml", b"k = \n", 105),
        ("json-mismatched-arr", "json", b'{"a":[1,2}\n', 105),
        ("json-nested-obj-32-ok", "json", b'{"a":' * 31 + b'{"z":1}' + b'}' * 31, None),
        ("json-truncated-escape", "json", rb'{"a":"\u12"}' + b"\n", 105),
        ("ini-nested-bracket", "ini", b"[[bad]]\n", 105),
        ("ini-comment-blank", "ini", b"# hdr\n; cmt\n\n[s]\nk = v\n", None),
        ("ini-mixed-crlf-lf", "ini", b"[s]\r\na=1\nb=2\r\n", None),
        ("yaml-depth-16-ok", "yaml", b"a:\n" + b"  b:\n" * 15, None),
        ("yaml-comment-ok", "yaml", b"# top\na: 1\n  b: 2\n", None),
        ("toml-unclosed-inline", "toml", b"a = {k = 1\n", 105),
        ("toml-mixed-crlf-lf", "toml", b"[s]\r\na = 1\nb = 2\r\n", None),
        ("env-quoted-ok", "env", b'A="hello world"\nB=\'ok\'\n', None),
        ("env-ws-key-bad", "env", b"  =val\n", 105),
        ("json-double-comma", "json", b'{"a":1,,}\n', 105),
        ("json-depth-33-obj", "json", b'{"a":' * 33 + b'1' + b'}' * 33, 104),
        ("ini-crlf-only-sec", "ini", b"[only]\r\n", None),
        ("ini-quoted-escape-ok", "ini", b'k="a\\"b"\n', None),
        ("ini-ctrl-byte", "ini", b"k=a\x07b\n", 106),
        ("json-leading-zero-or-bad", "json", b"{:1}\n", 105),
        ("json-bool-null-ok", "json", b'{"t":true,"f":false,"n":null,"arr":[1,-2,3.5]}\n', None),
        ("json-raw-tab-in-str", "json", b'{"a":"\t"}\n', 106),
        ("yaml-ctrl-byte", "yaml", b"a: \x02\n", 106),
        ("yaml-unclosed-quote", "yaml", b'a: "open\n', 106),
        ("toml-unclosed-header", "toml", b"[svc\nk = 1\n", 105),
        ("toml-quoted-ok", "toml", b'k = "hello"\nn = 42\n', None),
        ("live-seed-doctor-json", "json", seed_json(["doctor"]), None),
        ("live-seed-scv-json", "json", seed_json(["supply-chain-verify"]), None),
        ("env-cap-plus1", "env", b"A=" + b"x" * 65535 + b"\n", 102),
        ("json-trailing-garbage", "json", b'{"a":1} trailing\n', 105),
        ("json-unclosed-arr", "json", b"[1, 2, 3\n", 105),
        ("json-bare-true", "json", b"true\n", None),
        ("json-bare-null", "json", b"null\n", None),
        ("json-bare-num", "json", b"-42\n", None),
        ("ini-bare-line", "ini", b"justakey\n", 105),
        ("env-space-in-key", "env", b"BAD KEY=1\n", 105),
        ("toml-unclosed-arr", "toml", b"a = [1, 2\n", 105),
        ("yaml-nul-byte", "yaml", b"a: 1\x00\n", 106),
        ("live-seed-pins-list-json", "json", seed_json(["pins-list"]), None),
        ("live-seed-receipts-all-json", "json", seed_json(["receipts-verify-all"]), None),
        ("live-seed-verify-receipts-err", "json", seed_json(["verify-receipts", "/tmp/gs_no_such_receipts_21r"], expect_rc_zero=False), None),
        ("ini-oversize-65537", "ini", b"a=" + b"x" * 65534 + b"\n", 102),
        ("yaml-oversize-262145", "yaml", b"a: " + b"x" * 262141 + b"\n", 102),
        ("toml-oversize-262145", "toml", b"a = " + b"x" * 262140 + b"\n", 102),
        ("json-oversize-1048577", "json", b'"' + b"x" * 1048575 + b'"', -1),
        ("json-empty-obj-ok", "json", b"{}", None),
        ("json-empty-arr-ok", "json", b"[]", None),
        ("json-scientific-ok", "json", b'{"n":1.5e-10,"m":2E+3}\n', None),
        ("toml-nul-byte", "toml", b"a = 1\x00\n", 106),
        ("env-nul-byte", "env", b"A=1\x00\n", 106),
        ("json-unicode-ok", "json", rb'{"s":"\u0041\n\t\"\\"}' + b"\n", None),
        ("json-arr-trailing-comma", "json", b"[1, 2,]\n", 105),
        ("json-nested-trailing-comma", "json", b'{"a":{"b":1,}}\n', 105),
        ("json-empty", "json", b"", 102),
        ("yaml-empty", "yaml", b"", 102),
        ("toml-empty", "toml", b"", 102),
        ("env-empty", "env", b"", 102),
        ("env-comment-only-ok", "env", b"# comment only\n", None),
        ("toml-comment-only-ok", "toml", b"# comment only\n", None),
        ("ini-ws-only-ok", "ini", b"   \n\t\n", None),
        ("yaml-ws-only-ok", "yaml", b"   \n", None),
        ("json-invalid-bareword", "json", b"undefined\n", 105),
        ("live-package-json", "json", (ROOT / "package.json").read_bytes(), None),
        ("live-apps-pure-gs-manifest-json", "json", (ROOT / "apps/pure-gs/manifest.json").read_bytes(), None),
        ("json-depth-65-arr", "json", b"[" * 65 + b"0" + b"]" * 65, 104),
        ("json-depth-65-obj", "json", b"{\"a\":" * 65 + b"0" + b"}" * 65, 104),
        ("yaml-nested-tab-indent", "yaml", b"a:\n\tb: 1\n", 105),
        ("yaml-depth-17-overflow", "yaml", b"a:\n" + b"  " * 17 + b"b: 1\n", 104),
        ("json-lone-backslash", "json", b"{\"a\":\"\\", 106),
        ("json-unclosed-obj-nested", "json", b"{\"a\":{\"b\":1}\n", 105),
        ("json-numbers-edge-ok", "json", b"[0,-0,123,45.67,1e10,-2.5E-3]\n", None),
        ("json-whitespace-ok", "json", b"  \t\r\n { \n \"k\" : \t \"v\" } \n", None),
        ("toml-inline-table-ok", "toml", b"a = { k = 1, m = \"ok\" }\n", None),
        ("toml-inline-arr-ok", "toml", b"a = [1, 2, 3]\n", None),
        ("ini-empty-value-ok", "ini", b"[s]\nk=\n", None),
        ("env-empty-value-ok", "env", b"EMPTY_VAR=\n", None),
        ("game-save-v1-ok", "json", b'{"schema":1,"tick":1024,"dt_ms":16,"entities":[{"id":1,"x":10,"y":-4}],"inputs":[0,1,2]}\n', None),
        ("game-save-v2-mig-ok", "json", b'{"schema":2,"from_ver":1,"rng_seed":42,"tick":2048,"entities":[],"replay_sha256":"0000"}\n', None),
        ("game-save-truncated", "json", b'{"schema":1,"tick":1024,"entities":[{"id":1', 105),
        ("game-save-ctrl-name", "json", b'{"schema":1,"entities":[{"name":"p\x01"}]}\n', 106),
        ("game-save-replay-comma", "json", b'{"schema":1,"inputs":[0,1,]}\n', 105),
        ("game-save-nul-byte", "json", b'{"schema":1,"tick":0\x00}\n', 106),
        ("cap-x86-64-json-ok", "json", b'{"target":"x86_64-linux","effects":["fs_ro","net_tcp"],"max_mem_mib":64}\n', None),
        ("cap-aarch64-json-ok", "json", b'{"target":"aarch64-linux","effects":["fs_ro"],"max_mem_mib":32,"det":true}\n', None),
        ("cap-wasm32-toml-ok", "toml", b'[backend]\ntarget = "wasm32"\neffects = ["pure"]\nmax_pages = 16\n', None),
        ("cap-toml-unclosed-sec", "toml", b'[backend\ntarget = "wasm32"\n', 105),
        ("cap-toml-missing-val", "toml", b'[backend]\neffects = \n', 105),
        ("cap-json-bad-escape", "json", rb'{"target":"\x"}' + b"\n", 105),
        ("ini-semi-comment-ok", "ini", b"; game config\n; rev=2\n", None),
        ("yaml-quoted-colon-ok", "yaml", b'target: "x86_64:linux"\n', None),
        ("toml-dotted-key-ok", "toml", b"a.b.c = 1\n", None),
        ("toml-ctrl-byte", "toml", b"a = \x03\n", 106),
        ("yaml-anchor-edge-ok", "yaml", b"base: &b\n  k: 1\n", None),
        ("ini-inline-comment-ok", "ini", b"[s]\nk = v # note\n", None),
        ("json-surrogate-escape-ok", "json", rb'{"s":"\uD83D\uDE00"}' + b"\n", None),
        ("json-del-ctrl-check", "json", b'{"a":"\x1f"}\n', 106),
        ("evt-office-receipt-ok", "json", b'{"kind":"office.receipt","seq":17,"prev_sha":"a1b2c3d4","ts_ms":1766739183000,"ok":true}\n', None),
        ("evt-game-replay-frame-ok", "json", b'{"kind":"game.frame","tick":4096,"dt_ms":16,"inputs":[1,0,2],"rng":987654321}\n', None),
        ("evt-server-wal-entry-ok", "toml", b'[wal]\nkind = "kv.put"\nseq = 9001\ncrc32 = 123456\npayload_bytes = 64\n', None),
        ("evt-envelope-oversize-env", "env", b"K=" + (b"a" * 65540) + b"\n", 102),
        ("evt-wal-missing-val-toml", "toml", b'[wal]\nseq = \n', 105),
        ("evt-receipt-ctrl-tab-str", "json", b'{"kind":"office.receipt","msg":"bad\x07bell"}\n', 106),
        ("evt-replay-corrupt-brace", "json", b'{"kind":"game.frame","tick":12,"inputs":[0,1}\n', 105),
        ("evt-stream-nul-hdr", "toml", b'[wal]\nkind = "kv\x00put"\n', 106),
        ("ff-linux-ok", "json", b'{"os":"linux","arch":"x86_64","sandbox":"landlock_abi6","seccomp":true,"fs":"ro"}\n', None),
        ("ff-windows-ok", "toml", b'[platform]\nos = "windows"\narch = "x86_64"\nsandbox = "appcontainer"\nfail_closed = true\n', None),
        ("ff-macos-ok", "json", b'{"os":"macos","arch":"arm64","sandbox":"seatbelt","fail_closed":true,"net":false}\n', None),
        ("ff-wasm32-ok", "toml", b'[platform]\nos = "wasm32"\nsandbox = "wasi_pure"\nmem_pages = 32\nfail_closed = true\n', None),
        ("ff-json-bad-unicode-esc", "json", rb'{"os":"linux","bad":"\u12G4"}' + b"\n", 105),
        ("ff-json-missing-colon", "json", b'{"mem_pages" 32}\n', 105),
        ("ff-json-trailing-comma-obj", "json", b'{"seq":123,}\n', 105),
        ("ff-json-unclosed-arr-esc", "json", b'{"flags":["a","b\n', 106),
        ("json-num-bad-exp-bare", "json", b'{"n":1e}\n', 105),
        ("json-num-bad-exp-plus", "json", b'{"mem_pages":1e+}\n', 105),
        ("json-num-bad-exp-minus", "json", b'{"n":1e-}\n', 105),
        ("json-num-bad-exp-upper-plus", "json", b'{"n":1E+}\n', 105),
        ("json-num-bad-trailing-dot", "json", b'{"n":1.}\n', 105),
        ("json-num-bad-bare-minus", "json", b'{"n":-}\n', 105),
        ("json-num-bad-double-dot", "json", b'{"n":1.2.3}\n', 105),
        ("json-num-bad-double-exp", "json", b'{"n":1e2e3}\n', 105),
        ("json-num-bad-eof-exp", "json", b'1e+', 105),
        ("json-num-valid-exp-combo", "json", b'{"a":0,"b":-0,"c":123,"d":45.67,"e":1e10,"f":-2.5E-3,"g":3e+4}\n', None),
        ("gexam-world-state-ok", "json", b'{"world_state":{"tick":120,"dt_us":16667,"entities":64},"input_events":[1,0,3],"render_cmds":8}\n', None),
        ("gexam-toml-cfg-ok", "toml", b'[game]\ndt_us = 16667\nmax_entities = 256\nrender_cmds = ["clear","draw"]\n', None),
        ("gexam-neg-dt-valid-json", "json", b'{"dt_us":-1,"world_state":{"tick":0}}\n', None),
        ("gexam-input-corrupt-comma", "json", b'{"input_events":[1,2,,3]}\n', 105),
        ("gexam-render-unclosed", "json", b'{"render_cmds":["clear","draw"\n', 105),
        ("gexam-world-ctrl-byte", "json", b'{"world_state":{"name":"lvl\x08"}}\n', 106),
        ("gexam-toml-oversize-val", "toml", b'k = "' + (b"x" * 262150) + b'"\n', 102),
        ("gexam-missing-colon-cmds", "json", b'{"render_cmds" []}\n', 105),
        ("gexam-eof-cut-state", "json", b'{"world_state":{"tick":42', 105),
        ("cap-json-leading-zero-pos", "json", b'{"v":01}\n', 105),
        ("cap-json-leading-zero-neg", "json", b'{"v":-01}\n', 105),
        ("cap-json-leading-zero-dbl", "json", b'{"v":00}\n', 105),
        ("cap-json-zero-frac-ok", "json", b'{"v":0.0,"w":-0.0}\n', None),
        ("cap-json-exp-zero-pad-ok", "json", b'{"v":1e00,"w":0e+0}\n', None),
        ("cap-json-depth-32-ok", "json", b"[" * 32 + b"1" + b"]" * 32, None),
        ("cap-json-depth-33-err", "json", b"[" * 33 + b"1" + b"]" * 33, 104),
        ("cap-json-bad-leading-plus", "json", b'{"v":+1}\n', 105),
        ("cap-json-bad-leading-dot", "json", b'{"v":.5}\n', 105),
        ("rfc-json-esc-x20", "json", rb'{"s":"\x20"}' + b"\n", 105),
        ("rfc-json-esc-bell", "json", rb'{"s":"\a"}' + b"\n", 105),
        ("rfc-json-esc-u123G", "json", rb'{"s":"\u123G"}' + b"\n", 105),
        ("rfc-json-esc-u12-short", "json", rb'{"s":"\u12"}' + b"\n", 105),
        ("rfc-json-esc-u-eof", "json", rb'{"s":"\u12', 106),
        ("rfc-json-raw-cr-in-str", "json", b'{"s":"a\rb"}\n', 106),
        ("rfc-json-raw-lf-in-str", "json", b'{"s":"a\nb"}\n', 106),
        ("rfc-json-raw-tab-in-str", "json", b'{"s":"a\tb"}\n', 106),
        ("rfc-json-bom-outside", "json", b'\xef\xbb\xbf{"a":1}\n', 105),
        ("rfc-json-vtab-outside", "json", b'\x0b{"a":1}\n', 105),
        ("rfc-json-ff-outside", "json", b'\x0c{"a":1}\n', 105),
        ("rfc-json-valid-escapes", "json", rb'{"s":"\"\\\/\b\f\n\r\t\u0041"}' + b"\n", None),
        ("toml-dup-section-hdr", "toml", b'[a]\nk = 1\n[a]\nm = 2\n', None),
        ("toml-empty-section-hdr", "toml", b'[]\nk = 1\n', 105),
        ("ini-empty-section-hdr", "ini", b'[]\nk=1\n', 105),
        ("toml-unclosed-quote-eof", "toml", b'k = "hello', 106),
        ("ini-unclosed-quote-eof", "ini", b'k="hello', 106),
        ("yaml-dup-key-ok", "yaml", b'a: 1\na: 2\n', None),
        ("live-cache-stats-json", "json", subprocess.run(["env", "-i", "PATH=", str(ROOT / "bootstrap/gs-seed.x86_64.elf"), "cache-stats", "--json"], capture_output=True, check=True).stdout, None),
        ("live-supply-chain-verify-json", "json", subprocess.run(["env", "-i", "PATH=", str(ROOT / "bootstrap/gs-seed.x86_64.elf"), "supply-chain-verify", "--json"], capture_output=True, check=False).stdout, None),
        ("live-cache-gc-dryrun-json", "json", subprocess.run(["env", "-i", "PATH=", str(ROOT / "bootstrap/gs-seed.x86_64.elf"), "cache-gc", "--max-bytes", "0", "--min-age", "3600", "--dry-run", "--json"], capture_output=True, check=False).stdout, None),
        ("adv-json-escaped-key-ok", "json", rb'{"a\"b":1,"c\\d":2}' + b"\n", None),
        ("adv-json-nested-arr-ok", "json", b'[[1,[2,3]],{"k":[true,false,null]}]\n', None),
        ("adv-json-arr-trail-comma", "json", b'[1,2,]\n', 105),
        ("adv-json-obj-double-comma", "json", b'{"a":1,,}\n', 105),
        ("adv-json-arr-double-comma", "json", b'[1,,2]\n', 105),
        ("adv-json-obj-lead-comma", "json", b'{,"a":1}\n', 105),
        ("adv-json-arr-lead-comma", "json", b'[,1]\n', 105),
        ("adv-json-unquoted-key", "json", b'{a:1}\n', 105),
        ("adv-json-single-quote-str", "json", b"{'a':1}\n", 105),
        ("adv-json-trail-garbage-word", "json", b'{} x\n', 105),
        ("adv-json-trail-garbage-num", "json", b'[] 42\n', 105),
        ("adv-json-double-colon", "json", b'{"a"::1}\n', 105),
        ("adv-json-key-without-val", "json", b'{"a":}\n', 105),
        ("adv-json-mismatched-bracket", "json", b'{"a":[1,2}\n', 105),
        ("adv-json-empty-obj-arr-ok", "json", b'{"o":{},"a":[]}\n', None),
        ("live-doctor-json-v23", "json", subprocess.run(["env", "-i", "PATH=", str(ROOT / "bootstrap/gs-seed.x86_64.elf"), "doctor", "--json"], capture_output=True, check=False).stdout, None),
        ("live-rva-json-v23", "json", subprocess.run(["env", "-i", "PATH=", str(ROOT / "bootstrap/gs-seed.x86_64.elf"), "receipts-verify-all", "--json"], capture_output=True, check=False).stdout, None),
        ("rfc-json-ctrl-0x00", "json", b'{"a":"\x00"}\n', 106),
        ("rfc-json-ctrl-0x02", "json", b'{"a":"\x02"}\n', 106),
        ("rfc-json-ctrl-0x0e", "json", b'{"a":"\x0e"}\n', 106),
        ("rfc-json-ctrl-0x1b", "json", b'{"a":"\x1b"}\n', 106),
        ("rfc-json-u-bad-first", "json", rb'{"a":"\uZ000"}' + b"\n", 105),
        ("rfc-json-u-bad-last", "json", rb'{"a":"\u000Z"}' + b"\n", 105),
        ("rfc-json-u-valid-lower", "json", rb'{"a":"\u00ff\uabcd"}' + b"\n", None),
        ("rfc-json-neg-zero-ok", "json", b'[-0,-0.0,-0e0,-0E+0]\n', None),
        ("rfc-json-sci-bounds-ok", "json", b'[1e+0,0e0,1e308,1E-308]\n', None),
        ("rfc-json-dup-keys-ok", "json", b'{"k":1,"k":2,"k":3}\n', None),
        ("rfc-json-nest-obj-32-ok", "json", b'{"a":' * 32 + b'1' + b'}' * 32, None),
        ("rfc-json-nest-obj-33-err", "json", b'{"a":' * 33 + b'1' + b'}' * 33, 104),
        ("rfc-json-trail-bs-quote", "json", rb'{"a":"x\"', 106),
        ("rfc-json-trail-bs-eof", "json", rb'{"a":"x\\', 106),
        ("rfc-json-bad-esc-single", "json", rb'{"a":"\'"' + b"}\n", 105),
        ("live-scv-strict-headroom-json", "json", subprocess.run(["env", "-i", "PATH=", str(ROOT / "bootstrap/gs-seed.x86_64.elf"), "supply-chain-verify", "--json", "--strict-headroom"], capture_output=True, check=False).stdout, None),
        ("live-scv-bogus-flag-json", "json", subprocess.run(["env", "-i", "PATH=", str(ROOT / "bootstrap/gs-seed.x86_64.elf"), "supply-chain-verify", "--bogus-flag-xyz", "--json"], capture_output=True, check=False).stdout, None),
        ("live-pins-list-json-v23", "json", subprocess.run(["env", "-i", "PATH=", str(ROOT / "bootstrap/gs-seed.x86_64.elf"), "pins-list", "--json"], capture_output=True, check=False).stdout, None),
        ("bnd-json-arr-depth-32-ok", "json", b"[" * 32 + b"0" + b"]" * 32, None),
        ("bnd-json-arr-depth-33-err", "json", b"[" * 33 + b"0" + b"]" * 33, 104),
        ("bnd-json-u-trunc-3", "json", rb'{"u":"\u123"}' + b"\n", 105),
        ("bnd-json-u-surrogate-pair-ok", "json", rb'{"u":"\uD834\uDD1E"}' + b"\n", None),
        ("bnd-json-int64-min-max-ok", "json", b'{"min":-9223372036854775808,"max":9223372036854775807}\n', None),
        ("bnd-json-bool-True-err", "json", b'{"b":True}\n', 105),
        ("bnd-json-bool-FALSE-err", "json", b'{"b":FALSE}\n', 105),
        ("bnd-json-null-NULL-err", "json", b'{"n":NULL}\n', 105),
        ("bnd-json-undef-err", "json", b'{"u":undefined}\n', 105),
        ("bnd-json-trail-dot-err", "json", b'{"x":42.}\n', 105),
        ("bnd-json-lead-plus-err", "json", b'{"x":+42}\n', 105),
        ("bnd-json-lead-dot-err", "json", b'{"x":.42}\n', 105),
        ("bnd-json-neg-lead-dot-err", "json", b'{"x":-.42}\n', 105),
        ("live-cache-stats-pop-json", "json", live_cs_pop, None),
        ("live-cache-gc-pop-json", "json", live_gc_pop, None),
        ("live-pins-prune-bogus-json", "json", live_pp_bogus, None),
        ("rfc-json-ws-allowed-ok", "json", b' \t\r\n{\t"a"\r:\n1 }\t\r\n', None),
        ("rfc-json-ws-ff-err", "json", b'{"a":\f1}\n', 105),
        ("rfc-json-ws-vtab-err", "json", b'{"a":\v1}\n', 105),
        ("rfc-json-ws-nbsp-err", "json", b'{"a":\xa01}\n', 105),
        ("rfc-json-exp-neg-zero-ok", "json", b'{"e":0e-0}\n', None),
        ("rfc-json-exp-neg-99-ok", "json", b'{"e":1E-99}\n', None),
        ("rfc-json-exp-pos-999-ok", "json", b'{"e":1e+999}\n', None),
        ("rfc-json-empty-key-ok", "json", b'{"":1}\n', None),
        ("rfc-json-trunc-obj-colon", "json", b'{"a":', 105),
        ("rfc-json-trunc-arr-elem", "json", b'[1,2', 105),
        ("rfc-json-bare-nan-err", "json", b'{"x":NaN}\n', 105),
        ("rfc-json-bare-inf-err", "json", b'{"x":Infinity}\n', 105),
        ("rfc-json-bare-neginf-err", "json", b'{"x":-Infinity}\n', 105),
        ("live-activate-missing-args-json", "json", subprocess.run(["env", "-i", "PATH=", str(ROOT / "bootstrap/gs-seed.x86_64.elf"), "activate", "--json"], capture_output=True, check=False).stdout, None),
        ("live-rollback-missing-args-json", "json", subprocess.run(["env", "-i", "PATH=", str(ROOT / "bootstrap/gs-seed.x86_64.elf"), "rollback", "--json"], capture_output=True, check=False).stdout, None),
        ("env-empty-key-err", "env", b"=val\n", 105),
        ("ini-bare-cr-inline-err", "ini", b"[s]\na=1\rb=2\n", 105),
        ("ini-trailing-bare-cr-err", "ini", b"[s]\na=1\r", 105),
        ("ini-double-cr-err", "ini", b"[s]\na=1\r\rb=2\n", 105),
        ("ini-crlf-comment-ok", "ini", b"; cmt\r\n[s]\r\nk=v\r\n", None),
        ("toml-bare-cr-inline-err", "toml", b"[s]\na = 1\rb = 2\n", 105),
        ("toml-trailing-bare-cr-err", "toml", b"[s]\na = 1\r", 105),
        ("toml-double-cr-err", "toml", b"[s]\na = 1\r\rb = 2\n", 105),
        ("toml-crlf-table-arr-ok", "toml", b"[[items]]\r\nname = \"a\"\r\n", None),
        ("yaml-deep-indent-ok", "yaml", b"a:\n  b:\n    c: 1\n", None),
        ("yaml-crlf-block-ok", "yaml", b"k: |\r\n  hello\r\n  world\r\n", None),
        ("json-empty-obj-ok", "json", b"{}", None),
        ("json-empty-arr-ok", "json", b"[]", None),
        ("json-trailing-comma-obj-err", "json", b'{"a":1,}', 105),
        ("json-trailing-comma-arr-err", "json", b"[1,2,]", 105),
        ("env-trailing-ws-key-err", "env", b"FOO =bar\n", 105),
        ("env-leading-comment-bare-cr-err", "env", b"# cmt\rA=1\n", 106),
        ("live-platform-capabilities-json", "json", (ROOT / "ci" / "platform-capabilities.json").read_bytes(), None),
        ("json-rfc-neg-leading-zero-err", "json", b'{"n":-01}', 105),
        ("json-rfc-double-zero-err", "json", b'{"n":00}', 105),
        ("json-rfc-plus-prefix-num-err", "json", b'{"n":+1}', 105),
        ("json-rfc-leading-dot-num-err", "json", b'{"n":.5}', 105),
        ("json-rfc-neg-leading-dot-err", "json", b'{"n":-.5}', 105),
        ("json-rfc-unicode-upper-ok", "json", b'{"u":"\\u0041\\u004F"}', None),
        ("json-rfc-unicode-lower-ok", "json", b'{"u":"\\u00ff"}', None),
        ("json-rfc-unicode-short-err", "json", b'{"u":"\\u004"}', 105),
        ("json-rfc-unicode-nonhex-err", "json", b'{"u":"\\u004G"}', 105),
        ("json-rfc-escape-hex-err", "json", b'{"e":"\\x41"}', 105),
        ("json-rfc-escape-all-valid-ok", "json", b'{"e":"\\"\\\\\\/\\b\\f\\n\\r\\t"}', None),
        ("json-rfc-raw-lf-in-str-err", "json", b'{"s":"a\nb"}', 106),
        ("json-rfc-raw-cr-in-str-err", "json", b'{"s":"a\rb"}', 106),
        ("json-rfc-raw-nul-in-str-err", "json", b'{"s":"a\x00b"}', 106),
        ("json-rfc-obj-colon-missing-err", "json", b'{"a" 1}', 105),
        ("json-rfc-obj-nonstring-key-err", "json", b'{1:2}', 105),
        ("json-rfc-nested-arr-64-err", "json", (b"[" * 64) + b"0" + (b"]" * 64), 104),
        ("json-ctrl-0x01-in-key-err", "json", b'{"a\x01b":1}', 106),
        ("json-ctrl-0x1f-in-str-err", "json", b'{"a":"x\x1fy"}', 106),
        ("json-ctrl-0x08-in-str-err", "json", b'{"a":"x\x08y"}', 106),
        ("json-ctrl-0x0c-in-key-err", "json", b'{"a\x0cb":1}', 106),
        ("json-utf8-valid-2byte-ok", "json", '{"k":"é"}'.encode("utf-8"), None),
        ("json-utf8-valid-3byte-ok", "json", '{"k":"€"}'.encode("utf-8"), None),
        ("json-utf8-valid-4byte-ok", "json", '{"k":"😀"}'.encode("utf-8"), None),
        ("json-surrogate-pair-emoji-ok", "json", b'{"s":"\\uD83D\\uDE00"}', None),
        ("json-lone-high-surrogate-err", "json", b'{"s":"\\uD800"}', 105),
        ("json-lone-low-surrogate-err", "json", b'{"s":"\\uDC00"}', 105),
        ("json-exp-zero-ok", "json", b'{"n":1e0}', None),
        ("json-exp-plus-zero-ok", "json", b'{"n":1e+0}', None),
        ("json-exp-minus-zero-ok", "json", b'{"n":1e-0}', None),
        ("json-mixed-nest-32-ok", "json", (b'{"a":[' * 16) + b"1" + (b"]}" * 16), None),
        ("json-mixed-nest-34-err", "json", (b'{"a":[' * 17) + b"1" + (b"]}" * 17), 104),
        ("yaml-trailing-spaces-ok", "yaml", b"a: 1   \nb: 2  \n", None),
        ("toml-bare-key-with-dash-ok", "toml", b"foo-bar_1 = 2\n", None),
        ("env-lowercase-underscore-ok", "env", b"app_env=prod\n", None),
        ("json-lone-high-dbff-err", "json", b'{"s":"\\uDBFF"}', 105),
        ("json-lone-low-dfff-err", "json", b'{"s":"\\uDFFF"}', 105),
        ("json-high-surr-ascii-err", "json", b'{"s":"\\uD83Dx"}', 105),
        ("json-high-surr-esc-n-err", "json", b'{"s":"\\uD83D\\n"}', 105),
        ("json-high-surr-bmp-err", "json", b'{"s":"\\uD83D\\u0041"}', 105),
        ("json-high-surr-double-high-err", "json", b'{"s":"\\uD83D\\uD83D"}', 105),
        ("json-surr-pair-min-ok", "json", b'{"s":"\\uD800\\uDC00"}', None),
        ("json-surr-pair-max-ok", "json", b'{"s":"\\uDBFF\\uDFFF"}', None),
        ("json-surr-pair-lower-ok", "json", b'{"s":"\\ud83d\\ude00"}', None),
        ("json-utf8-overlong-c0-err", "json", b'{"s":"\xc0\xaf"}', 106),
        ("json-utf8-overlong-c1-err", "json", b'{"s":"\xc1\x81"}', 106),
        ("json-utf8-invalid-f5-err", "json", b'{"s":"\xf5\x80\x80\x80"}', 106),
        ("json-utf8-invalid-ff-err", "json", b'{"s":"\xff"}', 106),
        ("json-utf8-lone-cont-80-err", "json", b'{"s":"\x80"}', 106),
        ("json-utf8-trunc-2byte-err", "json", b'{"s":"\xc2"}', 106),
        ("json-utf8-trunc-3byte-err", "json", b'{"s":"\xe2\x82"}', 106),
        ("json-utf8-trunc-4byte-err", "json", b'{"s":"\xf0\x9f\x98"}', 106),
        ("json-utf8-max-10ffff-ok", "json", b'{"s":"\xf4\x8f\xbf\xbf"}', None),
        ("json-utf8-overlong-3b-e0-80-err", "json", b'{"s":"\xe0\x80\x80"}', 106),
        ("json-utf8-overlong-3b-e0-9f-err", "json", b'{"s":"\xe0\x9f\xbf"}', 106),
        ("json-utf8-valid-3b-e0-a0-ok", "json", b'{"s":"\xe0\xa0\x80"}', None),
        ("json-utf8-surr-ed-a0-err", "json", b'{"s":"\xed\xa0\x80"}', 106),
        ("json-utf8-surr-ed-bf-err", "json", b'{"s":"\xed\xbf\xbf"}', 106),
        ("json-utf8-valid-3b-ed-9f-ok", "json", b'{"s":"\xed\x9f\xbf"}', None),
        ("json-utf8-overlong-4b-f0-80-err", "json", b'{"s":"\xf0\x80\x80\x80"}', 106),
        ("json-utf8-overlong-4b-f0-8f-err", "json", b'{"s":"\xf0\x8f\xbf\xbf"}', 106),
        ("json-utf8-valid-4b-f0-90-ok", "json", b'{"s":"\xf0\x90\x80\x80"}', None),
        ("json-utf8-above-max-f4-90-err", "json", b'{"s":"\xf4\x90\x80\x80"}', 106),
        ("json-utf8-above-max-f4-bf-err", "json", b'{"s":"\xf4\xbf\xbf\xbf"}', 106),
        ("json-utf8-valid-key-10ffff-ok", "json", b'{"\xf4\x8f\xbf\xbf":1}', None),
        ("json-utf8-overlong-3b-in-key-err", "json", b'{"\xe0\x80\xaf":1}', 106),
        ("json-utf8-surr-in-key-err", "json", b'{"\xed\xa0\x80":1}', 106),
        ("env-digit-start-key-err", "env", b"1BAD=val\n", 105),
        ("env-missing-eq-err", "env", b"JUST_A_KEY\n", 105),
        ("env-ctrl-byte-err", "env", b"K=v\x04\n", 106),
        ("env-unclosed-dquote-err", "env", b'K="unclosed\n', 106),
        ("env-unclosed-squote-err", "env", b"K='unclosed\n", 106),
        ("ini-empty-key-err", "ini", b"[s]\n=val\n", 105),
        ("ini-unclosed-sec-err", "ini", b"[sec\nk=v\n", 105),
        ("ini-ctrl-byte-err", "ini", b"[s]\nk=v\x05\n", 106),
        ("ini-dup-sec-ok", "ini", b"[s]\na=1\n[s]\nb=2\n", None),
        ("toml-empty-key-err", "toml", b'= 1\n', 105),
        ("toml-unclosed-arr-quote-err", "toml", b'k = "abc\n', 106),
        ("toml-bad-eq-no-key-err", "toml", b'[s]\n= "x"\n', 105),
        ("yaml-tab-lead-err", "yaml", b'\ta: 1\n', 105),
        ("yaml-ctrl-byte-err", "yaml", b'a: v\x07\n', 106),
        ("yaml-unclosed-dquote-err", "yaml", b'a: "hello\n', 106),
        ("live-rva-tamper-json", "json", live_rva_tamper, None),
        ("live-doctor-schema-assert-json", "json", doc_live, None),
        ("env-crlf-strict-reject", "env", b"A=1\r\nB=2\r\n", 106),
        ("env-bare-cr-err", "env", b"A=1\rB=2\n", 106),
        ("env-comment-hash-ok", "env", b"# header\nA=1\n# footer\n", None),
        ("env-quoted-val-ok", "env", b'A="hello world"\nB=\'ok\'\n', None),
        ("env-dup-key-ok", "env", b"A=1\nA=2\n", None),
        ("ini-crlf-ok", "ini", b"[s]\r\na=1\r\nb=2\r\n", None),
        ("ini-bare-cr-err", "ini", b"[s]\ra=1\n", 105),
        ("ini-semi-and-hash-ok", "ini", b"; semi\n# hash\n[s]\nk=v\n", None),
        ("toml-crlf-ok", "toml", b"[s]\r\na = 1\r\n", None),
        ("toml-bare-cr-err", "toml", b"[s]\ra = 1\n", 105),
        ("toml-hash-comment-ok", "toml", b"# cmt\n[s]\na = 1 # tail\n", None),
        ("toml-escaped-quote-ok", "toml", rb'k = "a\"b"' + b"\n", None),
        ("yaml-crlf-ok", "yaml", b"a: 1\r\nb: 2\r\n", None),
        ("yaml-comment-only-ok", "yaml", b"# yaml comment\n", None),
        ("json-crlf-ws-ok", "json", b"{\r\n\"a\":1,\r\n\"b\":2\r\n}\r\n", None),
        ("json-max-key-len-ok", "json", b'{"' + (b"k" * 256) + b'":1}\n', None),
        ("yaml-nest-2-ok", "yaml", b"a:\n  b: 1\n", None),
        ("yaml-bare-cr-err", "yaml", b"a: 1\rb: 2\n", 105),
        ("yaml-trailing-bare-cr-err", "yaml", b"a: 1\r", 105),
        ("yaml-double-cr-lf-err", "yaml", b"a: 1\r\rb: 2\n", 105),
        ("yaml-block-scalar-ok", "yaml", b"desc: |\n  line1\n  line2\n", None),
        ("yaml-folded-scalar-ok", "yaml", b"desc: >\n  folded line\n", None),
        ("yaml-empty-key-err", "yaml", b": value\n", 105),
        ("yaml-missing-colon-err", "yaml", b"just_a_key\n", 105),
        ("json-dup-key-ok", "json", b'{"a":1,"a":2}', None),
        ("json-deep-ok-32", "json", (b"[" * 32) + b"1" + (b"]" * 32), None),
        ("json-deep-over-err", "json", (b"[" * 65) + b"1" + (b"]" * 65), 104),
        ("toml-dotted-key-ok", "toml", b"a.b = 1\n", None),
        ("toml-empty-table-err", "toml", b"[]\n", 105),
        ("toml-double-open-unclosed-err", "toml", b"[[arr]\n", 105),
        ("ini-inline-semi-ok", "ini", b"[s]\na=1 ; comment\n", None),
        ("ini-empty-sec-err", "ini", b"[]\nk=v\n", 105),
        ("ini-quoted-eq-ok", "ini", b'[s]\nk="a=b"\n', None),
        ("ini-unclosed-dquote-err", "ini", b'[s]\nk="abc\n', 106),
        ("env-empty-key-err", "env", b"=val\n", 105),
    ]
    assert len(vectors) >= 400, f"expected >=400 vectors, got {len(vectors)}"
    with tempfile.TemporaryDirectory(prefix="gs_schema_engine_") as td:
        for idx, (label, fmt, body, expect_code) in enumerate(vectors):
            p = Path(td) / f"v{idx}_{label}.dat"
            p.write_bytes(body)
            res = run_engine([fmt, str(p)])
            if expect_code is None:
                assert res.returncode == 0, f"{label} failed: rc={res.returncode} out={res.stdout!r}"
                assert b"SCHEMA_OK" in res.stdout, f"{label} missing SCHEMA_OK: {res.stdout!r}"
            elif expect_code == -1:
                assert res.returncode != 0, f"{label} unexpectedly passed: {res.stdout!r}"
                assert b"SCHEMA_OK" not in res.stdout, f"{label} leaked SCHEMA_OK: {res.stdout!r}"
            else:
                assert res.returncode != 0, f"{label} unexpectedly passed: {res.stdout!r}"
                needle = f"code={expect_code}".encode()
                assert needle in res.stdout, f"{label} expected {needle!r}, got {res.stdout!r}"

    print(
        f"TEST_STD_SCHEMA_ENGINE=PASS det=1 zero_libc=1 sums={sums_count} "
        f"manifest={manifest_count} imports={imports_count} neg_guard={neg_checks}/{neg_checks} "
        f"selftest=20/20 vectors={len(vectors)}/{len(vectors)} sha256={fast_sha[:16]}"
    )


if __name__ == "__main__":
    main()
