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

effect(mmap) fn sw_gb(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn sw_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

effect(mmap)
fn sw_wr64(b:int, o:int, v:int) -> int =
  buf_set_u64(b, o, v) & 0;

effect(mmap)
fn sw_rd64(b:int, o:int) -> int =
  sw_gb(b, o) | (sw_gb(b, o + 1) << 8) | (sw_gb(b, o + 2) << 16) | (sw_gb(b, o + 3) << 24)
  | (sw_gb(b, o + 4) << 32) | (sw_gb(b, o + 5) << 40) | (sw_gb(b, o + 6) << 48) | (sw_gb(b, o + 7) << 56);

effect(mmap)
fn sw_wr16_be(b:int, o:int, v:int) -> int =
  let z0 = sw_sb(b, o, (v >> 8) & 255) in
  let z1 = sw_sb(b, o + 1, v & 255) in
  (z0 + z1) & 0;

effect(mmap)
fn sw_wr32_le(b:int, o:int, v:int) -> int =
  let z0 = sw_sb(b, o, v & 255) in
  let z1 = sw_sb(b, o + 1, (v >> 8) & 255) in
  let z2 = sw_sb(b, o + 2, (v >> 16) & 255) in
  let z3 = sw_sb(b, o + 3, (v >> 24) & 255) in
  (z0 + z1 + z2 + z3) & 0;

effect(mmap)
fn sw_wr16_le(b:int, o:int, v:int) -> int =
  let z0 = sw_sb(b, o, v & 255) in
  let z1 = sw_sb(b, o + 1, (v >> 8) & 255) in
  (z0 + z1) & 0;

// String helpers on arena offsets
effect(mmap)
fn sw_cstr_len_step(b:int, i:int) -> int =
  let done = sw_rd64(b, 28672) in
  done != 0 ? b : (
    let p = sw_rd64(b, 28680) in
    let n = sw_rd64(b, 28688) in
    sw_gb(b, p + n) == 0 ?
      (let z = sw_wr64(b, 28672, 1) in b + (z & 0)) :
      (let z = sw_wr64(b, 28688, n + 1) in b + (z & 0)));

effect(mmap)
fn sw_cstr_len(b:int, off:int, max_len:int) -> int =
  let z0 = sw_wr64(b, 28672, 0) in
  let z1 = sw_wr64(b, 28680, off) in
  let z2 = sw_wr64(b, 28688, 0) in
  let b1 = iterate(sw_cstr_len_step, max_len, b + ((z0 + z1 + z2) & 0)) in
  sw_rd64(b1, 28688);

effect(mmap)
fn sw_streq_step(b:int, i:int) -> int =
  let eq = sw_rd64(b, 28672) in
  eq == 0 ? b : (
    let a = sw_rd64(b, 28680) in
    let c = sw_rd64(b, 28688) in
    let ca = sw_gb(b, a + i) in
    let cc = sw_gb(b, c + i) in
    ca != cc ? (let z = sw_wr64(b, 28672, 0) in b + (z & 0)) : b);

effect(mmap)
fn sw_streq(b:int, off_a:int, off_b:int, max_len:int) -> int =
  let la = sw_cstr_len(b, off_a, max_len) in
  let lb = sw_cstr_len(b, off_b, max_len) in
  la != lb ? 0 : (
    la == 0 ? 1 : (
      let z0 = sw_wr64(b, 28672, 1) in
      let z1 = sw_wr64(b, 28680, off_a) in
      let z2 = sw_wr64(b, 28688, off_b) in
      let b1 = iterate(sw_streq_step, la, b + ((z0 + z1 + z2) & 0)) in
      sw_rd64(b1, 28672)));

effect(mmap)
fn sw_starts_with_step(b:int, i:int) -> int =
  let eq = sw_rd64(b, 28672) in
  eq == 0 ? b : (
    let a = sw_rd64(b, 28680) in
    let c = sw_rd64(b, 28688) in
    sw_gb(b, a + i) != sw_gb(b, c + i) ? (let z = sw_wr64(b, 28672, 0) in b + (z & 0)) : b);

effect(mmap)
fn sw_starts_with(b:int, hay:int, hlen:int, pfx:int, plen:int) -> int =
  hlen < plen ? 0 : (
    let z0 = sw_wr64(b, 28672, 1) in
    let z1 = sw_wr64(b, 28680, hay) in
    let z2 = sw_wr64(b, 28688, pfx) in
    let b1 = iterate(sw_starts_with_step, plen, b + ((z0 + z1 + z2) & 0)) in
    sw_rd64(b1, 28672));

effect(mmap)
fn sw_copy_step(b:int, i:int) -> int =
  let dst = sw_rd64(b, 28680) in
  let src = sw_rd64(b, 28688) in
  let z = sw_sb(b, dst + i, sw_gb(b, src + i)) in
  b + (z & 0);

effect(mmap)
fn sw_copy(b:int, dst:int, src:int, len:int) -> int =
  len <= 0 ? 0 : (
    let z0 = sw_wr64(b, 28680, dst) in
    let z1 = sw_wr64(b, 28688, src) in
    let b1 = iterate(sw_copy_step, len, b + ((z0 + z1) & 0)) in
    b1 & 0);

effect(mmap)
fn sw_zero_step(b:int, i:int) -> int =
  let dst = sw_rd64(b, 28680) in
  let z = sw_sb(b, dst + i, 0) in
  b + (z & 0);

effect(mmap)
fn sw_zero(b:int, dst:int, len:int) -> int =
  len <= 0 ? 0 : (
    let z0 = sw_wr64(b, 28680, dst) in
    let b1 = iterate(sw_zero_step, len, b + (z0 & 0)) in
    b1 & 0);

effect(mmap)
fn sw_put_str_byte(b:int, dst:int, pos:int, c:int) -> int =
  let z = sw_sb(b, dst + pos, c) in
  pos + 1 + (z & 0);

effect(mmap)
fn sw_app_mem(b:int, dst:int, pos:int, src:int, len:int) -> int =
  let z = sw_copy(b, dst + pos, src, len) in
  pos + len + (z & 0);

effect(mmap)
fn sw_app_cstr(b:int, dst:int, pos:int, src:int, max_len:int) -> int =
  let n = sw_cstr_len(b, src, max_len) in
  sw_app_mem(b, dst, pos, src, n);

effect(mmap)
fn sw_app_u2(b:int, dst:int, pos:int, v:int) -> int =
  let d1 = v / 10 in
  let d0 = v - d1 * 10 in
  let p1 = sw_put_str_byte(b, dst, pos, 48 + d1) in
  sw_put_str_byte(b, dst, p1, 48 + d0);

effect(mmap)
fn sw_app_u4(b:int, dst:int, pos:int, v:int) -> int =
  let hi = v / 100 in
  let lo = v - hi * 100 in
  let p1 = sw_app_u2(b, dst, pos, hi) in
  sw_app_u2(b, dst, p1, lo);

effect(mmap)
fn sw_app_uint_step(b:int, i:int) -> int =
  let v = sw_rd64(b, 28696) in
  let n = sw_rd64(b, 28704) in
  v == 0 ? b : (
    let q = v / 10 in
    let r = v - q * 10 in
    let z0 = sw_sb(b, 26400 + n, 48 + r) in
    let z1 = sw_wr64(b, 28696, q) in
    let z2 = sw_wr64(b, 28704, n + 1) in
    b + ((z0 + z1 + z2) & 0));

effect(mmap)
fn sw_app_uint_rev_step(b:int, i:int) -> int =
  let dst = sw_rd64(b, 28680) in
  let pos = sw_rd64(b, 28688) in
  let n = sw_rd64(b, 28704) in
  let c = sw_gb(b, 26400 + (n - 1 - i)) in
  let z = sw_sb(b, dst + pos + i, c) in
  b + (z & 0);

effect(mmap)
fn sw_app_uint(b:int, dst:int, pos:int, v:int) -> int =
  v <= 0 ? sw_put_str_byte(b, dst, pos, 48) : (
    let z0 = sw_wr64(b, 28696, v) in
    let z1 = sw_wr64(b, 28704, 0) in
    let b1 = iterate(sw_app_uint_step, 20, b + ((z0 + z1) & 0)) in
    let n = sw_rd64(b1, 28704) in
    let z2 = sw_wr64(b1, 28680, dst) in
    let z3 = sw_wr64(b1, 28688, pos) in
    let b2 = iterate(sw_app_uint_rev_step, n, b1 + ((z2 + z3) & 0)) in
    pos + n + (b2 & 0));

effect(mmap)
fn sw_app_bool(b:int, dst:int, pos:int, v:int) -> int =
  v != 0 ? (
    let p1 = sw_put_str_byte(b, dst, pos, 116) in
    let p2 = sw_put_str_byte(b, dst, p1, 114) in
    let p3 = sw_put_str_byte(b, dst, p2, 117) in
    sw_put_str_byte(b, dst, p3, 101)
  ) : (
    let p1 = sw_put_str_byte(b, dst, pos, 102) in
    let p2 = sw_put_str_byte(b, dst, p1, 97) in
    let p3 = sw_put_str_byte(b, dst, p2, 108) in
    let p4 = sw_put_str_byte(b, dst, p3, 115) in
    sw_put_str_byte(b, dst, p4, 101)
  );

effect(mmap)
fn sw_app_null(b:int, dst:int, pos:int) -> int =
  let p1 = sw_put_str_byte(b, dst, pos, 110) in
  let p2 = sw_put_str_byte(b, dst, p1, 117) in
  let p3 = sw_put_str_byte(b, dst, p2, 108) in
  sw_put_str_byte(b, dst, p3, 108);

// Howard Hinnant civil_from_days: epoch seconds -> "YYYY-MM-DDTHH:MM:SS+00:00"
effect(mmap)
fn sw_format_utc(b:int, dst:int, pos:int, epoch:int) -> int =
  let days = epoch / 86400 in
  let sod = epoch - days * 86400 in
  let hh = sod / 3600 in
  let rem = sod - hh * 3600 in
  let mm = rem / 60 in
  let ss = rem - mm * 60 in
  let z = days + 719468 in
  let era = (z >= 0 ? z : (z - 146096)) / 146097 in
  let doe = z - era * 146097 in
  let yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365 in
  let y0 = yoe + era * 400 in
  let doy = doe - (365 * yoe + yoe / 4 - yoe / 100) in
  let mp = (5 * doy + 2) / 153 in
  let dd = doy - (153 * mp + 2) / 5 + 1 in
  let mo = mp + (mp < 10 ? 3 : (0 - 9)) in
  let yy = y0 + (mo <= 2 ? 1 : 0) in
  let p1 = sw_app_u4(b, dst, pos, yy) in
  let p2 = sw_put_str_byte(b, dst, p1, 45) in
  let p3 = sw_app_u2(b, dst, p2, mo) in
  let p4 = sw_put_str_byte(b, dst, p3, 45) in
  let p5 = sw_app_u2(b, dst, p4, dd) in
  let p6 = sw_put_str_byte(b, dst, p5, 84) in
  let p7 = sw_app_u2(b, dst, p6, hh) in
  let p8 = sw_put_str_byte(b, dst, p7, 58) in
  let p9 = sw_app_u2(b, dst, p8, mm) in
  let p10 = sw_put_str_byte(b, dst, p9, 58) in
  let p11 = sw_app_u2(b, dst, p10, ss) in
  let p12 = sw_put_str_byte(b, dst, p11, 43) in
  let p13 = sw_app_u2(b, dst, p12, 0) in
  let p14 = sw_put_str_byte(b, dst, p13, 58) in
  sw_app_u2(b, dst, p14, 0);

// Parse strict "YYYY-MM-DDTHH:MM:SS+00:00" or "...Z" -> epoch seconds (or -1 on invalid)
effect(mmap)
fn sw_is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;

effect(mmap)
fn sw_d2(b:int, o:int) -> int =
  let c0 = sw_gb(b, o) in
  let c1 = sw_gb(b, o + 1) in
  (sw_is_digit(c0) == 0 || sw_is_digit(c1) == 0) ? (0 - 1) : ((c0 - 48) * 10 + (c1 - 48));

effect(mmap)
fn sw_d4(b:int, o:int) -> int =
  let hi = sw_d2(b, o) in
  let lo = sw_d2(b, o + 2) in
  (hi < 0 || lo < 0) ? (0 - 1) : (hi * 100 + lo);

effect(mmap)
fn sw_days_from_civil(y:int, m:int, d:int) -> int =
  let y1 = y - (m <= 2 ? 1 : 0) in
  let era = (y1 >= 0 ? y1 : (y1 - 399)) / 400 in
  let yoe = y1 - era * 400 in
  let m_adj = m + (m > 2 ? (0 - 3) : 9) in
  let doy = (153 * m_adj + 2) / 5 + d - 1 in
  let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy in
  era * 146097 + doe - 719468;

effect(mmap)
fn sw_parse_utc(b:int, off:int) -> int =
  let n = sw_cstr_len(b, off, 32) in
  (n != 25 && n != 20) ? (0 - 1) : (
    let yy = sw_d4(b, off) in
    let mo = sw_d2(b, off + 5) in
    let dd = sw_d2(b, off + 8) in
    let hh = sw_d2(b, off + 11) in
    let mm = sw_d2(b, off + 14) in
    let ss = sw_d2(b, off + 17) in
    let sep_ok =
      (sw_gb(b, off + 4) == 45 && sw_gb(b, off + 7) == 45 && sw_gb(b, off + 10) == 84 &&
       sw_gb(b, off + 13) == 58 && sw_gb(b, off + 16) == 58) ? 1 : 0 in
    let tz_ok = n == 20 ? (sw_gb(b, off + 19) == 90 ? 1 : 0) : (
      (sw_gb(b, off + 19) == 43 && sw_gb(b, off + 20) == 48 && sw_gb(b, off + 21) == 48 &&
       sw_gb(b, off + 22) == 58 && sw_gb(b, off + 23) == 48 && sw_gb(b, off + 24) == 48) ? 1 : 0) in
    (sep_ok == 0 || tz_ok == 0 || yy < 1970 || mo < 1 || mo > 12 || dd < 1 || dd > 31 ||
     hh < 0 || hh > 23 || mm < 0 || mm > 59 || ss < 0 || ss > 59) ? (0 - 1) :
    (sw_days_from_civil(yy, mo, dd) * 86400 + hh * 3600 + mm * 60 + ss));

effect(mmap, time)
fn sw_now_sec(b:int) -> int =
  let r = sys_clock_gettime(0, b + 26392) in
  r < 0 ? 0 : sw_rd64(b, 26392);

// Node table:
//   0="de"  target=159.195.219.244  allowed={159.195.219.244, 10.66.0.1}
//   1="fn"  target=77.42.85.107     allowed={77.42.85.107,    10.66.3.1}
//   2="ru1" target=77.222.63.16     allowed={77.222.63.16,    10.66.3.2}
//   3="ru2" target=77.222.43.243    allowed={77.222.43.243,   10.66.3.6}
// Constant offsets in 28928..30719 populated by sw_init_consts(b).

effect(mmap)
fn sw_put_s_de(b:int, o:int) -> int =
  let z0 = sw_sb(b, o, 100) in let z1 = sw_sb(b, o + 1, 101) in let z2 = sw_sb(b, o + 2, 0) in (z0 + z1 + z2) & 0;
effect(mmap)
fn sw_put_s_fn(b:int, o:int) -> int =
  let z0 = sw_sb(b, o, 102) in let z1 = sw_sb(b, o + 1, 110) in let z2 = sw_sb(b, o + 2, 0) in (z0 + z1 + z2) & 0;
effect(mmap)
fn sw_put_s_ru1(b:int, o:int) -> int =
  let z0 = sw_sb(b, o, 114) in let z1 = sw_sb(b, o + 1, 117) in let z2 = sw_sb(b, o + 2, 49) in let z3 = sw_sb(b, o + 3, 0) in (z0 + z1 + z2 + z3) & 0;
effect(mmap)
fn sw_put_s_ru2(b:int, o:int) -> int =
  let z0 = sw_sb(b, o, 114) in let z1 = sw_sb(b, o + 1, 117) in let z2 = sw_sb(b, o + 2, 50) in let z3 = sw_sb(b, o + 3, 0) in (z0 + z1 + z2 + z3) & 0;

effect(mmap)
fn sw_put_cstr(b:int, o:int, s:int, len:int) -> int =
  sw_put_cstr_impl(b, o, s, len);

effect(mmap)
fn sw_put_cstr_impl(b:int, o:int, s:int, len:int) -> int =
  let z = sw_wr64(b, 28680, o) in
  let z2 = sw_wr64(b, 28688, s) in
  let z3 = sw_wr64(b, 28696, len) in
  (z + z2 + z3) & 0;

// Helper to write literal strings into arena cleanly via sys_write? No, byte-by-byte helpers for paths/IPs:
effect(mmap)
fn sw_w_ip_de_pub(b:int, o:int) -> int = // "159.195.219.244"
  let p = sw_put_str_byte(b, o, 0, 49) in let p = sw_put_str_byte(b, o, p, 53) in let p = sw_put_str_byte(b, o, p, 57) in
  let p = sw_put_str_byte(b, o, p, 46) in let p = sw_put_str_byte(b, o, p, 49) in let p = sw_put_str_byte(b, o, p, 57) in
  let p = sw_put_str_byte(b, o, p, 53) in let p = sw_put_str_byte(b, o, p, 46) in let p = sw_put_str_byte(b, o, p, 50) in
  let p = sw_put_str_byte(b, o, p, 49) in let p = sw_put_str_byte(b, o, p, 57) in let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 50) in let p = sw_put_str_byte(b, o, p, 52) in let p = sw_put_str_byte(b, o, p, 52) in
  sw_sb(b, o + p, 0) & 0;

effect(mmap)
fn sw_w_ip_de_wg(b:int, o:int) -> int = // "10.66.0.1"
  let p = sw_put_str_byte(b, o, 0, 49) in let p = sw_put_str_byte(b, o, p, 48) in let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 54) in let p = sw_put_str_byte(b, o, p, 54) in let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 48) in let p = sw_put_str_byte(b, o, p, 46) in let p = sw_put_str_byte(b, o, p, 49) in
  sw_sb(b, o + p, 0) & 0;

effect(mmap)
fn sw_w_ip_de_wg2(b:int, o:int) -> int = // "10.67.0.1" (ru2 wireguard peer IP for de)
  let p = sw_put_str_byte(b, o, 0, 49) in let p = sw_put_str_byte(b, o, p, 48) in let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 54) in let p = sw_put_str_byte(b, o, p, 55) in let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 48) in let p = sw_put_str_byte(b, o, p, 46) in let p = sw_put_str_byte(b, o, p, 49) in
  sw_sb(b, o + p, 0) & 0;

effect(mmap)
fn sw_w_ip_fn_pub(b:int, o:int) -> int = // "77.42.85.107"
  let p = sw_put_str_byte(b, o, 0, 55) in let p = sw_put_str_byte(b, o, p, 55) in let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 52) in let p = sw_put_str_byte(b, o, p, 50) in let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 56) in let p = sw_put_str_byte(b, o, p, 53) in let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 49) in let p = sw_put_str_byte(b, o, p, 48) in let p = sw_put_str_byte(b, o, p, 55) in
  sw_sb(b, o + p, 0) & 0;

effect(mmap)
fn sw_w_ip_fn_wg(b:int, o:int) -> int = // "10.66.3.1"
  let p = sw_put_str_byte(b, o, 0, 49) in let p = sw_put_str_byte(b, o, p, 48) in let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 54) in let p = sw_put_str_byte(b, o, p, 54) in let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 51) in let p = sw_put_str_byte(b, o, p, 46) in let p = sw_put_str_byte(b, o, p, 49) in
  sw_sb(b, o + p, 0) & 0;

effect(mmap)
fn sw_w_ip_ru1_pub(b:int, o:int) -> int = // "77.222.63.16"
  let p = sw_put_str_byte(b, o, 0, 55) in let p = sw_put_str_byte(b, o, p, 55) in let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 50) in let p = sw_put_str_byte(b, o, p, 50) in let p = sw_put_str_byte(b, o, p, 50) in
  let p = sw_put_str_byte(b, o, p, 46) in let p = sw_put_str_byte(b, o, p, 54) in let p = sw_put_str_byte(b, o, p, 51) in
  let p = sw_put_str_byte(b, o, p, 46) in let p = sw_put_str_byte(b, o, p, 49) in let p = sw_put_str_byte(b, o, p, 54) in
  sw_sb(b, o + p, 0) & 0;

effect(mmap)
fn sw_w_ip_ru1_wg(b:int, o:int) -> int = // "10.66.3.2"
  let p = sw_put_str_byte(b, o, 0, 49) in let p = sw_put_str_byte(b, o, p, 48) in let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 54) in let p = sw_put_str_byte(b, o, p, 54) in let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 51) in let p = sw_put_str_byte(b, o, p, 46) in let p = sw_put_str_byte(b, o, p, 50) in
  sw_sb(b, o + p, 0) & 0;

effect(mmap)
fn sw_w_ip_ru2_pub(b:int, o:int) -> int = // "77.222.43.243"
  let p = sw_put_str_byte(b, o, 0, 55) in let p = sw_put_str_byte(b, o, p, 55) in let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 50) in let p = sw_put_str_byte(b, o, p, 50) in let p = sw_put_str_byte(b, o, p, 50) in
  let p = sw_put_str_byte(b, o, p, 46) in let p = sw_put_str_byte(b, o, p, 52) in let p = sw_put_str_byte(b, o, p, 51) in
  let p = sw_put_str_byte(b, o, p, 46) in let p = sw_put_str_byte(b, o, p, 50) in let p = sw_put_str_byte(b, o, p, 52) in
  let p = sw_put_str_byte(b, o, p, 51) in
  sw_sb(b, o + p, 0) & 0;

effect(mmap)
fn sw_w_ip_ru2_wg(b:int, o:int) -> int = // "10.66.3.6"
  let p = sw_put_str_byte(b, o, 0, 49) in let p = sw_put_str_byte(b, o, p, 48) in let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 54) in let p = sw_put_str_byte(b, o, p, 54) in let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 51) in let p = sw_put_str_byte(b, o, p, 46) in let p = sw_put_str_byte(b, o, p, 54) in
  sw_sb(b, o + p, 0) & 0;

effect(mmap)
fn sw_node_name_off(idx:int) -> int =
  idx == 0 ? 28928 : (idx == 1 ? 28936 : (idx == 2 ? 28944 : 28952));

effect(mmap)
fn sw_node_pub_off(idx:int) -> int =
  idx == 0 ? 28960 : (idx == 1 ? 29024 : (idx == 2 ? 29088 : 29152));

effect(mmap)
fn sw_node_wg_off(idx:int) -> int =
  idx == 0 ? 28992 : (idx == 1 ? 29056 : (idx == 2 ? 29120 : 29184));

effect(mmap)
fn sw_node_id(b:int, off:int) -> int =
  sw_streq(b, off, 28928, 16) != 0 ? 0 : (
  sw_streq(b, off, 28936, 16) != 0 ? 1 : (
  sw_streq(b, off, 28944, 16) != 0 ? 2 : (
  sw_streq(b, off, 28952, 16) != 0 ? 3 : (0 - 1))));

effect(mmap)
fn sw_ip_matches_node(b:int, ip_off:int, idx:int) -> int =
  (idx < 0 || idx > 3) ? 0 : (
    (sw_streq(b, ip_off, sw_node_pub_off(idx), 32) != 0 ||
     sw_streq(b, ip_off, sw_node_wg_off(idx), 32) != 0 ||
     (idx == 0 && sw_streq(b, ip_off, 29216, 32) != 0)) ? 1 : 0);

effect(mmap)
fn sw_init_consts(b:int) -> int =
  let z0 = sw_put_s_de(b, 28928) in
  let z1 = sw_put_s_fn(b, 28936) in
  let z2 = sw_put_s_ru1(b, 28944) in
  let z3 = sw_put_s_ru2(b, 28952) in
  let z4 = sw_w_ip_de_pub(b, 28960) in
  let z5 = sw_w_ip_de_wg(b, 28992) in
  let z6 = sw_w_ip_fn_pub(b, 29024) in
  let z7 = sw_w_ip_fn_wg(b, 29056) in
  let z8 = sw_w_ip_ru1_pub(b, 29088) in
  let z9 = sw_w_ip_ru1_wg(b, 29120) in
  let z10 = sw_w_ip_ru2_pub(b, 29152) in
  let z11 = sw_w_ip_ru2_wg(b, 29184) in
  let z12 = sw_w_ip_de_wg2(b, 29216) in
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
effect(mmap)
fn sw_ipv4_parse_step(b:int, i:int) -> int =
  let ok = sw_rd64(b, 28720) in
  ok == 0 ? b : (
    let off = sw_rd64(b, 28728) in
    let c = sw_gb(b, off + i) in
    let oct = sw_rd64(b, 28736) in
    let val = sw_rd64(b, 28744) in
    let digs = sw_rd64(b, 28752) in
    c == 46 ? (
      (digs == 0 || oct >= 3 || val > 255) ?
        (let z = sw_wr64(b, 28720, 0) in b + (z & 0)) :
        (let z0 = sw_wr64(b, 28736, oct + 1) in
         let z1 = sw_wr64(b, 28744, 0) in
         let z2 = sw_wr64(b, 28752, 0) in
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

effect(mmap)
fn sw_ipv4_valid(b:int, off:int) -> int =
  let n = sw_cstr_len(b, off, 32) in
  (n < 7 || n > 15) ? 0 : (
    let z0 = sw_wr64(b, 28720, 1) in
    let z1 = sw_wr64(b, 28728, off) in
    let z2 = sw_wr64(b, 28736, 0) in
    let z3 = sw_wr64(b, 28744, 0) in
    let z4 = sw_wr64(b, 28752, 0) in
    let b1 = iterate(sw_ipv4_parse_step, n, b + ((z0 + z1 + z2 + z3 + z4) & 0)) in
    (sw_rd64(b1, 28720) != 0 && sw_rd64(b1, 28736) == 3 &&
     sw_rd64(b1, 28752) > 0 && sw_rd64(b1, 28744) <= 255) ? 1 : 0);

// Convert dotted-quad IPv4 cstr to 4 bytes at dst (assumes sw_ipv4_valid==1)
effect(mmap)
fn sw_ipv4_to_bytes_step(b:int, i:int) -> int =
  let off = sw_rd64(b, 28728) in
  let dst = sw_rd64(b, 28736) in
  let oct = sw_rd64(b, 28744) in
  let val = sw_rd64(b, 28752) in
  let c = sw_gb(b, off + i) in
  c == 46 ? (
    let z0 = sw_sb(b, dst + oct, val) in
    let z1 = sw_wr64(b, 28744, oct + 1) in
    let z2 = sw_wr64(b, 28752, 0) in
    b + ((z0 + z1 + z2) & 0)
  ) : (
    let z0 = sw_wr64(b, 28752, val * 10 + (c - 48)) in
    b + (z0 & 0));

effect(mmap)
fn sw_ipv4_to_bytes(b:int, off:int, dst:int) -> int =
  let n = sw_cstr_len(b, off, 32) in
  let z0 = sw_wr64(b, 28728, off) in
  let z1 = sw_wr64(b, 28736, dst) in
  let z2 = sw_wr64(b, 28744, 0) in
  let z3 = sw_wr64(b, 28752, 0) in
  let b1 = iterate(sw_ipv4_to_bytes_step, n, b + ((z0 + z1 + z2 + z3) & 0)) in
  sw_sb(b1, dst + 3, sw_rd64(b1, 28752)) & 0;

// Fail-closed hard_down policy matching Python 1:1
effect(mmap)
fn sw_calc_hard_down(ports_hard_down:int, hb_known:int, hb_fresh:int) -> int =
  (ports_hard_down != 0 && hb_known != 0 && hb_fresh == 0) ? 1 : 0;

// Read /proc/self/environ into 0..16383
effect(mmap, openat, read, close)
fn sw_read_environ(b:int) -> int =
  let fd = sys_openat(0 - 100, b + 29248, 524288, 0) in
  fd < 0 ? 0 : (
    let n = sys_read(fd, b, 16382) in
    let cl = sys_close(fd + (n & 0)) in
    n <= 0 ? (0 + (cl & 0)) : (
      let z0 = sw_sb(b, n, 0) in
      let z1 = sw_sb(b, n + 1, 0) in
      n + ((cl + z0 + z1) & 0)));

// Scan NUL-separated environ buffer [0..env_len) for key_off (ending in '=') and copy value to dst_off
effect(mmap)
fn sw_env_find_step(b:int, i:int) -> int =
  let found = sw_rd64(b, 28720) in
  found != 0 ? b : (
    let env_len = sw_rd64(b, 28728) in
    let pos = sw_rd64(b, 28736) in
    pos >= env_len ? (let z = sw_wr64(b, 28720, 2) in b + (z & 0)) : (
      let key_off = sw_rd64(b, 28744) in
      let key_len = sw_rd64(b, 28752) in
      let dst_off = sw_rd64(b, 28760) in
      let max_val = sw_rd64(b, 28768) in
      let elen = sw_cstr_len(b, pos, env_len - pos + 1) in
      let m = sw_starts_with(b, pos, elen, key_off, key_len) in
      m != 0 ? (
        let vlen = elen - key_len in
        let cplen = vlen < max_val - 1 ? vlen : (max_val - 1) in
        let z0 = sw_copy(b, dst_off, pos + key_len, cplen) in
        let z1 = sw_sb(b, dst_off + cplen, 0) in
        let z2 = sw_wr64(b, 28720, 1) in
        b + ((z0 + z1 + z2) & 0)
      ) : (
        let z = sw_wr64(b, 28736, pos + elen + 1) in
        b + (z & 0))));

effect(mmap)
fn sw_env_get(b:int, env_len:int, key_off:int, key_len:int, dst_off:int, max_val:int) -> int =
  let z0 = sw_sb(b, dst_off, 0) in
  let z1 = sw_wr64(b, 28720, 0) in
  let z2 = sw_wr64(b, 28728, env_len) in
  let z3 = sw_wr64(b, 28736, 0) in
  let z4 = sw_wr64(b, 28744, key_off) in
  let z5 = sw_wr64(b, 28752, key_len) in
  let z6 = sw_wr64(b, 28760, dst_off) in
  let z7 = sw_wr64(b, 28768, max_val) in
  let b1 = iterate(sw_env_find_step, 512, b + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) & 0)) in
  sw_rd64(b1, 28720) == 1 ? 1 : 0;

// Whitespace splitter helper: copy token N (0-based) from src_off into dst_off, return token count
effect(mmap)
fn sw_is_ws(c:int) -> int = (c == 32 || c == 9 || c == 10 || c == 13) ? 1 : 0;

effect(mmap)
fn sw_split_step(b:int, i:int) -> int =
  let src = sw_rd64(b, 28728) in
  let c = sw_gb(b, src + i) in
  let in_tok = sw_rd64(b, 28736) in
  let cnt = sw_rd64(b, 28744) in
  let target_tok = sw_rd64(b, 28752) in
  let dst = sw_rd64(b, 28760) in
  let dlen = sw_rd64(b, 28768) in
  let max_d = sw_rd64(b, 28776) in
  sw_is_ws(c) != 0 ? (
    in_tok != 0 ? (let z = sw_wr64(b, 28736, 0) in b + (z & 0)) : b
  ) : (
    in_tok == 0 ? (
      let ncnt = cnt + 1 in
      let z0 = sw_wr64(b, 28736, 1) in
      let z1 = sw_wr64(b, 28744, ncnt) in
      (cnt == target_tok && dlen < max_d - 1) ? (
        let z2 = sw_sb(b, dst + dlen, c) in
        let z3 = sw_wr64(b, 28768, dlen + 1) in
        b + ((z0 + z1 + z2 + z3) & 0)
      ) : b + ((z0 + z1) & 0)
    ) : (
      (cnt - 1 == target_tok && dlen < max_d - 1) ? (
        let z2 = sw_sb(b, dst + dlen, c) in
        let z3 = sw_wr64(b, 28768, dlen + 1) in
        b + ((z2 + z3) & 0)
      ) : b));

effect(mmap)
fn sw_split_token(b:int, src:int, max_src:int, target_tok:int, dst:int, max_d:int) -> int =
  let n = sw_cstr_len(b, src, max_src) in
  let z0 = sw_sb(b, dst, 0) in
  let z1 = sw_wr64(b, 28728, src) in
  let z2 = sw_wr64(b, 28736, 0) in
  let z3 = sw_wr64(b, 28744, 0) in
  let z4 = sw_wr64(b, 28752, target_tok) in
  let z5 = sw_wr64(b, 28760, dst) in
  let z6 = sw_wr64(b, 28768, 0) in
  let z7 = sw_wr64(b, 28776, max_d) in
  let b1 = iterate(sw_split_step, n, b + ((z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7) & 0)) in
  let dlen = sw_rd64(b1, 28768) in
  let z8 = sw_sb(b1, dst + dlen, 0) in
  sw_rd64(b1, 28744) + (z8 & 0);

// Minimal exact JSON parser for {"nodes":{"<node>":{"last_seen_utc":"...","source_ipv4":"..."}},"schema_version":1}
// Searches for "\"<key>\":" inside [buf_off..buf_off+buf_len) and extracts string value into dst_off.
effect(mmap)
fn sw_find_sub_step(b:int, i:int) -> int =
  let found = sw_rd64(b, 28784) in
  found >= 0 ? b : (
    let hay = sw_rd64(b, 28792) in
    let hlen = sw_rd64(b, 28800) in
    let pat = sw_rd64(b, 28808) in
    let plen = sw_rd64(b, 28816) in
    sw_starts_with(b, hay + i, hlen - i, pat, plen) != 0 ?
      (let z = sw_wr64(b, 28784, i) in b + (z & 0)) : b);

effect(mmap)
fn sw_find_sub(b:int, hay:int, hlen:int, pat:int, plen:int) -> int =
  hlen < plen ? (0 - 1) : (
    let z0 = sw_wr64(b, 28784, 0 - 1) in
    let z1 = sw_wr64(b, 28792, hay) in
    let z2 = sw_wr64(b, 28800, hlen) in
    let z3 = sw_wr64(b, 28808, pat) in
    let z4 = sw_wr64(b, 28816, plen) in
    let b1 = iterate(sw_find_sub_step, hlen - plen + 1, b + ((z0 + z1 + z2 + z3 + z4) & 0)) in
    sw_rd64(b1, 28784));

effect(mmap)
fn sw_copy_until_quote_step(b:int, i:int) -> int =
  let done = sw_rd64(b, 28784) in
  done != 0 ? b : (
    let src = sw_rd64(b, 28792) in
    let dst = sw_rd64(b, 28800) in
    let c = sw_gb(b, src + i) in
    c == 34 || c == 0 ?
      (let z0 = sw_sb(b, dst + i, 0) in let z1 = sw_wr64(b, 28784, 1) in b + ((z0 + z1) & 0)) :
      (let z0 = sw_sb(b, dst + i, c) in b + (z0 & 0)));

effect(mmap)
fn sw_copy_json_str(b:int, start_off:int, max_len:int, dst_off:int) -> int =
  let z0 = sw_sb(b, dst_off, 0) in
  let z1 = sw_wr64(b, 28784, 0) in
  let z2 = sw_wr64(b, 28792, start_off) in
  let z3 = sw_wr64(b, 28800, dst_off) in
  let b1 = iterate(sw_copy_until_quote_step, max_len - 1, b + ((z0 + z1 + z2 + z3) & 0)) in
  sw_rd64(b1, 28784) == 1 ? sw_cstr_len(b1, dst_off, max_len) : (0 - 1);

// Extract string value of JSON field key inside [obj_off..obj_off+obj_len)
effect(mmap)
fn sw_extract_json_field(b:int, obj_off:int, obj_len:int, key_off:int, key_len:int, dst_off:int, max_len:int) -> int =
  let p = sw_find_sub(b, obj_off, obj_len, key_off, key_len) in
  p < 0 ? (0 - 1) : (
    let q0 = sw_find_sub(b, obj_off + p + key_len, obj_len - p - key_len, 29712, 1) in
    q0 < 0 ? (0 - 1) : (
      let vstart = obj_off + p + key_len + q0 + 1 in
      sw_copy_json_str(b, vstart, max_len, dst_off)));

// Load one node record from [17408..17408+slen) into slot idx (26688 + idx*128)
// Returns 0=ok/absent, -1=invalid
effect(mmap)
fn sw_load_node_slot(b:int, slen:int, idx:int) -> int =
  let slot = 26688 + idx * 128 in
  let z0 = sw_wr64(b, slot, 0) in
  let noff = sw_node_name_off(idx) in
  let nlen = sw_cstr_len(b, noff, 16) in
  // Build "\"<node>\":{\"..." marker at 26432
  let m0 = sw_put_str_byte(b, 26432, 0, 34) in
  let m1 = sw_app_mem(b, 26432, m0, noff, nlen) in
  let m2 = sw_put_str_byte(b, 26432, m1, 34) in
  let m3 = sw_put_str_byte(b, 26432, m2, 58) in
  let p = sw_find_sub(b, 17408, slen, 26432, m3) in
  p < 0 ? (0 + (z0 & 0)) : (
    let after = 17408 + p + m3 in
    let rem = slen - p - m3 in
    let end_p = sw_find_sub(b, after, rem, 29720, 1) in
    end_p < 0 ? (0 - 1) : (
      // Key "\"source_ipv4\"" at 29728 (len 13), "\"last_seen_utc\"" at 29752 (len 15)
      let ip_len = sw_extract_json_field(b, after, end_p, 29728, 13, slot + 16, 48) in
      let ts_len = sw_extract_json_field(b, after, end_p, 29752, 15, slot + 64, 48) in
      (ip_len <= 0 || ts_len <= 0) ? (0 - 1) : (
        let ip_ok = sw_ip_matches_node(b, slot + 16, idx) in
        let ep = sw_parse_utc(b, slot + 64) in
        (ip_ok == 0 || ep < 0) ? (0 - 1) : (
          let z1 = sw_wr64(b, slot, 1) in
          let z2 = sw_wr64(b, slot + 8, ep) in
          0 + ((z1 + z2) & 0)))));

// Load state file /var/lib/serverguard-witness/heartbeats.json (returns 0=ok, -1=invalid)
effect(mmap, openat, read, close)
fn sw_load_state(b:int) -> int =
  let zc = sw_zero(b, 26688, 512) in
  let fd = sys_openat(0 - 100, b + 29312, 524288, 0) in
  fd < 0 ? (0 + (zc & 0)) : (
    let n = sys_read(fd, b + 17408, 4094) in
    let cl = sys_close(fd + (n & 0)) in
    n <= 0 ? ((0 - 1) + (cl & 0)) : (
      let zs = sw_sb(b, 17408 + n, 0) in
      let sv = sw_find_sub(b, 17408, n, 29776, 18) in // "\"schema_version\":1"
      let nd = sw_find_sub(b, 17408, n, 29808, 8) in  // "\"nodes\":"
      (sv < 0 || nd < 0) ? ((0 - 1) + ((cl + zs) & 0)) : (
        let r0 = sw_load_node_slot(b, n, 0) in
        let r1 = sw_load_node_slot(b, n, 1) in
        let r2 = sw_load_node_slot(b, n, 2) in
        let r3 = sw_load_node_slot(b, n, 3) in
        (r0 < 0 || r1 < 0 || r2 < 0 || r3 < 0) ? (0 - 1) : 0)));

// Serialize state with sorted keys into 21504.. and write atomically with fchmod 0600 + fsync + rename
effect(mmap)
fn sw_append_state_node(b:int, pos:int, idx:int, first_flag:int) -> int =
  let slot = 26688 + idx * 128 in
  sw_rd64(b, slot) == 0 ? pos : (
    let p0 = first_flag == 0 ? sw_put_str_byte(b, 21504, pos, 44) : pos in
    let p1 = sw_put_str_byte(b, 21504, p0, 34) in
    let p2 = sw_app_cstr(b, 21504, p1, sw_node_name_off(idx), 16) in
    let p3 = sw_put_str_byte(b, 21504, p2, 34) in
    let p4 = sw_put_str_byte(b, 21504, p3, 58) in
    let p5 = sw_put_str_byte(b, 21504, p4, 123) in
    let p6 = sw_app_mem(b, 21504, p5, 29752, 15) in // "\"last_seen_utc\""
    let p7 = sw_put_str_byte(b, 21504, p6, 58) in
    let p8 = sw_put_str_byte(b, 21504, p7, 34) in
    let p9 = sw_app_cstr(b, 21504, p8, slot + 64, 48) in
    let p10 = sw_put_str_byte(b, 21504, p9, 34) in
    let p11 = sw_put_str_byte(b, 21504, p10, 44) in
    let p12 = sw_app_mem(b, 21504, p11, 29728, 13) in // "\"source_ipv4\""
    let p13 = sw_put_str_byte(b, 21504, p12, 58) in
    let p14 = sw_put_str_byte(b, 21504, p13, 34) in
    let p15 = sw_app_cstr(b, 21504, p14, slot + 16, 48) in
    let p16 = sw_put_str_byte(b, 21504, p15, 34) in
    sw_put_str_byte(b, 21504, p16, 125));

effect(mmap, openat, write, close)
fn sw_save_state(b:int) -> int =
  let p0 = sw_put_str_byte(b, 21504, 0, 123) in
  let p1 = sw_app_mem(b, 21504, p0, 29808, 8) in // "\"nodes\":"
  let p2 = sw_put_str_byte(b, 21504, p1, 123) in
  let f0 = sw_rd64(b, 26688) != 0 ? 1 : 0 in
  let p3 = sw_append_state_node(b, p2, 0, 1) in
  let f1 = (f0 != 0 || sw_rd64(b, 26816) != 0) ? 1 : 0 in
  let p4 = sw_append_state_node(b, p3, 1, f0 == 0 ? 1 : 0) in
  let f2 = (f1 != 0 || sw_rd64(b, 26944) != 0) ? 1 : 0 in
  let p5 = sw_append_state_node(b, p4, 2, f1 == 0 ? 1 : 0) in
  let p6 = sw_append_state_node(b, p5, 3, f2 == 0 ? 1 : 0) in
  let p7 = sw_put_str_byte(b, 21504, p6, 125) in
  let p8 = sw_put_str_byte(b, 21504, p7, 44) in
  let p9 = sw_app_mem(b, 21504, p8, 29776, 18) in // "\"schema_version\":1"
  let p10 = sw_put_str_byte(b, 21504, p9, 125) in
  let plen = sw_put_str_byte(b, 21504, p10, 10) in
  let u0 = sys_unlinkat(0 - 100, b + 29440, 0) in
  let fd = sys_openat(0 - 100, b + 29440, 1 | 64 | 128 | 524288, 384) in
  fd < 0 ? ((0 - 1) + (u0 & 0)) : (
    let w = sys_write(fd, b + 21504, plen) in
    let fm = w == plen ? sys_fchmod(fd, 384) : (0 - 1) in
    let fs = fm == 0 ? sys_fsync(fd) : (0 - 1) in
    let cl = sys_close(fd + ((w + fm + fs) & 0)) in
    fs != 0 ? (let u1 = sys_unlinkat(0 - 100, b + 29440, 0) in (0 - 1) + ((cl + u1) & 0)) : (
      let rn = sys_rename(b + 29440, b + 29312) in
      rn != 0 ? (let u2 = sys_unlinkat(0 - 100, b + 29440, 0) in (0 - 1) + ((cl + u2) & 0)) : (0 + ((cl + rn) & 0))));

// Network probes: TCP 22 ("SSH-"), HTTP 80 ("HTTP/"), TLS 443 via openssl s_client ("HTTP/")
effect(mmap)
fn sw_set_sockaddr_ipv4(b:int, ip_off:int, port:int) -> int =
  let z0 = sw_zero(b, 26368, 16) in
  let z1 = sw_wr16_le(b, 26368, 2) in // AF_INET
  let z2 = sw_wr16_be(b, 26370, port) in
  let z3 = sw_ipv4_to_bytes(b, ip_off, 26372) in
  (z0 + z1 + z2 + z3) & 0;

effect(mmap, net_tcp)
fn sw_set_timeout_2s(b:int, fd:int) -> int =
  let z0 = sw_wr64(b, 26384, 2) in
  let z1 = sw_wr64(b, 26392, 0) in
  let r1 = sys_setsockopt(fd, 1, 20, b + 26384, 16) in // SO_RCVTIMEO
  let r2 = sys_setsockopt(fd, 1, 21, b + 26384, 16) in // SO_SNDTIMEO
  (z0 + z1 + r1 + r2) & 0;

effect(mmap, write, read, close, net_tcp)
fn sw_probe_tcp22(b:int, ip_off:int) -> int =
  let fd = sys_socket(2, 1, 0) in
  fd < 0 ? 0 : (
    let st = sw_set_timeout_2s(b, fd) in
    let sa = sw_set_sockaddr_ipv4(b, ip_off, 22) in
    let cr = sys_connect(fd, b + 26368 + ((st + sa) & 0), 16) in
    cr != 0 ? (let cl = sys_close(fd) in 0 + (cl & 0)) : (
      let n = sys_read(fd, b + 25600, 64) in
      let cl = sys_close(fd + (n & 0)) in
      (n >= 4 && sw_gb(b, 25600) == 83 && sw_gb(b, 25601) == 83 && sw_gb(b, 25602) == 72 && sw_gb(b, 25603) == 45) ? (1 + (cl & 0)) : (0 + (cl & 0))));

effect(mmap)
fn sw_build_http_head(b:int, ip_off:int) -> int =
  let p0 = sw_app_mem(b, 26112, 0, 29832, 23) in // "HEAD / HTTP/1.0\r\nHost: "
  let p1 = sw_app_cstr(b, 26112, p0, ip_off, 32) in
  sw_app_mem(b, 26112, p1, 29864, 23); // "\r\nConnection: close\r\n\r\n"

effect(mmap, write, read, close, net_tcp)
fn sw_probe_http80(b:int, ip_off:int) -> int =
  let fd = sys_socket(2, 1, 0) in
  fd < 0 ? 0 : (
    let st = sw_set_timeout_2s(b, fd) in
    let sa = sw_set_sockaddr_ipv4(b, ip_off, 80) in
    let cr = sys_connect(fd, b + 26368 + ((st + sa) & 0), 16) in
    cr != 0 ? (let cl = sys_close(fd) in 0 + (cl & 0)) : (
      let rlen = sw_build_http_head(b, ip_off) in
      let w = sys_write(fd, b + 26112, rlen) in
      w != rlen ? (let cl = sys_close(fd) in 0 + (cl & 0)) : (
        let n = sys_read(fd, b + 25600, 64) in
        let cl = sys_close(fd + (n & 0)) in
        (n >= 5 && sw_gb(b, 25600) == 72 && sw_gb(b, 25601) == 84 && sw_gb(b, 25602) == 84 && sw_gb(b, 25603) == 80 && sw_gb(b, 25604) == 47) ? (1 + (cl & 0)) : (0 + (cl & 0)))));

// TLS 443 probe via openssl s_client -quiet -connect <ip>:443
effect(mmap, openat, write, read, close, proc, net_tcp)
fn sw_probe_tls443(b:int, ip_off:int) -> int =
  let p_in = 30720 in
  let p_out = 30736 in
  let r1 = sys_pipe2(b + p_in, 0) in
  let r2 = sys_pipe2(b + p_out, 0) in
  (r1 != 0 || r2 != 0) ? 0 : (
    let in_r = sw_rd64(b, p_in) & 4294967295 in
    let in_w = (sw_rd64(b, p_in) >> 32) & 4294967295 in
    let out_r = sw_rd64(b, p_out) & 4294967295 in
    let out_w = (sw_rd64(b, p_out) >> 32) & 4294967295 in
    let ip_len = sw_cstr_len(b, ip_off, 32) in
    // Build "<ip>:443\0" at 30800
    let c0 = sw_app_mem(b, 30800, 0, ip_off, ip_len) in
    let c1 = sw_put_str_byte(b, 30800, c0, 58) in
    let c2 = sw_put_str_byte(b, 30800, c1, 52) in
    let c3 = sw_put_str_byte(b, 30800, c2, 52) in
    let c4 = sw_put_str_byte(b, 30800, c3, 51) in
    let zc = sw_sb(b, 30800 + c4, 0) in
    // argv at 30900
    let a0 = sw_wr64(b, 30900, b + 29504) in // "/usr/bin/openssl"
    let a1 = sw_wr64(b, 30908, b + 29904) in // "s_client"
    let a2 = sw_wr64(b, 30916, b + 29920) in // "-quiet"
    let a3 = sw_wr64(b, 30924, b + 29936) in // "-servername"
    let a4 = sw_wr64(b, 30932, b + ip_off) in
    let a5 = sw_wr64(b, 30940, b + 29952) in // "-connect"
    let a6 = sw_wr64(b, 30948, b + 30800) in
    let a7 = sw_wr64(b, 30956, 0) in
    let e0 = sw_wr64(b, 30968, 0) in
    let rlen = sw_build_http_head(b, ip_off) in
    let pid = sys_fork() + ((zc + a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 + e0) & 0) in
    pid < 0 ? 0 : (
      pid == 0 ? (
        let d0 = sys_dup2(in_r, 0) in
        let d1 = sys_dup2(out_w, 1) in
        let dn = sys_openat(0 - 100, b + 30000, 1, 0) in
        let d2 = dn >= 0 ? sys_dup2(dn, 2) : 0 in
        let cl1 = sys_close(in_r) in
        let cl2 = sys_close(in_w) in
        let cl3 = sys_close(out_r) in
        let cl4 = sys_close(out_w) in
        let ex = sys_execve(b + 29504, b + 30900, b + 30968 + ((d0 + d1 + d2 + cl1 + cl2 + cl3 + cl4) & 0)) in
        sys_exit(127 + (ex & 0))
      ) : (
        let cl1 = sys_close(in_r) in
        let cl2 = sys_close(out_w) in
        let w = sys_write(in_w, b + 26112, rlen) in
        let cl3 = sys_close(in_w + (w & 0)) in
        let st = sw_set_timeout_2s(b, out_r) in
        let n = sys_read(out_r, b + 25600, 64) in
        let cl4 = sys_close(out_r + ((n + st) & 0)) in
        let wr = sys_wait4(pid, b + 30760, 0, 0) in
        (n >= 5 && sw_gb(b, 25600) == 72 && sw_gb(b, 25601) == 84 && sw_gb(b, 25602) == 84 && sw_gb(b, 25603) == 80 && sw_gb(b, 25604) == 47) ? (1 + ((cl1 + cl2 + cl3 + cl4 + wr) & 0)) : (0 + ((cl1 + cl2 + cl3 + cl4 + wr) & 0)))));

// Helper: populate literal strings in 29504..30000 via compact byte writers
// (Generated cleanly by script below via sw_lit_* functions)
effect(mmap) fn sw_l_openssl(b:int) -> int =
  let o = 29504 in
  let p = sw_put_str_byte(b, o, 0, 47) in
  let p = sw_put_str_byte(b, o, p, 117) in
  let p = sw_put_str_byte(b, o, p, 115) in
  let p = sw_put_str_byte(b, o, p, 114) in
  let p = sw_put_str_byte(b, o, p, 47) in
  let p = sw_put_str_byte(b, o, p, 98) in
  let p = sw_put_str_byte(b, o, p, 105) in
  let p = sw_put_str_byte(b, o, p, 110) in
  let p = sw_put_str_byte(b, o, p, 47) in
  let p = sw_put_str_byte(b, o, p, 111) in
  let p = sw_put_str_byte(b, o, p, 112) in
  let p = sw_put_str_byte(b, o, p, 101) in
  let p = sw_put_str_byte(b, o, p, 110) in
  let p = sw_put_str_byte(b, o, p, 115) in
  let p = sw_put_str_byte(b, o, p, 115) in
  let p = sw_put_str_byte(b, o, p, 108) in
  sw_sb(b, o + p, 0) & 0;

effect(mmap) fn sw_l_hb(b:int) -> int =
  let o = 29600 in
  let p = sw_put_str_byte(b, o, 0, 104) in
  let p = sw_put_str_byte(b, o, p, 101) in
  let p = sw_put_str_byte(b, o, p, 97) in
  let p = sw_put_str_byte(b, o, p, 114) in
  let p = sw_put_str_byte(b, o, p, 116) in
  let p = sw_put_str_byte(b, o, p, 98) in
  let p = sw_put_str_byte(b, o, p, 101) in
  let p = sw_put_str_byte(b, o, p, 97) in
  let p = sw_put_str_byte(b, o, p, 116) in
  sw_sb(b, o + p, 0) & 0;

effect(mmap) fn sw_l_pr(b:int) -> int =
  let o = 29616 in
  let p = sw_put_str_byte(b, o, 0, 112) in
  let p = sw_put_str_byte(b, o, p, 114) in
  let p = sw_put_str_byte(b, o, p, 111) in
  let p = sw_put_str_byte(b, o, p, 98) in
  let p = sw_put_str_byte(b, o, p, 101) in
  sw_sb(b, o + p, 0) & 0;

effect(mmap) fn sw_l_env_cmd(b:int) -> int =
  let o = 29632 in
  let p = sw_put_str_byte(b, o, 0, 83) in
  let p = sw_put_str_byte(b, o, p, 83) in
  let p = sw_put_str_byte(b, o, p, 72) in
  let p = sw_put_str_byte(b, o, p, 95) in
  let p = sw_put_str_byte(b, o, p, 79) in
  let p = sw_put_str_byte(b, o, p, 82) in
  let p = sw_put_str_byte(b, o, p, 73) in
  let p = sw_put_str_byte(b, o, p, 71) in
  let p = sw_put_str_byte(b, o, p, 73) in
  let p = sw_put_str_byte(b, o, p, 78) in
  let p = sw_put_str_byte(b, o, p, 65) in
  let p = sw_put_str_byte(b, o, p, 76) in
  let p = sw_put_str_byte(b, o, p, 95) in
  let p = sw_put_str_byte(b, o, p, 67) in
  let p = sw_put_str_byte(b, o, p, 79) in
  let p = sw_put_str_byte(b, o, p, 77) in
  let p = sw_put_str_byte(b, o, p, 77) in
  let p = sw_put_str_byte(b, o, p, 65) in
  let p = sw_put_str_byte(b, o, p, 78) in
  let p = sw_put_str_byte(b, o, p, 68) in
  let p = sw_put_str_byte(b, o, p, 61) in
  sw_sb(b, o + p, 0) & 0;

effect(mmap) fn sw_l_env_conn(b:int) -> int =
  let o = 29664 in
  let p = sw_put_str_byte(b, o, 0, 83) in
  let p = sw_put_str_byte(b, o, p, 83) in
  let p = sw_put_str_byte(b, o, p, 72) in
  let p = sw_put_str_byte(b, o, p, 95) in
  let p = sw_put_str_byte(b, o, p, 67) in
  let p = sw_put_str_byte(b, o, p, 79) in
  let p = sw_put_str_byte(b, o, p, 78) in
  let p = sw_put_str_byte(b, o, p, 78) in
  let p = sw_put_str_byte(b, o, p, 69) in
  let p = sw_put_str_byte(b, o, p, 67) in
  let p = sw_put_str_byte(b, o, p, 84) in
  let p = sw_put_str_byte(b, o, p, 73) in
  let p = sw_put_str_byte(b, o, p, 79) in
  let p = sw_put_str_byte(b, o, p, 78) in
  let p = sw_put_str_byte(b, o, p, 61) in
  sw_sb(b, o + p, 0) & 0;

effect(mmap) fn sw_l_selftest(b:int) -> int =
  let o = 29696 in
  let p = sw_put_str_byte(b, o, 0, 45) in
  let p = sw_put_str_byte(b, o, p, 45) in
  let p = sw_put_str_byte(b, o, p, 115) in
  let p = sw_put_str_byte(b, o, p, 101) in
  let p = sw_put_str_byte(b, o, p, 108) in
  let p = sw_put_str_byte(b, o, p, 102) in
  let p = sw_put_str_byte(b, o, p, 116) in
  let p = sw_put_str_byte(b, o, p, 101) in
  let p = sw_put_str_byte(b, o, p, 115) in
  let p = sw_put_str_byte(b, o, p, 116) in
  sw_sb(b, o + p, 0) & 0;

effect(mmap) fn sw_l_dq(b:int) -> int =
  let o = 29712 in
  let p = sw_put_str_byte(b, o, 0, 34) in
  sw_sb(b, o + p, 0) & 0;

effect(mmap) fn sw_l_rb(b:int) -> int =
  let o = 29720 in
  let p = sw_put_str_byte(b, o, 0, 125) in
  sw_sb(b, o + p, 0) & 0;

effect(mmap) fn sw_l_k_ip(b:int) -> int =
  let o = 29728 in
  let p = sw_put_str_byte(b, o, 0, 34) in
  let p = sw_put_str_byte(b, o, p, 115) in
  let p = sw_put_str_byte(b, o, p, 111) in
  let p = sw_put_str_byte(b, o, p, 117) in
  let p = sw_put_str_byte(b, o, p, 114) in
  let p = sw_put_str_byte(b, o, p, 99) in
  let p = sw_put_str_byte(b, o, p, 101) in
  let p = sw_put_str_byte(b, o, p, 95) in
  let p = sw_put_str_byte(b, o, p, 105) in
  let p = sw_put_str_byte(b, o, p, 112) in
  let p = sw_put_str_byte(b, o, p, 118) in
  let p = sw_put_str_byte(b, o, p, 52) in
  let p = sw_put_str_byte(b, o, p, 34) in
  sw_sb(b, o + p, 0) & 0;

effect(mmap) fn sw_l_k_ts(b:int) -> int =
  let o = 29752 in
  let p = sw_put_str_byte(b, o, 0, 34) in
  let p = sw_put_str_byte(b, o, p, 108) in
  let p = sw_put_str_byte(b, o, p, 97) in
  let p = sw_put_str_byte(b, o, p, 115) in
  let p = sw_put_str_byte(b, o, p, 116) in
  let p = sw_put_str_byte(b, o, p, 95) in
  let p = sw_put_str_byte(b, o, p, 115) in
  let p = sw_put_str_byte(b, o, p, 101) in
  let p = sw_put_str_byte(b, o, p, 101) in
  let p = sw_put_str_byte(b, o, p, 110) in
  let p = sw_put_str_byte(b, o, p, 95) in
  let p = sw_put_str_byte(b, o, p, 117) in
  let p = sw_put_str_byte(b, o, p, 116) in
  let p = sw_put_str_byte(b, o, p, 99) in
  let p = sw_put_str_byte(b, o, p, 34) in
  sw_sb(b, o + p, 0) & 0;

effect(mmap) fn sw_l_k_sv(b:int) -> int =
  let o = 29776 in
  let p = sw_put_str_byte(b, o, 0, 34) in
  let p = sw_put_str_byte(b, o, p, 115) in
  let p = sw_put_str_byte(b, o, p, 99) in
  let p = sw_put_str_byte(b, o, p, 104) in
  let p = sw_put_str_byte(b, o, p, 101) in
  let p = sw_put_str_byte(b, o, p, 109) in
  let p = sw_put_str_byte(b, o, p, 97) in
  let p = sw_put_str_byte(b, o, p, 95) in
  let p = sw_put_str_byte(b, o, p, 118) in
  let p = sw_put_str_byte(b, o, p, 101) in
  let p = sw_put_str_byte(b, o, p, 114) in
  let p = sw_put_str_byte(b, o, p, 115) in
  let p = sw_put_str_byte(b, o, p, 105) in
  let p = sw_put_str_byte(b, o, p, 111) in
  let p = sw_put_str_byte(b, o, p, 110) in
  let p = sw_put_str_byte(b, o, p, 34) in
  let p = sw_put_str_byte(b, o, p, 58) in
  let p = sw_put_str_byte(b, o, p, 49) in
  sw_sb(b, o + p, 0) & 0;

effect(mmap) fn sw_l_k_nd(b:int) -> int =
  let o = 29808 in
  let p = sw_put_str_byte(b, o, 0, 34) in
  let p = sw_put_str_byte(b, o, p, 110) in
  let p = sw_put_str_byte(b, o, p, 111) in
  let p = sw_put_str_byte(b, o, p, 100) in
  let p = sw_put_str_byte(b, o, p, 101) in
  let p = sw_put_str_byte(b, o, p, 115) in
  let p = sw_put_str_byte(b, o, p, 34) in
  let p = sw_put_str_byte(b, o, p, 58) in
  sw_sb(b, o + p, 0) & 0;

effect(mmap) fn sw_l_http1(b:int) -> int =
  let o = 29832 in
  let p = sw_put_str_byte(b, o, 0, 72) in
  let p = sw_put_str_byte(b, o, p, 69) in
  let p = sw_put_str_byte(b, o, p, 65) in
  let p = sw_put_str_byte(b, o, p, 68) in
  let p = sw_put_str_byte(b, o, p, 32) in
  let p = sw_put_str_byte(b, o, p, 47) in
  let p = sw_put_str_byte(b, o, p, 32) in
  let p = sw_put_str_byte(b, o, p, 72) in
  let p = sw_put_str_byte(b, o, p, 84) in
  let p = sw_put_str_byte(b, o, p, 84) in
  let p = sw_put_str_byte(b, o, p, 80) in
  let p = sw_put_str_byte(b, o, p, 47) in
  let p = sw_put_str_byte(b, o, p, 49) in
  let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 48) in
  let p = sw_put_str_byte(b, o, p, 13) in
  let p = sw_put_str_byte(b, o, p, 10) in
  let p = sw_put_str_byte(b, o, p, 72) in
  let p = sw_put_str_byte(b, o, p, 111) in
  let p = sw_put_str_byte(b, o, p, 115) in
  let p = sw_put_str_byte(b, o, p, 116) in
  let p = sw_put_str_byte(b, o, p, 58) in
  let p = sw_put_str_byte(b, o, p, 32) in
  sw_sb(b, o + p, 0) & 0;

effect(mmap) fn sw_l_http2(b:int) -> int =
  let o = 29864 in
  let p = sw_put_str_byte(b, o, 0, 13) in
  let p = sw_put_str_byte(b, o, p, 10) in
  let p = sw_put_str_byte(b, o, p, 67) in
  let p = sw_put_str_byte(b, o, p, 111) in
  let p = sw_put_str_byte(b, o, p, 110) in
  let p = sw_put_str_byte(b, o, p, 110) in
  let p = sw_put_str_byte(b, o, p, 101) in
  let p = sw_put_str_byte(b, o, p, 99) in
  let p = sw_put_str_byte(b, o, p, 116) in
  let p = sw_put_str_byte(b, o, p, 105) in
  let p = sw_put_str_byte(b, o, p, 111) in
  let p = sw_put_str_byte(b, o, p, 110) in
  let p = sw_put_str_byte(b, o, p, 58) in
  let p = sw_put_str_byte(b, o, p, 32) in
  let p = sw_put_str_byte(b, o, p, 99) in
  let p = sw_put_str_byte(b, o, p, 108) in
  let p = sw_put_str_byte(b, o, p, 111) in
  let p = sw_put_str_byte(b, o, p, 115) in
  let p = sw_put_str_byte(b, o, p, 101) in
  let p = sw_put_str_byte(b, o, p, 13) in
  let p = sw_put_str_byte(b, o, p, 10) in
  let p = sw_put_str_byte(b, o, p, 13) in
  let p = sw_put_str_byte(b, o, p, 10) in
  sw_sb(b, o + p, 0) & 0;

effect(mmap) fn sw_l_sclient(b:int) -> int =
  let o = 29904 in
  let p = sw_put_str_byte(b, o, 0, 115) in
  let p = sw_put_str_byte(b, o, p, 95) in
  let p = sw_put_str_byte(b, o, p, 99) in
  let p = sw_put_str_byte(b, o, p, 108) in
  let p = sw_put_str_byte(b, o, p, 105) in
  let p = sw_put_str_byte(b, o, p, 101) in
  let p = sw_put_str_byte(b, o, p, 110) in
  let p = sw_put_str_byte(b, o, p, 116) in
  sw_sb(b, o + p, 0) & 0;

effect(mmap) fn sw_l_quiet(b:int) -> int =
  let o = 29920 in
  let p = sw_put_str_byte(b, o, 0, 45) in
  let p = sw_put_str_byte(b, o, p, 113) in
  let p = sw_put_str_byte(b, o, p, 117) in
  let p = sw_put_str_byte(b, o, p, 105) in
  let p = sw_put_str_byte(b, o, p, 101) in
  let p = sw_put_str_byte(b, o, p, 116) in
  sw_sb(b, o + p, 0) & 0;

effect(mmap) fn sw_l_sn(b:int) -> int =
  let o = 29936 in
  let p = sw_put_str_byte(b, o, 0, 45) in
  let p = sw_put_str_byte(b, o, p, 115) in
  let p = sw_put_str_byte(b, o, p, 101) in
  let p = sw_put_str_byte(b, o, p, 114) in
  let p = sw_put_str_byte(b, o, p, 118) in
  let p = sw_put_str_byte(b, o, p, 101) in
  let p = sw_put_str_byte(b, o, p, 114) in
  let p = sw_put_str_byte(b, o, p, 110) in
  let p = sw_put_str_byte(b, o, p, 97) in
  let p = sw_put_str_byte(b, o, p, 109) in
  let p = sw_put_str_byte(b, o, p, 101) in
  sw_sb(b, o + p, 0) & 0;

effect(mmap) fn sw_l_conn(b:int) -> int =
  let o = 29952 in
  let p = sw_put_str_byte(b, o, 0, 45) in
  let p = sw_put_str_byte(b, o, p, 99) in
  let p = sw_put_str_byte(b, o, p, 111) in
  let p = sw_put_str_byte(b, o, p, 110) in
  let p = sw_put_str_byte(b, o, p, 110) in
  let p = sw_put_str_byte(b, o, p, 101) in
  let p = sw_put_str_byte(b, o, p, 99) in
  let p = sw_put_str_byte(b, o, p, 116) in
  sw_sb(b, o + p, 0) & 0;

effect(mmap) fn sw_lit_hb_ok_prefix(b:int, dst:int, pos:int) -> int =
  let p = sw_put_str_byte(b, dst, pos, 123) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 104) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 97) in
  let p = sw_put_str_byte(b, dst, p, 114) in
  let p = sw_put_str_byte(b, dst, p, 116) in
  let p = sw_put_str_byte(b, dst, p, 98) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 97) in
  let p = sw_put_str_byte(b, dst, p, 116) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 58) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 97) in
  let p = sw_put_str_byte(b, dst, p, 99) in
  let p = sw_put_str_byte(b, dst, p, 99) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 112) in
  let p = sw_put_str_byte(b, dst, p, 116) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 100) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 44) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 110) in
  let p = sw_put_str_byte(b, dst, p, 111) in
  let p = sw_put_str_byte(b, dst, p, 100) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 58) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  p;

effect(mmap) fn sw_lit_hb_ok_mid(b:int, dst:int, pos:int) -> int =
  let p = sw_put_str_byte(b, dst, pos, 34) in
  let p = sw_put_str_byte(b, dst, p, 44) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 115) in
  let p = sw_put_str_byte(b, dst, p, 99) in
  let p = sw_put_str_byte(b, dst, p, 104) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 109) in
  let p = sw_put_str_byte(b, dst, p, 97) in
  let p = sw_put_str_byte(b, dst, p, 95) in
  let p = sw_put_str_byte(b, dst, p, 118) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 114) in
  let p = sw_put_str_byte(b, dst, p, 115) in
  let p = sw_put_str_byte(b, dst, p, 105) in
  let p = sw_put_str_byte(b, dst, p, 111) in
  let p = sw_put_str_byte(b, dst, p, 110) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 58) in
  let p = sw_put_str_byte(b, dst, p, 49) in
  let p = sw_put_str_byte(b, dst, p, 44) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 115) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 110) in
  let p = sw_put_str_byte(b, dst, p, 95) in
  let p = sw_put_str_byte(b, dst, p, 97) in
  let p = sw_put_str_byte(b, dst, p, 116) in
  let p = sw_put_str_byte(b, dst, p, 95) in
  let p = sw_put_str_byte(b, dst, p, 117) in
  let p = sw_put_str_byte(b, dst, p, 116) in
  let p = sw_put_str_byte(b, dst, p, 99) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 58) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  p;

effect(mmap) fn sw_lit_pr_1(b:int, dst:int, pos:int) -> int =
  let p = sw_put_str_byte(b, dst, pos, 123) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 97) in
  let p = sw_put_str_byte(b, dst, p, 110) in
  let p = sw_put_str_byte(b, dst, p, 121) in
  let p = sw_put_str_byte(b, dst, p, 95) in
  let p = sw_put_str_byte(b, dst, p, 114) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 97) in
  let p = sw_put_str_byte(b, dst, p, 99) in
  let p = sw_put_str_byte(b, dst, p, 104) in
  let p = sw_put_str_byte(b, dst, p, 97) in
  let p = sw_put_str_byte(b, dst, p, 98) in
  let p = sw_put_str_byte(b, dst, p, 108) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 58) in
  p;

effect(mmap) fn sw_lit_pr_2(b:int, dst:int, pos:int) -> int =
  let p = sw_put_str_byte(b, dst, pos, 44) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 97) in
  let p = sw_put_str_byte(b, dst, p, 116) in
  let p = sw_put_str_byte(b, dst, p, 116) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 109) in
  let p = sw_put_str_byte(b, dst, p, 112) in
  let p = sw_put_str_byte(b, dst, p, 116) in
  let p = sw_put_str_byte(b, dst, p, 115) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 58) in
  let p = sw_put_str_byte(b, dst, p, 50) in
  let p = sw_put_str_byte(b, dst, p, 44) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 99) in
  let p = sw_put_str_byte(b, dst, p, 104) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 99) in
  let p = sw_put_str_byte(b, dst, p, 107) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 100) in
  let p = sw_put_str_byte(b, dst, p, 95) in
  let p = sw_put_str_byte(b, dst, p, 97) in
  let p = sw_put_str_byte(b, dst, p, 116) in
  let p = sw_put_str_byte(b, dst, p, 95) in
  let p = sw_put_str_byte(b, dst, p, 117) in
  let p = sw_put_str_byte(b, dst, p, 116) in
  let p = sw_put_str_byte(b, dst, p, 99) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 58) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  p;

effect(mmap) fn sw_lit_pr_3(b:int, dst:int, pos:int) -> int =
  let p = sw_put_str_byte(b, dst, pos, 34) in
  let p = sw_put_str_byte(b, dst, p, 44) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 104) in
  let p = sw_put_str_byte(b, dst, p, 97) in
  let p = sw_put_str_byte(b, dst, p, 114) in
  let p = sw_put_str_byte(b, dst, p, 100) in
  let p = sw_put_str_byte(b, dst, p, 95) in
  let p = sw_put_str_byte(b, dst, p, 100) in
  let p = sw_put_str_byte(b, dst, p, 111) in
  let p = sw_put_str_byte(b, dst, p, 119) in
  let p = sw_put_str_byte(b, dst, p, 110) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 58) in
  p;

effect(mmap) fn sw_lit_pr_4(b:int, dst:int, pos:int) -> int =
  let p = sw_put_str_byte(b, dst, pos, 44) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 104) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 97) in
  let p = sw_put_str_byte(b, dst, p, 114) in
  let p = sw_put_str_byte(b, dst, p, 116) in
  let p = sw_put_str_byte(b, dst, p, 98) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 97) in
  let p = sw_put_str_byte(b, dst, p, 116) in
  let p = sw_put_str_byte(b, dst, p, 95) in
  let p = sw_put_str_byte(b, dst, p, 97) in
  let p = sw_put_str_byte(b, dst, p, 103) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 95) in
  let p = sw_put_str_byte(b, dst, p, 115) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 99) in
  let p = sw_put_str_byte(b, dst, p, 111) in
  let p = sw_put_str_byte(b, dst, p, 110) in
  let p = sw_put_str_byte(b, dst, p, 100) in
  let p = sw_put_str_byte(b, dst, p, 115) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 58) in
  p;

effect(mmap) fn sw_lit_pr_5(b:int, dst:int, pos:int) -> int =
  let p = sw_put_str_byte(b, dst, pos, 44) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 104) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 97) in
  let p = sw_put_str_byte(b, dst, p, 114) in
  let p = sw_put_str_byte(b, dst, p, 116) in
  let p = sw_put_str_byte(b, dst, p, 98) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 97) in
  let p = sw_put_str_byte(b, dst, p, 116) in
  let p = sw_put_str_byte(b, dst, p, 95) in
  let p = sw_put_str_byte(b, dst, p, 102) in
  let p = sw_put_str_byte(b, dst, p, 114) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 115) in
  let p = sw_put_str_byte(b, dst, p, 104) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 58) in
  p;

effect(mmap) fn sw_lit_pr_6(b:int, dst:int, pos:int) -> int =
  let p = sw_put_str_byte(b, dst, pos, 44) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 104) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 97) in
  let p = sw_put_str_byte(b, dst, p, 114) in
  let p = sw_put_str_byte(b, dst, p, 116) in
  let p = sw_put_str_byte(b, dst, p, 98) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 97) in
  let p = sw_put_str_byte(b, dst, p, 116) in
  let p = sw_put_str_byte(b, dst, p, 95) in
  let p = sw_put_str_byte(b, dst, p, 102) in
  let p = sw_put_str_byte(b, dst, p, 114) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 115) in
  let p = sw_put_str_byte(b, dst, p, 104) in
  let p = sw_put_str_byte(b, dst, p, 95) in
  let p = sw_put_str_byte(b, dst, p, 115) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 99) in
  let p = sw_put_str_byte(b, dst, p, 111) in
  let p = sw_put_str_byte(b, dst, p, 110) in
  let p = sw_put_str_byte(b, dst, p, 100) in
  let p = sw_put_str_byte(b, dst, p, 115) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 58) in
  let p = sw_put_str_byte(b, dst, p, 57) in
  let p = sw_put_str_byte(b, dst, p, 48) in
  let p = sw_put_str_byte(b, dst, p, 44) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 104) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 97) in
  let p = sw_put_str_byte(b, dst, p, 114) in
  let p = sw_put_str_byte(b, dst, p, 116) in
  let p = sw_put_str_byte(b, dst, p, 98) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 97) in
  let p = sw_put_str_byte(b, dst, p, 116) in
  let p = sw_put_str_byte(b, dst, p, 95) in
  let p = sw_put_str_byte(b, dst, p, 107) in
  let p = sw_put_str_byte(b, dst, p, 110) in
  let p = sw_put_str_byte(b, dst, p, 111) in
  let p = sw_put_str_byte(b, dst, p, 119) in
  let p = sw_put_str_byte(b, dst, p, 110) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 58) in
  p;

effect(mmap) fn sw_lit_pr_7(b:int, dst:int, pos:int) -> int =
  let p = sw_put_str_byte(b, dst, pos, 44) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 104) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 97) in
  let p = sw_put_str_byte(b, dst, p, 114) in
  let p = sw_put_str_byte(b, dst, p, 116) in
  let p = sw_put_str_byte(b, dst, p, 98) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 97) in
  let p = sw_put_str_byte(b, dst, p, 116) in
  let p = sw_put_str_byte(b, dst, p, 95) in
  let p = sw_put_str_byte(b, dst, p, 108) in
  let p = sw_put_str_byte(b, dst, p, 97) in
  let p = sw_put_str_byte(b, dst, p, 115) in
  let p = sw_put_str_byte(b, dst, p, 116) in
  let p = sw_put_str_byte(b, dst, p, 95) in
  let p = sw_put_str_byte(b, dst, p, 115) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 110) in
  let p = sw_put_str_byte(b, dst, p, 95) in
  let p = sw_put_str_byte(b, dst, p, 117) in
  let p = sw_put_str_byte(b, dst, p, 116) in
  let p = sw_put_str_byte(b, dst, p, 99) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 58) in
  p;

effect(mmap) fn sw_lit_pr_8(b:int, dst:int, pos:int) -> int =
  let p = sw_put_str_byte(b, dst, pos, 44) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 110) in
  let p = sw_put_str_byte(b, dst, p, 111) in
  let p = sw_put_str_byte(b, dst, p, 100) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 58) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  p;

effect(mmap) fn sw_lit_pr_9(b:int, dst:int, pos:int) -> int =
  let p = sw_put_str_byte(b, dst, pos, 34) in
  let p = sw_put_str_byte(b, dst, p, 44) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 111) in
  let p = sw_put_str_byte(b, dst, p, 98) in
  let p = sw_put_str_byte(b, dst, p, 115) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 114) in
  let p = sw_put_str_byte(b, dst, p, 118) in
  let p = sw_put_str_byte(b, dst, p, 97) in
  let p = sw_put_str_byte(b, dst, p, 116) in
  let p = sw_put_str_byte(b, dst, p, 105) in
  let p = sw_put_str_byte(b, dst, p, 111) in
  let p = sw_put_str_byte(b, dst, p, 110) in
  let p = sw_put_str_byte(b, dst, p, 115) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 58) in
  let p = sw_put_str_byte(b, dst, p, 91) in
  let p = sw_put_str_byte(b, dst, p, 123) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 97) in
  let p = sw_put_str_byte(b, dst, p, 116) in
  let p = sw_put_str_byte(b, dst, p, 116) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 109) in
  let p = sw_put_str_byte(b, dst, p, 112) in
  let p = sw_put_str_byte(b, dst, p, 116) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 58) in
  let p = sw_put_str_byte(b, dst, p, 49) in
  let p = sw_put_str_byte(b, dst, p, 44) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 112) in
  let p = sw_put_str_byte(b, dst, p, 111) in
  let p = sw_put_str_byte(b, dst, p, 114) in
  let p = sw_put_str_byte(b, dst, p, 116) in
  let p = sw_put_str_byte(b, dst, p, 115) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 58) in
  let p = sw_put_str_byte(b, dst, p, 123) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 50) in
  let p = sw_put_str_byte(b, dst, p, 50) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 58) in
  p;

effect(mmap) fn sw_lit_pr_p443(b:int, dst:int, pos:int) -> int =
  let p = sw_put_str_byte(b, dst, pos, 44) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 52) in
  let p = sw_put_str_byte(b, dst, p, 52) in
  let p = sw_put_str_byte(b, dst, p, 51) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 58) in
  p;

effect(mmap) fn sw_lit_pr_p80(b:int, dst:int, pos:int) -> int =
  let p = sw_put_str_byte(b, dst, pos, 44) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 56) in
  let p = sw_put_str_byte(b, dst, p, 48) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 58) in
  p;

effect(mmap) fn sw_lit_pr_obs2(b:int, dst:int, pos:int) -> int =
  let p = sw_put_str_byte(b, dst, pos, 125) in
  let p = sw_put_str_byte(b, dst, p, 125) in
  let p = sw_put_str_byte(b, dst, p, 44) in
  let p = sw_put_str_byte(b, dst, p, 123) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 97) in
  let p = sw_put_str_byte(b, dst, p, 116) in
  let p = sw_put_str_byte(b, dst, p, 116) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 109) in
  let p = sw_put_str_byte(b, dst, p, 112) in
  let p = sw_put_str_byte(b, dst, p, 116) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 58) in
  let p = sw_put_str_byte(b, dst, p, 50) in
  let p = sw_put_str_byte(b, dst, p, 44) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 112) in
  let p = sw_put_str_byte(b, dst, p, 111) in
  let p = sw_put_str_byte(b, dst, p, 114) in
  let p = sw_put_str_byte(b, dst, p, 116) in
  let p = sw_put_str_byte(b, dst, p, 115) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 58) in
  let p = sw_put_str_byte(b, dst, p, 123) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 50) in
  let p = sw_put_str_byte(b, dst, p, 50) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 58) in
  p;

effect(mmap) fn sw_lit_pr_tail(b:int, dst:int, pos:int) -> int =
  let p = sw_put_str_byte(b, dst, pos, 125) in
  let p = sw_put_str_byte(b, dst, p, 125) in
  let p = sw_put_str_byte(b, dst, p, 93) in
  let p = sw_put_str_byte(b, dst, p, 44) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 112) in
  let p = sw_put_str_byte(b, dst, p, 111) in
  let p = sw_put_str_byte(b, dst, p, 114) in
  let p = sw_put_str_byte(b, dst, p, 116) in
  let p = sw_put_str_byte(b, dst, p, 115) in
  let p = sw_put_str_byte(b, dst, p, 95) in
  let p = sw_put_str_byte(b, dst, p, 104) in
  let p = sw_put_str_byte(b, dst, p, 97) in
  let p = sw_put_str_byte(b, dst, p, 114) in
  let p = sw_put_str_byte(b, dst, p, 100) in
  let p = sw_put_str_byte(b, dst, p, 95) in
  let p = sw_put_str_byte(b, dst, p, 100) in
  let p = sw_put_str_byte(b, dst, p, 111) in
  let p = sw_put_str_byte(b, dst, p, 119) in
  let p = sw_put_str_byte(b, dst, p, 110) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 58) in
  p;

effect(mmap) fn sw_lit_pr_end(b:int, dst:int, pos:int) -> int =
  let p = sw_put_str_byte(b, dst, pos, 44) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 112) in
  let p = sw_put_str_byte(b, dst, p, 114) in
  let p = sw_put_str_byte(b, dst, p, 111) in
  let p = sw_put_str_byte(b, dst, p, 98) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 95) in
  let p = sw_put_str_byte(b, dst, p, 109) in
  let p = sw_put_str_byte(b, dst, p, 111) in
  let p = sw_put_str_byte(b, dst, p, 100) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 58) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 112) in
  let p = sw_put_str_byte(b, dst, p, 114) in
  let p = sw_put_str_byte(b, dst, p, 111) in
  let p = sw_put_str_byte(b, dst, p, 116) in
  let p = sw_put_str_byte(b, dst, p, 111) in
  let p = sw_put_str_byte(b, dst, p, 99) in
  let p = sw_put_str_byte(b, dst, p, 111) in
  let p = sw_put_str_byte(b, dst, p, 108) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 44) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 115) in
  let p = sw_put_str_byte(b, dst, p, 99) in
  let p = sw_put_str_byte(b, dst, p, 104) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 109) in
  let p = sw_put_str_byte(b, dst, p, 97) in
  let p = sw_put_str_byte(b, dst, p, 95) in
  let p = sw_put_str_byte(b, dst, p, 118) in
  let p = sw_put_str_byte(b, dst, p, 101) in
  let p = sw_put_str_byte(b, dst, p, 114) in
  let p = sw_put_str_byte(b, dst, p, 115) in
  let p = sw_put_str_byte(b, dst, p, 105) in
  let p = sw_put_str_byte(b, dst, p, 111) in
  let p = sw_put_str_byte(b, dst, p, 110) in
  let p = sw_put_str_byte(b, dst, p, 34) in
  let p = sw_put_str_byte(b, dst, p, 58) in
  let p = sw_put_str_byte(b, dst, p, 49) in
  let p = sw_put_str_byte(b, dst, p, 125) in
  let p = sw_put_str_byte(b, dst, p, 10) in
  p;

effect(mmap) fn sw_l_p_json(b:int) -> int =
  let o = 29312 in
  let p = sw_put_str_byte(b, o, 0, 47) in
  let p = sw_put_str_byte(b, o, p, 118) in
  let p = sw_put_str_byte(b, o, p, 97) in
  let p = sw_put_str_byte(b, o, p, 114) in
  let p = sw_put_str_byte(b, o, p, 47) in
  let p = sw_put_str_byte(b, o, p, 108) in
  let p = sw_put_str_byte(b, o, p, 105) in
  let p = sw_put_str_byte(b, o, p, 98) in
  let p = sw_put_str_byte(b, o, p, 47) in
  let p = sw_put_str_byte(b, o, p, 115) in
  let p = sw_put_str_byte(b, o, p, 101) in
  let p = sw_put_str_byte(b, o, p, 114) in
  let p = sw_put_str_byte(b, o, p, 118) in
  let p = sw_put_str_byte(b, o, p, 101) in
  let p = sw_put_str_byte(b, o, p, 114) in
  let p = sw_put_str_byte(b, o, p, 103) in
  let p = sw_put_str_byte(b, o, p, 117) in
  let p = sw_put_str_byte(b, o, p, 97) in
  let p = sw_put_str_byte(b, o, p, 114) in
  let p = sw_put_str_byte(b, o, p, 100) in
  let p = sw_put_str_byte(b, o, p, 45) in
  let p = sw_put_str_byte(b, o, p, 119) in
  let p = sw_put_str_byte(b, o, p, 105) in
  let p = sw_put_str_byte(b, o, p, 116) in
  let p = sw_put_str_byte(b, o, p, 110) in
  let p = sw_put_str_byte(b, o, p, 101) in
  let p = sw_put_str_byte(b, o, p, 115) in
  let p = sw_put_str_byte(b, o, p, 115) in
  let p = sw_put_str_byte(b, o, p, 47) in
  let p = sw_put_str_byte(b, o, p, 104) in
  let p = sw_put_str_byte(b, o, p, 101) in
  let p = sw_put_str_byte(b, o, p, 97) in
  let p = sw_put_str_byte(b, o, p, 114) in
  let p = sw_put_str_byte(b, o, p, 116) in
  let p = sw_put_str_byte(b, o, p, 98) in
  let p = sw_put_str_byte(b, o, p, 101) in
  let p = sw_put_str_byte(b, o, p, 97) in
  let p = sw_put_str_byte(b, o, p, 116) in
  let p = sw_put_str_byte(b, o, p, 115) in
  let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 106) in
  let p = sw_put_str_byte(b, o, p, 115) in
  let p = sw_put_str_byte(b, o, p, 111) in
  let p = sw_put_str_byte(b, o, p, 110) in
  sw_sb(b, o + p, 0) & 0;

effect(mmap) fn sw_l_p_tmp(b:int) -> int =
  let o = 29440 in
  let p = sw_put_str_byte(b, o, 0, 47) in
  let p = sw_put_str_byte(b, o, p, 118) in
  let p = sw_put_str_byte(b, o, p, 97) in
  let p = sw_put_str_byte(b, o, p, 114) in
  let p = sw_put_str_byte(b, o, p, 47) in
  let p = sw_put_str_byte(b, o, p, 108) in
  let p = sw_put_str_byte(b, o, p, 105) in
  let p = sw_put_str_byte(b, o, p, 98) in
  let p = sw_put_str_byte(b, o, p, 47) in
  let p = sw_put_str_byte(b, o, p, 115) in
  let p = sw_put_str_byte(b, o, p, 101) in
  let p = sw_put_str_byte(b, o, p, 114) in
  let p = sw_put_str_byte(b, o, p, 118) in
  let p = sw_put_str_byte(b, o, p, 101) in
  let p = sw_put_str_byte(b, o, p, 114) in
  let p = sw_put_str_byte(b, o, p, 103) in
  let p = sw_put_str_byte(b, o, p, 117) in
  let p = sw_put_str_byte(b, o, p, 97) in
  let p = sw_put_str_byte(b, o, p, 114) in
  let p = sw_put_str_byte(b, o, p, 100) in
  let p = sw_put_str_byte(b, o, p, 45) in
  let p = sw_put_str_byte(b, o, p, 119) in
  let p = sw_put_str_byte(b, o, p, 105) in
  let p = sw_put_str_byte(b, o, p, 116) in
  let p = sw_put_str_byte(b, o, p, 110) in
  let p = sw_put_str_byte(b, o, p, 101) in
  let p = sw_put_str_byte(b, o, p, 115) in
  let p = sw_put_str_byte(b, o, p, 115) in
  let p = sw_put_str_byte(b, o, p, 47) in
  let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 104) in
  let p = sw_put_str_byte(b, o, p, 101) in
  let p = sw_put_str_byte(b, o, p, 97) in
  let p = sw_put_str_byte(b, o, p, 114) in
  let p = sw_put_str_byte(b, o, p, 116) in
  let p = sw_put_str_byte(b, o, p, 98) in
  let p = sw_put_str_byte(b, o, p, 101) in
  let p = sw_put_str_byte(b, o, p, 97) in
  let p = sw_put_str_byte(b, o, p, 116) in
  let p = sw_put_str_byte(b, o, p, 115) in
  let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 103) in
  let p = sw_put_str_byte(b, o, p, 115) in
  let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 116) in
  let p = sw_put_str_byte(b, o, p, 109) in
  let p = sw_put_str_byte(b, o, p, 112) in
  sw_sb(b, o + p, 0) & 0;

effect(mmap) fn sw_l_p_lock(b:int) -> int =
  let o = 29376 in
  let p = sw_put_str_byte(b, o, 0, 47) in
  let p = sw_put_str_byte(b, o, p, 118) in
  let p = sw_put_str_byte(b, o, p, 97) in
  let p = sw_put_str_byte(b, o, p, 114) in
  let p = sw_put_str_byte(b, o, p, 47) in
  let p = sw_put_str_byte(b, o, p, 108) in
  let p = sw_put_str_byte(b, o, p, 105) in
  let p = sw_put_str_byte(b, o, p, 98) in
  let p = sw_put_str_byte(b, o, p, 47) in
  let p = sw_put_str_byte(b, o, p, 115) in
  let p = sw_put_str_byte(b, o, p, 101) in
  let p = sw_put_str_byte(b, o, p, 114) in
  let p = sw_put_str_byte(b, o, p, 118) in
  let p = sw_put_str_byte(b, o, p, 101) in
  let p = sw_put_str_byte(b, o, p, 114) in
  let p = sw_put_str_byte(b, o, p, 103) in
  let p = sw_put_str_byte(b, o, p, 117) in
  let p = sw_put_str_byte(b, o, p, 97) in
  let p = sw_put_str_byte(b, o, p, 114) in
  let p = sw_put_str_byte(b, o, p, 100) in
  let p = sw_put_str_byte(b, o, p, 45) in
  let p = sw_put_str_byte(b, o, p, 119) in
  let p = sw_put_str_byte(b, o, p, 105) in
  let p = sw_put_str_byte(b, o, p, 116) in
  let p = sw_put_str_byte(b, o, p, 110) in
  let p = sw_put_str_byte(b, o, p, 101) in
  let p = sw_put_str_byte(b, o, p, 115) in
  let p = sw_put_str_byte(b, o, p, 115) in
  let p = sw_put_str_byte(b, o, p, 47) in
  let p = sw_put_str_byte(b, o, p, 104) in
  let p = sw_put_str_byte(b, o, p, 101) in
  let p = sw_put_str_byte(b, o, p, 97) in
  let p = sw_put_str_byte(b, o, p, 114) in
  let p = sw_put_str_byte(b, o, p, 116) in
  let p = sw_put_str_byte(b, o, p, 98) in
  let p = sw_put_str_byte(b, o, p, 101) in
  let p = sw_put_str_byte(b, o, p, 97) in
  let p = sw_put_str_byte(b, o, p, 116) in
  let p = sw_put_str_byte(b, o, p, 115) in
  let p = sw_put_str_byte(b, o, p, 46) in
  let p = sw_put_str_byte(b, o, p, 108) in
  let p = sw_put_str_byte(b, o, p, 111) in
  let p = sw_put_str_byte(b, o, p, 99) in
  let p = sw_put_str_byte(b, o, p, 107) in
  sw_sb(b, o + p, 0) & 0;

effect(mmap) fn sw_l_p_env(b:int) -> int =
  let o = 29248 in
  let p = sw_put_str_byte(b, o, 0, 47) in
  let p = sw_put_str_byte(b, o, p, 112) in
  let p = sw_put_str_byte(b, o, p, 114) in
  let p = sw_put_str_byte(b, o, p, 111) in
  let p = sw_put_str_byte(b, o, p, 99) in
  let p = sw_put_str_byte(b, o, p, 47) in
  let p = sw_put_str_byte(b, o, p, 115) in
  let p = sw_put_str_byte(b, o, p, 101) in
  let p = sw_put_str_byte(b, o, p, 108) in
  let p = sw_put_str_byte(b, o, p, 102) in
  let p = sw_put_str_byte(b, o, p, 47) in
  let p = sw_put_str_byte(b, o, p, 101) in
  let p = sw_put_str_byte(b, o, p, 110) in
  let p = sw_put_str_byte(b, o, p, 118) in
  let p = sw_put_str_byte(b, o, p, 105) in
  let p = sw_put_str_byte(b, o, p, 114) in
  let p = sw_put_str_byte(b, o, p, 111) in
  let p = sw_put_str_byte(b, o, p, 110) in
  sw_sb(b, o + p, 0) & 0;

effect(mmap) fn sw_l_p_null(b:int) -> int =
  let o = 30000 in
  let p = sw_put_str_byte(b, o, 0, 47) in
  let p = sw_put_str_byte(b, o, p, 100) in
  let p = sw_put_str_byte(b, o, p, 101) in
  let p = sw_put_str_byte(b, o, p, 118) in
  let p = sw_put_str_byte(b, o, p, 47) in
  let p = sw_put_str_byte(b, o, p, 110) in
  let p = sw_put_str_byte(b, o, p, 117) in
  let p = sw_put_str_byte(b, o, p, 108) in
  let p = sw_put_str_byte(b, o, p, 108) in
  sw_sb(b, o + p, 0) & 0;

effect(mmap) fn sw_init_lits(b:int) -> int = (sw_l_p_json(b) + sw_l_p_tmp(b) + sw_l_p_lock(b) + sw_l_p_env(b) + sw_l_p_null(b) + sw_l_openssl(b) + sw_l_hb(b) + sw_l_pr(b) + sw_l_env_cmd(b) + sw_l_env_conn(b) + sw_l_selftest(b) + sw_l_dq(b) + sw_l_rb(b) + sw_l_k_ip(b) + sw_l_k_ts(b) + sw_l_k_sv(b) + sw_l_k_nd(b) + sw_l_http1(b) + sw_l_http2(b) + sw_l_sclient(b) + sw_l_quiet(b) + sw_l_sn(b) + sw_l_conn(b)) & 0;

effect(mmap, openat, read, write, close, time, proc)
fn sw_do_heartbeat(b:int, idx:int) -> int =
  let ip_ok = sw_ipv4_valid(b, 17152) in
  let match_ok = (ip_ok != 0 && sw_ip_matches_node(b, 17152, idx) != 0) ? 1 : 0 in
  match_ok == 0 ? (
    let w = sys_write(1, "{\"schema_version\":1,\"error\":\"heartbeat_source_mismatch\"}\n", 57) in
    sys_exit(77 + (w & 0))
  ) : (
    let lfd = sys_openat(0 - 100, b + 29376, 2 | 64 | 524288, 384) in
    lfd < 0 ? (
      let w = sys_write(1, "{\"schema_version\":1,\"error\":\"witness_state_invalid\"}\n", 53) in
      sys_exit(70 + (w & 0))
    ) : (
      let fm = sys_fchmod(lfd, 384) in
      let fl = sys_flock(lfd, 2) in
      let lr = sw_load_state(b + ((fm + fl) & 0)) in
      lr < 0 ? (
        let ul = sys_flock(lfd, 8) in
        let cl = sys_close(lfd + (ul & 0)) in
        let w = sys_write(1, "{\"schema_version\":1,\"error\":\"witness_state_invalid\"}\n", 53) in
        sys_exit(70 + ((cl + w) & 0))
      ) : (
        let now = sw_now_sec(b) in
        let slot = 26688 + idx * 128 in
        let z0 = sw_wr64(b, slot, 1) in
        let z1 = sw_wr64(b, slot + 8, now) in
        let ilen = sw_cstr_len(b, 17152, 48) in
        let z2 = sw_copy(b, slot + 16, 17152, ilen) in
        let z3 = sw_sb(b, slot + 16 + ilen, 0) in
        let tlen = sw_format_utc(b, slot + 64, 0, now) in
        let z4 = sw_sb(b, slot + 64 + tlen, 0) in
        let sr = sw_save_state(b + ((z0 + z1 + z2 + z3 + z4) & 0)) in
        let ul = sys_flock(lfd, 8) in
        let cl = sys_close(lfd + (ul & 0)) in
        sr < 0 ? (
          let w = sys_write(1, "{\"schema_version\":1,\"error\":\"witness_state_invalid\"}\n", 53) in
          sys_exit(70 + ((cl + w) & 0))
        ) : (
          let p0 = sw_lit_hb_ok_prefix(b, 21504, 0) in
          let p1 = sw_app_cstr(b, 21504, p0, sw_node_name_off(idx), 16) in
          let p2 = sw_lit_hb_ok_mid(b, 21504, p1) in
          let p3 = sw_app_cstr(b, 21504, p2, slot + 64, 48) in
          let p4 = sw_put_str_byte(b, 21504, p3, 34) in
          let p5 = sw_put_str_byte(b, 21504, p4, 125) in
          let plen = sw_put_str_byte(b, 21504, p5, 10) in
          let w = sys_write(1, b + 21504, plen) in
          sys_exit(0 + ((cl + w) & 0))))));

effect(mmap, openat, read, write, close, time, proc, net_tcp)
fn sw_do_probe(b:int, idx:int) -> int =
  let ip_off = sw_node_pub_off(idx) in
  let a1_22 = sw_probe_tcp22(b, ip_off) in
  let a1_80 = sw_probe_http80(b, ip_off) in
  let a1_443 = sw_probe_tls443(b, ip_off) in
  let _sl = sys_poll(0, 0, 1000) in
  let a2_22 = sw_probe_tcp22(b, ip_off + (_sl & 0)) in
  let a2_80 = sw_probe_http80(b, ip_off) in
  let a2_443 = sw_probe_tls443(b, ip_off) in
  let any_r = (a1_22 + a1_80 + a1_443 + a2_22 + a2_80 + a2_443) > 0 ? 1 : 0 in
  let ports_hd = any_r == 0 ? 1 : 0 in
  let lfd = sys_openat(0 - 100, b + 29376, 2 | 64 | 524288, 384) in
  lfd < 0 ? (
    let w = sys_write(1, "{\"schema_version\":1,\"error\":\"witness_state_invalid\"}\n", 53) in
    sys_exit(70 + (w & 0))
  ) : (
    let fm = sys_fchmod(lfd, 384) in
    let fl = sys_flock(lfd, 2) in
    let lr = sw_load_state(b + ((fm + fl) & 0)) in
    let ul = sys_flock(lfd, 8) in
    let cl = sys_close(lfd + (ul & 0)) in
    lr < 0 ? (
      let w = sys_write(1, "{\"schema_version\":1,\"error\":\"witness_state_invalid\"}\n", 53) in
      sys_exit(70 + ((cl + w) & 0))
    ) : (
      let now = sw_now_sec(b) in
      let slot = 26688 + idx * 128 in
      let hb_known = sw_rd64(b, slot) != 0 ? 1 : 0 in
      let seen_ep = sw_rd64(b, slot + 8) in
      let raw_age = now - seen_ep in
      let hb_age = hb_known != 0 ? (raw_age < 0 ? 0 : raw_age) : 0 in
      let hb_fresh = (hb_known != 0 && hb_age <= 90) ? 1 : 0 in
      let hd = sw_calc_hard_down(ports_hd, hb_known, hb_fresh) in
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
        let q0 = sw_put_str_byte(b, 21504, p12, 34) in
        let q1 = sw_app_cstr(b, 21504, q0, slot + 64, 48) in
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
      let p23 = sw_app_bool(b, 21504, p22, a2_22) in
      let p24 = sw_lit_pr_p443(b, 21504, p23) in
      let p25 = sw_app_bool(b, 21504, p24, a2_443) in
      let p26 = sw_lit_pr_p80(b, 21504, p25) in
      let p27 = sw_app_bool(b, 21504, p26, a2_80) in
      let p28 = sw_lit_pr_tail(b, 21504, p27) in // "}}],\"ports_hard_down\":"
      let p29 = sw_app_bool(b, 21504, p28, ports_hd) in
      let p30 = sw_lit_pr_end(b, 21504, p29) in // ",\"probe_mode\":\"protocol\",\"schema_version\":1}\n"
      let w = sys_write(1, b + 21504, p30) in
      sys_exit(0 + ((cl + w) & 0))));

effect(mmap)
fn sw_copy_argv1_step(b:int, i:int) -> int =
  let done = sw_rd64(b, 28720) in
  done != 0 ? b : (
    let c = cli_argv_byte(1, i) & 255 in
    c == 0 ?
      (let z0 = sw_sb(b, 26432 + i, 0) in let z1 = sw_wr64(b, 28720, 1) in b + ((z0 + z1) & 0)) :
      (let z0 = sw_sb(b, 26432 + i, c) in b + (z0 & 0)));

effect(mmap, write)
fn sw_selftest(b:int) -> int =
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
  let tlen = sw_format_utc(b, 26432, 0, 1798300000) in
  let zt = sw_sb(b, 26432 + tlen, 0) in
  let rt = sw_parse_utc(b, 26432) in
  (ok1 == 1 && ok2 == 1 && bad1 == 0 && m_de_ok == 1 && m_de_bad == 0 && m_ru2_ok == 1 &&
   hd_fc == 0 && hd_fr == 0 && hd_ok == 1 && hd_up == 0 && rt == 1798300000 + (zt & 0)) ? (
    let w = sys_write(1, "SERVERGUARD_WITNESS_SELFTEST=PASS\n", 34) in
    sys_exit(0 + (w & 0))
  ) : (
    let w = sys_write(2, "SERVERGUARD_WITNESS_SELFTEST=FAIL\n", 34) in
    sys_exit(1 + (w & 0))
  );

effect(mmap, openat, read, write, close, time, proc, net_tcp)
fn sw_run_env(b:int) -> int =
  let elen = sw_read_environ(b) in
  let got_cmd = sw_env_get(b, elen, 29632, 21, 16384, 512) in
  let got_conn = sw_env_get(b, elen, 29664, 15, 16896, 256) in
  let ccnt = got_cmd != 0 ? sw_split_token(b, 16384, 512, 0, 17216, 64) : 0 in
  let _ct1 = got_cmd != 0 ? sw_split_token(b, 16384, 512, 1, 17280, 64) : 0 in
  let ncnt = got_conn != 0 ? sw_split_token(b, 16896, 256, 0, 17152, 64) : 0 in
  let idx = ccnt == 2 ? sw_node_id(b, 17280 + (_ct1 & 0)) : (0 - 1) in
  let is_hb = (ccnt == 2 && idx >= 0 && sw_streq(b, 17216, 29600, 32) != 0) ? 1 : 0 in
  let is_pr = (ccnt == 2 && idx >= 0 && sw_streq(b, 17216, 29616, 32) != 0) ? 1 : 0 in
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


effect(mmap, openat, read, write, close, time, proc, net_tcp)
fn main() -> int =
  let b = sys_mmap_rw(65536) in
  b <= 0 ? sys_exit(70) : (
    let ic = sw_init_consts(b) in
    let il = sw_init_lits(b + (ic & 0)) in
    let argc = cli_argc() in
    argc == 2 ? (
      let z0 = sw_wr64(b, 28720, 0) in
      let b1 = iterate(sw_copy_argv1_step, 31, b + ((il + z0) & 0)) in
      sw_streq(b1, 26432, 29696, 32) != 0 ? sw_selftest(b1) : sw_run_env(b1)
    ) : sw_run_env(b + (il & 0)));

