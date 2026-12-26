# systemd-environment-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Linux `/etc/environment` and `/etc/environment.d/*.conf` files (`environment.d(5)`). Distinct in scope from `dotenv-envfile-hdr-pure-gs/`: strictly enforces systemd `environment.d(5)` rules (e.g., rejects `export ` prefix and duplicate keys).

## Rules Verified

- ASCII LF and CRLF line endings (bare `CR` rejected).
- Blank lines (horizontal whitespace only) and `#` comment lines allowed.
- `KEY=VALUE` assignments with `[A-Za-z_][A-Za-z0-9_]*` key (no digit-leading keys, no spaces before `=`, no `export ` prefix).
- Optional matching single (`'...' `) or double (`"..."` with backslash escapes) quotes; empty quoted values allowed; trailing characters after closing quote rejected.
- Duplicate key rejection (up to 16 keys).
- Rejects empty, whitespace-only, comment-only, oversized (`> 256` bytes), missing `=`, unterminated quotes, and control bytes (`< 0x20` except tab/LF/CR, plus `0x7F`).

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/systemd-environment-conf-hdr-pure-gs/systemd_environment_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/systemd-environment-conf-hdr-pure-gs/systemd_environment_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Magic: `0x454E5643` (`"ENVC"`)
- Output slots: `s[0]=MAGIC`, `s[1]=PASS`, `s[2]=FAIL`, `s[3]=TOTAL`, `s[4]=ALL_OK`, `s[100+i]=vec_ok`
- Self-test: `48/48 PASS` (`18` valid, `30` invalid)
- Binary: `` bytes, `DET=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- 2-run SHA-256 parity under `env -i PATH=""`: ``
