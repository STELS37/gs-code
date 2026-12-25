# RFC 5280 CRL & RFC 6960 OCSP Pure-GS Zero-Libc Verifier

Standalone deterministic Pure-GS zero-libc revocation verifier gate under `selfhost-pure-gs/integrations/crl-ocsp-pure-gs/` reusing `std/sha256.gs` read-only.

## Scope
- Strict minimal-length DER ASN.1 TLV parsing (rejects indefinite length `0x80`, non-minimal long forms, trailing bytes).
- **RFC 5280 CRL** (`TBSCertList`): `version == 1`, non-empty `issuer`, `thisUpdate`/`nextUpdate` freshness & window bounds, ascending unique revoked serials, `revocationDate <= nextUpdate`, valid `reasonCode` `0..10`.
- **RFC 6960 OCSP** (`BasicOCSPResponse`, `SingleResponse`): `OCSPResponseStatus == 0`, `id-pkix-ocsp-basic` OID, SHA-256 `CertID` (`issuerNameHash`, `issuerKeyHash`, `serialNumber`), `certStatus` (`good`/`revoked`/`unknown`), clock-skew bounds, SHA-256 TBS integrity check, BIT STRING `unused_bits == 0`.

## Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile` (`--geo 8192,0,0,0,0,0,0,0 --region-result`)
- Binary: `crl_ocsp_pure_gs_gate.elf` (`` bytes, SHA-256 ``, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Runtime: `env -i PATH=""`, `38/38 PASS`, 2-run stdout SHA-256 parity confirmed.
- Summary ABI: `s[7936..7943]` (`magic=0x4f4f4350`).
