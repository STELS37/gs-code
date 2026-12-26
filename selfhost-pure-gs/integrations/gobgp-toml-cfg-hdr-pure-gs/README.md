# gobgp-toml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for GoBGP `gobgpd.toml` BGP daemon TOML configuration files.

## Validated Rules
- Allowlisted table sections `[...]`:
  `[global.config]` (singleton), `[global.apply-policy.config]` (singleton),
  `[neighbors.config]`, `[neighbors.transport.config]`,
  `[neighbors.ebgp-multihop.config]`, `[neighbors.timers.config]`.
- Allowlisted array-of-tables sections `[[...]]`:
  `[[neighbors]]`, `[[policy-definitions]]`, `[[defined-sets]]`.
- Enforces table vs. array-of-tables bracket syntax and rejects duplicate singleton sections.
- Supports `#` comments (full-line and inline), `LF`/`CRLF` (rejects bare `CR`), and `key = value` assignments inside sections.
- Rejects control bytes (`0x00..0x1f` except `TAB`/`LF`/`CR`, plus `0x7f`), unknown sections, unclosed brackets, keys before any section, missing `=`, empty values, and empty/comment-only configs.

## Build & Run
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/gobgp-toml-cfg-hdr-pure-gs/gobgp_toml_cfg_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/gobgp-toml-cfg-hdr-pure-gs/gobgp_toml_cfg_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## ABI
- Header at `s[7936..7943]`: `(overall_ok, passed, total, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x47425031 "GBP1")`.
- Per-test pass flags (`0|1`) at `s[7944..7987]` (`44/44`).
