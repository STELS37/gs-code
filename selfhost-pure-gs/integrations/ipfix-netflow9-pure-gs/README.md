# IPFIX (RFC 7011) & NetFlow v9 (RFC 3954) Pure-GS Zero-Libc Guard

Standalone deterministic Pure-GS zero-libc parser and security verifier for IPFIX (`ver==10`, RFC 7011) and NetFlow v9 (`ver==9`, RFC 3954) headers, sets, templates, options templates, enterprise Information Element IDs, and data sets.

## Scope
- Strict linear `s:ints` state machine with flat `iterate(nf_step, 128, ...)` (zero recursion, zero nested `iterate`, zero signed i32 bit-31 shifts).
- Headers: IPFIX (`ver==10`, 16B header, exact `length` match, `export_time`, `seq`, `obs_domain_id`) and NetFlow v9 (`ver==9`, 20B header, `count`, `sys_uptime`, `unix_secs`, `seq`, `source_id`). Rejects truncation and trailing garbage.
- Sets & Templates: strict Set ID allowlists (`2`/`3`/`>=256` for IPFIX, `0`/`1`/`>=256` for NetFlow v9), `set_len >= 4`, template ID `>= 256`, enterprise bit (`0x8000`) & 4B PEN handling for IPFIX, variable-length `0xFFFF` IE allowed in IPFIX only, options template scope/option bounds, anti-DoS caps (`<= 32` sets/fields).
- Self-test gate: `42/42` deterministic checks (`summary` magic `1229997656` at `s[7936..7943]`, per-check flags at `s[7944..7985]`).

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/ipfix-netflow9-pure-gs/ipfix_netflow9_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/ipfix-netflow9-pure-gs/ipfix_netflow9_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result

sha256sum -c SHA256SUMS
```

## Verification Summary
- ELF64 size: `116010` B
- ELF64 SHA-256: `f83cecba3bd207581ebc2ccc1e4a4589ceb7349863e3163513615732605ba211`
- Deterministic 2-run compile parity: `True`
- `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Execution under `env -i PATH=""`: `42/42 PASS`, `FAILS: []`
- 2-run output SHA-256 parity: `15149cbdeeb1375346ac23763f630bfcc717be463629db7c889d82022cc83eab`
- Summary tuple: `(1, 42, 42, 0, 1, 1, 1, 1229997656)`
