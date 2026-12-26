# tls13-core-pure-gs

Phase 2.5 deterministic Pure-GS zero-libc TLS 1.3 (RFC 8446 / RFC 8448) record-layer framing, handshake `ClientHello`/`ServerHello` framing, anti-downgrade sentinel checks, transcript hash binding, and SHA-256 HKDF key-schedule gate for GS v2 production network daemons (`myvpn` gateway / `mcp-webagents` edge-proxy).

## Subsystem Path

`selfhost-pure-gs/integrations/tls13-core-pure-gs/`

- `tls13_core_pure_gs_gate.gs` — deterministic 40-check self-test & RFC 8448 vector gate
- `tls13_core_pure_gs_gate.elf` — static zero-libc ELF64 (`145,434 B`, `DET=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- `SHA256SUMS` — checksums for `README.md`, `tls13_core_pure_gs_gate.gs`, `tls13_core_pure_gs_gate.elf`

## Reused Read-Only `std/` Primitives

Zero edits to `std/`; zero duplicated SHA-256, HMAC, HKDF, AEAD, or X25519 code:

- `std/tls13.gs` (`std_tls13_legacy_version`, `std_tls13_version`, `std_tls13_max_plaintext`, `std_tls13_max_ciphertext`, `std_tls13_ct_valid`, `std_tls13_cipher_suite_valid`, `std_tls13_is_hrr_marker`, `std_tls13_hkdf_label_len`, `std_tls13_hkdf_max_label_bytes`, `std_tls13_record_hdr_bytes`)
- `std/hkdf.gs` (`std_hkdf_extract_run`, `std_hkdf_expand_run`)
- `std/hmac.gs` (transitively imported: `std_hmac_sha256_run`, `std_hmac_ct_eq_32`)
- `std/sha256.gs` (transitively imported: `std_sha256_digest_bytes_run`)

## Build & Verification

```bash
gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/tls13-core-pure-gs/tls13_core_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/tls13-core-pure-gs/tls13_core_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Input framing: 8-byte header `<ii (8192, 0)` followed by 32,768 zero bytes (8,192 `i32` words) on `stdin` under `env -i PATH=""`.

### Latest Verification Results

- ELF64 size: `145434` bytes
- ELF64 SHA-256: `a32b16ce28dd4bff1c34110a66f0484cf38de82cbbeea73c8b9e41ebeb81fb7c`
- Source SHA-256: `9b5ddf1143062c9234cf3d7072515c308ea6b0df48fe61725c1bc23dc8e635e9`
- Determinism & linkage: `det=1`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Gate result: `40/40 PASS` (`ok=1`, `last=0`, `rec=1`, `hs=1`, `kdf=1`, `MAGIC=0x54313343` / `"T13C"`)
- Runtime (2 runs, `env -i PATH=""`, `timeout 3s`): `126.8 ms` / `109.2 ms`
- 2-run stdout SHA-256 parity: `a17a5f865baec9a0e670204fd06a2c52056749fadf4e4bdf60e209c8556c862e` (`PARITY_OK=True`)

## Region Result ABI (`s[7936..7983]`)

| Word | Field | Expected |
|---|---|---|
| `7936` | `overall_ok` | `1` |
| `7937` | `passed` | `40` |
| `7938` | `total` | `40` |
| `7939` | `last_fail` | `0` |
| `7940` | `rec_ok` (checks 1..10) | `1` |
| `7941` | `hs_ok` (checks 11..24) | `1` |
| `7942` | `kdf_ok` (checks 25..40) | `1` |
| `7943` | `magic` | `1412510531` (`0x54313343`, `"T13C"`) |
| `7944..7983` | per-check flags | all `1` |

## Verified RFC 8448 §3 / Key-Schedule Vectors (Checks 25–36)

- `EMPTY_HASH`: `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`
- `EARLY_SECRET`: `33ad0a1c607ec03b09e6cd9893680ce210adf300aa1f2660e1b22e10f170f92a`
- `DERIVED_EARLY`: `6f2615a108c702c5678f54fc9dbab69716c076189c48250cebeac3576c3611ba`
- `HS_SECRET` (`dhe=0x00..0x1f`): `ddbe37614d014a8c19db0a47955ee6930b3ee727c408386ba274344962b0e015`
- `TR_HASH` (`SHA-256(0x01 0x00 0x00 0x04 "test")`): `80dad097cffaf6a71147fcf6d415d2f24559c42b43064fc12908746c6e4eeecf`
- `C_HS_TRAFFIC`: `f9b071b9d7be72b820efc44c3ffe7d9e27ad84c032a8bfbe18334543b948f318`
- `S_HS_TRAFFIC`: `e7cb2cc1419a7fa0aa4f85acbd39bb0c2a265872327d123b0b8f740f03b2ac04`
- `C_KEY_16`: `66f24cf8b8186e1ac96afd7315b98852`
- `C_IV_12`: `9ccec5bb4a5c806a77cb91ed`
- `FIN_KEY`: `b85c5f18aec9b19cc70eb3614bfa8577807e489acf217b5c072bb0bd54e7ef7f`
- `VERIFY_DATA`: `c0b74949906a7c8be0d65b1b327df8ce5f760e95d37e4288860ec663a159871a`
