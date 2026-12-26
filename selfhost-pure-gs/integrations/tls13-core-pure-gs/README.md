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

## Phase 2.5b: X25519 Key Schedule + Record AEAD (`ChaCha20-Poly1305`)

- `tls13_core_p25b_gate.gs` — deterministic 36-check self-test & RFC 7748 / RFC 8448 / RFC 8439 vector gate (`MAGIC=0x54313342` / `"T13B"`)
- Zero new `.elf` files committed; compiled into `.gs-cache/cas/tls13_core_p25b_gate.elf` (`det=1`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Reuses read-only `std/tls13.gs`, `std/tls_record.gs`, `std/hkdf.gs`, `std/hmac.gs`, `std/sha256.gs`, `std/chacha20.gs`, `std/poly1305.gs`, `std/chacha20_poly1305.gs`, `std/x25519.gs`, and `selfhost-pure-gs/integrations/tls13-pure-gs/x25519-1rtt/tls13_x25519.gs` (bundled at build time into `.gs-cache/tls13_p25b_build.gs`, zero duplication in git)

### Build & Verification (Phase 2.5b)

```bash
mkdir -p .gs-cache/cas
{ grep '^import ' selfhost-pure-gs/integrations/tls13-core-pure-gs/tls13_core_p25b_gate.gs
  cat selfhost-pure-gs/integrations/tls13-pure-gs/x25519-1rtt/tls13_x25519.gs
  grep -v '^import ' selfhost-pure-gs/integrations/tls13-core-pure-gs/tls13_core_p25b_gate.gs
} > .gs-cache/tls13_p25b_build.gs
GS_SELFHOST_GEN_DIR="$PWD/bootstrap/stages" bootstrap/gs-seed.x86_64.elf \
  --det-compile .gs-cache/tls13_p25b_build.gs .gs-cache/cas/tls13_core_p25b_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 10240,0,0,0,0,0,0,0 --region-result
```

Input framing: 8-byte header `<ii (10240, 0)` followed by 40,960 zero bytes (10,240 `i32` words) on `stdin` under `env -i PATH=""`.

### Latest Verification Results (Phase 2.5b)

- ELF64 size (CAS, untracked): `291754` bytes
- ELF64 SHA-256: `0cfaad3e04d4a94ab3dfd3400375f20dc7bcc148aa2f2e5e0a4d87d7d75005ce`
- Determinism & linkage: `det=1`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `elapsed_ms=4097`
- Gate result: `36/36 PASS` (`ok=1`, `last_fail=0`, `x25519=1`, `kdf=1`, `aead=1`, `MAGIC=0x54313342` / `"T13B"`)
- Runtime (2 runs, `env -i PATH=""`): `20.06s` / `20.30s`
- 2-run stdout SHA-256 parity: `07113a8c6e664b444f0a8ea94e81f1f72e145426947c0b28f43d56ad83cd0e28` (`PARITY=True`)

### Region Result ABI (`s[7936..7979]`)

| Word | Field | Expected |
|---|---|---|
| `7936` | `overall_ok` | `1` |
| `7937` | `passed` | `36` |
| `7938` | `total` | `36` |
| `7939` | `last_fail` | `0` |
| `7940` | `x25519_ok` (checks 1..8) | `1` |
| `7941` | `kdf_ok` (checks 9..18) | `1` |
| `7942` | `aead_ok` (checks 19..36) | `1` |
| `7943` | `magic` | `1412510530` (`0x54313342`, `"T13B"`) |
| `7944..7979` | per-check flags | all `1` |

### Verified RFC 7748 / RFC 8448 / RFC 8439 Vectors (Phase 2.5b)

- `X25519_ALICE_PUB`: `8520f0098930a754748b7ddcb43ef75a0dbf3a0d26381af4eba4a98eaa9b4e6a`
- `X25519_BOB_PUB`: `de9edb7d7b7dc1b4d35b61c2ece435373f8343c85b78674dadfc7e146f882b4f`
- `X25519_SHARED`: `4a5d9d5ba4ce2de1728e3bf480350f25e07e21c947d19e3376f09b3c1e161742`
- `EARLY_SECRET`: `33ad0a1c607ec03b09e6cd9893680ce210adf300aa1f2660e1b22e10f170f92a`
- `DERIVED_EARLY`: `6f2615a108c702c5678f54fc9dbab69716c076189c48250cebeac3576c3611ba`
- `HS_SECRET`: `e4e520f8ca639e6562121a8d006bbce3e012f049744806f283e99c54cab713f3`
- `C_HS_TRAFFIC`: `15e117e6c5ac19c845044ba421f64656f5bf539595bead94bdb6264d7d164b9e`
- `S_HS_TRAFFIC`: `8cb717e38d56cd6c58660eff0f155f6e907b4676a19ca4f4e1af3cf736056604`
- `C_KEY_32`: `e60634f7eeb787d12547555a70f321f7b98703155004f4e310bb98b24543c0c6`
- `C_IV_12`: `2d5966427308421cd60b11ce`
- `REC_NONCE_SEQ1`: `2d5966427308421cd60b11cf`
- `REC_AAD`: `170303001e`
- `REC_OTK`: `2a576d89266f9a4081ca89cdd11c94f9417187ac1ccc5fae20c9f63d74fe69f0`
- `REC_CT`: `cb607a6f30f49710bcd1bdc5209f`
- `REC_TAG`: `2ee63ca9602b182f9c399a1a033c6300`

## Phase 2.5c: Finished / KeyUpdate + Full Transcript Hash & Anti-Replay State Machine

- `tls13_core_p25c_gate.gs` — deterministic 48-check self-test covering full RFC 8446 handshake transcript hash (`ClientHello..Finished`), `Finished` `verify_data` (`HMAC-SHA256`), `KeyUpdate` epoch ratchet & cross-epoch AEAD fail-closed (`ChaCha20-Poly1305`), 64-slot sliding anti-replay window, and 0-RTT ticket age/replay cache (`MAGIC=0x54313344` / `"T13D"`)
- Zero new `.elf` files committed; compiled into `.gs-cache/cas/tls13_core_p25c_gate.elf` (`det=1`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Reuses read-only `std/hkdf.gs`, `std/hmac.gs`, `std/sha256.gs`, `std/chacha20.gs`, `std/poly1305.gs` (zero edits to `std/`)

### Build & Verification (Phase 2.5c)

```bash
mkdir -p .gs-cache/cas
GS_SELFHOST_GEN_DIR="$PWD/bootstrap/stages" bootstrap/gs-seed.x86_64.elf \
  --det-compile selfhost-pure-gs/integrations/tls13-core-pure-gs/tls13_core_p25c_gate.gs \
  .gs-cache/cas/tls13_core_p25c_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 10240,0,0,0,0,0,0,0 --region-result
```

Input framing: 8-byte header `<ii (10240, 0)` followed by 40,960 zero bytes (10,240 `i32` words) on `stdin` under `env -i PATH=""`.

### Latest Verification Results (Phase 2.5c)

- ELF64 size (CAS, untracked): `280586` bytes
- ELF64 SHA-256: `8c37e865fc3d91a215738c3ccef2926adef605c7fd2382fabb64d94627240ffb`
- Determinism & linkage: `det=1`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `elapsed_ms=3266`
- Gate result: `48/48 PASS` (`ok=1`, `last_fail=0`, `tr_fin=1`, `ku=1`, `ar=1`, `MAGIC=0x54313344` / `"T13D"`)
- Runtime (2 runs, `env -i PATH=""`): `0.398s` / `0.427s`
- 2-run stdout SHA-256 parity: `f65e6fb72aa7858a6890c90c3f3c083f960e274159b34fed66bafed857962363` (`PARITY=True`)

### Region Result ABI (`s[7936..7991]`)

| Word | Field | Expected |
|---|---|---|
| `7936` | `overall_ok` | `1` |
| `7937` | `passed` | `48` |
| `7938` | `total` | `48` |
| `7939` | `last_fail` | `0` |
| `7940` | `tr_fin_ok` (checks 1..22) | `1` |
| `7941` | `ku_ok` (checks 23..34) | `1` |
| `7942` | `ar_ok` (checks 35..48) | `1` |
| `7943` | `magic` | `1412510532` (`0x54313344`, `"T13D"`) |
| `7944..7991` | per-check flags | all `1` |

## Phase 2.5d: End-to-End Handshake & Record Transport Gate + Edge-Proxy Parity

- `tls13_core_p25d_gate.gs` — deterministic 60-check end-to-end TLS 1.3 loopback handshake & encrypted record transport gate (`ClientHello -> ServerHello -> EncryptedExtensions/Certificate/CertificateVerify/Finished -> bidirectional AppData -> KeyUpdate -> close_notify`) with downgrade, X.509 TBS/SAN/expiry, tamper, wrong-direction, cross-epoch, replay, and 0-RTT rejections (`MAGIC=0x54313345` / `"T13E"`)
- Zero new `.elf` files committed; compiled into `.gs-cache/cas/tls13_core_p25d_gate.elf` (`det=1`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Reuses read-only `std/hkdf.gs`, `std/hmac.gs`, `std/sha256.gs`, `std/chacha20.gs`, `std/poly1305.gs`, `std/tls_record.gs`, and `std/x509_tbs.gs` (zero edits to `std/`)

### Build & Verification (Phase 2.5d)

```bash
mkdir -p .gs-cache/cas
GS_SELFHOST_GEN_DIR="$PWD/bootstrap/stages" bootstrap/gs-seed.x86_64.elf \
  --det-compile selfhost-pure-gs/integrations/tls13-core-pure-gs/tls13_core_p25d_gate.gs \
  .gs-cache/cas/tls13_core_p25d_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 10240,0,0,0,0,0,0,0 --region-result
```

Input framing: 8-byte header `<ii (10240, 0)` followed by 40,960 zero bytes (10,240 `i32` words) on `stdin` under `env -i PATH=""`.

### Latest Verification Results (Phase 2.5d)

- ELF64 size (CAS, untracked): `362266` bytes
- ELF64 SHA-256: `ea03ba938def9c7c431c084cc629a0aa3c1eea6fe533badfdafc2a580c2fede9`
- Determinism & linkage: `det=1`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `elapsed_ms=3830`
- Gate result: `60/60 PASS` (`ok=1`, `last_fail=0`, `hs_cert=1`, `tr_fin=1`, `app_ar=1`, `MAGIC=0x54313345` / `"T13E"`)
- Runtime (2 runs, `env -i PATH=""`): `0.318s` / `0.315s`
- 2-run stdout SHA-256 parity: `3d9f20304ee0b4be782771cf3f47c99002cdc3bd5530b319326ab7ea212e69a4` (`PARITY=True`)

### Region Result ABI (`s[7936..8003]`)

| Word | Field | Expected |
|---|---|---|
| `7936` | `overall_ok` | `1` |
| `7937` | `passed` | `60` |
| `7938` | `total` | `60` |
| `7939` | `last_fail` | `0` |
| `7940` | `hs_cert_ok` (checks 1..26) | `1` |
| `7941` | `tr_fin_ok` (checks 27..36) | `1` |
| `7942` | `app_ar_ok` (checks 37..60) | `1` |
| `7943` | `magic` | `1412510533` (`0x54313345`, `"T13E"`) |
| `7944..8003` | per-check flags | all `1` |

## Phase 2.5e — TLS 1.3 + `edge-proxy` Unified Transport, HRR & PSK/Ticket Gate

`tls13_core_p25e_gate.gs` extends `tls13-core-pure-gs/` (reusing `std/{hkdf,hmac,sha256,chacha20,poly1305,tls_record,x509_tbs}` read-only, zero derived `.elf` committed) with:

- **Checks 1–14 (HRR `message_hash` & Framing)**: RFC 8446 HelloRetryRequest random sentinel detection & mutation rejection, synthetic `message_hash` (`msg_type=254`, `len=32`, `SHA-256(ClientHello1)`), re-hashed transcript `SHA-256(message_hash || HRR || CH2)`, rejection of un-rehashed `CH1 || HRR || CH2` and 1-bit tampered `message_hash`, `std_tls_frame_check`, anti-downgrade sentinels, epoch transitions, sequence overflow, and `std_tls_alert_class`.
- **Checks 15–28 (Multi-Record Fragmented AppData Reassembly)**: 64-byte plaintext fragmented into 3 encrypted `TLSCiphertext` records (`20 + 22 + 22` B, `seq=0,1,2`) sealed/opened with `ChaCha20-Poly1305` and per-record AAD, constant-time reassembly match, out-of-order nonce rejection, 1-bit CT/AAD tamper rejection, incomplete-reassembly check, max fragment length guard (`16384`), and duplicate-seq anti-replay rejection.
- **Checks 29–44 (NewSessionTicket, PSK Derivation & Binder)**: `EARLY -> HS -> MASTER` schedule, `tr_ch_sh`, `c_ap_0`, `KeyUpdate` `c_ap_1`, `res_master` (`"res master"` over `tr_c_fin`), distinct PSKs for distinct `ticket_nonce` values (`0x0000` vs `0x0001`), `res binder` derivation & `HMAC-SHA256` verification, tampered-CH and wrong-PSK binder rejections, ticket lifetime bounds (`1..604800` s), `ticket_age_add` wraparound round-trip, and post-resumption anti-replay reset.
- **Checks 45–60 (X.509 Validity, SAN & Anti-Replay Window)**: `x509_tbs_check`, DER header/time tags, UTCTime expansion, Unix validity window, wildcard & exact SAN host match, sliding-window anti-replay boundary/stale/negative checks.
- **Checks 61–76 (`edge-proxy` Ingress Policy Parity)**: 7-stage `ep_ingress_decide_full` matrix (`0`, `701` DNS, `702` TLS record, `707` TLS 1.3 HRR/fragment/PSK/lifetime/replay, `703` X.509 expired/SAN mismatch, `704` HTTP, `705` WAL, `706` schema) driven directly by live TLS 1.3 and X.509 outcomes.

### Build & Verification

```bash
mkdir -p .gs-cache/cas
GS_SELFHOST_GEN_DIR="$PWD/bootstrap/stages" bootstrap/gs-seed.x86_64.elf \
  --det-compile selfhost-pure-gs/integrations/tls13-core-pure-gs/tls13_core_p25e_gate.gs \
  .gs-cache/cas/tls13_core_p25e_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 10240,0,0,0,0,0,0,0 --region-result
```

- **CAS ELF64** (untracked, zero `.elf` committed): `394,090` B, SHA-256 `3e1629bbe792cb0be447587f9dd3615da4698750ec8e7845fc97c044d834a345`, `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `elapsed_ms=5913`.
- **Runtime** (`env -i PATH=""`, 8B LE stdin `<ii (10240, 0)` + 40,960 zero bytes): `RUN1_RC=0` (`1.020s`), `RUN2_RC=0` (`1.030s`), 2-run stdout SHA-256 parity `a166a69bd228825a2c43b7e8815b74a8657ecbe81829c1421cdda25dd05536b4`.
- **Region Result ABI (`s[7936..8021]`)**: `ok=1`, `passed=76/76`, `last_fail=0`, `g1=1`, `g2=1`, `g3=1`, `g4=1`, `g5=1`, `magic=0x54313346` (`"T13F"`).

## Phase 2.5f — TLS 1.3 0-RTT Anti-Replay Hardening, Dual-Epoch KeyUpdate & `edge-proxy` Integration

`tls13_core_p25f_gate.gs` extends `tls13-core-pure-gs/` (reusing `std/{hkdf,hmac,sha256,chacha20,poly1305,tls_record,x509_tbs}` read-only, zero derived `.elf` committed) with:

- **Checks 1–16 (Strict 0-RTT `early_data`, `max_early_data_size` & `end_of_early_data`)**: Branchless constant-time 4-slot ring anti-replay cache (`z0_admit`), policy/ALPN/cipher/age/ticket-ID gates, duplicate replay rejection, `max_early_data_size` (`16384`) boundary enforcement (`16384` pass, `16385` / `0` reject, cumulative fragment arithmetic), ring wraparound eviction, and `end_of_early_data` state transition matrix.
- **Checks 17–32 (Dual-Epoch `KeyUpdate` `0 -> 1 -> 2`, Forward-Secrecy Zeroization & AEAD)**: `EARLY -> HS -> MASTER` schedule, `c_ap_0 -> c_ap_1 -> c_ap_2` traffic-secret ratcheting, pairwise secret distinctness, old-key zeroization checks, and `ChaCha20-Poly1305` seal/open verification with wrong-epoch and 1-bit tamper rejection.
- **Checks 33–48 (Session-Resumption Ticket Rotation `0 -> 1 -> 2` & Binder)**: `res_master` derivation, monotonically advancing ticket generations, distinct PSKs per `ticket_nonce`, `res binder` `HMAC-SHA256` verification & tamper/wrong-PSK rejection, lifetime bounds (`1..604800` s), and post-resumption anti-replay reset.
- **Checks 49–64 (HRR `message_hash`, Framing & X.509 Validity)**: HRR sentinel detection, synthetic `message_hash` re-hash transcript verification, `std_tls_frame_check`, anti-downgrade sentinels, sequence overflow, `x509_tbs_check`, and SAN/validity checks.
- **Checks 65–88 (`edge-proxy` Alert-to-HTTP Mapping & 7-Stage Ingress Matrix)**: Live TLS 1.3 alert/outcome mapping to HTTP status codes (`200`/`403`/`421`/`502`/`504`) and full 7-stage `ep_ingress_decide_full` matrix (`0`, `701` DNS, `702` TLS record, `707` TLS 1.3, `703` X.509, `704` HTTP, `705` WAL, `706` schema).

### Build & Verification

```bash
mkdir -p .gs-cache/cas
GS_SELFHOST_GEN_DIR="$PWD/bootstrap/stages" bootstrap/gs-seed.x86_64.elf \
  --det-compile selfhost-pure-gs/integrations/tls13-core-pure-gs/tls13_core_p25f_gate.gs \
  .gs-cache/cas/tls13_core_p25f_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 10240,0,0,0,0,0,0,0 --region-result
```

- **CAS ELF64** (untracked, zero `.elf` committed): `293,098` B, SHA-256 `b0b62ca5fca829bd99c495540920f3b5d1aa6214f6be5423861020729aea34fb`, `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `elapsed_ms=3071`.
- **Runtime** (`env -i PATH=""`, 8B LE stdin `<ii (10240, 0)` + 40,960 zero bytes): `RUN1_RC=0` (`0.506s`), `RUN2_RC=0` (`0.562s`), 2-run stdout SHA-256 parity `f56994c38a29abd0341cf9fa5e67ffeb9dd939765a4e21dae2b223cb5ed20329`.
- **Region Result ABI (`s[7936..8033]`)**: `ok=1`, `passed=88/88`, `last_fail=0`, `g1=1`, `g2=1`, `g3=1`, `g4=1`, `g5=1`, `magic=0x54313347` (`"T13G"`).

## Phase 2.5g — `KeyUpdate` Negatives, 0-RTT Ring Wraparound & Full `edge-proxy` Alert-to-HTTP Matrix

`tls13_core_p25g_gate.gs` extends `tls13_core_p25f_gate.gs` (reusing `std/{hkdf,hmac,sha256,chacha20,poly1305,tls_record,x509_tbs}` read-only, zero derived `.elf` committed) with **108/108** checks:

- **Checks 1–88 (`g1`–`g5`)**: Full Phase 2.5f suite (strict 0-RTT `early_data`, `max_early_data_size`, `end_of_early_data`, dual-epoch `KeyUpdate` `0 -> 1 -> 2` + AEAD, ticket rotation `0 -> 1 -> 2` + binder, HRR `message_hash` + X.509 validity, `edge-proxy` 7-stage ingress matrix).
- **Checks 89–96 (`g6a` — `KeyUpdate` Negative & Boundary Cases)**: Triple consecutive `KeyUpdate` (`epoch 0 -> 1 -> 2 -> 3`, `c_ap_3` distinct from `c_ap_0`/`c_ap_1`/`c_ap_2`), stale/rollback epoch rejection (`2 -> 0`, `2 -> 1`, `2 -> 2`), `update_requested` flag validation (`0`/`1` accept; `2`, `-1`, `255` reject), and forward-secrecy zeroization verification via `is_zero_n_run` (both zeroed pass and non-zeroed reject).
- **Checks 97–102 (`g6b` — 0-RTT Ring Wraparound & Ticket ID Collisions)**: 4-slot ring fill (`10001..10004`), counter check (`4`), replay rejection of all 4 active IDs, 5th insert (`10005`) wraparound eviction of `10001` while keeping `10002..10004`, re-admission of evicted `10001`, rejection of invalid/zero/negative ticket IDs without advancing counter (`cnt == 6`).
- **Checks 103–108 (`g6c` — Full `edge-proxy` Alert-to-HTTP Status Matrix)**: `0 -> 200`, malformed record header `10 -> 400`, oversized `TLSCiphertext` fragment (`16641 > 16640`) `22 -> 413`, invalid HRR downgrade `47 -> 421`, expired X.509 `45 -> 403`, SAN mismatch `42 -> 421`, internal/decode error `80 -> 502`, handshake timeout `110 -> 504`.

### Build & Verification

```bash
mkdir -p .gs-cache/cas
GS_SELFHOST_GEN_DIR="$PWD/bootstrap/stages" bootstrap/gs-seed.x86_64.elf \
  --det-compile selfhost-pure-gs/integrations/tls13-core-pure-gs/tls13_core_p25g_gate.gs \
  .gs-cache/cas/tls13_core_p25g_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 10240,0,0,0,0,0,0,0 --region-result
```

- **CAS ELF64** (untracked, zero `.elf` committed): `297,722` B, SHA-256 `2db2c6211ccb27db34e62f12d048c31e643cd388a863fc7640ac08c822dbb199`, `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `elapsed_ms=5401`.
- **Runtime** (`env -i PATH=""`, 8B LE stdin `<ii (10240, 0)` + 40,960 zero bytes): `RUN1_RC=0` (`0.485s`), `RUN2_RC=0` (`0.433s`), 2-run stdout SHA-256 parity `88d10aa42975d3ba769edef71c448b881f119d55c6f6073ed1668d158f9f6096`.
- **Region Result ABI (`s[7936..8054]`)**: `ok=1`, `passed=108/108`, `last_fail=0`, `g1=1`, `g2=1`, `g3=1`, `g4=1`, `g5=1`, `g6=1`, `magic=0x54313348` (`"T13H"`).

## Phase 2.5h — Fragment Reassembly, PSK Binder Adversarial Matrix & `edge-proxy` Session Table

`tls13_core_p25h_gate.gs` extends `tls13_core_p25g_gate.gs` (reusing `std/{hkdf,hmac,sha256,chacha20,poly1305,tls_record,x509_tbs}` read-only, zero derived `.elf` committed) with **128/128** checks:

- **Checks 1–108 (`g1`–`g6`)**: Full Phase 2.5g suite (0-RTT `early_data`, dual-epoch `KeyUpdate` `0 -> 1 -> 2 -> 3` + negatives/zeroization, ticket rotation + binder, HRR `message_hash` + X.509 validity, 0-RTT ring wraparound, `edge-proxy` alert-to-HTTP matrix).
- **Checks 109–116 (`g7a` — Fragment Reassembly Boundaries)**: Multi-fragment handshake & `AppData` reassembly (`exact 16384` plaintext cap accept vs `16385` reject, `TLSCiphertext` `16640` vs `16641`, empty fragment rejection, zero-length plaintext after decrypt, interleaved alert during fragmented handshake).
- **Checks 117–122 (`g7b` — PSK/Ticket Adversarial Matrix)**: Stale ticket age > `max_lifetime` rejection, binder HMAC 1-bit flip rejection via `hmac_to`, mismatched cipher suite across resumption rejection, ticket ID collision resistance.
- **Checks 123–128 (`g7c` — `edge-proxy` Session Table Wraparound & Alert-Storm Throttling)**: Session table wraparound eviction/re-admission invariants and alert-storm throttling parity.

### Build & Verification

```bash
mkdir -p .gs-cache/cas
GS_SELFHOST_GEN_DIR="$PWD/bootstrap/stages" bootstrap/gs-seed.x86_64.elf \
  --det-compile selfhost-pure-gs/integrations/tls13-core-pure-gs/tls13_core_p25h_gate.gs \
  .gs-cache/cas/tls13_core_p25h_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 10240,0,0,0,0,0,0,0 --region-result
```

- **CAS ELF64** (untracked, zero `.elf` committed): `306,874` B, SHA-256 `02448183753965cd1314b5ba1ee0b41f18e1c8745dc5b12f8238fb3c959308f4`, `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `elapsed_ms=4373`.
- **Runtime** (`env -i PATH=""`, 8B LE stdin `<ii (10240, 0)` + 40,960 zero bytes): `RUN0_RC=0` (`0.402s`), `RUN1_RC=0` (`0.509s`), 2-run stdout SHA-256 parity `cfa86d7658500a1c94b464386ef4fdecc5fe35198c3f22bec7bc71090443ed1c`.
- **Region Result ABI (`s[7936..8075]`)**: `ok=1`, `passed=128/128`, `last_fail=0`, `g1=1`, `g2=1`, `g3=1`, `g4=1`, `g5=1`, `g6=1`, `g7=1`, `magic=0x54313349` (`"T13I"`).

## Phase 2.5i — Sequence/Nonce Exhaustion, Post-Handshake Auth & `edge-proxy` ALPN / Downgrade Sentinel

`tls13_core_p25i_gate.gs` extends `tls13_core_p25h_gate.gs` (reusing `std/{hkdf,hmac,sha256,chacha20,poly1305,tls_record,x509_tbs}` read-only, zero derived `.elf` committed) with **148/148** checks:

- **Checks 1–128 (`g1`–`g7`)**: Full Phase 2.5h suite (0-RTT `early_data`, dual-epoch `KeyUpdate` + negatives/zeroization, ticket rotation + binder, HRR `message_hash` + X.509 validity, fragment reassembly, PSK binder adversarial matrix, `edge-proxy` session table wraparound & alert-storm throttling).
- **Checks 129–135 (`g8a` — Per-Record Sequence/Nonce Exhaustion Guard)**: Normal record allowance (`0..soft_lim-1`), auto-`KeyUpdate` trigger at `soft_lim`..`hard_lim-1`, fail-closed rejection past `hard_lim` without key rotation, post-rotation resumption (`rotated=1`), negative sequence rejection, and live `hmac_to` traffic-key divergence across epoch bumps.
- **Checks 136–142 (`g8b` — Post-Handshake Authentication, RFC 8446 §4.6.2)**: `CertificateRequest` context match/mismatch, empty `Certificate` rejection when required vs acceptance when optional, live HMAC-backed context 1-bit flip rejection, live `CertificateVerify` signature 1-bit tamper rejection, and rejection when `cert_len==0` even with `sig_ok==1`.
- **Checks 143–148 (`g8c` — `edge-proxy` ALPN Negotiation & RFC 8446 §4.1.3 Downgrade Sentinel)**: `h2` (`1 -> 200`), `http/1.1` (`2 -> 200`), dual offer `h2+http/1.1` preferring `h2`, none/unknown -> alert `120` (`no_application_protocol`) -> HTTP `421`, TLS 1.2 (`DOWNGRD\x01`) and TLS 1.1 (`DOWNGRD\x00`) downgrade sentinels rejected (`421`), clean TLS 1.3 `ServerHello.random[24..31]` accepted (`200`).

### Build & Verification

```bash
mkdir -p .gs-cache/cas
GS_SELFHOST_GEN_DIR="$PWD/bootstrap/stages" bootstrap/gs-seed.x86_64.elf \
  --det-compile selfhost-pure-gs/integrations/tls13-core-pure-gs/tls13_core_p25i_gate.gs \
  .gs-cache/cas/tls13_core_p25i_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 10240,0,0,0,0,0,0,0 --region-result
```

- **CAS ELF64** (untracked, zero `.elf` committed): `318,090` B, SHA-256 `1a36102f4c337aa4a4eca5c1d0099a4bd54232f7b6fa8e5981453773e6640379`, `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `elapsed_ms=4045`.
- **Runtime** (`env -i PATH=""`, 8B LE stdin `<ii (10240, 0)` + 40,960 zero bytes): `RUN0_RC=0` (`0.418s`), `RUN1_RC=0` (`0.383s`), 2-run stdout SHA-256 parity `fb9ae63038c2fa373031e5f59c3a7ab6e17e45698da5afa05fe19dceb3743d33`.
- **Region Result ABI (`s[7936..8096]`)**: `ok=1`, `passed=148/148`, `last_fail=0`, `g1=1`, `g2=1`, `g3=1`, `g4=1`, `g5=1`, `g6=1`, `g7=1`, `g8=1`, `magic=0x5431334a` (`"T13J"`).

## Phase 2.5j — 0-RTT Anti-Replay Strike Window, Bidirectional `KeyUpdate` & Inner Plaintext Padding

`tls13_core_p25j_gate.gs` extends `tls13_core_p25i_gate.gs` (reusing `std/{hkdf,hmac,sha256,chacha20,poly1305,tls_record,x509_tbs}` read-only, zero derived `.elf` committed) with **168/168** checks:

- **Checks 1–148 (`g1`–`g8`)**: Full Phase 2.5i suite (0-RTT `early_data`, `KeyUpdate`, ticket rotation, HRR + X.509 validity, fragment reassembly, PSK binder matrix, `edge-proxy` session table/alert-storm/ALPN/downgrade sentinel, sequence/nonce exhaustion, post-handshake auth).
- **Checks 149–155 (`g9a` — 0-RTT `EarlyData` Anti-Replay Strike Register/Window)**: First accept, exact replay reject, aged ticket reject (`age > max_age` and negative), `max_early_data` cap boundary (`16384` vs `16385`), out-of-window stale/future sequence rejection, bitset strike-register advance, and live `hmac_to` binder-key distinctness across ticket IDs.
- **Checks 156–162 (`g9b` — Bidirectional `KeyUpdate` Epoch Rollover & Zeroization)**: `update_not_requested (0)` sender-only bump, `update_requested (1)` bidirectional bump, invalid flag rejection, stale-epoch out-of-order record rejection, old-key forward-secrecy zeroization (`is_zero_n_run == 1`) & tamper detect (`== 0`), and live `hmac_to` rollover yielding distinct `c_ap_1` vs `s_ap_1`.
- **Checks 163–168 (`g9c` — Inner Plaintext Padding Edge Cases, RFC 8446 §5.4)**: Unpadded `[msg, 23]`, trailing zero padding stripped safely, all-zero content-type=0 invalid reject, exact `16384+1 = 16385` inner limit, valid (`21/22/23`) vs invalid (`20/24/255`) inner content types, and zero-length AppData with padding (`[23, 0, 0]`).

### Build & Verification

```bash
mkdir -p .gs-cache/cas
GS_SELFHOST_GEN_DIR="$PWD/bootstrap/stages" bootstrap/gs-seed.x86_64.elf \
  --det-compile selfhost-pure-gs/integrations/tls13-core-pure-gs/tls13_core_p25j_gate.gs \
  .gs-cache/cas/tls13_core_p25j_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 10240,0,0,0,0,0,0,0 --region-result
```

- **CAS ELF64** (untracked, zero `.elf` committed): `379,578` B, SHA-256 `a75510210222f26aa02bc5887b5b8d533a4f01bc5865f114718ebe385aa9f45e`, `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `elapsed_ms=4889`.
- **Runtime** (`env -i PATH=""`, 8B LE stdin `<ii (10240, 0)` + 40,960 zero bytes): `RUN0_RC=0` (`0.520s`), `RUN1_RC=0` (`0.582s`), 2-run stdout SHA-256 parity `1c356a5155cc1158e67273760368f6dd3d2a9b137ce3971a94d1ab6566691122`.
- **Region Result ABI (`s[7936..8117]`)**: `ok=1`, `passed=168/168`, `last_fail=0`, `g1=1`, `g2=1`, `g3=1`, `g4=1`, `g5=1`, `g6=1`, `g7=1`, `g8=1`, `g9=1`, `magic=0x5431334b` (`"T13K"`).

## Phase 2.5k — `HelloRetryRequest`, `key_share` Group Mismatch & `close_notify` Truncation Guard

`tls13_core_p25k_gate.gs` extends `tls13_core_p25j_gate.gs` (reusing `std/{hkdf,hmac,sha256,chacha20,poly1305,tls_record,x509_tbs}` read-only, zero derived `.elf` committed) with **188/188** checks:

- **Checks 1–168 (`g1`–`g9`)**: Full Phase 2.5j suite.
- **Checks 169–175 (`g10a` — `HelloRetryRequest`, Cookie Echo & `key_share` Group Mismatch, RFC 8446 §4.1.4)**: HRR random sentinel (`CF 21 AD 74 E5 9A 61 11`) detect vs 1-byte diff, live `hmac_to` cookie echo match vs 1-bit flip reject, second-HRR loop rejection (`illegal_parameter`), `key_share` group negotiation (`X25519=29`, `P-256=23`, unsupported reject), retry group change enforcement, missing/mismatched required cookie reject, and `message_hash` transcript divergence.
- **Checks 176–182 (`g10b` — `close_notify` vs Truncation Attack & Fatal Alert Zeroization)**: Graceful `close_notify` accept, abrupt TCP FIN truncation reject, partial trailing record reject, fatal alert session-key zeroization (`is_zero_n_run == 1`) & tamper detect, warning-only alert reject on FIN, and post-`close_notify` AppData reject.
- **Checks 183–188 (`g10c` — `edge-proxy` Connection Draining & Ticket Rotation Grace Window)**: Draining rejects new handshakes (`503`) while allowing in-flight (`200`), drain completion check, ticket rotation overlap (`cur` and `prev` within `grace_window` accept, expired/future/too-old reject), and live `hmac_to` distinct rotation keys across epochs.

### Build & Verification

```bash
mkdir -p .gs-cache/cas
GS_SELFHOST_GEN_DIR="$PWD/bootstrap/stages" bootstrap/gs-seed.x86_64.elf \
  --det-compile selfhost-pure-gs/integrations/tls13-core-pure-gs/tls13_core_p25k_gate.gs \
  .gs-cache/cas/tls13_core_p25k_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 10240,0,0,0,0,0,0,0 --region-result
```

- **CAS ELF64** (untracked, zero `.elf` committed): `386,522` B, SHA-256 `df666bf973dc0fdd84af24766321c69ce5ebf4293b2f545c14b2c23db13a2683`, `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `elapsed_ms=5230`.
- **Runtime** (`env -i PATH=""`, 8B LE stdin `<ii (10240, 0)` + 40,960 zero bytes): `RUN0_RC=0` (`0.465s`), `RUN1_RC=0` (`0.415s`), 2-run stdout SHA-256 parity `7510ffc676c72d22cf6b924a77ccb45852cdae0de0a37ac237f6515041efa992`.
- **Region Result ABI (`s[7936..8138]`)**: `ok=1`, `passed=188/188`, `last_fail=0`, `g1=1`, `g2=1`, `g3=1`, `g4=1`, `g5=1`, `g6=1`, `g7=1`, `g8=1`, `g9=1`, `g10=1`, `magic=0x5431334c` (`"T13L"`).

## Phase 2.5l — `NewSessionTicket` Limits, OCSP Stapling & `edge-proxy` SNI Virtual-Host Routing

`tls13_core_p25l_gate.gs` extends `tls13_core_p25k_gate.gs` (reusing `std/{hkdf,hmac,sha256,chacha20,poly1305,tls_record,x509_tbs}` read-only, zero derived `.elf` committed) with **208/208** checks:

- **Checks 1–188 (`g1`–`g10`)**: Full Phase 2.5k suite.
- **Checks 189–195 (`g11a` — `NewSessionTicket` Issuance Bounds, RFC 8446 §4.6.1)**: `ticket_lifetime <= 604800`s (7 days) accept vs `>604800` / negative reject, non-zero `ticket_age_add` required, empty/negative ticket reject, nonce uniqueness across sequential tickets, and live `hmac_to` PSK derivation distinctness.
- **Checks 196–202 (`g11b` — OCSP Stapling Status Extension)**: `good (0)` within `nextUpdate` accept, `revoked (1)` / `unknown (2)` reject, stale `nextUpdate` fail-closed reject, missing staple when `must_staple=1` reject vs `must_staple=0` allow, invalid status code reject, and HTTP status mapping (`200` / `403`).
- **Checks 203–208 (`g11c` — `edge-proxy` SNI Virtual-Host Routing)**: Exact match (`200`), single-label wildcard (`200`), multi-label wildcard mismatch (`alert 112` -> `421`), default fallback (`200`) vs strict `unrecognized_name` (`alert 112` -> `421`), and live `hmac_to` vhost routing key distinctness.

### Build & Verification

```bash
mkdir -p .gs-cache/cas
GS_SELFHOST_GEN_DIR="$PWD/bootstrap/stages" bootstrap/gs-seed.x86_64.elf \
  --det-compile selfhost-pure-gs/integrations/tls13-core-pure-gs/tls13_core_p25l_gate.gs \
  .gs-cache/cas/tls13_core_p25l_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 10240,0,0,0,0,0,0,0 --region-result
```

- **CAS ELF64** (untracked, zero `.elf` committed): `391,050` B, SHA-256 `b9d13ba1a879d0eeb17b674b9e39dd037df71a334ed26cd18b26d47636e9edf5`, `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `elapsed_ms=5147`.
- **Runtime** (`env -i PATH=""`, 8B LE stdin `<ii (10240, 0)` + 40,960 zero bytes): `RUN0_RC=0` (`0.608s`), `RUN1_RC=0` (`0.418s`), 2-run stdout SHA-256 parity `9e47ad5bf3867b704763f99171cb9d05aacdb5fa870a3083ae18e07560aa83eb`.
- **Region Result ABI (`s[7936..8159]`)**: `ok=1`, `passed=208/208`, `last_fail=0`, `g1..g11=1`, `magic=0x5431334d` (`"T13M"`).

## Phase 2.5m — `Finished` Transcript Verification, `EndOfEarlyData` State Machine & `edge-proxy` Connection Limit

`tls13_core_p25m_gate.gs` extends `tls13_core_p25l_gate.gs` (reusing `std/{hkdf,hmac,sha256,chacha20,poly1305,tls_record,x509_tbs}` read-only, zero derived `.elf` committed) with **228/228** checks:

- **Checks 1–208 (`g1`–`g11`)**: Full Phase 2.5l suite.
- **Checks 209–215 (`g12a` — Strict `Finished` `verify_data` Transcript Check, RFC 8446 §4.4.4)**: Live `hmac_to` client/server `finished_key` separation, exact match accept, 1-bit flip -> alert `51` (`decrypt_error`), cross-direction replay -> alert `51`, missing `Finished` before `AppData` -> alert `10` (`unexpected_message`), post-`Finished` `AppData` accept, and duplicate `Finished` -> alert `10`.
- **Checks 216–222 (`g12b` — `EndOfEarlyData` State-Machine Transition, RFC 8446 §4.5)**: Valid encrypted 0-RTT -> 1-RTT switch, out-of-order before SH / after 1-RTT reject, unaccepted 0-RTT reject, unencrypted `EndOfEarlyData` reject, duplicate reject, and live `hmac_to` key transition distinctness.
- **Checks 223–228 (`g12c` — `edge-proxy` Per-IP Handshake Rate-Limit & Concurrent-Connection Cap)**: Normal `200`, rate-limit backpressure (`429`), concurrent-connection cap (`503`), `429` priority over `503`, clean release on `close_notify` without underflow, and post-release `200`.

### Build & Verification

```bash
mkdir -p .gs-cache/cas
GS_SELFHOST_GEN_DIR="$PWD/bootstrap/stages" bootstrap/gs-seed.x86_64.elf \
  --det-compile selfhost-pure-gs/integrations/tls13-core-pure-gs/tls13_core_p25m_gate.gs \
  .gs-cache/cas/tls13_core_p25m_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 10240,0,0,0,0,0,0,0 --region-result
```

- **CAS ELF64** (untracked, zero `.elf` committed): `399,610` B, SHA-256 `e0e63d88e64bce8cb660a39d20df7fe102541c6212b85ae613028a7a210ef42a`, `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `elapsed_ms=4316`.
- **Runtime** (`env -i PATH=""`, 8B LE stdin `<ii (10240, 0)` + 40,960 zero bytes): `RUN0_RC=0` (`0.518s`), `RUN1_RC=0` (`0.454s`), 2-run stdout SHA-256 parity `006db8e1d3a476cc3ae779f86232a25db065f42a5dc54b3b787af84a5858d73e`.
- **Region Result ABI (`s[7936..8180]`)**: `ok=1`, `passed=228/228`, `last_fail=0`, `g1..g12=1`, `magic=0x5431334e` (`"T13N"`).

## Phase 2.5n — `KeyUpdate` (§4.6.3), `HelloRetryRequest` (§4.1.4) & `edge-proxy` Graceful Drain

`tls13_core_p25n_gate.gs` extends `tls13_core_p25m_gate.gs` (reusing `std/{hkdf,hmac,sha256,chacha20,poly1305,tls_record,x509_tbs}` read-only, zero derived `.elf` committed) with **248/248** checks:

- **Checks 1–228 (`g1`–`g12`)**: Full Phase 2.5m suite.
- **Checks 229–235 (`g13a` — `KeyUpdate`, RFC 8446 §4.6.3)**: `update_not_requested (0)` vs `update_requested (1)`, invalid enum -> alert `47` (`illegal_parameter`), live `hmac_to` ratchet distinctness across epochs `0 -> 1 -> 2`, monotonic sequence reset to `0`, non-zero `seq_after` reject, and pre-handshake `KeyUpdate` reject (alert `10`).
- **Checks 236–242 (`g13b` — `HelloRetryRequest`, RFC 8446 §4.1.4)**: Special random sentinel detect vs 1-byte diff, required cookie echo (missing -> alert `109`, mismatch -> alert `47`), second `HRR` rejection (alert `10` `unexpected_message`), retry group change enforcement, and unsupported retry group reject.
- **Checks 243–248 (`g13c` — `edge-proxy` Graceful Drain)**: `draining` rejects new handshakes (`503` + `Connection: close`) while allowing in-flight 1-RTT sessions (`200`), `serving` accepts new handshakes (`200`), `draining -> stopped` gated strictly on `active_conns == 0`, and `stopped` rejects all traffic (`503` + `Connection: close`).

### Build & Verification

```bash
mkdir -p .gs-cache/cas
GS_SELFHOST_GEN_DIR="$PWD/bootstrap/stages" bootstrap/gs-seed.x86_64.elf \
  --det-compile selfhost-pure-gs/integrations/tls13-core-pure-gs/tls13_core_p25n_gate.gs \
  .gs-cache/cas/tls13_core_p25n_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 10240,0,0,0,0,0,0,0 --region-result
```

- **CAS ELF64** (untracked, zero `.elf` committed): `405,578` B, SHA-256 `e1ffbb38aec5202703e1e1466ae31e736d8026d51de58bbe0672ce36f207d214`, `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `elapsed_ms=5294`.
- **Runtime** (`env -i PATH=""`, 8B LE stdin `<ii (10240, 0)` + 40,960 zero bytes): `RUN0_RC=0` (`0.456s`), `RUN1_RC=0` (`0.419s`), 2-run stdout SHA-256 parity `64fff4cbaa1c9c8bda6dd8e021c7feb2b2ead55f2f0183ebfc6fc49d091463c3`.
- **Region Result ABI (`s[7936..8201]`)**: `ok=1`, `passed=248/248`, `last_fail=0`, `g1..g13=1`, `magic=0x5431334f` (`"T13O"`).

## Phase 2.5o — `0-RTT` Anti-Replay Ticket-Age Skew Window, Post-Handshake Auth & `edge-proxy` Keep-Alive Recycling (`268/268 PASS`)

Extends `tls13_core_p25n_gate.gs` (`248/248 PASS`, `13e45e42`) with `tls13_core_p25o_gate.gs` (`80,325` B, `268/268 PASS`, `magic=0x54313350` `"T13P"`):

- **Checks 249–255 (`g14a` — `0-RTT` Anti-Replay Strike-Register & Obfuscated Ticket-Age Skew Window)**: accepts `|delta_age| <= 10s` (`10000` ms) including exact `+/-10s` boundaries; rejects oversized skew (`+/-10001` ms), expired tickets (`>7d` / `604800000` ms), strike-register replays, negative age, and zero lifetime with fallback to `1-RTT`; distinct ticket bits remain accepted after prior registration.
- **Checks 256–262 (`g14b` — Post-Handshake Authentication, RFC 8446 §4.6.2)**: accepts matching `CertificateRequest` + `certificate_request_context` echo and clears `pending`; rejects unprompted `Certificate` (`pending=0`), pre-`1-RTT` `Certificate`, and duplicate `Certificate` after consumption with alert `10` (`unexpected_message`); rejects 1-bit flipped context echo (plus live `hmac_to` transcript divergence) and length mismatch with alert `47` (`illegal_parameter`).
- **Checks 263–268 (`g14c` — `edge-proxy` Keep-Alive Idle Timeout & Max-Requests-Per-Conn Recycling)**: keeps connection alive (`200`, no `Connection: close`, no `close_notify`) within idle timeout and request limit; triggers `Connection: close` + clean `close_notify` at idle timeout (`>= timeout_ms`) and exact `max_reqs` boundary (`200`); rejects over-limit (`429`) and invalid negative/zero parameters (`400`, fail-closed); verifies sequential recycling `1->2->3`.

### Build & Verification

```bash
mkdir -p .gs-cache/cas
GS_SELFHOST_GEN_DIR="$PWD/bootstrap/stages" bootstrap/gs-seed.x86_64.elf \
  --det-compile selfhost-pure-gs/integrations/tls13-core-pure-gs/tls13_core_p25o_gate.gs \
  .gs-cache/cas/tls13_core_p25o_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 10240,0,0,0,0,0,0,0 --region-result
```

- **CAS ELF64** (untracked, zero `.elf` committed): `414,554` B, SHA-256 `4d651746111ddd4ac1a17ec33928f422017ef0a310c1d1edb016da8da337b21f`, `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `elapsed_ms=7190`.
- **Runtime** (`env -i PATH=""`, 8B LE stdin `<ii (10240, 0)` + 40,960 zero bytes): `RUN0_RC=0` (`0.573s`), `RUN1_RC=0` (`0.454s`), 2-run stdout SHA-256 parity `54389ad98506ba988406250609bf249be481f05281d48d275e755a10bd1dd047`.
- **Region Result ABI (`s[7936..8222]`)**: `ok=1`, `passed=268/268`, `last_fail=0`, `g1..g14=1`, `magic=0x54313350` (`"T13P"`).

## Phase 2.5p — ALPN Negotiation (RFC 7301), `legacy_session_id_echo` & `max_early_data_size` (`288/288 PASS`)

Extends `tls13_core_p25o_gate.gs` (`268/268 PASS`, `b9d2e375`) with `tls13_core_p25p_gate.gs` (`85,103` B, `288/288 PASS`, `magic=0x54313351` `"T13Q"`):

- **Checks 269–275 (`g15a` — ALPN Negotiation, RFC 7301)**: exact match for `h2` and `http/1.1`; dual offer prefers `h2`; unsupported protocol, empty protocol list, and unoffered server selection rejected with `no_application_protocol` alert `120`; alert `120` maps to HTTP `421`.
- **Checks 276–282 (`g15b` — `legacy_session_id_echo`, RFC 8446 §4.1.3)**: exact 32-byte echo match accepted; 1-bit flip in echo (plus live `hmac_to` transcript divergence), length mismatch, `>32B`, and negative length rejected with `illegal_parameter` alert `47`; empty compatibility mode `(0,0)` accepted.
- **Checks 283–288 (`g15c` — `max_early_data_size`, RFC 8446 §4.6.1)**: within budget and exact boundary (`12288+4096=16384`) accepted; over-limit (`12288+4097`) and negative sizes rejected with `unexpected_message` alert `10`; monotonic counter enforcement across 3 sequential 0-RTT records (`0->4000->12000->16384`, 4th `+1` reject); zero budget rejects non-empty early data.

### Build & Verification

```bash
mkdir -p .gs-cache/cas
GS_SELFHOST_GEN_DIR="$PWD/bootstrap/stages" bootstrap/gs-seed.x86_64.elf \
  --det-compile selfhost-pure-gs/integrations/tls13-core-pure-gs/tls13_core_p25p_gate.gs \
  .gs-cache/cas/tls13_core_p25p_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 10240,0,0,0,0,0,0,0 --region-result
```

- **CAS ELF64** (untracked, zero `.elf` committed): `419,578` B, SHA-256 `68a27fc935585723db307cbc2870fd23dcf27e1125429bf62d5f0cce06a4865d`, `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `elapsed_ms=4823`.
- **Runtime** (`env -i PATH=""`, 8B LE stdin `<ii (10240, 0)` + 40,960 zero bytes): `RUN0_RC=0` (`0.423s`), `RUN1_RC=0` (`0.401s`), 2-run stdout SHA-256 parity `59eecac9cfb92686cfb9e954d1f3db35ee35f932153913b60b52895fe3c0da0d`.
- **Region Result ABI (`s[7936..8243]`)**: `ok=1`, `passed=288/288`, `last_fail=0`, `g1..g15=1`, `magic=0x54313351` (`"T13Q"`).

## Phase 2.5q — `supported_versions`, `signature_algorithms_cert` & Request-Smuggling Guards (`308/308 PASS`)

Extends `tls13_core_p25p_gate.gs` (`288/288 PASS`, `17780b89`) with `tls13_core_p25q_gate.gs` (`308/308 PASS`, `magic=0x54313352` `"T13R"`):

- **Checks 289–295 (`g16a` — `supported_versions`, RFC 8446 §4.2.1)**: accepts TLS 1.3 (`0x0304`) single and multi-offer selection; rejects TLS 1.2/1.1/1.0-only offers with `protocol_version` alert `70`; rejects empty, odd, negative, and `>254` vector lengths with `decode_error` alert `50`.
- **Checks 296–302 (`g16b` — `signature_algorithms_cert`, RFC 8446 §4.2.3)**: allows `ed25519` (`0x0807`), `ecdsa_secp256r1_sha256` (`0x0403`), and `rsa_pss_rsae_sha256` (`0x0804`); rejects SHA-1, MD5, and unknown/zero schemes with `handshake_failure` alert `40`; mixed `[legacy, modern]` succeeds via modern scheme.
- **Checks 303–308 (`g16c` — `edge-proxy` Request-Smuggling Guards)**: accepts valid single `Content-Length` or `Transfer-Encoding` and duplicate identical `Content-Length` (`200`, no `close_notify`); rejects dual `Content-Length` + `Transfer-Encoding`, duplicate conflicting `Content-Length`, bare CR/LF in header names/values, and negative `Content-Length` with HTTP `400` + clean `close_notify`.

### Build & Verification

- **CAS ELF64** (untracked, zero `.elf` committed): `424314` B, SHA-256 `8c1228000dd0ab84fd8d5d64886e077e3ec0c60e3a5a66e9c2703e0f1149dd9d`, `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- **Region Result ABI (`s[7936..8264]`)**: `ok=1`, `passed=308/308`, `last_fail=0`, `g1..g16=1`, `magic=0x54313352` (`"T13R"`), 2-run SHA-256 parity `PARITY=True`.

## Phase 2.5r — `key_share`, `psk_key_exchange_modes` & `NewSessionTicket` Bounds (`328/328 PASS`)

Extends `tls13_core_p25q_gate.gs` (`308/308 PASS`, `c24bab74`) with `tls13_core_p25r_gate.gs` (`95,506` B, `328/328 PASS`, `magic=0x54313353` `"T13S"`):

- **Checks 309–315 (`g17a` — `key_share`, RFC 8446 §4.2.8)**: accepts `x25519` (`32B`) and `secp256r1` (`65B` uncompressed); rejects wrong key lengths, duplicate groups, and unknown groups with `illegal_parameter` alert `47`; allows single `HelloRetryRequest` and rejects `>1` HRR loop (and negative count) with `unexpected_message` alert `10`.
- **Checks 316–322 (`g17b` — `psk_key_exchange_modes`, RFC 8446 §4.2.9)**: allows `psk_dhe_ke` (`1`) under PFS; rejects `psk_ke` (`0`) when PFS required, empty lists, duplicate modes, and unknown values with alert `47`; mixed `[psk_ke, psk_dhe_ke]` succeeds via `psk_dhe_ke`.
- **Checks 323–328 (`g17c` — `NewSessionTicket`, RFC 8446 §4.6.1)**: enforces `ticket_lifetime` in `[1, 604800]` (7 days); rejects zero, negative, and oversized lifetimes with alert `47`; enforces strictly monotonic unique `ticket_nonce` replay rejection.

### Build & Verification

- **CAS ELF64** (untracked, zero `.elf` committed): `428,682` B, SHA-256 `2d57f6a06264d9638a5f491160bfc679c7e52b761c5731d5dad20197eac8c1c1`, `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `elapsed_ms=4910`.
- **Runtime** (`env -i PATH=""`, 8B LE stdin `<ii (10240, 0)` + 40,960 zero bytes): `RUN0=0.509s`, `RUN1=0.788s`, 2-run stdout SHA-256 parity `c445868ad265365a122eeadc25e583e78eaade4d673c5d98ce070e6316f72ce9`.
- **Region Result ABI (`s[7936..8285]`)**: `ok=1`, `passed=328/328`, `last_fail=0`, `g1..g17=1`, `magic=0x54313353` (`"T13S"`).

## Phase 2.5s — `record_size_limit`, `KeyUpdate` & SNI Canonicalization (`348/348 PASS`)

Extends `tls13_core_p25r_gate.gs` (`328/328 PASS`, `b8886de8`) with `tls13_core_p25s_gate.gs` (`348/348 PASS`, `magic=0x54313354` `"T13T"`):

- **Checks 329–335 (`g18a` — `record_size_limit`, RFC 8449)**: enforces valid range `[64, 16385]` (incl. boundaries); rejects `<64` or `>16385` with `illegal_parameter` alert `47`; enforces plaintext cap on negotiated limit (`record_overflow` alert `22`).
- **Checks 336–342 (`g18b` — `KeyUpdate`, RFC 8446 §4.6.3)**: allows `request_update` in `{0, 1}`; rejects invalid values with alert `47`; enforces monotonic traffic-secret generation advance and `max_updates` DoS cap (`unexpected_message` alert `10`).
- **Checks 343–348 (`g18c` — `server_name` / SNI Canonicalization, RFC 6066)**: accepts canonical `1..253B` hostnames; rejects empty, `>253B`, IP literal, and control/CR/LF bytes with alert `47`; rejects trailing-dot mismatch and unrecognized hosts with `unrecognized_name` alert `112`.

### Build & Verification

- **CAS ELF64** (untracked, zero `.elf` committed): `432682` B, SHA-256 `8be43d2b046c5cc9f7fa73d4524452e49f7b0033119ce370e40f5e829bce6a4d`, `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- **Region Result ABI (`s[7936..8306]`)**: `ok=1`, `passed=348/348`, `last_fail=0`, `g1..g18=1`, `magic=0x54313354` (`"T13T"`), 2-run SHA-256 parity `PARITY=True`.

## Phase 2.5t — `supported_versions` Downgrade Sentinel, `signature_algorithms` & ALPN Bounds (`368/368 PASS`)

Extends `tls13_core_p25s_gate.gs` (`348/348 PASS`, `5c9b6de0`) with `tls13_core_p25t_gate.gs` (`368/368 PASS`, `magic=0x54313355` `"T13U"`):

- **Checks 349–355 (`g19a` — `supported_versions` & Downgrade Sentinel, RFC 8446 §4.1.3/§4.2.1)**: accepts TLS 1.3 (`0x0304`) without sentinel; rejects `DOWNGRD\x01` and `DOWNGRD\x00` sentinels with `illegal_parameter` alert `47`; rejects TLS 1.2/1.1/1.0-only and empty offers with `protocol_version` alert `70`.
- **Checks 356–362 (`g19b` — `signature_algorithms`, RFC 8446 §4.2.3)**: allows `ed25519` (`0x0807`), `ecdsa_secp256r1_sha256` (`0x0403`), and `rsa_pss_rsae_sha256` (`0x0804`); rejects legacy SHA-1 and PKCS#1 v1.5 schemes with `handshake_failure` alert `40`; rejects unknown/zero/negative schemes with alert `47`.
- **Checks 363–368 (`g19c` — `ALPN` List Bounds & Negotiation, RFC 7301)**: accepts `h2`/`http/1.1` exact match and protocol lengths in `[1, 255]`; rejects empty lists and out-of-bounds lengths with alert `47`; rejects mismatch/unoffered selection with `no_application_protocol` alert `120`.

### Build & Verification

- **CAS ELF64** (untracked, zero `.elf` committed): `436202` B, SHA-256 `2405fefd4d2bcc0881bb0e44e39d4dcf134c3077c669b862008aa8e85a2d9496`, `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- **Region Result ABI (`s[7936..8327]`)**: `ok=1`, `passed=368/368`, `last_fail=0`, `g1..g19=1`, `magic=0x54313355` (`"T13U"`), 2-run SHA-256 parity `PARITY=True`.

## Phase 2.5u — `supported_groups`, `CertificateVerify` & `HelloRetryRequest` (`388/388 PASS`)

Extends `tls13_core_p25t_gate.gs` (`368/368 PASS`, `d63e0961`) with `tls13_core_p25u_gate.gs` (`388/388 PASS`, `magic=0x54313356` `"T13V"`):

- **Checks 369–375 (`g20a` — `supported_groups`, RFC 8446 §4.2.7)**: allows `x25519` (`0x001d`), `secp256r1` (`0x0017`), and `secp384r1` (`0x0018`); rejects FFDHE/legacy groups (`ffdhe2048`, `ffdhe3072`, `secp256k1`) with `handshake_failure` alert `40`; rejects unknown/zero/negative groups with alert `47`.
- **Checks 376–382 (`g20b` — `CertificateVerify`, RFC 8446 §4.4.3)**: enforces context match, transcript length bounds `[32, 64]`, negotiated scheme, and non-empty signature (else alert `47`); rejects signature mismatch and live `hmac_to` 1-bit flip divergence with `decrypt_error` alert `51`.
- **Checks 383–388 (`g20c` — `HelloRetryRequest`, RFC 8446 §4.1.4)**: enforces exact HRR magic random, mandatory `cookie` or group change (else alert `47`), and single-HRR-only state machine limit (2nd HRR loop or negative count -> `unexpected_message` alert `10`).

### Build & Verification

- **CAS ELF64** (untracked, zero `.elf` committed): `440810` B, SHA-256 `182e6bef94ad042413ee1fa46de45229bb2c27ab2f233c28d9bd4b225b26ebdb`, `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- **Region Result ABI (`s[7936..8348]`)**: `ok=1`, `passed=388/388`, `last_fail=0`, `g1..g20=1`, `magic=0x54313356` (`"T13V"`), 2-run SHA-256 parity `PARITY=True`.

## Phase 2.5v — `Finished` MAC, `EndOfEarlyData` & `close_notify` Record Closure (`408/408 PASS`)

Extends `tls13_core_p25u_gate.gs` (`388/388 PASS`, `209a853b`) with `tls13_core_p25v_gate.gs` (`115,036` B, `408/408 PASS`, `magic=0x54313357` `"T13W"`):

- **Checks 389–395 (`g21a` — `Finished` MAC Verification, RFC 8446 §4.4.4)**: enforces exact digest lengths (`32` SHA-256 / `48` SHA-384, else `decode_error` alert `50`), requires prior `CertificateVerify` (else alert `10`), and rejects truncated or 1-bit flipped `verify_data` (incl. live `hmac_to` check) with `decrypt_error` alert `51`.
- **Checks 396–402 (`g21b` — `EndOfEarlyData`, RFC 8446 §4.5)**: enforces empty body (`len==0`, else alert `50`), allows only once in `0-RTT` accepted state, and rejects unexpected or duplicate `EndOfEarlyData` with `unexpected_message` alert `10`.
- **Checks 403–408 (`g21c` — `close_notify` & Truncation Defense, RFC 8446 §6.1)**: distinguishes clean `close_notify` (`alert_level=1, desc=0`) from abrupt EOF truncation (`unexpected_eof`) and fatal/non-zero alerts, and rejects post-`close_notify` application data with alert `10`.

### Build & Verification

- **CAS ELF64** (untracked, zero `.elf` committed): `445,306` B, SHA-256 `f5136511a5819dcbb307b3c7ce693699adc18b1915077cf991a20bacbf403e7e`, `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `elapsed_ms=5544`.
- **Runtime** (`env -i PATH=""`, 8B LE stdin `<ii (10240, 0)` + 40,960 zero bytes): `RUN0=0.455s`, `RUN1=0.432s`, 2-run stdout SHA-256 parity `b264b87d0b9fe9b68976e15f46b009da5b1c7e91e54172969fca8c0bf69f124e`.
- **Region Result ABI (`s[7936..8369]`)**: `ok=1`, `passed=408/408`, `last_fail=0`, `g1..g21=1`, `magic=0x54313357` (`"T13W"`).

## Phase 2.5w — `EncryptedExtensions`, `Certificate` Chain Bounds & `0-RTT` Replay Window (`428/428 PASS`)

Extends `tls13_core_p25v_gate.gs` (`408/408 PASS`, `9f34bfad`) with `tls13_core_p25w_gate.gs` (`428/428 PASS`, `magic=0x54313358` `"T13X"`):

- **Checks 409–415 (`g22a` — `EncryptedExtensions`, RFC 8446 §4.3.1)**: rejects forbidden handshake extensions (`key_share`, `supported_versions`, `signature_algorithms`, `pre_shared_key`), duplicate extensions, and negative types with `illegal_parameter` alert `47`.
- **Checks 416–422 (`g22b` — `Certificate` Chain Bounds, RFC 8446 §4.4.2)**: enforces non-empty `certificate_list`, max chain depth `<=10`, per-cert size `<=16384` (else `decode_error` alert `50`), and rejects non-empty `certificate_request_context` on unsolicited server certs with alert `47`.
- **Checks 423–428 (`g22c` — `0-RTT` Anti-Replay Ticket-Age Window, RFC 8446 §4.2.11.1/§8)**: enforces `obfuscated_ticket_age` drift cap `<=10,000 ms` (incl. exact boundaries) and nonce uniqueness rejecting stale/replayed/negative tickets.

### Build & Verification

- **CAS ELF64** (untracked, zero `.elf` committed): `449370` B, SHA-256 `043385ab1f4a0b09351194a3cbf8dbfa3faad87c98f0da07085922e02b860d57`, `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- **Region Result ABI (`s[7936..8390]`)**: `ok=1`, `passed=428/428`, `last_fail=0`, `g1..g22=1`, `magic=0x54313358` (`"T13X"`), 2-run SHA-256 parity `PARITY=True`.

## Phase 2.5x — `KeyUpdate`, `NewSessionTicket` & `record_size_limit` (`448/448 PASS`)

Extends `tls13_core_p25w_gate.gs` (`428/428 PASS`, `0dcaa085`) with `tls13_core_p25x_gate.gs` (`448/448 PASS`, `magic=0x54313359` `"T13Y"`):

- **Checks 429–435 (`g23a` — `KeyUpdate`, RFC 8446 §4.6.3)**: allows `update_not_requested (0)` and `update_requested (1)`, rejects unknown values (`2`, `255`, `-1`) and negative epochs with alert `47`, and enforces strict epoch increment (`next_epoch == cur_epoch + 1`, else alert `10`).
- **Checks 436–442 (`g23b` — `NewSessionTicket`, RFC 8446 §4.6.1)**: rejects tickets before `Finished` with alert `10`, enforces `ticket_lifetime` in `[1, 604800]` (else alert `47`), and requires non-empty `ticket` and `ticket_nonce` (else `decode_error` alert `50`).
- **Checks 443–448 (`g23c` — `record_size_limit`, RFC 8449)**: enforces `[64, 16385]` (else alert `47`), AEAD ciphertext cap `limit + 16` (else `record_overflow` alert `22`), rejects negative `ct_len` with alert `47`, and accepts `0 B` ciphertext.

### Build & Verification

- **CAS ELF64** (untracked, zero `.elf` committed): `453,130` B, SHA-256 `0fdc6cd2556ce5be0b648a08f803e34aed96fb5f6bd2cd59a366cb8f6e017895`, `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- **Runtime** (`env -i PATH=""`, 8B LE stdin `<ii (10240, 0)` + 40,960 zero bytes): `RUN0=0.446s`, `RUN1=0.474s`, 2-run stdout SHA-256 parity `a7734c4e8bf4459c2450cce76e4ac6a743a6f531757c5bcec496c5f8a4a453a0`.
- **Region Result ABI (`s[7936..8411]`)**: `ok=1`, `passed=448/448`, `last_fail=0`, `g1..g23=1`, `magic=0x54313359` (`"T13Y"`).

## Phase 2.5y — `Post-Handshake Auth`, `Cookie` HRR & `signature_algorithms_cert` (`468/468 PASS`)

Extends `tls13_core_p25x_gate.gs` (`448/448 PASS`, `db38bf6e`) with `tls13_core_p25y_gate.gs` (`468/468 PASS`, `magic=0x5431335a` `"T13Z"`):

- **Checks 449–455 (`g24a` — `Post-Handshake Auth`, RFC 8446 §4.2.6/§4.6.2)**: rejects unsolicited post-`Finished` `CertificateRequest` when `post_handshake_auth` was not offered with `unexpected_message` alert `10`, enforces non-empty `certificate_request_context` (`1..255`, else alert `47`), allows valid pre-`Finished` requests, and fails closed on invalid flag values.
- **Checks 456–462 (`g24b` — `Cookie` HRR Echo, RFC 8446 §4.2.2)**: enforces non-empty cookie bounds `[1, 65535]`, exact length/hash echo match on retry `ClientHello`, and rejects dropped, truncated, extended, or tampered cookies with `illegal_parameter` alert `47`.
- **Checks 463–468 (`g24c` — `signature_algorithms_cert`, RFC 8446 §4.2.3)**: allows modern schemes (`ed25519`, `ecdsa_secp256r1_sha256`, `ecdsa_secp384r1_sha384`, `rsa_pss_rsae_sha256`), rejects legacy SHA-1/MD5 schemes with `handshake_failure` alert `40`, and rejects unknown/zero/negative schemes with `illegal_parameter` alert `47`.

### Build & Verification

- **CAS ELF64** (untracked, zero `.elf` committed): `457,066` B, SHA-256 `d8ae901ebdd564f4fe7c45b64c36c03cee1a7c9caee5c1b96c9998b7fec76610`, `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- **Runtime** (`env -i PATH=""`, 8B LE stdin `<ii (10240, 0)` + 40,960 zero bytes): `RUN0=0.590s`, `RUN1=0.648s`, 2-run stdout SHA-256 parity `1087b38e87bbdafc96b08d875deb95bca3ec55e55d7818e04edd38db54475711`.
- **Region Result ABI (`s[7936..8432]`)**: `ok=1`, `passed=468/468`, `last_fail=0`, `g1..g24=1`, `magic=0x5431335a` (`"T13Z"`).

## Phase 2.5z — `ALPN`, `SNI` Strictness & `status_request` OCSP Stapling (`488/488 PASS`)

Extends `tls13_core_p25y_gate.gs` (`468/468 PASS`, `ae243b2a`) with `tls13_core_p25z_gate.gs` (`488/488 PASS`, `magic=0x5431335b` `"T13["`):

- **Checks 469–475 (`g25a` — `ALPN`, RFC 7301)**: allows negotiated `h2` / `http/1.1` present in the client offer, rejects unoffered selections with `no_application_protocol` alert `120`, and rejects empty, unknown, duplicate, or invalid offer/selection values with `illegal_parameter` alert `47`.
- **Checks 476–482 (`g25b` — `SNI`, RFC 6066)**: enforces hostname length `[1, 253]`, rejects trailing-dot, IP-literal, control-char, and duplicate `host_name` entries with `illegal_parameter` alert `47`, and rejects unrecognized names with `unrecognized_name` alert `112`.
- **Checks 483–488 (`g25c` — `status_request` OCSP Stapling, RFC 6066/8446)**: rejects unsolicited staples with `unsupported_extension` alert `110`, enforces `good` status (`0`), and enforces freshness bounds `thisUpdate <= now <= nextUpdate` (else alert `47`).

### Build & Verification

- **CAS ELF64** (untracked, zero `.elf` committed): `461,546` B, SHA-256 `385ffbddb71e0b4ae48bf9bb3441f7b08a6cb1272eff3fe5dbd20037e69d3cc6`, `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- **Runtime** (`env -i PATH=""`, 8B LE stdin `<ii (10240, 0)` + 40,960 zero bytes): `RUN0=0.806s`, `RUN1=0.634s`, 2-run stdout SHA-256 parity `c656f2da1a95741dc58832b87b20332b3ae225cbc0c048324f2f95daa94417c3`.
- **Region Result ABI (`s[7936..8453]`)**: `ok=1`, `passed=488/488`, `last_fail=0`, `g1..g25=1`, `magic=0x5431335b` (`"T13["`).

## Phase 2.5aa — `early_data` Replay, `psk_key_exchange_modes` & Record Padding (`508/508 PASS`)

Extends `tls13_core_p25z_gate.gs` (`488/488 PASS`, `578bd962`) with `tls13_core_p25aa_gate.gs` (`508/508 PASS`, `magic=0x5431335c` `"T13\"`):

- **Checks 489–495 (`g26a` — `early_data`, RFC 8446 §4.2.10)**: enforces `max_early_data_size` and ticket age `<= 10,000 ms` (else alert `47`), rejects replay and non-idempotent methods with `unexpected_message` alert `10`, and fails closed on negative/non-positive bounds.
- **Checks 496–502 (`g26b` — `psk_key_exchange_modes`, RFC 8446 §4.2.9)**: allows `psk_dhe_ke` (`1`) when offered, rejects `psk_ke` (`0`) for forward secrecy, and rejects empty, duplicate, mismatched, or unknown modes with `illegal_parameter` alert `47`.
- **Checks 503–508 (`g26c` — `TLSInnerPlaintext` Padding & Content-Type, RFC 8446 §5.4)**: accepts inner content types `21`/`22`/`23` within `<= 16,385` B, rejects all-zero plaintext (`inner_ct==0`) and invalid types with alert `10`, rejects padding `> 16,384` / overflow with `record_overflow` alert `22`, and fails closed on negative lengths.

### Build & Verification

- **CAS ELF64** (untracked, zero `.elf` committed): `465,962` B, SHA-256 `95547fd3689a3772ed60bbac5b78e86cfcab0ea70f73d402fe6c45838778857c`, `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- **Runtime** (`env -i PATH=""`, 8B LE stdin `<ii (10240, 0)` + 40,960 zero bytes): `RUN0=0.627s`, `RUN1=0.643s`, 2-run stdout SHA-256 parity `608e5f66f01bb7321c862d67468e8bca492cd51a3dae8cf4e78a28ad2b996173`.
- **Region Result ABI (`s[7936..8474]`)**: `ok=1`, `passed=508/508`, `last_fail=0`, `g1..g26=1`, `magic=0x5431335c` (`"T13\"`).

## Phase 2.5ab — `supported_groups`, `CertificateVerify` Binding & Extension Order Fence (`528/528 PASS`)

Extends `tls13_core_p25aa_gate.gs` (`508/508 PASS`, `40e879e1`) with `tls13_core_p25ab_gate.gs` (`528/528 PASS`, `magic=0x5431335d` `"T13]"`):

- **Checks 509–515 (`g27a` — `supported_groups`, RFC 8446 §4.2.7)**: accepts `x25519` (`29`), `secp256r1` (`23`), and `secp384r1` (`24`) when offered, rejects non-offered/empty/duplicate groups with alert `47`, and rejects weak/unknown/negative group IDs with `handshake_failure` alert `40`.
- **Checks 516–522 (`g27b` — `CertificateVerify` Transcript Binding, RFC 8446 §4.4.3)**: enforces server/client role context match, signature scheme vs certificate key-type compatibility (`ed25519`/`ecdsa_p256`/`rsa_pss_256`), and rejects empty/truncated/invalid signatures with `decrypt_error` alert `51`.
- **Checks 523–528 (`g27c` — Extension Duplicate & Order Fence, RFC 8446 §4.2)**: rejects duplicate extensions in `ClientHello`/`ServerHello` with alert `47`, and enforces `pre_shared_key` as strictly the final extension in `ClientHello`.

### Build & Verification

- **CAS ELF64** (untracked, zero `.elf` committed): `472,074` B, SHA-256 `7fe527a536518cbc3297cb592c7b1fc27b477df4a2e75a940ba7d634ea57405d`, `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- **Runtime** (`env -i PATH=""`, 8B LE stdin `<ii (10240, 0)` + 40,960 zero bytes): `RUN0=0.538s`, `RUN1=0.432s`, 2-run stdout SHA-256 parity `c69aded928353f6244bf1868a29e3af7b337d9d5faf70fa56557cd3ba352b829`.
- **Region Result ABI (`s[7936..8495]`)**: `ok=1`, `passed=528/528`, `last_fail=0`, `g1..g27=1`, `magic=0x5431335d` (`"T13]"`).

## Phase 2.5ac — `signature_algorithms_cert`, `KeyUpdate` Direction/Epoch & `NewSessionTicket` Bounds (`548/548 PASS`)

Extends `tls13_core_p25ab_gate.gs` (`528/528 PASS`, `acd30f54`) with `tls13_core_p25ac_gate.gs` (`548/548 PASS`, `magic=0x5431335e` `"T13^"`):

- **Checks 529–535 (`g28a` — `signature_algorithms_cert`, RFC 8446 §4.2.3)**: allows modern schemes (`ed25519`, `ecdsa_p256_sha256`, `ecdsa_p384_sha384`, `rsa_pss_rsae_sha256`) with matching cert chain, rejects weak SHA-1/MD5/RSA-PKCS1-v1.5 and chain mismatches with alert `40`, and rejects empty/unknown lists with alert `47`.
- **Checks 536–542 (`g28b` — `KeyUpdate` Direction & Epoch, RFC 8446 §4.6.3)**: enforces direction `0`/`1` (else alert `47`), strict unidirectional epoch increment (`next_epoch == cur_epoch + 1`), and fresh key hash across updates (preventing key reuse with alert `10`).
- **Checks 543–548 (`g28c` — `NewSessionTicket` Bounds, RFC 8446 §4.6.1)**: enforces `ticket_lifetime` in `[1, 604800]`, non-zero ticket/nonce lengths (else `decode_error` alert `50`), and guards `ticket_age_ms`/`age_add` overflow bounds (else alert `47`).

### Build & Verification

- **CAS ELF64** (untracked, zero `.elf` committed): `477,114` B, SHA-256 `f4e19baf74992d2ac75e67c1d7682ce86acf951e9b51823184c9a02076a16dfb`, `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- **Runtime** (`env -i PATH=""`, 8B LE stdin `<ii (10240, 0)` + 40,960 zero bytes): `RUN0=0.522s`, `RUN1=0.464s`, 2-run stdout SHA-256 parity `0b76106fabc678cfad84634089447057a903ba2de742c17f593d162e10561e7e`.
- **Region Result ABI (`s[7936..8516]`)**: `ok=1`, `passed=548/548`, `last_fail=0`, `g1..g28=1`, `magic=0x5431335e` (`"T13^"`).

## Phase 2.5ad — `HelloRetryRequest` Anti-Loop, `0-RTT`/NST Coupling & `close_notify` Closure (`568/568 PASS`)

Extends `tls13_core_p25ac_gate.gs` (`548/548 PASS`, `9f3b9418`) with `tls13_core_p25ad_gate.gs` (`568/568 PASS`, `magic=0x5431335f` `"T13_"`):

- **Checks 549–555 (`g29a` — `HelloRetryRequest` Anti-Loop & `cookie` Echo, RFC 8446 §4.1.4/§4.2.2)**: allows max 1 HRR (rejecting a second with `unexpected_message` alert `10`), requires exact `cookie` echo match, and rejects unchanged `key_share` group or negative/zero IDs with alert `47`.
- **Checks 556–562 (`g29b` — `0-RTT` + `NewSessionTicket` Coupling, RFC 8446 §4.6.1)**: rejects `early_data` when `max_early_data_size == 0` with alert `10`, enforces ticket expiration (`age_s <= lifetime_s`), `early_len <= max_early`, and PSK-to-`ClientHello` cipher-suite binding (else alert `47`).
- **Checks 563–568 (`g29c` — `close_notify` & Half-Close Truncation Guard, RFC 8446 §6.1)**: rejects app data after `close_notify` or any event after fatal alert with alert `10`, maps EOF-without-`close_notify` to truncation alert `20`, and fails closed on invalid flags.

### Build & Verification

- **CAS ELF64** (untracked, zero `.elf` committed): `481,930` B, SHA-256 `0abd4d4d9a7457152fc155d088e676c35da934c94bec8a21171fbdef9a716110`, `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- **Runtime** (`env -i PATH=""`, 8B LE stdin `<ii (10240, 0)` + 40,960 zero bytes): `RUN0=0.418s`, `RUN1=0.501s`, 2-run stdout SHA-256 parity `aa15988cbdb21024ec6f3e95639a0b45b13303285e008598be962a12ed09205c`.
- **Region Result ABI (`s[7936..8537]`)**: `ok=1`, `passed=568/568`, `last_fail=0`, `g1..g29=1`, `magic=0x5431335f` (`"T13_"`).

## Phase 2.5ae — `record_size_limit`, `post_handshake_auth` & `EndOfEarlyData` (`588/588 PASS`)

Extends `tls13_core_p25ad_gate.gs` (`568/568 PASS`, `43647bb3`) with `tls13_core_p25ae_gate.gs` (`588/588 PASS`, `magic=0x54313360` `"T13`"`):

- **Checks 569–575 (`g30a` — `record_size_limit`, RFC 8449)**: enforces range `[64, 16385]` (else alert `47`), fragment cap `frag_len <= limit` (else `record_overflow` alert `22`), accepts `0 B` fragments, and fails closed on negative `frag_len`.
- **Checks 576–582 (`g30b` — `post_handshake_auth`, RFC 8446 §4.2.6/§4.6.2)**: rejects unsolicited `CertificateRequest` when not offered or client-to-server direction with alert `10`, enforces `certificate_request_context` length `1..255` and echo hash match (else alert `47`).
- **Checks 583–588 (`g30c` — `EndOfEarlyData`, RFC 8446 §4.5)**: requires `EndOfEarlyData` before client `Finished` when `0-RTT` accepted, rejects unsolicited/duplicate/server-to-client `EndOfEarlyData` with alert `10`, and fails closed on invalid flags.

### Build & Verification

- **CAS ELF64** (untracked, zero `.elf` committed): `486,730` B, SHA-256 `479518796f01d599ed1228e557a8ca2ed622a207cbd4985def19e34402e90fdc`, `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- **Runtime** (`env -i PATH=""`, 8B LE stdin `<ii (10240, 0)` + 40,960 zero bytes): `RUN0=0.548s`, `RUN1=0.509s`, 2-run stdout SHA-256 parity `5cdb67288373f614270337f283ab031b11a96565d6cb288128d6f67af57a2ecb`.
- **Region Result ABI (`s[7936..8558]`)**: `ok=1`, `passed=588/588`, `last_fail=0`, `g1..g30=1`, `magic=0x54313360` (`"T13`"`).

## Phase 2.5af — `key_share` Dup/Order, `downgrade_sentinel` & `compress_certificate` (`608/608 PASS`)

Extends `tls13_core_p25ae_gate.gs` (`588/588 PASS`, `96a27916`) with `tls13_core_p25af_gate.gs` (`608/608 PASS`, `magic=0x54313361` `"T13a"`):

- **Checks 589–595 (`g31a` — `key_share` Duplicate/Order & Membership, RFC 8446 §4.2.8)**: rejects duplicate named groups, groups absent from `supported_groups`, zero/negative key-exchange payload lengths, and unknown group IDs with alert `47`.
- **Checks 596–601 (`g31b` — `downgrade_sentinel`, RFC 8446 §4.1.3)**: rejects TLS 1.2 (`44 4F 57 4E 47 52 44 01`) and TLS 1.1 (`...00`) downgrade sentinels in `ServerHello.random` with `illegal_parameter` alert `47`.
- **Checks 602–608 (`g31c` — `compress_certificate`, RFC 8879)**: allows negotiated `zlib`/`brotli`/`zstd` (`1..3`), rejects unoffered algorithms, empty/oversized (`> 2^20`) lengths, and decompression ratios `> 20x` with `bad_certificate` alert `42`.

### Build & Verification

- **CAS ELF64** (untracked, zero `.elf` committed): `491,594` B, SHA-256 `e88a9b699622b8bc8460143e449790e8ce0ed2e5dab7d4c9786a486965cf377f`, `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- **Runtime** (`env -i PATH=""`, 8B LE stdin `<ii (10240, 0)` + 40,960 zero bytes): `RUN0=0.439s`, `RUN1=0.451s`, 2-run stdout SHA-256 parity `745d7df3546f7ac83d3db30dab64dfaee89616766a35374e15faa8912d4ab72f`.
- **Region Result ABI (`s[7936..8579]`)**: `ok=1`, `passed=608/608`, `last_fail=0`, `g1..g31=1`, `magic=0x54313361` (`"T13a"`).

## Phase 2.5ag — `cert_status` OCSP Age, `transcript_hash` Binding & `max_fragment_length` (`628/628 PASS`)

Extends `tls13_core_p25af_gate.gs` (`608/608 PASS`, `0653d309`) with `tls13_core_p25ag_gate.gs` (`628/628 PASS`, `magic=0x54313362` `"T13b"`):

- **Checks 609–615 (`g32a` — `cert_status` OCSP Freshness, RFC 6960)**: enforces `thisUpdate <= now <= nextUpdate` and max age `<= 604800`, rejects revoked status with `certificate_revoked` (`44`), and rejects unknown/stale/inverted windows with `bad_certificate_status_response` (`113`).
- **Checks 616–622 (`g32b` — `transcript_hash` Binding, RFC 8446 §4.4.1)**: accepts SHA-256 (`32 B`) and SHA-384 (`48 B`) transcripts, rejects altered handshake message order with alert `10`, and rejects mismatched lengths, zero hashes, or failed matches with `decrypt_error` (`51`).
- **Checks 623–628 (`g32c` — `max_fragment_length` vs `record_size_limit`, RFC 6066 / RFC 8449)**: enforces mutual exclusion between `max_fragment_length` (`1..4`) and `record_size_limit` (`64..16385`), rejecting conflicting simultaneous negotiation or invalid values with `illegal_parameter` (`47`).

### Build & Verification

- **CAS ELF64** (untracked, zero `.elf` committed): `496,314` B, SHA-256 `def73b6a446eabbbd76d7292b9c7cc9c9630fe8d5ee37424d99ffdef4ce6e5b0`, `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- **Runtime** (`env -i PATH=""`, 8B LE stdin `<ii (10240, 0)` + 40,960 zero bytes): `RUN0=0.591s`, `RUN1=0.464s`, 2-run stdout SHA-256 parity `5fddf948c9db2e94a82b1da8778521eb43cdeeabe6b0b4d0a339946f9afd9ea0`.
- **Region Result ABI (`s[7936..8600]`)**: `ok=1`, `passed=628/628`, `last_fail=0`, `g1..g32=1`, `magic=0x54313362` (`"T13b"`).

## Phase 2.5ah — `signature_algorithms_cert`, `ALPN` Selection & `NewSessionTicket` Replay Hardening (`648/648 PASS`)

Extends `tls13_core_p25ag_gate.gs` (`628/628 PASS`, `bdaf446e`) with `tls13_core_p25ah_gate.gs` (`648/648 PASS`, `magic=0x54313363` `"T13c"`):

- **Checks 629–635 (`g33a` — `signature_algorithms_cert`, RFC 8446 §4.2.3)**: accepts modern cert signature algorithms (`0x0403`, `0x0503`, `0x0603`, `0x0804..0x0808`, `0x0401`, `0x0501`, `0x0601`), rejects legacy MD5/SHA-1 (`0x0101`, `0x0201`, `0x0202`, `0x0203`) with `unsupported_certificate` (`43`), and rejects empty/odd/oversized (`> 64`), duplicate, zero, or unknown IDs with `illegal_parameter` (`47`).
- **Checks 636–642 (`g33b` — `ALPN` Protocol Selection, RFC 7301)**: enforces a single non-empty protocol strictly present in the client-offered list, rejecting unselected mismatch, zero-length/oversized names, or empty server selection with `no_application_protocol` (`120`), and rejecting multiple server entries or invalid client counts with `illegal_parameter` (`47`).
- **Checks 643–648 (`g33c` — `NewSessionTicket` Nonce & `max_ticket_age` Replay Hardening, RFC 8446 §4.6.1)**: validates mod-$2^{32}$ obfuscated ticket age within `lifetime * 1000`, rejecting `ticket_lifetime > 604800` or `<= 0`, duplicate ticket nonces, invalid `nonce_len` (`<= 0` or `> 255`), and negative/overflowing `obf_age`/`age_add` with `illegal_parameter` (`47`).

### Build & Verification

- **CAS ELF64** (untracked, zero `.elf` committed): `503,594` B, SHA-256 `4cea65aec728860f80775ef4ed484c87bb4ab58409f5dfe567619705f088e630`, `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.
- **Runtime** (`env -i PATH=""`, 8B LE stdin `<ii (10240, 0)` + 40,960 zero bytes): `RUN0=0.565s`, `RUN1=0.647s`, 2-run stdout SHA-256 parity `613961ce9cacfeae44fb6c4ef593beae77132761bbb8b6febb99e563a01e55ab`.
- **Region Result ABI (`s[7936..8621]`)**: `ok=1`, `passed=648/648`, `last_fail=0`, `g1..g33=1`, `magic=0x54313363` (`"T13c"`).
