# pkcs7-cms-pure-gs

Standalone deterministic Pure-GS zero-libc RFC 5652 CMS / PKCS#7 `ContentInfo`, `SignedData`, `DigestAlgorithm` allowlist, and `SignerInfo` security verifier gate.

Does not modify `std/` and does not duplicate `asn1-der-ber-pure-gs/`, `x509-der-pure-gs/`, or `crl-ocsp-pure-gs/`.

## Artifacts

- `pkcs7_cms_pure_gs_gate.gs` — strict linear `s:ints` Pure-GS source (no recursion, no multi-use linear bindings, iterative `iterate(...)` loops, zero signed bit-31 shifts).
- `pkcs7_cms_pure_gs_gate.elf` — deterministic zero-libc ELF64 (`32874` B, SHA-256 `1bddce6682360f89edb93d9edcd293e3d6dac4bcf2ab79c7f6532fae488a7816`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- `SHA256SUMS` — checksums for `pkcs7_cms_pure_gs_gate.gs`, `pkcs7_cms_pure_gs_gate.elf`, and `README.md`.

## Security & Framing Coverage (42/42 Checks)

- Strict canonical DER length decoding (rejects indefinite `0x80`, non-minimal `0x81`/`0x82`, 3+ byte lengths, truncation, and outer trailing bytes).
- Iterative DER nesting depth guard (`depth <= 8`, frame-end stack at `s[1100..1115]`).
- `ContentInfo.contentType` OID allowlist: `id-data`, `id-signedData`, `id-envelopedData`.
- `SignedData.version` (`1` or `3`) and `EnvelopedData.version` (`0` or `2`).
- `digestAlgorithms` and `SignerInfo.digestAlgorithm` allowlist: SHA-256, SHA-384, SHA-512 (rejects MD5, SHA-1, unknown, and empty sets).
- `SignerInfo` framing & count bounds (`1..8`), `sid` validation (v1 `IssuerAndSerialNumber` non-empty `SEQUENCE`, v3 `SubjectKeyIdentifier` `[0]` length `8..64`).
- Fail-closed `signedAttrs` `[0]` allowlist (`contentType`, `messageDigest`, `signingTime`; rejects unknown OIDs).
- `signature` `OCTET STRING` non-empty bounds (`1..256`).

## Verification

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/pkcs7-cms-pure-gs/pkcs7_cms_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/pkcs7-cms-pure-gs/pkcs7_cms_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result

env -i PATH="" ./pkcs7_cms_pure_gs_gate.elf < in.bin > out.bin
```

- Result: `SUMMARY = (1, 42, 42, 0, 1, 1, 1, 1129141063)` (`magic = 0x434D5337 = "CMS7"`), `42/42 PASS`, `FAILS = []`.
- 2-run output SHA-256 parity under `env -i PATH=""`: `685b374f8ffbad4bc51892b7a5e1b18278d4541a5c0619394ae36d10382fc833` (`PARITY=true`).
