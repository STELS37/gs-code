# Native Subsystems Zero-Libc Batch 21

Deterministic standalone zero-libc ELF64 gate (`native_pg_scram_comp_gate.elf`) linked against `selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s`.

## Covered modules
- `examples/native-postgres.gs` — wire frame builder for `SELECT $1::int4 + $2::int4` (`Parse`/`Bind`/`Execute`/`Sync`), capacity guard (`<32` -> error `3`), phase and int32 parameter bounds (error `4`).
- `examples/native-scram.gs` — packed literal decoding for `tls-server-end-point` (`bindingBytes==0?0:20`) and phase-5 authentication predicate (`s[0]==1 && s[3]==5`).
- `examples/native-compression.gs` — gzip/zlib mode dispatch (`gzip_compress`/`gzip_expand` mode 2, `zlib_uncompressed` mode 1) and 2048-word arena span invariants.
