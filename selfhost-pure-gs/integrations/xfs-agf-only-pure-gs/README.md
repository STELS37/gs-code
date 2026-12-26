# xfs-agf-only-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for SGI XFS AGF headers (`"XAGF"`, `0x00..0x3F`, 64 bytes), distinct from `xfs-sb-pure-gs/` (`"XFSB"` primary superblock).

## Validation Rules
- Minimum length `>= 64` bytes
- BE32 `agf_magicnum == 0x58414746` (`"XAGF"`)
- BE32 `agf_versionnum == 1`
- BE32 `agf_seqno` non-negative (bit 31 clear)
- BE32 `agf_length >= 16` (bit 31 clear)
- BE32 `agf_roots[0..1] < agf_length` (bit 31 clear)
- BE32 `agf_levels[0..1]` in `1..8` (bit 31 clear)
- BE32 `agf_flfirst` / `agf_fllast` in `0..127` (bit 31 clear)
- BE32 `agf_freeblks <= agf_length` (bit 31 clear)
- BE32 `agf_longest <= agf_freeblks` (bit 31 clear)

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/xfs-agf-only-pure-gs/xfs_agf_only_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/xfs-agf-only-pure-gs/xfs_agf_only_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/xfs-agf-only-pure-gs/SHA256SUMS
```

## Results
- Binary: `xfs_agf_only_pure_gs_gate.elf` (`9594` B, `sha256: e95b3e5b5eba3f12ca98cc154b6cc9dfb859843da3390c7fbc845b68dc32def0`)
- Static zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=1`
- Self-test (`env -i PATH=""`): `44/44 PASS` (12 positive, 32 negative)
- 2-run stdout SHA-256 parity: `00bf524f7248c3788c0f168657206024be6bbf195e37161e6861ca16c561bc84`
