# `package-json-npm-hdr-pure-gs`

Standalone Pure-GS zero-libc ELF64 validator for npm `package.json` manifests.

## Scope

- Parses strict JSON objects with balanced `{}`/`[]` nesting (depth `<= 16`), quoted strings with backslash escapes, and rejects unescaped control bytes (`< 32`), trailing commas, and trailing data.
- Requires non-empty lowercase `"name"` matching `[a-z0-9@._/-]+` and SemVer `"version"` (`X.Y.Z`, no leading zeros on multi-digit components, optional `-prerelease`/`+build`).
- Validates optional `"type"` in `{"module", "commonjs"}`, optional boolean `"private"`, and optional `"scripts"`, `"dependencies"`, and `"devDependencies"` as flat JSON objects with string values only.
- Rejects duplicate top-level keys using dual prime polynomial hashes + length across up to 16 top-level entries.

## Self-Test & Build

- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile`
- Geometry: `--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Runtime ABI: stdin `uint64(8192)` + `8192 * 4` zero bytes; stdout `8192` little-endian `i32` slots (`[0..43]` per-test flags, `[60]=passed`, `[61]=total=44`).
- Verification: `44/44 PASS` under `env -i PATH=""`, 2x deterministic build (`DET=1`), `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
