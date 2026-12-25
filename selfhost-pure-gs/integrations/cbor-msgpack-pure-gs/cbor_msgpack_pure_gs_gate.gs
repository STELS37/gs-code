// Standalone Pure-GS Zero-Libc CBOR (RFC 8949) & MessagePack Binary RPC Codec Gate
// Subsystem: selfhost-pure-gs/integrations/cbor-msgpack-pure-gs/cbor_msgpack_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Uses pure `iterate(...)` loops (zero recursion)
// and single-use linear `s:ints` passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md.
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..1023]    : CBOR wire buffer (one byte 0..255 per i32 word)
//   s[1024..1055] : CBOR decoder/encoder state & parsed output area
//     1024 = err (0=OK, 1=TRUNC, 2=NON_CANONICAL, 3=INDEFINITE, 4=TRAILING_GARBAGE,
//                 5=DEPTH_OVERFLOW, 6=RESERVED_SIMPLE, 7=BAD_UTF8, 8=BAD_MAJOR_OR_AI,
//                 9=STACK_OVERFLOW, 10=BAD_TAG_OR_FLOAT, 11=INVALID_ARG)
//     1025 = cursor
//     1026 = end
//     1027 = depth
//     1028 = max_depth
//     1029 = items_decoded
//     1030 = last_major (0..7)
//     1031 = last_ai (0..31)
//     1032 = last_val_lo
//     1033 = last_val_hi
//     1034 = last_payload_off
//     1035 = last_payload_len
//     1036 = last_is_neg
//     1037 = last_tag
//     1038 = last_simple
//     1039 = halted
//     1040 = expect_top
//     1041 = enc_len
//     1042..1045 = scratch scalars
//     1046 = sp (container stack pointer)
//     1047 = utf8_ok
//   s[1152..1279] : CBOR iterative container stack (max 32 frames * 2 words: rem_items, is_map)
//   s[1536..1791] : Scratch & accumulator slots (1590=chk_ok accumulator, 1597..1599=group sums)
//   s[2048..2079] : MessagePack decoder/encoder state & parsed output area
//     2048 = mp_err (0=OK, 1=TRUNC, 2=RESERVED_0XC1, 3=TRAILING_GARBAGE, 4=DEPTH_OVERFLOW,
//                    5=BAD_UTF8, 6=UNSUPPORTED_TYPE, 7=STACK_OVERFLOW, 8=INVALID_ARG)
//     2049 = mp_cursor
//     2050 = mp_end
//     2051 = mp_depth
//     2052 = mp_max_depth
//     2053 = mp_items
//     2054 = mp_last_type (0=nil, 1=bool, 2=uint, 3=int, 4=str, 5=bin, 6=array, 7=map)
//     2055 = mp_last_val_lo
//     2056 = mp_last_val_hi
//     2057 = mp_last_off
//     2058 = mp_last_len
//     2059 = mp_halted
//     2060 = mp_sp
//     2061 = mp_enc_len
//     2062..2063 = scratch
//     2064 = mp_expect_top
//     2065 = mp_utf8_ok
//   s[2176..2303] : MessagePack iterative container stack (max 32 frames * 2 words)
//   s[3072..4095] : MessagePack wire buffer
//   s[7936..7943] : Gate summary (overall_ok, passed, total, last_fail, cbor_pos_ok, cbor_neg_ok, mp_ok, magic)
//   s[7944..7975] : Per-check PASS(1)/FAIL(0) flags for checks 1..32

// ---------------------------------------------------------------------------
// Low-level linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn fill_seq_step(s:ints, i:int, base:int, seed:int) -> ints = w(s, base + i, (seed + i) & 255);
fn fill_seq(s:ints, base:int, n:int, seed:int) -> ints = iterate(fill_seq_step, n, s, base, seed);

// Signed-shift-safe u32 big-endian pack (avoids Pure-GS exit 3 trap when b0 >= 128)
fn pack_u32be(b0:int, b1:int, b2:int, b3:int) -> int =
  let base = ((b0 & 127) << 24) | ((b1 & 255) << 16) | ((b2 & 255) << 8) | (b3 & 255) in
  (b0 & 128) != 0 ? (base - 2147483647 - 1) : base;

fn rd_u16be(s:ints, off:int) -> int =
  ((r(s, off) & 255) << 8) | (r(s, off + 1) & 255);

fn rd_u32be(s:ints, off:int) -> int =
  pack_u32be(r(s, off) & 255, r(s, off + 1) & 255, r(s, off + 2) & 255, r(s, off + 3) & 255);

fn wr_u16be(s:ints, off:int, v:int) -> ints =
  w(w(s, off, (v >> 8) & 255), off + 1, v & 255);

fn wr_u32be(s:ints, off:int, v:int) -> ints =
  w(w(w(w(s, off, (v >> 24) & 255), off + 1, (v >> 16) & 255), off + 2, (v >> 8) & 255), off + 3, v & 255);

// Unsigned 32-bit comparison helper for i32 values
fn u32_lt(a:int, b:int) -> int =
  let sa = a < 0 ? 1 : 0 in
  let sb = b < 0 ? 1 : 0 in
  sa != sb ? (sa < sb ? 1 : 0) : (a < b ? 1 : 0);

// Record check result at 7943+id, update passed(7937), total(7938), last_fail(7939)
fn rec(s:ints, id:int, pass:int) -> ints =
  let ok = pass == 1 ? 1 : 0 in
  let p = r(s, 7937) + ok in
  let t = r(s, 7938) + 1 in
  let lf = ok == 0 ? id : r(s, 7939) in
  w(w(w(w(s, 7943 + id, ok), 7937, p), 7938, t), 7939, lf);

fn and_acc(s:ints, cond:int) -> ints =
  cond == 1 ? s : w(s, 1590, 0);

// ---------------------------------------------------------------------------
// Strict UTF-8 Validator (RFC 3629) — pure iterative, zero recursion
// ---------------------------------------------------------------------------
fn utf8_step(s:ints, i:int, base:int, st_s:int, md_s:int, ok_s:int) -> ints =
  r(s, ok_s) == 0 ? s :
  let b = r(s, base + i) & 255 in
  let rem = r(s, st_s) in
  let md = r(s, md_s) in
  rem > 0 ? (
    let cont_ok =
      md == 1 ? (b >= 160 && b <= 191 ? 1 : 0) :
      md == 2 ? (b >= 128 && b <= 159 ? 1 : 0) :
      md == 3 ? (b >= 144 && b <= 191 ? 1 : 0) :
      md == 4 ? (b >= 128 && b <= 143 ? 1 : 0) :
      (b >= 128 && b <= 191 ? 1 : 0) in
    cont_ok == 0 ? w(s, ok_s, 0) : w(w(s, st_s, rem - 1), md_s, 0)
  ) : (
    b <= 127 ? s :
    b >= 194 && b <= 223 ? w(w(s, st_s, 1), md_s, 0) :
    b == 224 ? w(w(s, st_s, 2), md_s, 1) :
    b >= 225 && b <= 236 ? w(w(s, st_s, 2), md_s, 0) :
    b == 237 ? w(w(s, st_s, 2), md_s, 2) :
    b >= 238 && b <= 239 ? w(w(s, st_s, 2), md_s, 0) :
    b == 240 ? w(w(s, st_s, 3), md_s, 3) :
    b >= 241 && b <= 243 ? w(w(s, st_s, 3), md_s, 0) :
    b == 244 ? w(w(s, st_s, 3), md_s, 4) :
    w(s, ok_s, 0)
  );

fn validate_utf8(s:ints, base:int, len:int, st_s:int, md_s:int, ok_s:int) -> ints =
  let s0 = w(w(w(s, st_s, 0), md_s, 0), ok_s, 1) in
  let s1 = iterate(utf8_step, len, s0, base, st_s, md_s, ok_s) in
  (r(s1, ok_s) == 1 && r(s1, st_s) == 0) ? s1 : w(s1, ok_s, 0);

// ---------------------------------------------------------------------------
// Part 1: RFC 8949 CBOR Canonical Encoder (major types 0..7)
// ---------------------------------------------------------------------------
fn cbor_enc_head(s:ints, off:int, major:int, hi:int, lo:int) -> ints =
  let m = (major & 7) << 5 in
  hi == 0 && u32_lt(lo, 24) == 1 ?
    w(w(s, off, m | lo), 1041, 1) :
  hi == 0 && u32_lt(lo, 256) == 1 ?
    w(w(w(s, off, m | 24), off + 1, lo & 255), 1041, 2) :
  hi == 0 && u32_lt(lo, 65536) == 1 ?
    w(wr_u16be(w(s, off, m | 25), off + 1, lo), 1041, 3) :
  hi == 0 ?
    w(wr_u32be(w(s, off, m | 26), off + 1, lo), 1041, 5) :
    w(wr_u32be(wr_u32be(w(s, off, m | 27), off + 1, hi), off + 5, lo), 1041, 9);

fn cbor_enc_simple(s:ints, off:int, sv:int) -> ints =
  sv < 0 || sv > 255 ? w(w(s, 1024, 11), 1041, 0) :
  sv >= 24 && sv <= 31 ? w(w(s, 1024, 6), 1041, 0) :
  sv < 24 ? w(w(s, off, 224 | sv), 1041, 1) :
  w(w(w(s, off, 248), off + 1, sv), 1041, 2);

// ---------------------------------------------------------------------------
// Part 2: RFC 8949 CBOR Fail-Closed Iterative Decoder (major types 0..7)
// ---------------------------------------------------------------------------
fn cbor_fail(s:ints, code:int) -> ints =
  w(w(s, 1024, code), 1039, 1);

fn cbor_pop_one(s:ints, sp:int) -> ints =
  let base = 1152 + (sp - 1) * 2 in
  r(s, base) > 0 ? s :
  let sp2 = sp - 1 in
  let s1 = w(w(s, 1046, sp2), 1027, r(s, 1027) - 1) in
  sp2 > 0 ? w(s1, 1152 + (sp2 - 1) * 2, r(s1, 1152 + (sp2 - 1) * 2) - 1) : w(s1, 1040, 0);

fn cbor_pop_step(s:ints, i:int) -> ints =
  let sp = r(s, 1046) in
  sp <= 0 ? s : cbor_pop_one(s, sp);

fn cbor_complete_item(s:ints) -> ints =
  let sp = r(s, 1046) in
  sp == 0 ? w(s, 1040, 0) :
  let base = 1152 + (sp - 1) * 2 in
  let s1 = w(s, base, r(s, base) - 1) in
  iterate(cbor_pop_step, 32, s1);

fn cbor_push_container(s:ints, count:int, is_map:int) -> ints =
  let sp = r(s, 1046) in
  let nd = r(s, 1027) + 1 in
  nd > r(s, 1028) ? cbor_fail(s, 5) :
  sp >= 32 ? cbor_fail(s, 9) :
  let base = 1152 + sp * 2 in
  count == 0 ? cbor_complete_item(s) :
  w(w(w(w(s, base, count), base + 1, is_map), 1046, sp + 1), 1027, nd);

fn cbor_dec_arg(s:ints, cur:int, end:int, ai:int) -> ints =
  ai < 24 ?
    w(w(w(s, 1032, ai), 1033, 0), 1025, cur + 1) :
  ai == 24 ? (
    cur + 2 > end ? cbor_fail(s, 1) :
    let v = r(s, cur + 1) & 255 in
    v < 24 ? cbor_fail(s, 2) :
    w(w(w(s, 1032, v), 1033, 0), 1025, cur + 2)
  ) :
  ai == 25 ? (
    cur + 3 > end ? cbor_fail(s, 1) :
    let v = rd_u16be(s, cur + 1) in
    v < 256 ? cbor_fail(s, 2) :
    w(w(w(s, 1032, v), 1033, 0), 1025, cur + 3)
  ) :
  ai == 26 ? (
    cur + 5 > end ? cbor_fail(s, 1) :
    let v = rd_u32be(s, cur + 1) in
    u32_lt(v, 65536) == 1 ? cbor_fail(s, 2) :
    w(w(w(s, 1032, v), 1033, 0), 1025, cur + 5)
  ) :
  ai == 27 ? (
    cur + 9 > end ? cbor_fail(s, 1) :
    let hi = rd_u32be(s, cur + 1) in
    let lo = rd_u32be(s, cur + 5) in
    hi == 0 ? cbor_fail(s, 2) :
    w(w(w(s, 1032, lo), 1033, hi), 1025, cur + 9)
  ) :
  ai == 31 ? cbor_fail(s, 3) :
  cbor_fail(s, 8);

fn cbor_dec_major7(s:ints, cur:int, end:int, ai:int) -> ints =
  ai <= 23 ?
    cbor_complete_item(w(w(w(s, 1038, ai), 1032, ai), 1025, cur + 1)) :
  ai == 24 ? (
    cur + 2 > end ? cbor_fail(s, 1) :
    let sv = r(s, cur + 1) & 255 in
    sv < 32 ? cbor_fail(s, 6) :
    cbor_complete_item(w(w(w(s, 1038, sv), 1032, sv), 1025, cur + 2))
  ) :
  ai == 25 ? (
    cur + 3 > end ? cbor_fail(s, 1) :
    let hv = rd_u16be(s, cur + 1) in
    cbor_complete_item(w(w(w(s, 1032, hv), 1033, 0), 1025, cur + 3))
  ) :
  ai == 26 ? (
    cur + 5 > end ? cbor_fail(s, 1) :
    let fv = rd_u32be(s, cur + 1) in
    cbor_complete_item(w(w(w(s, 1032, fv), 1033, 0), 1025, cur + 5))
  ) :
  ai == 27 ? (
    cur + 9 > end ? cbor_fail(s, 1) :
    let hi = rd_u32be(s, cur + 1) in
    let lo = rd_u32be(s, cur + 5) in
    cbor_complete_item(w(w(w(s, 1032, lo), 1033, hi), 1025, cur + 9))
  ) :
  ai == 31 ? cbor_fail(s, 3) :
  cbor_fail(s, 8);

fn cbor_dec_bytes(s:ints, ncur:int, lo:int, hi:int, end:int, is_text:int) -> ints =
  hi != 0 || ncur + lo > end ? cbor_fail(s, 1) :
  is_text == 0 ? cbor_complete_item(w(w(w(s, 1034, ncur), 1035, lo), 1025, ncur + lo)) :
  let s2 = validate_utf8(s, ncur, lo, 1042, 1043, 1047) in
  r(s2, 1047) == 0 ? cbor_fail(s2, 7) :
  cbor_complete_item(w(w(w(s2, 1034, ncur), 1035, lo), 1025, ncur + lo));

fn cbor_dec_major0_6(s:ints, cur:int, end:int, major:int, ai:int) -> ints =
  let s1 = cbor_dec_arg(s, cur, end, ai) in
  r(s1, 1024) != 0 ? s1 :
  let lo = r(s1, 1032) in
  let hi = r(s1, 1033) in
  let ncur = r(s1, 1025) in
  major == 0 ? cbor_complete_item(s1) :
  major == 1 ? cbor_complete_item(w(s1, 1036, 1)) :
  major == 2 ? cbor_dec_bytes(s1, ncur, lo, hi, end, 0) :
  major == 3 ? cbor_dec_bytes(s1, ncur, lo, hi, end, 1) :
  major == 4 ? (hi != 0 || lo > 256 ? cbor_fail(s1, 1) : cbor_push_container(s1, lo, 0)) :
  major == 5 ? (hi != 0 || lo > 128 ? cbor_fail(s1, 1) : cbor_push_container(s1, lo * 2, 1)) :
  major == 6 ? w(s1, 1037, lo) :
  cbor_fail(s1, 8);

fn cbor_dec_one(s:ints) -> ints =
  let cur = r(s, 1025) in
  let end = r(s, 1026) in
  cur >= end ? cbor_fail(s, 1) :
  let ib = r(s, cur) & 255 in
  let major = (ib >> 5) & 7 in
  let ai = ib & 31 in
  let s0 = w(w(w(w(s, 1030, major), 1031, ai), 1036, 0), 1029, r(s, 1029) + 1) in
  major == 7 ? cbor_dec_major7(s0, cur, end, ai) : cbor_dec_major0_6(s0, cur, end, major, ai);

fn cbor_dec_step(s:ints, i:int) -> ints =
  r(s, 1039) != 0 ? s :
  (r(s, 1046) == 0 && r(s, 1040) == 0) ? (
    r(s, 1025) == r(s, 1026) ? w(s, 1039, 1) : cbor_fail(s, 4)
  ) : cbor_dec_one(s);

fn cbor_decode(s:ints, off:int, len:int, max_depth:int) -> ints =
  let s0 = w(w(w(w(w(w(w(w(s, 1024, 0), 1025, off), 1026, off + len), 1027, 0), 1028, max_depth), 1029, 0), 1039, 0), 1040, 1) in
  let s1 = w(w(w(s0, 1046, 0), 1036, 0), 1038, 0) in
  len <= 0 ? cbor_fail(s1, 1) :
  let s2 = iterate(cbor_dec_step, 128, s1) in
  r(s2, 1024) != 0 ? s2 :
  (r(s2, 1046) != 0 || r(s2, 1040) != 0) ? cbor_fail(s2, 1) :
  r(s2, 1025) != r(s2, 1026) ? cbor_fail(s2, 4) :
  s2;

// ---------------------------------------------------------------------------
// Part 3: MessagePack Fail-Closed Iterative Decoder
// ---------------------------------------------------------------------------
fn mp_fail(s:ints, code:int) -> ints =
  w(w(s, 2048, code), 2059, 1);

fn mp_pop_one(s:ints, sp:int) -> ints =
  let base = 2176 + (sp - 1) * 2 in
  r(s, base) > 0 ? s :
  let sp2 = sp - 1 in
  let s1 = w(w(s, 2060, sp2), 2051, r(s, 2051) - 1) in
  sp2 > 0 ? w(s1, 2176 + (sp2 - 1) * 2, r(s1, 2176 + (sp2 - 1) * 2) - 1) : w(s1, 2064, 0);

fn mp_pop_step(s:ints, i:int) -> ints =
  let sp = r(s, 2060) in
  sp <= 0 ? s : mp_pop_one(s, sp);

fn mp_complete_item(s:ints) -> ints =
  let sp = r(s, 2060) in
  sp == 0 ? w(s, 2064, 0) :
  let base = 2176 + (sp - 1) * 2 in
  let s1 = w(s, base, r(s, base) - 1) in
  iterate(mp_pop_step, 32, s1);

fn mp_push_container(s:ints, count:int, is_map:int) -> ints =
  let sp = r(s, 2060) in
  let nd = r(s, 2051) + 1 in
  nd > r(s, 2052) ? mp_fail(s, 4) :
  sp >= 32 ? mp_fail(s, 7) :
  let base = 2176 + sp * 2 in
  count == 0 ? mp_complete_item(s) :
  w(w(w(w(s, base, count), base + 1, is_map), 2060, sp + 1), 2051, nd);

fn mp_dec_str(s:ints, off:int, len:int, end:int) -> ints =
  off + len > end ? mp_fail(s, 1) :
  let s1 = validate_utf8(s, off, len, 2062, 2063, 2065) in
  r(s1, 2065) == 0 ? mp_fail(s1, 5) :
  mp_complete_item(w(w(w(w(s1, 2054, 4), 2057, off), 2058, len), 2049, off + len));

fn mp_dec_bin(s:ints, off:int, len:int, end:int) -> ints =
  off + len > end ? mp_fail(s, 1) :
  mp_complete_item(w(w(w(w(s, 2054, 5), 2057, off), 2058, len), 2049, off + len));

fn mp_dec_lo(s0:ints, cur:int, end:int, b:int) -> ints =
  b <= 127 ? mp_complete_item(w(w(w(w(s0, 2054, 2), 2055, b), 2056, 0), 2049, cur + 1)) :
  b >= 128 && b <= 143 ? mp_push_container(w(w(s0, 2054, 7), 2049, cur + 1), (b - 128) * 2, 1) :
  b >= 144 && b <= 159 ? mp_push_container(w(w(s0, 2054, 6), 2049, cur + 1), b - 144, 0) :
  b >= 160 && b <= 191 ? mp_dec_str(s0, cur + 1, b - 160, end) :
  b == 192 ? mp_complete_item(w(w(w(s0, 2054, 0), 2055, 0), 2049, cur + 1)) :
  b == 193 ? mp_fail(s0, 2) :
  b == 194 ? mp_complete_item(w(w(w(s0, 2054, 1), 2055, 0), 2049, cur + 1)) :
  b == 195 ? mp_complete_item(w(w(w(s0, 2054, 1), 2055, 1), 2049, cur + 1)) :
  b == 196 ? (cur + 2 > end ? mp_fail(s0, 1) : mp_dec_bin(s0, cur + 2, r(s0, cur + 1) & 255, end)) :
  b == 197 ? (cur + 3 > end ? mp_fail(s0, 1) : mp_dec_bin(s0, cur + 3, rd_u16be(s0, cur + 1), end)) :
  b == 204 ? (cur + 2 > end ? mp_fail(s0, 1) : mp_complete_item(w(w(w(w(s0, 2054, 2), 2055, r(s0, cur + 1) & 255), 2056, 0), 2049, cur + 2))) :
  b == 205 ? (cur + 3 > end ? mp_fail(s0, 1) : mp_complete_item(w(w(w(w(s0, 2054, 2), 2055, rd_u16be(s0, cur + 1)), 2056, 0), 2049, cur + 3))) :
  b == 206 ? (cur + 5 > end ? mp_fail(s0, 1) : mp_complete_item(w(w(w(w(s0, 2054, 2), 2055, rd_u32be(s0, cur + 1)), 2056, 0), 2049, cur + 5))) :
  b == 207 ? (cur + 9 > end ? mp_fail(s0, 1) : mp_complete_item(w(w(w(w(s0, 2054, 2), 2055, rd_u32be(s0, cur + 5)), 2056, rd_u32be(s0, cur + 1)), 2049, cur + 9))) :
  mp_fail(s0, 6);

fn mp_dec_int8(s0:ints, cur:int, end:int) -> ints =
  cur + 2 > end ? mp_fail(s0, 1) :
  let raw = r(s0, cur + 1) & 255 in
  let sv = raw >= 128 ? raw - 256 : raw in
  mp_complete_item(w(w(w(w(s0, 2054, 3), 2055, sv), 2056, sv < 0 ? -1 : 0), 2049, cur + 2));

fn mp_dec_int16(s0:ints, cur:int, end:int) -> ints =
  cur + 3 > end ? mp_fail(s0, 1) :
  let raw = rd_u16be(s0, cur + 1) in
  let sv = raw >= 32768 ? raw - 65536 : raw in
  mp_complete_item(w(w(w(w(s0, 2054, 3), 2055, sv), 2056, sv < 0 ? -1 : 0), 2049, cur + 3));

fn mp_dec_hi(s0:ints, cur:int, end:int, b:int) -> ints =
  b == 208 ? mp_dec_int8(s0, cur, end) :
  b == 209 ? mp_dec_int16(s0, cur, end) :
  b == 210 ? (cur + 5 > end ? mp_fail(s0, 1) :
    let sv = rd_u32be(s0, cur + 1) in
    mp_complete_item(w(w(w(w(s0, 2054, 3), 2055, sv), 2056, sv < 0 ? -1 : 0), 2049, cur + 5))) :
  b == 211 ? (cur + 9 > end ? mp_fail(s0, 1) :
    mp_complete_item(w(w(w(w(s0, 2054, 3), 2055, rd_u32be(s0, cur + 5)), 2056, rd_u32be(s0, cur + 1)), 2049, cur + 9))) :
  b == 217 ? (cur + 2 > end ? mp_fail(s0, 1) : mp_dec_str(s0, cur + 2, r(s0, cur + 1) & 255, end)) :
  b == 218 ? (cur + 3 > end ? mp_fail(s0, 1) : mp_dec_str(s0, cur + 3, rd_u16be(s0, cur + 1), end)) :
  b == 220 ? (cur + 3 > end ? mp_fail(s0, 1) : mp_push_container(w(w(s0, 2054, 6), 2049, cur + 3), rd_u16be(s0, cur + 1), 0)) :
  b == 222 ? (cur + 3 > end ? mp_fail(s0, 1) : mp_push_container(w(w(s0, 2054, 7), 2049, cur + 3), rd_u16be(s0, cur + 1) * 2, 1)) :
  b >= 224 ? mp_complete_item(w(w(w(w(s0, 2054, 3), 2055, b - 256), 2056, -1), 2049, cur + 1)) :
  mp_fail(s0, 6);

fn mp_dec_one(s:ints) -> ints =
  let cur = r(s, 2049) in
  let end = r(s, 2050) in
  cur >= end ? mp_fail(s, 1) :
  let b = r(s, cur) & 255 in
  let s0 = w(s, 2053, r(s, 2053) + 1) in
  b < 208 ? mp_dec_lo(s0, cur, end, b) : mp_dec_hi(s0, cur, end, b);

fn mp_dec_step(s:ints, i:int) -> ints =
  r(s, 2059) != 0 ? s :
  (r(s, 2060) == 0 && r(s, 2064) == 0) ? (
    r(s, 2049) == r(s, 2050) ? w(s, 2059, 1) : mp_fail(s, 3)
  ) : mp_dec_one(s);

fn mp_decode(s:ints, off:int, len:int, max_depth:int) -> ints =
  let s0 = w(w(w(w(w(w(w(w(s, 2048, 0), 2049, off), 2050, off + len), 2051, 0), 2052, max_depth), 2053, 0), 2059, 0), 2064, 1) in
  let s1 = w(s0, 2060, 0) in
  len <= 0 ? mp_fail(s1, 1) :
  let s2 = iterate(mp_dec_step, 128, s1) in
  r(s2, 2048) != 0 ? s2 :
  (r(s2, 2060) != 0 || r(s2, 2064) != 0) ? mp_fail(s2, 1) :
  r(s2, 2049) != r(s2, 2050) ? mp_fail(s2, 3) :
  s2;

// ---------------------------------------------------------------------------
// Linear test helpers
// ---------------------------------------------------------------------------
fn rt_u32(s:ints, v:int, exp_len:int) -> ints =
  let e = cbor_enc_head(s, 0, 0, 0, v) in
  let l = r(e, 1041) in
  let d = cbor_decode(e, 0, l, 8) in
  let ok = (l == exp_len && r(d, 1024) == 0 && r(d, 1030) == 0 && r(d, 1032) == v && r(d, 1033) == 0) ? 1 : 0 in
  and_acc(d, ok);

fn cbor_exp_err(s:ints, len:int, exp_err:int) -> ints =
  let d = cbor_decode(s, 0, len, 8) in
  and_acc(d, r(d, 1024) == exp_err ? 1 : 0);

fn mp_exp_err(s:ints, len:int, exp_err:int) -> ints =
  let d = mp_decode(s, 3072, len, 8) in
  and_acc(d, r(d, 2048) == exp_err ? 1 : 0);

// ---------------------------------------------------------------------------
// Checks 1–12: CBOR Positive & RFC 8949 Appendix A Vectors
// ---------------------------------------------------------------------------
fn chk_01(s:ints) -> ints =
  let s0 = w(s, 1590, 1) in
  let s1 = rt_u32(s0, 0, 1) in
  let s2 = rt_u32(s1, 1, 1) in
  let s3 = rt_u32(s2, 10, 1) in
  let s4 = rt_u32(s3, 23, 1) in
  let s5 = rt_u32(s4, 24, 2) in
  let s6 = rt_u32(s5, 100, 2) in
  let s7 = rt_u32(s6, 1000, 3) in
  let s8 = rt_u32(s7, 1000000, 5) in
  rec(s8, 1, r(s8, 1590));

fn chk_02(s:ints) -> ints =
  let hi1 = 232 in
  let lo1 = pack_u32be(212, 165, 16, 0) in
  let e1 = cbor_enc_head(s, 0, 0, hi1, lo1) in
  let l1 = r(e1, 1041) in
  let d1 = cbor_decode(e1, 0, 9, 8) in
  let ok1 = (l1 == 9 && r(d1, 1024) == 0 && r(d1, 1033) == hi1 && r(d1, 1032) == lo1) ? 1 : 0 in
  let e2 = cbor_enc_head(d1, 0, 0, -1, -1) in
  let l2 = r(e2, 1041) in
  let d2 = cbor_decode(e2, 0, 9, 8) in
  let ok2 = (l2 == 9 && r(d2, 1024) == 0 && r(d2, 1033) == -1 && r(d2, 1032) == -1) ? 1 : 0 in
  rec(d2, 2, (ok1 == 1 && ok2 == 1) ? 1 : 0);

fn chk_03(s:ints) -> ints =
  let e1 = cbor_enc_head(s, 0, 1, 0, 0) in
  let b1 = r(e1, 0) in
  let d1 = cbor_decode(e1, 0, 1, 8) in
  let ok1 = (b1 == 32 && r(d1, 1024) == 0 && r(d1, 1030) == 1 && r(d1, 1036) == 1 && r(d1, 1032) == 0) ? 1 : 0 in
  let e2 = cbor_enc_head(d1, 0, 1, 0, 99) in
  let b20 = r(e2, 0) in
  let b21 = r(e2, 1) in
  let d2 = cbor_decode(e2, 0, 2, 8) in
  let ok2 = (b20 == 56 && b21 == 99 && r(d2, 1024) == 0 && r(d2, 1032) == 99) ? 1 : 0 in
  let e3 = cbor_enc_head(d2, 0, 1, 0, 999) in
  let b30 = r(e3, 0) in
  let d3 = cbor_decode(e3, 0, 3, 8) in
  let ok3 = (b30 == 57 && r(d3, 1024) == 0 && r(d3, 1032) == 999) ? 1 : 0 in
  rec(d3, 3, (ok1 == 1 && ok2 == 1 && ok3 == 1) ? 1 : 0);

fn chk_04(s:ints) -> ints =
  let d0 = cbor_decode(w(s, 0, 64), 0, 1, 8) in
  let ok0 = (r(d0, 1024) == 0 && r(d0, 1030) == 2 && r(d0, 1035) == 0) ? 1 : 0 in
  let s1 = fill_seq(w(d0, 0, 68), 1, 4, 1) in
  let d1 = cbor_decode(s1, 0, 5, 8) in
  let ok1 = (r(d1, 1024) == 0 && r(d1, 1030) == 2 && r(d1, 1034) == 1 && r(d1, 1035) == 4) ? 1 : 0 in
  let s2 = fill_seq(w(w(d1, 0, 88), 1, 24), 2, 24, 16) in
  let d2 = cbor_decode(s2, 0, 26, 8) in
  let ok2 = (r(d2, 1024) == 0 && r(d2, 1030) == 2 && r(d2, 1035) == 24) ? 1 : 0 in
  rec(d2, 4, (ok0 == 1 && ok1 == 1 && ok2 == 1) ? 1 : 0);

fn chk_05(s:ints) -> ints =
  let d0 = cbor_decode(w(s, 0, 96), 0, 1, 8) in
  let ok0 = (r(d0, 1024) == 0 && r(d0, 1030) == 3 && r(d0, 1035) == 0) ? 1 : 0 in
  let s1 = w(w(w(w(w(d0, 0, 100), 1, 73), 2, 69), 3, 84), 4, 70) in
  let d1 = cbor_decode(s1, 0, 5, 8) in
  let ok1 = (r(d1, 1024) == 0 && r(d1, 1030) == 3 && r(d1, 1035) == 4) ? 1 : 0 in
  rec(d1, 5, (ok0 == 1 && ok1 == 1) ? 1 : 0);

fn chk_06(s:ints) -> ints =
  let s0 = w(s, 1590, 1) in
  let d1 = cbor_decode(w(w(w(s0, 0, 98), 1, 195), 2, 188), 0, 3, 8) in
  let s1 = and_acc(d1, r(d1, 1024) == 0 ? 1 : 0) in
  let d2 = cbor_decode(w(w(w(w(s1, 0, 99), 1, 230), 2, 176), 3, 180), 0, 4, 8) in
  let s2 = and_acc(d2, r(d2, 1024) == 0 ? 1 : 0) in
  let d3 = cbor_decode(w(w(w(w(w(s2, 0, 100), 1, 240), 2, 144), 3, 133), 4, 145), 0, 5, 8) in
  let s3 = and_acc(d3, r(d3, 1024) == 0 ? 1 : 0) in
  rec(s3, 6, r(s3, 1590));

fn cbor_rt_simple(s:ints, sv:int, exp_len:int) -> ints =
  let e = cbor_enc_simple(s, 0, sv) in
  let l = r(e, 1041) in
  let d = cbor_decode(e, 0, l, 8) in
  and_acc(d, (l == exp_len && r(d, 1024) == 0 && r(d, 1038) == sv) ? 1 : 0);

fn chk_07(s:ints) -> ints =
  let s0 = w(s, 1590, 1) in
  let s1 = cbor_rt_simple(s0, 20, 1) in
  let s2 = cbor_rt_simple(s1, 21, 1) in
  let s3 = cbor_rt_simple(s2, 22, 1) in
  let s4 = cbor_rt_simple(s3, 23, 1) in
  let s5 = cbor_rt_simple(s4, 16, 1) in
  rec(s5, 7, r(s5, 1590));

fn chk_08(s:ints) -> ints =
  let s0 = w(s, 1590, 1) in
  let s1 = cbor_rt_simple(s0, 32, 2) in
  let s2 = cbor_rt_simple(s1, 255, 2) in
  let d3 = cbor_decode(w(w(w(s2, 0, 249), 1, 62), 2, 0), 0, 3, 8) in
  let s3 = and_acc(d3, (r(d3, 1024) == 0 && r(d3, 1031) == 25) ? 1 : 0) in
  let s4 = w(w(w(w(w(w(w(w(w(s3, 0, 251), 1, 63), 2, 241), 3, 153), 4, 153), 5, 153), 6, 153), 7, 153), 8, 154) in
  let d4 = cbor_decode(s4, 0, 9, 8) in
  let s5 = and_acc(d4, (r(d4, 1024) == 0 && r(d4, 1031) == 27) ? 1 : 0) in
  rec(s5, 8, r(s5, 1590));

fn chk_09(s:ints) -> ints =
  let s1 = w(w(w(w(w(w(s, 0, 193), 1, 26), 2, 81), 3, 75), 4, 103), 5, 176) in
  let d1 = cbor_decode(s1, 0, 6, 8) in
  let ok = (r(d1, 1024) == 0 && r(d1, 1037) == 1 && r(d1, 1029) == 2) ? 1 : 0 in
  rec(d1, 9, ok);

fn chk_10(s:ints) -> ints =
  let s0 = w(s, 1590, 1) in
  let d0 = cbor_decode(w(s0, 0, 128), 0, 1, 8) in
  let s1 = and_acc(d0, r(d0, 1024) == 0 ? 1 : 0) in
  let d1 = cbor_decode(w(w(w(w(s1, 0, 131), 1, 1), 2, 2), 3, 3), 0, 4, 8) in
  let s2 = and_acc(d1, r(d1, 1024) == 0 ? 1 : 0) in
  let s3 = w(w(w(w(w(w(w(w(s2, 0, 131), 1, 1), 2, 130), 3, 2), 4, 3), 5, 130), 6, 4), 7, 5) in
  let d2 = cbor_decode(s3, 0, 8, 8) in
  let s4 = and_acc(d2, (r(d2, 1024) == 0 && r(d2, 1029) == 8) ? 1 : 0) in
  rec(s4, 10, r(s4, 1590));

fn chk_11(s:ints) -> ints =
  let s0 = w(s, 1590, 1) in
  let d0 = cbor_decode(w(s0, 0, 160), 0, 1, 8) in
  let s1 = and_acc(d0, r(d0, 1024) == 0 ? 1 : 0) in
  let d1 = cbor_decode(w(w(w(w(w(s1, 0, 162), 1, 1), 2, 2), 3, 3), 4, 4), 0, 5, 8) in
  let s2 = and_acc(d1, r(d1, 1024) == 0 ? 1 : 0) in
  let s3 = w(w(w(w(w(w(w(w(w(s2, 0, 162), 1, 97), 2, 97), 3, 1), 4, 97), 5, 98), 6, 130), 7, 2), 8, 3) in
  let d2 = cbor_decode(s3, 0, 9, 8) in
  let s4 = and_acc(d2, (r(d2, 1024) == 0 && r(d2, 1029) == 7) ? 1 : 0) in
  rec(s4, 11, r(s4, 1590));

fn fill_arr_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 129);
fn chk_12(s:ints) -> ints =
  let s1 = w(iterate(fill_arr_step, 8, s, 0), 8, 0) in
  let d1 = cbor_decode(s1, 0, 9, 8) in
  rec(d1, 12, r(d1, 1024) == 0 ? 1 : 0);

// ---------------------------------------------------------------------------
// Checks 13–22: CBOR Negative Fail-Closed Checks
// ---------------------------------------------------------------------------
fn chk_13(s:ints) -> ints =
  let s0 = w(s, 1590, 1) in
  let s1 = cbor_exp_err(w(w(s0, 0, 24), 1, 0), 2, 2) in
  let s2 = cbor_exp_err(w(w(s1, 0, 24), 1, 23), 2, 2) in
  let s3 = cbor_exp_err(w(w(s2, 0, 56), 1, 23), 2, 2) in
  rec(s3, 13, r(s3, 1590));

fn chk_14(s:ints) -> ints =
  let s0 = w(s, 1590, 1) in
  let s1 = cbor_exp_err(w(w(w(s0, 0, 25), 1, 0), 2, 255), 3, 2) in
  let s2 = cbor_exp_err(w(w(w(w(s1, 0, 89), 1, 0), 2, 1), 3, 0), 4, 2) in
  rec(s2, 14, r(s2, 1590));

fn chk_15(s:ints) -> ints =
  let s0 = w(s, 1590, 1) in
  let s1 = cbor_exp_err(w(w(w(w(w(s0, 0, 26), 1, 0), 2, 0), 3, 255), 4, 255), 5, 2) in
  let s2 = w(w(w(w(w(w(w(w(w(s1, 0, 27), 1, 0), 2, 0), 3, 0), 4, 0), 5, 255), 6, 255), 7, 255), 8, 255) in
  let s3 = cbor_exp_err(s2, 9, 2) in
  rec(s3, 15, r(s3, 1590));

fn chk_16(s:ints) -> ints =
  let s0 = w(s, 1590, 1) in
  let s1 = cbor_exp_err(w(w(s0, 0, 95), 1, 255), 2, 3) in
  let s2 = cbor_exp_err(w(w(s1, 0, 127), 1, 255), 2, 3) in
  let s3 = cbor_exp_err(w(w(s2, 0, 159), 1, 255), 2, 3) in
  let s4 = cbor_exp_err(w(w(s3, 0, 191), 1, 255), 2, 3) in
  rec(s4, 16, r(s4, 1590));

fn chk_17(s:ints) -> ints =
  let s0 = w(s, 1590, 1) in
  let s1 = cbor_exp_err(w(s0, 0, 24), 1, 1) in
  let s2 = cbor_exp_err(w(w(s1, 0, 68), 1, 1), 2, 1) in
  let s3 = cbor_exp_err(w(w(s2, 0, 99), 1, 97), 2, 1) in
  let s4 = cbor_exp_err(w(w(s3, 0, 130), 1, 1), 2, 1) in
  let s5 = cbor_exp_err(w(w(w(s4, 0, 161), 1, 97), 2, 97), 3, 1) in
  rec(s5, 17, r(s5, 1590));

fn chk_18(s:ints) -> ints =
  let s0 = w(s, 1590, 1) in
  let s1 = cbor_exp_err(w(w(s0, 0, 0), 1, 0), 2, 4) in
  let s2 = cbor_exp_err(w(w(s1, 0, 246), 1, 255), 2, 4) in
  let s3 = cbor_exp_err(w(w(w(s2, 0, 129), 1, 1), 2, 2), 3, 4) in
  rec(s3, 18, r(s3, 1590));

fn chk_19(s:ints) -> ints =
  let s1 = w(iterate(fill_arr_step, 9, s, 0), 9, 0) in
  let d1 = cbor_decode(s1, 0, 10, 8) in
  rec(d1, 19, r(d1, 1024) == 5 ? 1 : 0);

fn chk_20(s:ints) -> ints =
  let s0 = w(s, 1590, 1) in
  let s1 = cbor_exp_err(w(w(s0, 0, 248), 1, 0), 2, 6) in
  let s2 = cbor_exp_err(w(w(s1, 0, 248), 1, 20), 2, 6) in
  let s3 = cbor_exp_err(w(w(s2, 0, 248), 1, 31), 2, 6) in
  let s4 = cbor_exp_err(w(s3, 0, 28), 1, 8) in
  let s5 = cbor_exp_err(w(s4, 0, 252), 1, 8) in
  let s6 = cbor_exp_err(w(s5, 0, 255), 1, 3) in
  rec(s6, 20, r(s6, 1590));

fn chk_21(s:ints) -> ints =
  let s0 = w(s, 1590, 1) in
  let s1 = cbor_exp_err(w(w(s0, 0, 97), 1, 128), 2, 7) in
  let s2 = cbor_exp_err(w(w(w(s1, 0, 98), 1, 192), 2, 175), 3, 7) in
  let s3 = cbor_exp_err(w(w(w(w(s2, 0, 99), 1, 237), 2, 160), 3, 128), 4, 7) in
  rec(s3, 21, r(s3, 1590));

fn chk_22(s:ints) -> ints =
  let d1 = cbor_decode(s, 0, 0, 8) in
  rec(d1, 22, r(d1, 1024) == 1 ? 1 : 0);

// ---------------------------------------------------------------------------
// Checks 23–32: MessagePack Positive & Negative Fail-Closed Checks
// ---------------------------------------------------------------------------
fn chk_23(s:ints) -> ints =
  let s0 = w(s, 1590, 1) in
  let d1 = mp_decode(w(s0, 3072, 192), 3072, 1, 8) in
  let s1 = and_acc(d1, (r(d1, 2048) == 0 && r(d1, 2054) == 0) ? 1 : 0) in
  let d2 = mp_decode(w(s1, 3072, 194), 3072, 1, 8) in
  let s2 = and_acc(d2, (r(d2, 2048) == 0 && r(d2, 2054) == 1 && r(d2, 2055) == 0) ? 1 : 0) in
  let d3 = mp_decode(w(s2, 3072, 195), 3072, 1, 8) in
  let s3 = and_acc(d3, (r(d3, 2048) == 0 && r(d3, 2054) == 1 && r(d3, 2055) == 1) ? 1 : 0) in
  rec(s3, 23, r(s3, 1590));

fn chk_24(s:ints) -> ints =
  let s0 = w(s, 1590, 1) in
  let d1 = mp_decode(w(s0, 3072, 0), 3072, 1, 8) in
  let s1 = and_acc(d1, (r(d1, 2048) == 0 && r(d1, 2055) == 0) ? 1 : 0) in
  let d2 = mp_decode(w(s1, 3072, 42), 3072, 1, 8) in
  let s2 = and_acc(d2, (r(d2, 2048) == 0 && r(d2, 2055) == 42) ? 1 : 0) in
  let d3 = mp_decode(w(s2, 3072, 127), 3072, 1, 8) in
  let s3 = and_acc(d3, (r(d3, 2048) == 0 && r(d3, 2055) == 127) ? 1 : 0) in
  let d4 = mp_decode(w(s3, 3072, 255), 3072, 1, 8) in
  let s4 = and_acc(d4, (r(d4, 2048) == 0 && r(d4, 2054) == 3 && r(d4, 2055) == -1) ? 1 : 0) in
  let d5 = mp_decode(w(s4, 3072, 224), 3072, 1, 8) in
  let s5 = and_acc(d5, (r(d5, 2048) == 0 && r(d5, 2054) == 3 && r(d5, 2055) == -32) ? 1 : 0) in
  rec(s5, 24, r(s5, 1590));

fn chk_25(s:ints) -> ints =
  let s0 = w(s, 1590, 1) in
  let d1 = mp_decode(w(w(s0, 3072, 204), 3073, 255), 3072, 2, 8) in
  let s1 = and_acc(d1, (r(d1, 2048) == 0 && r(d1, 2055) == 255) ? 1 : 0) in
  let d2 = mp_decode(w(w(w(s1, 3072, 205), 3073, 1), 3074, 2), 3072, 3, 8) in
  let s2 = and_acc(d2, (r(d2, 2048) == 0 && r(d2, 2055) == 258) ? 1 : 0) in
  let d3 = mp_decode(wr_u32be(w(s2, 3072, 206), 3073, 16909060), 3072, 5, 8) in
  let s3 = and_acc(d3, (r(d3, 2048) == 0 && r(d3, 2055) == 16909060) ? 1 : 0) in
  let d4 = mp_decode(wr_u32be(wr_u32be(w(s3, 3072, 207), 3073, 1), 3077, 2), 3072, 9, 8) in
  let s4 = and_acc(d4, (r(d4, 2048) == 0 && r(d4, 2056) == 1 && r(d4, 2055) == 2) ? 1 : 0) in
  rec(s4, 25, r(s4, 1590));

fn chk_26(s:ints) -> ints =
  let s0 = w(s, 1590, 1) in
  let d1 = mp_decode(w(w(s0, 3072, 208), 3073, 156), 3072, 2, 8) in
  let s1 = and_acc(d1, (r(d1, 2048) == 0 && r(d1, 2055) == -100) ? 1 : 0) in
  let d2 = mp_decode(w(w(w(s1, 3072, 209), 3073, 252), 3074, 24), 3072, 3, 8) in
  let s2 = and_acc(d2, (r(d2, 2048) == 0 && r(d2, 2055) == -1000) ? 1 : 0) in
  let d3 = mp_decode(wr_u32be(w(s2, 3072, 210), 3073, -1), 3072, 5, 8) in
  let s3 = and_acc(d3, (r(d3, 2048) == 0 && r(d3, 2055) == -1) ? 1 : 0) in
  let d4 = mp_decode(wr_u32be(wr_u32be(w(s3, 3072, 211), 3073, -1), 3077, -100), 3072, 9, 8) in
  let s4 = and_acc(d4, (r(d4, 2048) == 0 && r(d4, 2056) == -1 && r(d4, 2055) == -100) ? 1 : 0) in
  rec(s4, 26, r(s4, 1590));

fn chk_27(s:ints) -> ints =
  let s0 = w(s, 1590, 1) in
  let d1 = mp_decode(w(w(w(s0, 3072, 162), 3073, 104), 3074, 105), 3072, 3, 8) in
  let s1 = and_acc(d1, (r(d1, 2048) == 0 && r(d1, 2054) == 4 && r(d1, 2058) == 2) ? 1 : 0) in
  let d2 = mp_decode(w(w(w(w(w(s1, 3072, 217), 3073, 3), 3074, 97), 3075, 98), 3076, 99), 3072, 5, 8) in
  let s2 = and_acc(d2, (r(d2, 2048) == 0 && r(d2, 2054) == 4 && r(d2, 2058) == 3) ? 1 : 0) in
  let d3 = mp_decode(w(w(w(w(w(w(w(s2, 3072, 218), 3073, 0), 3074, 4), 3075, 116), 3076, 101), 3077, 115), 3078, 116), 3072, 7, 8) in
  let s3 = and_acc(d3, (r(d3, 2048) == 0 && r(d3, 2054) == 4 && r(d3, 2058) == 4) ? 1 : 0) in
  rec(s3, 27, r(s3, 1590));

fn chk_28(s:ints) -> ints =
  let s0 = w(s, 1590, 1) in
  let d1 = mp_decode(w(w(w(w(w(s0, 3072, 196), 3073, 3), 3074, 222), 3075, 173), 3076, 190), 3072, 5, 8) in
  let s1 = and_acc(d1, (r(d1, 2048) == 0 && r(d1, 2054) == 5 && r(d1, 2058) == 3) ? 1 : 0) in
  let d2 = mp_decode(w(w(w(w(w(s1, 3072, 197), 3073, 0), 3074, 2), 3075, 255), 3076, 0), 3072, 5, 8) in
  let s2 = and_acc(d2, (r(d2, 2048) == 0 && r(d2, 2054) == 5 && r(d2, 2058) == 2) ? 1 : 0) in
  rec(s2, 28, r(s2, 1590));

fn chk_29(s:ints) -> ints =
  let s0 = w(s, 1590, 1) in
  let s1 = w(w(w(w(w(w(w(s0, 3072, 129), 3073, 161), 3074, 107), 3075, 147), 3076, 1), 3077, 195), 3078, 192) in
  let d1 = mp_decode(s1, 3072, 7, 8) in
  let s2 = and_acc(d1, (r(d1, 2048) == 0 && r(d1, 2053) == 6) ? 1 : 0) in
  let d2 = mp_decode(w(w(w(w(s2, 3072, 220), 3073, 0), 3074, 1), 3075, 42), 3072, 4, 8) in
  let s3 = and_acc(d2, (r(d2, 2048) == 0 && r(d2, 2053) == 2) ? 1 : 0) in
  rec(s3, 29, r(s3, 1590));

fn chk_30(s:ints) -> ints =
  let s0 = w(s, 1590, 1) in
  let s1 = mp_exp_err(w(s0, 3072, 193), 1, 2) in
  let s2 = mp_exp_err(w(w(s1, 3072, 145), 3073, 193), 2, 2) in
  rec(s2, 30, r(s2, 1590));

fn chk_31(s:ints) -> ints =
  let s0 = w(s, 1590, 1) in
  let s1 = mp_exp_err(w(s0, 3072, 204), 1, 1) in
  let s2 = mp_exp_err(w(w(s1, 3072, 164), 3073, 97), 2, 1) in
  let s3 = mp_exp_err(w(w(s2, 3072, 196), 3073, 3), 2, 1) in
  let s4 = mp_exp_err(w(w(s3, 3072, 146), 3073, 1), 2, 1) in
  let s5 = mp_exp_err(w(w(s4, 3072, 192), 3073, 0), 2, 3) in
  rec(s5, 31, r(s5, 1590));

fn fill_mp_arr_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 145);
fn chk_32(s:ints) -> ints =
  let s0 = w(s, 1590, 1) in
  let s1 = w(iterate(fill_mp_arr_step, 9, s0, 3072), 3081, 0) in
  let s2 = mp_exp_err(s1, 10, 4) in
  let s3 = mp_exp_err(w(w(w(s2, 3072, 162), 3073, 192), 3074, 175), 3, 5) in
  rec(s3, 32, r(s3, 1590));

// ---------------------------------------------------------------------------
// Summary & Entry Point
// ---------------------------------------------------------------------------
fn sum_range_step(s:ints, i:int, base:int, dst:int) -> ints =
  w(s, dst, r(s, dst) + r(s, base + i));

fn run_cbor_pos(s:ints) -> ints =
  chk_12(chk_11(chk_10(chk_09(chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s))))))))))));

fn run_cbor_neg(s:ints) -> ints =
  chk_22(chk_21(chk_20(chk_19(chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(s))))))))));

fn run_mp(s:ints) -> ints =
  chk_32(chk_31(chk_30(chk_29(chk_28(chk_27(chk_26(chk_25(chk_24(chk_23(s))))))))));

fn finish(s:ints) -> ints =
  let s1 = iterate(sum_range_step, 12, w(s, 1599, 0), 7944, 1599) in
  let s2 = iterate(sum_range_step, 10, w(s1, 1598, 0), 7956, 1598) in
  let s3 = iterate(sum_range_step, 10, w(s2, 1597, 0), 7966, 1597) in
  let cp_ok = r(s3, 1599) == 12 ? 1 : 0 in
  let cn_ok = r(s3, 1598) == 10 ? 1 : 0 in
  let mp_ok = r(s3, 1597) == 10 ? 1 : 0 in
  let passed = r(s3, 7937) in
  let total = r(s3, 7938) in
  let ok = (passed == 32 && total == 32 && cp_ok == 1 && cn_ok == 1 && mp_ok == 1) ? 1 : 0 in
  w(w(w(w(w(s3, 7936, ok), 7940, cp_ok), 7941, cn_ok), 7942, mp_ok), 7943, 1128419152);

fn main(s:ints) -> ints =
  finish(run_mp(run_cbor_neg(run_cbor_pos(zero_range(s, 7936, 48)))));
