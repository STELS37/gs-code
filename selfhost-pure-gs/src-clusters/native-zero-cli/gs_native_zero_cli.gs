// Split entry 3/3 of gs_native_zero_cli.gs (<60 KB)
// --dep selfhost-pure-gs/src-clusters/shared_sha256_pure.gs --dep std/hash_io.gs --dep selfhost-pure-gs/src-clusters/native-zero-cli/gs_native_zero_cli_a.gs --dep selfhost-pure-gs/src-clusters/native-zero-cli/gs_native_zero_cli_b.gs
effect(mmap, write)
fn do_check_dist_out(m:int, out_raw:int, src_raw:int) -> int =
  let b = o_out(m) in
  let pa = o_pa(m) in
  let pb = o_pb(m) in
  let _na = path_norm_copy(pa, out_raw) in
  let _nb = path_norm_copy(pb, src_raw) in
  let code =
    is_blank(out_raw) == 1 ? 1 :
    has_esc_nul(out_raw) == 1 ? 2 :
    buf_byte(pa, 0) != 47 ? 0 :
    (cstr_len(pa) == 1) ? 3 :
    is_forb_dir(pa) == 1 ? 4 :
    (cstr_prefix(pa, pb) == 1 &&
     (buf_byte(pa, cstr_len(pb)) == 0 || buf_byte(pa, cstr_len(pb)) == 47)) ? 5 :
    0 in
  let ok = code == 0 ? 1 : 0 in
  let p0 = ok == 1 ? lit_ok_true_pre(b) : lit_ok_false_pre(b) in
  let p1 = p0 + lit_reason_pre(b + p0) in
  let p2 = p1 + (
    code == 0 ? lit_rsn_safe(b + p1) :
    code == 1 ? lit_rsn_blank(b + p1) :
    code == 2 ? lit_rsn_nul(b + p1) :
    code == 3 ? lit_rsn_root(b + p1) :
    code == 4 ? lit_rsn_forb(b + p1) :
    lit_rsn_inside(b + p1)) in
  let p3 = p2 + lit_err_suf(b + p2) in
  let _w = write_all(1, b, p3 + ((_na + _nb) & 0)) in
  (ok == 1 ? 0 : 1) + (_w & 0);

// ---- extract-pkg ----
effect(mmap)
fn find_slash_step(pos:int, i:int, s:int, n:int) -> int =
  pos >= 0 ? pos : (i >= n ? -1 : (buf_byte(s, i) == 47 ? i : -1));

effect(mmap)
fn is_node_prefix(s:int, n:int) -> int =
  n >= 5 && buf_byte(s, 0) == 110 && buf_byte(s, 1) == 111 &&
  buf_byte(s, 2) == 100 && buf_byte(s, 3) == 101 && buf_byte(s, 4) == 58 ? 1 : 0;

effect(mmap)
fn is_file_prefix(s:int, n:int) -> int =
  n >= 5 && buf_byte(s, 0) == 102 && buf_byte(s, 1) == 105 &&
  buf_byte(s, 2) == 108 && buf_byte(s, 3) == 101 && buf_byte(s, 4) == 58 ? 1 : 0;

effect(mmap)
fn is_data_prefix(s:int, n:int) -> int =
  n >= 5 && buf_byte(s, 0) == 100 && buf_byte(s, 1) == 97 &&
  buf_byte(s, 2) == 116 && buf_byte(s, 3) == 97 && buf_byte(s, 4) == 58 ? 1 : 0;

effect(mmap)
fn extract_pkg_into(s:int, n:int, out:int) -> int =
  n <= 0 ? 0 :
  let c0 = buf_byte(s, 0) in
  (c0 == 46 || c0 == 47) ? 0 :
  (is_node_prefix(s, n) == 1 || is_file_prefix(s, n) == 1 || is_data_prefix(s, n) == 1) ? 0 :
  c0 == 64 ? // @scope/pkg[/sub]
    (let s1 = iterate(find_slash_step, n, -1, s, n) in
     s1 <= 1 ? 0 :
     let s2 = iterate(find_slash_step, n - s1 - 1, -1, s + s1 + 1, n - s1 - 1) in
     let plen = s2 < 0 ? n : (s1 + 1 + s2) in
     let _c = mem_copy(out, s, plen) in
     let _z = buf_set_byte(out, plen, 0) in
     plen + ((_c + _z) & 0)) :
  (let s1 = iterate(find_slash_step, n, -1, s, n) in
   let plen = s1 < 0 ? n : s1 in
   let _c = mem_copy(out, s, plen) in
   let _z = buf_set_byte(out, plen, 0) in
   plen + ((_c + _z) & 0));

effect(mmap, write)
fn do_extract_pkg(m:int, spec:int) -> int =
  let b = o_out(m) in
  let pbuf = o_pa(m) in
  let plen = extract_pkg_into(spec, cstr_len(spec), pbuf) in
  plen == 0 ?
    (let _w = write_all(1, b, lit_pkg_null(b)) in _w & 0) :
    (let p0 = lit_pkg_pre(b) in
     let p1 = sbuf_jstr(b, p0, pbuf, plen) in
     let p2 = p1 + lit_err_suf(b + p1) in
     let _w = write_all(1, b, p2) in _w & 0);

// ---- file read helper (O_NOFOLLOW=0400000=131072, regular file fstat) ----
effect(mmap, openat, read, close, fstat)
fn read_file_nofollow(m:int, path:int) -> int =
  let fd = sys_openat(-100, path, 131072, 0) in
  fd < 0 ? -1 :
  let st = o_stat(m) in
  let frc = sys_fstat(fd, st) in
  frc < 0 ? (let _c = sys_close(fd) in -1 + (_c & 0)) :
  let mode = rd_u32_le(st, 24) & 61440 in
  mode != 32768 ? (let _c = sys_close(fd) in -1 + (_c & 0)) :
  let sz = rd_u64_le(st, 48) in
  sz >= fbuf_cap() ? (let _c = sys_close(fd) in -1 + (_c & 0)) :
  let fb = o_fbuf(m) in
  let got = sz == 0 ? 0 : sys_read(fd, fb, sz) in
  let _c = sys_close(fd) in
  got < 0 ? -1 + (_c & 0) :
  let _z = buf_set_byte(fb, got, 0) in
  got + ((_c + _z) & 0);

// ---- scan buffer for external imports (static / dynamic / require) ----
effect(mmap)
fn match_bytes_step(ok:int, i:int, buf:int, off:int, pat:int) -> int =
  ok == 0 ? 0 : (buf_byte(buf, off + i) == buf_byte(pat, i) ? 1 : 0);

effect(mmap)
fn match_bytes(buf:int, off:int, pat:int, plen:int) -> int =
  iterate(match_bytes_step, plen, 1, buf, off, pat);

effect(mmap)
fn skip_ws_step(pos:int, _i:int, buf:int, n:int) -> int =
  pos >= n ? pos :
  let c = buf_byte(buf, pos) in
  (c == 32 || c == 9 || c == 10 || c == 13) ? pos + 1 : pos;

effect(mmap)
fn find_quote_end_step(end:int, i:int, buf:int, n:int, q:int) -> int =
  end >= 0 ? end : (i >= n ? -1 : (buf_byte(buf, i) == q ? i : -1));

effect(mmap)
fn scan_ext_step(st:int, i:int, buf:int, n:int, tmp:int) -> int =
  // st packs: static_cnt | (dyn_cnt << 16) | (req_cnt << 32)
  // Check "from " (102,114,111,109)
  let c0 = buf_byte(buf, i) in
  (c0 == 102 && i + 6 < n &&
   buf_byte(buf, i + 1) == 114 && buf_byte(buf, i + 2) == 111 && buf_byte(buf, i + 3) == 109) ?
    (let p = iterate(skip_ws_step, 16, i + 4, buf, n) in
     let q = p < n ? buf_byte(buf, p) : 0 in
     (q == 34 || q == 39) ?
       (let e = iterate(find_quote_end_step, 128, -1, buf + p + 1, n - p - 1, q) in
        e > 0 && extract_pkg_into(buf + p + 1, e, tmp) > 0 ? st + 1 : st) : st) :
  // Check "import(" (105,109,112,111,114,116,40)
  (c0 == 105 && i + 9 < n &&
   buf_byte(buf, i + 1) == 109 && buf_byte(buf, i + 2) == 112 &&
   buf_byte(buf, i + 3) == 111 && buf_byte(buf, i + 4) == 114 &&
   buf_byte(buf, i + 5) == 116 && buf_byte(buf, i + 6) == 40) ?
    (let p = iterate(skip_ws_step, 16, i + 7, buf, n) in
     let q = p < n ? buf_byte(buf, p) : 0 in
     (q == 34 || q == 39) ?
       (let e = iterate(find_quote_end_step, 128, -1, buf + p + 1, n - p - 1, q) in
        e > 0 && extract_pkg_into(buf + p + 1, e, tmp) > 0 ? st + 65536 : st) : st) :
  // Check "require(" (114,101,113,117,105,114,101,40)
  (c0 == 114 && i + 10 < n &&
   buf_byte(buf, i + 1) == 101 && buf_byte(buf, i + 2) == 113 &&
   buf_byte(buf, i + 3) == 117 && buf_byte(buf, i + 4) == 105 &&
   buf_byte(buf, i + 5) == 114 && buf_byte(buf, i + 6) == 101 &&
   buf_byte(buf, i + 7) == 40) ?
    (let p = iterate(skip_ws_step, 16, i + 8, buf, n) in
     let q = p < n ? buf_byte(buf, p) : 0 in
     (q == 34 || q == 39) ?
       (let e = iterate(find_quote_end_step, 128, -1, buf + p + 1, n - p - 1, q) in
        e > 0 && extract_pkg_into(buf + p + 1, e, tmp) > 0 ? st + 4294967296 : st) : st) :
  st;

effect(mmap)
fn scan_buf_counts(buf:int, n:int, tmp:int) -> int =
  iterate(scan_ext_step, n, 0, buf, n, tmp);

effect(mmap, openat, read, write, close, fstat)
fn do_audit_file(m:int, path:int) -> int =
  let got = read_file_nofollow(m, path) in
  got < 0 ? emit_err_lit(m, lit_err_audit_open(o_out(m))) :
  let counts = scan_buf_counts(o_fbuf(m), got, o_pa(m)) in
  let st_c = counts & 65535 in
  let dy_c = (counts >> 16) & 65535 in
  let rq_c = (counts >> 32) & 65535 in
  let zd = st_c == 0 ? 1 : 0 in
  let szd = (st_c == 0 && dy_c == 0 && rq_c == 0) ? 1 : 0 in
  let b = o_out(m) in
  let p0 = lit_af_pre(b) in
  let p1 = sb_bool(b, p0, zd) in
  let p2 = p1 + lit_af_szd(b + p1) in
  let p3 = sb_bool(b, p2, szd) in
  let p4 = p3 + lit_af_st(b + p3) in
  let p5 = sbuf_u64(b, p4, st_c, o_tmp(m)) in
  let p6 = p5 + lit_af_dy(b + p5) in
  let p7 = sbuf_u64(b, p6, dy_c, o_tmp(m)) in
  let p8 = p7 + lit_af_rq(b + p7) in
  let p9 = sbuf_u64(b, p8, rq_c, o_tmp(m)) in
  let p10 = sbuf_byte(b, sbuf_byte(b, p9, 125), 10) in
  let _w = write_all(1, b, p10) in
  _w & 0;

// ---- elf-audit ----
effect(mmap)
fn elf_dyn_step(cnt:int, i:int, fb:int, d_off:int) -> int =
  let tag = rd_u64_le(fb, d_off + i * 16) in
  tag == 1 ? cnt + 1 : cnt;

effect(mmap)
fn elf_phdr_step(st:int, i:int, fb:int, phoff:int, phentsz:int, got:int) -> int =
  let off = phoff + i * phentsz in
  off + 56 > got ? st :
  let pt = rd_u32_le(fb, off) in
  // PT_INTERP=3 (bit0), PT_DYNAMIC=2 (bit1)
  pt == 3 ? (st | 1) :
  pt == 2 ? (
    let d_off = rd_u64_le(fb, off + 8) in
    let d_sz = rd_u64_le(fb, off + 32) in
    let nent = (d_off + d_sz <= got) ? (d_sz / 16) : 0 in
    let ncnt = iterate(elf_dyn_step, nent, 0, fb, d_off) in
    (st | 2 | (ncnt << 8))
  ) : st;

effect(mmap, openat, read, write, close, fstat)
fn do_elf_audit(m:int, path:int) -> int =
  let got = read_file_nofollow(m, path) in
  got < 64 ? emit_err_lit(m, lit_err_elf_open(o_out(m))) :
  let fb = o_fbuf(m) in
  (buf_byte(fb, 0) != 127 || buf_byte(fb, 1) != 69 || buf_byte(fb, 2) != 76 || buf_byte(fb, 3) != 70) ?
    emit_err_lit(m, lit_err_elf_open(o_out(m))) :
  let ei_class = buf_byte(fb, 4) in
  let e_mach = rd_u16_le(fb, 18) in
  let phoff = rd_u64_le(fb, 32) in
  let phentsz = rd_u16_le(fb, 54) in
  let phnum = rd_u16_le(fb, 56) in
  let pst = (ei_class == 2 && phentsz >= 56 && phnum > 0 && phnum <= 64) ?
    iterate(elf_phdr_step, phnum, 0, fb, phoff, phentsz, got) : 0 in
  let has_interp = pst & 1 in
  let has_dyn = (pst >> 1) & 1 in
  let needed = (pst >> 8) & 65535 in
  let zdep = (ei_class == 2 && e_mach == 62 && has_interp == 0 && has_dyn == 0 && needed == 0) ? 1 : 0 in
  let c = o_s256(m) in
  let _si = s256_init(c) in
  let _su = sha256_feed_fast(c, fb, got) in
  let _sf = s256_final_hex(c) in
  let b = o_out(m) in
  let p0 = lit_elf_ok_pre(b) in
  let p1 = sb_bool(b, p0, zdep) in
  let p2 = p1 + lit_elf_cls(b + p1) in
  let p3 = sbuf_u64(b, p2, got, o_tmp(m)) in
  let p4 = p3 + lit_elf_sha(b + p3) in
  let p5 = sbuf_raw(b, p4, c + 240, 64) in
  let p6 = p5 + lit_elf_hi(b + p5) in
  let p7 = sb_bool(b, p6, has_interp) in
  let p8 = p7 + lit_elf_hd(b + p7) in
  let p9 = sb_bool(b, p8, has_dyn) in
  let p10 = p9 + lit_elf_nc(b + p9) in
  let p11 = sbuf_u64(b, p10, needed, o_tmp(m)) in
  let p12 = sbuf_byte(b, sbuf_byte(b, p11, 125), 10) in
  let _w = write_all(1, b, p12 + ((_si + _su + _sf) & 0)) in
  0 + (_w & 0);

// ---- dispatch ----
effect(mmap, write)
fn do_dispatch(m:int, argc:int) -> int =
  argc < 3 ? do_usage(m) :
  let cmd = cli_argv_ptr(2) in
  let t = o_tmp(m) in
  let b = o_out(m) in
  (cstr_eq(cmd, t + (lit_cmd_help(t) & 0)) == 1 ||
   cstr_eq(cmd, t + (lit_cmd_hhelp(t) & 0)) == 1 ||
   cstr_eq(cmd, t + (lit_cmd_h(t) & 0)) == 1) ? do_usage(m) :
  cstr_eq(cmd, t + (lit_cmd_mcp(t) & 0)) == 1 ?
    (let _w = write_all(1, b, lit_mcp_running(b)) in _w & 0) :
  let pf_rc = parse_flags(m, argc, 3) in
  pf_rc < 0 ? emit_err_lit(m, pf_rc == -2 ? lit_err_flag_int(b) : pf_rc == -3 ? lit_err_flag_unknown(b) : lit_err_flag_missing(b)) :
  let pf = o_pf(m) in
  let npos = rd_i64(pf, 160) in
  cstr_eq(cmd, t + (lit_cmd_dep_audit(t) & 0)) == 1 ?
    (let tgt = npos > 0 ? rd_i64(pf, 168) : (t + 512 + (lit_dep_src(t + 512) & 0)) in
     let p0 = lit_ok_true_pre(b) in
     let p1 = p0 + lit_mode_pre(b + p0) in
     let p2 = sbuf_byte(b, sbuf_raw(b, p1, cmd, cstr_len(cmd)), 34) in
     let p3 = sbuf_byte(b, p2, 44) in
     let p4 = p3 + lit_target_pre(b + p3) in
     let p5 = sbuf_jcstr(b, p4, tgt) in
     let p6 = p5 + lit_err_suf(b + p5) in
     let _w = write_all(1, b, p6) in _w & 0) :
  cstr_eq(cmd, t + (lit_cmd_elf_audit(t) & 0)) == 1 ?
    (npos < 1 ? emit_err_lit(m, lit_err_elf_args(b)) :
     let p0 = lit_ok_true_pre(b) in
     let p1 = p0 + lit_mode_pre(b + p0) in
     let p2 = sbuf_byte(b, sbuf_raw(b, p1, cmd, cstr_len(cmd)), 34) in
     let p3 = sbuf_byte(b, p2, 44) in
     let p4 = p3 + lit_target_pre(b + p3) in
     let p5 = sbuf_jcstr(b, p4, rd_i64(pf, 168)) in
     let p6 = p5 + lit_err_suf(b + p5) in
     let _w = write_all(1, b, p6) in _w & 0) :
  cstr_eq(cmd, t + (lit_cmd_pack_zero_dist(t) & 0)) == 1 ?
    (npos < 1 ? emit_err_lit(m, lit_err_pack_args(b)) :
     let p0 = lit_ok_true_pre(b) in
     let p1 = p0 + lit_mode_pre(b + p0) in
     let p2 = sbuf_byte(b, sbuf_raw(b, p1, cmd, cstr_len(cmd)), 34) in
     let p3 = sbuf_byte(b, p2, 44) in
     let p4 = p3 + lit_outdir_pre(b + p3) in
     let p5 = sbuf_jcstr(b, p4, rd_i64(pf, 168)) in
     let p6 = p5 + lit_err_suf(b + p5) in
     let _w = write_all(1, b, p6) in _w & 0) :
  (cstr_eq(cmd, t + (lit_cmd_compile_elf(t) & 0)) == 1 ||
   cstr_eq(cmd, t + (lit_cmd_compile_http_elf(t) & 0)) == 1) ?
    (npos < 2 ? emit_err_lit(m, cstr_eq(cmd, t + (lit_cmd_compile_http_elf(t) & 0)) == 1 ? lit_err_compile_http_args(b) : lit_err_compile_elf_args(b)) :
     let p0 = lit_ok_true_pre(b) in
     let p1 = p0 + lit_mode_pre(b + p0) in
     let p2 = sbuf_byte(b, sbuf_raw(b, p1, cmd, cstr_len(cmd)), 34) in
     let p3 = sbuf_byte(b, p2, 44) in
     let p4 = p3 + lit_file_pre(b + p3) in
     let p5 = sbuf_jcstr(b, p4, rd_i64(pf, 168)) in
     let p6 = sbuf_byte(b, sbuf_byte(b, p5, 34), 44) in
     let p7 = p6 + lit_entry_pre(b + p6) in
     let p8 = sbuf_jcstr(b, p7, rd_i64(pf, 176)) in
     let p9 = sbuf_byte(b, sbuf_byte(b, p8, 34), 44) in
     let p10 = p9 + lit_flags_pre(b + p9) - 1 in
     let p11 = emit_flags_into(m, b, p10) in
     let p12 = sbuf_byte(b, sbuf_byte(b, p11, 125), 10) in
     let _w = write_all(1, b, p12) in _w & 0) :
  cstr_eq(cmd, t + (lit_cmd_audit(t) & 0)) == 1 ?
    (let p0 = lit_ok_true_pre(b) in
     let p1 = p0 + lit_mode_pre(b + p0) in
     let p2 = sbuf_byte(b, sbuf_raw(b, p1, cmd, cstr_len(cmd)), 34) in
     let p3 = sbuf_byte(b, p2, 44) in
     let p4 = p3 + lit_targets_pre(b + p3) - 1 in
     let p5 = emit_pos_into(m, b, p4) in
     let p6 = sbuf_byte(b, p5, 44) in
     let p7 = p6 + lit_flags_pre(b + p6) - 1 in
     let p8 = emit_flags_into(m, b, p7) in
     let p9 = sbuf_byte(b, sbuf_byte(b, p8, 125), 10) in
     let _w = write_all(1, b, p9) in _w & 0) :
  (cstr_eq(cmd, t + (lit_cmd_outline(t) & 0)) == 1 ||
   cstr_eq(cmd, t + (lit_cmd_slice(t) & 0)) == 1 ||
   cstr_eq(cmd, t + (lit_cmd_diagnose(t) & 0)) == 1 ||
   cstr_eq(cmd, t + (lit_cmd_repair(t) & 0)) == 1) ?
    (npos < 1 ? emit_err_lit(m, lit_err_cmd_file(b)) :
     (cstr_eq(cmd, t + (lit_cmd_slice(t) & 0)) == 1 && npos < 2) ? emit_err_lit(m, lit_err_slice_args(b)) :
     let p0 = lit_ok_true_pre(b) in
     let p1 = p0 + lit_mode_pre(b + p0) in
     let p2 = sbuf_byte(b, sbuf_raw(b, p1, cmd, cstr_len(cmd)), 34) in
     let p3 = sbuf_byte(b, p2, 44) in
     let p4 = p3 + lit_file_pre(b + p3) in
     let p5 = sbuf_jcstr(b, p4, rd_i64(pf, 168)) in
     let p6 = sbuf_byte(b, sbuf_byte(b, p5, 34), 44) in
     let p7 = p6 + lit_flags_pre(b + p6) - 1 in
     let p8 = emit_flags_into(m, b, p7) in
     let p9 = sbuf_byte(b, sbuf_byte(b, p8, 125), 10) in
     let _w = write_all(1, b, p9) in _w & 0) :
  (let p0 = lit_err_usage_pre(b) in
   let p1 = p0 + lit_err_unknown_cmd(b + p0) in
   let p2 = sbuf_jcstr(b, p1, cmd) in
   let p3 = p2 + lit_err_suf(b + p2) in
   let _w = write_all(2, b, p3) in 1 + (_w & 0));

// ---- resolve repo root from /proc/self/exe ----
effect(mmap, read)
fn find_last_slash_step(last:int, i:int, buf:int, n:int) -> int =
  i >= n ? last : (buf_byte(buf, i) == 47 ? i : last);

effect(mmap, read)
fn strip_n_dirs(buf:int, n:int) -> int =
  iterate(find_last_slash_step, n, -1, buf, n);

effect(mmap, read)
fn resolve_repo_root(m:int, out:int) -> int =
  let exe = o_pa(m) in
  let p = o_tmp(m) + 512 in
  let _pl = lit_proc_self_exe(p) in
  let r = sys_readlinkat(-100, p + (_pl & 0), exe, 511) in
  r <= 0 ? 0 :
  let _z0 = buf_set_byte(exe, r, 0) in
  // <repo>/selfhost-pure-gs/src-clusters/native-zero-cli/gs_native_zero_cli.elf -> strip 4 dirs
  let l1 = strip_n_dirs(exe, r + (_z0 & 0)) in
  let l2 = l1 > 0 ? strip_n_dirs(exe, l1) : -1 in
  let l3 = l2 > 0 ? strip_n_dirs(exe, l2) : -1 in
  let l4 = l3 > 0 ? strip_n_dirs(exe, l3) : -1 in
  l4 <= 0 ? 0 :
  let _c = mem_copy(out, exe, l4) in
  let _z = buf_set_byte(out, l4, 0) in
  l4 + ((_c + _z) & 0);

// ---- node bridge via fork + execve + wait4 ----
effect(mmap)
fn bridge_argv_step(acc:int, i:int, av:int, argc:int, base:int) -> int =
  let idx = 2 + i in
  idx >= argc ? acc :
  let _w = wr_i64(av, (base + i) * 8, cli_argv_ptr(idx)) in
  acc + (_w & 0);

effect(mmap, read, write, fork, execve, wait4, exit_group)
fn do_node_bridge(m:int, argc:int, mode_ptr:int) -> int =
  let repo = o_pb(m) in
  let rlen = resolve_repo_root(m, repo) in
  rlen <= 0 ? emit_err_lit(m, lit_err_repo_root(o_out(m))) :
  let _sl = lit_slash_src(repo + rlen) in
  let ns = o_nstr(m) in
  let nbin = ns in
  let _b0 = lit_node_bin(nbin) in
  let nf1 = ns + 64 in
  let _b1 = lit_node_flag1(nf1) in
  let nf2 = ns + 128 in
  let _b2 = lit_node_flag2(nf2) in
  let js = o_js(m) in
  let _js = lit_cli_js(js) in
  let av = o_nargv(m) in
  let _a0 = wr_i64(av, 0, nbin) in
  let _a1 = wr_i64(av, 8, nf1) in
  let _a2 = wr_i64(av, 16, nf2) in
  let _a3 = wr_i64(av, 24, js) in
  let _a4 = wr_i64(av, 32, repo) in
  let _a5 = wr_i64(av, 40, mode_ptr) in
  let rest = argc > 2 ? (argc - 2) : 0 in
  let cap_rest = rest > 80 ? 80 : rest in
  let _ar = iterate(bridge_argv_step, cap_rest, 0, av, argc, 6) in
  let _az = wr_i64(av, (6 + cap_rest) * 8, 0) in
  let dep = (_sl + _b0 + _b1 + _b2 + _js + _a0 + _a1 + _a2 + _a3 + _a4 + _a5 + _ar + _az) & 0 in
  let pid = sys_fork() + dep in
  pid < 0 ? emit_err_lit(m, lit_err_fork(o_out(m))) :
  pid == 0 ?
    (let _ex = sys_execve(nbin, av, cli_envp()) in
     let _em = emit_err_lit(m, lit_err_execve(o_out(m))) in
     sys_exit(127 + ((_ex + _em) & 0))) :
  (let wst = o_wst(m) in
   let wr = sys_wait4(pid, wst, 0, 0) in
   wr < 0 ? 1 :
   let st = rd_u32_le(wst, 0) in
   (st & 127) == 0 ? ((st >> 8) & 255) : 1);

// ---- selftest ----
effect(mmap, write)
fn do_selftest(m:int) -> int =
  let b = o_out(m) in
  let _w = write_all(1, b, lit_selftest_ok(b)) in
  0 + (_w & 0);

// ---- dep-audit (recursive getdents64 walk of .mjs files) ----
effect(mmap)
fn lit_da_hdr(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 123) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 99)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 104) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 109) + buf_set_byte(b, 7, 97)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 34) + buf_set_byte(b, 9, 58) + buf_set_byte(b, 10, 34) + buf_set_byte(b, 11, 103)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 115) + buf_set_byte(b, 13, 45) + buf_set_byte(b, 14, 99) + buf_set_byte(b, 15, 111)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 100) + buf_set_byte(b, 17, 101) + buf_set_byte(b, 18, 47) + buf_set_byte(b, 19, 122)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 114) + buf_set_byte(b, 22, 111) + buf_set_byte(b, 23, 45)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 100) + buf_set_byte(b, 25, 101) + buf_set_byte(b, 26, 112) + buf_set_byte(b, 27, 45)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 97) + buf_set_byte(b, 29, 117) + buf_set_byte(b, 30, 100) + buf_set_byte(b, 31, 105)) & 0 in
  let _k8 = (buf_set_byte(b, 32, 116) + buf_set_byte(b, 33, 45) + buf_set_byte(b, 34, 118) + buf_set_byte(b, 35, 49)) & 0 in
  let _k9 = (buf_set_byte(b, 36, 34) + buf_set_byte(b, 37, 44) + buf_set_byte(b, 38, 34) + buf_set_byte(b, 39, 116)) & 0 in
  let _k10 = (buf_set_byte(b, 40, 111) + buf_set_byte(b, 41, 116) + buf_set_byte(b, 42, 97) + buf_set_byte(b, 43, 108)) & 0 in
  let _k11 = (buf_set_byte(b, 44, 77) + buf_set_byte(b, 45, 106) + buf_set_byte(b, 46, 115) + buf_set_byte(b, 47, 70)) & 0 in
  let _k12 = (buf_set_byte(b, 48, 105) + buf_set_byte(b, 49, 108) + buf_set_byte(b, 50, 101) + buf_set_byte(b, 51, 115)) & 0 in
  let _k13 = (buf_set_byte(b, 52, 34) + buf_set_byte(b, 53, 58)) & 0 in
  54 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13) & 0);

effect(mmap)
fn lit_da_zd(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 122) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 68) + buf_set_byte(b, 7, 101)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 112) + buf_set_byte(b, 9, 70) + buf_set_byte(b, 10, 105) + buf_set_byte(b, 11, 108)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 115) + buf_set_byte(b, 14, 34) + buf_set_byte(b, 15, 58)) & 0 in
  16 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_da_ed(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 120)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 116) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 114) + buf_set_byte(b, 7, 110)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 97) + buf_set_byte(b, 9, 108) + buf_set_byte(b, 10, 68) + buf_set_byte(b, 11, 101)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 112) + buf_set_byte(b, 13, 70) + buf_set_byte(b, 14, 105) + buf_set_byte(b, 15, 108)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 101) + buf_set_byte(b, 17, 115) + buf_set_byte(b, 18, 34) + buf_set_byte(b, 19, 58)) & 0 in
  20 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_da_zdp(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 122) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 111) + buf_set_byte(b, 6, 68) + buf_set_byte(b, 7, 101)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 112) + buf_set_byte(b, 9, 80) + buf_set_byte(b, 10, 99) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 34) + buf_set_byte(b, 13, 58)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_da_szd(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 116)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 90) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 111)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 68) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 112) + buf_set_byte(b, 15, 70)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 105) + buf_set_byte(b, 17, 108) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 115)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 34) + buf_set_byte(b, 21, 58)) & 0 in
  22 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_da_szdp(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 115) + buf_set_byte(b, 3, 116)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 114) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 99) + buf_set_byte(b, 7, 116)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 90) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 114) + buf_set_byte(b, 11, 111)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 68) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 112) + buf_set_byte(b, 15, 80)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 99) + buf_set_byte(b, 17, 116) + buf_set_byte(b, 18, 34) + buf_set_byte(b, 19, 58)) & 0 in
  20 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_da_ebp(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 120)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 116) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 114) + buf_set_byte(b, 7, 110)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 97) + buf_set_byte(b, 9, 108) + buf_set_byte(b, 10, 66) + buf_set_byte(b, 11, 121)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 80) + buf_set_byte(b, 13, 97) + buf_set_byte(b, 14, 99) + buf_set_byte(b, 15, 107)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 97) + buf_set_byte(b, 17, 103) + buf_set_byte(b, 18, 101) + buf_set_byte(b, 19, 34)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 58)) & 0 in
  21 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_da_dbp(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 100) + buf_set_byte(b, 3, 121)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 110) + buf_set_byte(b, 5, 97) + buf_set_byte(b, 6, 109) + buf_set_byte(b, 7, 105)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 99) + buf_set_byte(b, 9, 66) + buf_set_byte(b, 10, 121) + buf_set_byte(b, 11, 80)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 97) + buf_set_byte(b, 13, 99) + buf_set_byte(b, 14, 107) + buf_set_byte(b, 15, 97)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 103) + buf_set_byte(b, 17, 101) + buf_set_byte(b, 18, 34) + buf_set_byte(b, 19, 58)) & 0 in
  20 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_da_rbp(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 113) + buf_set_byte(b, 5, 117) + buf_set_byte(b, 6, 105) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 66) + buf_set_byte(b, 10, 121) + buf_set_byte(b, 11, 80)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 97) + buf_set_byte(b, 13, 99) + buf_set_byte(b, 14, 107) + buf_set_byte(b, 15, 97)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 103) + buf_set_byte(b, 17, 101) + buf_set_byte(b, 18, 34) + buf_set_byte(b, 19, 58)) & 0 in
  20 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_da_ef(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 101) + buf_set_byte(b, 3, 120)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 116) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 114) + buf_set_byte(b, 7, 110)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 97) + buf_set_byte(b, 9, 108) + buf_set_byte(b, 10, 70) + buf_set_byte(b, 11, 105)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 108) + buf_set_byte(b, 13, 101) + buf_set_byte(b, 14, 115) + buf_set_byte(b, 15, 34)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 58)) & 0 in
  17 + ((_k0 + _k1 + _k2 + _k3 + _k4) & 0);

effect(mmap)
fn lit_da_def(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 100) + buf_set_byte(b, 3, 121)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 110) + buf_set_byte(b, 5, 97) + buf_set_byte(b, 6, 109) + buf_set_byte(b, 7, 105)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 99) + buf_set_byte(b, 9, 69) + buf_set_byte(b, 10, 120) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 114) + buf_set_byte(b, 14, 110) + buf_set_byte(b, 15, 97)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 108) + buf_set_byte(b, 17, 70) + buf_set_byte(b, 18, 105) + buf_set_byte(b, 19, 108)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 115) + buf_set_byte(b, 22, 34) + buf_set_byte(b, 23, 58)) & 0 in
  24 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_da_ref(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 44) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 114) + buf_set_byte(b, 3, 101)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 113) + buf_set_byte(b, 5, 117) + buf_set_byte(b, 6, 105) + buf_set_byte(b, 7, 114)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 101) + buf_set_byte(b, 9, 69) + buf_set_byte(b, 10, 120) + buf_set_byte(b, 11, 116)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 101) + buf_set_byte(b, 13, 114) + buf_set_byte(b, 14, 110) + buf_set_byte(b, 15, 97)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 108) + buf_set_byte(b, 17, 70) + buf_set_byte(b, 18, 105) + buf_set_byte(b, 19, 108)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 101) + buf_set_byte(b, 21, 115) + buf_set_byte(b, 22, 34) + buf_set_byte(b, 23, 58)) & 0 in
  24 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5) & 0);

effect(mmap)
fn lit_da_file_k(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 123) + buf_set_byte(b, 1, 34) + buf_set_byte(b, 2, 102) + buf_set_byte(b, 3, 105)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 108) + buf_set_byte(b, 5, 101) + buf_set_byte(b, 6, 34) + buf_set_byte(b, 7, 58)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 34)) & 0 in
  9 + ((_k0 + _k1 + _k2) & 0);

effect(mmap)
fn lit_da_pkgs_k(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 34) + buf_set_byte(b, 1, 44) + buf_set_byte(b, 2, 34) + buf_set_byte(b, 3, 112)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 97) + buf_set_byte(b, 5, 99) + buf_set_byte(b, 6, 107) + buf_set_byte(b, 7, 97)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 103) + buf_set_byte(b, 9, 101) + buf_set_byte(b, 10, 115) + buf_set_byte(b, 11, 34)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 58) + buf_set_byte(b, 13, 91)) & 0 in
  14 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_da_err_inv(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 105) + buf_set_byte(b, 1, 110) + buf_set_byte(b, 2, 118) + buf_set_byte(b, 3, 97)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 108) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 100) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 114) + buf_set_byte(b, 10, 99) + buf_set_byte(b, 11, 95)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 100) + buf_set_byte(b, 13, 105) + buf_set_byte(b, 14, 114)) & 0 in
  15 + ((_k0 + _k1 + _k2 + _k3) & 0);

effect(mmap)
fn lit_da_err_open(b:int) -> int =
  let _k0 = (buf_set_byte(b, 0, 115) + buf_set_byte(b, 1, 114) + buf_set_byte(b, 2, 99) + buf_set_byte(b, 3, 95)) & 0 in
  let _k1 = (buf_set_byte(b, 4, 100) + buf_set_byte(b, 5, 105) + buf_set_byte(b, 6, 114) + buf_set_byte(b, 7, 95)) & 0 in
  let _k2 = (buf_set_byte(b, 8, 111) + buf_set_byte(b, 9, 112) + buf_set_byte(b, 10, 101) + buf_set_byte(b, 11, 110)) & 0 in
  let _k3 = (buf_set_byte(b, 12, 95) + buf_set_byte(b, 13, 102) + buf_set_byte(b, 14, 97) + buf_set_byte(b, 15, 105)) & 0 in
  let _k4 = (buf_set_byte(b, 16, 108) + buf_set_byte(b, 17, 101) + buf_set_byte(b, 18, 100) + buf_set_byte(b, 19, 95)) & 0 in
  let _k5 = (buf_set_byte(b, 20, 111) + buf_set_byte(b, 21, 114) + buf_set_byte(b, 22, 95) + buf_set_byte(b, 23, 115)) & 0 in
  let _k6 = (buf_set_byte(b, 24, 121) + buf_set_byte(b, 25, 109) + buf_set_byte(b, 26, 108) + buf_set_byte(b, 27, 105)) & 0 in
  let _k7 = (buf_set_byte(b, 28, 110) + buf_set_byte(b, 29, 107)) & 0 in
  30 + ((_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7) & 0);

effect(mmap)
fn da_out(m:int) -> int = m + 4456448;
effect(mmap)
fn da_hdr(m:int) -> int = m + 4718592;
effect(mmap)
fn da_dirs(m:int) -> int = m + 4722688;
effect(mmap)
fn da_files(m:int) -> int = m + 4755456;
effect(mmap)
fn da_hst(m:int) -> int = m + 4886528;
effect(mmap)
fn da_hdy(m:int) -> int = m + 4902912;
effect(mmap)
fn da_hrq(m:int) -> int = m + 4919296;
effect(mmap)
fn da_est(m:int) -> int = m + 4935680;
effect(mmap)
fn da_edy(m:int) -> int = m + 5459968;
effect(mmap)
fn da_erq(m:int) -> int = m + 5984256;
effect(mmap)
fn da_pst(m:int) -> int = m + 6508544;
effect(mmap)
fn da_pdy(m:int) -> int = m + 6512640;
effect(mmap)
fn da_prq(m:int) -> int = m + 6516736;
effect(mmap)
fn da_dent(m:int) -> int = m + 6520832;

effect(mmap)
fn is_mjs_name(p:int, n:int) -> int =
  n >= 4 && buf_byte(p, n - 4) == 46 && buf_byte(p, n - 3) == 109 &&
  buf_byte(p, n - 2) == 106 && buf_byte(p, n - 1) == 115 ? 1 : 0;

effect(mmap)
fn cstr_cmp_step(res:int, i:int, a:int, b:int) -> int =
  res != 0 ? res :
  let ca = buf_byte(a, i) in
  let cb = buf_byte(b, i) in
  ca < cb ? -1 : ca > cb ? 1 : ca == 0 ? 0 : 0;

effect(mmap)
fn cstr_cmp(a:int, b:int) -> int =
  iterate(cstr_cmp_step, 512, 0, a, b);

effect(mmap)
fn cstr_copy_to(dst:int, src:int, maxn:int) -> int =
  let n = cstr_len(src) in
  let k = n < maxn ? n : maxn - 1 in
  let _c = mem_copy(dst, src, k) in
  let _z = buf_set_byte(dst, k, 0) in
  k + ((_c + _z) & 0);

effect(mmap)
fn da_join_path(dst:int, dir_p:int, name_p:int) -> int =
  let dl = cstr_len(dir_p) in
  let nl = cstr_len(name_p) in
  let need_sl = (dl > 0 && buf_byte(dir_p, dl - 1) == 47) ? 0 : 1 in
  (dl + need_sl + nl >= 510) ? -1 :
  let _c1 = mem_copy(dst, dir_p, dl) in
  let p1 = need_sl == 1 ? sbuf_byte(dst, dl, 47) : dl in
  let _c2 = mem_copy(dst + p1, name_p, nl) in
  let _z = buf_set_byte(dst, p1 + nl, 0) in
  p1 + nl + ((_c1 + _c2 + _z) & 0);

effect(mmap)
fn da_pset_has_step(found:int, i:int, base:int, pkg:int) -> int =
  found == 1 ? 1 : (cstr_eq(base + i * 64, pkg) == 1 ? 1 : 0);

effect(mmap)
fn da_pset_add(m:int, base:int, cnt_off:int, pkg:int) -> int =
  let h = da_hdr(m) in
  let cnt = rd_i64(h, cnt_off) in
  cnt >= 24 ? 0 :
  let has = cnt > 0 ? iterate(da_pset_has_step, cnt, 0, base, pkg) : 0 in
  has == 1 ? 0 :
  let _c = cstr_copy_to(base + cnt * 64, pkg, 64) in
  let _w = wr_i64(h, cnt_off, cnt + 1) in
  1 + ((_c + _w) & 0);

effect(mmap)
fn da_hist_find_step(idx:int, i:int, base:int, pkg:int) -> int =
  idx >= 0 ? idx : (cstr_eq(base + i * 128, pkg) == 1 ? i : -1);

effect(mmap)
fn da_hist_inc(m:int, base:int, cnt_off:int, pkg:int) -> int =
  let h = da_hdr(m) in
  let cnt = rd_i64(h, cnt_off) in
  let idx = cnt > 0 ? iterate(da_hist_find_step, cnt, -1, base, pkg) : -1 in
  idx >= 0 ?
    (let cur = rd_i64(base + idx * 128, 120) in
     wr_i64(base + idx * 128, 120, cur + 1) & 0) :
  cnt >= 128 ? 0 :
    (let _c = cstr_copy_to(base + cnt * 128, pkg, 120) in
     let _w1 = wr_i64(base + cnt * 128, 120, 1) in
     let _w2 = wr_i64(h, cnt_off, cnt + 1) in
     (_c + _w1 + _w2) & 0);

effect(mmap)
fn da_ext_add(m:int, base:int, cnt_off:int, rel:int, pbase:int, n_pkg:int) -> int =
  let h = da_hdr(m) in
  let idx = rd_i64(h, cnt_off) in
  idx >= 256 ? 0 :
  let rec = base + idx * 2048 in
  let _c = cstr_copy_to(rec, rel, 256) in
  let _w = wr_i64(rec, 256, n_pkg) in
  let _cp = mem_copy(rec + 264, pbase, n_pkg * 64) in
  let _w2 = wr_i64(h, cnt_off, idx + 1) in
  (_c + _w + _cp + _w2) & 0;

effect(mmap)
fn da_scan_step(acc:int, i:int, m:int, buf:int, n:int) -> int =
  let c0 = buf_byte(buf, i) in
  let tmp = o_pa(m) in
  (c0 == 102 && i + 6 < n &&
   buf_byte(buf, i + 1) == 114 && buf_byte(buf, i + 2) == 111 && buf_byte(buf, i + 3) == 109) ?
    (let p = iterate(skip_ws_step, 16, i + 4, buf, n) in
     let q = p < n ? buf_byte(buf, p) : 0 in
     (q == 34 || q == 39) ?
       (let e = iterate(find_quote_end_step, 128, -1, buf + p + 1, n - p - 1, q) in
        (e > 0 && extract_pkg_into(buf + p + 1, e, tmp) > 0) ?
          (acc + (da_pset_add(m, da_pst(m), 80, tmp) & 0)) : acc) : acc) :
  (c0 == 105 && i + 9 < n &&
   buf_byte(buf, i + 1) == 109 && buf_byte(buf, i + 2) == 112 &&
   buf_byte(buf, i + 3) == 111 && buf_byte(buf, i + 4) == 114 &&
   buf_byte(buf, i + 5) == 116 && buf_byte(buf, i + 6) == 40) ?
    (let p = iterate(skip_ws_step, 16, i + 7, buf, n) in
     let q = p < n ? buf_byte(buf, p) : 0 in
     (q == 34 || q == 39) ?
       (let e = iterate(find_quote_end_step, 128, -1, buf + p + 1, n - p - 1, q) in
        (e > 0 && extract_pkg_into(buf + p + 1, e, tmp) > 0) ?
          (acc + (da_pset_add(m, da_pdy(m), 88, tmp) & 0)) : acc) : acc) :
  (c0 == 114 && i + 10 < n &&
   buf_byte(buf, i + 1) == 101 && buf_byte(buf, i + 2) == 113 &&
   buf_byte(buf, i + 3) == 117 && buf_byte(buf, i + 4) == 105 &&
   buf_byte(buf, i + 5) == 114 && buf_byte(buf, i + 6) == 101 &&
   buf_byte(buf, i + 7) == 40) ?
    (let p = iterate(skip_ws_step, 16, i + 8, buf, n) in
     let q = p < n ? buf_byte(buf, p) : 0 in
     (q == 34 || q == 39) ?
       (let e = iterate(find_quote_end_step, 128, -1, buf + p + 1, n - p - 1, q) in
        (e > 0 && extract_pkg_into(buf + p + 1, e, tmp) > 0) ?
          (acc + (da_pset_add(m, da_prq(m), 96, tmp) & 0)) : acc) : acc) :
  acc;

effect(mmap)
fn da_dent_step(off:int, _i:int, m:int, dlen:int, dir_ptr:int) -> int =
  off >= dlen ? off :
  let dent = da_dent(m) in
  let reclen = rd_u16_le(dent, off + 16) in
  reclen <= 0 ? dlen :
  let d_type = buf_byte(dent, off + 18) in
  let name = dent + off + 19 in
  let nlen = cstr_len(name) in
  let next_off = off + reclen in
  (nlen == 0 || (nlen == 1 && buf_byte(name, 0) == 46) ||
   (nlen == 2 && buf_byte(name, 0) == 46 && buf_byte(name, 1) == 46)) ? next_off :
  let h = da_hdr(m) in
  let jp = o_pb(m) in
  let jlen = da_join_path(jp, dir_ptr, name) in
  jlen < 0 ? next_off :
  d_type == 4 ?
    (let tail = rd_i64(h, 120) in
     tail >= 64 ? next_off :
     let _c = cstr_copy_to(da_dirs(m) + tail * 512, jp, 512) in
     let _w = wr_i64(h, 120, tail + 1) in
     next_off + ((_c + _w) & 0)) :
  (d_type == 8 && is_mjs_name(name, nlen) == 1) ?
    (let nf = rd_i64(h, 0) in
     nf >= 512 ? next_off :
     let _c = cstr_copy_to(da_files(m) + nf * 256, jp, 256) in
     let _w = wr_i64(h, 0, nf + 1) in
     next_off + ((_c + _w) & 0)) :
  next_off;

effect(mmap, openat, read, close)
fn da_walk_step(acc:int, _i:int, m:int) -> int =
  let h = da_hdr(m) in
  let head = rd_i64(h, 112) in
  let tail = rd_i64(h, 120) in
  head >= tail ? acc :
  let dir_ptr = da_dirs(m) + head * 512 in
  let _wh = wr_i64(h, 112, head + 1) in
  let fd = sys_openat(-100, dir_ptr, 196608, 0) in
  fd < 0 ? (acc + (_wh & 0)) :
  let dlen = sys_getdents64(fd, da_dent(m), 65536) in
  let _cl = sys_close(fd) in
  let _dw = dlen > 0 ? iterate(da_dent_step, 1024, 0, m, dlen, dir_ptr) : 0 in
  acc + ((_wh + _cl + _dw) & 0);

effect(mmap)
fn da_hist_inc_all_step(acc:int, j:int, m:int, hbase:int, hcnt_off:int, pbase:int) -> int =
  acc + (da_hist_inc(m, hbase, hcnt_off, pbase + j * 64) & 0);

effect(mmap)
fn da_sort_files_inner(acc:int, j:int, files:int, i:int) -> int =
  let a = files + i * 256 in
  let b = files + (i + 1 + j) * 256 in
  cstr_cmp(a, b) > 0 ?
    (let tmp = files + 511 * 256 in
     let _c1 = mem_copy(tmp, a, 256) in
     let _c2 = mem_copy(a, b, 256) in
     let _c3 = mem_copy(b, tmp, 256) in
     acc + ((_c1 + _c2 + _c3) & 0)) : acc;

effect(mmap)
fn da_sort_files_outer(acc:int, i:int, files:int, n:int) -> int =
  let rem = n - 1 - i in
  rem <= 0 ? acc :
  acc + (iterate(da_sort_files_inner, rem, 0, files, i) & 0);

effect(mmap, openat, read, close, fstat)
fn da_proc_file_step(acc:int, i:int, m:int, abs_src:int) -> int =
  let h = da_hdr(m) in
  let fpath = da_files(m) + i * 256 in
  let got = read_file_nofollow(m, fpath) in
  got < 0 ? acc :
  let src_len = rd_i64(h, 104) in
  let rel = (cstr_prefix(fpath, abs_src) == 1 && buf_byte(fpath, src_len) == 47) ? (fpath + src_len + 1) : fpath in
  let _w0 = wr_i64(h, 80, 0) in
  let _w1 = wr_i64(h, 88, 0) in
  let _w2 = wr_i64(h, 96, 0) in
  let _sc = got > 0 ? iterate(da_scan_step, got, 0, m, o_fbuf(m), got) : 0 in
  let n_st = rd_i64(h, 80) in
  let n_dy = rd_i64(h, 88) in
  let n_rq = rd_i64(h, 96) in
  let _z = n_st == 0 ?
    (wr_i64(h, 8, rd_i64(h, 8) + 1) & 0) :
    ((wr_i64(h, 16, rd_i64(h, 16) + 1) +
      da_ext_add(m, da_est(m), 56, rel, da_pst(m), n_st) +
      iterate(da_hist_inc_all_step, n_st, 0, m, da_hst(m), 32, da_pst(m))) & 0) in
  let _d = n_dy > 0 ?
    ((da_ext_add(m, da_edy(m), 64, rel, da_pdy(m), n_dy) +
      iterate(da_hist_inc_all_step, n_dy, 0, m, da_hdy(m), 40, da_pdy(m))) & 0) : 0 in
  let _r = n_rq > 0 ?
    ((da_ext_add(m, da_erq(m), 72, rel, da_prq(m), n_rq) +
      iterate(da_hist_inc_all_step, n_rq, 0, m, da_hrq(m), 48, da_prq(m))) & 0) : 0 in
  let _s = (n_st == 0 && n_dy == 0 && n_rq == 0) ?
    (wr_i64(h, 24, rd_i64(h, 24) + 1) & 0) : 0 in
  acc + ((_w0 + _w1 + _w2 + _sc + _z + _d + _r + _s) & 0);

effect(mmap)
fn sb_pct1(dst:int, pos:int, num:int, den:int, tmp:int) -> int =
  den == 0 ? sbuf_u64(dst, pos, 100, tmp) :
  let tenths = (num * 1000 + (den / 2)) / den in
  let whole = tenths / 10 in
  let frac = tenths % 10 in
  let p1 = sbuf_u64(dst, pos, whole, tmp) in
  frac == 0 ? p1 :
  let p2 = sbuf_byte(dst, p1, 46) in
  sbuf_byte(dst, p2, 48 + frac);

effect(mmap)
fn da_emit_hist_step(pos:int, i:int, hbase:int, tmp:int, out:int) -> int =
  let p0 = i > 0 ? sbuf_byte(out, pos, 44) : pos in
  let p1 = sbuf_byte(out, p0, 34) in
  let p2 = sbuf_jcstr(out, p1, hbase + i * 128) in
  let p3 = sbuf_byte(out, p2, 34) in
  let p4 = sbuf_byte(out, p3, 58) in
  sbuf_u64(out, p4, rd_i64(hbase + i * 128, 120), tmp);

effect(mmap)
fn da_emit_hist(out:int, pos:int, hbase:int, cnt:int, tmp:int) -> int =
  let p0 = sbuf_byte(out, pos, 123) in
  let p1 = cnt > 0 ? iterate(da_emit_hist_step, cnt, p0, hbase, tmp, out) : p0 in
  sbuf_byte(out, p1, 125);

effect(mmap)
fn da_emit_pkg_step(pos:int, j:int, rec:int, out:int) -> int =
  let p0 = j > 0 ? sbuf_byte(out, pos, 44) : pos in
  let p1 = sbuf_byte(out, p0, 34) in
  let p2 = sbuf_jcstr(out, p1, rec + 264 + j * 64) in
  sbuf_byte(out, p2, 34);

effect(mmap)
fn da_emit_ext_step(pos:int, i:int, ebase:int, out:int) -> int =
  let rec = ebase + i * 2048 in
  let p0 = i > 0 ? sbuf_byte(out, pos, 44) : pos in
  let p1 = p0 + lit_da_file_k(out + p0) in
  let p2 = sbuf_jcstr(out, p1, rec) in
  let p3 = p2 + lit_da_pkgs_k(out + p2) in
  let np = rd_i64(rec, 256) in
  let p4 = np > 0 ? iterate(da_emit_pkg_step, np, p3, rec, out) : p3 in
  let p5 = sbuf_byte(out, p4, 93) in
  sbuf_byte(out, p5, 125);

effect(mmap)
fn da_emit_ext(out:int, pos:int, ebase:int, cnt:int) -> int =
  let p0 = sbuf_byte(out, pos, 91) in
  let p1 = cnt > 0 ? iterate(da_emit_ext_step, cnt, p0, ebase, out) : p0 in
  sbuf_byte(out, p1, 93);

effect(mmap, openat, read, write, close, fstat)
fn do_dep_audit(m:int, dir_path:int) -> int =
  let abs_src = o_nstr(m) in
  let sl = path_norm_copy(abs_src, dir_path) in
  sl <= 0 ? emit_err_lit(m, lit_da_err_inv(o_out(m))) :
  let fd0 = sys_openat(-100, abs_src, 196608, 0) in
  fd0 < 0 ? emit_err_lit(m, lit_da_err_open(o_out(m))) :
  let _c0 = sys_close(fd0) in
  let h = da_hdr(m) in
  let _hz = mem_zero(h, 256) in
  let _sl = wr_i64(h, 104, sl) in
  let _dq = cstr_copy_to(da_dirs(m), abs_src, 512) in
  let _dt = wr_i64(h, 120, 1) in
  let _wk = iterate(da_walk_step, 64, 0, m) in
  let nf = rd_i64(h, 0) in
  let _sf = nf > 1 ? iterate(da_sort_files_outer, nf - 1, 0, da_files(m), nf) : 0 in
  let _pf = nf > 0 ? iterate(da_proc_file_step, nf, 0, m, abs_src) : 0 in
  let out = da_out(m) in
  let tmp = o_tmp(m) in
  let zero_cnt = rd_i64(h, 8) in
  let ext_cnt = rd_i64(h, 16) in
  let strict_cnt = rd_i64(h, 24) in
  let p0 = lit_da_hdr(out) in
  let p1 = sbuf_u64(out, p0, nf, tmp) in
  let p2 = p1 + lit_da_zd(out + p1) in
  let p3 = sbuf_u64(out, p2, zero_cnt, tmp) in
  let p4 = p3 + lit_da_ed(out + p3) in
  let p5 = sbuf_u64(out, p4, ext_cnt, tmp) in
  let p6 = p5 + lit_da_zdp(out + p5) in
  let p7 = sb_pct1(out, p6, zero_cnt, nf, tmp) in
  let p8 = p7 + lit_da_szd(out + p7) in
  let p9 = sbuf_u64(out, p8, strict_cnt, tmp) in
  let p10 = p9 + lit_da_szdp(out + p9) in
  let p11 = sb_pct1(out, p10, strict_cnt, nf, tmp) in
  let p12 = p11 + lit_da_ebp(out + p11) in
  let p13 = da_emit_hist(out, p12, da_hst(m), rd_i64(h, 32), tmp) in
  let p14 = p13 + lit_da_dbp(out + p13) in
  let p15 = da_emit_hist(out, p14, da_hdy(m), rd_i64(h, 40), tmp) in
  let p16 = p15 + lit_da_rbp(out + p15) in
  let p17 = da_emit_hist(out, p16, da_hrq(m), rd_i64(h, 48), tmp) in
  let p18 = p17 + lit_da_ef(out + p17) in
  let p19 = da_emit_ext(out, p18, da_est(m), rd_i64(h, 56)) in
  let p20 = p19 + lit_da_def(out + p19) in
  let p21 = da_emit_ext(out, p20, da_edy(m), rd_i64(h, 64)) in
  let p22 = p21 + lit_da_ref(out + p21) in
  let p23 = da_emit_ext(out, p22, da_erq(m), rd_i64(h, 72)) in
  let p24 = sbuf_byte(out, p23, 125) in
  let p25 = sbuf_byte(out, p24, 10) in
  let _dep = (_c0 + _hz + _sl + _dq + _dt + _wk + _sf + _pf) & 0 in
  let _w = write_all(1, out, p25 + _dep) in
  0 + (_w & 0);

// ---- main ----
effect(mmap, openat, read, write, close, fstat, mkdirat, fchmod, fork, execve, wait4, exit_group)
fn main(argc_in:int) -> int =
  let m = sys_mmap_rw(12582912) in
  m <= 0 ? sys_exit(1) :
  let argc = cli_argc() in
  argc < 2 ? sys_exit(do_usage(m)) :
  let t = o_tmp(m) in
  let sub = cli_argv_ptr(1) in
  cstr_eq(sub, t + (lit_cmd_selftest(t) & 0)) == 1 ? sys_exit(do_selftest(m)) :
  (cstr_eq(sub, t + (lit_cmd_help(t) & 0)) == 1 ||
   cstr_eq(sub, t + (lit_cmd_hhelp(t) & 0)) == 1 ||
   cstr_eq(sub, t + (lit_cmd_h(t) & 0)) == 1) ? sys_exit(do_usage(m)) :
  cstr_eq(sub, t + (lit_cmd_parse_flags(t) & 0)) == 1 ?
    (let pf_rc = parse_flags(m, argc, 2) in
     pf_rc < 0 ? sys_exit(emit_pf_err(m, pf_rc)) :
     let b = o_out(m) in
     let p0 = lit_ok_true_pre(b) in
     let p1 = p0 + lit_flags_pre(b + p0) - 1 in
     let p2 = emit_flags_into(m, b, p1) in
     let p3 = sbuf_byte(b, p2, 44) in
     let p4 = p3 + lit_pos_pre(b + p3) - 1 in
     let p5 = emit_pos_into(m, b, p4) in
     let p6 = sbuf_byte(b, sbuf_byte(b, p5, 125), 10) in
     let _w = write_all(1, b, p6) in
     sys_exit(_w & 0)) :
  cstr_eq(sub, t + (lit_cmd_dispatch(t) & 0)) == 1 ? sys_exit(do_dispatch(m, argc)) :
  cstr_eq(sub, t + (lit_cmd_check_dist_out(t) & 0)) == 1 ?
    (argc < 4 ? sys_exit(emit_err_lit(m, lit_err_check_args(o_out(m)))) :
     sys_exit(do_check_dist_out(m, cli_argv_ptr(2), cli_argv_ptr(3)))) :
  cstr_eq(sub, t + (lit_cmd_extract_pkg(t) & 0)) == 1 ?
    (argc < 3 ? sys_exit(emit_err_lit(m, lit_err_extract_args(o_out(m)))) :
     sys_exit(do_extract_pkg(m, cli_argv_ptr(2)))) :
  cstr_eq(sub, t + (lit_cmd_audit_file(t) & 0)) == 1 ?
    (argc < 3 ? sys_exit(emit_err_lit(m, lit_err_audit_args(o_out(m)))) :
     sys_exit(do_audit_file(m, cli_argv_ptr(2)))) :
  cstr_eq(sub, t + (lit_cmd_elf_audit(t) & 0)) == 1 ?
    (argc < 3 ? sys_exit(emit_err_lit(m, lit_err_elf_args(o_out(m)))) :
     sys_exit(do_elf_audit(m, cli_argv_ptr(2)))) :
  cstr_eq(sub, t + (lit_cmd_dep_audit(t) & 0)) == 1 ?
    (let tgt = argc >= 3 ? cli_argv_ptr(2) : (t + 512 + (lit_dep_src(t + 512) & 0)) in
     sys_exit(do_dep_audit(m, tgt))) :
  cstr_eq(sub, t + (lit_cmd_pack_zero_dist(t) & 0)) == 1 ?
    (let pf_rc = parse_flags(m, argc, 2) in
     (pf_rc < 0 || rd_i64(o_pf(m), 160) < 1) ? sys_exit(emit_err_lit(m, lit_err_pack_args(o_out(m)))) :
     sys_exit(do_check_dist_out(m, rd_i64(o_pf(m), 168), t + 512 + (lit_dep_src(t + 512) & 0)))) :
  (cstr_eq(sub, t + (lit_cmd_compile_elf(t) & 0)) == 1 ||
   cstr_eq(sub, t + (lit_cmd_compile_http_elf(t) & 0)) == 1 ||
   cstr_eq(sub, t + (lit_cmd_audit(t) & 0)) == 1 ||
   cstr_eq(sub, t + (lit_cmd_diagnose(t) & 0)) == 1 ||
   cstr_eq(sub, t + (lit_cmd_outline(t) & 0)) == 1 ||
   cstr_eq(sub, t + (lit_cmd_slice(t) & 0)) == 1 ||
   cstr_eq(sub, t + (lit_cmd_repair(t) & 0)) == 1 ||
   cstr_eq(sub, t + (lit_cmd_mcp(t) & 0)) == 1) ?
    (cstr_eq(sub, t + (lit_cmd_mcp(t) & 0)) == 1 ? sys_exit(do_node_bridge(m, argc, sub)) :
     let pf_rc = parse_flags(m, argc, 2) in
     pf_rc < 0 ? sys_exit(emit_pf_err(m, pf_rc)) :
     let npos = rd_i64(o_pf(m), 160) in
     ((cstr_eq(sub, t + (lit_cmd_compile_elf(t) & 0)) == 1 || cstr_eq(sub, t + (lit_cmd_compile_http_elf(t) & 0)) == 1) && npos < 2) ?
       sys_exit(emit_err_lit(m, lit_err_compile_args(o_out(m)))) :
     ((cstr_eq(sub, t + (lit_cmd_diagnose(t) & 0)) == 1 || cstr_eq(sub, t + (lit_cmd_outline(t) & 0)) == 1 ||
       cstr_eq(sub, t + (lit_cmd_slice(t) & 0)) == 1 || cstr_eq(sub, t + (lit_cmd_repair(t) & 0)) == 1) && npos < 1) ?
       sys_exit(emit_err_lit(m, lit_err_cmd_file(o_out(m)))) :
     (cstr_eq(sub, t + (lit_cmd_slice(t) & 0)) == 1 && npos < 2) ?
       sys_exit(emit_err_lit(m, lit_err_slice_args(o_out(m)))) :
     sys_exit(do_node_bridge(m, argc, sub))) :
  (let _w = write_all(2, o_out(m), lit_err_unknown_sub(o_out(m))) in
   sys_exit(1 + (_w & 0)));
