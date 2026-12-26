# tar-ustar-pax-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier gate for **POSIX.1-1988 ustar / POSIX.1-2001 PAX tar**:

- **Framing & Checksum**: exact `512`-byte block alignment, valid `"ustar\0"` magic and `"00"` version, unsigned octal checksum verification (header bytes `148..155` treated as ASCII spaces), exact two zero `512`-byte EOF blocks terminator, and rejection of truncation or trailing garbage.
- **PAX & Security guards**: typeflag allowlist (`'0'`/`'\0'` reg, `'5'` dir, `'x'` pax_hdr; rejects `'1'` hardlink, `'2'` symlink, `'3'`/`'4'` char/block dev, `'6'` fifo in strict mode), anti-path-traversal (rejects leading `'/'`, `..` segments, and control bytes), canonical PAX record `<decimal_len> <key>=<value>\n` bounds (no leading zeros, trailing `\n`, `=` required), entry count cap (`<= 32`), and file size cap (`<= 16 MB`).

Does not modify `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`.

## Build & Verify

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/tar-ustar-pax-pure-gs/tar_ustar_pax_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/tar-ustar-pax-pure-gs/tar_ustar_pax_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

ABI: stdin `u64_le(16384)` + `16384 * 8` zero bytes; stdout `65536` bytes (`16384` `i32_le`).

- `s[16000]` = `overall_ok` (`1` = ALL PASS)
- `s[16001]` = `checks_passed` (`42`)
- `s[16002]` = `checks_total` (`42`)
- `s[16003]` = `first_fail_id` (`0`)
- `s[16004]` = `ustar_ok` (`1`, checks `1..21`)
- `s[16005]` = `sec_ok` (`1`, checks `22..42`)
- `s[16006]` = magic `1413567025` (`0x54415231` `"TAR1"`)
- `s[4096..4137]` = per-check PASS (`1`) / FAIL (`0`) flags

## Verified Artifacts

- `tar_ustar_pax_pure_gs_gate.elf`: `23,322` bytes, SHA-256 `c13a9fcbda90d3cd67b4bb5fd2c7edb9aa96d114bc4802a09702b0e1078b3d2a`
- `DET_BUILD=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- `env -i PATH=""` self-test: `42/42 PASS`, 2-run stdout SHA-256 parity `62913358dba42e402cd7b42ff77ef219d0f118a9610ebbf6c801d54afd25efbf`
