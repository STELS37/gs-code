# Agentic Arena v2 Scorecard — Batch 951..975 (`TOTAL_TASKS_V2=975`)

- **Task:** `GS-ARENA-EXPANSION-951-975-TOWARD-1000`
- **Verify:** `ARENA975_GS_BUILD_VERIFY=PASS 25/25` (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `env -i PATH=""`, `C-FREEZE`, zero new `.c` files)
- **Covered 25 under-tested S1-native `std/` modules:** `tls_record_hdr`, `utf8`, `vlan_8021q_hdr`, `websocket`, `wire`, `x25519`, `zip_lfh_hdr`, `zstd_frame_hdr`, `toml_key_scan`, `udp_hdr`, `vxlan_hdr`, `wireguard_msg_hdr`, `base58`, `base85`, `bgp_msg_hdr`, `blake2s`, `coap_hdr`, `crc16_ccitt`, `dhcpv4_hdr`, `dns_wire`, `dotenv_strict`, `eth_hdr`, `geneve_hdr`, `gre_hdr`, `hamming74` (+ `hmac_sha1`, `luhn`, `png-decode` = **28** modules total)

## Batch 951..975 Receipts

| ID | Domain | a | b | Expected | Got | Det | Size (B) | SHA256 (16) | Interp/Dyn/Needed | Status |
|---|---|---:|---:|---:|---:|:---:|---:|---|:---:|:---:|
| `951_tlsrec_utf8_v2_combo` | `TLSUTF` | 10 | 20 | 37 | 37 | true | 2003 | `5f80461b376fa81a` | 0/0/0 | PASS |
| `952_vlan_ws_v2_combo` | `VLNWS1` | 12 | 34 | 33071 | 33071 | true | 2003 | `3f09e2323f229f6e` | 0/0/0 | PASS |
| `953_wire_x25519_v2_combo` | `WIRX25` | 16 | 32 | 83 | 83 | true | 2003 | `cee0ee280a1ba775` | 0/0/0 | PASS |
| `954_zip_zstd_v2_combo` | `ZIPZST` | 30 | 40 | 140 | 140 | true | 2035 | `6de92616f1d6c3bf` | 0/0/0 | PASS |
| `955_toml_udp_v2_combo` | `TMLUDP` | 53 | 16 | 69 | 69 | true | 3411 | `b8182be4e3738945` | 0/0/0 | PASS |
| `956_vxlan_wg_v2_combo` | `VXLWG1` | 1 | 148 | 297 | 297 | true | 3155 | `ec4dad4da5d4f519` | 0/0/0 | PASS |
| `957_b58_b85_v2_combo` | `B58B85` | 100 | 200 | 5420 | 5420 | true | 2003 | `d2f33c91268153e9` | 0/0/0 | PASS |
| `958_bgp_bl2s_v2_combo` | `BGPBL2` | 19 | 64 | 166 | 166 | true | 2003 | `e2c8e333c30e4ea5` | 0/0/0 | PASS |
| `959_coap_crc16_v2_combo` | `COAC16` | 4 | 16 | 4153 | 4153 | true | 2003 | `3aa02e0a8ec9bdf7` | 0/0/0 | PASS |
| `960_dhcp_dns_v2_combo` | `DHCDNS` | 240 | 12 | 504 | 504 | true | 2003 | `7ced6e807458145f` | 0/0/0 | PASS |
| `961_dotenv_eth_v2_combo` | `ENVETH` | 14 | 64 | 4188 | 4188 | true | 2003 | `93160411fc80e0de` | 0/0/0 | PASS |
| `962_geneve_gre_v2_combo` | `GNVGRE` | 2 | 32768 | 32794 | 32794 | true | 2515 | `ebdce22c3a887b52` | 0/0/0 | PASS |
| `963_ham74_hmac1_v2_combo` | `HM74H1` | 15 | 64 | 158 | 158 | true | 2003 | `306ea6d4f89e9f93` | 0/0/0 | PASS |
| `964_luhn_png_v2_combo` | `LHNPNG` | 16 | 8 | 27 | 27 | true | 2003 | `8d677ded9bc2235e` | 0/0/0 | PASS |
| `965_tlsrec_vlan_v2_combo` | `TLSVLN` | 5 | 100 | 33134 | 33134 | true | 2003 | `36f5f5b3163da958` | 0/0/0 | PASS |
| `966_utf8_ws_v2_combo` | `UTFWS1` | 10 | 20 | 33 | 33 | true | 2003 | `8d677ded9bc2235e` | 0/0/0 | PASS |
| `967_wire_zip_v2_combo` | `WIRZIP` | 30 | 64 | 127 | 127 | true | 2003 | `e34b9406a84a5438` | 0/0/0 | PASS |
| `968_x25519_zstd_v2_combo` | `X25ZST` | 32 | 40 | 144 | 144 | true | 2035 | `b048a58d69ace428` | 0/0/0 | PASS |
| `969_b58_bgp_v2_combo` | `B58BGP` | 19 | 64 | 1126 | 1126 | true | 2003 | `2fb5f3ac3635546c` | 0/0/0 | PASS |
| `970_b85_coap_v2_combo` | `B85COA` | 4 | 32 | 4136 | 4136 | true | 2003 | `7fc13c894b60602b` | 0/0/0 | PASS |
| `971_bl2s_dhcp_v2_combo` | `BL2DHC` | 64 | 240 | 608 | 608 | true | 2003 | `f946f0d773f87018` | 0/0/0 | PASS |
| `972_crc16_dns_v2_combo` | `C16DNS` | 12 | 32 | 4185 | 4185 | true | 2003 | `e2563a51fa854ec0` | 0/0/0 | PASS |
| `973_dotenv_geneve_v2_combo` | `ENVGNV` | 0 | 64 | 4168 | 4168 | true | 2099 | `75577eef96da18cf` | 0/0/0 | PASS |
| `974_eth_gre_v2_combo` | `ETHGRE` | 14 | 0 | 32 | 32 | true | 2419 | `ecbe3406e4b77dde` | 0/0/0 | PASS |
| `975_arena_975_quad_v2_combo` | `A975QD` | 32 | 64 | 189 | 189 | true | 2147 | `cbfa9b0e402b9f81` | 0/0/0 | PASS |
