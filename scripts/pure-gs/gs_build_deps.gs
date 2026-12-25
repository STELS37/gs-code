// Pure-GS zero-libc topological import resolver for gs-build.sh (zero recursion).
// Usage: gs_build_deps.elf <root_dir> <manifest.tsv> <entry_canon>

fn rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;

fn rd_u64(b:int, off:int) -> int =
  rd_u32(b, off) + rd_u32(b, off + 4) * 4294967296;

fn wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v % 256) in
  let w1 = buf_set_byte(b, off + 1, (v / 256) % 256) in
  let w2 = buf_set_byte(b, off + 2, (v / 65536) % 256) in
  let w3 = buf_set_byte(b, off + 3, (v / 16777216) % 256) in
  w0 + w1 + w2 + w3;

fn is_ws(c:int) -> int =
  (c == 32 || c == 9 || c == 13) ? 1 : 0;

fn cstr_len_step(acc:int, k:int, p:int) -> int =
  let done = acc / 65536 in
  let n = acc % 65536 in
  done == 1 ? acc :
  buf_byte(p, n) == 0 ? (65536 + n) : (n + 1);

fn cstr_len(p:int) -> int =
  (iterate(cstr_len_step, 4096, 0, p)) % 65536;

fn copy_cstr_step(acc:int, k:int, b:int) -> int =
  let dst = rd_u32(b, 296) in
  let n = rd_u32(b, 300) in
  let aidx = rd_u32(b, 304) in
  let src = cli_argv_ptr(aidx) in
  k < n ? buf_set_byte(b, dst + k, buf_byte(src, k)) : 0;

fn copy_argv_to(b:int, aidx:int, dst:int) -> int =
  let p = cli_argv_ptr(aidx) in
  let n = cstr_len(p) in
  let cn = n > 1020 ? 1020 : n in
  let u0 = wr_u32(b, 296, dst) in
  let u1 = wr_u32(b, 300, cn) in
  let u2 = wr_u32(b, 304, aidx) in
  let r = iterate(copy_cstr_step, cn + (u0 + u1 + u2) * 0, 0, b) in
  let z = buf_set_byte(b, dst + cn, 0) in
  cn + (r + z) * 0;

fn copy_bb_step(acc:int, k:int, b:int) -> int =
  let dst = rd_u32(b, 296) in
  let src = rd_u32(b, 300) in
  buf_set_byte(b, dst + k, buf_byte(b, src + k));

fn copy_bb(b:int, dst:int, src:int, len:int) -> int =
  let u0 = wr_u32(b, 296, dst) in
  let u1 = wr_u32(b, 300, src) in
  iterate(copy_bb_step, len + (u0 + u1) * 0, 0, b);

fn pool_intern(b:int, src:int, len:int) -> int =
  let off = rd_u32(b, 268) in
  let base = 458752 in
  (off + len + 4 > 589824) ? (0 - 1) :
  let c = copy_bb(b, base + off, src, len) in
  let z = buf_set_byte(b, base + off + len, 0) in
  let u = wr_u32(b, 268, off + len + 1 + (c + z) * 0) in
  (base + off) + u * 0;

fn eq_bb_step(acc:int, k:int, b:int) -> int =
  acc == 0 ? 0 :
  let a = rd_u32(b, 296) in
  let c = rd_u32(b, 300) in
  buf_byte(b, a + k) == buf_byte(b, c + k) ? 1 : 0;

fn eq_bb(b:int, a:int, alen:int, c:int, clen:int) -> int =
  alen != clen ? 0 :
  alen == 0 ? 1 :
  let u0 = wr_u32(b, 296, a) in
  let u1 = wr_u32(b, 300, c) in
  iterate(eq_bb_step, alen + (u0 + u1) * 0, 1, b);

fn is_std_prefix(b:int, off:int, len:int) -> int =
  (len >= 4 &&
   buf_byte(b, off) == 115 &&
   buf_byte(b, off + 1) == 116 &&
   buf_byte(b, off + 2) == 100 &&
   buf_byte(b, off + 3) == 47) ? 1 : 0;

// Normalize path at b+tmp_off (len bytes) into b+4096, returns normalized length.
fn norm_seg_scan_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let endp = rd_u32(b, 308) in
  let src = rd_u32(b, 296) in
  (p < endp && buf_byte(b, src + p) != 47) ? (p + 1) : (1048576 + p);

fn norm_skip_slash_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let endp = rd_u32(b, 308) in
  let src = rd_u32(b, 296) in
  (p < endp && buf_byte(b, src + p) == 47) ? (p + 1) : (1048576 + p);

fn norm_parse_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let p1 = (iterate(norm_skip_slash_step, 1024, p, b)) % 1048576 in
  let endp = rd_u32(b, 308) in
  p1 >= endp ? (1048576 + p1) :
  let p2 = (iterate(norm_seg_scan_step, 1024, p1, b)) % 1048576 in
  let slen = p2 - p1 in
  let src = rd_u32(b, 296) in
  let is_dot = (slen == 1 && buf_byte(b, src + p1) == 46) ? 1 : 0 in
  let is_dotdot = (slen == 2 && buf_byte(b, src + p1) == 46 && buf_byte(b, src + p1 + 1) == 46) ? 1 : 0 in
  let top = rd_u32(b, 300) in
  let u = is_dot == 1 ? 0 :
          is_dotdot == 1 ? (top > 0 ? wr_u32(b, 300, top - 1) : 0) :
          top < 64 ? (
            let w0 = wr_u32(b, 8192 + top * 8, src + p1) in
            let w1 = wr_u32(b, 8192 + top * 8 + 4, slen) in
            wr_u32(b, 300, top + 1 + (w0 + w1) * 0)
          ) : 0 in
  p2 + u * 0;

fn norm_emit_step(acc:int, i:int, b:int) -> int =
  let seg_src = rd_u32(b, 8192 + i * 8) in
  let seg_len = rd_u32(b, 8192 + i * 8 + 4) in
  let ws = buf_set_byte(b, 4096 + acc, 47) in
  let c = copy_bb(b, 4096 + acc + 1, seg_src, seg_len) in
  acc + 1 + seg_len + (ws + c) * 0;

fn norm_path(b:int, src:int, len:int) -> int =
  let u0 = wr_u32(b, 296, src) in
  let u1 = wr_u32(b, 300, 0) in
  let u2 = wr_u32(b, 308, len) in
  let r0 = iterate(norm_parse_step, 128 + (u0 + u1 + u2) * 0, 0, b) in
  let top = rd_u32(b, 300 + r0 * 0) in
  top == 0 ? (
    let w0 = buf_set_byte(b, 4096, 47) in
    let w1 = buf_set_byte(b, 4097, 0) in
    1 + (w0 + w1) * 0
  ) : (
    let out_len = iterate(norm_emit_step, top, 0, b) in
    let z = buf_set_byte(b, 4096 + out_len, 0) in
    out_len + z * 0
  );

// dirname_of(b+src, len) -> writes into b+6144, returns len
fn dirname_scan_step(acc:int, k:int, b:int) -> int =
  let src = rd_u32(b, 296) in
  buf_byte(b, src + k) == 47 ? k : acc;

fn dirname_of(b:int, src:int, len:int) -> int =
  let u0 = wr_u32(b, 296, src) in
  let last = iterate(dirname_scan_step, len + u0 * 0, 0 - 1, b) in
  last < 0 ? (
    let w0 = buf_set_byte(b, 6144, 46) in
    let w1 = buf_set_byte(b, 6145, 0) in
    1 + (w0 + w1) * 0
  ) :
  last == 0 ? (
    let w0 = buf_set_byte(b, 6144, 47) in
    let w1 = buf_set_byte(b, 6145, 0) in
    1 + (w0 + w1) * 0
  ) : (
    let c = copy_bb(b, 6144, src, last) in
    let z = buf_set_byte(b, 6144 + last, 0) in
    last + (c + z) * 0
  );

// Lookup stdlib id in std_tbl @ 16384 (entry 32 B)
fn std_lookup_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let qoff = rd_u32(b, 332) in
  let qlen = rd_u32(b, 336) in
  let ioff = rd_u32(b, 16384 + i * 32) in
  let ilen = rd_u32(b, 16384 + i * 32 + 4) in
  eq_bb(b, qoff, qlen, ioff, ilen) == 1 ? i : acc;

fn std_lookup(b:int, off:int, len:int) -> int =
  let cnt = rd_u32(b, 256) in
  let u0 = wr_u32(b, 332, off) in
  let u1 = wr_u32(b, 336, len) in
  iterate(std_lookup_step, cnt + (u0 + u1) * 0, 0 - 1, b);

// Lookup or insert node by normalized path at b+off (len bytes)
fn node_lookup_step(acc:int, i:int, b:int) -> int =
  acc >= 0 ? acc :
  let qoff = rd_u32(b, 332) in
  let qlen = rd_u32(b, 336) in
  let poff = rd_u32(b, 32768 + i * 16) in
  let plen = rd_u32(b, 32768 + i * 16 + 4) in
  eq_bb(b, qoff, qlen, poff, plen) == 1 ? i : acc;

fn node_lookup(b:int, off:int, len:int) -> int =
  let cnt = rd_u32(b, 260) in
  let u0 = wr_u32(b, 332, off) in
  let u1 = wr_u32(b, 336, len) in
  iterate(node_lookup_step, cnt + (u0 + u1) * 0, 0 - 1, b);

fn node_get_or_add(b:int, off:int, len:int, std_id:int) -> int =
  let found = node_lookup(b, off, len) in
  found >= 0 ? found :
  let cnt = rd_u32(b, 260) in
  cnt >= 512 ? (0 - 1) :
  let poff = pool_intern(b, off, len) in
  poff < 0 ? (0 - 1) :
  let base = 32768 + cnt * 16 in
  let w0 = wr_u32(b, base, poff) in
  let w1 = wr_u32(b, base + 4, len) in
  let w2 = wr_u32(b, base + 8, 0) in
  let w3 = wr_u32(b, base + 12, std_id < 0 ? 4294967295 : std_id) in
  let w4 = wr_u32(b, 260, cnt + 1 + (w0 + w1 + w2 + w3) * 0) in
  cnt + w4 * 0;

// Error emitters to stderr (fd=2)
effect(write, exit_group)
fn die_unknown_std(b:int, off:int, len:int) -> int =
  let a = sys_write(2, "GS_BUILD_ERROR: unknown stdlib module '", 39) in
  let c = sys_write(2, b + off, len) in
  let d = sys_write(2, "' (not in std/manifest.tsv)\n", 28) in
  sys_exit(1 + (a + c + d) * 0);

effect(write, exit_group)
fn die_unknown_dep(b:int, doff:int, dlen:int, soff:int, slen:int) -> int =
  let a = sys_write(2, "GS_BUILD_ERROR: unknown manifest dep '", 38) in
  let c = sys_write(2, b + doff, dlen) in
  let d = sys_write(2, "' required by '", 15) in
  let e = sys_write(2, b + soff, slen) in
  let f = sys_write(2, "'\n", 2) in
  sys_exit(1 + (a + c + d + e + f) * 0);

effect(write, exit_group)
fn die_cycle(b:int, poff:int, plen:int) -> int =
  let a = sys_write(2, "GS_BUILD_ERROR: IMPORT_CYCLE detected involving ", 48) in
  let c = sys_write(2, b + poff, plen) in
  let d = sys_write(2, "\n", 1) in
  sys_exit(1 + (a + c + d) * 0);

effect(write, exit_group)
fn die_missing(b:int, poff:int, plen:int) -> int =
  let a = sys_write(2, "GS_BUILD_ERROR: missing imported module: ", 41) in
  let c = sys_write(2, b + poff, plen) in
  let d = sys_write(2, "\n", 1) in
  sys_exit(1 + (a + c + d) * 0);

effect(write, exit_group)
fn die_msg(code:int) -> int =
  let a = sys_write(2, "GS_BUILD_ERROR: internal error\n", 31) in
  sys_exit(1 + (a + code) * 0);

// Parse manifest @ b+131072 (len in b[272]) into std_tbl @ 16384
fn find_nl_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let base = rd_u32(b, 296) in
  let endp = rd_u32(b, 308) in
  (p < endp && buf_byte(b, base + p) != 10) ? (p + 1) : (1048576 + p);

fn find_tab_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let base = rd_u32(b, 296) in
  let endp = rd_u32(b, 308) in
  (p < endp && buf_byte(b, base + p) != 9) ? (p + 1) : (1048576 + p);

fn trim_left_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let base = rd_u32(b, 296) in
  let endp = rd_u32(b, 308) in
  (p < endp && is_ws(buf_byte(b, base + p)) == 1) ? (p + 1) : (1048576 + p);

fn trim_right_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let e = acc % 1048576 in
  done == 1 ? acc :
  let base = rd_u32(b, 296) in
  let startp = rd_u32(b, 304) in
  (e > startp && is_ws(buf_byte(b, base + e - 1)) == 1) ? (e - 1) : (1048576 + e);

fn parse_manifest_line_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let mlen = rd_u32(b, 272) in
  p >= mlen ? (1048576 + p) :
  let u0 = wr_u32(b, 296, 131072) in
  let u1 = wr_u32(b, 308, mlen) in
  let le = (iterate(find_nl_step, 4096 + (u0 + u1) * 0, p, b)) % 1048576 in
  let le2 = (le > p && buf_byte(b, 131072 + le - 1) == 13) ? (le - 1) : le in
  let u2 = wr_u32(b, 308, le2) in
  let ts = (iterate(trim_left_step, 1024 + u2 * 0, p, b)) % 1048576 in
  let is_skip = (ts >= le2 || buf_byte(b, 131072 + p) == 35) ? 1 : 0 in
  let r = is_skip == 1 ? 0 : (
    // field 1: module id
    let f1e = (iterate(find_tab_step, 1024, p, b)) % 1048576 in
    f1e >= le2 ? 0 :
    // field 2: source path
    let f2s = f1e + 1 in
    let f2e = (iterate(find_tab_step, 1024, f2s, b)) % 1048576 in
    // field 3: category
    let f3s = f2e < le2 ? (f2e + 1) : le2 in
    let f3e = (iterate(find_tab_step, 1024, f3s, b)) % 1048576 in
    // field 4: abi
    let f4s = f3e < le2 ? (f3e + 1) : le2 in
    let f4e = (iterate(find_tab_step, 1024, f4s, b)) % 1048576 in
    // field 5: deps
    let f5s = f4e < le2 ? (f4e + 1) : le2 in
    let f5e = (iterate(find_tab_step, 1024, f5s, b)) % 1048576 in
    let scnt = rd_u32(b, 256) in
    scnt >= 512 ? 0 :
    let id_off = pool_intern(b, 131072 + p, f1e - p) in
    let pt_off = pool_intern(b, 131072 + f2s, f2e - f2s) in
    let dp_off = (f5s < le2 && f5e > f5s) ? pool_intern(b, 131072 + f5s, f5e - f5s) : 0 in
    let dp_len = (f5s < le2 && f5e > f5s) ? (f5e - f5s) : 0 in
    let ebase = 16384 + scnt * 32 in
    let w0 = wr_u32(b, ebase, id_off) in
    let w1 = wr_u32(b, ebase + 4, f1e - p) in
    let w2 = wr_u32(b, ebase + 8, pt_off) in
    let w3 = wr_u32(b, ebase + 12, f2e - f2s) in
    let w4 = wr_u32(b, ebase + 16, dp_off) in
    let w5 = wr_u32(b, ebase + 20, dp_len) in
    wr_u32(b, 256, scnt + 1 + (w0 + w1 + w2 + w3 + w4 + w5) * 0)
  ) in
  (le < mlen ? (le + 1) : mlen) + r * 0;

// Build path in b+3072: root_dir + "/" + rel, then norm_path into b+4096
fn join_and_norm(b:int, base_off:int, base_len:int, rel_off:int, rel_len:int) -> int =
  let c0 = copy_bb(b, 3072, base_off, base_len) in
  let ws = buf_set_byte(b, 3072 + base_len, 47) in
  let c1 = copy_bb(b, 3072 + base_len + 1, rel_off, rel_len) in
  let total = base_len + 1 + rel_len + (c0 + ws + c1) * 0 in
  norm_path(b, 3072, total);

// Push a raw edge into edge_tbl @ 65536 (16 B per edge: off, len, kind, parent_std_id)
// kind: 0 = source import spec (relative to parent dir), 1 = manifest dep module name
fn push_edge(b:int, off:int, len:int, kind:int, pstd:int) -> int =
  let ec = rd_u32(b, 328) in
  ec >= 4096 ? (0 - 1) :
  let eb = 65536 + ec * 16 in
  let w0 = wr_u32(b, eb, off) in
  let w1 = wr_u32(b, eb + 4, len) in
  let w2 = wr_u32(b, eb + 8, kind) in
  let w3 = wr_u32(b, eb + 12, pstd < 0 ? 4294967295 : pstd) in
  wr_u32(b, 328, ec + 1 + (w0 + w1 + w2 + w3) * 0);

// Parse comma-separated manifest deps for std_id
fn find_comma_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let base = rd_u32(b, 296) in
  let endp = rd_u32(b, 308) in
  (p < endp && buf_byte(b, base + p) != 44) ? (p + 1) : (1048576 + p);

fn parse_mdeps_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let endp = rd_u32(b, 360) in
  p >= endp ? (1048576 + p) :
  let doff = rd_u32(b, 356) in
  let u0 = wr_u32(b, 296, doff) in
  let u1 = wr_u32(b, 308, endp) in
  let ce = (iterate(find_comma_step, 512 + (u0 + u1) * 0, p, b)) % 1048576 in
  let u2 = wr_u32(b, 308, ce) in
  let u3 = wr_u32(b, 304, p) in
  let s0 = (iterate(trim_left_step, 128 + (u2 + u3) * 0, p, b)) % 1048576 in
  let s1 = (iterate(trim_right_step, 128, ce, b)) % 1048576 in
  let pstd = rd_u32(b, 352) in
  let r = s1 > s0 ? push_edge(b, doff + s0, s1 - s0, 1, pstd) : 0 in
  (ce < endp ? (ce + 1) : endp) + r * 0;

// Find "//" comment in line [s, e) in src_buf @ 196608
fn find_comment_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let endp = rd_u32(b, 308) in
  (p + 1 < endp && buf_byte(b, 196608 + p) == 47 && buf_byte(b, 196608 + p + 1) == 47) ? (1048576 + p) :
  p >= endp ? (1048576 + endp) : (p + 1);

fn parse_src_line_step(acc:int, k:int, b:int) -> int =
  let done = acc / 1048576 in
  let p = acc % 1048576 in
  done == 1 ? acc :
  let slen = rd_u32(b, 276) in
  p >= slen ? (1048576 + p) :
  let u0 = wr_u32(b, 296, 196608) in
  let u1 = wr_u32(b, 308, slen) in
  let le = (iterate(find_nl_step, 4096 + (u0 + u1) * 0, p, b)) % 1048576 in
  let u2 = wr_u32(b, 308, le) in
  let ce = (iterate(find_comment_step, 4096 + u2 * 0, p, b)) % 1048576 in
  let u3 = wr_u32(b, 308, ce) in
  let u4 = wr_u32(b, 304, p) in
  let s0 = (iterate(trim_left_step, 512 + (u3 + u4) * 0, p, b)) % 1048576 in
  let s1 = (iterate(trim_right_step, 512, ce, b)) % 1048576 in
  let is_imp = (s1 - s0 >= 7 &&
    buf_byte(b, 196608 + s0) == 105 &&
    buf_byte(b, 196608 + s0 + 1) == 109 &&
    buf_byte(b, 196608 + s0 + 2) == 112 &&
    buf_byte(b, 196608 + s0 + 3) == 111 &&
    buf_byte(b, 196608 + s0 + 4) == 114 &&
    buf_byte(b, 196608 + s0 + 5) == 116 &&
    (buf_byte(b, 196608 + s0 + 6) == 32 || buf_byte(b, 196608 + s0 + 6) == 9)) ? 1 : 0 in
  let r = is_imp == 0 ? 0 : (
    let u5 = wr_u32(b, 308, s1) in
    let sp0 = (iterate(trim_left_step, 256 + u5 * 0, s0 + 6, b)) % 1048576 in
    let sp1_raw = s1 in
    // Strip trailing optional ws ; ws
    let u6 = wr_u32(b, 304, sp0) in
    let t1 = (iterate(trim_right_step, 256 + u6 * 0, sp1_raw, b)) % 1048576 in
    let t2 = (t1 > sp0 && buf_byte(b, 196608 + t1 - 1) == 59) ? (
      (iterate(trim_right_step, 256, t1 - 1, b)) % 1048576
    ) : t1 in
    let q0 = t2 - sp0 >= 2 ? buf_byte(b, 196608 + sp0) : 0 in
    let q1 = t2 - sp0 >= 2 ? buf_byte(b, 196608 + t2 - 1) : 0 in
    let stripped = ((q0 == 34 && q1 == 34) || (q0 == 39 && q1 == 39)) ? 1 : 0 in
    let a0 = stripped == 1 ? (sp0 + 1) : sp0 in
    let a1 = stripped == 1 ? (t2 - 1) : t2 in
    a1 > a0 ? (
      let ioff = pool_intern(b, 196608 + a0, a1 - a0) in
      ioff >= 0 ? push_edge(b, ioff, a1 - a0, 0, 0 - 1) : 0
    ) : 0
  ) in
  (le < slen ? (le + 1) : slen) + r * 0;

// Emit order_arr[0..order_cnt) to stdout
effect(write)
fn emit_order_step(acc:int, i:int, b:int) -> int =
  let nid = rd_u32(b, 40960 + i * 4) in
  let poff = rd_u32(b, 32768 + nid * 16) in
  let plen = rd_u32(b, 32768 + nid * 16 + 4) in
  let w0 = sys_write(1, b + poff, plen) in
  let w1 = sys_write(1, "\n", 1) in
  acc + w0 + w1;

// DFS step: stack frames @ 49152 (32 B each):
//   +0: node_id
//   +4: phase (0 = enter/check/load/parse, 1 = iterate edges, 2 = unused)
//   +8: edge_start
//   +12: edge_cnt
//   +16: edge_idx
effect(openat, read, write, close, exit_group)
fn dfs_step(acc:int, k:int, b:int) -> int =
  let top = rd_u32(b, 280) in
  top == 0 ? 1 :
  let fbase = 49152 + (top - 1) * 32 in
  let nid = rd_u32(b, fbase) in
  let phase = rd_u32(b, fbase + 4) in
  let nbase = 32768 + nid * 16 in
  let poff = rd_u32(b, nbase) in
  let plen = rd_u32(b, nbase + 4) in
  let st = rd_u32(b, nbase + 8) in
  let std_id_raw = rd_u32(b, nbase + 12) in
  let std_id = std_id_raw == 4294967295 ? (0 - 1) : std_id_raw in
  phase == 0 ? (
    st == 2 ? (
      let u = wr_u32(b, 280, top - 1) in
      u * 0
    ) :
    st == 1 ? die_cycle(b, poff, plen) :
    // Open & read file
    let fd = sys_openat(0 - 100, b + poff, 0, 0) in
    fd < 0 ? die_missing(b, poff, plen) :
    let fst = sys_fstat(fd, b) in
    let sz = fst == 0 ? rd_u64(b, 48) : 0 in
    let ok = (fst == 0 && sz >= 0 && sz <= 262144) ? 1 : 0 in
    let got = (ok == 1 && sz > 0) ? sys_read(fd, b + 196608, sz) : 0 in
    let cl = sys_close(fd) in
    (ok == 0 || got != sz || cl != 0) ? die_missing(b, poff, plen) :
    let ws = wr_u32(b, nbase + 8, 1) in
    let estart = rd_u32(b, 328) in
    // 1. Manifest deps if std_id >= 0
    let r_md = std_id >= 0 ? (
      let sb = 16384 + std_id * 32 in
      let dp_off = rd_u32(b, sb + 16) in
      let dp_len = rd_u32(b, sb + 20) in
      let is_dash = (dp_len == 0 || (dp_len == 1 && buf_byte(b, dp_off) == 45)) ? 1 : 0 in
      is_dash == 1 ? 0 : (
        let u0 = wr_u32(b, 352, std_id) in
        let u1 = wr_u32(b, 356, dp_off) in
        let u2 = wr_u32(b, 360, dp_len) in
        iterate(parse_mdeps_step, 128 + (u0 + u1 + u2) * 0, 0, b)
      )
    ) : 0 in
    // 2. Source imports
    let usz = wr_u32(b, 276, sz) in
    let r_si = sz > 0 ? iterate(parse_src_line_step, 16384 + (ws + r_md + usz) * 0, 0, b) : 0 in
    let eend = rd_u32(b, 328 + r_si * 0) in
    let wf0 = wr_u32(b, fbase + 4, 1) in
    let wf1 = wr_u32(b, fbase + 8, estart) in
    let wf2 = wr_u32(b, fbase + 12, eend - estart) in
    let wf3 = wr_u32(b, fbase + 16, 0) in
    (wf0 + wf1 + wf2 + wf3) * 0
  ) : (
    // phase == 1: iterate outgoing edges
    let estart = rd_u32(b, fbase + 8) in
    let ecnt = rd_u32(b, fbase + 12) in
    let eidx = rd_u32(b, fbase + 16) in
    eidx >= ecnt ? (
      // Finish node: mark state=2, append to order_arr, pop frame
      let w0 = wr_u32(b, nbase + 8, 2) in
      let oc = rd_u32(b, 264) in
      let w1 = wr_u32(b, 40960 + oc * 4, nid) in
      let w2 = wr_u32(b, 264, oc + 1) in
      let w3 = wr_u32(b, 280, top - 1) in
      (w0 + w1 + w2 + w3) * 0
    ) : (
      let widx = wr_u32(b, fbase + 16, eidx + 1) in
      let eb = 65536 + (estart + eidx) * 16 in
      let soff = rd_u32(b, eb) in
      let slen = rd_u32(b, eb + 4) in
      let kind = rd_u32(b, eb + 8) in
      let pstd = rd_u32(b, eb + 12) in
      let rlen = rd_u32(b, 284) in
      kind == 1 ? (
        // Manifest dep module name
        let tid = std_lookup(b, soff, slen) in
        tid < 0 ? (
          let psb = 16384 + pstd * 32 in
          die_unknown_dep(b, soff, slen, rd_u32(b, psb), rd_u32(b, psb + 4))
        ) :
        let tsb = 16384 + tid * 32 in
        let nlen = join_and_norm(b, 1024, rlen, rd_u32(b, tsb + 8), rd_u32(b, tsb + 12)) in
        let child = node_get_or_add(b, 4096, nlen, tid) in
        child < 0 ? die_msg(1) :
        let cst = rd_u32(b, 32768 + child * 16 + 8) in
        cst == 2 ? (widx * 0) :
        cst == 1 ? die_cycle(b, rd_u32(b, 32768 + child * 16), rd_u32(b, 32768 + child * 16 + 4)) :
        top >= 256 ? die_msg(2) :
        let nf = 49152 + top * 32 in
        let f0 = wr_u32(b, nf, child) in
        let f1 = wr_u32(b, nf + 4, 0) in
        let f2 = wr_u32(b, 280, top + 1) in
        (widx + f0 + f1 + f2) * 0
      ) : (
        // Source import spec
        is_std_prefix(b, soff, slen) == 1 ? (
          let tid = std_lookup(b, soff, slen) in
          tid < 0 ? die_unknown_std(b, soff, slen) :
          let tsb = 16384 + tid * 32 in
          let nlen = join_and_norm(b, 1024, rlen, rd_u32(b, tsb + 8), rd_u32(b, tsb + 12)) in
          let child = node_get_or_add(b, 4096, nlen, tid) in
          child < 0 ? die_msg(3) :
          let cst = rd_u32(b, 32768 + child * 16 + 8) in
          cst == 2 ? (widx * 0) :
          cst == 1 ? die_cycle(b, rd_u32(b, 32768 + child * 16), rd_u32(b, 32768 + child * 16 + 4)) :
          top >= 256 ? die_msg(4) :
          let nf = 49152 + top * 32 in
          let f0 = wr_u32(b, nf, child) in
          let f1 = wr_u32(b, nf + 4, 0) in
          let f2 = wr_u32(b, 280, top + 1) in
          (widx + f0 + f1 + f2) * 0
        ) :
        buf_byte(b, soff) == 47 ? (
          let nlen = norm_path(b, soff, slen) in
          let child = node_get_or_add(b, 4096, nlen, 0 - 1) in
          child < 0 ? die_msg(5) :
          let cst = rd_u32(b, 32768 + child * 16 + 8) in
          cst == 2 ? (widx * 0) :
          cst == 1 ? die_cycle(b, rd_u32(b, 32768 + child * 16), rd_u32(b, 32768 + child * 16 + 4)) :
          top >= 256 ? die_msg(6) :
          let nf = 49152 + top * 32 in
          let f0 = wr_u32(b, nf, child) in
          let f1 = wr_u32(b, nf + 4, 0) in
          let f2 = wr_u32(b, 280, top + 1) in
          (widx + f0 + f1 + f2) * 0
        ) : (
          let dlen = dirname_of(b, poff, plen) in
          let nlen = join_and_norm(b, 6144, dlen, soff, slen) in
          let child = node_get_or_add(b, 4096, nlen, 0 - 1) in
          child < 0 ? die_msg(7) :
          let cst = rd_u32(b, 32768 + child * 16 + 8) in
          cst == 2 ? (widx * 0) :
          cst == 1 ? die_cycle(b, rd_u32(b, 32768 + child * 16), rd_u32(b, 32768 + child * 16 + 4)) :
          top >= 256 ? die_msg(8) :
          let nf = 49152 + top * 32 in
          let f0 = wr_u32(b, nf, child) in
          let f1 = wr_u32(b, nf + 4, 0) in
          let f2 = wr_u32(b, 280, top + 1) in
          (widx + f0 + f1 + f2) * 0
        )
      )
    )
  );

effect(openat, read, write, close, mmap, exit_group)
fn run_resolver(man_p:int, b:int) -> int =
  let rlen = copy_argv_to(b, 1, 1024) in
  let elen = copy_argv_to(b, 3, 2048) in
  let ur = wr_u32(b, 284, rlen) in
  let ue = wr_u32(b, 288, elen) in
  // Read manifest.tsv
  let mfd = sys_openat(0 - 100, man_p, 0, 0) in
  mfd < 0 ? die_msg(10) :
  let mfst = sys_fstat(mfd, b) in
  let msz = mfst == 0 ? rd_u64(b, 48) : 0 in
  let mok = (mfst == 0 && msz > 0 && msz <= 65536) ? 1 : 0 in
  let mgot = mok == 1 ? sys_read(mfd, b + 131072, msz) : 0 in
  let mcl = sys_close(mfd) in
  (mok == 0 || mgot != msz || mcl != 0) ? die_msg(11) :
  let um = wr_u32(b, 272, msz + (ur + ue) * 0) in
  let pm = iterate(parse_manifest_line_step, 1024 + um * 0, 0, b) in
  // Normalize entry and push root DFS frame
  let nen = norm_path(b, 2048, elen + pm * 0) in
  let root_nid = node_get_or_add(b, 4096, nen, 0 - 1) in
  root_nid < 0 ? die_msg(12) :
  let f0 = wr_u32(b, 49152, root_nid) in
  let f1 = wr_u32(b, 49152 + 4, 0) in
  let f2 = wr_u32(b, 280, 1) in
  let d = iterate(dfs_step, 8192 + (f0 + f1 + f2) * 0, 0, b) in
  let oc = rd_u32(b, 264 + d * 0) in
  let em = iterate(emit_order_step, oc, 0, b) in
  sys_exit(0 + em * 0);

effect(openat, read, write, close, mmap, exit_group)
fn main(x:int) -> int =
  let ac = cli_argc() in
  ac != 4 ? sys_exit(2) :
  let b = sys_mmap_rw(1048576) in
  b <= 0 ? sys_exit(1) :
  run_resolver(cli_argv_ptr(2), b);
