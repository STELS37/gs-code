# resp3-pure-gs

Standalone deterministic Pure-GS zero-libc Redis RESP2 / RESP3 codec, security validator, and restricted-mode command allowlist compiled with `gs_driver_p3.elf --det-compile`.

All code follows strict linear single-use `s:ints` discipline (no recursion, `iterate` + explicit container frame stack with `MAX_DEPTH=4`) and does not modify `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`.

## Files

- `resp3_pure_gs_gate.gs` — RESP2/RESP3 encoder & strict decoder (all 13 type prefixes: `+ - : $ * _ # , ( % ~ | >`), CRLF injection guard, size/depth/duplicate-key guards, safe command builder/allowlist, and 43-check self-test gate.
- `resp3_pure_gs_gate.elf` — deterministic zero-libc ELF64 binary (`43194` B, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- `README.md` — this documentation.
- `SHA256SUMS` — SHA-256 manifest for all files in this directory.

## Build & Verify

```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/resp3-pure-gs/resp3_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/resp3-pure-gs/resp3_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

ABI:
- `stdin`: `u64_le(16384)` followed by `16384 * 8` zero bytes.
- `stdout`: `65536` bytes (`16384` signed `i32_le`).
- Summary `s[16000..16007]`: `(overall_ok, passed, total, first_fail_id, rt_ok, sec_ok, cmd_ok, magic=1380275000)` where `1380275000 = 0x52455338` (`"RES8"`).
- Per-check flags: `s[4096..4138]` (checks `1..43`).

## Limits & Security Guards

- `MAX_BULK = 256` bytes, `MAX_ELEMS = 32` entries per container, `MAX_DEPTH = 4` nested containers.
- Rejects bare `\r` or `\n` inside line-framed payloads (`+`, `-`, `:`, `#`, `_`, `,`, `(`).
- Rejects negative lengths except `-1` for RESP2 null bulk string (`$-1\r\n`) and null array (`*-1\r\n`).
- Rejects duplicate keys in `%` maps / `|` attributes and duplicate elements in `~` sets.
- Enforces strict `\r\n` framing and zero trailing bytes.
- Restricted-mode command allowlist permits `GET`, `SET`, `DEL`, `PING`, `EXPIRE` (case-insensitive) and blocks `FLUSHALL`, `CONFIG`, `EVAL`, `DEBUG`.

## Error Codes (`s[2]`)

| Code | Meaning |
| --- | --- |
| `0` | `OK` |
| `1` | `TRUNC_OR_OOB` |
| `2` | `BAD_PREFIX` |
| `3` | `BARE_CR_OR_LF` |
| `4` | `BAD_INT` |
| `5` | `NEG_LEN` |
| `6` | `SIZE_LIMIT` |
| `7` | `DEPTH_LIMIT` |
| `8` | `DUP_KEY_OR_ELEM` |
| `9` | `BAD_BOOL` |
| `10` | `BAD_NULL` |
| `11` | `TRAILING_BYTES` |
| `12` | `CMD_DENIED` |
| `13` | `BAD_CMD_FORMAT` |

## Gate Coverage (43/43 PASS)

- Checks `1..18` (`rt_ok`): round-trip encode/decode of `+`, `-`, `:42`, `:-123`, `$3`, `$0`, `$-1`, `*2`, `*-1`, `_`, `#t`, `#f`, `,3.14`, `(1234567890`, `%2`, `~2`, `|1`, `>2`.
- Checks `19..34` (`sec_ok`): bare `\r` / `\n` injection in `+` / `-` (`err=3`), missing CRLF / truncated bulk / missing bulk CRLF (`err=1`), negative bulk/array len `-2` (`err=5`), excessive bulk `300` / array `40` (`err=6`), depth `5 > 4` (`err=7`), duplicate map key / set element (`err=8`), trailing bytes (`err=11`), invalid bool `#x` (`err=9`), non-empty null `_x` (`err=10`).
- Checks `35..43` (`cmd_ok`): safe builder + decode roundtrip for `GET`, `SET`, `DEL`, `PING`, `EXPIRE`; reject `FLUSHALL`, `CONFIG`, `EVAL`, `DEBUG` (`err=12`).

## Verified Results

- ELF64 size: `43194` bytes
- ELF64 SHA-256: `b7060802734d2e85a8b1a2ca378198d56a60e37391a1d46e41ad7f6e6056e97f`
- Determinism / zero-libc: `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, compile `109 ms`
- Execution under `env -i PATH=""`:
  - `RUN1`: `rc=0`, `65536` B, `3.0 ms`, `sha256=183cc929a99c1f2971926edb3c5506774b12294f6e6c79d8a315db6eb5528917`
  - `RUN2`: `rc=0`, `65536` B, `1.9 ms`, `sha256=183cc929a99c1f2971926edb3c5506774b12294f6e6c79d8a315db6eb5528917`
  - 2-run SHA-256 parity: `True`
  - Summary `s[16000..16007]`: `(1, 43, 43, 0, 1, 1, 1, 1380275000)` (`43/43 PASS`, `FAILED: []`)
