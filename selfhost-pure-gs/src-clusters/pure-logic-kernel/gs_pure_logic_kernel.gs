// Pure-GS Zero-Libc Core: gs_pure_logic_kernel
// Covers 4 pure-logic root src/*.mjs modules:
//   - src/native-path.mjs          (ops 0..3)
//   - src/native-material.mjs      (ops 10..14)
//   - src/native-ordered-page.mjs  (ops 20..21)
//   - src/native-semantics.mjs     (ops 30..32)
//   - selftest                     (op 99 -> returns 1 iff all checks pass)
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --regions 0 --scalars 16 --scalar-result
// ABI: 16 i64 LE scalars on stdin (s0=op, s1..s15=args) -> 1 i64 LE scalar on stdout.

fn pl_path_arity(kind:int) -> int =
  (kind == 0) ? 2 : (kind == 1) ? 2 : (kind == 2) ? 6 : (kind == 3) ? 0 : (0 - 1);

fn pl_path_step(state:int, kind:int) -> int =
  (state < 0) ? state :
  (kind < 0 || kind > 3) ? (0 - 10) :
  (kind == 0) ? ((state != 0) ? (0 - 11) : 2) :
  (kind == 3) ? ((state != 3) ? (0 - 12) : 0) :
  ((state < 2) ? (0 - 13) : 3);

fn pl_path_div(idx:int) -> int =
  (idx == 0) ? 1 : (idx == 1) ? 4 : (idx == 2) ? 16 : (idx == 3) ? 64 :
  (idx == 4) ? 256 : (idx == 5) ? 1024 : (idx == 6) ? 4096 : 16384;

fn pl_path_kind_at(packed:int, idx:int) -> int =
  (packed / pl_path_div(idx)) - (((packed / pl_path_div(idx)) / 4) * 4);

fn pl_path_s1(n:int, packed:int, i:int, st:int) -> int =
  (i >= n) ? st : pl_path_step(st, pl_path_kind_at(packed, i));

fn pl_path_o1(n:int, packed:int, i:int, st:int, off:int) -> int =
  (i >= n || st < 0) ? off : (off + pl_path_arity(pl_path_kind_at(packed, i)));

fn pl_path_val_packed(n:int, packed:int) -> int =
  (n <= 0 || n > 8 || packed < 0) ? (0 - 15) :
  pl_path_val_fin(
    pl_path_s1(n, packed, 7, pl_path_s1(n, packed, 6, pl_path_s1(n, packed, 5, pl_path_s1(n, packed, 4, pl_path_s1(n, packed, 3, pl_path_s1(n, packed, 2, pl_path_s1(n, packed, 1, pl_path_s1(n, packed, 0, 0)))))))),
    pl_path_o1(n, packed, 0, 0, 0) +
    pl_path_o1(n, packed, 1, 0, 0) +
    pl_path_o1(n, packed, 2, 0, 0) +
    pl_path_o1(n, packed, 3, 0, 0) +
    pl_path_o1(n, packed, 4, 0, 0) +
    pl_path_o1(n, packed, 5, 0, 0) +
    pl_path_o1(n, packed, 6, 0, 0) +
    pl_path_o1(n, packed, 7, 0, 0));

fn pl_path_val_fin(st:int, off:int) -> int =
  (st < 0) ? st : (st != 0) ? (0 - 14) : off;

fn pl_path_coord_axis(idx:int) -> int =
  (idx < 0) ? (0 - 1) : (idx - ((idx / 2) * 2));

fn pl_mat_rgb_valid(c:int) -> int =
  (c >= 0 && c <= 16777215) ? 1 : 0;

fn pl_mat_pack_abgr(r:int, g:int, b:int) -> int =
  (r < 0 || r > 255 || g < 0 || g > 255 || b < 0 || b > 255) ? (0 - 1) :
  (4278190080 + r + (g * 256) + (b * 65536));

fn pl_mat_phase_q(num:int, d:int, q:int) -> int =
  ((q * d) > num) ? (q - 1) : (((q + 1) * d) <= num) ? (q + 1) : q;

fn pl_mat_numeric_phase(n:int, d:int) -> int =
  (d <= 0 || n <= 0) ? 0 :
  (n >= d) ? 255 :
  pl_mat_phase_q((n * 255) + (d / 2), d, ((n * 255) + (d / 2)) / d);

fn pl_mat_lerp_ch(c0:int, c1:int, t:int, steps:int) -> int =
  (steps <= 0 || t < 0 || t > steps || c0 < 0 || c0 > 255 || c1 < 0 || c1 > 255) ? (0 - 1) :
  (c0 + (((c1 - c0) * t) / steps));

fn pl_mat_has_material(has_grad:int, has_opac:int) -> int =
  (has_grad != 0 || has_opac != 0) ? 1 : 0;

fn pl_ord_precond(n:int, start:int, stride:int, len:int, upper:int) -> int =
  (n < 0 || n > 128) ? 0 :
  (start < 0 || start > 1) ? 0 :
  (stride != 1 && stride != 2) ? 0 :
  (len < 0 || len > 128) ? 0 :
  (upper != 0 && upper != 1) ? 0 :
  (n > 0 && (start + (stride * (n - 1))) >= len) ? 0 : 1;

fn pl_ord_match(val:int, needle:int, upper:int) -> int =
  (upper == 0) ? ((val < needle) ? 1 : 0) : ((val <= needle) ? 1 : 0);

fn pl_ord_bound_4(needle:int, n:int, upper:int, v0:int, v1:int, v2:int, v3:int) -> int =
  (n < 0 || n > 4 || (upper != 0 && upper != 1)) ? (0 - 1) :
  (((n > 0) ? pl_ord_match(v0, needle, upper) : 0) +
   ((n > 1) ? pl_ord_match(v1, needle, upper) : 0) +
   ((n > 2) ? pl_ord_match(v2, needle, upper) : 0) +
   ((n > 3) ? pl_ord_match(v3, needle, upper) : 0));

fn pl_sem_reduction_seed(form:int) -> int =
  (form == 0) ? 0 : (form == 1) ? 1 : (form == 2) ? 10 : (form == 3) ? 11 :
  (form == 4) ? 1 : (form == 5) ? 0 : (0 - 1);

fn pl_sem_fold_absorbs(form:int, val:int) -> int =
  (form == 1 && val == 0) ? 1 :
  (form == 4 && val == 0) ? 1 :
  (form == 5 && val == 1) ? 1 : 0;

fn pl_sem_seq_match(obs_id:int, exp_id:int, obs_gen:int, exp_gen:int) -> int =
  (obs_id == exp_id && obs_gen == exp_gen && obs_gen >= 0) ? 1 : 0;

fn pl_selftest() -> int =
  (pl_path_arity(0) == 2 && pl_path_arity(1) == 2 && pl_path_arity(2) == 6 && pl_path_arity(3) == 0 && pl_path_arity(9) == (0 - 1) &&
   pl_path_val_packed(3, 52) == 4 &&
   pl_path_val_packed(4, 228) == 10 &&
   pl_path_val_packed(2, 12) == (0 - 12) &&
   pl_path_val_packed(2, 4) == (0 - 14) &&
   pl_path_val_packed(0, 0) == (0 - 15) &&
   pl_path_coord_axis(0) == 0 && pl_path_coord_axis(1) == 1 && pl_path_coord_axis(5) == 1 &&
   pl_mat_rgb_valid(0) == 1 && pl_mat_rgb_valid(16777215) == 1 && pl_mat_rgb_valid(16777216) == 0 &&
   pl_mat_pack_abgr(18, 52, 86) == 4283839506 && pl_mat_pack_abgr(256, 0, 0) == (0 - 1) &&
   pl_mat_numeric_phase(0, 100) == 0 && pl_mat_numeric_phase(50, 100) == 128 && pl_mat_numeric_phase(100, 100) == 255 &&
   pl_mat_lerp_ch(0, 200, 1, 4) == 50 && pl_mat_has_material(0, 1) == 1 && pl_mat_has_material(0, 0) == 0 &&
   pl_ord_precond(8, 0, 1, 8, 0) == 1 && pl_ord_precond(8, 1, 2, 16, 1) == 1 && pl_ord_precond(8, 1, 2, 15, 0) == 0 &&
   pl_ord_bound_4(5, 4, 0, 1, 5, 5, 9) == 1 &&
   pl_ord_bound_4(5, 4, 1, 1, 5, 5, 9) == 3 &&
   pl_sem_reduction_seed(0) == 0 && pl_sem_reduction_seed(1) == 1 &&
   pl_sem_fold_absorbs(1, 0) == 1 && pl_sem_fold_absorbs(1, 2) == 0 &&
   pl_sem_seq_match(7, 7, 3, 3) == 1 && pl_sem_seq_match(7, 8, 3, 3) == 0) ? 1 : 0;

fn pl_dispatch_lo(op:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int) -> int =
  (op == 0) ? pl_path_arity(s1) :
  (op == 1) ? pl_path_step(s1, s2) :
  (op == 2) ? pl_path_val_packed(s1, s2) :
  (op == 3) ? pl_path_coord_axis(s1) :
  (op == 10) ? pl_mat_rgb_valid(s1) :
  (op == 11) ? pl_mat_pack_abgr(s1, s2, s3) :
  (op == 12) ? pl_mat_numeric_phase(s1, s2) :
  (op == 13) ? pl_mat_lerp_ch(s1, s2, s3, s4) :
  (op == 14) ? pl_mat_has_material(s1, s2) : (0 - 1);

fn pl_dispatch_hi(op:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int) -> int =
  (op == 20) ? pl_ord_precond(s1, s2, s3, s4, s5) :
  (op == 21) ? pl_ord_bound_4(s1, s2, s3, s4, s5, s6, s7) :
  (op == 30) ? pl_sem_reduction_seed(s1) :
  (op == 31) ? pl_sem_fold_absorbs(s1, s2) :
  (op == 32) ? pl_sem_seq_match(s1, s2, s3, s4) :
  (op == 99) ? pl_selftest() : (0 - 1);

fn main(s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int, s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int) -> int =
  (s0 <= 15) ? pl_dispatch_lo(s0, s1, s2, s3, s4, s5, s6) :
  pl_dispatch_hi(s0, s1, s2, s3, s4, s5, s6, s7);
