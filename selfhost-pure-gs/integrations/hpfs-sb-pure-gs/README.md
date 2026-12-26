# hpfs-sb-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier gate for the OS/2 HPFS SuperBlock (512-byte sector).

## Checks Enforced

- `buf_len >= 512` (rejects truncation)
- LE32 `magic == 0xF995E849` (bytes `0..3`) and `magic1 == 0xF995E84A` (bytes `4..7`)
- `version` (byte `8`) and `func_version` (byte `9`) in `[1..4]`
- `num_sectors >= 64` (offset `0x10`)
- `root_fnode` (offset `0x0C`) in `[18, num_sectors - 1]`
- `bad_count` (offset `0x14`) in `[0, num_sectors - 1]`
- `bad_block_list` (offset `0x20`) in `[1, num_sectors - 1]`
- `dirband_size` (offset `0x30`) `> 0`, multiple of `4`, and `<= num_sectors`
- `dirband_start` (offset `0x34`) with overflow-safe `dirband_start <= num_sectors - dirband_size`
- `dirband_bitmap` (offset `0x3C`) `< num_sectors`
- `codepage_dir_blk` (offset `0x68`) `< num_sectors`
- High-bit (`>= 0x80000000`) anti-overflow rejection on all 32-bit LE fields

## Build & Verify

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/hpfs-sb-pure-gs/hpfs_sb_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/hpfs-sb-pure-gs/hpfs_sb_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result

{ printf '\000\040\000\000\000\000\000\000'; dd if=/dev/zero bs=32768 count=1 2>/dev/null; } \
  | env -i PATH="" ./selfhost-pure-gs/integrations/hpfs-sb-pure-gs/hpfs_sb_pure_gs_gate.elf > out.bin
```

Summary tuple at `s[7936..7943]`: `(0, 48, 48, 0, 47, 0, 1213220435, 1)` (`0x48504653` = `"HPFS"`).
