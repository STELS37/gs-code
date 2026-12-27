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
/// Writes a 64-bit little-endian integer into buffer b at offset off.
effect(mmap) fn cr_p64_le(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v);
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
fn cr_is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

// Method: 1=GET, 2=POST, 3=PATCH, 4=PUT, 0=other
/// Checks whether the HTTP request line starts with the expected method.
effect(mmap) fn cr_match_method(b:int, rlen:int) -> int =
  (rlen >= 4 && cr_ub(b, 0 + 0) == 71 && cr_ub(b, 0 + 1) == 69 && cr_ub(b, 0 + 2) == 84 && cr_ub(b, 0 + 3) == 32) ? 1 :
  (rlen >= 5 && cr_ub(b, 0 + 0) == 80 && cr_ub(b, 0 + 1) == 79 && cr_ub(b, 0 + 2) == 83 && cr_ub(b, 0 + 3) == 84 && cr_ub(b, 0 + 4) == 32) ? 2 :
  (rlen >= 6 && cr_ub(b, 0 + 0) == 80 && cr_ub(b, 0 + 1) == 65 && cr_ub(b, 0 + 2) == 84 && cr_ub(b, 0 + 3) == 67 && cr_ub(b, 0 + 4) == 72 && cr_ub(b, 0 + 5) == 32) ? 3 :
  (rlen >= 4 && cr_ub(b, 0 + 0) == 80 && cr_ub(b, 0 + 1) == 85 && cr_ub(b, 0 + 2) == 84 && cr_ub(b, 0 + 3) == 32) ? 4 :
  (rlen >= 5 && cr_ub(b, 0 + 0) == 72 && cr_ub(b, 0 + 1) == 69 && cr_ub(b, 0 + 2) == 65 && cr_ub(b, 0 + 3) == 68 && cr_ub(b, 0 + 4) == 32) ? 32 : 0;

/// Scans one step for the first occurrence of byte ch in a buffer slice.
effect(mmap) fn cr_find_byte_s(acc:int, i:int, ctx:int) -> int =
  acc >= 0 ? acc : (
    let b = cr_g64_le(ctx, 0) in
    let s = cr_g64_le(ctx, 8) in
    let e = cr_g64_le(ctx, 16) in
    let t = cr_g64_le(ctx, 24) in
    let pos = s + i in
    pos >= e ? (0 - 1) : (cr_ub(b, pos) == t ? pos : (0 - 1))
  );

/// Returns the index of byte ch within [off, off+len), or -1 if absent.
effect(mmap) fn cr_find_byte(b:int, s:int, e:int, t:int, ctx:int) -> int =
  let _c = cr_p64_le(ctx, 0, b) + cr_p64_le(ctx, 8, s) + cr_p64_le(ctx, 16, e) + cr_p64_le(ctx, 24, t) in
  let n = (e > s) ? (e - s) : 0 in
  iterate(cr_find_byte_s, n, (0 - 1) + (_c & 0), ctx);

/// Scans one step for the CRLFCRLF end-of-headers marker.
effect(mmap) fn cr_find_hdr_end_s(acc:int, i:int, ctx:int) -> int =
  acc >= 0 ? acc : (
    let b = cr_g64_le(ctx, 0) in
    let rlen = cr_g64_le(ctx, 8) in
    (i + 3 >= rlen) ? (0 - 1) :
    (cr_ub(b, i) == 13 && cr_ub(b, i + 1) == 10 && cr_ub(b, i + 2) == 13 && cr_ub(b, i + 3) == 10) ? (i + 4) : (0 - 1)
  );

/// Finds the byte offset terminating the HTTP request header block.
effect(mmap) fn cr_find_hdr_end(b:int, rlen:int, ctx:int) -> int =
  let _c = cr_p64_le(ctx, 0, b) + cr_p64_le(ctx, 8, rlen) in
  iterate(cr_find_hdr_end_s, rlen, (0 - 1) + (_c & 0), ctx);

/// Matches client-request subroutes under the items endpoint.
effect(mmap) fn cr_route_items_sub(b:int, sl:int, sn:int) -> int =
  (sn == 7 && cr_ub(b, sl + 0) == 47 && cr_ub(b, sl + 1) == 111 && cr_ub(b, sl + 2) == 102 && cr_ub(b, sl + 3) == 102 && cr_ub(b, sl + 4) == 101 && cr_ub(b, sl + 5) == 114 && cr_ub(b, sl + 6) == 115) ? 8 :
  (sn == 13 && cr_ub(b, sl + 0) == 47 && cr_ub(b, sl + 1) == 114 && cr_ub(b, sl + 2) == 101 && cr_ub(b, sl + 3) == 115 && cr_ub(b, sl + 4) == 101 && cr_ub(b, sl + 5) == 114 && cr_ub(b, sl + 6) == 118 && cr_ub(b, sl + 7) == 97 && cr_ub(b, sl + 8) == 116 && cr_ub(b, sl + 9) == 105 && cr_ub(b, sl + 10) == 111 && cr_ub(b, sl + 11) == 110 && cr_ub(b, sl + 12) == 115) ? 9 :
  (sn == 17 && cr_ub(b, sl + 0) == 47 && cr_ub(b, sl + 1) == 112 && cr_ub(b, sl + 2) == 114 && cr_ub(b, sl + 3) == 111 && cr_ub(b, sl + 4) == 109 && cr_ub(b, sl + 5) == 105 && cr_ub(b, sl + 6) == 115 && cr_ub(b, sl + 7) == 101 && cr_ub(b, sl + 8) == 45 && cr_ub(b, sl + 9) == 100 && cr_ub(b, sl + 10) == 101 && cr_ub(b, sl + 11) == 99 && cr_ub(b, sl + 12) == 105 && cr_ub(b, sl + 13) == 115 && cr_ub(b, sl + 14) == 105 && cr_ub(b, sl + 15) == 111 && cr_ub(b, sl + 16) == 110) ? 10 :
  (sn == 14 && cr_ub(b, sl + 0) == 47 && cr_ub(b, sl + 1) == 112 && cr_ub(b, sl + 2) == 114 && cr_ub(b, sl + 3) == 111 && cr_ub(b, sl + 4) == 109 && cr_ub(b, sl + 5) == 105 && cr_ub(b, sl + 6) == 115 && cr_ub(b, sl + 7) == 101 && cr_ub(b, sl + 8) == 45 && cr_ub(b, sl + 9) == 99 && cr_ub(b, sl + 10) == 104 && cr_ub(b, sl + 11) == 101 && cr_ub(b, sl + 12) == 99 && cr_ub(b, sl + 13) == 107) ? 11 :
  (sn == 8 && cr_ub(b, sl + 0) == 47 && cr_ub(b, sl + 1) == 104 && cr_ub(b, sl + 2) == 105 && cr_ub(b, sl + 3) == 115 && cr_ub(b, sl + 4) == 116 && cr_ub(b, sl + 5) == 111 && cr_ub(b, sl + 6) == 114 && cr_ub(b, sl + 7) == 121) ? 12 :
  (sn == 11 && cr_ub(b, sl + 0) == 47 && cr_ub(b, sl + 1) == 100 && cr_ub(b, sl + 2) == 105 && cr_ub(b, sl + 3) == 115 && cr_ub(b, sl + 4) == 99 && cr_ub(b, sl + 5) == 117 && cr_ub(b, sl + 6) == 115 && cr_ub(b, sl + 7) == 115 && cr_ub(b, sl + 8) == 105 && cr_ub(b, sl + 9) == 111 && cr_ub(b, sl + 10) == 110) ? 13 :
  (sn == 16 && cr_ub(b, sl + 0) == 47 && cr_ub(b, sl + 1) == 101 && cr_ub(b, sl + 2) == 120 && cr_ub(b, sl + 3) == 101 && cr_ub(b, sl + 4) == 99 && cr_ub(b, sl + 5) == 117 && cr_ub(b, sl + 6) == 116 && cr_ub(b, sl + 7) == 105 && cr_ub(b, sl + 8) == 111 && cr_ub(b, sl + 9) == 110 && cr_ub(b, sl + 10) == 45 && cr_ub(b, sl + 11) == 108 && cr_ub(b, sl + 12) == 105 && cr_ub(b, sl + 13) == 110 && cr_ub(b, sl + 14) == 107 && cr_ub(b, sl + 15) == 115) ? 14 : 0;

/// Matches client-request subroutes under the offers endpoint.
effect(mmap) fn cr_route_offers_sub(b:int, sl:int, sn:int) -> int =
  (sn == 7 && cr_ub(b, sl + 0) == 47 && cr_ub(b, sl + 1) == 118 && cr_ub(b, sl + 2) == 101 && cr_ub(b, sl + 3) == 114 && cr_ub(b, sl + 4) == 105 && cr_ub(b, sl + 5) == 102 && cr_ub(b, sl + 6) == 121) ? 15 :
  (sn == 7 && cr_ub(b, sl + 0) == 47 && cr_ub(b, sl + 1) == 114 && cr_ub(b, sl + 2) == 101 && cr_ub(b, sl + 3) == 106 && cr_ub(b, sl + 4) == 101 && cr_ub(b, sl + 5) == 99 && cr_ub(b, sl + 6) == 116) ? 16 :
  (sn == 7 && cr_ub(b, sl + 0) == 47 && cr_ub(b, sl + 1) == 101 && cr_ub(b, sl + 2) == 120 && cr_ub(b, sl + 3) == 112 && cr_ub(b, sl + 4) == 105 && cr_ub(b, sl + 5) == 114 && cr_ub(b, sl + 6) == 101) ? 17 :
  (sn == 13 && cr_ub(b, sl + 0) == 47 && cr_ub(b, sl + 1) == 114 && cr_ub(b, sl + 2) == 101 && cr_ub(b, sl + 3) == 115 && cr_ub(b, sl + 4) == 101 && cr_ub(b, sl + 5) == 114 && cr_ub(b, sl + 6) == 118 && cr_ub(b, sl + 7) == 97 && cr_ub(b, sl + 8) == 116 && cr_ub(b, sl + 9) == 105 && cr_ub(b, sl + 10) == 111 && cr_ub(b, sl + 11) == 110 && cr_ub(b, sl + 12) == 115) ? 18 : 0;

/// Matches client-request subroutes under the result/resolution endpoint.
effect(mmap) fn cr_route_res_sub(b:int, sl:int, sn:int) -> int =
  (sn == 7 && cr_ub(b, sl + 0) == 47 && cr_ub(b, sl + 1) == 115 && cr_ub(b, sl + 2) == 116 && cr_ub(b, sl + 3) == 97 && cr_ub(b, sl + 4) == 116 && cr_ub(b, sl + 5) == 117 && cr_ub(b, sl + 6) == 115) ? 19 :
  (sn == 8 && cr_ub(b, sl + 0) == 47 && cr_ub(b, sl + 1) == 114 && cr_ub(b, sl + 2) == 101 && cr_ub(b, sl + 3) == 108 && cr_ub(b, sl + 4) == 101 && cr_ub(b, sl + 5) == 97 && cr_ub(b, sl + 6) == 115 && cr_ub(b, sl + 7) == 101) ? 20 : 0;

/// Maps a parsed HTTP request path to its internal route identifier.
effect(mmap) fn cr_route_id(b:int, o:int, raw_n:int, ctx:int) -> int =
  let q = cr_find_byte(b, o, o + raw_n, 63, ctx) in
  let n = q >= 0 ? (q - o) : raw_n in
  (n == 16 && cr_ub(b, o + 0) == 47 && cr_ub(b, o + 1) == 97 && cr_ub(b, o + 2) == 99 && cr_ub(b, o + 3) == 116 && cr_ub(b, o + 4) == 117 && cr_ub(b, o + 5) == 97 && cr_ub(b, o + 6) == 116 && cr_ub(b, o + 7) == 111 && cr_ub(b, o + 8) == 114 && cr_ub(b, o + 9) == 47 && cr_ub(b, o + 10) == 104 && cr_ub(b, o + 11) == 101 && cr_ub(b, o + 12) == 97 && cr_ub(b, o + 13) == 108 && cr_ub(b, o + 14) == 116 && cr_ub(b, o + 15) == 104) ? 1 :
  (n < 21 || !(cr_ub(b, o + 0) == 47 && cr_ub(b, o + 1) == 97 && cr_ub(b, o + 2) == 112 && cr_ub(b, o + 3) == 105 && cr_ub(b, o + 4) == 47 && cr_ub(b, o + 5) == 99 && cr_ub(b, o + 6) == 108 && cr_ub(b, o + 7) == 105 && cr_ub(b, o + 8) == 101 && cr_ub(b, o + 9) == 110 && cr_ub(b, o + 10) == 116 && cr_ub(b, o + 11) == 45 && cr_ub(b, o + 12) == 114 && cr_ub(b, o + 13) == 101 && cr_ub(b, o + 14) == 113 && cr_ub(b, o + 15) == 117 && cr_ub(b, o + 16) == 101 && cr_ub(b, o + 17) == 115 && cr_ub(b, o + 18) == 116 && cr_ub(b, o + 19) == 115 && cr_ub(b, o + 20) == 47)) ? 0 : (
    let r = o + 21 in
    let rn = n - 21 in
    (rn >= 18 && cr_ub(b, r + 0) == 105 && cr_ub(b, r + 1) == 110 && cr_ub(b, r + 2) == 116 && cr_ub(b, r + 3) == 101 && cr_ub(b, r + 4) == 114 && cr_ub(b, r + 5) == 110 && cr_ub(b, r + 6) == 97 && cr_ub(b, r + 7) == 108 && cr_ub(b, r + 8) == 47 && cr_ub(b, r + 9) == 116 && cr_ub(b, r + 10) == 101 && cr_ub(b, r + 11) == 108 && cr_ub(b, r + 12) == 101 && cr_ub(b, r + 13) == 103 && cr_ub(b, r + 14) == 114 && cr_ub(b, r + 15) == 97 && cr_ub(b, r + 16) == 109 && cr_ub(b, r + 17) == 47) ? 21 :
    (rn == 8 && cr_ub(b, r + 0) == 112 && cr_ub(b, r + 1) == 114 && cr_ub(b, r + 2) == 111 && cr_ub(b, r + 3) == 106 && cr_ub(b, r + 4) == 101 && cr_ub(b, r + 5) == 99 && cr_ub(b, r + 6) == 116 && cr_ub(b, r + 7) == 115) ? 2 :
    (rn == 5 && cr_ub(b, r + 0) == 105 && cr_ub(b, r + 1) == 116 && cr_ub(b, r + 2) == 101 && cr_ub(b, r + 3) == 109 && cr_ub(b, r + 4) == 115) ? 5 :
    (rn == 21 && cr_ub(b, r + 0) == 105 && cr_ub(b, r + 1) == 116 && cr_ub(b, r + 2) == 101 && cr_ub(b, r + 3) == 109 && cr_ub(b, r + 4) == 115 && cr_ub(b, r + 5) == 47 && cr_ub(b, r + 6) == 100 && cr_ub(b, r + 7) == 117 && cr_ub(b, r + 8) == 112 && cr_ub(b, r + 9) == 108 && cr_ub(b, r + 10) == 105 && cr_ub(b, r + 11) == 99 && cr_ub(b, r + 12) == 97 && cr_ub(b, r + 13) == 116 && cr_ub(b, r + 14) == 101 && cr_ub(b, r + 15) == 45 && cr_ub(b, r + 16) == 99 && cr_ub(b, r + 17) == 104 && cr_ub(b, r + 18) == 101 && cr_ub(b, r + 19) == 99 && cr_ub(b, r + 20) == 107) ? 6 :
    (rn >= 9 && cr_ub(b, r + 0) == 112 && cr_ub(b, r + 1) == 114 && cr_ub(b, r + 2) == 111 && cr_ub(b, r + 3) == 106 && cr_ub(b, r + 4) == 101 && cr_ub(b, r + 5) == 99 && cr_ub(b, r + 6) == 116 && cr_ub(b, r + 7) == 115 && cr_ub(b, r + 8) == 47) ? (
      let id0 = r + 9 in
      let end = r + rn in
      let sl = cr_find_byte(b, id0, end, 47, ctx) in
      sl < 0 ? (end > id0 ? 3 : 0) :
      (sl == id0 ? 0 : (((end - sl) == 6 && cr_ub(b, sl + 0) == 47 && cr_ub(b, sl + 1) == 105 && cr_ub(b, sl + 2) == 116 && cr_ub(b, sl + 3) == 101 && cr_ub(b, sl + 4) == 109 && cr_ub(b, sl + 5) == 115) ? 4 : 0))
    ) :
    (rn >= 6 && cr_ub(b, r + 0) == 105 && cr_ub(b, r + 1) == 116 && cr_ub(b, r + 2) == 101 && cr_ub(b, r + 3) == 109 && cr_ub(b, r + 4) == 115 && cr_ub(b, r + 5) == 47) ? (
      let id0 = r + 6 in
      let end = r + rn in
      let sl = cr_find_byte(b, id0, end, 47, ctx) in
      sl < 0 ? (end > id0 ? 7 : 0) :
      (sl == id0 ? 0 : cr_route_items_sub(b, sl, end - sl))
    ) :
    (rn >= 7 && cr_ub(b, r + 0) == 111 && cr_ub(b, r + 1) == 102 && cr_ub(b, r + 2) == 102 && cr_ub(b, r + 3) == 101 && cr_ub(b, r + 4) == 114 && cr_ub(b, r + 5) == 115 && cr_ub(b, r + 6) == 47) ? (
      let id0 = r + 7 in
      let end = r + rn in
      let sl = cr_find_byte(b, id0, end, 47, ctx) in
      (sl < 0 || sl == id0) ? 0 : cr_route_offers_sub(b, sl, end - sl)
    ) :
    (rn >= 13 && cr_ub(b, r + 0) == 114 && cr_ub(b, r + 1) == 101 && cr_ub(b, r + 2) == 115 && cr_ub(b, r + 3) == 101 && cr_ub(b, r + 4) == 114 && cr_ub(b, r + 5) == 118 && cr_ub(b, r + 6) == 97 && cr_ub(b, r + 7) == 116 && cr_ub(b, r + 8) == 105 && cr_ub(b, r + 9) == 111 && cr_ub(b, r + 10) == 110 && cr_ub(b, r + 11) == 115 && cr_ub(b, r + 12) == 47) ? (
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
  (cr_lower(cr_ub(b, o)) == 99 && cr_lower(cr_ub(b, o + 1)) == 111 && cr_lower(cr_ub(b, o + 2)) == 110 &&
   cr_lower(cr_ub(b, o + 3)) == 116 && cr_lower(cr_ub(b, o + 4)) == 101 && cr_lower(cr_ub(b, o + 5)) == 110 &&
   cr_lower(cr_ub(b, o + 6)) == 116 && cr_ub(b, o + 7) == 45 &&
   cr_lower(cr_ub(b, o + 8)) == 108 && cr_lower(cr_ub(b, o + 9)) == 101 && cr_lower(cr_ub(b, o + 10)) == 110 &&
   cr_lower(cr_ub(b, o + 11)) == 103 && cr_lower(cr_ub(b, o + 12)) == 116 && cr_lower(cr_ub(b, o + 13)) == 104 &&
   cr_ub(b, o + 14) == 58) ? 1 : 0;

/// Checks whether a header line name matches Transfer-Encoding case-insensitively.
effect(mmap) fn cr_hdr_is_te(b:int, o:int) -> int =
  (cr_lower(cr_ub(b, o)) == 116 && cr_lower(cr_ub(b, o + 1)) == 114 && cr_lower(cr_ub(b, o + 2)) == 97 &&
   cr_lower(cr_ub(b, o + 3)) == 110 && cr_lower(cr_ub(b, o + 4)) == 115 && cr_lower(cr_ub(b, o + 5)) == 102 &&
   cr_lower(cr_ub(b, o + 6)) == 101 && cr_lower(cr_ub(b, o + 7)) == 114 && cr_ub(b, o + 8) == 45 &&
   cr_lower(cr_ub(b, o + 9)) == 101 && cr_lower(cr_ub(b, o + 10)) == 110 && cr_lower(cr_ub(b, o + 11)) == 99 &&
   cr_lower(cr_ub(b, o + 12)) == 111 && cr_lower(cr_ub(b, o + 13)) == 100 && cr_lower(cr_ub(b, o + 14)) == 105 &&
   cr_lower(cr_ub(b, o + 15)) == 110 && cr_lower(cr_ub(b, o + 16)) == 103 && cr_ub(b, o + 17) == 58) ? 1 : 0;

/// Accumulates one decimal digit while parsing an HTTP Content-Length value.
effect(mmap) fn cr_parse_uint_s(acc:int, i:int, ctx:int) -> int =
  let b = cr_g64_le(ctx, 0) in
  let pos = cr_g64_le(ctx, 8) + i in
  let end = cr_g64_le(ctx, 16) in
  (pos >= end || acc == (0 - 2)) ? acc : (
    let c = cr_ub(b, pos) in
    (c == 32 || c == 9) ? acc :
    c == 13 ? acc :
    cr_is_digit(c) == 1 ? (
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
      let _p = cr_p64_le(st + 128, 0, b) + cr_p64_le(st + 128, 8, pos + 15) + cr_p64_le(st + 128, 16, line_end) in
      let cv = iterate(cr_parse_uint_s, (line_end > pos + 15 ? line_end - pos - 15 : 0), (0 - 1) + (_p & 0), st + 128) in
      let _u = cr_p64_le(st, 0, c0 + 1) + cr_p64_le(st, 8, cv < 0 ? (0 - 1) : cv) in
      _u & 0
    ) : 0 in
    let _te = (line_len >= 18 && cr_hdr_is_te(b, pos) == 1) ? (cr_p64_le(st, 16, 1) & 0) : 0 in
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
  let u = cr_p64_le(tv, 0, secs) + cr_p64_le(tv, 8, usecs) in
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
    nw <= 0 ? (let _d = cr_p64_le(wctx, 24, 1) in acc + (_d & 0)) :
    (acc + nw)
  );

/// Writes an entire response buffer to a file descriptor, handling short writes.
effect(net_tcp, write, mmap) fn cr_write_all(cfd:int, buf:int, total:int, wctx:int) -> int =
  let _w = cr_p64_le(wctx, 0, cfd) + cr_p64_le(wctx, 8, buf) + cr_p64_le(wctx, 16, total) + cr_p64_le(wctx, 24, 0) in
  let sent = iterate(cr_write_all_step, 64, 0 + (_w & 0), wctx) in
  sent == total ? 0 : 1;

/// Formats and sends an HTTP status line and body response to the client.
effect(net_tcp, write, mmap) fn cr_send_resp(cfd:int, code:int, mem:int) -> int =
  let wctx = mem + 65024 in
  let out = mem + 65536 in
  code == 206 ? (
    let _p = cr_p64_le(out, 0, 3543824036068086856) + cr_p64_le(out, 8, 957946345412375072) + cr_p64_le(out, 16, 8389754706581209866) + cr_p64_le(out, 24, 6998658028286858285) + cr_p64_le(out, 32, 7598805550879240304) + cr_p64_le(out, 40, 8299681588882402927) + cr_p64_le(out, 48, 8026027408184930928) + cr_p64_le(out, 56, 7022647164135175279) + cr_p64_le(out, 64, 7650264974697328500) + cr_p64_le(out, 72, 7957652777041031027) + cr_p64_le(out, 80, 4210425200352912750) + cr_p64_le(out, 88, 724346661541536544) + cr_p64_le(out, 96, 3275364211029339971) + cr_p64_le(out, 104, 2322283407023695180) + buf_set_byte(out, 112, 52) + buf_set_byte(out, 113, 57) + buf_set_byte(out, 114, 13) + buf_set_byte(out, 115, 10) + buf_set_byte(out, 116, 13) + buf_set_byte(out, 117, 10) in
    cr_write_all(cfd, out + (_p & 0), 118, wctx)
  ) :
  code == 205 ? (
    let _p = cr_p64_le(out, 0, 3543824036068086856) + cr_p64_le(out, 8, 957946345412375072) + cr_p64_le(out, 16, 8389754706581209866) + cr_p64_le(out, 24, 6998658028286858285) + cr_p64_le(out, 32, 7598805550879240304) + cr_p64_le(out, 40, 8299681588882402927) + cr_p64_le(out, 48, 8026027408184930928) + cr_p64_le(out, 56, 7022647164135175279) + cr_p64_le(out, 64, 7650264974697328500) + cr_p64_le(out, 72, 7957652777041031027) + cr_p64_le(out, 80, 4210425200352912750) + cr_p64_le(out, 88, 724346661541536544) + cr_p64_le(out, 96, 3275364211029339971) + cr_p64_le(out, 104, 2322283407023695180) + cr_p64_le(out, 112, 2484590670544451892) + cr_p64_le(out, 120, 4189037551708894323) + cr_p64_le(out, 128, 8243595215874577698) + cr_p64_le(out, 136, 2475636339810268527) + cr_p64_le(out, 144, 8319104461506505068) + cr_p64_le(out, 152, 7594301959987932194) + buf_set_byte(out, 160, 110) + buf_set_byte(out, 161, 101) + buf_set_byte(out, 162, 115) + buf_set_byte(out, 163, 115) + buf_set_byte(out, 164, 34) + buf_set_byte(out, 165, 93) + buf_set_byte(out, 166, 125) in
    cr_write_all(cfd, out + (_p & 0), 167, wctx)
  ) :
  code == 200 ? (
    let _p = cr_p64_le(out, 0, 3543824036068086856) + cr_p64_le(out, 8, 957946345412375072) + cr_p64_le(out, 16, 8389754706581209866) + cr_p64_le(out, 24, 6998658028286858285) + cr_p64_le(out, 32, 7598805550879240304) + cr_p64_le(out, 40, 4282482837169335919) + cr_p64_le(out, 48, 4428275880126670947) + cr_p64_le(out, 56, 4830688085237191765) + cr_p64_le(out, 64, 8028075781016940143) + cr_p64_le(out, 72, 7310309131462654574) + cr_p64_le(out, 80, 7954892334481738253) + cr_p64_le(out, 88, 7526754601086496116) + cr_p64_le(out, 96, 724246166920175674) + cr_p64_le(out, 104, 7163386916009878139) + cr_p64_le(out, 112, 7307491043417137765) + cr_p64_le(out, 120, 7310874250627085422) + cr_p64_le(out, 128, 7599387201283912819) + cr_p64_le(out, 136, 7022364309583979875) + cr_p64_le(out, 144, 5788570529136080244) + cr_p64_le(out, 152, 7956003940567493666) + cr_p64_le(out, 160, 8803819733372248677) + cr_p64_le(out, 168, 7161402270812172901) + buf_set_byte(out, 176, 34) + buf_set_byte(out, 177, 125) + buf_set_byte(out, 178, 10) in
    cr_write_all(cfd, out + (_p & 0), 179, wctx)
  ) :
  code == 201 ? (
    let _p = cr_p64_le(out, 0, 3543824036068086856) + cr_p64_le(out, 8, 7309978950718992928) + cr_p64_le(out, 16, 8017262814284837985) + cr_p64_le(out, 24, 8742662754724574318) + cr_p64_le(out, 32, 7813868915942647152) + cr_p64_le(out, 40, 3417791665935573865) + cr_p64_le(out, 48, 7018969126163936106) + cr_p64_le(out, 56, 5067769203132822386) + cr_p64_le(out, 64, 7957419925332375597) + cr_p64_le(out, 72, 2322289982652572517) + cr_p64_le(out, 80, 4830688279687818339) + cr_p64_le(out, 88, 5489171538331856495) + cr_p64_le(out, 96, 4044296685682650725) + cr_p64_le(out, 104, 8296328746668526896) + cr_p64_le(out, 112, 4189022081053520485) + cr_p64_le(out, 120, 3275364210844656418) + cr_p64_le(out, 128, 3275369708604450162) + cr_p64_le(out, 136, 2478496474547250547) + cr_p64_le(out, 144, 8319683848551211564) + cr_p64_le(out, 152, 6071209992288090658) + cr_p64_le(out, 160, 7453005630788486213) + cr_p64_le(out, 168, 8315652870043430505) + cr_p64_le(out, 176, 7596496628151056941) + buf_set_byte(out, 184, 98) + buf_set_byte(out, 185, 99) + buf_set_byte(out, 186, 34) + buf_set_byte(out, 187, 125) + buf_set_byte(out, 188, 10) in
    cr_write_all(cfd, out + (_p & 0), 189, wctx)
  ) :
  code == 202 ? (
    let _p = cr_p64_le(out, 0, 3543824036068086856) + cr_p64_le(out, 8, 957946345412375072) + cr_p64_le(out, 16, 8389754706581209866) + cr_p64_le(out, 24, 6998658028286858285) + cr_p64_le(out, 32, 7598805550879240304) + cr_p64_le(out, 40, 4282482837169335919) + cr_p64_le(out, 48, 4428275880126670947) + cr_p64_le(out, 56, 4830688085237191765) + cr_p64_le(out, 64, 8028075781016940143) + cr_p64_le(out, 72, 7310309131462654574) + cr_p64_le(out, 80, 7954892334481738253) + cr_p64_le(out, 88, 7526754601086496116) + cr_p64_le(out, 96, 724246166869647418) + cr_p64_le(out, 104, 2482448102123446907) + cr_p64_le(out, 112, 8390052320936549178) + cr_p64_le(out, 120, 8080069267101477985) + cr_p64_le(out, 128, 2462396122508126049) + cr_p64_le(out, 136, 3472902182061894003) + buf_set_byte(out, 144, 125) + buf_set_byte(out, 145, 10) in
    cr_write_all(cfd, out + (_p & 0), 146, wctx)
  ) :
  code == 203 ? (
    let _p = cr_p64_le(out, 0, 3543824036068086856) + cr_p64_le(out, 8, 957946345412375072) + cr_p64_le(out, 16, 8389754706581209866) + cr_p64_le(out, 24, 6998658028286858285) + cr_p64_le(out, 32, 7598805550879240304) + cr_p64_le(out, 40, 4282482837169335919) + cr_p64_le(out, 48, 4428275880126670947) + cr_p64_le(out, 56, 4830688085237191765) + cr_p64_le(out, 64, 8028075781016940143) + cr_p64_le(out, 72, 7310309131462654574) + cr_p64_le(out, 80, 7954892334481738253) + cr_p64_le(out, 88, 7526754601086496116) + cr_p64_le(out, 96, 6560070144040837178) + buf_set_byte(out, 104, 93) + buf_set_byte(out, 105, 10) in
    cr_write_all(cfd, out + (_p & 0), 106, wctx)
  ) :
  code == 400 ? (
    let _p = cr_p64_le(out, 0, 3543824036068086856) + cr_p64_le(out, 8, 7233135182548579360) + cr_p64_le(out, 16, 8391162085809410592) + cr_p64_le(out, 24, 7954892334481738253) + cr_p64_le(out, 32, 2322280091609214324) + cr_p64_le(out, 40, 8386093285582598241) + cr_p64_le(out, 48, 7957705966486450025) + cr_p64_le(out, 56, 7162252202994764301) + cr_p64_le(out, 64, 7810121614123559284) + cr_p64_le(out, 72, 7957652777040442223) + cr_p64_le(out, 80, 7954848074930480500) + cr_p64_le(out, 88, 951440535282283623) + cr_p64_le(out, 96, 8246765066436349194) + cr_p64_le(out, 104, 7233170375677473391) + cr_p64_le(out, 112, 8391162085809418847) + buf_set_byte(out, 120, 34) + buf_set_byte(out, 121, 125) + buf_set_byte(out, 122, 10) in
    cr_write_all(cfd, out + (_p & 0), 123, wctx)
  ) :
  code == 401 ? (
    let _p = cr_p64_le(out, 0, 3543824036068086856) + cr_p64_le(out, 8, 7020642465869739040) + cr_p64_le(out, 16, 7312272885205726325) + cr_p64_le(out, 24, 7310589519274315108) + cr_p64_le(out, 32, 4207893093253215342) + cr_p64_le(out, 40, 7017568558837162272) + cr_p64_le(out, 48, 8030879312480528756) + cr_p64_le(out, 56, 7308900669414051182) + cr_p64_le(out, 64, 7142773254999602275) + cr_p64_le(out, 72, 8017262814302531436) + cr_p64_le(out, 80, 7299259074152330350) + cr_p64_le(out, 88, 3472592222912014190) + cr_p64_le(out, 96, 7143407242061679926) + cr_p64_le(out, 104, 5495273603402654831) + cr_p64_le(out, 112, 5856177459854984521) + cr_p64_le(out, 120, 6143296178211734869) + cr_p64_le(out, 128, 5284219095965714516) + cr_p64_le(out, 136, 7308535343240987986) + cr_p64_le(out, 144, 2466321564860248947) + cr_p64_le(out, 152, 15041688644371914192) + cr_p64_le(out, 160, 15038874535002689983) + cr_p64_le(out, 168, 2359271104519590069) + cr_p64_le(out, 176, 10147097940671381456) + cr_p64_le(out, 184, 12740879955455424464) + cr_p64_le(out, 192, 10147097940520370897) + buf_set_byte(out, 200, 32) + buf_set_byte(out, 201, 67) + buf_set_byte(out, 202, 82) + buf_set_byte(out, 203, 77) + buf_set_byte(out, 204, 34) + buf_set_byte(out, 205, 125) + buf_set_byte(out, 206, 10) in
    cr_write_all(cfd, out + (_p & 0), 207, wctx)
  ) :
  code == 4001 ? (
    let _p = cr_p64_le(out, 0, 3543824036068086856) + cr_p64_le(out, 8, 7233135182548579360) + cr_p64_le(out, 16, 8391162085809410592) + cr_p64_le(out, 24, 7954892334481738253) + cr_p64_le(out, 32, 2322280091609214324) + cr_p64_le(out, 40, 8386093285582598241) + cr_p64_le(out, 48, 7957705966486450025) + cr_p64_le(out, 56, 7162252202994764301) + cr_p64_le(out, 64, 7810121614123559284) + cr_p64_le(out, 72, 7957652777040442223) + cr_p64_le(out, 80, 7954848074930480500) + cr_p64_le(out, 88, 4121410623486063719) + cr_p64_le(out, 96, 8026296872749304333) + cr_p64_le(out, 104, 5281670277282030948) + cr_p64_le(out, 112, 6147771186426433093) + cr_p64_le(out, 120, 5927106954946433861) + cr_p64_le(out, 128, 5287034945276300609) + cr_p64_le(out, 136, 3180179368479643214) + cr_p64_le(out, 144, 7306916068917079330) + cr_p64_le(out, 152, 15039155906893986338) + cr_p64_le(out, 160, 15024238708112937146) + cr_p64_le(out, 168, 15041407590770331829) + cr_p64_le(out, 176, 13677634172854063294) + cr_p64_le(out, 184, 13677631975560687824) + cr_p64_le(out, 192, 15041970119348631760) + cr_p64_le(out, 200, 15041126313341538736) + cr_p64_le(out, 208, 4229109301790298549) + cr_p64_le(out, 216, 8386658438904705056) + buf_set_byte(out, 224, 73) + buf_set_byte(out, 225, 100) + buf_set_byte(out, 226, 34) + buf_set_byte(out, 227, 125) + buf_set_byte(out, 228, 10) in
    cr_write_all(cfd, out + (_p & 0), 229, wctx)
  ) :
  code == 403 ? (
    let _p = cr_p64_le(out, 0, 3543824036068086856) + cr_p64_le(out, 8, 8245886546850362400) + cr_p64_le(out, 16, 724356496831572322) + cr_p64_le(out, 24, 3275364211029339971) + cr_p64_le(out, 32, 8097789040170924372) + cr_p64_le(out, 40, 8028075772393122928) + cr_p64_le(out, 48, 724356540033281902) + cr_p64_le(out, 56, 7598807758576447299) + cr_p64_le(out, 64, 8317986209774857839) + cr_p64_le(out, 72, 7310589519274315109) + cr_p64_le(out, 80, 8387794212349637742) + cr_p64_le(out, 88, 939577981500668520) + cr_p64_le(out, 96, 8245935278387264266) + cr_p64_le(out, 104, 7593757744480533026) + buf_set_byte(out, 112, 100) + buf_set_byte(out, 113, 100) + buf_set_byte(out, 114, 101) + buf_set_byte(out, 115, 110) + buf_set_byte(out, 116, 34) + buf_set_byte(out, 117, 125) + buf_set_byte(out, 118, 10) in
    cr_write_all(cfd, out + (_p & 0), 119, wctx)
  ) :
  code == 404 ? (
    let _p = cr_p64_le(out, 0, 3543824036068086856) + cr_p64_le(out, 8, 8390010531036017696) + cr_p64_le(out, 16, 724345540655924768) + cr_p64_le(out, 24, 3275364211029339971) + cr_p64_le(out, 32, 8097789040170924372) + cr_p64_le(out, 40, 8028075772393122928) + cr_p64_le(out, 48, 724356540033281902) + cr_p64_le(out, 56, 7598807758576447299) + cr_p64_le(out, 64, 8317986209774857839) + cr_p64_le(out, 72, 7310589519274315109) + cr_p64_le(out, 80, 8387794212349637742) + cr_p64_le(out, 88, 939577981500668520) + cr_p64_le(out, 96, 8245935278387264266) + cr_p64_le(out, 104, 7376742736594090530) + buf_set_byte(out, 112, 111) + buf_set_byte(out, 113, 117) + buf_set_byte(out, 114, 110) + buf_set_byte(out, 115, 100) + buf_set_byte(out, 116, 34) + buf_set_byte(out, 117, 125) + buf_set_byte(out, 118, 10) in
    cr_write_all(cfd, out + (_p & 0), 119, wctx)
  ) :
  code == 405 ? (
    let _p = cr_p64_le(out, 0, 3543824036068086856) + cr_p64_le(out, 8, 8387194681774060576) + cr_p64_le(out, 16, 2338616487853715304) + cr_p64_le(out, 24, 965007783809018945) + cr_p64_le(out, 32, 8389754706581209866) + cr_p64_le(out, 40, 6998658028286858285) + cr_p64_le(out, 48, 7598805550879240304) + cr_p64_le(out, 56, 967833511424650863) + cr_p64_le(out, 64, 8386658456067588874) + cr_p64_le(out, 72, 8028901225765171049) + cr_p64_le(out, 80, 8389765489559954803) + cr_p64_le(out, 88, 7453005811199274597) + cr_p64_le(out, 96, 724289210730309748) + cr_p64_le(out, 104, 8030606864250767885) + cr_p64_le(out, 112, 7526752396643017330) + cr_p64_le(out, 120, 7016454766408459375) + cr_p64_le(out, 128, 9016879790907419756) + buf_set_byte(out, 136, 10) in
    cr_write_all(cfd, out + (_p & 0), 137, wctx)
  ) :
  code == 413 ? (
    let _p = cr_p64_le(out, 0, 3543824036068086856) + cr_p64_le(out, 8, 8746360050558252064) + cr_p64_le(out, 16, 8029729158724677484) + cr_p64_le(out, 24, 724346610051533856) + cr_p64_le(out, 32, 3275364211029339971) + cr_p64_le(out, 40, 8097789040170924372) + cr_p64_le(out, 48, 8028075772393122928) + cr_p64_le(out, 56, 724356540033281902) + cr_p64_le(out, 64, 7598807758576447299) + cr_p64_le(out, 72, 8317986209774857839) + cr_p64_le(out, 80, 7310589519274315109) + cr_p64_le(out, 88, 8387794212349637742) + cr_p64_le(out, 96, 939577972927511144) + cr_p64_le(out, 104, 8245935278387264266) + cr_p64_le(out, 112, 8028925695094831650) + cr_p64_le(out, 120, 7809082803368191073) + buf_set_byte(out, 128, 97) + buf_set_byte(out, 129, 114) + buf_set_byte(out, 130, 103) + buf_set_byte(out, 131, 101) + buf_set_byte(out, 132, 34) + buf_set_byte(out, 133, 125) + buf_set_byte(out, 134, 10) in
    cr_write_all(cfd, out + (_p & 0), 135, wctx)
  ) :
  (
    let _p = cr_p64_le(out, 0, 3543824036068086856) + cr_p64_le(out, 8, 8171027397268747296) + cr_p64_le(out, 16, 7883925121058170229) + cr_p64_le(out, 24, 8017262814554320741) + cr_p64_le(out, 32, 8742662754724574318) + cr_p64_le(out, 40, 7813868915942647152) + cr_p64_le(out, 48, 3417791665935573865) + cr_p64_le(out, 56, 8017262814453265258) + cr_p64_le(out, 64, 7957695015191670382) + cr_p64_le(out, 72, 965304617537839162) + cr_p64_le(out, 80, 8389754706581209866) + cr_p64_le(out, 88, 4208741839360314413) + cr_p64_le(out, 96, 8865913153254863392) + cr_p64_le(out, 104, 4189036426395018530) + cr_p64_le(out, 112, 8391162085809418786) + cr_p64_le(out, 120, 8391735962092794975) + buf_set_byte(out, 128, 34) + buf_set_byte(out, 129, 125) + buf_set_byte(out, 130, 10) in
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
      let _z = cr_p64_le(st, 0, 0) + cr_p64_le(st, 8, 0) + cr_p64_le(st, 16, 0) in
      let _sc = cr_p64_le(ctx, 0, req) + cr_p64_le(ctx, 8, hdr_end) + cr_p64_le(ctx, 16, st) in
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
    rem <= 0 ? (let _d = cr_p64_le(rctx, 16, 1) in acc + (_d & 0)) : (
      let nr = sys_read(cfd, req + acc, rem) in
      nr == (0 - 4) ? (acc + (i & 0)) :
      (nr == (0 - 11) || nr == (0 - 110)) ? (let _d = cr_p64_le(rctx, 16, 2) in acc + (_d & 0)) :
      nr <= 0 ? (let _d = cr_p64_le(rctx, 16, 1) in acc + (_d & 0)) : (
        let ntot = acc + nr in
        let hend = cr_find_hdr_end(req, ntot, req + 39808) in
        let _d = hend >= 0 ? cr_p64_le(rctx, 16, 1) : 0 in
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
  let _rc = cr_p64_le(rctx, 0, cfd) + cr_p64_le(rctx, 8, req) + cr_p64_le(rctx, 16, 0) in
  let rlen = iterate(cr_read_req_step, 16, 0 + ((_to + _rc) & 0), rctx) in
  let to = cr_g64_le(rctx, 16) == 2 ? 1 : 0 in
  let code = (rlen == 0 && to == 1) ? 408 : (rlen <= 0 ? 400 : cr_decide(req, rlen, mem)) in
  let _sr = cr_send_resp(cfd, code, mem) in
  sys_close(cfd + (_sr & 0));

/// Installs SIG_IGN for SIGPIPE so client disconnects do not terminate the daemon.
effect(mmap, proc) fn cr_ignore_sigpipe(act:int) -> int =
  let a = (cr_p64_le(act, 0, 1) + cr_p64_le(act, 8, 0) + cr_p64_le(act, 16, 0) + cr_p64_le(act, 24, 0)) & 0 in
  sys_rt_sigaction(13, act + a, 0, 8);

effect(net_tcp, read, write, close, mmap)
/// Accepts and serves one incoming client connection in the serve loop.
fn cr_accept_step(acc:int, i:int, sctx:int) -> int =
  cr_g64_le(sctx, 16) != 0 ? acc : (
    let lfd = cr_g64_le(sctx, 0) in
    let mem = cr_g64_le(sctx, 8) in
    let cfd = sys_accept(lfd, 0, 0) in
    cfd == (0 - 4) ? (let _d = cr_p64_le(sctx, 16, 1) in acc + (_d & 0) + (i & 0)) :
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
  let _i = cr_sb(sa, 4, 127) + cr_sb(sa, 5, 0) + cr_sb(sa, 6, 0) + cr_sb(sa, 7, 1) in
  let lfd = sys_socket(2, 1, 0 + ((_sig + _f + _p + _i) & 0)) in
  let _o = cr_p32_le(opt, 0, 1) in
  let _so = lfd >= 0 ? sys_setsockopt(lfd, 1, 2, opt + (_o & 0), 4) : 0 in
  let br = lfd >= 0 ? sys_bind(lfd, sa, 16 + (_so & 0)) : (0 - 1) in
  let lr = br == 0 ? sys_listen(lfd, 64) : (0 - 1) in
  lr != 0 ? (let _w = sys_write(2, "CR_HTTP_BIND_FAIL\n", 18) in 2 + (_w & 0)) : (
    let _s = cr_p64_le(sctx, 0, lfd) + cr_p64_le(sctx, 8, mem) + cr_p64_le(sctx, 16, 0) in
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
  let _s7 = cr_sb(tbuf, 0, 47) + cr_sb(tbuf, 1, 97) + cr_sb(tbuf, 2, 99) + cr_sb(tbuf, 3, 116) + cr_sb(tbuf, 4, 117) + cr_sb(tbuf, 5, 97) + cr_sb(tbuf, 6, 116) + cr_sb(tbuf, 7, 111) + cr_sb(tbuf, 8, 114) + cr_sb(tbuf, 9, 47) + cr_sb(tbuf, 10, 104) + cr_sb(tbuf, 11, 101) + cr_sb(tbuf, 12, 97) + cr_sb(tbuf, 13, 108) + cr_sb(tbuf, 14, 116) + cr_sb(tbuf, 15, 104) in
  let t7 = cr_route_status(cr_route_id(tbuf + (_s7 & 0), 0, 16, ctx), 1) == 200 ? 0 : 7 in
  let _s8 = cr_sb(tbuf, 0, 47) + cr_sb(tbuf, 1, 97) + cr_sb(tbuf, 2, 112) + cr_sb(tbuf, 3, 105) + cr_sb(tbuf, 4, 47) + cr_sb(tbuf, 5, 99) + cr_sb(tbuf, 6, 108) + cr_sb(tbuf, 7, 105) + cr_sb(tbuf, 8, 101) + cr_sb(tbuf, 9, 110) + cr_sb(tbuf, 10, 116) + cr_sb(tbuf, 11, 45) + cr_sb(tbuf, 12, 114) + cr_sb(tbuf, 13, 101) + cr_sb(tbuf, 14, 113) + cr_sb(tbuf, 15, 117) + cr_sb(tbuf, 16, 101) + cr_sb(tbuf, 17, 115) + cr_sb(tbuf, 18, 116) + cr_sb(tbuf, 19, 115) + cr_sb(tbuf, 20, 47) + cr_sb(tbuf, 21, 112) + cr_sb(tbuf, 22, 114) + cr_sb(tbuf, 23, 111) + cr_sb(tbuf, 24, 106) + cr_sb(tbuf, 25, 101) + cr_sb(tbuf, 26, 99) + cr_sb(tbuf, 27, 116) + cr_sb(tbuf, 28, 115) in
  let t8 = cr_route_status(cr_route_id(tbuf + (_s8 & 0), 0, 29, ctx), 2) == 201 ? 0 : 8 in
  let _s9 = cr_sb(tbuf, 0, 47) + cr_sb(tbuf, 1, 97) + cr_sb(tbuf, 2, 112) + cr_sb(tbuf, 3, 105) + cr_sb(tbuf, 4, 47) + cr_sb(tbuf, 5, 99) + cr_sb(tbuf, 6, 108) + cr_sb(tbuf, 7, 105) + cr_sb(tbuf, 8, 101) + cr_sb(tbuf, 9, 110) + cr_sb(tbuf, 10, 116) + cr_sb(tbuf, 11, 45) + cr_sb(tbuf, 12, 114) + cr_sb(tbuf, 13, 101) + cr_sb(tbuf, 14, 113) + cr_sb(tbuf, 15, 117) + cr_sb(tbuf, 16, 101) + cr_sb(tbuf, 17, 115) + cr_sb(tbuf, 18, 116) + cr_sb(tbuf, 19, 115) + cr_sb(tbuf, 20, 47) + cr_sb(tbuf, 21, 112) + cr_sb(tbuf, 22, 114) + cr_sb(tbuf, 23, 111) + cr_sb(tbuf, 24, 106) + cr_sb(tbuf, 25, 101) + cr_sb(tbuf, 26, 99) + cr_sb(tbuf, 27, 116) + cr_sb(tbuf, 28, 115) + cr_sb(tbuf, 29, 47) + cr_sb(tbuf, 30, 97) + cr_sb(tbuf, 31, 98) + cr_sb(tbuf, 32, 99) in
  let t9 = cr_route_status(cr_route_id(tbuf + (_s9 & 0), 0, 33, ctx), 3) == 200 ? 0 : 9 in
  let _s10 = cr_sb(tbuf, 0, 47) + cr_sb(tbuf, 1, 97) + cr_sb(tbuf, 2, 112) + cr_sb(tbuf, 3, 105) + cr_sb(tbuf, 4, 47) + cr_sb(tbuf, 5, 99) + cr_sb(tbuf, 6, 108) + cr_sb(tbuf, 7, 105) + cr_sb(tbuf, 8, 101) + cr_sb(tbuf, 9, 110) + cr_sb(tbuf, 10, 116) + cr_sb(tbuf, 11, 45) + cr_sb(tbuf, 12, 114) + cr_sb(tbuf, 13, 101) + cr_sb(tbuf, 14, 113) + cr_sb(tbuf, 15, 117) + cr_sb(tbuf, 16, 101) + cr_sb(tbuf, 17, 115) + cr_sb(tbuf, 18, 116) + cr_sb(tbuf, 19, 115) + cr_sb(tbuf, 20, 47) + cr_sb(tbuf, 21, 105) + cr_sb(tbuf, 22, 116) + cr_sb(tbuf, 23, 101) + cr_sb(tbuf, 24, 109) + cr_sb(tbuf, 25, 115) + cr_sb(tbuf, 26, 63) + cr_sb(tbuf, 27, 115) + cr_sb(tbuf, 28, 105) + cr_sb(tbuf, 29, 122) + cr_sb(tbuf, 30, 101) + cr_sb(tbuf, 31, 61) + cr_sb(tbuf, 32, 50) + cr_sb(tbuf, 33, 48) in
  let t10 = cr_route_status(cr_route_id(tbuf + (_s10 & 0), 0, 34, ctx), 1) == 401 ? 0 : 10 in
  let _s11 = cr_sb(tbuf, 0, 47) + cr_sb(tbuf, 1, 97) + cr_sb(tbuf, 2, 112) + cr_sb(tbuf, 3, 105) + cr_sb(tbuf, 4, 47) + cr_sb(tbuf, 5, 99) + cr_sb(tbuf, 6, 108) + cr_sb(tbuf, 7, 105) + cr_sb(tbuf, 8, 101) + cr_sb(tbuf, 9, 110) + cr_sb(tbuf, 10, 116) + cr_sb(tbuf, 11, 45) + cr_sb(tbuf, 12, 114) + cr_sb(tbuf, 13, 101) + cr_sb(tbuf, 14, 113) + cr_sb(tbuf, 15, 117) + cr_sb(tbuf, 16, 101) + cr_sb(tbuf, 17, 115) + cr_sb(tbuf, 18, 116) + cr_sb(tbuf, 19, 115) + cr_sb(tbuf, 20, 47) + cr_sb(tbuf, 21, 105) + cr_sb(tbuf, 22, 116) + cr_sb(tbuf, 23, 101) + cr_sb(tbuf, 24, 109) + cr_sb(tbuf, 25, 115) + cr_sb(tbuf, 26, 47) + cr_sb(tbuf, 27, 97) + cr_sb(tbuf, 28, 98) + cr_sb(tbuf, 29, 99) + cr_sb(tbuf, 30, 47) + cr_sb(tbuf, 31, 111) + cr_sb(tbuf, 32, 102) + cr_sb(tbuf, 33, 102) + cr_sb(tbuf, 34, 101) + cr_sb(tbuf, 35, 114) + cr_sb(tbuf, 36, 115) in
  let t11 = cr_route_status(cr_route_id(tbuf + (_s11 & 0), 0, 37, ctx), 2) == 201 ? 0 : 11 in
  let _s12 = cr_sb(tbuf, 0, 47) + cr_sb(tbuf, 1, 97) + cr_sb(tbuf, 2, 112) + cr_sb(tbuf, 3, 105) + cr_sb(tbuf, 4, 47) + cr_sb(tbuf, 5, 99) + cr_sb(tbuf, 6, 108) + cr_sb(tbuf, 7, 105) + cr_sb(tbuf, 8, 101) + cr_sb(tbuf, 9, 110) + cr_sb(tbuf, 10, 116) + cr_sb(tbuf, 11, 45) + cr_sb(tbuf, 12, 114) + cr_sb(tbuf, 13, 101) + cr_sb(tbuf, 14, 113) + cr_sb(tbuf, 15, 117) + cr_sb(tbuf, 16, 101) + cr_sb(tbuf, 17, 115) + cr_sb(tbuf, 18, 116) + cr_sb(tbuf, 19, 115) + cr_sb(tbuf, 20, 47) + cr_sb(tbuf, 21, 111) + cr_sb(tbuf, 22, 102) + cr_sb(tbuf, 23, 102) + cr_sb(tbuf, 24, 101) + cr_sb(tbuf, 25, 114) + cr_sb(tbuf, 26, 115) + cr_sb(tbuf, 27, 47) + cr_sb(tbuf, 28, 97) + cr_sb(tbuf, 29, 98) + cr_sb(tbuf, 30, 99) + cr_sb(tbuf, 31, 47) + cr_sb(tbuf, 32, 118) + cr_sb(tbuf, 33, 101) + cr_sb(tbuf, 34, 114) + cr_sb(tbuf, 35, 105) + cr_sb(tbuf, 36, 102) + cr_sb(tbuf, 37, 121) in
  let t12 = cr_route_status(cr_route_id(tbuf + (_s12 & 0), 0, 38, ctx), 2) == 200 ? 0 : 12 in
  let _s13 = cr_sb(tbuf, 0, 47) + cr_sb(tbuf, 1, 97) + cr_sb(tbuf, 2, 112) + cr_sb(tbuf, 3, 105) + cr_sb(tbuf, 4, 47) + cr_sb(tbuf, 5, 99) + cr_sb(tbuf, 6, 108) + cr_sb(tbuf, 7, 105) + cr_sb(tbuf, 8, 101) + cr_sb(tbuf, 9, 110) + cr_sb(tbuf, 10, 116) + cr_sb(tbuf, 11, 45) + cr_sb(tbuf, 12, 114) + cr_sb(tbuf, 13, 101) + cr_sb(tbuf, 14, 113) + cr_sb(tbuf, 15, 117) + cr_sb(tbuf, 16, 101) + cr_sb(tbuf, 17, 115) + cr_sb(tbuf, 18, 116) + cr_sb(tbuf, 19, 115) + cr_sb(tbuf, 20, 47) + cr_sb(tbuf, 21, 114) + cr_sb(tbuf, 22, 101) + cr_sb(tbuf, 23, 115) + cr_sb(tbuf, 24, 101) + cr_sb(tbuf, 25, 114) + cr_sb(tbuf, 26, 118) + cr_sb(tbuf, 27, 97) + cr_sb(tbuf, 28, 116) + cr_sb(tbuf, 29, 105) + cr_sb(tbuf, 30, 111) + cr_sb(tbuf, 31, 110) + cr_sb(tbuf, 32, 115) + cr_sb(tbuf, 33, 47) + cr_sb(tbuf, 34, 97) + cr_sb(tbuf, 35, 98) + cr_sb(tbuf, 36, 99) + cr_sb(tbuf, 37, 47) + cr_sb(tbuf, 38, 114) + cr_sb(tbuf, 39, 101) + cr_sb(tbuf, 40, 108) + cr_sb(tbuf, 41, 101) + cr_sb(tbuf, 42, 97) + cr_sb(tbuf, 43, 115) + cr_sb(tbuf, 44, 101) in
  let t13 = cr_route_status(cr_route_id(tbuf + (_s13 & 0), 0, 45, ctx), 2) == 200 ? 0 : 13 in
  let _s14 = cr_sb(tbuf, 0, 47) + cr_sb(tbuf, 1, 97) + cr_sb(tbuf, 2, 112) + cr_sb(tbuf, 3, 105) + cr_sb(tbuf, 4, 47) + cr_sb(tbuf, 5, 99) + cr_sb(tbuf, 6, 108) + cr_sb(tbuf, 7, 105) + cr_sb(tbuf, 8, 101) + cr_sb(tbuf, 9, 110) + cr_sb(tbuf, 10, 116) + cr_sb(tbuf, 11, 45) + cr_sb(tbuf, 12, 114) + cr_sb(tbuf, 13, 101) + cr_sb(tbuf, 14, 113) + cr_sb(tbuf, 15, 117) + cr_sb(tbuf, 16, 101) + cr_sb(tbuf, 17, 115) + cr_sb(tbuf, 18, 116) + cr_sb(tbuf, 19, 115) + cr_sb(tbuf, 20, 47) + cr_sb(tbuf, 21, 105) + cr_sb(tbuf, 22, 110) + cr_sb(tbuf, 23, 116) + cr_sb(tbuf, 24, 101) + cr_sb(tbuf, 25, 114) + cr_sb(tbuf, 26, 110) + cr_sb(tbuf, 27, 97) + cr_sb(tbuf, 28, 108) + cr_sb(tbuf, 29, 47) + cr_sb(tbuf, 30, 116) + cr_sb(tbuf, 31, 101) + cr_sb(tbuf, 32, 108) + cr_sb(tbuf, 33, 101) + cr_sb(tbuf, 34, 103) + cr_sb(tbuf, 35, 114) + cr_sb(tbuf, 36, 97) + cr_sb(tbuf, 37, 109) + cr_sb(tbuf, 38, 47) + cr_sb(tbuf, 39, 101) + cr_sb(tbuf, 40, 118) + cr_sb(tbuf, 41, 101) + cr_sb(tbuf, 42, 110) + cr_sb(tbuf, 43, 116) + cr_sb(tbuf, 44, 115) + cr_sb(tbuf, 45, 47) + cr_sb(tbuf, 46, 99) + cr_sb(tbuf, 47, 108) + cr_sb(tbuf, 48, 97) + cr_sb(tbuf, 49, 105) + cr_sb(tbuf, 50, 109) in
  let t14 = cr_route_status(cr_route_id(tbuf + (_s14 & 0), 0, 51, ctx), 2) == 403 ? 0 : 14 in
  let _s15 = cr_sb(tbuf, 0, 47) + cr_sb(tbuf, 1, 97) + cr_sb(tbuf, 2, 112) + cr_sb(tbuf, 3, 105) + cr_sb(tbuf, 4, 47) + cr_sb(tbuf, 5, 99) + cr_sb(tbuf, 6, 108) + cr_sb(tbuf, 7, 105) + cr_sb(tbuf, 8, 101) + cr_sb(tbuf, 9, 110) + cr_sb(tbuf, 10, 116) + cr_sb(tbuf, 11, 45) + cr_sb(tbuf, 12, 114) + cr_sb(tbuf, 13, 101) + cr_sb(tbuf, 14, 113) + cr_sb(tbuf, 15, 117) + cr_sb(tbuf, 16, 101) + cr_sb(tbuf, 17, 115) + cr_sb(tbuf, 18, 116) + cr_sb(tbuf, 19, 115) + cr_sb(tbuf, 20, 47) + cr_sb(tbuf, 21, 112) + cr_sb(tbuf, 22, 114) + cr_sb(tbuf, 23, 111) + cr_sb(tbuf, 24, 106) + cr_sb(tbuf, 25, 101) + cr_sb(tbuf, 26, 99) + cr_sb(tbuf, 27, 116) + cr_sb(tbuf, 28, 115) in
  let t15 = cr_route_status(cr_route_id(tbuf + (_s15 & 0), 0, 29, ctx), 1) == 405 ? 0 : 15 in
  let _s16 = cr_sb(tbuf, 0, 47) + cr_sb(tbuf, 1, 97) + cr_sb(tbuf, 2, 112) + cr_sb(tbuf, 3, 105) + cr_sb(tbuf, 4, 47) + cr_sb(tbuf, 5, 99) + cr_sb(tbuf, 6, 108) + cr_sb(tbuf, 7, 105) + cr_sb(tbuf, 8, 101) + cr_sb(tbuf, 9, 110) + cr_sb(tbuf, 10, 116) + cr_sb(tbuf, 11, 45) + cr_sb(tbuf, 12, 114) + cr_sb(tbuf, 13, 101) + cr_sb(tbuf, 14, 113) + cr_sb(tbuf, 15, 117) + cr_sb(tbuf, 16, 101) + cr_sb(tbuf, 17, 115) + cr_sb(tbuf, 18, 116) + cr_sb(tbuf, 19, 115) + cr_sb(tbuf, 20, 47) + cr_sb(tbuf, 21, 110) + cr_sb(tbuf, 22, 111) + cr_sb(tbuf, 23, 112) + cr_sb(tbuf, 24, 101) in
  let t16 = cr_route_status(cr_route_id(tbuf + (_s16 & 0), 0, 25, ctx), 1) == 404 ? 0 : 16 in
  t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 + t9 + t10 + t11 + t12 + t13 + t14 + t15 + t16;

/// Advances one byte step while measuring a NUL-terminated C string length.
effect(mmap) fn cr_cstr_len_s(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (cr_ub(p, i) == 0 ? i : (0 - 1));
/// Compares one byte position while parsing a CLI flag argument.
effect(mmap) fn cr_parse_arg_s(acc:int, i:int, p:int) -> int =
  let c = cr_ub(p, i) in cr_is_digit(c) == 1 ? (acc * 10 + (c - 48)) : acc;
/// Parses a CLI argument value matching the requested flag prefix.
effect(mmap) fn cr_parse_arg(p:int) -> int =
  let n = iterate(cr_cstr_len_s, 16, (0 - 1), p) in n <= 0 ? 0 : iterate(cr_parse_arg_s, n, 0, p);
/// Checks whether argv contains the --selftest flag.
effect(mmap) fn cr_is_selftest(p:int) -> int =
  (cr_ub(p, 0) == 45 && cr_ub(p, 1) == 45 && cr_ub(p, 2) == 115 && cr_ub(p, 3) == 101 &&
   cr_ub(p, 4) == 108 && cr_ub(p, 5) == 102 && cr_ub(p, 10) == 0) ? 1 : 0;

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
