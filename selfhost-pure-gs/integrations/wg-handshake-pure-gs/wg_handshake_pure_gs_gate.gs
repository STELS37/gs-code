// Standalone Pure-GS Zero-Libc WireGuard Message Framing + Noise_IKpsk2 Handshake State Machine
//   + Anti-Replay Sliding Window (2048-packet bitmap, RFC 6479 style) + MAC1/MAC2 Cookie Guard
// Subsystem: selfhost-pure-gs/integrations/wg-handshake-pure-gs/wg_handshake_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Strict single-use linear `s:ints` (zero recursion, refcount == 1 per `ints` binding,
// reads and branches happen only on function parameters `s:ints`).
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..255]     : WireGuard packet byte buffer
//   s[256..271]   : expected MAC1 (16 bytes)
//   s[272..287]   : expected MAC2 (16 bytes)
//   s[300..311]   : last accepted TAI64N timestamp (12 bytes BE: 8B sec + 4B nsec)
//   s[320..331]   : incoming TAI64N timestamp (12 bytes BE)
//   s[352..415]   : anti-replay sliding window bitmap (64 x 32-bit words = 2048 packets)
//   s[416..447]   : state & result registers
//   s[7936..7943] : summary (overall_ok, passed, total=38, last_fail, msg_ok, ar_ok, sm_ok, magic=1464290889)
//   s[7944..7981] : per-check PASS(1)/FAIL(0) flags for checks 1..38

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = n <= 0 ? s : iterate(zero_step, n, s, base);

fn copy_step(s:ints, i:int, src:int, dst:int) -> ints = w(s, dst + i, r(s, src + i));
fn copy_range(s:ints, src:int, dst:int, n:int) -> ints = n <= 0 ? s : iterate(copy_step, n, s, src, dst);

fn pb(s:ints, p:int, v:int) -> ints = w(s, p, v);
fn p2(s:ints, p:int, a:int, b:int) -> ints = pb(pb(s, p, a), p + 1, b);
fn p4(s:ints, p:int, a:int, b:int, c:int, d:int) -> ints = p2(p2(s, p, a, b), p + 2, c, d);

fn rec_chk(s:ints, idx:int, ok:int) -> ints = w(s, 7943 + idx, ok != 0 ? 1 : 0);

fn read_le32(s:ints, off:int) -> int =
  (r(s, off) & 255) |
  ((r(s, off + 1) & 255) << 8) |
  ((r(s, off + 2) & 255) << 16) |
  ((r(s, off + 3) & 255) << 24);

fn write_le32(s:ints, off:int, v:int) -> ints =
  p4(s, off, v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >> 24) & 255);

fn eq_step(s:ints, i:int, a:int, b:int) -> ints =
  r(s, a + i) == r(s, b + i) ? s : w(s, 438, 0);
fn eq_range(s:ints, a:int, b:int, n:int) -> ints =
  iterate(eq_step, n, w(s, 438, 1), a, b);

// 1. WireGuard Message Framing Validator (Types 1..4)
fn wg_reset_hdr(s:ints) -> ints =
  w(w(w(w(w(w(s, 425, 0), 426, 0), 427, 0), 428, 0), 429, 0), 431, 0);

fn wg_parse_t1(s:ints, base:int, len:int) -> ints =
  len != 148 ? w(s, 426, 3) :
  w(w(w(w(s, 427, 1), 428, read_le32(s, base + 4)), 430, len), 425, 1);

fn wg_parse_t2(s:ints, base:int, len:int) -> ints =
  len != 92 ? w(s, 426, 4) :
  w(w(w(w(w(s, 427, 2), 428, read_le32(s, base + 4)), 429, read_le32(s, base + 8)), 430, len), 425, 1);

fn wg_parse_t3(s:ints, base:int, len:int) -> ints =
  len != 64 ? w(s, 426, 5) :
  (read_le32(s, base + 4) == 0 ? w(s, 426, 6) :
   w(w(w(w(s, 427, 3), 429, read_le32(s, base + 4)), 430, len), 425, 1));

fn wg_parse_t4(s:ints, base:int, len:int) -> ints =
  len < 32 ? w(s, 426, 7) :
  w(w(w(w(w(s, 427, 4), 429, read_le32(s, base + 4)), 430, len), 431, len - 32), 425, 1);

fn wg_dispatch_type(s:ints, base:int, len:int, mtype:int) -> ints =
  mtype == 1 ? wg_parse_t1(s, base, len) :
  (mtype == 2 ? wg_parse_t2(s, base, len) :
   (mtype == 3 ? wg_parse_t3(s, base, len) :
    (mtype == 4 ? wg_parse_t4(s, base, len) :
     w(s, 426, 1))));

fn wg_parse_frame(s:ints, base:int, len:int) -> ints =
  len < 4 ? w(wg_reset_hdr(s), 426, 8) :
  ((r(s, base + 1) != 0 || r(s, base + 2) != 0 || r(s, base + 3) != 0) ?
    w(wg_reset_hdr(s), 426, 2) :
   wg_dispatch_type(wg_reset_hdr(s), base, len, r(s, base)));

// 2. MAC1 / MAC2 Cookie Guard (Type 1 & Type 2)
fn wg_check_mac2_fin(s:ints) -> ints =
  r(s, 438) != 0 ?
    w(w(s, 434, 1), 425, 1) :
   w(w(w(s, 434, 0), 425, 0), 426, 11);

fn wg_check_mac2(s:ints, mac2_off:int) -> ints =
  r(s, 432) == 0 ?
    w(w(s, 434, 1), 425, 1) :
   wg_check_mac2_fin(eq_range(s, mac2_off, 272, 16));

fn wg_check_mac1_fin(s:ints, mac2_off:int) -> ints =
  r(s, 438) != 0 ?
    wg_check_mac2(w(s, 433, 1), mac2_off) :
   w(w(w(s, 433, 0), 425, 0), 426, 10);

fn wg_verify_macs(s:ints, base:int, len:int) -> ints =
  len == 148 ?
    wg_check_mac1_fin(eq_range(s, base + 116, 256, 16), base + 132) :
  (len == 92 ?
    wg_check_mac1_fin(eq_range(s, base + 60, 256, 16), base + 76) :
   w(w(s, 425, 0), 426, 12));

// 3. Anti-Replay Sliding Window Bitmap (2048 packets = 64 x 32-bit words)
fn ar_reset(s:ints) -> ints =
  w(w(w(w(w(zero_range(s, 352, 64), 416, 0), 417, 0), 418, 0), 419, 0), 420, 0);

fn ar_word_idx(seq:int) -> int = 352 + ((seq >> 5) & 63);
fn ar_bit_mask(seq:int) -> int = (seq & 31) == 31 ? (-2147483647 - 1) : (1 << (seq & 31));

fn ar_set_bit(s:ints, seq:int) -> ints =
  w(s, ar_word_idx(seq), r(s, ar_word_idx(seq)) | ar_bit_mask(seq));

fn ar_test_bit(s:ints, seq:int) -> int =
  (r(s, ar_word_idx(seq)) & ar_bit_mask(seq)) != 0 ? 1 : 0;

fn ar_clear_one_word(s:ints, i:int, start_w:int) -> ints =
  w(s, 352 + ((start_w + i) & 63), 0);

fn ar_advance(s:ints, seq:int, diff:int) -> ints =
  diff >= 2048 ?
    w(w(w(ar_set_bit(zero_range(s, 352, 64), seq), 418, seq), 416, 1), 417, 0) :
  w(w(w(ar_set_bit(
        iterate(ar_clear_one_word, (diff >> 5) + 1, s, (r(s, 418) >> 5) + 1),
        seq),
      418, seq), 416, 1), 417, 0);

fn ar_check_existing(s:ints, seq:int) -> ints =
  seq > r(s, 418) ?
    ar_advance(s, seq, seq - r(s, 418)) :
  (r(s, 418) - seq >= 2048 ?
    w(w(s, 416, 0), 417, 2) :
   (ar_test_bit(s, seq) != 0 ?
     w(w(s, 416, 0), 417, 1) :
    w(w(ar_set_bit(s, seq), 416, 1), 417, 0)));

fn ar_check(s:ints, hi:int, lo:int) -> ints =
  (hi < 0 || lo < 0 || (hi == 2147483647 && lo == 2147483647)) ?
    w(w(s, 416, 0), 417, hi < 0 || lo < 0 ? 4 : 3) :
  (r(s, 420) == 0 ?
    w(w(w(w(w(ar_set_bit(s, lo), 418, lo), 419, hi), 420, 1), 416, 1), 417, 0) :
   (hi < r(s, 419) ?
     w(w(s, 416, 0), 417, 2) :
    (hi > r(s, 419) ?
      w(w(w(ar_set_bit(zero_range(s, 352, 64), lo), 418, lo), 419, hi), 416, 1) :
     ar_check_existing(s, lo))));

// 4. TAI64N Monotonic Timestamp Replay Guard (12 bytes big-endian)
fn tai_cmp_step(s:ints, i:int) -> ints =
  r(s, 435) != 0 ? s :
  (r(s, 320 + i) > r(s, 300 + i) ? w(s, 435, 1) :
   (r(s, 320 + i) < r(s, 300 + i) ? w(s, 435, -1) : s));

fn tai_compare(s:ints) -> ints =
  iterate(tai_cmp_step, 12, w(s, 435, 0));

fn tai_accept_fin(s:ints) -> ints =
  r(s, 435) > 0 ?
    w(w(copy_range(s, 320, 300, 12), 436, 1), 425, 1) :
   w(w(s, 425, 0), 426, 20);

fn tai_check_and_update(s:ints) -> ints =
  r(s, 436) == 0 ?
    w(w(copy_range(s, 320, 300, 12), 436, 1), 425, 1) :
   tai_accept_fin(tai_compare(s));

// 5. Noise_IKpsk2 Handshake State Machine
fn sm_reset(s:ints) -> ints =
  w(w(w(w(w(s, 424, 0), 425, 0), 426, 0), 436, 0), 437, 0);

fn sm_recv_msg1_tai(s:ints) -> ints =
  r(s, 425) == 1 ? w(s, 424, 2) : s;

fn sm_step(s:ints, ev:int) -> ints =
  ev == 1 ?
    (r(s, 424) == 0 || r(s, 424) == 4 ? w(w(s, 424, 1), 425, 1) : w(w(s, 425, 0), 426, 30)) :
  (ev == 2 ?
    (r(s, 424) == 0 || r(s, 424) == 3 || r(s, 424) == 4 ?
      sm_recv_msg1_tai(tai_check_and_update(s)) :
     w(w(s, 425, 0), 426, 31)) :
  (ev == 3 ?
    (r(s, 424) == 2 ? w(w(s, 424, 3), 425, 1) : w(w(s, 425, 0), 426, 32)) :
  (ev == 4 ?
    (r(s, 424) == 1 ? w(w(s, 424, 3), 425, 1) : w(w(s, 425, 0), 426, 33)) :
  (ev == 5 ?
    (r(s, 424) == 3 ? w(s, 425, 1) : w(w(s, 425, 0), 426, 34)) :
  (ev == 6 ?
    (r(s, 424) == 3 ? w(w(w(s, 424, 4), 437, r(s, 437) + 1), 425, 1) : w(w(s, 425, 0), 426, 35)) :
   w(w(s, 425, 0), 426, 36))))));

// Fixture builders
fn mk_t1(s:ints, sender:int) -> ints =
  write_le32(w(zero_range(s, 0, 160), 0, 1), 4, sender);

fn mk_t2(s:ints, sender:int, receiver:int) -> ints =
  write_le32(write_le32(w(zero_range(s, 0, 160), 0, 2), 4, sender), 8, receiver);

fn mk_t3(s:ints, receiver:int) -> ints =
  write_le32(w(zero_range(s, 0, 160), 0, 3), 4, receiver);

fn mk_t4(s:ints, receiver:int) -> ints =
  write_le32(w(zero_range(s, 0, 160), 0, 4), 4, receiver);

fn fill_mac(s:ints, off:int, v:int) -> ints =
  p4(p4(p4(p4(s, off, v, v+1, v+2, v+3), off+4, v+4, v+5, v+6, v+7), off+8, v+8, v+9, v+10, v+11), off+12, v+12, v+13, v+14, v+15);

fn set_tai_in(s:ints, sec_lo:int, nsec_lo:int) -> ints =
  w(w(zero_range(s, 320, 12), 327, sec_lo), 331, nsec_lo);

// Checks 1..14: Framing
fn c1_f(s:ints) -> ints = rec_chk(s, 1, r(s, 425) == 1 && r(s, 427) == 1 && r(s, 428) == 1001 ? 1 : 0);
fn c1(s:ints) -> ints = c1_f(wg_parse_frame(mk_t1(s, 1001), 0, 148));

fn c2_f(s:ints) -> ints = rec_chk(s, 2, r(s, 425) == 1 && r(s, 427) == 2 && r(s, 428) == 2002 && r(s, 429) == 1001 ? 1 : 0);
fn c2(s:ints) -> ints = c2_f(wg_parse_frame(mk_t2(s, 2002, 1001), 0, 92));

fn c3_f(s:ints) -> ints = rec_chk(s, 3, r(s, 425) == 1 && r(s, 427) == 3 && r(s, 429) == 1001 ? 1 : 0);
fn c3(s:ints) -> ints = c3_f(wg_parse_frame(mk_t3(s, 1001), 0, 64));

fn c4_f(s:ints) -> ints = rec_chk(s, 4, r(s, 425) == 1 && r(s, 427) == 4 && r(s, 429) == 77 && r(s, 431) == 0 ? 1 : 0);
fn c4(s:ints) -> ints = c4_f(wg_parse_frame(mk_t4(s, 77), 0, 32));

fn c5_f(s:ints) -> ints = rec_chk(s, 5, r(s, 425) == 1 && r(s, 427) == 4 && r(s, 431) == 48 ? 1 : 0);
fn c5(s:ints) -> ints = c5_f(wg_parse_frame(mk_t4(s, 77), 0, 80));

fn c6_f(s:ints) -> ints = rec_chk(s, 6, r(s, 425) == 0 && r(s, 426) == 1 ? 1 : 0);
fn c6(s:ints) -> ints = c6_f(wg_parse_frame(w(mk_t1(s, 1), 0, 0), 0, 148));

fn c7_f(s:ints) -> ints = rec_chk(s, 7, r(s, 425) == 0 && r(s, 426) == 1 ? 1 : 0);
fn c7(s:ints) -> ints = c7_f(wg_parse_frame(w(mk_t1(s, 1), 0, 5), 0, 148));

fn c8_f(s:ints) -> ints = rec_chk(s, 8, r(s, 425) == 0 && r(s, 426) == 2 ? 1 : 0);
fn c8(s:ints) -> ints = c8_f(wg_parse_frame(w(mk_t1(s, 1), 1, 1), 0, 148));

fn c9_f(s:ints) -> ints = rec_chk(s, 9, r(s, 425) == 0 && r(s, 426) == 2 ? 1 : 0);
fn c9(s:ints) -> ints = c9_f(wg_parse_frame(w(mk_t2(s, 1, 2), 2, 255), 0, 92));

fn c10_f(s:ints) -> ints = rec_chk(s, 10, r(s, 425) == 0 && r(s, 426) == 2 ? 1 : 0);
fn c10(s:ints) -> ints = c10_f(wg_parse_frame(w(mk_t4(s, 7), 3, 4), 0, 64));

fn c11_f(s:ints) -> ints = rec_chk(s, 11, r(s, 425) == 0 && r(s, 426) == 3 ? 1 : 0);
fn c11(s:ints) -> ints = c11_f(wg_parse_frame(mk_t1(s, 1), 0, 147));

fn c12_f(s:ints) -> ints = rec_chk(s, 12, r(s, 425) == 0 && r(s, 426) == 4 ? 1 : 0);
fn c12(s:ints) -> ints = c12_f(wg_parse_frame(mk_t2(s, 1, 2), 0, 93));

fn c13_f(s:ints) -> ints = rec_chk(s, 13, r(s, 425) == 0 && r(s, 426) == 5 ? 1 : 0);
fn c13(s:ints) -> ints = c13_f(wg_parse_frame(mk_t3(s, 9), 0, 63));

fn c14_f(s:ints) -> ints = rec_chk(s, 14, r(s, 425) == 0 && r(s, 426) == 7 ? 1 : 0);
fn c14(s:ints) -> ints = c14_f(wg_parse_frame(mk_t4(s, 9), 0, 31));

fn run_frame_checks(s:ints) -> ints =
  c14(c13(c12(c11(c10(c9(c8(c7(c6(c5(c4(c3(c2(c1(s))))))))))))));

// Checks 15..19: MAC1 / MAC2 Cookie Guard
fn c15_f(s:ints) -> ints = rec_chk(s, 15, r(s, 425) == 1 && r(s, 433) == 1 ? 1 : 0);
fn c15(s:ints) -> ints = c15_f(wg_verify_macs(w(fill_mac(fill_mac(mk_t1(s, 10), 116, 17), 256, 17), 432, 0), 0, 148));

fn c16_f(s:ints) -> ints = rec_chk(s, 16, r(s, 425) == 0 && r(s, 426) == 10 ? 1 : 0);
fn c16(s:ints) -> ints = c16_f(wg_verify_macs(w(fill_mac(fill_mac(mk_t1(s, 10), 116, 17), 256, 18), 432, 0), 0, 148));

fn c17_f(s:ints) -> ints = rec_chk(s, 17, r(s, 425) == 0 && r(s, 426) == 11 ? 1 : 0);
fn c17(s:ints) -> ints = c17_f(wg_verify_macs(w(fill_mac(fill_mac(fill_mac(mk_t1(s, 10), 116, 17), 256, 17), 272, 33), 432, 1), 0, 148));

fn c18_f(s:ints) -> ints = rec_chk(s, 18, r(s, 425) == 1 && r(s, 433) == 1 && r(s, 434) == 1 ? 1 : 0);
fn c18(s:ints) -> ints = c18_f(wg_verify_macs(w(fill_mac(fill_mac(fill_mac(fill_mac(mk_t1(s, 10), 116, 17), 256, 17), 132, 33), 272, 33), 432, 1), 0, 148));

fn c19_f(s:ints) -> ints = rec_chk(s, 19, r(s, 425) == 0 && r(s, 426) == 6 ? 1 : 0);
fn c19(s:ints) -> ints = c19_f(wg_parse_frame(mk_t3(s, 0), 0, 64));

fn run_mac_checks(s:ints) -> ints = c19(c18(c17(c16(c15(s)))));

// Checks 20..29: Anti-Replay Sliding Window (2048 packets)
fn c20_f(s:ints) -> ints = rec_chk(s, 20, r(s, 416) == 1 && r(s, 418) == 0 ? 1 : 0);
fn c20(s:ints) -> ints = c20_f(ar_check(ar_reset(s), 0, 0));

fn c21_f(s:ints) -> ints = rec_chk(s, 21, r(s, 416) == 0 && r(s, 417) == 1 ? 1 : 0);
fn c21(s:ints) -> ints = c21_f(ar_check(s, 0, 0));

fn c22_f(s:ints) -> ints = rec_chk(s, 22, r(s, 416) == 1 && r(s, 418) == 3 ? 1 : 0);
fn c22(s:ints) -> ints = c22_f(ar_check(ar_check(ar_check(s, 0, 1), 0, 2), 0, 3));

fn c23_f(s:ints) -> ints = rec_chk(s, 23, r(s, 416) == 1 && r(s, 418) == 100 ? 1 : 0);
fn c23(s:ints) -> ints = c23_f(ar_check(s, 0, 100));

fn c24_f(s:ints) -> ints = rec_chk(s, 24, r(s, 416) == 1 && r(s, 418) == 100 ? 1 : 0);
fn c24(s:ints) -> ints = c24_f(ar_check(s, 0, 50));

fn c25_f(s:ints) -> ints = rec_chk(s, 25, r(s, 416) == 0 && r(s, 417) == 1 ? 1 : 0);
fn c25(s:ints) -> ints = c25_f(ar_check(s, 0, 50));

fn c26_f(s:ints) -> ints = rec_chk(s, 26, r(s, 416) == 1 && r(s, 418) == 2047 ? 1 : 0);
fn c26(s:ints) -> ints = c26_f(ar_check(ar_check(ar_reset(s), 0, 2047), 0, 0));

fn c27_f(s:ints) -> ints = rec_chk(s, 27, r(s, 416) == 0 && r(s, 417) == 2 ? 1 : 0);
fn c27(s:ints) -> ints = c27_f(ar_check(ar_check(ar_reset(s), 0, 2048), 0, 0));

fn c28_f(s:ints) -> ints = rec_chk(s, 28, r(s, 416) == 0 && r(s, 417) == 3 ? 1 : 0);
fn c28(s:ints) -> ints = c28_f(ar_check(ar_reset(s), 2147483647, 2147483647));

fn c29_f(s:ints) -> ints = rec_chk(s, 29, r(s, 416) == 0 && r(s, 417) == 2 ? 1 : 0);
fn c29(s:ints) -> ints = c29_f(ar_check(ar_check(ar_check(ar_reset(s), 0, 100), 0, 3100), 0, 100));

fn run_ar_checks(s:ints) -> ints =
  c29(c28(c27(c26(c25(c24(c23(c22(c21(c20(s))))))))));

// Checks 30..38: Noise_IKpsk2 Handshake State Machine & TAI64N Replay Guard
fn c30_f(s:ints) -> ints = rec_chk(s, 30, r(s, 425) == 1 && r(s, 424) == 1 ? 1 : 0);
fn c30(s:ints) -> ints = c30_f(sm_step(sm_reset(s), 1));

fn c31_f(s:ints) -> ints = rec_chk(s, 31, r(s, 425) == 1 && r(s, 424) == 3 ? 1 : 0);
fn c31(s:ints) -> ints = c31_f(sm_step(s, 4));

fn c32_f(s:ints) -> ints = rec_chk(s, 32, r(s, 425) == 1 && r(s, 424) == 2 && r(s, 436) == 1 ? 1 : 0);
fn c32(s:ints) -> ints = c32_f(sm_step(set_tai_in(sm_reset(s), 10, 5), 2));

fn c33_f(s:ints) -> ints = rec_chk(s, 33, r(s, 425) == 1 && r(s, 424) == 3 ? 1 : 0);
fn c33(s:ints) -> ints = c33_f(sm_step(s, 3));

fn c34_f(s:ints) -> ints = rec_chk(s, 34, r(s, 425) == 1 && r(s, 424) == 3 && r(s, 437) == 1 ? 1 : 0);
fn c34(s:ints) -> ints = c34_f(sm_step(sm_step(sm_step(s, 6), 1), 4));

fn c35_f(s:ints) -> ints = rec_chk(s, 35, r(s, 425) == 0 && r(s, 426) == 33 ? 1 : 0);
fn c35(s:ints) -> ints = c35_f(sm_step(sm_reset(s), 4));

fn c36_f(s:ints) -> ints = rec_chk(s, 36, r(s, 425) == 0 && r(s, 426) == 34 ? 1 : 0);
fn c36(s:ints) -> ints = c36_f(sm_step(sm_reset(s), 5));

fn c37_f(s:ints) -> ints = rec_chk(s, 37, r(s, 425) == 0 && r(s, 426) == 20 ? 1 : 0);
fn c37(s:ints) -> ints = c37_f(sm_step(set_tai_in(sm_step(sm_step(set_tai_in(sm_reset(s), 10, 5), 2), 3), 10, 5), 2));

fn c38_f(s:ints) -> ints = rec_chk(s, 38, r(s, 425) == 0 && r(s, 426) == 20 ? 1 : 0);
fn c38(s:ints) -> ints = c38_f(sm_step(set_tai_in(sm_step(sm_step(set_tai_in(sm_reset(s), 10, 5), 2), 3), 10, 4), 2));

fn run_sm_checks(s:ints) -> ints =
  c38(c37(c36(c35(c34(c33(c32(c31(c30(s)))))))));

// Summary aggregation into s[7936..7943]
fn sum_step(s:ints, i:int) -> ints =
  r(s, 7944 + i) == 1 ?
    w(s, 7937, r(s, 7937) + 1) :
   w(s, 7939, i + 1);

fn agg_step(s:ints, i:int, base:int, out_reg:int) -> ints =
  r(s, base + i) == 1 ? s : w(s, out_reg, 0);

fn agg_group(s:ints, base:int, n:int, out_reg:int) -> ints =
  iterate(agg_step, n, w(s, out_reg, 1), base, out_reg);

fn finalize_done(s:ints) -> ints =
  w(w(w(s, 7938, 38), 7943, 1464290889),
    7936, r(s, 7937) == 38 ? 1 : 0);

fn finalize(s:ints) -> ints =
  finalize_done(
    agg_group(
      agg_group(
        agg_group(
          iterate(sum_step, 38, zero_range(s, 7936, 8)),
          7944, 19, 7940),
        7963, 10, 7941),
      7973, 9, 7942));

fn main(s:ints) -> ints =
  finalize(run_sm_checks(run_ar_checks(run_mac_checks(run_frame_checks(s)))));
