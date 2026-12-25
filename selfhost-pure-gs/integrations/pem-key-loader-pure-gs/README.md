# Pure-GS Zero-Libc PEM / DER / PKCS#8 / SPKI Key Loader & Validator

Standalone deterministic zero-libc ELF64 subsystem under `selfhost-pure-gs/integrations/pem-key-loader-pure-gs/`.
Zero edits to `std/`. Strict single-use linear `s:ints` passing and pure `iterate(...)` loops (zero recursion) per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`.

## Artifacts

- `pem_key_loader_pure_gs_gate.gs` — Pure-GS PEM armor framing (`PUBLIC KEY` / `PRIVATE KEY`, CRLF/LF normalization), strict canonical RFC 4648 §3.5 Base64 decoder, strict minimal-length DER ASN.1 TLV parser, `SubjectPublicKeyInfo` (SPKI) & `PrivateKeyInfo` (PKCS#8) validator for Ed25519 (`1.3.101.112`), X25519 (`1.3.101.110`), and ECDSA P-256 (`1.2.840.10045.2.1` + `1.2.840.10045.3.1.7`), weak zero-key guard, and 36-check self-gate
- `pem_key_loader_pure_gs_gate.elf` — static zero-libc ELF64 (` B`, SHA-256 ``, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- `SHA256SUMS` — SHA-256 checksums for source, binary, and README

## Build

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/pem-key-loader-pure-gs/pem_key_loader_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/pem-key-loader-pure-gs/pem_key_loader_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Coverage (36/36 PASS under `env -i PATH=""`)

- **Checks 1–12 (PEM Armor & Strict Canonical Base64):** valid `PUBLIC KEY` (LF) & `PRIVATE KEY` (CRLF), mismatched label reject, unknown label reject, leading/trailing junk outside armor reject, truncated PEM reject, RFC 4648 §3.5 strict Base64 (1/2/3-byte groups), non-canonical trailing padding bits (`"YR=="`) reject, invalid char reject, bad length reject, bad padding placement reject.
- **Checks 13–22 (DER ASN.1 Structural Parsing):** short-form TLV, minimal 1-byte (`0x81 0x80`) & 2-byte (`0x82 0x01 0x00`) long-form lengths, indefinite length (`0x80`) reject, non-minimal 1-byte (`0x81 0x7F`) & 2-byte (`0x82 0x00 0xFF`) rejects, overlong length (`0x85`) reject, truncated value reject, trailing bytes reject, wrong outer tag reject.
- **Checks 23–36 (SPKI / PKCS#8 OIDs, Key Lengths, Weak-Key Guards & E2E):** valid SPKI Ed25519 / X25519 / ECDSA P-256, valid PKCS#8 Ed25519 / X25519 (`version=0`), unknown OID (Ed448) reject, wrong P-256 curve OID reject, unexpected trailing Ed25519 params (`NULL`) reject, malformed `BIT STRING` unused bits (`!= 0`) reject, zeroed weak key reject, P-256 compressed point prefix (`!= 0x04`) reject, PKCS#8 wrong version (`v=1`) reject, full E2E PEM→Base64→DER→SPKI Ed25519 PASS, full E2E PEM→PKCS#8 zeroed weak seed reject.

## Region Summary ABI (`s[7936..7943]`)

- `s[7936]` = `overall_ok` (`1`)
- `s[7937]` = `passed` (`36`)
- `s[7938]` = `total` (`36`)
- `s[7939]` = `last_fail` (`0`)
- `s[7940]` = `pem_b64_ok` (`1`, checks 1–12)
- `s[7941]` = `der_ok` (`1`, checks 13–22)
- `s[7942]` = `key_e2e_ok` (`1`, checks 23–36)
- `s[7943]` = `magic` (`1346719051` = `0x50454D4B` `PEMK`)
- `s[7944..7979]` = per-check `PASS(1)/FAIL(0)` flags (`1..36`)

2-run stdout SHA-256 parity (`env -i PATH=""`, 8-word geo header + 8192-word zeroed input): `` (`32,768 B`).
