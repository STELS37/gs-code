// tools/slteshka-notification/slteshka_notification_daemon.gs
// DE2-SLTESHA-NOTIFICATION-HTTP-DAEMON-AND-SHADOW-V1 (salts=133101..133120)
// Standalone zero-libc pure-GS HTTP/1.1 daemon for slteshka-ms-notification-service-1
// (Java baseline on de2: 367.6 MiB / 1.5 GiB RAM, 23.94%, CPU 0.15%).
//
// Routes (exact parity with tools/slteshka-notification/slteshka_notification_core.gs):
//   1 = GET  /api/notification/status         -> {"service":"notification-service","status":"up","pollingEnabled":false|true}
//   2 = GET  /api/v1/notification/status      -> alias of (1)
//   3 = POST /api/main/sendNotification       -> StaffNotificationController (markdown forced false)
//   4 = POST /internal/notifications/messages -> OutboundMessageController (never echoes text)
//
// Protections:
//   - SO_REUSEADDR=1 on listener
//   - SO_RCVTIMEO=1s + SO_SNDTIMEO=1s on every client socket (slow-client guard)
//   - RFC 9112 framing check: CL+TE -> 400, >65536 body -> 413, negative CL -> 400
//   - Guaranteed sys_close(cfd) on every path (FD_DELTA=0)
//
// Usage:
//   slteshka_notification_daemon.elf --selftest
//   slteshka_notification_daemon.elf <port> <max_req> [polling_enabled_0_or_1]

/// Reads an unsigned byte (0..255) from buffer b at offset off.
effect(mmap) fn nd_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes a single masked byte into buffer b at offset off.
effect(mmap) fn nd_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// Writes a 16-bit little-endian integer into buffer b at offset off.
effect(mmap) fn nd_p16_le(b:int, o:int, v:int) -> int = nd_sb(b, o, v) + nd_sb(b, o + 1, v >> 8);
/// Writes a 16-bit big-endian integer into buffer b at offset off.
effect(mmap) fn nd_p16_be(b:int, o:int, v:int) -> int = nd_sb(b, o, v >> 8) + nd_sb(b, o + 1, v);
/// Writes a 32-bit little-endian integer into buffer b at offset off.
effect(mmap) fn nd_p32_le(b:int, o:int, v:int) -> int =
  nd_sb(b, o, v) + nd_sb(b, o + 1, v >> 8) + nd_sb(b, o + 2, v >> 16) + nd_sb(b, o + 3, v >> 24);
/// Writes a 64-bit little-endian integer into buffer b at offset off.
effect(mmap) fn nd_p64_le(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v);
/// Reads a 64-bit little-endian integer from buffer b at offset off.
effect(mmap) fn nd_g64_le(b:int, o:int) -> int = buf_u64(b, o);

/// Returns the arena base offset for the daemon salt buffer.
fn nd_salt_base() -> int = 133101;
/// Returns the maximum allowed HTTP request body size.
fn nd_max_body() -> int = 65536;
/// Returns the maximum allowed notification message payload size.
fn nd_max_msg() -> int = 4000;
/// Converts an uppercase ASCII byte to lowercase.
fn nd_lower(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;
/// Returns non-zero if a byte is an ASCII decimal digit ('0'..'9').
fn nd_is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

// --- Method matching: 1=GET, 2=POST, 4=PUT, 8=DELETE, 16=PATCH, 0=other ---
/// Checks whether the HTTP request line starts with the expected method.
effect(mmap) fn nd_match_method(buf:int, rlen:int) -> int =
  (rlen >= 4 && nd_ub(buf, 0) == 71 && nd_ub(buf, 1) == 69 && nd_ub(buf, 2) == 84 && nd_ub(buf, 3) == 32) ? 1 :
  (rlen >= 5 && nd_ub(buf, 0) == 80 && nd_ub(buf, 1) == 79 && nd_ub(buf, 2) == 83 && nd_ub(buf, 3) == 84 && nd_ub(buf, 4) == 32) ? 2 :
  (rlen >= 4 && nd_ub(buf, 0) == 80 && nd_ub(buf, 1) == 85 && nd_ub(buf, 2) == 84 && nd_ub(buf, 3) == 32) ? 4 :
  (rlen >= 7 && nd_ub(buf, 0) == 68 && nd_ub(buf, 1) == 69 && nd_ub(buf, 2) == 76 && nd_ub(buf, 3) == 69 && nd_ub(buf, 4) == 84 && nd_ub(buf, 5) == 69 && nd_ub(buf, 6) == 32) ? 8 :
  (rlen >= 6 && nd_ub(buf, 0) == 80 && nd_ub(buf, 1) == 65 && nd_ub(buf, 2) == 84 && nd_ub(buf, 3) == 67 && nd_ub(buf, 4) == 72 && nd_ub(buf, 5) == 32) ? 16 :
  (rlen >= 5 && nd_ub(buf, 0) == 72 && nd_ub(buf, 1) == 69 && nd_ub(buf, 2) == 65 && nd_ub(buf, 3) == 68 && nd_ub(buf, 4) == 32) ? 32 : 0;

// --- Find byte in [start, end) -> index or -1 ---
/// Scans one step for the first occurrence of byte ch in a buffer slice.
effect(mmap) fn nd_find_byte_s(acc:int, i:int, ctx:int) -> int =
  acc >= 0 ? acc : (
    let buf = nd_g64_le(ctx, 0) in
    let start = nd_g64_le(ctx, 8) in
    let target = nd_g64_le(ctx, 16) in
    nd_ub(buf, start + i) == target ? (start + i) : (0 - 1)
  );

/// Returns the index of byte ch within [off, off+len), or -1 if absent.
effect(mmap) fn nd_find_byte(buf:int, start:int, end:int, target:int, ctx:int) -> int =
  end <= start ? (0 - 1) : (
    let _c = nd_p64_le(ctx, 0, buf) + nd_p64_le(ctx, 8, start) + nd_p64_le(ctx, 16, target) in
    iterate(nd_find_byte_s, end - start, (0 - 1) + (_c & 0), ctx)
  );

// --- Find header end \r\n\r\n -> index of first \r or -1 ---
/// Scans one step for the CRLFCRLF end-of-headers marker.
effect(mmap) fn nd_find_hdr_end_s(acc:int, i:int, ctx:int) -> int =
  acc >= 0 ? acc : (
    let buf = nd_g64_le(ctx, 0) in
    (nd_ub(buf, i) == 13 && nd_ub(buf, i + 1) == 10 && nd_ub(buf, i + 2) == 13 && nd_ub(buf, i + 3) == 10) ? i : (0 - 1)
  );

/// Finds the byte offset terminating the HTTP request header block.
effect(mmap) fn nd_find_hdr_end(buf:int, rlen:int, ctx:int) -> int =
  rlen < 4 ? (0 - 1) : (
    let _c = nd_p64_le(ctx, 0, buf) in
    iterate(nd_find_hdr_end_s, rlen - 3, (0 - 1) + (_c & 0), ctx)
  );

// --- Exact ASCII path matchers ---
// /api/notification/status (len=24)
/// Checks whether the request path matches /status.
effect(mmap) fn nd_path_is_status(b:int, o:int, n:int) -> int =
  (n == 24 &&
   nd_ub(b, o) == 47 && nd_ub(b, o + 1) == 97 && nd_ub(b, o + 2) == 112 && nd_ub(b, o + 3) == 105 &&
   nd_ub(b, o + 4) == 47 && nd_ub(b, o + 5) == 110 && nd_ub(b, o + 6) == 111 && nd_ub(b, o + 7) == 116 &&
   nd_ub(b, o + 8) == 105 && nd_ub(b, o + 9) == 102 && nd_ub(b, o + 10) == 105 && nd_ub(b, o + 11) == 99 &&
   nd_ub(b, o + 12) == 97 && nd_ub(b, o + 13) == 116 && nd_ub(b, o + 14) == 105 && nd_ub(b, o + 15) == 111 &&
   nd_ub(b, o + 16) == 110 && nd_ub(b, o + 17) == 47 && nd_ub(b, o + 18) == 115 && nd_ub(b, o + 19) == 116 &&
   nd_ub(b, o + 20) == 97 && nd_ub(b, o + 21) == 116 && nd_ub(b, o + 22) == 117 && nd_ub(b, o + 23) == 115) ? 1 : 0;

// /api/v1/notification/status (len=27)
/// Checks whether the request path matches /v1/status.
effect(mmap) fn nd_path_is_status_v1(b:int, o:int, n:int) -> int =
  (n == 27 &&
   nd_ub(b, o) == 47 && nd_ub(b, o + 1) == 97 && nd_ub(b, o + 2) == 112 && nd_ub(b, o + 3) == 105 &&
   nd_ub(b, o + 4) == 47 && nd_ub(b, o + 5) == 118 && nd_ub(b, o + 6) == 49 && nd_ub(b, o + 7) == 47 &&
   nd_ub(b, o + 8) == 110 && nd_ub(b, o + 9) == 111 && nd_ub(b, o + 10) == 116 && nd_ub(b, o + 11) == 105 &&
   nd_ub(b, o + 12) == 102 && nd_ub(b, o + 13) == 105 && nd_ub(b, o + 14) == 99 && nd_ub(b, o + 15) == 97 &&
   nd_ub(b, o + 16) == 116 && nd_ub(b, o + 17) == 105 && nd_ub(b, o + 18) == 111 && nd_ub(b, o + 19) == 110 &&
   nd_ub(b, o + 20) == 47 && nd_ub(b, o + 21) == 115 && nd_ub(b, o + 22) == 116 && nd_ub(b, o + 23) == 97 &&
   nd_ub(b, o + 24) == 116 && nd_ub(b, o + 25) == 117 && nd_ub(b, o + 26) == 115) ? 1 : 0;

// /api/main/sendNotification (len=26)
/// Checks whether the request path matches the staff send endpoint.
effect(mmap) fn nd_path_is_staff_send(b:int, o:int, n:int) -> int =
  (n == 26 &&
   nd_ub(b, o) == 47 && nd_ub(b, o + 1) == 97 && nd_ub(b, o + 2) == 112 && nd_ub(b, o + 3) == 105 &&
   nd_ub(b, o + 4) == 47 && nd_ub(b, o + 5) == 109 && nd_ub(b, o + 6) == 97 && nd_ub(b, o + 7) == 105 &&
   nd_ub(b, o + 8) == 110 && nd_ub(b, o + 9) == 47 && nd_ub(b, o + 10) == 115 && nd_ub(b, o + 11) == 101 &&
   nd_ub(b, o + 12) == 110 && nd_ub(b, o + 13) == 100 && nd_ub(b, o + 14) == 78 && nd_ub(b, o + 15) == 111 &&
   nd_ub(b, o + 16) == 116 && nd_ub(b, o + 17) == 105 && nd_ub(b, o + 18) == 102 && nd_ub(b, o + 19) == 105 &&
   nd_ub(b, o + 20) == 99 && nd_ub(b, o + 21) == 97 && nd_ub(b, o + 22) == 116 && nd_ub(b, o + 23) == 105 &&
   nd_ub(b, o + 24) == 111 && nd_ub(b, o + 25) == 110) ? 1 : 0;

// /internal/notifications/messages (len=32)
/// Checks whether the request path matches the outbound notification endpoint.
effect(mmap) fn nd_path_is_outbound(b:int, o:int, n:int) -> int =
  (n == 32 &&
   nd_ub(b, o) == 47 && nd_ub(b, o + 1) == 105 && nd_ub(b, o + 2) == 110 && nd_ub(b, o + 3) == 116 &&
   nd_ub(b, o + 4) == 101 && nd_ub(b, o + 5) == 114 && nd_ub(b, o + 6) == 110 && nd_ub(b, o + 7) == 97 &&
   nd_ub(b, o + 8) == 108 && nd_ub(b, o + 9) == 47 && nd_ub(b, o + 10) == 110 && nd_ub(b, o + 11) == 111 &&
   nd_ub(b, o + 12) == 116 && nd_ub(b, o + 13) == 105 && nd_ub(b, o + 14) == 102 && nd_ub(b, o + 15) == 105 &&
   nd_ub(b, o + 16) == 99 && nd_ub(b, o + 17) == 97 && nd_ub(b, o + 18) == 116 && nd_ub(b, o + 19) == 105 &&
   nd_ub(b, o + 20) == 111 && nd_ub(b, o + 21) == 110 && nd_ub(b, o + 22) == 115 && nd_ub(b, o + 23) == 47 &&
   nd_ub(b, o + 24) == 109 && nd_ub(b, o + 25) == 101 && nd_ub(b, o + 26) == 115 && nd_ub(b, o + 27) == 115 &&
   nd_ub(b, o + 28) == 97 && nd_ub(b, o + 29) == 103 && nd_ub(b, o + 30) == 101 && nd_ub(b, o + 31) == 115) ? 1 : 0;

// /actuator/health (len=16)
/// Checks whether the request path matches /actuator/health.
effect(mmap) fn nd_path_is_actuator_health(b:int, o:int, n:int) -> int =
  (n == 16 &&
   nd_ub(b, o + 0) == 47 && nd_ub(b, o + 1) == 97 && nd_ub(b, o + 2) == 99 && nd_ub(b, o + 3) == 116 && nd_ub(b, o + 4) == 117 && nd_ub(b, o + 5) == 97 && nd_ub(b, o + 6) == 116 && nd_ub(b, o + 7) == 111 && nd_ub(b, o + 8) == 114 && nd_ub(b, o + 9) == 47 && nd_ub(b, o + 10) == 104 && nd_ub(b, o + 11) == 101 && nd_ub(b, o + 12) == 97 && nd_ub(b, o + 13) == 108 && nd_ub(b, o + 14) == 116 && nd_ub(b, o + 15) == 104) ? 1 : 0;

// Route ID: 1=status, 2=status_v1, 3=sendNotification, 4=outbound, 5=actuator_health, 0=unknown
/// Maps a parsed HTTP request path to its internal route identifier.
effect(mmap) fn nd_route_id(b:int, o:int, n:int) -> int =
  nd_path_is_actuator_health(b, o, n) == 1 ? 5 :
  nd_path_is_status(b, o, n) == 1 ? 1 :
  nd_path_is_status_v1(b, o, n) == 1 ? 2 :
  nd_path_is_staff_send(b, o, n) == 1 ? 3 :
  nd_path_is_outbound(b, o, n) == 1 ? 4 : 0;

// --- Case-insensitive Content-Length & Transfer-Encoding scanner ---
/// Checks whether a header line name matches Content-Length case-insensitively.
effect(mmap) fn nd_hdr_is_cl(b:int, o:int) -> int =
  (nd_lower(nd_ub(b, o)) == 99 && nd_lower(nd_ub(b, o + 1)) == 111 && nd_lower(nd_ub(b, o + 2)) == 110 &&
   nd_lower(nd_ub(b, o + 3)) == 116 && nd_lower(nd_ub(b, o + 4)) == 101 && nd_lower(nd_ub(b, o + 5)) == 110 &&
   nd_lower(nd_ub(b, o + 6)) == 116 && nd_ub(b, o + 7) == 45 &&
   nd_lower(nd_ub(b, o + 8)) == 108 && nd_lower(nd_ub(b, o + 9)) == 101 && nd_lower(nd_ub(b, o + 10)) == 110 &&
   nd_lower(nd_ub(b, o + 11)) == 103 && nd_lower(nd_ub(b, o + 12)) == 116 && nd_lower(nd_ub(b, o + 13)) == 104 &&
   nd_ub(b, o + 14) == 58) ? 1 : 0;

/// Checks whether a header line name matches Transfer-Encoding case-insensitively.
effect(mmap) fn nd_hdr_is_te(b:int, o:int) -> int =
  (nd_lower(nd_ub(b, o)) == 116 && nd_lower(nd_ub(b, o + 1)) == 114 && nd_lower(nd_ub(b, o + 2)) == 97 &&
   nd_lower(nd_ub(b, o + 3)) == 110 && nd_lower(nd_ub(b, o + 4)) == 115 && nd_lower(nd_ub(b, o + 5)) == 102 &&
   nd_lower(nd_ub(b, o + 6)) == 101 && nd_lower(nd_ub(b, o + 7)) == 114 && nd_ub(b, o + 8) == 45 &&
   nd_lower(nd_ub(b, o + 9)) == 101 && nd_lower(nd_ub(b, o + 10)) == 110 && nd_lower(nd_ub(b, o + 11)) == 99 &&
   nd_lower(nd_ub(b, o + 12)) == 111 && nd_lower(nd_ub(b, o + 13)) == 100 && nd_lower(nd_ub(b, o + 14)) == 105 &&
   nd_lower(nd_ub(b, o + 15)) == 110 && nd_lower(nd_ub(b, o + 16)) == 103 && nd_ub(b, o + 17) == 58) ? 1 : 0;

// Parse unsigned integer after colon (skip spaces/tabs); -1 on bad/negative
/// Accumulates one decimal digit while parsing an HTTP Content-Length value.
effect(mmap) fn nd_parse_uint_s(acc:int, i:int, ctx:int) -> int =
  let done = nd_g64_le(ctx, 16) in
  done != 0 ? acc : (
    let buf = nd_g64_le(ctx, 0) in
    let pos = nd_g64_le(ctx, 8) + i in
    let c = nd_ub(buf, pos) in
    (c == 32 || c == 9) ? (acc < 0 ? acc : (let _d = nd_p64_le(ctx, 16, 1) in acc + (_d & 0))) :
    (c == 13 || c == 10) ? (let _d = nd_p64_le(ctx, 16, 1) in acc + (_d & 0)) :
    nd_is_digit(c) == 1 ? ((acc < 0 ? 0 : acc) * 10 + (c - 48)) :
    (let _d = nd_p64_le(ctx, 16, 1) in (0 - 1) + (_d & 0))
  );

// Scan header lines for CL/TE into ctx: +24=has_cl, +32=has_te, +40=cl_count, +48=cl_val
/// Scans one HTTP header line for framing headers (CL/TE).
effect(mmap) fn nd_scan_hdr_s(acc:int, i:int, ctx:int) -> int =
  let buf = nd_g64_le(ctx, 0) in
  let hlen = nd_g64_le(ctx, 8) in
  i >= hlen ? acc : (
    let is_start = (i == 0 || nd_ub(buf, i - 1) == 10) ? 1 : 0 in
    is_start == 0 ? acc : (
      (i + 15 <= hlen && nd_hdr_is_cl(buf, i) == 1) ? (
        let hc = nd_g64_le(ctx, 40) + 1 in
        let pctx = nd_g64_le(ctx, 56) in
        let _pc = nd_p64_le(pctx, 0, buf) + nd_p64_le(pctx, 8, i + 15) + nd_p64_le(pctx, 16, 0) in
        let cv = iterate(nd_parse_uint_s, 16, (0 - 1) + (_pc & 0), pctx) in
        let _s = nd_p64_le(ctx, 24, 1) + nd_p64_le(ctx, 40, hc) + nd_p64_le(ctx, 48, cv) in
        acc + (_s & 0)
      ) : (i + 18 <= hlen && nd_hdr_is_te(buf, i) == 1) ? (
        let _s = nd_p64_le(ctx, 32, 1) in
        acc + (_s & 0)
      ) : acc
    )
  );

/// Validates HTTP request framing and rejects ambiguous CL/TE requests.
fn nd_check_framing(has_cl:int, has_te:int, cl_count:int, cl_val:int) -> int =
  (has_cl != 0 && has_te != 0) ? 400 :
  (cl_count > 1) ? 400 :
  (has_cl != 0 && cl_val < 0) ? 400 :
  (has_cl != 0 && cl_val > nd_max_body()) ? 413 : 0;

// --- Set SO_RCVTIMEO (20) & SO_SNDTIMEO (21) ---
/// Configures send/receive timeouts on an accepted client socket.
effect(net_tcp, mmap) fn nd_set_sock_timeo(fd:int, tv:int, secs:int, usecs:int) -> int =
  let u0 = nd_p64_le(tv, 0, secs) in
  let u1 = nd_p64_le(tv, 8, usecs) in
  let r1 = sys_setsockopt(fd, 1, 20, tv + ((u0 + u1) & 0), 16) in
  let r2 = sys_setsockopt(fd, 1, 21, tv + ((u0 + u1) & 0), 16) in
  (r1 + r2) & 0;

// --- Send HTTP/1.1 JSON response (always Connection: close) ---
// write_all loop with EINTR (-4) and EAGAIN (-11) retry, fail-closed
/// Writes remaining response bytes in one retry step to the client fd.
effect(net_tcp, write, mmap) fn nd_write_all_step(acc:int, i:int, wctx:int) -> int =
  let done = nd_g64_le(wctx, 24) in
  let total = nd_g64_le(wctx, 16) in
  (done != 0 || acc >= total) ? acc : (
    let cfd = nd_g64_le(wctx, 0) in
    let buf = nd_g64_le(wctx, 8) in
    let nw = sys_write(cfd, buf + acc, total - acc) in
    (nw == (0 - 4) || nw == (0 - 11)) ? (acc + (i & 0)) :
    nw <= 0 ? (let _d = nd_p64_le(wctx, 24, 1) in acc + (_d & 0)) :
    (acc + nw)
  );

/// Writes an entire response buffer to a file descriptor, handling short writes.
effect(net_tcp, write, mmap) fn nd_write_all(cfd:int, buf:int, total:int, wctx:int) -> int =
  let _w = nd_p64_le(wctx, 0, cfd) + nd_p64_le(wctx, 8, buf) + nd_p64_le(wctx, 16, total) + nd_p64_le(wctx, 24, 0) in
  let sent = iterate(nd_write_all_step, 64, 0 + (_w & 0), wctx) in
  sent == total ? 0 : 1;

/// Formats and sends an HTTP status line and body response to the client.
effect(net_tcp, write, mmap) fn nd_send_resp(cfd:int, code:int, polling:int, mem:int) -> int =
  let wctx = mem + 65024 in
  let out = mem + 65536 in
  code == 206 ? (
    let _p = nd_p64_le(out, 0, 3543824036068086856) + nd_p64_le(out, 8, 957946345412375072) + nd_p64_le(out, 16, 8389754706581209866) + nd_p64_le(out, 24, 6998658028286858285) + nd_p64_le(out, 32, 7598805550879240304) + nd_p64_le(out, 40, 8299681588882402927) + nd_p64_le(out, 48, 8026027408184930928) + nd_p64_le(out, 56, 7022647164135175279) + nd_p64_le(out, 64, 7650264974697328500) + nd_p64_le(out, 72, 7957652777041031027) + nd_p64_le(out, 80, 4210425200352912750) + nd_p64_le(out, 88, 724346661541536544) + nd_p64_le(out, 96, 3275364211029339971) + nd_p64_le(out, 104, 2322283407023695180) + buf_set_byte(out, 112, 52) + buf_set_byte(out, 113, 57) + buf_set_byte(out, 114, 13) + buf_set_byte(out, 115, 10) + buf_set_byte(out, 116, 13) + buf_set_byte(out, 117, 10) in
    nd_write_all(cfd, out + (_p & 0), 118, wctx)
  ) :
  code == 205 ? (
    let _p = nd_p64_le(out, 0, 3543824036068086856) + nd_p64_le(out, 8, 957946345412375072) + nd_p64_le(out, 16, 8389754706581209866) + nd_p64_le(out, 24, 6998658028286858285) + nd_p64_le(out, 32, 7598805550879240304) + nd_p64_le(out, 40, 8299681588882402927) + nd_p64_le(out, 48, 8026027408184930928) + nd_p64_le(out, 56, 7022647164135175279) + nd_p64_le(out, 64, 7650264974697328500) + nd_p64_le(out, 72, 7957652777041031027) + nd_p64_le(out, 80, 4210425200352912750) + nd_p64_le(out, 88, 724346661541536544) + nd_p64_le(out, 96, 3275364211029339971) + nd_p64_le(out, 104, 2322283407023695180) + nd_p64_le(out, 112, 2484590670544451892) + nd_p64_le(out, 120, 4189037551708894323) + nd_p64_le(out, 128, 8243595215874577698) + nd_p64_le(out, 136, 2475636339810268527) + nd_p64_le(out, 144, 8319104461506505068) + nd_p64_le(out, 152, 7594301959987932194) + buf_set_byte(out, 160, 110) + buf_set_byte(out, 161, 101) + buf_set_byte(out, 162, 115) + buf_set_byte(out, 163, 115) + buf_set_byte(out, 164, 34) + buf_set_byte(out, 165, 93) + buf_set_byte(out, 166, 125) in
    nd_write_all(cfd, out + (_p & 0), 167, wctx)
  ) :
  code == 201 ? (
    let _p = nd_p64_le(out, 0, 3543824036068086856) + nd_p64_le(out, 8, 957946345412375072) + nd_p64_le(out, 16, 8389754706581209866) + nd_p64_le(out, 24, 6998658028286858285) + nd_p64_le(out, 32, 7598805550879240304) + nd_p64_le(out, 40, 4282482837169335919) + nd_p64_le(out, 48, 4428275880126670947) + nd_p64_le(out, 56, 4830688085237191765) + nd_p64_le(out, 64, 8028075781016940143) + nd_p64_le(out, 72, 7310309131462654574) + nd_p64_le(out, 80, 7954892334481738253) + nd_p64_le(out, 88, 7526754601086496116) + nd_p64_le(out, 96, 724246166869844026) + nd_p64_le(out, 104, 7163386916009878139) + nd_p64_le(out, 112, 7598820990092190309) + nd_p64_le(out, 120, 7957695015157983590) + nd_p64_le(out, 128, 7305798977971385133) + nd_p64_le(out, 136, 8463496752511724578) + nd_p64_le(out, 144, 3180227935264711283) + nd_p64_le(out, 152, 7453010347741376546) + nd_p64_le(out, 160, 2478217211142041157) + nd_p64_le(out, 168, 755871858882078266) in
    nd_write_all(cfd, out + (_p & 0), 176, wctx)
  ) :
  code == 202 ? (
    let _p = nd_p64_le(out, 0, 3543824036068086856) + nd_p64_le(out, 8, 957946345412375072) + nd_p64_le(out, 16, 8389754706581209866) + nd_p64_le(out, 24, 6998658028286858285) + nd_p64_le(out, 32, 7598805550879240304) + nd_p64_le(out, 40, 4282482837169335919) + nd_p64_le(out, 48, 4428275880126670947) + nd_p64_le(out, 56, 4830688085237191765) + nd_p64_le(out, 64, 8028075781016940143) + nd_p64_le(out, 72, 7310309131462654574) + nd_p64_le(out, 80, 7954892334481738253) + nd_p64_le(out, 88, 7526754601086496116) + nd_p64_le(out, 96, 724246166853066810) + nd_p64_le(out, 104, 7163386916009878139) + nd_p64_le(out, 112, 7598820990092190309) + nd_p64_le(out, 120, 7957695015157983590) + nd_p64_le(out, 128, 7305798977971385133) + nd_p64_le(out, 136, 8463496752511724578) + nd_p64_le(out, 144, 3180227935264711283) + nd_p64_le(out, 152, 7453010347741376546) + nd_p64_le(out, 160, 2478217211142041157) + buf_set_byte(out, 168, 58) + buf_set_byte(out, 169, 116) + buf_set_byte(out, 170, 114) + buf_set_byte(out, 171, 117) + buf_set_byte(out, 172, 101) + buf_set_byte(out, 173, 125) + buf_set_byte(out, 174, 10) in
    nd_write_all(cfd, out + (_p & 0), 175, wctx)
  ) :
  code == 203 ? (
    let _p = nd_p64_le(out, 0, 3543824036068086856) + nd_p64_le(out, 8, 957946345412375072) + nd_p64_le(out, 16, 8389754706581209866) + nd_p64_le(out, 24, 6998658028286858285) + nd_p64_le(out, 32, 7598805550879240304) + nd_p64_le(out, 40, 4282482837169335919) + nd_p64_le(out, 48, 4428275880126670947) + nd_p64_le(out, 56, 4830688085237191765) + nd_p64_le(out, 64, 8028075781016940143) + nd_p64_le(out, 72, 7310309131462654574) + nd_p64_le(out, 80, 7954892334481738253) + nd_p64_le(out, 88, 7526754601086496116) + nd_p64_le(out, 96, 724246166836158522) + nd_p64_le(out, 104, 8319683848551211643) + nd_p64_le(out, 112, 7215378138479606306) + nd_p64_le(out, 120, 7161042515576058977) + nd_p64_le(out, 128, 3180214673784989027) + nd_p64_le(out, 136, 8606207825571573026) + nd_p64_le(out, 144, 7310305785735160430) + buf_set_byte(out, 152, 125) + buf_set_byte(out, 153, 10) in
    nd_write_all(cfd, out + (_p & 0), 154, wctx)
  ) :
  code == 204 ? (
    let _p = nd_p64_le(out, 0, 3543824036068086856) + nd_p64_le(out, 8, 957946345412375072) + nd_p64_le(out, 16, 8389754706581209866) + nd_p64_le(out, 24, 6998658028286858285) + nd_p64_le(out, 32, 7598805550879240304) + nd_p64_le(out, 40, 4282482837169335919) + nd_p64_le(out, 48, 4428275880126670947) + nd_p64_le(out, 56, 4830688085237191765) + nd_p64_le(out, 64, 8028075781016940143) + nd_p64_le(out, 72, 7310309131462654574) + nd_p64_le(out, 80, 7954892334481738253) + nd_p64_le(out, 88, 7526754601086496116) + nd_p64_le(out, 96, 724246166987087930) + nd_p64_le(out, 104, 7311146959361024635) + nd_p64_le(out, 112, 8462954442816513394) + nd_p64_le(out, 120, 7022083123460582501) + nd_p64_le(out, 128, 3184390330913482087) + nd_p64_le(out, 136, 2480473362059846690) + nd_p64_le(out, 144, 9016897421446423098) + buf_set_byte(out, 152, 10) in
    nd_write_all(cfd, out + (_p & 0), 153, wctx)
  ) :
  code == 400 ? (
    let _p = nd_p64_le(out, 0, 3543824036068086856) + nd_p64_le(out, 8, 7233135182548579360) + nd_p64_le(out, 16, 8391162085809410592) + nd_p64_le(out, 24, 7954892334481738253) + nd_p64_le(out, 32, 2322280091609214324) + nd_p64_le(out, 40, 8386093285582598241) + nd_p64_le(out, 48, 7957705966486450025) + nd_p64_le(out, 56, 7162252202994764301) + nd_p64_le(out, 64, 7810121614123559284) + nd_p64_le(out, 72, 7957652777040442223) + nd_p64_le(out, 80, 7954848074930480500) + nd_p64_le(out, 88, 951440535282283623) + nd_p64_le(out, 96, 8246765066436349194) + nd_p64_le(out, 104, 7233170375677473391) + nd_p64_le(out, 112, 8391162085809418847) + buf_set_byte(out, 120, 34) + buf_set_byte(out, 121, 125) + buf_set_byte(out, 122, 10) in
    nd_write_all(cfd, out + (_p & 0), 123, wctx)
  ) :
  code == 404 ? (
    let _p = nd_p64_le(out, 0, 3543824036068086856) + nd_p64_le(out, 8, 8390010531036017696) + nd_p64_le(out, 16, 724345540655924768) + nd_p64_le(out, 24, 3275364211029339971) + nd_p64_le(out, 32, 8097789040170924372) + nd_p64_le(out, 40, 8028075772393122928) + nd_p64_le(out, 48, 724356540033281902) + nd_p64_le(out, 56, 7598807758576447299) + nd_p64_le(out, 64, 8317986209774857839) + nd_p64_le(out, 72, 7310589519274315109) + nd_p64_le(out, 80, 8387794212349637742) + nd_p64_le(out, 88, 939577981500668520) + nd_p64_le(out, 96, 8245935278387264266) + nd_p64_le(out, 104, 7376742736594090530) + buf_set_byte(out, 112, 111) + buf_set_byte(out, 113, 117) + buf_set_byte(out, 114, 110) + buf_set_byte(out, 115, 100) + buf_set_byte(out, 116, 34) + buf_set_byte(out, 117, 125) + buf_set_byte(out, 118, 10) in
    nd_write_all(cfd, out + (_p & 0), 119, wctx)
  ) :
  code == 405 ? (
    let _p = nd_p64_le(out, 0, 3543824036068086856) + nd_p64_le(out, 8, 8387194681774060576) + nd_p64_le(out, 16, 2338616487853715304) + nd_p64_le(out, 24, 965007783809018945) + nd_p64_le(out, 32, 8389754706581209866) + nd_p64_le(out, 40, 6998658028286858285) + nd_p64_le(out, 48, 7598805550879240304) + nd_p64_le(out, 56, 967833511424650863) + nd_p64_le(out, 64, 8386658456067588874) + nd_p64_le(out, 72, 8028901225765171049) + nd_p64_le(out, 80, 8389765489559954803) + nd_p64_le(out, 88, 7453005811199274597) + nd_p64_le(out, 96, 724289210730309748) + nd_p64_le(out, 104, 8030606864250767885) + nd_p64_le(out, 112, 7526752396643017330) + nd_p64_le(out, 120, 7016454766408459375) + nd_p64_le(out, 128, 9016879790907419756) + buf_set_byte(out, 136, 10) in
    nd_write_all(cfd, out + (_p & 0), 137, wctx)
  ) :
  code == 413 ? (
    let _p = nd_p64_le(out, 0, 3543824036068086856) + nd_p64_le(out, 8, 8746360050558252064) + nd_p64_le(out, 16, 8029729158724677484) + nd_p64_le(out, 24, 724346610051533856) + nd_p64_le(out, 32, 3275364211029339971) + nd_p64_le(out, 40, 8097789040170924372) + nd_p64_le(out, 48, 8028075772393122928) + nd_p64_le(out, 56, 724356540033281902) + nd_p64_le(out, 64, 7598807758576447299) + nd_p64_le(out, 72, 8317986209774857839) + nd_p64_le(out, 80, 7310589519274315109) + nd_p64_le(out, 88, 8387794212349637742) + nd_p64_le(out, 96, 939577972927511144) + nd_p64_le(out, 104, 8245935278387264266) + nd_p64_le(out, 112, 8028925695094831650) + nd_p64_le(out, 120, 7809082803368191073) + buf_set_byte(out, 128, 97) + buf_set_byte(out, 129, 114) + buf_set_byte(out, 130, 103) + buf_set_byte(out, 131, 101) + buf_set_byte(out, 132, 34) + buf_set_byte(out, 133, 125) + buf_set_byte(out, 134, 10) in
    nd_write_all(cfd, out + (_p & 0), 135, wctx)
  ) :
  (
    let _p = nd_p64_le(out, 0, 3543824036068086856) + nd_p64_le(out, 8, 8171027397268747296) + nd_p64_le(out, 16, 7883925121058170229) + nd_p64_le(out, 24, 8017262814554320741) + nd_p64_le(out, 32, 8742662754724574318) + nd_p64_le(out, 40, 7813868915942647152) + nd_p64_le(out, 48, 3417791665935573865) + nd_p64_le(out, 56, 8017262814453265258) + nd_p64_le(out, 64, 7957695015191670382) + nd_p64_le(out, 72, 965304617537839162) + nd_p64_le(out, 80, 8389754706581209866) + nd_p64_le(out, 88, 4208741839360314413) + nd_p64_le(out, 96, 8865913153254863392) + nd_p64_le(out, 104, 4189036426395018530) + nd_p64_le(out, 112, 8391162085809418786) + nd_p64_le(out, 120, 8391735962092794975) + buf_set_byte(out, 128, 34) + buf_set_byte(out, 129, 125) + buf_set_byte(out, 130, 10) in
    nd_write_all(cfd, out + (_p & 0), 131, wctx)
  );

// --- Decide response code for a parsed request ---
/// Evaluates route, framing, and method to select the HTTP response decision.
effect(mmap) fn nd_decide(req:int, rlen:int, mem:int, polling:int) -> int =
  let ctx = mem + 38912 in
  let hctx = mem + 39168 in
  let pctx = mem + 39424 in
  let method = nd_match_method(req, rlen) in
  let sp1 = method == 1 ? 3 : (method == 2 ? 4 : (method == 4 ? 3 : (method == 8 ? 6 : (method == 16 ? 5 : (method == 32 ? 4 : (0 - 1)))))) in
  let sp2 = sp1 >= 0 ? nd_find_byte(req, sp1 + 1, rlen, 32, ctx) : (0 - 1) in
  let hend = nd_find_hdr_end(req, rlen, ctx) in
  (method == 0 || sp2 <= sp1 + 1 || hend < 0) ? 400 : (
    let path_off = sp1 + 1 in
    let path_len = sp2 - path_off in
    let rid = nd_route_id(req, path_off, path_len) in
    rid == 0 ? 404 : (
      let allowed = rid == 5 ? 33 : ((rid == 1 || rid == 2) ? 1 : 2) in
      (allowed & method) == 0 ? 405 : (
        let _hi = nd_p64_le(hctx, 0, req) + nd_p64_le(hctx, 8, hend) +
                  nd_p64_le(hctx, 24, 0) + nd_p64_le(hctx, 32, 0) +
                  nd_p64_le(hctx, 40, 0) + nd_p64_le(hctx, 48, 0) +
                  nd_p64_le(hctx, 56, pctx) in
        let _sh = iterate(nd_scan_hdr_s, hend, 0 + (_hi & 0), hctx) in
        let has_cl = nd_g64_le(hctx, 24) in
        let has_te = nd_g64_le(hctx, 32) in
        let cl_cnt = nd_g64_le(hctx, 40) in
        let cl_val = nd_g64_le(hctx, 48) in
        let fcode = nd_check_framing(has_cl, has_te, cl_cnt, cl_val + (_sh & 0)) in
        fcode != 0 ? fcode : (
          rid == 5 ? (method == 32 ? 206 : 205) : (rid == 1 || rid == 2) ? (polling == 1 ? 202 : 201) : (
            let body_avail = rlen - (hend + 4) in
            let eff_len = has_cl == 1 ? cl_val : body_avail in
            (eff_len <= 0 || eff_len > nd_max_msg()) ? 400 : (rid == 3 ? 203 : 204)
          )
        )
      )
    )
  );

// --- Handle one accepted connection (always closes cfd) ---
effect(net_tcp, read, mmap)
/// Reads one chunk of an incoming HTTP request into the connection buffer.
fn nd_read_req_step(acc:int, i:int, rctx:int) -> int =
  let done = nd_g64_le(rctx, 16) in
  done != 0 ? acc : (
    let cfd = nd_g64_le(rctx, 0) in
    let req = nd_g64_le(rctx, 8) in
    let rem = 32768 - acc in
    rem <= 0 ? (let _d = nd_p64_le(rctx, 16, 1) in acc + (_d & 0)) : (
      let nr = sys_read(cfd, req + acc, rem) in
      nr == (0 - 11) || nr == (0 - 110) ? (
        let _d = nd_p64_le(rctx, 16, 2) in
        acc + (_d & 0) + (i & 0)
      ) : nr <= 0 ? (
        let _d = nd_p64_le(rctx, 16, 1) in
        acc + (_d & 0)
      ) : (
        let ntot = acc + nr in
        let hdr_end = nd_find_hdr_end(req, ntot, req + 39808) in
        let _d = hdr_end >= 0 ? nd_p64_le(rctx, 16, 1) : 0 in
        ntot + (_d & 0)
      )
    )
  );

effect(net_tcp, read, write, close, mmap)
/// Reads, validates, dispatches, and responds to one client HTTP connection.
fn nd_handle_conn(cfd:int, mem:int, polling:int) -> int =
  let req = mem in
  let tv = mem + 39680 in
  let rctx = mem + 39936 in
  let _to = nd_set_sock_timeo(cfd, tv, 1, 0) in
  let _rc = nd_p64_le(rctx, 0, cfd) + nd_p64_le(rctx, 8, req) + nd_p64_le(rctx, 16, 0) in
  let rlen = iterate(nd_read_req_step, 16, 0 + ((_to + _rc) & 0), rctx) in
  let to = nd_g64_le(rctx, 16) == 2 ? 1 : 0 in
  let code = (rlen == 0 && to == 1) ? 408 :
             (rlen <= 0 ? 400 : nd_decide(req, rlen, mem, polling)) in
  let _sr = nd_send_resp(cfd, code, polling, mem) in
  sys_close(cfd + (_sr & 0));

/// Installs SIG_IGN for SIGPIPE so client disconnects do not terminate the daemon.
effect(mmap, proc) fn nd_ignore_sigpipe(act:int) -> int =
  let a = (nd_p64_le(act, 0, 1) + nd_p64_le(act, 8, 0) + nd_p64_le(act, 16, 0) + nd_p64_le(act, 24, 0)) & 0 in
  sys_rt_sigaction(13, act + a, 0, 8);

effect(net_tcp, read, write, close, mmap)
/// Accepts and serves one incoming client connection in the serve loop.
fn nd_accept_step(acc:int, i:int, sctx:int) -> int =
  nd_g64_le(sctx, 24) != 0 ? acc : (
    let lfd = nd_g64_le(sctx, 0) in
    let mem = nd_g64_le(sctx, 8) in
    let polling = nd_g64_le(sctx, 16) in
    let cfd = sys_accept(lfd, 0, 0) in
    cfd == (0 - 4) ? (
      let _d = nd_p64_le(sctx, 24, 1) in
      acc + (_d & 0) + (i & 0)
    ) : cfd < 0 ? acc : (
      let _h = nd_handle_conn(cfd, mem, polling) in
      acc + 1 + ((_h + i) & 0)
    )
  );

effect(net_tcp, read, write, close, mmap, proc)
/// Binds the listening socket and runs the notification HTTP accept loop.
fn nd_serve(mem:int, port:int, max_req:int, polling:int) -> int =
  let sa = mem + 40960 in
  let opt = mem + 41024 in
  let sctx = mem + 41216 in
  let _sig = nd_ignore_sigpipe(mem + 40832) in
  let _f = nd_p16_le(sa, 0, 2) in
  let _p = nd_p16_be(sa, 2, port) in
  let _i = nd_sb(sa, 4, 127) + nd_sb(sa, 5, 0) + nd_sb(sa, 6, 0) + nd_sb(sa, 7, 1) in
  let lfd = sys_socket(2, 1, 0 + ((_sig + _f + _p + _i) & 0)) in
  let _o = nd_p32_le(opt, 0, 1) in
  let _so = lfd >= 0 ? sys_setsockopt(lfd, 1, 2, opt + (_o & 0), 4) : 0 in
  let br = lfd >= 0 ? sys_bind(lfd, sa, 16 + (_so & 0)) : (0 - 1) in
  let lr = br == 0 ? sys_listen(lfd, 64) : (0 - 1) in
  lr != 0 ? (
    let _w = sys_write(2, "NOTIF_HTTP_BIND_FAIL\n", 21) in
    2 + (_w & 0)
  ) : (
    let _s = nd_p64_le(sctx, 0, lfd) + nd_p64_le(sctx, 8, mem) + nd_p64_le(sctx, 16, polling) + nd_p64_le(sctx, 24, 0) in
    let _wr = sys_write(1, "NOTIF_HTTP_READY\n", 17) in
    let _ac = iterate(nd_accept_step, max_req, 0 + ((_s + _wr) & 0), sctx) in
    let _cl = sys_close(lfd) in
    let _dw = nd_g64_le(sctx, 24) != 0 ? sys_write(1, "NOTIF_HTTP_DRAIN_OK\n", 20) : 0 in
    (_ac >= 0 && _cl == 0) ? (0 + (_dw & 0)) : 1
  );

// --- Self-test (no network) ---
/// Runs built-in route, framing, and parser self-tests for the daemon.
effect(mmap) fn nd_selftest() -> int =
  let t1 = nd_check_framing(1, 1, 1, 10) == 400 ? 0 : 1 in
  let t2 = nd_check_framing(1, 0, 2, 10) == 400 ? 0 : 2 in
  let t3 = nd_check_framing(1, 0, 1, 0 - 1) == 400 ? 0 : 3 in
  let t4 = nd_check_framing(1, 0, 1, 70000) == 413 ? 0 : 4 in
  let t5 = nd_check_framing(1, 0, 1, 128) == 0 ? 0 : 5 in
  let t6 = nd_max_body() == 65536 && nd_max_msg() == 4000 ? 0 : 6 in
  t1 + t2 + t3 + t4 + t5 + t6;

/// Advances one byte step while measuring a NUL-terminated C string length.
effect(mmap) fn nd_cstr_len_s(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (nd_ub(p, i) == 0 ? i : (0 - 1));

/// Compares one byte position while parsing a CLI flag argument.
effect(mmap) fn nd_parse_arg_s(acc:int, i:int, p:int) -> int =
  let c = nd_ub(p, i) in
  nd_is_digit(c) == 1 ? (acc * 10 + (c - 48)) : acc;

/// Parses a CLI argument value matching the requested flag prefix.
effect(mmap) fn nd_parse_arg(p:int) -> int =
  let n = iterate(nd_cstr_len_s, 16, (0 - 1), p) in
  n <= 0 ? 0 : iterate(nd_parse_arg_s, n, 0, p);

/// Checks whether argv contains the --selftest flag.
effect(mmap) fn nd_is_selftest(p:int) -> int =
  (nd_ub(p, 0) == 45 && nd_ub(p, 1) == 45 && nd_ub(p, 2) == 115 && nd_ub(p, 3) == 101 &&
   nd_ub(p, 4) == 108 && nd_ub(p, 5) == 102 && nd_ub(p, 10) == 0) ? 1 : 0;

effect(net_tcp, read, write, close, mmap, proc, exit_group)
/// Entry point dispatching --selftest or starting the notification HTTP daemon.
fn main() -> int =
  let mem = sys_mmap_rw(131072) in
  let argc = cli_argc() in
  (argc >= 2 && nd_is_selftest(cli_argv_ptr(1)) == 1) ? (
    let rc = nd_selftest() in
    rc == 0 ? (
      let _w = sys_write(1, "NOTIF_DAEMON_SELFTEST_OK tests=6\n", 33) in
      sys_exit(0 + (_w & 0))
    ) : sys_exit(rc)
  ) : argc >= 3 ? (
    let port = nd_parse_arg(cli_argv_ptr(1)) in
    let max_req = nd_parse_arg(cli_argv_ptr(2)) in
    let polling = argc >= 4 ? (nd_parse_arg(cli_argv_ptr(3)) == 1 ? 1 : 0) : 0 in
    let rc = nd_serve(mem, port, max_req, polling) in
    sys_exit(rc)
  ) : (
    let _w = sys_write(2, "USAGE: daemon --selftest | <port> <max_req> [0|1]\n", 50) in
    sys_exit(2 + (_w & 0))
  );
