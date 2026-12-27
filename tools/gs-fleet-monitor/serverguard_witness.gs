import "std/slice.gs"
// Pure-GS zero-libc restricted liveness witness for the four-node ServerGuard fleet.
// Location: tools/gs-fleet-monitor/serverguard_witness.gs (outside std/ moratorium).
// 100% parity with /usr/local/sbin/serverguard-witness (Python):
//   SSH_ORIGINAL_COMMAND="heartbeat <node>" -> strict SSH_CONNECTION <-> SOURCE_IPV4S check
//   SSH_ORIGINAL_COMMAND="probe <node>"     -> 2x protocol probes (22/80/443) + fail-closed JSON
//   --selftest                              -> pure branch/schema/time/IP parity assertions
// Exit codes:
//   0  = OK
//   64 = command_not_allowed
//   70 = witness_state_invalid
//   77 = heartbeat_source_mismatch
// Single fixed 64 KiB mmap arena, zero heap, zero libc.

// Memory map (65536 bytes):
//   0..16383     /proc/self/environ buffer
//   16384..16895 SSH_ORIGINAL_COMMAND value (512 B)
//   16896..17151 SSH_CONNECTION value (256 B)
//   17152..17215 caller IPv4 token (64 B)
//   17216..17279 cmd token 0 (64 B)
//   17280..17343 cmd token 1 (64 B)
//   17408..21503 existing heartbeats.json read buffer (4096 B)
//   21504..25599 output JSON / write buffer (4096 B)
//   25600..26111 probe recv buffer (512 B)
//   26112..26367 HTTP request buffer (256 B)
//   26368..26431 sockaddr_in (16 B) + timeval (16 B) + timespec (16 B)
//   26432..26687 temp path / argv / strings scratch
//   26688..28671 stored node state slots: 4 nodes x 128 B
//                (idx 0=de, 1=fn, 2=ru1, 3=ru2)
//                +0: present (u64)
//                +8: epoch_sec (u64)
//                +16: source_ipv4 cstr (48 B)
//                +64: last_seen_utc cstr (48 B)
//   28672..28927 scratch registers (u64 slots)
//   28928..30719 constant strings & path table
//   30720..31743 execve argv/envp pointer arrays & openssl scratch

/// Reads an unsigned byte at offset o from arena buffer b.
effect(mmap) fn sw_gb(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Writes an unsigned byte value v at offset o in arena buffer b.
effect(mmap) fn sw_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Writes a 64-bit integer value v at offset o in arena buffer b.
effect(mmap) fn sw_wr64(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v) & 0;

/// Reads a 64-bit integer at offset o from arena buffer b.
effect(mmap) fn sw_rd64(b:int, o:int) -> int =
  sw_gb(b, o) | (sw_gb(b, o + 1) << 8) | (sw_gb(b, o + 2) << 16) | (sw_gb(b, o + 3) << 24)
  | (sw_gb(b, o + 4) << 32) | (sw_gb(b, o + 5) << 40) | (sw_gb(b, o + 6) << 48) | (sw_gb(b, o + 7) << 56);

/// Writes a big-endian 16-bit integer v at offset o in buffer b.
effect(mmap) fn sw_wr16_be(b:int, o:int, v:int) -> int =
  let z0 = sw_sb(b, o, (v >> 8) & 255) in let z1 = sw_sb(b, o + 1, v & 255) in
  (z0 + z1) & 0;

/// Writes a little-endian 32-bit integer v at offset o in buffer b.
effect(mmap) fn sw_wr32_le(b:int, o:int, v:int) -> int =
  let z0 = sw_sb(b, o, v & 255) in let z1 = sw_sb(b, o + 1, (v >> 8) & 255) in let z2 = sw_sb(b, o + 2, (v >> 16) & 255) in let z3 = sw_sb(b, o + 3, (v >> 24) & 255) in
  (z0 + z1 + z2 + z3) & 0;

/// Writes a little-endian 16-bit integer v at offset o in buffer b.
effect(mmap) fn sw_wr16_le(b:int, o:int, v:int) -> int =
  let z0 = sw_sb(b, o, v & 255) in let z1 = sw_sb(b, o + 1, (v >> 8) & 255) in
  (z0 + z1) & 0;

// String helpers on arena offsets
effect(mmap)
/// [serverguard_witness] Bounded C-string length via canonical std/slice.gs bslice_cstr_len.
fn sw_cstr_len(b:int, off:int, max_len:int) -> int =
  max_len <= 0 ? 0 : bslice_cstr_len(b + off, max_len);

effect(mmap)
/// [serverguard_witness] Bounded C-string equality via canonical std/slice.gs bslice_cstr_eq.
fn sw_streq(b:int, off_a:int, off_b:int, max_len:int) -> int =
  max_len <= 0 ? 1 : bslice_cstr_eq(b + off_a, b + off_b, max_len);

effect(mmap)
/// [serverguard_witness] Prefix check via std/slice.gs:bslice_cmp_n.
fn sw_starts_with(b:int, hay:int, hlen:int, pfx:int, plen:int) -> int =
  hlen < plen ? 0 : (plen <= 0 ? 1 : (bslice_cmp_n(b, hay, b, pfx, plen) == 0 ? 1 : 0));

effect(mmap)
/// [serverguard_witness] Copy len bytes via std/slice.gs:bslice_copy_n.
fn sw_copy(b:int, dst:int, src:int, len:int) -> int =
  len <= 0 ? 0 : (bslice_copy_n(b, dst, b, src, len) & 0);

/// Fold step that zeroes a single byte at the indexed arena offset.
effect(mmap) fn sw_zero_step(b:int, i:int) -> int =
  let dst = sw_rd64(b, 28680) in let z = sw_sb(b, dst + i, 0) in
  b + (z & 0);

/// Zeroes len bytes starting at offset dst in arena buffer b.
effect(mmap) fn sw_zero(b:int, dst:int, len:int) -> int =
  len <= 0 ? 0 : (
    let z0 = sw_wr64(b, 28680, dst) in let b1 = iterate(sw_zero_step, len, b + (z0 & 0)) in
    b1 & 0);

/// Writes one byte c at dst+pos in buffer b and returns pos+1.
effect(mmap) fn sw_put_str_byte(b:int, dst:int, pos:int, c:int) -> int =
  let z = sw_sb(b, dst + pos, c) in
  pos + 1 + (z & 0);

/// Writes n little-endian bytes from word w at dst+pos and returns the new position.
effect(mmap) fn sw_put_str_u64(b:int, dst:int, pos:int, w:int, n:int) -> int =
  let p0 = sw_put_str_byte(b, dst, pos, w & 255) in let p1 = n > 1 ? sw_put_str_byte(b, dst, p0, (w >> 8) & 255) : p0 in let p2 = n > 2 ? sw_put_str_byte(b, dst, p1, (w >> 16) & 255) : p1 in
  let p3 = n > 3 ? sw_put_str_byte(b, dst, p2, (w >> 24) & 255) : p2 in let p4 = n > 4 ? sw_put_str_byte(b, dst, p3, (w >> 32) & 255) : p3 in let p5 = n > 5 ? sw_put_str_byte(b, dst, p4, (w >> 40) & 255) : p4 in
  let p6 = n > 6 ? sw_put_str_byte(b, dst, p5, (w >> 48) & 255) : p5 in
  n > 7 ? sw_put_str_byte(b, dst, p6, (w >> 56) & 255) : p6;

/// Appends len bytes from arena offset src to dst+pos and returns the new position.
effect(mmap) fn sw_app_mem(b:int, dst:int, pos:int, src:int, len:int) -> int =
  let z = sw_copy(b, dst + pos, src, len) in
  pos + len + (z & 0);

/// Appends a NUL-terminated string from src up to max_len bytes to dst+pos.
effect(mmap) fn sw_app_cstr(b:int, dst:int, pos:int, src:int, max_len:int) -> int =
  let n = sw_cstr_len(b, src, max_len) in
  sw_app_mem(b, dst, pos, src, n);

/// Appends a two-digit zero-padded decimal integer v to dst+pos.
effect(mmap) fn sw_app_u2(b:int, dst:int, pos:int, v:int) -> int =
  let d1 = v / 10 in let d0 = v - d1 * 10 in let p1 = sw_put_str_byte(b, dst, pos, 48 + d1) in
  sw_put_str_byte(b, dst, p1, 48 + d0);

/// Appends a four-digit zero-padded decimal integer v to dst+pos.
effect(mmap) fn sw_app_u4(b:int, dst:int, pos:int, v:int) -> int =
  let hi = v / 100 in let lo = v - hi * 100 in let p1 = sw_app_u2(b, dst, pos, hi) in
  sw_app_u2(b, dst, p1, lo);

/// Fold step that extracts one decimal digit while formatting an unsigned integer.
effect(mmap) fn sw_app_uint_step(b:int, i:int) -> int =
  let v = sw_rd64(b, 28696) in let n = sw_rd64(b, 28704) in
  v == 0 ? b : (
    let q = v / 10 in let r = v - q * 10 in let z0 = sw_sb(b, 26400 + n, 48 + r) in let z1 = sw_wr64(b, 28696, q) in let z2 = sw_wr64(b, 28704, n + 1) in
    b + ((z0 + z1 + z2) & 0));

/// Fold step that emits extracted decimal digits in forward order.
effect(mmap) fn sw_app_uint_rev_step(b:int, i:int) -> int =
  let dst = sw_rd64(b, 28680) in let pos = sw_rd64(b, 28688) in let n = sw_rd64(b, 28704) in let c = sw_gb(b, 26400 + (n - 1 - i)) in let z = sw_sb(b, dst + pos + i, c) in
  b + (z & 0);

/// Appends unsigned decimal integer v to dst+pos and returns the new position.
effect(mmap) fn sw_app_uint(b:int, dst:int, pos:int, v:int) -> int =
  v <= 0 ? sw_put_str_byte(b, dst, pos, 48) : (
    let z0 = sw_wr64(b, 28696, v) in let z1 = sw_wr64(b, 28704, 0) in let b1 = iterate(sw_app_uint_step, 20, b + ((z0 + z1) & 0)) in let n = sw_rd64(b1, 28704) in let z2 = sw_wr64(b1, 28680, dst) in
    let z3 = sw_wr64(b1, 28688, pos) in let b2 = iterate(sw_app_uint_rev_step, n, b1 + ((z2 + z3) & 0)) in
    pos + n + (b2 & 0));

/// Appends JSON boolean true or false for flag v to dst+pos.
effect(mmap) fn sw_app_bool(b:int, dst:int, pos:int, v:int) -> int =
  v != 0 ? (
    let p1 = sw_put_str_byte(b, dst, pos, 116) in let p2 = sw_put_str_byte(b, dst, p1, 114) in let p3 = sw_put_str_byte(b, dst, p2, 117) in
    sw_put_str_byte(b, dst, p3, 101)
  ) : (
    let p1 = sw_put_str_byte(b, dst, pos, 102) in let p2 = sw_put_str_byte(b, dst, p1, 97) in let p3 = sw_put_str_byte(b, dst, p2, 108) in let p4 = sw_put_str_byte(b, dst, p3, 115) in
    sw_put_str_byte(b, dst, p4, 101)
  );

/// Appends JSON literal null to dst+pos and returns the new position.
effect(mmap) fn sw_app_null(b:int, dst:int, pos:int) -> int =
  let p1 = sw_put_str_byte(b, dst, pos, 110) in let p2 = sw_put_str_byte(b, dst, p1, 117) in let p3 = sw_put_str_byte(b, dst, p2, 108) in
  sw_put_str_byte(b, dst, p3, 108);

// Howard Hinnant civil_from_days: epoch seconds -> "YYYY-MM-DDTHH:MM:SS+00:00"
/// Formats Unix epoch seconds as an ISO-8601 UTC timestamp at dst+pos.
effect(mmap) fn sw_format_utc(b:int, dst:int, pos:int, epoch:int) -> int =
  let days = epoch / 86400 in let sod = epoch - days * 86400 in let hh = sod / 3600 in let rem = sod - hh * 3600 in let mm = rem / 60 in let ss = rem - mm * 60 in let z = days + 719468 in
  let era = (z >= 0 ? z : (z - 146096)) / 146097 in let doe = z - era * 146097 in let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365 in let y0 = yoe + era * 400 in
  let doy = doe - (365 * yoe + yoe / 4 - yoe / 100) in let mp = (5 * doy + 2) / 153 in let dd = doy - (153 * mp + 2) / 5 + 1 in let mo = mp + (mp < 10 ? 3 : (0 - 9)) in let yy = y0 + (mo <= 2 ? 1 : 0) in
  let p1 = sw_app_u4(b, dst, pos, yy) in let p2 = sw_put_str_byte(b, dst, p1, 45) in let p3 = sw_app_u2(b, dst, p2, mo) in let p4 = sw_put_str_byte(b, dst, p3, 45) in let p5 = sw_app_u2(b, dst, p4, dd) in
  let p6 = sw_put_str_byte(b, dst, p5, 84) in let p7 = sw_app_u2(b, dst, p6, hh) in let p8 = sw_put_str_byte(b, dst, p7, 58) in let p9 = sw_app_u2(b, dst, p8, mm) in let p10 = sw_put_str_byte(b, dst, p9, 58) in
  let p11 = sw_app_u2(b, dst, p10, ss) in let p12 = sw_put_str_byte(b, dst, p11, 43) in let p13 = sw_app_u2(b, dst, p12, 0) in let p14 = sw_put_str_byte(b, dst, p13, 58) in
  sw_app_u2(b, dst, p14, 0);

// Parse strict "YYYY-MM-DDTHH:MM:SS+00:00" or "...Z" -> epoch seconds (or -1 on invalid)
/// Returns nonzero when byte c is an ASCII decimal digit.
effect(mmap) fn sw_is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

/// Parses a two-digit decimal field at offset o in buffer b.
effect(mmap) fn sw_d2(b:int, o:int) -> int =
  let c0 = sw_gb(b, o) in let c1 = sw_gb(b, o + 1) in
  (sw_is_digit(c0) == 0 || sw_is_digit(c1) == 0) ? (0 - 1) : ((c0 - 48) * 10 + (c1 - 48));

/// Parses a four-digit decimal field at offset o in buffer b.
effect(mmap) fn sw_d4(b:int, o:int) -> int =
  let hi = sw_d2(b, o) in let lo = sw_d2(b, o + 2) in
  (hi < 0 || lo < 0) ? (0 - 1) : (hi * 100 + lo);

/// Converts a proleptic Gregorian calendar date to days since the Unix epoch.
effect(mmap) fn sw_days_from_civil(y:int, m:int, d:int) -> int =
  let y1 = y - (m <= 2 ? 1 : 0) in let era = (y1 >= 0 ? y1 : (y1 - 399)) / 400 in let yoe = y1 - era * 400 in let m_adj = m + (m > 2 ? (0 - 3) : 9) in let doy = (153 * m_adj + 2) / 5 + d - 1 in
  let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy in
  era * 146097 + doe - 719468;

/// Parses an ISO-8601 UTC timestamp at offset off into Unix epoch seconds.
effect(mmap) fn sw_parse_utc(b:int, off:int) -> int =
  let n = sw_cstr_len(b, off, 32) in
  (n != 25 && n != 20) ? (0 - 1) : (
    let yy = sw_d4(b, off) in let mo = sw_d2(b, off + 5) in let dd = sw_d2(b, off + 8) in let hh = sw_d2(b, off + 11) in let mm = sw_d2(b, off + 14) in let ss = sw_d2(b, off + 17) in
    let sep_ok =
      (sw_gb(b, off + 4) == 45 && sw_gb(b, off + 7) == 45 && sw_gb(b, off + 10) == 84 &&
       sw_gb(b, off + 13) == 58 && sw_gb(b, off + 16) == 58) ? 1 : 0 in
    let tz_ok = n == 20 ? (sw_gb(b, off + 19) == 90 ? 1 : 0) : (
      (sw_gb(b, off + 19) == 43 && sw_gb(b, off + 20) == 48 && sw_gb(b, off + 21) == 48 &&
       sw_gb(b, off + 22) == 58 && sw_gb(b, off + 23) == 48 && sw_gb(b, off + 24) == 48) ? 1 : 0) in
    (sep_ok == 0 || tz_ok == 0 || yy < 1970 || mo < 1 || mo > 12 || dd < 1 || dd > 31 ||
     hh < 0 || hh > 23 || mm < 0 || mm > 59 || ss < 0 || ss > 59) ? (0 - 1) :
    (sw_days_from_civil(yy, mo, dd) * 86400 + hh * 3600 + mm * 60 + ss));

/// Reads current Unix wall-clock time in seconds via clock_gettime.
effect(mmap, time) fn sw_now_sec(b:int) -> int =
  let r = sys_clock_gettime(0, b + 26392) in
  r < 0 ? 0 : sw_rd64(b, 26392);

// Node table:
//   0="de"  target=159.195.219.244  allowed={159.195.219.244, 10.66.0.1}
//   1="fn"  target=77.42.85.107     allowed={77.42.85.107,    10.66.3.1}
//   2="ru1" target=77.222.63.16     allowed={77.222.63.16,    10.66.3.2}
//   3="ru2" target=77.222.43.243    allowed={77.222.43.243,   10.66.3.6}
// Constant offsets in 28928..30719 populated by sw_init_consts(b).

/// Writes the node identifier 'de' at offset o in buffer b.
effect(mmap) fn sw_put_s_de(b:int, o:int) -> int =
  let z0 = sw_sb(b, o, 100) in let z1 = sw_sb(b, o + 1, 101) in let z2 = sw_sb(b, o + 2, 0) in (z0 + z1 + z2) & 0;
/// Writes the node identifier 'fn' at offset o in buffer b.
effect(mmap) fn sw_put_s_fn(b:int, o:int) -> int =
  let z0 = sw_sb(b, o, 102) in let z1 = sw_sb(b, o + 1, 110) in let z2 = sw_sb(b, o + 2, 0) in (z0 + z1 + z2) & 0;
/// Writes the node identifier 'ru1' at offset o in buffer b.
effect(mmap) fn sw_put_s_ru1(b:int, o:int) -> int =
  let z0 = sw_sb(b, o, 114) in let z1 = sw_sb(b, o + 1, 117) in let z2 = sw_sb(b, o + 2, 49) in let z3 = sw_sb(b, o + 3, 0) in (z0 + z1 + z2 + z3) & 0;
/// Writes the node identifier 'ru2' at offset o in buffer b.
effect(mmap) fn sw_put_s_ru2(b:int, o:int) -> int =
  let z0 = sw_sb(b, o, 114) in let z1 = sw_sb(b, o + 1, 117) in let z2 = sw_sb(b, o + 2, 50) in let z3 = sw_sb(b, o + 3, 0) in (z0 + z1 + z2 + z3) & 0;

/// Copies len bytes of string literal s into buffer b at offset o.
effect(mmap) fn sw_put_cstr(b:int, o:int, s:int, len:int) -> int = sw_put_cstr_impl(b, o, s, len);

/// Helper that writes bytes of string literal s into buffer b at offset o.
effect(mmap) fn sw_put_cstr_impl(b:int, o:int, s:int, len:int) -> int =
  let z = sw_wr64(b, 28680, o) in let z2 = sw_wr64(b, 28688, s) in let z3 = sw_wr64(b, 28696, len) in
  (z + z2 + z3) & 0;

// Helper to write literal strings into arena cleanly via sys_write? No, byte-by-byte helpers for paths/IPs:
/// Writes the public IPv4 literal for node de at offset o in buffer b.
effect(mmap) fn sw_w_ip_de_pub(b:int, o:int) -> int = // "159.195.219.244"
  let p = sw_put_str_byte(b, o, 0, 49) in let p = sw_put_str_byte(b, o, p, 53) in let p = sw_put_str_byte(b, o, p, 57) in
  let p = sw_put_str_byte(b, o, p, 46) in let p = sw_put_str_byte(b, o, p, 49) in let p = sw_put_str_byte(b, o, p, 57) in
  let p = sw_put_str_byte(b, o, p, 53) in let p = sw_put_str_byte(b, o, p, 46) in let p = sw_put_str_byte(b, o, p, 50) in
  let p = sw_put_str_byte(b, o, p, 49) in let p = sw_put_str_byte(b, o, p, 57) in let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 50) in let p = sw_put_str_byte(b, o, p, 52) in let p = sw_put_str_byte(b, o, p, 52) in
  sw_sb(b, o + p, 0) & 0;

/// Writes the primary WireGuard IPv4 literal for node de at offset o.
effect(mmap) fn sw_w_ip_de_wg(b:int, o:int) -> int = // "10.66.0.1"
  let p = sw_put_str_byte(b, o, 0, 49) in let p = sw_put_str_byte(b, o, p, 48) in let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 54) in let p = sw_put_str_byte(b, o, p, 54) in let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 48) in let p = sw_put_str_byte(b, o, p, 46) in let p = sw_put_str_byte(b, o, p, 49) in
  sw_sb(b, o + p, 0) & 0;

/// Writes the secondary WireGuard IPv4 literal for node de at offset o.
effect(mmap) fn sw_w_ip_de_wg2(b:int, o:int) -> int = // "10.67.0.1" (ru2 wireguard peer IP for de)
  let p = sw_put_str_byte(b, o, 0, 49) in let p = sw_put_str_byte(b, o, p, 48) in let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 54) in let p = sw_put_str_byte(b, o, p, 55) in let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 48) in let p = sw_put_str_byte(b, o, p, 46) in let p = sw_put_str_byte(b, o, p, 49) in
  sw_sb(b, o + p, 0) & 0;

/// Writes the public IPv4 literal for node fn at offset o in buffer b.
effect(mmap) fn sw_w_ip_fn_pub(b:int, o:int) -> int = // "77.42.85.107"
  let p = sw_put_str_byte(b, o, 0, 55) in let p = sw_put_str_byte(b, o, p, 55) in let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 52) in let p = sw_put_str_byte(b, o, p, 50) in let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 56) in let p = sw_put_str_byte(b, o, p, 53) in let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 49) in let p = sw_put_str_byte(b, o, p, 48) in let p = sw_put_str_byte(b, o, p, 55) in
  sw_sb(b, o + p, 0) & 0;

/// Writes the WireGuard IPv4 literal for node fn at offset o.
effect(mmap) fn sw_w_ip_fn_wg(b:int, o:int) -> int = // "10.66.3.1"
  let p = sw_put_str_byte(b, o, 0, 49) in let p = sw_put_str_byte(b, o, p, 48) in let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 54) in let p = sw_put_str_byte(b, o, p, 54) in let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 51) in let p = sw_put_str_byte(b, o, p, 46) in let p = sw_put_str_byte(b, o, p, 49) in
  sw_sb(b, o + p, 0) & 0;

/// Writes the public IPv4 literal for node ru1 at offset o in buffer b.
effect(mmap) fn sw_w_ip_ru1_pub(b:int, o:int) -> int = // "77.222.63.16"
  let p = sw_put_str_byte(b, o, 0, 55) in let p = sw_put_str_byte(b, o, p, 55) in let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 50) in let p = sw_put_str_byte(b, o, p, 50) in let p = sw_put_str_byte(b, o, p, 50) in
  let p = sw_put_str_byte(b, o, p, 46) in let p = sw_put_str_byte(b, o, p, 54) in let p = sw_put_str_byte(b, o, p, 51) in
  let p = sw_put_str_byte(b, o, p, 46) in let p = sw_put_str_byte(b, o, p, 49) in let p = sw_put_str_byte(b, o, p, 54) in
  sw_sb(b, o + p, 0) & 0;

/// Writes the WireGuard IPv4 literal for node ru1 at offset o.
effect(mmap) fn sw_w_ip_ru1_wg(b:int, o:int) -> int = // "10.66.3.2"
  let p = sw_put_str_byte(b, o, 0, 49) in let p = sw_put_str_byte(b, o, p, 48) in let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 54) in let p = sw_put_str_byte(b, o, p, 54) in let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 51) in let p = sw_put_str_byte(b, o, p, 46) in let p = sw_put_str_byte(b, o, p, 50) in
  sw_sb(b, o + p, 0) & 0;

/// Writes the public IPv4 literal for node ru2 at offset o in buffer b.
effect(mmap) fn sw_w_ip_ru2_pub(b:int, o:int) -> int = // "77.222.43.243"
  let p = sw_put_str_byte(b, o, 0, 55) in let p = sw_put_str_byte(b, o, p, 55) in let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 50) in let p = sw_put_str_byte(b, o, p, 50) in let p = sw_put_str_byte(b, o, p, 50) in
  let p = sw_put_str_byte(b, o, p, 46) in let p = sw_put_str_byte(b, o, p, 52) in let p = sw_put_str_byte(b, o, p, 51) in
  let p = sw_put_str_byte(b, o, p, 46) in let p = sw_put_str_byte(b, o, p, 50) in let p = sw_put_str_byte(b, o, p, 52) in let p = sw_put_str_byte(b, o, p, 51) in
  sw_sb(b, o + p, 0) & 0;

/// Writes the WireGuard IPv4 literal for node ru2 at offset o.
effect(mmap) fn sw_w_ip_ru2_wg(b:int, o:int) -> int = // "10.66.3.6"
  let p = sw_put_str_byte(b, o, 0, 49) in let p = sw_put_str_byte(b, o, p, 48) in let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 54) in let p = sw_put_str_byte(b, o, p, 54) in let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 51) in let p = sw_put_str_byte(b, o, p, 46) in let p = sw_put_str_byte(b, o, p, 54) in
  sw_sb(b, o + p, 0) & 0;

/// Returns the arena offset of the name string for node index idx.
effect(mmap) fn sw_node_name_off(idx:int) -> int = idx == 0 ? 28928 : (idx == 1 ? 28936 : (idx == 2 ? 28944 : 28952));

/// Returns the arena offset of the public IPv4 string for node index idx.
effect(mmap) fn sw_node_pub_off(idx:int) -> int = idx == 0 ? 28960 : (idx == 1 ? 29024 : (idx == 2 ? 29088 : 29152));

/// Returns the arena offset of the WireGuard IPv4 string for node index idx.
effect(mmap) fn sw_node_wg_off(idx:int) -> int = idx == 0 ? 28992 : (idx == 1 ? 29056 : (idx == 2 ? 29120 : 29184));

/// Maps a NUL-terminated node name at offset off to its numeric index or -1.
effect(mmap) fn sw_node_id(b:int, off:int) -> int =
  sw_streq(b, off, 28928, 16) != 0 ? 0 : (
  sw_streq(b, off, 28936, 16) != 0 ? 1 : (
  sw_streq(b, off, 28944, 16) != 0 ? 2 : (
  sw_streq(b, off, 28952, 16) != 0 ? 3 : (0 - 1))));

/// Returns nonzero when the IPv4 address at ip_off matches an allowed address for node idx.
effect(mmap) fn sw_ip_matches_node(b:int, ip_off:int, idx:int) -> int =
  (idx < 0 || idx > 3) ? 0 : (
    (sw_streq(b, ip_off, sw_node_pub_off(idx), 32) != 0 ||
     sw_streq(b, ip_off, sw_node_wg_off(idx), 32) != 0 ||
     (idx == 0 && sw_streq(b, ip_off, 29216, 32) != 0)) ? 1 : 0);

/// Populates arena buffer b with node names, expected IPv4 addresses, and selftest fixtures.
effect(mmap) fn sw_init_consts(b:int) -> int =
  let z0 = sw_put_s_de(b, 28928) in let z1 = sw_put_s_fn(b, 28936) in let z2 = sw_put_s_ru1(b, 28944) in let z3 = sw_put_s_ru2(b, 28952) in let z4 = sw_w_ip_de_pub(b, 28960) in let z5 = sw_w_ip_de_wg(b, 28992) in
  let z6 = sw_w_ip_fn_pub(b, 29024) in let z7 = sw_w_ip_fn_wg(b, 29056) in let z8 = sw_w_ip_ru1_pub(b, 29088) in let z9 = sw_w_ip_ru1_wg(b, 29120) in let z10 = sw_w_ip_ru2_pub(b, 29152) in
  let z11 = sw_w_ip_ru2_wg(b, 29184) in let z12 = sw_w_ip_de_wg2(b, 29216) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12) & 0;

// Helper to emit a cstr constant directly into arena at off using small byte appends
// Paths:
//   29248: "/proc/self/environ"
//   29312: "/var/lib/serverguard-witness/heartbeats.json"
//   29376: "/var/lib/serverguard-witness/heartbeats.lock"
//   29440: "/var/lib/serverguard-witness/.heartbeats.gs.tmp"
//   29504: "/usr/bin/openssl"
//   29568: "SSH-"
//   29584: "HTTP/"
//   29600: "heartbeat"
//   29616: "probe"
//   29632: "SSH_ORIGINAL_COMMAND="
//   29664: "SSH_CONNECTION="
//   29696: "--selftest"

// Check strict dotted-quad IPv4 validity (returns 1 if valid, 0 otherwise)
/// Fold step that parses and validates characters of a dotted-quad IPv4 string.
effect(mmap) fn sw_ipv4_parse_step(b:int, i:int) -> int =
  let ok = sw_rd64(b, 28720) in
  ok == 0 ? b : (
    let off = sw_rd64(b, 28728) in let c = sw_gb(b, off + i) in let oct = sw_rd64(b, 28736) in let val = sw_rd64(b, 28744) in let digs = sw_rd64(b, 28752) in
    c == 46 ? (
      (digs == 0 || oct >= 3 || val > 255) ?
        (let z = sw_wr64(b, 28720, 0) in b + (z & 0)) :
        (let z0 = sw_wr64(b, 28736, oct + 1) in
         let z1 = sw_wr64(b, 28744, 0) in let z2 = sw_wr64(b, 28752, 0) in
         b + ((z0 + z1 + z2) & 0))
    ) : (
      sw_is_digit(c) == 0 ?
        (let z = sw_wr64(b, 28720, 0) in b + (z & 0)) : (
        let nv = val * 10 + (c - 48) in
        (digs >= 3 || nv > 255 || (digs == 1 && val == 0)) ?
          (let z = sw_wr64(b, 28720, 0) in b + (z & 0)) :
          (let z0 = sw_wr64(b, 28744, nv) in
           let z1 = sw_wr64(b, 28752, digs + 1) in
           b + ((z0 + z1) & 0)))));

/// Returns nonzero when the NUL-terminated string at off is a valid dotted-quad IPv4 address.
effect(mmap) fn sw_ipv4_valid(b:int, off:int) -> int =
  let n = sw_cstr_len(b, off, 32) in
  (n < 7 || n > 15) ? 0 : (
    let z0 = sw_wr64(b, 28720, 1) in let z1 = sw_wr64(b, 28728, off) in let z2 = sw_wr64(b, 28736, 0) in let z3 = sw_wr64(b, 28744, 0) in let z4 = sw_wr64(b, 28752, 0) in
    let b1 = iterate(sw_ipv4_parse_step, n, b + ((z0 + z1 + z2 + z3 + z4) & 0)) in
    (sw_rd64(b1, 28720) != 0 && sw_rd64(b1, 28736) == 3 &&
     sw_rd64(b1, 28752) > 0 && sw_rd64(b1, 28744) <= 255) ? 1 : 0);

// Convert dotted-quad IPv4 cstr to 4 bytes at dst (assumes sw_ipv4_valid==1)
/// Fold step that converts one dotted-quad IPv4 character into packed octets.
effect(mmap) fn sw_ipv4_to_bytes_step(b:int, i:int) -> int =
  let off = sw_rd64(b, 28728) in let dst = sw_rd64(b, 28736) in let oct = sw_rd64(b, 28744) in let val = sw_rd64(b, 28752) in let c = sw_gb(b, off + i) in
  c == 46 ? (
    let z0 = sw_sb(b, dst + oct, val) in let z1 = sw_wr64(b, 28744, oct + 1) in let z2 = sw_wr64(b, 28752, 0) in
    b + ((z0 + z1 + z2) & 0)
  ) : (
    let z0 = sw_wr64(b, 28752, val * 10 + (c - 48)) in
    b + (z0 & 0));

/// Converts a valid dotted-quad IPv4 string at off into four raw bytes at dst.
effect(mmap) fn sw_ipv4_to_bytes(b:int, off:int, dst:int) -> int =
  let n = sw_cstr_len(b, off, 32) in let z0 = sw_wr64(b, 28728, off) in let z1 = sw_wr64(b, 28736, dst) in let z2 = sw_wr64(b, 28744, 0) in let z3 = sw_wr64(b, 28752, 0) in
  let b1 = iterate(sw_ipv4_to_bytes_step, n, b + ((z0 + z1 + z2 + z3) & 0)) in
  sw_sb(b1, dst + 3, sw_rd64(b1, 28752)) & 0;

// Fail-closed hard_down policy matching Python 1:1
/// Computes hard_down status from port reachability and heartbeat freshness flags.
effect(mmap) fn sw_calc_hard_down(ports_hard_down:int, hb_known:int, hb_fresh:int) -> int = (ports_hard_down != 0 && hb_known != 0 && hb_fresh == 0) ? 1 : 0;

// Read /proc/self/environ into 0..16383
/// Reads /proc/self/environ into the arena buffer and returns its byte length.
effect(mmap, openat, read, close) fn sw_read_environ(b:int) -> int =
  let fd = sys_openat(0 - 100, b + 29248, 655360, 0) in
  fd < 0 ? 0 : (
    let n = sys_read(fd, b, 16382) in let cl = sys_close(fd + (n & 0)) in
    n <= 0 ? (0 + (cl & 0)) : (
      let z0 = sw_sb(b, n, 0) in let z1 = sw_sb(b, n + 1, 0) in
      n + ((cl + z0 + z1) & 0)));

// Scan NUL-separated environ buffer [0..env_len) for key_off (ending in '=') and copy value to dst_off
/// Fold step that scans /proc/self/environ for a matching key prefix.
effect(mmap) fn sw_env_find_step(b:int, i:int) -> int =
  let found = sw_rd64(b, 28720) in
  found != 0 ? b : (
    let env_len = sw_rd64(b, 28728) in let pos = sw_rd64(b, 28736) in
    pos >= env_len ? (let z = sw_wr64(b, 28720, 2) in b + (z & 0)) : (
      let key_off = sw_rd64(b, 28744) in let key_len = sw_rd64(b, 28752) in let dst_off = sw_rd64(b, 28760) in let max_val = sw_rd64(b, 28768) in let elen = sw_cstr_len(b, pos, env_len - pos + 1) in
      let m = sw_starts_with(b, pos, elen, key_off, key_len) in
      m != 0 ? (
        let vlen = elen - key_len in let cplen = vlen < max_val - 1 ? vlen : (max_val - 1) in let z0 = sw_copy(b, dst_off, pos + key_len, cplen) in let z1 = sw_sb(b, dst_off + cplen, 0) in let z2 = sw_wr64(b, 28720, 1) in
        b + ((z0 + z1 + z2) & 0)
      ) : (
        let z = sw_wr64(b, 28736, pos + elen + 1) in
        b + (z & 0))));

/// Copies the value of environment variable key_off into dst_off up to max_val bytes.
effect(mmap) fn sw_env_get(b:int, env_len:int, key_off:int, key_len:int, dst_off:int, max_val:int) -> int =
  let z0 = sw_sb(b, dst_off, 0) in let z1 = sw_wr64(b, 28720, 0) in let z2 = sw_wr64(b, 28728, env_len) in let z3 = sw_wr64(b, 28736, 0) in let z4 = sw_wr64(b, 28744, key_off) in let z5 = sw_wr64(b, 28752, key_len) in
  let z6 = sw_wr64(b, 28760, dst_off) in let z7 = sw_wr64(b, 28768, max_val) in let b1 = iterate(sw_env_find_step, 512, b + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) & 0)) in
  sw_rd64(b1, 28720) == 1 ? 1 : 0;

// Whitespace splitter helper: copy token N (0-based) from src_off into dst_off, return token count
/// Returns nonzero when byte c is ASCII whitespace.
effect(mmap) fn sw_is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

/// Fold step that locates and copies a whitespace-delimited token.
effect(mmap) fn sw_split_step(b:int, i:int) -> int =
  let src = sw_rd64(b, 28728) in let c = sw_gb(b, src + i) in let in_tok = sw_rd64(b, 28736) in let cnt = sw_rd64(b, 28744) in let target_tok = sw_rd64(b, 28752) in let dst = sw_rd64(b, 28760) in
  let dlen = sw_rd64(b, 28768) in let max_d = sw_rd64(b, 28776) in
  sw_is_ws(c) != 0 ? (
    in_tok != 0 ? (let z = sw_wr64(b, 28736, 0) in b + (z & 0)) : b
  ) : (
    in_tok == 0 ? (
      let ncnt = cnt + 1 in let z0 = sw_wr64(b, 28736, 1) in let z1 = sw_wr64(b, 28744, ncnt) in
      (cnt == target_tok && dlen < max_d - 1) ? (
        let z2 = sw_sb(b, dst + dlen, c) in let z3 = sw_wr64(b, 28768, dlen + 1) in
        b + ((z0 + z1 + z2 + z3) & 0)
      ) : b + ((z0 + z1) & 0)
    ) : (
      (cnt - 1 == target_tok && dlen < max_d - 1) ? (
        let z2 = sw_sb(b, dst + dlen, c) in let z3 = sw_wr64(b, 28768, dlen + 1) in
        b + ((z2 + z3) & 0)
      ) : b));

/// Extracts the whitespace-delimited token at index target_tok and returns the token count.
effect(mmap) fn sw_split_token(b:int, src:int, max_src:int, target_tok:int, dst:int, max_d:int) -> int =
  let n = sw_cstr_len(b, src, max_src) in let z0 = sw_sb(b, dst, 0) in let z1 = sw_wr64(b, 28728, src) in let z2 = sw_wr64(b, 28736, 0) in let z3 = sw_wr64(b, 28744, 0) in let z4 = sw_wr64(b, 28752, target_tok) in
  let z5 = sw_wr64(b, 28760, dst) in let z6 = sw_wr64(b, 28768, 0) in let z7 = sw_wr64(b, 28776, max_d) in let b1 = iterate(sw_split_step, n, b + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) & 0)) in
  let dlen = sw_rd64(b1, 28768) in let z8 = sw_sb(b1, dst + dlen, 0) in
  sw_rd64(b1, 28744) + (z8 & 0);

// Minimal exact JSON parser for {"nodes":{"<node>":{"last_seen_utc":"...","source_ipv4":"..."}},"schema_version":1}
// Searches for "\"<key>\":" inside [buf_off..buf_off+buf_len) and extracts string value into dst_off.
/// Fold step that checks for a substring match at the current offset.
effect(mmap) fn sw_find_sub_step(b:int, i:int) -> int =
  let found = sw_rd64(b, 28784) in
  found >= 0 ? b : (
    let hay = sw_rd64(b, 28792) in let hlen = sw_rd64(b, 28800) in let pat = sw_rd64(b, 28808) in let plen = sw_rd64(b, 28816) in
    sw_starts_with(b, hay + i, hlen - i, pat, plen) != 0 ?
      (let z = sw_wr64(b, 28784, i) in b + (z & 0)) : b);

/// Searches haystack for pattern pat and returns its offset or -1 if absent.
effect(mmap) fn sw_find_sub(b:int, hay:int, hlen:int, pat:int, plen:int) -> int =
  hlen < plen ? (0 - 1) : (
    let z0 = sw_wr64(b, 28784, 0 - 1) in let z1 = sw_wr64(b, 28792, hay) in let z2 = sw_wr64(b, 28800, hlen) in let z3 = sw_wr64(b, 28808, pat) in let z4 = sw_wr64(b, 28816, plen) in
    let b1 = iterate(sw_find_sub_step, hlen - plen + 1, b + ((z0 + z1 + z2 + z3 + z4) & 0)) in
    sw_rd64(b1, 28784));

/// Fold step that copies JSON string characters until an unescaped closing quote.
effect(mmap) fn sw_copy_until_quote_step(b:int, i:int) -> int =
  let done = sw_rd64(b, 28784) in
  done != 0 ? b : (
    let src = sw_rd64(b, 28792) in let dst = sw_rd64(b, 28800) in let c = sw_gb(b, src + i) in
    c == 34 || c == 0 ?
      (let z0 = sw_sb(b, dst + i, 0) in let z1 = sw_wr64(b, 28784, 1) in b + ((z0 + z1) & 0)) :
      (let z0 = sw_sb(b, dst + i, c) in b + (z0 & 0)));

/// Copies a JSON string value from start_off into dst_off up to max_len bytes.
effect(mmap) fn sw_copy_json_str(b:int, start_off:int, max_len:int, dst_off:int) -> int =
  let z0 = sw_sb(b, dst_off, 0) in let z1 = sw_wr64(b, 28784, 0) in let z2 = sw_wr64(b, 28792, start_off) in let z3 = sw_wr64(b, 28800, dst_off) in
  let b1 = iterate(sw_copy_until_quote_step, max_len - 1, b + ((z0 + z1 + z2 + z3) & 0)) in
  sw_rd64(b1, 28784) == 1 ? sw_cstr_len(b1, dst_off, max_len) : (0 - 1);

// Extract string value of JSON field key inside [obj_off..obj_off+obj_len)
/// Extracts the string value for JSON key key_off within an object slice.
effect(mmap) fn sw_extract_json_field(b:int, obj_off:int, obj_len:int, key_off:int, key_len:int, dst_off:int, max_len:int) -> int =
  let p = sw_find_sub(b, obj_off, obj_len, key_off, key_len) in
  p < 0 ? (0 - 1) : (
    let q0 = sw_find_sub(b, obj_off + p + key_len, obj_len - p - key_len, 29712, 1) in
    q0 < 0 ? (0 - 1) : (
      let vstart = obj_off + p + key_len + q0 + 1 in
      sw_copy_json_str(b, vstart, max_len, dst_off)));

// Load one node record from [17408..17408+slen) into slot idx (26688 + idx*128)
// Returns 0=ok/absent, -1=invalid
/// Loads source_ipv4 and last_seen_utc fields for node idx from heartbeat JSON.
effect(mmap) fn sw_load_node_slot(b:int, slen:int, idx:int) -> int =
  let slot = 26688 + idx * 128 in let z0 = sw_wr64(b, slot, 0) in let noff = sw_node_name_off(idx) in let nlen = sw_cstr_len(b, noff, 16) in
  // Build "\"<node>\":{\"..." marker at 26432
  let m0 = sw_put_str_byte(b, 26432, 0, 34) in let m1 = sw_app_mem(b, 26432, m0, noff, nlen) in let m2 = sw_put_str_byte(b, 26432, m1, 34) in let m3 = sw_put_str_byte(b, 26432, m2, 58) in
  let p = sw_find_sub(b, 17408, slen, 26432, m3) in
  p < 0 ? (0 + (z0 & 0)) : (
    let after = 17408 + p + m3 in let rem = slen - p - m3 in let end_p = sw_find_sub(b, after, rem, 29720, 1) in
    end_p < 0 ? (0 - 1) : (
      // Key "\"source_ipv4\"" at 29728 (len 13), "\"last_seen_utc\"" at 29752 (len 15)
      let ip_len = sw_extract_json_field(b, after, end_p, 29728, 13, slot + 16, 48) in let ts_len = sw_extract_json_field(b, after, end_p, 29752, 15, slot + 64, 48) in
      (ip_len <= 0 || ts_len <= 0) ? (0 - 1) : (
        let ip_ok = sw_ip_matches_node(b, slot + 16, idx) in let ep = sw_parse_utc(b, slot + 64) in
        (ip_ok == 0 || ep < 0) ? (0 - 1) : (
          let z1 = sw_wr64(b, slot, 1) in let z2 = sw_wr64(b, slot + 8, ep) in
          0 + ((z1 + z2) & 0)))));

// Load state file /var/lib/serverguard-witness/heartbeats.json (returns 0=ok, -1=invalid)
/// Reads heartbeats.json from disk and populates all per-node state slots in buffer b.
effect(mmap, openat, read, close) fn sw_load_state(b:int) -> int =
  let zc = sw_zero(b, 26688, 512) in let fd = sys_openat(0 - 100, b + 29312, 655360, 0) in
  fd < 0 ? (0 + (zc & 0)) : (
    let n = sys_read(fd, b + 17408, 4094) in let cl = sys_close(fd + (n & 0)) in
    n <= 0 ? ((0 - 1) + (cl & 0)) : (
      let zs = sw_sb(b, 17408 + n, 0) in
      let sv = sw_find_sub(b, 17408, n, 29776, 18) in // "\"schema_version\":1"
      let nd = sw_find_sub(b, 17408, n, 29808, 8) in  // "\"nodes\":"
      (sv < 0 || nd < 0) ? ((0 - 1) + ((cl + zs) & 0)) : (
        let r0 = sw_load_node_slot(b, n, 0) in let r1 = sw_load_node_slot(b, n, 1) in let r2 = sw_load_node_slot(b, n, 2) in let r3 = sw_load_node_slot(b, n, 3) in
        (r0 < 0 || r1 < 0 || r2 < 0 || r3 < 0) ? (0 - 1) : 0)));

// Serialize state with sorted keys into 21504.. and write atomically with fchmod 0600 + fsync + rename
/// Serializes one node entry from heartbeat state into the JSON output buffer.
effect(mmap) fn sw_append_state_node(b:int, pos:int, idx:int, first_flag:int) -> int =
  let slot = 26688 + idx * 128 in
  sw_rd64(b, slot) == 0 ? pos : (
    let p0 = first_flag == 0 ? sw_put_str_byte(b, 21504, pos, 44) : pos in let p1 = sw_put_str_byte(b, 21504, p0, 34) in let p2 = sw_app_cstr(b, 21504, p1, sw_node_name_off(idx), 16) in
    let p3 = sw_put_str_byte(b, 21504, p2, 34) in let p4 = sw_put_str_byte(b, 21504, p3, 58) in let p5 = sw_put_str_byte(b, 21504, p4, 123) in
    let p6 = sw_app_mem(b, 21504, p5, 29752, 15) in // "\"last_seen_utc\""
    let p7 = sw_put_str_byte(b, 21504, p6, 58) in let p8 = sw_put_str_byte(b, 21504, p7, 34) in let p9 = sw_app_cstr(b, 21504, p8, slot + 64, 48) in let p10 = sw_put_str_byte(b, 21504, p9, 34) in
    let p11 = sw_put_str_byte(b, 21504, p10, 44) in
    let p12 = sw_app_mem(b, 21504, p11, 29728, 13) in // "\"source_ipv4\""
    let p13 = sw_put_str_byte(b, 21504, p12, 58) in let p14 = sw_put_str_byte(b, 21504, p13, 34) in let p15 = sw_app_cstr(b, 21504, p14, slot + 16, 48) in let p16 = sw_put_str_byte(b, 21504, p15, 34) in
    sw_put_str_byte(b, 21504, p16, 125));

/// Atomically writes updated heartbeat state JSON via a temp file and rename.
effect(mmap, openat, write, close) fn sw_save_state(b:int) -> int =
  let p0 = sw_put_str_byte(b, 21504, 0, 123) in
  let p1 = sw_app_mem(b, 21504, p0, 29808, 8) in // "\"nodes\":"
  let p2 = sw_put_str_byte(b, 21504, p1, 123) in let f0 = sw_rd64(b, 26688) != 0 ? 1 : 0 in let p3 = sw_append_state_node(b, p2, 0, 1) in let f1 = (f0 != 0 || sw_rd64(b, 26816) != 0) ? 1 : 0 in
  let p4 = sw_append_state_node(b, p3, 1, f0 == 0 ? 1 : 0) in let f2 = (f1 != 0 || sw_rd64(b, 26944) != 0) ? 1 : 0 in let p5 = sw_append_state_node(b, p4, 2, f1 == 0 ? 1 : 0) in
  let p6 = sw_append_state_node(b, p5, 3, f2 == 0 ? 1 : 0) in let p7 = sw_put_str_byte(b, 21504, p6, 125) in let p8 = sw_put_str_byte(b, 21504, p7, 44) in
  let p9 = sw_app_mem(b, 21504, p8, 29776, 18) in // "\"schema_version\":1"
  let p10 = sw_put_str_byte(b, 21504, p9, 125) in let plen = sw_put_str_byte(b, 21504, p10, 10) in let u0 = sys_unlinkat(0 - 100, b + 29440, 0) in let fd = sys_openat(0 - 100, b + 29440, 1 | 64 | 128 | 524288 | 131072, 384) in
  fd < 0 ? ((0 - 1) + (u0 & 0)) : (
    let w = sys_write(fd, b + 21504, plen) in let fm = w == plen ? sys_fchmod(fd, 384) : (0 - 1) in let fs = fm == 0 ? sys_fsync(fd) : (0 - 1) in let cl = sys_close(fd + ((w + fm + fs) & 0)) in
    fs != 0 ? (let u1 = sys_unlinkat(0 - 100, b + 29440, 0) in (0 - 1) + ((cl + u1) & 0)) : (
      let rn = sys_rename(b + 29440, b + 29312) in
      rn != 0 ? (let u2 = sys_unlinkat(0 - 100, b + 29440, 0) in (0 - 1) + ((cl + u2) & 0)) : (0 + ((cl + rn) & 0))));

// Network probes: TCP 22 ("SSH-"), HTTP 80 ("HTTP/"), TLS 443 via openssl s_client ("HTTP/")
/// Initializes an IPv4 sockaddr_in structure in buffer b for ip_off and port.
effect(mmap) fn sw_set_sockaddr_ipv4(b:int, ip_off:int, port:int) -> int =
  let z0 = sw_zero(b, 26368, 16) in
  let z1 = sw_wr16_le(b, 26368, 2) in // AF_INET
  let z2 = sw_wr16_be(b, 26370, port) in let z3 = sw_ipv4_to_bytes(b, ip_off, 26372) in
  (z0 + z1 + z2 + z3) & 0;

/// Applies a 2-second send/receive timeout socket option to descriptor fd.
effect(mmap, net_tcp) fn sw_set_timeout_2s(b:int, fd:int) -> int =
  let z0 = sw_wr64(b, 26384, 2) in let z1 = sw_wr64(b, 26392, 0) in
  let r1 = sys_setsockopt(fd, 1, 20, b + 26384, 16) in // SO_RCVTIMEO
  let r2 = sys_setsockopt(fd, 1, 21, b + 26384, 16) in // SO_SNDTIMEO
  (z0 + z1 + r1 + r2) & 0;

/// Probes TCP connectivity to port 22 at ip_off with a 2-second timeout.
effect(mmap, write, read, close, net_tcp) fn sw_probe_tcp22(b:int, ip_off:int) -> int =
  let fd = sys_socket(2, 1, 0) in
  fd < 0 ? 0 : (
    let st = sw_set_timeout_2s(b, fd) in let sa = sw_set_sockaddr_ipv4(b, ip_off, 22) in let cr = sys_connect(fd, b + 26368 + ((st + sa) & 0), 16) in
    cr != 0 ? (let cl = sys_close(fd) in 0 + (cl & 0)) : (
      let n = sys_read(fd, b + 25600, 64) in let cl = sys_close(fd + (n & 0)) in
      (n >= 4 && sw_gb(b, 25600) == 83 && sw_gb(b, 25601) == 83 && sw_gb(b, 25602) == 72 && sw_gb(b, 25603) == 45) ? (1 + (cl & 0)) : (0 + (cl & 0))));

/// Constructs an HTTP/1.0 HEAD request for Host ip_off in the scratch buffer.
effect(mmap) fn sw_build_http_head(b:int, ip_off:int) -> int =
  let p0 = sw_app_mem(b, 26112, 0, 29832, 23) in // "HEAD / HTTP/1.0\r\nHost: "
  let p1 = sw_app_cstr(b, 26112, p0, ip_off, 32) in
  sw_app_mem(b, 26112, p1, 29864, 23); // "\r\nConnection: close\r\n\r\n"

/// Fold step that writes remaining bytes of a buffer to a file descriptor.
effect(mmap, write) fn sw_write_all_step(acc:int, i:int, wctx:int) -> int =
  let err = sw_rd64(wctx, 32) in
  let off = sw_rd64(wctx, 24) in
  let total = sw_rd64(wctx, 16) in
  (err != 0 || off >= total) ? acc : (
    let fd = sw_rd64(wctx, 0) in
    let buf = sw_rd64(wctx, 8) in
    let nw = sys_write(fd, buf + off, total - off) in
    nw > 0 ? (let _o = sw_wr64(wctx, 24, off + nw) in acc + nw + (_o & 0) + (i & 0)) :
    (nw == (0 - 4) || nw == (0 - 11)) ? acc : (let _e = sw_wr64(wctx, 32, 1) in acc + (_e & 0))
  );

/// Writes total bytes from buf to descriptor fd handling partial writes.
effect(mmap, write) fn sw_write_all(b:int, fd:int, buf:int, total:int) -> int =
  total <= 0 ? 0 : (
    let wctx = b + 65024 in
    let _i = sw_wr64(wctx, 0, fd) + sw_wr64(wctx, 8, buf) + sw_wr64(wctx, 16, total) + sw_wr64(wctx, 24, 0) + sw_wr64(wctx, 32, 0) in
    let _n = iterate(sw_write_all_step, 32, 0 + (_i & 0), wctx) in
    let err = sw_rd64(wctx, 32) in
    let off = sw_rd64(wctx, 24) in
    (err == 0 && off == total) ? (off + (_n & 0)) : (0 - 1)
  );

/// Performs an HTTP/1.0 HEAD probe on port 80 at ip_off and checks for a response.
effect(mmap, write, read, close, net_tcp) fn sw_probe_http80(b:int, ip_off:int) -> int =
  let fd = sys_socket(2, 1, 0) in
  fd < 0 ? 0 : (
    let st = sw_set_timeout_2s(b, fd) in let sa = sw_set_sockaddr_ipv4(b, ip_off, 80) in let cr = sys_connect(fd, b + 26368 + ((st + sa) & 0), 16) in
    cr != 0 ? (let cl = sys_close(fd) in 0 + (cl & 0)) : (
      let rlen = sw_build_http_head(b, ip_off) in let w = sw_write_all(b, fd, b + 26112, rlen) in
      w != rlen ? (let cl = sys_close(fd) in 0 + (cl & 0)) : (
        let n = sys_read(fd, b + 25600, 64) in let cl = sys_close(fd + (n & 0)) in
        (n >= 5 && sw_gb(b, 25600) == 72 && sw_gb(b, 25601) == 84 && sw_gb(b, 25602) == 84 && sw_gb(b, 25603) == 80 && sw_gb(b, 25604) == 47) ? (1 + (cl & 0)) : (0 + (cl & 0)))));

// TLS 443 probe via openssl s_client -quiet -connect <ip>:443
/// Probes TLS handshake reachability on port 443 at ip_off via openssl s_client.
effect(mmap, openat, write, read, close, proc, net_tcp) fn sw_probe_tls443(b:int, ip_off:int) -> int =
  let p_in = 30720 in let p_out = 30736 in let r1 = sys_pipe2(b + p_in, 0) in let r2 = sys_pipe2(b + p_out, 0) in
  (r1 != 0 || r2 != 0) ? 0 : (
    let in_r = sw_rd64(b, p_in) & 4294967295 in let in_w = (sw_rd64(b, p_in) >> 32) & 4294967295 in let out_r = sw_rd64(b, p_out) & 4294967295 in let out_w = (sw_rd64(b, p_out) >> 32) & 4294967295 in
    let ip_len = sw_cstr_len(b, ip_off, 32) in
    // Build "<ip>:443\0" at 30800
    let c0 = sw_app_mem(b, 30800, 0, ip_off, ip_len) in let c1 = sw_put_str_byte(b, 30800, c0, 58) in let c2 = sw_put_str_byte(b, 30800, c1, 52) in let c3 = sw_put_str_byte(b, 30800, c2, 52) in
    let c4 = sw_put_str_byte(b, 30800, c3, 51) in let zc = sw_sb(b, 30800 + c4, 0) in
    // argv at 30900
    let a0 = sw_wr64(b, 30900, b + 29504) in // "/usr/bin/openssl"
    let a1 = sw_wr64(b, 30908, b + 29904) in // "s_client"
    let a2 = sw_wr64(b, 30916, b + 29920) in // "-quiet"
    let a3 = sw_wr64(b, 30924, b + 29936) in // "-servername"
    let a4 = sw_wr64(b, 30932, b + ip_off) in
    let a5 = sw_wr64(b, 30940, b + 29952) in // "-connect"
    let a6 = sw_wr64(b, 30948, b + 30800) in let a7 = sw_wr64(b, 30956, 0) in let e0 = sw_wr64(b, 30968, 0) in let rlen = sw_build_http_head(b, ip_off) in
    let pid = sys_fork() + ((zc + a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + e0) & 0) in
    pid < 0 ? 0 : (
      pid == 0 ? (
        let d0 = sys_dup2(in_r, 0) in let d1 = sys_dup2(out_w, 1) in let dn = sys_openat(0 - 100, b + 30000, 131073, 0) in let d2 = dn >= 0 ? sys_dup2(dn, 2) : 0 in let cl1 = sys_close(in_r) in let cl2 = sys_close(in_w) in
        let cl3 = sys_close(out_r) in let cl4 = sys_close(out_w) in let ex = sys_execve(b + 29504, b + 30900, b + 30968 + ((d0 + d1 + d2 + cl1 + cl2 + cl3 + cl4) & 0)) in
        sys_exit(127 + (ex & 0))
      ) : (
        let cl1 = sys_close(in_r) in let cl2 = sys_close(out_w) in let w = sw_write_all(b, in_w, b + 26112, rlen) in let cl3 = sys_close(in_w + (w & 0)) in let st = sw_set_timeout_2s(b, out_r) in
        let n = sys_read(out_r, b + 25600, 64) in let cl4 = sys_close(out_r + ((n + st) & 0)) in let wr = sys_wait4(pid, b + 30760, 0, 0) in
        (n >= 5 && sw_gb(b, 25600) == 72 && sw_gb(b, 25601) == 84 && sw_gb(b, 25602) == 84 && sw_gb(b, 25603) == 80 && sw_gb(b, 25604) == 47) ? (1 + ((cl1 + cl2 + cl3 + cl4 + wr) & 0)) : (0 + ((cl1 + cl2 + cl3 + cl4 + wr) & 0)))));

// Helper: populate literal strings in 29504..30000 via compact byte writers
// (Generated cleanly by script below via sw_lit_* functions)
/// Stores the '/usr/bin/openssl' path literal in arena buffer b.
effect(mmap) fn sw_l_openssl(b:int) -> int =
  let o = 29504 in let p_u0 = sw_put_str_u64(b, o, 0, 7955998172649846063, 8) in let p = sw_put_str_u64(b, o, p_u0, 7814716696403406639, 8) in
  sw_sb(b, o + p, 0) & 0;

/// Stores the 'heartbeat' command literal in arena buffer b.
effect(mmap) fn sw_l_hb(b:int) -> int =
  let o = 29600 in let p_u0 = sw_put_str_u64(b, o, 0, 7018123846601500008, 8) in let p = sw_put_str_u64(b, o, p_u0, 116, 1) in
  sw_sb(b, o + p, 0) & 0;

/// Stores the 'probe' command literal in arena buffer b.
effect(mmap) fn sw_l_pr(b:int) -> int =
  let o = 29616 in let p = sw_put_str_byte(b, o, 0, 112) in let p = sw_put_str_byte(b, o, p, 114) in let p = sw_put_str_byte(b, o, p, 111) in let p = sw_put_str_byte(b, o, p, 98) in let p = sw_put_str_byte(b, o, p, 101) in
  sw_sb(b, o + p, 0) & 0;

/// Stores the 'SSH_ORIGINAL_COMMAND=' prefix literal in arena buffer b.
effect(mmap) fn sw_l_env_cmd(b:int) -> int =
  let o = 29632 in let p_u0 = sw_put_str_u64(b, o, 0, 5136727350847230803, 8) in let p_u1 = sw_put_str_u64(b, o, p_u0, 5570745340660895305, 8) in let p = sw_put_str_u64(b, o, p_u1, 263138984269, 5) in
  sw_sb(b, o + p, 0) & 0;

/// Stores the 'SSH_CONNECTION=' prefix literal in arena buffer b.
effect(mmap) fn sw_l_env_conn(b:int) -> int =
  let o = 29664 in let p_u0 = sw_put_str_u64(b, o, 0, 5642534533921788755, 8) in let p = sw_put_str_u64(b, o, p_u0, 17256076018991941, 7) in
  sw_sb(b, o + p, 0) & 0;

/// Stores the '--selftest' CLI flag literal in arena buffer b.
effect(mmap) fn sw_l_selftest(b:int) -> int =
  let o = 29696 in let p_u0 = sw_put_str_u64(b, o, 0, 7310580710873705773, 8) in let p = sw_put_str_u64(b, o, p_u0, 29811, 2) in
  sw_sb(b, o + p, 0) & 0;

/// Stores the double-quote delimiter literal in arena buffer b.
effect(mmap) fn sw_l_dq(b:int) -> int =
  let o = 29712 in let p = sw_put_str_byte(b, o, 0, 34) in
  sw_sb(b, o + p, 0) & 0;

/// Stores the closing-brace delimiter literal in arena buffer b.
effect(mmap) fn sw_l_rb(b:int) -> int =
  let o = 29720 in let p = sw_put_str_byte(b, o, 0, 125) in
  sw_sb(b, o + p, 0) & 0;

/// Stores the JSON key '"source_ipv4"' literal in arena buffer b.
effect(mmap) fn sw_l_k_ip(b:int) -> int =
  let o = 29728 in let p_u0 = sw_put_str_u64(b, o, 0, 6874009749498589986, 8) in let p = sw_put_str_u64(b, o, p_u0, 146909065321, 5) in
  sw_sb(b, o + p, 0) & 0;

/// Stores the JSON key '"last_seen_utc"' literal in arena buffer b.
effect(mmap) fn sw_l_k_ts(b:int) -> int =
  let o = 29752 in let p_u0 = sw_put_str_u64(b, o, 0, 7310291573909056546, 8) in let p = sw_put_str_u64(b, o, p_u0, 9679501044706917, 7) in
  sw_sb(b, o + p, 0) & 0;

/// Stores the JSON fragment '"schema_version":1' literal in arena buffer b.
effect(mmap) fn sw_l_k_sv(b:int) -> int =
  let o = 29776 in let p_u0 = sw_put_str_u64(b, o, 0, 6872894788654560034, 8) in let p_u1 = sw_put_str_u64(b, o, p_u0, 2481042943426848118, 8) in let p = sw_put_str_u64(b, o, p_u1, 12602, 2) in
  sw_sb(b, o + p, 0) & 0;

/// Stores the JSON key '"nodes":' literal in arena buffer b.
effect(mmap) fn sw_l_k_nd(b:int) -> int =
  let o = 29808 in let p = sw_put_str_u64(b, o, 0, 4189037482721898018, 8) in
  sw_sb(b, o + p, 0) & 0;

/// Stores the HTTP/1.0 HEAD request prefix literal in arena buffer b.
effect(mmap) fn sw_l_http1(b:int) -> int =
  let o = 29832 in let p_u0 = sw_put_str_u64(b, o, 0, 5197205785616139592, 8) in let p_u1 = sw_put_str_u64(b, o, p_u0, 950310310157243476, 8) in let p = sw_put_str_u64(b, o, p_u1, 9071471082031114, 7) in
  sw_sb(b, o + p, 0) & 0;

/// Stores the HTTP Connection: close trailer literal in arena buffer b.
effect(mmap) fn sw_l_http2(b:int) -> int =
  let o = 29864 in let p_u0 = sw_put_str_u64(b, o, 0, 7162252202994764301, 8) in let p_u1 = sw_put_str_u64(b, o, p_u0, 7810121614123559284, 8) in let p = sw_put_str_u64(b, o, p_u1, 2829086592693103, 7) in
  sw_sb(b, o + p, 0) & 0;

/// Stores the 's_client' openssl subcommand literal in arena buffer b.
effect(mmap) fn sw_l_sclient(b:int) -> int =
  let o = 29904 in let p = sw_put_str_u64(b, o, 0, 8389754659302236019, 8) in
  sw_sb(b, o + p, 0) & 0;

/// Stores the '-quiet' openssl flag literal in arena buffer b.
effect(mmap) fn sw_l_quiet(b:int) -> int =
  let o = 29920 in let p = sw_put_str_u64(b, o, 0, 127978909823277, 6) in
  sw_sb(b, o + p, 0) & 0;

/// Stores the '-servername' openssl flag literal in arena buffer b.
effect(mmap) fn sw_l_sn(b:int) -> int =
  let o = 29936 in let p_u0 = sw_put_str_u64(b, o, 0, 7958535050916885293, 8) in let p = sw_put_str_u64(b, o, p_u0, 6647137, 3) in
  sw_sb(b, o + p, 0) & 0;

/// Stores the '-connect' openssl flag literal in arena buffer b.
effect(mmap) fn sw_l_conn(b:int) -> int =
  let o = 29952 in let p = sw_put_str_u64(b, o, 0, 8386658456067597101, 8) in
  sw_sb(b, o + p, 0) & 0;

/// Appends the accepted-heartbeat JSON prefix to dst+pos.
effect(mmap) fn sw_lit_hb_ok_prefix(b:int, dst:int, pos:int) -> int =
  let p_u0 = sw_put_str_u64(b, dst, pos, 7094421075654091387, 8) in let p_u1 = sw_put_str_u64(b, dst, p_u0, 7161042515577299301, 8) in let p_u2 = sw_put_str_u64(b, dst, p_u1, 3180214673784989027, 8) in
  let p = sw_put_str_u64(b, dst, p_u2, 2466321564810833442, 8) in
  p;

/// Appends the schema_version and seen_at_utc heartbeat JSON fragment to dst+pos.
effect(mmap) fn sw_lit_hb_ok_mid(b:int, dst:int, pos:int) -> int =
  let p_u0 = sw_put_str_u64(b, dst, pos, 7882821499124591650, 8) in let p_u1 = sw_put_str_u64(b, dst, p_u0, 8028074745930342241, 8) in let p_u2 = sw_put_str_u64(b, dst, p_u1, 7310224193352245870, 8) in
  let p_u3 = sw_put_str_u64(b, dst, p_u2, 8391718434129276517, 8) in let p = sw_put_str_u64(b, dst, p_u3, 574235235, 4) in
  p;

/// Appends the probe JSON 'any_reachable' opening fragment to dst+pos.
effect(mmap) fn sw_lit_pr_1(b:int, dst:int, pos:int) -> int =
  let p_u0 = sw_put_str_u64(b, dst, pos, 7310010120323277435, 8) in let p_u1 = sw_put_str_u64(b, dst, p_u0, 2478506339734152033, 8) in let p = sw_put_str_u64(b, dst, p_u1, 58, 1) in
  p;

/// Appends the probe JSON 'attempts' and 'checked_at_utc' fragment to dst+pos.
effect(mmap) fn sw_lit_pr_2(b:int, dst:int, pos:int) -> int =
  let p_u0 = sw_put_str_u64(b, dst, pos, 8101242855552524844, 8) in let p_u1 = sw_put_str_u64(b, dst, p_u0, 7143320553198351220, 8) in let p_u2 = sw_put_str_u64(b, dst, p_u1, 7016437131222672744, 8) in
  let p = sw_put_str_u64(b, dst, p_u2, 2466321556489723764, 8) in
  p;

/// Appends the probe JSON 'hard_down' field key to dst+pos.
effect(mmap) fn sw_lit_pr_3(b:int, dst:int, pos:int) -> int =
  let p_u0 = sw_put_str_u64(b, dst, pos, 6873744693958683682, 8) in let p = sw_put_str_u64(b, dst, p_u0, 63919556620132, 6) in
  p;

/// Appends the probe JSON 'heartbeat_age_seconds' field key to dst+pos.
effect(mmap) fn sw_lit_pr_4(b:int, dst:int, pos:int) -> int =
  let p_u0 = sw_put_str_u64(b, dst, pos, 7094421075654091308, 8) in let p_u1 = sw_put_str_u64(b, dst, p_u0, 6874014074161881445, 8) in let p_u2 = sw_put_str_u64(b, dst, p_u1, 2482438245089240435, 8) in
  let p = sw_put_str_u64(b, dst, p_u2, 58, 1) in
  p;

/// Appends the probe JSON 'heartbeat_fresh' field key to dst+pos.
effect(mmap) fn sw_lit_pr_5(b:int, dst:int, pos:int) -> int =
  let p_u0 = sw_put_str_u64(b, dst, pos, 7094421075654091308, 8) in let p_u1 = sw_put_str_u64(b, dst, p_u0, 8315178071023182181, 8) in let p = sw_put_str_u64(b, dst, p_u1, 3809896, 3) in
  p;

/// Appends the probe JSON 'heartbeat_fresh_seconds' and 'heartbeat_known' fragment to dst+pos.
effect(mmap) fn sw_lit_pr_6(b:int, dst:int, pos:int) -> int =
  let p_u0 = sw_put_str_u64(b, dst, pos, 7094421075654091308, 8) in let p_u1 = sw_put_str_u64(b, dst, p_u0, 8315178071023182181, 8) in let p_u2 = sw_put_str_u64(b, dst, p_u1, 7236844123925471080, 8) in
  let p_u3 = sw_put_str_u64(b, dst, p_u2, 7503608514782831219, 8) in let p_u4 = sw_put_str_u64(b, dst, p_u3, 8386095454675427685, 8) in let p = sw_put_str_u64(b, dst, p_u4, 4189032062657653599, 8) in
  p;

/// Appends the probe JSON 'heartbeat_last_seen_utc' field key to dst+pos.
effect(mmap) fn sw_lit_pr_7(b:int, dst:int, pos:int) -> int =
  let p_u0 = sw_put_str_u64(b, dst, pos, 7094421075654091308, 8) in let p_u1 = sw_put_str_u64(b, dst, p_u0, 8391157648807190885, 8) in let p_u2 = sw_put_str_u64(b, dst, p_u1, 8391718408426976095, 8) in
  let p = sw_put_str_u64(b, dst, p_u2, 3809891, 3) in
  p;

/// Appends the probe JSON 'node' field key to dst+pos.
effect(mmap) fn sw_lit_pr_8(b:int, dst:int, pos:int) -> int =
  let p_u0 = sw_put_str_u64(b, dst, pos, 4189022085448606252, 8) in let p = sw_put_str_u64(b, dst, p_u0, 34, 1) in
  p;

/// Appends the probe JSON first observation ports opening fragment to dst+pos.
effect(mmap) fn sw_lit_pr_9(b:int, dst:int, pos:int) -> int =
  let p_u0 = sw_put_str_u64(b, dst, pos, 8243121559580060706, 8) in let p_u1 = sw_put_str_u64(b, dst, p_u0, 2482449244400935286, 8) in let p_u2 = sw_put_str_u64(b, dst, p_u1, 7310596055668316986, 8) in
  let p_u3 = sw_put_str_u64(b, dst, p_u2, 2462397222020739181, 8) in let p_u4 = sw_put_str_u64(b, dst, p_u3, 8879447494584594288, 8) in let p = sw_put_str_u64(b, dst, p_u4, 249681818146, 5) in
  p;

/// Appends the probe JSON port 443 field key to dst+pos.
effect(mmap) fn sw_lit_pr_p443(b:int, dst:int, pos:int) -> int =
  let p = sw_put_str_u64(b, dst, pos, 16363151963726380, 7) in
  p;

/// Appends the probe JSON port 80 field key to dst+pos.
effect(mmap) fn sw_lit_pr_p80(b:int, dst:int, pos:int) -> int =
  let p = sw_put_str_u64(b, dst, pos, 63918512284204, 6) in
  p;

/// Appends the probe JSON second observation ports opening fragment to dst+pos.
effect(mmap) fn sw_lit_pr_obs2(b:int, dst:int, pos:int) -> int =
  let p_u0 = sw_put_str_u64(b, dst, pos, 8391438806421372285, 8) in let p_u1 = sw_put_str_u64(b, dst, p_u0, 3184671806161186149, 8) in let p_u2 = sw_put_str_u64(b, dst, p_u1, 4189037547381288994, 8) in
  let p = sw_put_str_u64(b, dst, p_u2, 63918545445499, 6) in
  p;

/// Appends the probe JSON 'ports_hard_down' field key to dst+pos.
effect(mmap) fn sw_lit_pr_tail(b:int, dst:int, pos:int) -> int =
  let p_u0 = sw_put_str_u64(b, dst, pos, 8245932734814190973, 8) in let p_u1 = sw_put_str_u64(b, dst, p_u0, 6873744693962699636, 8) in let p = sw_put_str_u64(b, dst, p_u1, 63919556620132, 6) in
  p;

/// Appends the probe JSON mode, schema_version, and closing newline to dst+pos.
effect(mmap) fn sw_lit_pr_end(b:int, dst:int, pos:int) -> int =
  let p_u0 = sw_put_str_u64(b, dst, pos, 6874008637051773484, 8) in let p_u1 = sw_put_str_u64(b, dst, p_u0, 8080084600860471149, 8) in let p_u2 = sw_put_str_u64(b, dst, p_u1, 2480479967636647794, 8) in
  let p_u3 = sw_put_str_u64(b, dst, p_u2, 7020378893159965228, 8) in let p_u4 = sw_put_str_u64(b, dst, p_u3, 7957695011148363359, 8) in let p = sw_put_str_u64(b, dst, p_u4, 45050051106, 5) in
  p;

/// Stores the '/var/lib/serverguard-witness/heartbeats.json' path literal in buffer b.
effect(mmap) fn sw_l_p_json(b:int) -> int =
  let o = 29312 in let p_u0 = sw_put_str_u64(b, o, 0, 7091318039309809199, 8) in let p_u1 = sw_put_str_u64(b, o, p_u0, 7454131892651389743, 8) in let p_u2 = sw_put_str_u64(b, o, p_u1, 8388366817796710773, 8) in
  let p_u3 = sw_put_str_u64(b, o, p_u2, 7018130147336480110, 8) in let p_u4 = sw_put_str_u64(b, o, p_u3, 3347146909728011378, 8) in let p = sw_put_str_u64(b, o, p_u4, 1852797802, 4) in
  sw_sb(b, o + p, 0) & 0;

/// Stores the '/var/lib/serverguard-witness/.heartbeats.gs.tmp' path literal in buffer b.
effect(mmap) fn sw_l_p_tmp(b:int) -> int =
  let o = 29440 in let p_u0 = sw_put_str_u64(b, o, 0, 7091318039309809199, 8) in let p_u1 = sw_put_str_u64(b, o, p_u0, 7454131892651389743, 8) in let p_u2 = sw_put_str_u64(b, o, p_u1, 8388366817796710773, 8) in
  let p_u3 = sw_put_str_u64(b, o, p_u2, 7307141176743912814, 8) in let p_u4 = sw_put_str_u64(b, o, p_u3, 8319381499731538529, 8) in let p = sw_put_str_u64(b, o, p_u4, 31645543154542382, 7) in
  sw_sb(b, o + p, 0) & 0;

/// Stores the '/var/lib/serverguard-witness/heartbeats.lock' path literal in buffer b.
effect(mmap) fn sw_l_p_lock(b:int) -> int =
  let o = 29376 in let p_u0 = sw_put_str_u64(b, o, 0, 7091318039309809199, 8) in let p_u1 = sw_put_str_u64(b, o, p_u0, 7454131892651389743, 8) in let p_u2 = sw_put_str_u64(b, o, p_u1, 8388366817796710773, 8) in
  let p_u3 = sw_put_str_u64(b, o, p_u2, 7018130147336480110, 8) in let p_u4 = sw_put_str_u64(b, o, p_u3, 3347146909728011378, 8) in let p = sw_put_str_u64(b, o, p_u4, 1801678700, 4) in
  sw_sb(b, o + p, 0) & 0;

/// Stores the '/proc/self/environ' path literal in buffer b.
effect(mmap) fn sw_l_p_env(b:int) -> int =
  let o = 29248 in let p_u0 = sw_put_str_u64(b, o, 0, 7310238724270485551, 8) in let p_u1 = sw_put_str_u64(b, o, p_u0, 8244250809394488940, 8) in let p = sw_put_str_u64(b, o, p_u1, 28271, 2) in
  sw_sb(b, o + p, 0) & 0;

/// Stores the '/dev/null' path literal in buffer b.
effect(mmap) fn sw_l_p_null(b:int) -> int =
  let o = 30000 in let p_u0 = sw_put_str_u64(b, o, 0, 7815273878500238383, 8) in let p = sw_put_str_u64(b, o, p_u0, 108, 1) in
  sw_sb(b, o + p, 0) & 0;

/// Initializes all string and path literals in arena buffer b.
effect(mmap) fn sw_init_lits(b:int) -> int = (sw_l_p_json(b) + sw_l_p_tmp(b) + sw_l_p_lock(b) + sw_l_p_env(b) + sw_l_p_null(b) + sw_l_openssl(b) + sw_l_hb(b) + sw_l_pr(b) + sw_l_env_cmd(b) + sw_l_env_conn(b) + sw_l_selftest(b) + sw_l_dq(b) + sw_l_rb(b) + sw_l_k_ip(b) + sw_l_k_ts(b) + sw_l_k_sv(b) + sw_l_k_nd(b) + sw_l_http1(b) + sw_l_http2(b) + sw_l_sclient(b) + sw_l_quiet(b) + sw_l_sn(b) + sw_l_conn(b)) & 0;

/// Validates source IPv4, updates node heartbeat state under lock, and prints the JSON response.
effect(mmap, openat, read, write, close, time, proc) fn sw_do_heartbeat(b:int, idx:int) -> int =
  let ip_ok = sw_ipv4_valid(b, 17152) in let match_ok = (ip_ok != 0 && sw_ip_matches_node(b, 17152, idx) != 0) ? 1 : 0 in
  match_ok == 0 ? (
    let w = sys_write(1, "{\"schema_version\":1,\"error\":\"heartbeat_source_mismatch\"}\n", 57) in
    sys_exit(77 + (w & 0))
  ) : (
    let lfd = sys_openat(0 - 100, b + 29376, 2 | 64 | 524288 | 131072, 384) in
    lfd < 0 ? (
      let w = sys_write(1, "{\"schema_version\":1,\"error\":\"witness_state_invalid\"}\n", 53) in
      sys_exit(70 + (w & 0))
    ) : (
      let fm = sys_fchmod(lfd, 384) in let fl = sys_flock(lfd, 2) in let lr = sw_load_state(b + ((fm + fl) & 0)) in
      lr < 0 ? (
        let ul = sys_flock(lfd, 8) in let cl = sys_close(lfd + (ul & 0)) in
        let w = sys_write(1, "{\"schema_version\":1,\"error\":\"witness_state_invalid\"}\n", 53) in
        sys_exit(70 + ((cl + w) & 0))
      ) : (
        let now = sw_now_sec(b) in let slot = 26688 + idx * 128 in let z0 = sw_wr64(b, slot, 1) in let z1 = sw_wr64(b, slot + 8, now) in let ilen = sw_cstr_len(b, 17152, 48) in let z2 = sw_copy(b, slot + 16, 17152, ilen) in
        let z3 = sw_sb(b, slot + 16 + ilen, 0) in let tlen = sw_format_utc(b, slot + 64, 0, now) in let z4 = sw_sb(b, slot + 64 + tlen, 0) in let sr = sw_save_state(b + ((z0 + z1 + z2 + z3 + z4) & 0)) in
        let ul = sys_flock(lfd, 8) in let cl = sys_close(lfd + (ul & 0)) in
        sr < 0 ? (
          let w = sys_write(1, "{\"schema_version\":1,\"error\":\"witness_state_invalid\"}\n", 53) in
          sys_exit(70 + ((cl + w) & 0))
        ) : (
          let p0 = sw_lit_hb_ok_prefix(b, 21504, 0) in let p1 = sw_app_cstr(b, 21504, p0, sw_node_name_off(idx), 16) in let p2 = sw_lit_hb_ok_mid(b, 21504, p1) in let p3 = sw_app_cstr(b, 21504, p2, slot + 64, 48) in
          let p4 = sw_put_str_byte(b, 21504, p3, 34) in let p5 = sw_put_str_byte(b, 21504, p4, 125) in let plen = sw_put_str_byte(b, 21504, p5, 10) in let w = sys_write(1, b + 21504, plen) in
          sys_exit(0 + ((cl + w) & 0))))));

/// Runs two TCP/HTTP/TLS probe attempts for node idx, checks heartbeat freshness, and emits JSON.
effect(mmap, openat, read, write, close, time, proc, net_tcp) fn sw_do_probe(b:int, idx:int) -> int =
  let ip_off = sw_node_pub_off(idx) in let a1_22 = sw_probe_tcp22(b, ip_off) in let a1_80 = sw_probe_http80(b, ip_off) in let a1_443 = sw_probe_tls443(b, ip_off) in let _sl = sys_poll(0, 0, 1000) in
  let a2_22 = sw_probe_tcp22(b, ip_off + (_sl & 0)) in let a2_80 = sw_probe_http80(b, ip_off) in let a2_443 = sw_probe_tls443(b, ip_off) in let any_r = (a1_22 + a1_80 + a1_443 + a2_22 + a2_80 + a2_443) > 0 ? 1 : 0 in
  let ports_hd = any_r == 0 ? 1 : 0 in let lfd = sys_openat(0 - 100, b + 29376, 2 | 64 | 524288 | 131072, 384) in
  lfd < 0 ? (
    let w = sys_write(1, "{\"schema_version\":1,\"error\":\"witness_state_invalid\"}\n", 53) in
    sys_exit(70 + (w & 0))
  ) : (
    let fm = sys_fchmod(lfd, 384) in let fl = sys_flock(lfd, 2) in let lr = sw_load_state(b + ((fm + fl) & 0)) in let ul = sys_flock(lfd, 8) in let cl = sys_close(lfd + (ul & 0)) in
    lr < 0 ? (
      let w = sys_write(1, "{\"schema_version\":1,\"error\":\"witness_state_invalid\"}\n", 53) in
      sys_exit(70 + ((cl + w) & 0))
    ) : (
      let now = sw_now_sec(b) in let slot = 26688 + idx * 128 in let hb_known = sw_rd64(b, slot) != 0 ? 1 : 0 in let seen_ep = sw_rd64(b, slot + 8) in let raw_age = now - seen_ep in
      let hb_age = hb_known != 0 ? (raw_age < 0 ? 0 : raw_age) : 0 in let hb_fresh = (hb_known != 0 && hb_age <= 90) ? 1 : 0 in let hd = sw_calc_hard_down(ports_hd, hb_known, hb_fresh) in
      let p0 = sw_lit_pr_1(b, 21504, 0) in // "{\"any_reachable\":"
      let p1 = sw_app_bool(b, 21504, p0, any_r) in
      let p2 = sw_lit_pr_2(b, 21504, p1) in // ",\"attempts\":2,\"checked_at_utc\":\""
      let p3 = sw_format_utc(b, 21504, p2, now) in
      let p4 = sw_lit_pr_3(b, 21504, p3) in // "\",\"hard_down\":"
      let p5 = sw_app_bool(b, 21504, p4, hd) in
      let p6 = sw_lit_pr_4(b, 21504, p5) in // ",\"heartbeat_age_seconds\":"
      let p7 = hb_known != 0 ? sw_app_uint(b, 21504, p6, hb_age) : sw_app_null(b, 21504, p6) in
      let p8 = sw_lit_pr_5(b, 21504, p7) in // ",\"heartbeat_fresh\":"
      let p9 = sw_app_bool(b, 21504, p8, hb_fresh) in
      let p10 = sw_lit_pr_6(b, 21504, p9) in // ",\"heartbeat_fresh_seconds\":90,\"heartbeat_known\":"
      let p11 = sw_app_bool(b, 21504, p10, hb_known) in
      let p12 = sw_lit_pr_7(b, 21504, p11) in // ",\"heartbeat_last_seen_utc\":"
      let p13 = hb_known != 0 ? (
        let q0 = sw_put_str_byte(b, 21504, p12, 34) in let q1 = sw_app_cstr(b, 21504, q0, slot + 64, 48) in
        sw_put_str_byte(b, 21504, q1, 34)
      ) : sw_app_null(b, 21504, p12) in
      let p14 = sw_lit_pr_8(b, 21504, p13) in // ",\"node\":\""
      let p15 = sw_app_cstr(b, 21504, p14, sw_node_name_off(idx), 16) in
      let p16 = sw_lit_pr_9(b, 21504, p15) in // "\",\"observations\":[{\"attempt\":1,\"ports\":{\"22\":"
      let p17 = sw_app_bool(b, 21504, p16, a1_22) in
      let p18 = sw_lit_pr_p443(b, 21504, p17) in // ",\"443\":"
      let p19 = sw_app_bool(b, 21504, p18, a1_443) in
      let p20 = sw_lit_pr_p80(b, 21504, p19) in // ",\"80\":"
      let p21 = sw_app_bool(b, 21504, p20, a1_80) in
      let p22 = sw_lit_pr_obs2(b, 21504, p21) in // "}},{\"attempt\":2,\"ports\":{\"22\":"
      let p23 = sw_app_bool(b, 21504, p22, a2_22) in let p24 = sw_lit_pr_p443(b, 21504, p23) in let p25 = sw_app_bool(b, 21504, p24, a2_443) in let p26 = sw_lit_pr_p80(b, 21504, p25) in
      let p27 = sw_app_bool(b, 21504, p26, a2_80) in
      let p28 = sw_lit_pr_tail(b, 21504, p27) in // "}}],\"ports_hard_down\":"
      let p29 = sw_app_bool(b, 21504, p28, ports_hd) in
      let p30 = sw_lit_pr_end(b, 21504, p29) in // ",\"probe_mode\":\"protocol\",\"schema_version\":1}\n"
      let w = sys_write(1, b + 21504, p30) in
      sys_exit(0 + ((cl + w) & 0))));

/// Fold step that copies argv[1] bytes into the arena buffer.
effect(mmap) fn sw_copy_argv1_step(b:int, i:int) -> int =
  let done = sw_rd64(b, 28720) in
  done != 0 ? b : (
    let c = cli_argv_byte(1, i) & 255 in
    c == 0 ?
      (let z0 = sw_sb(b, 26432 + i, 0) in let z1 = sw_wr64(b, 28720, 1) in b + ((z0 + z1) & 0)) :
      (let z0 = sw_sb(b, 26432 + i, c) in b + (z0 & 0)));

/// Runs internal IPv4, timestamp, and hard-down self-checks and returns 0 on success.
effect(mmap, write) fn sw_selftest(b:int) -> int =
  let ok1 = sw_ipv4_valid(b, 28960) in // 159.195.219.244
  let ok2 = sw_ipv4_valid(b, 28992) in // 10.66.0.1
  let bad1 = sw_ipv4_valid(b, 28928) in // "de"
  let m_de_ok = sw_ip_matches_node(b, 28992, 0) in
  let m_de_bad = sw_ip_matches_node(b, 29120, 0) in // ru1 wg vs de
  let m_ru2_ok = sw_ip_matches_node(b, 29152, 3) in
  let hd_fc = sw_calc_hard_down(1, 0, 0) in // unknown heartbeat -> fail-closed 0
  let hd_fr = sw_calc_hard_down(1, 1, 1) in // fresh heartbeat -> 0
  let hd_ok = sw_calc_hard_down(1, 1, 0) in // ports down + known stale -> 1
  let hd_up = sw_calc_hard_down(0, 1, 0) in // ports up -> 0
  let tlen = sw_format_utc(b, 26432, 0, 1798300000) in let zt = sw_sb(b, 26432 + tlen, 0) in let rt = sw_parse_utc(b, 26432) in
  let wa_z = sw_write_all(b, 1, b + 26432, 0) in let wa_bad = sw_write_all(b, 0 - 1, b + 26432, 1) in
  (ok1 == 1 && ok2 == 1 && bad1 == 0 && m_de_ok == 1 && m_de_bad == 0 && m_ru2_ok == 1 &&
   hd_fc == 0 && hd_fr == 0 && hd_ok == 1 && hd_up == 0 && rt == 1798300000 + (zt & 0) &&
   wa_z == 0 && wa_bad == (0 - 1)) ? (
    let w = sys_write(1, "SERVERGUARD_WITNESS_SELFTEST=PASS\n", 34) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(2, "SERVERGUARD_WITNESS_SELFTEST=FAIL\n", 34) in
    sys_exit(1 + (w & 0))
  );

/// Dispatches heartbeat or probe execution from SSH_ORIGINAL_COMMAND and SSH_CONNECTION.
effect(mmap, openat, read, write, close, time, proc, net_tcp) fn sw_run_env(b:int) -> int =
  let elen = sw_read_environ(b) in let got_cmd = sw_env_get(b, elen, 29632, 21, 16384, 512) in let got_conn = sw_env_get(b, elen, 29664, 15, 16896, 256) in
  let ccnt = got_cmd != 0 ? sw_split_token(b, 16384, 512, 0, 17216, 64) : 0 in let _ct1 = got_cmd != 0 ? sw_split_token(b, 16384, 512, 1, 17280, 64) : 0 in
  let ncnt = got_conn != 0 ? sw_split_token(b, 16896, 256, 0, 17152, 64) : 0 in let idx = ccnt == 2 ? sw_node_id(b, 17280 + (_ct1 & 0)) : (0 - 1) in
  let is_hb = (ccnt == 2 && idx >= 0 && sw_streq(b, 17216, 29600, 32) != 0) ? 1 : 0 in let is_pr = (ccnt == 2 && idx >= 0 && sw_streq(b, 17216, 29616, 32) != 0) ? 1 : 0 in
  is_hb != 0 ? (
    ncnt != 4 ? (
      let w = sys_write(1, "{\"schema_version\":1,\"error\":\"heartbeat_source_mismatch\"}\n", 57) in
      sys_exit(77 + (w & 0))
    ) : sw_do_heartbeat(b, idx)
  ) : (
    is_pr != 0 ? sw_do_probe(b, idx) : (
      let w = sys_write(1, "{\"schema_version\":1,\"error\":\"command_not_allowed\"}\n", 51) in
      sys_exit(64 + (w & 0))
    ));


/// Allocates arena memory, initializes constants/literals, and runs --selftest or env dispatch.
effect(mmap, openat, read, write, close, time, proc, net_tcp) fn main() -> int =
  let b = sys_mmap_rw(65536) in
  b <= 0 ? sys_exit(70) : (
    let ic = sw_init_consts(b) in let il = sw_init_lits(b + (ic & 0)) in let argc = cli_argc() in
    argc == 2 ? (
      let z0 = sw_wr64(b, 28720, 0) in let b1 = iterate(sw_copy_argv1_step, 31, b + ((il + z0) & 0)) in
      sw_streq(b1, 26432, 29696, 32) != 0 ? sw_selftest(b1) : sw_run_env(b1)
    ) : sw_run_env(b + (il & 0)));

