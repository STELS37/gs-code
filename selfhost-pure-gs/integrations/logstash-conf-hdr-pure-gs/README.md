# logstash-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Logstash pipeline `.conf` configuration headers and block structure.

## Scope

- Allowlisted top-level blocks: `input`, `filter`, `output`
- Plugin block syntax validation and balanced `{` / `}` braces
- `#` line comments
- `LF` and `CRLF` line endings
- Duplicate top-level block rejection
- Control-byte and tab rejection

## Files

- `logstash_conf_hdr_pure_gs_gate.gs` — pure-GS source (`20,010` B, SHA-256 `94d5e71317b5d099e3c03ab97f4af65d168a1b77ef6eee3f9355bbc3bca48d2d`)
- `logstash_conf_hdr_pure_gs_gate.elf` — deterministically built zero-libc ELF64 binary (`42,186` B, SHA-256 `a5bbf92549de9ce7c086597e4fccdb0bf7d07ac8c70772f9bdbfd29d8a66c5`)
- `SHA256SUMS` — checksums for source, binary, and README

## Deterministic Build

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/logstash-conf-hdr-pure-gs/logstash_conf_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/logstash-conf-hdr-pure-gs/logstash_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification

- Determinism: `DET=true` (2× identical builds)
- Zero-libc: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Self-tests: `44/44 PASS`
- Magic: `0x4C4F4753` (`LOGS`)
- 2-run SHA-256 parity under `env -i PATH=""`: `7865c5946fc0a832c514354761c7031ebbe61cbe51a57c507146fdab32c64d16` (`LEN=32768`)
