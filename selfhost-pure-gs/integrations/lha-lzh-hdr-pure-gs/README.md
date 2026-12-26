# lha-lzh-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier gate for LHA/LZH archive headers (level 0 and level 1).

## Checks Enforced

- Level 0/1 framing: `hdr_size` in `22..64`, exact header byte checksum mod 256
- 5-byte ASCII method ID allowlist: `"-lh0-"`, `"-lh1-"`, `"-lh4-"`, `"-lh5-"`, `"-lh6-"`, `"-lh7-"`, `"-lhd-"`
- `level` in `{0, 1}`
- Anti-bomb & anti-overflow bounds: `comp_size <= 65536`, `orig_size <= 262144`, high-bit (`>= 0x80000000`) rejection
- Filename path-traversal & ASCII guard: non-empty (`1..16`), printable ASCII (`0x20..0x7E`), rejects leading `'/'` or `'\\'`, rejects `".."`, rejects control bytes
- Overflow-safe archive stream walk (up to 8 entries) ending with exact `0x00` EOF terminator

## Build & Verify

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/lha-lzh-hdr-pure-gs/lha_lzh_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/lha-lzh-hdr-pure-gs/lha_lzh_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result

{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } \
  | env -i PATH="" ./selfhost-pure-gs/integrations/lha-lzh-hdr-pure-gs/lha_lzh_hdr_pure_gs_gate.elf > out.bin
```

Summary tuple at `s[7936..7943]`: `(0, 48, 48, 0, 47, 0, 1279803701, 1)` (`0x4C484135` = `"LHA5"`).
