# config-parser-pure-gs

Deterministic Pure-GS zero-libc configuration parser and validator gate (`config_parser_pure_gs_gate.{gs,elf}`) covering:

- **INI / systemd unit drop-in**: `[Section]`, `Key=Value`, `#`/`;` comments, empty-value reset (`ExecStart=`), fail-closed on missing `=` (`-4`), unclosed `[` (`-3`), empty section/key (`-5`), trailing garbage after `]` (`-6`), NUL (`-1`), and CR (`-2`).
- **TOML v1.0 core subset**: `[table]`, `[[array]]`, basic/literal strings with escape validation, booleans, integers with `_` separator and `0x` hex, inline tables `{ a = 1, b = true }`, fail-closed on duplicate table key (`-12`), duplicate inline table key (`-13`), unclosed string/bad escape (`-14`), bad bool (`-15`), bad integer (`-16`), unclosed inline table (`-17`), and invalid key (`-18`).
- **YAML safe-subset**: block mapping, sequence `- item`, nested indentation (`MAX_DEPTH = 8`), `#` comments, single/double quoted strings, fail-closed on tab indentation (`-20`), anchors `&` (`-21`) and aliases `*` (`-22`, billion-laughs bomb guard), malformed quotes (`-23`), malformed colon (`-24`), nesting depth > 8 (`-25`), and NUL/CR (`-26`).

## Guarantees

- **Zero libc / pure static ELF64**: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true` (`55,418` bytes, SHA-256 `e7c2d45e08b658bab2db561f18a40eb5b5f7ae184d29634d60294326d906c52d`).
- **Pure-GS / zero `.sh`**: only `.gs`, `.elf`, `SHA256SUMS`, and `README.md`.
- **Linear `s:ints` & `iterate`**: strictly single-use linear `ints` bindings (following `docs/PURE_GS_LINEAR_INTS_GUIDE.md`) and zero recursion.

## Verification

Compiled with:
```text
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  config_parser_pure_gs_gate.gs config_parser_pure_gs_gate.elf \
  --regions 1 --scalars 0 --geo 8192,0,0 --region-result
```

- **Gate summary (`s[7936..7947]`)**: `ok=1`, `34/34` PASS (`10` INI + `12` TOML + `12` YAML), `first_fail_id=0`, `ini_cp=1`, `toml_cp=1`, `yaml_cp=1`, `max_yaml_depth=8`.
- **2-run output parity under `env -i PATH=""`**: SHA-256 `6fa04a4b788fa68f248942ebc019f47ce5d87a811561c92ca12d40b604ab077b` (identical across both runs).
- **Wire ABI (`--region-result`)**: stdin 8-byte header `[8192 u32 LE, 0 u32 LE]` + 32,768 zero bytes; stdout 32,768 bytes (`8192` signed 32-bit LE ints).
- **Integrity**: `sha256sum -c SHA256SUMS`
