# bzip2-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier for bzip2 stream framing.

## Enforced Guards
- Stream Header: exact 3-byte magic `"BZh"` (`0x42 0x5A 0x68`), `blockSize100k` ASCII `'1'..'9'` (`0x31..0x39`), reject empty/truncated headers and invalid block sizes.
- Compressed Block Header: exact 6-byte magic `0x31 0x41 0x59 0x26 0x53 0x59` (π digits), 4-byte `block_crc` presence, `randomised` in `{0, 1}`, `origPtr` strictly `< blockSize100k * 100000`, block count cap `<= 16`.
- Stream Trailer (EOS): exact 6-byte magic `0x17 0x72 0x45 0x38 0x50 0x90` (√π digits) + 4-byte `combined_crc`, reject missing EOS, truncation, and trailing garbage.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/bzip2-hdr-pure-gs/bzip2_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/bzip2-hdr-pure-gs/bzip2_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```
44/44 checks pass under `env -i PATH=""` with 2-run SHA-256 parity.
