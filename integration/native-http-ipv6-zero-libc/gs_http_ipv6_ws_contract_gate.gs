// Pure-GS Zero-Libc HTTP/1.1 + IPv6 (AF_INET6) + WebSocket Contract Gate
// Compiled exclusively via pure-GS 5-stage pipeline:
//   GS_SELFHOST_GEN_DIR="$PWD/selfhost-pure-gs/gen" sh scripts/gs-selfhost-compile.sh
//     integration/native-http-ipv6-zero-libc/gs_http_ipv6_ws_contract_gate.gs
//     integration/native-http-ipv6-zero-libc/gs_http_ipv6_ws_contract_gate.elf
//     --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result
//
// Aligns with aa7bea3 (src/selfhost/elf-http.gs):
//   - AF_INET (2)  -> sockaddr_in  (16B)
//   - AF_INET6 (10) -> sockaddr_in6 (28B, fits at +208..+235 inside 256B http_listen_frame)
//   - RFC 6455 WebSocket handshake (101 Switching Protocols, 24-char Sec-WebSocket-Key)
//   - Basic WebSocket frame contract (opcode 1/2/8/9/10, mask bit 0/1, bounded payload)
//
// Returns 0 (PASS) or fail-closed error code 1201..1208:
//   1201: invalid AF family or sockaddr length mismatch
//   1202: stack frame too small for sockaddr_in6 (+208..+235)
//   1203: invalid host, port, backlog, or SO_REUSEADDR
//   1204: invalid HTTP/1.1 status code (must be 200 or 101)
//   1205: invalid CRLF header framing or Content-Length contract
//   1206: invalid keepalive flag (must be 0 or 1)
//   1207: invalid WebSocket upgrade handshake or Sec-WebSocket-Key length
//   1208: invalid WebSocket frame opcode, mask bit, or payload length

fn gs_http_ipv6_ws_contract_gate_eval(
  af_family:int,
  sockaddr_len:int,
  frame_bytes:int,
  port:int,
  host_valid:int,
  backlog:int,
  reuseaddr_ok:int,
  http_status:int,
  header_crlf_ok:int,
  content_len_ok:int,
  keepalive_ok:int,
  ws_upgrade_ok:int,
  ws_key_len:int,
  ws_opcode:int,
  ws_mask_bit:int,
  ws_payload_len:int
) -> int
  ensures result == 0 || (result >= 1201 && result <= 1208)
  = (af_family != 2 && af_family != 10) ||
    (af_family == 2 && sockaddr_len != 16) ||
    (af_family == 10 && sockaddr_len != 28) ? 1201 :
    (frame_bytes < 256 ? 1202 :
    (host_valid != 1 || port < 1 || port > 65535 || backlog < 1 || backlog > 4096 || reuseaddr_ok != 1 ? 1203 :
    (http_status != 200 && http_status != 101 ? 1204 :
    (header_crlf_ok != 1 || content_len_ok != 1 ? 1205 :
    (keepalive_ok != 0 && keepalive_ok != 1 ? 1206 :
    ((http_status == 101 && (ws_upgrade_ok != 1 || ws_key_len != 24)) ||
     (http_status == 200 && ws_upgrade_ok != 0) ? 1207 :
    (http_status == 101 &&
      ((ws_opcode != 1 && ws_opcode != 2 && ws_opcode != 8 && ws_opcode != 9 && ws_opcode != 10) ||
       (ws_mask_bit != 0 && ws_mask_bit != 1) ||
       ws_payload_len < 0 || ws_payload_len > 1048576) ? 1208 : 0)))))));
