# wav-riff-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier gate for **RIFF/WAVE** audio containers:

- **Framing & chunk walker**: exact `"RIFF"` + LE32 `riff_size` + `"WAVE"`, exact `8 + riff_size == buf_len`, even 2-byte chunk padding alignment (`chunk_size + (chunk_size % 2)`), chunk count cap (`<= 24`), rejects truncation, bit-31 overflows, trailing garbage, and duplicate `fmt ` or `data` chunks.
- **`fmt ` & security guards**: `fmt ` size (`16`, `18`, or `40`), `audio_format` allowlist (`1` PCM, `3` IEEE_FLOAT), `channels` (`1..8`), `sample_rate` (`8000..192000`), `bits_per_sample` (`8`, `16`, `24`, `32`), exact `block_align == channels * (bits_per_sample / 8)`, exact `byte_rate == sample_rate * block_align`, and `data_size % block_align == 0`.

Does not modify `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`.

## Build & Verify

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/wav-riff-pure-gs/wav_riff_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/wav-riff-pure-gs/wav_riff_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

ABI: stdin `u64_le(16384)` + `16384 * 8` zero bytes; stdout `65536` bytes (`16384` `i32_le`).

- `s[16000]` = `overall_ok` (`1` = ALL PASS)
- `s[16001]` = `checks_passed` (`42`)
- `s[16002]` = `checks_total` (`42`)
- `s[16003]` = `first_fail_id` (`0`)
- `s[16004]` = `framing_ok` (`1`, checks `1..21`)
- `s[16005]` = `fmt_ok` (`1`, checks `22..42`)
- `s[16006]` = magic `1463899697` (`0x57415631` `"WAV1"`)
- `s[4096..4137]` = per-check PASS (`1`) / FAIL (`0`) flags

## Verified Artifacts

- `wav_riff_pure_gs_gate.elf`: `21,562` bytes, SHA-256 `f97ffd4c0441990387e4d2125edc83320e574d01876848357e2453d801b9d7b1`
- `DET_BUILD=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- `env -i PATH=""` self-test: `42/42 PASS`, 2-run stdout SHA-256 parity `99451fb402f87abbbc2cad50c62bbd6c3a7bedb0ee19f648b1d980c1f530d2cd`
