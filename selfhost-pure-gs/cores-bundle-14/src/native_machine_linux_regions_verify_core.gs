fn max_u32() -> int = 4294967295;
fn safe64_max() -> int = 9007199254740991;
fn safe64_min() -> int = 0 - 9007199254740991;

fn check_rel_valid(p: int, delta: int, entry: int, img_len: int) -> int =
  (p + delta >= entry) ? ((p + delta < img_len) ? 1 : 0) : 0;

fn check_relative_target(sub: int, p: int, delta: int, entry: int, img_len: int) -> int =
  (sub == 0) ? ((check_rel_valid(p, delta, entry, img_len) == 1) ? (p + delta) : (0 - 1)) :
  (sub == 1) ? check_rel_valid(p, delta, entry, img_len) : (0 - 1);

fn check_mmap_alt1(arg0: int, arg2: int, arg3: int, arg4: int, arg5: int) -> int =
  (arg0 == 0) ? ((arg2 == 3) ? ((arg3 == 34) ? ((arg4 == (0 - 1)) ? ((arg5 == 0) ? 1 : 0) : 0) : 0) : 0) : 0;

fn check_mmap_alt2(arg1: int, arg2: int, arg3: int, arg4: int, arg5: int, dyn: int, map_b: int, map_o: int) -> int =
  (arg2 == 1) ? ((arg3 == 18) ? ((arg4 == 3) ? ((dyn != 0) ? 1 : ((arg1 == map_b) ? ((arg5 == map_o) ? 1 : 0) : 0)) : 0) : 0) : 0;

fn check_effect_rule(num: int, a0: int, a1: int, a2: int, a3: int, a4: int, a5: int, dyn: int, map_b: int, map_o: int) -> int =
  (num == 0) ? ((a0 == 0) ? 1 : 0) :
  (num == 1) ? ((a0 == 1) ? 1 : 0) :
  (num == 5) ? ((a0 == 3) ? 1 : 0) :
  (num == 9) ? ((check_mmap_alt1(a0, a2, a3, a4, a5) == 1) ? 1 : check_mmap_alt2(a1, a2, a3, a4, a5, dyn, map_b, map_o)) :
  (num == 60) ? 1 : 0;

fn max_records_for_width(w: int) -> int =
  (w == 8) ? 536870911 :
  (w == 4) ? 1073741823 :
  (w == 2) ? 2147483647 :
  (w == 1) ? 4294967295 : 0;

fn dyn_boot_err(rec: int, boot_off: int, w: int, owned: int, fmode: int, fsize: int, prem: int) -> int =
  (rec <= 0) ? 1 :
  (rec > max_records_for_width(w)) ? 2 :
  ((boot_off + rec * w < boot_off) ? 3 :
  ((rec * w + prem + owned > max_u32()) ? 4 :
  ((fmode != 32768) ? 5 :
  ((fsize < boot_off + rec * w) ? 6 : 0))));

fn check_dynamic_boot_geom(sub: int, rec: int, boot_off: int, w: int, owned: int, fmode: int, fsize: int, prem: int) -> int =
  (sub == 0) ? ((dyn_boot_err(rec, boot_off, w, owned, fmode, fsize, prem) == 0) ? 1 : 0) :
  (sub == 1) ? dyn_boot_err(rec, boot_off, w, owned, fmode, fsize, prem) :
  (sub == 2) ? ((dyn_boot_err(rec, boot_off, w, owned, fmode, fsize, prem) == 0) ? (rec * w + prem + owned) : (0 - 1)) :
  (sub == 3) ? ((dyn_boot_err(rec, boot_off, w, owned, fmode, fsize, prem) == 0) ? (boot_off + rec * w) : (0 - 1)) : (0 - 1);

fn static_map_err(mend: int, fmode: int, fsize: int, mmap_ret: int, owned: int, base: int) -> int =
  (fmode != 32768) ? 1 :
  (fsize < mend) ? 2 :
  (mmap_ret < 0) ? 3 :
  (mmap_ret != base + owned) ? 4 : 0;

fn check_static_mapped_geom(sub: int, mend: int, fmode: int, fsize: int, mmap_ret: int, owned: int, base: int) -> int =
  (sub == 0) ? ((static_map_err(mend, fmode, fsize, mmap_ret, owned, base) == 0) ? 1 : 0) :
  (sub == 1) ? static_map_err(mend, fmode, fsize, mmap_ret, owned, base) : (0 - 1);

fn reg_bounds_new(cnt: int, w: int, cum: int, rext: int, is_ml: int, mrec: int, rcap: int) -> int =
  (is_ml != 0) ? ((cnt == mrec) ? cum : (0 - 1)) :
  ((rext >= 0) ? ((cnt != rext) ? (0 - 1) :
    ((cnt < 0) ? (0 - 1) : ((cnt > max_u32()) ? (0 - 1) :
      ((cum + cnt * w < cum) ? (0 - 1) : ((cum + cnt * w > max_u32()) ? (0 - 1) :
        ((rcap >= 0) ? ((cum + cnt * w > rcap) ? (0 - 1) : (cum + cnt * w)) : (cum + cnt * w))))))) :
  ((cnt < 0) ? (0 - 1) : ((cnt > max_u32()) ? (0 - 1) :
    ((cum + cnt * w < cum) ? (0 - 1) : ((cum + cnt * w > max_u32()) ? (0 - 1) :
      ((rcap >= 0) ? ((cum + cnt * w > rcap) ? (0 - 1) : (cum + cnt * w)) : (cum + cnt * w)))))));

fn check_region_bounds(sub: int, cnt: int, w: int, cum: int, rext: int, is_ml: int, mrec: int, rcap: int) -> int =
  (sub == 0) ? reg_bounds_new(cnt, w, cum, rext, is_ml, mrec, rcap) :
  (sub == 1) ? ((reg_bounds_new(cnt, w, cum, rext, is_ml, mrec, rcap) >= 0) ? 1 : 0) : (0 - 1);

fn check_scalar_admit(sub: int, val: int) -> int =
  (sub == 0) ? ((val == 0) ? 1 : ((val == 1) ? 1 : 0)) :
  (sub == 1) ? ((val >= safe64_min()) ? ((val <= safe64_max()) ? 1 : 0) : 0) :
  (sub == 2) ? ((val >= 0) ? ((val <= 65535) ? 1 : 0) : 0) :
  (sub == 3) ? ((val >= 0) ? ((val <= 255) ? 1 : 0) : 0) : (0 - 1);

fn span_new(start: int, length: int, cnt: int, used: int, exp_cnt: int) -> int =
  (start < 0) ? (0 - 1) :
  (start > cnt) ? (0 - 1) :
  (length < 0) ? (0 - 1) :
  (length > cnt - start) ? (0 - 1) :
  ((exp_cnt >= 0) ? ((used + length == exp_cnt) ? (used + length) : (0 - 1)) : (used + length));

fn check_span_bounds(sub: int, start: int, length: int, cnt: int, used: int, exp_cnt: int) -> int =
  (sub == 0) ? span_new(start, length, cnt, used, exp_cnt) :
  (sub == 1) ? ((span_new(start, length, cnt, used, exp_cnt) >= 0) ? 1 : 0) : (0 - 1);

fn slice_span_err(buf_b: int, min_b: int, st: int, succ: int, start_w: int, len_w: int, limit: int) -> int =
  (buf_b < min_b) ? 1 :
  (st != succ) ? 2 :
  (start_w < 0) ? 3 :
  (start_w > limit) ? 3 :
  (len_w < 0) ? 4 :
  (len_w > limit - start_w) ? 4 : 0;

fn check_output_slice_or_span(sub: int, buf_b: int, min_b: int, st: int, succ: int, start_w: int, len_w: int, is_slice: int, buf_w: int) -> int =
  (sub == 0) ? ((slice_span_err(buf_b, min_b, st, succ, start_w, len_w, (is_slice != 0) ? buf_w : buf_b) == 0) ? 1 : 0) :
  (sub == 1) ? slice_span_err(buf_b, min_b, st, succ, start_w, len_w, (is_slice != 0) ? buf_w : buf_b) : (0 - 1);

fn exit_code_of(outcome: int, isolated: int) -> int =
  (outcome == 0) ? 0 :
  (outcome == 1) ? 2 :
  (outcome == 2) ? 3 :
  (outcome == 3) ? 4 :
  (outcome == 4) ? ((isolated != 0) ? 5 : (0 - 1)) : (0 - 1);

fn backend_check(bcode: int, extra: int, iso_req: int, has_iso: int) -> int =
  (bcode == 0) ? 1 :
  (bcode == 1) ? ((extra != 0) ? (0 - 1) : ((iso_req != 0) ? ((has_iso != 0) ? 1 : (0 - 2)) : 1)) : 0;

fn check_exit_and_backend(sub: int, x: int, y: int, z: int, w: int) -> int =
  (sub == 0) ? exit_code_of(x, y) :
  (sub == 1) ? backend_check(x, y, z, w) :
  (sub == 2) ? ((x != 0) ? (y + 16) : z) : (0 - 1);

fn main(
  a0: int, a1: int, a2: int, a3: int,
  a4: int, a5: int, a6: int, a7: int,
  a8: int, a9: int, a10: int, a11: int,
  a12: int, a13: int, a14: int, a15: int
) -> int =
  (a0 == 0) ? check_relative_target(a1, a2, a3, a4, a5) :
  (a0 == 1) ? check_effect_rule(a2, a3, a4, a5, a6, a7, a8, a9, a10, a11) :
  (a0 == 2) ? check_dynamic_boot_geom(a1, a2, a3, a4, a5, a6, a7, a8) :
  (a0 == 3) ? check_static_mapped_geom(a1, a2, a3, a4, a5, a6, a7) :
  (a0 == 4) ? check_region_bounds(a1, a2, a3, a4, a5, a6, a7, a8) :
  (a0 == 5) ? check_scalar_admit(a1, a2) :
  (a0 == 6) ? check_span_bounds(a1, a2, a3, a4, a5, a6) :
  (a0 == 7) ? check_output_slice_or_span(a1, a2, a3, a4, a5, a6, a7, a8, a9) :
  (a0 == 8) ? check_exit_and_backend(a1, a2, a3, a4, a5) : (0 - 1);
