import "std/slice.gs"
// tools/slteshka-client-request/slteshka_client_request_daemon.gs
// FLEET-NEXT-PURE-GS-CONVERSION-V1 (salts=134341..134360)
// Standalone zero-libc pure-GS HTTP daemon mirroring de2 slteshka-ms-client-request-service-1 (457.6MiB RAM).
// Routes: 29 REST endpoints (ClientRequestController + TelegramIntegrationController + /actuator/health).
// Hardening: read loop to CRLFCRLF, EINTR retry on write, SO_RCVTIMEO/SO_SNDTIMEO (1s),
//   SIGPIPE=SIG_IGN, EINTR drain (CR_HTTP_DRAIN_OK), O_NOFOLLOW=131072, FD_DELTA=0.

/// Reads an unsigned byte (0..255) from buffer b at offset off.
effect(mmap) fn cr_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes a single masked byte into buffer b at offset off.
effect(mmap) fn cr_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// Writes a 16-bit little-endian integer into buffer b at offset off.
effect(mmap) fn cr_p16_le(b:int, o:int, v:int) -> int = cr_sb(b, o, v) + cr_sb(b, o + 1, v >> 8);
/// Writes a 16-bit big-endian integer into buffer b at offset off.
effect(mmap) fn cr_p16_be(b:int, o:int, v:int) -> int = cr_sb(b, o, v >> 8) + cr_sb(b, o + 1, v);
/// Writes a 32-bit little-endian integer into buffer b at offset off.
effect(mmap) fn cr_p32_le(b:int, o:int, v:int) -> int =
  cr_sb(b, o, v) + cr_sb(b, o + 1, v >> 8) + cr_sb(b, o + 2, v >> 16) + cr_sb(b, o + 3, v >> 24);
/// Reads a 64-bit little-endian integer from buffer b at offset off.
effect(mmap) fn cr_g64_le(b:int, o:int) -> int = buf_u64(b, o);

/// Returns the arena base offset for the daemon salt buffer.
fn cr_salt_base() -> int = 134341;
/// Returns the maximum allowed HTTP request body size.
fn cr_max_body() -> int = 65536;
/// Returns the O_NOFOLLOW open flag constant.
fn cr_o_nofollow() -> int = 131072;
/// Converts an uppercase ASCII byte to lowercase.
fn cr_lower(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;
/// Returns non-zero if a byte is an ASCII decimal digit ('0'..'9').

// Method: 1=GET, 2=POST, 3=PATCH, 4=PUT, 0=other
/// Checks whether the HTTP request line starts with the expected method.
effect(mmap) fn cr_match_method(b:int, rlen:int) -> int =
  (rlen >= 4 && buf_byte(b, 0 + 0) == 71 && buf_byte(b, 0 + 1) == 69 && buf_byte(b, 0 + 2) == 84 && buf_byte(b, 0 + 3) == 32) ? 1 :
  (rlen >= 5 && buf_byte(b, 0 + 0) == 80 && buf_byte(b, 0 + 1) == 79 && buf_byte(b, 0 + 2) == 83 && buf_byte(b, 0 + 3) == 84 && buf_byte(b, 0 + 4) == 32) ? 2 :
  (rlen >= 6 && buf_byte(b, 0 + 0) == 80 && buf_byte(b, 0 + 1) == 65 && buf_byte(b, 0 + 2) == 84 && buf_byte(b, 0 + 3) == 67 && buf_byte(b, 0 + 4) == 72 && buf_byte(b, 0 + 5) == 32) ? 3 :
  (rlen >= 4 && buf_byte(b, 0 + 0) == 80 && buf_byte(b, 0 + 1) == 85 && buf_byte(b, 0 + 2) == 84 && buf_byte(b, 0 + 3) == 32) ? 4 :
  (rlen >= 5 && buf_byte(b, 0 + 0) == 72 && buf_byte(b, 0 + 1) == 69 && buf_byte(b, 0 + 2) == 65 && buf_byte(b, 0 + 3) == 68 && buf_byte(b, 0 + 4) == 32) ? 32 : 0;

/// Scans one step for the first occurrence of byte ch in a buffer slice.
effect(mmap) fn cr_find_byte_s(acc:int, i:int, ctx:int) -> int =
  acc >= 0 ? acc : (
    let b = cr_g64_le(ctx, 0) in
    let s = cr_g64_le(ctx, 8) in
    let e = cr_g64_le(ctx, 16) in
    let t = cr_g64_le(ctx, 24) in
    let pos = s + i in
    pos >= e ? (0 - 1) : (buf_byte(b, pos) == t ? pos : (0 - 1))
  );

/// Returns the index of byte ch within [off, off+len), or -1 if absent.
effect(mmap) fn cr_find_byte(b:int, s:int, e:int, t:int, ctx:int) -> int =
  let _c = buf_set_u64(ctx, 0, b) + buf_set_u64(ctx, 8, s) + buf_set_u64(ctx, 16, e) + buf_set_u64(ctx, 24, t) in
  let n = (e > s) ? (e - s) : 0 in
  iterate(cr_find_byte_s, n, (0 - 1) + (_c & 0), ctx);

/// Scans one step for the CRLFCRLF end-of-headers marker.
effect(mmap) fn cr_find_hdr_end_s(acc:int, i:int, ctx:int) -> int =
  acc >= 0 ? acc : (
    let b = cr_g64_le(ctx, 0) in
    let rlen = cr_g64_le(ctx, 8) in
    (i + 3 >= rlen) ? (0 - 1) :
    (buf_byte(b, i) == 13 && buf_byte(b, i + 1) == 10 && buf_byte(b, i + 2) == 13 && buf_byte(b, i + 3) == 10) ? (i + 4) : (0 - 1)
  );

/// Finds the byte offset terminating the HTTP request header block.
effect(mmap) fn cr_find_hdr_end(b:int, rlen:int, ctx:int) -> int =
  let _c = buf_set_u64(ctx, 0, b) + buf_set_u64(ctx, 8, rlen) in
  iterate(cr_find_hdr_end_s, rlen, (0 - 1) + (_c & 0), ctx);

/// Matches client-request subroutes under the items endpoint.
effect(mmap) fn cr_route_items_sub(b:int, sl:int, sn:int) -> int =
  (sn == 7 && buf_byte(b, sl + 0) == 47 && buf_byte(b, sl + 1) == 111 && buf_byte(b, sl + 2) == 102 && buf_byte(b, sl + 3) == 102 && buf_byte(b, sl + 4) == 101 && buf_byte(b, sl + 5) == 114 && buf_byte(b, sl + 6) == 115) ? 8 :
  (sn == 13 && buf_u64(b, sl) == 7022926448984158767 && buf_byte(b, sl + 8) == 116 && buf_byte(b, sl + 9) == 105 && buf_byte(b, sl + 10) == 111 && buf_byte(b, sl + 11) == 110 && buf_byte(b, sl + 12) == 115) ? 9 :
  (sn == 17 && buf_u64(b, sl) == 7310302538894569519 && buf_u64(b, sl + 8) == 8028074707240969261 && buf_byte(b, sl + 16) == 110) ? 10 :
  (sn == 14 && buf_u64(b, sl) == 7310302538894569519 && buf_byte(b, sl + 8) == 45 && buf_byte(b, sl + 9) == 99 && buf_byte(b, sl + 10) == 104 && buf_byte(b, sl + 11) == 101 && buf_byte(b, sl + 12) == 99 && buf_byte(b, sl + 13) == 107) ? 11 :
  (sn == 8 && buf_u64(b, sl) == 8751179571877472303) ? 12 :
  (sn == 11 && buf_u64(b, sl) == 8319122006681936943 && buf_byte(b, sl + 8) == 105 && buf_byte(b, sl + 9) == 111 && buf_byte(b, sl + 10) == 110) ? 13 :
  (sn == 16 && buf_u64(b, sl) == 7598827541045470511 && buf_u64(b, sl + 8) == 8316862535935290991) ? 14 : 0;

/// Matches client-request subroutes under the offers endpoint.
effect(mmap) fn cr_route_offers_sub(b:int, sl:int, sn:int) -> int =
  (sn == 7 && buf_byte(b, sl + 0) == 47 && buf_byte(b, sl + 1) == 118 && buf_byte(b, sl + 2) == 101 && buf_byte(b, sl + 3) == 114 && buf_byte(b, sl + 4) == 105 && buf_byte(b, sl + 5) == 102 && buf_byte(b, sl + 6) == 121) ? 15 :
  (sn == 7 && buf_byte(b, sl + 0) == 47 && buf_byte(b, sl + 1) == 114 && buf_byte(b, sl + 2) == 101 && buf_byte(b, sl + 3) == 106 && buf_byte(b, sl + 4) == 101 && buf_byte(b, sl + 5) == 99 && buf_byte(b, sl + 6) == 116) ? 16 :
  (sn == 7 && buf_byte(b, sl + 0) == 47 && buf_byte(b, sl + 1) == 101 && buf_byte(b, sl + 2) == 120 && buf_byte(b, sl + 3) == 112 && buf_byte(b, sl + 4) == 105 && buf_byte(b, sl + 5) == 114 && buf_byte(b, sl + 6) == 101) ? 17 :
  (sn == 13 && buf_u64(b, sl) == 7022926448984158767 && buf_byte(b, sl + 8) == 116 && buf_byte(b, sl + 9) == 105 && buf_byte(b, sl + 10) == 111 && buf_byte(b, sl + 11) == 110 && buf_byte(b, sl + 12) == 115) ? 18 : 0;

/// Matches client-request subroutes under the result/resolution endpoint.
effect(mmap) fn cr_route_res_sub(b:int, sl:int, sn:int) -> int =
  (sn == 7 && buf_byte(b, sl + 0) == 47 && buf_byte(b, sl + 1) == 115 && buf_byte(b, sl + 2) == 116 && buf_byte(b, sl + 3) == 97 && buf_byte(b, sl + 4) == 116 && buf_byte(b, sl + 5) == 117 && buf_byte(b, sl + 6) == 115) ? 19 :
  (sn == 8 && buf_u64(b, sl) == 7310293708390625839) ? 20 : 0;

/// Maps a parsed HTTP request path to its internal route identifier.
effect(mmap) fn cr_route_id(b:int, o:int, raw_n:int, ctx:int) -> int =
  let q = cr_find_byte(b, o, o + raw_n, 63, ctx) in
  let n = q >= 0 ? (q - o) : raw_n in
  (n == 16 && buf_u64(b, o) == 8031151192600174895 && buf_u64(b, o + 8) == 7526760042811895666) ? 1 :
  (n < 21 || !(buf_u64(b, o) == 7596555726750769455 && buf_u64(b, o + 8) == 8462656715869154917 && buf_byte(b, o + 16) == 101 && buf_byte(b, o + 17) == 115 && buf_byte(b, o + 18) == 116 && buf_byte(b, o + 19) == 115 && buf_byte(b, o + 20) == 47)) ? 0 : (
    let r = o + 21 in
    let rn = n - 21 in
    (rn >= 18 && buf_u64(b, r) == 7809644666444607081 && buf_u64(b, r + 8) == 7021788454331970607 && buf_byte(b, r + 16) == 109 && buf_byte(b, r + 17) == 47) ? 21 :
    (rn == 8 && buf_u64(b, r) == 8319383698888684144) ? 2 :
    (rn == 5 && buf_byte(b, r + 0) == 105 && buf_byte(b, r + 1) == 116 && buf_byte(b, r + 2) == 101 && buf_byte(b, r + 3) == 109 && buf_byte(b, r + 4) == 115) ? 5 :
    (rn == 21 && buf_u64(b, r) == 8458938172911744105 && buf_u64(b, r + 8) == 3271148665983036528 && buf_byte(b, r + 16) == 99 && buf_byte(b, r + 17) == 104 && buf_byte(b, r + 18) == 101 && buf_byte(b, r + 19) == 99 && buf_byte(b, r + 20) == 107) ? 6 :
    (rn >= 9 && buf_u64(b, r) == 8319383698888684144 && buf_byte(b, r + 8) == 47) ? (
      let id0 = r + 9 in
      let end = r + rn in
      let sl = cr_find_byte(b, id0, end, 47, ctx) in
      sl < 0 ? (end > id0 ? 3 : 0) :
      (sl == id0 ? 0 : (((end - sl) == 6 && buf_byte(b, sl + 0) == 47 && buf_byte(b, sl + 1) == 105 && buf_byte(b, sl + 2) == 116 && buf_byte(b, sl + 3) == 101 && buf_byte(b, sl + 4) == 109 && buf_byte(b, sl + 5) == 115) ? 4 : 0))
    ) :
    (rn >= 6 && buf_byte(b, r + 0) == 105 && buf_byte(b, r + 1) == 116 && buf_byte(b, r + 2) == 101 && buf_byte(b, r + 3) == 109 && buf_byte(b, r + 4) == 115 && buf_byte(b, r + 5) == 47) ? (
      let id0 = r + 6 in
      let end = r + rn in
      let sl = cr_find_byte(b, id0, end, 47, ctx) in
      sl < 0 ? (end > id0 ? 7 : 0) :
      (sl == id0 ? 0 : cr_route_items_sub(b, sl, end - sl))
    ) :
    (rn >= 7 && buf_byte(b, r + 0) == 111 && buf_byte(b, r + 1) == 102 && buf_byte(b, r + 2) == 102 && buf_byte(b, r + 3) == 101 && buf_byte(b, r + 4) == 114 && buf_byte(b, r + 5) == 115 && buf_byte(b, r + 6) == 47) ? (
      let id0 = r + 7 in
      let end = r + rn in
      let sl = cr_find_byte(b, id0, end, 47, ctx) in
      (sl < 0 || sl == id0) ? 0 : cr_route_offers_sub(b, sl, end - sl)
    ) :
    (rn >= 13 && buf_u64(b, r) == 8386114214840984946 && buf_byte(b, r + 8) == 105 && buf_byte(b, r + 9) == 111 && buf_byte(b, r + 10) == 110 && buf_byte(b, r + 11) == 115 && buf_byte(b, r + 12) == 47) ? (
      let id0 = r + 13 in
      let end = r + rn in
      let sl = cr_find_byte(b, id0, end, 47, ctx) in
      (sl < 0 || sl == id0) ? 0 : cr_route_res_sub(b, sl, end - sl)
    ) : 0
  );

/// Maps a route identifier to its default HTTP status code.
fn cr_route_status(rid:int, m:int) -> int =
  rid == 0 ? 404 :
  rid == 21 ? 403 :
  rid == 1 ? ((m == 1 || m == 32) ? 200 : 405) :
  rid == 2 ? (m == 2 ? 201 : 405) :
  rid == 3 ? ((m == 1 || m == 3) ? 200 : 405) :
  rid == 4 ? (m == 2 ? 201 : 405) :
  rid == 5 ? (m == 1 ? 401 : 405) :
  rid == 6 ? (m == 2 ? 200 : 405) :
  rid == 7 ? ((m == 1 || m == 3) ? 200 : 405) :
  rid == 8 ? (m == 2 ? 201 : (m == 1 ? 200 : 405)) :
  rid == 9 ? (m == 1 ? 200 : 405) :
  rid == 10 ? (m == 1 ? 200 : 405) :
  rid == 11 ? (m == 2 ? 200 : 405) :
  rid == 12 ? (m == 1 ? 200 : 405) :
  rid == 13 ? ((m == 1 || m == 2) ? 200 : 405) :
  rid == 14 ? (m == 2 ? 201 : (m == 1 ? 200 : 405)) :
  rid == 15 ? (m == 2 ? 200 : 405) :
  rid == 16 ? (m == 2 ? 200 : 405) :
  rid == 17 ? (m == 2 ? 200 : 405) :
  rid == 18 ? (m == 2 ? 201 : 405) :
  rid == 19 ? (m == 2 ? 200 : 405) :
  rid == 20 ? (m == 2 ? 200 : 405) : 404;

/// Checks whether a header line name matches Content-Length case-insensitively.
effect(mmap) fn cr_hdr_is_cl(b:int, o:int) -> int =
  (cr_lower(buf_byte(b, o)) == 99 && cr_lower(buf_byte(b, o + 1)) == 111 && cr_lower(buf_byte(b, o + 2)) == 110 &&
   cr_lower(buf_byte(b, o + 3)) == 116 && cr_lower(buf_byte(b, o + 4)) == 101 && cr_lower(buf_byte(b, o + 5)) == 110 &&
   cr_lower(buf_byte(b, o + 6)) == 116 && buf_byte(b, o + 7) == 45 &&
   cr_lower(buf_byte(b, o + 8)) == 108 && cr_lower(buf_byte(b, o + 9)) == 101 && cr_lower(buf_byte(b, o + 10)) == 110 &&
   cr_lower(buf_byte(b, o + 11)) == 103 && cr_lower(buf_byte(b, o + 12)) == 116 && cr_lower(buf_byte(b, o + 13)) == 104 &&
   buf_byte(b, o + 14) == 58) ? 1 : 0;

/// Checks whether a header line name matches Transfer-Encoding case-insensitively.
effect(mmap) fn cr_hdr_is_te(b:int, o:int) -> int =
  (cr_lower(buf_byte(b, o)) == 116 && cr_lower(buf_byte(b, o + 1)) == 114 && cr_lower(buf_byte(b, o + 2)) == 97 &&
   cr_lower(buf_byte(b, o + 3)) == 110 && cr_lower(buf_byte(b, o + 4)) == 115 && cr_lower(buf_byte(b, o + 5)) == 102 &&
   cr_lower(buf_byte(b, o + 6)) == 101 && cr_lower(buf_byte(b, o + 7)) == 114 && buf_byte(b, o + 8) == 45 &&
   cr_lower(buf_byte(b, o + 9)) == 101 && cr_lower(buf_byte(b, o + 10)) == 110 && cr_lower(buf_byte(b, o + 11)) == 99 &&
   cr_lower(buf_byte(b, o + 12)) == 111 && cr_lower(buf_byte(b, o + 13)) == 100 && cr_lower(buf_byte(b, o + 14)) == 105 &&
   cr_lower(buf_byte(b, o + 15)) == 110 && cr_lower(buf_byte(b, o + 16)) == 103 && buf_byte(b, o + 17) == 58) ? 1 : 0;

/// Accumulates one decimal digit while parsing an HTTP Content-Length value.
effect(mmap) fn cr_parse_uint_s(acc:int, i:int, ctx:int) -> int =
  let b = cr_g64_le(ctx, 0) in
  let pos = cr_g64_le(ctx, 8) + i in
  let end = cr_g64_le(ctx, 16) in
  (pos >= end || acc == (0 - 2)) ? acc : (
    let c = buf_byte(b, pos) in
    (c == 32 || c == 9) ? acc :
    c == 13 ? acc :
    bslice_is_digit(c) == 1 ? (
      let v = acc < 0 ? 0 : acc in
      v > 10000000 ? (0 - 2) : (v * 10 + (c - 48))
    ) : (0 - 2)
  );

/// Scans one HTTP header line for framing headers (CL/TE).
effect(mmap) fn cr_scan_hdr_s(acc:int, i:int, ctx:int) -> int =
  let b = cr_g64_le(ctx, 0) in
  let hdr_end = cr_g64_le(ctx, 8) in
  let st = cr_g64_le(ctx, 16) in
  let pos = acc in
  pos >= hdr_end ? pos : (
    let nl = cr_find_byte(b, pos, hdr_end, 10, st + 64) in
    let line_end = nl >= 0 ? nl : hdr_end in
    let line_len = line_end - pos in
    let _cl = (line_len >= 15 && cr_hdr_is_cl(b, pos) == 1) ? (
      let c0 = cr_g64_le(st, 0) in
      let _p = buf_set_u64(st + 128, 0, b) + buf_set_u64(st + 128, 8, pos + 15) + buf_set_u64(st + 128, 16, line_end) in
      let cv = iterate(cr_parse_uint_s, (line_end > pos + 15 ? line_end - pos - 15 : 0), (0 - 1) + (_p & 0), st + 128) in
      let _u = buf_set_u64(st, 0, c0 + 1) + buf_set_u64(st, 8, cv < 0 ? (0 - 1) : cv) in
      _u & 0
    ) : 0 in
    let _te = (line_len >= 18 && cr_hdr_is_te(b, pos) == 1) ? (buf_set_u64(st, 16, 1) & 0) : 0 in
    (line_end + 1) + ((_cl + _te + i) & 0)
  );

/// Validates HTTP request framing and rejects ambiguous CL/TE requests.
fn cr_check_framing(has_cl:int, has_te:int, cl_count:int, cl_val:int) -> int =
  (has_cl != 0 && has_te != 0) ? 400 :
  (cl_count > 1) ? 400 :
  (has_cl != 0 && cl_val < 0) ? 400 :
  (has_cl != 0 && cl_val > cr_max_body()) ? 413 : 0;

/// Configures send/receive timeouts on an accepted client socket.
effect(net_tcp, mmap) fn cr_set_sock_timeo(fd:int, tv:int, secs:int, usecs:int) -> int =
  let u = buf_set_u64(tv, 0, secs) + buf_set_u64(tv, 8, usecs) in
  let r1 = sys_setsockopt(fd, 1, 20, tv + (u & 0), 16) in
  let r2 = sys_setsockopt(fd, 1, 21, tv + (u & 0), 16) in
  (r1 + r2) & 0;

// write_all loop with EINTR (-4) and EAGAIN (-11) retry, fail-closed
/// Writes remaining response bytes in one retry step to the client fd.
effect(net_tcp, write, mmap) fn cr_write_all_step(acc:int, i:int, wctx:int) -> int =
  let done = cr_g64_le(wctx, 24) in
  let total = cr_g64_le(wctx, 16) in
  (done != 0 || acc >= total) ? acc : (
    let cfd = cr_g64_le(wctx, 0) in
    let buf = cr_g64_le(wctx, 8) in
    let nw = sys_write(cfd, buf + acc, total - acc) in
    (nw == (0 - 4) || nw == (0 - 11)) ? (acc + (i & 0)) :
    nw <= 0 ? (let _d = buf_set_u64(wctx, 24, 1) in acc + (_d & 0)) :
    (acc + nw)
  );

/// Writes an entire response buffer to a file descriptor, handling short writes.
effect(net_tcp, write, mmap) fn cr_write_all(cfd:int, buf:int, total:int, wctx:int) -> int =
  let _w = buf_set_u64(wctx, 0, cfd) + buf_set_u64(wctx, 8, buf) + buf_set_u64(wctx, 16, total) + buf_set_u64(wctx, 24, 0) in
  let sent = iterate(cr_write_all_step, 64, 0 + (_w & 0), wctx) in
  sent == total ? 0 : 1;

/// Formats and sends an HTTP status line and body response to the client.
effect(net_tcp, write, mmap) fn cr_send_resp(cfd:int, code:int, mem:int) -> int =
  let wctx = mem + 65024 in
  let out = mem + 65536 in
  code == 206 ? (
    let _p = buf_set_u64(out, 0, 3543824036068086856) + buf_set_u64(out, 8, 957946345412375072) + buf_set_u64(out, 16, 8389754706581209866) + buf_set_u64(out, 24, 6998658028286858285) + buf_set_u64(out, 32, 7598805550879240304) + buf_set_u64(out, 40, 8299681588882402927) + buf_set_u64(out, 48, 8026027408184930928) + buf_set_u64(out, 56, 7022647164135175279) + buf_set_u64(out, 64, 7650264974697328500) + buf_set_u64(out, 72, 7957652777041031027) + buf_set_u64(out, 80, 4210425200352912750) + buf_set_u64(out, 88, 724346661541536544) + buf_set_u64(out, 96, 3275364211029339971) + buf_set_u64(out, 104, 2322283407023695180) + bslice_put_u32_le(out, 112, 168638772) + buf_set_byte(out, 116, 13) + buf_set_byte(out, 117, 10) in
    cr_write_all(cfd, out + (_p & 0), 118, wctx)
  ) :
  code == 205 ? (
    let _p = buf_set_u64(out, 0, 3543824036068086856) + buf_set_u64(out, 8, 957946345412375072) + buf_set_u64(out, 16, 8389754706581209866) + buf_set_u64(out, 24, 6998658028286858285) + buf_set_u64(out, 32, 7598805550879240304) + buf_set_u64(out, 40, 8299681588882402927) + buf_set_u64(out, 48, 8026027408184930928) + buf_set_u64(out, 56, 7022647164135175279) + buf_set_u64(out, 64, 7650264974697328500) + buf_set_u64(out, 72, 7957652777041031027) + buf_set_u64(out, 80, 4210425200352912750) + buf_set_u64(out, 88, 724346661541536544) + buf_set_u64(out, 96, 3275364211029339971) + buf_set_u64(out, 104, 2322283407023695180) + buf_set_u64(out, 112, 2484590670544451892) + buf_set_u64(out, 120, 4189037551708894323) + buf_set_u64(out, 128, 8243595215874577698) + buf_set_u64(out, 136, 2475636339810268527) + buf_set_u64(out, 144, 8319104461506505068) + buf_set_u64(out, 152, 7594301959987932194) + bslice_put_u32_le(out, 160, 1936942446) + buf_set_byte(out, 164, 34) + buf_set_byte(out, 165, 93) + buf_set_byte(out, 166, 125) in
    cr_write_all(cfd, out + (_p & 0), 167, wctx)
  ) :
  code == 200 ? (
    let _p = buf_set_u64(out, 0, 3543824036068086856) + buf_set_u64(out, 8, 957946345412375072) + buf_set_u64(out, 16, 8389754706581209866) + buf_set_u64(out, 24, 6998658028286858285) + buf_set_u64(out, 32, 7598805550879240304) + buf_set_u64(out, 40, 4282482837169335919) + buf_set_u64(out, 48, 4428275880126670947) + buf_set_u64(out, 56, 4830688085237191765) + buf_set_u64(out, 64, 8028075781016940143) + buf_set_u64(out, 72, 7310309131462654574) + buf_set_u64(out, 80, 7954892334481738253) + buf_set_u64(out, 88, 7526754601086496116) + buf_set_u64(out, 96, 724246166920175674) + buf_set_u64(out, 104, 7163386916009878139) + buf_set_u64(out, 112, 7307491043417137765) + buf_set_u64(out, 120, 7310874250627085422) + buf_set_u64(out, 128, 7599387201283912819) + buf_set_u64(out, 136, 7022364309583979875) + buf_set_u64(out, 144, 5788570529136080244) + buf_set_u64(out, 152, 7956003940567493666) + buf_set_u64(out, 160, 8803819733372248677) + buf_set_u64(out, 168, 7161402270812172901) + buf_set_byte(out, 176, 34) + buf_set_byte(out, 177, 125) + buf_set_byte(out, 178, 10) in
    cr_write_all(cfd, out + (_p & 0), 179, wctx)
  ) :
  code == 201 ? (
    let _p = buf_set_u64(out, 0, 3543824036068086856) + buf_set_u64(out, 8, 7309978950718992928) + buf_set_u64(out, 16, 8017262814284837985) + buf_set_u64(out, 24, 8742662754724574318) + buf_set_u64(out, 32, 7813868915942647152) + buf_set_u64(out, 40, 3417791665935573865) + buf_set_u64(out, 48, 7018969126163936106) + buf_set_u64(out, 56, 5067769203132822386) + buf_set_u64(out, 64, 7957419925332375597) + buf_set_u64(out, 72, 2322289982652572517) + buf_set_u64(out, 80, 4830688279687818339) + buf_set_u64(out, 88, 5489171538331856495) + buf_set_u64(out, 96, 4044296685682650725) + buf_set_u64(out, 104, 8296328746668526896) + buf_set_u64(out, 112, 4189022081053520485) + buf_set_u64(out, 120, 3275364210844656418) + buf_set_u64(out, 128, 3275369708604450162) + buf_set_u64(out, 136, 2478496474547250547) + buf_set_u64(out, 144, 8319683848551211564) + buf_set_u64(out, 152, 6071209992288090658) + buf_set_u64(out, 160, 7453005630788486213) + buf_set_u64(out, 168, 8315652870043430505) + buf_set_u64(out, 176, 7596496628151056941) + bslice_put_u32_le(out, 184, 2099405666) + buf_set_byte(out, 188, 10) in
    cr_write_all(cfd, out + (_p & 0), 189, wctx)
  ) :
  code == 202 ? (
    let _p = buf_set_u64(out, 0, 3543824036068086856) + buf_set_u64(out, 8, 957946345412375072) + buf_set_u64(out, 16, 8389754706581209866) + buf_set_u64(out, 24, 6998658028286858285) + buf_set_u64(out, 32, 7598805550879240304) + buf_set_u64(out, 40, 4282482837169335919) + buf_set_u64(out, 48, 4428275880126670947) + buf_set_u64(out, 56, 4830688085237191765) + buf_set_u64(out, 64, 8028075781016940143) + buf_set_u64(out, 72, 7310309131462654574) + buf_set_u64(out, 80, 7954892334481738253) + buf_set_u64(out, 88, 7526754601086496116) + buf_set_u64(out, 96, 724246166869647418) + buf_set_u64(out, 104, 2482448102123446907) + buf_set_u64(out, 112, 8390052320936549178) + buf_set_u64(out, 120, 8080069267101477985) + buf_set_u64(out, 128, 2462396122508126049) + buf_set_u64(out, 136, 3472902182061894003) + buf_set_byte(out, 144, 125) + buf_set_byte(out, 145, 10) in
    cr_write_all(cfd, out + (_p & 0), 146, wctx)
  ) :
  code == 203 ? (
    let _p = buf_set_u64(out, 0, 3543824036068086856) + buf_set_u64(out, 8, 957946345412375072) + buf_set_u64(out, 16, 8389754706581209866) + buf_set_u64(out, 24, 6998658028286858285) + buf_set_u64(out, 32, 7598805550879240304) + buf_set_u64(out, 40, 4282482837169335919) + buf_set_u64(out, 48, 4428275880126670947) + buf_set_u64(out, 56, 4830688085237191765) + buf_set_u64(out, 64, 8028075781016940143) + buf_set_u64(out, 72, 7310309131462654574) + buf_set_u64(out, 80, 7954892334481738253) + buf_set_u64(out, 88, 7526754601086496116) + buf_set_u64(out, 96, 6560070144040837178) + buf_set_byte(out, 104, 93) + buf_set_byte(out, 105, 10) in
    cr_write_all(cfd, out + (_p & 0), 106, wctx)
  ) :
  code == 400 ? (
    let _p = buf_set_u64(out, 0, 3543824036068086856) + buf_set_u64(out, 8, 7233135182548579360) + buf_set_u64(out, 16, 8391162085809410592) + buf_set_u64(out, 24, 7954892334481738253) + buf_set_u64(out, 32, 2322280091609214324) + buf_set_u64(out, 40, 8386093285582598241) + buf_set_u64(out, 48, 7957705966486450025) + buf_set_u64(out, 56, 7162252202994764301) + buf_set_u64(out, 64, 7810121614123559284) + buf_set_u64(out, 72, 7957652777040442223) + buf_set_u64(out, 80, 7954848074930480500) + buf_set_u64(out, 88, 951440535282283623) + buf_set_u64(out, 96, 8246765066436349194) + buf_set_u64(out, 104, 7233170375677473391) + buf_set_u64(out, 112, 8391162085809418847) + buf_set_byte(out, 120, 34) + buf_set_byte(out, 121, 125) + buf_set_byte(out, 122, 10) in
    cr_write_all(cfd, out + (_p & 0), 123, wctx)
  ) :
  code == 401 ? (
    let _p = buf_set_u64(out, 0, 3543824036068086856) + buf_set_u64(out, 8, 7020642465869739040) + buf_set_u64(out, 16, 7312272885205726325) + buf_set_u64(out, 24, 7310589519274315108) + buf_set_u64(out, 32, 4207893093253215342) + buf_set_u64(out, 40, 7017568558837162272) + buf_set_u64(out, 48, 8030879312480528756) + buf_set_u64(out, 56, 7308900669414051182) + buf_set_u64(out, 64, 7142773254999602275) + buf_set_u64(out, 72, 8017262814302531436) + buf_set_u64(out, 80, 7299259074152330350) + buf_set_u64(out, 88, 3472592222912014190) + buf_set_u64(out, 96, 7143407242061679926) + buf_set_u64(out, 104, 5495273603402654831) + buf_set_u64(out, 112, 5856177459854984521) + buf_set_u64(out, 120, 6143296178211734869) + buf_set_u64(out, 128, 5284219095965714516) + buf_set_u64(out, 136, 7308535343240987986) + buf_set_u64(out, 144, 2466321564860248947) + buf_set_u64(out, 152, 15041688644371914192) + buf_set_u64(out, 160, 15038874535002689983) + buf_set_u64(out, 168, 2359271104519590069) + buf_set_u64(out, 176, 10147097940671381456) + buf_set_u64(out, 184, 12740879955455424464) + buf_set_u64(out, 192, 10147097940520370897) + bslice_put_u32_le(out, 200, 1297236768) + buf_set_byte(out, 204, 34) + buf_set_byte(out, 205, 125) + buf_set_byte(out, 206, 10) in
    cr_write_all(cfd, out + (_p & 0), 207, wctx)
  ) :
  code == 4001 ? (
    let _p = buf_set_u64(out, 0, 3543824036068086856) + buf_set_u64(out, 8, 7233135182548579360) + buf_set_u64(out, 16, 8391162085809410592) + buf_set_u64(out, 24, 7954892334481738253) + buf_set_u64(out, 32, 2322280091609214324) + buf_set_u64(out, 40, 8386093285582598241) + buf_set_u64(out, 48, 7957705966486450025) + buf_set_u64(out, 56, 7162252202994764301) + buf_set_u64(out, 64, 7810121614123559284) + buf_set_u64(out, 72, 7957652777040442223) + buf_set_u64(out, 80, 7954848074930480500) + buf_set_u64(out, 88, 4121410623486063719) + buf_set_u64(out, 96, 8026296872749304333) + buf_set_u64(out, 104, 5281670277282030948) + buf_set_u64(out, 112, 6147771186426433093) + buf_set_u64(out, 120, 5927106954946433861) + buf_set_u64(out, 128, 5287034945276300609) + buf_set_u64(out, 136, 3180179368479643214) + buf_set_u64(out, 144, 7306916068917079330) + buf_set_u64(out, 152, 15039155906893986338) + buf_set_u64(out, 160, 15024238708112937146) + buf_set_u64(out, 168, 15041407590770331829) + buf_set_u64(out, 176, 13677634172854063294) + buf_set_u64(out, 184, 13677631975560687824) + buf_set_u64(out, 192, 15041970119348631760) + buf_set_u64(out, 200, 15041126313341538736) + buf_set_u64(out, 208, 4229109301790298549) + buf_set_u64(out, 216, 8386658438904705056) + bslice_put_u32_le(out, 224, 2099405897) + buf_set_byte(out, 228, 10) in
    cr_write_all(cfd, out + (_p & 0), 229, wctx)
  ) :
  code == 403 ? (
    let _p = buf_set_u64(out, 0, 3543824036068086856) + buf_set_u64(out, 8, 8245886546850362400) + buf_set_u64(out, 16, 724356496831572322) + buf_set_u64(out, 24, 3275364211029339971) + buf_set_u64(out, 32, 8097789040170924372) + buf_set_u64(out, 40, 8028075772393122928) + buf_set_u64(out, 48, 724356540033281902) + buf_set_u64(out, 56, 7598807758576447299) + buf_set_u64(out, 64, 8317986209774857839) + buf_set_u64(out, 72, 7310589519274315109) + buf_set_u64(out, 80, 8387794212349637742) + buf_set_u64(out, 88, 939577981500668520) + buf_set_u64(out, 96, 8245935278387264266) + buf_set_u64(out, 104, 7593757744480533026) + bslice_put_u32_le(out, 112, 1852138596) + buf_set_byte(out, 116, 34) + buf_set_byte(out, 117, 125) + buf_set_byte(out, 118, 10) in
    cr_write_all(cfd, out + (_p & 0), 119, wctx)
  ) :
  code == 404 ? (
    let _p = buf_set_u64(out, 0, 3543824036068086856) + buf_set_u64(out, 8, 8390010531036017696) + buf_set_u64(out, 16, 724345540655924768) + buf_set_u64(out, 24, 3275364211029339971) + buf_set_u64(out, 32, 8097789040170924372) + buf_set_u64(out, 40, 8028075772393122928) + buf_set_u64(out, 48, 724356540033281902) + buf_set_u64(out, 56, 7598807758576447299) + buf_set_u64(out, 64, 8317986209774857839) + buf_set_u64(out, 72, 7310589519274315109) + buf_set_u64(out, 80, 8387794212349637742) + buf_set_u64(out, 88, 939577981500668520) + buf_set_u64(out, 96, 8245935278387264266) + buf_set_u64(out, 104, 7376742736594090530) + bslice_put_u32_le(out, 112, 1684960623) + buf_set_byte(out, 116, 34) + buf_set_byte(out, 117, 125) + buf_set_byte(out, 118, 10) in
    cr_write_all(cfd, out + (_p & 0), 119, wctx)
  ) :
  code == 405 ? (
    let _p = buf_set_u64(out, 0, 3543824036068086856) + buf_set_u64(out, 8, 8387194681774060576) + buf_set_u64(out, 16, 2338616487853715304) + buf_set_u64(out, 24, 965007783809018945) + buf_set_u64(out, 32, 8389754706581209866) + buf_set_u64(out, 40, 6998658028286858285) + buf_set_u64(out, 48, 7598805550879240304) + buf_set_u64(out, 56, 967833511424650863) + buf_set_u64(out, 64, 8386658456067588874) + buf_set_u64(out, 72, 8028901225765171049) + buf_set_u64(out, 80, 8389765489559954803) + buf_set_u64(out, 88, 7453005811199274597) + buf_set_u64(out, 96, 724289210730309748) + buf_set_u64(out, 104, 8030606864250767885) + buf_set_u64(out, 112, 7526752396643017330) + buf_set_u64(out, 120, 7016454766408459375) + buf_set_u64(out, 128, 9016879790907419756) + buf_set_byte(out, 136, 10) in
    cr_write_all(cfd, out + (_p & 0), 137, wctx)
  ) :
  code == 413 ? (
    let _p = buf_set_u64(out, 0, 3543824036068086856) + buf_set_u64(out, 8, 8746360050558252064) + buf_set_u64(out, 16, 8029729158724677484) + buf_set_u64(out, 24, 724346610051533856) + buf_set_u64(out, 32, 3275364211029339971) + buf_set_u64(out, 40, 8097789040170924372) + buf_set_u64(out, 48, 8028075772393122928) + buf_set_u64(out, 56, 724356540033281902) + buf_set_u64(out, 64, 7598807758576447299) + buf_set_u64(out, 72, 8317986209774857839) + buf_set_u64(out, 80, 7310589519274315109) + buf_set_u64(out, 88, 8387794212349637742) + buf_set_u64(out, 96, 939577972927511144) + buf_set_u64(out, 104, 8245935278387264266) + buf_set_u64(out, 112, 8028925695094831650) + buf_set_u64(out, 120, 7809082803368191073) + bslice_put_u32_le(out, 128, 1701278305) + buf_set_byte(out, 132, 34) + buf_set_byte(out, 133, 125) + buf_set_byte(out, 134, 10) in
    cr_write_all(cfd, out + (_p & 0), 135, wctx)
  ) :
  (
    let _p = buf_set_u64(out, 0, 3543824036068086856) + buf_set_u64(out, 8, 8171027397268747296) + buf_set_u64(out, 16, 7883925121058170229) + buf_set_u64(out, 24, 8017262814554320741) + buf_set_u64(out, 32, 8742662754724574318) + buf_set_u64(out, 40, 7813868915942647152) + buf_set_u64(out, 48, 3417791665935573865) + buf_set_u64(out, 56, 8017262814453265258) + buf_set_u64(out, 64, 7957695015191670382) + buf_set_u64(out, 72, 965304617537839162) + buf_set_u64(out, 80, 8389754706581209866) + buf_set_u64(out, 88, 4208741839360314413) + buf_set_u64(out, 96, 8865913153254863392) + buf_set_u64(out, 104, 4189036426395018530) + buf_set_u64(out, 112, 8391162085809418786) + buf_set_u64(out, 120, 8391735962092794975) + buf_set_byte(out, 128, 34) + buf_set_byte(out, 129, 125) + buf_set_byte(out, 130, 10) in
    cr_write_all(cfd, out + (_p & 0), 131, wctx)
  );

/// Evaluates route, framing, and method to select the HTTP response decision.
effect(mmap) fn cr_decide(req:int, rlen:int, mem:int) -> int =
  let ctx = mem + 39808 in
  let st = mem + 40192 in
  let hdr_end = cr_find_hdr_end(req, rlen, ctx) in
  hdr_end < 0 ? 400 : (
    let method = cr_match_method(req, rlen) in
    let sp1 = cr_find_byte(req, 0, hdr_end, 32, ctx) in
    let sp2 = sp1 >= 0 ? cr_find_byte(req, sp1 + 1, hdr_end, 32, ctx) : (0 - 1) in
    let nl0 = cr_find_byte(req, 0, hdr_end, 10, ctx) in
    (sp1 < 0 || sp2 <= sp1 + 1 || nl0 < 0) ? 400 : (
      let rid = cr_route_id(req, sp1 + 1, sp2 - sp1 - 1, ctx) in
      let _z = buf_set_u64(st, 0, 0) + buf_set_u64(st, 8, 0) + buf_set_u64(st, 16, 0) in
      let _sc = buf_set_u64(ctx, 0, req) + buf_set_u64(ctx, 8, hdr_end) + buf_set_u64(ctx, 16, st) in
      let _h = iterate(cr_scan_hdr_s, 64, nl0 + 1 + ((_z + _sc) & 0), ctx) in
      let cl_count = cr_g64_le(st, 0) in
      let cl_val = cr_g64_le(st, 8) in
      let has_te = cr_g64_le(st, 16) in
      let fr = cr_check_framing(cl_count > 0 ? 1 : 0, has_te, cl_count, cl_val) + (_h & 0) in
      fr != 0 ? fr : (
        let code = cr_route_status(rid, method) in
        code != 200 ? code :
        rid == 1 ? (method == 32 ? 206 : 205) :
        (rid == 3 && method == 1 && (sp2 - sp1 - 1) != 65) ? 4001 :
        rid == 5 ? 202 :
        (rid == 6 || rid == 8 || rid == 9 || rid == 12 || rid == 14) ? 203 : 200
      )
    )
  );

effect(net_tcp, read, mmap)
/// Reads one chunk of an incoming HTTP request into the connection buffer.
fn cr_read_req_step(acc:int, i:int, rctx:int) -> int =
  let done = cr_g64_le(rctx, 16) in
  done != 0 ? acc : (
    let cfd = cr_g64_le(rctx, 0) in
    let req = cr_g64_le(rctx, 8) in
    let rem = 32768 - acc in
    rem <= 0 ? (let _d = buf_set_u64(rctx, 16, 1) in acc + (_d & 0)) : (
      let nr = sys_read(cfd, req + acc, rem) in
      nr == (0 - 4) ? (acc + (i & 0)) :
      (nr == (0 - 11) || nr == (0 - 110)) ? (let _d = buf_set_u64(rctx, 16, 2) in acc + (_d & 0)) :
      nr <= 0 ? (let _d = buf_set_u64(rctx, 16, 1) in acc + (_d & 0)) : (
        let ntot = acc + nr in
        let hend = cr_find_hdr_end(req, ntot, req + 39808) in
        let _d = hend >= 0 ? buf_set_u64(rctx, 16, 1) : 0 in
        ntot + (_d & 0)
      )
    )
  );

effect(net_tcp, read, write, close, mmap)
/// Reads, validates, dispatches, and responds to one client HTTP connection.
fn cr_handle_conn(cfd:int, mem:int) -> int =
  let req = mem in
  let tv = mem + 39680 in
  let rctx = mem + 39936 in
  let _to = cr_set_sock_timeo(cfd, tv, 1, 0) in
  let _rc = buf_set_u64(rctx, 0, cfd) + buf_set_u64(rctx, 8, req) + buf_set_u64(rctx, 16, 0) in
  let rlen = iterate(cr_read_req_step, 16, 0 + ((_to + _rc) & 0), rctx) in
  let to = cr_g64_le(rctx, 16) == 2 ? 1 : 0 in
  let code = (rlen == 0 && to == 1) ? 408 : (rlen <= 0 ? 400 : cr_decide(req, rlen, mem)) in
  let _sr = cr_send_resp(cfd, code, mem) in
  sys_close(cfd + (_sr & 0));

/// Installs SIG_IGN for SIGPIPE so client disconnects do not terminate the daemon.
effect(mmap, proc) fn cr_ignore_sigpipe(act:int) -> int =
  let a = (buf_set_u64(act, 0, 1) + buf_set_u64(act, 8, 0) + buf_set_u64(act, 16, 0) + buf_set_u64(act, 24, 0)) & 0 in
  sys_rt_sigaction(13, act + a, 0, 8);

effect(net_tcp, read, write, close, mmap)
/// Accepts and serves one incoming client connection in the serve loop.
fn cr_accept_step(acc:int, i:int, sctx:int) -> int =
  cr_g64_le(sctx, 16) != 0 ? acc : (
    let lfd = cr_g64_le(sctx, 0) in
    let mem = cr_g64_le(sctx, 8) in
    let cfd = sys_accept(lfd, 0, 0) in
    cfd == (0 - 4) ? (let _d = buf_set_u64(sctx, 16, 1) in acc + (_d & 0) + (i & 0)) :
    cfd < 0 ? acc : (let _h = cr_handle_conn(cfd, mem) in acc + 1 + ((_h + i) & 0))
  );

effect(net_tcp, read, write, close, mmap, proc)
/// Binds the listening socket and runs the client-request HTTP accept loop.
fn cr_serve(mem:int, port:int, max_req:int) -> int =
  let sa = mem + 40960 in
  let opt = mem + 41024 in
  let sctx = mem + 41216 in
  let _sig = cr_ignore_sigpipe(mem + 40832) in
  let _f = cr_p16_le(sa, 0, 2) in
  let _p = cr_p16_be(sa, 2, port) in
  let _i = buf_set_byte(sa, 4, 127) + buf_set_byte(sa, 5, 0) + buf_set_byte(sa, 6, 0) + buf_set_byte(sa, 7, 1) in
  let lfd = sys_socket(2, 1, 0 + ((_sig + _f + _p + _i) & 0)) in
  let _o = cr_p32_le(opt, 0, 1) in
  let _so = lfd >= 0 ? sys_setsockopt(lfd, 1, 2, opt + (_o & 0), 4) : 0 in
  let br = lfd >= 0 ? sys_bind(lfd, sa, 16 + (_so & 0)) : (0 - 1) in
  let lr = br == 0 ? sys_listen(lfd, 64) : (0 - 1) in
  lr != 0 ? (let _w = sys_write(2, "CR_HTTP_BIND_FAIL\n", 18) in 2 + (_w & 0)) : (
    let _s = buf_set_u64(sctx, 0, lfd) + buf_set_u64(sctx, 8, mem) + buf_set_u64(sctx, 16, 0) in
    let _wr = sys_write(1, "CR_HTTP_READY\n", 14) in
    let _ac = iterate(cr_accept_step, max_req, 0 + ((_s + _wr) & 0), sctx) in
    let _cl = sys_close(lfd) in
    let _dw = cr_g64_le(sctx, 16) != 0 ? sys_write(1, "CR_HTTP_DRAIN_OK\n", 17) : 0 in
    (_ac >= 0 && _cl == 0) ? (0 + (_dw & 0)) : 1
  );

/// Runs built-in route, framing, and parser self-tests for the daemon.
effect(mmap) fn cr_selftest(mem:int) -> int =
  let ctx = mem + 39808 in
  let tbuf = mem + 42000 in
  let t1 = cr_check_framing(1, 1, 1, 10) == 400 ? 0 : 1 in
  let t2 = cr_check_framing(1, 0, 2, 10) == 400 ? 0 : 2 in
  let t3 = cr_check_framing(1, 0, 1, 0 - 1) == 400 ? 0 : 3 in
  let t4 = cr_check_framing(1, 0, 1, 70000) == 413 ? 0 : 4 in
  let t5 = cr_check_framing(1, 0, 1, 128) == 0 ? 0 : 5 in
  let t6 = (cr_max_body() == 65536 && cr_o_nofollow() == 131072) ? 0 : 6 in
  let _s7 = buf_set_u64(tbuf, 0, 8031151192600174895) + buf_set_u64(tbuf, 8, 7526760042811895666) in
  let t7 = cr_route_status(cr_route_id(tbuf + (_s7 & 0), 0, 16, ctx), 1) == 200 ? 0 : 7 in
  let _s8 = buf_set_u64(tbuf, 0, 7596555726750769455) + buf_set_u64(tbuf, 8, 8462656715869154917) + buf_set_u64(tbuf, 16, 8030604434657801061) + buf_set_byte(tbuf, 24, 106) + buf_set_byte(tbuf, 25, 101) + buf_set_byte(tbuf, 26, 99) + buf_set_byte(tbuf, 27, 116) + buf_set_byte(tbuf, 28, 115) in
  let t8 = cr_route_status(cr_route_id(tbuf + (_s8 & 0), 0, 29, ctx), 2) == 201 ? 0 : 8 in
  let _s9 = buf_set_u64(tbuf, 0, 7596555726750769455) + buf_set_u64(tbuf, 8, 8462656715869154917) + buf_set_u64(tbuf, 16, 8030604434657801061) + buf_set_u64(tbuf, 24, 7088999461378286954) + buf_set_byte(tbuf, 32, 99) in
  let t9 = cr_route_status(cr_route_id(tbuf + (_s9 & 0), 0, 33, ctx), 3) == 200 ? 0 : 9 in
  let _s10 = buf_set_u64(tbuf, 0, 7596555726750769455) + buf_set_u64(tbuf, 8, 8462656715869154917) + buf_set_u64(tbuf, 16, 7310583747650548581) + buf_set_u64(tbuf, 24, 4424076802285073261) + buf_set_byte(tbuf, 32, 50) + buf_set_byte(tbuf, 33, 48) in
  let t10 = cr_route_status(cr_route_id(tbuf + (_s10 & 0), 0, 34, ctx), 1) == 401 ? 0 : 10 in
  let _s11 = buf_set_u64(tbuf, 0, 7596555726750769455) + buf_set_u64(tbuf, 8, 8462656715869154917) + buf_set_u64(tbuf, 16, 7310583747650548581) + buf_set_u64(tbuf, 24, 8011731536303846253) + buf_set_byte(tbuf, 32, 102) + buf_set_byte(tbuf, 33, 102) + buf_set_byte(tbuf, 34, 101) + buf_set_byte(tbuf, 35, 114) + buf_set_byte(tbuf, 36, 115) in
  let t11 = cr_route_status(cr_route_id(tbuf + (_s11 & 0), 0, 37, ctx), 2) == 201 ? 0 : 11 in
  let _s12 = buf_set_u64(tbuf, 0, 7596555726750769455) + buf_set_u64(tbuf, 8, 8462656715869154917) + buf_set_u64(tbuf, 16, 7378707289084293989) + buf_set_u64(tbuf, 24, 3414681112024412773) + buf_set_byte(tbuf, 32, 118) + buf_set_byte(tbuf, 33, 101) + buf_set_byte(tbuf, 34, 114) + buf_set_byte(tbuf, 35, 105) + buf_set_byte(tbuf, 36, 102) + buf_set_byte(tbuf, 37, 121) in
  let t12 = cr_route_status(cr_route_id(tbuf + (_s12 & 0), 0, 38, ctx), 2) == 200 ? 0 : 12 in
  let _s13 = buf_set_u64(tbuf, 0, 7596555726750769455) + buf_set_u64(tbuf, 8, 8462656715869154917) + buf_set_u64(tbuf, 16, 8315177835135529829) + buf_set_u64(tbuf, 24, 7957695015159231077) + buf_set_u64(tbuf, 32, 7309957249074540403) + buf_set_byte(tbuf, 40, 108) + buf_set_byte(tbuf, 41, 101) + buf_set_byte(tbuf, 42, 97) + buf_set_byte(tbuf, 43, 115) + buf_set_byte(tbuf, 44, 101) in
  let t13 = cr_route_status(cr_route_id(tbuf + (_s13 & 0), 0, 45, ctx), 2) == 200 ? 0 : 13 in
  let _s14 = buf_set_u64(tbuf, 0, 7596555726750769455) + buf_set_u64(tbuf, 8, 8462656715869154917) + buf_set_u64(tbuf, 16, 8389758808359203685) + buf_set_u64(tbuf, 24, 7310520237666759269) + buf_set_u64(tbuf, 32, 7291166587034756460) + buf_set_u64(tbuf, 40, 7810138351711708534) + buf_set_byte(tbuf, 48, 97) + buf_set_byte(tbuf, 49, 105) + buf_set_byte(tbuf, 50, 109) in
  let t14 = cr_route_status(cr_route_id(tbuf + (_s14 & 0), 0, 51, ctx), 2) == 403 ? 0 : 14 in
  let _s15 = buf_set_u64(tbuf, 0, 7596555726750769455) + buf_set_u64(tbuf, 8, 8462656715869154917) + buf_set_u64(tbuf, 16, 8030604434657801061) + buf_set_byte(tbuf, 24, 106) + buf_set_byte(tbuf, 25, 101) + buf_set_byte(tbuf, 26, 99) + buf_set_byte(tbuf, 27, 116) + buf_set_byte(tbuf, 28, 115) in
  let t15 = cr_route_status(cr_route_id(tbuf + (_s15 & 0), 0, 29, ctx), 1) == 405 ? 0 : 15 in
  let _s16 = buf_set_u64(tbuf, 0, 7596555726750769455) + buf_set_u64(tbuf, 8, 8462656715869154917) + buf_set_u64(tbuf, 16, 8101815404742341477) + buf_set_byte(tbuf, 24, 101) in
  let t16 = cr_route_status(cr_route_id(tbuf + (_s16 & 0), 0, 25, ctx), 1) == 404 ? 0 : 16 in
  t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 + t9 + t10 + t11 + t12 + t13 + t14 + t15 + t16;

/// Advances one byte step while measuring a NUL-terminated C string length.
effect(mmap) fn cr_cstr_len_s(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (buf_byte(p, i) == 0 ? i : (0 - 1));
/// Compares one byte position while parsing a CLI flag argument.
effect(mmap) fn cr_parse_arg_s(acc:int, i:int, p:int) -> int =
  let c = buf_byte(p, i) in bslice_is_digit(c) == 1 ? (acc * 10 + (c - 48)) : acc;
/// Parses a CLI argument value matching the requested flag prefix.
effect(mmap) fn cr_parse_arg(p:int) -> int =
  let n = iterate(cr_cstr_len_s, 16, (0 - 1), p) in n <= 0 ? 0 : iterate(cr_parse_arg_s, n, 0, p);
/// Checks whether argv contains the --selftest flag.
effect(mmap) fn cr_is_selftest(p:int) -> int =
  ((buf_u64(p, 0) & 281474976710655) == 112615744548141 && buf_byte(p, 10) == 0) ? 1 : 0;

effect(net_tcp, read, write, close, mmap, proc, exit_group)
/// Entry point dispatching --selftest or starting the client-request HTTP daemon.
fn main() -> int =
  let mem = sys_mmap_rw(131072) in
  let argc = cli_argc() in
  (argc >= 2 && cr_is_selftest(cli_argv_ptr(1)) == 1) ? (
    let rc = cr_selftest(mem) in
    rc == 0 ? (let _w = sys_write(1, "CR_DAEMON_SELFTEST_OK tests=16\n", 31) in sys_exit(0 + (_w & 0))) : sys_exit(rc)
  ) : argc >= 3 ? (
    let rc = cr_serve(mem, cr_parse_arg(cli_argv_ptr(1)), cr_parse_arg(cli_argv_ptr(2))) in
    sys_exit(rc)
  ) : (
    let _w = sys_write(2, "USAGE: daemon --selftest | <port> <max_req>\n", 44) in
    sys_exit(2 + (_w & 0))
  );
