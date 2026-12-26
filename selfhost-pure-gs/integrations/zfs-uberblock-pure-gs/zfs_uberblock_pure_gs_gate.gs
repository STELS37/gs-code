// Pure-GS zero-libc OpenZFS Uberblock & Ring Security Guard
// Strict linear s:ints, zero recursion, zero nested iterate, zero libc.
// Avoids signed i32 bit-31 shifts (u64 read via 16-bit halves).
// ABI: region=8192 int32s (32768 B), summary at s[7936..7943] (offset 31744)
// Summary: (err=0, total, passed, failed, max_err_code=12, abi_ver=1, magic=0x5a465355 "ZFSU", det_ok)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b_at(s:ints, base:int, off:int) -> int = r(s, base + off);

fn u16_at(s:ints, base:int, off:int, be:int) -> int =
  (be == 0) ? (b_at(s, base, off) + b_at(s, base, off + 1) * 256)
            : (b_at(s, base, off) * 256 + b_at(s, base, off + 1));

// Returns logical 16-bit half h (0=lowest .. 3=highest) of u64 at off
fn u64_h(s:ints, base:int, off:int, h:int, be:int) -> int =
  (be == 0) ? u16_at(s, base, off + h * 2, 0) : u16_at(s, base, off + (3 - h) * 2, 1);

fn u64_zero(s:ints, base:int, off:int, be:int) -> int =
  (u64_h(s, base, off, 0, be) == 0 && u64_h(s, base, off, 1, be) == 0 &&
   u64_h(s, base, off, 2, be) == 0 && u64_h(s, base, off, 3, be) == 0) ? 1 : 0;

fn u64_eq(s:ints, a:int, b:int, off:int, be_a:int, be_b:int) -> int =
  (u64_h(s, a, off, 0, be_a) == u64_h(s, b, off, 0, be_b) &&
   u64_h(s, a, off, 1, be_a) == u64_h(s, b, off, 1, be_b) &&
   u64_h(s, a, off, 2, be_a) == u64_h(s, b, off, 2, be_b) &&
   u64_h(s, a, off, 3, be_a) == u64_h(s, b, off, 3, be_b)) ? 1 : 0;

fn u64_gt(s:ints, a:int, oa:int, ba:int, b:int, ob:int, bb:int) -> int =
  (u64_h(s, a, oa, 3, ba) > u64_h(s, b, ob, 3, bb)) ? 1 :
  (u64_h(s, a, oa, 3, ba) < u64_h(s, b, ob, 3, bb) ? 0 :
  (u64_h(s, a, oa, 2, ba) > u64_h(s, b, ob, 2, bb) ? 1 :
  (u64_h(s, a, oa, 2, ba) < u64_h(s, b, ob, 2, bb) ? 0 :
  (u64_h(s, a, oa, 1, ba) > u64_h(s, b, ob, 1, bb) ? 1 :
  (u64_h(s, a, oa, 1, ba) < u64_h(s, b, ob, 1, bb) ? 0 :
  (u64_h(s, a, oa, 0, ba) > u64_h(s, b, ob, 0, bb) ? 1 : 0))))));

// Detect magic 0x0000000000BAB10C: returns 0 (LE), 1 (BE), -1 (invalid)
fn ub_endian(s:ints, base:int) -> int =
  (b_at(s, base, 0) == 12 && b_at(s, base, 1) == 177 && b_at(s, base, 2) == 186 &&
   b_at(s, base, 3) == 0 && b_at(s, base, 4) == 0 && b_at(s, base, 5) == 0 &&
   b_at(s, base, 6) == 0 && b_at(s, base, 7) == 0) ? 0 :
  ((b_at(s, base, 0) == 0 && b_at(s, base, 1) == 0 && b_at(s, base, 2) == 0 &&
    b_at(s, base, 3) == 0 && b_at(s, base, 4) == 0 && b_at(s, base, 5) == 186 &&
    b_at(s, base, 6) == 177 && b_at(s, base, 7) == 12) ? 1 : -1);

fn ver_ok(s:ints, base:int, be:int) -> int =
  (u64_h(s, base, 8, 1, be) == 0 && u64_h(s, base, 8, 2, be) == 0 && u64_h(s, base, 8, 3, be) == 0 &&
   (u64_h(s, base, 8, 0, be) == 28 || u64_h(s, base, 8, 0, be) == 5000)) ? 1 : 0;

// DVA[0] word0 at base+40, word1 at base+48
fn dva0_word0_ok(s:ints, base:int, be:int) -> int =
  ((u64_h(s, base, 40, 0, be) != 0 || (u64_h(s, base, 40, 1, be) % 256) != 0) &&
   (u64_h(s, base, 40, 3, be) % 256) == 0 &&
   u64_h(s, base, 40, 2, be) <= 255 &&
   (u64_h(s, base, 40, 3, be) / 256) <= 16) ? 1 : 0;

fn dva0_off_ok(s:ints, base:int, be:int) -> int =
  ((u64_h(s, base, 48, 0, be) != 0 || u64_h(s, base, 48, 1, be) != 0 ||
    u64_h(s, base, 48, 2, be) != 0 || (u64_h(s, base, 48, 3, be) % 32768) != 0) &&
   (u64_h(s, base, 48, 0, be) % 8 == 0)) ? 1 : 0;

// blk_prop at base+88 (compression bits 38:32, checksum bits 47:40)
fn bp_comp(s:ints, base:int, be:int) -> int = (u64_h(s, base, 88, 2, be) % 256) % 128;
fn bp_csum(s:ints, base:int, be:int) -> int = u64_h(s, base, 88, 2, be) / 256;

fn check_rootbp(s:ints, base:int, be:int) -> int =
  (dva0_word0_ok(s, base, be) == 0) ? 8 :
  (dva0_off_ok(s, base, be) == 0 ? 9 :
  (bp_comp(s, base, be) > 16 ? 10 :
  (bp_csum(s, base, be) > 13 ? 11 :
  ((u64_zero(s, base, 120, be) == 1 || u64_gt(s, base, 120, be, base, 16, be) == 1) ? 12 : 0))));

fn verify_ub_b(s:ints, base:int, slot_len:int, be:int) -> int =
  (be < 0) ? 2 :
  (ver_ok(s, base, be) == 0 ? 3 :
  (u64_zero(s, base, 16, be) == 1 ? 4 :
  (u64_zero(s, base, 24, be) == 1 ? 5 :
  (u64_zero(s, base, 32, be) == 1 ? 6 :
  (slot_len < 168 ? 7 : check_rootbp(s, base, be))))));

fn verify_ub(s:ints, base:int, slot_len:int) -> int =
  (slot_len < 128) ? 1 : verify_ub_b(s, base, slot_len, ub_endian(s, base));

// Ring selector across 4 slots of stride `slot_len` starting at `base`.
// Returns: slot index 0..3 of highest valid txg, -1 if none valid, -2 if split-brain (same txg, different guid_sum).
fn ring_cmp(s:ints, base:int, slot_len:int, idx:int, best:int) -> int =
  (verify_ub(s, base + idx * slot_len, slot_len) != 0) ? best :
  ((best < 0) ? idx :
  (u64_gt(s, base + idx * slot_len, 16, ub_endian(s, base + idx * slot_len),
              base + best * slot_len, 16, ub_endian(s, base + best * slot_len)) == 1 ? idx :
  ((u64_eq(s, base + idx * slot_len, base + best * slot_len, 16,
           ub_endian(s, base + idx * slot_len), ub_endian(s, base + best * slot_len)) == 1 &&
    u64_eq(s, base + idx * slot_len, base + best * slot_len, 24,
           ub_endian(s, base + idx * slot_len), ub_endian(s, base + best * slot_len)) == 0) ? -2 : best)));

fn ring_step(s:ints, base:int, slot_len:int, idx:int, best:int) -> int =
  (best == -2) ? -2 : ring_cmp(s, base, slot_len, idx, best);

fn select_ring4(s:ints, base:int, slot_len:int) -> int =
  ring_step(s, base, slot_len, 3,
    ring_step(s, base, slot_len, 2,
      ring_step(s, base, slot_len, 1,
        ring_step(s, base, slot_len, 0, -1))));

// Rollback guard: returns 1 if best slot valid and txg >= min_txg_lo (upper48=0), else 0
fn ring4_rollback_ok(s:ints, base:int, slot_len:int, min_txg:int) -> int =
  (select_ring4(s, base, slot_len) < 0) ? 0 :
  ((u64_h(s, base + select_ring4(s, base, slot_len) * slot_len, 16, 1, ub_endian(s, base + select_ring4(s, base, slot_len) * slot_len)) > 0 ||
    u64_h(s, base + select_ring4(s, base, slot_len) * slot_len, 16, 0, ub_endian(s, base + select_ring4(s, base, slot_len) * slot_len)) >= min_txg) ? 1 : 0);

fn record_res_b(s:ints, i:int, ok:int) -> ints =
  w(w(w(s, 7700 + i, ok), 7938, r(s, 7938) + ok), 7939, r(s, 7939) + (1 - ok));

fn record_res(s:ints, i:int, got:int, exp:int) -> ints =
  record_res_b(w(s, 7600 + i, got), i, (got == exp) ? 1 : 0);

fn init_base(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 12), 1, 177), 2, 186), 8, 136), 9, 19), 16, 100), 24, 136), 25, 119), 26, 102), 27, 85), 28, 68), 29, 51), 30, 34), 31, 17), 33, 241), 34, 83), 35, 101), 40, 8), 49, 4), 92, 15), 93, 7), 120, 95);
fn patch_1(s:ints) -> ints = s;
fn restore_1(s:ints) -> ints = s;
fn run_c1(s:ints) -> ints = record_res(s, 0, verify_ub(s, 0, 168), 0);
fn step_1(s:ints) -> ints = restore_1(run_c1(patch_1(s)));
fn patch_2(s:ints) -> ints = w(w(s, 8, 28), 9, 0);
fn restore_2(s:ints) -> ints = w(w(s, 8, 136), 9, 19);
fn run_c2(s:ints) -> ints = record_res(s, 1, verify_ub(s, 0, 168), 0);
fn step_2(s:ints) -> ints = restore_2(run_c2(patch_2(s)));
fn patch_3(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 0), 2, 0), 5, 186), 6, 177), 7, 12), 8, 0), 9, 0), 14, 19), 15, 136), 16, 0), 23, 100), 24, 17), 25, 34), 26, 51), 27, 68), 28, 85), 29, 102), 30, 119), 31, 136), 33, 0), 34, 0), 35, 0), 36, 101), 37, 83), 38, 241), 40, 0), 47, 8), 49, 0), 54, 4), 90, 7), 91, 15), 92, 0), 93, 0), 120, 0), 127, 95);
fn restore_3(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 12), 1, 177), 2, 186), 5, 0), 6, 0), 7, 0), 8, 136), 9, 19), 14, 0), 15, 0), 16, 100), 23, 0), 24, 136), 25, 119), 26, 102), 27, 85), 28, 68), 29, 51), 30, 34), 31, 17), 33, 241), 34, 83), 35, 101), 36, 0), 37, 0), 38, 0), 40, 8), 47, 0), 49, 4), 54, 0), 90, 0), 91, 0), 92, 15), 93, 7), 120, 95), 127, 0);
fn run_c3(s:ints) -> ints = record_res(s, 2, verify_ub(s, 0, 168), 0);
fn step_3(s:ints) -> ints = restore_3(run_c3(patch_3(s)));
fn patch_4(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 0), 1, 0), 2, 0), 5, 186), 6, 177), 7, 12), 8, 0), 9, 0), 15, 28), 16, 0), 23, 100), 24, 17), 25, 34), 26, 51), 27, 68), 28, 85), 29, 102), 30, 119), 31, 136), 33, 0), 34, 0), 35, 0), 36, 101), 37, 83), 38, 241), 40, 0), 47, 8), 49, 0), 54, 4), 90, 7), 91, 15), 92, 0), 93, 0), 120, 0), 127, 95);
fn restore_4(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 0, 12), 1, 177), 2, 186), 5, 0), 6, 0), 7, 0), 8, 136), 9, 19), 15, 0), 16, 100), 23, 0), 24, 136), 25, 119), 26, 102), 27, 85), 28, 68), 29, 51), 30, 34), 31, 17), 33, 241), 34, 83), 35, 101), 36, 0), 37, 0), 38, 0), 40, 8), 47, 0), 49, 4), 54, 0), 90, 0), 91, 0), 92, 15), 93, 7), 120, 95), 127, 0);
fn run_c4(s:ints) -> ints = record_res(s, 3, verify_ub(s, 0, 168), 0);
fn step_4(s:ints) -> ints = restore_4(run_c4(patch_4(s)));
fn patch_5(s:ints) -> ints = w(s, 92, 0);
fn restore_5(s:ints) -> ints = w(s, 92, 15);
fn run_c5(s:ints) -> ints = record_res(s, 4, verify_ub(s, 0, 168), 0);
fn step_5(s:ints) -> ints = restore_5(run_c5(patch_5(s)));
fn patch_6(s:ints) -> ints = w(s, 92, 2);
fn restore_6(s:ints) -> ints = w(s, 92, 15);
fn run_c6(s:ints) -> ints = record_res(s, 5, verify_ub(s, 0, 168), 0);
fn step_6(s:ints) -> ints = restore_6(run_c6(patch_6(s)));
fn patch_7(s:ints) -> ints = w(s, 92, 16);
fn restore_7(s:ints) -> ints = w(s, 92, 15);
fn run_c7(s:ints) -> ints = record_res(s, 6, verify_ub(s, 0, 168), 0);
fn step_7(s:ints) -> ints = restore_7(run_c7(patch_7(s)));
fn patch_8(s:ints) -> ints = w(s, 93, 0);
fn restore_8(s:ints) -> ints = w(s, 93, 7);
fn run_c8(s:ints) -> ints = record_res(s, 7, verify_ub(s, 0, 168), 0);
fn step_8(s:ints) -> ints = restore_8(run_c8(patch_8(s)));
fn patch_9(s:ints) -> ints = w(s, 93, 6);
fn restore_9(s:ints) -> ints = w(s, 93, 7);
fn run_c9(s:ints) -> ints = record_res(s, 8, verify_ub(s, 0, 168), 0);
fn step_9(s:ints) -> ints = restore_9(run_c9(patch_9(s)));
fn patch_10(s:ints) -> ints = w(s, 93, 13);
fn restore_10(s:ints) -> ints = w(s, 93, 7);
fn run_c10(s:ints) -> ints = record_res(s, 9, verify_ub(s, 0, 168), 0);
fn step_10(s:ints) -> ints = restore_10(run_c10(patch_10(s)));
fn patch_11(s:ints) -> ints = w(s, 120, 100);
fn restore_11(s:ints) -> ints = w(s, 120, 95);
fn run_c11(s:ints) -> ints = record_res(s, 10, verify_ub(s, 0, 168), 0);
fn step_11(s:ints) -> ints = restore_11(run_c11(patch_11(s)));
fn patch_12(s:ints) -> ints = w(s, 120, 1);
fn restore_12(s:ints) -> ints = w(s, 120, 95);
fn run_c12(s:ints) -> ints = record_res(s, 11, verify_ub(s, 0, 168), 0);
fn step_12(s:ints) -> ints = restore_12(run_c12(patch_12(s)));
fn patch_13(s:ints) -> ints = w(w(s, 44, 255), 47, 16);
fn restore_13(s:ints) -> ints = w(w(s, 44, 0), 47, 0);
fn run_c13(s:ints) -> ints = record_res(s, 12, verify_ub(s, 0, 168), 0);
fn step_13(s:ints) -> ints = restore_13(run_c13(patch_13(s)));
fn patch_14(s:ints) -> ints = w(w(s, 48, 8), 49, 0);
fn restore_14(s:ints) -> ints = w(w(s, 48, 0), 49, 4);
fn run_c14(s:ints) -> ints = record_res(s, 13, verify_ub(s, 0, 168), 0);
fn step_14(s:ints) -> ints = restore_14(run_c14(patch_14(s)));
fn patch_15(s:ints) -> ints = w(w(w(w(s, 16, 5), 20, 16), 120, 4), 124, 16);
fn restore_15(s:ints) -> ints = w(w(w(w(s, 16, 100), 20, 0), 120, 95), 124, 0);
fn run_c15(s:ints) -> ints = record_res(s, 14, verify_ub(s, 0, 168), 0);
fn step_15(s:ints) -> ints = restore_15(run_c15(patch_15(s)));
fn patch_16(s:ints) -> ints = s;
fn restore_16(s:ints) -> ints = s;
fn run_c16(s:ints) -> ints = record_res(s, 15, verify_ub(s, 0, 127), 1);
fn step_16(s:ints) -> ints = restore_16(run_c16(patch_16(s)));
fn patch_17(s:ints) -> ints = s;
fn restore_17(s:ints) -> ints = s;
fn run_c17(s:ints) -> ints = record_res(s, 16, verify_ub(s, 0, 0), 1);
fn step_17(s:ints) -> ints = restore_17(run_c17(patch_17(s)));
fn patch_18(s:ints) -> ints = w(s, 0, 13);
fn restore_18(s:ints) -> ints = w(s, 0, 12);
fn run_c18(s:ints) -> ints = record_res(s, 17, verify_ub(s, 0, 168), 2);
fn step_18(s:ints) -> ints = restore_18(run_c18(patch_18(s)));
fn patch_19(s:ints) -> ints = w(w(w(s, 0, 0), 1, 0), 2, 0);
fn restore_19(s:ints) -> ints = w(w(w(s, 0, 12), 1, 177), 2, 186);
fn run_c19(s:ints) -> ints = record_res(s, 18, verify_ub(s, 0, 168), 2);
fn step_19(s:ints) -> ints = restore_19(run_c19(patch_19(s)));
fn patch_20(s:ints) -> ints = w(w(w(w(s, 0, 239), 1, 190), 2, 173), 3, 222);
fn restore_20(s:ints) -> ints = w(w(w(w(s, 0, 12), 1, 177), 2, 186), 3, 0);
fn run_c20(s:ints) -> ints = record_res(s, 19, verify_ub(s, 0, 168), 2);
fn step_20(s:ints) -> ints = restore_20(run_c20(patch_20(s)));
fn patch_21(s:ints) -> ints = w(w(s, 8, 0), 9, 0);
fn restore_21(s:ints) -> ints = w(w(s, 8, 136), 9, 19);
fn run_c21(s:ints) -> ints = record_res(s, 20, verify_ub(s, 0, 168), 3);
fn step_21(s:ints) -> ints = restore_21(run_c21(patch_21(s)));
fn patch_22(s:ints) -> ints = w(w(s, 8, 27), 9, 0);
fn restore_22(s:ints) -> ints = w(w(s, 8, 136), 9, 19);
fn run_c22(s:ints) -> ints = record_res(s, 21, verify_ub(s, 0, 168), 3);
fn step_22(s:ints) -> ints = restore_22(run_c22(patch_22(s)));
fn patch_23(s:ints) -> ints = w(s, 8, 137);
fn restore_23(s:ints) -> ints = w(s, 8, 136);
fn run_c23(s:ints) -> ints = record_res(s, 22, verify_ub(s, 0, 168), 3);
fn step_23(s:ints) -> ints = restore_23(run_c23(patch_23(s)));
fn patch_24(s:ints) -> ints = w(s, 16, 0);
fn restore_24(s:ints) -> ints = w(s, 16, 100);
fn run_c24(s:ints) -> ints = record_res(s, 23, verify_ub(s, 0, 168), 4);
fn step_24(s:ints) -> ints = restore_24(run_c24(patch_24(s)));
fn patch_25(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 24, 0), 25, 0), 26, 0), 27, 0), 28, 0), 29, 0), 30, 0), 31, 0);
fn restore_25(s:ints) -> ints = w(w(w(w(w(w(w(w(s, 24, 136), 25, 119), 26, 102), 27, 85), 28, 68), 29, 51), 30, 34), 31, 17);
fn run_c25(s:ints) -> ints = record_res(s, 24, verify_ub(s, 0, 168), 5);
fn step_25(s:ints) -> ints = restore_25(run_c25(patch_25(s)));
fn patch_26(s:ints) -> ints = w(w(w(s, 33, 0), 34, 0), 35, 0);
fn restore_26(s:ints) -> ints = w(w(w(s, 33, 241), 34, 83), 35, 101);
fn run_c26(s:ints) -> ints = record_res(s, 25, verify_ub(s, 0, 168), 6);
fn step_26(s:ints) -> ints = restore_26(run_c26(patch_26(s)));
fn patch_27(s:ints) -> ints = s;
fn restore_27(s:ints) -> ints = s;
fn run_c27(s:ints) -> ints = record_res(s, 26, verify_ub(s, 0, 128), 7);
fn step_27(s:ints) -> ints = restore_27(run_c27(patch_27(s)));
fn patch_28(s:ints) -> ints = s;
fn restore_28(s:ints) -> ints = s;
fn run_c28(s:ints) -> ints = record_res(s, 27, verify_ub(s, 0, 167), 7);
fn step_28(s:ints) -> ints = restore_28(run_c28(patch_28(s)));
fn patch_29(s:ints) -> ints = w(s, 40, 0);
fn restore_29(s:ints) -> ints = w(s, 40, 8);
fn run_c29(s:ints) -> ints = record_res(s, 28, verify_ub(s, 0, 168), 8);
fn step_29(s:ints) -> ints = restore_29(run_c29(patch_29(s)));
fn patch_30(s:ints) -> ints = w(s, 45, 1);
fn restore_30(s:ints) -> ints = w(s, 45, 0);
fn run_c30(s:ints) -> ints = record_res(s, 29, verify_ub(s, 0, 168), 8);
fn step_30(s:ints) -> ints = restore_30(run_c30(patch_30(s)));
fn patch_31(s:ints) -> ints = w(s, 47, 17);
fn restore_31(s:ints) -> ints = w(s, 47, 0);
fn run_c31(s:ints) -> ints = record_res(s, 30, verify_ub(s, 0, 168), 8);
fn step_31(s:ints) -> ints = restore_31(run_c31(patch_31(s)));
fn patch_32(s:ints) -> ints = w(s, 49, 0);
fn restore_32(s:ints) -> ints = w(s, 49, 4);
fn run_c32(s:ints) -> ints = record_res(s, 31, verify_ub(s, 0, 168), 9);
fn step_32(s:ints) -> ints = restore_32(run_c32(patch_32(s)));
fn patch_33(s:ints) -> ints = w(s, 48, 1);
fn restore_33(s:ints) -> ints = w(s, 48, 0);
fn run_c33(s:ints) -> ints = record_res(s, 32, verify_ub(s, 0, 168), 9);
fn step_33(s:ints) -> ints = restore_33(run_c33(patch_33(s)));
fn patch_34(s:ints) -> ints = w(s, 92, 17);
fn restore_34(s:ints) -> ints = w(s, 92, 15);
fn run_c34(s:ints) -> ints = record_res(s, 33, verify_ub(s, 0, 168), 10);
fn step_34(s:ints) -> ints = restore_34(run_c34(patch_34(s)));
fn patch_35(s:ints) -> ints = w(s, 92, 127);
fn restore_35(s:ints) -> ints = w(s, 92, 15);
fn run_c35(s:ints) -> ints = record_res(s, 34, verify_ub(s, 0, 168), 10);
fn step_35(s:ints) -> ints = restore_35(run_c35(patch_35(s)));
fn patch_36(s:ints) -> ints = w(s, 93, 14);
fn restore_36(s:ints) -> ints = w(s, 93, 7);
fn run_c36(s:ints) -> ints = record_res(s, 35, verify_ub(s, 0, 168), 11);
fn step_36(s:ints) -> ints = restore_36(run_c36(patch_36(s)));
fn patch_37(s:ints) -> ints = w(s, 93, 255);
fn restore_37(s:ints) -> ints = w(s, 93, 7);
fn run_c37(s:ints) -> ints = record_res(s, 36, verify_ub(s, 0, 168), 11);
fn step_37(s:ints) -> ints = restore_37(run_c37(patch_37(s)));
fn patch_38(s:ints) -> ints = w(s, 120, 0);
fn restore_38(s:ints) -> ints = w(s, 120, 95);
fn run_c38(s:ints) -> ints = record_res(s, 37, verify_ub(s, 0, 168), 12);
fn step_38(s:ints) -> ints = restore_38(run_c38(patch_38(s)));
fn patch_39(s:ints) -> ints = w(s, 120, 101);
fn restore_39(s:ints) -> ints = w(s, 120, 95);
fn run_c39(s:ints) -> ints = record_res(s, 38, verify_ub(s, 0, 168), 12);
fn step_39(s:ints) -> ints = restore_39(run_c39(patch_39(s)));
fn rwr_40(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 2000, 12), 2001, 177), 2002, 186), 2008, 136), 2009, 19), 2016, 10), 2024, 136), 2025, 119), 2026, 102), 2027, 85), 2028, 68), 2029, 51), 2030, 34), 2031, 17), 2033, 241), 2034, 83), 2035, 101), 2040, 8), 2049, 4), 2092, 15), 2093, 7), 2120, 9), 2168, 12), 2169, 177), 2170, 186), 2176, 136), 2177, 19), 2184, 20), 2192, 136), 2193, 119), 2194, 102), 2195, 85), 2196, 68), 2197, 51), 2198, 34), 2199, 17), 2201, 241), 2202, 83), 2203, 101), 2208, 8), 2217, 4), 2260, 15), 2261, 7), 2288, 19), 2336, 12), 2337, 177), 2338, 186), 2344, 136), 2345, 19), 2352, 50), 2360, 136), 2361, 119), 2362, 102), 2363, 85), 2364, 68), 2365, 51), 2366, 34), 2367, 17), 2369, 241), 2370, 83), 2371, 101), 2376, 8), 2385, 4), 2428, 15), 2429, 7), 2456, 49), 2504, 12), 2505, 177), 2506, 186), 2512, 136), 2513, 19), 2520, 30), 2528, 136), 2529, 119), 2530, 102), 2531, 85), 2532, 68), 2533, 51), 2534, 34), 2535, 17), 2537, 241), 2538, 83), 2539, 101), 2544, 8), 2553, 4), 2596, 15), 2597, 7), 2624, 29);
fn rclr_40(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 2000, 0), 2001, 0), 2002, 0), 2008, 0), 2009, 0), 2016, 0), 2024, 0), 2025, 0), 2026, 0), 2027, 0), 2028, 0), 2029, 0), 2030, 0), 2031, 0), 2033, 0), 2034, 0), 2035, 0), 2040, 0), 2049, 0), 2092, 0), 2093, 0), 2120, 0), 2168, 0), 2169, 0), 2170, 0), 2176, 0), 2177, 0), 2184, 0), 2192, 0), 2193, 0), 2194, 0), 2195, 0), 2196, 0), 2197, 0), 2198, 0), 2199, 0), 2201, 0), 2202, 0), 2203, 0), 2208, 0), 2217, 0), 2260, 0), 2261, 0), 2288, 0), 2336, 0), 2337, 0), 2338, 0), 2344, 0), 2345, 0), 2352, 0), 2360, 0), 2361, 0), 2362, 0), 2363, 0), 2364, 0), 2365, 0), 2366, 0), 2367, 0), 2369, 0), 2370, 0), 2371, 0), 2376, 0), 2385, 0), 2428, 0), 2429, 0), 2456, 0), 2504, 0), 2505, 0), 2506, 0), 2512, 0), 2513, 0), 2520, 0), 2528, 0), 2529, 0), 2530, 0), 2531, 0), 2532, 0), 2533, 0), 2534, 0), 2535, 0), 2537, 0), 2538, 0), 2539, 0), 2544, 0), 2553, 0), 2596, 0), 2597, 0), 2624, 0);
fn run_c40(s:ints) -> ints = record_res(s, 39, select_ring4(s, 2000, 168), 2);
fn step_40(s:ints) -> ints = rclr_40(run_c40(rwr_40(s)));
fn rwr_41(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 2000, 12), 2001, 177), 2002, 186), 2008, 136), 2009, 19), 2016, 10), 2024, 136), 2025, 119), 2026, 102), 2027, 85), 2028, 68), 2029, 51), 2030, 34), 2031, 17), 2033, 241), 2034, 83), 2035, 101), 2040, 8), 2049, 4), 2092, 15), 2093, 7), 2120, 9), 2168, 12), 2169, 177), 2170, 186), 2176, 136), 2177, 19), 2184, 20), 2192, 136), 2193, 119), 2194, 102), 2195, 85), 2196, 68), 2197, 51), 2198, 34), 2199, 17), 2201, 241), 2202, 83), 2203, 101), 2208, 8), 2217, 4), 2260, 15), 2261, 7), 2288, 19), 2336, 173), 2337, 11), 2344, 136), 2345, 19), 2352, 99), 2360, 136), 2361, 119), 2362, 102), 2363, 85), 2364, 68), 2365, 51), 2366, 34), 2367, 17), 2369, 241), 2370, 83), 2371, 101), 2376, 8), 2385, 4), 2428, 15), 2429, 7), 2456, 98), 2504, 12), 2505, 177), 2506, 186), 2512, 136), 2513, 19), 2520, 30), 2528, 136), 2529, 119), 2530, 102), 2531, 85), 2532, 68), 2533, 51), 2534, 34), 2535, 17), 2537, 241), 2538, 83), 2539, 101), 2544, 8), 2553, 4), 2596, 15), 2597, 7), 2624, 29);
fn rclr_41(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 2000, 0), 2001, 0), 2002, 0), 2008, 0), 2009, 0), 2016, 0), 2024, 0), 2025, 0), 2026, 0), 2027, 0), 2028, 0), 2029, 0), 2030, 0), 2031, 0), 2033, 0), 2034, 0), 2035, 0), 2040, 0), 2049, 0), 2092, 0), 2093, 0), 2120, 0), 2168, 0), 2169, 0), 2170, 0), 2176, 0), 2177, 0), 2184, 0), 2192, 0), 2193, 0), 2194, 0), 2195, 0), 2196, 0), 2197, 0), 2198, 0), 2199, 0), 2201, 0), 2202, 0), 2203, 0), 2208, 0), 2217, 0), 2260, 0), 2261, 0), 2288, 0), 2336, 0), 2337, 0), 2344, 0), 2345, 0), 2352, 0), 2360, 0), 2361, 0), 2362, 0), 2363, 0), 2364, 0), 2365, 0), 2366, 0), 2367, 0), 2369, 0), 2370, 0), 2371, 0), 2376, 0), 2385, 0), 2428, 0), 2429, 0), 2456, 0), 2504, 0), 2505, 0), 2506, 0), 2512, 0), 2513, 0), 2520, 0), 2528, 0), 2529, 0), 2530, 0), 2531, 0), 2532, 0), 2533, 0), 2534, 0), 2535, 0), 2537, 0), 2538, 0), 2539, 0), 2544, 0), 2553, 0), 2596, 0), 2597, 0), 2624, 0);
fn run_c41(s:ints) -> ints = record_res(s, 40, select_ring4(s, 2000, 168), 3);
fn step_41(s:ints) -> ints = rclr_41(run_c41(rwr_41(s)));
fn rwr_42(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 2168, 12), 2169, 177), 2170, 186), 2176, 136), 2177, 19), 2184, 42), 2192, 136), 2193, 119), 2194, 102), 2195, 85), 2196, 68), 2197, 51), 2198, 34), 2199, 17), 2201, 241), 2202, 83), 2203, 101), 2208, 8), 2217, 4), 2260, 15), 2261, 7), 2288, 40);
fn rclr_42(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 2168, 0), 2169, 0), 2170, 0), 2176, 0), 2177, 0), 2184, 0), 2192, 0), 2193, 0), 2194, 0), 2195, 0), 2196, 0), 2197, 0), 2198, 0), 2199, 0), 2201, 0), 2202, 0), 2203, 0), 2208, 0), 2217, 0), 2260, 0), 2261, 0), 2288, 0);
fn run_c42(s:ints) -> ints = record_res(s, 41, select_ring4(s, 2000, 168), 1);
fn step_42(s:ints) -> ints = rclr_42(run_c42(rwr_42(s)));
fn rwr_43(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 2168, 12), 2169, 177), 2170, 186), 2176, 1), 2184, 100), 2192, 136), 2193, 119), 2194, 102), 2195, 85), 2196, 68), 2197, 51), 2198, 34), 2199, 17), 2201, 241), 2202, 83), 2203, 101), 2208, 8), 2217, 4), 2260, 15), 2261, 7), 2288, 95), 2336, 12), 2337, 177), 2338, 186), 2344, 136), 2345, 19), 2360, 136), 2361, 119), 2362, 102), 2363, 85), 2364, 68), 2365, 51), 2366, 34), 2367, 17), 2369, 241), 2370, 83), 2371, 101), 2376, 8), 2385, 4), 2428, 15), 2429, 7), 2456, 95), 2504, 12), 2505, 177), 2506, 186), 2512, 136), 2513, 19), 2520, 100), 2528, 136), 2529, 119), 2530, 102), 2531, 85), 2532, 68), 2533, 51), 2534, 34), 2535, 17), 2537, 241), 2538, 83), 2539, 101), 2544, 8), 2553, 4), 2596, 15), 2597, 99), 2624, 95);
fn rclr_43(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 2168, 0), 2169, 0), 2170, 0), 2176, 0), 2184, 0), 2192, 0), 2193, 0), 2194, 0), 2195, 0), 2196, 0), 2197, 0), 2198, 0), 2199, 0), 2201, 0), 2202, 0), 2203, 0), 2208, 0), 2217, 0), 2260, 0), 2261, 0), 2288, 0), 2336, 0), 2337, 0), 2338, 0), 2344, 0), 2345, 0), 2360, 0), 2361, 0), 2362, 0), 2363, 0), 2364, 0), 2365, 0), 2366, 0), 2367, 0), 2369, 0), 2370, 0), 2371, 0), 2376, 0), 2385, 0), 2428, 0), 2429, 0), 2456, 0), 2504, 0), 2505, 0), 2506, 0), 2512, 0), 2513, 0), 2520, 0), 2528, 0), 2529, 0), 2530, 0), 2531, 0), 2532, 0), 2533, 0), 2534, 0), 2535, 0), 2537, 0), 2538, 0), 2539, 0), 2544, 0), 2553, 0), 2596, 0), 2597, 0), 2624, 0);
fn run_c43(s:ints) -> ints = record_res(s, 42, select_ring4(s, 2000, 168), -1);
fn step_43(s:ints) -> ints = rclr_43(run_c43(rwr_43(s)));
fn rwr_44(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 2000, 12), 2001, 177), 2002, 186), 2008, 136), 2009, 19), 2016, 50), 2024, 111), 2033, 241), 2034, 83), 2035, 101), 2040, 8), 2049, 4), 2092, 15), 2093, 7), 2120, 40), 2168, 12), 2169, 177), 2170, 186), 2176, 136), 2177, 19), 2184, 50), 2192, 222), 2201, 241), 2202, 83), 2203, 101), 2208, 8), 2217, 4), 2260, 15), 2261, 7), 2288, 40);
fn rclr_44(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 2000, 0), 2001, 0), 2002, 0), 2008, 0), 2009, 0), 2016, 0), 2024, 0), 2033, 0), 2034, 0), 2035, 0), 2040, 0), 2049, 0), 2092, 0), 2093, 0), 2120, 0), 2168, 0), 2169, 0), 2170, 0), 2176, 0), 2177, 0), 2184, 0), 2192, 0), 2201, 0), 2202, 0), 2203, 0), 2208, 0), 2217, 0), 2260, 0), 2261, 0), 2288, 0);
fn run_c44(s:ints) -> ints = record_res(s, 43, select_ring4(s, 2000, 168), -2);
fn step_44(s:ints) -> ints = rclr_44(run_c44(rwr_44(s)));
fn rwr_45(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 2000, 12), 2001, 177), 2002, 186), 2008, 136), 2009, 19), 2016, 50), 2024, 111), 2033, 241), 2034, 83), 2035, 101), 2040, 8), 2049, 4), 2092, 15), 2093, 7), 2120, 40), 2168, 12), 2169, 177), 2170, 186), 2176, 136), 2177, 19), 2184, 50), 2192, 111), 2201, 241), 2202, 83), 2203, 101), 2208, 8), 2217, 4), 2260, 15), 2261, 7), 2288, 40);
fn rclr_45(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 2000, 0), 2001, 0), 2002, 0), 2008, 0), 2009, 0), 2016, 0), 2024, 0), 2033, 0), 2034, 0), 2035, 0), 2040, 0), 2049, 0), 2092, 0), 2093, 0), 2120, 0), 2168, 0), 2169, 0), 2170, 0), 2176, 0), 2177, 0), 2184, 0), 2192, 0), 2201, 0), 2202, 0), 2203, 0), 2208, 0), 2217, 0), 2260, 0), 2261, 0), 2288, 0);
fn run_c45(s:ints) -> ints = record_res(s, 44, select_ring4(s, 2000, 168), 0);
fn step_45(s:ints) -> ints = rclr_45(run_c45(rwr_45(s)));
fn rwr_46(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 2000, 12), 2001, 177), 2002, 186), 2008, 136), 2009, 19), 2016, 10), 2024, 136), 2025, 119), 2026, 102), 2027, 85), 2028, 68), 2029, 51), 2030, 34), 2031, 17), 2033, 241), 2034, 83), 2035, 101), 2040, 8), 2049, 4), 2092, 15), 2093, 7), 2120, 9), 2168, 12), 2169, 177), 2170, 186), 2176, 136), 2177, 19), 2184, 50), 2192, 136), 2193, 119), 2194, 102), 2195, 85), 2196, 68), 2197, 51), 2198, 34), 2199, 17), 2201, 241), 2202, 83), 2203, 101), 2208, 8), 2217, 4), 2260, 15), 2261, 7), 2288, 40);
fn rclr_46(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 2000, 0), 2001, 0), 2002, 0), 2008, 0), 2009, 0), 2016, 0), 2024, 0), 2025, 0), 2026, 0), 2027, 0), 2028, 0), 2029, 0), 2030, 0), 2031, 0), 2033, 0), 2034, 0), 2035, 0), 2040, 0), 2049, 0), 2092, 0), 2093, 0), 2120, 0), 2168, 0), 2169, 0), 2170, 0), 2176, 0), 2177, 0), 2184, 0), 2192, 0), 2193, 0), 2194, 0), 2195, 0), 2196, 0), 2197, 0), 2198, 0), 2199, 0), 2201, 0), 2202, 0), 2203, 0), 2208, 0), 2217, 0), 2260, 0), 2261, 0), 2288, 0);
fn run_c46(s:ints) -> ints = record_res(s, 45, ring4_rollback_ok(s, 2000, 168, 40), 1);
fn step_46(s:ints) -> ints = rclr_46(run_c46(rwr_46(s)));
fn rwr_47(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 2000, 12), 2001, 177), 2002, 186), 2008, 136), 2009, 19), 2016, 10), 2024, 136), 2025, 119), 2026, 102), 2027, 85), 2028, 68), 2029, 51), 2030, 34), 2031, 17), 2033, 241), 2034, 83), 2035, 101), 2040, 8), 2049, 4), 2092, 15), 2093, 7), 2120, 9), 2168, 12), 2169, 177), 2170, 186), 2176, 136), 2177, 19), 2184, 50), 2192, 136), 2193, 119), 2194, 102), 2195, 85), 2196, 68), 2197, 51), 2198, 34), 2199, 17), 2201, 241), 2202, 83), 2203, 101), 2208, 8), 2217, 4), 2260, 15), 2261, 7), 2288, 40);
fn rclr_47(s:ints) -> ints = w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, 2000, 0), 2001, 0), 2002, 0), 2008, 0), 2009, 0), 2016, 0), 2024, 0), 2025, 0), 2026, 0), 2027, 0), 2028, 0), 2029, 0), 2030, 0), 2031, 0), 2033, 0), 2034, 0), 2035, 0), 2040, 0), 2049, 0), 2092, 0), 2093, 0), 2120, 0), 2168, 0), 2169, 0), 2170, 0), 2176, 0), 2177, 0), 2184, 0), 2192, 0), 2193, 0), 2194, 0), 2195, 0), 2196, 0), 2197, 0), 2198, 0), 2199, 0), 2201, 0), 2202, 0), 2203, 0), 2208, 0), 2217, 0), 2260, 0), 2261, 0), 2288, 0);
fn run_c47(s:ints) -> ints = record_res(s, 46, ring4_rollback_ok(s, 2000, 168, 51), 0);
fn step_47(s:ints) -> ints = rclr_47(run_c47(rwr_47(s)));
fn grp_0(s:ints) -> ints = step_10(step_9(step_8(step_7(step_6(step_5(step_4(step_3(step_2(step_1(s))))))))));
fn grp_1(s:ints) -> ints = step_20(step_19(step_18(step_17(step_16(step_15(step_14(step_13(step_12(step_11(s))))))))));
fn grp_2(s:ints) -> ints = step_30(step_29(step_28(step_27(step_26(step_25(step_24(step_23(step_22(step_21(s))))))))));
fn grp_3(s:ints) -> ints = step_40(step_39(step_38(step_37(step_36(step_35(step_34(step_33(step_32(step_31(s))))))))));
fn grp_4(s:ints) -> ints = step_47(step_46(step_45(step_44(step_43(step_42(step_41(s)))))));

fn finalize(s:ints) -> ints =
  w(w(w(w(w(w(s, 7936, r(s, 7939) == 0 ? 0 : 1), 7937, 47), 7940, 12), 7941, 1), 7942, 1514558293), 7943, 1);

fn run_all(s:ints) -> ints = finalize(grp_4(grp_3(grp_2(grp_1(grp_0(s))))));

fn main(s:ints) -> ints = run_all(init_base(w(w(s, 7938, 0), 7939, 0)));
