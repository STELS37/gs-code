# GPT Header & Partition Entry Guard (Pure-GS Zero-Libc)

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for GUID Partition Table (GPT) headers and partition entry arrays under `selfhost-pure-gs/integrations/gpt-hdr-pure-gs/`.

## Build
```sh
gs_driver_p3.elf --det-compile gpt_hdr_pure_gs_gate.gs gpt_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
```

## Checks (44/44)
- Header framing: exact `"EFI PART"` signature, revision `0x00010000`, `92 <= header_size <= 512` (and `<= hdr_len`), reserved field `== 0`, hi32 LBA zero check.
- LBA placement: `current_lba == 1` & `backup_lba == last_lba` (primary) or reversed (backup), `2 <= first_usable_lba <= last_usable_lba < last_lba`, non-zero DiskGUID.
- Entry table geometry: `sizeof_partition_entry` in `{128, 256, 512}`, `1 <= num_partition_entries <= 128`, table bounds disjoint from header/backup/usable range.
- Active partition security guards: non-zero UniqueGUID, `first_usable <= first_lba <= last_lba <= last_usable`, hi32 zero check, non-empty/non-whitespace UTF-16LE name guard, pairwise anti-overlap rejection.

## Runtime ABI
- Input: `<Q4096i` (`4096` i32 LE words, `op=1` single case, `op=99` 44-test selftest).
- Output: `16384` bytes (`w[0]=1196446792 ("GPTH")`, `w[1]=OK`, `w[2]=ERR`, `w[3]=VAL/TOTAL`, `w[4]=PASS`).
- Executed under `env -i PATH=""`, `INTERP=0 DYNAMIC=0 NEEDED=0`, deterministic 2-run SHA-256 parity.
