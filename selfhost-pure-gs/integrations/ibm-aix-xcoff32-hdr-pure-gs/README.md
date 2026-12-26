# ibm-aix-xcoff32-hdr-pure-gs

Pure-GS zero-libc ELF64 validator for the **IBM AIX XCOFF32** (`0x01DF`) 20-byte big-endian file header and 72-byte auxiliary optional header.

## Checks (`44/44` built-in self-tests)
- **File header & framing (16 tests):** `buf_len >= 20`, byte range `0..255`, BE16 `f_magic == 0x01DF`, BE16 `f_nscns` in `1..64`, BE16 `f_opthdr` in `{0, 72}`.
- **Symbol table bounds (14 tests):** BE32 `f_symptr`/`f_nsyms` bit-31 overflow checks, `f_nsyms == 0` when `f_symptr == 0`, `f_symptr >= 20 + f_opthdr + f_nscns*40` and `<= buf_len`.
- **Auxiliary optional header (14 tests):** `buf_len >= 92` when `f_opthdr == 72`, `o_mflag == 0x010B`, `o_vstamp >= 1`, safe non-negative `o_tsize`/`o_dsize`/`o_bsize`, section indices `o_snentry`/`o_sntext`/`o_sndata` in `1..f_nscns`, parsed field readout.

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/ibm-aix-xcoff32-hdr-pure-gs/ibm_aix_xcoff32_hdr_pure_gs_gate.gs \
  ibm_aix_xcoff32_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
# Stdin: uint64 LE(8192) + 32768 zero bytes -> Stdout: 32768 bytes (8192 x int32 LE)
```

- Static zero-libc ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- Binary size: ` B`
- ELF64 SHA-256: ``
- Result magic: `0x58434f33` (`"XCO3"`)
