// Acorn RISC OS AIF executable 128-byte ARM header & section bounds validator
// BL-051: pure-GS zero-libc static ELF64, strict linear s:ints, flat iterate, zero bit-31 shifts

fn b_at(s: ints, off: int) -> int = ints_get(s, off, 0);

fn is_bl_or_nop(s: ints, off: int) -> int =
  let b0 = b_at(s, off) in
  let b1 = b_at(s, off + 1) in
  let b2 = b_at(s, off + 2) in
  let b3 = b_at(s, off + 3) in
  let is_bl = (b3 == 235) ? 1 : 0 in
  let is_nop = (b0 == 0 && b1 == 0 && b2 == 160 && b3 == 225) ? 1 : 0 in
  (is_bl == 1 || is_nop == 1) ? 1 : 0;

fn is_swi_exit(s: ints, off: int) -> int =
  (b_at(s, off) == 17 && b_at(s, off + 1) == 0 && b_at(s, off + 2) == 0 && b_at(s, off + 3) == 239) ? 1 : 0;

fn is_u31(s: ints, off: int) -> int =
  (b_at(s, off + 3) < 128) ? 1 : 0;

fn read_u31(s: ints, off: int) -> int =
  b_at(s, off) + b_at(s, off + 1) * 256 + b_at(s, off + 2) * 65536 + b_at(s, off + 3) * 16777216;

fn zero_buf_step(s: ints, idx: int) -> ints =
  ints_set(s, idx, 0);

fn validate_and_store(s: ints, raw_len: int, buf_len: int, tid: int, expect_ok: int) -> ints =
  let len_ok = (raw_len == 128 && buf_len >= 128) ? 1 : 0 in
  let dec_ok = is_bl_or_nop(s, 0) in
  let rel_ok = is_bl_or_nop(s, 4) in
  let ent_ok = (b_at(s, 12) + b_at(s, 13) + b_at(s, 14) + b_at(s, 15) > 0) ? 1 : 0 in
  let ext_ok = is_swi_exit(s, 16) in
  let ro_u31 = is_u31(s, 20) in
  let rw_u31 = is_u31(s, 24) in
  let dbg_u31 = is_u31(s, 28) in
  let zs_u31 = is_u31(s, 32) in
  let ro = (ro_u31 == 1) ? read_u31(s, 20) : 0 in
  let rw = (rw_u31 == 1) ? read_u31(s, 24) : 0 in
  let dbg = (dbg_u31 == 1) ? read_u31(s, 28) : 0 in
  let b1_ok = (ro_u31 == 1 && ro <= buf_len) ? 1 : 0 in
  let rem1 = (b1_ok == 1) ? (buf_len - ro) : 0 in
  let b2_ok = (b1_ok == 1 && rw_u31 == 1 && rw <= rem1) ? 1 : 0 in
  let rem2 = (b2_ok == 1) ? (rem1 - rw) : 0 in
  let b3_ok = (b2_ok == 1 && dbg_u31 == 1 && dbg <= rem2) ? 1 : 0 in
  let dt0 = b_at(s, 36) in
  let dt_ok = (dt0 <= 3 && b_at(s, 37) == 0 && b_at(s, 38) == 0 && b_at(s, 39) == 0) ? 1 : 0 in
  let base_ok = (is_u31(s, 40) == 1 && (b_at(s, 40) & 3) == 0) ? 1 : 0 in
  let am0 = b_at(s, 48) in
  let am_ok = ((am0 == 0 || am0 == 26 || am0 == 32) && b_at(s, 49) == 0 && b_at(s, 50) == 0 && b_at(s, 51) == 0) ? 1 : 0 in
  let total = len_ok + dec_ok + rel_ok + ent_ok + ext_ok + b3_ok + zs_u31 + dt_ok + base_ok + am_ok in
  let got = (total == 10) ? 1 : 0 in
  let pass = (got == expect_ok) ? 1 : 0 in
  ints_set(s, 7944 + tid, pass);

// t0: pos_basic_nop (expect=1, raw_len=128, buf_len=5760)
fn run_t0(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 21, 16) in
  let s13 = ints_set(s12, 25, 4) in
  let s14 = ints_set(s13, 29, 2) in
  let s15 = ints_set(s14, 33, 1) in
  let s16 = ints_set(s15, 41, 128) in
  let s17 = ints_set(s16, 48, 26) in
  validate_and_store(s17, 128, 5760, 0, 1);

// t1: pos_bl_decomp (expect=1, raw_len=128, buf_len=5760)
fn run_t1(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 0, 32) in
  let s3 = ints_set(s2, 3, 235) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 21, 16) in
  let s13 = ints_set(s12, 25, 4) in
  let s14 = ints_set(s13, 29, 2) in
  let s15 = ints_set(s14, 33, 1) in
  let s16 = ints_set(s15, 41, 128) in
  let s17 = ints_set(s16, 48, 26) in
  validate_and_store(s17, 128, 5760, 1, 1);

// t2: pos_bl_reloc (expect=1, raw_len=128, buf_len=5760)
fn run_t2(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 4, 48) in
  let s5 = ints_set(s4, 7, 235) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 21, 16) in
  let s13 = ints_set(s12, 25, 4) in
  let s14 = ints_set(s13, 29, 2) in
  let s15 = ints_set(s14, 33, 1) in
  let s16 = ints_set(s15, 41, 128) in
  let s17 = ints_set(s16, 48, 26) in
  validate_and_store(s17, 128, 5760, 2, 1);

// t3: pos_bl_all (expect=1, raw_len=128, buf_len=5760)
fn run_t3(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 0, 16) in
  let s3 = ints_set(s2, 3, 235) in
  let s4 = ints_set(s3, 4, 32) in
  let s5 = ints_set(s4, 7, 235) in
  let s6 = ints_set(s5, 8, 48) in
  let s7 = ints_set(s6, 11, 235) in
  let s8 = ints_set(s7, 12, 64) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 21, 16) in
  let s13 = ints_set(s12, 25, 4) in
  let s14 = ints_set(s13, 29, 2) in
  let s15 = ints_set(s14, 33, 1) in
  let s16 = ints_set(s15, 41, 128) in
  let s17 = ints_set(s16, 48, 26) in
  validate_and_store(s17, 128, 5760, 3, 1);

// t4: pos_dtype_1 (expect=1, raw_len=128, buf_len=5760)
fn run_t4(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 21, 16) in
  let s13 = ints_set(s12, 25, 4) in
  let s14 = ints_set(s13, 29, 2) in
  let s15 = ints_set(s14, 33, 1) in
  let s16 = ints_set(s15, 36, 1) in
  let s17 = ints_set(s16, 41, 128) in
  let s18 = ints_set(s17, 48, 26) in
  validate_and_store(s18, 128, 5760, 4, 1);

// t5: pos_dtype_2 (expect=1, raw_len=128, buf_len=5760)
fn run_t5(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 21, 16) in
  let s13 = ints_set(s12, 25, 4) in
  let s14 = ints_set(s13, 29, 2) in
  let s15 = ints_set(s14, 33, 1) in
  let s16 = ints_set(s15, 36, 2) in
  let s17 = ints_set(s16, 41, 128) in
  let s18 = ints_set(s17, 48, 26) in
  validate_and_store(s18, 128, 5760, 5, 1);

// t6: pos_dtype_3 (expect=1, raw_len=128, buf_len=5760)
fn run_t6(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 21, 16) in
  let s13 = ints_set(s12, 25, 4) in
  let s14 = ints_set(s13, 29, 2) in
  let s15 = ints_set(s14, 33, 1) in
  let s16 = ints_set(s15, 36, 3) in
  let s17 = ints_set(s16, 41, 128) in
  let s18 = ints_set(s17, 48, 26) in
  validate_and_store(s18, 128, 5760, 6, 1);

// t7: pos_amode_0 (expect=1, raw_len=128, buf_len=5760)
fn run_t7(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 21, 16) in
  let s13 = ints_set(s12, 25, 4) in
  let s14 = ints_set(s13, 29, 2) in
  let s15 = ints_set(s14, 33, 1) in
  let s16 = ints_set(s15, 41, 128) in
  validate_and_store(s16, 128, 5760, 7, 1);

// t8: pos_amode_32 (expect=1, raw_len=128, buf_len=5760)
fn run_t8(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 21, 16) in
  let s13 = ints_set(s12, 25, 4) in
  let s14 = ints_set(s13, 29, 2) in
  let s15 = ints_set(s14, 33, 1) in
  let s16 = ints_set(s15, 41, 128) in
  let s17 = ints_set(s16, 48, 32) in
  validate_and_store(s17, 128, 5760, 8, 1);

// t9: pos_base_zero (expect=1, raw_len=128, buf_len=5760)
fn run_t9(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 21, 16) in
  let s13 = ints_set(s12, 25, 4) in
  let s14 = ints_set(s13, 29, 2) in
  let s15 = ints_set(s14, 33, 1) in
  let s16 = ints_set(s15, 48, 26) in
  validate_and_store(s16, 128, 5760, 9, 1);

// t10: pos_exact_buf_len (expect=1, raw_len=128, buf_len=448)
fn run_t10(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 21, 1) in
  let s13 = ints_set(s12, 24, 128) in
  let s14 = ints_set(s13, 28, 64) in
  let s15 = ints_set(s14, 33, 1) in
  let s16 = ints_set(s15, 41, 128) in
  let s17 = ints_set(s16, 48, 26) in
  validate_and_store(s17, 128, 448, 10, 1);

// t11: pos_zero_sections (expect=1, raw_len=128, buf_len=128)
fn run_t11(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 41, 128) in
  let s13 = ints_set(s12, 48, 26) in
  validate_and_store(s13, 128, 128, 11, 1);

// t12: neg_empty (expect=0, raw_len=0, buf_len=0)
fn run_t12(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  validate_and_store(s1, 0, 0, 12, 0);

// t13: neg_len_16 (expect=0, raw_len=16, buf_len=16)
fn run_t13(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  validate_and_store(s9, 16, 16, 13, 0);

// t14: neg_len_64 (expect=0, raw_len=64, buf_len=64)
fn run_t14(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 21, 16) in
  let s13 = ints_set(s12, 25, 4) in
  let s14 = ints_set(s13, 29, 2) in
  let s15 = ints_set(s14, 33, 1) in
  let s16 = ints_set(s15, 41, 128) in
  let s17 = ints_set(s16, 48, 26) in
  validate_and_store(s17, 64, 64, 14, 0);

// t15: neg_len_127 (expect=0, raw_len=127, buf_len=5760)
fn run_t15(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 21, 16) in
  let s13 = ints_set(s12, 25, 4) in
  let s14 = ints_set(s13, 29, 2) in
  let s15 = ints_set(s14, 33, 1) in
  let s16 = ints_set(s15, 41, 128) in
  let s17 = ints_set(s16, 48, 26) in
  validate_and_store(s17, 127, 5760, 15, 0);

// t16: neg_len_129 (expect=0, raw_len=129, buf_len=5760)
fn run_t16(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 21, 16) in
  let s13 = ints_set(s12, 25, 4) in
  let s14 = ints_set(s13, 29, 2) in
  let s15 = ints_set(s14, 33, 1) in
  let s16 = ints_set(s15, 41, 128) in
  let s17 = ints_set(s16, 48, 26) in
  validate_and_store(s17, 129, 5760, 16, 0);

// t17: neg_decomp_bad (expect=0, raw_len=128, buf_len=5760)
fn run_t17(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 227) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 21, 16) in
  let s13 = ints_set(s12, 25, 4) in
  let s14 = ints_set(s13, 29, 2) in
  let s15 = ints_set(s14, 33, 1) in
  let s16 = ints_set(s15, 41, 128) in
  let s17 = ints_set(s16, 48, 26) in
  validate_and_store(s17, 128, 5760, 17, 0);

// t18: neg_decomp_zero (expect=0, raw_len=128, buf_len=5760)
fn run_t18(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 6, 160) in
  let s3 = ints_set(s2, 7, 225) in
  let s4 = ints_set(s3, 10, 160) in
  let s5 = ints_set(s4, 11, 225) in
  let s6 = ints_set(s5, 12, 24) in
  let s7 = ints_set(s6, 15, 235) in
  let s8 = ints_set(s7, 16, 17) in
  let s9 = ints_set(s8, 19, 239) in
  let s10 = ints_set(s9, 21, 16) in
  let s11 = ints_set(s10, 25, 4) in
  let s12 = ints_set(s11, 29, 2) in
  let s13 = ints_set(s12, 33, 1) in
  let s14 = ints_set(s13, 41, 128) in
  let s15 = ints_set(s14, 48, 26) in
  validate_and_store(s15, 128, 5760, 18, 0);

// t19: neg_reloc_bad (expect=0, raw_len=128, buf_len=5760)
fn run_t19(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 4, 1) in
  let s5 = ints_set(s4, 7, 234) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 21, 16) in
  let s13 = ints_set(s12, 25, 4) in
  let s14 = ints_set(s13, 29, 2) in
  let s15 = ints_set(s14, 33, 1) in
  let s16 = ints_set(s15, 41, 128) in
  let s17 = ints_set(s16, 48, 26) in
  validate_and_store(s17, 128, 5760, 19, 0);

// t20: neg_exit_wrong_swi (expect=0, raw_len=128, buf_len=5760)
fn run_t20(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 18) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 21, 16) in
  let s13 = ints_set(s12, 25, 4) in
  let s14 = ints_set(s13, 29, 2) in
  let s15 = ints_set(s14, 33, 1) in
  let s16 = ints_set(s15, 41, 128) in
  let s17 = ints_set(s16, 48, 26) in
  validate_and_store(s17, 128, 5760, 20, 0);

// t21: neg_exit_nop (expect=0, raw_len=128, buf_len=5760)
fn run_t21(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 18, 160) in
  let s11 = ints_set(s10, 19, 225) in
  let s12 = ints_set(s11, 21, 16) in
  let s13 = ints_set(s12, 25, 4) in
  let s14 = ints_set(s13, 29, 2) in
  let s15 = ints_set(s14, 33, 1) in
  let s16 = ints_set(s15, 41, 128) in
  let s17 = ints_set(s16, 48, 26) in
  validate_and_store(s17, 128, 5760, 21, 0);

// t22: neg_exit_zero (expect=0, raw_len=128, buf_len=5760)
fn run_t22(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 21, 16) in
  let s11 = ints_set(s10, 25, 4) in
  let s12 = ints_set(s11, 29, 2) in
  let s13 = ints_set(s12, 33, 1) in
  let s14 = ints_set(s13, 41, 128) in
  let s15 = ints_set(s14, 48, 26) in
  validate_and_store(s15, 128, 5760, 22, 0);

// t23: neg_dtype_4 (expect=0, raw_len=128, buf_len=5760)
fn run_t23(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 21, 16) in
  let s13 = ints_set(s12, 25, 4) in
  let s14 = ints_set(s13, 29, 2) in
  let s15 = ints_set(s14, 33, 1) in
  let s16 = ints_set(s15, 36, 4) in
  let s17 = ints_set(s16, 41, 128) in
  let s18 = ints_set(s17, 48, 26) in
  validate_and_store(s18, 128, 5760, 23, 0);

// t24: neg_dtype_ff (expect=0, raw_len=128, buf_len=5760)
fn run_t24(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 21, 16) in
  let s13 = ints_set(s12, 25, 4) in
  let s14 = ints_set(s13, 29, 2) in
  let s15 = ints_set(s14, 33, 1) in
  let s16 = ints_set(s15, 36, 255) in
  let s17 = ints_set(s16, 41, 128) in
  let s18 = ints_set(s17, 48, 26) in
  validate_and_store(s18, 128, 5760, 24, 0);

// t25: neg_dtype_hi (expect=0, raw_len=128, buf_len=5760)
fn run_t25(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 21, 16) in
  let s13 = ints_set(s12, 25, 4) in
  let s14 = ints_set(s13, 29, 2) in
  let s15 = ints_set(s14, 33, 1) in
  let s16 = ints_set(s15, 38, 1) in
  let s17 = ints_set(s16, 41, 128) in
  let s18 = ints_set(s17, 48, 26) in
  validate_and_store(s18, 128, 5760, 25, 0);

// t26: neg_amode_16 (expect=0, raw_len=128, buf_len=5760)
fn run_t26(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 21, 16) in
  let s13 = ints_set(s12, 25, 4) in
  let s14 = ints_set(s13, 29, 2) in
  let s15 = ints_set(s14, 33, 1) in
  let s16 = ints_set(s15, 41, 128) in
  let s17 = ints_set(s16, 48, 16) in
  validate_and_store(s17, 128, 5760, 26, 0);

// t27: neg_amode_64 (expect=0, raw_len=128, buf_len=5760)
fn run_t27(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 21, 16) in
  let s13 = ints_set(s12, 25, 4) in
  let s14 = ints_set(s13, 29, 2) in
  let s15 = ints_set(s14, 33, 1) in
  let s16 = ints_set(s15, 41, 128) in
  let s17 = ints_set(s16, 48, 64) in
  validate_and_store(s17, 128, 5760, 27, 0);

// t28: neg_amode_hi (expect=0, raw_len=128, buf_len=5760)
fn run_t28(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 21, 16) in
  let s13 = ints_set(s12, 25, 4) in
  let s14 = ints_set(s13, 29, 2) in
  let s15 = ints_set(s14, 33, 1) in
  let s16 = ints_set(s15, 41, 128) in
  let s17 = ints_set(s16, 48, 32) in
  let s18 = ints_set(s17, 51, 1) in
  validate_and_store(s18, 128, 5760, 28, 0);

// t29: neg_base_align_1 (expect=0, raw_len=128, buf_len=5760)
fn run_t29(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 21, 16) in
  let s13 = ints_set(s12, 25, 4) in
  let s14 = ints_set(s13, 29, 2) in
  let s15 = ints_set(s14, 33, 1) in
  let s16 = ints_set(s15, 40, 1) in
  let s17 = ints_set(s16, 41, 128) in
  let s18 = ints_set(s17, 48, 26) in
  validate_and_store(s18, 128, 5760, 29, 0);

// t30: neg_base_align_2 (expect=0, raw_len=128, buf_len=5760)
fn run_t30(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 21, 16) in
  let s13 = ints_set(s12, 25, 4) in
  let s14 = ints_set(s13, 29, 2) in
  let s15 = ints_set(s14, 33, 1) in
  let s16 = ints_set(s15, 40, 2) in
  let s17 = ints_set(s16, 41, 128) in
  let s18 = ints_set(s17, 48, 26) in
  validate_and_store(s18, 128, 5760, 30, 0);

// t31: neg_base_align_3 (expect=0, raw_len=128, buf_len=5760)
fn run_t31(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 21, 16) in
  let s13 = ints_set(s12, 25, 4) in
  let s14 = ints_set(s13, 29, 2) in
  let s15 = ints_set(s14, 33, 1) in
  let s16 = ints_set(s15, 40, 3) in
  let s17 = ints_set(s16, 41, 128) in
  let s18 = ints_set(s17, 48, 26) in
  validate_and_store(s18, 128, 5760, 31, 0);

// t32: neg_base_bit31 (expect=0, raw_len=128, buf_len=5760)
fn run_t32(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 21, 16) in
  let s13 = ints_set(s12, 25, 4) in
  let s14 = ints_set(s13, 29, 2) in
  let s15 = ints_set(s14, 33, 1) in
  let s16 = ints_set(s15, 41, 128) in
  let s17 = ints_set(s16, 43, 128) in
  let s18 = ints_set(s17, 48, 26) in
  validate_and_store(s18, 128, 5760, 32, 0);

// t33: neg_base_unalign_hi (expect=0, raw_len=128, buf_len=5760)
fn run_t33(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 21, 16) in
  let s13 = ints_set(s12, 25, 4) in
  let s14 = ints_set(s13, 29, 2) in
  let s15 = ints_set(s14, 33, 1) in
  let s16 = ints_set(s15, 40, 255) in
  let s17 = ints_set(s16, 41, 255) in
  let s18 = ints_set(s17, 42, 255) in
  let s19 = ints_set(s18, 43, 127) in
  let s20 = ints_set(s19, 48, 26) in
  validate_and_store(s20, 128, 5760, 33, 0);

// t34: neg_ro_bit31 (expect=0, raw_len=128, buf_len=65536)
fn run_t34(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 23, 128) in
  let s13 = ints_set(s12, 33, 1) in
  let s14 = ints_set(s13, 41, 128) in
  let s15 = ints_set(s14, 48, 26) in
  validate_and_store(s15, 128, 65536, 34, 0);

// t35: neg_rw_bit31 (expect=0, raw_len=128, buf_len=65536)
fn run_t35(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 27, 128) in
  let s13 = ints_set(s12, 33, 1) in
  let s14 = ints_set(s13, 41, 128) in
  let s15 = ints_set(s14, 48, 26) in
  validate_and_store(s15, 128, 65536, 35, 0);

// t36: neg_dbg_bit31 (expect=0, raw_len=128, buf_len=65536)
fn run_t36(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 31, 128) in
  let s13 = ints_set(s12, 33, 1) in
  let s14 = ints_set(s13, 41, 128) in
  let s15 = ints_set(s14, 48, 26) in
  validate_and_store(s15, 128, 65536, 36, 0);

// t37: neg_zsize_bit31 (expect=0, raw_len=128, buf_len=5760)
fn run_t37(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 21, 16) in
  let s13 = ints_set(s12, 25, 4) in
  let s14 = ints_set(s13, 29, 2) in
  let s15 = ints_set(s14, 35, 128) in
  let s16 = ints_set(s15, 41, 128) in
  let s17 = ints_set(s16, 48, 26) in
  validate_and_store(s17, 128, 5760, 37, 0);

// t38: neg_ro_gt_buf (expect=0, raw_len=128, buf_len=4096)
fn run_t38(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 21, 32) in
  let s13 = ints_set(s12, 33, 1) in
  let s14 = ints_set(s13, 41, 128) in
  let s15 = ints_set(s14, 48, 26) in
  validate_and_store(s15, 128, 4096, 38, 0);

// t39: neg_rw_overflow_buf (expect=0, raw_len=128, buf_len=4096)
fn run_t39(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 21, 8) in
  let s13 = ints_set(s12, 25, 9) in
  let s14 = ints_set(s13, 33, 1) in
  let s15 = ints_set(s14, 41, 128) in
  let s16 = ints_set(s15, 48, 26) in
  validate_and_store(s16, 128, 4096, 39, 0);

// t40: neg_dbg_overflow_buf (expect=0, raw_len=128, buf_len=4096)
fn run_t40(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 21, 8) in
  let s13 = ints_set(s12, 25, 4) in
  let s14 = ints_set(s13, 29, 5) in
  let s15 = ints_set(s14, 33, 1) in
  let s16 = ints_set(s15, 41, 128) in
  let s17 = ints_set(s16, 48, 26) in
  validate_and_store(s17, 128, 4096, 40, 0);

// t41: neg_sum_wrap_u32 (expect=0, raw_len=128, buf_len=2147483647)
fn run_t41(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 23, 112) in
  let s13 = ints_set(s12, 27, 112) in
  let s14 = ints_set(s13, 33, 1) in
  let s15 = ints_set(s14, 41, 128) in
  let s16 = ints_set(s15, 48, 26) in
  validate_and_store(s16, 128, 2147483647, 41, 0);

// t42: neg_entry_zero (expect=0, raw_len=128, buf_len=5760)
fn run_t42(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 16, 17) in
  let s9 = ints_set(s8, 19, 239) in
  let s10 = ints_set(s9, 21, 16) in
  let s11 = ints_set(s10, 25, 4) in
  let s12 = ints_set(s11, 29, 2) in
  let s13 = ints_set(s12, 33, 1) in
  let s14 = ints_set(s13, 41, 128) in
  let s15 = ints_set(s14, 48, 26) in
  validate_and_store(s15, 128, 5760, 42, 0);

// t43: neg_buf_lt_hdr (expect=0, raw_len=128, buf_len=127)
fn run_t43(s0: ints) -> ints =
  let s1 = iterate(zero_buf_step, 128, s0) in
  let s2 = ints_set(s1, 2, 160) in
  let s3 = ints_set(s2, 3, 225) in
  let s4 = ints_set(s3, 6, 160) in
  let s5 = ints_set(s4, 7, 225) in
  let s6 = ints_set(s5, 10, 160) in
  let s7 = ints_set(s6, 11, 225) in
  let s8 = ints_set(s7, 12, 24) in
  let s9 = ints_set(s8, 15, 235) in
  let s10 = ints_set(s9, 16, 17) in
  let s11 = ints_set(s10, 19, 239) in
  let s12 = ints_set(s11, 33, 1) in
  let s13 = ints_set(s12, 41, 128) in
  let s14 = ints_set(s13, 48, 26) in
  validate_and_store(s14, 128, 127, 43, 0);

fn sum_pass_step(s: ints, idx: int) -> ints =
  let acc = ints_get(s, 7900, 0) in
  let p = ints_get(s, 7944 + idx, 0) in
  ints_set(s, 7900, acc + p);

fn run_all(s0: ints) -> ints =
  let s1 = run_t0(s0) in
  let s2 = run_t1(s1) in
  let s3 = run_t2(s2) in
  let s4 = run_t3(s3) in
  let s5 = run_t4(s4) in
  let s6 = run_t5(s5) in
  let s7 = run_t6(s6) in
  let s8 = run_t7(s7) in
  let s9 = run_t8(s8) in
  let s10 = run_t9(s9) in
  let s11 = run_t10(s10) in
  let s12 = run_t11(s11) in
  let s13 = run_t12(s12) in
  let s14 = run_t13(s13) in
  let s15 = run_t14(s14) in
  let s16 = run_t15(s15) in
  let s17 = run_t16(s16) in
  let s18 = run_t17(s17) in
  let s19 = run_t18(s18) in
  let s20 = run_t19(s19) in
  let s21 = run_t20(s20) in
  let s22 = run_t21(s21) in
  let s23 = run_t22(s22) in
  let s24 = run_t23(s23) in
  let s25 = run_t24(s24) in
  let s26 = run_t25(s25) in
  let s27 = run_t26(s26) in
  let s28 = run_t27(s27) in
  let s29 = run_t28(s28) in
  let s30 = run_t29(s29) in
  let s31 = run_t30(s30) in
  let s32 = run_t31(s31) in
  let s33 = run_t32(s32) in
  let s34 = run_t33(s33) in
  let s35 = run_t34(s34) in
  let s36 = run_t35(s35) in
  let s37 = run_t36(s36) in
  let s38 = run_t37(s37) in
  let s39 = run_t38(s38) in
  let s40 = run_t39(s39) in
  let s41 = run_t40(s40) in
  let s42 = run_t41(s41) in
  let s43 = run_t42(s42) in
  let s44 = run_t43(s43) in
  s44;

fn main(s0: ints) -> ints =
  let s1 = run_all(s0) in
  let s2 = ints_set(s1, 7900, 0) in
  let s3 = iterate(sum_pass_step, 44, s2) in
  let pc = ints_get(s3, 7900, 0) in
  let all_ok = (pc == 44) ? 1 : 0 in
  let s4 = ints_set(s3, 7936, 1095321140) in
  let s5 = ints_set(s4, 7937, all_ok) in
  let s6 = ints_set(s5, 7938, pc) in
  let s7 = ints_set(s6, 7939, 44) in
  let s8 = ints_set(s7, 7940, all_ok) in
  let s9 = ints_set(s8, 7941, all_ok) in
  let s10 = ints_set(s9, 7942, all_ok) in
  ints_set(s10, 7943, 1);
