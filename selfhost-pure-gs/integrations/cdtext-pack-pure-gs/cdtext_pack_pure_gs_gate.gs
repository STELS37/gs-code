// Red Book CD-TEXT 18-Byte Pack Header, Type Allowlist, Sequence & CRC-16-CCITT Verifier
// Pure-GS Zero-Libc ELF64. Strict linear s:ints, no recursion, no nested iterate, no bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Pack layout (18 bytes, repeated up to 32 packs, buf_len % 18 == 0):
//   +0:      pack_type (0x80..0x8F = 128..143)
//   +1:      track_num (0..99)
//   +2:      seq_num   (strictly == pack index 0..pack_count-1)
//   +3:      char_pos_block (block_num = b/16 in 0..7 [DBCC=0], char_pos = b%16 in 0..15)
//   +4..+15: 12-byte payload (printable ASCII 32..126 or NUL 0 for text packs 0x80..0x85)
//   +16..17: BE16 CRC-16-CCITT (poly 0x1021, init 0x0000, inverted output = 65535 - crc)
//
// Memory layout in s:ints (8192 ints):
//   [0..575]     working CD-TEXT buffer (max 32 * 18 = 576 bytes)
//   [7900..7903] walker scratch (ok, pack_cnt, idx, unused)
//   [7936..7943] summary tuple: (0, total, passed, failed, last_id, last_ok, magic_tag, all_ok)
//   [8000..8063] per-test result slots (1=PASS, 0=FAIL)

fn b_at(s:ints, off:int) -> int = ints_get(s, off, 0);

fn be16(s:ints, off:int) -> int =
  (b_at(s, off) * 256) + b_at(s, off + 1);

fn in_range(v:int, lo:int, hi:int) -> int =
  ((v >= lo) && (v <= hi)) ? 1 : 0;

// Pure-arithmetic XOR & CRC-16-CCITT (poly 0x1021 = 4129, init 0, inverted output)
fn flip_bit(v:int, p:int) -> int =
  (((v / p) % 2) == 1) ? (v - p) : (v + p);

fn xor_bit_if(v:int, b:int, p:int) -> int =
  (((b / p) % 2) == 1) ? flip_bit(v, p) : v;

fn xor8(a:int, b:int) -> int =
  xor_bit_if(xor_bit_if(xor_bit_if(xor_bit_if(
    xor_bit_if(xor_bit_if(xor_bit_if(xor_bit_if(a, b, 1), b, 2), b, 4), b, 8),
    b, 16), b, 32), b, 64), b, 128);

fn xor_1021(v:int) -> int =
  flip_bit(flip_bit(flip_bit(v, 4096), 32), 1);

fn crc_bit(c:int) -> int =
  (c >= 32768) ? xor_1021((c - 32768) * 2) : (c * 2);

fn crc_byte(c:int, b:int) -> int =
  crc_bit(crc_bit(crc_bit(crc_bit(crc_bit(crc_bit(crc_bit(crc_bit(
    (xor8(c / 256, b) * 256) + (c % 256)
  ))))))));

fn crc16_4(s:ints, off:int, c:int) -> int =
  crc_byte(crc_byte(crc_byte(crc_byte(c, b_at(s, off)), b_at(s, off+1)), b_at(s, off+2)), b_at(s, off+3));

fn crc16_pack16(s:ints, pos:int) -> int =
  65535 - crc16_4(s, pos + 12, crc16_4(s, pos + 8, crc16_4(s, pos + 4, crc16_4(s, pos, 0))));

// Byte & payload validators
fn byte_ok(b:int) -> int =
  ((b >= 0) && (b <= 255)) ? 1 : 0;

fn text_byte_ok(b:int) -> int =
  ((b == 0) || ((b >= 32) && (b <= 126))) ? 1 : 0;

fn text_payload_4(s:ints, off:int) -> int =
  ((text_byte_ok(b_at(s, off)) == 1) &&
   (text_byte_ok(b_at(s, off + 1)) == 1) &&
   (text_byte_ok(b_at(s, off + 2)) == 1) &&
   (text_byte_ok(b_at(s, off + 3)) == 1)) ? 1 : 0;

fn text_payload_12(s:ints, pos:int) -> int =
  ((text_payload_4(s, pos + 4) == 1) &&
   (text_payload_4(s, pos + 8) == 1) &&
   (text_payload_4(s, pos + 12) == 1)) ? 1 : 0;

fn raw_payload_4(s:ints, off:int) -> int =
  ((byte_ok(b_at(s, off)) == 1) &&
   (byte_ok(b_at(s, off + 1)) == 1) &&
   (byte_ok(b_at(s, off + 2)) == 1) &&
   (byte_ok(b_at(s, off + 3)) == 1)) ? 1 : 0;

fn raw_payload_12(s:ints, pos:int) -> int =
  ((raw_payload_4(s, pos + 4) == 1) &&
   (raw_payload_4(s, pos + 8) == 1) &&
   (raw_payload_4(s, pos + 12) == 1)) ? 1 : 0;

fn check_payload(s:ints, pos:int, ptype:int) -> int =
  ((ptype >= 128) && (ptype <= 133))
    ? text_payload_12(s, pos)
    : raw_payload_12(s, pos);

fn check_pack(s:ints, pos:int, idx:int) -> int =
  ((in_range(b_at(s, pos), 128, 143) == 1) &&
   (in_range(b_at(s, pos + 1), 0, 99) == 1) &&
   (b_at(s, pos + 2) == idx) &&
   (in_range(b_at(s, pos + 3), 0, 127) == 1) &&
   (check_payload(s, pos, b_at(s, pos)) == 1) &&
   (byte_ok(b_at(s, pos + 16)) == 1) &&
   (byte_ok(b_at(s, pos + 17)) == 1) &&
   (be16(s, pos + 16) == crc16_pack16(s, pos))) ? 1 : 0;

fn check_stream_hdr(buf_len:int) -> int =
  ((buf_len >= 18) &&
   (buf_len <= 576) &&
   ((buf_len % 18) == 0)) ? 1 : 0;

// Walker helpers (flat bounded walk up to 32 packs)
fn __l_set_w(s:ints, ok:int, pcnt:int, idx:int) -> ints =
  ints_set(ints_set(ints_set(s, 7900, ok), 7901, pcnt), 7902, idx);

fn __l_fail_w(s:ints) -> ints = ints_set(s, 7900, 0);

fn __l_step_eval(s:ints, ok:int, pcnt:int, idx:int) -> ints =
  (ok == 0) ? s :
  (idx >= pcnt) ? s :
  (check_pack(s, idx * 18, idx) == 1)
    ? __l_set_w(s, 1, pcnt, idx + 1)
    : __l_fail_w(s);

fn __l_step(s:ints) -> ints =
  __l_step_eval(s, ints_get(s, 7900, 0), ints_get(s, 7901, 0), ints_get(s, 7902, 0));

fn __l_step4(s:ints) -> ints =
  __l_step(__l_step(__l_step(__l_step(s))));

fn __l_step16(s:ints) -> ints =
  __l_step4(__l_step4(__l_step4(__l_step4(s))));

fn __l_walk32(s:ints) -> ints =
  __l_step16(__l_step16(s));

fn __l_validate_cdtext(s:ints, buf_len:int) -> ints =
  (check_stream_hdr(buf_len) == 1)
    ? __l_walk32(__l_set_w(s, 1, buf_len / 18, 0))
    : __l_set_w(s, 0, 0, 0);

// Summary recording helpers (strict single-use linear threading)
fn __l_rec_pass(s:ints, id:int, tot:int, pas:int, fai:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(s, 8000 + id, 1),
            7937, tot + 1),
          7938, pas + 1),
        7939, fai),
      7940, id),
    7941, 1);

fn __l_rec_fail(s:ints, id:int, tot:int, pas:int, fai:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(s, 8000 + id, 0),
            7937, tot + 1),
          7938, pas),
        7939, fai + 1),
      7940, id),
    7941, 0);

fn __l_record_res(s:ints, id:int, ok:int) -> ints =
  (ok == 1)
    ? __l_rec_pass(s, id, ints_get(s, 7937, 0), ints_get(s, 7938, 0), ints_get(s, 7939, 0))
    : __l_rec_fail(s, id, ints_get(s, 7937, 0), ints_get(s, 7938, 0), ints_get(s, 7939, 0));

fn __l_run_after(s:ints, id:int, want:int) -> ints =
  __l_record_res(s, id, (ints_get(s, 7900, 0) == want) ? 1 : 0);

fn __l_run_one(s:ints, id:int, buf_len:int, want:int) -> ints =
  __l_run_after(__l_validate_cdtext(s, buf_len), id, want);

// Seed & CRC writer helpers
fn __l_put_crc(s:ints, pos:int, crc:int) -> ints =
  ints_set(ints_set(s, pos + 16, crc / 256), pos + 17, crc % 256);

fn fix_crc(s:ints, pos:int) -> ints =
  __l_put_crc(s, pos, crc16_pack16(s, pos));

fn __l_clr18(s:ints, pos:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
    ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
      ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(
        s, pos, 0), pos+1, 0), pos+2, 0), pos+3, 0), pos+4, 0), pos+5, 0),
      pos+6, 0), pos+7, 0), pos+8, 0), pos+9, 0), pos+10, 0), pos+11, 0),
    pos+12, 0), pos+13, 0), pos+14, 0), pos+15, 0), pos+16, 0), pos+17, 0);

fn __l_hdr_pack(s:ints, pos:int, ptype:int, tr:int, seq:int, blkpos:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(__l_clr18(s, pos), pos, ptype), pos+1, tr), pos+2, seq), pos+3, blkpos);

fn __l_put_hello(s:ints, pos:int) -> ints =
  ints_set(ints_set(ints_set(ints_set(ints_set(s, pos+4, 72), pos+5, 101), pos+6, 108), pos+7, 108), pos+8, 111);

// Valid single pack (type 0x80 Title, track 0, seq 0, blk 0 pos 0, "Hello\0...")
fn seed_p0(s:ints) -> ints =
  fix_crc(__l_put_hello(__l_hdr_pack(s, 0, 128, 0, 0, 0), 0), 0);

// Valid pack with custom header (type, track, seq, blkpos) + "Hello"
fn seed_hdr(s:ints, ptype:int, tr:int, seq:int, blkpos:int) -> ints =
  fix_crc(__l_put_hello(__l_hdr_pack(s, 0, ptype, tr, seq, blkpos), 0), 0);

// Valid pack with mutated byte at offset off (CRC recomputed)
fn seed_mut_crc(s:ints, off:int, val:int) -> ints =
  fix_crc(ints_set(seed_p0(s), off, val), 0);

// Valid 2-pack stream
fn __l_two_p1(s:ints) -> ints =
  fix_crc(__l_put_hello(__l_hdr_pack(seed_p0(s), 18, 129, 1, 1, 0), 18), 18);

// Valid 3-pack stream
fn __l_three_p2(s:ints) -> ints =
  fix_crc(__l_hdr_pack(__l_two_p1(s), 36, 143, 0, 2, 0), 36);

// Batch 1: valid pack types, tracks, blocks, payloads & multi-pack streams (tests 0..11)
fn t00(s:ints) -> ints = __l_run_one(seed_p0(s), 0, 18, 1);
fn t01(s:ints) -> ints = __l_run_one(seed_hdr(s, 129, 1, 0, 0), 1, 18, 1);
fn t02(s:ints) -> ints = __l_run_one(seed_hdr(s, 130, 2, 0, 1), 2, 18, 1);
fn t03(s:ints) -> ints = __l_run_one(seed_hdr(s, 131, 50, 0, 15), 3, 18, 1);
fn t04(s:ints) -> ints = __l_run_one(seed_hdr(s, 132, 99, 0, 112), 4, 18, 1);
fn t05(s:ints) -> ints = __l_run_one(seed_hdr(s, 133, 0, 0, 127), 5, 18, 1);
fn t06(s:ints) -> ints = __l_run_one(seed_hdr(s, 134, 0, 0, 0), 6, 18, 1);
fn t07(s:ints) -> ints = __l_run_one(seed_hdr(s, 143, 0, 0, 0), 7, 18, 1);
fn t08(s:ints) -> ints = __l_run_one(seed_mut_crc(s, 4, 32), 8, 18, 1);
fn t09(s:ints) -> ints = __l_run_one(seed_mut_crc(s, 15, 126), 9, 18, 1);
fn t10(s:ints) -> ints = __l_run_one(__l_two_p1(s), 10, 36, 1);
fn t11(s:ints) -> ints = __l_run_one(__l_three_p2(s), 11, 54, 1);

// Batch 2: binary payload allowed on 0x86..0x8F & length guards (tests 12..23)
fn t12(s:ints) -> ints = __l_run_one(fix_crc(ints_set(seed_hdr(s, 134, 0, 0, 0), 4, 1), 0), 12, 18, 1);
fn t13(s:ints) -> ints = __l_run_one(fix_crc(ints_set(seed_hdr(s, 143, 0, 0, 0), 15, 255), 0), 13, 18, 1);
fn t14(s:ints) -> ints = __l_run_one(seed_p0(s), 14, 0, 0);
fn t15(s:ints) -> ints = __l_run_one(seed_p0(s), 15, 17, 0);
fn t16(s:ints) -> ints = __l_run_one(seed_p0(s), 16, 19, 0);
fn t17(s:ints) -> ints = __l_run_one(seed_p0(s), 17, 35, 0);
fn t18(s:ints) -> ints = __l_run_one(seed_p0(s), 18, 594, 0);
fn t19(s:ints) -> ints = __l_run_one(seed_hdr(s, 127, 0, 0, 0), 19, 18, 0);
fn t20(s:ints) -> ints = __l_run_one(seed_hdr(s, 144, 0, 0, 0), 20, 18, 0);
fn t21(s:ints) -> ints = __l_run_one(seed_hdr(s, 0, 0, 0, 0), 21, 18, 0);
fn t22(s:ints) -> ints = __l_run_one(seed_hdr(s, 255, 0, 0, 0), 22, 18, 0);
fn t23(s:ints) -> ints = __l_run_one(seed_hdr(s, 128, 100, 0, 0), 23, 18, 0);

// Batch 3: track_num, seq_num & block_num guards (tests 24..35)
fn t24(s:ints) -> ints = __l_run_one(seed_hdr(s, 128, 255, 0, 0), 24, 18, 0);
fn t25(s:ints) -> ints = __l_run_one(seed_hdr(s, 128, 0, 1, 0), 25, 18, 0);
fn t26(s:ints) -> ints = __l_run_one(seed_hdr(s, 128, 0, 2, 0), 26, 18, 0);
fn t27(s:ints) -> ints = __l_run_one(fix_crc(ints_set(__l_two_p1(s), 20, 0), 18), 27, 36, 0);
fn t28(s:ints) -> ints = __l_run_one(fix_crc(ints_set(__l_two_p1(s), 20, 2), 18), 28, 36, 0);
fn t29(s:ints) -> ints = __l_run_one(fix_crc(ints_set(__l_three_p2(s), 38, 1), 36), 29, 54, 0);
fn t30(s:ints) -> ints = __l_run_one(seed_hdr(s, 128, 0, 0, 128), 30, 18, 0);
fn t31(s:ints) -> ints = __l_run_one(seed_hdr(s, 128, 0, 0, 240), 31, 18, 0);
fn t32(s:ints) -> ints = __l_run_one(seed_hdr(s, 128, 0, 0, 255), 32, 18, 0);
fn t33(s:ints) -> ints = __l_run_one(seed_mut_crc(s, 4, 1), 33, 18, 0);
fn t34(s:ints) -> ints = __l_run_one(seed_mut_crc(s, 4, 10), 34, 18, 0);
fn t35(s:ints) -> ints = __l_run_one(seed_mut_crc(s, 4, 31), 35, 18, 0);

// Batch 4: control bytes, CRC-16 tamper & multi-pack corruption guards (tests 36..47)
fn t36(s:ints) -> ints = __l_run_one(seed_mut_crc(s, 4, 127), 36, 18, 0);
fn t37(s:ints) -> ints = __l_run_one(seed_mut_crc(s, 15, 128), 37, 18, 0);
fn t38(s:ints) -> ints = __l_run_one(seed_mut_crc(s, 10, 255), 38, 18, 0);
fn t39(s:ints) -> ints = __l_run_one(ints_set(seed_p0(s), 16, flip_bit(b_at(seed_p0(s), 16), 1)), 39, 18, 0);
fn t40(s:ints) -> ints = __l_run_one(ints_set(seed_p0(s), 17, flip_bit(b_at(seed_p0(s), 17), 1)), 40, 18, 0);
fn t41(s:ints) -> ints = __l_run_one(ints_set(seed_p0(s), 4, 65), 41, 18, 0);
fn t42(s:ints) -> ints = __l_run_one(ints_set(seed_p0(s), 0, 129), 42, 18, 0);
fn t43(s:ints) -> ints = __l_run_one(ints_set(__l_two_p1(s), 18 + 16, 0), 43, 36, 0);
fn t44(s:ints) -> ints = __l_run_one(ints_set(__l_three_p2(s), 36 + 17, 0), 44, 54, 0);
fn t45(s:ints) -> ints = __l_run_one(fix_crc(ints_set(__l_two_p1(s), 18, 144), 18), 45, 36, 0);
fn t46(s:ints) -> ints = __l_run_one(fix_crc(ints_set(__l_two_p1(s), 18 + 4, 7), 18), 46, 36, 0);
fn t47(s:ints) -> ints = __l_run_one(fix_crc(ints_set(seed_p0(s), 1, 0 - 1), 0), 47, 18, 0);

fn run_b1(s:ints) -> ints = t11(t10(t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))))));
fn run_b2(s:ints) -> ints = t23(t22(t21(t20(t19(t18(t17(t16(t15(t14(t13(t12(s))))))))))));
fn run_b3(s:ints) -> ints = t35(t34(t33(t32(t31(t30(t29(t28(t27(t26(t25(t24(s))))))))))));
fn run_b4(s:ints) -> ints = t47(t46(t45(t44(t43(t42(t41(t40(t39(t38(t37(t36(s))))))))))));

// Summary tag: magic_tag = 0x43445421 ("CDT!" = 1128551457), all_ok = 1
fn finalize_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(s, 7936, 0), 7942, 1128551457), 7943, (ints_get(s, 7939, 0) == 0) ? 1 : 0);

fn init_summary(s:ints) -> ints =
  ints_set(ints_set(ints_set(ints_set(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0);

fn main(s:ints) -> ints =
  finalize_summary(run_b4(run_b3(run_b2(run_b1(init_summary(s))))));
