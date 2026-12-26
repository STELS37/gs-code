# sFlow v5 (RFC 3176) Pure-GS Zero-Libc Guard

Standalone deterministic Pure-GS zero-libc parser and security verifier for sFlow v5 (RFC 3176) datagrams, headers, samples, and inner record TLVs.

## Scope
- Strict linear `s:ints` state machine with flat `iterate` (zero recursion, zero nested `iterate`, zero signed i32 bit-31 shifts).
- sFlow v5 datagram header validation: `version == 5`, `addr_type` allowlist (`1` IPv4 / `2` IPv6), exact header length (`28` B IPv4, `40` B IPv6), `num_samples <= 32` anti-DoS cap, strict rejection of truncation and trailing garbage.
- Sample & inner record TLV framing: `(enterprise << 12) | tag` split, standard sample types (`1` Flow, `2` Counter, `3` Expanded Flow, `4` Expanded Counter), exact `sample_len` and `record_len` bounds, rejection of zero-length/overflow/underrun/trailing bytes, inner record cap `<= 16` per sample.
- Self-test gate: `42/42` deterministic checks (`summary` magic `1397115987` / `0x53464C53` `"SFLS"` at `s[7936..7943]`, per-check flags at `s[7944..7985]`).

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/sflow-v5-pure-gs/sflow_v5_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/sflow-v5-pure-gs/sflow_v5_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result

sha256sum -c SHA256SUMS
```

## Verification Summary
- ELF64 size: `255530` B
- ELF64 SHA-256: `fd028a038655f20ac96f52f5f19d811aa964f5ac9e4fe1e608a728335f46c8cf`
- Deterministic 2-run compile parity: `True`
- `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Execution under `env -i PATH=""`: `42/42 PASS`, `FAILS: []`
- 2-run output SHA-256 parity: `6ff27a44d25216a205fac8fa9dc899b8a6957ea440c7085ee74ec6de48b4f1a5`
- Summary tuple: `(1, 42, 42, 0, 1, 1, 1, 1397115987)`
