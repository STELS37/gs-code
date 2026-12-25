# saml-xml-pure-gs

Standalone deterministic Pure-GS zero-libc strict XML security guard (XXE, DTD, entity expansion, comment smuggling, CDATA, duplicate attributes, nesting bomb) and SAML 2.0 Response/Assertion verifier (anti-XML-Signature-Wrapping / XSW guard, ID uniqueness, exact claim matching, temporal bounds with clock skew) compiled with `gs_driver_p3.elf --det-compile`.

All code follows strict linear single-use `s:ints` discipline (no recursion, `iterate` + explicit tag stack with `MAX_DEPTH=8`) and does not modify `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`.

## Files

- `saml_xml_pure_gs_gate.gs` — byte-level strict XML parser/guard, SAML 2.0 XSW/policy verifier, and 40-check self-test gate.
- `saml_xml_pure_gs_gate.elf` — deterministic zero-libc ELF64 binary (`81994` B, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- `README.md` — this documentation.
- `SHA256SUMS` — SHA-256 manifest for all files in this directory.

## Build & Verify

```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/saml-xml-pure-gs/saml_xml_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/saml-xml-pure-gs/saml_xml_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

ABI:
- `stdin`: `u64_le(16384)` followed by `16384 * 8` zero bytes.
- `stdout`: `65536` bytes (`16384` signed `i32_le`).
- Summary `s[16000..16007]`: `(overall_ok, passed, total, first_fail_id, xml_sec_ok, saml_pos_ok, saml_neg_ok, magic=1396788556)` where `1396788556 = 0x53414D4C` (`"SAML"`).
- Per-check flags: `s[4096..4135]` (checks `1..40`).

## Error / Reason Codes (`s[2]`, `s[14]`)

| Code | Meaning |
| --- | --- |
| `0` | `ALLOW` / `OK` |
| `1` | `MALFORMED_XML` |
| `2` | `DTD_FORBIDDEN` (`<!DOCTYPE`) |
| `3` | `ENTITY_FORBIDDEN` (`<!ENTITY`) |
| `4` | `PI_FORBIDDEN` (`<?...?>`) |
| `5` | `COMMENT_FORBIDDEN` (`<!--...-->`) |
| `6` | `CDATA_FORBIDDEN` (`<![CDATA[`) |
| `7` | `DUP_ATTR` |
| `8` | `TAG_MISMATCH` |
| `9` | `DEPTH_LIMIT` (`> 8`) |
| `10` | `TRAILING_GARBAGE` |
| `11` | `ENTITY_REF_FORBIDDEN` (`&...;`) |
| `12` | `BAD_ASSERTION_COUNT` (must equal `1`) |
| `13` | `XSW_WRAPPED_ASSERTION` (must be direct child of `Response`) |
| `14` | `BAD_SIGNATURE_COUNT` (must equal `1` inside `Assertion`) |
| `15` | `XSW_SIGNATURE_REF_MISMATCH` (`URI != "#" + Assertion.ID`) |
| `16` | `DUP_ID` (duplicate `ID` across document) |
| `17` | `ISSUER_MISMATCH` |
| `18` | `AUDIENCE_MISMATCH` |
| `19` | `RECIPIENT_MISMATCH` |
| `20` | `IN_RESPONSE_TO_MISMATCH` |
| `21` | `NOT_YET_VALID` (`now + skew < NotBefore`) |
| `22` | `EXPIRED` (`now >= NotOnOrAfter + skew`) |
| `23` | `MISSING_SAML_FIELD` |

## Gate Coverage (40/40 PASS)

- Checks `1..14` (`xml_sec_ok`): reject `<!DOCTYPE`, `<!ENTITY`, `<?...?>`, `<!--...-->`, `<![CDATA[`, `&...;`, duplicate attributes, mismatched/unclosed tags, nesting depth `9 > 8`, trailing garbage, unterminated tag, unquoted attribute, bare `<` at EOF.
- Checks `15..18` (`saml_pos_ok`): valid SAML 2.0 Response/Assertion/Signature, exact lower/upper clock-skew boundaries (`skew=30`), valid `Status` sibling before `Assertion`.
- Checks `19..40` (`saml_neg_ok`): 0/2 `Assertion`s (`err=12`), XSW wrapped `Assertion` inside `Ext`/`Status` (`err=13`), 0/2 `Signature`s (`err=14`), wrong/unprefixed `URI` (`err=15`), duplicate `ID` (`err=16`), wrong `Issuer`/`Audience`/`Recipient`/`InResponseTo` (`err=17..20`), temporal `NotBefore`/`NotOnOrAfter` rejects (`err=21..22`), missing required SAML fields (`err=23`).

## Verified Results

- ELF64 size: `81994` bytes
- ELF64 SHA-256: `64a997ff0d5d7013ea988017f3df8371da037c5abaeec2b3fef892a4535b04fd`
- Determinism / zero-libc: `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, compile `194 ms`
- Execution under `env -i PATH=""`:
  - `RUN1`: `rc=0`, `65536` B, `4.3 ms`, `sha256=23f3a51e010bb828c174581df75ac1b9a7a42915f2f18628b5faa056e6b8e82c`
  - `RUN2`: `rc=0`, `65536` B, `3.7 ms`, `sha256=23f3a51e010bb828c174581df75ac1b9a7a42915f2f18628b5faa056e6b8e82c`
  - 2-run SHA-256 parity: `True`
  - Summary `s[16000..16007]`: `(1, 40, 40, 0, 1, 1, 1, 1396788556)` (`40/40 PASS`, `FAILED: []`)
