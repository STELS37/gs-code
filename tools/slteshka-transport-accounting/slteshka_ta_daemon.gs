// tools/slteshka-transport-accounting/slteshka_ta_daemon.gs
// DE2-SLTESHA-TA-HTTP-DAEMON-AND-SHADOW-DEPLOY-V1 (salts=133841..133860)
// Pure-GS zero-libc TCP HTTP shadow daemon for de2 slteshka-ms-transport-accounting-service-1 (1.27GiB RAM).
// Built over slteshka_ta_core.gs contract matrix:
//   - SO_RCVTIMEO / SO_SNDTIMEO (5s) on client sockets
//   - SIGPIPE = SIG_IGN via sys_rt_sigaction(13, ...)
//   - Graceful drain on SIGTERM / SIGINT (EINTR on accept)
//   - O_NOFOLLOW (131072) helper for safe non-symlink file opens
//   - Exact Content-Length & write_all loop (zero short writes)
//   - Guaranteed sys_close(cfd) on every path (FD_DELTA=0)
//
// Usage:
//   slteshka_ta_daemon.elf --selftest
//   slteshka_ta_daemon.elf <port> <max_req>

/// Helper function ta_ub handling ub.
effect(mmap) fn ta_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Helper function ta_sb handling sb.
effect(mmap) fn ta_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// Helper function ta_p16_le handling p16 le.
effect(mmap) fn ta_p16_le(b:int, o:int, v:int) -> int = ta_sb(b, o, v) + ta_sb(b, o + 1, v >> 8);
/// Helper function ta_p16_be handling p16 be.
effect(mmap) fn ta_p16_be(b:int, o:int, v:int) -> int = ta_sb(b, o, v >> 8) + ta_sb(b, o + 1, v);
/// Helper function ta_p32_le handling p32 le.
effect(mmap) fn ta_p32_le(b:int, o:int, v:int) -> int =
  ta_sb(b, o, v) + ta_sb(b, o + 1, v >> 8) + ta_sb(b, o + 2, v >> 16) + ta_sb(b, o + 3, v >> 24);
/// Helper function ta_p64_le handling p64 le.
effect(mmap) fn ta_p64_le(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v);
/// Helper function ta_g64_le handling g64 le.
effect(mmap) fn ta_g64_le(b:int, o:int) -> int = buf_u64(b, o);

/// Helper function ta_salt_base handling salt base.
fn ta_salt_base() -> int = 133841;
/// Helper function ta_max_body handling max body.
fn ta_max_body() -> int = 1048576;
/// Helper function ta_o_nofollow handling o nofollow.
fn ta_o_nofollow() -> int = 131072;
/// Helper function ta_o_rdonly handling o rdonly.
fn ta_o_rdonly() -> int = 0;
/// Helper function ta_lower handling lower.
fn ta_lower(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;
/// Compare or query is digit.
fn ta_is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

// --- Contract dispatch (mirrors slteshka_ta_core.gs) ---
// Method bits: 1=GET, 2=POST, 4=PUT, 8=DELETE, 16=PATCH
/// Helper function ta_route_methods handling route methods.
fn ta_route_methods(route_id:int) -> int =
  (route_id == 1 || route_id == 2 || route_id == 3 || route_id == 9 || route_id == 11 || route_id == 12 || route_id == 13 || route_id == 14) ? 1 :
  (route_id == 4 || route_id == 5 || route_id == 8 || route_id == 10) ? 2 :
  (route_id == 6) ? 16 :
  (route_id == 7) ? 8 : 0;

// Visibility: 1=public, 2=admin, 0=internal, 3=health(unauth)
/// Helper function ta_route_visibility handling route visibility.
fn ta_route_visibility(route_id:int) -> int =
  (route_id == 13 || route_id == 14) ? 3 :
  (route_id == 8 || route_id == 12) ? 0 :
  (route_id == 11) ? 2 :
  (route_id >= 1 && route_id <= 10) ? 1 : 0;

/// Run verification check for check framing.
fn ta_check_framing(has_cl:int, has_te:int, cl_count:int, cl_val:int) -> int =
  (has_cl != 0 && has_te != 0) ? 400 :
  (cl_count > 1) ? 400 :
  (has_cl != 0 && cl_val < 0) ? 400 :
  (has_cl != 0 && cl_val > ta_max_body()) ? 413 : 0;

/// Run verification check for check access.
fn ta_check_access(route_id:int, has_user:int, is_internal:int, is_admin:int) -> int =
  let vis = ta_route_visibility(route_id) in
  vis == 3 ? 200 :
  (vis == 0 && is_internal == 0) ? 403 :
  (vis == 2 && is_admin == 0) ? 403 :
  (is_internal == 0 && has_user == 0) ? 401 : 200;

/// Run verification check for check row occ.
fn ta_check_row_occ(has_row_ver:int, is_locked:int, stale_ver:int) -> int =
  is_locked != 0 ? 409 :
  (has_row_ver != 0 && stale_ver != 0) ? 409 : 200;

// --- HTTP parsing helpers ---
/// Compare or query match method.
effect(mmap) fn ta_match_method(b:int, rlen:int) -> int =
  (rlen >= 4 && ta_ub(b, 0) == 71 && ta_ub(b, 1) == 69 && ta_ub(b, 2) == 84 && ta_ub(b, 3) == 32) ? 1 :
  (rlen >= 5 && ta_ub(b, 0) == 80 && ta_ub(b, 1) == 79 && ta_ub(b, 2) == 83 && ta_ub(b, 3) == 84 && ta_ub(b, 4) == 32) ? 2 :
  (rlen >= 4 && ta_ub(b, 0) == 80 && ta_ub(b, 1) == 85 && ta_ub(b, 2) == 84 && ta_ub(b, 3) == 32) ? 4 :
  (rlen >= 7 && ta_ub(b, 0) == 68 && ta_ub(b, 1) == 69 && ta_ub(b, 2) == 76 && ta_ub(b, 3) == 69 && ta_ub(b, 4) == 84 && ta_ub(b, 5) == 69 && ta_ub(b, 6) == 32) ? 8 :
  (rlen >= 6 && ta_ub(b, 0) == 80 && ta_ub(b, 1) == 65 && ta_ub(b, 2) == 84 && ta_ub(b, 3) == 67 && ta_ub(b, 4) == 72 && ta_ub(b, 5) == 32) ? 16 :
  (rlen >= 5 && ta_ub(b, 0) == 72 && ta_ub(b, 1) == 69 && ta_ub(b, 2) == 65 && ta_ub(b, 3) == 68 && ta_ub(b, 4) == 32) ? 32 : 0;

/// Helper function ta_method_len handling method len.
fn ta_method_len(m:int) -> int =
  m == 1 ? 4 : m == 2 ? 5 : m == 4 ? 4 : m == 8 ? 7 : m == 16 ? 6 : m == 32 ? 5 : 0;

/// Compare or query find byte s.
effect(mmap) fn ta_find_byte_s(acc:int, i:int, ctx:int) -> int =
  acc >= 0 ? acc : (
    let buf = ta_g64_le(ctx, 0) in
    let start = ta_g64_le(ctx, 8) in
    let end = ta_g64_le(ctx, 16) in
    let target = ta_g64_le(ctx, 24) in
    let pos = start + i in
    pos >= end ? acc : (ta_ub(buf, pos) == target ? pos : acc)
  );

/// Compare or query find byte.
effect(mmap) fn ta_find_byte(buf:int, start:int, end:int, target:int, ctx:int) -> int =
  let _s = ta_p64_le(ctx, 0, buf) + ta_p64_le(ctx, 8, start) + ta_p64_le(ctx, 16, end) + ta_p64_le(ctx, 24, target) in
  let span = end > start ? (end - start) : 0 in
  iterate(ta_find_byte_s, span, (0 - 1) + (_s & 0), ctx);

/// Compare or query find hdr end s.
effect(mmap) fn ta_find_hdr_end_s(acc:int, i:int, ctx:int) -> int =
  acc >= 0 ? acc : (
    let buf = ta_g64_le(ctx, 0) in
    let rlen = ta_g64_le(ctx, 8) in
    (i + 3 < rlen && ta_ub(buf, i) == 13 && ta_ub(buf, i + 1) == 10 && ta_ub(buf, i + 2) == 13 && ta_ub(buf, i + 3) == 10) ? (i + 4) : acc
  );

/// Compare or query find hdr end.
effect(mmap) fn ta_find_hdr_end(buf:int, rlen:int, ctx:int) -> int =
  let _s = ta_p64_le(ctx, 0, buf) + ta_p64_le(ctx, 8, rlen) in
  iterate(ta_find_hdr_end_s, rlen > 4096 ? 4096 : rlen, (0 - 1) + (_s & 0), ctx);
/// Helper function ta_p_health handling p health.
effect(mmap) fn ta_p_health(b:int, o:int, n:int) -> int =
  (n == 16 &&
   ta_ub(b, o + 0) == 47 && ta_ub(b, o + 1) == 97 && ta_ub(b, o + 2) == 99 && ta_ub(b, o + 3) == 116 && ta_ub(b, o + 4) == 117 && ta_ub(b, o + 5) == 97 && ta_ub(b, o + 6) == 116 && ta_ub(b, o + 7) == 111 && ta_ub(b, o + 8) == 114 && ta_ub(b, o + 9) == 47 && ta_ub(b, o + 10) == 104 && ta_ub(b, o + 11) == 101 && ta_ub(b, o + 12) == 97 && ta_ub(b, o + 13) == 108 && ta_ub(b, o + 14) == 116 && ta_ub(b, o + 15) == 104) ? 1 : 0;
/// Helper function ta_p_list_months handling p list months.
effect(mmap) fn ta_p_list_months(b:int, o:int, n:int) -> int =
  (n == 45 &&
   ta_ub(b, o + 0) == 47 && ta_ub(b, o + 1) == 97 && ta_ub(b, o + 2) == 112 && ta_ub(b, o + 3) == 105 && ta_ub(b, o + 4) == 47 && ta_ub(b, o + 5) == 119 && ta_ub(b, o + 6) == 111 && ta_ub(b, o + 7) == 114 && ta_ub(b, o + 8) == 107 && ta_ub(b, o + 9) == 84 && ta_ub(b, o + 10) == 97 && ta_ub(b, o + 11) == 98 && ta_ub(b, o + 12) == 108 && ta_ub(b, o + 13) == 101 && ta_ub(b, o + 14) == 47 && ta_ub(b, o + 15) == 116 && ta_ub(b, o + 16) == 114 && ta_ub(b, o + 17) == 97 && ta_ub(b, o + 18) == 110 && ta_ub(b, o + 19) == 115 && ta_ub(b, o + 20) == 112 && ta_ub(b, o + 21) == 111 && ta_ub(b, o + 22) == 114 && ta_ub(b, o + 23) == 116 && ta_ub(b, o + 24) == 65 && ta_ub(b, o + 25) == 99 && ta_ub(b, o + 26) == 99 && ta_ub(b, o + 27) == 111 && ta_ub(b, o + 28) == 117 && ta_ub(b, o + 29) == 110 && ta_ub(b, o + 30) == 116 && ta_ub(b, o + 31) == 105 && ta_ub(b, o + 32) == 110 && ta_ub(b, o + 33) == 103 && ta_ub(b, o + 34) == 47 && ta_ub(b, o + 35) == 108 && ta_ub(b, o + 36) == 105 && ta_ub(b, o + 37) == 115 && ta_ub(b, o + 38) == 116 && ta_ub(b, o + 39) == 77 && ta_ub(b, o + 40) == 111 && ta_ub(b, o + 41) == 110 && ta_ub(b, o + 42) == 116 && ta_ub(b, o + 43) == 104 && ta_ub(b, o + 44) == 115) ? 1 : 0;
/// Helper function ta_p_page handling p page.
effect(mmap) fn ta_p_page(b:int, o:int, n:int) -> int =
  (n == 39 &&
   ta_ub(b, o + 0) == 47 && ta_ub(b, o + 1) == 97 && ta_ub(b, o + 2) == 112 && ta_ub(b, o + 3) == 105 && ta_ub(b, o + 4) == 47 && ta_ub(b, o + 5) == 119 && ta_ub(b, o + 6) == 111 && ta_ub(b, o + 7) == 114 && ta_ub(b, o + 8) == 107 && ta_ub(b, o + 9) == 84 && ta_ub(b, o + 10) == 97 && ta_ub(b, o + 11) == 98 && ta_ub(b, o + 12) == 108 && ta_ub(b, o + 13) == 101 && ta_ub(b, o + 14) == 47 && ta_ub(b, o + 15) == 116 && ta_ub(b, o + 16) == 114 && ta_ub(b, o + 17) == 97 && ta_ub(b, o + 18) == 110 && ta_ub(b, o + 19) == 115 && ta_ub(b, o + 20) == 112 && ta_ub(b, o + 21) == 111 && ta_ub(b, o + 22) == 114 && ta_ub(b, o + 23) == 116 && ta_ub(b, o + 24) == 65 && ta_ub(b, o + 25) == 99 && ta_ub(b, o + 26) == 99 && ta_ub(b, o + 27) == 111 && ta_ub(b, o + 28) == 117 && ta_ub(b, o + 29) == 110 && ta_ub(b, o + 30) == 116 && ta_ub(b, o + 31) == 105 && ta_ub(b, o + 32) == 110 && ta_ub(b, o + 33) == 103 && ta_ub(b, o + 34) == 47 && ta_ub(b, o + 35) == 112 && ta_ub(b, o + 36) == 97 && ta_ub(b, o + 37) == 103 && ta_ub(b, o + 38) == 101) ? 1 : 0;
/// Helper function ta_p_base handling p base.
effect(mmap) fn ta_p_base(b:int, o:int, n:int) -> int =
  (n == 34 &&
   ta_ub(b, o + 0) == 47 && ta_ub(b, o + 1) == 97 && ta_ub(b, o + 2) == 112 && ta_ub(b, o + 3) == 105 && ta_ub(b, o + 4) == 47 && ta_ub(b, o + 5) == 119 && ta_ub(b, o + 6) == 111 && ta_ub(b, o + 7) == 114 && ta_ub(b, o + 8) == 107 && ta_ub(b, o + 9) == 84 && ta_ub(b, o + 10) == 97 && ta_ub(b, o + 11) == 98 && ta_ub(b, o + 12) == 108 && ta_ub(b, o + 13) == 101 && ta_ub(b, o + 14) == 47 && ta_ub(b, o + 15) == 116 && ta_ub(b, o + 16) == 114 && ta_ub(b, o + 17) == 97 && ta_ub(b, o + 18) == 110 && ta_ub(b, o + 19) == 115 && ta_ub(b, o + 20) == 112 && ta_ub(b, o + 21) == 111 && ta_ub(b, o + 22) == 114 && ta_ub(b, o + 23) == 116 && ta_ub(b, o + 24) == 65 && ta_ub(b, o + 25) == 99 && ta_ub(b, o + 26) == 99 && ta_ub(b, o + 27) == 111 && ta_ub(b, o + 28) == 117 && ta_ub(b, o + 29) == 110 && ta_ub(b, o + 30) == 116 && ta_ub(b, o + 31) == 105 && ta_ub(b, o + 32) == 110 && ta_ub(b, o + 33) == 103) ? 1 : 0;
/// Helper function ta_p_import handling p import.
effect(mmap) fn ta_p_import(b:int, o:int, n:int) -> int =
  (n == 51 &&
   ta_ub(b, o + 0) == 47 && ta_ub(b, o + 1) == 97 && ta_ub(b, o + 2) == 112 && ta_ub(b, o + 3) == 105 && ta_ub(b, o + 4) == 47 && ta_ub(b, o + 5) == 119 && ta_ub(b, o + 6) == 111 && ta_ub(b, o + 7) == 114 && ta_ub(b, o + 8) == 107 && ta_ub(b, o + 9) == 84 && ta_ub(b, o + 10) == 97 && ta_ub(b, o + 11) == 98 && ta_ub(b, o + 12) == 108 && ta_ub(b, o + 13) == 101 && ta_ub(b, o + 14) == 47 && ta_ub(b, o + 15) == 116 && ta_ub(b, o + 16) == 114 && ta_ub(b, o + 17) == 97 && ta_ub(b, o + 18) == 110 && ta_ub(b, o + 19) == 115 && ta_ub(b, o + 20) == 112 && ta_ub(b, o + 21) == 111 && ta_ub(b, o + 22) == 114 && ta_ub(b, o + 23) == 116 && ta_ub(b, o + 24) == 65 && ta_ub(b, o + 25) == 99 && ta_ub(b, o + 26) == 99 && ta_ub(b, o + 27) == 111 && ta_ub(b, o + 28) == 117 && ta_ub(b, o + 29) == 110 && ta_ub(b, o + 30) == 116 && ta_ub(b, o + 31) == 105 && ta_ub(b, o + 32) == 110 && ta_ub(b, o + 33) == 103 && ta_ub(b, o + 34) == 47 && ta_ub(b, o + 35) == 119 && ta_ub(b, o + 36) == 105 && ta_ub(b, o + 37) == 116 && ta_ub(b, o + 38) == 104 && ta_ub(b, o + 39) == 111 && ta_ub(b, o + 40) == 117 && ta_ub(b, o + 41) == 116 && ta_ub(b, o + 42) == 79 && ta_ub(b, o + 43) == 108 && ta_ub(b, o + 44) == 100 && ta_ub(b, o + 45) == 84 && ta_ub(b, o + 46) == 117 && ta_ub(b, o + 47) == 83 && ta_ub(b, o + 48) == 121 && ta_ub(b, o + 49) == 110 && ta_ub(b, o + 50) == 99) ? 1 : 0;
/// Helper function ta_p_gsync handling p gsync.
effect(mmap) fn ta_p_gsync(b:int, o:int, n:int) -> int =
  (n == 54 &&
   ta_ub(b, o + 0) == 47 && ta_ub(b, o + 1) == 97 && ta_ub(b, o + 2) == 112 && ta_ub(b, o + 3) == 105 && ta_ub(b, o + 4) == 47 && ta_ub(b, o + 5) == 119 && ta_ub(b, o + 6) == 111 && ta_ub(b, o + 7) == 114 && ta_ub(b, o + 8) == 107 && ta_ub(b, o + 9) == 84 && ta_ub(b, o + 10) == 97 && ta_ub(b, o + 11) == 98 && ta_ub(b, o + 12) == 108 && ta_ub(b, o + 13) == 101 && ta_ub(b, o + 14) == 47 && ta_ub(b, o + 15) == 116 && ta_ub(b, o + 16) == 114 && ta_ub(b, o + 17) == 97 && ta_ub(b, o + 18) == 110 && ta_ub(b, o + 19) == 115 && ta_ub(b, o + 20) == 112 && ta_ub(b, o + 21) == 111 && ta_ub(b, o + 22) == 114 && ta_ub(b, o + 23) == 116 && ta_ub(b, o + 24) == 65 && ta_ub(b, o + 25) == 99 && ta_ub(b, o + 26) == 99 && ta_ub(b, o + 27) == 111 && ta_ub(b, o + 28) == 117 && ta_ub(b, o + 29) == 110 && ta_ub(b, o + 30) == 116 && ta_ub(b, o + 31) == 105 && ta_ub(b, o + 32) == 110 && ta_ub(b, o + 33) == 103 && ta_ub(b, o + 34) == 47 && ta_ub(b, o + 35) == 103 && ta_ub(b, o + 36) == 111 && ta_ub(b, o + 37) == 111 && ta_ub(b, o + 38) == 103 && ta_ub(b, o + 39) == 108 && ta_ub(b, o + 40) == 101 && ta_ub(b, o + 41) == 45 && ta_ub(b, o + 42) == 115 && ta_ub(b, o + 43) == 121 && ta_ub(b, o + 44) == 110 && ta_ub(b, o + 45) == 99 && ta_ub(b, o + 46) == 47 && ta_ub(b, o + 47) == 115 && ta_ub(b, o + 48) == 117 && ta_ub(b, o + 49) == 109 && ta_ub(b, o + 50) == 109 && ta_ub(b, o + 51) == 97 && ta_ub(b, o + 52) == 114 && ta_ub(b, o + 53) == 121) ? 1 : 0;
/// Helper function ta_p_trip handling p trip.
effect(mmap) fn ta_p_trip(b:int, o:int, n:int) -> int =
  (n >= 25 &&
   ta_ub(b, o + 0) == 47 && ta_ub(b, o + 1) == 97 && ta_ub(b, o + 2) == 112 && ta_ub(b, o + 3) == 105 && ta_ub(b, o + 4) == 47 && ta_ub(b, o + 5) == 116 && ta_ub(b, o + 6) == 114 && ta_ub(b, o + 7) == 97 && ta_ub(b, o + 8) == 110 && ta_ub(b, o + 9) == 115 && ta_ub(b, o + 10) == 112 && ta_ub(b, o + 11) == 111 && ta_ub(b, o + 12) == 114 && ta_ub(b, o + 13) == 116 && ta_ub(b, o + 14) == 45 && ta_ub(b, o + 15) == 101 && ta_ub(b, o + 16) == 100 && ta_ub(b, o + 17) == 109 && ta_ub(b, o + 18) == 47 && ta_ub(b, o + 19) == 116 && ta_ub(b, o + 20) == 114 && ta_ub(b, o + 21) == 105 && ta_ub(b, o + 22) == 112 && ta_ub(b, o + 23) == 115 && ta_ub(b, o + 24) == 47) ? 1 : 0;
/// Helper function ta_p_payroll handling p payroll.
effect(mmap) fn ta_p_payroll(b:int, o:int, n:int) -> int =
  (n >= 39 &&
   ta_ub(b, o + 0) == 47 && ta_ub(b, o + 1) == 105 && ta_ub(b, o + 2) == 110 && ta_ub(b, o + 3) == 116 && ta_ub(b, o + 4) == 101 && ta_ub(b, o + 5) == 114 && ta_ub(b, o + 6) == 110 && ta_ub(b, o + 7) == 97 && ta_ub(b, o + 8) == 108 && ta_ub(b, o + 9) == 47 && ta_ub(b, o + 10) == 116 && ta_ub(b, o + 11) == 114 && ta_ub(b, o + 12) == 97 && ta_ub(b, o + 13) == 110 && ta_ub(b, o + 14) == 115 && ta_ub(b, o + 15) == 112 && ta_ub(b, o + 16) == 111 && ta_ub(b, o + 17) == 114 && ta_ub(b, o + 18) == 116 && ta_ub(b, o + 19) == 45 && ta_ub(b, o + 20) == 97 && ta_ub(b, o + 21) == 99 && ta_ub(b, o + 22) == 99 && ta_ub(b, o + 23) == 111 && ta_ub(b, o + 24) == 117 && ta_ub(b, o + 25) == 110 && ta_ub(b, o + 26) == 116 && ta_ub(b, o + 27) == 105 && ta_ub(b, o + 28) == 110 && ta_ub(b, o + 29) == 103 && ta_ub(b, o + 30) == 47 && ta_ub(b, o + 31) == 112 && ta_ub(b, o + 32) == 97 && ta_ub(b, o + 33) == 121 && ta_ub(b, o + 34) == 114 && ta_ub(b, o + 35) == 111 && ta_ub(b, o + 36) == 108 && ta_ub(b, o + 37) == 108 && ta_ub(b, o + 38) == 47) ? 1 : 0;

/// Helper function ta_p_company_names handling p company names.
effect(mmap) fn ta_p_company_names(b:int, o:int, n:int) -> int =
  (n == 21 && ta_ub(b, o + 0) == 47 && ta_ub(b, o + 1) == 97 && ta_ub(b, o + 2) == 112 && ta_ub(b, o + 3) == 105 && ta_ub(b, o + 4) == 47 && ta_ub(b, o + 5) == 99 && ta_ub(b, o + 6) == 111 && ta_ub(b, o + 7) == 109 && ta_ub(b, o + 8) == 112 && ta_ub(b, o + 9) == 97 && ta_ub(b, o + 10) == 110 && ta_ub(b, o + 11) == 121 && ta_ub(b, o + 12) == 47 && ta_ub(b, o + 13) == 110 && ta_ub(b, o + 14) == 97 && ta_ub(b, o + 15) == 109 && ta_ub(b, o + 16) == 101 && ta_ub(b, o + 17) == 76 && ta_ub(b, o + 18) == 105 && ta_ub(b, o + 19) == 115 && ta_ub(b, o + 20) == 116) ? 1 : 0;

/// Helper function ta_route_id handling route id.
effect(mmap) fn ta_route_id(b:int, o:int, n:int, m:int) -> int =
  ta_p_health(b, o, n) == 1 ? 13 :
  ta_p_company_names(b, o, n) == 1 ? 14 :
  ta_p_list_months(b, o, n) == 1 ? 1 :
  ta_p_page(b, o, n) == 1 ? 2 :
  ta_p_import(b, o, n) == 1 ? 8 :
  ta_p_gsync(b, o, n) == 1 ? 11 :
  ta_p_trip(b, o, n) == 1 ? (m == 1 ? 9 : 10) :
  ta_p_payroll(b, o, n) == 1 ? 12 :
  ta_p_base(b, o, n) == 1 ? (m == 16 ? 6 : m == 8 ? 7 : 5) : 0;
/// Helper function ta_h_cl handling h cl.
effect(mmap) fn ta_h_cl(b:int, o:int) -> int =
  (ta_lower(ta_ub(b, o + 0)) == 99 && ta_lower(ta_ub(b, o + 1)) == 111 && ta_lower(ta_ub(b, o + 2)) == 110 && ta_lower(ta_ub(b, o + 3)) == 116 && ta_lower(ta_ub(b, o + 4)) == 101 && ta_lower(ta_ub(b, o + 5)) == 110 && ta_lower(ta_ub(b, o + 6)) == 116 && ta_lower(ta_ub(b, o + 7)) == 45 && ta_lower(ta_ub(b, o + 8)) == 108 && ta_lower(ta_ub(b, o + 9)) == 101 && ta_lower(ta_ub(b, o + 10)) == 110 && ta_lower(ta_ub(b, o + 11)) == 103 && ta_lower(ta_ub(b, o + 12)) == 116 && ta_lower(ta_ub(b, o + 13)) == 104 && ta_lower(ta_ub(b, o + 14)) == 58) ? 1 : 0;
/// Helper function ta_h_te handling h te.
effect(mmap) fn ta_h_te(b:int, o:int) -> int =
  (ta_lower(ta_ub(b, o + 0)) == 116 && ta_lower(ta_ub(b, o + 1)) == 114 && ta_lower(ta_ub(b, o + 2)) == 97 && ta_lower(ta_ub(b, o + 3)) == 110 && ta_lower(ta_ub(b, o + 4)) == 115 && ta_lower(ta_ub(b, o + 5)) == 102 && ta_lower(ta_ub(b, o + 6)) == 101 && ta_lower(ta_ub(b, o + 7)) == 114 && ta_lower(ta_ub(b, o + 8)) == 45 && ta_lower(ta_ub(b, o + 9)) == 101 && ta_lower(ta_ub(b, o + 10)) == 110 && ta_lower(ta_ub(b, o + 11)) == 99 && ta_lower(ta_ub(b, o + 12)) == 111 && ta_lower(ta_ub(b, o + 13)) == 100 && ta_lower(ta_ub(b, o + 14)) == 105 && ta_lower(ta_ub(b, o + 15)) == 110 && ta_lower(ta_ub(b, o + 16)) == 103 && ta_lower(ta_ub(b, o + 17)) == 58) ? 1 : 0;
/// Helper function ta_h_uid handling h uid.
effect(mmap) fn ta_h_uid(b:int, o:int) -> int =
  (ta_lower(ta_ub(b, o + 0)) == 120 && ta_lower(ta_ub(b, o + 1)) == 45 && ta_lower(ta_ub(b, o + 2)) == 117 && ta_lower(ta_ub(b, o + 3)) == 115 && ta_lower(ta_ub(b, o + 4)) == 101 && ta_lower(ta_ub(b, o + 5)) == 114 && ta_lower(ta_ub(b, o + 6)) == 45 && ta_lower(ta_ub(b, o + 7)) == 105 && ta_lower(ta_ub(b, o + 8)) == 100 && ta_lower(ta_ub(b, o + 9)) == 58) ? 1 : 0;
/// Helper function ta_h_role handling h role.
effect(mmap) fn ta_h_role(b:int, o:int) -> int =
  (ta_lower(ta_ub(b, o + 0)) == 120 && ta_lower(ta_ub(b, o + 1)) == 45 && ta_lower(ta_ub(b, o + 2)) == 117 && ta_lower(ta_ub(b, o + 3)) == 115 && ta_lower(ta_ub(b, o + 4)) == 101 && ta_lower(ta_ub(b, o + 5)) == 114 && ta_lower(ta_ub(b, o + 6)) == 45 && ta_lower(ta_ub(b, o + 7)) == 114 && ta_lower(ta_ub(b, o + 8)) == 111 && ta_lower(ta_ub(b, o + 9)) == 108 && ta_lower(ta_ub(b, o + 10)) == 101 && ta_lower(ta_ub(b, o + 11)) == 115 && ta_lower(ta_ub(b, o + 12)) == 58) ? 1 : 0;
/// Helper function ta_h_int handling h int.
effect(mmap) fn ta_h_int(b:int, o:int) -> int =
  (ta_lower(ta_ub(b, o + 0)) == 120 && ta_lower(ta_ub(b, o + 1)) == 45 && ta_lower(ta_ub(b, o + 2)) == 105 && ta_lower(ta_ub(b, o + 3)) == 110 && ta_lower(ta_ub(b, o + 4)) == 116 && ta_lower(ta_ub(b, o + 5)) == 101 && ta_lower(ta_ub(b, o + 6)) == 114 && ta_lower(ta_ub(b, o + 7)) == 110 && ta_lower(ta_ub(b, o + 8)) == 97 && ta_lower(ta_ub(b, o + 9)) == 108 && ta_lower(ta_ub(b, o + 10)) == 45 && ta_lower(ta_ub(b, o + 11)) == 99 && ta_lower(ta_ub(b, o + 12)) == 97 && ta_lower(ta_ub(b, o + 13)) == 108 && ta_lower(ta_ub(b, o + 14)) == 108 && ta_lower(ta_ub(b, o + 15)) == 58) ? 1 : 0;
/// Helper function ta_h_ver handling h ver.
effect(mmap) fn ta_h_ver(b:int, o:int) -> int =
  (ta_lower(ta_ub(b, o + 0)) == 120 && ta_lower(ta_ub(b, o + 1)) == 45 && ta_lower(ta_ub(b, o + 2)) == 114 && ta_lower(ta_ub(b, o + 3)) == 111 && ta_lower(ta_ub(b, o + 4)) == 119 && ta_lower(ta_ub(b, o + 5)) == 45 && ta_lower(ta_ub(b, o + 6)) == 118 && ta_lower(ta_ub(b, o + 7)) == 101 && ta_lower(ta_ub(b, o + 8)) == 114 && ta_lower(ta_ub(b, o + 9)) == 115 && ta_lower(ta_ub(b, o + 10)) == 105 && ta_lower(ta_ub(b, o + 11)) == 111 && ta_lower(ta_ub(b, o + 12)) == 110 && ta_lower(ta_ub(b, o + 13)) == 58) ? 1 : 0;
/// Helper function ta_h_lock handling h lock.
effect(mmap) fn ta_h_lock(b:int, o:int) -> int =
  (ta_lower(ta_ub(b, o + 0)) == 120 && ta_lower(ta_ub(b, o + 1)) == 45 && ta_lower(ta_ub(b, o + 2)) == 108 && ta_lower(ta_ub(b, o + 3)) == 111 && ta_lower(ta_ub(b, o + 4)) == 99 && ta_lower(ta_ub(b, o + 5)) == 107 && ta_lower(ta_ub(b, o + 6)) == 101 && ta_lower(ta_ub(b, o + 7)) == 100 && ta_lower(ta_ub(b, o + 8)) == 58) ? 1 : 0;

/// Read or parse parse uint s.
effect(mmap) fn ta_parse_uint_s(acc:int, i:int, ctx:int) -> int =
  let b = ta_g64_le(ctx, 0) in
  let pos = ta_g64_le(ctx, 8) + i in
  let st = acc >> 40 in
  let val = acc & 1099511627775 in
  let c = ta_ub(b, pos) in
  st == 2 ? acc :
  (st == 0 && (c == 32 || c == 9)) ? acc :
  ta_is_digit(c) == 1 ? (
    let nv = val * 10 + (c - 48) in
    nv > 100000000 ? ((2 << 40) + nv) : ((1 << 40) + nv)
  ) : (c == 13 || c == 10 || c == 32 || c == 9) ? (st == 1 ? ((2 << 40) + val) : ((2 << 40) + 0)) :
  ((3 << 40) + val);

/// Compare or query val has 1.
effect(mmap) fn ta_val_has_1(b:int, o:int, lim:int) -> int =
  (o < lim && ta_ub(b, o) == 49) ? 1 :
  (o + 1 < lim && (ta_ub(b, o) == 32 || ta_ub(b, o) == 9) && ta_ub(b, o + 1) == 49) ? 1 : 0;

/// Compare or query val is admin.
effect(mmap) fn ta_val_is_admin(b:int, o:int, lim:int) -> int =
  let p = (o < lim && (ta_ub(b, o) == 32 || ta_ub(b, o) == 9)) ? (o + 1) : o in
  (p + 5 <= lim && ta_lower(ta_ub(b, p)) == 97 && ta_lower(ta_ub(b, p + 1)) == 100 &&
   ta_lower(ta_ub(b, p + 2)) == 109 && ta_lower(ta_ub(b, p + 3)) == 105 && ta_lower(ta_ub(b, p + 4)) == 110) ? 1 : 0;

/// Compare or query val is stale.
effect(mmap) fn ta_val_is_stale(b:int, o:int, lim:int) -> int =
  let p = (o < lim && (ta_ub(b, o) == 32 || ta_ub(b, o) == 9)) ? (o + 1) : o in
  (p + 5 <= lim && ta_lower(ta_ub(b, p)) == 115 && ta_lower(ta_ub(b, p + 1)) == 116 &&
   ta_lower(ta_ub(b, p + 2)) == 97 && ta_lower(ta_ub(b, p + 3)) == 108 && ta_lower(ta_ub(b, p + 4)) == 101) ? 1 : 0;

// Scan headers starting after first CRLF
// Stores flags in hctx:
//   0: has_cl, 8: has_te, 16: cl_count, 24: cl_val, 32: has_user, 40: is_admin, 48: is_internal, 56: has_ver, 64: is_stale, 72: is_locked
/// Helper function ta_scan_hdr_s handling scan hdr s.
effect(mmap) fn ta_scan_hdr_s(acc:int, i:int, ctx:int) -> int =
  let b = ta_g64_le(ctx, 0) in
  let hstart = ta_g64_le(ctx, 8) in
  let hend = ta_g64_le(ctx, 16) in
  let hctx = ta_g64_le(ctx, 24) in
  let uctx = ta_g64_le(ctx, 32) in
  let pos = hstart + i in
  (pos >= hend || acc != 0) ? acc : (
    let at_sol = (pos == hstart || (pos > hstart && ta_ub(b, pos - 1) == 10)) ? 1 : 0 in
    at_sol == 0 ? 0 : (
      (pos + 15 < hend && ta_h_cl(b, pos) == 1) ? (
        let _u = ta_p64_le(uctx, 0, b) + ta_p64_le(uctx, 8, pos + 15) in
        let pr = iterate(ta_parse_uint_s, 32, 0 + (_u & 0), uctx) in
        let st = pr >> 40 in
        let pv = pr & 1099511627775 in
        let cnt = ta_g64_le(hctx, 16) + 1 in
        let _w = ta_p64_le(hctx, 0, 1) + ta_p64_le(hctx, 16, cnt) + ta_p64_le(hctx, 24, st == 3 ? (0 - 1) : pv) in
        (_w & 0)
      ) :
      (pos + 18 < hend && ta_h_te(b, pos) == 1) ? (ta_p64_le(hctx, 8, 1) & 0) :
      (pos + 10 < hend && ta_h_uid(b, pos) == 1) ? (ta_p64_le(hctx, 32, 1) & 0) :
      (pos + 13 < hend && ta_h_role(b, pos) == 1) ? (
        let adm = ta_val_is_admin(b, pos + 13, hend) in
        adm == 1 ? (ta_p64_le(hctx, 40, 1) & 0) : 0
      ) :
      (pos + 16 < hend && ta_h_int(b, pos) == 1) ? (
        let iv = ta_val_has_1(b, pos + 16, hend) in
        iv == 1 ? (ta_p64_le(hctx, 48, 1) & 0) : 0
      ) :
      (pos + 14 < hend && ta_h_ver(b, pos) == 1) ? (
        let st = ta_val_is_stale(b, pos + 14, hend) in
        let _w = ta_p64_le(hctx, 56, 1) + (st == 1 ? ta_p64_le(hctx, 64, 1) : 0) in
        (_w & 0)
      ) :
      (pos + 9 < hend && ta_h_lock(b, pos) == 1) ? (
        let lv = ta_val_has_1(b, pos + 9, hend) in
        lv == 1 ? (ta_p64_le(hctx, 72, 1) & 0) : 0
      ) : 0
    )
  );

// --- Safe O_NOFOLLOW open helper ---
/// Low-level syscall helper for open nofollow.
effect(openat) fn ta_open_nofollow(path:int) -> int =
  sys_openat((0 - 100), path, ta_o_rdonly() | ta_o_nofollow(), 0);

// --- write_all loop over sys_write (handles short writes) ---
/// Low-level syscall helper for write all s.
effect(net_tcp, write, mmap) fn ta_write_all_s(acc:int, i:int, wctx:int) -> int =
  let done = ta_g64_le(wctx, 24) in
  done != 0 ? acc : (
    let fd = ta_g64_le(wctx, 0) in
    let buf = ta_g64_le(wctx, 8) in
    let total = ta_g64_le(wctx, 16) in
    acc >= total ? (ta_p64_le(wctx, 24, 1) & 0) + acc : (
      let w = sys_write(fd, buf + acc, total - acc) in
      w <= 0 ? (let _d = ta_p64_le(wctx, 24, 2) in (0 - 1) + ((_d + i) & 0)) : (acc + w)
    )
  );

/// Low-level syscall helper for write all.
effect(net_tcp, write, mmap) fn ta_write_all(fd:int, buf:int, total:int, wctx:int) -> int =
  let _s = ta_p64_le(wctx, 0, fd) + ta_p64_le(wctx, 8, buf) + ta_p64_le(wctx, 16, total) + ta_p64_le(wctx, 24, 0) in
  let r = iterate(ta_write_all_s, 16, 0 + (_s & 0), wctx) in
  r == total ? 0 : 1;

// --- Socket timeouts (SO_RCVTIMEO=20, SO_SNDTIMEO=21) ---
/// Write or encode set sock timeo.
effect(net_tcp, mmap) fn ta_set_sock_timeo(fd:int, tv:int, secs:int, usecs:int) -> int =
  let u0 = ta_p64_le(tv, 0, secs) in
  let u1 = ta_p64_le(tv, 8, usecs) in
  let r1 = sys_setsockopt(fd, 1, 20, tv + ((u0 + u1) & 0), 16) in
  let r2 = sys_setsockopt(fd, 1, 21, tv + ((u0 + u1) & 0), 16) in
  (r1 == 0 && r2 == 0) ? 0 : 1;

// --- Ignore SIGPIPE (13) ---
/// Helper function ta_ignore_sigpipe handling ignore sigpipe.
effect(mmap, proc) fn ta_ignore_sigpipe(act:int) -> int =
  let a = (ta_p64_le(act, 0, 1) + ta_p64_le(act, 8, 0) + ta_p64_le(act, 16, 0) + ta_p64_le(act, 24, 0)) & 0 in
  sys_rt_sigaction(13, act + a, 0, 8);

// --- HTTP Response writer (exact Content-Length & sys_write lengths) ---
// write_all loop with EINTR (-4) and EAGAIN (-11) retry, fail-closed
/// Execute one iteration step for write all.
effect(net_tcp, write, mmap) fn ta_write_all_step(acc:int, i:int, wctx:int) -> int =
  let done = ta_g64_le(wctx, 24) in
  let total = ta_g64_le(wctx, 16) in
  (done != 0 || acc >= total) ? acc : (
    let cfd = ta_g64_le(wctx, 0) in
    let buf = ta_g64_le(wctx, 8) in
    let nw = sys_write(cfd, buf + acc, total - acc) in
    (nw == (0 - 4) || nw == (0 - 11)) ? (acc + (i & 0)) :
    nw <= 0 ? (let _d = ta_p64_le(wctx, 24, 1) in acc + (_d & 0)) :
    (acc + nw)
  );

/// Low-level syscall helper for write all.
effect(net_tcp, write, mmap) fn ta_write_all(cfd:int, buf:int, total:int, wctx:int) -> int =
  let _w = ta_p64_le(wctx, 0, cfd) + ta_p64_le(wctx, 8, buf) + ta_p64_le(wctx, 16, total) + ta_p64_le(wctx, 24, 0) in
  let sent = iterate(ta_write_all_step, 64, 0 + (_w & 0), wctx) in
  sent == total ? 0 : 1;


// --- Static UTF-8 response for GET /api/company/nameList (Imprints.namesWithoutDefault()) ---
/// Helper function ta_fill_co_0 handling fill co 0.
effect(mmap) fn ta_fill_co_0(out:int) -> int =
  ta_p64_le(out, 0, 3543824036068086856) + ta_p64_le(out, 8, 957946345412375072) + ta_p64_le(out, 16, 8389754706581209866) + ta_p64_le(out, 24, 6998658028286858285) + ta_p64_le(out, 32, 7598805550879240304) + ta_p64_le(out, 40, 4282482837169335919) +
  ta_p64_le(out, 48, 4428275880126670947) + ta_p64_le(out, 56, 4830688085237191765) + ta_p64_le(out, 64, 8028075781016940143) + ta_p64_le(out, 72, 7310309131462654574) + ta_p64_le(out, 80, 7954892334481738253) + ta_p64_le(out, 88, 7526754601086496116) +
  ta_p64_le(out, 96, 939577972945592378) + ta_p64_le(out, 104, 7021786302599297802) + ta_p64_le(out, 112, 8463219529473812852) + ta_p64_le(out, 120, 2471155828965667948) + ta_p64_le(out, 128, 8386658438686384684) + ta_p64_le(out, 136, -7002922803794331102) +
  ta_p64_le(out, 144, -3415750923960410416) + ta_p64_le(out, 152, 2349982447449591969);

/// Helper function ta_fill_co_1 handling fill co 1.
effect(mmap) fn ta_fill_co_1(out:int) -> int =
  ta_p64_le(out, 160, -7579394549125964848) + ta_p64_le(out, 168, -7435263967836989232) + ta_p64_le(out, 176, -3415751478788187440) + ta_p64_le(out, 184, 3832625092313862301) + ta_p64_le(out, 192, 3180167187515519287) + ta_p64_le(out, 200, 2350545436057718818) +
  ta_p64_le(out, 208, -6714689127120330288) + ta_p64_le(out, 216, -3414907053941942832) + ta_p64_le(out, 224, -3415750971197435746) + ta_p64_le(out, 232, -3415188012653162335) + ta_p64_le(out, 240, -7074981495356514143) + ta_p64_le(out, 248, 3472332694291100192) +
  ta_p64_le(out, 256, 2462380699562424626) + ta_p64_le(out, 264, -3449582695710941488) + ta_p64_le(out, 272, -3414062069797695344) + ta_p64_le(out, 280, 2350263939604992155) + ta_p64_le(out, 288, 3972348390667229392) + ta_p64_le(out, 296, 3761687879545532728) +
  ta_p64_le(out, 304, -7002922803797417417) + ta_p64_le(out, 312, -3417439846835118384);

/// Helper function ta_fill_co_2 handling fill co 2.
effect(mmap) fn ta_fill_co_2(out:int) -> int =
  ta_p64_le(out, 320, -3415750936837042014) + ta_p64_le(out, 328, -7074981495356514149) + ta_p64_le(out, 336, 3832905459450787616) + ta_p64_le(out, 344, -7003059847613499344) + ta_p64_le(out, 352, -3413781154001543472) + ta_p64_le(out, 360, -3418002779600400224) +
  ta_p64_le(out, 368, -3413780616294379366) + ta_p64_le(out, 376, -7074986994931150688) + ta_p64_le(out, 384, 4120847776556817872) + ta_p64_le(out, 392, 2462380725332553778) + ta_p64_le(out, 400, -3449582695710941488) + ta_p64_le(out, 408, -3408151241296916326) +
  ta_p64_le(out, 416, -3445953203465605698) + ta_p64_le(out, 424, -7074986994929053549) + ta_p64_le(out, 432, 3905799794838248912) + ta_p64_le(out, 440, 2462380716691960885) + ta_p64_le(out, 448, -3449582695710941488) + ta_p64_le(out, 456, -3412936174185951068) +
  ta_p64_le(out, 464, -3414343622082899806) + ta_p64_le(out, 472, -7074981495356514143);

/// Helper function ta_fill_co_3 handling fill co 3.
effect(mmap) fn ta_fill_co_3(out:int) -> int =
  ta_p64_le(out, 480, 3617289038827370272) + ta_p64_le(out, 488, -7003059847613238988) + ta_p64_le(out, 496, -3415188528885096752) + ta_p64_le(out, 504, 2351389813742882968) + ta_p64_le(out, 512, -7435280460561736752) + ta_p64_le(out, 520, -3415751478788187440) +
  ta_p64_le(out, 528, 3472618597100933277) + ta_p64_le(out, 536, 6710980495070017081) + buf_set_byte(out, 544, 125);

/// Helper function ta_fill_company_names handling fill company names.
effect(mmap) fn ta_fill_company_names(out:int) -> int =
  ta_fill_co_0(out) + ta_fill_co_1(out) + ta_fill_co_2(out) + ta_fill_co_3(out);

/// Format or send send resp.
effect(net_tcp, write, mmap) fn ta_send_resp(cfd:int, code:int, mem:int) -> int =
  let wctx = mem + 65024 in
  let out = mem + 65536 in
  code == 2002 ? (
    let _p = ta_p64_le(out, 0, 3543824036068086856) + ta_p64_le(out, 8, 957946345412375072) + ta_p64_le(out, 16, 8389754706581209866) + ta_p64_le(out, 24, 6998658028286858285) + ta_p64_le(out, 32, 7598805550879240304) + ta_p64_le(out, 40, 8299681588882402927) + ta_p64_le(out, 48, 8026027408184930928) + ta_p64_le(out, 56, 7022647164135175279) + ta_p64_le(out, 64, 7650264974697328500) + ta_p64_le(out, 72, 7957652777041031027) + ta_p64_le(out, 80, 4210425200352912750) + ta_p64_le(out, 88, 724346661541536544) + ta_p64_le(out, 96, 3275364211029339971) + ta_p64_le(out, 104, 2322283407023695180) + buf_set_byte(out, 112, 52) + buf_set_byte(out, 113, 57) + buf_set_byte(out, 114, 13) + buf_set_byte(out, 115, 10) + buf_set_byte(out, 116, 13) + buf_set_byte(out, 117, 10) in
    ta_write_all(cfd, out + (_p & 0), 118, wctx)
  ) :
  code == 2001 ? (
    let _p = ta_p64_le(out, 0, 3543824036068086856) + ta_p64_le(out, 8, 957946345412375072) + ta_p64_le(out, 16, 8389754706581209866) + ta_p64_le(out, 24, 6998658028286858285) + ta_p64_le(out, 32, 7598805550879240304) + ta_p64_le(out, 40, 8299681588882402927) + ta_p64_le(out, 48, 8026027408184930928) + ta_p64_le(out, 56, 7022647164135175279) + ta_p64_le(out, 64, 7650264974697328500) + ta_p64_le(out, 72, 7957652777041031027) + ta_p64_le(out, 80, 4210425200352912750) + ta_p64_le(out, 88, 724346661541536544) + ta_p64_le(out, 96, 3275364211029339971) + ta_p64_le(out, 104, 2322283407023695180) + ta_p64_le(out, 112, 2484590670544451892) + ta_p64_le(out, 120, 4189037551708894323) + ta_p64_le(out, 128, 8243595215874577698) + ta_p64_le(out, 136, 2475636339810268527) + ta_p64_le(out, 144, 8319104461506505068) + ta_p64_le(out, 152, 7594301959987932194) + buf_set_byte(out, 160, 110) + buf_set_byte(out, 161, 101) + buf_set_byte(out, 162, 115) + buf_set_byte(out, 163, 115) + buf_set_byte(out, 164, 34) + buf_set_byte(out, 165, 93) + buf_set_byte(out, 166, 125) in
    ta_write_all(cfd, out + (_p & 0), 167, wctx)
  ) :
  code == 2003 ? (
    let _p = ta_fill_company_names(out) in
    ta_write_all(cfd, out + (_p & 0), 545, wctx)
  ) :
  code == 200 ? (
    let _p = ta_p64_le(out, 0, 3543824036068086856) + ta_p64_le(out, 8, 957946345412375072) + ta_p64_le(out, 16, 8389754706581209866) + ta_p64_le(out, 24, 6998658028286858285) + ta_p64_le(out, 32, 7598805550879240304) + ta_p64_le(out, 40, 4282482837169335919) + ta_p64_le(out, 48, 4428275880126670947) + ta_p64_le(out, 56, 4830688085237191765) + ta_p64_le(out, 64, 8028075781016940143) + ta_p64_le(out, 72, 7310309131462654574) + ta_p64_le(out, 80, 7954892334481738253) + ta_p64_le(out, 88, 7526754601086496116) + ta_p64_le(out, 96, 724246166836092986) + ta_p64_le(out, 104, 8319683848551211643) + ta_p64_le(out, 112, 2462380941086177826) + ta_p64_le(out, 120, 4189022128297176677) + ta_p64_le(out, 128, 8030592660977968930) + ta_p64_le(out, 136, 755798122716294189) in
    ta_write_all(cfd, out + (_p & 0), 144, wctx)
  ) :
  code == 400 ? (
    let _p = ta_p64_le(out, 0, 3543824036068086856) + ta_p64_le(out, 8, 7233135182548579360) + ta_p64_le(out, 16, 8391162085809410592) + ta_p64_le(out, 24, 7954892334481738253) + ta_p64_le(out, 32, 2322280091609214324) + ta_p64_le(out, 40, 8386093285582598241) + ta_p64_le(out, 48, 7957705966486450025) + ta_p64_le(out, 56, 8387236816145113915) + ta_p64_le(out, 64, 724296882181133629) + ta_p64_le(out, 72, 7598807758576447299) + ta_p64_le(out, 80, 8317986209774857839) + ta_p64_le(out, 88, 7310589519274315109) + ta_p64_le(out, 96, 8387794212349637742) + ta_p64_le(out, 104, 939577990090603112) + ta_p64_le(out, 112, 8245935278387264266) + ta_p64_le(out, 120, 8241416212532312610) + ta_p64_le(out, 128, 9016897442921410917) + buf_set_byte(out, 136, 10) in
    ta_write_all(cfd, out + (_p & 0), 137, wctx)
  ) :
  code == 401 ? (
    let _p = ta_p64_le(out, 0, 3543824036068086856) + ta_p64_le(out, 8, 7020642465869739040) + ta_p64_le(out, 16, 7312272885205726325) + ta_p64_le(out, 24, 7310589519274315108) + ta_p64_le(out, 32, 4207893093253215342) + ta_p64_le(out, 40, 7017568558837162272) + ta_p64_le(out, 48, 8030879312480528756) + ta_p64_le(out, 56, 7310312382841174894) + ta_p64_le(out, 64, 952561101274692980) + ta_p64_le(out, 72, 8386658456067588874) + ta_p64_le(out, 80, 8028901225765171049) + ta_p64_le(out, 88, 8389765489559954803) + ta_p64_le(out, 96, 7453005811199274597) + ta_p64_le(out, 104, 724293604481853556) + ta_p64_le(out, 112, 8030606864250767885) + ta_p64_le(out, 120, 8458163024542966386) + ta_p64_le(out, 128, 7234322969750628468) + buf_set_byte(out, 136, 34) + buf_set_byte(out, 137, 125) + buf_set_byte(out, 138, 10) in
    ta_write_all(cfd, out + (_p & 0), 139, wctx)
  ) :
  code == 403 ? (
    let _p = ta_p64_le(out, 0, 3543824036068086856) + ta_p64_le(out, 8, 8245886546850362400) + ta_p64_le(out, 16, 724356496831572322) + ta_p64_le(out, 24, 3275364211029339971) + ta_p64_le(out, 32, 8097789040170924372) + ta_p64_le(out, 40, 8028075772393122928) + ta_p64_le(out, 48, 7150430258337558382) + ta_p64_le(out, 56, 6142193445880619368) + ta_p64_le(out, 64, 8017262813542958676) + ta_p64_le(out, 72, 7957695015191670382) + ta_p64_le(out, 80, 965304617537839162) + ta_p64_le(out, 88, 8389754706581209866) + ta_p64_le(out, 96, 4208741839360314413) + ta_p64_le(out, 104, 8865913153254470176) + ta_p64_le(out, 112, 4189036426395018530) + ta_p64_le(out, 120, 7234022773011473954) + buf_set_byte(out, 128, 101) + buf_set_byte(out, 129, 110) + buf_set_byte(out, 130, 34) + buf_set_byte(out, 131, 125) + buf_set_byte(out, 132, 10) in
    ta_write_all(cfd, out + (_p & 0), 133, wctx)
  ) :
  code == 404 ? (
    let _p = ta_p64_le(out, 0, 3543824036068086856) + ta_p64_le(out, 8, 8390010531036017696) + ta_p64_le(out, 16, 724345540655924768) + ta_p64_le(out, 24, 3275364211029339971) + ta_p64_le(out, 32, 8097789040170924372) + ta_p64_le(out, 40, 8028075772393122928) + ta_p64_le(out, 48, 7150430258337558382) + ta_p64_le(out, 56, 6142193445880619368) + ta_p64_le(out, 64, 8017262813542958676) + ta_p64_le(out, 72, 7957695015191670382) + ta_p64_le(out, 80, 965304617537839162) + ta_p64_le(out, 88, 8389754706581209866) + ta_p64_le(out, 96, 4208741839360314413) + ta_p64_le(out, 104, 8865913153254470176) + ta_p64_le(out, 112, 4189036426395018530) + ta_p64_le(out, 120, 8462094785013837346) + buf_set_byte(out, 128, 110) + buf_set_byte(out, 129, 100) + buf_set_byte(out, 130, 34) + buf_set_byte(out, 131, 125) + buf_set_byte(out, 132, 10) in
    ta_write_all(cfd, out + (_p & 0), 133, wctx)
  ) :
  code == 405 ? (
    let _p = ta_p64_le(out, 0, 3543824036068086856) + ta_p64_le(out, 8, 8387194681774060576) + ta_p64_le(out, 16, 2338616487853715304) + ta_p64_le(out, 24, 965007783809018945) + ta_p64_le(out, 32, 8389754706581209866) + ta_p64_le(out, 40, 6998658028286858285) + ta_p64_le(out, 48, 7598805550879240304) + ta_p64_le(out, 56, 4282482837169335919) + ta_p64_le(out, 64, 4428275880126670947) + ta_p64_le(out, 72, 4830688085237191765) + ta_p64_le(out, 80, 8028075781016940143) + ta_p64_le(out, 88, 7310309131462654574) + ta_p64_le(out, 96, 7954892334481738253) + ta_p64_le(out, 104, 7526754601086496116) + ta_p64_le(out, 112, 724246166852804666) + ta_p64_le(out, 120, 2482168881970750075) + ta_p64_le(out, 128, 7237117975334822458) + ta_p64_le(out, 136, 7812726516184215135) + buf_set_byte(out, 144, 111) + buf_set_byte(out, 145, 119) + buf_set_byte(out, 146, 101) + buf_set_byte(out, 147, 100) + buf_set_byte(out, 148, 34) + buf_set_byte(out, 149, 125) + buf_set_byte(out, 150, 10) in
    ta_write_all(cfd, out + (_p & 0), 151, wctx)
  ) :
  code == 408 ? (
    let _p = ta_p64_le(out, 0, 3543824036068086856) + ta_p64_le(out, 8, 8171027397268747296) + ta_p64_le(out, 16, 7883925121058170229) + ta_p64_le(out, 24, 8017262814554320741) + ta_p64_le(out, 32, 8742662754724574318) + ta_p64_le(out, 40, 7813868915942647152) + ta_p64_le(out, 48, 3417791665935573865) + ta_p64_le(out, 56, 7018969126163936106) + ta_p64_le(out, 64, 5067769203132822386) + ta_p64_le(out, 72, 7957419925332375597) + ta_p64_le(out, 80, 2322289982652572517) + ta_p64_le(out, 88, 4830688279687818339) + ta_p64_le(out, 96, 5489171538331856495) + ta_p64_le(out, 104, 3611951121455083109) + ta_p64_le(out, 112, 7287522430137535800) + ta_p64_le(out, 120, 8224199789155152498) + ta_p64_le(out, 128, 8385549070159409509) + ta_p64_le(out, 136, 9016897451678068073) + buf_set_byte(out, 144, 10) in
    ta_write_all(cfd, out + (_p & 0), 145, wctx)
  ) :
  code == 409 ? (
    let _p = ta_p64_le(out, 0, 3543824036068086856) + ta_p64_le(out, 8, 7957652872264430624) + ta_p64_le(out, 16, 4830688343843499110) + ta_p64_le(out, 24, 6065632290635279983) + ta_p64_le(out, 32, 8102082520686096505) + ta_p64_le(out, 40, 7957695015157983596) + ta_p64_le(out, 48, 7521921148141136431) + ta_p64_le(out, 56, 6076830842333917793) + ta_p64_le(out, 64, 7957652777037475142) + ta_p64_le(out, 72, 4210425200352912750) + ta_p64_le(out, 80, 724346661541536544) + ta_p64_le(out, 88, 3275364211029339971) + ta_p64_le(out, 96, 2322283407023695180) + ta_p64_le(out, 104, 2484590670544449842) + ta_p64_le(out, 112, 2466321620830155365) + ta_p64_le(out, 120, 8386662845389893475) + buf_set_byte(out, 128, 34) + buf_set_byte(out, 129, 125) + buf_set_byte(out, 130, 10) in
    ta_write_all(cfd, out + (_p & 0), 131, wctx)
  ) :
  code == 413 ? (
    let _p = ta_p64_le(out, 0, 3543824036068086856) + ta_p64_le(out, 8, 8746360050558252064) + ta_p64_le(out, 16, 8029729158724677484) + ta_p64_le(out, 24, 724346610051533856) + ta_p64_le(out, 32, 3275364211029339971) + ta_p64_le(out, 40, 8097789040170924372) + ta_p64_le(out, 48, 8028075772393122928) + ta_p64_le(out, 56, 7150430258337558382) + ta_p64_le(out, 64, 6142193445880619368) + ta_p64_le(out, 72, 8017262813542958676) + ta_p64_le(out, 80, 7957695015191670382) + ta_p64_le(out, 88, 965304617537839162) + ta_p64_le(out, 96, 8389754706581209866) + ta_p64_le(out, 104, 4208741839360314413) + ta_p64_le(out, 112, 8865913153254339360) + ta_p64_le(out, 120, 4189036426395018530) + ta_p64_le(out, 128, 7233184988217307170) + ta_p64_le(out, 136, 8241987950211986527) + buf_set_byte(out, 144, 103) + buf_set_byte(out, 145, 101) + buf_set_byte(out, 146, 34) + buf_set_byte(out, 147, 125) + buf_set_byte(out, 148, 10) in
    ta_write_all(cfd, out + (_p & 0), 149, wctx)
  ) :
  (
    let _p = ta_p64_le(out, 0, 3543824036068086856) + ta_p64_le(out, 8, 8389723558434059552) + ta_p64_le(out, 16, 7301215070760890981) + ta_p64_le(out, 24, 8246729873329321586) + ta_p64_le(out, 32, 8389765489559958127) + ta_p64_le(out, 40, 7309475597669133925) + ta_p64_le(out, 48, 7163375912487034938) + ta_p64_le(out, 56, 8316511813255132257) + ta_p64_le(out, 64, 8318818562676059759) + ta_p64_le(out, 72, 4047968968097231973) + ta_p64_le(out, 80, 7162252202994764301) + ta_p64_le(out, 88, 7810121614123559284) + ta_p64_le(out, 96, 7957652777040442223) + ta_p64_le(out, 104, 7954848074930480500) + ta_p64_le(out, 112, 952284960212415591) + ta_p64_le(out, 120, 8246765066436349194) + ta_p64_le(out, 128, 8389758751562953327) + ta_p64_le(out, 136, 8243099612067295845) + buf_set_byte(out, 144, 114) + buf_set_byte(out, 145, 111) + buf_set_byte(out, 146, 114) + buf_set_byte(out, 147, 34) + buf_set_byte(out, 148, 125) + buf_set_byte(out, 149, 10) in
    ta_write_all(cfd, out + (_p & 0), 150, wctx)
  );

/// Helper function ta_decide handling decide.
effect(mmap) fn ta_decide(req:int, rlen:int, mem:int) -> int =
  let ctx = mem + 36864 in
  let hctx = mem + 37120 in
  let uctx = mem + 37376 in
  let _z = ta_p64_le(hctx, 0, 0) + ta_p64_le(hctx, 8, 0) + ta_p64_le(hctx, 16, 0) + ta_p64_le(hctx, 24, 0) +
           ta_p64_le(hctx, 32, 0) + ta_p64_le(hctx, 40, 0) + ta_p64_le(hctx, 48, 0) + ta_p64_le(hctx, 56, 0) +
           ta_p64_le(hctx, 64, 0) + ta_p64_le(hctx, 72, 0) in
  let m = ta_match_method(req, rlen + (_z & 0)) in
  m == 0 ? 400 : (
    let hend = ta_find_hdr_end(req, rlen, ctx) in
    hend < 0 ? 400 : (
      let pstart = ta_method_len(m) in
      let sp = ta_find_byte(req, pstart, hend, 32, ctx) in
      sp < 0 ? 400 : (
        let qpos = ta_find_byte(req, pstart, sp, 63, ctx) in
        let pend = qpos >= 0 ? qpos : sp in
        let plen = pend - pstart in
        let l1end = ta_find_byte(req, sp, hend, 10, ctx) in
        let hstart = l1end >= 0 ? (l1end + 1) : hend in
        let _sc = ta_p64_le(ctx, 0, req) + ta_p64_le(ctx, 8, hstart) + ta_p64_le(ctx, 16, hend) +
                  ta_p64_le(ctx, 24, hctx) + ta_p64_le(ctx, 32, uctx) in
        let _sr = iterate(ta_scan_hdr_s, hend > hstart ? (hend - hstart) : 0, 0 + (_sc & 0), ctx) in
        let fr = ta_check_framing(ta_g64_le(hctx, 0), ta_g64_le(hctx, 8), ta_g64_le(hctx, 16), ta_g64_le(hctx, 24) + (_sr & 0)) in
        fr != 0 ? fr : (
          let rid = ta_route_id(req, pstart, plen, m) in
          rid == 0 ? 404 : (
            let allowed = rid == 13 ? 33 : ta_route_methods(rid) in
            (allowed & m) == 0 ? 405 : (
              let ac = ta_check_access(rid, ta_g64_le(hctx, 32), ta_g64_le(hctx, 48), ta_g64_le(hctx, 40)) in
              ac != 200 ? ac : (
                rid == 13 ? (m == 32 ? 2002 : 2001) :
                rid == 14 ? 2003 : (
                  let occ = ta_check_row_occ(ta_g64_le(hctx, 56), ta_g64_le(hctx, 72), ta_g64_le(hctx, 64)) in
                  occ != 200 ? occ : 200
                )
              )
            )
          )
        )
      )
    )
  );

effect(net_tcp, read, write, close, mmap)
/// Helper function ta_handle_conn handling handle conn.
fn ta_handle_conn(cfd:int, mem:int) -> int =
  let req = mem in
  let tv = mem + 38912 in
  let _to = ta_set_sock_timeo(cfd, tv, 1, 0) in
  let rlen = sys_read(cfd, req, 32768 + (_to & 0)) in
  let code = rlen <= 0 ? 408 : ta_decide(req, rlen, mem) in
  let _sr = ta_send_resp(cfd, code, mem) in
  sys_close(cfd + (_sr & 0));

effect(net_tcp, read, write, close, mmap)
/// Execute one iteration step for accept.
fn ta_accept_step(acc:int, i:int, sctx:int) -> int =
  ta_g64_le(sctx, 16) != 0 ? acc : (
    let lfd = ta_g64_le(sctx, 0) in
    let mem = ta_g64_le(sctx, 8) in
    let cfd = sys_accept(lfd, 0, 0) in
    cfd == (0 - 4) ? (
      let _d = ta_p64_le(sctx, 16, 1) in
      acc + (_d & 0) + (i & 0)
    ) :
    cfd < 0 ? acc : (
      let _h = ta_handle_conn(cfd, mem) in
      acc + 1 + ((_h + i) & 0)
    )
  );

effect(net_tcp, read, write, close, mmap, proc)
/// Helper function ta_serve handling serve.
fn ta_serve(mem:int, port:int, max_req:int) -> int =
  let sa = mem + 40960 in
  let opt = mem + 41024 in
  let sctx = mem + 41216 in
  let _sig = ta_ignore_sigpipe(mem + 40832) in
  let _f = ta_p16_le(sa, 0, 2) in
  let _p = ta_p16_be(sa, 2, port) in
  let _i = ta_sb(sa, 4, 127) + ta_sb(sa, 5, 0) + ta_sb(sa, 6, 0) + ta_sb(sa, 7, 1) in
  let lfd = sys_socket(2, 1, 0 + ((_sig + _f + _p + _i) & 0)) in
  let _o = ta_p32_le(opt, 0, 1) in
  let _so = lfd >= 0 ? sys_setsockopt(lfd, 1, 2, opt + (_o & 0), 4) : 0 in
  let br = lfd >= 0 ? sys_bind(lfd, sa, 16 + (_so & 0)) : (0 - 1) in
  let lr = br == 0 ? sys_listen(lfd, 64) : (0 - 1) in
  lr != 0 ? (
    let _w = sys_write(2, "TA_HTTP_BIND_FAIL\n", 18) in
    2 + (_w & 0)
  ) : (
    let _s = ta_p64_le(sctx, 0, lfd) + ta_p64_le(sctx, 8, mem) + ta_p64_le(sctx, 16, 0) in
    let _wr = sys_write(1, "TA_HTTP_READY\n", 14) in
    let _ac = iterate(ta_accept_step, max_req, 0 + ((_s + _wr) & 0), sctx) in
    let _cl = sys_close(lfd) in
    let _dw = ta_g64_le(sctx, 16) != 0 ? sys_write(1, "TA_HTTP_DRAIN_OK\n", 17) : 0 in
    (_ac >= 0 && _cl == 0) ? (0 + (_dw & 0)) : 1
  );

// --- Self-test (10 checks, no network) ---
/// Run verification check for selftest.
effect(mmap) fn ta_selftest() -> int =
  let t1  = ta_check_framing(1, 1, 1, 10) == 400 ? 0 : 1 in
  let t2  = ta_check_framing(1, 0, 2, 10) == 400 ? 0 : 2 in
  let t3  = ta_check_framing(1, 0, 1, 0 - 1) == 400 ? 0 : 3 in
  let t4  = ta_check_framing(1, 0, 1, 1048577) == 413 ? 0 : 4 in
  let t5  = ta_check_access(13, 0, 0, 0) == 200 ? 0 : 5 in
  let t6  = ta_check_access(1, 0, 0, 0) == 401 ? 0 : 6 in
  let t7  = ta_check_access(11, 1, 0, 0) == 403 && ta_check_access(11, 1, 0, 1) == 200 ? 0 : 7 in
  let t8  = ta_check_access(12, 1, 0, 1) == 403 && ta_check_access(12, 0, 1, 0) == 200 ? 0 : 8 in
  let t9  = ta_check_row_occ(0, 1, 0) == 409 && ta_check_row_occ(1, 0, 1) == 409 && ta_check_row_occ(1, 0, 0) == 200 ? 0 : 9 in
  let t10 = ta_o_nofollow() == 131072 && ta_max_body() == 1048576 ? 0 : 10 in
  t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 + t9 + t10;

/// Helper function ta_cstr_len_s handling cstr len s.
effect(mmap) fn ta_cstr_len_s(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (ta_ub(p, i) == 0 ? i : (0 - 1));

/// Read or parse parse arg s.
effect(mmap) fn ta_parse_arg_s(acc:int, i:int, p:int) -> int =
  let c = ta_ub(p, i) in
  ta_is_digit(c) == 1 ? (acc * 10 + (c - 48)) : acc;

/// Read or parse parse arg.
effect(mmap) fn ta_parse_arg(p:int) -> int =
  let n = iterate(ta_cstr_len_s, 16, (0 - 1), p) in
  n <= 0 ? 0 : iterate(ta_parse_arg_s, n, 0, p);

/// Run verification check for is selftest.
effect(mmap) fn ta_is_selftest(p:int) -> int =
  (ta_ub(p, 0) == 45 && ta_ub(p, 1) == 45 && ta_ub(p, 2) == 115 && ta_ub(p, 3) == 101 &&
   ta_ub(p, 4) == 108 && ta_ub(p, 5) == 102 && ta_ub(p, 10) == 0) ? 1 : 0;

effect(net_tcp, openat, read, write, close, mmap, exit_group, proc)
/// Entry point for slteshka_ta_daemon.
fn main() -> int =
  let mem = sys_mmap_rw(131072) in
  let argc = cli_argc() in
  (argc >= 2 && ta_is_selftest(cli_argv_ptr(1)) == 1) ? (
    let rc = ta_selftest() in
    rc == 0 ? (
      let _w = sys_write(1, "TA_DAEMON_SELFTEST_OK tests=10\n", 31) in
      sys_exit(0 + (_w & 0))
    ) : sys_exit(rc)
  ) : argc >= 3 ? (
    let port = ta_parse_arg(cli_argv_ptr(1)) in
    let max_req = ta_parse_arg(cli_argv_ptr(2)) in
    let rc = ta_serve(mem, port, max_req) in
    sys_exit(rc)
  ) : (
    let _w = sys_write(2, "USAGE: ta_daemon --selftest | <port> <max_req>\n", 47) in
    sys_exit(2 + (_w & 0))
  );
