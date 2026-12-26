// Standalone Pure-GS Zero-Libc RFC 5905 NTPv4 / SNTP & RFC 7822 Extension Guard
// Subsystem: selfhost-pure-gs/integrations/ntpv4-sntp-pure-gs/ntpv4_sntp_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed, does not touch std/.
// Strict single-use linear s:ints discipline via __l_* CPS helpers and pure iterate(...) loops.
// Avoids signed i32 shifts involving bit 31.

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn w2(s:ints, p:int, a:int, b:int) -> ints = w(w(s, p, a), p + 1, b);
fn w4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, p, a), p + 1, b), p + 2, c), p + 3, d);

fn w_u16be(s:ints, p:int, v:int) -> ints = w2(s, p, (v >> 8) & 255, v & 255);
fn rd_u16be(s:ints, p:int) -> int = ((r(s, p) & 255) << 8) | (r(s, p + 1) & 255);

fn u64_is_zero(s:ints, p:int) -> int =
  ((r(s, p) & 255) == 0 && (r(s, p + 1) & 255) == 0 &&
   (r(s, p + 2) & 255) == 0 && (r(s, p + 3) & 255) == 0 &&
   (r(s, p + 4) & 255) == 0 && (r(s, p + 5) & 255) == 0 &&
   (r(s, p + 6) & 255) == 0 && (r(s, p + 7) & 255) == 0) ? 1 : 0;

// ---------------------------------------------------------------------------
// Arena layout (8192 i32 words):
//   0..511      BUF packet byte buffer
//   7000..7039  STATE:
//     7000 = err
//     7001 = ext_pos
//     7002 = ext_end
//     7003 = ext_count
//     7004 = ext_done
//     7005 = tmp_err_save
//   7936..7985  Gate summary + 42 per-check flags:
//     7936 = ok (1/0)
//     7937 = passed (42)
//     7938 = total (42)
//     7939 = last_fail_id (0)
//     7940 = hdr_ok (1)
//     7941 = kod_ok (1)
//     7942 = ext_ok (1)
//     7943 = magic 0x4E545034 ("NTP4" = 1314148404)
//     7944..7985 = checks 1..42
// ---------------------------------------------------------------------------

fn rec(s:ints, id:int, ok:int) -> ints =
  let pass = (ok == 1) ? 1 : 0 in
  let total = r(s, 7938) in
  let passed = r(s, 7937) in
  let last_fail = r(s, 7939) in
  w(w(w(w(s, 7943 + id, pass), 7938, total + 1), 7937, passed + pass), 7939, pass == 1 ? last_fail : id);

fn chk_err(s:ints, id:int, expected:int) -> ints =
  rec(s, id, r(s, 7000) == expected ? 1 : 0);

// ---------------------------------------------------------------------------
// Kiss-o'-Death (KoD) ASCII matcher at Reference ID (off + 12)
// Returns: 12=RATE, 13=DENY, 14=RSTR, 0=other
// ---------------------------------------------------------------------------
fn kod_code(s:ints, p:int) -> int =
  let a = r(s, p) & 255 in
  let b = r(s, p + 1) & 255 in
  let c = r(s, p + 2) & 255 in
  let d = r(s, p + 3) & 255 in
  (a == 82 && b == 65 && c == 84 && d == 69) ? 12 :
  ((a == 68 && b == 69 && c == 78 && d == 89) ? 13 :
  ((a == 82 && b == 83 && c == 84 && d == 82) ? 14 : 0));

// ---------------------------------------------------------------------------
// RFC 7822 Extension Field iterative validator
// Errors:
//   20 = remaining < 4 (truncated extension header)
//   21 = ext_len < 4 or not 4-byte aligned
//   22 = ext_len exceeds packet end
//   23 = ext_len < 16 in strict RFC 7822 mode
//   24 = extension count > 4
// ---------------------------------------------------------------------------
fn __l_ext_body(s:ints, pos:int, end:int, cnt:int, strict_ext:int) -> ints =
  (pos + 4 > end) ? w(w(s, 7000, 20), 7004, 1) :
  (cnt >= 4 ? w(w(s, 7000, 24), 7004, 1) :
  let elen = rd_u16be(s, pos + 2) in
  (elen < 4 || (elen & 3) != 0) ? w(w(s, 7000, 21), 7004, 1) :
  ((pos + elen > end) ? w(w(s, 7000, 22), 7004, 1) :
  ((strict_ext != 0 && elen < 16) ? w(w(s, 7000, 23), 7004, 1) :
  w(w(s, 7001, pos + elen), 7003, cnt + 1))));

fn ext_step(s:ints, i:int, strict_ext:int) -> ints =
  (r(s, 7004) != 0) ? s :
  let pos = r(s, 7001) in
  let end = r(s, 7002) in
  (pos == end) ? w(s, 7004, 1) :
  __l_ext_body(s, pos, end, r(s, 7003), strict_ext);

fn validate_exts(s:ints, off:int, end:int, strict_ext:int) -> ints =
  (off == end) ? w(s, 7000, 0) :
  let s0 = w(w(w(w(w(s, 7000, 0), 7001, off), 7002, end), 7003, 0), 7004, 0) in
  iterate(ext_step, 5, s0, strict_ext);

// ---------------------------------------------------------------------------
// RFC 5905 NTPv4 / SNTP 48-byte header validator
// Errors:
//   1  = avail < 48 (truncated)
//   2  = avail > max_len (oversized)
//   3  = VN not in 3..4
//   4  = Mode 6 (Control) rejected (anti-amplification)
//   5  = Mode 7 (Private/monlist) rejected (anti-amplification)
//   6  = Mode not in {3=client, 4=server}
//   7  = Stratum >= 16 (unsynchronized/invalid)
//   8  = Poll not in 4..17
//   9  = Precision outside -30..0 (byte not 0 or 226..255) in strict mode
//   10 = Root Delay integer seconds > 16
//   11 = Root Dispersion integer seconds > 16
//   12 = KoD RATE
//   13 = KoD DENY
//   14 = KoD RSTR
//   15 = unknown Stratum 0 on server reply (strict)
//   16 = zero Transmit Timestamp on server reply (Stratum >= 1)
// ---------------------------------------------------------------------------
fn __l_ntp_after_hdr(s:ints, off:int, avail:int, strict_ext:int) -> ints =
  (r(s, 7000) != 0) ? s :
  validate_exts(s, off + 48, off + avail, strict_ext);

fn __l_ntp_server_checks(s:ints, off:int, stratum:int, strict:int) -> ints =
  (stratum == 0) ?
    (let kc = kod_code(s, off + 12) in
     (kc != 0) ? w(s, 7000, kc) :
     ((strict != 0) ? w(s, 7000, 15) : w(s, 7000, 0))) :
    ((u64_is_zero(s, off + 40) != 0) ? w(s, 7000, 16) : w(s, 7000, 0));

fn __l_ntp_fields(s:ints, off:int, strict:int) -> ints =
  let b0 = r(s, off) & 255 in
  let vn = (b0 >> 3) & 7 in
  let mode = b0 & 7 in
  let stratum = r(s, off + 1) & 255 in
  let poll = r(s, off + 2) & 255 in
  let prec = r(s, off + 3) & 255 in
  let prec_ok = (prec == 0 || prec >= 226) ? 1 : 0 in
  let rdelay_s = rd_u16be(s, off + 4) in
  let rdisp_s = rd_u16be(s, off + 8) in
  (vn != 3 && vn != 4) ? w(s, 7000, 3) :
  ((mode == 6) ? w(s, 7000, 4) :
  ((mode == 7) ? w(s, 7000, 5) :
  ((mode != 3 && mode != 4) ? w(s, 7000, 6) :
  ((stratum >= 16) ? w(s, 7000, 7) :
  ((poll < 4 || poll > 17) ? w(s, 7000, 8) :
  ((strict != 0 && prec_ok == 0) ? w(s, 7000, 9) :
  ((rdelay_s > 16) ? w(s, 7000, 10) :
  ((rdisp_s > 16) ? w(s, 7000, 11) :
  ((mode == 4) ? __l_ntp_server_checks(s, off, stratum, strict) : w(s, 7000, 0))))))))));

fn validate_ntp(s:ints, off:int, avail:int, max_len:int, strict:int, strict_ext:int) -> ints =
  (avail < 48) ? w(s, 7000, 1) :
  ((avail > max_len) ? w(s, 7000, 2) :
  __l_ntp_after_hdr(__l_ntp_fields(s, off, strict), off, avail, strict_ext));

// ---------------------------------------------------------------------------
// Builders
// ---------------------------------------------------------------------------
fn build_ntp(s:ints, off:int, li:int, vn:int, mode:int, stratum:int, poll:int, prec:int, rdel:int, rdisp:int, tx_nz:int) -> ints =
  let b0 = ((li & 3) << 6) | ((vn & 7) << 3) | (mode & 7) in
  let s0 = zero_range(s, off, 48) in
  let s1 = w4(s0, off, b0, stratum, poll, prec) in
  let s2 = w_u16be(w_u16be(s1, off + 4, rdel), off + 8, rdisp) in
  (tx_nz != 0) ? w(s2, off + 43, 1) : s2;

fn build_ext(s:ints, off:int, etype:int, elen:int) -> ints =
  w_u16be(w_u16be(zero_range(s, off, elen), off, etype), off + 2, elen);

// ---------------------------------------------------------------------------
// Tests 1..42
// ---------------------------------------------------------------------------
fn tests_1_18(s:ints) -> ints =
  // 1..18: NTPv4 48-byte header, LI/VN/Mode, anti-amp, Stratum, Poll, Precision
  let s1  = chk_err(validate_ntp(build_ntp(s,   0, 0, 4, 3, 0,  6, 236, 0, 0, 0), 0, 48, 1232, 1, 1), 1, 0) in
  let s2  = chk_err(validate_ntp(build_ntp(s1,  0, 0, 4, 4, 2,  6, 236, 1, 1, 1), 0, 48, 1232, 1, 1), 2, 0) in
  let s3  = chk_err(validate_ntp(build_ntp(s2,  0, 0, 3, 4, 1,  4, 250, 0, 0, 1), 0, 48, 1232, 1, 1), 3, 0) in
  let s4  = chk_err(validate_ntp(build_ntp(s3,  0, 1, 4, 4, 15, 17, 0, 16, 16, 1), 0, 48, 1232, 1, 1), 4, 0) in
  // 5: reject truncated (< 48) -> ERR 1
  let s5  = chk_err(validate_ntp(build_ntp(s4,  0, 0, 4, 4, 2,  6, 236, 0, 0, 1), 0, 47, 1232, 1, 1), 5, 1) in
  // 6: reject oversized (> max_len=1232) -> ERR 2
  let s6  = chk_err(validate_ntp(build_ntp(s5,  0, 0, 4, 4, 2,  6, 236, 0, 0, 1), 0, 1233, 1232, 1, 1), 6, 2) in
  // 7: reject VN=2 -> ERR 3
  let s7  = chk_err(validate_ntp(build_ntp(s6,  0, 0, 2, 4, 2,  6, 236, 0, 0, 1), 0, 48, 1232, 1, 1), 7, 3) in
  // 8: reject VN=5 -> ERR 3
  let s8  = chk_err(validate_ntp(build_ntp(s7,  0, 0, 5, 4, 2,  6, 236, 0, 0, 1), 0, 48, 1232, 1, 1), 8, 3) in
  // 9: reject Mode=6 (Control, anti-amplification) -> ERR 4
  let s9  = chk_err(validate_ntp(build_ntp(s8,  0, 0, 4, 6, 2,  6, 236, 0, 0, 1), 0, 48, 1232, 1, 1), 9, 4) in
  // 10: reject Mode=7 (Private/monlist, anti-amplification) -> ERR 5
  let s10 = chk_err(validate_ntp(build_ntp(s9,  0, 0, 4, 7, 2,  6, 236, 0, 0, 1), 0, 48, 1232, 1, 1), 10, 5) in
  // 11: reject Mode=1 (symmetric active) -> ERR 6
  let s11 = chk_err(validate_ntp(build_ntp(s10, 0, 0, 4, 1, 2,  6, 236, 0, 0, 1), 0, 48, 1232, 1, 1), 11, 6) in
  // 12: reject Mode=5 (broadcast) -> ERR 6
  let s12 = chk_err(validate_ntp(build_ntp(s11, 0, 0, 4, 5, 2,  6, 236, 0, 0, 1), 0, 48, 1232, 1, 1), 12, 6) in
  // 13: reject Stratum=16 (unsynchronized) -> ERR 7
  let s13 = chk_err(validate_ntp(build_ntp(s12, 0, 0, 4, 4, 16, 6, 236, 0, 0, 1), 0, 48, 1232, 1, 1), 13, 7) in
  // 14: reject Stratum=20 -> ERR 7
  let s14 = chk_err(validate_ntp(build_ntp(s13, 0, 0, 4, 4, 20, 6, 236, 0, 0, 1), 0, 48, 1232, 1, 1), 14, 7) in
  // 15: reject Poll=3 (< 4) -> ERR 8
  let s15 = chk_err(validate_ntp(build_ntp(s14, 0, 0, 4, 4, 2,  3, 236, 0, 0, 1), 0, 48, 1232, 1, 1), 15, 8) in
  // 16: reject Poll=18 (> 17) -> ERR 8
  let s16 = chk_err(validate_ntp(build_ntp(s15, 0, 0, 4, 4, 2, 18, 236, 0, 0, 1), 0, 48, 1232, 1, 1), 16, 8) in
  // 17: reject Precision=1 (positive, strict=1) -> ERR 9
  let s17 = chk_err(validate_ntp(build_ntp(s16, 0, 0, 4, 4, 2,  6,   1, 0, 0, 1), 0, 48, 1232, 1, 1), 17, 9) in
  // 18: allow Precision=1 in permissive mode (strict=0)
  chk_err(validate_ntp(build_ntp(s17, 0, 0, 4, 4, 2,  6,   1, 0, 0, 1), 0, 48, 1232, 0, 1), 18, 0);

fn tests_19_28(s:ints) -> ints =
  // 19..28: Root Delay/Dispersion, KoD RATE/DENY/RSTR, zero Transmit Timestamp
  // 19: reject Root Delay 17s (> 16) -> ERR 10
  let s19 = chk_err(validate_ntp(build_ntp(s,   0, 0, 4, 4, 2, 6, 236, 17, 0, 1), 0, 48, 1232, 1, 1), 19, 10) in
  // 20: reject Root Dispersion 17s (> 16) -> ERR 11
  let s20 = chk_err(validate_ntp(build_ntp(s19, 0, 0, 4, 4, 2, 6, 236, 0, 17, 1), 0, 48, 1232, 1, 1), 20, 11) in
  // 21: detect KoD "RATE" (82,65,84,69) -> ERR 12
  let s21 = chk_err(validate_ntp(w4(build_ntp(s20, 0, 3, 4, 4, 0, 6, 236, 0, 0, 1), 12, 82, 65, 84, 69), 0, 48, 1232, 1, 1), 21, 12) in
  // 22: detect KoD "DENY" (68,69,78,89) -> ERR 13
  let s22 = chk_err(validate_ntp(w4(build_ntp(s21, 0, 3, 4, 4, 0, 6, 236, 0, 0, 1), 12, 68, 69, 78, 89), 0, 48, 1232, 1, 1), 22, 13) in
  // 23: detect KoD "RSTR" (82,83,84,82) -> ERR 14
  let s23 = chk_err(validate_ntp(w4(build_ntp(s22, 0, 3, 4, 4, 0, 6, 236, 0, 0, 1), 12, 82, 83, 84, 82), 0, 48, 1232, 1, 1), 23, 14) in
  // 24: reject unknown Stratum=0 on server reply (strict=1) -> ERR 15
  let s24 = chk_err(validate_ntp(w4(build_ntp(s23, 0, 3, 4, 4, 0, 6, 236, 0, 0, 1), 12, 88, 88, 88, 88), 0, 48, 1232, 1, 1), 24, 15) in
  // 25: allow unknown Stratum=0 in permissive mode (strict=0)
  let s25 = chk_err(validate_ntp(w4(build_ntp(s24, 0, 3, 4, 4, 0, 6, 236, 0, 0, 1), 12, 88, 88, 88, 88), 0, 48, 1232, 0, 1), 25, 0) in
  // 26: reject zero Transmit Timestamp on server reply (Stratum=2) -> ERR 16
  let s26 = chk_err(validate_ntp(build_ntp(s25, 0, 0, 4, 4, 2, 6, 236, 0, 0, 0), 0, 48, 1232, 1, 1), 26, 16) in
  // 27: allow zero Transmit Timestamp on client request (Mode=3)
  let s27 = chk_err(validate_ntp(build_ntp(s26, 0, 0, 4, 3, 0, 6, 236, 0, 0, 0), 0, 48, 1232, 1, 1), 27, 0) in
  // 28: valid LI=2 (leap second -1) server reply
  chk_err(validate_ntp(build_ntp(s27, 0, 2, 4, 4, 1, 6, 236, 0, 0, 1), 0, 48, 1232, 1, 1), 28, 0);

fn tests_29_40(s:ints) -> ints =
  // 29..40: RFC 7822 extension field alignment, bounds & count cap
  // 29: valid single 16B extension (48 + 16 = 64B)
  let s29 = chk_err(validate_ntp(build_ext(build_ntp(s,   0, 0, 4, 4, 2, 6, 236, 0, 0, 1), 48, 260, 16), 0, 64, 1232, 1, 1), 29, 0) in
  // 30: valid single 24B extension (48 + 24 = 72B)
  let s30 = chk_err(validate_ntp(build_ext(build_ntp(s29, 0, 0, 4, 4, 2, 6, 236, 0, 0, 1), 48, 260, 24), 0, 72, 1232, 1, 1), 30, 0) in
  // 31: valid 2 extensions (16B + 20B = 36B -> 84B)
  let s31 = chk_err(validate_ntp(build_ext(build_ext(build_ntp(s30, 0, 0, 4, 4, 2, 6, 236, 0, 0, 1), 48, 260, 16), 64, 516, 20), 0, 84, 1232, 1, 1), 31, 0) in
  // 32: valid 4 extensions (4 * 16B = 64B -> 112B)
  let s32a = build_ext(build_ext(build_ntp(s31, 0, 0, 4, 4, 2, 6, 236, 0, 0, 1), 48, 1, 16), 64, 2, 16) in
  let s32b = build_ext(build_ext(s32a, 80, 3, 16), 96, 4, 16) in
  let s32 = chk_err(validate_ntp(s32b, 0, 112, 1232, 1, 1), 32, 0) in
  // 33: reject 5 extensions (> max 4) -> ERR 24
  let s33 = chk_err(validate_ntp(build_ext(s32, 112, 5, 16), 0, 128, 1232, 1, 1), 33, 24) in
  // 34: reject truncated extension header (< 4B trailing: avail=50) -> ERR 20
  let s34 = chk_err(validate_ntp(build_ntp(s33, 0, 0, 4, 4, 2, 6, 236, 0, 0, 1), 0, 50, 1232, 1, 1), 34, 20) in
  // 35: reject extension length 0 -> ERR 21
  let s35 = chk_err(validate_ntp(w_u16be(build_ntp(s34, 0, 0, 4, 4, 2, 6, 236, 0, 0, 1), 50, 0), 0, 64, 1232, 1, 1), 35, 21) in
  // 36: reject unaligned extension length 18 -> ERR 21
  let s36 = chk_err(validate_ntp(w_u16be(build_ntp(s35, 0, 0, 4, 4, 2, 6, 236, 0, 0, 1), 50, 18), 0, 68, 1232, 1, 1), 36, 21) in
  // 37: reject extension length overflowing packet (24 > 16) -> ERR 22
  let s37 = chk_err(validate_ntp(w_u16be(build_ntp(s36, 0, 0, 4, 4, 2, 6, 236, 0, 0, 1), 50, 24), 0, 64, 1232, 1, 1), 37, 22) in
  // 38: reject extension length 12 (< 16) in strict RFC 7822 mode -> ERR 23
  let s38 = chk_err(validate_ntp(build_ext(build_ntp(s37, 0, 0, 4, 4, 2, 6, 236, 0, 0, 1), 48, 260, 12), 0, 60, 1232, 1, 1), 38, 23) in
  // 39: allow extension length 12 in non-strict ext mode (strict_ext=0)
  let s39 = chk_err(validate_ntp(build_ext(build_ntp(s38, 0, 0, 4, 4, 2, 6, 236, 0, 0, 1), 48, 260, 12), 0, 60, 1232, 1, 0), 39, 0) in
  // 40: reject extension length 2 (< 4) -> ERR 21
  chk_err(validate_ntp(w_u16be(build_ntp(s39, 0, 0, 4, 4, 2, 6, 236, 0, 0, 1), 50, 2), 0, 52, 1232, 1, 0), 40, 21);

fn __l_save_7005(s:ints) -> ints = w(s, 7005, r(s, 7000));
fn __l_chk_t42(s:ints) -> ints =
  rec(s, 42, (r(s, 7005) == 0 && r(s, 7000) == 5) ? 1 : 0);

fn tests_41_42(s:ints) -> ints =
  // 41: valid NTPv3 client request with 16B extension (64B)
  let s41 = chk_err(validate_ntp(build_ext(build_ntp(s, 0, 0, 3, 3, 0, 6, 236, 0, 0, 0), 48, 260, 16), 0, 64, 1232, 1, 1), 41, 0) in
  // 42: E2E valid server reply + ext, then tamper Mode -> 7 (monlist) -> ERR 5
  let s42a = __l_save_7005(validate_ntp(build_ext(build_ntp(s41, 0, 0, 4, 4, 1, 6, 236, 0, 0, 1), 48, 260, 20), 0, 68, 1232, 1, 1)) in
  __l_chk_t42(validate_ntp(w(s42a, 0, 39), 0, 68, 1232, 1, 1));

fn finalize(s:ints) -> ints =
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let ok = (passed == 42 && total == 42) ? 1 : 0 in
  // 0x4E545034 = "NTP4" = 1314148404
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, ok), 7943, 1314148404);

fn main(s:ints) -> ints =
  finalize(tests_41_42(tests_29_40(tests_19_28(tests_1_18(zero_range(s, 7936, 64))))));
