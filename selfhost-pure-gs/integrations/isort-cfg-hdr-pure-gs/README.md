# `isort-cfg-hdr-pure-gs`

Standalone pure-GS static zero-libc ELF64 validator gate for Python `.isort.cfg` `[settings]` INI configurations.

## Contract & Scope
- Input length bounds: `1..511` bytes (`--geo 8192,0,0,0,0,0,0,0 --region-result`).
- Requires unique `[settings]` section; rejects unknown, unclosed, empty, or duplicate sections.
- Rejects CR without LF, tab characters, and control bytes; accepts `LF` and `CRLF` line endings and `#`/`;` comments.
- Rejects preamble directives before `[settings]`, lines missing `=`, unknown keys, and duplicate keys.
- Allowlisted keys: `profile` (enum: `black/django/pycharm/google/open_stack/plone/attrs/hug/wemake/appnexus`), `line_length` (`1..1024`), `multi_line_output` (`0..11`), `force_grid_wrap` (`0..100`), `include_trailing_comma`, `use_parentheses`, `ensure_newline_before_comments`, `combine_as_imports`, `force_single_line` (bool: `true/false/True/False/1/0`), `skip`, `skip_glob`, `known_first_party`, `known_third_party`, `sections` (non-empty safe value).
- Embedded self-test suite: **45/45 PASS** (`FAIL_COUNT=0`).

## Build & Verification
```sh
/srv/projects/gs-code/selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile isort_cfg_hdr_pure_gs_gate.gs isort_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Binary size: **`` bytes**
- SHA-256: ``
- Deterministic 2x build: `DET=true`
- Static zero-libc ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`
- 2-run parity under `env -i PATH=""`: ``
