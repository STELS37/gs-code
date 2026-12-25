# Pure-GS Zero-Libc RFC 2986 PKCS#10 CSR Verifier

Standalone deterministic zero-libc ELF64 subsystem under `selfhost-pure-gs/integrations/pkcs10-csr-pure-gs/`.
Reuses `std/sha256.gs` read-only (zero edits to `std/`). Strict single-use linear `s:ints` passing and pure `iterate(...)` loops (zero recursion) per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`.

## Artifacts

- `pkcs10_csr_pure_gs_gate.gs` — Pure-GS RFC 2986 `CertificationRequest` / `CertificationRequestInfo` strict minimal-length DER ASN.1 parser, Ed25519 (`1.3.101.112`) / ECDSA P-256 (`1.2.840.10045.2.1` + `1.2.840.10045.3.1.7`) `SubjectPublicKeyInfo`, `extensionRequest` (`1.2.840.113549.1.9.14`) `SAN` (DNS/IPv4/IPv6), `BasicConstraints`, `KeyUsage`, `std/sha256.gs` Proof-of-Possession (PoP) binding verifier, and 38-check self-gate
- `pkcs10_csr_pure_gs_gate.elf` — static zero-libc ELF64 (` B`, SHA-256 ``, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- `SHA256SUMS` — SHA-256 checksums for source, binary, and README

## Build

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/pkcs10-csr-pure-gs/pkcs10_csr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/pkcs10-csr-pure-gs/pkcs10_csr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Coverage (38/38 PASS under `env -i PATH=""`)

- **Checks 1–12 (DER TLV & `CertificationRequestInfo`):** minimal short/long-1/long-2 DER lengths, indefinite (`0x80`) & non-minimal (`0x81 0x7F`, `0x82 0x00 0xFF`) rejects, truncated & trailing-byte rejects, valid Ed25519/P-256 SPKI, `version != 0` reject, bad outer tag / empty subject DN reject, unknown OID (Ed448) reject, malformed `BIT STRING` unused bits reject, zeroed weak pubkey reject, invalid `attributes` tag (not `[0]`) reject.
- **Checks 13–26 (`extensionRequest`, `SAN`, `BasicConstraints`, `KeyUsage`):** valid DNS SAN & leftmost wildcard (`*.example.com`), reject bare (`*`), single-label (`*.com`), interior (`a.*.b.com`), partial (`foo*.com`), embedded NUL/CR/LF, empty label/leading dot/empty DNS; valid IPv4 (4 B) & IPv6 (16 B), reject bad IP lengths (3/5/15); `BasicConstraints` `CA:FALSE` & empty accept, `CA:TRUE` reject for leaf CSR; `KeyUsage` `digitalSignature` accept, unused bits > 7 & missing bit reject.
- **Checks 27–38 (SigAlg, `std/sha256.gs` PoP & E2E):** Ed25519 `signatureAlgorithm` match, Ed25519 vs P-256 algorithm mismatch reject, unknown `signatureAlgorithm` reject, signature bad unused bits & bad length (63 B) rejects, `extensionRequest` OID match, live `std/sha256.gs` TBS digest sanity, valid Ed25519 PoP binding PASS, tampered TBS byte PoP reject, tampered signature byte PoP reject, full E2E leaf CSR PASS, full E2E `CA:TRUE` leaf CSR reject.

## Region Summary ABI (`s[7936..7943]`)

- `s[7936]` = `overall_ok` (`1`)
- `s[7937]` = `passed` (`38`)
- `s[7938]` = `total` (`38`)
- `s[7939]` = `last_fail` (`0`)
- `s[7940]` = `der_cri_ok` (`1`, checks 1–12)
- `s[7941]` = `ext_san_ok` (`1`, checks 13–26)
- `s[7942]` = `pop_e2e_ok` (`1`, checks 27–38)
- `s[7943]` = `magic` (`1129534038` = `0x43535256` `CSRV`)
- `s[7944..7981]` = per-check `PASS(1)/FAIL(0)` flags (`1..38`)

2-run stdout SHA-256 parity (`env -i PATH=""`, 8-word geo header + 8192-word zeroed input): `` (`32,768 B`).
