# HTTP Structured Field Values (RFC 9651) — Pure-GS Zero-Libc Gate

Standalone deterministic Pure-GS zero-libc parser and security validator for **RFC 9651** (obsoleting RFC 8941) HTTP Structured Field Values (`List`, `Inner List`, `Dictionary`, `Item`, `Integer`, `Decimal`, `String`, `Token`, `Byte Sequence`, `Boolean`, `Parameters`).

- Strict linear single-use `s:ints` (`docs/PURE_GS_LINEAR_INTS_GUIDE.md`, no recursion, `iterate` only).
- Does **not** modify `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`.
- Zero `.sh`, `.py`, `.mjs`, or `.c` files added or modified.

## Build & Verify ABI

```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile selfhost-pure-gs/integrations/http-sfv-pure-gs/http_sfv_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/http-sfv-pure-gs/http_sfv_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

- **Input (`stdin`)**: `u64_le(16384)` followed by `16384 * 8` zero bytes.
- **Output (`stdout`)**: `65536` bytes (`16384` signed `i32_le`).
- **Execution**: `env -i PATH="" ./http_sfv_pure_gs_gate.elf` (static ELF64, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).

## Summary Layout (`s[16000..16007]`)

| Slot | Meaning | Expected |
| --- | --- | --- |
| `s[16000]` | `overall_ok` | `1` |
| `s[16001]` | `checks_passed` | `42` |
| `s[16002]` | `checks_total` | `42` |
| `s[16003]` | `first_fail_id` | `0` |
| `s[16004]` | `types_ok` (checks 1..16) | `1` |
| `s[16005]` | `struct_ok` (checks 17..28) | `1` |
| `s[16006]` | `sec_ok` (checks 29..42) | `1` |
| `s[16007]` | magic (`"SFV1"`) | `1397118529` (`0x53465631`) |

Per-check flags are written to `s[4096..4137]` (`1` = PASS, `0` = FAIL).

## Coverage (42/42 PASS)

- **Bare Types (1..16)**: positive/negative/max 15-digit integer, positive/negative decimal (`1..3` frac digits), ASCII string with `\\` and `\"` escapes, token charset (`foo/bar:1`, `*a`), canonical Base64 byte sequences (`:Zg==:`, `::`), boolean `?1`/`?0`, and OWS trimming.
- **Structures (17..28)**: items with parameters, lists, single-token lists, inner lists (including empty `()` and parameterized inner lists), mixed lists, dictionaries, boolean-true shorthand entries, allowed dictionary key characters (`a_1-2.3*`), and distinct multi-char keys.
- **Security & Strict RFC 9651 Rejection Guards (29..42)**:
  - Reject integer > 15 digits (`code=3`), decimal > 3 frac digits (`code=3`), trailing dot (`code=3`).
  - Reject invalid string escape (`code=4`) and unclosed string (`code=4`).
  - Reject non-canonical Base64 padding bits `:Zh==:` (`code=6`) and unpadded/bad-length `:Zg:` (`code=6`).
  - Reject invalid boolean `?2` (`code=7`).
  - Reject uppercase dictionary key `Foo=1` (`code=8`).
  - Reject duplicate dictionary key `a=1, a=2` (`code=9`) and duplicate parameter key `1;p=1;p=2` (`code=9`).
  - Reject trailing comma `1, 2,` (`code=10`), CRLF/CTL injection `1\r\n` (`code=1`), and unclosed inner list `(1 2` (`code=11`).

## Error Codes (`s[2]`)

`0`=OK, `1`=CRLF_OR_CTL_INJECTION, `2`=EMPTY_OR_TRUNCATED, `3`=BAD_NUMBER_RANGE, `4`=BAD_STRING_ESCAPE, `5`=BAD_TOKEN, `6`=BAD_BYTESEQUENCE, `7`=BAD_BOOLEAN, `8`=BAD_KEY, `9`=DUP_KEY, `10`=TRAILING_COMMA_OR_GARBAGE, `11`=UNCLOSED_INNER_LIST, `12`=DOS_LIMIT.
