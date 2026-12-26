# solaris-sun-vlabel-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for SunOS / Solaris SPARC 512-byte disklabels (`0xDABE` magic, `0x00..0x1FF`).

## Validation Rules
- Minimum length `>= 512` bytes
- `dkl_asciilabel` (`0x00..0x7F`): NUL-padded printable ASCII (`0x20..0x7E`, zero bytes strictly after first NUL)
- BE16 geometry: `dkl_rpm >= 1`, `dkl_pcyl >= dkl_ncyl >= 1`, `dkl_nhead >= 1`, `dkl_nsect >= 1`
- 8 partition entries at `0x1BC..0x1FB`: `BE32 start_cyl` non-negative and `< dkl_ncyl`, `BE32 num_blocks` non-negative (bit 31 clear)
- BE16 `dkl_magic == 0xDABE` (`0x1FC..0x1FD`)
- BE16 `dkl_cksum` (`0x1FE..0x1FF`): XOR of all 256 BE16 words equals `0x0000`

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/solaris-sun-vlabel-pure-gs/solaris_sun_vlabel_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/solaris-sun-vlabel-pure-gs/solaris_sun_vlabel_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/solaris-sun-vlabel-pure-gs/SHA256SUMS
```

## Results
- Binary: `solaris_sun_vlabel_pure_gs_gate.elf` (`22106` B, `sha256: 67584adf3a10b46f14fe5cab7bc6733f79a1b9c86f84f81850e8b8f1d24610f6`)
- Static zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=1`
- Self-test (`env -i PATH=""`): `44/44 PASS` (11 positive, 33 negative)
- 2-run stdout SHA-256 parity: `8d88a1893189040488b6b49bb0bdcfed2658e04135baa80d6bfde52a71954270`
