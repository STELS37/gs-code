# kerberos-spnego-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security guard implementing:

- **Strict Canonical DER TLV Parser** (X.690 §8.1.3 / §10.1): rejects indefinite length (`0x80`), non-minimal long-form lengths, negative/non-minimal integers, length overflow, truncation, and trailing bytes.
- **RFC 4120 Kerberos v5 Guard**: validates `[APPLICATION msg-type]` framing (`10, 11, 12, 13, 14, 15, 30`), `pvno=5`, outer/inner `msg-type` consistency, realm `GeneralString` length (`1..64`) and charset (`A-Za-z0-9.-_`), and encryption type allowlist (`17, 18, 19, 20`) while rejecting weak DES/RC4 (`1, 2, 3, 23, 24`) in strict mode.
- **RFC 4178 SPNEGO Guard**: verifies `[APPLICATION 0]` + OID `1.3.6.1.5.5.2` prefix, `NegTokenInit` (`[0]`) / `NegTokenResp` (`[1]`) choice tags, `negState` bounds (`0..3`), `mechTypes` allowlist (`krb5` `1.2.840.113554.1.2.2` and MS `krb5` `1.2.840.48018.1.2.2`), rejects empty `mechTypes`, and blocks NTLM OID (`1.3.6.1.4.1.311.2.2.10`) downgrade in strict mode.

Strict single-use linear `s:ints` discipline (`__l_*` CPS helpers, zero recursion, pure `iterate(...)` loops) per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`. Does not modify `std/`.

## Artifacts

- `kerberos_spnego_pure_gs_gate.gs` — Pure-GS implementation and 42-check deterministic self-test & negative-tamper/downgrade gate.
- `kerberos_spnego_pure_gs_gate.elf` — Static zero-libc ELF64 binary (`INTERP=0 DYNAMIC=0 NEEDED=0`).
- `SHA256SUMS` — Integrity manifest for the subsystem files.

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/kerberos-spnego-pure-gs/kerberos_spnego_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/kerberos-spnego-pure-gs/kerberos_spnego_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Run under `env -i PATH=""` with stdin `<Q 8192` + `32768` zero bytes.

## Region Summary ABI (`s[7936..7985]`)

- `s[7936]`: `overall_ok` (`1` = PASS)
- `s[7937]`: `passed` (`42`)
- `s[7938]`: `total` (`42`)
- `s[7939]`: `last_fail` (`0`)
- `s[7940]`: `der_ok` (`1`)
- `s[7941]`: `krb_ok` (`1`)
- `s[7942]`: `spnego_ok` (`1`)
- `s[7943]`: `magic` (`1263685191` / `0x4B524247`, `"KRBG"`)
- `s[7944..7985]`: per-check `PASS(1)/FAIL(0)` flags (`1..42`).
