// Minimal regression test & compiler reproducer for Phase 2.1d/2.1e:
// gs_launcher_p2.elf ternary/let double-evaluation guard (sch_advance_pos case).
//
// Background (Phase 2.1d, commit d29085eb):
//   In std/schema.gs `sch_lines_step`, writing:
//     let s1 = sch_parse_line(se, pos, eol) in
//     (ints_get(s1, 607, 0) != 0) ? s1 :
//     ints_set(s1, 616, sch_skip_eol_pos(s1, eol, end))
//   triggered a double-evaluation of `sch_parse_line` under gs_launcher_p2.elf,
//   causing 16 spurious err=10 (duplicate key) failures on valid configs.
//   Extracting `sch_advance_pos(s, eol, end)` fixed all 48/48 checks.
//
// ABI: --regions 1 --scalars 0 --bool-mask 0 --geo 16,0,0,0,0,0,0,0 --region-result
// Input: 16 i32 words (all zeros).
// Output:
//   s[0] = call_count from extracted helper (MUST be 1)
//   s[1] = pass flag for extracted helper (1 if s[0] == 1, else 0)
//   s[2] = call_count from inline let+ternary pattern (diagnostic: 1=fixed, >1=bug)
//   s[3] = 1 if inline pattern matches extracted helper (compiler fixed), else 0
//   s[4] = err flag from extracted helper (0 = ok)
//   s[5] = updated pos slot from extracted helper (expected 10)
//   s[6] = updated pos slot from inline pattern (expected 10)
//   s[7] = PASS_ALL guard for std/schema workaround (1 if s[0]==1 && s[4]==0 && s[5]==10)

fn sch_repro_parse_line(s: ints) -> ints =
  let c = ints_get(s, 0, 0) in
  let seen = ints_get(s, 1, 0) in
  (seen != 0) ? ints_set(ints_set(s, 0, c + 1), 2, 10) :
  ints_set(ints_set(s, 0, c + 1), 1, 1);

fn sch_repro_advance_pos(s: ints) -> ints =
  (ints_get(s, 2, 0) != 0) ? s :
  ints_set(s, 3, 10);

fn sch_repro_good_step(s: ints) -> ints =
  sch_repro_advance_pos(sch_repro_parse_line(s));

fn sch_repro_inline_step(s: ints) -> ints =
  let s1 = sch_repro_parse_line(s) in
  (ints_get(s1, 2, 0) != 0) ? s1 :
  ints_set(s1, 3, 10);

fn main(r0: ints) -> ints =
  let g = sch_repro_good_step(ints_set(ints_set(ints_set(ints_set(r0, 0, 0), 1, 0), 2, 0), 3, 0)) in
  let g_cnt = ints_get(g, 0, 0) in
  let g_err = ints_get(g, 2, 0) in
  let g_pos = ints_get(g, 3, 0) in
  let b = sch_repro_inline_step(ints_set(ints_set(ints_set(ints_set(g, 0, 0), 1, 0), 2, 0), 3, 0)) in
  let b_cnt = ints_get(b, 0, 0) in
  let b_pos = ints_get(b, 3, 0) in
  let g_ok = (g_cnt == 1) ? 1 : 0 in
  let b_eq = (b_cnt == g_cnt) ? 1 : 0 in
  let guard_ok = ((g_cnt == 1) && (g_err == 0) && (g_pos == 10)) ? 1 : 0 in
  ints_set(
    ints_set(
      ints_set(
        ints_set(
          ints_set(
            ints_set(
              ints_set(
                ints_set(b, 0, g_cnt),
                1, g_ok),
              2, b_cnt),
            3, b_eq),
          4, g_err),
        5, g_pos),
      6, b_pos),
    7, guard_ok);
