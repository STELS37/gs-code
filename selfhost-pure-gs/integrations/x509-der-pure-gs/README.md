# X.509 v3 DER/ASN.1 Certificate & Chain Verifier (Pure-GS Zero-Libc)

Standalone deterministic zero-libc Pure-GS subsystem under `selfhost-pure-gs/integrations/x509-der-pure-gs/` implementing strict DER/TLV parsing and fail-closed TLS 1.3 X.509 v3 certificate & chain validation (RFC 5280).

## Build

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/x509-der-pure-gs/x509_der_verifier_gate.gs \
  selfhost-pure-gs/integrations/x509-der-pure-gs/x509_der_verifier_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 12288,0,0 --bool-mask 0 --region-result
```

- Output ELF64: `419322` bytes, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- `x509_der_verifier_gate.elf` SHA-256: `3c08437dba9ff3c8f1d5dd5d333505b944f23758d8d1c9f6990f064fc148230e`.

## Region-Result ABI (`geo=12288`)

- Input on stdin: `u64_le(12288) + 12288 * i32_le` (`49,160` bytes).
- Output on stdout: `12288 * i32_le` (`49,152` raw bytes, zero header).
- Optional external tamper header `s[0..3]`:
  - `s[0] = 1479876665` (`"X509"`)
  - `s[1] = tamper_mode` (`0` = normal, `1` = override `now` to `s[2], s[3]`, `2` = flip leaf byte at `1024`)
- Summary slots `s[10240..10251]`:
  - `(ok, checks_passed, checks_total, first_fail_id, cat_der_ok, cat_validity_ok, cat_ext_ok, cat_chain_ok, last_err_code, magic, version, tamper_mode_seen)`
  - Baseline: `(1, 24, 24, 0, 1, 1, 1, 1, 17, 1479876665, 1, 0)` under `env -i PATH=""`.
  - 2-run output SHA-256 parity: `fb9210066fcf18d38cc4541cd567e0e02b219c34dfc48878955a0ea1fb6ace77`.

## Coverage (24 Checks, Fail-Closed)

1. Strict DER/TLV (`1..6`): short/long canonical lengths, reject indefinite length `0x80`, reject non-canonical length, reject truncated TLV, reject trailing garbage.
2. Validity & time (`7..11`): `UTCTime`/`GeneralizedTime`, reject expired (`now > notAfter`), reject not-yet-valid (`now < notBefore`), reject invalid time encoding.
3. SAN & EKU (`12..18`): exact match, case-insensitive match, single-label wildcard (`*.example.com`), reject multi-label/apex/too-short wildcard, reject EKU missing `serverAuth`.
4. 3-cert chain & constraints (`19..24`): valid leaf→intermediate→root chain, reject `CA!=true`, reject non-canonical DER `BOOLEAN`, reject missing `keyCertSign`, reject `pathLen` violation, reject chain depth limit exceeded.

## Negative Tamper Verification (`env -i PATH=""`)

- Mode `1` (`now = 20290101 12:00:00`): `ok=0, passed=20/24, first_fail_id=19, cat_chain_ok=0`.
- Mode `2` (flip leaf byte `1024`): `ok=0, passed=23/24, first_fail_id=19, cat_chain_ok=0`.
