// OASIS AMQP 1.0 Protocol Header, Frame Framing, Performative & SASL Policy Guard
// Standalone deterministic Pure-GS zero-libc security verifier gate (42 checks).
// Strict single-use linear s:ints, zero recursion, zero signed i32 bit-31 shifts.
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..511]     : input AMQP 1.0 protocol header / frame / SASL mechanism bytes
//   s[1024..1047] : parser outputs & scratch
//   s[7936..7943] : (overall_ok, passed, total, last_fail, frame_ok, sasl_ok, abi_ver=1, magic=0x414D5150)
//   s[7944..7985] : per-check PASS(1)/FAIL(0) flags (1..42)

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers (no signed i32 bit-31 shifts)
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;
fn u16be(s:ints, i:int) -> int = u8(s, i) * 256 + u8(s, i + 1);

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a & 255), i + 1, b & 255), i + 2, c & 255), i + 3, d & 255);
fn wb8(s:ints, i:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  wb4(wb4(s, i, a, b, c, d), i + 4, e, f, g, h);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn __l_err(s:ints, code:int) -> ints =
  r(s, 1024) == 0 ? w(s, 1024, code) : s;

fn reset_out(s:ints) -> ints = zero_range(s, 1024, 24);

// Error codes in s[1024]:
//   0  = OK
//   1  = truncated / bad length
//   2  = bad AMQP protocol header magic
//   3  = bad protocol id or version
//   4  = bad frame SIZE (<8 or >65536 anti-DoS)
//   5  = bad DOFF (<2 or DOFF*4 > SIZE)
//   6  = bad frame TYPE (not 0x00 or 0x01)
//   7  = trailing bytes (total_len > SIZE)
//   8  = malformed / truncated descriptor or missing LIST marker
//   9  = unknown or cross-type performative/SASL descriptor
//   10 = SASL mechanism rejected (PLAIN/ANONYMOUS downgrade or unknown/oversized)

// ---------------------------------------------------------------------------
// AMQP 1.0 Protocol Header (8 bytes: "AMQP", id=0|3, major=1, minor=0, rev=0)
// ---------------------------------------------------------------------------
fn parse_amqp_proto_hdr(s:ints, total_len:int) -> ints =
  let s0 = reset_out(s) in
  total_len != 8 ? __l_err(s0, 1) :
  (u8(s0, 0) != 65 || u8(s0, 1) != 77 || u8(s0, 2) != 81 || u8(s0, 3) != 80) ? __l_err(s0, 2) :
  let pid = u8(s0, 4) in
  let maj = u8(s0, 5) in
  let mn = u8(s0, 6) in
  let rv = u8(s0, 7) in
  (pid != 0 && pid != 3) ? __l_err(s0, 3) :
  (maj != 1 || mn != 0 || rv != 0) ? __l_err(s0, 3) :
  w(s0, 1025, pid);

// ---------------------------------------------------------------------------
// AMQP 1.0 Frame Header, Extended Header & Performative/SASL Descriptor
// ---------------------------------------------------------------------------
fn is_valid_amqp_perf(code:int) -> int = (code >= 16 && code <= 24) ? 1 : 0; // 0x10..0x18
fn is_valid_sasl_perf(code:int) -> int = (code >= 64 && code <= 68) ? 1 : 0; // 0x40..0x44
fn is_list_ctor(c:int) -> int = (c == 69 || c == 192 || c == 208) ? 1 : 0; // 0x45, 0xC0, 0xD0

fn check_descriptor_and_body(s:ints, body_off:int, end_off:int, ftype:int) -> ints =
  body_off >= end_off ? __l_err(s, 8) :
  u8(s, body_off) != 0 ? __l_err(s, 8) :
  body_off + 2 > end_off ? __l_err(s, 8) :
  let ctor = u8(s, body_off + 1) in
  ctor == 83 ? ( // 0x53 smallulong (1B code)
    body_off + 4 > end_off ? __l_err(s, 8) :
    let code = u8(s, body_off + 2) in
    let list_b = u8(s, body_off + 3) in
    let ok = ftype == 0 ? is_valid_amqp_perf(code) : is_valid_sasl_perf(code) in
    ok == 0 ? __l_err(s, 9) :
    is_list_ctor(list_b) == 0 ? __l_err(s, 8) :
    w(w(s, 1030, code), 1031, 1)
  ) :
  ctor == 128 ? ( // 0x80 ulong (8B BE code; upper 7 bytes must be 0)
    body_off + 11 > end_off ? __l_err(s, 8) :
    let z = u8(s, body_off + 2) | u8(s, body_off + 3) | u8(s, body_off + 4) |
            u8(s, body_off + 5) | u8(s, body_off + 6) | u8(s, body_off + 7) | u8(s, body_off + 8) in
    let code = u8(s, body_off + 9) in
    let list_b = u8(s, body_off + 10) in
    z != 0 ? __l_err(s, 9) :
    let ok = ftype == 0 ? is_valid_amqp_perf(code) : is_valid_sasl_perf(code) in
    ok == 0 ? __l_err(s, 9) :
    is_list_ctor(list_b) == 0 ? __l_err(s, 8) :
    w(w(s, 1030, code), 1031, 1)
  ) :
  __l_err(s, 8);

fn parse_amqp_frame(s:ints, total_len:int) -> ints =
  let s0 = reset_out(s) in
  total_len < 8 ? __l_err(s0, 1) :
  let sz_hi = u16be(s0, 0) in
  let sz_lo = u16be(s0, 2) in
  let size_ok = ((sz_hi == 0 && sz_lo >= 8) || (sz_hi == 1 && sz_lo == 0)) ? 1 : 0 in
  let sz = sz_hi == 1 ? 65536 : sz_lo in
  let doff = u8(s0, 4) in
  let ftype = u8(s0, 5) in
  let chan = u16be(s0, 6) in
  let hdr_bytes = doff * 4 in
  size_ok == 0 ? __l_err(s0, 4) :
  doff < 2 ? __l_err(s0, 5) :
  hdr_bytes > sz ? __l_err(s0, 5) :
  (ftype != 0 && ftype != 1) ? __l_err(s0, 6) :
  total_len < sz ? __l_err(s0, 1) :
  total_len > sz ? __l_err(s0, 7) :
  let s1 = w(w(w(w(s0, 1026, sz), 1027, doff), 1028, ftype), 1029, chan) in
  hdr_bytes == sz ? (
    ftype == 0 ? w(s1, 1032, 1) : __l_err(s1, 8) // empty heartbeat valid only for AMQP type 0x00
  ) :
  check_descriptor_and_body(s1, hdr_bytes, sz, ftype);

// ---------------------------------------------------------------------------
// SASL Mechanism Policy Guard (bytes at s[off..off+mlen])
// ---------------------------------------------------------------------------
fn is_scram_sha256(s:ints, off:int, mlen:int) -> int =
  mlen != 13 ? 0 :
  (u8(s, off) == 83 && u8(s, off + 1) == 67 && u8(s, off + 2) == 82 && u8(s, off + 3) == 65 &&
   u8(s, off + 4) == 77 && u8(s, off + 5) == 45 && u8(s, off + 6) == 83 && u8(s, off + 7) == 72 &&
   u8(s, off + 8) == 65 && u8(s, off + 9) == 45 && u8(s, off + 10) == 50 && u8(s, off + 11) == 53 &&
   u8(s, off + 12) == 54) ? 1 : 0;

fn is_external(s:ints, off:int, mlen:int) -> int =
  mlen != 8 ? 0 :
  (u8(s, off) == 69 && u8(s, off + 1) == 88 && u8(s, off + 2) == 84 && u8(s, off + 3) == 69 &&
   u8(s, off + 4) == 82 && u8(s, off + 5) == 78 && u8(s, off + 6) == 65 && u8(s, off + 7) == 76) ? 1 : 0;

fn is_plain(s:ints, off:int, mlen:int) -> int =
  mlen != 5 ? 0 :
  (u8(s, off) == 80 && u8(s, off + 1) == 76 && u8(s, off + 2) == 65 &&
   u8(s, off + 3) == 73 && u8(s, off + 4) == 78) ? 1 : 0;

fn is_anonymous(s:ints, off:int, mlen:int) -> int =
  mlen != 9 ? 0 :
  (u8(s, off) == 65 && u8(s, off + 1) == 78 && u8(s, off + 2) == 79 && u8(s, off + 3) == 78 &&
   u8(s, off + 4) == 89 && u8(s, off + 5) == 77 && u8(s, off + 6) == 79 && u8(s, off + 7) == 85 &&
   u8(s, off + 8) == 83) ? 1 : 0;

fn eval_sasl_mech(s:ints, off:int, mlen:int, strict:int) -> ints =
  let s0 = reset_out(s) in
  (mlen <= 0 || mlen > 20) ? __l_err(s0, 10) :
  let ok_strong = (is_scram_sha256(s0, off, mlen) == 1 || is_external(s0, off, mlen) == 1) ? 1 : 0 in
  let is_weak = (is_plain(s0, off, mlen) == 1 || is_anonymous(s0, off, mlen) == 1) ? 1 : 0 in
  ok_strong == 1 ? w(s0, 1033, 1) :
  (strict == 0 && is_weak == 1) ? w(s0, 1033, 2) :
  __l_err(s0, 10);

// ---------------------------------------------------------------------------
// Check helpers & builders
// ---------------------------------------------------------------------------
fn chk_eq(s:ints, idx:int, slot:int, exp:int) -> ints =
  w(s, 7943 + idx, r(s, slot) == exp ? 1 : 0);

fn chk_eq2(s:ints, idx:int, a:int, ea:int, b:int, eb:int) -> ints =
  w(s, 7943 + idx, (r(s, a) == ea && r(s, b) == eb) ? 1 : 0);

fn chk_eq3(s:ints, idx:int, a:int, ea:int, b:int, eb:int, c:int, ec:int) -> ints =
  w(s, 7943 + idx, (r(s, a) == ea && r(s, b) == eb && r(s, c) == ec) ? 1 : 0);

fn put_frame_s(s:ints, sz:int, doff:int, ftype:int, chan:int, perf:int, list_b:int) -> ints =
  let s1 = wb8(s, 0, 0, 0, sz / 256, sz & 255, doff, ftype, chan / 256, chan & 255) in
  wb4(s1, doff * 4, 0, 83, perf, list_b);

// ---------------------------------------------------------------------------
// Checks 1..10: AMQP 1.0 Protocol Header (8 bytes)
// ---------------------------------------------------------------------------
fn run_c1_c10(s:ints) -> ints =
  // 1: valid AMQP 1.0 header ("AMQP\0\1\0\0")
  let s1 = chk_eq2(parse_amqp_proto_hdr(wb8(s, 0, 65, 77, 81, 80, 0, 1, 0, 0), 8), 1, 1024, 0, 1025, 0) in
  // 2: valid SASL header ("AMQP\3\1\0\0")
  let s2 = chk_eq2(parse_amqp_proto_hdr(wb8(s1, 0, 65, 77, 81, 80, 3, 1, 0, 0), 8), 2, 1024, 0, 1025, 3) in
  // 3: truncated header (7B)
  let s3 = chk_eq(parse_amqp_proto_hdr(wb8(s2, 0, 65, 77, 81, 80, 0, 1, 0, 0), 7), 3, 1024, 1) in
  // 4: oversized header (9B)
  let s4 = chk_eq(parse_amqp_proto_hdr(wb8(s3, 0, 65, 77, 81, 80, 0, 1, 0, 0), 9), 4, 1024, 1) in
  // 5: bad magic "BMQP"
  let s5 = chk_eq(parse_amqp_proto_hdr(wb8(s4, 0, 66, 77, 81, 80, 0, 1, 0, 0), 8), 5, 1024, 2) in
  // 6: bad magic "AMQQ"
  let s6 = chk_eq(parse_amqp_proto_hdr(wb8(s5, 0, 65, 77, 81, 81, 0, 1, 0, 0), 8), 6, 1024, 2) in
  // 7: bad protocol id 2 (TLS)
  let s7 = chk_eq(parse_amqp_proto_hdr(wb8(s6, 0, 65, 77, 81, 80, 2, 1, 0, 0), 8), 7, 1024, 3) in
  // 8: AMQP 0-9-1 downgrade header (0,0,9,1)
  let s8 = chk_eq(parse_amqp_proto_hdr(wb8(s7, 0, 65, 77, 81, 80, 0, 0, 9, 1), 8), 8, 1024, 3) in
  // 9: bad minor version (1.1.0)
  let s9 = chk_eq(parse_amqp_proto_hdr(wb8(s8, 0, 65, 77, 81, 80, 0, 1, 1, 0), 8), 9, 1024, 3) in
  // 10: bad revision (1.0.1)
  chk_eq(parse_amqp_proto_hdr(wb8(s9, 0, 65, 77, 81, 80, 0, 1, 0, 1), 8), 10, 1024, 3);

// ---------------------------------------------------------------------------
// Checks 11..22: Frame Header Framing, SIZE/DOFF/TYPE Bounds & Heartbeat
// ---------------------------------------------------------------------------
fn run_c11_c22(s:ints) -> ints =
  // 11: valid empty heartbeat (SIZE=8, DOFF=2, TYPE=0x00, CHAN=0)
  let s1 = chk_eq3(parse_amqp_frame(wb8(s, 0, 0, 0, 0, 8, 2, 0, 0, 0), 8), 11, 1024, 0, 1026, 8, 1032, 1) in
  // 12: empty frame rejected for SASL TYPE=0x01
  let s2 = chk_eq(parse_amqp_frame(wb8(s1, 0, 0, 0, 0, 8, 2, 1, 0, 0), 8), 12, 1024, 8) in
  // 13: truncated frame header (7B)
  let s3 = chk_eq(parse_amqp_frame(wb8(s2, 0, 0, 0, 0, 8, 2, 0, 0, 0), 7), 13, 1024, 1) in
  // 14: SIZE < 8 (4) rejected
  let s4 = chk_eq(parse_amqp_frame(wb8(s3, 0, 0, 0, 0, 4, 2, 0, 0, 0), 8), 14, 1024, 4) in
  // 15: SIZE > 65536 (65537) anti-DoS rejected
  let s5 = chk_eq(parse_amqp_frame(wb8(s4, 0, 0, 1, 0, 1, 2, 0, 0, 0), 8), 15, 1024, 4) in
  // 16: SIZE = 0x00020000 rejected
  let s6 = chk_eq(parse_amqp_frame(wb8(s5, 0, 0, 2, 0, 0, 2, 0, 0, 0), 8), 16, 1024, 4) in
  // 17: DOFF < 2 (1) rejected
  let s7 = chk_eq(parse_amqp_frame(wb8(s6, 0, 0, 0, 0, 8, 1, 0, 0, 0), 8), 17, 1024, 5) in
  // 18: DOFF*4 > SIZE (DOFF=3, SIZE=8) rejected
  let s8 = chk_eq(parse_amqp_frame(wb8(s7, 0, 0, 0, 0, 8, 3, 0, 0, 0), 8), 18, 1024, 5) in
  // 19: invalid TYPE=0x02 rejected
  let s9 = chk_eq(parse_amqp_frame(wb8(s8, 0, 0, 0, 0, 8, 2, 2, 0, 0), 8), 19, 1024, 6) in
  // 20: truncated body (SIZE=16, total=12)
  let s10 = chk_eq(parse_amqp_frame(wb8(s9, 0, 0, 0, 0, 16, 2, 0, 0, 0), 12), 20, 1024, 1) in
  // 21: trailing bytes (SIZE=8, total=12)
  let s11 = chk_eq(parse_amqp_frame(wb8(s10, 0, 0, 0, 0, 8, 2, 0, 0, 0), 12), 21, 1024, 7) in
  // 22: valid extended header (DOFF=3 -> body at 12, SIZE=16) with Open (0x10) & list0 (0x45)
  let p22 = put_frame_s(zero_range(s11, 0, 20), 16, 3, 0, 5, 16, 69) in
  chk_eq3(parse_amqp_frame(p22, 16), 22, 1024, 0, 1029, 5, 1030, 16);

// ---------------------------------------------------------------------------
// Checks 23..35: Performative & SASL Descriptor Allowlist & Cross-Type Guards
// ---------------------------------------------------------------------------
fn run_c23_c35(s:ints) -> ints =
  // 23: Open (0x10) + list8 (0xC0)
  let s1 = chk_eq3(parse_amqp_frame(put_frame_s(s, 12, 2, 0, 0, 16, 192), 12), 23, 1024, 0, 1030, 16, 1031, 1) in
  // 24: Begin (0x11) + list32 (0xD0)
  let s2 = chk_eq2(parse_amqp_frame(put_frame_s(s1, 12, 2, 0, 1, 17, 208), 12), 24, 1024, 0, 1030, 17) in
  // 25: Transfer (0x14)
  let s3 = chk_eq2(parse_amqp_frame(put_frame_s(s2, 12, 2, 0, 2, 20, 192), 12), 25, 1024, 0, 1030, 20) in
  // 26: Close (0x18) + list0 (0x45)
  let s4 = chk_eq2(parse_amqp_frame(put_frame_s(s3, 12, 2, 0, 0, 24, 69), 12), 26, 1024, 0, 1030, 24) in
  // 27: ulong 8B descriptor for Attach (0x12) -> total=19B
  let u1 = wb8(s4, 0, 0, 0, 0, 19, 2, 0, 0, 0) in
  let u2 = wb8(u1, 8, 0, 128, 0, 0, 0, 0, 0, 0) in
  let u3 = wb4(u2, 16, 0, 18, 192, 0) in
  let s5 = chk_eq2(parse_amqp_frame(u3, 19), 27, 1024, 0, 1030, 18) in
  // 28: ulong 8B descriptor with non-zero upper byte rejected
  let ub = wb8(wb8(s5, 0, 0, 0, 0, 19, 2, 0, 0, 0), 8, 0, 128, 0, 1, 0, 0, 0, 0) in
  let s6 = chk_eq(parse_amqp_frame(wb4(ub, 16, 0, 18, 192, 0), 19), 28, 1024, 9) in
  // 29: SASL Mechanisms (0x40) on TYPE=0x01
  let s7 = chk_eq2(parse_amqp_frame(put_frame_s(s6, 12, 2, 1, 0, 64, 192), 12), 29, 1024, 0, 1030, 64) in
  // 30: SASL Outcome (0x44) on TYPE=0x01
  let s8 = chk_eq2(parse_amqp_frame(put_frame_s(s7, 12, 2, 1, 0, 68, 192), 12), 30, 1024, 0, 1030, 68) in
  // 31: cross-type SASL descriptor (0x40) inside AMQP TYPE=0x00 rejected
  let s9 = chk_eq(parse_amqp_frame(put_frame_s(s8, 12, 2, 0, 0, 64, 192), 12), 31, 1024, 9) in
  // 32: cross-type AMQP descriptor (0x10) inside SASL TYPE=0x01 rejected
  let s10 = chk_eq(parse_amqp_frame(put_frame_s(s9, 12, 2, 1, 0, 16, 192), 12), 32, 1024, 9) in
  // 33: unknown AMQP descriptor (0x19) rejected
  let s11 = chk_eq(parse_amqp_frame(put_frame_s(s10, 12, 2, 0, 0, 25, 192), 12), 33, 1024, 9) in
  // 34: missing descriptor marker (0x53 instead of 0x00) rejected
  let s12 = chk_eq(parse_amqp_frame(wb4(wb8(s11, 0, 0, 0, 0, 12, 2, 0, 0, 0), 8, 83, 16, 192, 0), 12), 34, 1024, 8) in
  // 35: missing LIST constructor (0xA0 instead of 0xC0/0xD0/0x45) rejected
  chk_eq(parse_amqp_frame(put_frame_s(s12, 12, 2, 0, 0, 16, 160), 12), 35, 1024, 8);

// ---------------------------------------------------------------------------
// Checks 36..42: SASL Mechanism Policy Guard
// ---------------------------------------------------------------------------
fn run_c36_c42(s:ints) -> ints =
  // 36: "SCRAM-SHA-256" (13B) allowed in strict mode
  let m1 = wb8(s, 0, 83, 67, 82, 65, 77, 45, 83, 72) in
  let m2 = wb8(m1, 8, 65, 45, 50, 53, 54, 0, 0, 0) in
  let s1 = chk_eq2(eval_sasl_mech(m2, 0, 13, 1), 36, 1024, 0, 1033, 1) in
  // 37: "EXTERNAL" (8B) allowed in strict mode
  let s2 = chk_eq2(eval_sasl_mech(wb8(s1, 0, 69, 88, 84, 69, 82, 78, 65, 76), 0, 8, 1), 37, 1024, 0, 1033, 1) in
  // 38: "PLAIN" (5B) rejected in strict mode
  let s3 = chk_eq(eval_sasl_mech(wb8(s2, 0, 80, 76, 65, 73, 78, 0, 0, 0), 0, 5, 1), 38, 1024, 10) in
  // 39: "PLAIN" (5B) allowed in non-strict mode (slot 1033 == 2)
  let s4 = chk_eq2(eval_sasl_mech(wb8(s3, 0, 80, 76, 65, 73, 78, 0, 0, 0), 0, 5, 0), 39, 1024, 0, 1033, 2) in
  // 40: "ANONYMOUS" (9B) rejected in strict mode
  let a1 = wb1(wb8(s4, 0, 65, 78, 79, 78, 89, 77, 79, 85), 8, 83) in
  let s5 = chk_eq(eval_sasl_mech(a1, 0, 9, 1), 40, 1024, 10) in
  // 41: empty mechanism rejected
  let s6 = chk_eq(eval_sasl_mech(s5, 0, 0, 1), 41, 1024, 10) in
  // 42: oversized mechanism (21B > 20B) rejected
  chk_eq(eval_sasl_mech(s6, 0, 21, 0), 42, 1024, 10);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7985] (42 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 42 && r(s, 7938) == 42 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1095586128);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 42,
    run_c36_c42(run_c23_c35(run_c11_c22(run_c1_c10(zero_range(s, 7936, 50))))), 0));
