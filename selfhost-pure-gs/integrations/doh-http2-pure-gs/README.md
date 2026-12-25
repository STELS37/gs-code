# doh-http2-pure-gs

Standalone Pure-GS zero-libc RFC 8484 DNS-over-HTTPS (DoH) client/codec and deterministic ELF64 gate built over RFC 9113 HTTP/2 framing (`dns-http2-pure-gs` anchor `4ba4bfe4`) and RFC 1035 DNS wire codec.

## Artifacts

- `doh_http2_pure_gs_gate.gs` (44,768 B, SHA-256 `33bf855b414c060f29c5b974c1609e4466b2d16770bb494690f115845f87eae1`)
- `doh_http2_pure_gs_gate.elf` (95,130 B, SHA-256 `7fe22ee516d3be3b40ba1c5be2226a9d0c9b449c0d0df74c4248009101130db5`)
- `SHA256SUMS`

## Build & Properties

```text
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/doh-http2-pure-gs/doh_http2_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/doh-http2-pure-gs/doh_http2_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- Pure-GS zero-libc static ELF64: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true` (`zero_libc=1`).
- Linear `ints` passing (`docs/PURE_GS_LINEAR_INTS_GUIDE.md`) and `iterate(...)` loops with zero recursion.
- Reuses `std/dns_hdr_flags`, `std/dns_rr_parse`, `std/http2_frame`, `std/http2_hpack_static` with zero edits to `std/`.
- Zero `.sh`, `.py`, `.mjs`, or `.c` files added.

## Gate Coverage (32/32 PASS)

Input ABI: `<Q` (`8192`) + `8192 * i32` zero bytes on stdin (`32776` B).
Output ABI: `8192 * i32` (`32768` B) on stdout.
Summary at `s[7936..7943]`: `(1, 32, 32, 0, 1, 1, 1, 1146046514)` (`magic = 0x444F4832` `"DOH2"`).
2-run SHA-256 parity under `env -i PATH=""`: `b451cab1646f622adc5bc5e7d45ae7bffce4de9713f9a19b5423d8b909c03823`.

- Checks `1..16` (Positive / Protocol): RFC 1035 DNS encode, RFC 4648 §5 unpadded Base64url encode/decode, HTTP/2 frame header encode/decode, DoH `POST` (`HEADERS` + `DATA`, `:method`, `:scheme`, `:authority`, `:path /dns-query`, `content-type: application/dns-message`, `accept: application/dns-message`, `END_HEADERS`/`END_STREAM`), DoH `GET`, response header parsing (`:status: 200`, `content-type`, `content-length`), single- and multi-frame `DATA` reassembly for `A`, `AAAA`, `TXT`, `CNAME` RRs, `SETTINGS` ACK / `PING` echo / `WINDOW_UPDATE`, HTTP `400`/`415`/`500` status handling.
- Checks `17..32` (Negative Fail-Closed): wrong/missing `content-type`, `content-length` mismatch (over/under), truncated HTTP/2 `DATA` and missing `END_STREAM`, DNS compression-pointer self-loop and mutual 2-node loop, HTTP/2 `RST_STREAM` and malformed `RST_STREAM`, HTTP/2 `GOAWAY` and malformed `GOAWAY`, oversize frame `> max_frame_size` (`16385`), missing `END_HEADERS`, stream-ID mismatch, malformed Base64url padding/alphabet/length and truncated DNS body.
