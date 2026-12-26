# psion-sibo-opl-hdr-pure-gs

Pure-GS zero-libc ELF64 validator for **Psion Series 3 SIBO `.OPA`/`.OPO` OPL object file headers** (`"OPLObjectFile**\0"`) and procedure table entries.

## Checks (`44/44` built-in self-tests)
- **Header & framing (16 tests):** `buf_len >= 24`, byte range `0..255`, exact 16-byte magic `"OPLObjectFile**\0"`, LE16 `file_version` in `{1, 2}`, LE16 `header_size` (`>= 24` and `<= buf_len`), LE32 `source_len` bit-31 overflow check.
- **Procedure count & framing (14 tests):** optional `num_procs` (`1..64`), truncation detection, flat byte-cursor state-machine walk over procedure entries.
- **Procedure names & offsets (14 tests):** `name_len` in `1..32`, printable ASCII (`0x20..0x7E`), LE16 `proc_off < buf_len`, parsed field readout.

## Build & Verify
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/psion-sibo-opl-hdr-pure-gs/psion_sibo_opl_hdr_pure_gs_gate.gs \
  psion_sibo_opl_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
# Stdin: uint64 LE(8192) + 32768 zero bytes -> Stdout: 32768 bytes (8192 x int32 LE)
```

- Static zero-libc ELF64: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- Binary size: ` B`
- ELF64 SHA-256: ``
- Result magic: `0x5349424f` (`"SIBO"`)
