// Musepack SV8 (.mpc) packet stream & SH (Stream Header) strict Pure-GS zero-libc gate
// Strict linear s:ints, no recursion, no nested iterate, no signed i32 bit-31 shifts.
// ABI: --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Memory layout in s:ints (8192 ints):
//   [0..1023]    working MPC SV8 buffer
//   [7936..7943] summary tuple:
//                (0, total, passed, failed, last_id, last_ok, magic_tag, all_ok)
//   [8000..8063] per-test result slots (1=PASS, 0=FAIL)

fn b_at(s:ints, off:int) -> int = ints_get(s, off, 0);

// Exact 4-byte magic: "MPCK" (77, 80, 67, 75)
fn check_magic(s:ints) -> int =
  ((b_at(s, 0) == 77) && (b_at(s, 1) == 80) &&
   (b_at(s, 2) == 67) && (b_at(s, 3) == 75)) ? 1 : 0;

fn is_upper_ascii(c:int) -> int =
  (c >= 65) ? ((c <= 90) ? 1 : 0) : 0;

fn check_pkt_key(s:ints, pos:int) -> int =
  (is_upper_ascii(b_at(s, pos)) == 0) ? 0 :
  ((is_upper_ascii(b_at(s, pos + 1)) == 0) ? 0 : 1);

fn check_sh_key(s:ints, pos:int) -> int =
  (b_at(s, pos) == 83) ? ((b_at(s, pos + 1) == 72) ? 1 : 0) : 0;

// SV8 big-endian 7-bit varint length (1..4 bytes).
// Rejects leading 0x80 (non-canonical) and > 4 bytes (b3 >= 128).
// Returns byte length 1..4, or -1 on error.
fn sv8_vlen(s:ints, pos:int, buf_len:int) -> int =
  (pos >= buf_len) ? -1 :
  ((b_at(s, pos) < 128) ? 1 :
  ((b_at(s, pos) == 128) ? -1 :
  (((pos + 1) >= buf_len) ? -1 :
  ((b_at(s, pos + 1) < 128) ? 2 :
  (((pos + 2) >= buf_len) ? -1 :
  ((b_at(s, pos + 2) < 128) ? 3 :
  (((pos + 3) >= buf_len) ? -1 :
  ((b_at(s, pos + 3) < 128) ? 4 : -1))))))));

fn sv8_vval_raw(s:ints, pos:int, vl:int) -> int =
  (vl == 1) ? b_at(s, pos) :
  ((vl == 2) ? (((b_at(s, pos) & 127) * 128) + b_at(s, pos + 1)) :
  ((vl == 3) ? (((b_at(s, pos) & 127) * 16384) + ((b_at(s, pos + 1) & 127) * 128) + b_at(s, pos + 2)) :
   (((b_at(s, pos) & 127) * 2097152) + ((b_at(s, pos + 1) & 127) * 16384) +
    ((b_at(s, pos + 2) & 127) * 128) + b_at(s, pos + 3))));

fn sv8_vval(s:ints, pos:int, buf_len:int) -> int =
  (sv8_vlen(s, pos, buf_len) < 0) ? -1 :
  sv8_vval_raw(s, pos, sv8_vlen(s, pos, buf_len));

fn check_sr_idx(b:int) -> int =
  (((b >> 5) & 7) <= 3) ? 1 : 0;

fn check_max_band(b:int) -> int =
  (((b & 31) >= 0) && ((b & 31) <= 31)) ? 1 : 0;

fn check_ch_m1(b:int) -> int =
  (((b >> 4) & 15) <= 7) ? 1 : 0;

fn check_sh_payload(s:ints, poff:int, plen:int) -> int =
  (plen < 10) ? 0 :
  ((b_at(s, poff + 4) != 8) ? 0 :
  ((check_sr_idx(b_at(s, poff + 8)) == 0) ? 0 :
  ((check_max_band(b_at(s, poff + 8)) == 0) ? 0 :
  ((check_ch_m1(b_at(s, poff + 9)) == 0) ? 0 : 1))));

fn pkt_next_inner(pos:int, buf_len:int, vl:int, psz:int) -> int =
  ((vl < 0) || (psz < 0)) ? -1 :
  ((psz < (2 + vl)) ? -1 :
  ((psz <= (buf_len - pos)) ? (pos + psz) : -1));

fn pkt_next(s:ints, pos:int, buf_len:int) -> int =
  (pos == buf_len) ? pos :
  (((pos + 3) > buf_len) ? -1 :
  ((check_pkt_key(s, pos) == 0) ? -1 :
   pkt_next_inner(
     pos, buf_len,
     sv8_vlen(s, pos + 2, buf_len),
     sv8_vval(s, pos + 2, buf_len)
   )));

fn pkt_step(s:ints, pos:int, buf_len:int) -> int =
  (pos < 0) ? -1 : pkt_next(s, pos, buf_len);

// Walk up to 15 additional packets after SH (total packet cap <= 16)
fn walk_pkts_15(s:ints, p0:int, buf_len:int) -> int =
  pkt_step(s,
  pkt_step(s,
  pkt_step(s,
  pkt_step(s,
  pkt_step(s,
  pkt_step(s,
  pkt_step(s,
  pkt_step(s,
  pkt_step(s,
  pkt_step(s,
  pkt_step(s,
  pkt_step(s,
  pkt_step(s,
  pkt_step(s,
  pkt_step(s, p0, buf_len),
  buf_len), buf_len), buf_len), buf_len),
  buf_len), buf_len), buf_len), buf_len),
  buf_len), buf_len), buf_len), buf_len),
  buf_len), buf_len);

fn validate_mpc_after_sh(s:ints, buf_len:int, vl:int, psz:int) -> int =
  ((vl < 0) || (psz < 0)) ? 0 :
  ((psz < (2 + vl)) ? 0 :
  ((psz > (buf_len - 4)) ? 0 :
  ((check_sh_payload(s, 4 + 2 + vl, psz - (2 + vl)) == 0) ? 0 :
   ((walk_pkts_15(s, 4 + psz, buf_len) == buf_len) ? 1 : 0))));

fn validate_mpc_sv8(s:ints, buf_len:int) -> int =
  (buf_len < 12) ? 0 :
  ((check_magic(s) == 0) ? 0 :
  ((check_sh_key(s, 4) == 0) ? 0 :
   validate_mpc_after_sh(
     s, buf_len,
     sv8_vlen(s, 6, buf_len),
     sv8_vval(s, 6, buf_len)
   )));

fn set4(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(s, off, b0),
        off + 1, b1
      ),
      off + 2, b2
    ),
    off + 3, b3
  );

// Seed valid MPC SV8 stream with 4B "MPCK" + 13B SH packet (total 17 bytes):
//   0..3:   "MPCK" (77,80,67,75)
//   4..5:   "SH"   (83,72)
//   6:      13     (pkt_size = 2 key + 1 varint + 10 payload; poff = 7)
//   7..10:  CRC32  (poff+0..3)
//   11:     version = 8 (poff+4)
//   12..14: sample_count / beg_silence (poff+5..7)
//   15:     sr_idx=0 (44100), max_band=31 -> (0 << 5) | 31 = 31 (poff+8)
//   16:     ch_m1=1 (stereo, 2 ch), flags=0 -> (1 << 4) | 0 = 16 (poff+9)
fn seed_valid(s:ints) -> ints =
  set4(
    set4(
      set4(
        set4(
          ints_set(s, 16, 16),
          12, 0, 0, 0, 31
        ),
        8, 0, 0, 0, 8
      ),
      4, 83, 72, 13, 0
    ),
    0, 77, 80, 67, 75
  );

// Add a 3-byte empty packet (e.g. "SE" size=3) at offset off
fn add_pkt(s:ints, off:int, k0:int, k1:int, sz:int) -> ints =
  ints_set(ints_set(ints_set(s, off, k0), off + 1, k1), off + 2, sz);

// Add 15 empty "RG" packets starting at off=17 -> ends at 17 + 15*3 = 62
fn add_15_pkts(s:ints) -> ints =
  add_pkt(
  add_pkt(
  add_pkt(
  add_pkt(
  add_pkt(
  add_pkt(
  add_pkt(
  add_pkt(
  add_pkt(
  add_pkt(
  add_pkt(
  add_pkt(
  add_pkt(
  add_pkt(
  add_pkt(s, 17, 82, 71, 3),
  20, 82, 71, 3), 23, 82, 71, 3), 26, 82, 71, 3), 29, 82, 71, 3),
  32, 82, 71, 3), 35, 82, 71, 3), 38, 82, 71, 3), 41, 82, 71, 3),
  44, 82, 71, 3), 47, 82, 71, 3), 50, 82, 71, 3), 53, 82, 71, 3),
  56, 82, 71, 3), 59, 82, 71, 3);

fn __l_rec_upd(s:ints, id:int, ok:int, got:int) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(s, 8000 + id, ok),
            7937, ints_get(s, 7937, 0) + 1
          ),
          7938, ints_get(s, 7938, 0) + ok
        ),
        7939, ints_get(s, 7939, 0) + (1 - ok)
      ),
      7940, id
    ),
    7941, got
  );

fn rec_case(s:ints, id:int, got:int, exp:int) -> ints =
  __l_rec_upd(s, id, (got == exp) ? 1 : 0, got);

fn __l_run_one(s:ints, id:int, buf_len:int, exp:int) -> ints =
  rec_case(s, id, validate_mpc_sv8(s, buf_len), exp);

// Batch 1: valid baseline, truncation, trailing garbage, magic corruption (tests 0..9)
fn t00(s:ints) -> ints = __l_run_one(seed_valid(s), 0, 17, 1);
fn t01(s:ints) -> ints = __l_run_one(seed_valid(s), 1, 0, 0);
fn t02(s:ints) -> ints = __l_run_one(seed_valid(s), 2, 11, 0);
fn t03(s:ints) -> ints = __l_run_one(seed_valid(s), 3, 16, 0);
fn t04(s:ints) -> ints = __l_run_one(seed_valid(s), 4, 18, 0);
fn t05(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 0, 78), 5, 17, 0);
fn t06(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 1, 81), 6, 17, 0);
fn t07(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 2, 68), 7, 17, 0);
fn t08(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 3, 74), 8, 17, 0);
fn t09(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 0, 109), 9, 17, 0);

// Batch 2: first packet must be "SH" + payload length bounds (tests 10..17)
fn t10(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 4, 82), 10, 17, 0);
fn t11(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 5, 71), 11, 17, 0);
fn t12(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 4, 115), 12, 17, 0);
fn t13(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 5, 104), 13, 17, 0);
fn t14(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 6, 12), 14, 16, 0);
fn t15(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 6, 2), 15, 17, 0);
fn t16(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 6, 0), 16, 17, 0);
fn t17(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 6, 14), 17, 18, 1);

// Batch 3: SH stream_version == 8, sample_rate_idx 0..3, max_band 0..31 at poff+8 = 15 (tests 18..27)
fn t18(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 11, 7), 18, 17, 0);
fn t19(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 11, 9), 19, 17, 0);
fn t20(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 11, 0), 20, 17, 0);
fn t21(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 15, 0), 21, 17, 1);
fn t22(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 15, 32), 22, 17, 1);
fn t23(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 15, 64), 23, 17, 1);
fn t24(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 15, 96), 24, 17, 1);
fn t25(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 15, 127), 25, 17, 1);
fn t26(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 15, 128), 26, 17, 0);
fn t27(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 15, 255), 27, 17, 0);

// Batch 4: channels_minus_1 in 0..7 (1..8 channels) at poff+9 = 16 (tests 28..33)
fn t28(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 16, 0), 28, 17, 1);
fn t29(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 16, 112), 29, 17, 1);
fn t30(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 16, 127), 30, 17, 1);
fn t31(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 16, 128), 31, 17, 0);
fn t32(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 16, 240), 32, 17, 0);
fn t33(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 16, 255), 33, 17, 0);

// Batch 5: multi-packet SV8 framing, key ASCII validation, varint edge cases (tests 34..43)
fn t34(s:ints) -> ints = __l_run_one(add_pkt(seed_valid(s), 17, 82, 71, 3), 34, 20, 1);
fn t35(s:ints) -> ints = __l_run_one(add_pkt(seed_valid(s), 17, 82, 71, 2), 35, 20, 0);
fn t36(s:ints) -> ints = __l_run_one(add_pkt(seed_valid(s), 17, 82, 71, 4), 36, 20, 0);
fn t37(s:ints) -> ints = __l_run_one(add_pkt(seed_valid(s), 17, 64, 71, 3), 37, 20, 0);
fn t38(s:ints) -> ints = __l_run_one(add_pkt(seed_valid(s), 17, 91, 71, 3), 38, 20, 0);
fn t39(s:ints) -> ints = __l_run_one(add_pkt(seed_valid(s), 17, 82, 97, 3), 39, 20, 0);
fn t40(s:ints) -> ints = __l_run_one(add_pkt(seed_valid(s), 17, 82, 71, 128), 40, 20, 0);
fn t41(s:ints) -> ints = __l_run_one(ints_set(add_pkt(seed_valid(s), 17, 82, 71, 129), 20, 4), 41, 149, 1);
fn t42(s:ints) -> ints = __l_run_one(set4(add_pkt(seed_valid(s), 17, 82, 71, 129), 20, 129, 129, 129, 0), 42, 25, 0);
fn t43(s:ints) -> ints = __l_run_one(ints_set(seed_valid(s), 6, 128), 43, 17, 0);

// Batch 6: packet count cap (<= 16), trailing garbage, SH 2-byte varint (tests 44..47)
fn t44(s:ints) -> ints = __l_run_one(add_15_pkts(seed_valid(s)), 44, 62, 1);
fn t45(s:ints) -> ints = __l_run_one(add_pkt(add_15_pkts(seed_valid(s)), 62, 83, 69, 3), 45, 65, 0);
fn t46(s:ints) -> ints = __l_run_one(add_pkt(seed_valid(s), 17, 83, 69, 3), 46, 19, 0);
fn t47(s:ints) -> ints = __l_run_one(set4(set4(set4(set4(set4(s, 0, 77, 80, 67, 75), 4, 83, 72, 129, 14), 8, 0, 0, 0, 0), 12, 8, 0, 0, 0), 16, 0, 16, 0, 0), 47, 146, 1);

fn run_b1(s:ints) -> ints = t09(t08(t07(t06(t05(t04(t03(t02(t01(t00(s))))))))));
fn run_b2(s:ints) -> ints = t17(t16(t15(t14(t13(t12(t11(t10(s))))))));
fn run_b3(s:ints) -> ints = t27(t26(t25(t24(t23(t22(t21(t20(t19(t18(s))))))))));
fn run_b4(s:ints) -> ints = t33(t32(t31(t30(t29(t28(s))))));
fn run_b5(s:ints) -> ints = t43(t42(t41(t40(t39(t38(t37(t36(t35(t34(s))))))))));
fn run_b6(s:ints) -> ints = t47(t46(t45(t44(s))));

// Summary tag: magic_tag = 0x4D50434B ("MPCK" = 1297105739), all_ok = 1
fn finalize_summary(s:ints) -> ints =
  ints_set(
    ints_set(
      ints_set(s, 7936, 0),
      7942, 1297105739
    ),
    7943, (ints_get(s, 7939, 0) == 0) ? 1 : 0
  );

fn init_summary(s:ints) -> ints =
  ints_set(
    ints_set(
      ints_set(
        ints_set(s, 7936, 0),
        7937, 0
      ),
      7938, 0
    ),
    7939, 0
  );

fn main(s:ints) -> ints =
  finalize_summary(
    run_b6(
      run_b5(
        run_b4(
          run_b3(
            run_b2(
              run_b1(
                init_summary(s)
              )
            )
          )
        )
      )
    )
  );
