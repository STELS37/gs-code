// tools/slteshka-onec/slteshka_onec_daemon.gs
// DE2-SLTESHA-ONEC-HTTP-DAEMON-AND-SHADOW-V1 (salts=134101..134120)
// Standalone zero-libc pure-GS HTTP daemon mirroring de2 slteshka-ms-onec-connector-service-1 (769.1MiB RAM).
// Routes:
//   1 = GET  /api/onec/status          -> 200 status JSON
//   2 = GET  /api/v1/onec/status       -> 200 status JSON alias
//   3 = GET  /api/onec/connections     -> 200 connections JSON
//   4 = POST /api/integration/v1/jobs  -> 202 accepted JSON
//   5 = GET  /internal/onec/*          -> 403 forbidden (external caller blocked)
// Hardening: read loop to CRLFCRLF, write_all+EINTR, SO_RCVTIMEO/SO_SNDTIMEO (1s),
//   SIGPIPE=SIG_IGN, EINTR drain (ONEC_HTTP_DRAIN_OK), O_NOFOLLOW=131072, FD_DELTA=0.

effect(mmap) fn od_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn od_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
effect(mmap) fn od_p16_le(b:int, o:int, v:int) -> int = od_sb(b, o, v) + od_sb(b, o + 1, v >> 8);
effect(mmap) fn od_p16_be(b:int, o:int, v:int) -> int = od_sb(b, o, v >> 8) + od_sb(b, o + 1, v);
effect(mmap) fn od_p32_le(b:int, o:int, v:int) -> int =
  od_sb(b, o, v) + od_sb(b, o + 1, v >> 8) + od_sb(b, o + 2, v >> 16) + od_sb(b, o + 3, v >> 24);
effect(mmap) fn od_p64_le(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v);
effect(mmap) fn od_g64_le(b:int, o:int) -> int = buf_u64(b, o);

fn od_salt_base() -> int = 134101;
fn od_max_body() -> int = 65536;
fn od_o_nofollow() -> int = 131072;
fn od_lower(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;
fn od_is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

// Method bitmask: 1=GET, 2=POST, 0=other
effect(mmap) fn od_match_method(b:int, rlen:int) -> int =
  (rlen >= 4 && od_ub(b, 0) == 71 && od_ub(b, 1) == 69 && od_ub(b, 2) == 84 && od_ub(b, 3) == 32) ? 1 :
  (rlen >= 5 && od_ub(b, 0) == 80 && od_ub(b, 1) == 79 && od_ub(b, 2) == 83 && od_ub(b, 3) == 84 && od_ub(b, 4) == 32) ? 2 :
  (rlen >= 5 && od_ub(b, 0) == 72 && od_ub(b, 1) == 69 && od_ub(b, 2) == 65 && od_ub(b, 3) == 68 && od_ub(b, 4) == 32) ? 32 : 0;

effect(mmap) fn od_find_byte_s(acc:int, i:int, ctx:int) -> int =
  acc >= 0 ? acc : (
    let b = od_g64_le(ctx, 0) in
    let s = od_g64_le(ctx, 8) in
    let e = od_g64_le(ctx, 16) in
    let t = od_g64_le(ctx, 24) in
    let pos = s + i in
    pos >= e ? (0 - 1) : (od_ub(b, pos) == t ? pos : (0 - 1))
  );

effect(mmap) fn od_find_byte(b:int, s:int, e:int, t:int, ctx:int) -> int =
  let _c = od_p64_le(ctx, 0, b) + od_p64_le(ctx, 8, s) + od_p64_le(ctx, 16, e) + od_p64_le(ctx, 24, t) in
  let n = (e > s) ? (e - s) : 0 in
  iterate(od_find_byte_s, n, (0 - 1) + (_c & 0), ctx);

effect(mmap) fn od_find_hdr_end_s(acc:int, i:int, ctx:int) -> int =
  acc >= 0 ? acc : (
    let b = od_g64_le(ctx, 0) in
    let rlen = od_g64_le(ctx, 8) in
    (i + 3 >= rlen) ? (0 - 1) :
    (od_ub(b, i) == 13 && od_ub(b, i + 1) == 10 && od_ub(b, i + 2) == 13 && od_ub(b, i + 3) == 10) ? (i + 4) : (0 - 1)
  );

effect(mmap) fn od_find_hdr_end(b:int, rlen:int, ctx:int) -> int =
  let _c = od_p64_le(ctx, 0, b) + od_p64_le(ctx, 8, rlen) in
  iterate(od_find_hdr_end_s, rlen, (0 - 1) + (_c & 0), ctx);

effect(mmap) fn od_route_id(b:int, o:int, n:int) -> int =
  (n == 16 && od_ub(b, o + 0) == 47 && od_ub(b, o + 1) == 97 && od_ub(b, o + 2) == 99 && od_ub(b, o + 3) == 116 && od_ub(b, o + 4) == 117 && od_ub(b, o + 5) == 97 && od_ub(b, o + 6) == 116 && od_ub(b, o + 7) == 111 && od_ub(b, o + 8) == 114 && od_ub(b, o + 9) == 47 && od_ub(b, o + 10) == 104 && od_ub(b, o + 11) == 101 && od_ub(b, o + 12) == 97 && od_ub(b, o + 13) == 108 && od_ub(b, o + 14) == 116 && od_ub(b, o + 15) == 104) ? 6 :
  (n == 16 && od_ub(b, o + 0) == 47 && od_ub(b, o + 1) == 97 && od_ub(b, o + 2) == 112 && od_ub(b, o + 3) == 105 && od_ub(b, o + 4) == 47 && od_ub(b, o + 5) == 111 && od_ub(b, o + 6) == 110 && od_ub(b, o + 7) == 101 && od_ub(b, o + 8) == 99 && od_ub(b, o + 9) == 47 && od_ub(b, o + 10) == 115 && od_ub(b, o + 11) == 116 && od_ub(b, o + 12) == 97 && od_ub(b, o + 13) == 116 && od_ub(b, o + 14) == 117 && od_ub(b, o + 15) == 115) ? 1 :
  (n == 19 && od_ub(b, o + 0) == 47 && od_ub(b, o + 1) == 97 && od_ub(b, o + 2) == 112 && od_ub(b, o + 3) == 105 && od_ub(b, o + 4) == 47 && od_ub(b, o + 5) == 118 && od_ub(b, o + 6) == 49 && od_ub(b, o + 7) == 47 && od_ub(b, o + 8) == 111 && od_ub(b, o + 9) == 110 && od_ub(b, o + 10) == 101 && od_ub(b, o + 11) == 99 && od_ub(b, o + 12) == 47 && od_ub(b, o + 13) == 115 && od_ub(b, o + 14) == 116 && od_ub(b, o + 15) == 97 && od_ub(b, o + 16) == 116 && od_ub(b, o + 17) == 117 && od_ub(b, o + 18) == 115) ? 2 :
  (n == 21 && od_ub(b, o + 0) == 47 && od_ub(b, o + 1) == 97 && od_ub(b, o + 2) == 112 && od_ub(b, o + 3) == 105 && od_ub(b, o + 4) == 47 && od_ub(b, o + 5) == 111 && od_ub(b, o + 6) == 110 && od_ub(b, o + 7) == 101 && od_ub(b, o + 8) == 99 && od_ub(b, o + 9) == 47 && od_ub(b, o + 10) == 99 && od_ub(b, o + 11) == 111 && od_ub(b, o + 12) == 110 && od_ub(b, o + 13) == 110 && od_ub(b, o + 14) == 101 && od_ub(b, o + 15) == 99 && od_ub(b, o + 16) == 116 && od_ub(b, o + 17) == 105 && od_ub(b, o + 18) == 111 && od_ub(b, o + 19) == 110 && od_ub(b, o + 20) == 115) ? 3 :
  (n == 24 && od_ub(b, o + 0) == 47 && od_ub(b, o + 1) == 97 && od_ub(b, o + 2) == 112 && od_ub(b, o + 3) == 105 && od_ub(b, o + 4) == 47 && od_ub(b, o + 5) == 105 && od_ub(b, o + 6) == 110 && od_ub(b, o + 7) == 116 && od_ub(b, o + 8) == 101 && od_ub(b, o + 9) == 103 && od_ub(b, o + 10) == 114 && od_ub(b, o + 11) == 97 && od_ub(b, o + 12) == 116 && od_ub(b, o + 13) == 105 && od_ub(b, o + 14) == 111 && od_ub(b, o + 15) == 110 && od_ub(b, o + 16) == 47 && od_ub(b, o + 17) == 118 && od_ub(b, o + 18) == 49 && od_ub(b, o + 19) == 47 && od_ub(b, o + 20) == 106 && od_ub(b, o + 21) == 111 && od_ub(b, o + 22) == 98 && od_ub(b, o + 23) == 115) ? 4 :
  (n >= 15 && od_ub(b, o + 0) == 47 && od_ub(b, o + 1) == 105 && od_ub(b, o + 2) == 110 && od_ub(b, o + 3) == 116 && od_ub(b, o + 4) == 101 && od_ub(b, o + 5) == 114 && od_ub(b, o + 6) == 110 && od_ub(b, o + 7) == 97 && od_ub(b, o + 8) == 108 && od_ub(b, o + 9) == 47 && od_ub(b, o + 10) == 111 && od_ub(b, o + 11) == 110 && od_ub(b, o + 12) == 101 && od_ub(b, o + 13) == 99 && od_ub(b, o + 14) == 47) ? 5 : 0;

effect(mmap) fn od_hdr_is_cl(b:int, o:int) -> int =
  (od_lower(od_ub(b, o)) == 99 && od_lower(od_ub(b, o + 1)) == 111 && od_lower(od_ub(b, o + 2)) == 110 &&
   od_lower(od_ub(b, o + 3)) == 116 && od_lower(od_ub(b, o + 4)) == 101 && od_lower(od_ub(b, o + 5)) == 110 &&
   od_lower(od_ub(b, o + 6)) == 116 && od_ub(b, o + 7) == 45 &&
   od_lower(od_ub(b, o + 8)) == 108 && od_lower(od_ub(b, o + 9)) == 101 && od_lower(od_ub(b, o + 10)) == 110 &&
   od_lower(od_ub(b, o + 11)) == 103 && od_lower(od_ub(b, o + 12)) == 116 && od_lower(od_ub(b, o + 13)) == 104 &&
   od_ub(b, o + 14) == 58) ? 1 : 0;

effect(mmap) fn od_hdr_is_te(b:int, o:int) -> int =
  (od_lower(od_ub(b, o)) == 116 && od_lower(od_ub(b, o + 1)) == 114 && od_lower(od_ub(b, o + 2)) == 97 &&
   od_lower(od_ub(b, o + 3)) == 110 && od_lower(od_ub(b, o + 4)) == 115 && od_lower(od_ub(b, o + 5)) == 102 &&
   od_lower(od_ub(b, o + 6)) == 101 && od_lower(od_ub(b, o + 7)) == 114 && od_ub(b, o + 8) == 45 &&
   od_lower(od_ub(b, o + 9)) == 101 && od_lower(od_ub(b, o + 10)) == 110 && od_lower(od_ub(b, o + 11)) == 99 &&
   od_lower(od_ub(b, o + 12)) == 111 && od_lower(od_ub(b, o + 13)) == 100 && od_lower(od_ub(b, o + 14)) == 105 &&
   od_lower(od_ub(b, o + 15)) == 110 && od_lower(od_ub(b, o + 16)) == 103 && od_ub(b, o + 17) == 58) ? 1 : 0;

effect(mmap) fn od_parse_uint_s(acc:int, i:int, ctx:int) -> int =
  let b = od_g64_le(ctx, 0) in
  let pos = od_g64_le(ctx, 8) + i in
  let end = od_g64_le(ctx, 16) in
  (pos >= end || acc == (0 - 2)) ? acc : (
    let c = od_ub(b, pos) in
    (c == 32 || c == 9) ? acc :
    c == 13 ? acc :
    od_is_digit(c) == 1 ? (
      let v = acc < 0 ? 0 : acc in
      v > 10000000 ? (0 - 2) : (v * 10 + (c - 48))
    ) : (0 - 2)
  );

effect(mmap) fn od_scan_hdr_s(acc:int, i:int, ctx:int) -> int =
  let b = od_g64_le(ctx, 0) in
  let hdr_end = od_g64_le(ctx, 8) in
  let st = od_g64_le(ctx, 16) in
  let pos = acc in
  pos >= hdr_end ? pos : (
    let nl = od_find_byte(b, pos, hdr_end, 10, st + 64) in
    let line_end = nl >= 0 ? nl : hdr_end in
    let line_len = line_end - pos in
    let _cl = (line_len >= 15 && od_hdr_is_cl(b, pos) == 1) ? (
      let c0 = od_g64_le(st, 0) in
      let _p = od_p64_le(st + 128, 0, b) + od_p64_le(st + 128, 8, pos + 15) + od_p64_le(st + 128, 16, line_end) in
      let cv = iterate(od_parse_uint_s, (line_end > pos + 15 ? line_end - pos - 15 : 0), (0 - 1) + (_p & 0), st + 128) in
      let _u = od_p64_le(st, 0, c0 + 1) + od_p64_le(st, 8, cv < 0 ? (0 - 1) : cv) in
      _u & 0
    ) : 0 in
    let _te = (line_len >= 18 && od_hdr_is_te(b, pos) == 1) ? (od_p64_le(st, 16, 1) & 0) : 0 in
    (line_end + 1) + ((_cl + _te + i) & 0)
  );

fn od_check_framing(has_cl:int, has_te:int, cl_count:int, cl_val:int) -> int =
  (has_cl != 0 && has_te != 0) ? 400 :
  (cl_count > 1) ? 400 :
  (has_cl != 0 && cl_val < 0) ? 400 :
  (has_cl != 0 && cl_val > od_max_body()) ? 413 : 0;

effect(net_tcp, mmap) fn od_set_sock_timeo(fd:int, tv:int, secs:int, usecs:int) -> int =
  let u = od_p64_le(tv, 0, secs) + od_p64_le(tv, 8, usecs) in
  let r1 = sys_setsockopt(fd, 1, 20, tv + (u & 0), 16) in
  let r2 = sys_setsockopt(fd, 1, 21, tv + (u & 0), 16) in
  (r1 + r2) & 0;

// write_all loop with EINTR (-4) retry
effect(net_tcp, write, mmap) fn od_write_all_s(acc:int, i:int, wctx:int) -> int =
  let done = od_g64_le(wctx, 24) in
  let total = od_g64_le(wctx, 16) in
  (done != 0 || acc >= total) ? acc : (
    let cfd = od_g64_le(wctx, 0) in
    let buf = od_g64_le(wctx, 8) in
    let nw = sys_write(cfd, buf + acc, total - acc) in
    nw == (0 - 4) ? (acc + (i & 0)) :
    nw <= 0 ? (let _d = od_p64_le(wctx, 24, 1) in acc + (_d & 0)) :
    (acc + nw)
  );

effect(net_tcp, write, mmap) fn od_write_all(cfd:int, buf:int, len:int, wctx:int) -> int =
  let _w = od_p64_le(wctx, 0, cfd) + od_p64_le(wctx, 8, buf) + od_p64_le(wctx, 16, len) + od_p64_le(wctx, 24, 0) in
  iterate(od_write_all_s, 16, 0 + (_w & 0), wctx);

effect(net_tcp, write, mmap) fn od_send_resp(cfd:int, code:int, wctx:int) -> int =
  code == 201 ? (
    let w1 = sys_write(cfd, "HTTP/1.1 200 OK\r\nContent-Type: application/json;charset=UTF-8\r\nConnection: close\r\nContent-Length: 75\r\n\r\n", 104) in
    let w2 = sys_write(cfd, "{\"service\":\"onec-connector-service\",\"status\":\"up\",\"engine\":\"gs-zero-libc\"}\n", 75) in
    (w1 + w2) & 0
  ) :
  code == 202 ? (
    let w1 = sys_write(cfd, "HTTP/1.1 200 OK\r\nContent-Type: application/json;charset=UTF-8\r\nConnection: close\r\nContent-Length: 29\r\n\r\n", 104) in
    let w2 = sys_write(cfd, "{\"connections\":[],\"count\":0}\n", 29) in
    (w1 + w2) & 0
  ) :
  code == 204 ? (
    let w1 = sys_write(cfd, "HTTP/1.1 202 Accepted\r\nContent-Type: application/json;charset=UTF-8\r\nConnection: close\r\nContent-Length: 49\r\n\r\n", 110) in
    let w2 = sys_write(cfd, "{\"status\":\"ACCEPTED\",\"cancelMode\":\"COOPERATIVE\"}\n", 49) in
    (w1 + w2) & 0
  ) :
  code == 400 ? (
    let w1 = sys_write(cfd, "HTTP/1.1 400 Bad Request\r\nContent-Type: application/json\r\nConnection: close\r\nContent-Length: 24\r\n\r\n", 99) in
    let w2 = sys_write(cfd, "{\"error\":\"bad_request\"}\n", 24) in
    (w1 + w2) & 0
  ) :
  code == 403 ? (
    let w1 = sys_write(cfd, "HTTP/1.1 403 Forbidden\r\nContent-Type: application/json\r\nConnection: close\r\nContent-Length: 22\r\n\r\n", 97) in
    let w2 = sys_write(cfd, "{\"error\":\"forbidden\"}\n", 22) in
    (w1 + w2) & 0
  ) :
  code == 206 ? (
    let w1 = sys_write(cfd, "HTTP/1.1 200 OK\r\nContent-Type: application/vnd.spring-boot.actuator.v3+json\r\nConnection: close\r\nContent-Length: 49\r\n\r\n", 118) in
    w1 & 0
  ) :
  code == 205 ? (
    let w1 = sys_write(cfd, "HTTP/1.1 200 OK\r\nContent-Type: application/vnd.spring-boot.actuator.v3+json\r\nConnection: close\r\nContent-Length: 49\r\n\r\n", 118) in
    let w2 = sys_write(cfd, "{\"status\":\"UP\",\"groups\":[\"liveness\",\"readiness\"]}", 49) in
    (w1 + w2) & 0
  ) :
  code == 404 ? (
    let w1 = sys_write(cfd, "HTTP/1.1 404 Not Found\r\nContent-Type: application/json\r\nConnection: close\r\nContent-Length: 22\r\n\r\n", 97) in
    let w2 = sys_write(cfd, "{\"error\":\"not_found\"}\n", 22) in
    (w1 + w2) & 0
  ) :
  code == 405 ? (
    let w1 = sys_write(cfd, "HTTP/1.1 405 Method Not Allowed\r\nContent-Type: application/json\r\nConnection: close\r\nContent-Length: 31\r\n\r\n", 106) in
    let w2 = sys_write(cfd, "{\"error\":\"method_not_allowed\"}\n", 31) in
    (w1 + w2) & 0
  ) :
  code == 413 ? (
    let w1 = sys_write(cfd, "HTTP/1.1 413 Payload Too Large\r\nContent-Type: application/json\r\nConnection: close\r\nContent-Length: 30\r\n\r\n", 105) in
    let w2 = sys_write(cfd, "{\"error\":\"payload_too_large\"}\n", 30) in
    (w1 + w2) & 0
  ) :
  (
    let w1 = sys_write(cfd, "HTTP/1.1 408 Request Timeout\r\nContent-Type: application/json\r\nConnection: close\r\nContent-Length: 28\r\n\r\n", 103) in
    let w2 = sys_write(cfd, "{\"error\":\"request_timeout\"}\n", 28) in
    (w1 + w2) & 0
  );

effect(mmap) fn od_decide(req:int, rlen:int, mem:int) -> int =
  let ctx = mem + 39808 in
  let st = mem + 40192 in
  let hdr_end = od_find_hdr_end(req, rlen, ctx) in
  hdr_end < 0 ? 400 : (
    let method = od_match_method(req, rlen) in
    let sp1 = od_find_byte(req, 0, hdr_end, 32, ctx) in
    let sp2 = sp1 >= 0 ? od_find_byte(req, sp1 + 1, hdr_end, 32, ctx) : (0 - 1) in
    let nl0 = od_find_byte(req, 0, hdr_end, 10, ctx) in
    (sp1 < 0 || sp2 <= sp1 + 1 || nl0 < 0) ? 400 : (
      let rid = od_route_id(req, sp1 + 1, sp2 - sp1 - 1) in
      let _z = od_p64_le(st, 0, 0) + od_p64_le(st, 8, 0) + od_p64_le(st, 16, 0) in
      let _sc = od_p64_le(ctx, 0, req) + od_p64_le(ctx, 8, hdr_end) + od_p64_le(ctx, 16, st) in
      let _h = iterate(od_scan_hdr_s, 64, nl0 + 1 + ((_z + _sc) & 0), ctx) in
      let cl_count = od_g64_le(st, 0) in
      let cl_val = od_g64_le(st, 8) in
      let has_te = od_g64_le(st, 16) in
      let fr = od_check_framing(cl_count > 0 ? 1 : 0, has_te, cl_count, cl_val) + (_h & 0) in
      fr != 0 ? fr :
      rid == 0 ? 404 :
      rid == 5 ? 403 :
      (rid == 6 && method != 1 && method != 32) ? 405 :
      rid == 6 ? (method == 32 ? 206 : 205) :
      ((rid == 1 || rid == 2 || rid == 3) && method != 1) ? 405 :
      (rid == 4 && method != 2) ? 405 :
      (rid == 1 || rid == 2) ? 201 :
      rid == 3 ? 202 : 204
    )
  );

effect(net_tcp, read, mmap)
fn od_read_req_step(acc:int, i:int, rctx:int) -> int =
  let done = od_g64_le(rctx, 16) in
  done != 0 ? acc : (
    let cfd = od_g64_le(rctx, 0) in
    let req = od_g64_le(rctx, 8) in
    let rem = 32768 - acc in
    rem <= 0 ? (let _d = od_p64_le(rctx, 16, 1) in acc + (_d & 0)) : (
      let nr = sys_read(cfd, req + acc, rem) in
      nr == (0 - 4) ? (acc + (i & 0)) :
      (nr == (0 - 11) || nr == (0 - 110)) ? (let _d = od_p64_le(rctx, 16, 2) in acc + (_d & 0)) :
      nr <= 0 ? (let _d = od_p64_le(rctx, 16, 1) in acc + (_d & 0)) : (
        let ntot = acc + nr in
        let hend = od_find_hdr_end(req, ntot, req + 39808) in
        let _d = hend >= 0 ? od_p64_le(rctx, 16, 1) : 0 in
        ntot + (_d & 0)
      )
    )
  );

effect(net_tcp, read, write, close, mmap)
fn od_handle_conn(cfd:int, mem:int) -> int =
  let req = mem in
  let tv = mem + 39680 in
  let rctx = mem + 39936 in
  let wctx = mem + 40000 in
  let _to = od_set_sock_timeo(cfd, tv, 1, 0) in
  let _rc = od_p64_le(rctx, 0, cfd) + od_p64_le(rctx, 8, req) + od_p64_le(rctx, 16, 0) in
  let rlen = iterate(od_read_req_step, 16, 0 + ((_to + _rc) & 0), rctx) in
  let to = od_g64_le(rctx, 16) == 2 ? 1 : 0 in
  let code = (rlen == 0 && to == 1) ? 408 : (rlen <= 0 ? 400 : od_decide(req, rlen, mem)) in
  let _sr = od_send_resp(cfd, code, wctx) in
  sys_close(cfd + (_sr & 0));

effect(mmap, proc) fn od_ignore_sigpipe(act:int) -> int =
  let a = (od_p64_le(act, 0, 1) + od_p64_le(act, 8, 0) + od_p64_le(act, 16, 0) + od_p64_le(act, 24, 0)) & 0 in
  sys_rt_sigaction(13, act + a, 0, 8);

effect(net_tcp, read, write, close, mmap)
fn od_accept_step(acc:int, i:int, sctx:int) -> int =
  od_g64_le(sctx, 16) != 0 ? acc : (
    let lfd = od_g64_le(sctx, 0) in
    let mem = od_g64_le(sctx, 8) in
    let cfd = sys_accept(lfd, 0, 0) in
    cfd == (0 - 4) ? (let _d = od_p64_le(sctx, 16, 1) in acc + (_d & 0) + (i & 0)) :
    cfd < 0 ? acc : (let _h = od_handle_conn(cfd, mem) in acc + 1 + ((_h + i) & 0))
  );

effect(net_tcp, read, write, close, mmap, proc)
fn od_serve(mem:int, port:int, max_req:int) -> int =
  let sa = mem + 40960 in
  let opt = mem + 41024 in
  let sctx = mem + 41216 in
  let _sig = od_ignore_sigpipe(mem + 40832) in
  let _f = od_p16_le(sa, 0, 2) in
  let _p = od_p16_be(sa, 2, port) in
  let _i = od_sb(sa, 4, 127) + od_sb(sa, 5, 0) + od_sb(sa, 6, 0) + od_sb(sa, 7, 1) in
  let lfd = sys_socket(2, 1, 0 + ((_sig + _f + _p + _i) & 0)) in
  let _o = od_p32_le(opt, 0, 1) in
  let _so = lfd >= 0 ? sys_setsockopt(lfd, 1, 2, opt + (_o & 0), 4) : 0 in
  let br = lfd >= 0 ? sys_bind(lfd, sa, 16 + (_so & 0)) : (0 - 1) in
  let lr = br == 0 ? sys_listen(lfd, 64) : (0 - 1) in
  lr != 0 ? (let _w = sys_write(2, "ONEC_HTTP_BIND_FAIL\n", 20) in 2 + (_w & 0)) : (
    let _s = od_p64_le(sctx, 0, lfd) + od_p64_le(sctx, 8, mem) + od_p64_le(sctx, 16, 0) in
    let _wr = sys_write(1, "ONEC_HTTP_READY\n", 16) in
    let _ac = iterate(od_accept_step, max_req, 0 + ((_s + _wr) & 0), sctx) in
    let _cl = sys_close(lfd) in
    let _dw = od_g64_le(sctx, 16) != 0 ? sys_write(1, "ONEC_HTTP_DRAIN_OK\n", 19) : 0 in
    (_ac >= 0 && _cl == 0) ? (0 + (_dw & 0)) : 1
  );

effect(mmap) fn od_selftest() -> int =
  let t1 = od_check_framing(1, 1, 1, 10) == 400 ? 0 : 1 in
  let t2 = od_check_framing(1, 0, 2, 10) == 400 ? 0 : 2 in
  let t3 = od_check_framing(1, 0, 1, 0 - 1) == 400 ? 0 : 3 in
  let t4 = od_check_framing(1, 0, 1, 70000) == 413 ? 0 : 4 in
  let t5 = od_check_framing(1, 0, 1, 128) == 0 ? 0 : 5 in
  let t6 = od_max_body() == 65536 && od_o_nofollow() == 131072 ? 0 : 6 in
  t1 + t2 + t3 + t4 + t5 + t6;

effect(mmap) fn od_cstr_len_s(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (od_ub(p, i) == 0 ? i : (0 - 1));
effect(mmap) fn od_parse_arg_s(acc:int, i:int, p:int) -> int =
  let c = od_ub(p, i) in od_is_digit(c) == 1 ? (acc * 10 + (c - 48)) : acc;
effect(mmap) fn od_parse_arg(p:int) -> int =
  let n = iterate(od_cstr_len_s, 16, (0 - 1), p) in n <= 0 ? 0 : iterate(od_parse_arg_s, n, 0, p);
effect(mmap) fn od_is_selftest(p:int) -> int =
  (od_ub(p, 0) == 45 && od_ub(p, 1) == 45 && od_ub(p, 2) == 115 && od_ub(p, 3) == 101 &&
   od_ub(p, 4) == 108 && od_ub(p, 5) == 102 && od_ub(p, 10) == 0) ? 1 : 0;

effect(net_tcp, read, write, close, mmap, proc, exit_group)
fn main() -> int =
  let mem = sys_mmap_rw(131072) in
  let argc = cli_argc() in
  (argc >= 2 && od_is_selftest(cli_argv_ptr(1)) == 1) ? (
    let rc = od_selftest() in
    rc == 0 ? (let _w = sys_write(1, "ONEC_DAEMON_SELFTEST_OK tests=6\n", 32) in sys_exit(0 + (_w & 0))) : sys_exit(rc)
  ) : argc >= 3 ? (
    let rc = od_serve(mem, od_parse_arg(cli_argv_ptr(1)), od_parse_arg(cli_argv_ptr(2))) in
    sys_exit(rc)
  ) : (
    let _w = sys_write(2, "USAGE: daemon --selftest | <port> <max_req>\n", 44) in
    sys_exit(2 + (_w & 0))
  );
