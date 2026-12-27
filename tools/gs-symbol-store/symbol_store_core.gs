import "std/slice.gs"
import "gs_symstore_cas_common.gs"

// Pure-GS zero-libc replacement for tools/gs-symbol-store/symbol_store_core.c
// Migrated rd64/wr64/rd32/copy_bytes onto std/slice.gs (--dep std/slice.gs).
// Implements: index, query, deps, graph, invalidate, patch (FIPS 180-4 SHA-256, flat mmap arena)

// Arena layout (4 MiB):
//   0..511:        scalar slots (u64)
//   512..1727:     SHA-256 working state + hex digest at 1664..1727
//   2048..3071:    arg buffers (arg0 at 2048, arg1 at 2304, arg2 at 2560, arg3 at 2816)
//   3072..4095:    more arg buffers (arg4 at 3072, arg5 at 3328, arg6 at 3584, arg7 at 3840)
//   4096..4351:    tmp_path (256+32)
//   4608..4863:    bak_path
//   4864..5119:    child_path
//   5120..5375:    statbuf (144+)
//   5376..5631:    namebuf (256)
//   5632..5759:    fsha (65+)
//   5760..5887:    fsha_after (65+)
//   5888..6015:    ssha_before (65+)
//   6016..6143:    pbuf / u64 tmp (128)
//   6144..6399:    swap tmp (256)
//   6400..6655:    kw/cmp tmp (256)
//   16384..32767:  string pool (PB=16384)
//   32768..40959:  dbuf for getdents64 (8192)
//   40960..41471:  callees[64] (64*8=512)
//   41472..43519:  impacted[2048] (2048)
//   49152..65535:  bfs_queue[2048] (2048*8=16384)
//   65536..131071: dir_stack[256][256] (65536)
//   131072..196607: g_files[256][256] (65536)
//   196608..215039: g_file_sha[256][72] (18432)
//   262144..786431: g_syms[2048][256] (524288)
//   786432..851967: g_edge_from[8192] (65536)
//   851968..917503: g_edge_to[8192] (65536)
//   1048576..2097151: g_out (1048576)
//   2097152..3145727: g_fbuf (1048576)
//   3145728..3407871: g_rbuf (262144)

// Slot map (8-byte aligned in 0..511):
//   0: g_out_pos
//   8: g_nfiles
//  16: g_nsyms
//  24: g_nedges
//  32: rd_tot
//  40: rd_stop
//  48: rd_fd
//  56: rd_dst
//  64: rd_cap
//  72: copy_stop
//  80: copy_len
//  88: copy_src
//  96: copy_dst
// 104: cmp_res
// 112: slen_res
// 120: p_pos
// 128: p_line
// 136: p_fidx
// 144: p_n
// 152: p_added
// 160: p_stop
// 168: sha_bp
// 176: sha_src
// 184: sha_len
// 192: scan_ls
// 200: scan_le
// 208: scan_eff
// 216: scan_found
// 224: scan_p
// 232: scan_end
// 240: d_nc
// 248: d_start_sym
// 256..319: sha256 H[0..7]
// 320..383: sha256 a..h
// 384: d_end_sym
// 392: d_src_sym
// 400: sha_blk_off
// 408: dir_sp
// 416: gd_fd
// 424: gd_n
// 432: gd_off
// 440: gd_plen
// 448: gd_stop
// 456: bfs_qh
// 464: bfs_qt
// 472: bfs_cur
// 480: misc_a
// 488: misc_b
// 496: misc_c
// 504: misc_d
// 1728: misc_e
// 1736: misc_f
// 1744: misc_g
// 1752: misc_h
// 1760: misc_i
// 1768: misc_j
// 1776: wr_fd
// 1784: wr_off
// 1792: wr_rem
// 1800: wr_stop
// 1808: wr_rc
// 1816: p_fn_start_line
// 1824: p_fn_start_off
// 1832: p_sig_end
// 1840: p_fn_end_line
// 1848: p_fn_end_off
// 1856: p_found_end
// 1864: p_sub_stop
// 1872: sort_i
// 1880: q_idx
// 1888: q_cnt
// 1896: q_dcnt
// 1904: q_dbytes
// 1912: q_mode
// 1920: q_fbytes
// 1928: q_kbytes
// 1936: emitted
// 1944: arg_dry
// 1952: arg_backup
// 1960: arg_json
// 1968: arg_rev
// 1976: arg_exp_sym_off
// 1984: arg_exp_file_off
// 1992: arg_inv_dir_off
// 2000: arg_out_off
// 2008: arg_from_off
// 2016: arg_kernel_off
// 2024: arg_i
// 2032: repl_has_fn
// 2040: patch_rn

/// Check whether a byte is valid inside a symbol identifier.
fn ssc18_is_ident(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0;

/// Check whether a byte can start a symbol identifier.
fn ssc18_is_ident_start(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || c == 95) ? 1 : 0;

/// Check whether a byte is ASCII whitespace.
fn ssc18_is_space(c:int) -> int =
  (c == 32 || c == 9 || c == 13) ? 1 : 0;

// String helpers using b+off (NUL-terminated)
/// Advance one byte while measuring a NUL-terminated string.
effect(mmap) fn ssc18_slen_step(b:int, i:int) -> int =
  let z = bslice_get_u64_le(b, 72) != 0 ? 0 :
    (buf_byte(b, bslice_get_u64_le(b, 88) + i) == 0 ? bslice_put_u64_le(b, 72, 1) : bslice_put_u64_le(b, 112, i + 1)) in
  b;

/// Return the length of a NUL-terminated string at an arena offset.
effect(mmap) fn ssc18_slen_at(b:int, off:int, cap:int) -> int =
  let z = bslice_put_u64_le(b, 72, 0) + bslice_put_u64_le(b, 88, off) + bslice_put_u64_le(b, 112, 0) in
  let b1 = iterate(ssc18_slen_step, cap, b) in
  bslice_get_u64_le(b1, 112);

/// Copy one byte during bounded string copy.
effect(mmap) fn ssc18_scopy_step(b:int, i:int) -> int =
  let src = bslice_get_u64_le(b, 88) in
  let dst = bslice_get_u64_le(b, 96) in
  let z = bslice_get_u64_le(b, 72) != 0 ? 0 :
    (let c = buf_byte(b, src + i) in
     c == 0 ? (bslice_put_u64_le(b, 72, 1) + buf_set_byte(b, dst + i, 0)) :
              (buf_set_byte(b, dst + i, c) + bslice_put_u64_le(b, 80, i + 1))) in
  b;

/// Copy a NUL-terminated string into an arena destination offset.
effect(mmap) fn ssc18_scopy_at(b:int, dst:int, src:int, cap:int) -> int =
  let z = bslice_put_u64_le(b, 72, 0) + bslice_put_u64_le(b, 80, 0) + bslice_put_u64_le(b, 88, src) + bslice_put_u64_le(b, 96, dst) in
  let b1 = iterate(ssc18_scopy_step, cap - 1, b) in
  let len = bslice_get_u64_le(b1, 80) in
  buf_set_byte(b1, dst + len, 0);

/// Compare one byte pair while testing arena string equality.
effect(mmap) fn ssc18_seq_step(b:int, i:int) -> int =
  let z = bslice_get_u64_le(b, 72) != 0 ? 0 :
    (let ca = buf_byte(b, bslice_get_u64_le(b, 88) + i) in
     let cb = buf_byte(b, bslice_get_u64_le(b, 96) + i) in
     ca != cb ? (bslice_put_u64_le(b, 104, 0) + bslice_put_u64_le(b, 72, 1)) :
                (ca == 0 ? (bslice_put_u64_le(b, 104, 1) + bslice_put_u64_le(b, 72, 1)) : 0)) in
  b;

/// Check whether two arena strings are equal.
effect(mmap) fn ssc18_seq_at(b:int, a:int, bb:int, cap:int) -> int =
  let z = bslice_put_u64_le(b, 72, 0) + bslice_put_u64_le(b, 88, a) + bslice_put_u64_le(b, 96, bb) + bslice_put_u64_le(b, 104, 0) in
  let b1 = iterate(ssc18_seq_step, cap, b) in
  bslice_get_u64_le(b1, 104);

/// Compare one byte pair up to a fixed length bound.
effect(mmap) fn sneq_step(b:int, i:int) -> int =
  let z = bslice_get_u64_le(b, 104) == 0 ? 0 :
    (buf_byte(b, bslice_get_u64_le(b, 88) + i) != buf_byte(b, bslice_get_u64_le(b, 96) + i) ? bslice_put_u64_le(b, 104, 0) : 0) in
  b;

/// Check whether two arena slices match up to n bytes.
effect(mmap) fn sneq_at(b:int, a:int, bb:int, n:int) -> int =
  let z = bslice_put_u64_le(b, 88, a) + bslice_put_u64_le(b, 96, bb) + bslice_put_u64_le(b, 104, 1) in
  let b1 = iterate(sneq_step, n, b) in
  bslice_get_u64_le(b1, 104);

/// Compare one byte pair for lexicographic ordering.
effect(mmap) fn ssc18_scmp_step(b:int, i:int) -> int =
  let z = bslice_get_u64_le(b, 72) != 0 ? 0 :
    (let ca = buf_byte(b, bslice_get_u64_le(b, 88) + i) in
     let cb = buf_byte(b, bslice_get_u64_le(b, 96) + i) in
     ca != cb ? (bslice_put_u64_le(b, 104, ca - cb) + bslice_put_u64_le(b, 72, 1)) :
                (ca == 0 ? (bslice_put_u64_le(b, 104, 0) + bslice_put_u64_le(b, 72, 1)) : 0)) in
  b;

/// Lexicographically compare two NUL-terminated arena strings.
effect(mmap) fn ssc18_scmp_at(b:int, a:int, bb:int, cap:int) -> int =
  let z = bslice_put_u64_le(b, 72, 0) + bslice_put_u64_le(b, 88, a) + bslice_put_u64_le(b, 96, bb) + bslice_put_u64_le(b, 104, 0) in
  let b1 = iterate(ssc18_scmp_step, cap, b) in
  bslice_get_u64_le(b1, 104);

/// Validate one character of a symbol identifier.
effect(mmap) fn valid_sym_step(b:int, i:int) -> int =
  let z = bslice_get_u64_le(b, 72) != 0 ? 0 :
    (let c = buf_byte(b, bslice_get_u64_le(b, 88) + i) in
     c == 0 ? bslice_put_u64_le(b, 72, 1) : (ssc18_is_ident(c) == 0 ? (bslice_put_u64_le(b, 104, 0) + bslice_put_u64_le(b, 72, 1)) : 0)) in
  b;

/// Verify that an arena string is a valid symbol name.
effect(mmap) fn valid_sym_name(b:int, off:int) -> int =
  buf_byte(b, off) == 0 ? 0 :
  (let z = bslice_put_u64_le(b, 72, 0) + bslice_put_u64_le(b, 88, off) + bslice_put_u64_le(b, 104, 1) in
   let b1 = iterate(valid_sym_step, 128, b) in
   bslice_get_u64_le(b1, 104));

/// Check whether a path ends with the .gs extension.
effect(mmap) fn ssc18_ends_with_gs(b:int, off:int) -> int =
  let n = ssc18_slen_at(b, off, 256) in
  n < 3 ? 0 :
  ((buf_byte(b, off + n - 3) == 46 && buf_byte(b, off + n - 2) == 103 && buf_byte(b, off + n - 1) == 115) ? 1 : 0);

// Copy argv[idx] into b+dst (max 255 bytes + NUL)
/// Copy one byte of a CLI argument into arena memory.
effect(mmap) fn ssc18_copy_argv_step(b:int, i:int) -> int =
  let idx = bslice_get_u64_le(b, 88) in
  let dst = bslice_get_u64_le(b, 96) in
  let z = bslice_get_u64_le(b, 72) != 0 ? 0 :
    (let c = cli_argv_byte(idx, i) in
     c == 0 ? (bslice_put_u64_le(b, 72, 1) + buf_set_byte(b, dst + i, 0)) :
              (buf_set_byte(b, dst + i, c) + bslice_put_u64_le(b, 80, i + 1))) in
  b;

/// Copy an indexed CLI argument into an arena buffer.
effect(mmap) fn ssc18_copy_argv(b:int, idx:int, dst:int) -> int =
  let z = bslice_put_u64_le(b, 72, 0) + bslice_put_u64_le(b, 80, 0) + bslice_put_u64_le(b, 88, idx) + bslice_put_u64_le(b, 96, dst) in
  let b1 = iterate(ssc18_copy_argv_step, 255, b) in
  buf_set_byte(b1, dst + bslice_get_u64_le(b1, 80), 0);

// Compare argv[idx] with NUL-terminated string at b+off
/// Compare one byte of a CLI argument against an expected string.
effect(mmap) fn argv_eq_step(b:int, i:int) -> int =
  let idx = bslice_get_u64_le(b, 88) in
  let off = bslice_get_u64_le(b, 96) in
  let z = bslice_get_u64_le(b, 72) != 0 ? 0 :
    (let ca = cli_argv_byte(idx, i) in
     let cb = buf_byte(b, off + i) in
     ca != cb ? (bslice_put_u64_le(b, 104, 0) + bslice_put_u64_le(b, 72, 1)) :
                (ca == 0 ? (bslice_put_u64_le(b, 104, 1) + bslice_put_u64_le(b, 72, 1)) : 0)) in
  b;

/// Check whether an indexed CLI argument equals an arena string.
effect(mmap) fn argv_eq(b:int, idx:int, off:int) -> int =
  let z = bslice_put_u64_le(b, 72, 0) + bslice_put_u64_le(b, 88, idx) + bslice_put_u64_le(b, 96, off) + bslice_put_u64_le(b, 104, 0) in
  let b1 = iterate(argv_eq_step, 256, b) in
  bslice_get_u64_le(b1, 104);

// Output buffer (g_out at 1048576, cap 1048576)
/// Reset the buffered stdout write cursor to zero.
effect(mmap) fn o_reset(b:int) -> int = (let _w = bslice_put_u64_le(b, 0, 0) in b);

/// Append a single byte to the buffered stdout output.
effect(mmap) fn ssc18_o_ch(b:int, c:int) -> int =
  let pos = bslice_get_u64_le(b, 0) in
  pos < 1048576 ? ((let _w = buf_set_byte(b, 1048576 + pos, c & 255) + bslice_put_u64_le(b, 0, pos + 1) in b)) : b;

/// Append one byte in a slice loop to the output buffer.
effect(mmap) fn o_bytes_step(b:int, i:int) -> int =
  let pos = bslice_get_u64_le(b, 0) in
  let src = bslice_get_u64_le(b, 88) in
  let z = buf_set_byte(b, 1048576 + pos + i, buf_byte(b, src + i)) in
  b;

/// Append a bounded byte range to the buffered stdout output.
effect(mmap) fn o_bytes(b:int, src:int, n:int) -> int =
  let pos = bslice_get_u64_le(b, 0) in
  let avail = 1048576 - pos in
  let cn = n > avail ? (avail > 0 ? avail : 0) : n in
  cn <= 0 ? b :
  (let z = bslice_put_u64_le(b, 88, src) in
   let b1 = iterate(o_bytes_step, cn, b) in
   (let _w = bslice_put_u64_le(b1, 0, pos + cn) in b1));

/// Append a NUL-terminated string from arena memory to stdout.
effect(mmap) fn o_str(b:int, off:int) -> int =
  let n = ssc18_slen_at(b, off, 4096) in
  o_bytes(b, off, n);

/// Format decimal digits of an unsigned 64-bit integer in reverse.
effect(mmap) fn o_u64_fill(b:int, _k:int) -> int =
  let v = bslice_get_u64_le(b, 480) in
  let cnt = bslice_get_u64_le(b, 488) in
  let z = v == 0 ? 0 :
    (let q = v / 10 in
     let rem = v - q * 10 in
     buf_set_byte(b, 6016 + cnt, 48 + rem) + bslice_put_u64_le(b, 480, q) + bslice_put_u64_le(b, 488, cnt + 1)) in
  b;

/// Emit formatted decimal digits from scratch to the output buffer.
effect(mmap) fn o_u64_emit(b:int, i:int) -> int =
  let cnt = bslice_get_u64_le(b, 488) in
  ssc18_o_ch(b, buf_byte(b, 6016 + cnt - 1 - i));

/// Append an unsigned 64-bit integer in decimal to stdout.
effect(mmap) fn o_u64(b:int, v:int) -> int =
  v == 0 ? ssc18_o_ch(b, 48) :
  (let z = bslice_put_u64_le(b, 480, v) + bslice_put_u64_le(b, 488, 0) in
   let b1 = iterate(o_u64_fill, 24, b) in
   iterate(o_u64_emit, bslice_get_u64_le(b1, 488), b1));

/// Append one JSON-escaped byte to the output buffer.
effect(mmap) fn o_json_step(b:int, i:int) -> int =
  let c = buf_byte(b, bslice_get_u64_le(b, 496) + i) in
  c == 34 ? ssc18_o_ch(ssc18_o_ch(b, 92), 34) :
  (c == 92 ? ssc18_o_ch(ssc18_o_ch(b, 92), 92) :
  (c == 10 ? ssc18_o_ch(ssc18_o_ch(b, 92), 110) :
  (c == 13 ? ssc18_o_ch(ssc18_o_ch(b, 92), 114) :
  (c == 9 ? ssc18_o_ch(ssc18_o_ch(b, 92), 116) :
  (c < 32 ? ssc18_o_ch(b, 32) : ssc18_o_ch(b, c))))));

/// Append a JSON-quoted and escaped arena string to stdout.
effect(mmap) fn o_json_str(b:int, off:int, n:int) -> int =
  (let _w = bslice_put_u64_le(b, 496, off) in iterate(o_json_step, n, b));

// Write-all helper
/// Write remaining bytes in a loop step to a file descriptor.
effect(mmap, write) fn ssc18_wr_all_step(b:int, _k:int) -> int =
  let st = bslice_get_u64_le(b, 1800) in
  let rem = bslice_get_u64_le(b, 1792) in
  let z = (st != 0 || rem == 0) ? 0 :
    (let fd = bslice_get_u64_le(b, 1776) in
     let off = bslice_get_u64_le(b, 1784) in
     let r = sys_write(fd, b + off, rem) in
     r == (0 - 4) ? 0 :
     (r < 0 ? (bslice_put_u64_le(b, 1808, r) + bslice_put_u64_le(b, 1800, 1)) :
              (r == 0 ? (bslice_put_u64_le(b, 1808, 0 - 1) + bslice_put_u64_le(b, 1800, 1)) :
                        (bslice_put_u64_le(b, 1784, off + r) + bslice_put_u64_le(b, 1792, rem - r))))) in
  b;

/// Write a complete byte range to a file descriptor.
effect(mmap, write) fn ssc18_write_all(b:int, fd:int, off:int, n:int) -> int =
  n <= 0 ? 0 :
  (let z = bslice_put_u64_le(b, 1776, fd) + bslice_put_u64_le(b, 1784, off) + bslice_put_u64_le(b, 1792, n) + bslice_put_u64_le(b, 1800, 0) + bslice_put_u64_le(b, 1808, 0) in
   let b1 = iterate(ssc18_wr_all_step, 256, b) in
   bslice_get_u64_le(b1, 1808));

/// Flush the buffered stdout content to fd 1.
effect(mmap, write) fn o_flush(b:int, fd:int) -> int =
  let pos = bslice_get_u64_le(b, 0) in
  let rc = pos > 0 ? ssc18_write_all(b, fd, 1048576, pos) : 0 in
  (let _w = rc >= (0 - 1000000) ? bslice_put_u64_le(b, 0, 0) : bslice_put_u64_le(b, 0, 0) in b);

/// Write a NUL-terminated arena error string to stderr.
effect(mmap, write) fn e_str(b:int, off:int) -> int =
  let n = ssc18_slen_at(b, off, 4096) in
  let rc = ssc18_write_all(b, 2, off, n) in
  rc >= (0 - 1000000) ? b : b;

// ---- FIPS 180-4 SHA-256 (outputs 64 lowercase hex + NUL at b+1664) ----


/// Load one big-endian SHA-256 message schedule word.
effect(mmap) fn sha_load_w(b:int, i:int) -> int =
  let off = bslice_get_u64_le(b, 400) + i * 4 in
  let w = (buf_byte(b, off) << 24) | (buf_byte(b, off + 1) << 16) | (buf_byte(b, off + 2) << 8) | buf_byte(b, off + 3) in
  bslice_put_u64_le(b, 512 + i * 8, w & 4294967295);

/// Extend one SHA-256 message schedule word from prior words.
effect(mmap, fs_rw) fn sha_ext_w(b:int, j:int) -> int =
  let i = j + 16 in
  let w15 = bslice_get_u64_le(b, 512 + (i - 15) * 8) in
  let w2 = bslice_get_u64_le(b, 512 + (i - 2) * 8) in
  let s0 = (ror32(w15, 7) ^ ror32(w15, 18) ^ (w15 >> 3)) & 4294967295 in
  let s1 = (ror32(w2, 17) ^ ror32(w2, 19) ^ (w2 >> 10)) & 4294967295 in
  let w = (bslice_get_u64_le(b, 512 + (i - 16) * 8) + s0 + bslice_get_u64_le(b, 512 + (i - 7) * 8) + s1) & 4294967295 in
  bslice_put_u64_le(b, 512 + i * 8, w);

/// Execute one SHA-256 compression round.
effect(mmap, fs_rw) fn sha_round(b:int, i:int) -> int =
  let a = bslice_get_u64_le(b, 320) in let bb = bslice_get_u64_le(b, 328) in let c = bslice_get_u64_le(b, 336) in let d = bslice_get_u64_le(b, 344) in
  let e = bslice_get_u64_le(b, 352) in let f = bslice_get_u64_le(b, 360) in let g = bslice_get_u64_le(b, 368) in let h = bslice_get_u64_le(b, 376) in
  let S1 = (ror32(e, 6) ^ ror32(e, 11) ^ ror32(e, 25)) & 4294967295 in
  let ch = ((e & f) ^ ((e ^ 4294967295) & g)) & 4294967295 in
  let t1 = (h + S1 + ch + sha256_k(i) + bslice_get_u64_le(b, 512 + i * 8)) & 4294967295 in
  let S0 = (ror32(a, 2) ^ ror32(a, 13) ^ ror32(a, 22)) & 4294967295 in
  let maj = ((a & bb) ^ (a & c) ^ (bb & c)) & 4294967295 in
  let t2 = (S0 + maj) & 4294967295 in
  let z = bslice_put_u64_le(b, 376, g) + bslice_put_u64_le(b, 368, f) + bslice_put_u64_le(b, 360, e) + bslice_put_u64_le(b, 352, (d + t1) & 4294967295) +
          bslice_put_u64_le(b, 344, c) + bslice_put_u64_le(b, 336, bb) + bslice_put_u64_le(b, 328, a) + bslice_put_u64_le(b, 320, (t1 + t2) & 4294967295) in
  b;

/// Add compressed working registers back into SHA-256 state.
effect(mmap) fn sha_add_h(b:int, i:int) -> int =
  bslice_put_u64_le(b, 256 + i * 8, (bslice_get_u64_le(b, 256 + i * 8) + bslice_get_u64_le(b, 320 + i * 8)) & 4294967295);

/// Copy SHA-256 state registers into working variables.
effect(mmap) fn sha_copy_h(b:int, i:int) -> int =
  bslice_put_u64_le(b, 320 + i * 8, bslice_get_u64_le(b, 256 + i * 8));

/// Compress one 64-byte message block into SHA-256 state.
effect(mmap) fn ssc18_sha_compress(b:int, blk_off:int) -> int =
  let z0 = bslice_put_u64_le(b, 400, blk_off) in
  let b1 = iterate(sha_load_w, 16, b) in
  let b2 = iterate(sha_ext_w, 48, b1) in
  let b3 = iterate(sha_copy_h, 8, b2) in
  let b4 = iterate(sha_round, 64, b3) in
  iterate(sha_add_h, 8, b4);

/// Zero-pad the trailing bytes of the final SHA-256 block.
effect(mmap) fn ssc18_sha_zero_tail(b:int, i:int) -> int =
  let bp = bslice_get_u64_le(b, 168) in
  let z = (bp + i < 64) ? buf_set_byte(b, 1024 + bp + i, 0) : 0 in
  b;

/// Process all full 64-byte blocks for SHA-256 hashing.
effect(mmap) fn core_sha_full_blk_step(b:int, i:int) -> int =
  let src = bslice_get_u64_le(b, 176) in
  let nblk = bslice_get_u64_le(b, 184) / 64 in
  i < nblk ? ssc18_sha_compress(b, src + i * 64) : b;

/// Copy remaining message bytes into the SHA-256 tail block.
effect(mmap) fn ssc18_sha_tail_copy(b:int, i:int) -> int =
  let src = bslice_get_u64_le(b, 176) in
  let slen = bslice_get_u64_le(b, 184) in
  let base = (slen / 64) * 64 in
  let rem = slen - base in
  let z = i < rem ? buf_set_byte(b, 1024 + i, buf_byte(b, src + base + i)) : 0 in
  b;


/// Encode the SHA-256 digest as lowercase hexadecimal ASCII.
effect(mmap) fn ssc18_sha_emit_hex(b:int, i:int) -> int =
  let w = bslice_get_u64_le(b, 256 + i * 8) in
  let p = 1664 + i * 8 in
  let z =
    buf_set_byte(b, p, hex_ch((w >> 28) & 15)) + buf_set_byte(b, p + 1, hex_ch((w >> 24) & 15)) +
    buf_set_byte(b, p + 2, hex_ch((w >> 20) & 15)) + buf_set_byte(b, p + 3, hex_ch((w >> 16) & 15)) +
    buf_set_byte(b, p + 4, hex_ch((w >> 12) & 15)) + buf_set_byte(b, p + 5, hex_ch((w >> 8) & 15)) +
    buf_set_byte(b, p + 6, hex_ch((w >> 4) & 15)) + buf_set_byte(b, p + 7, hex_ch(w & 15)) in
  b;

/// Compute the full 64-char SHA-256 hex digest of an arena slice.
effect(mmap) fn ssc18_sha256_hex_at(b:int, src:int, slen:int, dst_hex:int) -> int =
  let z0 = bslice_put_u64_le(b, 256, 1779033703) + bslice_put_u64_le(b, 264, 3144134277) +
           bslice_put_u64_le(b, 272, 1013904242) + bslice_put_u64_le(b, 280, 2773480762) +
           bslice_put_u64_le(b, 288, 1359893119) + bslice_put_u64_le(b, 296, 2600822924) +
           bslice_put_u64_le(b, 304, 528734635) + bslice_put_u64_le(b, 312, 1541459225) +
           bslice_put_u64_le(b, 176, src) + bslice_put_u64_le(b, 184, slen) in
  let nblk = slen / 64 in
  let rem = slen - nblk * 64 in
  let b1 = iterate(core_sha_full_blk_step, nblk, b) in
  let b2 = iterate(ssc18_sha_tail_copy, rem, b1) in
  let z1 = buf_set_byte(b2, 1024 + rem, 128) + bslice_put_u64_le(b2, 168, rem + 1) in
  let b3 = iterate(ssc18_sha_zero_tail, 64, b2) in
  let b4 = (rem + 1) > 56 ?
    (let bc = ssc18_sha_compress(b3, 1024) in
     (let _w = bslice_put_u64_le(bc, 168, 0) in iterate(ssc18_sha_zero_tail, 64, bc))) : b3 in
  let bits = slen * 8 in
  let z2 =
    buf_set_byte(b4, 1024 + 56, (bits >> 56) & 255) + buf_set_byte(b4, 1024 + 57, (bits >> 48) & 255) +
    buf_set_byte(b4, 1024 + 58, (bits >> 40) & 255) + buf_set_byte(b4, 1024 + 59, (bits >> 32) & 255) +
    buf_set_byte(b4, 1024 + 60, (bits >> 24) & 255) + buf_set_byte(b4, 1024 + 61, (bits >> 16) & 255) +
    buf_set_byte(b4, 1024 + 62, (bits >> 8) & 255) + buf_set_byte(b4, 1024 + 63, bits & 255) in
  let b5 = ssc18_sha_compress(b4, 1024) in
  let b6 = iterate(ssc18_sha_emit_hex, 8, b5) in
  let b7 = (b6 + (bslice_copy_n(b6, dst_hex, b6, 1664, 64) & 0)) in
  buf_set_byte(b7, dst_hex + 64, 0);

// ---- Filesystem helpers ----
/// Read the next chunk from a file descriptor into arena memory.
effect(mmap, read) fn read_step(b:int, _k:int) -> int =
  let st = bslice_get_u64_le(b, 40) in
  let tot = bslice_get_u64_le(b, 32) in
  let cap = bslice_get_u64_le(b, 64) in
  let z = (st != 0 || tot >= cap) ? 0 :
    (let fd = bslice_get_u64_le(b, 48) in
     let dst = bslice_get_u64_le(b, 56) in
     let n = sys_read(fd, b + dst + tot, cap - tot) in
     n == (0 - 4) ? 0 :
     (n < 0 ? bslice_put_u64_le(b, 40, 2) : (n == 0 ? bslice_put_u64_le(b, 40, 1) : bslice_put_u64_le(b, 32, tot + n)))) in
  b;

/// Read an entire open file descriptor into a bounded arena buffer.
effect(mmap, read) fn read_file_fd(b:int, fd:int, dst:int, cap:int) -> int =
  let z = bslice_put_u64_le(b, 32, 0) + bslice_put_u64_le(b, 40, 0) + bslice_put_u64_le(b, 48, fd) + bslice_put_u64_le(b, 56, dst) + bslice_put_u64_le(b, 64, cap) in
  let b1 = iterate(read_step, 4096, b) in
  bslice_get_u64_le(b1, 40) == 2 ? (0 - 1) : bslice_get_u64_le(b1, 32);

/// Open and read an entire file by path into arena memory.
effect(mmap, openat, fstat, read, close) fn ssc18_read_file(b:int, path_off:int, dst:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, b + path_off, 655360, 0) in
  fd < 0 ? fd :
  (let frc = sys_fstat(fd, b + 5120) in
   frc < 0 ? (sys_close(fd) >= (0 - 1000000) ? (0 - 1) : (0 - 1)) :
   (let mode = bslice_get_u32_le(b, 5120 + 24) in
    (mode & 61440) != 32768 ? (sys_close(fd) >= (0 - 1000000) ? (0 - 1) : (0 - 1)) :
    (let n = read_file_fd(b, fd, dst, cap) in
     sys_close(fd) >= (0 - 1000000) ? n : n)));

/// Return a file's size in bytes if it exists, or -1 otherwise.
effect(mmap, openat, fstat, close) fn file_size_if_exists(b:int, path_off:int) -> int =
  let fd = sys_openat(0 - 100, b + path_off, 655360, 0) in
  fd < 0 ? 0 :
  (let frc = sys_fstat(fd, b + 5120) in
   let cl = sys_close(fd) in
   (frc < 0 || cl < (0 - 1000000)) ? 0 :
   ((bslice_get_u32_le(b, 5120 + 24) & 61440) != 32768 ? 0 : bslice_get_u64_le(b, 5120 + 48)));

/// Check whether a path refers to a directory.
effect(mmap, lstat) fn is_dir(b:int, path_off:int) -> int =
  sys_lstat(b + path_off, b + 5120) < 0 ? 0 : ((bslice_get_u32_le(b, 5120 + 24) & 61440) == 16384 ? 1 : 0);

/// Check whether a path refers to a regular file.
effect(mmap, lstat) fn is_reg_file(b:int, path_off:int) -> int =
  sys_lstat(b + path_off, b + 5120) < 0 ? 0 : ((bslice_get_u32_le(b, 5120 + 24) & 61440) == 32768 ? 1 : 0);

/// Return arena offset of interned string pool literal 0.
effect(mmap) fn ssc_ip_0(b:int) -> int = let _w = ((buf_set_u64(b, 16384, 7277929598995948908) & 0) + (buf_set_u64(b, 16392, 7349995989125919596) & 0) + buf_set_byte(b,16400,110) + buf_set_byte(b,16401,0) + buf_set_byte(b,16402,114) + buf_set_byte(b,16403,101)) in b;
/// Return arena offset of interned string pool literal 1.
effect(mmap) fn ssc_ip_1(b:int) -> int = let _w = ((buf_set_u64(b, 16404, 7277943877379126641) & 0) + (buf_set_u64(b, 16412, 7854404629683336046) & 0) + buf_set_byte(b,16420,97) + buf_set_byte(b,16421,116) + buf_set_byte(b,16422,99) + buf_set_byte(b,16423,104)) in b;
/// Return arena offset of interned string pool literal 2.
effect(mmap) fn ssc_ip_2(b:int) -> int = let _w = ((buf_set_u64(b, 16424, 31088096227717632) & 0) + (buf_set_u64(b, 16432, 8319395808918400617) & 0) + buf_set_byte(b,16440,0) + buf_set_byte(b,16441,98) + buf_set_byte(b,16442,111) + buf_set_byte(b,16443,111)) in b;
/// Return arena offset of interned string pool literal 3.
effect(mmap) fn ssc_ip_3(b:int) -> int = let _w = ((buf_set_u64(b, 16444, 6125023553670873196) & 0) + (buf_set_u64(b, 16452, 8315650672144376179) & 0) + buf_set_byte(b,16460,45) + buf_set_byte(b,16461,115) + buf_set_byte(b,16462,121) + buf_set_byte(b,16463,109)) in b;
/// Return arena offset of interned string pool literal 4.
effect(mmap) fn ssc_ip_4(b:int) -> int = let _w = ((buf_set_u64(b, 16464, 8245937480770809698) & 0) + (buf_set_u64(b, 16472, 7955956326615690853) & 0) + buf_set_byte(b,16480,100) + buf_set_byte(b,16481,101) + buf_set_byte(b,16482,120) + buf_set_byte(b,16483,124)) in b;
/// Return arena offset of interned string pool literal 5.
effect(mmap) fn ssc_ip_5(b:int) -> int = let _w = ((buf_set_u64(b, 16484, 7306101356553926001) & 0) + (buf_set_u64(b, 16492, 7525622121326474096) & 0) + buf_set_byte(b,16500,124) + buf_set_byte(b,16501,105) + buf_set_byte(b,16502,110) + buf_set_byte(b,16503,118)) in b;
/// Return arena offset of interned string pool literal 6.
effect(mmap) fn ssc_ip_6(b:int) -> int = let _w = ((buf_set_u64(b, 16504, 8963698594996120673) & 0) + (buf_set_u64(b, 16512, 6566316874772275568) & 0) + buf_set_byte(b,16520,97) + buf_set_byte(b,16521,114) + buf_set_byte(b,16522,103) + buf_set_byte(b,16523,115)) in b;
/// Return arena offset of interned string pool literal 7.
effect(mmap) fn ssc_ip_7(b:int) -> int = let _w = ((buf_set_u64(b, 16524, 6000765073007455790) & 0) + (buf_set_u64(b, 16532, 6866950678017299295) & 0) + buf_set_byte(b,16540,83) + buf_set_byte(b,16541,84) + buf_set_byte(b,16542,79) + buf_set_byte(b,16543,82)) in b;
/// Return arena offset of interned string pool literal 8.
effect(mmap) fn ssc_ip_8(b:int) -> int = let _w = ((buf_set_u64(b, 16544, 2891394838283304261) & 0) + (buf_set_u64(b, 16552, 2336936577129475701) & 0) + buf_set_byte(b,16560,115) + buf_set_byte(b,16561,117) + buf_set_byte(b,16562,98) + buf_set_byte(b,16563,99)) in b;
/// Return arena offset of interned string pool literal 9.
effect(mmap) fn ssc_ip_9(b:int) -> int = let _w = ((buf_set_u64(b, 16564, 732226839668157807) & 0) + (buf_set_u64(b, 16572, 4777572994326415104) & 0) + buf_set_byte(b,16580,79) + buf_set_byte(b,16581,76) + buf_set_byte(b,16582,95) + buf_set_byte(b,16583,83)) in b;
/// Return arena offset of interned string pool literal 10.
effect(mmap) fn ssc_ip_10(b:int) -> int = let _w = ((buf_set_u64(b, 16584, 5278577467224903508) & 0) + (buf_set_u64(b, 16592, 8029473307804311628) & 0) + buf_set_byte(b,16600,119) + buf_set_byte(b,16601,110) + buf_set_byte(b,16602,32) + buf_set_byte(b,16603,111)) in b;
/// Return arena offset of interned string pool literal 11.
effect(mmap) fn ssc_ip_11(b:int) -> int = let _w = ((buf_set_u64(b, 16604, 2860304059430000) & 0) + (buf_set_u64(b, 16612, 5711212323505394503) & 0) + buf_set_byte(b,16620,76) + buf_set_byte(b,16621,95) + buf_set_byte(b,16622,83) + buf_set_byte(b,16623,84)) in b;
/// Return arena offset of interned string pool literal 12.
effect(mmap) fn ssc_ip_12(b:int) -> int = let _w = ((buf_set_u64(b, 16624, 5496996590113870415) & 0) + (buf_set_u64(b, 16632, 8387223622006351904) & 0) + buf_set_byte(b,16640,32) + buf_set_byte(b,16641,110) + buf_set_byte(b,16642,111) + buf_set_byte(b,16643,116)) in b;
/// Return arena offset of interned string pool literal 13.
effect(mmap) fn ssc_ip_13(b:int) -> int = let _w = ((buf_set_u64(b, 16644, 732226840003831328) & 0) + (buf_set_u64(b, 16652, 4777572994326415104) & 0) + buf_set_byte(b,16660,79) + buf_set_byte(b,16661,76) + buf_set_byte(b,16662,95) + buf_set_byte(b,16663,83)) in b;
/// Return arena offset of interned string pool literal 14.
effect(mmap) fn ssc_ip_14(b:int) -> int = let _w = ((buf_set_u64(b, 16664, 5278577467224903508) & 0) + (buf_set_u64(b, 16672, 8029476550202630220) & 0) + buf_set_byte(b,16680,116) + buf_set_byte(b,16681,32) + buf_set_byte(b,16682,119) + buf_set_byte(b,16683,114)) in b;
/// Return arena offset of interned string pool literal 15.
effect(mmap) fn ssc_ip_15(b:int) -> int = let _w = ((buf_set_u64(b, 16684, 7306085893295928425) & 0) + (buf_set_u64(b, 16692, 6007611992343980408) & 0) + buf_set_byte(b,16700,89) + buf_set_byte(b,16701,77) + buf_set_byte(b,16702,66) + buf_set_byte(b,16703,79)) in b;
/// Return arena offset of interned string pool literal 16.
effect(mmap) fn ssc_ip_16(b:int) -> int = let _w = ((buf_set_u64(b, 16704, 4415025510377283404) & 0) + (buf_set_u64(b, 16712, 7594801940790853958) & 0) + buf_set_byte(b,16720,108) + buf_set_byte(b,16721,101) + buf_set_byte(b,16722,32) + buf_set_byte(b,16723,110)) in b;
/// Return arena offset of interned string pool literal 17.
effect(mmap) fn ssc_ip_17(b:int) -> int = let _w = ((buf_set_u64(b, 16724, 7236850772546188399) & 0) + (buf_set_u64(b, 16732, 6436593103720679977) & 0) + buf_set_byte(b,16740,77) + buf_set_byte(b,16741,66) + buf_set_byte(b,16742,79) + buf_set_byte(b,16743,76)) in b;
/// Return arena offset of interned string pool literal 18.
effect(mmap) fn ssc_ip_18(b:int) -> int = let _w = ((buf_set_u64(b, 16744, 5061277776054866783) & 0) + (buf_set_u64(b, 16752, 8533873964975147329) & 0) + buf_set_byte(b,16760,97) + buf_set_byte(b,16761,108) + buf_set_byte(b,16762,105) + buf_set_byte(b,16763,100)) in b;
/// Return arena offset of interned string pool literal 19.
effect(mmap) fn ssc_ip_19(b:int) -> int = let _w = ((buf_set_u64(b, 16764, 2336364775232598816) & 0) + (buf_set_u64(b, 16772, 5116100349604487534) & 0) + buf_set_byte(b,16780,83) + buf_set_byte(b,16781,95) + buf_set_byte(b,16782,83) + buf_set_byte(b,16783,89)) in b;
/// Return arena offset of interned string pool literal 20.
effect(mmap) fn ssc_ip_20(b:int) -> int = let _w = ((buf_set_u64(b, 16784, 5716285495807263309) & 0) + (buf_set_u64(b, 16792, 2327315652143826258) & 0) + buf_set_byte(b,16800,40) + buf_set_byte(b,16801,115) + buf_set_byte(b,16802,121) + buf_set_byte(b,16803,109)) in b;
/// Return arena offset of interned string pool literal 21.
effect(mmap) fn ssc_ip_21(b:int) -> int = let _w = ((buf_set_u64(b, 16804, 2338616625293193058) & 0) + (buf_set_u64(b, 16812, 2860261093764966) & 0) + buf_set_byte(b,16820,71) + buf_set_byte(b,16821,83) + buf_set_byte(b,16822,95) + buf_set_byte(b,16823,83)) in b;
/// Return arena offset of interned string pool literal 22.
effect(mmap) fn ssc_ip_22(b:int) -> int = let _w = ((buf_set_u64(b, 16824, 6076305103604829529) & 0) + (buf_set_u64(b, 16832, 5496996590113870415) & 0) + buf_set_byte(b,16840,32) + buf_set_byte(b,16841,40) + buf_set_byte(b,16842,97) + buf_set_byte(b,16843,109)) in b;
/// Return arena offset of interned string pool literal 23.
effect(mmap) fn ssc_ip_23(b:int) -> int = let _w = ((buf_set_u64(b, 16844, 2338341753106950498) & 0) + (buf_set_u64(b, 16852, 732235640072927603) & 0) + buf_set_byte(b,16860,0) + buf_set_byte(b,16861,102) + buf_set_byte(b,16862,105) + buf_set_byte(b,16863,108)) in b;
/// Return arena offset of interned string pool literal 24.
effect(mmap) fn ssc_ip_24(b:int) -> int = let _w = ((buf_set_u64(b, 16864, 8313474953448393061) & 0) + (buf_set_u64(b, 16872, 8751348629336383848) & 0) + buf_set_byte(b,16880,109) + buf_set_byte(b,16881,98) + buf_set_byte(b,16882,111) + buf_set_byte(b,16883,108)) in b;
/// Return arena offset of interned string pool literal 25.
effect(mmap) fn ssc_ip_25(b:int) -> int = let _w = ((buf_set_u64(b, 16884, 7809088313493844745) & 0) + (buf_set_u64(b, 16892, 6873740311502614121) & 0) + buf_set_byte(b,16900,108) + buf_set_byte(b,16901,105) + buf_set_byte(b,16902,110) + buf_set_byte(b,16903,101)) in b;
/// Return arena offset of interned string pool literal 26.
effect(mmap) fn ssc_ip_26(b:int) -> int = let _w = ((buf_set_u64(b, 16904, 6875993199622058761) & 0) + (buf_set_u64(b, 16912, 8289216191258519667) & 0) + buf_set_byte(b,16920,105) + buf_set_byte(b,16921,103) + buf_set_byte(b,16922,110) + buf_set_byte(b,16923,97)) in b;
/// Return arena offset of interned string pool literal 27.
effect(mmap) fn ssc_ip_27(b:int) -> int = let _w = ((buf_set_u64(b, 16924, 6000765073146148212) & 0) + (buf_set_u64(b, 16932, 6866950678017299295) & 0) + buf_set_byte(b,16940,73) + buf_set_byte(b,16941,78) + buf_set_byte(b,16942,68) + buf_set_byte(b,16943,69)) in b;
/// Return arena offset of interned string pool literal 28.
effect(mmap) fn ssc_ip_28(b:int) -> int = let _w = ((buf_set_u64(b, 16944, 8007491754507910488) & 0) + (buf_set_u64(b, 16952, 8606222894696854645) & 0) + buf_set_byte(b,16960,115) + buf_set_byte(b,16961,61) + buf_set_byte(b,16962,0) + buf_set_byte(b,16963,32)) in b;
/// Return arena offset of interned string pool literal 29.
effect(mmap) fn ssc_ip_29(b:int) -> int = let _w = ((buf_set_u64(b, 16964, 2305910575045831014) & 0) + (buf_set_u64(b, 16972, 5116156742524691557) & 0) + buf_set_byte(b,16980,83) + buf_set_byte(b,16981,95) + buf_set_byte(b,16982,81) + buf_set_byte(b,16983,85)) in b;
/// Return arena offset of interned string pool literal 30.
effect(mmap) fn ssc_ip_30(b:int) -> int = let _w = ((buf_set_u64(b, 16984, 6004214541097456197) & 0) + (buf_set_u64(b, 16992, 2305910515033531936) & 0) + buf_set_byte(b,17000,115) + buf_set_byte(b,17001,121) + buf_set_byte(b,17002,109) + buf_set_byte(b,17003,98)) in b;
/// Return arena offset of interned string pool literal 31.
effect(mmap) fn ssc_ip_31(b:int) -> int = let _w = ((buf_set_u64(b, 17004, 7956009101425470575) & 0) + (buf_set_u64(b, 17012, 7811887316279849829) & 0) + buf_set_byte(b,17020,101) + buf_set_byte(b,17021,95) + buf_set_byte(b,17022,98) + buf_set_byte(b,17023,121)) in b;
/// Return arena offset of interned string pool literal 32.
effect(mmap) fn ssc_ip_32(b:int) -> int = let _w = ((buf_set_u64(b, 17024, 7022272904380507508) & 0) + (buf_set_u64(b, 17032, 8392847542695847794) & 0) + buf_set_byte(b,17040,101) + buf_set_byte(b,17041,115) + buf_set_byte(b,17042,61) + buf_set_byte(b,17043,0)) in b;
/// Return arena offset of interned string pool literal 33.
effect(mmap) fn ssc_ip_33(b:int) -> int = let _w = ((buf_set_u64(b, 17044, 6875993199622058784) & 0) + (buf_set_u64(b, 17052, 2305910575046359394) & 0) + buf_set_byte(b,17060,100) + buf_set_byte(b,17061,101) + buf_set_byte(b,17062,112) + buf_set_byte(b,17063,115)) in b;
/// Return arena offset of interned string pool literal 34.
effect(mmap) fn ssc_ip_34(b:int) -> int = let _w = ((buf_set_u64(b, 17064, 17296853162353247) & 0) + (buf_set_u64(b, 17072, 7088517870739878176) & 0) + buf_set_byte(b,17080,121) + buf_set_byte(b,17081,116) + buf_set_byte(b,17082,101) + buf_set_byte(b,17083,115)) in b;
/// Return arena offset of interned string pool literal 35.
effect(mmap) fn ssc_ip_35(b:int) -> int = let _w = ((buf_set_u64(b, 17084, 7234318537355952189) & 0) + (buf_set_u64(b, 17092, 17296853162353247) & 0) + buf_set_byte(b,17100,32) + buf_set_byte(b,17101,115) + buf_set_byte(b,17102,97) + buf_set_byte(b,17103,118)) in b;
/// Return arena offset of interned string pool literal 36.
effect(mmap) fn ssc_ip_36(b:int) -> int = let _w = ((buf_set_u64(b, 17104, 8386670486354357865) & 0) + (buf_set_u64(b, 17112, 4428006439409156157) & 0) + buf_set_byte(b,17120,0) + buf_set_byte(b,17121,32) + buf_set_byte(b,17122,102) + buf_set_byte(b,17123,105)) in b;
/// Return arena offset of interned string pool literal 37.
effect(mmap) fn ssc_ip_37(b:int) -> int = let _w = ((buf_set_u64(b, 17124, 3833233334085838188) & 0) + (buf_set_u64(b, 17132, 7092458523543485750) & 0) + buf_set_byte(b,17140,111) + buf_set_byte(b,17141,108) + buf_set_byte(b,17142,95) + buf_set_byte(b,17143,115)) in b;
/// Return arena offset of interned string pool literal 38.
effect(mmap) fn ssc_ip_38(b:int) -> int = let _w = ((buf_set_u64(b, 17144, 2305910312243716456) & 0) + (buf_set_u64(b, 17152, 7304676303518721387) & 0) + buf_set_byte(b,17160,108) + buf_set_byte(b,17161,102) + buf_set_byte(b,17162,95) + buf_set_byte(b,17163,98)) in b;
/// Return arena offset of interned string pool literal 39.
effect(mmap) fn ssc_ip_39(b:int) -> int = let _w = ((buf_set_u64(b, 17164, 2484579883353994361) & 0) + (buf_set_u64(b, 17172, 7310875413622975343) & 0) + buf_set_byte(b,17180,44) + buf_set_byte(b,17181,34) + buf_set_byte(b,17182,102) + buf_set_byte(b,17183,105)) in b;
/// Return arena offset of interned string pool literal 40.
effect(mmap) fn ssc_ip_40(b:int) -> int = let _w = ((buf_set_u64(b, 17184, 3180104433881212268) & 0) + (buf_set_u64(b, 17192, 2480479963308454690) & 0) + buf_set_byte(b,17200,58) + buf_set_byte(b,17201,34) + buf_set_byte(b,17202,0) + buf_set_byte(b,17203,34)) in b;
/// Return arena offset of interned string pool literal 41.
effect(mmap) fn ssc_ip_41(b:int) -> int = let _w = ((buf_set_u64(b, 17204, 6878248293792686636) & 0) + (buf_set_u64(b, 17212, 3170598057073863020) & 0) + buf_set_byte(b,17220,34) + buf_set_byte(b,17221,101) + buf_set_byte(b,17222,110) + buf_set_byte(b,17223,100)) in b;
/// Return arena offset of interned string pool literal 42.
effect(mmap) fn ssc_ip_42(b:int) -> int = let _w = ((buf_set_u64(b, 17224, 16363367688662111) & 0) + (buf_set_u64(b, 17232, 7088495854803624492) & 0) + buf_set_byte(b,17240,121) + buf_set_byte(b,17241,116) + buf_set_byte(b,17242,101) + buf_set_byte(b,17243,115)) in b;
/// Return arena offset of interned string pool literal 43.
effect(mmap) fn ssc_ip_43(b:int) -> int = let _w = ((buf_set_u64(b, 17244, 7888462812920429090) & 0) + (buf_set_u64(b, 17252, 7310601558543855458) & 0) + buf_set_byte(b,17260,115) + buf_set_byte(b,17261,34) + buf_set_byte(b,17262,58) + buf_set_byte(b,17263,0)) in b;
/// Return arena offset of interned string pool literal 44.
effect(mmap) fn ssc_ip_44(b:int) -> int = let _w = ((buf_set_u64(b, 17264, 7160568859116970540) & 0) + (buf_set_u64(b, 17272, 3170598057325524335) & 0) + buf_set_byte(b,17280,34) + buf_set_byte(b,17281,102) + buf_set_byte(b,17282,105) + buf_set_byte(b,17283,108)) in b;
/// Return arena offset of interned string pool literal 45.
effect(mmap) fn ssc_ip_45(b:int) -> int = let _w = ((buf_set_u64(b, 17284, 3906083645759381349) & 0) + (buf_set_u64(b, 17292, 8296241988112628258) & 0) + buf_set_byte(b,17300,121) + buf_set_byte(b,17301,109) + buf_set_byte(b,17302,98) + buf_set_byte(b,17303,111)) in b;
/// Return arena offset of interned string pool literal 46.
effect(mmap) fn ssc_ip_46(b:int) -> int = let _w = ((buf_set_u64(b, 17304, 3906083645759381356) & 0) + (buf_set_u64(b, 17312, 8296241988112628258) & 0) + buf_set_byte(b,17320,105) + buf_set_byte(b,17321,103) + buf_set_byte(b,17322,110) + buf_set_byte(b,17323,97)) in b;
/// Return arena offset of interned string pool literal 47.
effect(mmap) fn ssc_ip_47(b:int) -> int = let _w = ((buf_set_u64(b, 17324, 9634068613461364) & 0) + (buf_set_u64(b, 17332, 6876840936184359970) & 0) + buf_set_byte(b,17340,108) + buf_set_byte(b,17341,105) + buf_set_byte(b,17342,98) + buf_set_byte(b,17343,99)) in b;
/// Return arena offset of interned string pool literal 48.
effect(mmap) fn ssc_ip_48(b:int) -> int = let _w = ((buf_set_u64(b, 17344, 2462454651370617378) & 0) + (buf_set_u64(b, 17352, 7304676303518721387) & 0) + buf_set_byte(b,17360,108) + buf_set_byte(b,17361,102) + buf_set_byte(b,17362,95) + buf_set_byte(b,17363,98)) in b;
/// Return arena offset of interned string pool literal 49.
effect(mmap) fn ssc_ip_49(b:int) -> int = let _w = ((buf_set_u64(b, 17364, 9007263174380319865) & 0) + (buf_set_u64(b, 17372, 4412750418332811274) & 0) + buf_set_byte(b,17380,32) + buf_set_byte(b,17381,83) + buf_set_byte(b,17382,89) + buf_set_byte(b,17383,77)) in b;
/// Return arena offset of interned string pool literal 50.
effect(mmap) fn ssc_ip_50(b:int) -> int = let _w = ((buf_set_u64(b, 17384, 2891311099188891458) & 0) + (buf_set_u64(b, 17392, 3833233334081693952) & 0) + buf_set_byte(b,17400,54) + buf_set_byte(b,17401,61) + buf_set_byte(b,17402,0) + buf_set_byte(b,17403,32)) in b;
/// Return arena offset of interned string pool literal 51.
effect(mmap) fn ssc_ip_51(b:int) -> int = let _w = ((buf_set_u64(b, 17404, 2319124010337385789) & 0) + (buf_set_u64(b, 17412, 7594793363874862163) & 0) + buf_set_byte(b,17420,108) + buf_set_byte(b,17421,101) + buf_set_byte(b,17422,95) + buf_set_byte(b,17423,98)) in b;
/// Return arena offset of interned string pool literal 52.
effect(mmap) fn ssc_ip_52(b:int) -> int = let _w = ((buf_set_u64(b, 17424, 3399936507617047673) & 0) + (buf_set_u64(b, 17432, 5283671599269364768) & 0) + buf_set_byte(b,17440,71) + buf_set_byte(b,17441,78) + buf_set_byte(b,17442,65) + buf_set_byte(b,17443,84)) in b;
/// Return arena offset of interned string pool literal 53.
effect(mmap) fn ssc_ip_53(b:int) -> int = let _w = ((buf_set_u64(b, 17444, 3399936288034738773) & 0) + (buf_set_u64(b, 17452, 6869191504271856672) & 0) + buf_set_byte(b,17460,83) + buf_set_byte(b,17461,84) + buf_set_byte(b,17462,65) + buf_set_byte(b,17463,82)) in b;
/// Return arena offset of interned string pool literal 54.
effect(mmap) fn ssc_ip_54(b:int) -> int = let _w = ((buf_set_u64(b, 17464, 4707422897533094484) & 0) + (buf_set_u64(b, 17472, 4921947718500566866) & 0) + buf_set_byte(b,17480,10) + buf_set_byte(b,17481,0) + buf_set_byte(b,17482,123) + buf_set_byte(b,17483,34)) in b;
/// Return arena offset of interned string pool literal 55.
effect(mmap) fn ssc_ip_55(b:int) -> int = let _w = ((buf_set_u64(b, 17484, 4189029829056493939) & 0) + (buf_set_u64(b, 17492, 8244230690810495010) & 0) + buf_set_byte(b,17500,101) + buf_set_byte(b,17501,99) + buf_set_byte(b,17502,116) + buf_set_byte(b,17503,105)) in b;
/// Return arena offset of interned string pool literal 56.
effect(mmap) fn ssc_ip_56(b:int) -> int = let _w = ((buf_set_u64(b, 17504, 8245921739928923759) & 0) + (buf_set_u64(b, 17512, 7215378079226683767) & 0) + buf_set_byte(b,17520,101) + buf_set_byte(b,17521,112) + buf_set_byte(b,17522,115) + buf_set_byte(b,17523,34)) in b;
/// Return arena offset of interned string pool literal 57.
effect(mmap) fn ssc_ip_57(b:int) -> int = let _w = ((buf_set_u64(b, 17524, 7594232444597852986) & 0) + (buf_set_u64(b, 17532, 2481042943442642290) & 0) + buf_set_byte(b,17540,58) + buf_set_byte(b,17541,34) + buf_set_byte(b,17542,114) + buf_set_byte(b,17543,101)) in b;
/// Return arena offset of interned string pool literal 58.
effect(mmap) fn ssc_ip_58(b:int) -> int = let _w = ((buf_set_u64(b, 17544, 2462380915388736886) & 0) + (buf_set_u64(b, 17552, 2482453599547580771) & 0) + buf_set_byte(b,17560,58) + buf_set_byte(b,17561,91) + buf_set_byte(b,17562,0) + buf_set_byte(b,17563,93)) in b;
/// Return arena offset of interned string pool literal 59.
effect(mmap) fn ssc_ip_59(b:int) -> int = let _w = ((buf_set_u64(b, 17564, 7809082816003187244) & 0) + (buf_set_u64(b, 17572, 8462954442816447081) & 0) + buf_set_byte(b,17580,101) + buf_set_byte(b,17581,125) + buf_set_byte(b,17582,10) + buf_set_byte(b,17583,0)) in b;
/// Return arena offset of interned string pool literal 60.
effect(mmap) fn ssc_ip_60(b:int) -> int = let _w = ((buf_set_u64(b, 17584, 7376740494592467299) & 0) + (buf_set_u64(b, 17592, 7812726531568266345) & 0) + buf_set_byte(b,17600,101) + buf_set_byte(b,17601,114) + buf_set_byte(b,17602,9) + buf_set_byte(b,17603,99)) in b;
/// Return arena offset of interned string pool literal 61.
effect(mmap) fn ssc_ip_61(b:int) -> int = let _w = ((buf_set_u64(b, 17604, 7594862710704860257) & 0) + (buf_set_u64(b, 17612, 7308335460844660076) & 0) + buf_set_byte(b,17620,101) + buf_set_byte(b,17621,10) + buf_set_byte(b,17622,0) + buf_set_byte(b,17623,123)) in b;
/// Return arena offset of interned string pool literal 62.
effect(mmap) fn ssc_ip_62(b:int) -> int = let _w = ((buf_set_u64(b, 17624, 4189037482855720482) & 0) + (buf_set_u64(b, 17632, 8026097854317734912) & 0) + buf_set_byte(b,17640,108) + buf_set_byte(b,17641,115) + buf_set_byte(b,17642,34) + buf_set_byte(b,17643,58)) in b;
/// Return arena offset of interned string pool literal 63.
effect(mmap) fn ssc_ip_63(b:int) -> int = let _w = ((buf_set_u64(b, 17644, 8315165967900617728) & 0) + (buf_set_u64(b, 17652, 8243314079630572066) & 0) + buf_set_byte(b,17660,111) + buf_set_byte(b,17661,109) + buf_set_byte(b,17662,34) + buf_set_byte(b,17663,58)) in b;
/// Return arena offset of interned string pool literal 64.
effect(mmap) fn ssc_ip_64(b:int) -> int = let _w = ((buf_set_u64(b, 17664, 8030593382510362658) & 0) + (buf_set_u64(b, 17672, 4189022119707172717) & 0) + buf_set_byte(b,17680,34) + buf_set_byte(b,17681,0) + buf_set_byte(b,17682,34) + buf_set_byte(b,17683,44)) in b;
/// Return arena offset of interned string pool literal 65.
effect(mmap) fn ssc_ip_65(b:int) -> int = let _w = ((buf_set_u64(b, 17684, 2449995830370726946) & 0) + (buf_set_u64(b, 17692, 7811887588728644140) & 0) + buf_set_byte(b,17700,101) + buf_set_byte(b,17701,34) + buf_set_byte(b,17702,58) + buf_set_byte(b,17703,34)) in b;
/// Return arena offset of interned string pool literal 66.
effect(mmap) fn ssc_ip_66(b:int) -> int = let _w = ((buf_set_u64(b, 17704, 8030518997239538176) & 0) + (buf_set_u64(b, 17712, 3180104433881216111) & 0) + buf_set_byte(b,17720,34) + buf_set_byte(b,17721,105) + buf_set_byte(b,17722,110) + buf_set_byte(b,17723,118)) in b;
/// Return arena offset of interned string pool literal 67.
effect(mmap) fn ssc_ip_67(b:int) -> int = let _w = ((buf_set_u64(b, 17724, 7234316338085850209) & 0) + (buf_set_u64(b, 17732, 4189038621173441375) & 0) + buf_set_byte(b,17740,0) + buf_set_byte(b,17741,44) + buf_set_byte(b,17742,34) + buf_set_byte(b,17743,115)) in b;
/// Return arena offset of interned string pool literal 68.
effect(mmap) fn ssc_ip_68(b:int) -> int = let _w = ((buf_set_u64(b, 17744, 4189037512970366329) & 0) + (buf_set_u64(b, 17752, 7308332182701539419) & 0) + buf_set_byte(b,17760,34) + buf_set_byte(b,17761,58) + buf_set_byte(b,17762,34) + buf_set_byte(b,17763,0)) in b;
/// Return arena offset of interned string pool literal 69.
effect(mmap) fn ssc_ip_69(b:int) -> int = let _w = ((buf_set_u64(b, 17764, 5207098233668457287) & 0) + (buf_set_u64(b, 17772, 2329560872135250493) & 0) + buf_set_byte(b,17780,114) + buf_set_byte(b,17781,101) + buf_set_byte(b,17782,97) + buf_set_byte(b,17783,115)) in b;
/// Return arena offset of interned string pool literal 70.
effect(mmap) fn ssc_ip_70(b:int) -> int = let _w = ((buf_set_u64(b, 17784, 6874019606193598063) & 0) + (buf_set_u64(b, 17792, 7881077475028068467) & 0) + buf_set_byte(b,17800,105) + buf_set_byte(b,17801,115) + buf_set_byte(b,17802,109) + buf_set_byte(b,17803,97)) in b;
/// Return arena offset of interned string pool literal 71.
effect(mmap) fn ssc_ip_71(b:int) -> int = let _w = ((buf_set_u64(b, 17804, 7309474570953057140) & 0) + (buf_set_u64(b, 17812, 6000765292171850851) & 0) + buf_set_byte(b,17820,95) + buf_set_byte(b,17821,80) + buf_set_byte(b,17822,65) + buf_set_byte(b,17823,84)) in b;
/// Return arena offset of interned string pool literal 72.
effect(mmap) fn ssc_ip_72(b:int) -> int = let _w = ((buf_set_u64(b, 17824, 4847362235527153731) & 0) + (buf_set_u64(b, 17832, 7957705928737955924) & 0) + buf_set_byte(b,17840,61) + buf_set_byte(b,17841,115) + buf_set_byte(b,17842,121) + buf_set_byte(b,17843,109)) in b;
/// Return arena offset of interned string pool literal 73.
effect(mmap) fn ssc_ip_73(b:int) -> int = let _w = ((buf_set_u64(b, 17844, 3630297619368800098) & 0) + (buf_set_u64(b, 17852, 7020394290784187957) & 0) + buf_set_byte(b,17860,116) + buf_set_byte(b,17861,99) + buf_set_byte(b,17862,104) + buf_set_byte(b,17863,32)) in b;
/// Return arena offset of interned string pool literal 74.
effect(mmap) fn ssc_ip_74(b:int) -> int = let _w = ((buf_set_u64(b, 17864, 17289199227861363) & 0) + (buf_set_u64(b, 17872, 7310577382458942752) & 0) + buf_set_byte(b,17880,100) + buf_set_byte(b,17881,61) + buf_set_byte(b,17882,0) + buf_set_byte(b,17883,32)) in b;
/// Return arena offset of interned string pool literal 75.
effect(mmap) fn ssc_ip_75(b:int) -> int = let _w = ((buf_set_u64(b, 17884, 17289139417539425) & 0) + (buf_set_u64(b, 17892, 5116156682512721440) & 0) + buf_set_byte(b,17900,83) + buf_set_byte(b,17901,95) + buf_set_byte(b,17902,80) + buf_set_byte(b,17903,65)) in b;
/// Return arena offset of interned string pool literal 76.
effect(mmap) fn ssc_ip_76(b:int) -> int = let _w = ((buf_set_u64(b, 17904, 5496996590114063188) & 0) + (buf_set_u64(b, 17912, 7161124112489916448) & 0) + buf_set_byte(b,17920,101) + buf_set_byte(b,17921,109) + buf_set_byte(b,17922,101) + buf_set_byte(b,17923,110)) in b;
/// Return arena offset of interned string pool literal 77.
effect(mmap) fn ssc_ip_77(b:int) -> int = let _w = ((buf_set_u64(b, 17924, 8027139070292271220) & 0) + (buf_set_u64(b, 17932, 6000765072138595957) & 0) + buf_set_byte(b,17940,95) + buf_set_byte(b,17941,80) + buf_set_byte(b,17942,65) + buf_set_byte(b,17943,84)) in b;
/// Return arena offset of interned string pool literal 78.
effect(mmap) fn ssc_ip_78(b:int) -> int = let _w = ((buf_set_u64(b, 17944, 2327315652143827011) & 0) + (buf_set_u64(b, 17952, 7235433442201987368) & 0) + buf_set_byte(b,17960,32) + buf_set_byte(b,17961,114) + buf_set_byte(b,17962,101) + buf_set_byte(b,17963,112)) in b;
/// Return arena offset of interned string pool literal 79.
effect(mmap) fn ssc_ip_79(b:int) -> int = let _w = ((buf_set_u64(b, 17964, 8389754676364665196) & 0) + (buf_set_u64(b, 17972, 4706366421880277545) & 0) + buf_set_byte(b,17980,84) + buf_set_byte(b,17981,67) + buf_set_byte(b,17982,72) + buf_set_byte(b,17983,61)) in b;
/// Return arena offset of interned string pool literal 80.
effect(mmap) fn ssc_ip_80(b:int) -> int = let _w = ((buf_set_u64(b, 17984, 2327891869672493636) & 0) + (buf_set_u64(b, 17992, 6000765292189084006) & 0) + buf_set_byte(b,18000,95) + buf_set_byte(b,18001,80) + buf_set_byte(b,18002,65) + buf_set_byte(b,18003,84)) in b;
/// Return arena offset of interned string pool literal 81.
effect(mmap) fn ssc_ip_81(b:int) -> int = let _w = ((buf_set_u64(b, 18004, 2327315652143827011) & 0) + (buf_set_u64(b, 18012, 2337497310694564392) & 0) + buf_set_byte(b,18020,119) + buf_set_byte(b,18021,114) + buf_set_byte(b,18022,105) + buf_set_byte(b,18023,116)) in b;
/// Return arena offset of interned string pool literal 82.
effect(mmap) fn ssc_ip_82(b:int) -> int = let _w = ((buf_set_u64(b, 18024, 3414694410383142757) & 0) + (buf_set_u64(b, 18032, 8243030313072028771) & 0) + buf_set_byte(b,18040,114) + buf_set_byte(b,18041,111) + buf_set_byte(b,18042,114) + buf_set_byte(b,18043,41)) in b;
/// Return arena offset of interned string pool literal 83.
effect(mmap) fn ssc_ip_83(b:int) -> int = let _w = ((buf_set_u64(b, 18044, 6071222143021416458) & 0) + (buf_set_u64(b, 18052, 2327315652143827011) & 0) + buf_set_byte(b,18060,40) + buf_set_byte(b,18061,99) + buf_set_byte(b,18062,97) + buf_set_byte(b,18063,110)) in b;
/// Return arena offset of interned string pool literal 84.
effect(mmap) fn ssc_ip_84(b:int) -> int = let _w = ((buf_set_u64(b, 18064, 7018141364398616430) & 0) + (buf_set_u64(b, 18072, 7306916073207522676) & 0) + buf_set_byte(b,18080,32) + buf_set_byte(b,18081,102) + buf_set_byte(b,18082,105) + buf_set_byte(b,18083,108)) in b;
/// Return arena offset of interned string pool literal 85.
effect(mmap) fn ssc_ip_85(b:int) -> int = let _w = ((buf_set_u64(b, 18084, 5791439210230196581) & 0) + (buf_set_u64(b, 18092, 5278577467274253377) & 0) + buf_set_byte(b,18100,76) + buf_set_byte(b,18101,32) + buf_set_byte(b,18102,40) + buf_set_byte(b,18103,115)) in b;
/// Return arena offset of interned string pool literal 86.
effect(mmap) fn ssc_ip_86(b:int) -> int = let _w = ((buf_set_u64(b, 18104, 7598266502351380852) & 0) + (buf_set_u64(b, 18112, 8245935278387127668) & 0) + buf_set_byte(b,18120,41) + buf_set_byte(b,18121,10) + buf_set_byte(b,18122,0) + buf_set_byte(b,18123,71)) in b;
/// Return arena offset of interned string pool literal 87.
effect(mmap) fn ssc_ip_87(b:int) -> int = let _w = ((buf_set_u64(b, 18124, 4415853463788871507) & 0) + (buf_set_u64(b, 18132, 8391094649905299782) & 0) + buf_set_byte(b,18140,97) + buf_set_byte(b,18141,103) + buf_set_byte(b,18142,101) + buf_set_byte(b,18143,32)) in b;
/// Return arena offset of interned string pool literal 88.
effect(mmap) fn ssc_ip_88(b:int) -> int = let _w = ((buf_set_u64(b, 18144, 8243030304398865254) & 0) + (buf_set_u64(b, 18152, 6000765072139513714) & 0) + buf_set_byte(b,18160,95) + buf_set_byte(b,18161,80) + buf_set_byte(b,18162,65) + buf_set_byte(b,18163,84)) in b;
/// Return arena offset of interned string pool literal 89.
effect(mmap) fn ssc_ip_89(b:int) -> int = let _w = ((buf_set_u64(b, 18164, 2327315652143827011) & 0) + (buf_set_u64(b, 18172, 7142820503700665128) & 0) + buf_set_byte(b,18180,108) + buf_set_byte(b,18181,111) + buf_set_byte(b,18182,115) + buf_set_byte(b,18183,101)) in b;
/// Return arena offset of interned string pool literal 90.
effect(mmap) fn ssc_ip_90(b:int) -> int = let _w = ((buf_set_u64(b, 18184, 732242237411452192) & 0) + (buf_set_u64(b, 18192, 4851574512037349120) & 0) + buf_set_byte(b,18200,72) + buf_set_byte(b,18201,61) + buf_set_byte(b,18202,70) + buf_set_byte(b,18203,65)) in b;
/// Return arena offset of interned string pool literal 91.
effect(mmap) fn ssc_ip_91(b:int) -> int = let _w = ((buf_set_u64(b, 18204, 7020660410091064393) & 0) + (buf_set_u64(b, 18212, 8245935278387127661) & 0) + buf_set_byte(b,18220,41) + buf_set_byte(b,18221,10) + buf_set_byte(b,18222,0) + buf_set_byte(b,18223,71)) in b;
/// Return arena offset of interned string pool literal 92.
effect(mmap) fn ssc_ip_92(b:int) -> int = let _w = ((buf_set_u64(b, 18224, 4415853463788871507) & 0) + (buf_set_u64(b, 18232, 7811887317673787728) & 0) + buf_set_byte(b,18240,101) + buf_set_byte(b,18241,61) + buf_set_byte(b,18242,0) + buf_set_byte(b,18243,32)) in b;
/// Return arena offset of interned string pool literal 93.
effect(mmap) fn ssc_ip_93(b:int) -> int = let _w = ((buf_set_u64(b, 18244, 8313482662797736307) & 0) + (buf_set_u64(b, 18252, 8245922028366815592) & 0) + buf_set_byte(b,18260,101) + buf_set_byte(b,18261,61) + buf_set_byte(b,18262,0) + buf_set_byte(b,18263,32)) in b;
/// Return arena offset of interned string pool literal 94.
effect(mmap) fn ssc_ip_94(b:int) -> int = let _w = ((buf_set_u64(b, 18264, 8313482662797736307) & 0) + (buf_set_u64(b, 18272, 8243122676040687976) & 0) + buf_set_byte(b,18280,61) + buf_set_byte(b,18281,0) + buf_set_byte(b,18282,32) + buf_set_byte(b,18283,102)) in b;
/// Return arena offset of interned string pool literal 95.
effect(mmap) fn ssc_ip_95(b:int) -> int = let _w = ((buf_set_u64(b, 18284, 6872889351075097705) & 0) + (buf_set_u64(b, 18292, 17281515749008738) & 0) + buf_set_byte(b,18300,32) + buf_set_byte(b,18301,102) + buf_set_byte(b,18302,105) + buf_set_byte(b,18303,108)) in b;
/// Return arena offset of interned string pool literal 96.
effect(mmap) fn ssc_ip_96(b:int) -> int = let _w = ((buf_set_u64(b, 18304, 7377282536578441061) & 0) + (buf_set_u64(b, 18312, 7955925402129687924) & 0) + buf_set_byte(b,18320,118) + buf_set_byte(b,18321,97) + buf_set_byte(b,18322,108) + buf_set_byte(b,18323,105)) in b;
/// Return arena offset of interned string pool literal 97.
effect(mmap) fn ssc_ip_97(b:int) -> int = let _w = ((buf_set_u64(b, 18324, 8751443385714499940) & 0) + (buf_set_u64(b, 18332, 3242659297656529517) & 0) + buf_set_byte(b,18340,45) + buf_set_byte(b,18341,111) + buf_set_byte(b,18342,117) + buf_set_byte(b,18343,116)) in b;
/// Return arena offset of interned string pool literal 98.
effect(mmap) fn ssc_ip_98(b:int) -> int = let _w = ((buf_set_u64(b, 18344, 3242722992117853440) & 0) + (buf_set_u64(b, 18352, 3242718675395179309) & 0) + buf_set_byte(b,18360,45) + buf_set_byte(b,18361,100) + buf_set_byte(b,18362,101) + buf_set_byte(b,18363,112)) in b;
/// Return arena offset of interned string pool literal 99.
effect(mmap) fn ssc_ip_99(b:int) -> int = let _w = ((buf_set_u64(b, 18364, 3242725238322965875) & 0) + (buf_set_u64(b, 18372, 3255258579974973997) & 0) + buf_set_byte(b,18380,115) + buf_set_byte(b,18381,104) + buf_set_byte(b,18382,97) + buf_set_byte(b,18383,50)) in b;
/// Return arena offset of interned string pool literal 100.
effect(mmap) fn ssc_ip_100(b:int) -> int = let _w = ((buf_set_u64(b, 18384, 8316297128200648245) & 0) + (buf_set_u64(b, 18392, 7311142586141180020) & 0) + buf_set_byte(b,18400,114) + buf_set_byte(b,18401,115) + buf_set_byte(b,18402,101) + buf_set_byte(b,18403,0)) in b;
/// Return arena offset of interned string pool literal 101.
effect(mmap) fn ssc_ip_101(b:int) -> int = let _w = ((buf_set_u64(b, 18404, 3242712057134853421) & 0) + (buf_set_u64(b, 18412, 7959393456083854381) & 0) + buf_set_byte(b,18420,0) + buf_set_byte(b,18421,45) + buf_set_byte(b,18422,45) + buf_set_byte(b,18423,98)) in b;
/// Return arena offset of interned string pool literal 102.
effect(mmap) fn ssc_ip_102(b:int) -> int = let _w = ((buf_set_u64(b, 18424, 3255258588665045857) & 0) + (buf_set_u64(b, 18432, 8299417658566146149) & 0) + buf_set_byte(b,18440,104) + buf_set_byte(b,18441,97) + buf_set_byte(b,18442,50) + buf_set_byte(b,18443,53)) in b;
/// Return arena offset of interned string pool literal 103.
effect(mmap) fn ssc_ip_103(b:int) -> int = let _w = ((buf_set_u64(b, 18444, 7309474571167268918) & 0) + (buf_set_u64(b, 18452, 3271139904296154211) & 0) + buf_set_byte(b,18460,115) + buf_set_byte(b,18461,104) + buf_set_byte(b,18462,97) + buf_set_byte(b,18463,50)) in b;
/// Return arena offset of interned string pool literal 104.
effect(mmap) fn ssc_ip_104(b:int) -> int = let _w = ((buf_set_u64(b, 18464, 8533873986663102005) & 0) + (buf_set_u64(b, 18472, 3271148665999813729) & 0) + buf_set_byte(b,18480,100) + buf_set_byte(b,18481,105) + buf_set_byte(b,18482,114) + buf_set_byte(b,18483,0)) in b;
/// Return arena offset of interned string pool literal 105.
effect(mmap) fn ssc_ip_105(b:int) -> int = let _w = ((buf_set_u64(b, 18484, 7810770566350843181) & 0) + (buf_set_u64(b, 18492, 8142640503157844224) & 0) + buf_set_byte(b,18500,117) + buf_set_byte(b,18501,101) + buf_set_byte(b,18502,114) + buf_set_byte(b,18503,121)) in b;
/// Return arena offset of interned string pool literal 106.
effect(mmap) fn ssc_ip_106(b:int) -> int = let _w = ((buf_set_u64(b, 18504, 8243558138731914240) & 0) + (buf_set_u64(b, 18512, 7022922066188333153) & 0) + buf_set_byte(b,18520,108) + buf_set_byte(b,18521,105) + buf_set_byte(b,18522,100) + buf_set_byte(b,18523,97)) in b;
/// Return arena offset of interned string pool literal 107.
effect(mmap) fn ssc_ip_107(b:int) -> int = let _w = ((buf_set_u64(b, 18524, 7521983764478584180) & 0) + (buf_set_u64(b, 18532, 7506656636751407104) & 0) + buf_set_byte(b,18540,0) + buf_set_byte(b,18541,45) + buf_set_byte(b,18542,45) + buf_set_byte(b,18543,104)) in b;
/// Return arena offset of interned string pool literal 108.
effect(mmap) fn ssc_ip_108(b:int) -> int = let _w = (buf_set_byte(b, 18544, 101) + buf_set_byte(b, 18545, 108) + buf_set_byte(b, 18546, 112) + buf_set_byte(b, 18547, 0)) in b;

/// Initialize string pool group 0 in arena memory.
effect(mmap) fn init_g_0(b:int) -> int =
  let x_0 = ssc_ip_0(b) in
  let x_1 = ssc_ip_1(x_0) in
  let x_2 = ssc_ip_2(x_1) in
  let x_3 = ssc_ip_3(x_2) in
  let x_4 = ssc_ip_4(x_3) in
  let x_5 = ssc_ip_5(x_4) in
  let x_6 = ssc_ip_6(x_5) in
  let x_7 = ssc_ip_7(x_6) in
  let x_8 = ssc_ip_8(x_7) in
  let x_9 = ssc_ip_9(x_8) in
  let x_10 = ssc_ip_10(x_9) in
  let x_11 = ssc_ip_11(x_10) in
  let x_12 = ssc_ip_12(x_11) in
  let x_13 = ssc_ip_13(x_12) in
  let x_14 = ssc_ip_14(x_13) in
  let x_15 = ssc_ip_15(x_14) in
  x_15;
/// Initialize string pool group 1 in arena memory.
effect(mmap) fn init_g_1(b:int) -> int =
  let x_16 = ssc_ip_16(b) in
  let x_17 = ssc_ip_17(x_16) in
  let x_18 = ssc_ip_18(x_17) in
  let x_19 = ssc_ip_19(x_18) in
  let x_20 = ssc_ip_20(x_19) in
  let x_21 = ssc_ip_21(x_20) in
  let x_22 = ssc_ip_22(x_21) in
  let x_23 = ssc_ip_23(x_22) in
  let x_24 = ssc_ip_24(x_23) in
  let x_25 = ssc_ip_25(x_24) in
  let x_26 = ssc_ip_26(x_25) in
  let x_27 = ssc_ip_27(x_26) in
  let x_28 = ssc_ip_28(x_27) in
  let x_29 = ssc_ip_29(x_28) in
  let x_30 = ssc_ip_30(x_29) in
  let x_31 = ssc_ip_31(x_30) in
  x_31;
/// Initialize string pool group 2 in arena memory.
effect(mmap) fn init_g_2(b:int) -> int =
  let x_32 = ssc_ip_32(b) in
  let x_33 = ssc_ip_33(x_32) in
  let x_34 = ssc_ip_34(x_33) in
  let x_35 = ssc_ip_35(x_34) in
  let x_36 = ssc_ip_36(x_35) in
  let x_37 = ssc_ip_37(x_36) in
  let x_38 = ssc_ip_38(x_37) in
  let x_39 = ssc_ip_39(x_38) in
  let x_40 = ssc_ip_40(x_39) in
  let x_41 = ssc_ip_41(x_40) in
  let x_42 = ssc_ip_42(x_41) in
  let x_43 = ssc_ip_43(x_42) in
  let x_44 = ssc_ip_44(x_43) in
  let x_45 = ssc_ip_45(x_44) in
  let x_46 = ssc_ip_46(x_45) in
  let x_47 = ssc_ip_47(x_46) in
  x_47;
/// Initialize string pool group 3 in arena memory.
effect(mmap) fn init_g_3(b:int) -> int =
  let x_48 = ssc_ip_48(b) in
  let x_49 = ssc_ip_49(x_48) in
  let x_50 = ssc_ip_50(x_49) in
  let x_51 = ssc_ip_51(x_50) in
  let x_52 = ssc_ip_52(x_51) in
  let x_53 = ssc_ip_53(x_52) in
  let x_54 = ssc_ip_54(x_53) in
  let x_55 = ssc_ip_55(x_54) in
  let x_56 = ssc_ip_56(x_55) in
  let x_57 = ssc_ip_57(x_56) in
  let x_58 = ssc_ip_58(x_57) in
  let x_59 = ssc_ip_59(x_58) in
  let x_60 = ssc_ip_60(x_59) in
  let x_61 = ssc_ip_61(x_60) in
  let x_62 = ssc_ip_62(x_61) in
  let x_63 = ssc_ip_63(x_62) in
  x_63;
/// Initialize string pool group 4 in arena memory.
effect(mmap) fn init_g_4(b:int) -> int =
  let x_64 = ssc_ip_64(b) in
  let x_65 = ssc_ip_65(x_64) in
  let x_66 = ssc_ip_66(x_65) in
  let x_67 = ssc_ip_67(x_66) in
  let x_68 = ssc_ip_68(x_67) in
  let x_69 = ssc_ip_69(x_68) in
  let x_70 = ssc_ip_70(x_69) in
  let x_71 = ssc_ip_71(x_70) in
  let x_72 = ssc_ip_72(x_71) in
  let x_73 = ssc_ip_73(x_72) in
  let x_74 = ssc_ip_74(x_73) in
  let x_75 = ssc_ip_75(x_74) in
  let x_76 = ssc_ip_76(x_75) in
  let x_77 = ssc_ip_77(x_76) in
  let x_78 = ssc_ip_78(x_77) in
  let x_79 = ssc_ip_79(x_78) in
  x_79;
/// Initialize string pool group 5 in arena memory.
effect(mmap) fn init_g_5(b:int) -> int =
  let x_80 = ssc_ip_80(b) in
  let x_81 = ssc_ip_81(x_80) in
  let x_82 = ssc_ip_82(x_81) in
  let x_83 = ssc_ip_83(x_82) in
  let x_84 = ssc_ip_84(x_83) in
  let x_85 = ssc_ip_85(x_84) in
  let x_86 = ssc_ip_86(x_85) in
  let x_87 = ssc_ip_87(x_86) in
  let x_88 = ssc_ip_88(x_87) in
  let x_89 = ssc_ip_89(x_88) in
  let x_90 = ssc_ip_90(x_89) in
  let x_91 = ssc_ip_91(x_90) in
  let x_92 = ssc_ip_92(x_91) in
  let x_93 = ssc_ip_93(x_92) in
  let x_94 = ssc_ip_94(x_93) in
  let x_95 = ssc_ip_95(x_94) in
  x_95;
/// Initialize string pool group 6 in arena memory.
effect(mmap) fn init_g_6(b:int) -> int =
  let x_96 = ssc_ip_96(b) in
  let x_97 = ssc_ip_97(x_96) in
  let x_98 = ssc_ip_98(x_97) in
  let x_99 = ssc_ip_99(x_98) in
  let x_100 = ssc_ip_100(x_99) in
  let x_101 = ssc_ip_101(x_100) in
  let x_102 = ssc_ip_102(x_101) in
  let x_103 = ssc_ip_103(x_102) in
  let x_104 = ssc_ip_104(x_103) in
  let x_105 = ssc_ip_105(x_104) in
  let x_106 = ssc_ip_106(x_105) in
  let x_107 = ssc_ip_107(x_106) in
  let x_108 = ssc_ip_108(x_107) in
  x_108;

/// Initialize all interned string pool groups and SHA-256 constants.
effect(mmap) fn ssc18_init_pool(b:int) -> int =
  let g_0 = init_g_0(b) in
  let g_1 = init_g_1(g_0) in
  let g_2 = init_g_2(g_1) in
  let g_3 = init_g_3(g_2) in
  let g_4 = init_g_4(g_3) in
  let g_5 = init_g_5(g_4) in
  let g_6 = init_g_6(g_5) in
  g_6;


// ---- Keyword check (exact match to symbol_store_core.c) ----
/// Check whether a slice matches a specific GS language keyword.
effect(mmap) fn kw_match(b:int, off:int, len:int, k_off:int, k_len:int) -> int =
  len == k_len ? sneq_at(b, off, k_off, len) : 0;

/// Check whether an identifier token is a reserved GS keyword.
effect(mmap) fn is_keyword(b:int, off:int, len:int) -> int =
  (kw_match(b, off, len, 16384, 3) != 0 ||
   kw_match(b, off, len, 16388, 2) != 0 ||
   kw_match(b, off, len, 16391, 4) != 0 ||
   kw_match(b, off, len, 16396, 2) != 0 ||
   kw_match(b, off, len, 16399, 2) != 0 ||
   kw_match(b, off, len, 16402, 8) != 0 ||
   kw_match(b, off, len, 16411, 7) != 0 ||
   kw_match(b, off, len, 16419, 5) != 0 ||
   kw_match(b, off, len, 16425, 6) != 0 ||
   kw_match(b, off, len, 16432, 3) != 0 ||
   kw_match(b, off, len, 16436, 4) != 0 ||
   kw_match(b, off, len, 16441, 4) != 0 ||
   kw_match(b, off, len, 16446, 4) != 0) ? 1 : 0;

// ---- Line & signature scanners on g_fbuf (base = 2097152) or arbitrary base ----


/// Locate the next newline byte within a source slice.
effect(mmap) fn find_nl_gen(b:int, base:int, start:int, end:int) -> int =
  find_nl_scr(b, 4400, base, start, end);

/// Trim trailing // line comment outside string literals.
effect(mmap) fn strip_comment_step(b:int, i:int) -> int =
  let z = bslice_get_u64_le(b, 216) != 0 ? 0 :
    (let p = bslice_get_u64_le(b, 192) + i in
     let base = bslice_get_u64_le(b, 480) in
     (buf_byte(b, base + p) == 47 && buf_byte(b, base + p + 1) == 47) ?
       (bslice_put_u64_le(b, 208, p) + bslice_put_u64_le(b, 216, 1)) : 0) in
  b;

/// Step back past trailing horizontal whitespace.
effect(mmap) fn trim_right_step(b:int, _k:int) -> int =
  let eff = bslice_get_u64_le(b, 208) in
  let ls = bslice_get_u64_le(b, 192) in
  let base = bslice_get_u64_le(b, 480) in
  let z = (eff > ls && ssc18_is_space(buf_byte(b, base + eff - 1)) != 0) ? bslice_put_u64_le(b, 208, eff - 1) : 0 in
  b;

/// Check whether a source line ends with a semicolon.
effect(mmap) fn line_ends_with_semi_at(b:int, base:int, ls:int, le:int) -> int =
  let z = bslice_put_u64_le(b, 480, base) + bslice_put_u64_le(b, 192, ls) + bslice_put_u64_le(b, 200, le) + bslice_put_u64_le(b, 208, le) + bslice_put_u64_le(b, 216, 0) in
  let b1 = (le > ls + 1) ? iterate(strip_comment_step, le - ls - 1, b) : b in
  let b2 = iterate(trim_right_step, le - ls, b1) in
  let eff = bslice_get_u64_le(b2, 208) in
  (eff > ls && buf_byte(b2, base + eff - 1) == 59) ? 1 : 0;



/// Find the end offset of a function signature on a line.
effect(mmap) fn find_sig_end_at(b:int, base:int, ls:int, le:int) -> int =
  let p = find_eq_scr(b, 4400, base, ls, le) in
  let z = bslice_put_u64_le(b, 480, base) + bslice_put_u64_le(b, 192, ls) + bslice_put_u64_le(b, 208, p) in
  let b2 = iterate(trim_right_step, p > ls ? (p - ls) : 0, b + (z & 0)) in
  bslice_get_u64_le(b2, 208);

/// Scan the function identifier name after the fn keyword.
effect(mmap) fn fn_ident_step(b:int, _k:int) -> int =
  let p = bslice_get_u64_le(b, 224) in
  let le = bslice_get_u64_le(b, 200) in
  let base = bslice_get_u64_le(b, 480) in
  let z = (p < le && ssc18_is_ident(buf_byte(b, base + p)) != 0) ? bslice_put_u64_le(b, 224, p + 1) : 0 in
  b;

/// Skip whitespace between the fn keyword and its identifier.
effect(mmap) fn fn_space_step(b:int, _k:int) -> int =
  let p = bslice_get_u64_le(b, 224) in
  let le = bslice_get_u64_le(b, 200) in
  let base = bslice_get_u64_le(b, 480) in
  let z = (p < le && ssc18_is_space(buf_byte(b, base + p)) != 0) ? bslice_put_u64_le(b, 224, p + 1) : 0 in
  b;

/// Parse whether a source line declares a GS function.
effect(mmap) fn line_has_fn_decl_at(b:int, base:int, n:int, ls:int, le:int, name_dst:int, name_cap:int) -> int =
  (le - ls < 4) ? 0 :
  ((buf_byte(b, base + ls) == 102 && buf_byte(b, base + ls + 1) == 110 && buf_byte(b, base + ls + 2) == 32) ?
    (let p0 = ls + 3 in
     (p0 >= n || ssc18_is_ident_start(buf_byte(b, base + p0)) == 0) ? 0 :
     (let z = bslice_put_u64_le(b, 480, base) + bslice_put_u64_le(b, 200, le) + bslice_put_u64_le(b, 224, p0) in
      let b1 = iterate(fn_ident_step, le - p0, b) in
      let p1 = bslice_get_u64_le(b1, 224) in
      let nl = p1 - p0 in
      (nl == 0 || nl + 1 > name_cap) ? 0 :
      (let b2 = iterate(fn_space_step, le - p1, b1) in
       let p2 = bslice_get_u64_le(b2, 224) in
       (p2 >= le || buf_byte(b2, base + p2) != 40) ? 0 :
       (let b3 = (b2 + (bslice_copy_n(b2, name_dst, b2, base + p0, nl) & 0)) in
        (let _w = buf_set_byte(b3, name_dst + nl, 0) in 1))))) : 0);

// ---- SymRec helpers (g_syms base=262144, stride=256) ----
/// Return arena offset for a symbol table record by index.
fn sym_off(idx:int) -> int = 262144 + idx * 256;
/// Return arena offset for a file table record by index.
fn file_off(idx:int) -> int = 131072 + idx * 256;
/// Return arena offset for a file SHA-256 record by index.
fn fsha_off(idx:int) -> int = 196608 + idx * 72;

/// Accumulate one line inside a function body while parsing symbols.
effect(mmap) fn parse_inner_step(b:int, _k:int) -> int =
  let stop = bslice_get_u64_le(b, 1864) in
  let pos = bslice_get_u64_le(b, 120) in
  let n = bslice_get_u64_le(b, 144) in
  let z = (stop != 0 || pos >= n) ? bslice_put_u64_le(b, 1864, 1) :
    (let l2s = pos in
     let l2e = find_nl_gen(b, 2097152, pos, n) in
     let np = l2e < n ? (l2e + 1) : l2e in
     let line = bslice_get_u64_le(b, 128) + 1 in
     let z1 = bslice_put_u64_le(b, 120, np) + bslice_put_u64_le(b, 128, line) + bslice_put_u64_le(b, 1840, line) + bslice_put_u64_le(b, 1848, np) in
     (line_ends_with_semi_at(b, 2097152, l2s, l2e) != 0) ?
       (bslice_put_u64_le(b, 1856, 1) + bslice_put_u64_le(b, 1864, 1)) : 0) in
  b;

/// Scan one source line for top-level function definitions.
effect(mmap) fn parse_file_step(b:int, _k:int) -> int =
  let pos = bslice_get_u64_le(b, 120) in
  let n = bslice_get_u64_le(b, 144) in
  pos >= n ? b :
  (let ls = pos in
   let le = find_nl_gen(b, 2097152, pos, n) in
   let np = le < n ? (le + 1) : le in
   let line = bslice_get_u64_le(b, 128) in
   let z0 = bslice_put_u64_le(b, 120, np) in
   let has = line_has_fn_decl_at(b, 2097152, n, ls, le, 5376, 96) in
   let b1 = has == 0 ? b :
     (let sig_end = find_sig_end_at(b, 2097152, ls, le) in
      let fe = line_ends_with_semi_at(b, 2097152, ls, le) in
      let z1 = bslice_put_u64_le(b, 1816, line) + bslice_put_u64_le(b, 1824, ls) + bslice_put_u64_le(b, 1832, sig_end) +
               bslice_put_u64_le(b, 1840, line) + bslice_put_u64_le(b, 1848, np) + bslice_put_u64_le(b, 1856, fe) + bslice_put_u64_le(b, 1864, fe) in
      let b2 = (fe == 0) ? iterate(parse_inner_step, 4096, b) : b in
      let ns = bslice_get_u64_le(b2, 16) in
      (bslice_get_u64_le(b2, 1856) != 0 && ns < 2048) ?
        (let so = sym_off(ns) in
         let b3 = ssc18_scopy_at(b2, so, 5376, 96) in
         let s_off = bslice_get_u64_le(b3, 1824) in
         let e_off = bslice_get_u64_le(b3, 1848) in
         let z2 = bslice_put_u64_le(b3, so + 96, bslice_get_u64_le(b3, 1816)) +
                  bslice_put_u64_le(b3, so + 104, bslice_get_u64_le(b3, 1840)) +
                  bslice_put_u64_le(b3, so + 112, s_off) +
                  bslice_put_u64_le(b3, so + 120, e_off) +
                  bslice_put_u64_le(b3, so + 128, bslice_get_u64_le(b3, 1832)) +
                  bslice_put_u64_le(b3, so + 136, bslice_get_u64_le(b3, 136)) +
                  bslice_put_u64_le(b3, so + 216, ssc18_slen_at(b3, so, 96)) in
         let b4 = ssc18_sha256_hex_at(b3, 2097152 + s_off, e_off - s_off, so + 144) in
         let z3 = bslice_put_u64_le(b4, 16, ns + 1) + bslice_put_u64_le(b4, 152, bslice_get_u64_le(b4, 152) + 1) in
         b4) : b2) in
   (let _w = bslice_put_u64_le(b1, 128, bslice_get_u64_le(b1, 128) + 1) in b1));

/// Parse all top-level function symbols from a single .gs file.
effect(mmap) fn parse_file_syms(b:int, n:int, fidx:int, append_mode:int) -> int =
  let z0 = append_mode == 0 ? bslice_put_u64_le(b, 16, 0) : 0 in
  let z1 = z0 + bslice_put_u64_le(b, 120, 0) + bslice_put_u64_le(b, 128, 1) + bslice_put_u64_le(b, 136, fidx) + bslice_put_u64_le(b, 144, n) + bslice_put_u64_le(b, 152, 0) in
  iterate(parse_file_step, 65536, b);

// Find unique symbol name -> writes q_idx(1880), q_cnt(1888); returns 1 if cnt==1
/// Scan one symbol record while searching by unique name.
effect(mmap) fn ssc_find_sym_step(b:int, i:int) -> int =
  let z = ssc18_seq_at(b, sym_off(i), bslice_get_u64_le(b, 488), 96) != 0 ?
    (bslice_put_u64_le(b, 1888, bslice_get_u64_le(b, 1888) + 1) + bslice_put_u64_le(b, 1880, i)) : 0 in
  b;

/// Find a symbol index if its name occurs uniquely in the table.
effect(mmap) fn find_sym_unique(b:int, name_off:int) -> int =
  let ns = bslice_get_u64_le(b, 16) in
  let z = bslice_put_u64_le(b, 488, name_off) + bslice_put_u64_le(b, 1880, 0) + bslice_put_u64_le(b, 1888, 0) in
  let b1 = iterate(ssc_find_sym_step, ns, b) in
  bslice_get_u64_le(b1, 1888) == 1 ? 1 : 0;

// ---- collect_direct_calls (writes callees[64] at 40960, count in d_nc=240) ----
/// Check whether a callee index is already recorded in direct calls.
effect(mmap) fn cd_dup_step(b:int, k:int) -> int =
  let z = bslice_get_u64_le(b, 40960 + k * 8) == bslice_get_u64_le(b, 1744) ? bslice_put_u64_le(b, 1752, 1) : 0 in
  b;

/// Check one identifier token for a matching direct call target.
effect(mmap) fn cd_sym_step(b:int, j:int) -> int =
  let stop = bslice_get_u64_le(b, 1736) in
  let z = stop != 0 ? 0 :
    (let i = bslice_get_u64_le(b, 248) + j in
     let il = bslice_get_u64_le(b, 1728) in
     let is_off = bslice_get_u64_le(b, 496) in
     let so = sym_off(i) in
     (bslice_get_u64_le(b, so + 216) == il && buf_byte(b, so) == buf_byte(b, 2097152 + is_off) && sneq_at(b, so, 2097152 + is_off, il) != 0) ?
       (let z1 = bslice_put_u64_le(b, 1744, i) + bslice_put_u64_le(b, 1752, 0) in
        let nc = bslice_get_u64_le(b, 240) in
        let b1 = (nc > 0) ? iterate(cd_dup_step, nc, b) : b in
        let z2 = (bslice_get_u64_le(b1, 1752) == 0 && nc < 64) ?
          (bslice_put_u64_le(b1, 40960 + nc * 8, i) + bslice_put_u64_le(b1, 240, nc + 1)) : 0 in
        z2 + bslice_put_u64_le(b1, 1736, 1)) : 0) in
  b;

/// Scan one character of a function body for direct call references.
effect(mmap) fn cd_step(b:int, _k:int) -> int =
  let p = bslice_get_u64_le(b, 224) in
  let end = bslice_get_u64_le(b, 232) in
  p >= end ? b :
  (let c = buf_byte(b, 2097152 + p) in
   ssc18_is_ident_start(c) == 0 ? ((let _w = bslice_put_u64_le(b, 224, p + 1) in b)) :
   (let z0 = bslice_put_u64_le(b, 480, 2097152) + bslice_put_u64_le(b, 200, end) + bslice_put_u64_le(b, 224, p) in
    let r0 = end - p in
    let l0 = r0 < 128 ? r0 : 128 in
    let b1 = iterate(fn_ident_step, l0, b) in
    let p1 = bslice_get_u64_le(b1, 224) in
    let il = p1 - p in
    let r1 = end - p1 in
    let l1 = r1 < 64 ? r1 : 64 in
    let b2 = iterate(fn_space_step, l1, b1) in
    let q = bslice_get_u64_le(b2, 224) in
    let b3 = (let _w = bslice_put_u64_le(b2, 224, p1) in b2) in
    (q < end && buf_byte(b3, 2097152 + q) == 40 && is_keyword(b3, 2097152 + p, il) == 0) ?
      (let src_so = sym_off(bslice_get_u64_le(b3, 392)) in
       let src_nl = ssc18_slen_at(b3, src_so, 96) in
       (src_nl == il && sneq_at(b3, src_so, 2097152 + p, il) != 0) ? b3 :
       (let z1 = bslice_put_u64_le(b3, 496, p) + bslice_put_u64_le(b3, 1728, il) + bslice_put_u64_le(b3, 1736, 0) in
        let cnt = bslice_get_u64_le(b3, 384) - bslice_get_u64_le(b3, 248) in
        (cnt > 0) ? iterate(cd_sym_step, cnt, b3) : b3)) : b3));

/// Collect direct callee indices referenced by a symbol body.
effect(mmap) fn collect_direct_calls(b:int, src_idx:int, start_sym:int, end_sym:int) -> int =
  let so = sym_off(src_idx) in
  let st = bslice_get_u64_le(b, so + 112) in
  let en = bslice_get_u64_le(b, so + 120) in
  let z = bslice_put_u64_le(b, 240, 0) + bslice_put_u64_le(b, 248, start_sym) + bslice_put_u64_le(b, 384, end_sym) +
          bslice_put_u64_le(b, 392, src_idx) + bslice_put_u64_le(b, 224, st) + bslice_put_u64_le(b, 232, en) in
  let b1 = (en > st) ? iterate(cd_step, en - st, b) : b in
  bslice_get_u64_le(b1, 240);

// ---- Iterative directory collector (dir_stack at 65536, dbuf at 32768) ----
/// Inspect one directory entry returned by getdents64.
effect(mmap, lstat) fn gd_entry_step(b:int, _k:int) -> int =
  let off = bslice_get_u64_le(b, 432) in
  let n = bslice_get_u64_le(b, 424) in
  off >= n ? b :
  (let reclen = bslice_get_u16_le(b, 32768 + off + 16) in
   let z0 = bslice_put_u64_le(b, 432, off + (reclen > 0 ? reclen : n)) in
   let name_off = 32768 + off + 19 in
   let is_dot = (buf_byte(b, name_off) == 46 && buf_byte(b, name_off + 1) == 0) ? 1 : 0 in
   let is_dot2 = (buf_byte(b, name_off) == 46 && buf_byte(b, name_off + 1) == 46 && buf_byte(b, name_off + 2) == 0) ? 1 : 0 in
   (is_dot == 0 && is_dot2 == 0) ?
     (let pl0 = bslice_get_u64_le(b, 440) in
      let nl = ssc18_slen_at(b, name_off, 256) in
      (pl0 + 1 + nl + 1 < 256) ?
        (let b1 = ssc18_scopy_at(b, 4864, 5376, 256) in
         let has_sl = (pl0 > 0 && buf_byte(b1, 4864 + pl0 - 1) == 47) ? 1 : 0 in
         let pl1 = has_sl != 0 ? pl0 : (pl0 + 1) in
         let zs = has_sl != 0 ? 0 : buf_set_byte(b1, 4864 + pl0, 47) in
         let b2 = ssc18_scopy_at(b1, 4864 + pl1, name_off, 256 - pl1) in
         is_dir(b2, 4864) != 0 ?
           (let sp = bslice_get_u64_le(b2, 408) in
            sp < 256 ? (let b3 = ssc18_scopy_at(b2, 65536 + sp * 256, 4864, 256) in
                        (let _w = bslice_put_u64_le(b3, 408, sp + 1) in b3)) : b2) :
           ((ssc18_ends_with_gs(b2, name_off) != 0 && bslice_get_u64_le(b2, 8) < 256) ?
             (let nf = bslice_get_u64_le(b2, 8) in
              let b3 = ssc18_scopy_at(b2, file_off(nf), 4864, 256) in
              (let _w = bslice_put_u64_le(b3, 8, nf + 1) in b3)) : b2)) : b) : b);

/// Iterate over getdents64 buffers while scanning a directory.
effect(mmap, getdents64, lstat) fn gd_read_step(b:int, _k:int) -> int =
  bslice_get_u64_le(b, 448) != 0 ? b :
  (let fd = bslice_get_u64_le(b, 416) in
   let n = sys_getdents64(fd, b + 32768, 8192) in
   n <= 0 ? ((let _w = bslice_put_u64_le(b, 448, 1) in b)) :
   (let z = bslice_put_u64_le(b, 424, n) + bslice_put_u64_le(b, 432, 0) in
    iterate(gd_entry_step, 512, b)));

/// Recurse into subdirectories collecting .gs source files.
effect(mmap, openat, getdents64, lstat, close) fn collect_dir_step(b:int, _k:int) -> int =
  let sp = bslice_get_u64_le(b, 408) in
  sp <= 0 ? b :
  (let nsp = sp - 1 in
   let b1 = ssc18_scopy_at(b, 5376, 65536 + nsp * 256, 256) in
   let pl = ssc18_slen_at(b1, 5376, 256) in
   let z0 = bslice_put_u64_le(b1, 408, nsp) + bslice_put_u64_le(b1, 440, pl) in
   let fd = sys_openat(0 - 100, b1 + 5376, 720896, 0) in
   fd < 0 ? b1 :
   (let z1 = bslice_put_u64_le(b1, 416, fd) + bslice_put_u64_le(b1, 448, 0) in
    let b2 = iterate(gd_read_step, 64, b1) in
    sys_close(fd) >= (0 - 1000000) ? b2 : b2));

/// Collect all .gs source file paths under a root directory.
effect(mmap, openat, getdents64, lstat, close) fn collect_gs_files(b:int, target_off:int) -> int =
  is_reg_file(b, target_off) != 0 ?
    ((ssc18_ends_with_gs(b, target_off) != 0 && bslice_get_u64_le(b, 8) < 256) ?
      (let nf = bslice_get_u64_le(b, 8) in
       let b1 = ssc18_scopy_at(b, file_off(nf), target_off, 256) in
       (let _w = bslice_put_u64_le(b1, 8, nf + 1) in b1)) : b) :
  (is_dir(b, target_off) == 0 ? b :
   (let b1 = ssc18_scopy_at(b, 65536, target_off, 256) in
    (let _w = bslice_put_u64_le(b1, 408, 1) in iterate(collect_dir_step, 512, b1))));

// ---- Sort g_files lexicographically ----
/// Compare and swap one pair during file path sorting.
effect(mmap) fn ssc18_sort_inner_step(b:int, j_off:int) -> int =
  let i = bslice_get_u64_le(b, 1872) in
  let j = i + 1 + j_off in
  ssc18_scmp_at(b, file_off(i), file_off(j), 256) > 0 ?
    (let b1 = ssc18_scopy_at(b, 6144, file_off(i), 256) in
     let b2 = ssc18_scopy_at(b1, file_off(i), file_off(j), 256) in
     ssc18_scopy_at(b2, file_off(j), 6144, 256)) : b;

/// Run one outer pass of deterministic file path sorting.
effect(mmap) fn ssc18_sort_outer_step(b:int, i:int) -> int =
  let nf = bslice_get_u64_le(b, 8) in
  let cnt = nf - i - 1 in
  (cnt <= (let _w = bslice_put_u64_le(b, 1872, i) in 0)) ? b : iterate(ssc18_sort_inner_step, cnt, b);

/// Deterministically sort collected .gs file paths lexicographically.
effect(mmap) fn sort_files(b:int) -> int =
  let nf = bslice_get_u64_le(b, 8) in
  nf <= 1 ? b : iterate(ssc18_sort_outer_step, nf, b);

// ---- build_dir_graph ----
/// Pass 1: parse symbols from every collected .gs file.
effect(mmap, openat, fstat, read, close) fn graph_p1_step(b:int, f:int) -> int =
  let n = ssc18_read_file(b, file_off(f), 2097152, 1048576) in
  n < 0 ? b :
  (let b1 = ssc18_sha256_hex_at(b, 2097152, n, fsha_off(f)) in
   parse_file_syms(b1, n, f, 1));

/// Append one directed dependency edge into the symbol graph.
effect(mmap) fn graph_add_edge_step(b:int, k:int) -> int =
  let ne = bslice_get_u64_le(b, 24) in
  ne >= 8192 ? b :
  (let z = bslice_put_u64_le(b, 786432 + ne * 8, bslice_get_u64_le(b, 1760)) +
           bslice_put_u64_le(b, 851968 + ne * 8, bslice_get_u64_le(b, 40960 + k * 8)) +
           bslice_put_u64_le(b, 24, ne + 1) in
   b);

/// Pass 2: extract direct call edges for one symbol.
effect(mmap) fn graph_p2_sym_step(b:int, s:int) -> int =
  let f = bslice_get_u64_le(b, 1768) in
  bslice_get_u64_le(b, sym_off(s) + 136) != f ? b :
  (let ns = bslice_get_u64_le(b, 16) in
   let nc = collect_direct_calls(b, s, 0, ns) in
   (nc <= (let _w = bslice_put_u64_le(b, 1760, s) in 0)) ? b : iterate(graph_add_edge_step, nc, b));

/// Pass 2: resolve direct call edges across all symbols.
effect(mmap, openat, fstat, read, close) fn graph_p2_step(b:int, f:int) -> int =
  let n = ssc18_read_file(b, file_off(f), 2097152, 1048576) in
  ((let _w = bslice_put_u64_le(b, 1768, f) in n < 0)) ? b :
  iterate(graph_p2_sym_step, bslice_get_u64_le(b, 16), b);

/// Build the full symbol and call graph for a source directory.
effect(mmap, openat, fstat, read, close, getdents64, lstat) fn build_dir_graph(b:int, target_off:int) -> int =
  let z = bslice_put_u64_le(b, 8, 0) + bslice_put_u64_le(b, 16, 0) + bslice_put_u64_le(b, 24, 0) in
  let b1 = collect_gs_files(b, target_off) in
  let b2 = sort_files(b1) in
  let nf = bslice_get_u64_le(b2, 8) in
  let b3 = nf > 0 ? iterate(graph_p1_step, nf, b2) : b2 in
  nf > 0 ? iterate(graph_p2_step, nf, b3) : b3;

// ---- BFS compute_invalidation (impacted at 41472, bfs_queue at 49152) ----
/// Clear one entry in the BFS invalidation visited array.
effect(mmap) fn inv_zero_step(b:int, i:int) -> int =
  buf_set_byte(b, 41472 + i, 0);

/// Seed the BFS queue with symbols defined in a changed file.
effect(mmap) fn inv_seed_step(b:int, i:int) -> int =
  ssc18_seq_at(b, sym_off(i), bslice_get_u64_le(b, 488), 96) != 0 ?
    (let qt = bslice_get_u64_le(b, 464) in
     let z = buf_set_byte(b, 41472 + i, 1) + bslice_put_u64_le(b, 49152 + qt * 8, i) + bslice_put_u64_le(b, 464, qt + 1) in
     b) : b;

/// Enqueue reverse callers along one incoming dependency edge.
effect(mmap) fn inv_edge_step(b:int, e:int) -> int =
  let cur = bslice_get_u64_le(b, 472) in
  bslice_get_u64_le(b, 851968 + e * 8) != cur ? b :
  (let caller = bslice_get_u64_le(b, 786432 + e * 8) in
   buf_byte(b, 41472 + caller) != 0 ? b :
   (let qt = bslice_get_u64_le(b, 464) in
    let z = buf_set_byte(b, 41472 + caller, 1) +
            (qt < 2048 ? (bslice_put_u64_le(b, 49152 + qt * 8, caller) + bslice_put_u64_le(b, 464, qt + 1)) : 0) in
    b));

/// Run one BFS expansion step for transitive invalidation.
effect(mmap) fn inv_bfs_step(b:int, _k:int) -> int =
  let qh = bslice_get_u64_le(b, 456) in
  let qt = bslice_get_u64_le(b, 464) in
  qh >= qt ? b :
  (let cur = bslice_get_u64_le(b, 49152 + qh * 8) in
   let z = bslice_put_u64_le(b, 456, qh + 1) + bslice_put_u64_le(b, 472, cur) in
   let ne = bslice_get_u64_le(b, 24) in
   (ne > 0) ? iterate(inv_edge_step, ne, b) : b);

/// Compute the transitive set of symbols invalidated by a change.
effect(mmap) fn compute_invalidation(b:int, sym_off_arg:int) -> int =
  let ns = bslice_get_u64_le(b, 16) in
  let z = bslice_put_u64_le(b, 456, 0) + bslice_put_u64_le(b, 464, 0) + bslice_put_u64_le(b, 488, sym_off_arg) in
  let b1 = (ns > 0) ? iterate(inv_zero_step, ns, b) : b in
  let b2 = ns > 0 ? iterate(inv_seed_step, ns, b1) : b1 in
  let b3 = ns > 0 ? iterate(inv_bfs_step, ns, b2) : b2 in
  bslice_get_u64_le(b3, 464);


/// Write CLI usage help text to stderr.
effect(mmap, write) fn emit_usage(b:int) -> int = e_str(b, 16451);

// ---- cmd_index ----
/// Emit one symbol index row in TSV or JSON format.
effect(mmap) fn idx_row_step(b:int, i:int) -> int =
  let f = bslice_get_u64_le(b, 1768) in
  let so = sym_off(i) in
  bslice_get_u64_le(b, so + 136) != f ? b :
  (let st = bslice_get_u64_le(b, so + 112) in
   let se = bslice_get_u64_le(b, so + 128) in
   let b1 = o_str(b, file_off(f)) in
   let b2 = ssc18_o_ch(b1, 9) in
   let b3 = o_str(b2, fsha_off(f)) in
   let b4 = ssc18_o_ch(b3, 9) in
   let b5 = o_str(b4, so) in
   let b6 = ssc18_o_ch(b5, 9) in
   let b7 = o_u64(b6, bslice_get_u64_le(b6, so + 96)) in
   let b8 = ssc18_o_ch(b7, 9) in
   let b9 = o_u64(b8, bslice_get_u64_le(b8, so + 104)) in
   let b10 = ssc18_o_ch(b9, 9) in
   let b11 = o_str(b10, so + 144) in
   let b12 = ssc18_o_ch(b11, 9) in
   let b13 = o_bytes(b12, 2097152 + st, se - st) in
   ssc18_o_ch(b13, 10));

/// Emit index rows for every symbol in a parsed file.
effect(mmap, openat, fstat, read, close) fn idx_file_step(b:int, f:int) -> int =
  let n = ssc18_read_file(b, file_off(f), 2097152, 1048576) in
  ((let _w = bslice_put_u64_le(b, 1768, f) in n < 0)) ? b :
  (let ns = bslice_get_u64_le(b, 16) in
   ns > 0 ? iterate(idx_row_step, ns, b) : b);

/// Parse one CLI argument for the index subcommand.
effect(mmap) fn idx_parse_args_step(b:int, _k:int) -> int =
  let i = bslice_get_u64_le(b, 2024) in
  let ac = cli_argc() in
  (i >= ac || bslice_get_u64_le(b, 480) != 0) ? b :
  (argv_eq(b, i, 18339) != 0 && i + 1 < ac ?
    (let b1 = ssc18_copy_argv(b, i + 1, 2560) in
     (let _w = bslice_put_u64_le(b1, 2000, 2560) + bslice_put_u64_le(b1, 2024, i + 2) in b1)) :
    ((let _w = bslice_put_u64_le(b, 480, 2) in b)));

/// Execute the index subcommand to emit the symbol index.
effect(mmap, openat, fstat, read, write, close, getdents64, lstat, fsync) fn cmd_index(b:int, argi:int) -> int =
  let ac = cli_argc() in
  (ac - argi < 1) ? ((let _w = emit_usage(b) in 2)) :
  (let b1 = ssc18_copy_argv(b, argi, 2304) in
   let z0 = bslice_put_u64_le(b1, 2000, 0) + bslice_put_u64_le(b1, 2024, argi + 1) + bslice_put_u64_le(b1, 480, 0) in
   let b2 = iterate(idx_parse_args_step, 32, b1) in
   bslice_get_u64_le(b2, 480) != 0 ? ((let _w = e_str(b2, 16573) in 2)) :
   ((is_dir(b2, 2304) == 0 && is_reg_file(b2, 2304) == 0) ?
     ((let _w = e_str(b2, 16612) in 1)) :
     (let b3 = build_dir_graph(b2, 2304) in
      let b4 = o_str(o_reset(b3), 16861) in
      let nf = bslice_get_u64_le(b4, 8) in
      let b5 = nf > 0 ? iterate(idx_file_step, nf, b4) : b4 in
      let out_off = bslice_get_u64_le(b5, 2000) in
      out_off == 0 ? ((let _w = o_flush(b5, 1) in 0)) :
      (let fd = sys_openat(0 - 100, b5 + out_off, 655937, 420) in
       fd < 0 ? ((let _w = e_str(b5, 16653) in 1)) :
       (let b6 = o_flush(b5, fd) in
        let sf = sys_fsync(fd) in
        let cl = sys_close(fd) in
        let b7 = (sf >= (0 - 1000000) && cl >= (0 - 1000000)) ? b6 : b6 in
        let b8 = o_str(b7, 16930) in
        let b9 = o_str(b8, out_off) in
        let b10 = o_u64(o_str(b9, 16956), bslice_get_u64_le(b9, 16)) in
        let b11 = o_u64(o_str(b10, 16963), bslice_get_u64_le(b10, 8)) in
        let b12 = ssc18_o_ch(o_u64(o_str(b11, 16971), bslice_get_u64_le(b11, 24)), 10) in
        (let _w = o_flush(b12, 1) in 0))))));

// ---- cmd_query ----
/// List matching symbols during query output.
effect(mmap) fn q_list_step(b:int, i:int) -> int =
  let so = sym_off(i) in
  let b1 = ssc18_o_ch(o_str(b, so), 9) in
  let b2 = ssc18_o_ch(o_u64(b1, bslice_get_u64_le(b1, so + 96)), 9) in
  let b3 = ssc18_o_ch(o_u64(b2, bslice_get_u64_le(b2, so + 104)), 9) in
  ssc18_o_ch(o_str(b3, so + 144), 10);

/// Write raw declaration bytes for a queried symbol.
effect(mmap) fn q_dbytes_step(b:int, k:int) -> int =
  let cso = sym_off(bslice_get_u64_le(b, 40960 + k * 8)) in
  let sz = (bslice_get_u64_le(b, cso + 128) - bslice_get_u64_le(b, cso + 112)) + 1 in
  bslice_put_u64_le(b, 1904, bslice_get_u64_le(b, 1904) + sz);

/// Emit dependency signatures for a queried symbol.
effect(mmap) fn q_deps_sig_step(b:int, k:int) -> int =
  let cso = sym_off(bslice_get_u64_le(b, 40960 + k * 8)) in
  let st = bslice_get_u64_le(b, cso + 112) in
  let se = bslice_get_u64_le(b, cso + 128) in
  ssc18_o_ch(o_bytes(b, 2097152 + st, se - st), 10);

/// Parse one CLI argument for the query subcommand.
effect(mmap) fn q_parse_args_step(b:int, _k:int) -> int =
  let i = bslice_get_u64_le(b, 2024) in
  let ac = cli_argc() in
  (i >= ac || bslice_get_u64_le(b, 480) != 0) ? b :
  (argv_eq(b, i, 18345) != 0 ? ((let _w = bslice_put_u64_le(b, 1912, 1) + bslice_put_u64_le(b, 2024, i + 1) in b)) :
  (argv_eq(b, i, 18351) != 0 ? ((let _w = bslice_put_u64_le(b, 1912, 2) + bslice_put_u64_le(b, 2024, i + 1) in b)) :
  (argv_eq(b, i, 18359) != 0 ? ((let _w = bslice_put_u64_le(b, 1912, 3) + bslice_put_u64_le(b, 2024, i + 1) in b)) :
  (argv_eq(b, i, 18371) != 0 ? ((let _w = bslice_put_u64_le(b, 1912, 4) + bslice_put_u64_le(b, 2024, i + 1) in b)) :
  (argv_eq(b, i, 18378) != 0 ? ((let _w = bslice_put_u64_le(b, 1912, 5) + bslice_put_u64_le(b, 2024, i + 1) in b)) :
  ((let _w = bslice_put_u64_le(b, 480, 2) in b)))))));

/// Execute the query subcommand against the symbol store.
effect(mmap, openat, fstat, read, write, close) fn ssc_cmd_query(b:int, argi:int) -> int =
  let ac = cli_argc() in
  (ac - argi < 2) ? ((let _w = emit_usage(b) in 2)) :
  (let b1 = ssc18_copy_argv(ssc18_copy_argv(b, argi, 2304), argi + 1, 2560) in
   let z0 = bslice_put_u64_le(b1, 1912, 0) + bslice_put_u64_le(b1, 2024, argi + 2) + bslice_put_u64_le(b1, 480, 0) in
   let b2 = iterate(q_parse_args_step, 32, b1) in
   bslice_get_u64_le(b2, 480) != 0 ? ((let _w = e_str(b2, 16573) in 2)) :
   (let fn_len = ssc18_read_file(b2, 2304, 2097152, 1048576) in
    fn_len < 0 ? ((let _w = e_str(b2, 16696) in 1)) :
    (let b3 = ssc18_sha256_hex_at(b2, 2097152, fn_len, 5632) in
     let b4 = parse_file_syms(b3, fn_len, 0, 0) in
     ssc18_seq_at(b4, 2560, 18387, 16) != 0 ?
       (let ns = bslice_get_u64_le(b4, 16) in
        let b5 = ns > 0 ? iterate(q_list_step, ns, o_reset(b4)) : o_reset(b4) in
        (let _w = o_flush(b5, 1) in 0)) :
     (valid_sym_name(b4, 2560) == 0 ? ((let _w = e_str(b4, 16735) in 2)) :
      (let ok = find_sym_unique(b4, 2560) in
       ok == 0 ?
         (bslice_get_u64_le(b4, 1888) == 0 ? ((let _w = e_str(b4, 16779) in 1)) :
                                ((let _w = e_str(b4, 16820) in 2))) :
       (let idx = bslice_get_u64_le(b4, 1880) in
        let so = sym_off(idx) in
        let fbytes = fn_len in
        let st_off = bslice_get_u64_le(b4, so + 112) in
        let en_off = bslice_get_u64_le(b4, so + 120) in
        let se_off = bslice_get_u64_le(b4, so + 128) in
        let sbytes = en_off - st_off in
        let koff = bslice_get_u64_le(b4, 2016) in
        let kbytes = koff != 0 ? file_size_if_exists(b4, koff) : 0 in
        let ns = bslice_get_u64_le(b4, 16) in
        let dcnt = collect_direct_calls(b4, idx, 0, ns) in
        let b5 = (let _w = bslice_put_u64_le(b4, 1904, 0) in (dcnt > 0)) ? iterate(q_dbytes_step, dcnt, b4) : b4 in
        let dbytes = bslice_get_u64_le(b5, 1904) in
        let qbytes = sbytes + dbytes in
        let saved = fbytes > qbytes ? (fbytes - qbytes) : 0 in
        let tenths = fbytes > 0 ? ((saved * 1000) / fbytes) : 0 in
        let mode = bslice_get_u64_le(b5, 1912) in
        let b6 = o_reset(b5) in
        let b7 =
          mode == 1 ? o_bytes(b6, 2097152 + st_off, sbytes) :
          (mode == 5 ?
            (let t = ssc18_o_ch(o_str(b6, so + 144), 9) in
             let t = ssc18_o_ch(o_str(t, 5632), 9) in
             let t = ssc18_o_ch(o_str(t, so), 9) in
             let t = ssc18_o_ch(o_u64(t, bslice_get_u64_le(t, so + 96)), 45) in
             ssc18_o_ch(o_u64(t, bslice_get_u64_le(t, so + 104)), 10)) :
          (mode == 2 ?
            (let t = o_str(o_str(b6, 16979), 2304) in
             let t = o_str(o_str(t, 16999), so) in
             let t = o_u64(o_str(t, 17008), bslice_get_u64_le(t, so + 96)) in
             let t = o_u64(ssc18_o_ch(t, 45), bslice_get_u64_le(t, so + 104)) in
             let t = o_u64(o_str(t, 17016), fbytes) in
             let t = o_u64(o_str(t, 17029), sbytes) in
             let t = o_u64(o_str(t, 17044), sbytes) in
             let t = o_u64(o_str(t, 17059), dbytes) in
             let t = o_u64(o_str(t, 17072), qbytes) in
             let t = o_u64(o_str(t, 17086), saved) in
             let t = o_u64(o_str(t, 17100), tenths / 10) in
             let t = ssc18_o_ch(o_u64(ssc18_o_ch(t, 46), tenths - (tenths / 10) * 10), 37) in
             let t = o_u64(o_str(t, 17114), dcnt) in
             let t = o_str(o_str(t, 17121), 5632) in
             let t = o_str(o_str(t, 17135), so + 144) in
             ssc18_o_ch(o_u64(o_str(t, 17151), kbytes), 10)) :
          (mode == 4 ?
            (let t = o_json_str(o_str(b6, 17170), 2304, ssc18_slen_at(b6, 2304, 256)) in
             let t = o_str(o_str(t, 17190), so) in
             let t = o_u64(o_str(t, 17203), bslice_get_u64_le(t, so + 96)) in
             let t = o_u64(o_str(t, 17219), bslice_get_u64_le(t, so + 104)) in
             let t = o_u64(o_str(t, 17232), fbytes) in
             let t = o_u64(o_str(t, 17247), sbytes) in
             let t = o_u64(o_str(t, 17264), dcnt) in
             let t = o_str(o_str(t, 17279), 5632) in
             let t = o_str(o_str(t, 17296), so + 144) in
             let t = o_json_str(o_str(t, 17316), 2097152 + st_off, se_off - st_off) in
             o_str(o_u64(o_str(t, 17332), kbytes), 17371)) :
          (mode == 3 ?
            (dcnt > 0 ? iterate(q_deps_sig_step, dcnt, b6) :
                        ssc18_o_ch(o_bytes(b6, 2097152 + st_off, se_off - st_off), 10)) :
            (let t = o_str(o_str(b6, 17374), so) in
             let t = o_str(o_str(t, 17390), 2304) in
             let t = o_u64(ssc18_o_ch(t, 58), bslice_get_u64_le(t, so + 96)) in
             let t = o_u64(ssc18_o_ch(t, 45), bslice_get_u64_le(t, so + 104)) in
             let t = o_str(o_str(t, 17393), so + 144) in
             let t = o_str(o_str(t, 17121), 5632) in
             let t = o_str(t, 17403) in
             let t = o_u64(o_str(t, 17409), fbytes) in
             let t = o_u64(o_str(t, 17029), sbytes) in
             let t = o_u64(o_str(t, 17059), dbytes) in
             let t = o_u64(o_str(t, 17072), qbytes) in
             let t = o_u64(o_str(t, 17086), saved) in
             let t = o_u64(o_str(t, 17100), tenths / 10) in
             let t = ssc18_o_ch(o_u64(ssc18_o_ch(t, 46), tenths - (tenths / 10) * 10), 37) in
             let t = o_u64(o_str(t, 17114), dcnt) in
             let t = ssc18_o_ch(o_u64(o_str(t, 17151), kbytes), 10) in
             let t = dcnt > 0 ? iterate(q_deps_sig_step, dcnt, o_str(t, 17430)) : t in
             let t = o_bytes(o_str(t, 17450), 2097152 + st_off, sbytes) in
             o_str(t, 17467)))))) in
        (let _w = o_flush(b7, 1) in 0)))))));

// ---- cmd_deps ----
/// Emit one forward callee dependency entry.
effect(mmap) fn deps_fwd_step(b:int, k:int) -> int =
  let cso = sym_off(bslice_get_u64_le(b, 40960 + k * 8)) in
  bslice_get_u64_le(b, 1960) != 0 ?
    (let t = k > 0 ? ssc18_o_ch(b, 44) : b in
     ssc18_o_ch(o_str(ssc18_o_ch(t, 34), cso), 34)) :
    ssc18_o_ch(o_str(b, cso), 10);

/// Emit one reverse caller dependency match.
effect(mmap) fn deps_rev_hit_step(b:int, k:int) -> int =
  let z = bslice_get_u64_le(b, 40960 + k * 8) == bslice_get_u64_le(b, 1880) ? bslice_put_u64_le(b, 496, 1) : 0 in
  b;

/// Scan edges for reverse callers of the target symbol.
effect(mmap) fn deps_rev_step(b:int, s:int) -> int =
  s == bslice_get_u64_le(b, 1880) ? b :
  (let ns = bslice_get_u64_le(b, 16) in
   let nc = collect_direct_calls(b, s, 0, ns) in
   let b1 = (let _w = bslice_put_u64_le(b, 496, 0) in (nc > 0)) ? iterate(deps_rev_hit_step, nc, b) : b in
   bslice_get_u64_le(b1, 496) == 0 ? b1 :
   (let em = bslice_get_u64_le(b1, 1936) in
    let b2 = bslice_get_u64_le(b1, 1960) != 0 ?
      (let t = em > 0 ? ssc18_o_ch(b1, 44) : b1 in
       ssc18_o_ch(o_str(ssc18_o_ch(t, 34), sym_off(s)), 34)) :
      ssc18_o_ch(o_str(b1, sym_off(s)), 10) in
    (let _w = bslice_put_u64_le(b2, 1936, em + 1) in b2)));

/// Parse one CLI argument for the deps subcommand.
effect(mmap) fn deps_parse_args_step(b:int, _k:int) -> int =
  let i = bslice_get_u64_le(b, 2024) in
  let ac = cli_argc() in
  (i >= ac || bslice_get_u64_le(b, 480) != 0) ? b :
  (argv_eq(b, i, 18394) != 0 ? ((let _w = bslice_put_u64_le(b, 1968, 1) + bslice_put_u64_le(b, 2024, i + 1) in b)) :
  (argv_eq(b, i, 18371) != 0 ? ((let _w = bslice_put_u64_le(b, 1960, 1) + bslice_put_u64_le(b, 2024, i + 1) in b)) :
  ((let _w = bslice_put_u64_le(b, 480, 2) in b))));

/// Execute the deps subcommand showing forward and reverse edges.
effect(mmap, openat, fstat, read, write, close) fn cmd_deps(b:int, argi:int) -> int =
  let ac = cli_argc() in
  (ac - argi < 2) ? ((let _w = emit_usage(b) in 2)) :
  (let b1 = ssc18_copy_argv(ssc18_copy_argv(b, argi, 2304), argi + 1, 2560) in
   let z0 = bslice_put_u64_le(b1, 1960, 0) + bslice_put_u64_le(b1, 1968, 0) + bslice_put_u64_le(b1, 2024, argi + 2) + bslice_put_u64_le(b1, 480, 0) in
   let b2 = iterate(deps_parse_args_step, 32, b1) in
   bslice_get_u64_le(b2, 480) != 0 ? ((let _w = e_str(b2, 16573) in 2)) :
   (let fn_len = ssc18_read_file(b2, 2304, 2097152, 1048576) in
    fn_len < 0 ? ((let _w = e_str(b2, 16696) in 1)) :
    (let b3 = parse_file_syms(b2, fn_len, 0, 0) in
     find_sym_unique(b3, 2560) == 0 ? ((let _w = e_str(b3, 16779) in 1)) :
     (let idx = bslice_get_u64_le(b3, 1880) in
      let ns = bslice_get_u64_le(b3, 16) in
      let b4 = o_reset(b3) in
      let b5 = bslice_get_u64_le(b4, 1968) == 0 ?
        (let nc = collect_direct_calls(b4, idx, 0, ns) in
         bslice_get_u64_le(b4, 1960) != 0 ?
           (let t = o_str(o_str(o_str(b4, 17482), 2560), 17494) in
            let t = nc > 0 ? iterate(deps_fwd_step, nc, t) : t in
            o_str(t, 17563)) :
           (nc > 0 ? iterate(deps_fwd_step, nc, b4) : b4)) :
        (let t0 = (let _w = bslice_put_u64_le(b4, 1936, 0) in (bslice_get_u64_le(b4, 1960) != 0 ? o_str(o_str(o_str(b4, 17482), 2560), 17527) : b4)) in
         let t1 = ns > 0 ? iterate(deps_rev_step, ns, t0) : t0 in
         bslice_get_u64_le(t1, 1960) != 0 ? o_str(t1, 17563) : t1) in
      (let _w = o_flush(b5, 1) in 0)))));

// ---- cmd_graph ----
/// Emit one symbol node and its edges in graph output.
effect(mmap) fn graph_emit_step(b:int, e:int) -> int =
  let a_so = sym_off(bslice_get_u64_le(b, 786432 + e * 8)) in
  let b_so = sym_off(bslice_get_u64_le(b, 851968 + e * 8)) in
  let from_off = bslice_get_u64_le(b, 2008) in
  (from_off != 0 && ssc18_seq_at(b, a_so, from_off, 96) == 0) ? b :
  (let af = file_off(bslice_get_u64_le(b, a_so + 136)) in
   let bf = file_off(bslice_get_u64_le(b, b_so + 136)) in
   let em = bslice_get_u64_le(b, 1936) in
   let b1 = bslice_get_u64_le(b, 1960) != 0 ?
     (let t = em > 0 ? ssc18_o_ch(b, 44) : b in
      let t = o_str(o_str(t, 17656), a_so) in
      let t = o_json_str(o_str(t, 17666), af, ssc18_slen_at(t, af, 256)) in
      let t = o_str(o_str(t, 17682), b_so) in
      let t = o_json_str(o_str(t, 17691), bf, ssc18_slen_at(t, bf, 256)) in
      o_str(t, 17705)) :
     (let t = ssc18_o_ch(o_str(b, af), 9) in
      let t = ssc18_o_ch(o_str(t, a_so), 9) in
      let t = ssc18_o_ch(o_str(t, bf), 9) in
      ssc18_o_ch(o_str(t, b_so), 10)) in
   (let _w = bslice_put_u64_le(b1, 1936, em + 1) in b1));

/// Parse one CLI argument for the graph subcommand.
effect(mmap) fn graph_parse_args_step(b:int, _k:int) -> int =
  let i = bslice_get_u64_le(b, 2024) in
  let ac = cli_argc() in
  (i >= ac || bslice_get_u64_le(b, 480) != 0) ? b :
  (argv_eq(b, i, 18404) != 0 && i + 1 < ac ?
    (let b1 = ssc18_copy_argv(b, i + 1, 2560) in
     (let _w = bslice_put_u64_le(b1, 2008, 2560) + bslice_put_u64_le(b1, 2024, i + 2) in b1)) :
  (argv_eq(b, i, 18371) != 0 ? ((let _w = bslice_put_u64_le(b, 1960, 1) + bslice_put_u64_le(b, 2024, i + 1) in b)) :
  ((let _w = bslice_put_u64_le(b, 480, 2) in b))));

/// Execute the graph subcommand to dump the full call graph.
effect(mmap, openat, fstat, read, write, close, getdents64, lstat) fn ssc_cmd_graph(b:int, argi:int) -> int =
  let ac = cli_argc() in
  (ac - argi < 1) ? ((let _w = emit_usage(b) in 2)) :
  (let b1 = ssc18_copy_argv(b, argi, 2304) in
   let z0 = bslice_put_u64_le(b1, 1960, 0) + bslice_put_u64_le(b1, 2008, 0) + bslice_put_u64_le(b1, 2024, argi + 1) + bslice_put_u64_le(b1, 480, 0) in
   let b2 = iterate(graph_parse_args_step, 32, b1) in
   bslice_get_u64_le(b2, 480) != 0 ? ((let _w = e_str(b2, 16573) in 2)) :
   (let b3 = build_dir_graph(b2, 2304) in
    let b4 = (let _w = bslice_put_u64_le(o_reset(b3), 1936, 0) in b3) in
    let ne = bslice_get_u64_le(b4, 24) in
    let b5 = bslice_get_u64_le(b4, 1960) != 0 ?
      (let t = o_u64(o_str(b4, 17623), bslice_get_u64_le(b4, 8)) in
       let t = o_str(o_u64(o_str(t, 17633), bslice_get_u64_le(t, 16)), 17645) in
       let t = ne > 0 ? iterate(graph_emit_step, ne, t) : t in
       o_str(t, 17563)) :
      (let t = o_str(b4, 17584) in
       ne > 0 ? iterate(graph_emit_step, ne, t) : t) in
    (let _w = o_flush(b5, 1) in 0)));

// ---- cmd_invalidate ----
/// Emit invalidated symbols as JSON.
effect(mmap) fn inv_emit_json(b:int, i:int) -> int =
  buf_byte(b, 41472 + i) == 0 ? b :
  (let so = sym_off(i) in
   let fo = file_off(bslice_get_u64_le(b, so + 136)) in
   let em = bslice_get_u64_le(b, 1936) in
   let t0 = em > 0 ? ssc18_o_ch(b, 44) : b in
   let t1 = o_json_str(o_str(t0, 17754), fo, ssc18_slen_at(t0, fo, 256)) in
   let t2 = o_str(o_str(t1, 17190), so) in
   let t3 = o_str(o_str(t2, 17296), so + 144) in
   let t4 = o_str(t3, 17705) in
   (let _w = bslice_put_u64_le(t4, 1936, em + 1) in t4));

/// Emit invalidated symbols as TSV.
effect(mmap) fn inv_emit_tsv(b:int, i:int) -> int =
  buf_byte(b, 41472 + i) == 0 ? b :
  (let so = sym_off(i) in
   let fo = file_off(bslice_get_u64_le(b, so + 136)) in
   let t0 = o_str(b, fo) in
   let t1 = ssc18_o_ch(t0, 9) in
   let t2 = o_str(t1, so) in
   let t3 = ssc18_o_ch(t2, 9) in
   let t4 = o_str(t3, so + 144) in
   ssc18_o_ch(t4, 10));

/// Parse one CLI argument for the invalidate subcommand.
effect(mmap) fn inv_parse_args_step(b:int, _k:int) -> int =
  let i = bslice_get_u64_le(b, 2024) in
  let ac = cli_argc() in
  (i >= ac || bslice_get_u64_le(b, 480) != 0) ? b :
  (argv_eq(b, i, 18371) != 0 ? ((let _w = bslice_put_u64_le(b, 1960, 1) + bslice_put_u64_le(b, 2024, i + 1) in b)) :
  ((let _w = bslice_put_u64_le(b, 480, 2) in b)));

/// Execute the invalidate subcommand for transitive impact analysis.
effect(mmap, openat, fstat, read, write, close, getdents64, lstat) fn cmd_invalidate(b:int, argi:int) -> int =
  let ac = cli_argc() in
  (ac - argi < 2) ? ((let _w = emit_usage(b) in 2)) :
  (let b1 = ssc18_copy_argv(ssc18_copy_argv(b, argi, 2304), argi + 1, 2560) in
   let z0 = bslice_put_u64_le(b1, 1960, 0) + bslice_put_u64_le(b1, 2024, argi + 2) + bslice_put_u64_le(b1, 480, 0) in
   let b2 = iterate(inv_parse_args_step, 32, b1) in
   bslice_get_u64_le(b2, 480) != 0 ? ((let _w = e_str(b2, 16573) in 2)) :
   (let b3 = build_dir_graph(b2, 2304) in
    let cnt = compute_invalidation(b3, 2560) in
    let b4 = (cnt >= (let _w = bslice_put_u64_le(o_reset(b3), 1936, 0) in 0)) ? b3 : b3 in
    let ns = bslice_get_u64_le(b4, 16) in
    let is_json = bslice_get_u64_le(b4, 1960) in
    let b5 = is_json != 0 ?
      (let t = o_str(o_str(b4, 17708), 2560) in
       let t = o_str(o_u64(o_str(t, 17718), cnt), 17741) in
       let t = ns > 0 ? iterate(inv_emit_json, ns, t) : t in
       o_str(t, 17563)) :
      (ns > 0 ? iterate(inv_emit_tsv, ns, b4) : b4) in
    (let _w = o_flush(b5, 1) in 0)));

// ---- repl_valid & cmd_patch (g_rbuf at 3145728, cap 262144) ----
/// Validate one line of replacement source text during patch.
effect(mmap) fn repl_line_step(b:int, _k:int) -> int =
  let pos = bslice_get_u64_le(b, 120) in
  let n = bslice_get_u64_le(b, 144) in
  pos >= n ? b :
  (let ls = pos in
   let le = find_nl_gen(b, 3145728, pos, n) in
   let np = le < n ? (le + 1) : le in
   let z0 = bslice_put_u64_le(b, 120, np) in
   let has = line_has_fn_decl_at(b, 3145728, n, ls, le, 5376, 96) in
   (has != 0 && ssc18_seq_at(b, 5376, 2560, 96) != 0) ? ((let _w = bslice_put_u64_le(b, 2032, 1) in b)) : b);

/// Trim trailing whitespace from replacement source text.
effect(mmap) fn repl_trim_end_step(b:int, _k:int) -> int =
  let end = bslice_get_u64_le(b, 232) in
  end == 0 ? b :
  (let c = buf_byte(b, 3145728 + end - 1) in
   (c == 10 || c == 13 || c == 32 || c == 9) ? ((let _w = bslice_put_u64_le(b, 232, end - 1) in b)) : b);

/// Skip leading whitespace inside replacement validation.
effect(mmap) fn repl_ls_step(b:int, _k:int) -> int =
  let ls = bslice_get_u64_le(b, 192) in
  (ls > 0 && buf_byte(b, 3145728 + ls - 1) != 10) ? ((let _w = bslice_put_u64_le(b, 192, ls - 1) in b)) : b;

/// Verify replacement text is syntactically valid for patching.
effect(mmap) fn repl_valid(b:int, rn:int) -> int =
  let z = bslice_put_u64_le(b, 120, 0) + bslice_put_u64_le(b, 144, rn) + bslice_put_u64_le(b, 2032, 0) in
  let b1 = (rn > 0) ? iterate(repl_line_step, 8192, b) : b in
  bslice_get_u64_le(b1, 2032) == 0 ? 0 :
  (let b2 = (let _w = bslice_put_u64_le(b1, 232, rn) in iterate(repl_trim_end_step, rn, b1)) in
   let end = bslice_get_u64_le(b2, 232) in
   end == 0 ? 0 :
   (let b3 = (let _w = bslice_put_u64_le(b2, 192, end) in iterate(repl_ls_step, end, b2)) in
    line_ends_with_semi_at(b3, 3145728, bslice_get_u64_le(b3, 192), end)));

/// Parse one CLI argument for the patch subcommand.
effect(mmap) fn patch_parse_args_step(b:int, _k:int) -> int =
  let i = bslice_get_u64_le(b, 2024) in
  let ac = cli_argc() in
  (i >= ac || bslice_get_u64_le(b, 480) != 0) ? b :
  (argv_eq(b, i, 18411) != 0 ? ((let _w = bslice_put_u64_le(b, 1944, 1) + bslice_put_u64_le(b, 2024, i + 1) in b)) :
  (argv_eq(b, i, 18421) != 0 ? ((let _w = bslice_put_u64_le(b, 1952, 1) + bslice_put_u64_le(b, 2024, i + 1) in b)) :
  (argv_eq(b, i, 18430) != 0 && i + 1 < ac ?
    (let b1 = ssc18_copy_argv(b, i + 1, 3072) in ((let _w = bslice_put_u64_le(b1, 1976, 3072) + bslice_put_u64_le(b1, 2024, i + 2) in b1))) :
  (argv_eq(b, i, 18446) != 0 && i + 1 < ac ?
    (let b1 = ssc18_copy_argv(b, i + 1, 3328) in ((let _w = bslice_put_u64_le(b1, 1984, 3328) + bslice_put_u64_le(b1, 2024, i + 2) in b1))) :
  (argv_eq(b, i, 18467) != 0 && i + 1 < ac ?
    (let b1 = ssc18_copy_argv(b, i + 1, 3584) in ((let _w = bslice_put_u64_le(b1, 1992, 3584) + bslice_put_u64_le(b1, 2024, i + 2) in b1))) :
  ((let _w = bslice_put_u64_le(b, 480, 2) in b)))))));

/// Append a decimal patch ID suffix to an arena path buffer.
effect(mmap) fn append_pid_at(b:int, dst:int, pid:int) -> int =
  let z = bslice_put_u64_le(b, 480, pid) + bslice_put_u64_le(b, 488, 0) in
  let b1 = pid == 0 ?
    ((let _w = buf_set_byte(b, dst, 48) + buf_set_byte(b, dst + 1, 0) in b)) :
    (let b0 = iterate(o_u64_fill, 16, b) in
     let cnt = bslice_get_u64_le(b0, 488) in
     let b2 = (b0 + (bslice_copy_n(b0, dst, b0, 6016, 0) & 0)) in
     let z1 = bslice_put_u64_le(b2, 496, dst) in
     let b3 = iterate(pid_rev_step, cnt, b2) in
     (let _w = buf_set_byte(b3, dst + cnt, 0) in b3)) in
  b1;

/// Reverse formatted decimal digits of a patch ID.
effect(mmap) fn pid_rev_step(b:int, i:int) -> int =
  let cnt = bslice_get_u64_le(b, 488) in
  let dst = bslice_get_u64_le(b, 496) in
  buf_set_byte(b, dst + i, buf_byte(b, 6016 + cnt - 1 - i));

/// Execute the patch subcommand for atomic symbol replacement.
effect(mmap, openat, fstat, read, write, close, fsync, rename, unlink, getpid, getdents64, lstat) fn cmd_patch(b:int, argi:int) -> int =
  let ac = cli_argc() in
  (ac - argi < 3) ? ((let _w = emit_usage(b) in 2)) :
  (let b1 = ssc18_copy_argv(ssc18_copy_argv(ssc18_copy_argv(b, argi, 2304), argi + 1, 2560), argi + 2, 2816) in
   let z0 = bslice_put_u64_le(b1, 1944, 0) + bslice_put_u64_le(b1, 1952, 0) + bslice_put_u64_le(b1, 1976, 0) +
            bslice_put_u64_le(b1, 1984, 0) + bslice_put_u64_le(b1, 1992, 0) + bslice_put_u64_le(b1, 2024, argi + 3) + bslice_put_u64_le(b1, 480, 0) in
   let b2 = iterate(patch_parse_args_step, 32, b1) in
   bslice_get_u64_le(b2, 480) != 0 ? ((let _w = e_str(b2, 16573) in 2)) :
   (valid_sym_name(b2, 2560) == 0 ? ((let _w = e_str(b2, 16735) in 2)) :
    (let fn_len = ssc18_read_file(b2, 2304, 2097152, 1048576) in
     fn_len < 0 ? ((let _w = e_str(b2, 16696) in 1)) :
     (let b3 = ssc18_sha256_hex_at(b2, 2097152, fn_len, 5632) in
      let b4 = parse_file_syms(b3, fn_len, 0, 0) in
      find_sym_unique(b4, 2560) == 0 ? ((let _w = e_str(b4, 16779) in 1)) :
      (let idx = bslice_get_u64_le(b4, 1880) in
       let so = sym_off(idx) in
       let exp_file = bslice_get_u64_le(b4, 1984) in
       (exp_file != 0 && ssc18_seq_at(b4, 5632, exp_file, 65) == 0) ?
         (let t = o_str(o_str(o_reset(b4), 17764), exp_file) in
          let t = o_str(o_str(t, 17883), 5632) in
          let t = ssc18_o_ch(o_str(o_str(t, 17892), 2304), 10) in
          (let _w = o_flush(t, 2) in 3)) :
       (let exp_sym = bslice_get_u64_le(b4, 1976) in
        (exp_sym != 0 && ssc18_seq_at(b4, so + 144, exp_sym, 65) == 0) ?
          (let t = o_str(o_str(o_reset(b4), 17818), 2560) in
           let t = o_str(o_str(t, 17872), exp_sym) in
           let t = o_str(o_str(t, 17883), so + 144) in
           let t = ssc18_o_ch(o_str(o_str(t, 17892), 2304), 10) in
           (let _w = o_flush(t, 2) in 3)) :
        (let rn = (buf_byte(b4, 2816) == 45 && buf_byte(b4, 2817) == 0) ?
           read_file_fd(b4, 0, 3145728, 262144) : ssc18_read_file(b4, 2816, 3145728, 262144) in
         rn < 0 ? ((let _w = e_str(b4, 17899) in 1)) :
         (repl_valid(b4, rn) == 0 ? ((let _w = e_str(b4, 17938) in 1)) :
          (bslice_get_u64_le(b4, 1944) != 0 ?
            (let t = o_str(o_str(o_reset(b4), 17975), 2304) in
             let t = o_str(o_str(t, 16999), 2560) in
             let t = o_u64(o_str(t, 17008), bslice_get_u64_le(t, so + 96)) in
             let t = o_u64(ssc18_o_ch(t, 45), bslice_get_u64_le(t, so + 104)) in
             let t = o_str(o_str(t, 18243), so + 144) in
             let t = ssc18_o_ch(o_str(o_str(t, 18282), 5632), 10) in
             (let _w = o_flush(t, 1) in 0)) :
           (let b5 = ssc18_scopy_at(b4, 5888, so + 144, 65) in
            let st_off = bslice_get_u64_le(b5, so + 112) in
            let en_off = bslice_get_u64_le(b5, so + 120) in
            let bak_err = bslice_get_u64_le(b5, 1952) == 0 ? 0 :
              (let fl = ssc18_slen_at(b5, 2304, 256) in
               fl + 5 >= 256 ? 0 :
               (let b_b = ssc18_scopy_at(b5, 4608, 2304, 256) in
                let zb = buf_set_byte(b_b, 4608 + fl, 46) + buf_set_byte(b_b, 4608 + fl + 1, 98) +
                         buf_set_byte(b_b, 4608 + fl + 2, 97) + buf_set_byte(b_b, 4608 + fl + 3, 107) +
                         buf_set_byte(b_b, 4608 + fl + 4, 0) in
                let bfd = sys_openat(0 - 100, b_b + 4608, 655937, 420) in
                bfd < 0 ? 0 :
                (let bw = ssc18_write_all(b_b, bfd, 2097152, fn_len) in
                 let bs = bw >= 0 ? sys_fsync(bfd) : (0 - 1) in
                 let bc = sys_close(bfd) in
                 (bw < 0 || bs < 0 || bc < 0) ? (sys_unlink(b_b + 4608) >= (0 - 1000000) ? 1 : 1) : 0))) in
            bak_err != 0 ? ((let _w = e_str(b5, 17998) in 1)) :
            (let fl = ssc18_slen_at(b5, 2304, 256) in
             let b6 = ssc18_scopy_at(b5, 4096, 2304, 256) in
             let zt = buf_set_byte(b6, 4096 + fl, 46) + buf_set_byte(b6, 4096 + fl + 1, 103) +
                      buf_set_byte(b6, 4096 + fl + 2, 115) + buf_set_byte(b6, 4096 + fl + 3, 112) +
                      buf_set_byte(b6, 4096 + fl + 4, 46) in
             let b7 = append_pid_at(b6, 4096 + fl + 5, sys_getpid()) in
             let ul0 = sys_unlink(b7 + 4096) in
             let tfd = ul0 >= (0 - 1000000) ? sys_openat(0 - 100, b7 + 4096, 655553, 420) : (0 - 1) in
             tfd < 0 ? ((let _w = e_str(b7, 18046) in 1)) :
             (let w1 = st_off > 0 ? ssc18_write_all(b7, tfd, 2097152, st_off) : 0 in
              let w2 = w1 >= 0 ? ssc18_write_all(b7, tfd, 3145728, rn) : (0 - 1) in
              let w3 = (w2 >= 0 && en_off < fn_len) ? ssc18_write_all(b7, tfd, 2097152 + en_off, fn_len - en_off) : (w2 >= 0 ? 0 : (0 - 1)) in
              (w1 < 0 || w2 < 0 || w3 < 0) ?
                (let c0 = sys_close(tfd) in let u0 = sys_unlink(b7 + 4096) in
                 (c0 >= (0 - 1000000) && u0 >= (0 - 1000000)) ? ((let _w = e_str(b7, 18088) in 1)) : 1) :
              (sys_fsync(tfd) < 0 ?
                (let c0 = sys_close(tfd) in let u0 = sys_unlink(b7 + 4096) in
                 (c0 >= (0 - 1000000) && u0 >= (0 - 1000000)) ? ((let _w = e_str(b7, 18123) in 1)) : 1) :
              (sys_close(tfd) < 0 ?
                (sys_unlink(b7 + 4096) >= (0 - 1000000) ? ((let _w = e_str(b7, 18158) in 1)) : 1) :
              (sys_rename(b7 + 4096, b7 + 2304) < 0 ?
                (sys_unlink(b7 + 4096) >= (0 - 1000000) ? ((let _w = e_str(b7, 18193) in 1)) : 1) :
              (let an = ssc18_read_file(b7, 2304, 2097152, 1048576) in
               let b8 = ssc18_sha256_hex_at(b7, 2097152, an > 0 ? an : 0, 5760) in
               let b9 = parse_file_syms(b8, an > 0 ? an : 0, 0, 0) in
               let aok = find_sym_unique(b9, 2560) in
               let aidx = bslice_get_u64_le(b9, 1880) in
               let acnt = bslice_get_u64_le(b9, 1888) in
               let inv_dir = bslice_get_u64_le(b9, 1992) in
               let inv_cnt = (aok >= 0 && inv_dir != 0) ?
                 (let bg = build_dir_graph(b9, inv_dir) in compute_invalidation(bg, 2560)) : 0 in
               let t = o_str(o_str(o_reset(b9), 18223), 2304) in
               let t = o_str(o_str(t, 16999), 2560) in
               let t = acnt == 1 ?
                 (let aso = sym_off(aidx) in
                  let tt = o_u64(o_str(t, 17008), bslice_get_u64_le(t, aso + 96)) in
                  let tt = o_u64(ssc18_o_ch(tt, 45), bslice_get_u64_le(tt, aso + 104)) in
                  let tt = o_str(o_str(tt, 18243), 5888) in
                  o_str(o_str(tt, 18263), aso + 144)) : t in
               let t = o_str(o_str(t, 18282), 5632) in
               let t = o_str(o_str(t, 18300), 5760) in
               let t = inv_dir != 0 ? o_u64(o_str(t, 18317), inv_cnt) : t in
               let t = ssc18_o_ch(t, 10) in
               (let _w = o_flush(t, 1) in 0)))))))))))))))));

// ---- main ----
/// CLI entry point for symbol_store_core.
effect(mmap, openat, fstat, read, write, close, getdents64, lstat, fsync, rename, unlink, getpid) fn main() -> int =
  let b0 = sys_mmap_rw(4194304) in
  let b = ssc18_init_pool(b0) in
  let ac = cli_argc() in
  let b1 = (ac >= 3 && argv_eq(b, 1, 18484) != 0) ?
    (let bk = ssc18_copy_argv(b, 2, 3840) in ((let _w = bslice_put_u64_le(bk, 2016, 3840) + bslice_put_u64_le(bk, 2024, 3) in bk))) :
    ((let _w = bslice_put_u64_le(b, 2016, 0) + bslice_put_u64_le(b, 2024, 1) in b)) in
  let argi = bslice_get_u64_le(b1, 2024) in
  argi >= ac ? ((let _w = emit_usage(b1) in 0)) :
  (argv_eq(b1, argi, 18493) != 0 ? cmd_index(b1, argi + 1) :
  (argv_eq(b1, argi, 18499) != 0 ? ssc_cmd_query(b1, argi + 1) :
  (argv_eq(b1, argi, 18505) != 0 ? cmd_deps(b1, argi + 1) :
  (argv_eq(b1, argi, 18510) != 0 ? ssc_cmd_graph(b1, argi + 1) :
  (argv_eq(b1, argi, 18516) != 0 ? cmd_invalidate(b1, argi + 1) :
  (argv_eq(b1, argi, 18527) != 0 ? cmd_patch(b1, argi + 1) :
  ((argv_eq(b1, argi, 18533) != 0 || argv_eq(b1, argi, 18538) != 0 || argv_eq(b1, argi, 18541) != 0) ?
    ((let _w = emit_usage(b1) in 0)) :
    ((let _w = e_str(b1, 16530) in 2)))))))));
