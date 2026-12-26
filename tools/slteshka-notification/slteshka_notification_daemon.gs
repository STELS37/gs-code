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

effect(mmap) fn nd_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn nd_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
effect(mmap) fn nd_p16_le(b:int, o:int, v:int) -> int = nd_sb(b, o, v) + nd_sb(b, o + 1, v >> 8);
effect(mmap) fn nd_p16_be(b:int, o:int, v:int) -> int = nd_sb(b, o, v >> 8) + nd_sb(b, o + 1, v);
effect(mmap) fn nd_p32_le(b:int, o:int, v:int) -> int =
  nd_sb(b, o, v) + nd_sb(b, o + 1, v >> 8) + nd_sb(b, o + 2, v >> 16) + nd_sb(b, o + 3, v >> 24);
effect(mmap) fn nd_p64_le(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v);
effect(mmap) fn nd_g64_le(b:int, o:int) -> int = buf_u64(b, o);

fn nd_salt_base() -> int = 133101;
fn nd_max_body() -> int = 65536;
fn nd_max_msg() -> int = 4000;
fn nd_lower(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;
fn nd_is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

// --- Method matching: 1=GET, 2=POST, 4=PUT, 8=DELETE, 16=PATCH, 0=other ---
effect(mmap) fn nd_match_method(buf:int, rlen:int) -> int =
  (rlen >= 4 && nd_ub(buf, 0) == 71 && nd_ub(buf, 1) == 69 && nd_ub(buf, 2) == 84 && nd_ub(buf, 3) == 32) ? 1 :
  (rlen >= 5 && nd_ub(buf, 0) == 80 && nd_ub(buf, 1) == 79 && nd_ub(buf, 2) == 83 && nd_ub(buf, 3) == 84 && nd_ub(buf, 4) == 32) ? 2 :
  (rlen >= 4 && nd_ub(buf, 0) == 80 && nd_ub(buf, 1) == 85 && nd_ub(buf, 2) == 84 && nd_ub(buf, 3) == 32) ? 4 :
  (rlen >= 7 && nd_ub(buf, 0) == 68 && nd_ub(buf, 1) == 69 && nd_ub(buf, 2) == 76 && nd_ub(buf, 3) == 69 && nd_ub(buf, 4) == 84 && nd_ub(buf, 5) == 69 && nd_ub(buf, 6) == 32) ? 8 :
  (rlen >= 6 && nd_ub(buf, 0) == 80 && nd_ub(buf, 1) == 65 && nd_ub(buf, 2) == 84 && nd_ub(buf, 3) == 67 && nd_ub(buf, 4) == 72 && nd_ub(buf, 5) == 32) ? 16 :
  (rlen >= 5 && nd_ub(buf, 0) == 72 && nd_ub(buf, 1) == 69 && nd_ub(buf, 2) == 65 && nd_ub(buf, 3) == 68 && nd_ub(buf, 4) == 32) ? 32 : 0;

// --- Find byte in [start, end) -> index or -1 ---
effect(mmap) fn nd_find_byte_s(acc:int, i:int, ctx:int) -> int =
  acc >= 0 ? acc : (
    let buf = nd_g64_le(ctx, 0) in
    let start = nd_g64_le(ctx, 8) in
    let target = nd_g64_le(ctx, 16) in
    nd_ub(buf, start + i) == target ? (start + i) : (0 - 1)
  );

effect(mmap) fn nd_find_byte(buf:int, start:int, end:int, target:int, ctx:int) -> int =
  end <= start ? (0 - 1) : (
    let _c = nd_p64_le(ctx, 0, buf) + nd_p64_le(ctx, 8, start) + nd_p64_le(ctx, 16, target) in
    iterate(nd_find_byte_s, end - start, (0 - 1) + (_c & 0), ctx)
  );

// --- Find header end \r\n\r\n -> index of first \r or -1 ---
effect(mmap) fn nd_find_hdr_end_s(acc:int, i:int, ctx:int) -> int =
  acc >= 0 ? acc : (
    let buf = nd_g64_le(ctx, 0) in
    (nd_ub(buf, i) == 13 && nd_ub(buf, i + 1) == 10 && nd_ub(buf, i + 2) == 13 && nd_ub(buf, i + 3) == 10) ? i : (0 - 1)
  );

effect(mmap) fn nd_find_hdr_end(buf:int, rlen:int, ctx:int) -> int =
  rlen < 4 ? (0 - 1) : (
    let _c = nd_p64_le(ctx, 0, buf) in
    iterate(nd_find_hdr_end_s, rlen - 3, (0 - 1) + (_c & 0), ctx)
  );

// --- Exact ASCII path matchers ---
// /api/notification/status (len=24)
effect(mmap) fn nd_path_is_status(b:int, o:int, n:int) -> int =
  (n == 24 &&
   nd_ub(b, o) == 47 && nd_ub(b, o + 1) == 97 && nd_ub(b, o + 2) == 112 && nd_ub(b, o + 3) == 105 &&
   nd_ub(b, o + 4) == 47 && nd_ub(b, o + 5) == 110 && nd_ub(b, o + 6) == 111 && nd_ub(b, o + 7) == 116 &&
   nd_ub(b, o + 8) == 105 && nd_ub(b, o + 9) == 102 && nd_ub(b, o + 10) == 105 && nd_ub(b, o + 11) == 99 &&
   nd_ub(b, o + 12) == 97 && nd_ub(b, o + 13) == 116 && nd_ub(b, o + 14) == 105 && nd_ub(b, o + 15) == 111 &&
   nd_ub(b, o + 16) == 110 && nd_ub(b, o + 17) == 47 && nd_ub(b, o + 18) == 115 && nd_ub(b, o + 19) == 116 &&
   nd_ub(b, o + 20) == 97 && nd_ub(b, o + 21) == 116 && nd_ub(b, o + 22) == 117 && nd_ub(b, o + 23) == 115) ? 1 : 0;

// /api/v1/notification/status (len=27)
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
effect(mmap) fn nd_path_is_actuator_health(b:int, o:int, n:int) -> int =
  (n == 16 &&
   nd_ub(b, o + 0) == 47 && nd_ub(b, o + 1) == 97 && nd_ub(b, o + 2) == 99 && nd_ub(b, o + 3) == 116 && nd_ub(b, o + 4) == 117 && nd_ub(b, o + 5) == 97 && nd_ub(b, o + 6) == 116 && nd_ub(b, o + 7) == 111 && nd_ub(b, o + 8) == 114 && nd_ub(b, o + 9) == 47 && nd_ub(b, o + 10) == 104 && nd_ub(b, o + 11) == 101 && nd_ub(b, o + 12) == 97 && nd_ub(b, o + 13) == 108 && nd_ub(b, o + 14) == 116 && nd_ub(b, o + 15) == 104) ? 1 : 0;

// Route ID: 1=status, 2=status_v1, 3=sendNotification, 4=outbound, 5=actuator_health, 0=unknown
effect(mmap) fn nd_route_id(b:int, o:int, n:int) -> int =
  nd_path_is_actuator_health(b, o, n) == 1 ? 5 :
  nd_path_is_status(b, o, n) == 1 ? 1 :
  nd_path_is_status_v1(b, o, n) == 1 ? 2 :
  nd_path_is_staff_send(b, o, n) == 1 ? 3 :
  nd_path_is_outbound(b, o, n) == 1 ? 4 : 0;

// --- Case-insensitive Content-Length & Transfer-Encoding scanner ---
effect(mmap) fn nd_hdr_is_cl(b:int, o:int) -> int =
  (nd_lower(nd_ub(b, o)) == 99 && nd_lower(nd_ub(b, o + 1)) == 111 && nd_lower(nd_ub(b, o + 2)) == 110 &&
   nd_lower(nd_ub(b, o + 3)) == 116 && nd_lower(nd_ub(b, o + 4)) == 101 && nd_lower(nd_ub(b, o + 5)) == 110 &&
   nd_lower(nd_ub(b, o + 6)) == 116 && nd_ub(b, o + 7) == 45 &&
   nd_lower(nd_ub(b, o + 8)) == 108 && nd_lower(nd_ub(b, o + 9)) == 101 && nd_lower(nd_ub(b, o + 10)) == 110 &&
   nd_lower(nd_ub(b, o + 11)) == 103 && nd_lower(nd_ub(b, o + 12)) == 116 && nd_lower(nd_ub(b, o + 13)) == 104 &&
   nd_ub(b, o + 14) == 58) ? 1 : 0;

effect(mmap) fn nd_hdr_is_te(b:int, o:int) -> int =
  (nd_lower(nd_ub(b, o)) == 116 && nd_lower(nd_ub(b, o + 1)) == 114 && nd_lower(nd_ub(b, o + 2)) == 97 &&
   nd_lower(nd_ub(b, o + 3)) == 110 && nd_lower(nd_ub(b, o + 4)) == 115 && nd_lower(nd_ub(b, o + 5)) == 102 &&
   nd_lower(nd_ub(b, o + 6)) == 101 && nd_lower(nd_ub(b, o + 7)) == 114 && nd_ub(b, o + 8) == 45 &&
   nd_lower(nd_ub(b, o + 9)) == 101 && nd_lower(nd_ub(b, o + 10)) == 110 && nd_lower(nd_ub(b, o + 11)) == 99 &&
   nd_lower(nd_ub(b, o + 12)) == 111 && nd_lower(nd_ub(b, o + 13)) == 100 && nd_lower(nd_ub(b, o + 14)) == 105 &&
   nd_lower(nd_ub(b, o + 15)) == 110 && nd_lower(nd_ub(b, o + 16)) == 103 && nd_ub(b, o + 17) == 58) ? 1 : 0;

// Parse unsigned integer after colon (skip spaces/tabs); -1 on bad/negative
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

fn nd_check_framing(has_cl:int, has_te:int, cl_count:int, cl_val:int) -> int =
  (has_cl != 0 && has_te != 0) ? 400 :
  (cl_count > 1) ? 400 :
  (has_cl != 0 && cl_val < 0) ? 400 :
  (has_cl != 0 && cl_val > nd_max_body()) ? 413 : 0;

// --- Set SO_RCVTIMEO (20) & SO_SNDTIMEO (21) ---
effect(net_tcp, mmap) fn nd_set_sock_timeo(fd:int, tv:int, secs:int, usecs:int) -> int =
  let u0 = nd_p64_le(tv, 0, secs) in
  let u1 = nd_p64_le(tv, 8, usecs) in
  let r1 = sys_setsockopt(fd, 1, 20, tv + ((u0 + u1) & 0), 16) in
  let r2 = sys_setsockopt(fd, 1, 21, tv + ((u0 + u1) & 0), 16) in
  (r1 + r2) & 0;

// --- Send HTTP/1.1 JSON response (always Connection: close) ---
effect(net_tcp, write) fn nd_send_resp(cfd:int, code:int, polling:int) -> int =
  code == 206 ? (
    let w1 = sys_write(cfd, "HTTP/1.1 200 OK\r\nContent-Type: application/vnd.spring-boot.actuator.v3+json\r\nConnection: close\r\nContent-Length: 49\r\n\r\n", 118) in
    w1 & 0
  ) : code == 205 ? (
    let w1 = sys_write(cfd, "HTTP/1.1 200 OK\r\nContent-Type: application/vnd.spring-boot.actuator.v3+json\r\nConnection: close\r\nContent-Length: 49\r\n\r\n", 118) in
    let w2 = sys_write(cfd, "{\"status\":\"UP\",\"groups\":[\"liveness\",\"readiness\"]}", 49) in
    (w1 + w2) & 0
  ) : code == 201 ? (
    let w1 = sys_write(cfd, "HTTP/1.1 200 OK\r\nContent-Type: application/json;charset=UTF-8\r\nConnection: close\r\nContent-Length: 72\r\n\r\n", 104) in
    let w2 = sys_write(cfd, "{\"service\":\"notification-service\",\"status\":\"up\",\"pollingEnabled\":false}\n", 72) in
    (w1 + w2) & 0
  ) : code == 202 ? (
    let w1 = sys_write(cfd, "HTTP/1.1 200 OK\r\nContent-Type: application/json;charset=UTF-8\r\nConnection: close\r\nContent-Length: 71\r\n\r\n", 104) in
    let w2 = sys_write(cfd, "{\"service\":\"notification-service\",\"status\":\"up\",\"pollingEnabled\":true}\n", 71) in
    (w1 + w2) & 0
  ) : code == 203 ? (
    let w1 = sys_write(cfd, "HTTP/1.1 200 OK\r\nContent-Type: application/json;charset=UTF-8\r\nConnection: close\r\nContent-Length: 50\r\n\r\n", 104) in
    let w2 = sys_write(cfd, "{\"status\":200,\"data\":\"accepted\",\"markdown\":false}\n", 50) in
    (w1 + w2) & 0
  ) : code == 204 ? (
    let w1 = sys_write(cfd, "HTTP/1.1 200 OK\r\nContent-Type: application/json;charset=UTF-8\r\nConnection: close\r\nContent-Length: 49\r\n\r\n", 104) in
    let w2 = sys_write(cfd, "{\"delivered\":true,\"messageId\":1,\"detail\":\"sent\"}\n", 49) in
    (w1 + w2) & 0
  ) : code == 400 ? (
    let w1 = sys_write(cfd, "HTTP/1.1 400 Bad Request\r\nContent-Type: application/json\r\nConnection: close\r\nContent-Length: 24\r\n\r\n", 99) in
    let w2 = sys_write(cfd, "{\"error\":\"bad_request\"}\n", 24) in
    (w1 + w2) & 0
  ) : code == 404 ? (
    let w1 = sys_write(cfd, "HTTP/1.1 404 Not Found\r\nContent-Type: application/json\r\nConnection: close\r\nContent-Length: 22\r\n\r\n", 97) in
    let w2 = sys_write(cfd, "{\"error\":\"not_found\"}\n", 22) in
    (w1 + w2) & 0
  ) : code == 405 ? (
    let w1 = sys_write(cfd, "HTTP/1.1 405 Method Not Allowed\r\nContent-Type: application/json\r\nConnection: close\r\nContent-Length: 31\r\n\r\n", 106) in
    let w2 = sys_write(cfd, "{\"error\":\"method_not_allowed\"}\n", 31) in
    (w1 + w2) & 0
  ) : code == 413 ? (
    let w1 = sys_write(cfd, "HTTP/1.1 413 Payload Too Large\r\nContent-Type: application/json\r\nConnection: close\r\nContent-Length: 30\r\n\r\n", 105) in
    let w2 = sys_write(cfd, "{\"error\":\"payload_too_large\"}\n", 30) in
    (w1 + w2) & 0
  ) : (
    let w1 = sys_write(cfd, "HTTP/1.1 408 Request Timeout\r\nContent-Type: application/json\r\nConnection: close\r\nContent-Length: 28\r\n\r\n", 103) in
    let w2 = sys_write(cfd, "{\"error\":\"request_timeout\"}\n", 28) in
    (w1 + w2 + (polling & 0)) & 0
  );

// --- Decide response code for a parsed request ---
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
  let _sr = nd_send_resp(cfd, code, polling) in
  sys_close(cfd + (_sr & 0));

effect(mmap, proc) fn nd_ignore_sigpipe(act:int) -> int =
  let a = (nd_p64_le(act, 0, 1) + nd_p64_le(act, 8, 0) + nd_p64_le(act, 16, 0) + nd_p64_le(act, 24, 0)) & 0 in
  sys_rt_sigaction(13, act + a, 0, 8);

effect(net_tcp, read, write, close, mmap)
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
effect(mmap) fn nd_selftest() -> int =
  let t1 = nd_check_framing(1, 1, 1, 10) == 400 ? 0 : 1 in
  let t2 = nd_check_framing(1, 0, 2, 10) == 400 ? 0 : 2 in
  let t3 = nd_check_framing(1, 0, 1, 0 - 1) == 400 ? 0 : 3 in
  let t4 = nd_check_framing(1, 0, 1, 70000) == 413 ? 0 : 4 in
  let t5 = nd_check_framing(1, 0, 1, 128) == 0 ? 0 : 5 in
  let t6 = nd_max_body() == 65536 && nd_max_msg() == 4000 ? 0 : 6 in
  t1 + t2 + t3 + t4 + t5 + t6;

effect(mmap) fn nd_cstr_len_s(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (nd_ub(p, i) == 0 ? i : (0 - 1));

effect(mmap) fn nd_parse_arg_s(acc:int, i:int, p:int) -> int =
  let c = nd_ub(p, i) in
  nd_is_digit(c) == 1 ? (acc * 10 + (c - 48)) : acc;

effect(mmap) fn nd_parse_arg(p:int) -> int =
  let n = iterate(nd_cstr_len_s, 16, (0 - 1), p) in
  n <= 0 ? 0 : iterate(nd_parse_arg_s, n, 0, p);

effect(mmap) fn nd_is_selftest(p:int) -> int =
  (nd_ub(p, 0) == 45 && nd_ub(p, 1) == 45 && nd_ub(p, 2) == 115 && nd_ub(p, 3) == 101 &&
   nd_ub(p, 4) == 108 && nd_ub(p, 5) == 102 && nd_ub(p, 10) == 0) ? 1 : 0;

effect(net_tcp, read, write, close, mmap, proc, exit_group)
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
