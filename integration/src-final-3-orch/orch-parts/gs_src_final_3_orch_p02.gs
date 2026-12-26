fn glob_step(b:int, _k:int) -> int =
  rd64(b, 656972) != 0 ? b : (
    let pi = rd64(b, 656932) in
    let si = rd64(b, 656940) in
    let pl = rd64(b, 656900) in
    let sl = rd64(b, 656908) in
    (pi == pl && si == sl) ? (wr64(b, 656972, 1) != 999999999 ? b : b) :
    (pi < pl && buf_byte(b, 46080 + pi) == 42) ? (
      let ds = (pi + 1 < pl && buf_byte(b, 46080 + pi + 1) == 42) ? 1 : 0 in
      let np = ds == 1 ? ((pi + 2 < pl && buf_byte(b, 46080 + pi + 2) == 47) ? (pi + 3) : (pi + 2)) : (pi + 1) in
      let zb = ds == 1 ? (wr64(b, 656980, np) + wr64(b, 656988, si)) : 0 in
      (zb + wr64(b, 656948, np) + wr64(b, 656956, si) + wr64(b, 656964, ds) + wr64(b, 656932, np)) != 999999999 ? b : b
    ) :
    (pi < pl && si < sl && (buf_byte(b, 46080 + pi) == buf_byte(b, 54272 + si) || (buf_byte(b, 46080 + pi) == 63 && buf_byte(b, 54272 + si) != 47))) ? (
      (wr64(b, 656932, pi + 1) + wr64(b, 656940, si + 1)) != 999999999 ? b : b
    ) : (
      let sp = rd64(b, 656948) in
      let ss = rd64(b, 656956) in
      let ds = rd64(b, 656964) in
      (sp < 999999 && ss < sl && (ds == 1 || buf_byte(b, 54272 + ss) != 47)) ? (
        (wr64(b, 656956, ss + 1) + wr64(b, 656940, ss + 1) + wr64(b, 656932, sp)) != 999999999 ? b : b
      ) : (
        let dp = rd64(b, 656980) in
        let dsi = rd64(b, 656988) in
        (dp < 999999 && dsi < sl) ? (
          (wr64(b, 656988, dsi + 1) + wr64(b, 656948, dp) + wr64(b, 656956, dsi + 1) + wr64(b, 656964, 1) + wr64(b, 656940, dsi + 1) + wr64(b, 656932, dp)) != 999999999 ? b : b
        ) : (wr64(b, 656972, 2) != 999999999 ? b : b)
      )
    )
  );

effect(mmap, write)
fn cmd_prov_glob(b:int) -> int =
  let rl = copy_argv_z(b, 2, 33792, 512) in
  let sl = copy_argv_z(b, 3, 37888, 512) in
  let skip2 = (rl >= 2 && buf_byte(b, 33792) == 46 && buf_byte(b, 33792 + 1) == 47) ? 2 : 0 in
  let pl0 = rl - skip2 in
  let b1 = iterate(glob_norm_p_step, pl0, wr64(b, 656916, 33792 + skip2) != 999999999 ? b : b) in
  let b2 = iterate(glob_norm_s_step, sl, b1) in
  let b3 = iterate(glob_has_wc_step, pl0, wr64(b2, 656924, 0) != 999999999 ? b2 : b2) in
  let pl1 = (rd64(b3, 656924) == 0 && is_ts_or_js_ext(b3, 46080, pl0) == 0) ? (
    let p_trim = (pl0 > 0 && buf_byte(b3, 46080 + pl0 - 1) == 47) ? (pl0 - 1) : pl0 in
    let b4 = copy_bytes(b3, 18072, 46080 + p_trim, 5) in
    b4 != 999999999 ? (p_trim + 5) : pl0
  ) : pl0 in
  let z = wr64(b3, 656900, pl1) + wr64(b3, 656908, sl) + wr64(b3, 656932, 0) + wr64(b3, 656940, 0) + wr64(b3, 656948, 9999999) + wr64(b3, 656956, 0) + wr64(b3, 656964, 0) + wr64(b3, 656972, 0) + wr64(b3, 656980, 9999999) + wr64(b3, 656988, 0) in
  let b5 = iterate(glob_step, (pl1 + 1) * (sl + 1) + 32, b3) in
  let ok = rd64(b5, 656972) == 1 ? 1 : 0 in
  let s = wr64(b5, 160, 0) + (ok == 1 ? out_slice(b, 16525, 2) : out_slice(b, 16527, 2)) in
  s != 999999999 ? (out_flush(b5) != 999999999 ? 0 : 0) : 0;

// ===== ts-transpile =====
// State: 657000=len, 657008=i, 657016=pdepth, 657024=o
effect(mmap)
fn tr_ws_step(b:int, _k:int) -> int =
  let j = rd64(b, 657032) in
  let ln = rd64(b, 657000) in
  (j >= ln || is_ws(buf_byte(b, 33792 + j)) == 0) ? b : (wr64(b, 657032, j + 1) != 999999999 ? b : b);

effect(mmap)
fn tr_ret_step(b:int, _k:int) -> int =
  let j = rd64(b, 657032) in
  let ln = rd64(b, 657000) in
  let c = j < ln ? buf_byte(b, 33792 + j) : 0 in
  let nx = j + 1 < ln ? buf_byte(b, 33792 + j + 1) : 0 in
  (j >= ln || c == 123 || (c == 61 && nx == 62)) ? b : (wr64(b, 657032, j + 1) != 999999999 ? b : b);

effect(mmap)
fn tr_param_step(b:int, _k:int) -> int =
  let i = rd64(b, 657008) in
  let ln = rd64(b, 657000) in
  let c = i < ln ? buf_byte(b, 33792 + i) : 0 in
  (i >= ln || c == 44 || c == 41) ? b : (wr64(b, 657008, i + 1) != 999999999 ? b : b);

effect(mmap)
fn tr_emit(b:int, c:int) -> int =
  let o = rd64(b, 657024) in
  (buf_set_byte(b, 46080 + o, c) + wr64(b, 657024, o + 1)) != 999999999 ? b : b;

effect(mmap)
fn tr_step(b:int, _k:int) -> int =
  let i = rd64(b, 657008) in
  let ln = rd64(b, 657000) in
  i >= ln ? b : (
    let c = buf_byte(b, 33792 + i) in
    let pd = rd64(b, 657016) in
    c == 40 ? (wr64(b, 657016, pd + 1) != 999999999 ? (wr64(tr_emit(b, 40), 657008, i + 1) != 999999999 ? b : b) : b) :
    c == 41 ? (
      let b1 = tr_emit(wr64(b, 657016, pd > 0 ? (pd - 1) : 0) != 999999999 ? b : b, 41) in
      let b2 = iterate(tr_ws_step, ln, wr64(b1, 657032, i + 1) != 999999999 ? b1 : b1) in
      let j = rd64(b2, 657032) in
      (j < ln && buf_byte(b2, 33792 + j) == 58) ? (
        let b3 = iterate(tr_ret_step, ln, wr64(b2, 657032, j + 1) != 999999999 ? b2 : b2) in
        let j2 = rd64(b3, 657032) in
        let b4 = (rd64(b3, 657024) > 0 && j2 < ln && buf_byte(b3, 33792 + j2) == 123) ? tr_emit(b3, 32) : b3 in
        wr64(b4, 657008, j2) != 999999999 ? b4 : b4
      ) : (wr64(b2, 657008, i + 1) != 999999999 ? b2 : b2)
    ) :
    (pd > 0 && c == 58) ? iterate(tr_param_step, ln, wr64(b, 657008, i + 1) != 999999999 ? b : b) :
    (wr64(tr_emit(b, c), 657008, i + 1) != 999999999 ? b : b)
  );

effect(mmap, write)
fn cmd_ts_transpile(b:int) -> int =
  let ln = copy_argv_z(b, 2, 33792, 4090) in
  let z = wr64(b, 657000, ln) + wr64(b, 657008, 0) + wr64(b, 657016, 0) + wr64(b, 657024, 0) in
  let b1 = iterate(tr_step, ln + 1, b) in
  let s = wr64(b1, 160, 0) + out_slice(b1, 46080, rd64(b1, 657024)) + out_slice(b, 16513, 1) in
  s != 999999999 ? (out_flush(b1) != 999999999 ? 0 : 0) : 0;

// ===== ts-tokenize (exact token kind stream + count incl. eof) =====
// Reuses tp_* scanners where identical! Output kinds written to out_slice(b, 46080, o)
// State: 656008=len, 656016=i, 656072=pv, 656080=po, 656088=pl, 657100=cnt, 657108=o
effect(mmap)
fn tk_emit_kind(b:int, koff:int, klen:int) -> int =
  let cnt = rd64(b, 657100) in
  let o0 = rd64(b, 657108) in
  let o1 = cnt > 0 ? (buf_set_byte(b, 46080 + o0, 44) != 999999999 ? o0 + 1 : o0) : o0 in
  let b1 = copy_bytes(b, koff, 46080 + o1, klen) in
  (wr64(b1, 657108, o1 + klen) + wr64(b1, 657100, cnt + 1)) != 999999999 ? b1 : b1;

effect(mmap)
fn tk_step(b:int, _k:int) -> int =
  let i = rd64(b, 656016) in
  let ln = rd64(b, 656008) in
  i >= ln ? b : (
    let c = buf_byte(b, 33792 + i) in
    let nx = i + 1 < ln ? buf_byte(b, 33792 + i + 1) : 0 in
    is_ws(c) == 1 ? (wr64(b, 656016, i + 1) != 999999999 ? b : b) :
    (c == 47 && nx == 47) ? iterate(tp_line_cmt_step, ln, wr64(b, 656016, i + 2) != 999999999 ? b : b) :
    (c == 47 && nx == 42) ? (
      let b1 = iterate(tp_blk_cmt_step, ln, (wr64(b, 656016, i + 2) + wr64(b, 656104, 0)) != 999999999 ? b : b) in
      rd64(b1, 656104) == 0 ? (wr64(b1, 656016, ln) != 999999999 ? b1 : b1) : b1
    ) :
    (c == 47 && (rd64(b, 656072) == 0 || is_rp(b, rd64(b, 656080), rd64(b, 656088)) == 1)) ? (
      let b1 = iterate(tp_flags_step, ln, iterate(tp_regex_step, ln, (wr64(b, 656016, i + 1) + wr64(b, 656104, 0) + wr64(b, 656112, 0)) != 999999999 ? b : b)) in
      tk_emit_kind(tp_set_prev(b1, 33792 + i, 1), 16784, 5)
    ) :
    (c == 34 || c == 39 || c == 96) ? (
      let b1 = iterate(tp_str_step, ln, (wr64(b, 656016, i + 1) + wr64(b, 656104, 0) + wr64(b, 656120, c)) != 999999999 ? b : b) in
      tk_emit_kind(tp_set_prev(b1, 33792 + i, c == 96 ? 1 : (rd64(b1, 656016) - i)), 16789, 6)
    ) :
    (is_digit(c) == 1 || (c == 46 && is_digit(nx) == 1)) ? (
      let b1 = iterate(tp_num_step, ln, wr64(b, 656016, i + 1) != 999999999 ? b : b) in
      let i2 = rd64(b1, 656016) in
      let is_bi = (i2 < ln && buf_byte(b1, 33792 + i2) == 110) ? 1 : 0 in
      let i3 = is_bi == 1 ? (i2 + 1) : i2 in
      let b2 = tp_set_prev(wr64(b1, 656016, i3) != 999999999 ? b1 : b1, 33792 + i, i3 - i) in
      is_bi == 1 ? tk_emit_kind(b2, 16803, 6) : tk_emit_kind(b2, 16809, 6)
    ) :
    is_alpha(c) == 1 ? (
      let b1 = iterate(tp_id_step, ln, wr64(b, 656016, i + 1) != 999999999 ? b : b) in
      let wl = rd64(b1, 656016) - i in
      let b2 = tp_set_prev(b1, 33792 + i, wl) in
      is_ts_kw(b2, 33792 + i, wl) == 1 ? tk_emit_kind(b2, 16815, 2) : tk_emit_kind(b2, 16817, 2)
    ) : (
      let nx2 = i + 2 < ln ? buf_byte(b, 33792 + i + 2) : 0 in
      let op3 = ((c == 61 && nx == 61 && nx2 == 61) || (c == 33 && nx == 61 && nx2 == 61) || (c == 46 && nx == 46 && nx2 == 46)) ? 1 : 0 in
      let op2 = ((c == 61 && nx == 62) || (c == 61 && nx == 61) || (c == 33 && nx == 61) || (c == 60 && nx == 61) || (c == 62 && nx == 61) || (c == 38 && nx == 38) || (c == 124 && nx == 124) || (c == 63 && nx == 63)) ? 1 : 0 in
      let step = op3 == 1 ? 3 : (op2 == 1 ? 2 : 1) in
      tk_emit_kind(tp_set_prev(wr64(b, 656016, i + step) != 999999999 ? b : b, 33792 + i, step), 16782, 2)
    )
  );

effect(mmap, write)
fn cmd_ts_tokenize(b:int) -> int =
  let ln = copy_argv_z(b, 2, 33792, 4090) in
  let z = wr64(b, 656008, ln) + wr64(b, 656016, 0) + wr64(b, 656072, 0) + wr64(b, 657100, 0) + wr64(b, 657108, 0) in
  let b1 = iterate(tk_step, ln + 1, b) in
  let b2 = tk_emit_kind(b1, 16819, 3) in
  let s = wr64(b2, 160, 0) + out_u64_rec(b2, rd64(b2, 657100)) + out_slice(b, 16514, 1) + out_slice(b2, 46080, rd64(b2, 657108)) + out_slice(b, 16513, 1) in
  s != 999999999 ? (out_flush(b2) != 999999999 ? 0 : 0) : 0;

// ===== Main dispatch =====
effect(mmap, write)
fn emit_static(b:int, off:int, ln:int) -> int =
  let s = wr64(b, 160, 0) + out_slice(b, off, ln) in
  s != 999999999 ? (out_flush(b) != 999999999 ? 0 : 0) : 0;

effect(mmap, write, openat, read, close)
fn dispatch(b:int, ac:int) -> int =
  let cl = copy_argv_z(b, 1, 32768, 1020) in
  ((cl == 10 && mem_eq(b, 32768, 16424, 10) == 1) && ac == 2) ? emit_static(b, 16434, 50) :
  ((cl == 8 && mem_eq(b, 32768, 16484, 8) == 1) && ac == 3) ? cmd_verify(b) :
  ((cl == 10 && mem_eq(b, 32768, 16529, 10) == 1) && ac == 2) ? emit_static(b, 16539, 23) :
  ((cl == 14 && mem_eq(b, 32768, 16562, 14) == 1) && ac == 3) ? cmd_ts_err_check(b) :
  ((cl == 11 && mem_eq(b, 32768, 16576, 11) == 1) && ac == 3) ? cmd_ts_tokenize(b) :
  ((cl == 14 && mem_eq(b, 32768, 16587, 14) == 1) && ac == 3) ? cmd_ts_parse(b) :
  ((cl == 12 && mem_eq(b, 32768, 16601, 12) == 1) && ac == 3) ? cmd_ts_transpile(b) :
  ((cl == 17 && mem_eq(b, 32768, 16613, 17) == 1) && ac == 4) ? cmd_ts_lower(b) :
  ((cl == 15 && mem_eq(b, 32768, 16822, 15) == 1) && ac == 2) ? emit_static(b, 16837, 126) :
  ((cl == 16 && mem_eq(b, 32768, 16963, 16) == 1) && (ac == 3 || ac == 4)) ? cmd_strip_jsonc(b, ac) :
  ((cl == 10 && mem_eq(b, 32768, 17006, 10) == 1) && ac == 3) ? cmd_prov_slash(b) :
  ((cl == 13 && mem_eq(b, 32768, 17016, 13) == 1) && ac == 5) ? cmd_prov_edge(b) :
  ((cl == 11 && mem_eq(b, 32768, 17029, 11) == 1) && ac == 4) ? cmd_prov_ext(b) :
  ((cl == 15 && mem_eq(b, 32768, 17040, 15) == 1) && ac == 4) ? cmd_prov_glob(b) :
  ((cl == 20 && mem_eq(b, 32768, 17055, 20) == 1) && ac == 3) ? cmd_prov_excl(b) :
  ((cl == 21 && mem_eq(b, 32768, 17075, 21) == 1) && ac == 3) ? cmd_prov_analyze(b) :
  ((cl == 18 && mem_eq(b, 32768, 17141, 18) == 1) && ac == 2) ? emit_static(b, 17159, 110) :
  ((cl == 16 && mem_eq(b, 32768, 17269, 16) == 1) && ac == 3) ? cmd_boot_kind(b) :
  ((cl == 20 && mem_eq(b, 32768, 17285, 20) == 1) && ac == 3) ? cmd_boot_variant(b) :
  ((cl == 15 && mem_eq(b, 32768, 17305, 15) == 1) && ac == 5) ? cmd_boot_emit(b) :
  ((cl == 19 && mem_eq(b, 32768, 17320, 19) == 1) && ac == 2) ? emit_static(b, 17339, 146) :
  err_exit(b, 16404, 20, 2);

effect(mmap, write, openat, read, close)
fn main(x:int) -> int =
  let b = init_pool(sys_mmap_rw(1048576)) in
  let ac = cli_argc() in
  ac < 2 ? err_exit(b, 16384, 20, 2) : dispatch(b, ac);
