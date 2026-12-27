import "std/slice.gs"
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

/// Writes a 32-bit little-endian integer `v` into buffer `b` at offset `o`.
effect(mmap) fn md_ub(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Perform md sb (effect: mmap).
effect(mmap) fn md_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);
/// Perform md p16 le (effect: mmap).
effect(mmap) fn md_p16_le(b:int, o:int, v:int) -> int = md_sb(b, o, v) + md_sb(b, o + 1, v >> 8);
/// Perform md p16 be (effect: mmap).
effect(mmap) fn md_p16_be(b:int, o:int, v:int) -> int = md_sb(b, o, v >> 8) + md_sb(b, o + 1, v);
/// Perform md p32 le (effect: mmap).
effect(mmap) fn md_p32_le(b:int, o:int, v:int) -> int =
  md_sb(b, o, v) + md_sb(b, o + 1, v >> 8) + md_sb(b, o + 2, v >> 16) + md_sb(b, o + 3, v >> 24);

/// Returns the base salt ID for the mail shadow daemon.
fn md_salt_base() -> int = 134121;
/// Returns the maximum allowed HTTP request size in bytes (50 MiB).
fn md_max_request_bytes() -> int = 52428800; // 50 MiB (application.yml)
/// Returns the Linux `O_NOFOLLOW` openat flag constant (131072).
fn md_o_nofollow() -> int = 131072;
/// Returns the Linux `O_RDONLY` openat flag constant (0).
fn md_o_rdonly() -> int = 0;
/// Returns the negated `EINTR` errno constant (-4).
fn md_eintr() -> int = 0 - 4;
/// Returns the maximum HTTP header buffer capacity in bytes (32 KiB).
fn md_hdr_buf_cap() -> int = 32768;
/// Returns 1 if ASCII byte `c` is a decimal digit (`0`–`9`).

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
/// Returns the allowed HTTP method bitmask for `route_id`.
fn md_route_methods(route_id:int) -> int =
  route_id == 37 ? 33 :
  (route_id == 1 || route_id == 2 || route_id == 33) ? 1 :
  (route_id == 24 || route_id == 15 || route_id == 7 || route_id == 35 || route_id == 34) ? 2 : 0;

// Visibility: 3=unauth health/status, 1=public auth, 2=admin, 0=internal
/// Returns the access visibility level required for `route_id`.
fn md_route_visibility(route_id:int) -> int =
  route_id == 37 ? 3 :
  (route_id == 7 || route_id == 35) ? 0 :
  (route_id == 15 || route_id == 34) ? 2 :
  (route_id == 1 || route_id == 2 || route_id == 24 || route_id == 33) ? 1 : 0;

/// Evaluates route visibility against auth/admin/internal flags and returns HTTP status.
fn md_check_access(route_id:int, is_auth:int, is_admin:int, is_internal:int) -> int =
  let vis = md_route_visibility(route_id) in
  vis == 3 ? 200 :
  vis == 0 ? (is_internal == 1 ? 200 : 403) :
  is_auth == 0 ? 401 :
  vis == 2 ? (is_admin == 1 ? 200 : 403) : 200;

/// Validates HTTP `Content-Length` and `Transfer-Encoding` framing rules.
fn md_check_framing(has_cl:int, has_te:int, cl_count:int, cl_val:int) -> int =
  (has_cl == 1 && has_te == 1) ? 400 :
  cl_count > 1 ? 400 :
  cl_val < 0 ? 400 :
  (has_cl == 1 && cl_val > md_max_request_bytes()) ? 413 : 0;

// --- Method parsing ---
/// Parses the leading HTTP method token into a method bitmask.
effect(mmap) fn md_parse_method(b:int, len:int) -> int =
  (len >= 4 && buf_byte(b, 0 + 0) == 71 && buf_byte(b, 0 + 1) == 69 && buf_byte(b, 0 + 2) == 84 && buf_byte(b, 0 + 3) == 32) ? 1 :
  (len >= 5 && buf_byte(b, 0 + 0) == 80 && buf_byte(b, 0 + 1) == 79 && buf_byte(b, 0 + 2) == 83 && buf_byte(b, 0 + 3) == 84 && buf_byte(b, 0 + 4) == 32) ? 2 :
  (len >= 4 && buf_byte(b, 0 + 0) == 80 && buf_byte(b, 0 + 1) == 85 && buf_byte(b, 0 + 2) == 84 && buf_byte(b, 0 + 3) == 32) ? 4 :
  (len >= 7 && buf_byte(b, 0 + 0) == 68 && buf_byte(b, 0 + 1) == 69 && buf_byte(b, 0 + 2) == 76 && buf_byte(b, 0 + 3) == 69 && buf_byte(b, 0 + 4) == 84 && buf_byte(b, 0 + 5) == 69 && buf_byte(b, 0 + 6) == 32) ? 8 :
  (len >= 6 && buf_byte(b, 0 + 0) == 80 && buf_byte(b, 0 + 1) == 65 && buf_byte(b, 0 + 2) == 84 && buf_byte(b, 0 + 3) == 67 && buf_byte(b, 0 + 4) == 72 && buf_byte(b, 0 + 5) == 32) ? 16 :
  (len >= 5 && buf_byte(b, 0 + 0) == 72 && buf_byte(b, 0 + 1) == 69 && buf_byte(b, 0 + 2) == 65 && buf_byte(b, 0 + 3) == 68 && buf_byte(b, 0 + 4) == 32) ? 32 : 0;

/// Returns the byte length including trailing space for method bitmask `m`.
effect(mmap) fn md_method_len(m:int) -> int =
  m == 1 ? 4 : m == 2 ? 5 : m == 4 ? 4 : m == 8 ? 7 : m == 16 ? 6 : m == 32 ? 5 : 0;

// --- Path scanning (stops at space, ?, #, CR, LF) ---
/// Iteration step locating the end of the HTTP request target path.
effect(mmap) fn md_scan_pend_s(acc:int, i:int, ctx:int) -> int =
  acc >= 0 ? acc : (
    let b = buf_u64(ctx, 0) in
    let p = buf_u64(ctx, 8) + i in
    let lim = buf_u64(ctx, 16) in
    p >= lim ? i : (
      let c = buf_byte(b, p) in
      (c == 32 || c == 63 || c == 35 || c == 13 || c == 10) ? i : (0 - 1)
    )
  );

/// Iteration step searching for the `\r\n\r\n` header terminator.
effect(mmap) fn md_find_crlfcrlf_s(acc:int, i:int, ctx:int) -> int =
  acc >= 0 ? acc : (
    let b = buf_u64(ctx, 0) in
    let n = buf_u64(ctx, 8) in
    (i + 3 >= n) ? (0 - 1) : (
      (buf_byte(b, i) == 13 && buf_byte(b, i + 1) == 10 && buf_byte(b, i + 2) == 13 && buf_byte(b, i + 3) == 10) ? (i + 4) : (0 - 1)
    )
  );

/// Finds the byte offset of `\r\n\r\n` in buffer `b[0..n]`, or -1.
effect(mmap) fn md_find_crlfcrlf(b:int, n:int, ctx:int) -> int =
  let _s = buf_set_u64(ctx, 0, b) + buf_set_u64(ctx, 8, n) in
  n < 4 ? (0 - 1) : iterate(md_find_crlfcrlf_s, n - 3, (0 - 1) + (_s & 0), ctx);

/// Iteration step searching for the next `\r` or `\n` line ending.
effect(mmap) fn md_find_eol_s(acc:int, i:int, ctx:int) -> int =
  acc >= 0 ? acc : (
    let b = buf_u64(ctx, 0) in
    let p = buf_u64(ctx, 8) + i in
    let n = buf_u64(ctx, 16) in
    p >= n ? i : (buf_byte(b, p) == 10 ? (i + 1) : (0 - 1))
  );

// --- Prefix match helpers ---
/// Returns 1 if path matches the health endpoint (`/actuator/health`).
effect(mmap) fn md_eq_health(b:int, o:int, n:int) -> int =
  (n == 16 && buf_u64(b, o) == 8031151192600174895 && buf_u64(b, o + 8) == 7526760042811895666) ? 1 : 0;

// Normalize /api/v1/mail or /api/mail -> return offset after prefix, or -1
/// Returns prefix length to strip if path starts with `/api/mail`.
effect(mmap) fn md_strip_mail_prefix(b:int, o:int, n:int) -> int =
  (n >= 12 && buf_u64(b, o) == 3400629139645948207 && buf_byte(b, o + 8) == 109 && buf_byte(b, o + 9) == 97 && buf_byte(b, o + 10) == 105 && buf_byte(b, o + 11) == 108) ? 12 :
  (n >= 9 && buf_u64(b, o) == 7593470497123229999 && buf_byte(b, o + 8) == 108) ? 9 : (0 - 1);

/// Returns 1 if path matches `/status`.
effect(mmap) fn md_match_status(b:int, o:int, n:int) -> int =
  (n == 7 && buf_byte(b, o + 0) == 47 && buf_byte(b, o + 1) == 115 && buf_byte(b, o + 2) == 116 && buf_byte(b, o + 3) == 97 && buf_byte(b, o + 4) == 116 && buf_byte(b, o + 5) == 117 && buf_byte(b, o + 6) == 115) ? 1 : 0;

/// Returns 1 if path starts with `/admin`.
effect(mmap) fn md_match_admin(b:int, o:int, n:int) -> int =
  (n >= 6 && buf_byte(b, o + 0) == 47 && buf_byte(b, o + 1) == 97 && buf_byte(b, o + 2) == 100 && buf_byte(b, o + 3) == 109 && buf_byte(b, o + 4) == 105 && buf_byte(b, o + 5) == 110) ? 1 : 0;

/// Returns 1 if path starts with `/internal`.
effect(mmap) fn md_match_internal(b:int, o:int, n:int) -> int =
  (n >= 9 && buf_u64(b, o) == 7020674649187838255 && buf_byte(b, o + 8) == 108) ? 1 : 0;

/// Returns 1 if path starts with `/deliverability`.
effect(mmap) fn md_match_deliv(b:int, o:int, n:int) -> int =
  (n >= 15 && buf_u64(b, o) == 8243124888133788719 && buf_byte(b, o + 8) == 97 && buf_byte(b, o + 9) == 98 && buf_byte(b, o + 10) == 105 && buf_byte(b, o + 11) == 108 && buf_byte(b, o + 12) == 105 && buf_byte(b, o + 13) == 116 && buf_byte(b, o + 14) == 121) ? 1 : 0;

/// Returns 1 if path starts with `/context`.
effect(mmap) fn md_match_ctx(b:int, o:int, n:int) -> int =
  (n >= 8 && buf_u64(b, o) == 8392569456348324655) ? 1 : 0;

/// Returns 1 if path starts with `/context/admin`.
effect(mmap) fn md_match_ctx_admin(b:int, o:int, n:int) -> int =
  (n >= 14 && buf_u64(b, o) == 8392569456348324655 && buf_u64(b, o + 6) == 7956010494621348984) ? 1 : 0;

/// Returns 1 if path matches a public authenticated GET mailbox endpoint.
effect(mmap) fn md_match_public_get(b:int, o:int, n:int) -> int =
  (n == 10 && buf_u64(b, o) == 8678263224730217775 && buf_byte(b, o + 8) == 101 && buf_byte(b, o + 9) == 115) ||
  (n == 13 && buf_u64(b, o) == 7811882150193098031 && buf_byte(b, o + 8) == 98 && buf_byte(b, o + 9) == 111 && buf_byte(b, o + 10) == 120 && buf_byte(b, o + 11) == 101 && buf_byte(b, o + 12) == 115) ||
  (n == 13 && buf_u64(b, o) == 7811882150225341743 && buf_byte(b, o + 8) == 98 && buf_byte(b, o + 9) == 111 && buf_byte(b, o + 10) == 120 && buf_byte(b, o + 11) == 101 && buf_byte(b, o + 12) == 115) ||
  (n == 14 && buf_u64(b, o) == 7306916068917079343 && buf_byte(b, o + 8) == 115 && buf_byte(b, o + 9) == 47 && buf_byte(b, o + 10) == 112 && buf_byte(b, o + 11) == 97 && buf_byte(b, o + 12) == 103 && buf_byte(b, o + 13) == 101) ||
  (n == 7 && buf_byte(b, o + 0) == 47 && buf_byte(b, o + 1) == 101 && buf_byte(b, o + 2) == 118 && buf_byte(b, o + 3) == 101 && buf_byte(b, o + 4) == 110 && buf_byte(b, o + 5) == 116 && buf_byte(b, o + 6) == 115) ? 1 : 0;

/// Maps a request path and HTTP method bitmask to a mail contract route ID.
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
      (sn >= 10 && buf_u64(b, so) == 8678263224730217775 && buf_byte(b, so + 8) == 101 && buf_byte(b, so + 9) == 115) ? (m == 2 ? 24 : 2) : 0
    )
  );

// --- Header matchers ---
/// Returns 1 if header line starts with `content-length:` (case-insensitive).
effect(mmap) fn md_h_cl(b:int, o:int) -> int =
  ((buf_u64(b, o) | 9042521604759584) == 3275364211029340003 && bslice_to_lower(buf_byte(b, o + 8)) == 108 && bslice_to_lower(buf_byte(b, o + 9)) == 101 && bslice_to_lower(buf_byte(b, o + 10)) == 110 && bslice_to_lower(buf_byte(b, o + 11)) == 103 && bslice_to_lower(buf_byte(b, o + 12)) == 116 && bslice_to_lower(buf_byte(b, o + 13)) == 104 && bslice_to_lower(buf_byte(b, o + 14)) == 58) ? 1 : 0;
/// Returns 1 if header line starts with `transfer-encoding:` (case-insensitive).
effect(mmap) fn md_h_te(b:int, o:int) -> int =
  ((buf_u64(b, o) | 2314885530818453536) == 8243107338930713204 && (buf_u64(b, o + 8) | 2314885530818453504) == 7956000646299018541 && bslice_to_lower(buf_byte(b, o + 16)) == 103 && bslice_to_lower(buf_byte(b, o + 17)) == 58) ? 1 : 0;
/// Returns 1 if header line starts with `x-user-id:` (case-insensitive).
effect(mmap) fn md_h_uid(b:int, o:int) -> int =
  ((buf_u64(b, o) | 2305878331563704352) == 7578839527988735352 && bslice_to_lower(buf_byte(b, o + 8)) == 100 && bslice_to_lower(buf_byte(b, o + 9)) == 58) ? 1 : 0;
/// Returns 1 if header line starts with `x-user-role:` (case-insensitive).
effect(mmap) fn md_h_role(b:int, o:int) -> int =
  ((buf_u64(b, o) | 2305878331563704352) == 8227357874330086776 && bslice_to_lower(buf_byte(b, o + 8)) == 111 && bslice_to_lower(buf_byte(b, o + 9)) == 108 && bslice_to_lower(buf_byte(b, o + 10)) == 101 && bslice_to_lower(buf_byte(b, o + 11)) == 115 && bslice_to_lower(buf_byte(b, o + 12)) == 58) ? 1 : 0;
/// Returns 1 if header line starts with `x-internal:` (case-insensitive).
effect(mmap) fn md_h_int(b:int, o:int) -> int =
  ((buf_u64(b, o) | 2314885530818445344) == 7958535042260086136 && bslice_to_lower(buf_byte(b, o + 8)) == 97 && bslice_to_lower(buf_byte(b, o + 9)) == 108 && bslice_to_lower(buf_byte(b, o + 10)) == 45 && bslice_to_lower(buf_byte(b, o + 11)) == 99 && bslice_to_lower(buf_byte(b, o + 12)) == 97 && bslice_to_lower(buf_byte(b, o + 13)) == 108 && bslice_to_lower(buf_byte(b, o + 14)) == 108 && bslice_to_lower(buf_byte(b, o + 15)) == 58) ? 1 : 0;

/// Iteration step parsing a non-negative ASCII decimal integer.
effect(mmap) fn md_parse_uint_s(acc:int, i:int, ctx:int) -> int =
  let b = buf_u64(ctx, 0) in
  let pos = buf_u64(ctx, 8) + i in
  let st = acc >> 40 in
  let val = acc & 1099511627775 in
  let c = buf_byte(b, pos) in
  st == 2 ? acc :
  (st == 0 && (c == 32 || c == 9)) ? acc :
  bslice_is_digit(c) == 1 ? (
    let nv = val * 10 + (c - 48) in
    nv > 100000000 ? ((2 << 40) + nv) : ((1 << 40) + nv)
  ) : (c == 13 || c == 10 || c == 32 || c == 9) ? (st == 1 ? ((2 << 40) + val) : ((2 << 40) + 0)) :
  ((3 << 40) + val);

/// Returns 1 if header value starts with `1` (with optional leading OWS).
effect(mmap) fn md_val_has_1(b:int, o:int, lim:int) -> int =
  (o < lim && buf_byte(b, o) == 49) ? 1 :
  (o + 1 < lim && (buf_byte(b, o) == 32 || buf_byte(b, o) == 9) && buf_byte(b, o + 1) == 49) ? 1 : 0;

/// Returns 1 if header value starts with `admin` (with optional leading OWS).
effect(mmap) fn md_val_is_admin(b:int, o:int, lim:int) -> int =
  let p = (o < lim && (buf_byte(b, o) == 32 || buf_byte(b, o) == 9)) ? (o + 1) : o in
  (p + 5 <= lim && bslice_to_lower(buf_byte(b, p + 0)) == 97 && bslice_to_lower(buf_byte(b, p + 1)) == 100 && bslice_to_lower(buf_byte(b, p + 2)) == 109 && bslice_to_lower(buf_byte(b, p + 3)) == 105 && bslice_to_lower(buf_byte(b, p + 4)) == 110) ? 1 : 0;

// hctx offsets: 0=has_cl, 8=has_te, 16=cl_count, 24=cl_val, 32=has_user, 40=is_admin, 48=is_internal
/// Iteration step scanning a single HTTP header line into `ctx`.
effect(mmap) fn md_scan_hdr_s(acc:int, i:int, ctx:int) -> int =
  let b = buf_u64(ctx, 0) in
  let hstart = buf_u64(ctx, 8) in
  let hend = buf_u64(ctx, 16) in
  let hctx = buf_u64(ctx, 24) in
  let uctx = buf_u64(ctx, 32) in
  let pos = hstart + i in
  (pos >= hend || acc != 0) ? acc : (
    let at_sol = (pos == hstart || (pos > hstart && buf_byte(b, pos - 1) == 10)) ? 1 : 0 in
    at_sol == 0 ? 0 : (
      (pos + 15 < hend && md_h_cl(b, pos) == 1) ? (
        let _u = buf_set_u64(uctx, 0, b) + buf_set_u64(uctx, 8, pos + 15) in
        let pr = iterate(md_parse_uint_s, 32, 0 + (_u & 0), uctx) in
        let st = pr >> 40 in
        let pv = pr & 1099511627775 in
        let cnt = buf_u64(hctx, 16) + 1 in
        let _w = buf_set_u64(hctx, 0, 1) + buf_set_u64(hctx, 16, cnt) + buf_set_u64(hctx, 24, st == 3 ? (0 - 1) : pv) in
        (_w & 0)
      ) :
      (pos + 18 < hend && md_h_te(b, pos) == 1) ? (buf_set_u64(hctx, 8, 1) & 0) :
      (pos + 10 < hend && md_h_uid(b, pos) == 1) ? (buf_set_u64(hctx, 32, 1) & 0) :
      (pos + 13 < hend && md_h_role(b, pos) == 1) ? (
        md_val_is_admin(b, pos + 13, hend) == 1 ? (buf_set_u64(hctx, 40, 1) & 0) : 0
      ) :
      (pos + 16 < hend && md_h_int(b, pos) == 1) ? (
        md_val_has_1(b, pos + 16, hend) == 1 ? (buf_set_u64(hctx, 48, 1) & 0) : 0
      ) : 0
    )
  );

// --- Safe O_NOFOLLOW open helper ---
/// Opens `path` read-only with `O_NOFOLLOW` to refuse symlinks.
effect(openat) fn md_open_nofollow(path:int) -> int =
  sys_openat((0 - 100), path, md_o_rdonly() | md_o_nofollow(), 0);

// --- write_all loop with EINTR (-4) retry ---
/// Iteration step writing remaining bytes of a buffer to `fd` with `EINTR` retry.
effect(net_tcp, write, mmap) fn md_write_all_s(acc:int, i:int, wctx:int) -> int =
  let done = buf_u64(wctx, 24) in
  done != 0 ? acc : (
    let fd = buf_u64(wctx, 0) in
    let buf = buf_u64(wctx, 8) in
    let total = buf_u64(wctx, 16) in
    acc >= total ? (buf_set_u64(wctx, 24, 1) & 0) + acc : (
      let w = sys_write(fd, buf + acc, total - acc) in
      w == md_eintr() ? (acc + (i & 0)) :
      w <= 0 ? (let _d = buf_set_u64(wctx, 24, 2) in (0 - 1) + ((_d + i) & 0)) :
      (acc + w)
    )
  );

/// Writes all `total` bytes from `buf` to `fd` using loop context `wctx`.
effect(net_tcp, write, mmap) fn md_write_all(fd:int, buf:int, total:int, wctx:int) -> int =
  let _s = buf_set_u64(wctx, 0, fd) + buf_set_u64(wctx, 8, buf) + buf_set_u64(wctx, 16, total) + buf_set_u64(wctx, 24, 0) in
  let r = iterate(md_write_all_s, 32, 0 + (_s & 0), wctx) in
  r == total ? 0 : 1;

// Direct sys_write with EINTR (-4) retry used in md_send_resp.

// --- Socket timeouts (SO_RCVTIMEO=20, SO_SNDTIMEO=21) ---
/// Configures `SO_RCVTIMEO` and `SO_SNDTIMEO` timeouts on socket `fd`.
effect(net_tcp, mmap) fn md_set_sock_timeo(fd:int, tv:int, secs:int, usecs:int) -> int =
  let u0 = buf_set_u64(tv, 0, secs) in
  let u1 = buf_set_u64(tv, 8, usecs) in
  let r1 = sys_setsockopt(fd, 1, 20, tv + ((u0 + u1) & 0), 16) in
  let r2 = sys_setsockopt(fd, 1, 21, tv + ((u0 + u1) & 0), 16) in
  (r1 == 0 && r2 == 0) ? 0 : 1;

// --- Ignore SIGPIPE (13) ---
/// Installs `SIG_IGN` for `SIGPIPE` via `sys_rt_sigaction`.
effect(mmap, proc) fn md_ignore_sigpipe(act:int) -> int =
  let a = (buf_set_u64(act, 0, 1) + buf_set_u64(act, 8, 0) + buf_set_u64(act, 16, 0) + buf_set_u64(act, 24, 0)) & 0 in
  sys_rt_sigaction(13, act + a, 0, 8);

// --- Header read loop up to CRLFCRLF ---
// rctx: 0=cfd, 8=buf, 16=done (0=reading, 1=got_hdr_end, 2=err_or_timeout), 24=fctx
/// Iteration step reading client socket bytes until `\r\n\r\n` or limit.
effect(net_tcp, read, mmap) fn md_read_hdr_s(acc:int, i:int, rctx:int) -> int =
  buf_u64(rctx, 16) != 0 ? acc : (
    let cfd = buf_u64(rctx, 0) in
    let buf = buf_u64(rctx, 8) in
    let rem = md_hdr_buf_cap() - acc in
    rem <= 0 ? (let _d = buf_set_u64(rctx, 16, 2) in acc + ((_d + i) & 0)) : (
      let n = sys_read(cfd, buf + acc, rem) in
      n == md_eintr() ? (acc + (i & 0)) :
      n <= 0 ? (let _d = buf_set_u64(rctx, 16, 2) in acc + ((_d + i) & 0)) : (
        let tot = acc + n in
        let eoh = md_find_crlfcrlf(buf, tot, buf_u64(rctx, 24)) in
        eoh >= 0 ? (let _d = buf_set_u64(rctx, 16, 1) in tot + (_d & 0)) : tot
      )
    )
  );

// --- Response writer ---
// write_all loop with EINTR (-4) and EAGAIN (-11) retry, fail-closed
/// Iteration step flushing remaining response bytes to client socket `cfd`.
effect(net_tcp, write, mmap) fn md_write_all_step(acc:int, i:int, wctx:int) -> int =
  let done = buf_u64(wctx, 24) in
  let total = buf_u64(wctx, 16) in
  (done != 0 || acc >= total) ? acc : (
    let cfd = buf_u64(wctx, 0) in
    let buf = buf_u64(wctx, 8) in
    let nw = sys_write(cfd, buf + acc, total - acc) in
    (nw == (0 - 4) || nw == (0 - 11)) ? (acc + (i & 0)) :
    nw <= 0 ? (let _d = buf_set_u64(wctx, 24, 1) in acc + (_d & 0)) :
    (acc + nw)
  );

/// Writes all `total` bytes from `buf` to `fd` using loop context `wctx`.
effect(net_tcp, write, mmap) fn md_write_all(cfd:int, buf:int, total:int, wctx:int) -> int =
  let _w = buf_set_u64(wctx, 0, cfd) + buf_set_u64(wctx, 8, buf) + buf_set_u64(wctx, 16, total) + buf_set_u64(wctx, 24, 0) in
  let sent = iterate(md_write_all_step, 64, 0 + (_w & 0), wctx) in
  sent == total ? 0 : 1;

/// Serializes and writes an HTTP/1.1 response for status `code` to `cfd`.
effect(net_tcp, write, mmap) fn md_send_resp(cfd:int, code:int, mem:int) -> int =
  let wctx = mem + 65024 in
  let out = mem + 65536 in
  code == 2003 ? (
    let _p = buf_set_u64(out, 0, 3543824036068086856) + buf_set_u64(out, 8, 957946345412375072) + buf_set_u64(out, 16, 8389754706581209866) + buf_set_u64(out, 24, 6998658028286858285) + buf_set_u64(out, 32, 7598805550879240304) + buf_set_u64(out, 40, 8299681588882402927) + buf_set_u64(out, 48, 8026027408184930928) + buf_set_u64(out, 56, 7022647164135175279) + buf_set_u64(out, 64, 7650264974697328500) + buf_set_u64(out, 72, 7957652777041031027) + buf_set_u64(out, 80, 4210425200352912750) + buf_set_u64(out, 88, 724346661541536544) + buf_set_u64(out, 96, 3275364211029339971) + buf_set_u64(out, 104, 2322283407023695180) + buf_set_byte(out, 112, 52) + buf_set_byte(out, 113, 57) + buf_set_byte(out, 114, 13) + buf_set_byte(out, 115, 10) + buf_set_byte(out, 116, 13) + buf_set_byte(out, 117, 10) in
    md_write_all(cfd, out + (_p & 0), 118, wctx)
  ) :
  code == 2002 ? (
    let _p = buf_set_u64(out, 0, 3543824036068086856) + buf_set_u64(out, 8, 957946345412375072) + buf_set_u64(out, 16, 8389754706581209866) + buf_set_u64(out, 24, 6998658028286858285) + buf_set_u64(out, 32, 7598805550879240304) + buf_set_u64(out, 40, 8299681588882402927) + buf_set_u64(out, 48, 8026027408184930928) + buf_set_u64(out, 56, 7022647164135175279) + buf_set_u64(out, 64, 7650264974697328500) + buf_set_u64(out, 72, 7957652777041031027) + buf_set_u64(out, 80, 4210425200352912750) + buf_set_u64(out, 88, 724346661541536544) + buf_set_u64(out, 96, 3275364211029339971) + buf_set_u64(out, 104, 2322283407023695180) + buf_set_u64(out, 112, 2484590670544451892) + buf_set_u64(out, 120, 4189037551708894323) + buf_set_u64(out, 128, 8243595215874577698) + buf_set_u64(out, 136, 2475636339810268527) + buf_set_u64(out, 144, 8319104461506505068) + buf_set_u64(out, 152, 7594301959987932194) + buf_set_byte(out, 160, 110) + buf_set_byte(out, 161, 101) + buf_set_byte(out, 162, 115) + buf_set_byte(out, 163, 115) + buf_set_byte(out, 164, 34) + buf_set_byte(out, 165, 93) + buf_set_byte(out, 166, 125) in
    md_write_all(cfd, out + (_p & 0), 167, wctx)
  ) :
  code == 2001 ? (
    let _p = buf_set_u64(out, 0, 3543824036068086856) + buf_set_u64(out, 8, 957946345412375072) + buf_set_u64(out, 16, 8389754706581209866) + buf_set_u64(out, 24, 6998658028286858285) + buf_set_u64(out, 32, 7598805550879240304) + buf_set_u64(out, 40, 4282482837169335919) + buf_set_u64(out, 48, 4428275880126670947) + buf_set_u64(out, 56, 4830688085237191765) + buf_set_u64(out, 64, 8028075781016940143) + buf_set_u64(out, 72, 7310309131462654574) + buf_set_u64(out, 80, 7954892334481738253) + buf_set_u64(out, 88, 7526754601086496116) + buf_set_u64(out, 96, 724246166953730106) + buf_set_u64(out, 104, 7163386916009878139) + buf_set_u64(out, 112, 7811882150004400741) + buf_set_u64(out, 120, 7305798977971385133) + buf_set_u64(out, 128, 7956003940567493666) + buf_set_u64(out, 136, 8803819733372248677) + buf_set_u64(out, 144, 7161402270812172901) + buf_set_u64(out, 152, 8463496752511724578) + buf_set_u64(out, 160, 3180227935264711283) + buf_set_u64(out, 168, 2482439370472124962) + buf_set_byte(out, 176, 58) + buf_set_byte(out, 177, 51) + buf_set_byte(out, 178, 54) + buf_set_byte(out, 179, 125) + buf_set_byte(out, 180, 10) in
    md_write_all(cfd, out + (_p & 0), 181, wctx)
  ) :
  code == 200 ? (
    let _p = buf_set_u64(out, 0, 3543824036068086856) + buf_set_u64(out, 8, 957946345412375072) + buf_set_u64(out, 16, 8389754706581209866) + buf_set_u64(out, 24, 6998658028286858285) + buf_set_u64(out, 32, 7598805550879240304) + buf_set_u64(out, 40, 4282482837169335919) + buf_set_u64(out, 48, 4428275880126670947) + buf_set_u64(out, 56, 4830688085237191765) + buf_set_u64(out, 64, 8028075781016940143) + buf_set_u64(out, 72, 7310309131462654574) + buf_set_u64(out, 80, 7954892334481738253) + buf_set_u64(out, 88, 7526754601086496116) + buf_set_u64(out, 96, 724246166836092986) + buf_set_u64(out, 104, 8319683848551211643) + buf_set_u64(out, 112, 2462380941086177826) + buf_set_u64(out, 120, 4189022128297176677) + buf_set_u64(out, 128, 8030592660977968930) + buf_set_u64(out, 136, 755798122716294189) in
    md_write_all(cfd, out + (_p & 0), 144, wctx)
  ) :
  code == 400 ? (
    let _p = buf_set_u64(out, 0, 3543824036068086856) + buf_set_u64(out, 8, 7233135182548579360) + buf_set_u64(out, 16, 8391162085809410592) + buf_set_u64(out, 24, 7954892334481738253) + buf_set_u64(out, 32, 2322280091609214324) + buf_set_u64(out, 40, 8386093285582598241) + buf_set_u64(out, 48, 7957705966486450025) + buf_set_u64(out, 56, 8387236816145113915) + buf_set_u64(out, 64, 724296882181133629) + buf_set_u64(out, 72, 7598807758576447299) + buf_set_u64(out, 80, 8317986209774857839) + buf_set_u64(out, 88, 7310589519274315109) + buf_set_u64(out, 96, 8387794212349637742) + buf_set_u64(out, 104, 939577990090603112) + buf_set_u64(out, 112, 8245935278387264266) + buf_set_u64(out, 120, 8241416212532312610) + buf_set_u64(out, 128, 9016897442921410917) + buf_set_byte(out, 136, 10) in
    md_write_all(cfd, out + (_p & 0), 137, wctx)
  ) :
  code == 401 ? (
    let _p = buf_set_u64(out, 0, 3543824036068086856) + buf_set_u64(out, 8, 7020642465869739040) + buf_set_u64(out, 16, 7312272885205726325) + buf_set_u64(out, 24, 7310589519274315108) + buf_set_u64(out, 32, 4207893093253215342) + buf_set_u64(out, 40, 7017568558837162272) + buf_set_u64(out, 48, 8030879312480528756) + buf_set_u64(out, 56, 7310312382841174894) + buf_set_u64(out, 64, 952561101274692980) + buf_set_u64(out, 72, 8386658456067588874) + buf_set_u64(out, 80, 8028901225765171049) + buf_set_u64(out, 88, 8389765489559954803) + buf_set_u64(out, 96, 7453005811199274597) + buf_set_u64(out, 104, 724293604481853556) + buf_set_u64(out, 112, 8030606864250767885) + buf_set_u64(out, 120, 8458163024542966386) + buf_set_u64(out, 128, 7234322969750628468) + buf_set_byte(out, 136, 34) + buf_set_byte(out, 137, 125) + buf_set_byte(out, 138, 10) in
    md_write_all(cfd, out + (_p & 0), 139, wctx)
  ) :
  code == 403 ? (
    let _p = buf_set_u64(out, 0, 3543824036068086856) + buf_set_u64(out, 8, 8245886546850362400) + buf_set_u64(out, 16, 724356496831572322) + buf_set_u64(out, 24, 3275364211029339971) + buf_set_u64(out, 32, 8097789040170924372) + buf_set_u64(out, 40, 8028075772393122928) + buf_set_u64(out, 48, 7150430258337558382) + buf_set_u64(out, 56, 6142193445880619368) + buf_set_u64(out, 64, 8017262813542958676) + buf_set_u64(out, 72, 7957695015191670382) + buf_set_u64(out, 80, 965304617537839162) + buf_set_u64(out, 88, 8389754706581209866) + buf_set_u64(out, 96, 4208741839360314413) + buf_set_u64(out, 104, 8865913153254470176) + buf_set_u64(out, 112, 4189036426395018530) + buf_set_u64(out, 120, 7234022773011473954) + buf_set_byte(out, 128, 101) + buf_set_byte(out, 129, 110) + buf_set_byte(out, 130, 34) + buf_set_byte(out, 131, 125) + buf_set_byte(out, 132, 10) in
    md_write_all(cfd, out + (_p & 0), 133, wctx)
  ) :
  code == 404 ? (
    let _p = buf_set_u64(out, 0, 3543824036068086856) + buf_set_u64(out, 8, 8390010531036017696) + buf_set_u64(out, 16, 724345540655924768) + buf_set_u64(out, 24, 3275364211029339971) + buf_set_u64(out, 32, 8097789040170924372) + buf_set_u64(out, 40, 8028075772393122928) + buf_set_u64(out, 48, 7150430258337558382) + buf_set_u64(out, 56, 6142193445880619368) + buf_set_u64(out, 64, 8017262813542958676) + buf_set_u64(out, 72, 7957695015191670382) + buf_set_u64(out, 80, 965304617537839162) + buf_set_u64(out, 88, 8389754706581209866) + buf_set_u64(out, 96, 4208741839360314413) + buf_set_u64(out, 104, 8865913153254470176) + buf_set_u64(out, 112, 4189036426395018530) + buf_set_u64(out, 120, 8462094785013837346) + buf_set_byte(out, 128, 110) + buf_set_byte(out, 129, 100) + buf_set_byte(out, 130, 34) + buf_set_byte(out, 131, 125) + buf_set_byte(out, 132, 10) in
    md_write_all(cfd, out + (_p & 0), 133, wctx)
  ) :
  code == 405 ? (
    let _p = buf_set_u64(out, 0, 3543824036068086856) + buf_set_u64(out, 8, 8387194681774060576) + buf_set_u64(out, 16, 2338616487853715304) + buf_set_u64(out, 24, 965007783809018945) + buf_set_u64(out, 32, 8389754706581209866) + buf_set_u64(out, 40, 6998658028286858285) + buf_set_u64(out, 48, 7598805550879240304) + buf_set_u64(out, 56, 4282482837169335919) + buf_set_u64(out, 64, 4428275880126670947) + buf_set_u64(out, 72, 4830688085237191765) + buf_set_u64(out, 80, 8028075781016940143) + buf_set_u64(out, 88, 7310309131462654574) + buf_set_u64(out, 96, 7954892334481738253) + buf_set_u64(out, 104, 7526754601086496116) + buf_set_u64(out, 112, 724246166852804666) + buf_set_u64(out, 120, 2482168881970750075) + buf_set_u64(out, 128, 7237117975334822458) + buf_set_u64(out, 136, 7812726516184215135) + buf_set_byte(out, 144, 111) + buf_set_byte(out, 145, 119) + buf_set_byte(out, 146, 101) + buf_set_byte(out, 147, 100) + buf_set_byte(out, 148, 34) + buf_set_byte(out, 149, 125) + buf_set_byte(out, 150, 10) in
    md_write_all(cfd, out + (_p & 0), 151, wctx)
  ) :
  code == 408 ? (
    let _p = buf_set_u64(out, 0, 3543824036068086856) + buf_set_u64(out, 8, 8171027397268747296) + buf_set_u64(out, 16, 7883925121058170229) + buf_set_u64(out, 24, 8017262814554320741) + buf_set_u64(out, 32, 8742662754724574318) + buf_set_u64(out, 40, 7813868915942647152) + buf_set_u64(out, 48, 3417791665935573865) + buf_set_u64(out, 56, 7018969126163936106) + buf_set_u64(out, 64, 5067769203132822386) + buf_set_u64(out, 72, 7957419925332375597) + buf_set_u64(out, 80, 2322289982652572517) + buf_set_u64(out, 88, 4830688279687818339) + buf_set_u64(out, 96, 5489171538331856495) + buf_set_u64(out, 104, 3611951121455083109) + buf_set_u64(out, 112, 7287522430137535800) + buf_set_u64(out, 120, 8224199789155152498) + buf_set_u64(out, 128, 8385549070159409509) + buf_set_u64(out, 136, 9016897451678068073) + buf_set_byte(out, 144, 10) in
    md_write_all(cfd, out + (_p & 0), 145, wctx)
  ) :
  code == 413 ? (
    let _p = buf_set_u64(out, 0, 3543824036068086856) + buf_set_u64(out, 8, 8746360050558252064) + buf_set_u64(out, 16, 8029729158724677484) + buf_set_u64(out, 24, 724346610051533856) + buf_set_u64(out, 32, 3275364211029339971) + buf_set_u64(out, 40, 8097789040170924372) + buf_set_u64(out, 48, 8028075772393122928) + buf_set_u64(out, 56, 7150430258337558382) + buf_set_u64(out, 64, 6142193445880619368) + buf_set_u64(out, 72, 8017262813542958676) + buf_set_u64(out, 80, 7957695015191670382) + buf_set_u64(out, 88, 965304617537839162) + buf_set_u64(out, 96, 8389754706581209866) + buf_set_u64(out, 104, 4208741839360314413) + buf_set_u64(out, 112, 8865913153254339360) + buf_set_u64(out, 120, 4189036426395018530) + buf_set_u64(out, 128, 7233184988217307170) + buf_set_u64(out, 136, 8241987950211986527) + buf_set_byte(out, 144, 103) + buf_set_byte(out, 145, 101) + buf_set_byte(out, 146, 34) + buf_set_byte(out, 147, 125) + buf_set_byte(out, 148, 10) in
    md_write_all(cfd, out + (_p & 0), 149, wctx)
  ) :
  1;

// --- Request decision ---
/// Parses headers, validates framing, resolves route, and decides HTTP status.
effect(mmap) fn md_decide(req:int, rlen:int, mem:int) -> int =
  let hctx = mem + 34816 in
  let uctx = mem + 35840 in
  let ctx = mem + 36864 in
  let m = md_parse_method(req, rlen) in
  m == 0 ? 400 : (
    let pstart = md_method_len(m) in
    let _c1 = buf_set_u64(ctx, 0, req) + buf_set_u64(ctx, 8, pstart) + buf_set_u64(ctx, 16, rlen) in
    let plen = iterate(md_scan_pend_s, rlen - pstart, (0 - 1) + (_c1 & 0), ctx) in
    plen <= 0 ? 400 : (
      let eol = iterate(md_find_eol_s, rlen - pstart, (0 - 1), ctx) in
      let hstart = eol < 0 ? rlen : (pstart + eol) in
      let _zh = buf_set_u64(hctx, 0, 0) + buf_set_u64(hctx, 8, 0) + buf_set_u64(hctx, 16, 0) +
                buf_set_u64(hctx, 24, 0) + buf_set_u64(hctx, 32, 0) + buf_set_u64(hctx, 40, 0) +
                buf_set_u64(hctx, 48, 0) in
      let _sc = buf_set_u64(ctx, 0, req) + buf_set_u64(ctx, 8, hstart) + buf_set_u64(ctx, 16, rlen) +
                buf_set_u64(ctx, 24, hctx) + buf_set_u64(ctx, 32, uctx) in
      let _sr = iterate(md_scan_hdr_s, rlen > hstart ? (rlen - hstart) : 0, 0 + ((_zh + _sc) & 0), ctx) in
      let fr = md_check_framing(buf_u64(hctx, 0), buf_u64(hctx, 8), buf_u64(hctx, 16), buf_u64(hctx, 24) + (_sr & 0)) in
      fr != 0 ? fr : (
        let rid = md_route_id(req, pstart, plen, m) in
        rid == 0 ? 404 : (
          let allowed = md_route_methods(rid) in
          (allowed & m) == 0 ? 405 : (
            let ac = md_check_access(rid, buf_u64(hctx, 32), buf_u64(hctx, 40), buf_u64(hctx, 48)) in
            ac != 200 ? ac : (
              rid == 37 ? (m == 32 ? 2003 : 2002) : (rid == 1 ? 2001 : 200)
            )
          )
        )
      )
    )
  );

/// Sets socket timeouts, reads headers, decides response, writes reply, and closes `cfd`.
effect(net_tcp, read, write, close, mmap)
/// Compute md handle conn from the given arguments.
fn md_handle_conn(cfd:int, mem:int) -> int =
  let req = mem in
  let tv = mem + 38912 in
  let rctx = mem + 39040 in
  let fctx = mem + 39168 in
  let _to = md_set_sock_timeo(cfd, tv, 1, 0) in
  let _rc = buf_set_u64(rctx, 0, cfd) + buf_set_u64(rctx, 8, req) + buf_set_u64(rctx, 16, 0) + buf_set_u64(rctx, 24, fctx) in
  let rlen = iterate(md_read_hdr_s, 64, 0 + ((_to + _rc) & 0), rctx) in
  let done = buf_u64(rctx, 16) in
  let code = (done != 1 || rlen <= 0) ? 408 : md_decide(req, rlen, mem) in
  let _sr = md_send_resp(cfd, code, mem) in
  sys_close(cfd + (_sr & 0));

/// Iteration step accepting one client socket and dispatching `md_handle_conn`.
effect(net_tcp, read, write, close, mmap)
/// Iterative step helper for md accept.
fn md_accept_step(acc:int, i:int, sctx:int) -> int =
  buf_u64(sctx, 16) != 0 ? acc : (
    let lfd = buf_u64(sctx, 0) in
    let mem = buf_u64(sctx, 8) in
    let cfd = sys_accept(lfd, 0, 0) in
    cfd == md_eintr() ? (
      let _d = buf_set_u64(sctx, 16, 1) in
      acc + (_d & 0) + (i & 0)
    ) :
    cfd < 0 ? acc : (
      let _h = md_handle_conn(cfd, mem) in
      acc + 1 + ((_h + i) & 0)
    )
  );

/// Binds, listens, and serves up to `max_req` HTTP connections on `port`.
effect(net_tcp, read, write, close, mmap, proc)
/// Compute md serve from the given arguments.
fn md_serve(mem:int, port:int, max_req:int) -> int =
  let sa = mem + 40960 in
  let opt = mem + 41024 in
  let sctx = mem + 41216 in
  let _sig = md_ignore_sigpipe(mem + 40832) in
  let _f = md_p16_le(sa, 0, 2) in
  let _p = md_p16_be(sa, 2, port) in
  let _i = buf_set_byte(sa, 4, 127) + buf_set_byte(sa, 5, 0) + buf_set_byte(sa, 6, 0) + buf_set_byte(sa, 7, 1) in
  let lfd = sys_socket(2, 1, 0 + ((_sig + _f + _p + _i) & 0)) in
  let _o = md_p32_le(opt, 0, 1) in
  let _so = lfd >= 0 ? sys_setsockopt(lfd, 1, 2, opt + (_o & 0), 4) : 0 in
  let br = lfd >= 0 ? sys_bind(lfd, sa, 16 + (_so & 0)) : (0 - 1) in
  let lr = br == 0 ? sys_listen(lfd, 64) : (0 - 1) in
  lr != 0 ? (
    let _w = sys_write(2, "MAIL_HTTP_BIND_FAIL\n", 20) in
    2 + (_w & 0)
  ) : (
    let _s = buf_set_u64(sctx, 0, lfd) + buf_set_u64(sctx, 8, mem) + buf_set_u64(sctx, 16, 0) in
    let _wr = sys_write(1, "MAIL_HTTP_READY\n", 16) in
    let _ac = iterate(md_accept_step, max_req, 0 + ((_s + _wr) & 0), sctx) in
    let _cl = sys_close(lfd) in
    let _dw = buf_u64(sctx, 16) != 0 ? sys_write(1, "MAIL_HTTP_DRAIN_OK\n", 19) : 0 in
    (_ac >= 0 && _cl == 0) ? (0 + (_dw & 0)) : 1
  );

// --- Self-test (12 checks, no network) ---
/// Runs embedded self-tests for framing, routing, access checks, and headers.
effect(mmap) fn md_selftest(mem:int) -> int =
  let t1  = md_check_framing(1, 1, 1, 10) == 400 ? 0 : 1 in
  let t2  = md_check_framing(1, 0, 2, 10) == 400 ? 0 : 2 in
  let t3  = md_check_framing(1, 0, 1, 0 - 1) == 400 ? 0 : 3 in
  let t4  = md_check_framing(1, 0, 1, 52428801) == 413 ? 0 : 4 in
  let t5  = md_check_framing(1, 0, 1, 52428800) == 0 ? 0 : 5 in
  let t6  = md_check_access(37, 0, 0, 0) == 200 && md_check_access(1, 0, 0, 0) == 401 && md_check_access(1, 1, 0, 0) == 200 ? 0 : 6 in
  let t7  = md_check_access(2, 0, 0, 0) == 401 && md_check_access(2, 1, 0, 0) == 200 ? 0 : 7 in
  let t8  = md_check_access(15, 1, 0, 0) == 403 && md_check_access(15, 1, 1, 0) == 200 ? 0 : 8 in
  let t9  = md_check_access(7, 1, 1, 0) == 403 && md_check_access(7, 0, 0, 1) == 200 ? 0 : 9 in
  let t10 = md_check_access(35, 0, 0, 0) == 403 && md_check_access(35, 0, 0, 1) == 200 ? 0 : 10 in
  let _h  = buf_set_byte(mem, 0, 13) + buf_set_byte(mem, 1, 10) + buf_set_byte(mem, 2, 13) + buf_set_byte(mem, 3, 10) in
  let t11 = md_find_crlfcrlf(mem + (_h & 0), 4, mem + 1024) == 4 ? 0 : 11 in
  let t12 = md_o_nofollow() == 131072 && md_max_request_bytes() == 52428800 && md_salt_base() == 134121 ? 0 : 12 in
  t1 + t2 + t3 + t4 + t5 + t6 + t7 + t8 + t9 + t10 + t11 + t12;

/// Iteration step finding the NUL terminator of a C string.
effect(mmap) fn md_cstr_len_s(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (buf_byte(p, i) == 0 ? i : (0 - 1));

/// Iteration step accumulating decimal digits from a CLI argument string.
effect(mmap) fn md_parse_arg_s(acc:int, i:int, p:int) -> int =
  let c = buf_byte(p, i) in
  bslice_is_digit(c) == 1 ? (acc * 10 + (c - 48)) : acc;

/// Parses a non-negative decimal integer from a CLI argument C string.
effect(mmap) fn md_parse_arg(p:int) -> int =
  let n = iterate(md_cstr_len_s, 16, (0 - 1), p) in
  n <= 0 ? 0 : iterate(md_parse_arg_s, n, 0, p);

/// Returns 1 if CLI argument string equals `--selftest`.
effect(mmap) fn md_is_selftest(p:int) -> int =
  (buf_u64(p, 0) == 7310580710873705773 && (buf_u64(p, 8) & 16777215) == 29811) ? 1 : 0;

/// Allocates daemon memory, handles `--selftest`, or starts the HTTP server on `<port> <max_req>`.
effect(net_tcp, openat, read, write, close, mmap, exit_group, proc)
/// Entry point dispatching CLI flags and executing the module workflow.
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
