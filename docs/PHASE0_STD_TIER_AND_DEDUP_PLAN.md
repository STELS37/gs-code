# Phase 0: `std/` Tiering & Semantic Deduplication Plan

Generated non-destructively (dry-run only; zero files deleted/moved, zero `.elf` committed).

## 1. Live Baseline Snapshot

- **Live `std/*.gs` modules**: `235`
- **`evolution/std-semantic-index.tsv` rows**: `1535` (file lines incl. header: `1536`)
- **Unique canonical hashes**: `1130`
- **Semantic duplicate entries (`dup_of != '-'`)**: `405` across `63` hash groups and `126` files
- **Header-validator `*_hdr.gs` modules**: `57`
- **`std_contract_gate.elf` live probe (`env -i PATH=""`)**: `INTERP=0 DYN_SEC=0 NEEDED=0 selftest_rc=0 frame0_rc=0`
  - Detail: `frame0_out=5354445f434f4e54524143545f47415445204f4b202866696c65732f756e697175652f696e64657820636f6e74726163742076616c6964290a gs_files=['std_contract_gate.gs']`

## 2. Target Architecture: Tier-0 Core (25 modules)

| # | Module | LOC | Fns | Dup Fns | `apps/` refs | `selfhost-pure-gs/` refs |
| ---: | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `std/sha256.gs` | 211 | 30 | 4 | 0 | 78 |
| 2 | `std/hmac.gs` | 62 | 10 | 2 | 0 | 25 |
| 3 | `std/base64.gs` | 174 | 17 | 0 | 0 | 21 |
| 4 | `std/chacha20.gs` | 170 | 29 | 3 | 0 | 19 |
| 5 | `std/poly1305.gs` | 183 | 9 | 3 | 0 | 19 |
| 6 | `std/hkdf.gs` | 69 | 7 | 1 | 0 | 18 |
| 7 | `std/json.gs` | 563 | 130 | 28 | 0 | 12 |
| 8 | `std/bits.gs` | 8 | 5 | 0 | 2 | 1 |
| 9 | `std/math.gs` | 7 | 5 | 0 | 2 | 1 |
| 10 | `std/utf8.gs` | 25 | 5 | 1 | 0 | 6 |
| 11 | `std/aes-gcm.gs` | 11 | 4 | 0 | 0 | 4 |
| 12 | `std/elf.gs` | 10 | 4 | 2 | 0 | 4 |
| 13 | `std/path.gs` | 16 | 5 | 0 | 0 | 3 |
| 14 | `std/regex.gs` | 120 | 40 | 6 | 0 | 2 |
| 15 | `std/fmt.gs` | 35 | 10 | 0 | 0 | 2 |
| 16 | `std/varint.gs` | 12 | 7 | 4 | 0 | 2 |
| 17 | `std/hex.gs` | 18 | 6 | 0 | 0 | 2 |
| 18 | `std/semver.gs` | 16 | 6 | 4 | 0 | 2 |
| 19 | `std/msgpack.gs` | 12 | 6 | 0 | 0 | 2 |
| 20 | `std/cbor.gs` | 11 | 5 | 0 | 0 | 2 |
| 21 | `std/time.gs` | 18 | 4 | 0 | 0 | 2 |
| 22 | `std/diff.gs` | 14 | 4 | 1 | 0 | 2 |
| 23 | `std/uuid.gs` | 11 | 4 | 1 | 0 | 2 |
| 24 | `std/fnv1a.gs` | 9 | 4 | 1 | 0 | 2 |
| 25 | `std/sha512.gs` | 9 | 4 | 3 | 0 | 2 |

## 3. Target Architecture: Tier-1 Protocols (30 modules)

| # | Module | LOC | Fns | Dup Fns | `apps/` refs | `selfhost-pure-gs/` refs |
| ---: | --- | ---: | ---: | ---: | ---: | ---: |
| 1 | `std/frame-abi.gs` | 147 | 33 | 6 | 0 | 12 |
| 2 | `std/url.gs` | 219 | 21 | 2 | 0 | 7 |
| 3 | `std/frame-envelope.gs` | 111 | 15 | 6 | 0 | 6 |
| 4 | `std/imap_tag_parse.gs` | 15 | 4 | 1 | 0 | 6 |
| 5 | `std/smtp_line_parse.gs` | 14 | 3 | 1 | 0 | 6 |
| 6 | `std/jwt_compact.gs` | 148 | 24 | 11 | 0 | 5 |
| 7 | `std/http2_frame.gs` | 18 | 5 | 0 | 0 | 5 |
| 8 | `std/http2_hpack_static.gs` | 18 | 5 | 0 | 0 | 5 |
| 9 | `std/dns_hdr_flags.gs` | 13 | 1 | 0 | 0 | 5 |
| 10 | `std/dns_rr_parse.gs` | 11 | 1 | 0 | 0 | 5 |
| 11 | `std/quoted_printable.gs` | 15 | 8 | 6 | 0 | 4 |
| 12 | `std/quic_varint_pkt.gs` | 26 | 6 | 1 | 0 | 4 |
| 13 | `std/grpc_length_prefix.gs` | 18 | 4 | 0 | 0 | 4 |
| 14 | `std/ntp_packet.gs` | 17 | 3 | 1 | 0 | 4 |
| 15 | `std/storage-ownership.gs` | 8 | 2 | 1 | 0 | 4 |
| 16 | `std/kv.gs` | 124 | 15 | 5 | 0 | 3 |
| 17 | `std/png-decode.gs` | 9 | 3 | 2 | 0 | 3 |
| 18 | `std/png.gs` | 9 | 3 | 1 | 0 | 3 |
| 19 | `std/ordered-page.gs` | 8 | 2 | 1 | 0 | 3 |
| 20 | `std/asn1_tlv_scan.gs` | 11 | 1 | 0 | 0 | 3 |
| 21 | `std/tls13.gs` | 103 | 38 | 5 | 0 | 2 |
| 22 | `std/frame_envelope_schema.gs` | 57 | 30 | 26 | 0 | 2 |
| 23 | `std/http1.gs` | 30 | 11 | 3 | 0 | 2 |
| 24 | `std/siphash24.gs` | 23 | 11 | 8 | 0 | 2 |
| 25 | `std/url_query.gs` | 21 | 10 | 7 | 0 | 2 |
| 26 | `std/service_descriptor.gs` | 39 | 9 | 4 | 0 | 2 |
| 27 | `std/websocket_frame.gs` | 26 | 9 | 5 | 0 | 2 |
| 28 | `std/dns_wire.gs` | 19 | 8 | 2 | 0 | 2 |
| 29 | `std/bindgen_http_json.gs` | 31 | 7 | 3 | 0 | 2 |
| 30 | `std/tls13_record_framing.gs` | 21 | 6 | 3 | 0 | 2 |

## 4. Tier-2 Consolidation Candidates (Non-Tier-0/1)

- **Header-validator modules (`*_hdr.gs`, candidates for declarative `std/schema` replacement in Phase 2)**: `57`
- **Other specialized/overflow modules**: `123`
- **Top 20 `*_hdr.gs` modules by consumer count**:

| Module | LOC | Fns | Dup Fns | `apps/` refs | `selfhost-pure-gs/` refs |
| --- | ---: | ---: | ---: | ---: | ---: |
| `std/tcp_hdr.gs` | 9 | 1 | 0 | 0 | 5 |
| `std/gzip_header.gs` | 20 | 4 | 1 | 0 | 4 |
| `std/mqtt_fixed_hdr.gs` | 18 | 3 | 0 | 0 | 4 |
| `std/zip_lfh_hdr.gs` | 13 | 3 | 1 | 0 | 4 |
| `std/tar_ustar_hdr.gs` | 13 | 2 | 1 | 0 | 4 |
| `std/wireguard_msg_hdr.gs` | 13 | 2 | 0 | 0 | 4 |
| `std/amqp_frame_hdr.gs` | 13 | 3 | 0 | 0 | 3 |
| `std/sctp_chunk_hdr.gs` | 13 | 3 | 1 | 0 | 3 |
| `std/tls_record_hdr.gs` | 12 | 3 | 2 | 0 | 3 |
| `std/gre_hdr.gs` | 16 | 2 | 0 | 0 | 3 |
| `std/geneve_hdr.gs` | 14 | 2 | 0 | 0 | 3 |
| `std/coap_hdr.gs` | 13 | 2 | 1 | 0 | 3 |
| `std/gtpv1_hdr.gs` | 13 | 2 | 0 | 0 | 3 |
| `std/igmp_hdr.gs` | 12 | 2 | 0 | 0 | 3 |
| `std/ospf_hdr.gs` | 12 | 2 | 1 | 0 | 3 |
| `std/rtcp_hdr.gs` | 12 | 2 | 0 | 0 | 3 |
| `std/rtp_hdr.gs` | 12 | 2 | 0 | 0 | 3 |
| `std/bgp_msg_hdr.gs` | 11 | 2 | 0 | 0 | 3 |
| `std/kafka_api_hdr.gs` | 11 | 2 | 0 | 0 | 3 |
| `std/vxlan_hdr.gs` | 9 | 1 | 0 | 0 | 3 |

## 5. Safe Deduplication Plan (`dup_of != '-'` -> `0`)

1. **Phase 0a (Zero-risk leaf dupes)**: Collapse duplicate functions in modules with `apps_refs == 0 && selfhost_refs == 0` by re-exporting from canonical `dup_of` target.
2. **Phase 0b (Referenced dupes)**: Rewrite imports/callers inside `selfhost-pure-gs/` and `apps/` to point to canonical Tier-0/Tier-1 owner; verify via `std_contract_gate.elf` + `gs test`.
3. **Phase 0c (Header-validator fold)**: Keep `*_hdr.gs` frozen under moratorium until Phase 2 `std/schema` replaces repetitive frame-bounds validators with declarative specs.
4. **DoD Gate**: `evolution/std-semantic-index.tsv` shows `0` rows with `dup_of != '-'`, `std/` holds ~25 Tier-0 Core + ~30 Tier-1 Protocol modules, zero `.elf` committed to Git.

## 6. Complete Semantic Duplicate Index (405 entries)

| # | Canonical SHA-16 | Module | Function | Canonical `dup_of` | File | `apps/` refs | `selfhost-pure-gs/` refs |
| ---: | --- | --- | --- | --- | --- | ---: | ---: |
| 1 | `835258416bfeeb49` | `std/base32` | `std_base32_err_bounds` | `adler32.gs:std_adler32_init` | `base32.gs` | 0 | 3 |
| 2 | `3bff1ff7aaa63194` | `std/base64-url` | `std_b64_max_in_bytes` | `base58.gs:b58_max_in` | `base64-url.gs` | 0 | 1 |
| 3 | `16c2d36bbd1b5097` | `std/base85` | `b85_max_in` | `base32_crockford.gs:b32c_max_in` | `base85.gs` | 0 | 2 |
| 4 | `fbfcf58497036027` | `std/binary` | `std_binary_tag_bytes` | `aes-gcm.gs:std_gcm_tag_bytes` | `binary.gs` | 0 | 32 |
| 5 | `ee649ea2ceb1883a` | `std/bindgen_c_ffi` | `bcffi_target_id` | `base32.gs:std_base32_err_char` | `bindgen_c_ffi.gs` | 0 | 2 |
| 6 | `835258416bfeeb49` | `std/bindgen_c_ffi` | `bcffi_abi_sysv64` | `adler32.gs:std_adler32_init` | `bindgen_c_ffi.gs` | 0 | 2 |
| 7 | `55803267140d1ad4` | `std/bindgen_c_ffi` | `bcffi_word_align` | `base32.gs:std_base32_err_padding` | `bindgen_c_ffi.gs` | 0 | 2 |
| 8 | `835258416bfeeb49` | `std/bindgen_http_json` | `bhttp_target_id` | `adler32.gs:std_adler32_init` | `bindgen_http_json.gs` | 0 | 2 |
| 9 | `b2a0c7fb95c5cd13` | `std/bindgen_http_json` | `bhttp_max_body_bytes` | `binary.gs:std_binary_block_bytes` | `bindgen_http_json.gs` | 0 | 2 |
| 10 | `835258416bfeeb49` | `std/bindgen_http_json` | `bhttp_content_type_code` | `adler32.gs:std_adler32_init` | `bindgen_http_json.gs` | 0 | 2 |
| 11 | `55803267140d1ad4` | `std/bindgen_unix_sock` | `busock_frame_prefix_bytes` | `base32.gs:std_base32_err_padding` | `bindgen_unix_sock.gs` | 0 | 2 |
| 12 | `16c2d36bbd1b5097` | `std/bindgen_unix_sock` | `busock_max_frame_bytes` | `base32_crockford.gs:b32c_max_in` | `bindgen_unix_sock.gs` | 0 | 2 |
| 13 | `55803267140d1ad4` | `std/bindgen_wasm` | `bwasm_target_id` | `base32.gs:std_base32_err_padding` | `bindgen_wasm.gs` | 0 | 2 |
| 14 | `b2a0c7fb95c5cd13` | `std/bindgen_wasm` | `bwasm_page_bytes` | `binary.gs:std_binary_block_bytes` | `bindgen_wasm.gs` | 0 | 2 |
| 15 | `205516158a1e9b24` | `std/bindgen_wasm` | `bwasm_resp_offset` | `base32.gs:std_base32_err_ok` | `bindgen_wasm.gs` | 0 | 2 |
| 16 | `d42d57cef92200fe` | `std/blake2b` | `blake2b_key_max` | `blake2b.gs:blake2b_digest_bytes` | `blake2b.gs` | 0 | 2 |
| 17 | `d42d57cef92200fe` | `std/blake2s` | `blake2s_block_bytes` | `blake2b.gs:blake2b_digest_bytes` | `blake2s.gs` | 0 | 2 |
| 18 | `f8195f090b459a65` | `std/blake2s` | `blake2s_key_max` | `blake2s.gs:blake2s_digest_bytes` | `blake2s.gs` | 0 | 2 |
| 19 | `9130a71ce5b52628` | `std/blake2s` | `blake2s_max_msg` | `blake2b.gs:blake2b_max_msg` | `blake2s.gs` | 0 | 2 |
| 20 | `f8195f090b459a65` | `std/chacha20` | `std_chacha20_key_len` | `blake2s.gs:blake2s_digest_bytes` | `chacha20.gs` | 0 | 19 |
| 21 | `b2ac4e2c6a7d3330` | `std/chacha20` | `std_chacha20_nonce_len` | `blake2b.gs:blake2b_rounds` | `chacha20.gs` | 0 | 19 |
| 22 | `d42d57cef92200fe` | `std/chacha20` | `std_chacha20_block_len` | `blake2b.gs:blake2b_digest_bytes` | `chacha20.gs` | 0 | 19 |
| 23 | `f8195f090b459a65` | `std/chacha20_poly1305` | `std_aead_key_len` | `blake2s.gs:blake2s_digest_bytes` | `chacha20_poly1305.gs` | 0 | 2 |
| 24 | `b2ac4e2c6a7d3330` | `std/chacha20_poly1305` | `std_aead_nonce_len` | `blake2b.gs:blake2b_rounds` | `chacha20_poly1305.gs` | 0 | 2 |
| 25 | `fbfcf58497036027` | `std/chacha20_poly1305` | `std_aead_tag_len` | `aes-gcm.gs:std_gcm_tag_bytes` | `chacha20_poly1305.gs` | 0 | 2 |
| 26 | `c2564c2eb21a1116` | `std/cli` | `std_cli_max_argc` | `blake2b.gs:blake2b_block_bytes` | `cli.gs` | 0 | 2 |
| 27 | `16c2d36bbd1b5097` | `std/cli` | `std_cli_max_arg_len` | `base32_crockford.gs:b32c_max_in` | `cli.gs` | 0 | 2 |
| 28 | `205516158a1e9b24` | `std/cli` | `std_cli_ok` | `base32.gs:std_base32_err_ok` | `cli.gs` | 0 | 2 |
| 29 | `835258416bfeeb49` | `std/cli` | `std_cli_err_unknown` | `adler32.gs:std_adler32_init` | `cli.gs` | 0 | 2 |
| 30 | `55803267140d1ad4` | `std/coap_hdr` | `coap_hdr_min_len` | `base32.gs:std_base32_err_padding` | `coap_hdr.gs` | 0 | 3 |
| 31 | `835258416bfeeb49` | `std/compression` | `std_compression_status_ok` | `adler32.gs:std_adler32_init` | `compression.gs` | 0 | 2 |
| 32 | `ee649ea2ceb1883a` | `std/compression` | `std_compression_status_oom` | `base32.gs:std_base32_err_char` | `compression.gs` | 0 | 2 |
| 33 | `17a8cfbc1c47f8ad` | `std/crc32_ieee` | `crc32_ieee_init` | `crc32c.gs:std_crc32c_init` | `crc32_ieee.gs` | 0 | 5 |
| 34 | `17a8cfbc1c47f8ad` | `std/crc32_ieee` | `crc32_ieee_xorout` | `crc32c.gs:std_crc32c_init` | `crc32_ieee.gs` | 0 | 5 |
| 35 | `035b3283b45322c7` | `std/crc32_ieee` | `crc32_ieee_max_len` | `crc16_ccitt.gs:crc16_max_len` | `crc32_ieee.gs` | 0 | 5 |
| 36 | `205516158a1e9b24` | `std/crc32_ieee` | `crc32_ok` | `base32.gs:std_base32_err_ok` | `crc32_ieee.gs` | 0 | 5 |
| 37 | `d42d57cef92200fe` | `std/crc64` | `std_crc64_width_bits` | `blake2b.gs:blake2b_digest_bytes` | `crc64.gs` | 0 | 2 |
| 38 | `46425979fc092aeb` | `std/crc8` | `crc8_poly` | `amqp_frame_hdr.gs:amqp_hdr_len` | `crc8.gs` | 0 | 2 |
| 39 | `205516158a1e9b24` | `std/crc8` | `crc8_init` | `base32.gs:std_base32_err_ok` | `crc8.gs` | 0 | 2 |
| 40 | `ecadb645114cda18` | `std/crc8` | `crc8_kat_1_9` | `cbor.gs:std_cbor_false` | `crc8.gs` | 0 | 2 |
| 41 | `035b3283b45322c7` | `std/crc8` | `crc8_max_len` | `crc16_ccitt.gs:crc16_max_len` | `crc8.gs` | 0 | 2 |
| 42 | `205516158a1e9b24` | `std/csv` | `std_csv_err_ok` | `base32.gs:std_base32_err_ok` | `csv.gs` | 0 | 2 |
| 43 | `835258416bfeeb49` | `std/csv` | `std_csv_err_unclosed_quote` | `adler32.gs:std_adler32_init` | `csv.gs` | 0 | 2 |
| 44 | `ee649ea2ceb1883a` | `std/csv` | `std_csv_err_overflow` | `base32.gs:std_base32_err_char` | `csv.gs` | 0 | 2 |
| 45 | `6ace951b086c55bb` | `std/datetime` | `std_dt_seconds_per_min` | `aes-gcm.gs:std_gcm_key_schedule_words` | `datetime.gs` | 0 | 1 |
| 46 | `e90daca77d9dde84` | `std/diff` | `std_diff_max_lines` | `bindgen_wasm.gs:bwasm_hdr_offset` | `diff.gs` | 0 | 2 |
| 47 | `ee649ea2ceb1883a` | `std/dns` | `std_dns_status_capacity` | `base32.gs:std_base32_err_char` | `dns.gs` | 0 | 1 |
| 48 | `b2ac4e2c6a7d3330` | `std/dns_wire` | `dns_header_bytes` | `blake2b.gs:blake2b_rounds` | `dns_wire.gs` | 0 | 2 |
| 49 | `fbfcf58497036027` | `std/dns_wire` | `dns_max_jumps` | `aes-gcm.gs:std_gcm_tag_bytes` | `dns_wire.gs` | 0 | 2 |
| 50 | `16c2d36bbd1b5097` | `std/dotenv_strict` | `dotenv_max_line` | `base32_crockford.gs:b32c_max_in` | `dotenv_strict.gs` | 0 | 2 |
| 51 | `c2564c2eb21a1116` | `std/durable-queue` | `std_dq_max_slots` | `blake2b.gs:blake2b_block_bytes` | `durable-queue.gs` | 0 | 1 |
| 52 | `b2ac4e2c6a7d3330` | `std/durable-queue` | `std_dq_slot_words` | `blake2b.gs:blake2b_rounds` | `durable-queue.gs` | 0 | 1 |
| 53 | `fbfcf58497036027` | `std/ed25519_sig_layout` | `ed25519_max_top_byte` | `aes-gcm.gs:std_gcm_tag_bytes` | `ed25519_sig_layout.gs` | 0 | 2 |
| 54 | `d42d57cef92200fe` | `std/elf` | `std_elf64_ehdr_bytes` | `blake2b.gs:blake2b_digest_bytes` | `elf.gs` | 0 | 4 |
| 55 | `061633d52aa35161` | `std/elf` | `std_elf64_header_total_bytes` | `binary.gs:std_binary_header_bytes` | `elf.gs` | 0 | 4 |
| 56 | `16c2d36bbd1b5097` | `std/elf-stream` | `std_elf_stream_chunk_bytes` | `base32_crockford.gs:b32c_max_in` | `elf-stream.gs` | 0 | 2 |
| 57 | `e90daca77d9dde84` | `std/elf-stream` | `std_elf_stream_max_conn` | `bindgen_wasm.gs:bwasm_hdr_offset` | `elf-stream.gs` | 0 | 2 |
| 58 | `2e16325b6dd7de1e` | `std/eth_hdr` | `eth_hdr_len` | `elf-websocket.gs:std_elf_ws_header_bytes` | `eth_hdr.gs` | 0 | 2 |
| 59 | `2eba93986b93d891` | `std/fletcher32` | `fletcher32_mod` | `crc16_ccitt.gs:crc16_ccitt_init` | `fletcher32.gs` | 0 | 2 |
| 60 | `035b3283b45322c7` | `std/fletcher32` | `fletcher32_max_len` | `crc16_ccitt.gs:crc16_max_len` | `fletcher32.gs` | 0 | 2 |
| 61 | `035b3283b45322c7` | `std/fnv1a` | `fnv1a_max_len` | `crc16_ccitt.gs:crc16_max_len` | `fnv1a.gs` | 0 | 2 |
| 62 | `835258416bfeeb49` | `std/frame-abi` | `fabi_version` | `adler32.gs:std_adler32_init` | `frame-abi.gs` | 0 | 12 |
| 63 | `55803267140d1ad4` | `std/frame-abi` | `fabi_hdr_words` | `base32.gs:std_base32_err_padding` | `frame-abi.gs` | 0 | 12 |
| 64 | `205516158a1e9b24` | `std/frame-abi` | `fabi_ok` | `base32.gs:std_base32_err_ok` | `frame-abi.gs` | 0 | 12 |
| 65 | `835258416bfeeb49` | `std/frame-abi` | `fabi_err_bad_magic` | `adler32.gs:std_adler32_init` | `frame-abi.gs` | 0 | 12 |
| 66 | `9b6d4defad30c1a9` | `std/frame-abi` | `fabi_err_bad_version` | `base32.gs:std_base32_err_len` | `frame-abi.gs` | 0 | 12 |
| 67 | `ee649ea2ceb1883a` | `std/frame-abi` | `fabi_err_len_bounds` | `base32.gs:std_base32_err_char` | `frame-abi.gs` | 0 | 12 |
| 68 | `835258416bfeeb49` | `std/frame-envelope` | `fenv_version` | `adler32.gs:std_adler32_init` | `frame-envelope.gs` | 0 | 6 |
| 69 | `205516158a1e9b24` | `std/frame-envelope` | `fenv_ok` | `base32.gs:std_base32_err_ok` | `frame-envelope.gs` | 0 | 6 |
| 70 | `9b6d4defad30c1a9` | `std/frame-envelope` | `fenv_err_version` | `base32.gs:std_base32_err_len` | `frame-envelope.gs` | 0 | 6 |
| 71 | `ee649ea2ceb1883a` | `std/frame-envelope` | `fenv_err_bounds` | `base32.gs:std_base32_err_char` | `frame-envelope.gs` | 0 | 6 |
| 72 | `0fb7ad366dca2cf6` | `std/frame-envelope` | `fenv_err_cap` | `base32.gs:std_base32_err_noncanonical` | `frame-envelope.gs` | 0 | 6 |
| 73 | `46425979fc092aeb` | `std/frame-envelope` | `fenv_err_auth_tag` | `amqp_frame_hdr.gs:amqp_hdr_len` | `frame-envelope.gs` | 0 | 6 |
| 74 | `55803267140d1ad4` | `std/frame_envelope_schema` | `fschema_region_count` | `base32.gs:std_base32_err_padding` | `frame_envelope_schema.gs` | 0 | 2 |
| 75 | `d42d57cef92200fe` | `std/frame_envelope_schema` | `fschema_resp_cap` | `blake2b.gs:blake2b_digest_bytes` | `frame_envelope_schema.gs` | 0 | 2 |
| 76 | `fbfcf58497036027` | `std/frame_envelope_schema` | `fschema_hdr_cap` | `aes-gcm.gs:std_gcm_tag_bytes` | `frame_envelope_schema.gs` | 0 | 2 |
| 77 | `d42d57cef92200fe` | `std/frame_envelope_schema` | `fschema_req_cap` | `blake2b.gs:blake2b_digest_bytes` | `frame_envelope_schema.gs` | 0 | 2 |
| 78 | `fbfcf58497036027` | `std/frame_envelope_schema` | `fschema_auth_cap` | `aes-gcm.gs:std_gcm_tag_bytes` | `frame_envelope_schema.gs` | 0 | 2 |
| 79 | `55803267140d1ad4` | `std/frame_envelope_schema` | `fschema_word_bytes` | `base32.gs:std_base32_err_padding` | `frame_envelope_schema.gs` | 0 | 2 |
| 80 | `205516158a1e9b24` | `std/frame_envelope_schema` | `fschema_hdr_magic_idx` | `base32.gs:std_base32_err_ok` | `frame_envelope_schema.gs` | 0 | 2 |
| 81 | `835258416bfeeb49` | `std/frame_envelope_schema` | `fschema_hdr_version_idx` | `adler32.gs:std_adler32_init` | `frame_envelope_schema.gs` | 0 | 2 |
| 82 | `9b6d4defad30c1a9` | `std/frame_envelope_schema` | `fschema_hdr_opcode_idx` | `base32.gs:std_base32_err_len` | `frame_envelope_schema.gs` | 0 | 2 |
| 83 | `ee649ea2ceb1883a` | `std/frame_envelope_schema` | `fschema_hdr_req_len_idx` | `base32.gs:std_base32_err_char` | `frame_envelope_schema.gs` | 0 | 2 |
| 84 | `55803267140d1ad4` | `std/frame_envelope_schema` | `fschema_hdr_auth_len_idx` | `base32.gs:std_base32_err_padding` | `frame_envelope_schema.gs` | 0 | 2 |
| 85 | `0fb7ad366dca2cf6` | `std/frame_envelope_schema` | `fschema_hdr_req_cap_idx` | `base32.gs:std_base32_err_noncanonical` | `frame_envelope_schema.gs` | 0 | 2 |
| 86 | `2900eb50ef4666fa` | `std/frame_envelope_schema` | `fschema_hdr_nonce_idx` | `base32.gs:std_base32_err_lowercase` | `frame_envelope_schema.gs` | 0 | 2 |
| 87 | `46425979fc092aeb` | `std/frame_envelope_schema` | `fschema_hdr_deadline_idx` | `amqp_frame_hdr.gs:amqp_hdr_len` | `frame_envelope_schema.gs` | 0 | 2 |
| 88 | `526f5cf34d18c9c8` | `std/frame_envelope_schema` | `fschema_hdr_min_words` | `bindgen_c_ffi.gs:bcffi_arg_count` | `frame_envelope_schema.gs` | 0 | 2 |
| 89 | `205516158a1e9b24` | `std/frame_envelope_schema` | `fschema_auth_principal_idx` | `base32.gs:std_base32_err_ok` | `frame_envelope_schema.gs` | 0 | 2 |
| 90 | `835258416bfeeb49` | `std/frame_envelope_schema` | `fschema_auth_role_idx` | `adler32.gs:std_adler32_init` | `frame_envelope_schema.gs` | 0 | 2 |
| 91 | `9b6d4defad30c1a9` | `std/frame_envelope_schema` | `fschema_auth_granted_cap_idx` | `base32.gs:std_base32_err_len` | `frame_envelope_schema.gs` | 0 | 2 |
| 92 | `ee649ea2ceb1883a` | `std/frame_envelope_schema` | `fschema_auth_now_epoch_idx` | `base32.gs:std_base32_err_char` | `frame_envelope_schema.gs` | 0 | 2 |
| 93 | `55803267140d1ad4` | `std/frame_envelope_schema` | `fschema_auth_token_tag_idx` | `base32.gs:std_base32_err_padding` | `frame_envelope_schema.gs` | 0 | 2 |
| 94 | `0fb7ad366dca2cf6` | `std/frame_envelope_schema` | `fschema_auth_min_words` | `base32.gs:std_base32_err_noncanonical` | `frame_envelope_schema.gs` | 0 | 2 |
| 95 | `835258416bfeeb49` | `std/frame_envelope_schema` | `fschema_cap_read` | `adler32.gs:std_adler32_init` | `frame_envelope_schema.gs` | 0 | 2 |
| 96 | `9b6d4defad30c1a9` | `std/frame_envelope_schema` | `fschema_cap_write` | `base32.gs:std_base32_err_len` | `frame_envelope_schema.gs` | 0 | 2 |
| 97 | `55803267140d1ad4` | `std/frame_envelope_schema` | `fschema_cap_exec` | `base32.gs:std_base32_err_padding` | `frame_envelope_schema.gs` | 0 | 2 |
| 98 | `526f5cf34d18c9c8` | `std/frame_envelope_schema` | `fschema_cap_admin` | `bindgen_c_ffi.gs:bcffi_arg_count` | `frame_envelope_schema.gs` | 0 | 2 |
| 99 | `fbfcf58497036027` | `std/frame_envelope_schema` | `fschema_cap_net` | `aes-gcm.gs:std_gcm_tag_bytes` | `frame_envelope_schema.gs` | 0 | 2 |
| 100 | `835258416bfeeb49` | `std/glob` | `std_glob_err_unclosed_class` | `adler32.gs:std_adler32_init` | `glob.gs` | 0 | 2 |
| 101 | `0fb7ad366dca2cf6` | `std/grpc_frame_hdr` | `grpc_hdr_len` | `base32.gs:std_base32_err_noncanonical` | `grpc_frame_hdr.gs` | 0 | 1 |
| 102 | `bd05bf7d27281219` | `std/gzip_hdr_parse` | `gzip_hdr_min_len` | `blake2s.gs:blake2s_rounds` | `gzip_hdr_parse.gs` | 0 | 1 |
| 103 | `3d5bd0cc30360469` | `std/gzip_header` | `gz_id1` | `frame_envelope_schema.gs:fschema_cap_all` | `gzip_header.gs` | 0 | 4 |
| 104 | `205516158a1e9b24` | `std/hdr_status` | `gs_hdr_ok` | `base32.gs:std_base32_err_ok` | `hdr_status.gs` | 0 | 2 |
| 105 | `5e95b29547d9b9a3` | `std/hdr_status` | `gs_hdr_err1` | `crc32_ieee.gs:crc32_err_len` | `hdr_status.gs` | 0 | 2 |
| 106 | `835258416bfeeb49` | `std/hdr_status` | `gs_c_1` | `adler32.gs:std_adler32_init` | `hdr_status.gs` | 0 | 2 |
| 107 | `9b6d4defad30c1a9` | `std/hdr_status` | `gs_c_2` | `base32.gs:std_base32_err_len` | `hdr_status.gs` | 0 | 2 |
| 108 | `ee649ea2ceb1883a` | `std/hdr_status` | `gs_c_3` | `base32.gs:std_base32_err_char` | `hdr_status.gs` | 0 | 2 |
| 109 | `55803267140d1ad4` | `std/hdr_status` | `gs_c_4` | `base32.gs:std_base32_err_padding` | `hdr_status.gs` | 0 | 2 |
| 110 | `0fb7ad366dca2cf6` | `std/hdr_status` | `gs_c_5` | `base32.gs:std_base32_err_noncanonical` | `hdr_status.gs` | 0 | 2 |
| 111 | `2900eb50ef4666fa` | `std/hdr_status` | `gs_c_6` | `base32.gs:std_base32_err_lowercase` | `hdr_status.gs` | 0 | 2 |
| 112 | `526f5cf34d18c9c8` | `std/hdr_status` | `gs_c_8` | `bindgen_c_ffi.gs:bcffi_arg_count` | `hdr_status.gs` | 0 | 2 |
| 113 | `bd05bf7d27281219` | `std/hdr_status` | `gs_c_10` | `blake2s.gs:blake2s_rounds` | `hdr_status.gs` | 0 | 2 |
| 114 | `b2ac4e2c6a7d3330` | `std/hdr_status` | `gs_c_12` | `blake2b.gs:blake2b_rounds` | `hdr_status.gs` | 0 | 2 |
| 115 | `fbfcf58497036027` | `std/hdr_status` | `gs_c_16` | `aes-gcm.gs:std_gcm_tag_bytes` | `hdr_status.gs` | 0 | 2 |
| 116 | `02d01c29f1586e52` | `std/hdr_status` | `gs_c_20` | `chacha20.gs:std_chacha20_rounds` | `hdr_status.gs` | 0 | 2 |
| 117 | `f8195f090b459a65` | `std/hdr_status` | `gs_c_32` | `blake2s.gs:blake2s_digest_bytes` | `hdr_status.gs` | 0 | 2 |
| 118 | `d42d57cef92200fe` | `std/hdr_status` | `gs_c_64` | `blake2b.gs:blake2b_digest_bytes` | `hdr_status.gs` | 0 | 2 |
| 119 | `c2564c2eb21a1116` | `std/hdr_status` | `gs_c_128` | `blake2b.gs:blake2b_block_bytes` | `hdr_status.gs` | 0 | 2 |
| 120 | `d14a261c5070a3a6` | `std/hdr_status` | `gs_c_2048` | `compression.gs:std_compression_workspace_words` | `hdr_status.gs` | 0 | 2 |
| 121 | `16c2d36bbd1b5097` | `std/hdr_status` | `gs_c_4096` | `base32_crockford.gs:b32c_max_in` | `hdr_status.gs` | 0 | 2 |
| 122 | `b2a0c7fb95c5cd13` | `std/hdr_status` | `gs_c_65536` | `binary.gs:std_binary_block_bytes` | `hdr_status.gs` | 0 | 2 |
| 123 | `f8195f090b459a65` | `std/hkdf` | `std_hkdf_sha256_hash_len` | `blake2s.gs:blake2s_digest_bytes` | `hkdf.gs` | 0 | 18 |
| 124 | `d42d57cef92200fe` | `std/hkdf_sha512` | `std_hkdf_sha512_hash_len` | `blake2b.gs:blake2b_digest_bytes` | `hkdf_sha512.gs` | 0 | 2 |
| 125 | `d42d57cef92200fe` | `std/hmac` | `std_hmac_sha256_block_size` | `blake2b.gs:blake2b_digest_bytes` | `hmac.gs` | 0 | 25 |
| 126 | `f8195f090b459a65` | `std/hmac` | `std_hmac_sha256_digest_size` | `blake2s.gs:blake2s_digest_bytes` | `hmac.gs` | 0 | 25 |
| 127 | `d42d57cef92200fe` | `std/hmac_sha1` | `std_hmac_sha1_block_size` | `blake2b.gs:blake2b_digest_bytes` | `hmac_sha1.gs` | 0 | 3 |
| 128 | `02d01c29f1586e52` | `std/hmac_sha1` | `std_hmac_sha1_digest_size` | `chacha20.gs:std_chacha20_rounds` | `hmac_sha1.gs` | 0 | 3 |
| 129 | `8d640f0d94813d50` | `std/hmac_sha1` | `std_hmac_sha1_ipad_byte` | `hmac.gs:std_hmac_ipad_byte` | `hmac_sha1.gs` | 0 | 3 |
| 130 | `af494daf90e8b6b7` | `std/hmac_sha1` | `std_hmac_sha1_opad_byte` | `hmac.gs:std_hmac_opad_byte` | `hmac_sha1.gs` | 0 | 3 |
| 131 | `c2564c2eb21a1116` | `std/hmac_sha512` | `std_hmac_sha512_block_len` | `blake2b.gs:blake2b_block_bytes` | `hmac_sha512.gs` | 0 | 2 |
| 132 | `d42d57cef92200fe` | `std/hmac_sha512` | `std_hmac_sha512_digest_len` | `blake2b.gs:blake2b_digest_bytes` | `hmac_sha512.gs` | 0 | 2 |
| 133 | `8d640f0d94813d50` | `std/hmac_sha512` | `std_hmac_sha512_ipad` | `hmac.gs:std_hmac_ipad_byte` | `hmac_sha512.gs` | 0 | 2 |
| 134 | `af494daf90e8b6b7` | `std/hmac_sha512` | `std_hmac_sha512_opad` | `hmac.gs:std_hmac_opad_byte` | `hmac_sha512.gs` | 0 | 2 |
| 135 | `835258416bfeeb49` | `std/http1` | `std_http1_version_minor` | `adler32.gs:std_adler32_init` | `http1.gs` | 0 | 2 |
| 136 | `16c2d36bbd1b5097` | `std/http1` | `std_http1_max_request_line` | `base32_crockford.gs:b32c_max_in` | `http1.gs` | 0 | 2 |
| 137 | `c2564c2eb21a1116` | `std/http1` | `std_http1_max_headers` | `blake2b.gs:blake2b_block_bytes` | `http1.gs` | 0 | 2 |
| 138 | `c2564c2eb21a1116` | `std/http-server` | `std_http_srv_backlog` | `blake2b.gs:blake2b_block_bytes` | `http-server.gs` | 0 | 1 |
| 139 | `b5b951479f2d1fb1` | `std/idl_emitter` | `idl_target_mask_all` | `hamming74.gs:hamming74_max_nibble` | `idl_emitter.gs` | 0 | 2 |
| 140 | `f628f71d53dc480c` | `std/ikev2_hdr` | `ikev2_hdr_len` | `arp_hdr.gs:arp_pkt_len` | `ikev2_hdr.gs` | 0 | 2 |
| 141 | `1fa8c96e5aaea4b0` | `std/imap_tag_parse` | `imap_max_literal` | `http1.gs:std_http1_max_chunk_size` | `imap_tag_parse.gs` | 0 | 6 |
| 142 | `205516158a1e9b24` | `std/ini` | `std_ini_err_ok` | `base32.gs:std_base32_err_ok` | `ini.gs` | 0 | 2 |
| 143 | `835258416bfeeb49` | `std/ini` | `std_ini_err_format` | `adler32.gs:std_adler32_init` | `ini.gs` | 0 | 2 |
| 144 | `9b6d4defad30c1a9` | `std/ini` | `std_ini_err_ctrl` | `base32.gs:std_base32_err_len` | `ini.gs` | 0 | 2 |
| 145 | `ee649ea2ceb1883a` | `std/ini` | `std_ini_err_unclosed_section` | `base32.gs:std_base32_err_char` | `ini.gs` | 0 | 2 |
| 146 | `fbfcf58497036027` | `std/json` | `std_json_header_words` | `aes-gcm.gs:std_gcm_tag_bytes` | `json.gs` | 0 | 12 |
| 147 | `bd05bf7d27281219` | `std/json` | `std_json_node_words` | `blake2s.gs:blake2s_rounds` | `json.gs` | 0 | 12 |
| 148 | `835258416bfeeb49` | `std/json` | `std_json_status_ok` | `adler32.gs:std_adler32_init` | `json.gs` | 0 | 12 |
| 149 | `9b6d4defad30c1a9` | `std/json` | `std_json_status_malformed` | `base32.gs:std_base32_err_len` | `json.gs` | 0 | 12 |
| 150 | `ee649ea2ceb1883a` | `std/json` | `std_json_status_oom` | `base32.gs:std_base32_err_char` | `json.gs` | 0 | 12 |
| 151 | `55803267140d1ad4` | `std/json` | `std_json_status_partial` | `base32.gs:std_base32_err_padding` | `json.gs` | 0 | 12 |
| 152 | `205516158a1e9b24` | `std/json` | `std_json_kind_none` | `base32.gs:std_base32_err_ok` | `json.gs` | 0 | 12 |
| 153 | `835258416bfeeb49` | `std/json` | `std_json_kind_object` | `adler32.gs:std_adler32_init` | `json.gs` | 0 | 12 |
| 154 | `9b6d4defad30c1a9` | `std/json` | `std_json_kind_array` | `base32.gs:std_base32_err_len` | `json.gs` | 0 | 12 |
| 155 | `ee649ea2ceb1883a` | `std/json` | `std_json_kind_string` | `base32.gs:std_base32_err_char` | `json.gs` | 0 | 12 |
| 156 | `55803267140d1ad4` | `std/json` | `std_json_kind_number` | `base32.gs:std_base32_err_padding` | `json.gs` | 0 | 12 |
| 157 | `0fb7ad366dca2cf6` | `std/json` | `std_json_kind_true` | `base32.gs:std_base32_err_noncanonical` | `json.gs` | 0 | 12 |
| 158 | `2900eb50ef4666fa` | `std/json` | `std_json_kind_false` | `base32.gs:std_base32_err_lowercase` | `json.gs` | 0 | 12 |
| 159 | `46425979fc092aeb` | `std/json` | `std_json_kind_null` | `amqp_frame_hdr.gs:amqp_hdr_len` | `json.gs` | 0 | 12 |
| 160 | `526f5cf34d18c9c8` | `std/json` | `std_json_kind_key` | `bindgen_c_ffi.gs:bcffi_arg_count` | `json.gs` | 0 | 12 |
| 161 | `205516158a1e9b24` | `std/json` | `std_json_err_none` | `base32.gs:std_base32_err_ok` | `json.gs` | 0 | 12 |
| 162 | `835258416bfeeb49` | `std/json` | `std_json_err_expected_value` | `adler32.gs:std_adler32_init` | `json.gs` | 0 | 12 |
| 163 | `9b6d4defad30c1a9` | `std/json` | `std_json_err_bad_string` | `base32.gs:std_base32_err_len` | `json.gs` | 0 | 12 |
| 164 | `ee649ea2ceb1883a` | `std/json` | `std_json_err_bad_escape` | `base32.gs:std_base32_err_char` | `json.gs` | 0 | 12 |
| 165 | `55803267140d1ad4` | `std/json` | `std_json_err_bad_number` | `base32.gs:std_base32_err_padding` | `json.gs` | 0 | 12 |
| 166 | `0fb7ad366dca2cf6` | `std/json` | `std_json_err_bad_literal` | `base32.gs:std_base32_err_noncanonical` | `json.gs` | 0 | 12 |
| 167 | `2900eb50ef4666fa` | `std/json` | `std_json_err_expected_colon` | `base32.gs:std_base32_err_lowercase` | `json.gs` | 0 | 12 |
| 168 | `46425979fc092aeb` | `std/json` | `std_json_err_expected_delim` | `amqp_frame_hdr.gs:amqp_hdr_len` | `json.gs` | 0 | 12 |
| 169 | `526f5cf34d18c9c8` | `std/json` | `std_json_err_trailing` | `bindgen_c_ffi.gs:bcffi_arg_count` | `json.gs` | 0 | 12 |
| 170 | `d71ea4468ccc3b74` | `std/json` | `std_json_err_eof` | `http2_frame.gs:h2f_header_len` | `json.gs` | 0 | 12 |
| 171 | `bd05bf7d27281219` | `std/json` | `std_json_err_oom` | `blake2s.gs:blake2s_rounds` | `json.gs` | 0 | 12 |
| 172 | `d42d57cef92200fe` | `std/json` | `std_json_max_depth` | `blake2b.gs:blake2b_digest_bytes` | `json.gs` | 0 | 12 |
| 173 | `0a790cc909044c3f` | `std/json` | `std_json_cser_len` | `json.gs:std_json_ser_len` | `json.gs` | 0 | 12 |
| 174 | `4bac71c790ed8431` | `std/json-integer` | `std_jint_max_digits` | `bgp_msg_hdr.gs:bgp_hdr_len` | `json-integer.gs` | 0 | 2 |
| 175 | `835258416bfeeb49` | `std/json-integer` | `std_jint_status_ok` | `adler32.gs:std_adler32_init` | `json-integer.gs` | 0 | 2 |
| 176 | `9b6d4defad30c1a9` | `std/json-integer` | `std_jint_status_overflow` | `base32.gs:std_base32_err_len` | `json-integer.gs` | 0 | 2 |
| 177 | `e90daca77d9dde84` | `std/json_patch` | `jpatch_max_ops` | `bindgen_wasm.gs:bwasm_hdr_offset` | `json_patch.gs` | 0 | 2 |
| 178 | `d42d57cef92200fe` | `std/json_pointer` | `std_json_pointer_max_tokens` | `blake2b.gs:blake2b_digest_bytes` | `json_pointer.gs` | 0 | 2 |
| 179 | `f8195f090b459a65` | `std/json-query` | `std_jquery_max_depth` | `blake2s.gs:blake2s_digest_bytes` | `json-query.gs` | 0 | 2 |
| 180 | `835258416bfeeb49` | `std/json-query` | `std_jquery_status_found` | `adler32.gs:std_adler32_init` | `json-query.gs` | 0 | 2 |
| 181 | `205516158a1e9b24` | `std/json-query` | `std_jquery_status_missing` | `base32.gs:std_base32_err_ok` | `json-query.gs` | 0 | 2 |
| 182 | `efa5778c4f351c30` | `std/jwt_compact` | `jwt_max_token_len` | `elf-http.gs:std_elf_http_max_header_bytes` | `jwt_compact.gs` | 0 | 5 |
| 183 | `205516158a1e9b24` | `std/jwt_compact` | `jwt_alg_none` | `base32.gs:std_base32_err_ok` | `jwt_compact.gs` | 0 | 5 |
| 184 | `835258416bfeeb49` | `std/jwt_compact` | `jwt_alg_hs256` | `adler32.gs:std_adler32_init` | `jwt_compact.gs` | 0 | 5 |
| 185 | `9b6d4defad30c1a9` | `std/jwt_compact` | `jwt_alg_eddsa` | `base32.gs:std_base32_err_len` | `jwt_compact.gs` | 0 | 5 |
| 186 | `ee649ea2ceb1883a` | `std/jwt_compact` | `jwt_alg_es256` | `base32.gs:std_base32_err_char` | `jwt_compact.gs` | 0 | 5 |
| 187 | `205516158a1e9b24` | `std/jwt_compact` | `jwt_ok` | `base32.gs:std_base32_err_ok` | `jwt_compact.gs` | 0 | 5 |
| 188 | `5e95b29547d9b9a3` | `std/jwt_compact` | `jwt_err_dots` | `crc32_ieee.gs:crc32_err_len` | `jwt_compact.gs` | 0 | 5 |
| 189 | `5905e97151b4992d` | `std/jwt_compact` | `jwt_err_empty` | `hdr_status.gs:gs_hdr_err2` | `jwt_compact.gs` | 0 | 5 |
| 190 | `d11adbb8df05dcbb` | `std/jwt_compact` | `jwt_err_len` | `hdr_status.gs:gs_hdr_err3` | `jwt_compact.gs` | 0 | 5 |
| 191 | `dea127559c0e638e` | `std/jwt_compact` | `jwt_err_alg` | `hdr_status.gs:gs_hdr_err4` | `jwt_compact.gs` | 0 | 5 |
| 192 | `6ced0fa607de2146` | `std/jwt_compact` | `jwt_err_exp` | `hdr_status.gs:gs_hdr_err5` | `jwt_compact.gs` | 0 | 5 |
| 193 | `205516158a1e9b24` | `std/kv` | `std_kv_err_ok` | `base32.gs:std_base32_err_ok` | `kv.gs` | 0 | 3 |
| 194 | `835258416bfeeb49` | `std/kv` | `std_kv_err_format` | `adler32.gs:std_adler32_init` | `kv.gs` | 0 | 3 |
| 195 | `9b6d4defad30c1a9` | `std/kv` | `std_kv_err_ctrl` | `base32.gs:std_base32_err_len` | `kv.gs` | 0 | 3 |
| 196 | `ee649ea2ceb1883a` | `std/kv` | `std_kv_err_unclosed_quote` | `base32.gs:std_base32_err_char` | `kv.gs` | 0 | 3 |
| 197 | `55803267140d1ad4` | `std/kv` | `std_kv_err_dup_key` | `base32.gs:std_base32_err_padding` | `kv.gs` | 0 | 3 |
| 198 | `9b6d4defad30c1a9` | `std/luhn` | `luhn_min_len` | `base32.gs:std_base32_err_len` | `luhn.gs` | 0 | 2 |
| 199 | `d42d57cef92200fe` | `std/luhn` | `luhn_max_len` | `blake2b.gs:blake2b_digest_bytes` | `luhn.gs` | 0 | 2 |
| 200 | `55803267140d1ad4` | `std/lz4` | `std_lz4_min_match` | `base32.gs:std_base32_err_padding` | `lz4.gs` | 0 | 2 |
| 201 | `2eba93986b93d891` | `std/lz4` | `std_lz4_max_offset` | `crc16_ccitt.gs:crc16_ccitt_init` | `lz4.gs` | 0 | 2 |
| 202 | `035b3283b45322c7` | `std/murmur3` | `murmur3_max_len` | `crc16_ccitt.gs:crc16_max_len` | `murmur3.gs` | 0 | 2 |
| 203 | `b2a0c7fb95c5cd13` | `std/netstring` | `std_netstring_max_payload` | `binary.gs:std_binary_block_bytes` | `netstring.gs` | 0 | 2 |
| 204 | `c5b58d3805f96e10` | `std/ntp_packet` | `ntp_min_len` | `dns.gs:std_dns_header_words` | `ntp_packet.gs` | 0 | 4 |
| 205 | `835258416bfeeb49` | `std/ordered-page` | `std_ordered_page_default_stride` | `adler32.gs:std_adler32_init` | `ordered-page.gs` | 0 | 3 |
| 206 | `ee649ea2ceb1883a` | `std/os-fs` | `std_sys_close` | `base32.gs:std_base32_err_char` | `os-fs.gs` | 0 | 4 |
| 207 | `0fb7ad366dca2cf6` | `std/os-fs` | `std_sys_fstat` | `base32.gs:std_base32_err_noncanonical` | `os-fs.gs` | 0 | 4 |
| 208 | `2900eb50ef4666fa` | `std/os-fs` | `std_sys_lstat` | `base32.gs:std_base32_err_lowercase` | `os-fs.gs` | 0 | 4 |
| 209 | `fbfcf58497036027` | `std/os-fs` | `std_sys_ioctl` | `aes-gcm.gs:std_gcm_tag_bytes` | `os-fs.gs` | 0 | 4 |
| 210 | `fbfcf58497036027` | `std/os-fs` | `std_fs_immutable_fl` | `aes-gcm.gs:std_gcm_tag_bytes` | `os-fs.gs` | 0 | 4 |
| 211 | `f8195f090b459a65` | `std/os-fs` | `std_fs_append_fl` | `blake2s.gs:blake2s_digest_bytes` | `os-fs.gs` | 0 | 4 |
| 212 | `835258416bfeeb49` | `std/os-fs` | `std_flock_sh` | `adler32.gs:std_adler32_init` | `os-fs.gs` | 0 | 4 |
| 213 | `9b6d4defad30c1a9` | `std/os-fs` | `std_flock_ex` | `base32.gs:std_base32_err_len` | `os-fs.gs` | 0 | 4 |
| 214 | `55803267140d1ad4` | `std/os-fs` | `std_flock_nb` | `base32.gs:std_base32_err_padding` | `os-fs.gs` | 0 | 4 |
| 215 | `526f5cf34d18c9c8` | `std/os-fs` | `std_flock_un` | `bindgen_c_ffi.gs:bcffi_arg_count` | `os-fs.gs` | 0 | 4 |
| 216 | `a9fc9f36ace9b207` | `std/os-fs` | `std_s_ifdir` | `http2_frame.gs:h2f_default_max_len` | `os-fs.gs` | 0 | 4 |
| 217 | `e4c54b765817ed01` | `std/os-fs` | `std_s_ifreg` | `http1.gs:std_http1_max_header_bytes` | `os-fs.gs` | 0 | 4 |
| 218 | `55803267140d1ad4` | `std/os-fs` | `std_dt_dir` | `base32.gs:std_base32_err_padding` | `os-fs.gs` | 0 | 4 |
| 219 | `526f5cf34d18c9c8` | `std/os-fs` | `std_dt_reg` | `bindgen_c_ffi.gs:bcffi_arg_count` | `os-fs.gs` | 0 | 4 |
| 220 | `bd05bf7d27281219` | `std/os-fs` | `std_dt_lnk` | `blake2s.gs:blake2s_rounds` | `os-fs.gs` | 0 | 4 |
| 221 | `d42d57cef92200fe` | `std/os-fs` | `std_o_creat` | `blake2b.gs:blake2b_digest_bytes` | `os-fs.gs` | 0 | 4 |
| 222 | `3bff1ff7aaa63194` | `std/os-fs` | `std_o_append` | `base58.gs:b58_max_in` | `os-fs.gs` | 0 | 4 |
| 223 | `d8c116c6caf2206c` | `std/os-fs` | `std_o_nofollow` | `bindgen_unix_sock.gs:busock_o_nofollow` | `os-fs.gs` | 0 | 4 |
| 224 | `d3df86120e044b0c` | `std/ospf_hdr` | `ospf_hdr_len` | `keccak.gs:std_keccak_rounds` | `ospf_hdr.gs` | 0 | 3 |
| 225 | `f8195f090b459a65` | `std/pbkdf2` | `std_pbkdf2_sha256_hash_len` | `blake2s.gs:blake2s_digest_bytes` | `pbkdf2.gs` | 0 | 9 |
| 226 | `d42d57cef92200fe` | `std/pem` | `std_pem_max_label_len` | `blake2b.gs:blake2b_digest_bytes` | `pem.gs` | 0 | 2 |
| 227 | `b2a0c7fb95c5cd13` | `std/pem` | `std_pem_max_body_bytes` | `binary.gs:std_binary_block_bytes` | `pem.gs` | 0 | 2 |
| 228 | `835258416bfeeb49` | `std/png-decode` | `std_png_dec_status_ok` | `adler32.gs:std_adler32_init` | `png-decode.gs` | 0 | 3 |
| 229 | `9b6d4defad30c1a9` | `std/png-decode` | `std_png_dec_status_bad_sig` | `base32.gs:std_base32_err_len` | `png-decode.gs` | 0 | 3 |
| 230 | `526f5cf34d18c9c8` | `std/png` | `std_png_sig_bytes` | `bindgen_c_ffi.gs:bcffi_arg_count` | `png.gs` | 0 | 3 |
| 231 | `f8195f090b459a65` | `std/poly1305` | `std_poly1305_key_len` | `blake2s.gs:blake2s_digest_bytes` | `poly1305.gs` | 0 | 19 |
| 232 | `fbfcf58497036027` | `std/poly1305` | `std_poly1305_tag_len` | `aes-gcm.gs:std_gcm_tag_bytes` | `poly1305.gs` | 0 | 19 |
| 233 | `fbfcf58497036027` | `std/poly1305` | `std_poly1305_block_len` | `aes-gcm.gs:std_gcm_tag_bytes` | `poly1305.gs` | 0 | 19 |
| 234 | `9b6d4defad30c1a9` | `std/postgres` | `std_pg_status_malformed` | `base32.gs:std_base32_err_len` | `postgres.gs` | 0 | 1 |
| 235 | `29b3755dd5e360c0` | `std/proc` | `std_sys_wait4` | `http2_hpack_static.gs:hpack_static_count` | `proc.gs` | 0 | 4 |
| 236 | `d71ea4468ccc3b74` | `std/proc` | `std_sigkill` | `http2_frame.gs:h2f_header_len` | `proc.gs` | 0 | 4 |
| 237 | `b5b951479f2d1fb1` | `std/proc` | `std_sigterm` | `hamming74.gs:hamming74_max_nibble` | `proc.gs` | 0 | 4 |
| 238 | `e90daca77d9dde84` | `std/proc` | `std_ef_proc` | `bindgen_wasm.gs:bwasm_hdr_offset` | `proc.gs` | 0 | 4 |
| 239 | `205516158a1e9b24` | `std/quic_varint_pkt` | `quic_ok` | `base32.gs:std_base32_err_ok` | `quic_varint_pkt.gs` | 0 | 4 |
| 240 | `205516158a1e9b24` | `std/quoted_printable` | `qp_ok` | `base32.gs:std_base32_err_ok` | `quoted_printable.gs` | 0 | 4 |
| 241 | `5e95b29547d9b9a3` | `std/quoted_printable` | `qp_err_hex` | `crc32_ieee.gs:crc32_err_len` | `quoted_printable.gs` | 0 | 4 |
| 242 | `5905e97151b4992d` | `std/quoted_printable` | `qp_err_trunc` | `hdr_status.gs:gs_hdr_err2` | `quoted_printable.gs` | 0 | 4 |
| 243 | `d11adbb8df05dcbb` | `std/quoted_printable` | `qp_err_ctrl` | `hdr_status.gs:gs_hdr_err3` | `quoted_printable.gs` | 0 | 4 |
| 244 | `dea127559c0e638e` | `std/quoted_printable` | `qp_err_bounds` | `hdr_status.gs:gs_hdr_err4` | `quoted_printable.gs` | 0 | 4 |
| 245 | `b2a0c7fb95c5cd13` | `std/quoted_printable` | `qp_max_len` | `binary.gs:std_binary_block_bytes` | `quoted_printable.gs` | 0 | 4 |
| 246 | `55803267140d1ad4` | `std/raster-image` | `std_raster_rgba_bytes` | `base32.gs:std_base32_err_padding` | `raster-image.gs` | 0 | 3 |
| 247 | `9130a71ce5b52628` | `std/redis_resp2` | `resp2_max_array` | `blake2b.gs:blake2b_max_msg` | `redis_resp2.gs` | 0 | 2 |
| 248 | `e90daca77d9dde84` | `std/regex` | `std_regex_max_states` | `bindgen_wasm.gs:bwasm_hdr_offset` | `regex.gs` | 0 | 2 |
| 249 | `035b3283b45322c7` | `std/regex` | `std_regex_max_step_budget` | `crc16_ccitt.gs:crc16_max_len` | `regex.gs` | 0 | 2 |
| 250 | `fbfcf58497036027` | `std/regex` | `std_regex_pike_max_slots` | `aes-gcm.gs:std_gcm_tag_bytes` | `regex.gs` | 0 | 2 |
| 251 | `e90daca77d9dde84` | `std/regex` | `std_regex_max_repeat` | `bindgen_wasm.gs:bwasm_hdr_offset` | `regex.gs` | 0 | 2 |
| 252 | `e90daca77d9dde84` | `std/regex` | `std_regex_op_split` | `bindgen_wasm.gs:bwasm_hdr_offset` | `regex.gs` | 0 | 2 |
| 253 | `88e1336433733135` | `std/regex` | `std_regex_op_match` | `os-fs.gs:std_sys_openat` | `regex.gs` | 0 | 2 |
| 254 | `d42d57cef92200fe` | `std/regex_nfa` | `rnfa_max_states` | `blake2b.gs:blake2b_digest_bytes` | `regex_nfa.gs` | 0 | 2 |
| 255 | `16c2d36bbd1b5097` | `std/regex_nfa` | `rnfa_max_text` | `base32_crockford.gs:b32c_max_in` | `regex_nfa.gs` | 0 | 2 |
| 256 | `205516158a1e9b24` | `std/regex_nfa` | `rnfa_ok` | `base32.gs:std_base32_err_ok` | `regex_nfa.gs` | 0 | 2 |
| 257 | `55803267140d1ad4` | `std/row-page` | `std_row_page_words` | `base32.gs:std_base32_err_padding` | `row-page.gs` | 0 | 4 |
| 258 | `835258416bfeeb49` | `std/schema` | `std_schema_fmt_ini` | `adler32.gs:std_adler32_init` | `schema.gs` | 0 | 0 |
| 259 | `9b6d4defad30c1a9` | `std/schema` | `std_schema_fmt_json` | `base32.gs:std_base32_err_len` | `schema.gs` | 0 | 0 |
| 260 | `ee649ea2ceb1883a` | `std/schema` | `std_schema_fmt_yaml` | `base32.gs:std_base32_err_char` | `schema.gs` | 0 | 0 |
| 261 | `55803267140d1ad4` | `std/schema` | `std_schema_fmt_toml` | `base32.gs:std_base32_err_padding` | `schema.gs` | 0 | 0 |
| 262 | `0fb7ad366dca2cf6` | `std/schema` | `std_schema_fmt_env` | `base32.gs:std_base32_err_noncanonical` | `schema.gs` | 0 | 0 |
| 263 | `835258416bfeeb49` | `std/scram` | `std_scram_phase_first` | `adler32.gs:std_adler32_init` | `scram.gs` | 0 | 1 |
| 264 | `9b6d4defad30c1a9` | `std/scram` | `std_scram_phase_proof` | `base32.gs:std_base32_err_len` | `scram.gs` | 0 | 1 |
| 265 | `ee649ea2ceb1883a` | `std/scram` | `std_scram_phase_authenticated` | `base32.gs:std_base32_err_char` | `scram.gs` | 0 | 1 |
| 266 | `b2ac4e2c6a7d3330` | `std/sctp_chunk_hdr` | `sctp_common_len` | `blake2b.gs:blake2b_rounds` | `sctp_chunk_hdr.gs` | 0 | 3 |
| 267 | `b2ac4e2c6a7d3330` | `std/sctp_common_hdr` | `sctp_hdr_len` | `blake2b.gs:blake2b_rounds` | `sctp_common_hdr.gs` | 0 | 2 |
| 268 | `205516158a1e9b24` | `std/semver` | `std_semver_err_ok` | `base32.gs:std_base32_err_ok` | `semver.gs` | 0 | 2 |
| 269 | `835258416bfeeb49` | `std/semver` | `std_semver_err_format` | `adler32.gs:std_adler32_init` | `semver.gs` | 0 | 2 |
| 270 | `9b6d4defad30c1a9` | `std/semver` | `std_semver_err_leading_zero` | `base32.gs:std_base32_err_len` | `semver.gs` | 0 | 2 |
| 271 | `ee649ea2ceb1883a` | `std/semver` | `std_semver_err_overflow` | `base32.gs:std_base32_err_char` | `semver.gs` | 0 | 2 |
| 272 | `835258416bfeeb49` | `std/service_descriptor` | `sdesc_version` | `adler32.gs:std_adler32_init` | `service_descriptor.gs` | 0 | 2 |
| 273 | `ed326e02f7a432a6` | `std/service_descriptor` | `sdesc_err_mask_all` | `dns_wire.gs:dns_max_name` | `service_descriptor.gs` | 0 | 2 |
| 274 | `205516158a1e9b24` | `std/service_descriptor` | `sdesc_ok` | `base32.gs:std_base32_err_ok` | `service_descriptor.gs` | 0 | 2 |
| 275 | `46425979fc092aeb` | `std/service_descriptor` | `sdesc_err_dup_op` | `amqp_frame_hdr.gs:amqp_hdr_len` | `service_descriptor.gs` | 0 | 2 |
| 276 | `d42d57cef92200fe` | `std/sha1` | `std_sha1_block_bytes` | `blake2b.gs:blake2b_digest_bytes` | `sha1.gs` | 0 | 8 |
| 277 | `02d01c29f1586e52` | `std/sha1` | `std_sha1_digest_bytes` | `chacha20.gs:std_chacha20_rounds` | `sha1.gs` | 0 | 8 |
| 278 | `4a32f7e445e2fa29` | `std/sha256` | `std_sha256_workspace_words` | `pe_coff_hdr.gs:pe_max_sections` | `sha256.gs` | 0 | 78 |
| 279 | `d42d57cef92200fe` | `std/sha256` | `std_sha256_block_bytes` | `blake2b.gs:blake2b_digest_bytes` | `sha256.gs` | 0 | 78 |
| 280 | `f8195f090b459a65` | `std/sha256` | `std_sha256_digest_bytes` | `blake2s.gs:blake2s_digest_bytes` | `sha256.gs` | 0 | 78 |
| 281 | `d42d57cef92200fe` | `std/sha256` | `std_sha256_rounds` | `blake2b.gs:blake2b_digest_bytes` | `sha256.gs` | 0 | 78 |
| 282 | `d14a261c5070a3a6` | `std/sha256-protocol` | `std_sha256p_region_words` | `compression.gs:std_compression_workspace_words` | `sha256-protocol.gs` | 0 | 1 |
| 283 | `c2564c2eb21a1116` | `std/sha512` | `std_sha512_block_len` | `blake2b.gs:blake2b_block_bytes` | `sha512.gs` | 0 | 2 |
| 284 | `d42d57cef92200fe` | `std/sha512` | `std_sha512_digest_len` | `blake2b.gs:blake2b_digest_bytes` | `sha512.gs` | 0 | 2 |
| 285 | `0d84ca8b2f8326d9` | `std/sha512` | `std_sha512_rounds` | `sha1.gs:std_sha1_rounds` | `sha512.gs` | 0 | 2 |
| 286 | `fbfcf58497036027` | `std/siphash24` | `siphash_key_bytes` | `aes-gcm.gs:std_gcm_tag_bytes` | `siphash24.gs` | 0 | 2 |
| 287 | `526f5cf34d18c9c8` | `std/siphash24` | `siphash_out_bytes` | `bindgen_c_ffi.gs:bcffi_arg_count` | `siphash24.gs` | 0 | 2 |
| 288 | `9b6d4defad30c1a9` | `std/siphash24` | `siphash_c_rounds` | `base32.gs:std_base32_err_len` | `siphash24.gs` | 0 | 2 |
| 289 | `55803267140d1ad4` | `std/siphash24` | `siphash_d_rounds` | `base32.gs:std_base32_err_padding` | `siphash24.gs` | 0 | 2 |
| 290 | `b2a0c7fb95c5cd13` | `std/siphash24` | `siphash_max_msg` | `binary.gs:std_binary_block_bytes` | `siphash24.gs` | 0 | 2 |
| 291 | `205516158a1e9b24` | `std/siphash24` | `siphash_ok` | `base32.gs:std_base32_err_ok` | `siphash24.gs` | 0 | 2 |
| 292 | `5e95b29547d9b9a3` | `std/siphash24` | `siphash_err_key` | `crc32_ieee.gs:crc32_err_len` | `siphash24.gs` | 0 | 2 |
| 293 | `5905e97151b4992d` | `std/siphash24` | `siphash_err_range` | `hdr_status.gs:gs_hdr_err2` | `siphash24.gs` | 0 | 2 |
| 294 | `d42d57cef92200fe` | `std/smb2_hdr` | `smb2_hdr_len` | `blake2b.gs:blake2b_digest_bytes` | `smb2_hdr.gs` | 0 | 2 |
| 295 | `19e49b949b6f1ed2` | `std/smtp_line_parse` | `smtp_max_line` | `os-fs.gs:std_o_trunc` | `smtp_line_parse.gs` | 0 | 6 |
| 296 | `205516158a1e9b24` | `std/sqlite_ro_btree` | `sqbt_ok` | `base32.gs:std_base32_err_ok` | `sqlite_ro_btree.gs` | 0 | 2 |
| 297 | `5905e97151b4992d` | `std/sqlite_ro_btree` | `sqbt_err_bounds` | `hdr_status.gs:gs_hdr_err2` | `sqlite_ro_btree.gs` | 0 | 2 |
| 298 | `d0b1a585840381f7` | `std/sqlite_ro_header` | `sqhdr_size_bytes` | `sqlite-ro.gs:std_sqlite_hdr_bytes` | `sqlite_ro_header.gs` | 0 | 2 |
| 299 | `205516158a1e9b24` | `std/sqlite_ro_header` | `sqhdr_ok` | `base32.gs:std_base32_err_ok` | `sqlite_ro_header.gs` | 0 | 2 |
| 300 | `5e95b29547d9b9a3` | `std/sqlite_ro_header` | `sqhdr_err_magic` | `crc32_ieee.gs:crc32_err_len` | `sqlite_ro_header.gs` | 0 | 2 |
| 301 | `d11adbb8df05dcbb` | `std/sqlite_ro_header` | `sqhdr_err_format` | `hdr_status.gs:gs_hdr_err3` | `sqlite_ro_header.gs` | 0 | 2 |
| 302 | `0fb7ad366dca2cf6` | `std/sqlite_ro_schema` | `sqls_col_count` | `base32.gs:std_base32_err_noncanonical` | `sqlite_ro_schema.gs` | 0 | 2 |
| 303 | `835258416bfeeb49` | `std/sqlite_ro_schema` | `sqls_type_table` | `adler32.gs:std_adler32_init` | `sqlite_ro_schema.gs` | 0 | 2 |
| 304 | `9b6d4defad30c1a9` | `std/sqlite_ro_schema` | `sqls_type_index` | `base32.gs:std_base32_err_len` | `sqlite_ro_schema.gs` | 0 | 2 |
| 305 | `ee649ea2ceb1883a` | `std/sqlite_ro_schema` | `sqls_type_view` | `base32.gs:std_base32_err_char` | `sqlite_ro_schema.gs` | 0 | 2 |
| 306 | `55803267140d1ad4` | `std/sqlite_ro_schema` | `sqls_type_trigger` | `base32.gs:std_base32_err_padding` | `sqlite_ro_schema.gs` | 0 | 2 |
| 307 | `ee649ea2ceb1883a` | `std/storage-ownership` | `std_owner_error_slot` | `base32.gs:std_base32_err_char` | `storage-ownership.gs` | 0 | 4 |
| 308 | `9b6d4defad30c1a9` | `std/storage-rotate` | `std_srot_min_segments` | `base32.gs:std_base32_err_len` | `storage-rotate.gs` | 0 | 1 |
| 309 | `d42d57cef92200fe` | `std/storage-rotate` | `std_srot_header_bytes` | `blake2b.gs:blake2b_digest_bytes` | `storage-rotate.gs` | 0 | 1 |
| 310 | `2900eb50ef4666fa` | `std/storage-tree` | `std_avl_node_words` | `base32.gs:std_base32_err_lowercase` | `storage-tree.gs` | 0 | 4 |
| 311 | `02d01c29f1586e52` | `std/stun_hdr` | `stun_hdr_len` | `chacha20.gs:std_chacha20_rounds` | `stun_hdr.gs` | 0 | 2 |
| 312 | `19e49b949b6f1ed2` | `std/tar` | `std_tar_block_size` | `os-fs.gs:std_o_trunc` | `tar.gs` | 0 | 2 |
| 313 | `205516158a1e9b24` | `std/tar` | `std_tar_err_ok` | `base32.gs:std_base32_err_ok` | `tar.gs` | 0 | 2 |
| 314 | `19e49b949b6f1ed2` | `std/tar_ustar_hdr` | `tar_block_size` | `os-fs.gs:std_o_trunc` | `tar_ustar_hdr.gs` | 0 | 4 |
| 315 | `d42d57cef92200fe` | `std/timezone` | `std_tz_meta_words` | `blake2b.gs:blake2b_digest_bytes` | `timezone.gs` | 0 | 1 |
| 316 | `835258416bfeeb49` | `std/timezone` | `std_tz_status_ok` | `adler32.gs:std_adler32_init` | `timezone.gs` | 0 | 1 |
| 317 | `55803267140d1ad4` | `std/timezone` | `std_tz_status_err` | `base32.gs:std_base32_err_padding` | `timezone.gs` | 0 | 1 |
| 318 | `0fb7ad366dca2cf6` | `std/tls13` | `std_tls13_record_hdr_bytes` | `base32.gs:std_base32_err_noncanonical` | `tls13.gs` | 0 | 2 |
| 319 | `a9fc9f36ace9b207` | `std/tls13` | `std_tls13_max_plaintext` | `http2_frame.gs:h2f_default_max_len` | `tls13.gs` | 0 | 2 |
| 320 | `b12e1950c01fe3ed` | `std/tls13` | `std_tls13_hs_certificate` | `json.gs:std_json_err_depth` | `tls13.gs` | 0 | 2 |
| 321 | `b5b951479f2d1fb1` | `std/tls13` | `std_tls13_hs_certificate_verify` | `hamming74.gs:hamming74_max_nibble` | `tls13.gs` | 0 | 2 |
| 322 | `6d7aa22ac90f7f09` | `std/tls13` | `std_tls13_ext_signature_algorithms` | `png.gs:std_png_ihdr_bytes` | `tls13.gs` | 0 | 2 |
| 323 | `2900eb50ef4666fa` | `std/tls13_key_schedule` | `tls13ks_prefix_len` | `base32.gs:std_base32_err_lowercase` | `tls13_key_schedule.gs` | 0 | 2 |
| 324 | `ed326e02f7a432a6` | `std/tls13_key_schedule` | `tls13ks_max_ctx` | `dns_wire.gs:dns_max_name` | `tls13_key_schedule.gs` | 0 | 2 |
| 325 | `d42d57cef92200fe` | `std/tls13_key_schedule` | `tls13ks_max_out` | `blake2b.gs:blake2b_digest_bytes` | `tls13_key_schedule.gs` | 0 | 2 |
| 326 | `205516158a1e9b24` | `std/tls13_key_schedule` | `tls13ks_ok` | `base32.gs:std_base32_err_ok` | `tls13_key_schedule.gs` | 0 | 2 |
| 327 | `1ff77883427fc0f9` | `std/tls13_record_framing` | `tls13rf_legacy_ver` | `tls13.gs:std_tls13_legacy_version` | `tls13_record_framing.gs` | 0 | 2 |
| 328 | `a9fc9f36ace9b207` | `std/tls13_record_framing` | `tls13rf_max_plaintext` | `http2_frame.gs:h2f_default_max_len` | `tls13_record_framing.gs` | 0 | 2 |
| 329 | `141ef42aed1e8d3a` | `std/tls13_record_framing` | `tls13rf_max_ciphertext` | `tls13.gs:std_tls13_max_ciphertext` | `tls13_record_framing.gs` | 0 | 2 |
| 330 | `0fb7ad366dca2cf6` | `std/tls_record_hdr` | `tls_rec_hdr_len` | `base32.gs:std_base32_err_noncanonical` | `tls_record_hdr.gs` | 0 | 3 |
| 331 | `141ef42aed1e8d3a` | `std/tls_record_hdr` | `tls_rec_max_len` | `tls13.gs:std_tls13_max_ciphertext` | `tls_record_hdr.gs` | 0 | 3 |
| 332 | `205516158a1e9b24` | `std/tlv_ber` | `ber_ok` | `base32.gs:std_base32_err_ok` | `tlv_ber.gs` | 0 | 2 |
| 333 | `5e95b29547d9b9a3` | `std/tlv_ber` | `ber_err_bounds` | `crc32_ieee.gs:crc32_err_len` | `tlv_ber.gs` | 0 | 2 |
| 334 | `5905e97151b4992d` | `std/tlv_ber` | `ber_err_indefinite` | `hdr_status.gs:gs_hdr_err2` | `tlv_ber.gs` | 0 | 2 |
| 335 | `d11adbb8df05dcbb` | `std/tlv_ber` | `ber_err_overlong` | `hdr_status.gs:gs_hdr_err3` | `tlv_ber.gs` | 0 | 2 |
| 336 | `dea127559c0e638e` | `std/tlv_ber` | `ber_err_tag` | `hdr_status.gs:gs_hdr_err4` | `tlv_ber.gs` | 0 | 2 |
| 337 | `55803267140d1ad4` | `std/tlv_ber` | `ber_max_len_bytes` | `base32.gs:std_base32_err_padding` | `tlv_ber.gs` | 0 | 2 |
| 338 | `205516158a1e9b24` | `std/toml_lite` | `std_toml_err_ok` | `base32.gs:std_base32_err_ok` | `toml_lite.gs` | 0 | 2 |
| 339 | `835258416bfeeb49` | `std/toml_lite` | `std_toml_err_format` | `adler32.gs:std_adler32_init` | `toml_lite.gs` | 0 | 2 |
| 340 | `9b6d4defad30c1a9` | `std/toml_lite` | `std_toml_err_ctrl` | `base32.gs:std_base32_err_len` | `toml_lite.gs` | 0 | 2 |
| 341 | `ee649ea2ceb1883a` | `std/toml_lite` | `std_toml_err_dup_key` | `base32.gs:std_base32_err_char` | `toml_lite.gs` | 0 | 2 |
| 342 | `55803267140d1ad4` | `std/toml_lite` | `std_toml_err_unclosed` | `base32.gs:std_base32_err_padding` | `toml_lite.gs` | 0 | 2 |
| 343 | `bd05bf7d27281219` | `std/totp` | `std_totp_min_secret_len` | `blake2s.gs:blake2s_rounds` | `totp.gs` | 0 | 3 |
| 344 | `2900eb50ef4666fa` | `std/totp` | `std_totp_min_digits` | `base32.gs:std_base32_err_lowercase` | `totp.gs` | 0 | 3 |
| 345 | `526f5cf34d18c9c8` | `std/totp` | `std_totp_max_digits` | `bindgen_c_ffi.gs:bcffi_arg_count` | `totp.gs` | 0 | 3 |
| 346 | `205516158a1e9b24` | `std/totp` | `std_totp_err_ok` | `base32.gs:std_base32_err_ok` | `totp.gs` | 0 | 3 |
| 347 | `835258416bfeeb49` | `std/totp` | `std_totp_err_bounds` | `adler32.gs:std_adler32_init` | `totp.gs` | 0 | 3 |
| 348 | `9b6d4defad30c1a9` | `std/totp` | `std_totp_err_digits` | `base32.gs:std_base32_err_len` | `totp.gs` | 0 | 3 |
| 349 | `ee649ea2ceb1883a` | `std/totp` | `std_totp_err_short_secret` | `base32.gs:std_base32_err_char` | `totp.gs` | 0 | 3 |
| 350 | `55803267140d1ad4` | `std/totp` | `std_totp_err_step` | `base32.gs:std_base32_err_padding` | `totp.gs` | 0 | 3 |
| 351 | `0fb7ad366dca2cf6` | `std/totp` | `std_totp_err_time` | `base32.gs:std_base32_err_noncanonical` | `totp.gs` | 0 | 3 |
| 352 | `2900eb50ef4666fa` | `std/totp` | `std_totp_err_window` | `base32.gs:std_base32_err_lowercase` | `totp.gs` | 0 | 3 |
| 353 | `46425979fc092aeb` | `std/totp` | `std_totp_err_hmac` | `amqp_frame_hdr.gs:amqp_hdr_len` | `totp.gs` | 0 | 3 |
| 354 | `526f5cf34d18c9c8` | `std/totp` | `std_totp_err_code` | `bindgen_c_ffi.gs:bcffi_arg_count` | `totp.gs` | 0 | 3 |
| 355 | `d71ea4468ccc3b74` | `std/totp` | `std_totp_err_mismatch` | `http2_frame.gs:h2f_header_len` | `totp.gs` | 0 | 3 |
| 356 | `bd05bf7d27281219` | `std/ulid` | `ulid_ts_chars` | `blake2s.gs:blake2s_rounds` | `ulid.gs` | 0 | 2 |
| 357 | `fbfcf58497036027` | `std/ulid` | `ulid_rand_chars` | `aes-gcm.gs:std_gcm_tag_bytes` | `ulid.gs` | 0 | 2 |
| 358 | `205516158a1e9b24` | `std/ulid` | `ulid_ok` | `base32.gs:std_base32_err_ok` | `ulid.gs` | 0 | 2 |
| 359 | `5e95b29547d9b9a3` | `std/ulid` | `ulid_err_len` | `crc32_ieee.gs:crc32_err_len` | `ulid.gs` | 0 | 2 |
| 360 | `5905e97151b4992d` | `std/ulid` | `ulid_err_char` | `hdr_status.gs:gs_hdr_err2` | `ulid.gs` | 0 | 2 |
| 361 | `d11adbb8df05dcbb` | `std/ulid` | `ulid_err_overflow` | `hdr_status.gs:gs_hdr_err3` | `ulid.gs` | 0 | 2 |
| 362 | `835258416bfeeb49` | `std/unicode-nfc` | `std_nfc_status_ok` | `adler32.gs:std_adler32_init` | `unicode-nfc.gs` | 0 | 4 |
| 363 | `ee649ea2ceb1883a` | `std/unicode-nfc` | `std_nfc_status_oom` | `base32.gs:std_base32_err_char` | `unicode-nfc.gs` | 0 | 4 |
| 364 | `d14a261c5070a3a6` | `std/uri` | `std_uri_max_len` | `compression.gs:std_compression_workspace_words` | `uri.gs` | 0 | 2 |
| 365 | `205516158a1e9b24` | `std/uri` | `std_uri_err_ok` | `base32.gs:std_base32_err_ok` | `uri.gs` | 0 | 2 |
| 366 | `d14a261c5070a3a6` | `std/url` | `std_url_max_len` | `compression.gs:std_compression_workspace_words` | `url.gs` | 0 | 7 |
| 367 | `2eba93986b93d891` | `std/url` | `std_url_max_port` | `crc16_ccitt.gs:crc16_ccitt_init` | `url.gs` | 0 | 7 |
| 368 | `efa5778c4f351c30` | `std/url_query` | `urlq_max_len` | `elf-http.gs:std_elf_http_max_header_bytes` | `url_query.gs` | 0 | 2 |
| 369 | `e90daca77d9dde84` | `std/url_query` | `urlq_max_pairs` | `bindgen_wasm.gs:bwasm_hdr_offset` | `url_query.gs` | 0 | 2 |
| 370 | `205516158a1e9b24` | `std/url_query` | `urlq_ok` | `base32.gs:std_base32_err_ok` | `url_query.gs` | 0 | 2 |
| 371 | `5e95b29547d9b9a3` | `std/url_query` | `urlq_err_len` | `crc32_ieee.gs:crc32_err_len` | `url_query.gs` | 0 | 2 |
| 372 | `5905e97151b4992d` | `std/url_query` | `urlq_err_percent` | `hdr_status.gs:gs_hdr_err2` | `url_query.gs` | 0 | 2 |
| 373 | `d11adbb8df05dcbb` | `std/url_query` | `urlq_err_pairs` | `hdr_status.gs:gs_hdr_err3` | `url_query.gs` | 0 | 2 |
| 374 | `dea127559c0e638e` | `std/url_query` | `urlq_err_ctrl` | `hdr_status.gs:gs_hdr_err4` | `url_query.gs` | 0 | 2 |
| 375 | `420e367aa889b2d8` | `std/utf16` | `utf16_max_cp` | `unicode.gs:std_unicode_max_scalar` | `utf16.gs` | 0 | 2 |
| 376 | `205516158a1e9b24` | `std/utf16` | `utf16_ok_code` | `base32.gs:std_base32_err_ok` | `utf16.gs` | 0 | 2 |
| 377 | `5e95b29547d9b9a3` | `std/utf16` | `utf16_err_surr` | `crc32_ieee.gs:crc32_err_len` | `utf16.gs` | 0 | 2 |
| 378 | `5905e97151b4992d` | `std/utf16` | `utf16_err_range` | `hdr_status.gs:gs_hdr_err2` | `utf16.gs` | 0 | 2 |
| 379 | `d11adbb8df05dcbb` | `std/utf16` | `utf16_err_trunc` | `hdr_status.gs:gs_hdr_err3` | `utf16.gs` | 0 | 2 |
| 380 | `dea127559c0e638e` | `std/utf16` | `utf16_err_len` | `hdr_status.gs:gs_hdr_err4` | `utf16.gs` | 0 | 2 |
| 381 | `6ced0fa607de2146` | `std/utf16` | `utf16_err_byte` | `hdr_status.gs:gs_hdr_err5` | `utf16.gs` | 0 | 2 |
| 382 | `9b6d4defad30c1a9` | `std/utf8` | `std_utf8_status_malformed` | `base32.gs:std_base32_err_len` | `utf8.gs` | 0 | 6 |
| 383 | `249959b587ca35ef` | `std/uuid` | `std_uuid_str_len` | `elf-websocket.gs:std_elf_ws_magic_len` | `uuid.gs` | 0 | 2 |
| 384 | `bd05bf7d27281219` | `std/varint` | `std_varint_max_bytes_u64` | `blake2s.gs:blake2s_rounds` | `varint.gs` | 0 | 2 |
| 385 | `205516158a1e9b24` | `std/varint` | `std_varint_err_ok` | `base32.gs:std_base32_err_ok` | `varint.gs` | 0 | 2 |
| 386 | `835258416bfeeb49` | `std/varint` | `std_varint_err_truncated` | `adler32.gs:std_adler32_init` | `varint.gs` | 0 | 2 |
| 387 | `9b6d4defad30c1a9` | `std/varint` | `std_varint_err_overflow` | `base32.gs:std_base32_err_len` | `varint.gs` | 0 | 2 |
| 388 | `205516158a1e9b24` | `std/websocket_frame` | `wsf_ok` | `base32.gs:std_base32_err_ok` | `websocket_frame.gs` | 0 | 2 |
| 389 | `5e95b29547d9b9a3` | `std/websocket_frame` | `wsf_err_rsv` | `crc32_ieee.gs:crc32_err_len` | `websocket_frame.gs` | 0 | 2 |
| 390 | `5905e97151b4992d` | `std/websocket_frame` | `wsf_err_opcode` | `hdr_status.gs:gs_hdr_err2` | `websocket_frame.gs` | 0 | 2 |
| 391 | `d11adbb8df05dcbb` | `std/websocket_frame` | `wsf_err_ctrl` | `hdr_status.gs:gs_hdr_err3` | `websocket_frame.gs` | 0 | 2 |
| 392 | `dea127559c0e638e` | `std/websocket_frame` | `wsf_err_mask` | `hdr_status.gs:gs_hdr_err4` | `websocket_frame.gs` | 0 | 2 |
| 393 | `835258416bfeeb49` | `std/websocket` | `std_ws_event_text` | `adler32.gs:std_adler32_init` | `websocket.gs` | 0 | 1 |
| 394 | `9b6d4defad30c1a9` | `std/websocket` | `std_ws_event_binary` | `base32.gs:std_base32_err_len` | `websocket.gs` | 0 | 1 |
| 395 | `d71ea4468ccc3b74` | `std/websocket` | `std_ws_event_ping` | `http2_frame.gs:h2f_header_len` | `websocket.gs` | 0 | 1 |
| 396 | `ee649ea2ceb1883a` | `std/wire` | `std_wire_status_oom` | `base32.gs:std_base32_err_char` | `wire.gs` | 0 | 1 |
| 397 | `f8195f090b459a65` | `std/x25519` | `std_x25519_key_bytes` | `blake2s.gs:blake2s_digest_bytes` | `x25519.gs` | 0 | 1 |
| 398 | `205516158a1e9b24` | `std/x25519` | `std_x25519_mode_scalarmult` | `base32.gs:std_base32_err_ok` | `x25519.gs` | 0 | 1 |
| 399 | `835258416bfeeb49` | `std/x25519` | `std_x25519_mode_base` | `adler32.gs:std_adler32_init` | `x25519.gs` | 0 | 1 |
| 400 | `d42d57cef92200fe` | `std/xml_tok` | `std_xml_max_depth` | `blake2b.gs:blake2b_digest_bytes` | `xml_tok.gs` | 0 | 2 |
| 401 | `f8195f090b459a65` | `std/xml_tok` | `std_xml_max_entity_refs` | `blake2s.gs:blake2s_digest_bytes` | `xml_tok.gs` | 0 | 2 |
| 402 | `035b3283b45322c7` | `std/xxhash64` | `xxh64_max_len` | `crc16_ccitt.gs:crc16_max_len` | `xxhash64.gs` | 0 | 2 |
| 403 | `f8195f090b459a65` | `std/xxhash64` | `xxh64_stripe_bytes` | `blake2s.gs:blake2s_digest_bytes` | `xxhash64.gs` | 0 | 2 |
| 404 | `835258416bfeeb49` | `std/zigzag` | `zigzag_bijective_tag` | `adler32.gs:std_adler32_init` | `zigzag.gs` | 0 | 2 |
| 405 | `c806793ff81474d6` | `std/zip_lfh_hdr` | `zip_lfh_base_len` | `totp.gs:std_totp_default_step` | `zip_lfh_hdr.gs` | 0 | 4 |

## 7. Wave 1 Execution Status (`GS-REV-PHASE0-STD-DEDUP-EXECUTION-WAVE1`)

- **Index rows**: `1581` -> `1398`
- **Semantic duplicates (`dup_of != '-'`)**: `428` -> **`246`** (`-182` net, `183` zero-external-caller constant getters removed & call sites inlined)
- **Modified `std/*.gs` files**: `58` (0 external callers broken, `skipped_bare_ref=0`, `skipped_non_const=2`)
- **Gates**: `std_contract_gate.elf` (`env -i PATH=""`) `selftest_rc=0 frame0_rc=0`; `scripts/check-phase0-moratorium.sh --check-list` `PHASE0_MORATORIUM_OK`; `NEW_ELF_COMMITTED=0`
