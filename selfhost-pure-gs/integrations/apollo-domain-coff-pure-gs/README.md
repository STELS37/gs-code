# apollo-domain-coff-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Apollo Domain/OS 68k COFF 20-byte big-endian file headers (`0x00..0x13`).

## Validation Rules
- Minimum length `>= 20` bytes
- BE16 `f_magic` in `{0x0268 (Apollo 68k), 0x0150 (MC68K), 0x0151 (MC68KWR)}`
- BE16 `f_nscns` in `1..64`
- BE16 `f_opthdr` in `{0, 28, 36}`
- Optional header + section table bounds: `20 + f_opthdr + f_nscns * 40 <= buf_len`
- BE32 `f_symptr`: bit 31 clear, and either `0` or in `[20 + f_opthdr + f_nscns * 40, buf_len]`
- BE32 `f_nsyms`: bit 31 clear, and `0` when `f_symptr == 0`
- BE32 `f_timdat` and BE16 `f_flags` accepted without bit-31 shifts

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/apollo-domain-coff-pure-gs/apollo_domain_coff_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/apollo-domain-coff-pure-gs/apollo_domain_coff_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/apollo-domain-coff-pure-gs/SHA256SUMS
```

## Results
- Binary: `apollo_domain_coff_pure_gs_gate.elf` (`8826` B, `sha256: a12d94340369e1e65504442c264cf38fba4ee65a012d9554f6f0036e7b11263b`)
- Static zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=1`
- Self-test (`env -i PATH=""`): `44/44 PASS` (12 positive, 32 negative)
- 2-run stdout SHA-256 parity: `822984e74d8e2bb43e1f5e6eb02decec9fbbd51c3cf749cda6dc2f662f3f9364`
