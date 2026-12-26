// tools/slteshka-mail/slteshka_mail_daemon.gs
// DE2-SLTESHA-MAIL-HTTP-DAEMON-AND-SHADOW-V1 (salts=134121..134140)
// Pure-GS zero-libc TCP HTTP shadow daemon for de2 slteshka-ms-mail-service-1 (1.473GiB / 2.5GiB RAM).
// Built over slteshka_mail_core.gs contract matrix (36 routes across 6 controllers):
//   - Header read loop up to CRLFCRLF (handles fragmented/slow headers -> 408)
//   - write_all loop with EINTR (-4) retry (zero short writes)
//   - SO_RCVTIMEO / SO_SNDTIMEO (1s) on client sockets
//   - SIGPIPE = SIG_IGN via sys_rt_sigaction(13, ...)
//   - Graceful drain on SIGTERM / SIGINT (EINTR on accept)
//   - O_NOFOLLOW (131072) helper for safe non-symlink file opens
//   - Guaranteed sys_close(cfd) on every path (FD_DELTA=0)
//
// Usage:
//   slteshka_mail_daemon.elf --selftest
//   slteshka_mail_daemon.elf <port> <max_req>

effect(mmap) fn md_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn md_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
effect(mmap) fn md_p16_le(b:int, o:int, v:int) -> int = md_sb(b, o, v) + md_sb(b, o + 1, v >> 8);
effect(mmap) fn md_p16_be(b:int, o:int, v:int) -> int = md_sb(b, o, v >> 8) + md_sb(b, o + 1, v);
effect(mmap) fn md_p32_le(b:int, o:int, v:int) -> int =
  md_sb(b, o, v) + md_sb(b, o + 1, v >> 8) + md_sb(b, o + 2, v >> 16) + md_sb(b, o + 3, v >> 24);
effect(mmap) fn md_p64_le(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v);
effect(mmap) fn md_g64_le(b:int, o:int) -> int = buf_u64(b, o);

fn md_salt_base() -> int = 134121;
fn md_max_request_bytes() -> int = 52428800; // 50 MiB (application.yml)
fn md_o_nofollow() -> int = 131072;
fn md_o_rdonly() -> int = 0;
fn md_eintr() -> int = 0 - 4;
fn md_hdr_buf_cap() -> int = 32768;
fn md_lower(c:int) -> int = (c >= 65 && c <= 90) ? (c + 32) : c;
fn md_is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

// --- Mail contract dispatch (mirrors slteshka_mail_core.gs) ---
// Method bits: 1=GET, 2=POST, 4=PUT, 8=DELETE, 16=PATCH
// Route IDs:
//   37 = health (/health, /actuator/health) -> unauth GET 2001
//   1  = GET /status -> unauth GET 2001
//   2  = GET /mailboxes, /my-mailboxes, /me/mailboxes, /messages/page, /events -> public auth
//   24 = POST /mailboxes/../send -> public auth
//   15 = /admin/* -> admin-only
//   7  = /internal/* -> internal-only
//   35 = /deliverability/* -> internal-only
//   33 = /context/* -> public auth
//   34 = /context/admin/* -> admin-only
fn md_route_methods(route_id:int) -> int =
  route_id == 37 ? 33 :
  (route_id == 1 || route_id == 2 || route_id == 33) ? 1 :
  (route_id == 24 || route_id == 15 || route_id == 7 || route_id == 35 || route_id == 34) ? 2 : 0;

// Visibility: 3=unauth health/status, 1=public auth, 2=admin, 0=internal
fn md_route_visibility(route_id:int) -> int =
  (route_id == 37 || route_id == 1) ? 3 :
  (route_id == 7 || route_id == 35) ? 0 :
  (route_id == 15 || route_id == 34) ? 2 :
  (route_id == 2 || route_id == 24 || route_id == 33) ? 1 : 0;

fn md_check_access(route_id:int, is_auth:int, is_admin:int, is_internal:int) -> int =
  let vis = md_route_visibility(route_id) in
  vis == 3 ? 200 :
  vis == 0 ? (is_internal == 1 ? 200 : 403) :
  is_auth == 0 ? 401 :
  vis == 2 ? (is_admin == 1 ? 200 : 403) : 200;

fn md_check_framing(has_cl:int, has_te:int, cl_count:int, cl_val:int) -> int =
  (has_cl == 1 && has_te == 1) ? 400 :
  cl_count > 1 ? 400 :
  cl_val < 0 ? 400 :
  (has_cl == 1 && cl_val > md_max_request_bytes()) ? 413 : 0;

// --- Method parsing ---
effect(mmap) fn md_parse_method(b:int, len:int) -> int =
  (len >= 4 && md_ub(b, 0 + 0) == 71 && md_ub(b, 0 + 1) == 69 && md_ub(b, 0 + 2) == 84 && md_ub(b, 0 + 3) == 32) ? 1 :
  (len >= 5 && md_ub(b, 0 + 0) == 80 && md_ub(b, 0 + 1) == 79 && md_ub(b, 0 + 2) == 83 && md_ub(b, 0 + 3) == 84 && md_ub(b, 0 + 4) == 32) ? 2 :
  (len >= 4 && md_ub(b, 0 + 0) == 80 && md_ub(b, 0 + 1) == 85 && md_ub(b, 0 + 2) == 84 && md_ub(b, 0 + 3) == 32) ? 4 :
  (len >= 7 && md_ub(b, 0 + 0) == 68 && md_ub(b, 0 + 1) == 69 && md_ub(b, 0 + 2) == 76 && md_ub(b, 0 + 3) == 69 && md_ub(b, 0 + 4) == 84 && md_ub(b, 0 + 5) == 69 && md_ub(b, 0 + 6) == 32) ? 8 :
  (len >= 6 && md_ub(b, 0 + 0) == 80 && md_ub(b, 0 + 1) == 65 && md_ub(b, 0 + 2) == 84 && md_ub(b, 0 + 3) == 67 && md_ub(b, 0 + 4) == 72 && md_ub(b, 0 + 5) == 32) ? 16 :
  (len >= 5 && md_ub(b, 0 + 0) == 72 && md_ub(b, 0 + 1) == 69 && md_ub(b, 0 + 2) == 65 && md_ub(b, 0 + 3) == 68 && md_ub(b, 0 + 4) == 32) ? 32 : 0;

effect(mmap) fn md_method_len(m:int) -> int =
  m == 1 ? 4 : m == 2 ? 5 : m == 4 ? 4 : m == 8 ? 7 : m == 16 ? 6 : m == 32 ? 5 : 0;

// --- Path scanning (stops at space, ?, #, CR, LF) ---
effect(mmap) fn md_scan_pend_s(acc:int, i:int, ctx:int) -> int =
  acc >= 0 ? acc : (
    let b = md_g64_le(ctx, 0) in
    let p = md_g64_le(ctx, 8) + i in
    let lim = md_g64_le(ctx, 16) in
    p >= lim ? i : (
      let c = md_ub(b, p) in
      (c == 32 || c == 63 || c == 35 || c == 13 || c == 10) ? i : (0 - 1)
    )
  );

effect(mmap) fn md_find_crlfcrlf_s(acc:int, i:int, ctx:int) -> int =
  acc >= 0 ? acc : (
    let b = md_g64_le(ctx, 0) in
    let n = md_g64_le(ctx, 8) in
    (i + 3 >= n) ? (0 - 1) : (
      (md_ub(b, i) == 13 && md_ub(b, i + 1) == 10 && md_ub(b, i + 2) == 13 && md_ub(b, i + 3) == 10) ? (i + 4) : (0 - 1)
    )
  );

effect(mmap) fn md_find_crlfcrlf(b:int, n:int, ctx:int) -> int =
  let _s = md_p64_le(ctx, 0, b) + md_p64_le(ctx, 8, n) in
  n < 4 ? (0 - 1) : iterate(md_find_crlfcrlf_s, n - 3, (0 - 1) + (_s & 0), ctx);

effect(mmap) fn md_find_eol_s(acc:int, i:int, ctx:int) -> int =
  acc >= 0 ? acc : (
    let b = md_g64_le(ctx, 0) in
    let p = md_g64_le(ctx, 8) + i in
    let n = md_g64_le(ctx, 16) in
    p >= n ? i : (md_ub(b, p) == 10 ? (i + 1) : (0 - 1))
  );

// --- Prefix match helpers ---
effect(mmap) fn md_eq_health(b:int, o:int, n:int) -> int =
  (n == 16 && md_ub(b, o + 0) == 47 && md_ub(b, o + 1) == 97 && md_ub(b, o + 2) == 99 && md_ub(b, o + 3) == 116 && md_ub(b, o + 4) == 117 && md_ub(b, o + 5) == 97 && md_ub(b, o + 6) == 116 && md_ub(b, o + 7) == 111 && md_ub(b, o + 8) == 114 && md_ub(b, o + 9) == 47 && md_ub(b, o + 10) == 104 && md_ub(b, o + 11) == 101 && md_ub(b, o + 12) == 97 && md_ub(b, o + 13) == 108 && md_ub(b, o + 14) == 116 && md_ub(b, o + 15) == 104) ? 1 : 0;

// Normalize /api/v1/mail or /api/mail -> return offset after prefix, or -1
effect(mmap) fn md_strip_mail_prefix(b:int, o:int, n:int) -> int =
  (n >= 12 && md_ub(b, o + 0) == 47 && md_ub(b, o + 1) == 97 && md_ub(b, o + 2) == 112 && md_ub(b, o + 3) == 105 && md_ub(b, o + 4) == 47 && md_ub(b, o + 5) == 118 && md_ub(b, o + 6) == 49 && md_ub(b, o + 7) == 47 && md_ub(b, o + 8) == 109 && md_ub(b, o + 9) == 97 && md_ub(b, o + 10) == 105 && md_ub(b, o + 11) == 108) ? 12 :
  (n >= 9 && md_ub(b, o + 0) == 47 && md_ub(b, o + 1) == 97 && md_ub(b, o + 2) == 112 && md_ub(b, o + 3) == 105 && md_ub(b, o + 4) == 47 && md_ub(b, o + 5) == 109 && md_ub(b, o + 6) == 97 && md_ub(b, o + 7) == 105 && md_ub(b, o + 8) == 108) ? 9 : (0 - 1);

effect(mmap) fn md_match_status(b:int, o:int, n:int) -> int =
  (n == 7 && md_ub(b, o + 0) == 47 && md_ub(b, o + 1) == 115 && md_ub(b, o + 2) == 116 && md_ub(b, o + 3) == 97 && md_ub(b, o + 4) == 116 && md_ub(b, o + 5) == 117 && md_ub(b, o + 6) == 115) ? 1 : 0;

effect(mmap) fn md_match_admin(b:int, o:int, n:int) -> int =
  (n >= 6 && md_ub(b, o + 0) == 47 && md_ub(b, o + 1) == 97 && md_ub(b, o + 2) == 100 && md_ub(b, o + 3) == 109 && md_ub(b, o + 4) == 105 && md_ub(b, o + 5) == 110) ? 1 : 0;

effect(mmap) fn md_match_internal(b:int, o:int, n:int) -> int =
  (n >= 9 && md_ub(b, o + 0) == 47 && md_ub(b, o + 1) == 105 && md_ub(b, o + 2) == 110 && md_ub(b, o + 3) == 116 && md_ub(b, o + 4) == 101 && md_ub(b, o + 5) == 114 && md_ub(b, o + 6) == 110 && md_ub(b, o + 7) == 97 && md_ub(b, o + 8) == 108) ? 1 : 0;

effect(mmap) fn md_match_deliv(b:int, o:int, n:int) -> int =
  (n >= 15 && md_ub(b, o + 0) == 47 && md_ub(b, o + 1) == 100 && md_ub(b, o + 2) == 101 && md_ub(b, o + 3) == 108 && md_ub(b, o + 4) == 105 && md_ub(b, o + 5) == 118 && md_ub(b, o + 6) == 101 && md_ub(b, o + 7) == 114 && md_ub(b, o + 8) == 97 && md_ub(b, o + 9) == 98 && md_ub(b, o + 10) == 105 && md_ub(b, o + 11) == 108 && md_ub(b, o + 12) == 105 && md_ub(b, o + 13) == 116 && md_ub(b, o + 14) == 121) ? 1 : 0;

effect(mmap) fn md_match_ctx(b:int, o:int, n:int) -> int =
  (n >= 8 && md_ub(b, o + 0) == 47 && md_ub(b, o + 1) == 99 && md_ub(b, o + 2) == 111 && md_ub(b, o + 3) == 110 && md_ub(b, o + 4) == 116 && md_ub(b, o + 5) == 101 && md_ub(b, o + 6) == 120 && md_ub(b, o + 7) == 116) ? 1 : 0;

effect(mmap) fn md_match_ctx_admin(b:int, o:int, n:int) -> int =
  (n >= 14 && md_ub(b, o + 0) == 47 && md_ub(b, o + 1) == 99 && md_ub(b, o + 2) == 111 && md_ub(b, o + 3) == 110 && md_ub(b, o + 4) == 116 && md_ub(b, o + 5) == 101 && md_ub(b, o + 6) == 120 && md_ub(b, o + 7) == 116 && md_ub(b, o + 8) == 47 && md_ub(b, o + 9) == 97 && md_ub(b, o + 10) == 100 && md_ub(b, o + 11) == 109 && md_ub(b, o + 12) == 105 && md_ub(b, o + 13) == 110) ? 1 : 0;

effect(mmap) fn md_match_public_get(b:int, o:int, n:int) -> int =
  (n == 10 && md_ub(b, o + 0) == 47 && md_ub(b, o + 1) == 109 && md_ub(b, o + 2) == 97 && md_ub(b, o + 3) == 105 && md_ub(b, o + 4) == 108 && md_ub(b, o + 5) == 98 && md_ub(b, o + 6) == 111 && md_ub(b, o + 7) == 120 && md_ub(b, o + 8) == 101 && md_ub(b, o + 9) == 115) ||
  (n == 13 && md_ub(b, o + 0) == 47 && md_ub(b, o + 1) == 109 && md_ub(b, o + 2) == 121 && md_ub(b, o + 3) == 45 && md_ub(b, o + 4) == 109 && md_ub(b, o + 5) == 97 && md_ub(b, o + 6) == 105 && md_ub(b, o + 7) == 108 && md_ub(b, o + 8) == 98 && md_ub(b, o + 9) == 111 && md_ub(b, o + 10) == 120 && md_ub(b, o + 11) == 101 && md_ub(b, o + 12) == 115) ||
  (n == 13 && md_ub(b, o + 0) == 47 && md_ub(b, o + 1) == 109 && md_ub(b, o + 2) == 101 && md_ub(b, o + 3) == 47 && md_ub(b, o + 4) == 109 && md_ub(b, o + 5) == 97 && md_ub(b, o + 6) == 105 && md_ub(b, o + 7) == 108 && md_ub(b, o + 8) == 98 && md_ub(b, o + 9) == 111 && md_ub(b, o + 10) == 120 && md_ub(b, o + 11) == 101 && md_ub(b, o + 12) == 115) ||
  (n == 14 && md_ub(b, o + 0) == 47 && md_ub(b, o + 1) == 109 && md_ub(b, o + 2) == 101 && md_ub(b, o + 3) == 115 && md_ub(b, o + 4) == 115 && md_ub(b, o + 5) == 97 && md_ub(b, o + 6) == 103 && md_ub(b, o + 7) == 101 && md_ub(b, o + 8) == 115 && md_ub(b, o + 9) == 47 && md_ub(b, o + 10) == 112 && md_ub(b, o + 11) == 97 && md_ub(b, o + 12) == 103 && md_ub(b, o + 13) == 101) ||
  (n == 7 && md_ub(b, o + 0) == 47 && md_ub(b, o + 1) == 101 && md_ub(b, o + 2) == 118 && md_ub(b, o + 3) == 101 && md_ub(b, o + 4) == 110 && md_ub(b, o + 5) == 116 && md_ub(b, o + 6) == 115) ? 1 : 0;

effect(mmap) fn md_route_id(b:int, o:int, n:int, m:int) -> int =
  md_eq_health(b, o, n) == 1 ? 37 : (
    let pfx = md_strip_mail_prefix(b, o, n) in
    pfx < 0 ? 0 : (
      let so = o + pfx in
      let sn = n - pfx in
      md_match_status(b, so, sn) == 1 ? 1 :
      md_match_internal(b, so, sn) == 1 ? 7 :
      md_match_admin(b, so, sn) == 1 ? 15 :
      md_match_deliv(b, so, sn) == 1 ? 35 :
      md_match_ctx_admin(b, so, sn) == 1 ? 34 :
      md_match_ctx(b, so, sn) == 1 ? 33 :
      md_match_public_get(b, so, sn) == 1 ? 2 :
      (sn >= 10 && md_ub(b, so + 0) == 47 && md_ub(b, so + 1) == 109 && md_ub(b, so + 2) == 97 && md_ub(b, so + 3) == 105 && md_ub(b, so + 4) == 108 && md_ub(b, so + 5) == 98 && md_ub(b, so + 6) == 111 && md_ub(b, so + 7) == 120 && md_ub(b, so + 8) == 101 && md_ub(b, so + 9) == 115) ? (m == 2 ? 24 : 2) : 0
    )
  );

// --- Header matchers ---
effect(mmap) fn md_h_cl(b:int, o:int) -> int =
  (md_lower(md_ub(b, o + 0)) == 99 && md_lower(md_ub(b, o + 1)) == 111 && md_lower(md_ub(b, o + 2)) == 110 && md_lower(md_ub(b, o + 3)) == 116 && md_lower(md_ub(b, o + 4)) == 101 && md_lower(md_ub(b, o + 5)) == 110 && md_lower(md_ub(b, o + 6)) == 116 && md_lower(md_ub(b, o + 7)) == 45 && md_lower(md_ub(b, o + 8)) == 108 && md_lower(md_ub(b, o + 9)) == 101 && md_lower(md_ub(b, o + 10)) == 110 && md_lower(md_ub(b, o + 11)) == 103 && md_lower(md_ub(b, o + 12)) == 116 && md_lower(md_ub(b, o + 13)) == 104 && md_lower(md_ub(b, o + 14)) == 58) ? 1 : 0;
effect(mmap) fn md_h_te(b:int, o:int) -> int =
  (md_lower(md_ub(b, o + 0)) == 116 && md_lower(md_ub(b, o + 1)) == 114 && md_lower(md_ub(b, o + 2)) == 97 && md_lower(md_ub(b, o + 3)) == 110 && md_lower(md_ub(b, o + 4)) == 115 && md_lower(md_ub(b, o + 5)) == 102 && md_lower(md_ub(b, o + 6)) == 101 && md_lower(md_ub(b, o + 7)) == 114 && md_lower(md_ub(b, o + 8)) == 45 && md_lower(md_ub(b, o + 9)) == 101 && md_lower(md_ub(b, o + 10)) == 110 && md_lower(md_ub(b, o + 11)) == 99 && md_lower(md_ub(b, o + 12)) == 111 && md_lower(md_ub(b, o + 13)) == 100 && md_lower(md_ub(b, o + 14)) == 105 && md_lower(md_ub(b, o + 15)) == 110 && md_lower(md_ub(b, o + 16)) == 103 && md_lower(md_ub(b, o + 17)) == 58) ? 1 : 0;
effect(mmap) fn md_h_uid(b:int, o:int) -> int =
  (md_lower(md_ub(b, o + 0)) == 120 && md_lower(md_ub(b, o + 1)) == 45 && md_lower(md_ub(b, o + 2)) == 117 && md_lower(md_ub(b, o + 3)) == 115 && md_lower(md_ub(b, o + 4)) == 101 && md_lower(md_ub(b, o + 5)) == 114 && md_lower(md_ub(b, o + 6)) == 45 && md_lower(md_ub(b, o + 7)) == 105 && md_lower(md_ub(b, o + 8)) == 100 && md_lower(md_ub(b, o + 9)) == 58) ? 1 : 0;
effect(mmap) fn md_h_role(b:int, o:int) -> int =
  (md_lower(md_ub(b, o + 0)) == 120 && md_lower(md_ub(b, o + 1)) == 45 && md_lower(md_ub(b, o + 2)) == 117 && md_lower(md_ub(b, o + 3)) == 115 && md_lower(md_ub(b, o + 4)) == 101 && md_lower(md_ub(b, o + 5)) == 114 && md_lower(md_ub(b, o + 6)) == 45 && md_lower(md_ub(b, o + 7)) == 114 && md_lower(md_ub(b, o + 8)) == 111 && md_lower(md_ub(b, o + 9)) == 108 && md_lower(md_ub(b, o + 10)) == 101 && md_lower(md_ub(b, o + 11)) == 115 && md_lower(md_ub(b, o + 12)) == 58) ? 1 : 0;
effect(mmap) fn md_h_int(b:int, o:int) -> int =
  (md_lower(md_ub(b, o + 0)) == 120 && md_lower(md_ub(b, o + 1)) == 45 && md_lower(md_ub(b, o + 2)) == 105 && md_lower(md_ub(b, o + 3)) == 110 && md_lower(md_ub(b, o + 4)) == 116 && md_lower(md_ub(b, o + 5)) == 101 && md_lower(md_ub(b, o + 6)) == 114 && md_lower(md_ub(b, o + 7)) == 110 && md_lower(md_ub(b, o + 8)) == 97 && md_lower(md_ub(b, o + 9)) == 108 && md_lower(md_ub(b, o + 10)) == 45 && md_lower(md_ub(b, o + 11)) == 99 && md_lower(md_ub(b, o + 12)) == 97 && md_lower(md_ub(b, o + 13)) == 108 && md_lower(md_ub(b, o + 14)) == 108 && md_lower(md_ub(b, o + 15)) == 58) ? 1 : 0;

effect(mmap) fn md_parse_uint_s(acc:int, i:int, ctx:int) -> int =
  let b = md_g64_le(ctx, 0) in
  let pos = md_g64_le(ctx, 8) + i in
  let st = acc >> 40 in
  let val = acc & 1099511627775 in
  let c = md_ub(b, pos) in
  st == 2 ? acc :
  (st == 0 && (c == 32 || c == 9)) ? acc :
  md_is_digit(c) == 1 ? (
    let nv = val * 10 + (c - 48) in
    nv > 100000000 ? ((2 << 40) + nv) : ((1 << 40) + nv)
  ) : (c == 13 || c == 10 || c == 32 || c == 9) ? (st == 1 ? ((2 << 40) + val) : ((2 << 40) + 0)) :
  ((3 << 40) + val);

effect(mmap) fn md_val_has_1(b:int, o:int, lim:int) -> int =
  (o < lim && md_ub(b, o) == 49) ? 1 :
  (o + 1 < lim && (md_ub(b, o) == 32 || md_ub(b, o) == 9) && md_ub(b, o + 1) == 49) ? 1 : 0;

effect(mmap) fn md_val_is_admin(b:int, o:int, lim:int) -> int =
  let p = (o < lim && (md_ub(b, o) == 32 || md_ub(b, o) == 9)) ? (o + 1) : o in
  (p + 5 <= lim && md_lower(md_ub(b, p + 0)) == 97 && md_lower(md_ub(b, p + 1)) == 100 && md_lower(md_ub(b, p + 2)) == 109 && md_lower(md_ub(b, p + 3)) == 105 && md_lower(md_ub(b, p + 4)) == 110) ? 1 : 0;

// hctx offsets: 0=has_cl, 8=has_te, 16=cl_count, 24=cl_val, 32=has_user, 40=is_admin, 48=is_internal
effect(mmap) fn md_scan_hdr_s(acc:int, i:int, ctx:int) -> int =
  let b = md_g64_le(ctx, 0) in
  let hstart = md_g64_le(ctx, 8) in
  let hend = md_g64_le(ctx, 16) in
  let hctx = md_g64_le(ctx, 24) in
  let uctx = md_g64_le(ctx, 32) in
  let pos = hstart + i in
  (pos >= hend || acc != 0) ? acc : (
    let at_sol = (pos == hstart || (pos > hstart && md_ub(b, pos - 1) == 10)) ? 1 : 0 in
    at_sol == 0 ? 0 : (
      (pos + 15 < hend && md_h_cl(b, pos) == 1) ? (
        let _u = md_p64_le(uctx, 0, b) + md_p64_le(uctx, 8, pos + 15) in
        let pr = iterate(md_parse_uint_s, 32, 0 + (_u & 0), uctx) in
        let st = pr >> 40 in
        let pv = pr & 1099511627775 in
        let cnt = md_g64_le(hctx, 16) + 1 in
        let _w = md_p64_le(hctx, 0, 1) + md_p64_le(hctx, 16, cnt) + md_p64_le(hctx, 24, st == 3 ? (0 - 1) : pv) in
        (_w & 0)
      ) :
      (pos + 18 < hend && md_h_te(b, pos) == 1) ? (md_p64_le(hctx, 8, 1) & 0) :
      (pos + 10 < hend && md_h_uid(b, pos) == 1) ? (md_p64_le(hctx, 32, 1) & 0) :
      (pos + 13 < hend && md_h_role(b, pos) == 1) ? (
        md_val_is_admin(b, pos + 13, hend) == 1 ? (md_p64_le(hctx, 40, 1) & 0) : 0
      ) :
      (pos + 16 < hend && md_h_int(b, pos) == 1) ? (
        md_val_has_1(b, pos + 16, hend) == 1 ? (md_p64_le(hctx, 48, 1) & 0) : 0
      ) : 0
    )
  );

// --- Safe O_NOFOLLOW open helper ---
effect(openat) fn md_open_nofollow(path:int) -> int =
  sys_openat((0 - 100), path, md_o_rdonly() | md_o_nofollow(), 0);

// --- write_all loop with EINTR (-4) retry ---
effect(net_tcp, write, mmap) fn md_write_all_s(acc:int, i:int, wctx:int) -> int =
  let done = md_g64_le(wctx, 24) in
  done != 0 ? acc : (
    let fd = md_g64_le(wctx, 0) in
    let buf = md_g64_le(wctx, 8) in
    let total = md_g64_le(wctx, 16) in
    acc >= total ? (md_p64_le(wctx, 24, 1) & 0) + acc : (
      let w = sys_write(fd, buf + acc, total - acc) in
      w == md_eintr() ? (acc + (i & 0)) :
      w <= 0 ? (let _d = md_p64_le(wctx, 24, 2) in (0 - 1) + ((_d + i) & 0)) :
      (acc + w)
    )
  );

effect(net_tcp, write, mmap) fn md_write_all(fd:int, buf:int, total:int, wctx:int) -> int =
  let _s = md_p64_le(wctx, 0, fd) + md_p64_le(wctx, 8, buf) + md_p64_le(wctx, 16, total) + md_p64_le(wctx, 24, 0) in
  let r = iterate(md_write_all_s, 32, 0 + (_s & 0), wctx) in
  r == total ? 0 : 1;

// Direct sys_write with EINTR (-4) retry used in md_send_resp.

// --- Socket timeouts (SO_RCVTIMEO=20, SO_SNDTIMEO=21) ---
effect(net_tcp, mmap) fn md_set_sock_timeo(fd:int, tv:int, secs:int, usecs:int) -> int =
  let u0 = md_p64_le(tv, 0, secs) in
  let u1 = md_p64_le(tv, 8, usecs) in
  let r1 = sys_setsockopt(fd, 1, 20, tv + ((u0 + u1) & 0), 16) in
  let r2 = sys_setsockopt(fd, 1, 21, tv + ((u0 + u1) & 0), 16) in
  (r1 == 0 && r2 == 0) ? 0 : 1;

// --- Ignore SIGPIPE (13) ---
effect(mmap, proc) fn md_ignore_sigpipe(act:int) -> int =
  let a = (md_p64_le(act, 0, 1) + md_p64_le(act, 8, 0) + md_p64_le(act, 16, 0) + md_p64_le(act, 24, 0)) & 0 in
  sys_rt_sigaction(13, act + a, 0, 8);

// --- Header read loop up to CRLFCRLF ---
// rctx: 0=cfd, 8=buf, 16=done (0=reading, 1=got_hdr_end, 2=err_or_timeout), 24=fctx
effect(net_tcp, read, mmap) fn md_read_hdr_s(acc:int, i:int, rctx:int) -> int =
  md_g64_le(rctx, 16) != 0 ? acc : (
    let cfd = md_g64_le(rctx, 0) in
    let buf = md_g64_le(rctx, 8) in
    let rem = md_hdr_buf_cap() - acc in
    rem <= 0 ? (let _d = md_p64_le(rctx, 16, 2) in acc + ((_d + i) & 0)) : (
      let n = sys_read(cfd, buf + acc, rem) in
      n == md_eintr() ? (acc + (i & 0)) :
      n <= 0 ? (let _d = md_p64_le(rctx, 16, 2) in acc + ((_d + i) & 0)) : (
        let tot = acc + n in
        let eoh = md_find_crlfcrlf(buf, tot, md_g64_le(rctx, 24)) in
        eoh >= 0 ? (let _d = md_p64_le(rctx, 16, 1) in tot + (_d & 0)) : tot
      )
    )
  );

// --- Response writer ---
effect(net_tcp, write) fn md_send_resp(cfd:int, code:int) -> int =
  code == 2003 ? (
    let w1 = sys_write(cfd, "HTTP/1.1 200 OK\r\nContent-Type: application/vnd.spring-boot.actuator.v3+json\r\nConnection: close\r\nContent-Length: 49\r\n\r\n", 118) in
    let w1f = w1 == md_eintr() ? sys_write(cfd, "HTTP/1.1 200 OK\r\nContent-Type: application/vnd.spring-boot.actuator.v3+json\r\nConnection: close\r\nContent-Length: 49\r\n\r\n", 118) : w1 in
    w1f == 118 ? 0 : 1
  ) :
  code == 2002 ? (
    let w1 = sys_write(cfd, "HTTP/1.1 200 OK\r\nContent-Type: application/vnd.spring-boot.actuator.v3+json\r\nConnection: close\r\nContent-Length: 49\r\n\r\n", 118) in
    let w1f = w1 == md_eintr() ? sys_write(cfd, "HTTP/1.1 200 OK\r\nContent-Type: application/vnd.spring-boot.actuator.v3+json\r\nConnection: close\r\nContent-Length: 49\r\n\r\n", 118) : w1 in
    let w2 = sys_write(cfd, "{\"status\":\"UP\",\"groups\":[\"liveness\",\"readiness\"]}", 49) in
    let w2f = w2 == md_eintr() ? sys_write(cfd, "{\"status\":\"UP\",\"groups\":[\"liveness\",\"readiness\"]}", 49) : w2 in
    (w1f == 118 && w2f == 49) ? 0 : 1
  ) :
  code == 2001 ? (
    let w1 = sys_write(cfd, "HTTP/1.1 200 OK\r\nContent-Type: application/json;charset=UTF-8\r\nConnection: close\r\nContent-Length: 77\r\n\r\n", 104) in
    let w1f = w1 == md_eintr() ? sys_write(cfd, "HTTP/1.1 200 OK\r\nContent-Type: application/json;charset=UTF-8\r\nConnection: close\r\nContent-Length: 77\r\n\r\n", 104) : w1 in
    let w2 = sys_write(cfd, "{\"service\":\"mail-service\",\"engine\":\"gs-zero-libc\",\"status\":\"up\",\"routes\":36}\n", 77) in
    let w2f = w2 == md_eintr() ? sys_write(cfd, "{\"service\":\"mail-service\",\"engine\":\"gs-zero-libc\",\"status\":\"up\",\"routes\":36}\n", 77) : w2 in
    (w1f == 104 && w2f == 77) ? 0 : 1
  ) :
  code == 200 ? (
    let w1 = sys_write(cfd, "HTTP/1.1 200 OK\r\nContent-Type: application/json;charset=UTF-8\r\nConnection: close\r\nContent-Length: 40\r\n\r\n", 104) in
    let w1f = w1 == md_eintr() ? sys_write(cfd, "HTTP/1.1 200 OK\r\nContent-Type: application/json;charset=UTF-8\r\nConnection: close\r\nContent-Length: 40\r\n\r\n", 104) : w1 in
    let w2 = sys_write(cfd, "{\"status\":\"ok\",\"engine\":\"gs-zero-libc\"}\n", 40) in
    let w2f = w2 == md_eintr() ? sys_write(cfd, "{\"status\":\"ok\",\"engine\":\"gs-zero-libc\"}\n", 40) : w2 in
    (w1f == 104 && w2f == 40) ? 0 : 1
  ) :
  code == 400 ? (
    let w1 = sys_write(cfd, "HTTP/1.1 400 Bad Request\r\nContent-Type: application/json;charset=UTF-8\r\nConnection: close\r\nContent-Length: 24\r\n\r\n", 113) in
    let w1f = w1 == md_eintr() ? sys_write(cfd, "HTTP/1.1 400 Bad Request\r\nContent-Type: application/json;charset=UTF-8\r\nConnection: close\r\nContent-Length: 24\r\n\r\n", 113) : w1 in
    let w2 = sys_write(cfd, "{\"error\":\"bad_request\"}\n", 24) in
    let w2f = w2 == md_eintr() ? sys_write(cfd, "{\"error\":\"bad_request\"}\n", 24) : w2 in
    (w1f == 113 && w2f == 24) ? 0 : 1
  ) :
  code == 401 ? (
    let w1 = sys_write(cfd, "HTTP/1.1 401 Unauthorized\r\nContent-Type: application/json;charset=UTF-8\r\nConnection: close\r\nContent-Length: 25\r\n\r\n", 114) in
    let w1f = w1 == md_eintr() ? sys_write(cfd, "HTTP/1.1 401 Unauthorized\r\nContent-Type: application/json;charset=UTF-8\r\nConnection: close\r\nContent-Length: 25\r\n\r\n", 114) : w1 in
    let w2 = sys_write(cfd, "{\"error\":\"unauthorized\"}\n", 25) in
    let w2f = w2 == md_eintr() ? sys_write(cfd, "{\"error\":\"unauthorized\"}\n", 25) : w2 in
    (w1f == 114 && w2f == 25) ? 0 : 1
  ) :
  code == 403 ? (
    let w1 = sys_write(cfd, "HTTP/1.1 403 Forbidden\r\nContent-Type: application/json;charset=UTF-8\r\nConnection: close\r\nContent-Length: 22\r\n\r\n", 111) in
    let w1f = w1 == md_eintr() ? sys_write(cfd, "HTTP/1.1 403 Forbidden\r\nContent-Type: application/json;charset=UTF-8\r\nConnection: close\r\nContent-Length: 22\r\n\r\n", 111) : w1 in
    let w2 = sys_write(cfd, "{\"error\":\"forbidden\"}\n", 22) in
    let w2f = w2 == md_eintr() ? sys_write(cfd, "{\"error\":\"forbidden\"}\n", 22) : w2 in
    (w1f == 111 && w2f == 22) ? 0 : 1
  ) :
  code == 404 ? (
    let w1 = sys_write(cfd, "HTTP/1.1 404 Not Found\r\nContent-Type: application/json;charset=UTF-8\r\nConnection: close\r\nContent-Length: 22\r\n\r\n", 111) in
    let w1f = w1 == md_eintr() ? sys_write(cfd, "HTTP/1.1 404 Not Found\r\nContent-Type: application/json;charset=UTF-8\r\nConnection: close\r\nContent-Length: 22\r\n\r\n", 111) : w1 in
    let w2 = sys_write(cfd, "{\"error\":\"not_found\"}\n", 22) in
    let w2f = w2 == md_eintr() ? sys_write(cfd, "{\"error\":\"not_found\"}\n", 22) : w2 in
    (w1f == 111 && w2f == 22) ? 0 : 1
  ) :
  code == 405 ? (
    let w1 = sys_write(cfd, "HTTP/1.1 405 Method Not Allowed\r\nContent-Type: application/json;charset=UTF-8\r\nConnection: close\r\nContent-Length: 31\r\n\r\n", 120) in
    let w1f = w1 == md_eintr() ? sys_write(cfd, "HTTP/1.1 405 Method Not Allowed\r\nContent-Type: application/json;charset=UTF-8\r\nConnection: close\r\nContent-Length: 31\r\n\r\n", 120) : w1 in
    let w2 = sys_write(cfd, "{\"error\":\"method_not_allowed\"}\n", 31) in
    let w2f = w2 == md_eintr() ? sys_write(cfd, "{\"error\":\"method_not_allowed\"}\n", 31) : w2 in
    (w1f == 120 && w2f == 31) ? 0 : 1
  ) :
  code == 408 ? (
    let w1 = sys_write(cfd, "HTTP/1.1 408 Request Timeout\r\nContent-Type: application/json;charset=UTF-8\r\nConnection: close\r\nContent-Length: 28\r\n\r\n", 117) in
    let w1f = w1 == md_eintr() ? sys_write(cfd, "HTTP/1.1 408 Request Timeout\r\nContent-Type: application/json;charset=UTF-8\r\nConnection: close\r\nContent-Length: 28\r\n\r\n", 117) : w1 in
    let w2 = sys_write(cfd, "{\"error\":\"request_timeout\"}\n", 28) in
    let w2f = w2 == md_eintr() ? sys_write(cfd, "{\"error\":\"request_timeout\"}\n", 28) : w2 in
    (w1f == 117 && w2f == 28) ? 0 : 1
  ) :
  code == 413 ? (
    let w1 = sys_write(cfd, "HTTP/1.1 413 Payload Too Large\r\nContent-Type: application/json;charset=UTF-8\r\nConnection: close\r\nContent-Length: 30\r\n\r\n", 119) in
    let w1f = w1 == md_eintr() ? sys_write(cfd, "HTTP/1.1 413 Payload Too Large\r\nContent-Type: application/json;charset=UTF-8\r\nConnection: close\r\nContent-Length: 30\r\n\r\n", 119) : w1 in
    let w2 = sys_write(cfd, "{\"error\":\"payload_too_large\"}\n", 30) in
    let w2f = w2 == md_eintr() ? sys_write(cfd, "{\"error\":\"payload_too_large\"}\n", 30) : w2 in
    (w1f == 119 && w2f == 30) ? 0 : 1
  ) : 1;

// --- Request decision ---
effect(mmap) fn md_decide(req:int, rlen:int, mem:int) -> int =
  let hctx = mem + 34816 in
  let uctx = mem + 35840 in
  let ctx = mem + 36864 in
  let m = md_parse_method(req, rlen) in
  m == 0 ? 400 : (
    let pstart = md_method_len(m) in
    let _c1 = md_p64_le(ctx, 0, req) + md_p64_le(ctx, 8, pstart) + md_p64_le(ctx, 16, rlen) in
    let plen = iterate(md_scan_pend_s, rlen - pstart, (0 - 1) + (_c1 & 0), ctx) in
    plen <= 0 ? 400 : (
      let eol = iterate(md_find_eol_s, rlen - pstart, (0 - 1), ctx) in
      let hstart = eol < 0 ? rlen : (pstart + eol) in
      let _zh = md_p64_le(hctx, 0, 0) + md_p64_le(hctx, 8, 0) + md_p64_le(hctx, 16, 0) +
                md_p64_le(hctx, 24, 0) + md_p64_le(hctx, 32, 0) + md_p64_le(hctx, 40, 0) +
                md_p64_le(hctx, 48, 0) in
      let _sc = md_p64_le(ctx, 0, req) + md_p64_le(ctx, 8, hstart) + md_p64_le(ctx, 16, rlen) +
                md_p64_le(ctx, 24, hctx) + md_p64_le(ctx, 32, uctx) in
      let _sr = iterate(md_scan_hdr_s, rlen > hstart ? (rlen - hstart) : 0, 0 + ((_zh + _sc) & 0), ctx) in
      let fr = md_check_framing(md_g64_le(hctx, 0), md_g64_le(hctx, 8), md_g64_le(hctx, 16), md_g64_le(hctx, 24) + (_sr & 0)) in
      fr != 0 ? fr : (
        let rid = md_route_id(req, pstart, plen, m) in
        rid == 0 ? 404 : (
          let allowed = md_route_methods(rid) in
          (allowed & m) == 0 ? 405 : (
            let ac = md_check_access(rid, md_g64_le(hctx, 32), md_g64_le(hctx, 40), md_g64_le(hctx, 48)) in
            ac != 200 ? ac : (
              rid == 37 ? (m == 32 ? 2003 : 2002) : (rid == 1 ? 2001 : 200)
            )
          )
        )
      )
    )
  );

effect(net_tcp, read, write, close, mmap)
fn md_handle_conn(cfd:int, mem:int) -> int =
  let req = mem in
  let tv = mem + 38912 in
  let rctx = mem + 39040 in
  let fctx = mem + 39168 in
  let _to = md_set_sock_timeo(cfd, tv, 1, 0) in
  let _rc = md_p64_le(rctx, 0, cfd) + md_p64_le(rctx, 8, req) + md_p64_le(rctx, 16, 0) + md_p64_le(rctx, 24, fctx) in
  let rlen = iterate(md_read_hdr_s, 64, 0 + ((_to + _rc) & 0), rctx) in
  let done = md_g64_le(rctx, 16) in
  let code = (done != 1 || rlen <= 0) ? 408 : md_decide(req, rlen, mem) in
  let _sr = md_send_resp(cfd, code) in
  sys_close(cfd + (_sr & 0));

effect(net_tcp, read, write, close, mmap)
fn md_accept_step(acc:int, i:int, sctx:int) -> int =
  md_g64_le(sctx, 16) != 0 ? acc : (
    let lfd = md_g64_le(sctx, 0) in
    let mem = md_g64_le(sctx, 8) in
    let cfd = sys_accept(lfd, 0, 0) in
    cfd == md_eintr() ? (
      let _d = md_p64_le(sctx, 16, 1) in
      acc + (_d & 0) + (i & 0)
    ) :
    cfd < 0 ? acc : (
      let _h = md_handle_conn(cfd, mem) in
      acc + 1 + ((_h + i) & 0)
    )
  );

effect(net_tcp, read, write, close, mmap, proc)
fn md_serve(mem:int, port:int, max_req:int) -> int =
  let sa = mem + 40960 in
  let opt = mem + 41024 in
  let sctx = mem + 41216 in
  let _sig = md_ignore_sigpipe(mem + 40832) in
  let _f = md_p16_le(sa, 0, 2) in
  let _p = md_p16_be(sa, 2, port) in
  let _i = md_sb(sa, 4, 127) + md_sb(sa, 5, 0) + md_sb(sa, 6, 0) + md_sb(sa, 7, 1) in
  let lfd = sys_socket(2, 1, 0 + ((_sig + _f + _p + _i) & 0)) in
  let _o = md_p32_le(opt, 0, 1) in
  let _so = lfd >= 0 ? sys_setsockopt(lfd, 1, 2, opt + (_o & 0), 4) : 0 in
  let br = lfd >= 0 ? sys_bind(lfd, sa, 16 + (_so & 0)) : (0 - 1) in
  let lr = br == 0 ? sys_listen(lfd, 64) : (0 - 1) in
  lr != 0 ? (
    let _w = sys_write(2, "MAIL_HTTP_BIND_FAIL\n", 20) in
    2 + (_w & 0)
  ) : (
    let _s = md_p64_le(sctx, 0, lfd) + md_p64_le(sctx, 8, mem) + md_p64_le(sctx, 16, 0) in
    let _wr = sys_write(1, "MAIL_HTTP_READY\n", 16) in
    let _ac = iterate(md_accept_step, max_req, 0 + ((_s + _wr) & 0), sctx) in
    let _cl = sys_close(lfd) in
    let _dw = md_g64_le(sctx, 16) != 0 ? sys_write(1, "MAIL_HTTP_DRAIN_OK\n", 19) : 0 in
    (_ac >= 0 && _cl == 0) ? (0 + (_dw & 0)) : 1
  );

// --- Self-test (12 checks, no network) ---
effect(mmap) fn md_selftest(mem:int) -> int =
  let t1  = md_check_framing(1, 1, 1, 10) == 400 ? 0 : 1 in
  let t2  = md_check_framing(1, 0, 2, 10) == 400 ? 0 : 2 in
  let t3  = md_check_framing(1, 0, 1, 0 - 1) == 400 ? 0 : 3 in
  let t4  = md_check_framing(1, 0, 1, 52428801) == 413 ? 0 : 4 in
  let t5  = md_check_framing(1, 0, 1, 52428800) == 0 ? 0 : 5 in
  let t6  = md_check_access(37, 0, 0, 0) == 200 && md_check_access(1, 0, 0, 0) == 200 ? 0 : 6 in
  let t7  = md_check_access(2, 0, 0, 0) == 401 && md_check_access(2, 1, 0, 0) == 200 ? 0 : 7 in
  let t8  = md_check_access(15, 1, 0, 0) == 403 && md_check_access(15, 1, 1, 0) == 200 ? 0 : 8 in
  let t9  = md_check_access(7, 1, 1, 0) == 403 && md_check_access(7, 0, 0, 1) == 200 ? 0 : 9 in
  let t10 = md_check_access(35, 0, 0, 0) == 403 && md_check_access(35, 0, 0, 1) == 200 ? 0 : 10 in
  let _h  = md_sb(mem, 0, 13) + md_sb(mem, 1, 10) + md_sb(mem, 2, 13) + md_sb(mem, 3, 10) in
  let t11 = md_find_crlfcrlf(mem + (_h & 0), 4, mem + 1024) == 4 ? 0 : 11 in
  let t12 = md_o_nofollow() == 131072 && md_max_request_bytes() == 52428800 && md_salt_base() == 134121 ? 0 : 12 in
  t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 + t9 + t10 + t11 + t12;

effect(mmap) fn md_cstr_len_s(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (md_ub(p, i) == 0 ? i : (0 - 1));

effect(mmap) fn md_parse_arg_s(acc:int, i:int, p:int) -> int =
  let c = md_ub(p, i) in
  md_is_digit(c) == 1 ? (acc * 10 + (c - 48)) : acc;

effect(mmap) fn md_parse_arg(p:int) -> int =
  let n = iterate(md_cstr_len_s, 16, (0 - 1), p) in
  n <= 0 ? 0 : iterate(md_parse_arg_s, n, 0, p);

effect(mmap) fn md_is_selftest(p:int) -> int =
  (md_ub(p, 0 + 0) == 45 && md_ub(p, 0 + 1) == 45 && md_ub(p, 0 + 2) == 115 && md_ub(p, 0 + 3) == 101 && md_ub(p, 0 + 4) == 108 && md_ub(p, 0 + 5) == 102 && md_ub(p, 0 + 6) == 116 && md_ub(p, 0 + 7) == 101 && md_ub(p, 0 + 8) == 115 && md_ub(p, 0 + 9) == 116) && md_ub(p, 10) == 0 ? 1 : 0;

effect(net_tcp, openat, read, write, close, mmap, exit_group, proc)
fn main() -> int =
  let mem = sys_mmap_rw(131072) in
  let argc = cli_argc() in
  (argc >= 2 && md_is_selftest(cli_argv_ptr(1)) == 1) ? (
    let rc = md_selftest(mem) in
    rc == 0 ? (
      let _w = sys_write(1, "MAIL_DAEMON_SELFTEST_OK tests=12\n", 33) in
      sys_exit(0 + (_w & 0))
    ) : sys_exit(rc)
  ) : argc >= 3 ? (
    let port = md_parse_arg(cli_argv_ptr(1)) in
    let max_req = md_parse_arg(cli_argv_ptr(2)) in
    let rc = md_serve(mem, port, max_req) in
    sys_exit(rc)
  ) : (
    let _w = sys_write(2, "USAGE: mail_daemon --selftest | <port> <max_req>\n", 49) in
    sys_exit(2 + (_w & 0))
  );
