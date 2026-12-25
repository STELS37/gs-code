# Pure-GS Subsystem: `sha256-protocol` (`src/selfhost/sha256.gs`)

- **Source**: `src/selfhost/sha256.gs` (FIPS 180-4 SHA-256 + RFC 2104/4231 HMAC-SHA256 + RFC 5869 HKDF-SHA256) + subsystem-local `sha_i32(x)` signed-32-bit range-wrap workaround (`sha256_protocol_i32.gs`, zero modifications to `src/selfhost/sha256.gs`).
- **Use Cases**: Zero-dependency SMS Relay `body:v2:` / `instance:v3:` HMAC-SHA256 fingerprinting, WireGuard overlay request authentication, and TLS 1.3 HKDF-SHA256 key schedule foundation.
- **Toolchain**: `selfhost-pure-gs/bin/gs_driver_p3.elf` + `selfhost-pure-gs/gen` (`env -i PATH=""`, `--ordinal -1 --regions 1 --geo 2048,0,0 --scalars 5 --bool-mask 0 --region-result`)
- **Hardening**: `DET=true`, `ZERO_LIBC=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`, executed under `env -i PATH=""`
- **Hygiene**: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`, `SHA256SUMS 1/1 OK`

## Binaries (`bin/`, total `16,341 B`)

| Binary | Ordinal | Entrypoint | Size | SHA-256 | ABI (`regions`, `scalars`, `bool-mask`) |
|---|---:|---|---:|---|---|
| `bin/sha256_protocol.elf` | `-1` | `sha256_protocol(s,mode,keyBytes,dataBytes,infoBytes,length)` | `16,341 B` | `d62258885dac8012c1dbe059dcd170b56e94b1ac99e4a3cd9aeb71342aee7956` | `1 (2048w)`, `5`, `0` |

## Wire ABI
- Input: `u64(2048)` + `5 * i64(mode, keyBytes, dataBytes, infoBytes, length)` + `2048 * u32` workspace (`s[0..95]` = SHA-256 IV + round constants; key at `192 + ceil(length/4)`, data after key, info after `data + 8`).
- Output: `2048 * u32` workspace (`s[188]` = status `1/0`, `s[189]` = byte offset `768`, `s[190]` = output length, `s[192..]` = little-endian packed digest/HMAC/OKM).

## Verification (`env -i PATH=""`, 100% Bit-Exact)
- **FIPS 180-4 SHA-256** (`mode=0`): `4/4 PASS` (`""`, `"abc"`, 56-byte, 130-byte multi-block)
- **RFC 4231 HMAC-SHA256 + SMS `body:v2:`** (`mode=1`): `5/5 PASS` (TC1, TC2, TC3, >64B key hash-first, real `ingest.py` SMS fingerprint)
- **RFC 5869 HKDF-SHA256** (`mode=2`): `1/1 PASS` (TC1, 42-byte OKM bit-exact)
- **Fail-Closed Negative Check**: invalid `mode=9` → `s[188]=0` (`1/1 PASS`)
