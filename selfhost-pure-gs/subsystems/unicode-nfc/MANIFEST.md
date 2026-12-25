# Pure-GS Subsystem: `unicode-nfc` (`src/selfhost/unicode-nfc.gs`)

- **Sources**: unmodified `src/selfhost/unicode-nfc.gs` (`118,248 B`, 95 functions, full Unicode NFC composition tables)
- **Entrypoint**: `nfc_compose(a:int,b:int) -> int` (`--ordinal 86`)
- **Build Flags**: `--ordinal 86 --regions 0 --scalars 2 --scalar-result`
- **Toolchain**: `selfhost-pure-gs/bin/gs_launcher_p2.elf` (`env -i PATH=""`)
- **Binary**: `bin/nfc_compose.elf` (`206,539 B`)
- **SHA-256**: `c04f902d59384ac387ad92a3e31cb2e27ec5e8400128036ce3ed3c8263c1ccc6`
- **Hardening**: `DET=true`, `ZERO_LIBC=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`
- **Verification Status**: **VERIFIED 21/21 differential parity** against Python `unicodedata.normalize("NFC", ...)` (`env -i PATH=""`): 20/20 composition pairs (Latin accents `À/Á/Â/Ä/Ç/É/é/ñ/ö/ü/Å/Õ/Ú`, Cyrillic `Й/й/Ё/ё`, Hangul `가`, non-composing pairs) + 1/1 fail-closed empty-stdin guard (`rc!=0`).
- **Latency** (`env -i PATH=""`, 20 runs): `min=0.427ms`, `p50=0.483ms`, `max=1.493ms`
- **Note**: Full `unicode_nfc(s:ints)` (`341,984 B`, `DET=true`) still hits `rc=3` at runtime due to dynamic `ints_concat`; `nfc_compose.elf` exposes the full zero-libc NFC composition oracle directly.
