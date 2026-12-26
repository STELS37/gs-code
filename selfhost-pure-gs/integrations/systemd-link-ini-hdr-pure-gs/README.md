# systemd-link-ini-hdr-pure-gs

Pure-GS zero-libc static ELF64 systemd `systemd.link(5)` (`/etc/systemd/network/*.link`) device link configuration INI validator.

## Format & Rules
- Required sections: `[Match]` and `[Link]`.
- `[Match]` keys: `MACAddress` (`XX:XX:XX:XX:XX:XX` hex), `OriginalName`, `Path`, `Driver`, `Type`.
- `[Link]` keys: `Description`, `NamePolicy`, `Name`, `MACAddressPolicy`, `MACAddress`, `MTUBytes` (`68..9216`), `BitsPerSecond`, `Duplex` (`half|full`), `AutoNegotiation` (`true|false|yes|no|1|0`), `WakeOnLan`.
- Supports `#`/`;` comments, blank lines, optional spaces around `=`, and `LF`/`CRLF` line endings.
- Rejects missing `[Match]` or `[Link]`, unknown/unclosed/empty sections, unknown/wrong-section keys, keys before section, invalid MAC/duplex/boolean/MTU, missing `=`, bare CR, control bytes, empty input, and oversized input (`> 512` B).
- Output magic: `0x534C4E4B` (`"SLNK"` = `1397509707`).

## Deterministic Build & Verification
```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/systemd-link-ini-hdr-pure-gs/systemd_link_ini_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/systemd-link-ini-hdr-pure-gs/systemd_link_ini_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- `ELF_SIZE`: `41690` bytes
- `ELF_SHA256`: `450e6dcf63c938c90c433c3784461ee8606421011a8c108e85ed5c2e657726ed`
- `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- Self-test vectors: `44/44 PASS` (22 valid, 22 invalid)
- 2-run stdout SHA-256 parity (`env -i PATH=""`): `a9e66dc6c0437d70196eeecfdcc3cbcd464f8b95595a82d4304023cbb813d165`

## Region ABI (`8192` i32 words = `32768` B LE)
- `s[0..511]`: input ASCII bytes (max `512` bytes)
- `s[1024..1052]`: parser state and scratch
- `s[2048..2111]`: key buffer (max `64` bytes)
- `s[2176..2303]`: value buffer (max `128` bytes)
- `s[2304..2367]`: section buffer (max `64` bytes)
- `s[7936..7943]`: `(overall_ok, passed, total=44, last_fail, hdr_ok=1, fmt_ok=1, abi_ver=1, magic=1397509707)`
- `s[7944..7987]`: 44 per-check PASS(`1`)/FAIL(`0`) flags
