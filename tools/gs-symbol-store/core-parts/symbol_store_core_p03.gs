fn idx_parse_args_step(b:int, _k:int) -> int =
  let i = rd64(b, 2024) in
  let ac = cli_argc() in
  (i >= ac || rd64(b, 480) != 0) ? b :
  (argv_eq(b, i, 18339) != 0 && i + 1 < ac ?
    (let b1 = copy_argv(b, i + 1, 2560) in
     (wr64(b1, 2000, 2560) + wr64(b1, 2024, i + 2)) != 999999999 ? b1 : b1) :
    (wr64(b, 480, 2) != 999999999 ? b : b));

effect(mmap, openat, fstat, read, write, close, getdents64, lstat, fsync)
fn cmd_index(b:int, argi:int) -> int =
  let ac = cli_argc() in
  (ac - argi < 1) ? (emit_usage(b) != 999999999 ? 2 : 2) :
  (let b1 = copy_argv(b, argi, 2304) in
   let z0 = wr64(b1, 2000, 0) + wr64(b1, 2024, argi + 1) + wr64(b1, 480, 0) in
   let b2 = iterate(idx_parse_args_step, 32, b1) in
   rd64(b2, 480) != 0 ? (e_str(b2, 16573) != 999999999 ? 2 : 2) :
   ((is_dir(b2, 2304) == 0 && is_reg_file(b2, 2304) == 0) ?
     (e_str(b2, 16612) != 999999999 ? 1 : 1) :
     (let b3 = build_dir_graph(b2, 2304) in
      let b4 = o_str(o_reset(b3), 16861) in
      let nf = rd64(b4, 8) in
      let b5 = nf > 0 ? iterate(idx_file_step, nf, b4) : b4 in
      let out_off = rd64(b5, 2000) in
      out_off == 0 ? (o_flush(b5, 1) != 999999999 ? 0 : 0) :
      (let fd = sys_openat(0 - 100, b5 + out_off, 655937, 420) in
       fd < 0 ? (e_str(b5, 16653) != 999999999 ? 1 : 1) :
       (let b6 = o_flush(b5, fd) in
        let sf = sys_fsync(fd) in
        let cl = sys_close(fd) in
        let b7 = (sf >= (0 - 1000000) && cl >= (0 - 1000000)) ? b6 : b6 in
        let b8 = o_str(b7, 16930) in
        let b9 = o_str(b8, out_off) in
        let b10 = o_u64(o_str(b9, 16956), rd64(b9, 16)) in
        let b11 = o_u64(o_str(b10, 16963), rd64(b10, 8)) in
        let b12 = o_ch(o_u64(o_str(b11, 16971), rd64(b11, 24)), 10) in
        o_flush(b12, 1) != 999999999 ? 0 : 0)))));

// ---- cmd_query ----
effect(mmap)
fn q_list_step(b:int, i:int) -> int =
  let so = sym_off(i) in
  let b1 = o_ch(o_str(b, so), 9) in
  let b2 = o_ch(o_u64(b1, rd64(b1, so + 96)), 9) in
  let b3 = o_ch(o_u64(b2, rd64(b2, so + 104)), 9) in
  o_ch(o_str(b3, so + 144), 10);

effect(mmap)
fn q_dbytes_step(b:int, k:int) -> int =
  let cso = sym_off(rd64(b, 40960 + k * 8)) in
  let sz = (rd64(b, cso + 128) - rd64(b, cso + 112)) + 1 in
  wr64(b, 1904, rd64(b, 1904) + sz);

effect(mmap)
fn q_deps_sig_step(b:int, k:int) -> int =
  let cso = sym_off(rd64(b, 40960 + k * 8)) in
  let st = rd64(b, cso + 112) in
  let se = rd64(b, cso + 128) in
  o_ch(o_bytes(b, 2097152 + st, se - st), 10);

effect(mmap)
fn q_parse_args_step(b:int, _k:int) -> int =
  let i = rd64(b, 2024) in
  let ac = cli_argc() in
  (i >= ac || rd64(b, 480) != 0) ? b :
  (argv_eq(b, i, 18345) != 0 ? (wr64(b, 1912, 1) + wr64(b, 2024, i + 1) != 999999999 ? b : b) :
  (argv_eq(b, i, 18351) != 0 ? (wr64(b, 1912, 2) + wr64(b, 2024, i + 1) != 999999999 ? b : b) :
  (argv_eq(b, i, 18359) != 0 ? (wr64(b, 1912, 3) + wr64(b, 2024, i + 1) != 999999999 ? b : b) :
  (argv_eq(b, i, 18371) != 0 ? (wr64(b, 1912, 4) + wr64(b, 2024, i + 1) != 999999999 ? b : b) :
  (argv_eq(b, i, 18378) != 0 ? (wr64(b, 1912, 5) + wr64(b, 2024, i + 1) != 999999999 ? b : b) :
  (wr64(b, 480, 2) != 999999999 ? b : b))))));

effect(mmap, openat, fstat, read, write, close)
fn cmd_query(b:int, argi:int) -> int =
  let ac = cli_argc() in
  (ac - argi < 2) ? (emit_usage(b) != 999999999 ? 2 : 2) :
  (let b1 = copy_argv(copy_argv(b, argi, 2304), argi + 1, 2560) in
   let z0 = wr64(b1, 1912, 0) + wr64(b1, 2024, argi + 2) + wr64(b1, 480, 0) in
   let b2 = iterate(q_parse_args_step, 32, b1) in
   rd64(b2, 480) != 0 ? (e_str(b2, 16573) != 999999999 ? 2 : 2) :
   (let fn_len = read_file(b2, 2304, 2097152, 1048576) in
    fn_len < 0 ? (e_str(b2, 16696) != 999999999 ? 1 : 1) :
    (let b3 = sha256_hex_at(b2, 2097152, fn_len, 5632) in
     let b4 = parse_file_syms(b3, fn_len, 0, 0) in
     seq_at(b4, 2560, 18387, 16) != 0 ?
       (let ns = rd64(b4, 16) in
        let b5 = ns > 0 ? iterate(q_list_step, ns, o_reset(b4)) : o_reset(b4) in
        o_flush(b5, 1) != 999999999 ? 0 : 0) :
     (valid_sym_name(b4, 2560) == 0 ? (e_str(b4, 16735) != 999999999 ? 2 : 2) :
      (let ok = find_sym_unique(b4, 2560) in
       ok == 0 ?
         (rd64(b4, 1888) == 0 ? (e_str(b4, 16779) != 999999999 ? 1 : 1) :
                                (e_str(b4, 16820) != 999999999 ? 2 : 2)) :
       (let idx = rd64(b4, 1880) in
        let so = sym_off(idx) in
        let fbytes = fn_len in
        let st_off = rd64(b4, so + 112) in
        let en_off = rd64(b4, so + 120) in
        let se_off = rd64(b4, so + 128) in
        let sbytes = en_off - st_off in
        let koff = rd64(b4, 2016) in
        let kbytes = koff != 0 ? file_size_if_exists(b4, koff) : 0 in
        let ns = rd64(b4, 16) in
        let dcnt = collect_direct_calls(b4, idx, 0, ns) in
        let b5 = (wr64(b4, 1904, 0) != 999999999 && dcnt > 0) ? iterate(q_dbytes_step, dcnt, b4) : b4 in
        let dbytes = rd64(b5, 1904) in
        let qbytes = sbytes + dbytes in
        let saved = fbytes > qbytes ? (fbytes - qbytes) : 0 in
        let tenths = fbytes > 0 ? ((saved * 1000) / fbytes) : 0 in
        let mode = rd64(b5, 1912) in
        let b6 = o_reset(b5) in
        let b7 =
          mode == 1 ? o_bytes(b6, 2097152 + st_off, sbytes) :
          (mode == 5 ?
            (let t = o_ch(o_str(b6, so + 144), 9) in
             let t = o_ch(o_str(t, 5632), 9) in
             let t = o_ch(o_str(t, so), 9) in
             let t = o_ch(o_u64(t, rd64(t, so + 96)), 45) in
             o_ch(o_u64(t, rd64(t, so + 104)), 10)) :
          (mode == 2 ?
            (let t = o_str(o_str(b6, 16979), 2304) in
             let t = o_str(o_str(t, 16999), so) in
             let t = o_u64(o_str(t, 17008), rd64(t, so + 96)) in
             let t = o_u64(o_ch(t, 45), rd64(t, so + 104)) in
             let t = o_u64(o_str(t, 17016), fbytes) in
             let t = o_u64(o_str(t, 17029), sbytes) in
             let t = o_u64(o_str(t, 17044), sbytes) in
             let t = o_u64(o_str(t, 17059), dbytes) in
             let t = o_u64(o_str(t, 17072), qbytes) in
             let t = o_u64(o_str(t, 17086), saved) in
             let t = o_u64(o_str(t, 17100), tenths / 10) in
             let t = o_ch(o_u64(o_ch(t, 46), tenths - (tenths / 10) * 10), 37) in
             let t = o_u64(o_str(t, 17114), dcnt) in
             let t = o_str(o_str(t, 17121), 5632) in
             let t = o_str(o_str(t, 17135), so + 144) in
             o_ch(o_u64(o_str(t, 17151), kbytes), 10)) :
          (mode == 4 ?
            (let t = o_json_str(o_str(b6, 17170), 2304, slen_at(b6, 2304, 256)) in
             let t = o_str(o_str(t, 17190), so) in
             let t = o_u64(o_str(t, 17203), rd64(t, so + 96)) in
             let t = o_u64(o_str(t, 17219), rd64(t, so + 104)) in
             let t = o_u64(o_str(t, 17232), fbytes) in
             let t = o_u64(o_str(t, 17247), sbytes) in
             let t = o_u64(o_str(t, 17264), dcnt) in
             let t = o_str(o_str(t, 17279), 5632) in
             let t = o_str(o_str(t, 17296), so + 144) in
             let t = o_json_str(o_str(t, 17316), 2097152 + st_off, se_off - st_off) in
             o_str(o_u64(o_str(t, 17332), kbytes), 17371)) :
          (mode == 3 ?
            (dcnt > 0 ? iterate(q_deps_sig_step, dcnt, b6) :
                        o_ch(o_bytes(b6, 2097152 + st_off, se_off - st_off), 10)) :
            (let t = o_str(o_str(b6, 17374), so) in
             let t = o_str(o_str(t, 17390), 2304) in
             let t = o_u64(o_ch(t, 58), rd64(t, so + 96)) in
             let t = o_u64(o_ch(t, 45), rd64(t, so + 104)) in
             let t = o_str(o_str(t, 17393), so + 144) in
             let t = o_str(o_str(t, 17121), 5632) in
             let t = o_str(t, 17403) in
             let t = o_u64(o_str(t, 17409), fbytes) in
             let t = o_u64(o_str(t, 17029), sbytes) in
             let t = o_u64(o_str(t, 17059), dbytes) in
             let t = o_u64(o_str(t, 17072), qbytes) in
             let t = o_u64(o_str(t, 17086), saved) in
             let t = o_u64(o_str(t, 17100), tenths / 10) in
             let t = o_ch(o_u64(o_ch(t, 46), tenths - (tenths / 10) * 10), 37) in
             let t = o_u64(o_str(t, 17114), dcnt) in
             let t = o_ch(o_u64(o_str(t, 17151), kbytes), 10) in
             let t = dcnt > 0 ? iterate(q_deps_sig_step, dcnt, o_str(t, 17430)) : t in
             let t = o_bytes(o_str(t, 17450), 2097152 + st_off, sbytes) in
             o_str(t, 17467)))))) in
        o_flush(b7, 1) != 999999999 ? 0 : 0))))));

// ---- cmd_deps ----
effect(mmap)
fn deps_fwd_step(b:int, k:int) -> int =
  let cso = sym_off(rd64(b, 40960 + k * 8)) in
  rd64(b, 1960) != 0 ?
    (let t = k > 0 ? o_ch(b, 44) : b in
     o_ch(o_str(o_ch(t, 34), cso), 34)) :
    o_ch(o_str(b, cso), 10);

effect(mmap)
fn deps_rev_hit_step(b:int, k:int) -> int =
  let z = rd64(b, 40960 + k * 8) == rd64(b, 1880) ? wr64(b, 496, 1) : 0 in
  b;

effect(mmap)
fn deps_rev_step(b:int, s:int) -> int =
  s == rd64(b, 1880) ? b :
  (let ns = rd64(b, 16) in
   let nc = collect_direct_calls(b, s, 0, ns) in
   let b1 = (wr64(b, 496, 0) != 999999999 && nc > 0) ? iterate(deps_rev_hit_step, nc, b) : b in
   rd64(b1, 496) == 0 ? b1 :
   (let em = rd64(b1, 1936) in
    let b2 = rd64(b1, 1960) != 0 ?
      (let t = em > 0 ? o_ch(b1, 44) : b1 in
       o_ch(o_str(o_ch(t, 34), sym_off(s)), 34)) :
      o_ch(o_str(b1, sym_off(s)), 10) in
    wr64(b2, 1936, em + 1) != 999999999 ? b2 : b2));

effect(mmap)
fn deps_parse_args_step(b:int, _k:int) -> int =
  let i = rd64(b, 2024) in
  let ac = cli_argc() in
  (i >= ac || rd64(b, 480) != 0) ? b :
  (argv_eq(b, i, 18394) != 0 ? (wr64(b, 1968, 1) + wr64(b, 2024, i + 1) != 999999999 ? b : b) :
  (argv_eq(b, i, 18371) != 0 ? (wr64(b, 1960, 1) + wr64(b, 2024, i + 1) != 999999999 ? b : b) :
  (wr64(b, 480, 2) != 999999999 ? b : b)));

effect(mmap, openat, fstat, read, write, close)
fn cmd_deps(b:int, argi:int) -> int =
  let ac = cli_argc() in
  (ac - argi < 2) ? (emit_usage(b) != 999999999 ? 2 : 2) :
  (let b1 = copy_argv(copy_argv(b, argi, 2304), argi + 1, 2560) in
   let z0 = wr64(b1, 1960, 0) + wr64(b1, 1968, 0) + wr64(b1, 2024, argi + 2) + wr64(b1, 480, 0) in
   let b2 = iterate(deps_parse_args_step, 32, b1) in
   rd64(b2, 480) != 0 ? (e_str(b2, 16573) != 999999999 ? 2 : 2) :
   (let fn_len = read_file(b2, 2304, 2097152, 1048576) in
    fn_len < 0 ? (e_str(b2, 16696) != 999999999 ? 1 : 1) :
    (let b3 = parse_file_syms(b2, fn_len, 0, 0) in
     find_sym_unique(b3, 2560) == 0 ? (e_str(b3, 16779) != 999999999 ? 1 : 1) :
     (let idx = rd64(b3, 1880) in
      let ns = rd64(b3, 16) in
      let b4 = o_reset(b3) in
      let b5 = rd64(b4, 1968) == 0 ?
        (let nc = collect_direct_calls(b4, idx, 0, ns) in
         rd64(b4, 1960) != 0 ?
           (let t = o_str(o_str(o_str(b4, 17482), 2560), 17494) in
            let t = nc > 0 ? iterate(deps_fwd_step, nc, t) : t in
            o_str(t, 17563)) :
           (nc > 0 ? iterate(deps_fwd_step, nc, b4) : b4)) :
        (let t0 = wr64(b4, 1936, 0) != 999999999 ?
           (rd64(b4, 1960) != 0 ? o_str(o_str(o_str(b4, 17482), 2560), 17527) : b4) : b4 in
         let t1 = ns > 0 ? iterate(deps_rev_step, ns, t0) : t0 in
         rd64(t1, 1960) != 0 ? o_str(t1, 17563) : t1) in
      o_flush(b5, 1) != 999999999 ? 0 : 0))));

// ---- cmd_graph ----
effect(mmap)
fn graph_emit_step(b:int, e:int) -> int =
  let a_so = sym_off(rd64(b, 786432 + e * 8)) in
  let b_so = sym_off(rd64(b, 851968 + e * 8)) in
  let from_off = rd64(b, 2008) in
  (from_off != 0 && seq_at(b, a_so, from_off, 96) == 0) ? b :
  (let af = file_off(rd64(b, a_so + 136)) in
   let bf = file_off(rd64(b, b_so + 136)) in
   let em = rd64(b, 1936) in
   let b1 = rd64(b, 1960) != 0 ?
     (let t = em > 0 ? o_ch(b, 44) : b in
      let t = o_str(o_str(t, 17656), a_so) in
      let t = o_json_str(o_str(t, 17666), af, slen_at(t, af, 256)) in
      let t = o_str(o_str(t, 17682), b_so) in
      let t = o_json_str(o_str(t, 17691), bf, slen_at(t, bf, 256)) in
      o_str(t, 17705)) :
     (let t = o_ch(o_str(b, af), 9) in
      let t = o_ch(o_str(t, a_so), 9) in
      let t = o_ch(o_str(t, bf), 9) in
      o_ch(o_str(t, b_so), 10)) in
   wr64(b1, 1936, em + 1) != 999999999 ? b1 : b1);

effect(mmap)
fn graph_parse_args_step(b:int, _k:int) -> int =
  let i = rd64(b, 2024) in
  let ac = cli_argc() in
  (i >= ac || rd64(b, 480) != 0) ? b :
  (argv_eq(b, i, 18404) != 0 && i + 1 < ac ?
    (let b1 = copy_argv(b, i + 1, 2560) in
     (wr64(b1, 2008, 2560) + wr64(b1, 2024, i + 2)) != 999999999 ? b1 : b1) :
  (argv_eq(b, i, 18371) != 0 ? (wr64(b, 1960, 1) + wr64(b, 2024, i + 1) != 999999999 ? b : b) :
  (wr64(b, 480, 2) != 999999999 ? b : b)));

effect(mmap, openat, fstat, read, write, close, getdents64, lstat)
fn cmd_graph(b:int, argi:int) -> int =
  let ac = cli_argc() in
  (ac - argi < 1) ? (emit_usage(b) != 999999999 ? 2 : 2) :
  (let b1 = copy_argv(b, argi, 2304) in
   let z0 = wr64(b1, 1960, 0) + wr64(b1, 2008, 0) + wr64(b1, 2024, argi + 1) + wr64(b1, 480, 0) in
   let b2 = iterate(graph_parse_args_step, 32, b1) in
   rd64(b2, 480) != 0 ? (e_str(b2, 16573) != 999999999 ? 2 : 2) :
   (let b3 = build_dir_graph(b2, 2304) in
    let b4 = wr64(o_reset(b3), 1936, 0) != 999999999 ? b3 : b3 in
    let ne = rd64(b4, 24) in
    let b5 = rd64(b4, 1960) != 0 ?
      (let t = o_u64(o_str(b4, 17623), rd64(b4, 8)) in
       let t = o_str(o_u64(o_str(t, 17633), rd64(t, 16)), 17645) in
       let t = ne > 0 ? iterate(graph_emit_step, ne, t) : t in
       o_str(t, 17563)) :
      (let t = o_str(b4, 17584) in
       ne > 0 ? iterate(graph_emit_step, ne, t) : t) in
    o_flush(b5, 1) != 999999999 ? 0 : 0));

// ---- cmd_invalidate ----
effect(mmap)
fn inv_emit_json(b:int, i:int) -> int =
  buf_byte(b, 41472 + i) == 0 ? b :
  (let so = sym_off(i) in
   let fo = file_off(rd64(b, so + 136)) in
   let em = rd64(b, 1936) in
   let t0 = em > 0 ? o_ch(b, 44) : b in
   let t1 = o_json_str(o_str(t0, 17754), fo, slen_at(t0, fo, 256)) in
   let t2 = o_str(o_str(t1, 17190), so) in
   let t3 = o_str(o_str(t2, 17296), so + 144) in
   let t4 = o_str(t3, 17705) in
   wr64(t4, 1936, em + 1) != 999999999 ? t4 : t4);

effect(mmap)
fn inv_emit_tsv(b:int, i:int) -> int =
  buf_byte(b, 41472 + i) == 0 ? b :
  (let so = sym_off(i) in
   let fo = file_off(rd64(b, so + 136)) in
   let t0 = o_str(b, fo) in
   let t1 = o_ch(t0, 9) in
   let t2 = o_str(t1, so) in
   let t3 = o_ch(t2, 9) in
   let t4 = o_str(t3, so + 144) in
   o_ch(t4, 10));

effect(mmap)
fn inv_parse_args_step(b:int, _k:int) -> int =
  let i = rd64(b, 2024) in
  let ac = cli_argc() in
  (i >= ac || rd64(b, 480) != 0) ? b :
  (argv_eq(b, i, 18371) != 0 ? (wr64(b, 1960, 1) + wr64(b, 2024, i + 1) != 999999999 ? b : b) :
  (wr64(b, 480, 2) != 999999999 ? b : b));

effect(mmap, openat, fstat, read, write, close, getdents64, lstat)
fn cmd_invalidate(b:int, argi:int) -> int =
  let ac = cli_argc() in
  (ac - argi < 2) ? (emit_usage(b) != 999999999 ? 2 : 2) :
  (let b1 = copy_argv(copy_argv(b, argi, 2304), argi + 1, 2560) in
   let z0 = wr64(b1, 1960, 0) + wr64(b1, 2024, argi + 2) + wr64(b1, 480, 0) in
   let b2 = iterate(inv_parse_args_step, 32, b1) in
   rd64(b2, 480) != 0 ? (e_str(b2, 16573) != 999999999 ? 2 : 2) :
   (let b3 = build_dir_graph(b2, 2304) in
    let cnt = compute_invalidation(b3, 2560) in
    let b4 = (cnt >= 0 && wr64(o_reset(b3), 1936, 0) != 999999999) ? b3 : b3 in
    let ns = rd64(b4, 16) in
    let is_json = rd64(b4, 1960) in
    let b5 = is_json != 0 ?
      (let t = o_str(o_str(b4, 17708), 2560) in
       let t = o_str(o_u64(o_str(t, 17718), cnt), 17741) in
       let t = ns > 0 ? iterate(inv_emit_json, ns, t) : t in
       o_str(t, 17563)) :
      (ns > 0 ? iterate(inv_emit_tsv, ns, b4) : b4) in
    o_flush(b5, 1) != 999999999 ? 0 : 0));

// ---- repl_valid & cmd_patch (g_rbuf at 3145728, cap 262144) ----
effect(mmap)
fn repl_line_step(b:int, _k:int) -> int =
  let pos = rd64(b, 120) in
  let n = rd64(b, 144) in
  pos >= n ? b :
  (let ls = pos in
   let le = find_nl_gen(b, 3145728, pos, n) in
   let np = le < n ? (le + 1) : le in
   let z0 = wr64(b, 120, np) in
   let has = z0 != 999999999 ? line_has_fn_decl_at(b, 3145728, n, ls, le, 5376, 96) : 0 in
   (has != 0 && seq_at(b, 5376, 2560, 96) != 0) ? (wr64(b, 2032, 1) != 999999999 ? b : b) : b);

effect(mmap)
fn repl_trim_end_step(b:int, _k:int) -> int =
  let end = rd64(b, 232) in
  end == 0 ? b :
  (let c = buf_byte(b, 3145728 + end - 1) in
   (c == 10 || c == 13 || c == 32 || c == 9) ? (wr64(b, 232, end - 1) != 999999999 ? b : b) : b);

effect(mmap)
fn repl_ls_step(b:int, _k:int) -> int =
  let ls = rd64(b, 192) in
  (ls > 0 && buf_byte(b, 3145728 + ls - 1) != 10) ? (wr64(b, 192, ls - 1) != 999999999 ? b : b) : b;

effect(mmap)
fn repl_valid(b:int, rn:int) -> int =
  let z = wr64(b, 120, 0) + wr64(b, 144, rn) + wr64(b, 2032, 0) in
  let b1 = (z != 999999999 && rn > 0) ? iterate(repl_line_step, 8192, b) : b in
  rd64(b1, 2032) == 0 ? 0 :
  (let b2 = wr64(b1, 232, rn) != 999999999 ? iterate(repl_trim_end_step, rn, b1) : b1 in
   let end = rd64(b2, 232) in
   end == 0 ? 0 :
   (let b3 = wr64(b2, 192, end) != 999999999 ? iterate(repl_ls_step, end, b2) : b2 in
    line_ends_with_semi_at(b3, 3145728, rd64(b3, 192), end)));

effect(mmap)
fn patch_parse_args_step(b:int, _k:int) -> int =
  let i = rd64(b, 2024) in
  let ac = cli_argc() in
  (i >= ac || rd64(b, 480) != 0) ? b :
  (argv_eq(b, i, 18411) != 0 ? (wr64(b, 1944, 1) + wr64(b, 2024, i + 1) != 999999999 ? b : b) :
  (argv_eq(b, i, 18421) != 0 ? (wr64(b, 1952, 1) + wr64(b, 2024, i + 1) != 999999999 ? b : b) :
  (argv_eq(b, i, 18430) != 0 && i + 1 < ac ?
    (let b1 = copy_argv(b, i + 1, 3072) in (wr64(b1, 1976, 3072) + wr64(b1, 2024, i + 2) != 999999999 ? b1 : b1)) :
  (argv_eq(b, i, 18446) != 0 && i + 1 < ac ?
    (let b1 = copy_argv(b, i + 1, 3328) in (wr64(b1, 1984, 3328) + wr64(b1, 2024, i + 2) != 999999999 ? b1 : b1)) :
  (argv_eq(b, i, 18467) != 0 && i + 1 < ac ?
    (let b1 = copy_argv(b, i + 1, 3584) in (wr64(b1, 1992, 3584) + wr64(b1, 2024, i + 2) != 999999999 ? b1 : b1)) :
  (wr64(b, 480, 2) != 999999999 ? b : b))))));

effect(mmap)
fn append_pid_at(b:int, dst:int, pid:int) -> int =
  let z = wr64(b, 480, pid) + wr64(b, 488, 0) in
  let b1 = pid == 0 ?
    (buf_set_byte(b, dst, 48) + buf_set_byte(b, dst + 1, 0) != 999999999 ? b : b) :
    (let b0 = iterate(o_u64_fill, 16, b) in
     let cnt = rd64(b0, 488) in
     let b2 = copy_bytes(b0, dst, 6016, 0) in
     let z1 = wr64(b2, 496, dst) in
     let b3 = iterate(pid_rev_step, cnt, b2) in
     buf_set_byte(b3, dst + cnt, 0) != 999999999 ? b3 : b3) in
  b1;

effect(mmap)
fn pid_rev_step(b:int, i:int) -> int =
  let cnt = rd64(b, 488) in
  let dst = rd64(b, 496) in
  buf_set_byte(b, dst + i, buf_byte(b, 6016 + cnt - 1 - i));

effect(mmap, openat, fstat, read, write, close, fsync, rename, unlink, getpid, getdents64, lstat)
fn cmd_patch(b:int, argi:int) -> int =
  let ac = cli_argc() in
  (ac - argi < 3) ? (emit_usage(b) != 999999999 ? 2 : 2) :
  (let b1 = copy_argv(copy_argv(copy_argv(b, argi, 2304), argi + 1, 2560), argi + 2, 2816) in
   let z0 = wr64(b1, 1944, 0) + wr64(b1, 1952, 0) + wr64(b1, 1976, 0) +
            wr64(b1, 1984, 0) + wr64(b1, 1992, 0) + wr64(b1, 2024, argi + 3) + wr64(b1, 480, 0) in
   let b2 = iterate(patch_parse_args_step, 32, b1) in
   rd64(b2, 480) != 0 ? (e_str(b2, 16573) != 999999999 ? 2 : 2) :
   (valid_sym_name(b2, 2560) == 0 ? (e_str(b2, 16735) != 999999999 ? 2 : 2) :
    (let fn_len = read_file(b2, 2304, 2097152, 1048576) in
     fn_len < 0 ? (e_str(b2, 16696) != 999999999 ? 1 : 1) :
     (let b3 = sha256_hex_at(b2, 2097152, fn_len, 5632) in
      let b4 = parse_file_syms(b3, fn_len, 0, 0) in
      find_sym_unique(b4, 2560) == 0 ? (e_str(b4, 16779) != 999999999 ? 1 : 1) :
      (let idx = rd64(b4, 1880) in
       let so = sym_off(idx) in
       let exp_file = rd64(b4, 1984) in
       (exp_file != 0 && seq_at(b4, 5632, exp_file, 65) == 0) ?
         (let t = o_str(o_str(o_reset(b4), 17764), exp_file) in
          let t = o_str(o_str(t, 17883), 5632) in
          let t = o_ch(o_str(o_str(t, 17892), 2304), 10) in
          o_flush(t, 2) != 999999999 ? 3 : 3) :
       (let exp_sym = rd64(b4, 1976) in
        (exp_sym != 0 && seq_at(b4, so + 144, exp_sym, 65) == 0) ?
          (let t = o_str(o_str(o_reset(b4), 17818), 2560) in
           let t = o_str(o_str(t, 17872), exp_sym) in
           let t = o_str(o_str(t, 17883), so + 144) in
           let t = o_ch(o_str(o_str(t, 17892), 2304), 10) in
           o_flush(t, 2) != 999999999 ? 3 : 3) :
        (let rn = (buf_byte(b4, 2816) == 45 && buf_byte(b4, 2817) == 0) ?
           read_file_fd(b4, 0, 3145728, 262144) : read_file(b4, 2816, 3145728, 262144) in
         rn < 0 ? (e_str(b4, 17899) != 999999999 ? 1 : 1) :
         (repl_valid(b4, rn) == 0 ? (e_str(b4, 17938) != 999999999 ? 1 : 1) :
          (rd64(b4, 1944) != 0 ?
            (let t = o_str(o_str(o_reset(b4), 17975), 2304) in
             let t = o_str(o_str(t, 16999), 2560) in
             let t = o_u64(o_str(t, 17008), rd64(t, so + 96)) in
             let t = o_u64(o_ch(t, 45), rd64(t, so + 104)) in
             let t = o_str(o_str(t, 18243), so + 144) in
             let t = o_ch(o_str(o_str(t, 18282), 5632), 10) in
             o_flush(t, 1) != 999999999 ? 0 : 0) :
           (let b5 = scopy_at(b4, 5888, so + 144, 65) in
            let st_off = rd64(b5, so + 112) in
            let en_off = rd64(b5, so + 120) in
            let bak_err = rd64(b5, 1952) == 0 ? 0 :
              (let fl = slen_at(b5, 2304, 256) in
               fl + 5 >= 256 ? 0 :
               (let b_b = scopy_at(b5, 4608, 2304, 256) in
                let zb = buf_set_byte(b_b, 4608 + fl, 46) + buf_set_byte(b_b, 4608 + fl + 1, 98) +
                         buf_set_byte(b_b, 4608 + fl + 2, 97) + buf_set_byte(b_b, 4608 + fl + 3, 107) +
                         buf_set_byte(b_b, 4608 + fl + 4, 0) in
                let bfd = zb != 999999999 ? sys_openat(0 - 100, b_b + 4608, 655937, 420) : (0 - 1) in
                bfd < 0 ? 0 :
                (let bw = write_all(b_b, bfd, 2097152, fn_len) in
                 let bs = bw >= 0 ? sys_fsync(bfd) : (0 - 1) in
                 let bc = sys_close(bfd) in
                 (bw < 0 || bs < 0 || bc < 0) ? (sys_unlink(b_b + 4608) >= (0 - 1000000) ? 1 : 1) : 0))) in
            bak_err != 0 ? (e_str(b5, 17998) != 999999999 ? 1 : 1) :
            (let fl = slen_at(b5, 2304, 256) in
             let b6 = scopy_at(b5, 4096, 2304, 256) in
             let zt = buf_set_byte(b6, 4096 + fl, 46) + buf_set_byte(b6, 4096 + fl + 1, 103) +
                      buf_set_byte(b6, 4096 + fl + 2, 115) + buf_set_byte(b6, 4096 + fl + 3, 112) +
                      buf_set_byte(b6, 4096 + fl + 4, 46) in
             let b7 = zt != 999999999 ? append_pid_at(b6, 4096 + fl + 5, sys_getpid()) : b6 in
             let ul0 = sys_unlink(b7 + 4096) in
             let tfd = ul0 >= (0 - 1000000) ? sys_openat(0 - 100, b7 + 4096, 655553, 420) : (0 - 1) in
             tfd < 0 ? (e_str(b7, 18046) != 999999999 ? 1 : 1) :
             (let w1 = st_off > 0 ? write_all(b7, tfd, 2097152, st_off) : 0 in
              let w2 = w1 >= 0 ? write_all(b7, tfd, 3145728, rn) : (0 - 1) in
              let w3 = (w2 >= 0 && en_off < fn_len) ? write_all(b7, tfd, 2097152 + en_off, fn_len - en_off) : (w2 >= 0 ? 0 : (0 - 1)) in
              (w1 < 0 || w2 < 0 || w3 < 0) ?
                (let c0 = sys_close(tfd) in let u0 = sys_unlink(b7 + 4096) in
                 (c0 >= (0 - 1000000) && u0 >= (0 - 1000000)) ? (e_str(b7, 18088) != 999999999 ? 1 : 1) : 1) :
              (sys_fsync(tfd) < 0 ?
                (let c0 = sys_close(tfd) in let u0 = sys_unlink(b7 + 4096) in
                 (c0 >= (0 - 1000000) && u0 >= (0 - 1000000)) ? (e_str(b7, 18123) != 999999999 ? 1 : 1) : 1) :
              (sys_close(tfd) < 0 ?
                (sys_unlink(b7 + 4096) >= (0 - 1000000) ? (e_str(b7, 18158) != 999999999 ? 1 : 1) : 1) :
              (sys_rename(b7 + 4096, b7 + 2304) < 0 ?
                (sys_unlink(b7 + 4096) >= (0 - 1000000) ? (e_str(b7, 18193) != 999999999 ? 1 : 1) : 1) :
              (let an = read_file(b7, 2304, 2097152, 1048576) in
               let b8 = sha256_hex_at(b7, 2097152, an > 0 ? an : 0, 5760) in
               let b9 = parse_file_syms(b8, an > 0 ? an : 0, 0, 0) in
               let aok = find_sym_unique(b9, 2560) in
               let aidx = rd64(b9, 1880) in
               let acnt = rd64(b9, 1888) in
               let inv_dir = rd64(b9, 1992) in
               let inv_cnt = (aok >= 0 && inv_dir != 0) ?
                 (let bg = build_dir_graph(b9, inv_dir) in compute_invalidation(bg, 2560)) : 0 in
               let t = o_str(o_str(o_reset(b9), 18223), 2304) in
               let t = o_str(o_str(t, 16999), 2560) in
               let t = acnt == 1 ?
                 (let aso = sym_off(aidx) in
                  let tt = o_u64(o_str(t, 17008), rd64(t, aso + 96)) in
                  let tt = o_u64(o_ch(tt, 45), rd64(tt, aso + 104)) in
                  let tt = o_str(o_str(tt, 18243), 5888) in
                  o_str(o_str(tt, 18263), aso + 144)) : t in
               let t = o_str(o_str(t, 18282), 5632) in
               let t = o_str(o_str(t, 18300), 5760) in
               let t = inv_dir != 0 ? o_u64(o_str(t, 18317), inv_cnt) : t in
               let t = o_ch(t, 10) in
               o_flush(t, 1) != 999999999 ? 0 : 0))))))))))))))));

// ---- main ----
effect(mmap, openat, fstat, read, write, close, getdents64, lstat, fsync, rename, unlink, getpid)
fn main() -> int =
  let b0 = sys_mmap_rw(4194304) in
  let b = init_pool(b0) in
  let ac = cli_argc() in
  let b1 = (ac >= 3 && argv_eq(b, 1, 18484) != 0) ?
    (let bk = copy_argv(b, 2, 3840) in (wr64(bk, 2016, 3840) + wr64(bk, 2024, 3) != 999999999 ? bk : bk)) :
    (wr64(b, 2016, 0) + wr64(b, 2024, 1) != 999999999 ? b : b) in
  let argi = rd64(b1, 2024) in
  argi >= ac ? (emit_usage(b1) != 999999999 ? 0 : 0) :
  (argv_eq(b1, argi, 18493) != 0 ? cmd_index(b1, argi + 1) :
  (argv_eq(b1, argi, 18499) != 0 ? cmd_query(b1, argi + 1) :
  (argv_eq(b1, argi, 18505) != 0 ? cmd_deps(b1, argi + 1) :
  (argv_eq(b1, argi, 18510) != 0 ? cmd_graph(b1, argi + 1) :
  (argv_eq(b1, argi, 18516) != 0 ? cmd_invalidate(b1, argi + 1) :
  (argv_eq(b1, argi, 18527) != 0 ? cmd_patch(b1, argi + 1) :
  ((argv_eq(b1, argi, 18533) != 0 || argv_eq(b1, argi, 18538) != 0 || argv_eq(b1, argi, 18541) != 0) ?
    (emit_usage(b1) != 999999999 ? 0 : 0) :
    (e_str(b1, 16530) != 999999999 ? 2 : 2))))))));
