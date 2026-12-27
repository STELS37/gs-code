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

/// Initialize string pool group 0 in arena memory.
effect(mmap) fn init_g_0(b:int) -> int =
  let _w0 = (buf_set_u64(b, 16384, 7277929598995948908) & 0) + (buf_set_u64(b, 16392, 7349995989125919596) & 0) + (buf_set_u64(b, 16400, 8244249722772127854) & 0) + (buf_set_u64(b, 16408, 8247625210577056613) & 0) + (buf_set_u64(b, 16416, 7521983764428256101) & 0) + (buf_set_u64(b, 16424, 31088096227717632) & 0) + (buf_set_u64(b, 16432, 8319395808918400617) & 0) + (buf_set_u64(b, 16440, 7310468560855196160) & 0) in
  let _w1 = (buf_set_u64(b, 16448, 7306916068407145592) & 0) + (buf_set_u64(b, 16456, 7888462861362995258) & 0) + (buf_set_u64(b, 16464, 8245937480770809698) & 0) + (buf_set_u64(b, 16472, 7955956326615690853) & 0) + (buf_set_u64(b, 16480, 8243123823251580260) & 0) + (buf_set_u64(b, 16488, 7456962009593314425) & 0) + (buf_set_u64(b, 16496, 8533874326962725234) & 0) + (buf_set_u64(b, 16504, 8963698594996120673) & 0) in
  let _w2 = (buf_set_u64(b, 16512, 6566316874772275568) & 0) + (buf_set_u64(b, 16520, 6714354871495520865) & 0) + (buf_set_u64(b, 16528, 5573577682731859978) & 0) + (buf_set_u64(b, 16536, 5931051951328087874) & 0) + (buf_set_u64(b, 16544, 2891394838283304261) & 0) + (buf_set_u64(b, 16552, 2336936577129475701) & 0) + (buf_set_u64(b, 16560, 7020387719316665715) & 0) + (buf_set_u64(b, 16568, 6868911922166195310) & 0) in
  let _w3 = (buf_set_u64(b, 16576, 6007604331234023763) & 0) + (buf_set_u64(b, 16584, 5278577467224903508) & 0) + (buf_set_u64(b, 16592, 8029473307804311628) & 0) + (buf_set_u64(b, 16600, 8028075837014175351) & 0) + (buf_set_u64(b, 16608, 6007611992343980398) & 0) + (buf_set_u64(b, 16616, 6076305103604829529) & 0) + (buf_set_u64(b, 16624, 5496996590113870415) & 0) + (buf_set_u64(b, 16632, 8387223622006351904) & 0) in
  let _w4 = (buf_set_u64(b, 16640, 8462094514430897696) & 0) + (buf_set_u64(b, 16648, 6868911922166195310) & 0) + (buf_set_u64(b, 16656, 6007604331234023763) & 0) + (buf_set_u64(b, 16664, 5278577467224903508) & 0) + (buf_set_u64(b, 16672, 8029476550202630220) & 0) + (buf_set_u64(b, 16680, 2334399978102268020) & 0) + (buf_set_u64(b, 16688, 2860346841001577) & 0) + (buf_set_u64(b, 16696, 5711212323505394503) & 0) in
  let _wz = _w0 + _w1 + _w2 + _w3 + _w4 in b;
/// Initialize string pool group 1 in arena memory.
effect(mmap) fn init_g_1(b:int) -> int =
  let _w0 = (buf_set_u64(b, 16704, 4415025510377283404) & 0) + (buf_set_u64(b, 16712, 7594801940790853958) & 0) + (buf_set_u64(b, 16720, 7359009813061199212) & 0) + (buf_set_u64(b, 16728, 5116100349587780975) & 0) + (buf_set_u64(b, 16736, 5498686570021216083) & 0) + (buf_set_u64(b, 16744, 5061277776054866783) & 0) + (buf_set_u64(b, 16752, 8533873964975147329) & 0) + (buf_set_u64(b, 16760, 7888462805276912737) & 0) in
  let _w1 = (buf_set_u64(b, 16768, 7308604895910457186) & 0) + (buf_set_u64(b, 16776, 6436593103720679977) & 0) + (buf_set_u64(b, 16784, 5716285495807263309) & 0) + (buf_set_u64(b, 16792, 2327315652143826258) & 0) + (buf_set_u64(b, 16800, 2336364775232598824) & 0) + (buf_set_u64(b, 16808, 7959390400869068654) & 0) + (buf_set_u64(b, 16816, 6007611992343980388) & 0) + (buf_set_u64(b, 16824, 6076305103604829529) & 0) in
  let _w2 = (buf_set_u64(b, 16832, 5496996590113870415) & 0) + (buf_set_u64(b, 16840, 8459846296501561376) & 0) + (buf_set_u64(b, 16848, 7092458523551036783) & 0) + (buf_set_u64(b, 16856, 7811887179007356015) & 0) + (buf_set_u64(b, 16864, 8313474953448393061) & 0) + (buf_set_u64(b, 16872, 8751348629336383848) & 0) + (buf_set_u64(b, 16880, 7022364203288584813) & 0) + (buf_set_u64(b, 16888, 677068718057944178) & 0) in
  let _w3 = (buf_set_u64(b, 16896, 7308895159446695525) & 0) + (buf_set_u64(b, 16904, 6875993199622058761) & 0) + (buf_set_u64(b, 16912, 8289216191258519667) & 0) + (buf_set_u64(b, 16920, 7310034287887017833) & 0) + (buf_set_u64(b, 16928, 5573577682731859978) & 0) + (buf_set_u64(b, 16936, 4991200364071767874) & 0) + (buf_set_u64(b, 16944, 8007491754507910488) & 0) + (buf_set_u64(b, 16952, 8606222894696854645) & 0) in
  let _w4 = (buf_set_u64(b, 16960, 7308332182659939699) & 0) + (buf_set_u64(b, 16968, 7306919305923280243) & 0) + (buf_set_u64(b, 16976, 6147799777615560051) & 0) + (buf_set_u64(b, 16984, 6004214541097456197) & 0) + (buf_set_u64(b, 16992, 2305910515033531936) & 0) + (buf_set_u64(b, 17000, 17289199227861363) & 0) + (buf_set_u64(b, 17008, 17296853060643872) & 0) + (buf_set_u64(b, 17016, 8746658315522106912) & 0) in
  let _wz = _w0 + _w1 + _w2 + _w3 + _w4 in b;
/// Initialize string pool group 2 in arena memory.
effect(mmap) fn init_g_2(b:int) -> int =
  let _w0 = (buf_set_u64(b, 17024, 7022272904380507508) & 0) + (buf_set_u64(b, 17032, 8392847542695847794) & 0) + (buf_set_u64(b, 17040, 7888462803596309349) & 0) + (buf_set_u64(b, 17048, 7310601558543855458) & 0) + (buf_set_u64(b, 17056, 8318259992461327731) & 0) + (buf_set_u64(b, 17064, 17296853162353247) & 0) + (buf_set_u64(b, 17072, 7088517870739878176) & 0) + (buf_set_u64(b, 17080, 8295630777545487481) & 0) in
  let _w1 = (buf_set_u64(b, 17088, 8392847542427416161) & 0) + (buf_set_u64(b, 17096, 8530225750496605029) & 0) + (buf_set_u64(b, 17104, 8386670486354357865) & 0) + (buf_set_u64(b, 17112, 4428006439409156157) & 0) + (buf_set_u64(b, 17120, 8313474953448398848) & 0) + (buf_set_u64(b, 17128, 2305910312243716456) & 0) + (buf_set_u64(b, 17136, 8313482662797736307) & 0) + (buf_set_u64(b, 17144, 2305910312243716456) & 0) in
  let _w2 = (buf_set_u64(b, 17152, 7304676303518721387) & 0) + (buf_set_u64(b, 17160, 8315180351699773036) & 0) + (buf_set_u64(b, 17168, 4189028728472010813) & 0) + (buf_set_u64(b, 17176, 7594795395683021428) & 0) + (buf_set_u64(b, 17184, 3180104433881212268) & 0) + (buf_set_u64(b, 17192, 2480479963308454690) & 0) + (buf_set_u64(b, 17200, 8391088103665705530) & 0) + (buf_set_u64(b, 17208, 7308895159447745121) & 0) in
  let _w3 = (buf_set_u64(b, 17216, 7236832848672471586) & 0) + (buf_set_u64(b, 17224, 16363367688662111) & 0) + (buf_set_u64(b, 17232, 7088495854803624492) & 0) + (buf_set_u64(b, 17240, 3170598057308157049) & 0) + (buf_set_u64(b, 17248, 6875993199622058786) & 0) + (buf_set_u64(b, 17256, 16363427667933538) & 0) + (buf_set_u64(b, 17264, 7160568859116970540) & 0) + (buf_set_u64(b, 17272, 3170598057325524335) & 0) in
  let _w4 = (buf_set_u64(b, 17280, 7526464291481413154) & 0) + (buf_set_u64(b, 17288, 9634067820917345) & 0) + (buf_set_u64(b, 17296, 8026097854317734946) & 0) + (buf_set_u64(b, 17304, 3906083645759381356) & 0) + (buf_set_u64(b, 17312, 8296241988112628258) & 0) + (buf_set_u64(b, 17320, 7310034287887017833) & 0) + (buf_set_u64(b, 17328, 8800645146378123810) & 0) + (buf_set_u64(b, 17336, 7161402271651033701) & 0) in
  let _wz = _w0 + _w1 + _w2 + _w3 + _w4 in b;
/// Initialize string pool group 3 in arena memory.
effect(mmap) fn init_g_3(b:int) -> int =
  let _w0 = (buf_set_u64(b, 17344, 2462454651370617378) & 0) + (buf_set_u64(b, 17352, 7304676303518721387) & 0) + (buf_set_u64(b, 17360, 8315180351699773036) & 0) + (buf_set_u64(b, 17368, 3399936288734853666) & 0) + (buf_set_u64(b, 17376, 5573577411779181856) & 0) + (buf_set_u64(b, 17384, 2891311099188891458) & 0) + (buf_set_u64(b, 17392, 3833233334081693952) & 0) + (buf_set_u64(b, 17400, 737813246697815350) & 0) in
  let _w1 = (buf_set_u64(b, 17408, 6071226488671121152) & 0) + (buf_set_u64(b, 17416, 7088495854803624019) & 0) + (buf_set_u64(b, 17424, 3399936507617047673) & 0) + (buf_set_u64(b, 17432, 5283671599269364768) & 0) + (buf_set_u64(b, 17440, 6000292604980317767) & 0) + (buf_set_u64(b, 17448, 5927111081803579402) & 0) + (buf_set_u64(b, 17456, 5927111301654660423) & 0) + (buf_set_u64(b, 17464, 4707422897533094484) & 0) in
  let _w2 = (buf_set_u64(b, 17472, 4921947718500566866) & 0) + (buf_set_u64(b, 17480, 7092458523585085450) & 0) + (buf_set_u64(b, 17488, 3180104433881214063) & 0) + (buf_set_u64(b, 17496, 7598807758643225634) & 0) + (buf_set_u64(b, 17504, 8245921739928923759) & 0) + (buf_set_u64(b, 17512, 7215378079226683767) & 0) + (buf_set_u64(b, 17520, 2450058502533771365) & 0) + (buf_set_u64(b, 17528, 8386658473162842668) & 0) in
  let _w3 = (buf_set_u64(b, 17536, 7309942778256846697) & 0) + (buf_set_u64(b, 17544, 2462380915388736886) & 0) + (buf_set_u64(b, 17552, 2482453599547580771) & 0) + (buf_set_u64(b, 17560, 7312194518923631418) & 0) + (buf_set_u64(b, 17568, 2477932424913186674) & 0) + (buf_set_u64(b, 17576, 2952624482710586) & 0) + (buf_set_u64(b, 17584, 7376740494592467299) & 0) + (buf_set_u64(b, 17592, 7812726531568266345) & 0) in
  let _w4 = (buf_set_u64(b, 17600, 7308335460844663397) & 0) + (buf_set_u64(b, 17608, 7136346600844451685) & 0) + (buf_set_u64(b, 17616, 8863095497274715233) & 0) + (buf_set_u64(b, 17624, 4189037482855720482) & 0) + (buf_set_u64(b, 17632, 8026097854317734912) & 0) + (buf_set_u64(b, 17640, 7287435526525842284) & 0) + (buf_set_u64(b, 17648, 25678142519994212) & 0) + (buf_set_u64(b, 17656, 4189030928836076155) & 0) in
  let _wz = _w0 + _w1 + _w2 + _w3 + _w4 in b;
/// Initialize string pool group 4 in arena memory.
effect(mmap) fn init_g_4(b:int) -> int =
  let _w0 = (buf_set_u64(b, 17664, 8030593382510362658) & 0) + (buf_set_u64(b, 17672, 4189022119707172717) & 0) + (buf_set_u64(b, 17680, 2481329609822568482) & 0) + (buf_set_u64(b, 17688, 8031081608452776506) & 0) + (buf_set_u64(b, 17696, 2466321564944655967) & 0) + (buf_set_u64(b, 17704, 8030518997239538176) & 0) + (buf_set_u64(b, 17712, 3180104433881216111) & 0) + (buf_set_u64(b, 17720, 7235433442201987362) & 0) in
  let _w1 = (buf_set_u64(b, 17728, 8462091486209864801) & 0) + (buf_set_u64(b, 17736, 8296241843056833646) & 0) + (buf_set_u64(b, 17744, 4189037512970366329) & 0) + (buf_set_u64(b, 17752, 7308332182701539419) & 0) + (buf_set_u64(b, 17760, 5791439210231773730) & 0) + (buf_set_u64(b, 17768, 5351774155358557249) & 0) + (buf_set_u64(b, 17776, 8314037927945716549) & 0) + (buf_set_u64(b, 17784, 6874019606193598063) & 0) in
  let _w2 = (buf_set_u64(b, 17792, 7881077475028068467) & 0) + (buf_set_u64(b, 17800, 2335225758293521257) & 0) + (buf_set_u64(b, 17808, 7234316346693023845) & 0) + (buf_set_u64(b, 17816, 6071222143021416509) & 0) + (buf_set_u64(b, 17824, 4847362235527153731) & 0) + (buf_set_u64(b, 17832, 7957705928737955924) & 0) + (buf_set_u64(b, 17840, 6875993199622058813) & 0) + (buf_set_u64(b, 17848, 7881077475028068467) & 0) in
  let _w3 = (buf_set_u64(b, 17856, 2335225758293521257) & 0) + (buf_set_u64(b, 17864, 17289199227861363) & 0) + (buf_set_u64(b, 17872, 7310577382458942752) & 0) + (buf_set_u64(b, 17880, 8463498868535868772) & 0) + (buf_set_u64(b, 17888, 7811887316279848033) & 0) + (buf_set_u64(b, 17896, 4706366421880290661) & 0) + (buf_set_u64(b, 17904, 5496996590114063188) & 0) + (buf_set_u64(b, 17912, 7161124112489916448) & 0) in
  let _w4 = (buf_set_u64(b, 17920, 8029390870088609125) & 0) + (buf_set_u64(b, 17928, 2982630303885303924) & 0) + (buf_set_u64(b, 17936, 6071222143021416458) & 0) + (buf_set_u64(b, 17944, 2327315652143827011) & 0) + (buf_set_u64(b, 17952, 7235433442201987368) & 0) + (buf_set_u64(b, 17960, 7305790138895135264) & 0) + (buf_set_u64(b, 17968, 5116100349856212333) & 0) + (buf_set_u64(b, 17976, 4415853463788871507) & 0) in
  let _wz = _w0 + _w1 + _w2 + _w3 + _w4 in b;
/// Initialize string pool group 5 in arena memory.
effect(mmap) fn init_g_5(b:int) -> int =
  let _w0 = (buf_set_u64(b, 17984, 2327891869672493636) & 0) + (buf_set_u64(b, 17992, 6000765292189084006) & 0) + (buf_set_u64(b, 18000, 5061281010247880799) & 0) + (buf_set_u64(b, 18008, 7161112806975883585) & 0) + (buf_set_u64(b, 18016, 8388361636925175147) & 0) + (buf_set_u64(b, 18024, 3414694410383142757) & 0) + (buf_set_u64(b, 18032, 8243030313072028771) & 0) + (buf_set_u64(b, 18040, 6000765072139513714) & 0) in
  let _w1 = (buf_set_u64(b, 18048, 5061281010247880799) & 0) + (buf_set_u64(b, 18056, 7953747440904718657) & 0) + (buf_set_u64(b, 18064, 7018141364398616430) & 0) + (buf_set_u64(b, 18072, 7306916073207522676) & 0) + (buf_set_u64(b, 18080, 2860265354389024) & 0) + (buf_set_u64(b, 18088, 5207098233668457287) & 0) + (buf_set_u64(b, 18096, 8297917825448756797) & 0) + (buf_set_u64(b, 18104, 7598266502351380852) & 0) in
  let _w2 = (buf_set_u64(b, 18112, 8245935278387127668) & 0) + (buf_set_u64(b, 18120, 4706366421880277545) & 0) + (buf_set_u64(b, 18128, 5496996590114063188) & 0) + (buf_set_u64(b, 18136, 2334385650124662816) & 0) + (buf_set_u64(b, 18144, 8243030304398865254) & 0) + (buf_set_u64(b, 18152, 6000765072139513714) & 0) + (buf_set_u64(b, 18160, 5061281010247880799) & 0) + (buf_set_u64(b, 18168, 7022364335155202369) & 0) in
  let _w3 = (buf_set_u64(b, 18176, 7310309131462665575) & 0) + (buf_set_u64(b, 18184, 732242237411452192) & 0) + (buf_set_u64(b, 18192, 4851574512037349120) & 0) + (buf_set_u64(b, 18200, 2891394838283304264) & 0) + (buf_set_u64(b, 18208, 7286935717545928050) & 0) + (buf_set_u64(b, 18216, 5116100349822726770) & 0) + (buf_set_u64(b, 18224, 4415853463788871507) & 0) + (buf_set_u64(b, 18232, 7811887317673787728) & 0) in
  let _w4 = (buf_set_u64(b, 18240, 7092458523543485797) & 0) + (buf_set_u64(b, 18248, 7088491439744576623) & 0) + (buf_set_u64(b, 18256, 2305910515134588517) & 0) + (buf_set_u64(b, 18264, 8313482662797736307) & 0) + (buf_set_u64(b, 18272, 8243122676040687976) & 0) + (buf_set_u64(b, 18280, 6874019606191669309) & 0) + (buf_set_u64(b, 18288, 8027214859015907443) & 0) + (buf_set_u64(b, 18296, 7811887316279846258) & 0) in
  let _wz = _w0 + _w1 + _w2 + _w3 + _w4 in b;
/// Initialize string pool group 6 in arena memory.
effect(mmap) fn init_g_6(b:int) -> int =
  let _w0 = (buf_set_u64(b, 18304, 7377282536578441061) & 0) + (buf_set_u64(b, 18312, 7955925402129687924) & 0) + (buf_set_u64(b, 18320, 7310575179022492022) & 0) + (buf_set_u64(b, 18328, 7813572100839661412) & 0) + (buf_set_u64(b, 18336, 8391735720493989235) & 0) + (buf_set_u64(b, 18344, 3242722992117853440) & 0) + (buf_set_u64(b, 18352, 3242718675395179309) & 0) + (buf_set_u64(b, 18360, 7957629040417137709) & 0) in
  let _w1 = (buf_set_u64(b, 18368, 8030879302792804716) & 0) + (buf_set_u64(b, 18376, 3630297618525782126) & 0) + (buf_set_u64(b, 18384, 8316297128200648245) & 0) + (buf_set_u64(b, 18392, 7311142586141180020) & 0) + (buf_set_u64(b, 18400, 8243325839251698546) & 0) + (buf_set_u64(b, 18408, 8751167171125603695) & 0) + (buf_set_u64(b, 18416, 7074360069545357869) & 0) + (buf_set_u64(b, 18424, 3255258588665045857) & 0) in
  let _w2 = (buf_set_u64(b, 18432, 8299417658566146149) & 0) + (buf_set_u64(b, 18440, 3255258338479464808) & 0) + (buf_set_u64(b, 18448, 7362668936073082981) & 0) + (buf_set_u64(b, 18456, 3630297618529479785) & 0) + (buf_set_u64(b, 18464, 8533873986663102005) & 0) + (buf_set_u64(b, 18472, 3271148665999813729) & 0) + (buf_set_u64(b, 18480, 7307984491643038052) & 0) + (buf_set_u64(b, 18488, 7236837101770468978) & 0) in
  let _w3 = (buf_set_u64(b, 18496, 8751168581015730277) & 0) + (buf_set_u64(b, 18504, 8243558138731914240) & 0) + (buf_set_u64(b, 18512, 7022922066188333153) & 0) + (buf_set_u64(b, 18520, 8070562082772511084) & 0) + (buf_set_u64(b, 18528, 7810763479704630369) & 0) + (buf_set_u64(b, 18536, 7506705633667514480) & 0) + (buf_set_byte(b, 18544, 101) & 0) + (buf_set_byte(b, 18545, 108) & 0) in
  let _w4 = (buf_set_byte(b, 18546, 112) & 0) + (buf_set_byte(b, 18547, 0) & 0) in
  let _wz = _w0 + _w1 + _w2 + _w3 + _w4 in b;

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
