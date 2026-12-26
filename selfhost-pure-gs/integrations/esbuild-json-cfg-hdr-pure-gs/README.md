# esbuild-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for esbuild build-options JSON configuration files (pivoted from existing `typedoc-json-cfg-hdr-pure-gs`).

## Rules Verified
- Strict root JSON object (`>= 1` top-level key, balanced `{}`/`[]`, depth `<= 16`, trailing-comma rejection, raw control-byte `< 0x20` rejection).
- Allowlisted top-level keys with 12-bit duplicate key mask:
  - `entryPoints`, `external` (arrays of non-empty strings)
  - `bundle`, `minify`, `splitting`, `treeShaking` (booleans)
  - `sourcemap` (boolean or `"linked"|"inline"|"external"|"both"`)
  - `platform` (`"browser"|"node"|"neutral"`)
  - `format` (`"iife"|"cjs"|"esm"`)
  - `target` (non-empty string or array of non-empty strings)
  - `outfile`, `outdir` (non-empty strings)

## Build & Verify
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile` (`geo=8192`, `--regions 1 --scalars 0 --region-result`)
- Binary: `esbuild_json_cfg_hdr_pure_gs_gate.elf` ( B, sha256 ``)
- Static zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-test: `48/48 PASS` (20 valid, 28 invalid) under `env -i PATH=""`
