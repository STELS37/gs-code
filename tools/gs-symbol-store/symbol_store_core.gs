import "std/slice.gs"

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

fn is_ident(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0;

fn is_ident_start(c:int) -> int =
  ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || c == 95) ? 1 : 0;

fn is_space(c:int) -> int =
  (c == 32 || c == 9 || c == 13) ? 1 : 0;

// String helpers using b+off (NUL-terminated)
effect(mmap)
fn slen_step(b:int, i:int) -> int =
  let z = bslice_get_u64_le(b, 72) != 0 ? 0 :
    (buf_byte(b, bslice_get_u64_le(b, 88) + i) == 0 ? bslice_put_u64_le(b, 72, 1) : bslice_put_u64_le(b, 112, i + 1)) in
  b;

effect(mmap)
fn slen_at(b:int, off:int, cap:int) -> int =
  let z = bslice_put_u64_le(b, 72, 0) + bslice_put_u64_le(b, 88, off) + bslice_put_u64_le(b, 112, 0) in
  let b1 = iterate(slen_step, cap, b) in
  bslice_get_u64_le(b1, 112);

effect(mmap)
fn scopy_step(b:int, i:int) -> int =
  let src = bslice_get_u64_le(b, 88) in
  let dst = bslice_get_u64_le(b, 96) in
  let z = bslice_get_u64_le(b, 72) != 0 ? 0 :
    (let c = buf_byte(b, src + i) in
     c == 0 ? (bslice_put_u64_le(b, 72, 1) + buf_set_byte(b, dst + i, 0)) :
              (buf_set_byte(b, dst + i, c) + bslice_put_u64_le(b, 80, i + 1))) in
  b;

effect(mmap)
fn scopy_at(b:int, dst:int, src:int, cap:int) -> int =
  let z = bslice_put_u64_le(b, 72, 0) + bslice_put_u64_le(b, 80, 0) + bslice_put_u64_le(b, 88, src) + bslice_put_u64_le(b, 96, dst) in
  let b1 = iterate(scopy_step, cap - 1, b) in
  let len = bslice_get_u64_le(b1, 80) in
  buf_set_byte(b1, dst + len, 0);

effect(mmap)
fn seq_step(b:int, i:int) -> int =
  let z = bslice_get_u64_le(b, 72) != 0 ? 0 :
    (let ca = buf_byte(b, bslice_get_u64_le(b, 88) + i) in
     let cb = buf_byte(b, bslice_get_u64_le(b, 96) + i) in
     ca != cb ? (bslice_put_u64_le(b, 104, 0) + bslice_put_u64_le(b, 72, 1)) :
                (ca == 0 ? (bslice_put_u64_le(b, 104, 1) + bslice_put_u64_le(b, 72, 1)) : 0)) in
  b;

effect(mmap)
fn seq_at(b:int, a:int, bb:int, cap:int) -> int =
  let z = bslice_put_u64_le(b, 72, 0) + bslice_put_u64_le(b, 88, a) + bslice_put_u64_le(b, 96, bb) + bslice_put_u64_le(b, 104, 0) in
  let b1 = iterate(seq_step, cap, b) in
  bslice_get_u64_le(b1, 104);

effect(mmap)
fn sneq_step(b:int, i:int) -> int =
  let z = bslice_get_u64_le(b, 104) == 0 ? 0 :
    (buf_byte(b, bslice_get_u64_le(b, 88) + i) != buf_byte(b, bslice_get_u64_le(b, 96) + i) ? bslice_put_u64_le(b, 104, 0) : 0) in
  b;

effect(mmap)
fn sneq_at(b:int, a:int, bb:int, n:int) -> int =
  let z = bslice_put_u64_le(b, 88, a) + bslice_put_u64_le(b, 96, bb) + bslice_put_u64_le(b, 104, 1) in
  let b1 = iterate(sneq_step, n, b) in
  bslice_get_u64_le(b1, 104);

effect(mmap)
fn scmp_step(b:int, i:int) -> int =
  let z = bslice_get_u64_le(b, 72) != 0 ? 0 :
    (let ca = buf_byte(b, bslice_get_u64_le(b, 88) + i) in
     let cb = buf_byte(b, bslice_get_u64_le(b, 96) + i) in
     ca != cb ? (bslice_put_u64_le(b, 104, ca - cb) + bslice_put_u64_le(b, 72, 1)) :
                (ca == 0 ? (bslice_put_u64_le(b, 104, 0) + bslice_put_u64_le(b, 72, 1)) : 0)) in
  b;

effect(mmap)
fn scmp_at(b:int, a:int, bb:int, cap:int) -> int =
  let z = bslice_put_u64_le(b, 72, 0) + bslice_put_u64_le(b, 88, a) + bslice_put_u64_le(b, 96, bb) + bslice_put_u64_le(b, 104, 0) in
  let b1 = iterate(scmp_step, cap, b) in
  bslice_get_u64_le(b1, 104);

effect(mmap)
fn valid_sym_step(b:int, i:int) -> int =
  let z = bslice_get_u64_le(b, 72) != 0 ? 0 :
    (let c = buf_byte(b, bslice_get_u64_le(b, 88) + i) in
     c == 0 ? bslice_put_u64_le(b, 72, 1) : (is_ident(c) == 0 ? (bslice_put_u64_le(b, 104, 0) + bslice_put_u64_le(b, 72, 1)) : 0)) in
  b;

effect(mmap)
fn valid_sym_name(b:int, off:int) -> int =
  buf_byte(b, off) == 0 ? 0 :
  (let z = bslice_put_u64_le(b, 72, 0) + bslice_put_u64_le(b, 88, off) + bslice_put_u64_le(b, 104, 1) in
   let b1 = iterate(valid_sym_step, 128, b) in
   bslice_get_u64_le(b1, 104));

effect(mmap)
fn ends_with_gs(b:int, off:int) -> int =
  let n = slen_at(b, off, 256) in
  n < 3 ? 0 :
  ((buf_byte(b, off + n - 3) == 46 && buf_byte(b, off + n - 2) == 103 && buf_byte(b, off + n - 1) == 115) ? 1 : 0);

// Copy argv[idx] into b+dst (max 255 bytes + NUL)
effect(mmap)
fn copy_argv_step(b:int, i:int) -> int =
  let idx = bslice_get_u64_le(b, 88) in
  let dst = bslice_get_u64_le(b, 96) in
  let z = bslice_get_u64_le(b, 72) != 0 ? 0 :
    (let c = cli_argv_byte(idx, i) in
     c == 0 ? (bslice_put_u64_le(b, 72, 1) + buf_set_byte(b, dst + i, 0)) :
              (buf_set_byte(b, dst + i, c) + bslice_put_u64_le(b, 80, i + 1))) in
  b;

effect(mmap)
fn copy_argv(b:int, idx:int, dst:int) -> int =
  let z = bslice_put_u64_le(b, 72, 0) + bslice_put_u64_le(b, 80, 0) + bslice_put_u64_le(b, 88, idx) + bslice_put_u64_le(b, 96, dst) in
  let b1 = iterate(copy_argv_step, 255, b) in
  buf_set_byte(b1, dst + bslice_get_u64_le(b1, 80), 0);

// Compare argv[idx] with NUL-terminated string at b+off
effect(mmap)
fn argv_eq_step(b:int, i:int) -> int =
  let idx = bslice_get_u64_le(b, 88) in
  let off = bslice_get_u64_le(b, 96) in
  let z = bslice_get_u64_le(b, 72) != 0 ? 0 :
    (let ca = cli_argv_byte(idx, i) in
     let cb = buf_byte(b, off + i) in
     ca != cb ? (bslice_put_u64_le(b, 104, 0) + bslice_put_u64_le(b, 72, 1)) :
                (ca == 0 ? (bslice_put_u64_le(b, 104, 1) + bslice_put_u64_le(b, 72, 1)) : 0)) in
  b;

effect(mmap)
fn argv_eq(b:int, idx:int, off:int) -> int =
  let z = bslice_put_u64_le(b, 72, 0) + bslice_put_u64_le(b, 88, idx) + bslice_put_u64_le(b, 96, off) + bslice_put_u64_le(b, 104, 0) in
  let b1 = iterate(argv_eq_step, 256, b) in
  bslice_get_u64_le(b1, 104);

// Output buffer (g_out at 1048576, cap 1048576)
effect(mmap)
fn o_reset(b:int) -> int = (let _w = bslice_put_u64_le(b, 0, 0) in b);

effect(mmap)
fn o_ch(b:int, c:int) -> int =
  let pos = bslice_get_u64_le(b, 0) in
  pos < 1048576 ? ((let _w = buf_set_byte(b, 1048576 + pos, c & 255) + bslice_put_u64_le(b, 0, pos + 1) in b)) : b;

effect(mmap)
fn o_bytes_step(b:int, i:int) -> int =
  let pos = bslice_get_u64_le(b, 0) in
  let src = bslice_get_u64_le(b, 88) in
  let z = buf_set_byte(b, 1048576 + pos + i, buf_byte(b, src + i)) in
  b;

effect(mmap)
fn o_bytes(b:int, src:int, n:int) -> int =
  let pos = bslice_get_u64_le(b, 0) in
  let avail = 1048576 - pos in
  let cn = n > avail ? (avail > 0 ? avail : 0) : n in
  cn <= 0 ? b :
  (let z = bslice_put_u64_le(b, 88, src) in
   let b1 = iterate(o_bytes_step, cn, b) in
   (let _w = bslice_put_u64_le(b1, 0, pos + cn) in b1));

effect(mmap)
fn o_str(b:int, off:int) -> int =
  let n = slen_at(b, off, 4096) in
  o_bytes(b, off, n);

effect(mmap)
fn o_u64_fill(b:int, _k:int) -> int =
  let v = bslice_get_u64_le(b, 480) in
  let cnt = bslice_get_u64_le(b, 488) in
  let z = v == 0 ? 0 :
    (let q = v / 10 in
     let rem = v - q * 10 in
     buf_set_byte(b, 6016 + cnt, 48 + rem) + bslice_put_u64_le(b, 480, q) + bslice_put_u64_le(b, 488, cnt + 1)) in
  b;

effect(mmap)
fn o_u64_emit(b:int, i:int) -> int =
  let cnt = bslice_get_u64_le(b, 488) in
  o_ch(b, buf_byte(b, 6016 + cnt - 1 - i));

effect(mmap)
fn o_u64(b:int, v:int) -> int =
  v == 0 ? o_ch(b, 48) :
  (let z = bslice_put_u64_le(b, 480, v) + bslice_put_u64_le(b, 488, 0) in
   let b1 = iterate(o_u64_fill, 24, b) in
   iterate(o_u64_emit, bslice_get_u64_le(b1, 488), b1));

effect(mmap)
fn o_json_step(b:int, i:int) -> int =
  let c = buf_byte(b, bslice_get_u64_le(b, 496) + i) in
  c == 34 ? o_ch(o_ch(b, 92), 34) :
  (c == 92 ? o_ch(o_ch(b, 92), 92) :
  (c == 10 ? o_ch(o_ch(b, 92), 110) :
  (c == 13 ? o_ch(o_ch(b, 92), 114) :
  (c == 9 ? o_ch(o_ch(b, 92), 116) :
  (c < 32 ? o_ch(b, 32) : o_ch(b, c))))));

effect(mmap)
fn o_json_str(b:int, off:int, n:int) -> int =
  (let _w = bslice_put_u64_le(b, 496, off) in iterate(o_json_step, n, b));

// Write-all helper
effect(mmap, write)
fn wr_all_step(b:int, _k:int) -> int =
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

effect(mmap, write)
fn write_all(b:int, fd:int, off:int, n:int) -> int =
  n <= 0 ? 0 :
  (let z = bslice_put_u64_le(b, 1776, fd) + bslice_put_u64_le(b, 1784, off) + bslice_put_u64_le(b, 1792, n) + bslice_put_u64_le(b, 1800, 0) + bslice_put_u64_le(b, 1808, 0) in
   let b1 = iterate(wr_all_step, 256, b) in
   bslice_get_u64_le(b1, 1808));

effect(mmap, write)
fn o_flush(b:int, fd:int) -> int =
  let pos = bslice_get_u64_le(b, 0) in
  let rc = pos > 0 ? write_all(b, fd, 1048576, pos) : 0 in
  (let _w = rc >= (0 - 1000000) ? bslice_put_u64_le(b, 0, 0) : bslice_put_u64_le(b, 0, 0) in b);

effect(mmap, write)
fn e_str(b:int, off:int) -> int =
  let n = slen_at(b, off, 4096) in
  let rc = write_all(b, 2, off, n) in
  rc >= (0 - 1000000) ? b : b;

// ---- FIPS 180-4 SHA-256 (outputs 64 lowercase hex + NUL at b+1664) ----
fn ror32(x:int, n:int) -> int =
  let u = x & 4294967295 in
  ((u >> n) | (u << (32 - n))) & 4294967295;

fn sha256_k(i:int) -> int =
  (i <= 31 ? (i <= 15 ? (i <= 7 ? (i <= 3 ? (i <= 1 ? (i <= 0 ? 1116352408 : 1899447441) : (i <= 2 ? 3049323471 : 3921009573)) : (i <= 5 ? (i <= 4 ? 961987163 : 1508970993) : (i <= 6 ? 2453635748 : 2870763221))) : (i <= 11 ? (i <= 9 ? (i <= 8 ? 3624381080 : 310598401) : (i <= 10 ? 607225278 : 1426881987)) : (i <= 13 ? (i <= 12 ? 1925078388 : 2162078206) : (i <= 14 ? 2614888103 : 3248222580)))) : (i <= 23 ? (i <= 19 ? (i <= 17 ? (i <= 16 ? 3835390401 : 4022224774) : (i <= 18 ? 264347078 : 604807628)) : (i <= 21 ? (i <= 20 ? 770255983 : 1249150122) : (i <= 22 ? 1555081692 : 1996064986))) : (i <= 27 ? (i <= 25 ? (i <= 24 ? 2554220882 : 2821834349) : (i <= 26 ? 2952996808 : 3210313671)) : (i <= 29 ? (i <= 28 ? 3336571891 : 3584528711) : (i <= 30 ? 113926993 : 338241895))))) : (i <= 47 ? (i <= 39 ? (i <= 35 ? (i <= 33 ? (i <= 32 ? 666307205 : 773529912) : (i <= 34 ? 1294757372 : 1396182291)) : (i <= 37 ? (i <= 36 ? 1695183700 : 1986661051) : (i <= 38 ? 2177026350 : 2456956037))) : (i <= 43 ? (i <= 41 ? (i <= 40 ? 2730485921 : 2820302411) : (i <= 42 ? 3259730800 : 3345764771)) : (i <= 45 ? (i <= 44 ? 3516065817 : 3600352804) : (i <= 46 ? 4094571909 : 275423344)))) : (i <= 55 ? (i <= 51 ? (i <= 49 ? (i <= 48 ? 430227734 : 506948616) : (i <= 50 ? 659060556 : 883997877)) : (i <= 53 ? (i <= 52 ? 958139571 : 1322822218) : (i <= 54 ? 1537002063 : 1747873779))) : (i <= 59 ? (i <= 57 ? (i <= 56 ? 1955562222 : 2024104815) : (i <= 58 ? 2227730452 : 2361852424)) : (i <= 61 ? (i <= 60 ? 2428436474 : 2756734187) : (i <= 62 ? 3204031479 : 3329325298))))));

effect(mmap)
fn sha_load_w(b:int, i:int) -> int =
  let off = bslice_get_u64_le(b, 400) + i * 4 in
  let w = (buf_byte(b, off) << 24) | (buf_byte(b, off + 1) << 16) | (buf_byte(b, off + 2) << 8) | buf_byte(b, off + 3) in
  bslice_put_u64_le(b, 512 + i * 8, w & 4294967295);

effect(mmap, fs_rw) fn sha_ext_w(b:int, j:int) -> int =
  let i = j + 16 in
  let w15 = bslice_get_u64_le(b, 512 + (i - 15) * 8) in
  let w2 = bslice_get_u64_le(b, 512 + (i - 2) * 8) in
  let s0 = (ror32(w15, 7) ^ ror32(w15, 18) ^ (w15 >> 3)) & 4294967295 in
  let s1 = (ror32(w2, 17) ^ ror32(w2, 19) ^ (w2 >> 10)) & 4294967295 in
  let w = (bslice_get_u64_le(b, 512 + (i - 16) * 8) + s0 + bslice_get_u64_le(b, 512 + (i - 7) * 8) + s1) & 4294967295 in
  bslice_put_u64_le(b, 512 + i * 8, w);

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

effect(mmap)
fn sha_add_h(b:int, i:int) -> int =
  bslice_put_u64_le(b, 256 + i * 8, (bslice_get_u64_le(b, 256 + i * 8) + bslice_get_u64_le(b, 320 + i * 8)) & 4294967295);

effect(mmap)
fn sha_copy_h(b:int, i:int) -> int =
  bslice_put_u64_le(b, 320 + i * 8, bslice_get_u64_le(b, 256 + i * 8));

effect(mmap)
fn sha_compress(b:int, blk_off:int) -> int =
  let z0 = bslice_put_u64_le(b, 400, blk_off) in
  let b1 = iterate(sha_load_w, 16, b) in
  let b2 = iterate(sha_ext_w, 48, b1) in
  let b3 = iterate(sha_copy_h, 8, b2) in
  let b4 = iterate(sha_round, 64, b3) in
  iterate(sha_add_h, 8, b4);

effect(mmap)
fn sha_zero_tail(b:int, i:int) -> int =
  let bp = bslice_get_u64_le(b, 168) in
  let z = (bp + i < 64) ? buf_set_byte(b, 1024 + bp + i, 0) : 0 in
  b;

effect(mmap)
fn sha_full_blk_step(b:int, i:int) -> int =
  let src = bslice_get_u64_le(b, 176) in
  let nblk = bslice_get_u64_le(b, 184) / 64 in
  i < nblk ? sha_compress(b, src + i * 64) : b;

effect(mmap)
fn sha_tail_copy(b:int, i:int) -> int =
  let src = bslice_get_u64_le(b, 176) in
  let slen = bslice_get_u64_le(b, 184) in
  let base = (slen / 64) * 64 in
  let rem = slen - base in
  let z = i < rem ? buf_set_byte(b, 1024 + i, buf_byte(b, src + base + i)) : 0 in
  b;

fn hex_ch(v:int) -> int = v < 10 ? (48 + v) : (87 + v);

effect(mmap)
fn sha_emit_hex(b:int, i:int) -> int =
  let w = bslice_get_u64_le(b, 256 + i * 8) in
  let p = 1664 + i * 8 in
  let z =
    buf_set_byte(b, p, hex_ch((w >> 28) & 15)) + buf_set_byte(b, p + 1, hex_ch((w >> 24) & 15)) +
    buf_set_byte(b, p + 2, hex_ch((w >> 20) & 15)) + buf_set_byte(b, p + 3, hex_ch((w >> 16) & 15)) +
    buf_set_byte(b, p + 4, hex_ch((w >> 12) & 15)) + buf_set_byte(b, p + 5, hex_ch((w >> 8) & 15)) +
    buf_set_byte(b, p + 6, hex_ch((w >> 4) & 15)) + buf_set_byte(b, p + 7, hex_ch(w & 15)) in
  b;

effect(mmap)
fn sha256_hex_at(b:int, src:int, slen:int, dst_hex:int) -> int =
  let z0 = bslice_put_u64_le(b, 256, 1779033703) + bslice_put_u64_le(b, 264, 3144134277) +
           bslice_put_u64_le(b, 272, 1013904242) + bslice_put_u64_le(b, 280, 2773480762) +
           bslice_put_u64_le(b, 288, 1359893119) + bslice_put_u64_le(b, 296, 2600822924) +
           bslice_put_u64_le(b, 304, 528734635) + bslice_put_u64_le(b, 312, 1541459225) +
           bslice_put_u64_le(b, 176, src) + bslice_put_u64_le(b, 184, slen) in
  let nblk = slen / 64 in
  let rem = slen - nblk * 64 in
  let b1 = iterate(sha_full_blk_step, nblk, b) in
  let b2 = iterate(sha_tail_copy, rem, b1) in
  let z1 = buf_set_byte(b2, 1024 + rem, 128) + bslice_put_u64_le(b2, 168, rem + 1) in
  let b3 = iterate(sha_zero_tail, 64, b2) in
  let b4 = (rem + 1) > 56 ?
    (let bc = sha_compress(b3, 1024) in
     (let _w = bslice_put_u64_le(bc, 168, 0) in iterate(sha_zero_tail, 64, bc))) : b3 in
  let bits = slen * 8 in
  let z2 =
    buf_set_byte(b4, 1024 + 56, (bits >> 56) & 255) + buf_set_byte(b4, 1024 + 57, (bits >> 48) & 255) +
    buf_set_byte(b4, 1024 + 58, (bits >> 40) & 255) + buf_set_byte(b4, 1024 + 59, (bits >> 32) & 255) +
    buf_set_byte(b4, 1024 + 60, (bits >> 24) & 255) + buf_set_byte(b4, 1024 + 61, (bits >> 16) & 255) +
    buf_set_byte(b4, 1024 + 62, (bits >> 8) & 255) + buf_set_byte(b4, 1024 + 63, bits & 255) in
  let b5 = sha_compress(b4, 1024) in
  let b6 = iterate(sha_emit_hex, 8, b5) in
  let b7 = (b6 + (bslice_copy_n(b6, dst_hex, b6, 1664, 64) & 0)) in
  buf_set_byte(b7, dst_hex + 64, 0);

// ---- Filesystem helpers ----
effect(mmap, read)
fn read_step(b:int, _k:int) -> int =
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

effect(mmap, read)
fn read_file_fd(b:int, fd:int, dst:int, cap:int) -> int =
  let z = bslice_put_u64_le(b, 32, 0) + bslice_put_u64_le(b, 40, 0) + bslice_put_u64_le(b, 48, fd) + bslice_put_u64_le(b, 56, dst) + bslice_put_u64_le(b, 64, cap) in
  let b1 = iterate(read_step, 4096, b) in
  bslice_get_u64_le(b1, 40) == 2 ? (0 - 1) : bslice_get_u64_le(b1, 32);

effect(mmap, openat, fstat, read, close)
fn read_file(b:int, path_off:int, dst:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, b + path_off, 655360, 0) in
  fd < 0 ? fd :
  (let frc = sys_fstat(fd, b + 5120) in
   frc < 0 ? (sys_close(fd) >= (0 - 1000000) ? (0 - 1) : (0 - 1)) :
   (let mode = bslice_get_u32_le(b, 5120 + 24) in
    (mode & 61440) != 32768 ? (sys_close(fd) >= (0 - 1000000) ? (0 - 1) : (0 - 1)) :
    (let n = read_file_fd(b, fd, dst, cap) in
     sys_close(fd) >= (0 - 1000000) ? n : n)));

effect(mmap, openat, fstat, close)
fn file_size_if_exists(b:int, path_off:int) -> int =
  let fd = sys_openat(0 - 100, b + path_off, 655360, 0) in
  fd < 0 ? 0 :
  (let frc = sys_fstat(fd, b + 5120) in
   let cl = sys_close(fd) in
   (frc < 0 || cl < (0 - 1000000)) ? 0 :
   ((bslice_get_u32_le(b, 5120 + 24) & 61440) != 32768 ? 0 : bslice_get_u64_le(b, 5120 + 48)));

effect(mmap, lstat)
fn is_dir(b:int, path_off:int) -> int =
  sys_lstat(b + path_off, b + 5120) < 0 ? 0 : ((bslice_get_u32_le(b, 5120 + 24) & 61440) == 16384 ? 1 : 0);

effect(mmap, lstat)
fn is_reg_file(b:int, path_off:int) -> int =
  sys_lstat(b + path_off, b + 5120) < 0 ? 0 : ((bslice_get_u32_le(b, 5120 + 24) & 61440) == 32768 ? 1 : 0);

effect(mmap)
fn ip_0(b:int) -> int = let _w = (buf_set_byte(b, 16384, 108) + buf_set_byte(b, 16385, 101) + buf_set_byte(b, 16386, 116) + buf_set_byte(b, 16387, 0) + buf_set_byte(b, 16388, 105) + buf_set_byte(b, 16389, 102) + buf_set_byte(b, 16390, 0) + buf_set_byte(b, 16391, 101) + buf_set_byte(b, 16392, 108) + buf_set_byte(b, 16393, 115) + buf_set_byte(b, 16394, 101) + buf_set_byte(b, 16395, 0) + buf_set_byte(b, 16396, 105) + buf_set_byte(b, 16397, 110) + buf_set_byte(b, 16398, 0) + buf_set_byte(b, 16399, 102) + buf_set_byte(b, 16400, 110) + buf_set_byte(b, 16401, 0) + buf_set_byte(b, 16402, 114) + buf_set_byte(b, 16403, 101)) in b;
effect(mmap)
fn ip_1(b:int) -> int = let _w = (buf_set_byte(b, 16404, 113) + buf_set_byte(b, 16405, 117) + buf_set_byte(b, 16406, 105) + buf_set_byte(b, 16407, 114) + buf_set_byte(b, 16408, 101) + buf_set_byte(b, 16409, 115) + buf_set_byte(b, 16410, 0) + buf_set_byte(b, 16411, 101) + buf_set_byte(b, 16412, 110) + buf_set_byte(b, 16413, 115) + buf_set_byte(b, 16414, 117) + buf_set_byte(b, 16415, 114) + buf_set_byte(b, 16416, 101) + buf_set_byte(b, 16417, 115) + buf_set_byte(b, 16418, 0) + buf_set_byte(b, 16419, 109) + buf_set_byte(b, 16420, 97) + buf_set_byte(b, 16421, 116) + buf_set_byte(b, 16422, 99) + buf_set_byte(b, 16423, 104)) in b;
effect(mmap)
fn ip_2(b:int) -> int = let _w = (buf_set_byte(b, 16424, 0) + buf_set_byte(b, 16425, 114) + buf_set_byte(b, 16426, 101) + buf_set_byte(b, 16427, 116) + buf_set_byte(b, 16428, 117) + buf_set_byte(b, 16429, 114) + buf_set_byte(b, 16430, 110) + buf_set_byte(b, 16431, 0) + buf_set_byte(b, 16432, 105) + buf_set_byte(b, 16433, 110) + buf_set_byte(b, 16434, 116) + buf_set_byte(b, 16435, 0) + buf_set_byte(b, 16436, 105) + buf_set_byte(b, 16437, 110) + buf_set_byte(b, 16438, 116) + buf_set_byte(b, 16439, 115) + buf_set_byte(b, 16440, 0) + buf_set_byte(b, 16441, 98) + buf_set_byte(b, 16442, 111) + buf_set_byte(b, 16443, 111)) in b;
effect(mmap)
fn ip_3(b:int) -> int = let _w = (buf_set_byte(b, 16444, 108) + buf_set_byte(b, 16445, 0) + buf_set_byte(b, 16446, 116) + buf_set_byte(b, 16447, 101) + buf_set_byte(b, 16448, 120) + buf_set_byte(b, 16449, 116) + buf_set_byte(b, 16450, 0) + buf_set_byte(b, 16451, 85) + buf_set_byte(b, 16452, 115) + buf_set_byte(b, 16453, 97) + buf_set_byte(b, 16454, 103) + buf_set_byte(b, 16455, 101) + buf_set_byte(b, 16456, 58) + buf_set_byte(b, 16457, 32) + buf_set_byte(b, 16458, 103) + buf_set_byte(b, 16459, 115) + buf_set_byte(b, 16460, 45) + buf_set_byte(b, 16461, 115) + buf_set_byte(b, 16462, 121) + buf_set_byte(b, 16463, 109)) in b;
effect(mmap)
fn ip_4(b:int) -> int = let _w = (buf_set_byte(b, 16464, 98) + buf_set_byte(b, 16465, 111) + buf_set_byte(b, 16466, 108) + buf_set_byte(b, 16467, 45) + buf_set_byte(b, 16468, 115) + buf_set_byte(b, 16469, 116) + buf_set_byte(b, 16470, 111) + buf_set_byte(b, 16471, 114) + buf_set_byte(b, 16472, 101) + buf_set_byte(b, 16473, 46) + buf_set_byte(b, 16474, 115) + buf_set_byte(b, 16475, 104) + buf_set_byte(b, 16476, 32) + buf_set_byte(b, 16477, 60) + buf_set_byte(b, 16478, 105) + buf_set_byte(b, 16479, 110) + buf_set_byte(b, 16480, 100) + buf_set_byte(b, 16481, 101) + buf_set_byte(b, 16482, 120) + buf_set_byte(b, 16483, 124)) in b;
effect(mmap)
fn ip_5(b:int) -> int = let _w = (buf_set_byte(b, 16484, 113) + buf_set_byte(b, 16485, 117) + buf_set_byte(b, 16486, 101) + buf_set_byte(b, 16487, 114) + buf_set_byte(b, 16488, 121) + buf_set_byte(b, 16489, 124) + buf_set_byte(b, 16490, 100) + buf_set_byte(b, 16491, 101) + buf_set_byte(b, 16492, 112) + buf_set_byte(b, 16493, 115) + buf_set_byte(b, 16494, 124) + buf_set_byte(b, 16495, 103) + buf_set_byte(b, 16496, 114) + buf_set_byte(b, 16497, 97) + buf_set_byte(b, 16498, 112) + buf_set_byte(b, 16499, 104) + buf_set_byte(b, 16500, 124) + buf_set_byte(b, 16501, 105) + buf_set_byte(b, 16502, 110) + buf_set_byte(b, 16503, 118)) in b;
effect(mmap)
fn ip_6(b:int) -> int = let _w = (buf_set_byte(b, 16504, 97) + buf_set_byte(b, 16505, 108) + buf_set_byte(b, 16506, 105) + buf_set_byte(b, 16507, 100) + buf_set_byte(b, 16508, 97) + buf_set_byte(b, 16509, 116) + buf_set_byte(b, 16510, 101) + buf_set_byte(b, 16511, 124) + buf_set_byte(b, 16512, 112) + buf_set_byte(b, 16513, 97) + buf_set_byte(b, 16514, 116) + buf_set_byte(b, 16515, 99) + buf_set_byte(b, 16516, 104) + buf_set_byte(b, 16517, 62) + buf_set_byte(b, 16518, 32) + buf_set_byte(b, 16519, 91) + buf_set_byte(b, 16520, 97) + buf_set_byte(b, 16521, 114) + buf_set_byte(b, 16522, 103) + buf_set_byte(b, 16523, 115)) in b;
effect(mmap)
fn ip_7(b:int) -> int = let _w = (buf_set_byte(b, 16524, 46) + buf_set_byte(b, 16525, 46) + buf_set_byte(b, 16526, 46) + buf_set_byte(b, 16527, 93) + buf_set_byte(b, 16528, 10) + buf_set_byte(b, 16529, 0) + buf_set_byte(b, 16530, 71) + buf_set_byte(b, 16531, 83) + buf_set_byte(b, 16532, 95) + buf_set_byte(b, 16533, 83) + buf_set_byte(b, 16534, 89) + buf_set_byte(b, 16535, 77) + buf_set_byte(b, 16536, 66) + buf_set_byte(b, 16537, 79) + buf_set_byte(b, 16538, 76) + buf_set_byte(b, 16539, 95) + buf_set_byte(b, 16540, 83) + buf_set_byte(b, 16541, 84) + buf_set_byte(b, 16542, 79) + buf_set_byte(b, 16543, 82)) in b;
effect(mmap)
fn ip_8(b:int) -> int = let _w = (buf_set_byte(b, 16544, 69) + buf_set_byte(b, 16545, 61) + buf_set_byte(b, 16546, 70) + buf_set_byte(b, 16547, 65) + buf_set_byte(b, 16548, 73) + buf_set_byte(b, 16549, 76) + buf_set_byte(b, 16550, 32) + buf_set_byte(b, 16551, 40) + buf_set_byte(b, 16552, 117) + buf_set_byte(b, 16553, 110) + buf_set_byte(b, 16554, 107) + buf_set_byte(b, 16555, 110) + buf_set_byte(b, 16556, 111) + buf_set_byte(b, 16557, 119) + buf_set_byte(b, 16558, 110) + buf_set_byte(b, 16559, 32) + buf_set_byte(b, 16560, 115) + buf_set_byte(b, 16561, 117) + buf_set_byte(b, 16562, 98) + buf_set_byte(b, 16563, 99)) in b;
effect(mmap)
fn ip_9(b:int) -> int = let _w = (buf_set_byte(b, 16564, 111) + buf_set_byte(b, 16565, 109) + buf_set_byte(b, 16566, 109) + buf_set_byte(b, 16567, 97) + buf_set_byte(b, 16568, 110) + buf_set_byte(b, 16569, 100) + buf_set_byte(b, 16570, 41) + buf_set_byte(b, 16571, 10) + buf_set_byte(b, 16572, 0) + buf_set_byte(b, 16573, 71) + buf_set_byte(b, 16574, 83) + buf_set_byte(b, 16575, 95) + buf_set_byte(b, 16576, 83) + buf_set_byte(b, 16577, 89) + buf_set_byte(b, 16578, 77) + buf_set_byte(b, 16579, 66) + buf_set_byte(b, 16580, 79) + buf_set_byte(b, 16581, 76) + buf_set_byte(b, 16582, 95) + buf_set_byte(b, 16583, 83)) in b;
effect(mmap)
fn ip_10(b:int) -> int = let _w = (buf_set_byte(b, 16584, 84) + buf_set_byte(b, 16585, 79) + buf_set_byte(b, 16586, 82) + buf_set_byte(b, 16587, 69) + buf_set_byte(b, 16588, 61) + buf_set_byte(b, 16589, 70) + buf_set_byte(b, 16590, 65) + buf_set_byte(b, 16591, 73) + buf_set_byte(b, 16592, 76) + buf_set_byte(b, 16593, 32) + buf_set_byte(b, 16594, 40) + buf_set_byte(b, 16595, 117) + buf_set_byte(b, 16596, 110) + buf_set_byte(b, 16597, 107) + buf_set_byte(b, 16598, 110) + buf_set_byte(b, 16599, 111) + buf_set_byte(b, 16600, 119) + buf_set_byte(b, 16601, 110) + buf_set_byte(b, 16602, 32) + buf_set_byte(b, 16603, 111)) in b;
effect(mmap)
fn ip_11(b:int) -> int = let _w = (buf_set_byte(b, 16604, 112) + buf_set_byte(b, 16605, 116) + buf_set_byte(b, 16606, 105) + buf_set_byte(b, 16607, 111) + buf_set_byte(b, 16608, 110) + buf_set_byte(b, 16609, 41) + buf_set_byte(b, 16610, 10) + buf_set_byte(b, 16611, 0) + buf_set_byte(b, 16612, 71) + buf_set_byte(b, 16613, 83) + buf_set_byte(b, 16614, 95) + buf_set_byte(b, 16615, 83) + buf_set_byte(b, 16616, 89) + buf_set_byte(b, 16617, 77) + buf_set_byte(b, 16618, 66) + buf_set_byte(b, 16619, 79) + buf_set_byte(b, 16620, 76) + buf_set_byte(b, 16621, 95) + buf_set_byte(b, 16622, 83) + buf_set_byte(b, 16623, 84)) in b;
effect(mmap)
fn ip_12(b:int) -> int = let _w = (buf_set_byte(b, 16624, 79) + buf_set_byte(b, 16625, 82) + buf_set_byte(b, 16626, 69) + buf_set_byte(b, 16627, 61) + buf_set_byte(b, 16628, 70) + buf_set_byte(b, 16629, 65) + buf_set_byte(b, 16630, 73) + buf_set_byte(b, 16631, 76) + buf_set_byte(b, 16632, 32) + buf_set_byte(b, 16633, 40) + buf_set_byte(b, 16634, 116) + buf_set_byte(b, 16635, 97) + buf_set_byte(b, 16636, 114) + buf_set_byte(b, 16637, 103) + buf_set_byte(b, 16638, 101) + buf_set_byte(b, 16639, 116) + buf_set_byte(b, 16640, 32) + buf_set_byte(b, 16641, 110) + buf_set_byte(b, 16642, 111) + buf_set_byte(b, 16643, 116)) in b;
effect(mmap)
fn ip_13(b:int) -> int = let _w = (buf_set_byte(b, 16644, 32) + buf_set_byte(b, 16645, 102) + buf_set_byte(b, 16646, 111) + buf_set_byte(b, 16647, 117) + buf_set_byte(b, 16648, 110) + buf_set_byte(b, 16649, 100) + buf_set_byte(b, 16650, 41) + buf_set_byte(b, 16651, 10) + buf_set_byte(b, 16652, 0) + buf_set_byte(b, 16653, 71) + buf_set_byte(b, 16654, 83) + buf_set_byte(b, 16655, 95) + buf_set_byte(b, 16656, 83) + buf_set_byte(b, 16657, 89) + buf_set_byte(b, 16658, 77) + buf_set_byte(b, 16659, 66) + buf_set_byte(b, 16660, 79) + buf_set_byte(b, 16661, 76) + buf_set_byte(b, 16662, 95) + buf_set_byte(b, 16663, 83)) in b;
effect(mmap)
fn ip_14(b:int) -> int = let _w = (buf_set_byte(b, 16664, 84) + buf_set_byte(b, 16665, 79) + buf_set_byte(b, 16666, 82) + buf_set_byte(b, 16667, 69) + buf_set_byte(b, 16668, 61) + buf_set_byte(b, 16669, 70) + buf_set_byte(b, 16670, 65) + buf_set_byte(b, 16671, 73) + buf_set_byte(b, 16672, 76) + buf_set_byte(b, 16673, 32) + buf_set_byte(b, 16674, 40) + buf_set_byte(b, 16675, 99) + buf_set_byte(b, 16676, 97) + buf_set_byte(b, 16677, 110) + buf_set_byte(b, 16678, 110) + buf_set_byte(b, 16679, 111) + buf_set_byte(b, 16680, 116) + buf_set_byte(b, 16681, 32) + buf_set_byte(b, 16682, 119) + buf_set_byte(b, 16683, 114)) in b;
effect(mmap)
fn ip_15(b:int) -> int = let _w = (buf_set_byte(b, 16684, 105) + buf_set_byte(b, 16685, 116) + buf_set_byte(b, 16686, 101) + buf_set_byte(b, 16687, 32) + buf_set_byte(b, 16688, 105) + buf_set_byte(b, 16689, 110) + buf_set_byte(b, 16690, 100) + buf_set_byte(b, 16691, 101) + buf_set_byte(b, 16692, 120) + buf_set_byte(b, 16693, 41) + buf_set_byte(b, 16694, 10) + buf_set_byte(b, 16695, 0) + buf_set_byte(b, 16696, 71) + buf_set_byte(b, 16697, 83) + buf_set_byte(b, 16698, 95) + buf_set_byte(b, 16699, 83) + buf_set_byte(b, 16700, 89) + buf_set_byte(b, 16701, 77) + buf_set_byte(b, 16702, 66) + buf_set_byte(b, 16703, 79)) in b;
effect(mmap)
fn ip_16(b:int) -> int = let _w = (buf_set_byte(b, 16704, 76) + buf_set_byte(b, 16705, 95) + buf_set_byte(b, 16706, 83) + buf_set_byte(b, 16707, 84) + buf_set_byte(b, 16708, 79) + buf_set_byte(b, 16709, 82) + buf_set_byte(b, 16710, 69) + buf_set_byte(b, 16711, 61) + buf_set_byte(b, 16712, 70) + buf_set_byte(b, 16713, 65) + buf_set_byte(b, 16714, 73) + buf_set_byte(b, 16715, 76) + buf_set_byte(b, 16716, 32) + buf_set_byte(b, 16717, 40) + buf_set_byte(b, 16718, 102) + buf_set_byte(b, 16719, 105) + buf_set_byte(b, 16720, 108) + buf_set_byte(b, 16721, 101) + buf_set_byte(b, 16722, 32) + buf_set_byte(b, 16723, 110)) in b;
effect(mmap)
fn ip_17(b:int) -> int = let _w = (buf_set_byte(b, 16724, 111) + buf_set_byte(b, 16725, 116) + buf_set_byte(b, 16726, 32) + buf_set_byte(b, 16727, 102) + buf_set_byte(b, 16728, 111) + buf_set_byte(b, 16729, 117) + buf_set_byte(b, 16730, 110) + buf_set_byte(b, 16731, 100) + buf_set_byte(b, 16732, 41) + buf_set_byte(b, 16733, 10) + buf_set_byte(b, 16734, 0) + buf_set_byte(b, 16735, 71) + buf_set_byte(b, 16736, 83) + buf_set_byte(b, 16737, 95) + buf_set_byte(b, 16738, 83) + buf_set_byte(b, 16739, 89) + buf_set_byte(b, 16740, 77) + buf_set_byte(b, 16741, 66) + buf_set_byte(b, 16742, 79) + buf_set_byte(b, 16743, 76)) in b;
effect(mmap)
fn ip_18(b:int) -> int = let _w = (buf_set_byte(b, 16744, 95) + buf_set_byte(b, 16745, 83) + buf_set_byte(b, 16746, 84) + buf_set_byte(b, 16747, 79) + buf_set_byte(b, 16748, 82) + buf_set_byte(b, 16749, 69) + buf_set_byte(b, 16750, 61) + buf_set_byte(b, 16751, 70) + buf_set_byte(b, 16752, 65) + buf_set_byte(b, 16753, 73) + buf_set_byte(b, 16754, 76) + buf_set_byte(b, 16755, 32) + buf_set_byte(b, 16756, 40) + buf_set_byte(b, 16757, 105) + buf_set_byte(b, 16758, 110) + buf_set_byte(b, 16759, 118) + buf_set_byte(b, 16760, 97) + buf_set_byte(b, 16761, 108) + buf_set_byte(b, 16762, 105) + buf_set_byte(b, 16763, 100)) in b;
effect(mmap)
fn ip_19(b:int) -> int = let _w = (buf_set_byte(b, 16764, 32) + buf_set_byte(b, 16765, 115) + buf_set_byte(b, 16766, 121) + buf_set_byte(b, 16767, 109) + buf_set_byte(b, 16768, 98) + buf_set_byte(b, 16769, 111) + buf_set_byte(b, 16770, 108) + buf_set_byte(b, 16771, 32) + buf_set_byte(b, 16772, 110) + buf_set_byte(b, 16773, 97) + buf_set_byte(b, 16774, 109) + buf_set_byte(b, 16775, 101) + buf_set_byte(b, 16776, 41) + buf_set_byte(b, 16777, 10) + buf_set_byte(b, 16778, 0) + buf_set_byte(b, 16779, 71) + buf_set_byte(b, 16780, 83) + buf_set_byte(b, 16781, 95) + buf_set_byte(b, 16782, 83) + buf_set_byte(b, 16783, 89)) in b;
effect(mmap)
fn ip_20(b:int) -> int = let _w = (buf_set_byte(b, 16784, 77) + buf_set_byte(b, 16785, 66) + buf_set_byte(b, 16786, 79) + buf_set_byte(b, 16787, 76) + buf_set_byte(b, 16788, 95) + buf_set_byte(b, 16789, 83) + buf_set_byte(b, 16790, 84) + buf_set_byte(b, 16791, 79) + buf_set_byte(b, 16792, 82) + buf_set_byte(b, 16793, 69) + buf_set_byte(b, 16794, 61) + buf_set_byte(b, 16795, 70) + buf_set_byte(b, 16796, 65) + buf_set_byte(b, 16797, 73) + buf_set_byte(b, 16798, 76) + buf_set_byte(b, 16799, 32) + buf_set_byte(b, 16800, 40) + buf_set_byte(b, 16801, 115) + buf_set_byte(b, 16802, 121) + buf_set_byte(b, 16803, 109)) in b;
effect(mmap)
fn ip_21(b:int) -> int = let _w = (buf_set_byte(b, 16804, 98) + buf_set_byte(b, 16805, 111) + buf_set_byte(b, 16806, 108) + buf_set_byte(b, 16807, 32) + buf_set_byte(b, 16808, 110) + buf_set_byte(b, 16809, 111) + buf_set_byte(b, 16810, 116) + buf_set_byte(b, 16811, 32) + buf_set_byte(b, 16812, 102) + buf_set_byte(b, 16813, 111) + buf_set_byte(b, 16814, 117) + buf_set_byte(b, 16815, 110) + buf_set_byte(b, 16816, 100) + buf_set_byte(b, 16817, 41) + buf_set_byte(b, 16818, 10) + buf_set_byte(b, 16819, 0) + buf_set_byte(b, 16820, 71) + buf_set_byte(b, 16821, 83) + buf_set_byte(b, 16822, 95) + buf_set_byte(b, 16823, 83)) in b;
effect(mmap)
fn ip_22(b:int) -> int = let _w = (buf_set_byte(b, 16824, 89) + buf_set_byte(b, 16825, 77) + buf_set_byte(b, 16826, 66) + buf_set_byte(b, 16827, 79) + buf_set_byte(b, 16828, 76) + buf_set_byte(b, 16829, 95) + buf_set_byte(b, 16830, 83) + buf_set_byte(b, 16831, 84) + buf_set_byte(b, 16832, 79) + buf_set_byte(b, 16833, 82) + buf_set_byte(b, 16834, 69) + buf_set_byte(b, 16835, 61) + buf_set_byte(b, 16836, 70) + buf_set_byte(b, 16837, 65) + buf_set_byte(b, 16838, 73) + buf_set_byte(b, 16839, 76) + buf_set_byte(b, 16840, 32) + buf_set_byte(b, 16841, 40) + buf_set_byte(b, 16842, 97) + buf_set_byte(b, 16843, 109)) in b;
effect(mmap)
fn ip_23(b:int) -> int = let _w = (buf_set_byte(b, 16844, 98) + buf_set_byte(b, 16845, 105) + buf_set_byte(b, 16846, 103) + buf_set_byte(b, 16847, 117) + buf_set_byte(b, 16848, 111) + buf_set_byte(b, 16849, 117) + buf_set_byte(b, 16850, 115) + buf_set_byte(b, 16851, 32) + buf_set_byte(b, 16852, 115) + buf_set_byte(b, 16853, 121) + buf_set_byte(b, 16854, 109) + buf_set_byte(b, 16855, 98) + buf_set_byte(b, 16856, 111) + buf_set_byte(b, 16857, 108) + buf_set_byte(b, 16858, 41) + buf_set_byte(b, 16859, 10) + buf_set_byte(b, 16860, 0) + buf_set_byte(b, 16861, 102) + buf_set_byte(b, 16862, 105) + buf_set_byte(b, 16863, 108)) in b;
effect(mmap)
fn ip_24(b:int) -> int = let _w = (buf_set_byte(b, 16864, 101) + buf_set_byte(b, 16865, 9) + buf_set_byte(b, 16866, 102) + buf_set_byte(b, 16867, 105) + buf_set_byte(b, 16868, 108) + buf_set_byte(b, 16869, 101) + buf_set_byte(b, 16870, 95) + buf_set_byte(b, 16871, 115) + buf_set_byte(b, 16872, 104) + buf_set_byte(b, 16873, 97) + buf_set_byte(b, 16874, 50) + buf_set_byte(b, 16875, 53) + buf_set_byte(b, 16876, 54) + buf_set_byte(b, 16877, 9) + buf_set_byte(b, 16878, 115) + buf_set_byte(b, 16879, 121) + buf_set_byte(b, 16880, 109) + buf_set_byte(b, 16881, 98) + buf_set_byte(b, 16882, 111) + buf_set_byte(b, 16883, 108)) in b;
effect(mmap)
fn ip_25(b:int) -> int = let _w = (buf_set_byte(b, 16884, 9) + buf_set_byte(b, 16885, 115) + buf_set_byte(b, 16886, 116) + buf_set_byte(b, 16887, 97) + buf_set_byte(b, 16888, 114) + buf_set_byte(b, 16889, 116) + buf_set_byte(b, 16890, 95) + buf_set_byte(b, 16891, 108) + buf_set_byte(b, 16892, 105) + buf_set_byte(b, 16893, 110) + buf_set_byte(b, 16894, 101) + buf_set_byte(b, 16895, 9) + buf_set_byte(b, 16896, 101) + buf_set_byte(b, 16897, 110) + buf_set_byte(b, 16898, 100) + buf_set_byte(b, 16899, 95) + buf_set_byte(b, 16900, 108) + buf_set_byte(b, 16901, 105) + buf_set_byte(b, 16902, 110) + buf_set_byte(b, 16903, 101)) in b;
effect(mmap)
fn ip_26(b:int) -> int = let _w = (buf_set_byte(b, 16904, 9) + buf_set_byte(b, 16905, 115) + buf_set_byte(b, 16906, 121) + buf_set_byte(b, 16907, 109) + buf_set_byte(b, 16908, 98) + buf_set_byte(b, 16909, 111) + buf_set_byte(b, 16910, 108) + buf_set_byte(b, 16911, 95) + buf_set_byte(b, 16912, 115) + buf_set_byte(b, 16913, 104) + buf_set_byte(b, 16914, 97) + buf_set_byte(b, 16915, 50) + buf_set_byte(b, 16916, 53) + buf_set_byte(b, 16917, 54) + buf_set_byte(b, 16918, 9) + buf_set_byte(b, 16919, 115) + buf_set_byte(b, 16920, 105) + buf_set_byte(b, 16921, 103) + buf_set_byte(b, 16922, 110) + buf_set_byte(b, 16923, 97)) in b;
effect(mmap)
fn ip_27(b:int) -> int = let _w = (buf_set_byte(b, 16924, 116) + buf_set_byte(b, 16925, 117) + buf_set_byte(b, 16926, 114) + buf_set_byte(b, 16927, 101) + buf_set_byte(b, 16928, 10) + buf_set_byte(b, 16929, 0) + buf_set_byte(b, 16930, 71) + buf_set_byte(b, 16931, 83) + buf_set_byte(b, 16932, 95) + buf_set_byte(b, 16933, 83) + buf_set_byte(b, 16934, 89) + buf_set_byte(b, 16935, 77) + buf_set_byte(b, 16936, 66) + buf_set_byte(b, 16937, 79) + buf_set_byte(b, 16938, 76) + buf_set_byte(b, 16939, 95) + buf_set_byte(b, 16940, 73) + buf_set_byte(b, 16941, 78) + buf_set_byte(b, 16942, 68) + buf_set_byte(b, 16943, 69)) in b;
effect(mmap)
fn ip_28(b:int) -> int = let _w = (buf_set_byte(b, 16944, 88) + buf_set_byte(b, 16945, 61) + buf_set_byte(b, 16946, 80) + buf_set_byte(b, 16947, 65) + buf_set_byte(b, 16948, 83) + buf_set_byte(b, 16949, 83) + buf_set_byte(b, 16950, 32) + buf_set_byte(b, 16951, 111) + buf_set_byte(b, 16952, 117) + buf_set_byte(b, 16953, 116) + buf_set_byte(b, 16954, 61) + buf_set_byte(b, 16955, 0) + buf_set_byte(b, 16956, 32) + buf_set_byte(b, 16957, 114) + buf_set_byte(b, 16958, 111) + buf_set_byte(b, 16959, 119) + buf_set_byte(b, 16960, 115) + buf_set_byte(b, 16961, 61) + buf_set_byte(b, 16962, 0) + buf_set_byte(b, 16963, 32)) in b;
effect(mmap)
fn ip_29(b:int) -> int = let _w = (buf_set_byte(b, 16964, 102) + buf_set_byte(b, 16965, 105) + buf_set_byte(b, 16966, 108) + buf_set_byte(b, 16967, 101) + buf_set_byte(b, 16968, 115) + buf_set_byte(b, 16969, 61) + buf_set_byte(b, 16970, 0) + buf_set_byte(b, 16971, 32) + buf_set_byte(b, 16972, 101) + buf_set_byte(b, 16973, 100) + buf_set_byte(b, 16974, 103) + buf_set_byte(b, 16975, 101) + buf_set_byte(b, 16976, 115) + buf_set_byte(b, 16977, 61) + buf_set_byte(b, 16978, 0) + buf_set_byte(b, 16979, 71) + buf_set_byte(b, 16980, 83) + buf_set_byte(b, 16981, 95) + buf_set_byte(b, 16982, 81) + buf_set_byte(b, 16983, 85)) in b;
effect(mmap)
fn ip_30(b:int) -> int = let _w = (buf_set_byte(b, 16984, 69) + buf_set_byte(b, 16985, 82) + buf_set_byte(b, 16986, 89) + buf_set_byte(b, 16987, 61) + buf_set_byte(b, 16988, 80) + buf_set_byte(b, 16989, 65) + buf_set_byte(b, 16990, 83) + buf_set_byte(b, 16991, 83) + buf_set_byte(b, 16992, 32) + buf_set_byte(b, 16993, 102) + buf_set_byte(b, 16994, 105) + buf_set_byte(b, 16995, 108) + buf_set_byte(b, 16996, 101) + buf_set_byte(b, 16997, 61) + buf_set_byte(b, 16998, 0) + buf_set_byte(b, 16999, 32) + buf_set_byte(b, 17000, 115) + buf_set_byte(b, 17001, 121) + buf_set_byte(b, 17002, 109) + buf_set_byte(b, 17003, 98)) in b;
effect(mmap)
fn ip_31(b:int) -> int = let _w = (buf_set_byte(b, 17004, 111) + buf_set_byte(b, 17005, 108) + buf_set_byte(b, 17006, 61) + buf_set_byte(b, 17007, 0) + buf_set_byte(b, 17008, 32) + buf_set_byte(b, 17009, 108) + buf_set_byte(b, 17010, 105) + buf_set_byte(b, 17011, 110) + buf_set_byte(b, 17012, 101) + buf_set_byte(b, 17013, 115) + buf_set_byte(b, 17014, 61) + buf_set_byte(b, 17015, 0) + buf_set_byte(b, 17016, 32) + buf_set_byte(b, 17017, 102) + buf_set_byte(b, 17018, 105) + buf_set_byte(b, 17019, 108) + buf_set_byte(b, 17020, 101) + buf_set_byte(b, 17021, 95) + buf_set_byte(b, 17022, 98) + buf_set_byte(b, 17023, 121)) in b;
effect(mmap)
fn ip_32(b:int) -> int = let _w = (buf_set_byte(b, 17024, 116) + buf_set_byte(b, 17025, 101) + buf_set_byte(b, 17026, 115) + buf_set_byte(b, 17027, 61) + buf_set_byte(b, 17028, 0) + buf_set_byte(b, 17029, 32) + buf_set_byte(b, 17030, 116) + buf_set_byte(b, 17031, 97) + buf_set_byte(b, 17032, 114) + buf_set_byte(b, 17033, 103) + buf_set_byte(b, 17034, 101) + buf_set_byte(b, 17035, 116) + buf_set_byte(b, 17036, 95) + buf_set_byte(b, 17037, 98) + buf_set_byte(b, 17038, 121) + buf_set_byte(b, 17039, 116) + buf_set_byte(b, 17040, 101) + buf_set_byte(b, 17041, 115) + buf_set_byte(b, 17042, 61) + buf_set_byte(b, 17043, 0)) in b;
effect(mmap)
fn ip_33(b:int) -> int = let _w = (buf_set_byte(b, 17044, 32) + buf_set_byte(b, 17045, 115) + buf_set_byte(b, 17046, 121) + buf_set_byte(b, 17047, 109) + buf_set_byte(b, 17048, 98) + buf_set_byte(b, 17049, 111) + buf_set_byte(b, 17050, 108) + buf_set_byte(b, 17051, 95) + buf_set_byte(b, 17052, 98) + buf_set_byte(b, 17053, 121) + buf_set_byte(b, 17054, 116) + buf_set_byte(b, 17055, 101) + buf_set_byte(b, 17056, 115) + buf_set_byte(b, 17057, 61) + buf_set_byte(b, 17058, 0) + buf_set_byte(b, 17059, 32) + buf_set_byte(b, 17060, 100) + buf_set_byte(b, 17061, 101) + buf_set_byte(b, 17062, 112) + buf_set_byte(b, 17063, 115)) in b;
effect(mmap)
fn ip_34(b:int) -> int = let _w = (buf_set_byte(b, 17064, 95) + buf_set_byte(b, 17065, 98) + buf_set_byte(b, 17066, 121) + buf_set_byte(b, 17067, 116) + buf_set_byte(b, 17068, 101) + buf_set_byte(b, 17069, 115) + buf_set_byte(b, 17070, 61) + buf_set_byte(b, 17071, 0) + buf_set_byte(b, 17072, 32) + buf_set_byte(b, 17073, 113) + buf_set_byte(b, 17074, 117) + buf_set_byte(b, 17075, 101) + buf_set_byte(b, 17076, 114) + buf_set_byte(b, 17077, 121) + buf_set_byte(b, 17078, 95) + buf_set_byte(b, 17079, 98) + buf_set_byte(b, 17080, 121) + buf_set_byte(b, 17081, 116) + buf_set_byte(b, 17082, 101) + buf_set_byte(b, 17083, 115)) in b;
effect(mmap)
fn ip_35(b:int) -> int = let _w = (buf_set_byte(b, 17084, 61) + buf_set_byte(b, 17085, 0) + buf_set_byte(b, 17086, 32) + buf_set_byte(b, 17087, 115) + buf_set_byte(b, 17088, 97) + buf_set_byte(b, 17089, 118) + buf_set_byte(b, 17090, 101) + buf_set_byte(b, 17091, 100) + buf_set_byte(b, 17092, 95) + buf_set_byte(b, 17093, 98) + buf_set_byte(b, 17094, 121) + buf_set_byte(b, 17095, 116) + buf_set_byte(b, 17096, 101) + buf_set_byte(b, 17097, 115) + buf_set_byte(b, 17098, 61) + buf_set_byte(b, 17099, 0) + buf_set_byte(b, 17100, 32) + buf_set_byte(b, 17101, 115) + buf_set_byte(b, 17102, 97) + buf_set_byte(b, 17103, 118)) in b;
effect(mmap)
fn ip_36(b:int) -> int = let _w = (buf_set_byte(b, 17104, 105) + buf_set_byte(b, 17105, 110) + buf_set_byte(b, 17106, 103) + buf_set_byte(b, 17107, 115) + buf_set_byte(b, 17108, 95) + buf_set_byte(b, 17109, 112) + buf_set_byte(b, 17110, 99) + buf_set_byte(b, 17111, 116) + buf_set_byte(b, 17112, 61) + buf_set_byte(b, 17113, 0) + buf_set_byte(b, 17114, 32) + buf_set_byte(b, 17115, 100) + buf_set_byte(b, 17116, 101) + buf_set_byte(b, 17117, 112) + buf_set_byte(b, 17118, 115) + buf_set_byte(b, 17119, 61) + buf_set_byte(b, 17120, 0) + buf_set_byte(b, 17121, 32) + buf_set_byte(b, 17122, 102) + buf_set_byte(b, 17123, 105)) in b;
effect(mmap)
fn ip_37(b:int) -> int = let _w = (buf_set_byte(b, 17124, 108) + buf_set_byte(b, 17125, 101) + buf_set_byte(b, 17126, 95) + buf_set_byte(b, 17127, 115) + buf_set_byte(b, 17128, 104) + buf_set_byte(b, 17129, 97) + buf_set_byte(b, 17130, 50) + buf_set_byte(b, 17131, 53) + buf_set_byte(b, 17132, 54) + buf_set_byte(b, 17133, 61) + buf_set_byte(b, 17134, 0) + buf_set_byte(b, 17135, 32) + buf_set_byte(b, 17136, 115) + buf_set_byte(b, 17137, 121) + buf_set_byte(b, 17138, 109) + buf_set_byte(b, 17139, 98) + buf_set_byte(b, 17140, 111) + buf_set_byte(b, 17141, 108) + buf_set_byte(b, 17142, 95) + buf_set_byte(b, 17143, 115)) in b;
effect(mmap)
fn ip_38(b:int) -> int = let _w = (buf_set_byte(b, 17144, 104) + buf_set_byte(b, 17145, 97) + buf_set_byte(b, 17146, 50) + buf_set_byte(b, 17147, 53) + buf_set_byte(b, 17148, 54) + buf_set_byte(b, 17149, 61) + buf_set_byte(b, 17150, 0) + buf_set_byte(b, 17151, 32) + buf_set_byte(b, 17152, 107) + buf_set_byte(b, 17153, 101) + buf_set_byte(b, 17154, 114) + buf_set_byte(b, 17155, 110) + buf_set_byte(b, 17156, 101) + buf_set_byte(b, 17157, 108) + buf_set_byte(b, 17158, 95) + buf_set_byte(b, 17159, 101) + buf_set_byte(b, 17160, 108) + buf_set_byte(b, 17161, 102) + buf_set_byte(b, 17162, 95) + buf_set_byte(b, 17163, 98)) in b;
effect(mmap)
fn ip_39(b:int) -> int = let _w = (buf_set_byte(b, 17164, 121) + buf_set_byte(b, 17165, 116) + buf_set_byte(b, 17166, 101) + buf_set_byte(b, 17167, 115) + buf_set_byte(b, 17168, 61) + buf_set_byte(b, 17169, 0) + buf_set_byte(b, 17170, 123) + buf_set_byte(b, 17171, 34) + buf_set_byte(b, 17172, 111) + buf_set_byte(b, 17173, 107) + buf_set_byte(b, 17174, 34) + buf_set_byte(b, 17175, 58) + buf_set_byte(b, 17176, 116) + buf_set_byte(b, 17177, 114) + buf_set_byte(b, 17178, 117) + buf_set_byte(b, 17179, 101) + buf_set_byte(b, 17180, 44) + buf_set_byte(b, 17181, 34) + buf_set_byte(b, 17182, 102) + buf_set_byte(b, 17183, 105)) in b;
effect(mmap)
fn ip_40(b:int) -> int = let _w = (buf_set_byte(b, 17184, 108) + buf_set_byte(b, 17185, 101) + buf_set_byte(b, 17186, 34) + buf_set_byte(b, 17187, 58) + buf_set_byte(b, 17188, 34) + buf_set_byte(b, 17189, 0) + buf_set_byte(b, 17190, 34) + buf_set_byte(b, 17191, 44) + buf_set_byte(b, 17192, 34) + buf_set_byte(b, 17193, 115) + buf_set_byte(b, 17194, 121) + buf_set_byte(b, 17195, 109) + buf_set_byte(b, 17196, 98) + buf_set_byte(b, 17197, 111) + buf_set_byte(b, 17198, 108) + buf_set_byte(b, 17199, 34) + buf_set_byte(b, 17200, 58) + buf_set_byte(b, 17201, 34) + buf_set_byte(b, 17202, 0) + buf_set_byte(b, 17203, 34)) in b;
effect(mmap)
fn ip_41(b:int) -> int = let _w = (buf_set_byte(b, 17204, 44) + buf_set_byte(b, 17205, 34) + buf_set_byte(b, 17206, 115) + buf_set_byte(b, 17207, 116) + buf_set_byte(b, 17208, 97) + buf_set_byte(b, 17209, 114) + buf_set_byte(b, 17210, 116) + buf_set_byte(b, 17211, 95) + buf_set_byte(b, 17212, 108) + buf_set_byte(b, 17213, 105) + buf_set_byte(b, 17214, 110) + buf_set_byte(b, 17215, 101) + buf_set_byte(b, 17216, 34) + buf_set_byte(b, 17217, 58) + buf_set_byte(b, 17218, 0) + buf_set_byte(b, 17219, 44) + buf_set_byte(b, 17220, 34) + buf_set_byte(b, 17221, 101) + buf_set_byte(b, 17222, 110) + buf_set_byte(b, 17223, 100)) in b;
effect(mmap)
fn ip_42(b:int) -> int = let _w = (buf_set_byte(b, 17224, 95) + buf_set_byte(b, 17225, 108) + buf_set_byte(b, 17226, 105) + buf_set_byte(b, 17227, 110) + buf_set_byte(b, 17228, 101) + buf_set_byte(b, 17229, 34) + buf_set_byte(b, 17230, 58) + buf_set_byte(b, 17231, 0) + buf_set_byte(b, 17232, 44) + buf_set_byte(b, 17233, 34) + buf_set_byte(b, 17234, 102) + buf_set_byte(b, 17235, 105) + buf_set_byte(b, 17236, 108) + buf_set_byte(b, 17237, 101) + buf_set_byte(b, 17238, 95) + buf_set_byte(b, 17239, 98) + buf_set_byte(b, 17240, 121) + buf_set_byte(b, 17241, 116) + buf_set_byte(b, 17242, 101) + buf_set_byte(b, 17243, 115)) in b;
effect(mmap)
fn ip_43(b:int) -> int = let _w = (buf_set_byte(b, 17244, 34) + buf_set_byte(b, 17245, 58) + buf_set_byte(b, 17246, 0) + buf_set_byte(b, 17247, 44) + buf_set_byte(b, 17248, 34) + buf_set_byte(b, 17249, 115) + buf_set_byte(b, 17250, 121) + buf_set_byte(b, 17251, 109) + buf_set_byte(b, 17252, 98) + buf_set_byte(b, 17253, 111) + buf_set_byte(b, 17254, 108) + buf_set_byte(b, 17255, 95) + buf_set_byte(b, 17256, 98) + buf_set_byte(b, 17257, 121) + buf_set_byte(b, 17258, 116) + buf_set_byte(b, 17259, 101) + buf_set_byte(b, 17260, 115) + buf_set_byte(b, 17261, 34) + buf_set_byte(b, 17262, 58) + buf_set_byte(b, 17263, 0)) in b;
effect(mmap)
fn ip_44(b:int) -> int = let _w = (buf_set_byte(b, 17264, 44) + buf_set_byte(b, 17265, 34) + buf_set_byte(b, 17266, 100) + buf_set_byte(b, 17267, 101) + buf_set_byte(b, 17268, 112) + buf_set_byte(b, 17269, 115) + buf_set_byte(b, 17270, 95) + buf_set_byte(b, 17271, 99) + buf_set_byte(b, 17272, 111) + buf_set_byte(b, 17273, 117) + buf_set_byte(b, 17274, 110) + buf_set_byte(b, 17275, 116) + buf_set_byte(b, 17276, 34) + buf_set_byte(b, 17277, 58) + buf_set_byte(b, 17278, 0) + buf_set_byte(b, 17279, 44) + buf_set_byte(b, 17280, 34) + buf_set_byte(b, 17281, 102) + buf_set_byte(b, 17282, 105) + buf_set_byte(b, 17283, 108)) in b;
effect(mmap)
fn ip_45(b:int) -> int = let _w = (buf_set_byte(b, 17284, 101) + buf_set_byte(b, 17285, 95) + buf_set_byte(b, 17286, 115) + buf_set_byte(b, 17287, 104) + buf_set_byte(b, 17288, 97) + buf_set_byte(b, 17289, 50) + buf_set_byte(b, 17290, 53) + buf_set_byte(b, 17291, 54) + buf_set_byte(b, 17292, 34) + buf_set_byte(b, 17293, 58) + buf_set_byte(b, 17294, 34) + buf_set_byte(b, 17295, 0) + buf_set_byte(b, 17296, 34) + buf_set_byte(b, 17297, 44) + buf_set_byte(b, 17298, 34) + buf_set_byte(b, 17299, 115) + buf_set_byte(b, 17300, 121) + buf_set_byte(b, 17301, 109) + buf_set_byte(b, 17302, 98) + buf_set_byte(b, 17303, 111)) in b;
effect(mmap)
fn ip_46(b:int) -> int = let _w = (buf_set_byte(b, 17304, 108) + buf_set_byte(b, 17305, 95) + buf_set_byte(b, 17306, 115) + buf_set_byte(b, 17307, 104) + buf_set_byte(b, 17308, 97) + buf_set_byte(b, 17309, 50) + buf_set_byte(b, 17310, 53) + buf_set_byte(b, 17311, 54) + buf_set_byte(b, 17312, 34) + buf_set_byte(b, 17313, 58) + buf_set_byte(b, 17314, 34) + buf_set_byte(b, 17315, 0) + buf_set_byte(b, 17316, 34) + buf_set_byte(b, 17317, 44) + buf_set_byte(b, 17318, 34) + buf_set_byte(b, 17319, 115) + buf_set_byte(b, 17320, 105) + buf_set_byte(b, 17321, 103) + buf_set_byte(b, 17322, 110) + buf_set_byte(b, 17323, 97)) in b;
effect(mmap)
fn ip_47(b:int) -> int = let _w = (buf_set_byte(b, 17324, 116) + buf_set_byte(b, 17325, 117) + buf_set_byte(b, 17326, 114) + buf_set_byte(b, 17327, 101) + buf_set_byte(b, 17328, 34) + buf_set_byte(b, 17329, 58) + buf_set_byte(b, 17330, 34) + buf_set_byte(b, 17331, 0) + buf_set_byte(b, 17332, 34) + buf_set_byte(b, 17333, 44) + buf_set_byte(b, 17334, 34) + buf_set_byte(b, 17335, 122) + buf_set_byte(b, 17336, 101) + buf_set_byte(b, 17337, 114) + buf_set_byte(b, 17338, 111) + buf_set_byte(b, 17339, 95) + buf_set_byte(b, 17340, 108) + buf_set_byte(b, 17341, 105) + buf_set_byte(b, 17342, 98) + buf_set_byte(b, 17343, 99)) in b;
effect(mmap)
fn ip_48(b:int) -> int = let _w = (buf_set_byte(b, 17344, 34) + buf_set_byte(b, 17345, 58) + buf_set_byte(b, 17346, 116) + buf_set_byte(b, 17347, 114) + buf_set_byte(b, 17348, 117) + buf_set_byte(b, 17349, 101) + buf_set_byte(b, 17350, 44) + buf_set_byte(b, 17351, 34) + buf_set_byte(b, 17352, 107) + buf_set_byte(b, 17353, 101) + buf_set_byte(b, 17354, 114) + buf_set_byte(b, 17355, 110) + buf_set_byte(b, 17356, 101) + buf_set_byte(b, 17357, 108) + buf_set_byte(b, 17358, 95) + buf_set_byte(b, 17359, 101) + buf_set_byte(b, 17360, 108) + buf_set_byte(b, 17361, 102) + buf_set_byte(b, 17362, 95) + buf_set_byte(b, 17363, 98)) in b;
effect(mmap)
fn ip_49(b:int) -> int = let _w = (buf_set_byte(b, 17364, 121) + buf_set_byte(b, 17365, 116) + buf_set_byte(b, 17366, 101) + buf_set_byte(b, 17367, 115) + buf_set_byte(b, 17368, 34) + buf_set_byte(b, 17369, 58) + buf_set_byte(b, 17370, 0) + buf_set_byte(b, 17371, 125) + buf_set_byte(b, 17372, 10) + buf_set_byte(b, 17373, 0) + buf_set_byte(b, 17374, 47) + buf_set_byte(b, 17375, 47) + buf_set_byte(b, 17376, 32) + buf_set_byte(b, 17377, 61) + buf_set_byte(b, 17378, 61) + buf_set_byte(b, 17379, 61) + buf_set_byte(b, 17380, 32) + buf_set_byte(b, 17381, 83) + buf_set_byte(b, 17382, 89) + buf_set_byte(b, 17383, 77)) in b;
effect(mmap)
fn ip_50(b:int) -> int = let _w = (buf_set_byte(b, 17384, 66) + buf_set_byte(b, 17385, 79) + buf_set_byte(b, 17386, 76) + buf_set_byte(b, 17387, 58) + buf_set_byte(b, 17388, 32) + buf_set_byte(b, 17389, 0) + buf_set_byte(b, 17390, 32) + buf_set_byte(b, 17391, 40) + buf_set_byte(b, 17392, 0) + buf_set_byte(b, 17393, 41) + buf_set_byte(b, 17394, 32) + buf_set_byte(b, 17395, 115) + buf_set_byte(b, 17396, 104) + buf_set_byte(b, 17397, 97) + buf_set_byte(b, 17398, 50) + buf_set_byte(b, 17399, 53) + buf_set_byte(b, 17400, 54) + buf_set_byte(b, 17401, 61) + buf_set_byte(b, 17402, 0) + buf_set_byte(b, 17403, 32)) in b;
effect(mmap)
fn ip_51(b:int) -> int = let _w = (buf_set_byte(b, 17404, 61) + buf_set_byte(b, 17405, 61) + buf_set_byte(b, 17406, 61) + buf_set_byte(b, 17407, 10) + buf_set_byte(b, 17408, 0) + buf_set_byte(b, 17409, 47) + buf_set_byte(b, 17410, 47) + buf_set_byte(b, 17411, 32) + buf_set_byte(b, 17412, 83) + buf_set_byte(b, 17413, 84) + buf_set_byte(b, 17414, 65) + buf_set_byte(b, 17415, 84) + buf_set_byte(b, 17416, 83) + buf_set_byte(b, 17417, 32) + buf_set_byte(b, 17418, 102) + buf_set_byte(b, 17419, 105) + buf_set_byte(b, 17420, 108) + buf_set_byte(b, 17421, 101) + buf_set_byte(b, 17422, 95) + buf_set_byte(b, 17423, 98)) in b;
effect(mmap)
fn ip_52(b:int) -> int = let _w = (buf_set_byte(b, 17424, 121) + buf_set_byte(b, 17425, 116) + buf_set_byte(b, 17426, 101) + buf_set_byte(b, 17427, 115) + buf_set_byte(b, 17428, 61) + buf_set_byte(b, 17429, 0) + buf_set_byte(b, 17430, 47) + buf_set_byte(b, 17431, 47) + buf_set_byte(b, 17432, 32) + buf_set_byte(b, 17433, 68) + buf_set_byte(b, 17434, 69) + buf_set_byte(b, 17435, 80) + buf_set_byte(b, 17436, 83) + buf_set_byte(b, 17437, 95) + buf_set_byte(b, 17438, 83) + buf_set_byte(b, 17439, 73) + buf_set_byte(b, 17440, 71) + buf_set_byte(b, 17441, 78) + buf_set_byte(b, 17442, 65) + buf_set_byte(b, 17443, 84)) in b;
effect(mmap)
fn ip_53(b:int) -> int = let _w = (buf_set_byte(b, 17444, 85) + buf_set_byte(b, 17445, 82) + buf_set_byte(b, 17446, 69) + buf_set_byte(b, 17447, 83) + buf_set_byte(b, 17448, 10) + buf_set_byte(b, 17449, 0) + buf_set_byte(b, 17450, 47) + buf_set_byte(b, 17451, 47) + buf_set_byte(b, 17452, 32) + buf_set_byte(b, 17453, 84) + buf_set_byte(b, 17454, 65) + buf_set_byte(b, 17455, 82) + buf_set_byte(b, 17456, 71) + buf_set_byte(b, 17457, 69) + buf_set_byte(b, 17458, 84) + buf_set_byte(b, 17459, 95) + buf_set_byte(b, 17460, 83) + buf_set_byte(b, 17461, 84) + buf_set_byte(b, 17462, 65) + buf_set_byte(b, 17463, 82)) in b;
effect(mmap)
fn ip_54(b:int) -> int = let _w = (buf_set_byte(b, 17464, 84) + buf_set_byte(b, 17465, 10) + buf_set_byte(b, 17466, 0) + buf_set_byte(b, 17467, 47) + buf_set_byte(b, 17468, 47) + buf_set_byte(b, 17469, 32) + buf_set_byte(b, 17470, 84) + buf_set_byte(b, 17471, 65) + buf_set_byte(b, 17472, 82) + buf_set_byte(b, 17473, 71) + buf_set_byte(b, 17474, 69) + buf_set_byte(b, 17475, 84) + buf_set_byte(b, 17476, 95) + buf_set_byte(b, 17477, 69) + buf_set_byte(b, 17478, 78) + buf_set_byte(b, 17479, 68) + buf_set_byte(b, 17480, 10) + buf_set_byte(b, 17481, 0) + buf_set_byte(b, 17482, 123) + buf_set_byte(b, 17483, 34)) in b;
effect(mmap)
fn ip_55(b:int) -> int = let _w = (buf_set_byte(b, 17484, 115) + buf_set_byte(b, 17485, 121) + buf_set_byte(b, 17486, 109) + buf_set_byte(b, 17487, 98) + buf_set_byte(b, 17488, 111) + buf_set_byte(b, 17489, 108) + buf_set_byte(b, 17490, 34) + buf_set_byte(b, 17491, 58) + buf_set_byte(b, 17492, 34) + buf_set_byte(b, 17493, 0) + buf_set_byte(b, 17494, 34) + buf_set_byte(b, 17495, 44) + buf_set_byte(b, 17496, 34) + buf_set_byte(b, 17497, 100) + buf_set_byte(b, 17498, 105) + buf_set_byte(b, 17499, 114) + buf_set_byte(b, 17500, 101) + buf_set_byte(b, 17501, 99) + buf_set_byte(b, 17502, 116) + buf_set_byte(b, 17503, 105)) in b;
effect(mmap)
fn ip_56(b:int) -> int = let _w = (buf_set_byte(b, 17504, 111) + buf_set_byte(b, 17505, 110) + buf_set_byte(b, 17506, 34) + buf_set_byte(b, 17507, 58) + buf_set_byte(b, 17508, 34) + buf_set_byte(b, 17509, 102) + buf_set_byte(b, 17510, 111) + buf_set_byte(b, 17511, 114) + buf_set_byte(b, 17512, 119) + buf_set_byte(b, 17513, 97) + buf_set_byte(b, 17514, 114) + buf_set_byte(b, 17515, 100) + buf_set_byte(b, 17516, 34) + buf_set_byte(b, 17517, 44) + buf_set_byte(b, 17518, 34) + buf_set_byte(b, 17519, 100) + buf_set_byte(b, 17520, 101) + buf_set_byte(b, 17521, 112) + buf_set_byte(b, 17522, 115) + buf_set_byte(b, 17523, 34)) in b;
effect(mmap)
fn ip_57(b:int) -> int = let _w = (buf_set_byte(b, 17524, 58) + buf_set_byte(b, 17525, 91) + buf_set_byte(b, 17526, 0) + buf_set_byte(b, 17527, 34) + buf_set_byte(b, 17528, 44) + buf_set_byte(b, 17529, 34) + buf_set_byte(b, 17530, 100) + buf_set_byte(b, 17531, 105) + buf_set_byte(b, 17532, 114) + buf_set_byte(b, 17533, 101) + buf_set_byte(b, 17534, 99) + buf_set_byte(b, 17535, 116) + buf_set_byte(b, 17536, 105) + buf_set_byte(b, 17537, 111) + buf_set_byte(b, 17538, 110) + buf_set_byte(b, 17539, 34) + buf_set_byte(b, 17540, 58) + buf_set_byte(b, 17541, 34) + buf_set_byte(b, 17542, 114) + buf_set_byte(b, 17543, 101)) in b;
effect(mmap)
fn ip_58(b:int) -> int = let _w = (buf_set_byte(b, 17544, 118) + buf_set_byte(b, 17545, 101) + buf_set_byte(b, 17546, 114) + buf_set_byte(b, 17547, 115) + buf_set_byte(b, 17548, 101) + buf_set_byte(b, 17549, 34) + buf_set_byte(b, 17550, 44) + buf_set_byte(b, 17551, 34) + buf_set_byte(b, 17552, 99) + buf_set_byte(b, 17553, 97) + buf_set_byte(b, 17554, 108) + buf_set_byte(b, 17555, 108) + buf_set_byte(b, 17556, 101) + buf_set_byte(b, 17557, 114) + buf_set_byte(b, 17558, 115) + buf_set_byte(b, 17559, 34) + buf_set_byte(b, 17560, 58) + buf_set_byte(b, 17561, 91) + buf_set_byte(b, 17562, 0) + buf_set_byte(b, 17563, 93)) in b;
effect(mmap)
fn ip_59(b:int) -> int = let _w = (buf_set_byte(b, 17564, 44) + buf_set_byte(b, 17565, 34) + buf_set_byte(b, 17566, 122) + buf_set_byte(b, 17567, 101) + buf_set_byte(b, 17568, 114) + buf_set_byte(b, 17569, 111) + buf_set_byte(b, 17570, 95) + buf_set_byte(b, 17571, 108) + buf_set_byte(b, 17572, 105) + buf_set_byte(b, 17573, 98) + buf_set_byte(b, 17574, 99) + buf_set_byte(b, 17575, 34) + buf_set_byte(b, 17576, 58) + buf_set_byte(b, 17577, 116) + buf_set_byte(b, 17578, 114) + buf_set_byte(b, 17579, 117) + buf_set_byte(b, 17580, 101) + buf_set_byte(b, 17581, 125) + buf_set_byte(b, 17582, 10) + buf_set_byte(b, 17583, 0)) in b;
effect(mmap)
fn ip_60(b:int) -> int = let _w = (buf_set_byte(b, 17584, 99) + buf_set_byte(b, 17585, 97) + buf_set_byte(b, 17586, 108) + buf_set_byte(b, 17587, 108) + buf_set_byte(b, 17588, 101) + buf_set_byte(b, 17589, 114) + buf_set_byte(b, 17590, 95) + buf_set_byte(b, 17591, 102) + buf_set_byte(b, 17592, 105) + buf_set_byte(b, 17593, 108) + buf_set_byte(b, 17594, 101) + buf_set_byte(b, 17595, 9) + buf_set_byte(b, 17596, 99) + buf_set_byte(b, 17597, 97) + buf_set_byte(b, 17598, 108) + buf_set_byte(b, 17599, 108) + buf_set_byte(b, 17600, 101) + buf_set_byte(b, 17601, 114) + buf_set_byte(b, 17602, 9) + buf_set_byte(b, 17603, 99)) in b;
effect(mmap)
fn ip_61(b:int) -> int = let _w = (buf_set_byte(b, 17604, 97) + buf_set_byte(b, 17605, 108) + buf_set_byte(b, 17606, 108) + buf_set_byte(b, 17607, 101) + buf_set_byte(b, 17608, 101) + buf_set_byte(b, 17609, 95) + buf_set_byte(b, 17610, 102) + buf_set_byte(b, 17611, 105) + buf_set_byte(b, 17612, 108) + buf_set_byte(b, 17613, 101) + buf_set_byte(b, 17614, 9) + buf_set_byte(b, 17615, 99) + buf_set_byte(b, 17616, 97) + buf_set_byte(b, 17617, 108) + buf_set_byte(b, 17618, 108) + buf_set_byte(b, 17619, 101) + buf_set_byte(b, 17620, 101) + buf_set_byte(b, 17621, 10) + buf_set_byte(b, 17622, 0) + buf_set_byte(b, 17623, 123)) in b;
effect(mmap)
fn ip_62(b:int) -> int = let _w = (buf_set_byte(b, 17624, 34) + buf_set_byte(b, 17625, 102) + buf_set_byte(b, 17626, 105) + buf_set_byte(b, 17627, 108) + buf_set_byte(b, 17628, 101) + buf_set_byte(b, 17629, 115) + buf_set_byte(b, 17630, 34) + buf_set_byte(b, 17631, 58) + buf_set_byte(b, 17632, 0) + buf_set_byte(b, 17633, 44) + buf_set_byte(b, 17634, 34) + buf_set_byte(b, 17635, 115) + buf_set_byte(b, 17636, 121) + buf_set_byte(b, 17637, 109) + buf_set_byte(b, 17638, 98) + buf_set_byte(b, 17639, 111) + buf_set_byte(b, 17640, 108) + buf_set_byte(b, 17641, 115) + buf_set_byte(b, 17642, 34) + buf_set_byte(b, 17643, 58)) in b;
effect(mmap)
fn ip_63(b:int) -> int = let _w = (buf_set_byte(b, 17644, 0) + buf_set_byte(b, 17645, 44) + buf_set_byte(b, 17646, 34) + buf_set_byte(b, 17647, 101) + buf_set_byte(b, 17648, 100) + buf_set_byte(b, 17649, 103) + buf_set_byte(b, 17650, 101) + buf_set_byte(b, 17651, 115) + buf_set_byte(b, 17652, 34) + buf_set_byte(b, 17653, 58) + buf_set_byte(b, 17654, 91) + buf_set_byte(b, 17655, 0) + buf_set_byte(b, 17656, 123) + buf_set_byte(b, 17657, 34) + buf_set_byte(b, 17658, 102) + buf_set_byte(b, 17659, 114) + buf_set_byte(b, 17660, 111) + buf_set_byte(b, 17661, 109) + buf_set_byte(b, 17662, 34) + buf_set_byte(b, 17663, 58)) in b;
effect(mmap)
fn ip_64(b:int) -> int = let _w = (buf_set_byte(b, 17664, 34) + buf_set_byte(b, 17665, 0) + buf_set_byte(b, 17666, 34) + buf_set_byte(b, 17667, 44) + buf_set_byte(b, 17668, 34) + buf_set_byte(b, 17669, 102) + buf_set_byte(b, 17670, 114) + buf_set_byte(b, 17671, 111) + buf_set_byte(b, 17672, 109) + buf_set_byte(b, 17673, 95) + buf_set_byte(b, 17674, 102) + buf_set_byte(b, 17675, 105) + buf_set_byte(b, 17676, 108) + buf_set_byte(b, 17677, 101) + buf_set_byte(b, 17678, 34) + buf_set_byte(b, 17679, 58) + buf_set_byte(b, 17680, 34) + buf_set_byte(b, 17681, 0) + buf_set_byte(b, 17682, 34) + buf_set_byte(b, 17683, 44)) in b;
effect(mmap)
fn ip_65(b:int) -> int = let _w = (buf_set_byte(b, 17684, 34) + buf_set_byte(b, 17685, 116) + buf_set_byte(b, 17686, 111) + buf_set_byte(b, 17687, 34) + buf_set_byte(b, 17688, 58) + buf_set_byte(b, 17689, 34) + buf_set_byte(b, 17690, 0) + buf_set_byte(b, 17691, 34) + buf_set_byte(b, 17692, 44) + buf_set_byte(b, 17693, 34) + buf_set_byte(b, 17694, 116) + buf_set_byte(b, 17695, 111) + buf_set_byte(b, 17696, 95) + buf_set_byte(b, 17697, 102) + buf_set_byte(b, 17698, 105) + buf_set_byte(b, 17699, 108) + buf_set_byte(b, 17700, 101) + buf_set_byte(b, 17701, 34) + buf_set_byte(b, 17702, 58) + buf_set_byte(b, 17703, 34)) in b;
effect(mmap)
fn ip_66(b:int) -> int = let _w = (buf_set_byte(b, 17704, 0) + buf_set_byte(b, 17705, 34) + buf_set_byte(b, 17706, 125) + buf_set_byte(b, 17707, 0) + buf_set_byte(b, 17708, 123) + buf_set_byte(b, 17709, 34) + buf_set_byte(b, 17710, 114) + buf_set_byte(b, 17711, 111) + buf_set_byte(b, 17712, 111) + buf_set_byte(b, 17713, 116) + buf_set_byte(b, 17714, 34) + buf_set_byte(b, 17715, 58) + buf_set_byte(b, 17716, 34) + buf_set_byte(b, 17717, 0) + buf_set_byte(b, 17718, 34) + buf_set_byte(b, 17719, 44) + buf_set_byte(b, 17720, 34) + buf_set_byte(b, 17721, 105) + buf_set_byte(b, 17722, 110) + buf_set_byte(b, 17723, 118)) in b;
effect(mmap)
fn ip_67(b:int) -> int = let _w = (buf_set_byte(b, 17724, 97) + buf_set_byte(b, 17725, 108) + buf_set_byte(b, 17726, 105) + buf_set_byte(b, 17727, 100) + buf_set_byte(b, 17728, 97) + buf_set_byte(b, 17729, 116) + buf_set_byte(b, 17730, 101) + buf_set_byte(b, 17731, 100) + buf_set_byte(b, 17732, 95) + buf_set_byte(b, 17733, 99) + buf_set_byte(b, 17734, 111) + buf_set_byte(b, 17735, 117) + buf_set_byte(b, 17736, 110) + buf_set_byte(b, 17737, 116) + buf_set_byte(b, 17738, 34) + buf_set_byte(b, 17739, 58) + buf_set_byte(b, 17740, 0) + buf_set_byte(b, 17741, 44) + buf_set_byte(b, 17742, 34) + buf_set_byte(b, 17743, 115)) in b;
effect(mmap)
fn ip_68(b:int) -> int = let _w = (buf_set_byte(b, 17744, 121) + buf_set_byte(b, 17745, 109) + buf_set_byte(b, 17746, 98) + buf_set_byte(b, 17747, 111) + buf_set_byte(b, 17748, 108) + buf_set_byte(b, 17749, 115) + buf_set_byte(b, 17750, 34) + buf_set_byte(b, 17751, 58) + buf_set_byte(b, 17752, 91) + buf_set_byte(b, 17753, 0) + buf_set_byte(b, 17754, 123) + buf_set_byte(b, 17755, 34) + buf_set_byte(b, 17756, 102) + buf_set_byte(b, 17757, 105) + buf_set_byte(b, 17758, 108) + buf_set_byte(b, 17759, 101) + buf_set_byte(b, 17760, 34) + buf_set_byte(b, 17761, 58) + buf_set_byte(b, 17762, 34) + buf_set_byte(b, 17763, 0)) in b;
effect(mmap)
fn ip_69(b:int) -> int = let _w = (buf_set_byte(b, 17764, 71) + buf_set_byte(b, 17765, 83) + buf_set_byte(b, 17766, 95) + buf_set_byte(b, 17767, 80) + buf_set_byte(b, 17768, 65) + buf_set_byte(b, 17769, 84) + buf_set_byte(b, 17770, 67) + buf_set_byte(b, 17771, 72) + buf_set_byte(b, 17772, 61) + buf_set_byte(b, 17773, 82) + buf_set_byte(b, 17774, 69) + buf_set_byte(b, 17775, 74) + buf_set_byte(b, 17776, 69) + buf_set_byte(b, 17777, 67) + buf_set_byte(b, 17778, 84) + buf_set_byte(b, 17779, 32) + buf_set_byte(b, 17780, 114) + buf_set_byte(b, 17781, 101) + buf_set_byte(b, 17782, 97) + buf_set_byte(b, 17783, 115)) in b;
effect(mmap)
fn ip_70(b:int) -> int = let _w = (buf_set_byte(b, 17784, 111) + buf_set_byte(b, 17785, 110) + buf_set_byte(b, 17786, 61) + buf_set_byte(b, 17787, 102) + buf_set_byte(b, 17788, 105) + buf_set_byte(b, 17789, 108) + buf_set_byte(b, 17790, 101) + buf_set_byte(b, 17791, 95) + buf_set_byte(b, 17792, 115) + buf_set_byte(b, 17793, 104) + buf_set_byte(b, 17794, 97) + buf_set_byte(b, 17795, 50) + buf_set_byte(b, 17796, 53) + buf_set_byte(b, 17797, 54) + buf_set_byte(b, 17798, 95) + buf_set_byte(b, 17799, 109) + buf_set_byte(b, 17800, 105) + buf_set_byte(b, 17801, 115) + buf_set_byte(b, 17802, 109) + buf_set_byte(b, 17803, 97)) in b;
effect(mmap)
fn ip_71(b:int) -> int = let _w = (buf_set_byte(b, 17804, 116) + buf_set_byte(b, 17805, 99) + buf_set_byte(b, 17806, 104) + buf_set_byte(b, 17807, 32) + buf_set_byte(b, 17808, 101) + buf_set_byte(b, 17809, 120) + buf_set_byte(b, 17810, 112) + buf_set_byte(b, 17811, 101) + buf_set_byte(b, 17812, 99) + buf_set_byte(b, 17813, 116) + buf_set_byte(b, 17814, 101) + buf_set_byte(b, 17815, 100) + buf_set_byte(b, 17816, 61) + buf_set_byte(b, 17817, 0) + buf_set_byte(b, 17818, 71) + buf_set_byte(b, 17819, 83) + buf_set_byte(b, 17820, 95) + buf_set_byte(b, 17821, 80) + buf_set_byte(b, 17822, 65) + buf_set_byte(b, 17823, 84)) in b;
effect(mmap)
fn ip_72(b:int) -> int = let _w = (buf_set_byte(b, 17824, 67) + buf_set_byte(b, 17825, 72) + buf_set_byte(b, 17826, 61) + buf_set_byte(b, 17827, 82) + buf_set_byte(b, 17828, 69) + buf_set_byte(b, 17829, 74) + buf_set_byte(b, 17830, 69) + buf_set_byte(b, 17831, 67) + buf_set_byte(b, 17832, 84) + buf_set_byte(b, 17833, 32) + buf_set_byte(b, 17834, 114) + buf_set_byte(b, 17835, 101) + buf_set_byte(b, 17836, 97) + buf_set_byte(b, 17837, 115) + buf_set_byte(b, 17838, 111) + buf_set_byte(b, 17839, 110) + buf_set_byte(b, 17840, 61) + buf_set_byte(b, 17841, 115) + buf_set_byte(b, 17842, 121) + buf_set_byte(b, 17843, 109)) in b;
effect(mmap)
fn ip_73(b:int) -> int = let _w = (buf_set_byte(b, 17844, 98) + buf_set_byte(b, 17845, 111) + buf_set_byte(b, 17846, 108) + buf_set_byte(b, 17847, 95) + buf_set_byte(b, 17848, 115) + buf_set_byte(b, 17849, 104) + buf_set_byte(b, 17850, 97) + buf_set_byte(b, 17851, 50) + buf_set_byte(b, 17852, 53) + buf_set_byte(b, 17853, 54) + buf_set_byte(b, 17854, 95) + buf_set_byte(b, 17855, 109) + buf_set_byte(b, 17856, 105) + buf_set_byte(b, 17857, 115) + buf_set_byte(b, 17858, 109) + buf_set_byte(b, 17859, 97) + buf_set_byte(b, 17860, 116) + buf_set_byte(b, 17861, 99) + buf_set_byte(b, 17862, 104) + buf_set_byte(b, 17863, 32)) in b;
effect(mmap)
fn ip_74(b:int) -> int = let _w = (buf_set_byte(b, 17864, 115) + buf_set_byte(b, 17865, 121) + buf_set_byte(b, 17866, 109) + buf_set_byte(b, 17867, 98) + buf_set_byte(b, 17868, 111) + buf_set_byte(b, 17869, 108) + buf_set_byte(b, 17870, 61) + buf_set_byte(b, 17871, 0) + buf_set_byte(b, 17872, 32) + buf_set_byte(b, 17873, 101) + buf_set_byte(b, 17874, 120) + buf_set_byte(b, 17875, 112) + buf_set_byte(b, 17876, 101) + buf_set_byte(b, 17877, 99) + buf_set_byte(b, 17878, 116) + buf_set_byte(b, 17879, 101) + buf_set_byte(b, 17880, 100) + buf_set_byte(b, 17881, 61) + buf_set_byte(b, 17882, 0) + buf_set_byte(b, 17883, 32)) in b;
effect(mmap)
fn ip_75(b:int) -> int = let _w = (buf_set_byte(b, 17884, 97) + buf_set_byte(b, 17885, 99) + buf_set_byte(b, 17886, 116) + buf_set_byte(b, 17887, 117) + buf_set_byte(b, 17888, 97) + buf_set_byte(b, 17889, 108) + buf_set_byte(b, 17890, 61) + buf_set_byte(b, 17891, 0) + buf_set_byte(b, 17892, 32) + buf_set_byte(b, 17893, 102) + buf_set_byte(b, 17894, 105) + buf_set_byte(b, 17895, 108) + buf_set_byte(b, 17896, 101) + buf_set_byte(b, 17897, 61) + buf_set_byte(b, 17898, 0) + buf_set_byte(b, 17899, 71) + buf_set_byte(b, 17900, 83) + buf_set_byte(b, 17901, 95) + buf_set_byte(b, 17902, 80) + buf_set_byte(b, 17903, 65)) in b;
effect(mmap)
fn ip_76(b:int) -> int = let _w = (buf_set_byte(b, 17904, 84) + buf_set_byte(b, 17905, 67) + buf_set_byte(b, 17906, 72) + buf_set_byte(b, 17907, 61) + buf_set_byte(b, 17908, 70) + buf_set_byte(b, 17909, 65) + buf_set_byte(b, 17910, 73) + buf_set_byte(b, 17911, 76) + buf_set_byte(b, 17912, 32) + buf_set_byte(b, 17913, 40) + buf_set_byte(b, 17914, 114) + buf_set_byte(b, 17915, 101) + buf_set_byte(b, 17916, 112) + buf_set_byte(b, 17917, 108) + buf_set_byte(b, 17918, 97) + buf_set_byte(b, 17919, 99) + buf_set_byte(b, 17920, 101) + buf_set_byte(b, 17921, 109) + buf_set_byte(b, 17922, 101) + buf_set_byte(b, 17923, 110)) in b;
effect(mmap)
fn ip_77(b:int) -> int = let _w = (buf_set_byte(b, 17924, 116) + buf_set_byte(b, 17925, 32) + buf_set_byte(b, 17926, 110) + buf_set_byte(b, 17927, 111) + buf_set_byte(b, 17928, 116) + buf_set_byte(b, 17929, 32) + buf_set_byte(b, 17930, 102) + buf_set_byte(b, 17931, 111) + buf_set_byte(b, 17932, 117) + buf_set_byte(b, 17933, 110) + buf_set_byte(b, 17934, 100) + buf_set_byte(b, 17935, 41) + buf_set_byte(b, 17936, 10) + buf_set_byte(b, 17937, 0) + buf_set_byte(b, 17938, 71) + buf_set_byte(b, 17939, 83) + buf_set_byte(b, 17940, 95) + buf_set_byte(b, 17941, 80) + buf_set_byte(b, 17942, 65) + buf_set_byte(b, 17943, 84)) in b;
effect(mmap)
fn ip_78(b:int) -> int = let _w = (buf_set_byte(b, 17944, 67) + buf_set_byte(b, 17945, 72) + buf_set_byte(b, 17946, 61) + buf_set_byte(b, 17947, 70) + buf_set_byte(b, 17948, 65) + buf_set_byte(b, 17949, 73) + buf_set_byte(b, 17950, 76) + buf_set_byte(b, 17951, 32) + buf_set_byte(b, 17952, 40) + buf_set_byte(b, 17953, 105) + buf_set_byte(b, 17954, 110) + buf_set_byte(b, 17955, 118) + buf_set_byte(b, 17956, 97) + buf_set_byte(b, 17957, 108) + buf_set_byte(b, 17958, 105) + buf_set_byte(b, 17959, 100) + buf_set_byte(b, 17960, 32) + buf_set_byte(b, 17961, 114) + buf_set_byte(b, 17962, 101) + buf_set_byte(b, 17963, 112)) in b;
effect(mmap)
fn ip_79(b:int) -> int = let _w = (buf_set_byte(b, 17964, 108) + buf_set_byte(b, 17965, 97) + buf_set_byte(b, 17966, 99) + buf_set_byte(b, 17967, 101) + buf_set_byte(b, 17968, 109) + buf_set_byte(b, 17969, 101) + buf_set_byte(b, 17970, 110) + buf_set_byte(b, 17971, 116) + buf_set_byte(b, 17972, 41) + buf_set_byte(b, 17973, 10) + buf_set_byte(b, 17974, 0) + buf_set_byte(b, 17975, 71) + buf_set_byte(b, 17976, 83) + buf_set_byte(b, 17977, 95) + buf_set_byte(b, 17978, 80) + buf_set_byte(b, 17979, 65) + buf_set_byte(b, 17980, 84) + buf_set_byte(b, 17981, 67) + buf_set_byte(b, 17982, 72) + buf_set_byte(b, 17983, 61)) in b;
effect(mmap)
fn ip_80(b:int) -> int = let _w = (buf_set_byte(b, 17984, 68) + buf_set_byte(b, 17985, 82) + buf_set_byte(b, 17986, 89) + buf_set_byte(b, 17987, 95) + buf_set_byte(b, 17988, 82) + buf_set_byte(b, 17989, 85) + buf_set_byte(b, 17990, 78) + buf_set_byte(b, 17991, 32) + buf_set_byte(b, 17992, 102) + buf_set_byte(b, 17993, 105) + buf_set_byte(b, 17994, 108) + buf_set_byte(b, 17995, 101) + buf_set_byte(b, 17996, 61) + buf_set_byte(b, 17997, 0) + buf_set_byte(b, 17998, 71) + buf_set_byte(b, 17999, 83) + buf_set_byte(b, 18000, 95) + buf_set_byte(b, 18001, 80) + buf_set_byte(b, 18002, 65) + buf_set_byte(b, 18003, 84)) in b;
effect(mmap)
fn ip_81(b:int) -> int = let _w = (buf_set_byte(b, 18004, 67) + buf_set_byte(b, 18005, 72) + buf_set_byte(b, 18006, 61) + buf_set_byte(b, 18007, 70) + buf_set_byte(b, 18008, 65) + buf_set_byte(b, 18009, 73) + buf_set_byte(b, 18010, 76) + buf_set_byte(b, 18011, 32) + buf_set_byte(b, 18012, 40) + buf_set_byte(b, 18013, 98) + buf_set_byte(b, 18014, 97) + buf_set_byte(b, 18015, 99) + buf_set_byte(b, 18016, 107) + buf_set_byte(b, 18017, 117) + buf_set_byte(b, 18018, 112) + buf_set_byte(b, 18019, 32) + buf_set_byte(b, 18020, 119) + buf_set_byte(b, 18021, 114) + buf_set_byte(b, 18022, 105) + buf_set_byte(b, 18023, 116)) in b;
effect(mmap)
fn ip_82(b:int) -> int = let _w = (buf_set_byte(b, 18024, 101) + buf_set_byte(b, 18025, 47) + buf_set_byte(b, 18026, 102) + buf_set_byte(b, 18027, 115) + buf_set_byte(b, 18028, 121) + buf_set_byte(b, 18029, 110) + buf_set_byte(b, 18030, 99) + buf_set_byte(b, 18031, 47) + buf_set_byte(b, 18032, 99) + buf_set_byte(b, 18033, 108) + buf_set_byte(b, 18034, 111) + buf_set_byte(b, 18035, 115) + buf_set_byte(b, 18036, 101) + buf_set_byte(b, 18037, 32) + buf_set_byte(b, 18038, 101) + buf_set_byte(b, 18039, 114) + buf_set_byte(b, 18040, 114) + buf_set_byte(b, 18041, 111) + buf_set_byte(b, 18042, 114) + buf_set_byte(b, 18043, 41)) in b;
effect(mmap)
fn ip_83(b:int) -> int = let _w = (buf_set_byte(b, 18044, 10) + buf_set_byte(b, 18045, 0) + buf_set_byte(b, 18046, 71) + buf_set_byte(b, 18047, 83) + buf_set_byte(b, 18048, 95) + buf_set_byte(b, 18049, 80) + buf_set_byte(b, 18050, 65) + buf_set_byte(b, 18051, 84) + buf_set_byte(b, 18052, 67) + buf_set_byte(b, 18053, 72) + buf_set_byte(b, 18054, 61) + buf_set_byte(b, 18055, 70) + buf_set_byte(b, 18056, 65) + buf_set_byte(b, 18057, 73) + buf_set_byte(b, 18058, 76) + buf_set_byte(b, 18059, 32) + buf_set_byte(b, 18060, 40) + buf_set_byte(b, 18061, 99) + buf_set_byte(b, 18062, 97) + buf_set_byte(b, 18063, 110)) in b;
effect(mmap)
fn ip_84(b:int) -> int = let _w = (buf_set_byte(b, 18064, 110) + buf_set_byte(b, 18065, 111) + buf_set_byte(b, 18066, 116) + buf_set_byte(b, 18067, 32) + buf_set_byte(b, 18068, 99) + buf_set_byte(b, 18069, 114) + buf_set_byte(b, 18070, 101) + buf_set_byte(b, 18071, 97) + buf_set_byte(b, 18072, 116) + buf_set_byte(b, 18073, 101) + buf_set_byte(b, 18074, 32) + buf_set_byte(b, 18075, 115) + buf_set_byte(b, 18076, 116) + buf_set_byte(b, 18077, 97) + buf_set_byte(b, 18078, 103) + buf_set_byte(b, 18079, 101) + buf_set_byte(b, 18080, 32) + buf_set_byte(b, 18081, 102) + buf_set_byte(b, 18082, 105) + buf_set_byte(b, 18083, 108)) in b;
effect(mmap)
fn ip_85(b:int) -> int = let _w = (buf_set_byte(b, 18084, 101) + buf_set_byte(b, 18085, 41) + buf_set_byte(b, 18086, 10) + buf_set_byte(b, 18087, 0) + buf_set_byte(b, 18088, 71) + buf_set_byte(b, 18089, 83) + buf_set_byte(b, 18090, 95) + buf_set_byte(b, 18091, 80) + buf_set_byte(b, 18092, 65) + buf_set_byte(b, 18093, 84) + buf_set_byte(b, 18094, 67) + buf_set_byte(b, 18095, 72) + buf_set_byte(b, 18096, 61) + buf_set_byte(b, 18097, 70) + buf_set_byte(b, 18098, 65) + buf_set_byte(b, 18099, 73) + buf_set_byte(b, 18100, 76) + buf_set_byte(b, 18101, 32) + buf_set_byte(b, 18102, 40) + buf_set_byte(b, 18103, 115)) in b;
effect(mmap)
fn ip_86(b:int) -> int = let _w = (buf_set_byte(b, 18104, 116) + buf_set_byte(b, 18105, 97) + buf_set_byte(b, 18106, 103) + buf_set_byte(b, 18107, 101) + buf_set_byte(b, 18108, 32) + buf_set_byte(b, 18109, 119) + buf_set_byte(b, 18110, 114) + buf_set_byte(b, 18111, 105) + buf_set_byte(b, 18112, 116) + buf_set_byte(b, 18113, 101) + buf_set_byte(b, 18114, 32) + buf_set_byte(b, 18115, 101) + buf_set_byte(b, 18116, 114) + buf_set_byte(b, 18117, 114) + buf_set_byte(b, 18118, 111) + buf_set_byte(b, 18119, 114) + buf_set_byte(b, 18120, 41) + buf_set_byte(b, 18121, 10) + buf_set_byte(b, 18122, 0) + buf_set_byte(b, 18123, 71)) in b;
effect(mmap)
fn ip_87(b:int) -> int = let _w = (buf_set_byte(b, 18124, 83) + buf_set_byte(b, 18125, 95) + buf_set_byte(b, 18126, 80) + buf_set_byte(b, 18127, 65) + buf_set_byte(b, 18128, 84) + buf_set_byte(b, 18129, 67) + buf_set_byte(b, 18130, 72) + buf_set_byte(b, 18131, 61) + buf_set_byte(b, 18132, 70) + buf_set_byte(b, 18133, 65) + buf_set_byte(b, 18134, 73) + buf_set_byte(b, 18135, 76) + buf_set_byte(b, 18136, 32) + buf_set_byte(b, 18137, 40) + buf_set_byte(b, 18138, 115) + buf_set_byte(b, 18139, 116) + buf_set_byte(b, 18140, 97) + buf_set_byte(b, 18141, 103) + buf_set_byte(b, 18142, 101) + buf_set_byte(b, 18143, 32)) in b;
effect(mmap)
fn ip_88(b:int) -> int = let _w = (buf_set_byte(b, 18144, 102) + buf_set_byte(b, 18145, 115) + buf_set_byte(b, 18146, 121) + buf_set_byte(b, 18147, 110) + buf_set_byte(b, 18148, 99) + buf_set_byte(b, 18149, 32) + buf_set_byte(b, 18150, 101) + buf_set_byte(b, 18151, 114) + buf_set_byte(b, 18152, 114) + buf_set_byte(b, 18153, 111) + buf_set_byte(b, 18154, 114) + buf_set_byte(b, 18155, 41) + buf_set_byte(b, 18156, 10) + buf_set_byte(b, 18157, 0) + buf_set_byte(b, 18158, 71) + buf_set_byte(b, 18159, 83) + buf_set_byte(b, 18160, 95) + buf_set_byte(b, 18161, 80) + buf_set_byte(b, 18162, 65) + buf_set_byte(b, 18163, 84)) in b;
effect(mmap)
fn ip_89(b:int) -> int = let _w = (buf_set_byte(b, 18164, 67) + buf_set_byte(b, 18165, 72) + buf_set_byte(b, 18166, 61) + buf_set_byte(b, 18167, 70) + buf_set_byte(b, 18168, 65) + buf_set_byte(b, 18169, 73) + buf_set_byte(b, 18170, 76) + buf_set_byte(b, 18171, 32) + buf_set_byte(b, 18172, 40) + buf_set_byte(b, 18173, 115) + buf_set_byte(b, 18174, 116) + buf_set_byte(b, 18175, 97) + buf_set_byte(b, 18176, 103) + buf_set_byte(b, 18177, 101) + buf_set_byte(b, 18178, 32) + buf_set_byte(b, 18179, 99) + buf_set_byte(b, 18180, 108) + buf_set_byte(b, 18181, 111) + buf_set_byte(b, 18182, 115) + buf_set_byte(b, 18183, 101)) in b;
effect(mmap)
fn ip_90(b:int) -> int = let _w = (buf_set_byte(b, 18184, 32) + buf_set_byte(b, 18185, 101) + buf_set_byte(b, 18186, 114) + buf_set_byte(b, 18187, 114) + buf_set_byte(b, 18188, 111) + buf_set_byte(b, 18189, 114) + buf_set_byte(b, 18190, 41) + buf_set_byte(b, 18191, 10) + buf_set_byte(b, 18192, 0) + buf_set_byte(b, 18193, 71) + buf_set_byte(b, 18194, 83) + buf_set_byte(b, 18195, 95) + buf_set_byte(b, 18196, 80) + buf_set_byte(b, 18197, 65) + buf_set_byte(b, 18198, 84) + buf_set_byte(b, 18199, 67) + buf_set_byte(b, 18200, 72) + buf_set_byte(b, 18201, 61) + buf_set_byte(b, 18202, 70) + buf_set_byte(b, 18203, 65)) in b;
effect(mmap)
fn ip_91(b:int) -> int = let _w = (buf_set_byte(b, 18204, 73) + buf_set_byte(b, 18205, 76) + buf_set_byte(b, 18206, 32) + buf_set_byte(b, 18207, 40) + buf_set_byte(b, 18208, 114) + buf_set_byte(b, 18209, 101) + buf_set_byte(b, 18210, 110) + buf_set_byte(b, 18211, 97) + buf_set_byte(b, 18212, 109) + buf_set_byte(b, 18213, 101) + buf_set_byte(b, 18214, 32) + buf_set_byte(b, 18215, 101) + buf_set_byte(b, 18216, 114) + buf_set_byte(b, 18217, 114) + buf_set_byte(b, 18218, 111) + buf_set_byte(b, 18219, 114) + buf_set_byte(b, 18220, 41) + buf_set_byte(b, 18221, 10) + buf_set_byte(b, 18222, 0) + buf_set_byte(b, 18223, 71)) in b;
effect(mmap)
fn ip_92(b:int) -> int = let _w = (buf_set_byte(b, 18224, 83) + buf_set_byte(b, 18225, 95) + buf_set_byte(b, 18226, 80) + buf_set_byte(b, 18227, 65) + buf_set_byte(b, 18228, 84) + buf_set_byte(b, 18229, 67) + buf_set_byte(b, 18230, 72) + buf_set_byte(b, 18231, 61) + buf_set_byte(b, 18232, 80) + buf_set_byte(b, 18233, 65) + buf_set_byte(b, 18234, 83) + buf_set_byte(b, 18235, 83) + buf_set_byte(b, 18236, 32) + buf_set_byte(b, 18237, 102) + buf_set_byte(b, 18238, 105) + buf_set_byte(b, 18239, 108) + buf_set_byte(b, 18240, 101) + buf_set_byte(b, 18241, 61) + buf_set_byte(b, 18242, 0) + buf_set_byte(b, 18243, 32)) in b;
effect(mmap)
fn ip_93(b:int) -> int = let _w = (buf_set_byte(b, 18244, 115) + buf_set_byte(b, 18245, 121) + buf_set_byte(b, 18246, 109) + buf_set_byte(b, 18247, 98) + buf_set_byte(b, 18248, 111) + buf_set_byte(b, 18249, 108) + buf_set_byte(b, 18250, 95) + buf_set_byte(b, 18251, 115) + buf_set_byte(b, 18252, 104) + buf_set_byte(b, 18253, 97) + buf_set_byte(b, 18254, 95) + buf_set_byte(b, 18255, 98) + buf_set_byte(b, 18256, 101) + buf_set_byte(b, 18257, 102) + buf_set_byte(b, 18258, 111) + buf_set_byte(b, 18259, 114) + buf_set_byte(b, 18260, 101) + buf_set_byte(b, 18261, 61) + buf_set_byte(b, 18262, 0) + buf_set_byte(b, 18263, 32)) in b;
effect(mmap)
fn ip_94(b:int) -> int = let _w = (buf_set_byte(b, 18264, 115) + buf_set_byte(b, 18265, 121) + buf_set_byte(b, 18266, 109) + buf_set_byte(b, 18267, 98) + buf_set_byte(b, 18268, 111) + buf_set_byte(b, 18269, 108) + buf_set_byte(b, 18270, 95) + buf_set_byte(b, 18271, 115) + buf_set_byte(b, 18272, 104) + buf_set_byte(b, 18273, 97) + buf_set_byte(b, 18274, 95) + buf_set_byte(b, 18275, 97) + buf_set_byte(b, 18276, 102) + buf_set_byte(b, 18277, 116) + buf_set_byte(b, 18278, 101) + buf_set_byte(b, 18279, 114) + buf_set_byte(b, 18280, 61) + buf_set_byte(b, 18281, 0) + buf_set_byte(b, 18282, 32) + buf_set_byte(b, 18283, 102)) in b;
effect(mmap)
fn ip_95(b:int) -> int = let _w = (buf_set_byte(b, 18284, 105) + buf_set_byte(b, 18285, 108) + buf_set_byte(b, 18286, 101) + buf_set_byte(b, 18287, 95) + buf_set_byte(b, 18288, 115) + buf_set_byte(b, 18289, 104) + buf_set_byte(b, 18290, 97) + buf_set_byte(b, 18291, 95) + buf_set_byte(b, 18292, 98) + buf_set_byte(b, 18293, 101) + buf_set_byte(b, 18294, 102) + buf_set_byte(b, 18295, 111) + buf_set_byte(b, 18296, 114) + buf_set_byte(b, 18297, 101) + buf_set_byte(b, 18298, 61) + buf_set_byte(b, 18299, 0) + buf_set_byte(b, 18300, 32) + buf_set_byte(b, 18301, 102) + buf_set_byte(b, 18302, 105) + buf_set_byte(b, 18303, 108)) in b;
effect(mmap)
fn ip_96(b:int) -> int = let _w = (buf_set_byte(b, 18304, 101) + buf_set_byte(b, 18305, 95) + buf_set_byte(b, 18306, 115) + buf_set_byte(b, 18307, 104) + buf_set_byte(b, 18308, 97) + buf_set_byte(b, 18309, 95) + buf_set_byte(b, 18310, 97) + buf_set_byte(b, 18311, 102) + buf_set_byte(b, 18312, 116) + buf_set_byte(b, 18313, 101) + buf_set_byte(b, 18314, 114) + buf_set_byte(b, 18315, 61) + buf_set_byte(b, 18316, 0) + buf_set_byte(b, 18317, 32) + buf_set_byte(b, 18318, 105) + buf_set_byte(b, 18319, 110) + buf_set_byte(b, 18320, 118) + buf_set_byte(b, 18321, 97) + buf_set_byte(b, 18322, 108) + buf_set_byte(b, 18323, 105)) in b;
effect(mmap)
fn ip_97(b:int) -> int = let _w = (buf_set_byte(b, 18324, 100) + buf_set_byte(b, 18325, 97) + buf_set_byte(b, 18326, 116) + buf_set_byte(b, 18327, 101) + buf_set_byte(b, 18328, 100) + buf_set_byte(b, 18329, 95) + buf_set_byte(b, 18330, 115) + buf_set_byte(b, 18331, 121) + buf_set_byte(b, 18332, 109) + buf_set_byte(b, 18333, 98) + buf_set_byte(b, 18334, 111) + buf_set_byte(b, 18335, 108) + buf_set_byte(b, 18336, 115) + buf_set_byte(b, 18337, 61) + buf_set_byte(b, 18338, 0) + buf_set_byte(b, 18339, 45) + buf_set_byte(b, 18340, 45) + buf_set_byte(b, 18341, 111) + buf_set_byte(b, 18342, 117) + buf_set_byte(b, 18343, 116)) in b;
effect(mmap)
fn ip_98(b:int) -> int = let _w = (buf_set_byte(b, 18344, 0) + buf_set_byte(b, 18345, 45) + buf_set_byte(b, 18346, 45) + buf_set_byte(b, 18347, 114) + buf_set_byte(b, 18348, 97) + buf_set_byte(b, 18349, 119) + buf_set_byte(b, 18350, 0) + buf_set_byte(b, 18351, 45) + buf_set_byte(b, 18352, 45) + buf_set_byte(b, 18353, 115) + buf_set_byte(b, 18354, 116) + buf_set_byte(b, 18355, 97) + buf_set_byte(b, 18356, 116) + buf_set_byte(b, 18357, 115) + buf_set_byte(b, 18358, 0) + buf_set_byte(b, 18359, 45) + buf_set_byte(b, 18360, 45) + buf_set_byte(b, 18361, 100) + buf_set_byte(b, 18362, 101) + buf_set_byte(b, 18363, 112)) in b;
effect(mmap)
fn ip_99(b:int) -> int = let _w = (buf_set_byte(b, 18364, 115) + buf_set_byte(b, 18365, 45) + buf_set_byte(b, 18366, 111) + buf_set_byte(b, 18367, 110) + buf_set_byte(b, 18368, 108) + buf_set_byte(b, 18369, 121) + buf_set_byte(b, 18370, 0) + buf_set_byte(b, 18371, 45) + buf_set_byte(b, 18372, 45) + buf_set_byte(b, 18373, 106) + buf_set_byte(b, 18374, 115) + buf_set_byte(b, 18375, 111) + buf_set_byte(b, 18376, 110) + buf_set_byte(b, 18377, 0) + buf_set_byte(b, 18378, 45) + buf_set_byte(b, 18379, 45) + buf_set_byte(b, 18380, 115) + buf_set_byte(b, 18381, 104) + buf_set_byte(b, 18382, 97) + buf_set_byte(b, 18383, 50)) in b;
effect(mmap)
fn ip_100(b:int) -> int = let _w = (buf_set_byte(b, 18384, 53) + buf_set_byte(b, 18385, 54) + buf_set_byte(b, 18386, 0) + buf_set_byte(b, 18387, 45) + buf_set_byte(b, 18388, 45) + buf_set_byte(b, 18389, 108) + buf_set_byte(b, 18390, 105) + buf_set_byte(b, 18391, 115) + buf_set_byte(b, 18392, 116) + buf_set_byte(b, 18393, 0) + buf_set_byte(b, 18394, 45) + buf_set_byte(b, 18395, 45) + buf_set_byte(b, 18396, 114) + buf_set_byte(b, 18397, 101) + buf_set_byte(b, 18398, 118) + buf_set_byte(b, 18399, 101) + buf_set_byte(b, 18400, 114) + buf_set_byte(b, 18401, 115) + buf_set_byte(b, 18402, 101) + buf_set_byte(b, 18403, 0)) in b;
effect(mmap)
fn ip_101(b:int) -> int = let _w = (buf_set_byte(b, 18404, 45) + buf_set_byte(b, 18405, 45) + buf_set_byte(b, 18406, 102) + buf_set_byte(b, 18407, 114) + buf_set_byte(b, 18408, 111) + buf_set_byte(b, 18409, 109) + buf_set_byte(b, 18410, 0) + buf_set_byte(b, 18411, 45) + buf_set_byte(b, 18412, 45) + buf_set_byte(b, 18413, 100) + buf_set_byte(b, 18414, 114) + buf_set_byte(b, 18415, 121) + buf_set_byte(b, 18416, 45) + buf_set_byte(b, 18417, 114) + buf_set_byte(b, 18418, 117) + buf_set_byte(b, 18419, 110) + buf_set_byte(b, 18420, 0) + buf_set_byte(b, 18421, 45) + buf_set_byte(b, 18422, 45) + buf_set_byte(b, 18423, 98)) in b;
effect(mmap)
fn ip_102(b:int) -> int = let _w = (buf_set_byte(b, 18424, 97) + buf_set_byte(b, 18425, 99) + buf_set_byte(b, 18426, 107) + buf_set_byte(b, 18427, 117) + buf_set_byte(b, 18428, 112) + buf_set_byte(b, 18429, 0) + buf_set_byte(b, 18430, 45) + buf_set_byte(b, 18431, 45) + buf_set_byte(b, 18432, 101) + buf_set_byte(b, 18433, 120) + buf_set_byte(b, 18434, 112) + buf_set_byte(b, 18435, 101) + buf_set_byte(b, 18436, 99) + buf_set_byte(b, 18437, 116) + buf_set_byte(b, 18438, 45) + buf_set_byte(b, 18439, 115) + buf_set_byte(b, 18440, 104) + buf_set_byte(b, 18441, 97) + buf_set_byte(b, 18442, 50) + buf_set_byte(b, 18443, 53)) in b;
effect(mmap)
fn ip_103(b:int) -> int = let _w = (buf_set_byte(b, 18444, 54) + buf_set_byte(b, 18445, 0) + buf_set_byte(b, 18446, 45) + buf_set_byte(b, 18447, 45) + buf_set_byte(b, 18448, 101) + buf_set_byte(b, 18449, 120) + buf_set_byte(b, 18450, 112) + buf_set_byte(b, 18451, 101) + buf_set_byte(b, 18452, 99) + buf_set_byte(b, 18453, 116) + buf_set_byte(b, 18454, 45) + buf_set_byte(b, 18455, 102) + buf_set_byte(b, 18456, 105) + buf_set_byte(b, 18457, 108) + buf_set_byte(b, 18458, 101) + buf_set_byte(b, 18459, 45) + buf_set_byte(b, 18460, 115) + buf_set_byte(b, 18461, 104) + buf_set_byte(b, 18462, 97) + buf_set_byte(b, 18463, 50)) in b;
effect(mmap)
fn ip_104(b:int) -> int = let _w = (buf_set_byte(b, 18464, 53) + buf_set_byte(b, 18465, 54) + buf_set_byte(b, 18466, 0) + buf_set_byte(b, 18467, 45) + buf_set_byte(b, 18468, 45) + buf_set_byte(b, 18469, 105) + buf_set_byte(b, 18470, 110) + buf_set_byte(b, 18471, 118) + buf_set_byte(b, 18472, 97) + buf_set_byte(b, 18473, 108) + buf_set_byte(b, 18474, 105) + buf_set_byte(b, 18475, 100) + buf_set_byte(b, 18476, 97) + buf_set_byte(b, 18477, 116) + buf_set_byte(b, 18478, 101) + buf_set_byte(b, 18479, 45) + buf_set_byte(b, 18480, 100) + buf_set_byte(b, 18481, 105) + buf_set_byte(b, 18482, 114) + buf_set_byte(b, 18483, 0)) in b;
effect(mmap)
fn ip_105(b:int) -> int = let _w = (buf_set_byte(b, 18484, 45) + buf_set_byte(b, 18485, 45) + buf_set_byte(b, 18486, 107) + buf_set_byte(b, 18487, 101) + buf_set_byte(b, 18488, 114) + buf_set_byte(b, 18489, 110) + buf_set_byte(b, 18490, 101) + buf_set_byte(b, 18491, 108) + buf_set_byte(b, 18492, 0) + buf_set_byte(b, 18493, 105) + buf_set_byte(b, 18494, 110) + buf_set_byte(b, 18495, 100) + buf_set_byte(b, 18496, 101) + buf_set_byte(b, 18497, 120) + buf_set_byte(b, 18498, 0) + buf_set_byte(b, 18499, 113) + buf_set_byte(b, 18500, 117) + buf_set_byte(b, 18501, 101) + buf_set_byte(b, 18502, 114) + buf_set_byte(b, 18503, 121)) in b;
effect(mmap)
fn ip_106(b:int) -> int = let _w = (buf_set_byte(b, 18504, 0) + buf_set_byte(b, 18505, 100) + buf_set_byte(b, 18506, 101) + buf_set_byte(b, 18507, 112) + buf_set_byte(b, 18508, 115) + buf_set_byte(b, 18509, 0) + buf_set_byte(b, 18510, 103) + buf_set_byte(b, 18511, 114) + buf_set_byte(b, 18512, 97) + buf_set_byte(b, 18513, 112) + buf_set_byte(b, 18514, 104) + buf_set_byte(b, 18515, 0) + buf_set_byte(b, 18516, 105) + buf_set_byte(b, 18517, 110) + buf_set_byte(b, 18518, 118) + buf_set_byte(b, 18519, 97) + buf_set_byte(b, 18520, 108) + buf_set_byte(b, 18521, 105) + buf_set_byte(b, 18522, 100) + buf_set_byte(b, 18523, 97)) in b;
effect(mmap)
fn ip_107(b:int) -> int = let _w = (buf_set_byte(b, 18524, 116) + buf_set_byte(b, 18525, 101) + buf_set_byte(b, 18526, 0) + buf_set_byte(b, 18527, 112) + buf_set_byte(b, 18528, 97) + buf_set_byte(b, 18529, 116) + buf_set_byte(b, 18530, 99) + buf_set_byte(b, 18531, 104) + buf_set_byte(b, 18532, 0) + buf_set_byte(b, 18533, 104) + buf_set_byte(b, 18534, 101) + buf_set_byte(b, 18535, 108) + buf_set_byte(b, 18536, 112) + buf_set_byte(b, 18537, 0) + buf_set_byte(b, 18538, 45) + buf_set_byte(b, 18539, 104) + buf_set_byte(b, 18540, 0) + buf_set_byte(b, 18541, 45) + buf_set_byte(b, 18542, 45) + buf_set_byte(b, 18543, 104)) in b;
effect(mmap)
fn ip_108(b:int) -> int = let _w = (buf_set_byte(b, 18544, 101) + buf_set_byte(b, 18545, 108) + buf_set_byte(b, 18546, 112) + buf_set_byte(b, 18547, 0)) in b;

effect(mmap)
fn init_g_0(b:int) -> int =
  let x_0 = ip_0(b) in
  let x_1 = ip_1(x_0) in
  let x_2 = ip_2(x_1) in
  let x_3 = ip_3(x_2) in
  let x_4 = ip_4(x_3) in
  let x_5 = ip_5(x_4) in
  let x_6 = ip_6(x_5) in
  let x_7 = ip_7(x_6) in
  let x_8 = ip_8(x_7) in
  let x_9 = ip_9(x_8) in
  let x_10 = ip_10(x_9) in
  let x_11 = ip_11(x_10) in
  let x_12 = ip_12(x_11) in
  let x_13 = ip_13(x_12) in
  let x_14 = ip_14(x_13) in
  let x_15 = ip_15(x_14) in
  x_15;
effect(mmap)
fn init_g_1(b:int) -> int =
  let x_16 = ip_16(b) in
  let x_17 = ip_17(x_16) in
  let x_18 = ip_18(x_17) in
  let x_19 = ip_19(x_18) in
  let x_20 = ip_20(x_19) in
  let x_21 = ip_21(x_20) in
  let x_22 = ip_22(x_21) in
  let x_23 = ip_23(x_22) in
  let x_24 = ip_24(x_23) in
  let x_25 = ip_25(x_24) in
  let x_26 = ip_26(x_25) in
  let x_27 = ip_27(x_26) in
  let x_28 = ip_28(x_27) in
  let x_29 = ip_29(x_28) in
  let x_30 = ip_30(x_29) in
  let x_31 = ip_31(x_30) in
  x_31;
effect(mmap)
fn init_g_2(b:int) -> int =
  let x_32 = ip_32(b) in
  let x_33 = ip_33(x_32) in
  let x_34 = ip_34(x_33) in
  let x_35 = ip_35(x_34) in
  let x_36 = ip_36(x_35) in
  let x_37 = ip_37(x_36) in
  let x_38 = ip_38(x_37) in
  let x_39 = ip_39(x_38) in
  let x_40 = ip_40(x_39) in
  let x_41 = ip_41(x_40) in
  let x_42 = ip_42(x_41) in
  let x_43 = ip_43(x_42) in
  let x_44 = ip_44(x_43) in
  let x_45 = ip_45(x_44) in
  let x_46 = ip_46(x_45) in
  let x_47 = ip_47(x_46) in
  x_47;
effect(mmap)
fn init_g_3(b:int) -> int =
  let x_48 = ip_48(b) in
  let x_49 = ip_49(x_48) in
  let x_50 = ip_50(x_49) in
  let x_51 = ip_51(x_50) in
  let x_52 = ip_52(x_51) in
  let x_53 = ip_53(x_52) in
  let x_54 = ip_54(x_53) in
  let x_55 = ip_55(x_54) in
  let x_56 = ip_56(x_55) in
  let x_57 = ip_57(x_56) in
  let x_58 = ip_58(x_57) in
  let x_59 = ip_59(x_58) in
  let x_60 = ip_60(x_59) in
  let x_61 = ip_61(x_60) in
  let x_62 = ip_62(x_61) in
  let x_63 = ip_63(x_62) in
  x_63;
effect(mmap)
fn init_g_4(b:int) -> int =
  let x_64 = ip_64(b) in
  let x_65 = ip_65(x_64) in
  let x_66 = ip_66(x_65) in
  let x_67 = ip_67(x_66) in
  let x_68 = ip_68(x_67) in
  let x_69 = ip_69(x_68) in
  let x_70 = ip_70(x_69) in
  let x_71 = ip_71(x_70) in
  let x_72 = ip_72(x_71) in
  let x_73 = ip_73(x_72) in
  let x_74 = ip_74(x_73) in
  let x_75 = ip_75(x_74) in
  let x_76 = ip_76(x_75) in
  let x_77 = ip_77(x_76) in
  let x_78 = ip_78(x_77) in
  let x_79 = ip_79(x_78) in
  x_79;
effect(mmap)
fn init_g_5(b:int) -> int =
  let x_80 = ip_80(b) in
  let x_81 = ip_81(x_80) in
  let x_82 = ip_82(x_81) in
  let x_83 = ip_83(x_82) in
  let x_84 = ip_84(x_83) in
  let x_85 = ip_85(x_84) in
  let x_86 = ip_86(x_85) in
  let x_87 = ip_87(x_86) in
  let x_88 = ip_88(x_87) in
  let x_89 = ip_89(x_88) in
  let x_90 = ip_90(x_89) in
  let x_91 = ip_91(x_90) in
  let x_92 = ip_92(x_91) in
  let x_93 = ip_93(x_92) in
  let x_94 = ip_94(x_93) in
  let x_95 = ip_95(x_94) in
  x_95;
effect(mmap)
fn init_g_6(b:int) -> int =
  let x_96 = ip_96(b) in
  let x_97 = ip_97(x_96) in
  let x_98 = ip_98(x_97) in
  let x_99 = ip_99(x_98) in
  let x_100 = ip_100(x_99) in
  let x_101 = ip_101(x_100) in
  let x_102 = ip_102(x_101) in
  let x_103 = ip_103(x_102) in
  let x_104 = ip_104(x_103) in
  let x_105 = ip_105(x_104) in
  let x_106 = ip_106(x_105) in
  let x_107 = ip_107(x_106) in
  let x_108 = ip_108(x_107) in
  x_108;

effect(mmap)
fn init_pool(b:int) -> int =
  let g_0 = init_g_0(b) in
  let g_1 = init_g_1(g_0) in
  let g_2 = init_g_2(g_1) in
  let g_3 = init_g_3(g_2) in
  let g_4 = init_g_4(g_3) in
  let g_5 = init_g_5(g_4) in
  let g_6 = init_g_6(g_5) in
  g_6;


// ---- Keyword check (exact match to symbol_store_core.c) ----
effect(mmap)
fn kw_match(b:int, off:int, len:int, k_off:int, k_len:int) -> int =
  len == k_len ? sneq_at(b, off, k_off, len) : 0;

effect(mmap)
fn is_keyword(b:int, off:int, len:int) -> int =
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
effect(mmap)
fn find_nl_step(b:int, _k:int) -> int =
  let p = bslice_get_u64_le(b, 224) in
  let end = bslice_get_u64_le(b, 232) in
  let z = (p < end && buf_byte(b, bslice_get_u64_le(b, 480) + p) != 10) ? bslice_put_u64_le(b, 224, p + 1) : 0 in
  b;

effect(mmap)
fn find_nl_wstep(b:int, _k:int) -> int =
  let p = bslice_get_u64_le(b, 224) in
  let end = bslice_get_u64_le(b, 232) in
  p + 8 > end ? b :
  (let w = buf_u64(b, bslice_get_u64_le(b, 480) + p) in
   let x = w ^ 723401728380766730 in
   let m = (x - 72340172838076673) & (x ^ -1) & -9187201950435737472 in
   m != 0 ? b : (b + (bslice_put_u64_le(b, 224, p + 8) & 0)));

effect(mmap)
fn find_nl_gen(b:int, base:int, start:int, end:int) -> int =
  let z = bslice_put_u64_le(b, 480, base) + bslice_put_u64_le(b, 224, start) + bslice_put_u64_le(b, 232, end) in
  let wsteps = end > start ? ((end - start) >> 3) : 0 in
  let b0 = wsteps > 0 ? iterate(find_nl_wstep, wsteps, b + (z & 0)) : (b + (z & 0)) in
  let b1 = (end > start) ? iterate(find_nl_step, 8, b0) : b0 in
  bslice_get_u64_le(b1, 224);

effect(mmap)
fn strip_comment_step(b:int, i:int) -> int =
  let z = bslice_get_u64_le(b, 216) != 0 ? 0 :
    (let p = bslice_get_u64_le(b, 192) + i in
     let base = bslice_get_u64_le(b, 480) in
     (buf_byte(b, base + p) == 47 && buf_byte(b, base + p + 1) == 47) ?
       (bslice_put_u64_le(b, 208, p) + bslice_put_u64_le(b, 216, 1)) : 0) in
  b;

effect(mmap)
fn trim_right_step(b:int, _k:int) -> int =
  let eff = bslice_get_u64_le(b, 208) in
  let ls = bslice_get_u64_le(b, 192) in
  let base = bslice_get_u64_le(b, 480) in
  let z = (eff > ls && is_space(buf_byte(b, base + eff - 1)) != 0) ? bslice_put_u64_le(b, 208, eff - 1) : 0 in
  b;

effect(mmap)
fn line_ends_with_semi_at(b:int, base:int, ls:int, le:int) -> int =
  let z = bslice_put_u64_le(b, 480, base) + bslice_put_u64_le(b, 192, ls) + bslice_put_u64_le(b, 200, le) + bslice_put_u64_le(b, 208, le) + bslice_put_u64_le(b, 216, 0) in
  let b1 = (le > ls + 1) ? iterate(strip_comment_step, le - ls - 1, b) : b in
  let b2 = iterate(trim_right_step, le - ls, b1) in
  let eff = bslice_get_u64_le(b2, 208) in
  (eff > ls && buf_byte(b2, base + eff - 1) == 59) ? 1 : 0;

effect(mmap)
fn find_eq_step(b:int, _k:int) -> int =
  let p = bslice_get_u64_le(b, 224) in
  let end = bslice_get_u64_le(b, 232) in
  let base = bslice_get_u64_le(b, 480) in
  let z = (p < end && buf_byte(b, base + p) != 61) ? bslice_put_u64_le(b, 224, p + 1) : 0 in
  b;

effect(mmap)
fn find_eq_wstep(b:int, _k:int) -> int =
  let p = bslice_get_u64_le(b, 224) in
  let end = bslice_get_u64_le(b, 232) in
  p + 8 > end ? b :
  (let w = buf_u64(b, bslice_get_u64_le(b, 480) + p) in
   let x = w ^ 4412750543122677053 in
   let m = (x - 72340172838076673) & (x ^ -1) & -9187201950435737472 in
   m != 0 ? b : (b + (bslice_put_u64_le(b, 224, p + 8) & 0)));

effect(mmap)
fn find_sig_end_at(b:int, base:int, ls:int, le:int) -> int =
  let z = bslice_put_u64_le(b, 480, base) + bslice_put_u64_le(b, 224, ls) + bslice_put_u64_le(b, 232, le) + bslice_put_u64_le(b, 192, ls) in
  let wsteps = le > ls ? ((le - ls) >> 3) : 0 in
  let b0 = wsteps > 0 ? iterate(find_eq_wstep, wsteps, b + (z & 0)) : (b + (z & 0)) in
  let b1 = iterate(find_eq_step, 8, b0) in
  let p = bslice_get_u64_le(b1, 224) in
  let b2 = (let _w = bslice_put_u64_le(b1, 208, p) in iterate(trim_right_step, p - ls, b1)) in
  bslice_get_u64_le(b2, 208);

effect(mmap)
fn fn_ident_step(b:int, _k:int) -> int =
  let p = bslice_get_u64_le(b, 224) in
  let le = bslice_get_u64_le(b, 200) in
  let base = bslice_get_u64_le(b, 480) in
  let z = (p < le && is_ident(buf_byte(b, base + p)) != 0) ? bslice_put_u64_le(b, 224, p + 1) : 0 in
  b;

effect(mmap)
fn fn_space_step(b:int, _k:int) -> int =
  let p = bslice_get_u64_le(b, 224) in
  let le = bslice_get_u64_le(b, 200) in
  let base = bslice_get_u64_le(b, 480) in
  let z = (p < le && is_space(buf_byte(b, base + p)) != 0) ? bslice_put_u64_le(b, 224, p + 1) : 0 in
  b;

effect(mmap)
fn line_has_fn_decl_at(b:int, base:int, n:int, ls:int, le:int, name_dst:int, name_cap:int) -> int =
  (le - ls < 4) ? 0 :
  ((buf_byte(b, base + ls) == 102 && buf_byte(b, base + ls + 1) == 110 && buf_byte(b, base + ls + 2) == 32) ?
    (let p0 = ls + 3 in
     (p0 >= n || is_ident_start(buf_byte(b, base + p0)) == 0) ? 0 :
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
fn sym_off(idx:int) -> int = 262144 + idx * 256;
fn file_off(idx:int) -> int = 131072 + idx * 256;
fn fsha_off(idx:int) -> int = 196608 + idx * 72;

effect(mmap)
fn parse_inner_step(b:int, _k:int) -> int =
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

effect(mmap)
fn parse_file_step(b:int, _k:int) -> int =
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
         let b3 = scopy_at(b2, so, 5376, 96) in
         let s_off = bslice_get_u64_le(b3, 1824) in
         let e_off = bslice_get_u64_le(b3, 1848) in
         let z2 = bslice_put_u64_le(b3, so + 96, bslice_get_u64_le(b3, 1816)) +
                  bslice_put_u64_le(b3, so + 104, bslice_get_u64_le(b3, 1840)) +
                  bslice_put_u64_le(b3, so + 112, s_off) +
                  bslice_put_u64_le(b3, so + 120, e_off) +
                  bslice_put_u64_le(b3, so + 128, bslice_get_u64_le(b3, 1832)) +
                  bslice_put_u64_le(b3, so + 136, bslice_get_u64_le(b3, 136)) +
                  bslice_put_u64_le(b3, so + 216, slen_at(b3, so, 96)) in
         let b4 = sha256_hex_at(b3, 2097152 + s_off, e_off - s_off, so + 144) in
         let z3 = bslice_put_u64_le(b4, 16, ns + 1) + bslice_put_u64_le(b4, 152, bslice_get_u64_le(b4, 152) + 1) in
         b4) : b2) in
   (let _w = bslice_put_u64_le(b1, 128, bslice_get_u64_le(b1, 128) + 1) in b1));

effect(mmap)
fn parse_file_syms(b:int, n:int, fidx:int, append_mode:int) -> int =
  let z0 = append_mode == 0 ? bslice_put_u64_le(b, 16, 0) : 0 in
  let z1 = z0 + bslice_put_u64_le(b, 120, 0) + bslice_put_u64_le(b, 128, 1) + bslice_put_u64_le(b, 136, fidx) + bslice_put_u64_le(b, 144, n) + bslice_put_u64_le(b, 152, 0) in
  iterate(parse_file_step, 65536, b);

// Find unique symbol name -> writes q_idx(1880), q_cnt(1888); returns 1 if cnt==1
effect(mmap)
fn find_sym_step(b:int, i:int) -> int =
  let z = seq_at(b, sym_off(i), bslice_get_u64_le(b, 488), 96) != 0 ?
    (bslice_put_u64_le(b, 1888, bslice_get_u64_le(b, 1888) + 1) + bslice_put_u64_le(b, 1880, i)) : 0 in
  b;

effect(mmap)
fn find_sym_unique(b:int, name_off:int) -> int =
  let ns = bslice_get_u64_le(b, 16) in
  let z = bslice_put_u64_le(b, 488, name_off) + bslice_put_u64_le(b, 1880, 0) + bslice_put_u64_le(b, 1888, 0) in
  let b1 = iterate(find_sym_step, ns, b) in
  bslice_get_u64_le(b1, 1888) == 1 ? 1 : 0;

// ---- collect_direct_calls (writes callees[64] at 40960, count in d_nc=240) ----
effect(mmap)
fn cd_dup_step(b:int, k:int) -> int =
  let z = bslice_get_u64_le(b, 40960 + k * 8) == bslice_get_u64_le(b, 1744) ? bslice_put_u64_le(b, 1752, 1) : 0 in
  b;

effect(mmap)
fn cd_sym_step(b:int, j:int) -> int =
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

effect(mmap)
fn cd_step(b:int, _k:int) -> int =
  let p = bslice_get_u64_le(b, 224) in
  let end = bslice_get_u64_le(b, 232) in
  p >= end ? b :
  (let c = buf_byte(b, 2097152 + p) in
   is_ident_start(c) == 0 ? ((let _w = bslice_put_u64_le(b, 224, p + 1) in b)) :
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
       let src_nl = slen_at(b3, src_so, 96) in
       (src_nl == il && sneq_at(b3, src_so, 2097152 + p, il) != 0) ? b3 :
       (let z1 = bslice_put_u64_le(b3, 496, p) + bslice_put_u64_le(b3, 1728, il) + bslice_put_u64_le(b3, 1736, 0) in
        let cnt = bslice_get_u64_le(b3, 384) - bslice_get_u64_le(b3, 248) in
        (cnt > 0) ? iterate(cd_sym_step, cnt, b3) : b3)) : b3));

effect(mmap)
fn collect_direct_calls(b:int, src_idx:int, start_sym:int, end_sym:int) -> int =
  let so = sym_off(src_idx) in
  let st = bslice_get_u64_le(b, so + 112) in
  let en = bslice_get_u64_le(b, so + 120) in
  let z = bslice_put_u64_le(b, 240, 0) + bslice_put_u64_le(b, 248, start_sym) + bslice_put_u64_le(b, 384, end_sym) +
          bslice_put_u64_le(b, 392, src_idx) + bslice_put_u64_le(b, 224, st) + bslice_put_u64_le(b, 232, en) in
  let b1 = (en > st) ? iterate(cd_step, en - st, b) : b in
  bslice_get_u64_le(b1, 240);

// ---- Iterative directory collector (dir_stack at 65536, dbuf at 32768) ----
effect(mmap, lstat)
fn gd_entry_step(b:int, _k:int) -> int =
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
      let nl = slen_at(b, name_off, 256) in
      (pl0 + 1 + nl + 1 < 256) ?
        (let b1 = scopy_at(b, 4864, 5376, 256) in
         let has_sl = (pl0 > 0 && buf_byte(b1, 4864 + pl0 - 1) == 47) ? 1 : 0 in
         let pl1 = has_sl != 0 ? pl0 : (pl0 + 1) in
         let zs = has_sl != 0 ? 0 : buf_set_byte(b1, 4864 + pl0, 47) in
         let b2 = scopy_at(b1, 4864 + pl1, name_off, 256 - pl1) in
         is_dir(b2, 4864) != 0 ?
           (let sp = bslice_get_u64_le(b2, 408) in
            sp < 256 ? (let b3 = scopy_at(b2, 65536 + sp * 256, 4864, 256) in
                        (let _w = bslice_put_u64_le(b3, 408, sp + 1) in b3)) : b2) :
           ((ends_with_gs(b2, name_off) != 0 && bslice_get_u64_le(b2, 8) < 256) ?
             (let nf = bslice_get_u64_le(b2, 8) in
              let b3 = scopy_at(b2, file_off(nf), 4864, 256) in
              (let _w = bslice_put_u64_le(b3, 8, nf + 1) in b3)) : b2)) : b) : b);

effect(mmap, getdents64, lstat)
fn gd_read_step(b:int, _k:int) -> int =
  bslice_get_u64_le(b, 448) != 0 ? b :
  (let fd = bslice_get_u64_le(b, 416) in
   let n = sys_getdents64(fd, b + 32768, 8192) in
   n <= 0 ? ((let _w = bslice_put_u64_le(b, 448, 1) in b)) :
   (let z = bslice_put_u64_le(b, 424, n) + bslice_put_u64_le(b, 432, 0) in
    iterate(gd_entry_step, 512, b)));

effect(mmap, openat, getdents64, lstat, close)
fn collect_dir_step(b:int, _k:int) -> int =
  let sp = bslice_get_u64_le(b, 408) in
  sp <= 0 ? b :
  (let nsp = sp - 1 in
   let b1 = scopy_at(b, 5376, 65536 + nsp * 256, 256) in
   let pl = slen_at(b1, 5376, 256) in
   let z0 = bslice_put_u64_le(b1, 408, nsp) + bslice_put_u64_le(b1, 440, pl) in
   let fd = sys_openat(0 - 100, b1 + 5376, 720896, 0) in
   fd < 0 ? b1 :
   (let z1 = bslice_put_u64_le(b1, 416, fd) + bslice_put_u64_le(b1, 448, 0) in
    let b2 = iterate(gd_read_step, 64, b1) in
    sys_close(fd) >= (0 - 1000000) ? b2 : b2));

effect(mmap, openat, getdents64, lstat, close)
fn collect_gs_files(b:int, target_off:int) -> int =
  is_reg_file(b, target_off) != 0 ?
    ((ends_with_gs(b, target_off) != 0 && bslice_get_u64_le(b, 8) < 256) ?
      (let nf = bslice_get_u64_le(b, 8) in
       let b1 = scopy_at(b, file_off(nf), target_off, 256) in
       (let _w = bslice_put_u64_le(b1, 8, nf + 1) in b1)) : b) :
  (is_dir(b, target_off) == 0 ? b :
   (let b1 = scopy_at(b, 65536, target_off, 256) in
    (let _w = bslice_put_u64_le(b1, 408, 1) in iterate(collect_dir_step, 512, b1))));

// ---- Sort g_files lexicographically ----
effect(mmap)
fn sort_inner_step(b:int, j_off:int) -> int =
  let i = bslice_get_u64_le(b, 1872) in
  let j = i + 1 + j_off in
  scmp_at(b, file_off(i), file_off(j), 256) > 0 ?
    (let b1 = scopy_at(b, 6144, file_off(i), 256) in
     let b2 = scopy_at(b1, file_off(i), file_off(j), 256) in
     scopy_at(b2, file_off(j), 6144, 256)) : b;

effect(mmap)
fn sort_outer_step(b:int, i:int) -> int =
  let nf = bslice_get_u64_le(b, 8) in
  let cnt = nf - i - 1 in
  (cnt <= (let _w = bslice_put_u64_le(b, 1872, i) in 0)) ? b : iterate(sort_inner_step, cnt, b);

effect(mmap)
fn sort_files(b:int) -> int =
  let nf = bslice_get_u64_le(b, 8) in
  nf <= 1 ? b : iterate(sort_outer_step, nf, b);

// ---- build_dir_graph ----
effect(mmap, openat, fstat, read, close)
fn graph_p1_step(b:int, f:int) -> int =
  let n = read_file(b, file_off(f), 2097152, 1048576) in
  n < 0 ? b :
  (let b1 = sha256_hex_at(b, 2097152, n, fsha_off(f)) in
   parse_file_syms(b1, n, f, 1));

effect(mmap)
fn graph_add_edge_step(b:int, k:int) -> int =
  let ne = bslice_get_u64_le(b, 24) in
  ne >= 8192 ? b :
  (let z = bslice_put_u64_le(b, 786432 + ne * 8, bslice_get_u64_le(b, 1760)) +
           bslice_put_u64_le(b, 851968 + ne * 8, bslice_get_u64_le(b, 40960 + k * 8)) +
           bslice_put_u64_le(b, 24, ne + 1) in
   b);

effect(mmap)
fn graph_p2_sym_step(b:int, s:int) -> int =
  let f = bslice_get_u64_le(b, 1768) in
  bslice_get_u64_le(b, sym_off(s) + 136) != f ? b :
  (let ns = bslice_get_u64_le(b, 16) in
   let nc = collect_direct_calls(b, s, 0, ns) in
   (nc <= (let _w = bslice_put_u64_le(b, 1760, s) in 0)) ? b : iterate(graph_add_edge_step, nc, b));

effect(mmap, openat, fstat, read, close)
fn graph_p2_step(b:int, f:int) -> int =
  let n = read_file(b, file_off(f), 2097152, 1048576) in
  ((let _w = bslice_put_u64_le(b, 1768, f) in n < 0)) ? b :
  iterate(graph_p2_sym_step, bslice_get_u64_le(b, 16), b);

effect(mmap, openat, fstat, read, close, getdents64, lstat)
fn build_dir_graph(b:int, target_off:int) -> int =
  let z = bslice_put_u64_le(b, 8, 0) + bslice_put_u64_le(b, 16, 0) + bslice_put_u64_le(b, 24, 0) in
  let b1 = collect_gs_files(b, target_off) in
  let b2 = sort_files(b1) in
  let nf = bslice_get_u64_le(b2, 8) in
  let b3 = nf > 0 ? iterate(graph_p1_step, nf, b2) : b2 in
  nf > 0 ? iterate(graph_p2_step, nf, b3) : b3;

// ---- BFS compute_invalidation (impacted at 41472, bfs_queue at 49152) ----
effect(mmap)
fn inv_zero_step(b:int, i:int) -> int =
  buf_set_byte(b, 41472 + i, 0);

effect(mmap)
fn inv_seed_step(b:int, i:int) -> int =
  seq_at(b, sym_off(i), bslice_get_u64_le(b, 488), 96) != 0 ?
    (let qt = bslice_get_u64_le(b, 464) in
     let z = buf_set_byte(b, 41472 + i, 1) + bslice_put_u64_le(b, 49152 + qt * 8, i) + bslice_put_u64_le(b, 464, qt + 1) in
     b) : b;

effect(mmap)
fn inv_edge_step(b:int, e:int) -> int =
  let cur = bslice_get_u64_le(b, 472) in
  bslice_get_u64_le(b, 851968 + e * 8) != cur ? b :
  (let caller = bslice_get_u64_le(b, 786432 + e * 8) in
   buf_byte(b, 41472 + caller) != 0 ? b :
   (let qt = bslice_get_u64_le(b, 464) in
    let z = buf_set_byte(b, 41472 + caller, 1) +
            (qt < 2048 ? (bslice_put_u64_le(b, 49152 + qt * 8, caller) + bslice_put_u64_le(b, 464, qt + 1)) : 0) in
    b));

effect(mmap)
fn inv_bfs_step(b:int, _k:int) -> int =
  let qh = bslice_get_u64_le(b, 456) in
  let qt = bslice_get_u64_le(b, 464) in
  qh >= qt ? b :
  (let cur = bslice_get_u64_le(b, 49152 + qh * 8) in
   let z = bslice_put_u64_le(b, 456, qh + 1) + bslice_put_u64_le(b, 472, cur) in
   let ne = bslice_get_u64_le(b, 24) in
   (ne > 0) ? iterate(inv_edge_step, ne, b) : b);

effect(mmap)
fn compute_invalidation(b:int, sym_off_arg:int) -> int =
  let ns = bslice_get_u64_le(b, 16) in
  let z = bslice_put_u64_le(b, 456, 0) + bslice_put_u64_le(b, 464, 0) + bslice_put_u64_le(b, 488, sym_off_arg) in
  let b1 = (ns > 0) ? iterate(inv_zero_step, ns, b) : b in
  let b2 = ns > 0 ? iterate(inv_seed_step, ns, b1) : b1 in
  let b3 = ns > 0 ? iterate(inv_bfs_step, ns, b2) : b2 in
  bslice_get_u64_le(b3, 464);


effect(mmap, write)
fn emit_usage(b:int) -> int = e_str(b, 16451);

// ---- cmd_index ----
effect(mmap)
fn idx_row_step(b:int, i:int) -> int =
  let f = bslice_get_u64_le(b, 1768) in
  let so = sym_off(i) in
  bslice_get_u64_le(b, so + 136) != f ? b :
  (let st = bslice_get_u64_le(b, so + 112) in
   let se = bslice_get_u64_le(b, so + 128) in
   let b1 = o_str(b, file_off(f)) in
   let b2 = o_ch(b1, 9) in
   let b3 = o_str(b2, fsha_off(f)) in
   let b4 = o_ch(b3, 9) in
   let b5 = o_str(b4, so) in
   let b6 = o_ch(b5, 9) in
   let b7 = o_u64(b6, bslice_get_u64_le(b6, so + 96)) in
   let b8 = o_ch(b7, 9) in
   let b9 = o_u64(b8, bslice_get_u64_le(b8, so + 104)) in
   let b10 = o_ch(b9, 9) in
   let b11 = o_str(b10, so + 144) in
   let b12 = o_ch(b11, 9) in
   let b13 = o_bytes(b12, 2097152 + st, se - st) in
   o_ch(b13, 10));

effect(mmap, openat, fstat, read, close)
fn idx_file_step(b:int, f:int) -> int =
  let n = read_file(b, file_off(f), 2097152, 1048576) in
  ((let _w = bslice_put_u64_le(b, 1768, f) in n < 0)) ? b :
  (let ns = bslice_get_u64_le(b, 16) in
   ns > 0 ? iterate(idx_row_step, ns, b) : b);

effect(mmap)
fn idx_parse_args_step(b:int, _k:int) -> int =
  let i = bslice_get_u64_le(b, 2024) in
  let ac = cli_argc() in
  (i >= ac || bslice_get_u64_le(b, 480) != 0) ? b :
  (argv_eq(b, i, 18339) != 0 && i + 1 < ac ?
    (let b1 = copy_argv(b, i + 1, 2560) in
     (let _w = bslice_put_u64_le(b1, 2000, 2560) + bslice_put_u64_le(b1, 2024, i + 2) in b1)) :
    ((let _w = bslice_put_u64_le(b, 480, 2) in b)));

effect(mmap, openat, fstat, read, write, close, getdents64, lstat, fsync)
fn cmd_index(b:int, argi:int) -> int =
  let ac = cli_argc() in
  (ac - argi < 1) ? ((let _w = emit_usage(b) in 2)) :
  (let b1 = copy_argv(b, argi, 2304) in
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
        let b12 = o_ch(o_u64(o_str(b11, 16971), bslice_get_u64_le(b11, 24)), 10) in
        (let _w = o_flush(b12, 1) in 0))))));

// ---- cmd_query ----
effect(mmap)
fn q_list_step(b:int, i:int) -> int =
  let so = sym_off(i) in
  let b1 = o_ch(o_str(b, so), 9) in
  let b2 = o_ch(o_u64(b1, bslice_get_u64_le(b1, so + 96)), 9) in
  let b3 = o_ch(o_u64(b2, bslice_get_u64_le(b2, so + 104)), 9) in
  o_ch(o_str(b3, so + 144), 10);

effect(mmap)
fn q_dbytes_step(b:int, k:int) -> int =
  let cso = sym_off(bslice_get_u64_le(b, 40960 + k * 8)) in
  let sz = (bslice_get_u64_le(b, cso + 128) - bslice_get_u64_le(b, cso + 112)) + 1 in
  bslice_put_u64_le(b, 1904, bslice_get_u64_le(b, 1904) + sz);

effect(mmap)
fn q_deps_sig_step(b:int, k:int) -> int =
  let cso = sym_off(bslice_get_u64_le(b, 40960 + k * 8)) in
  let st = bslice_get_u64_le(b, cso + 112) in
  let se = bslice_get_u64_le(b, cso + 128) in
  o_ch(o_bytes(b, 2097152 + st, se - st), 10);

effect(mmap)
fn q_parse_args_step(b:int, _k:int) -> int =
  let i = bslice_get_u64_le(b, 2024) in
  let ac = cli_argc() in
  (i >= ac || bslice_get_u64_le(b, 480) != 0) ? b :
  (argv_eq(b, i, 18345) != 0 ? ((let _w = bslice_put_u64_le(b, 1912, 1) + bslice_put_u64_le(b, 2024, i + 1) in b)) :
  (argv_eq(b, i, 18351) != 0 ? ((let _w = bslice_put_u64_le(b, 1912, 2) + bslice_put_u64_le(b, 2024, i + 1) in b)) :
  (argv_eq(b, i, 18359) != 0 ? ((let _w = bslice_put_u64_le(b, 1912, 3) + bslice_put_u64_le(b, 2024, i + 1) in b)) :
  (argv_eq(b, i, 18371) != 0 ? ((let _w = bslice_put_u64_le(b, 1912, 4) + bslice_put_u64_le(b, 2024, i + 1) in b)) :
  (argv_eq(b, i, 18378) != 0 ? ((let _w = bslice_put_u64_le(b, 1912, 5) + bslice_put_u64_le(b, 2024, i + 1) in b)) :
  ((let _w = bslice_put_u64_le(b, 480, 2) in b)))))));

effect(mmap, openat, fstat, read, write, close)
fn cmd_query(b:int, argi:int) -> int =
  let ac = cli_argc() in
  (ac - argi < 2) ? ((let _w = emit_usage(b) in 2)) :
  (let b1 = copy_argv(copy_argv(b, argi, 2304), argi + 1, 2560) in
   let z0 = bslice_put_u64_le(b1, 1912, 0) + bslice_put_u64_le(b1, 2024, argi + 2) + bslice_put_u64_le(b1, 480, 0) in
   let b2 = iterate(q_parse_args_step, 32, b1) in
   bslice_get_u64_le(b2, 480) != 0 ? ((let _w = e_str(b2, 16573) in 2)) :
   (let fn_len = read_file(b2, 2304, 2097152, 1048576) in
    fn_len < 0 ? ((let _w = e_str(b2, 16696) in 1)) :
    (let b3 = sha256_hex_at(b2, 2097152, fn_len, 5632) in
     let b4 = parse_file_syms(b3, fn_len, 0, 0) in
     seq_at(b4, 2560, 18387, 16) != 0 ?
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
            (let t = o_ch(o_str(b6, so + 144), 9) in
             let t = o_ch(o_str(t, 5632), 9) in
             let t = o_ch(o_str(t, so), 9) in
             let t = o_ch(o_u64(t, bslice_get_u64_le(t, so + 96)), 45) in
             o_ch(o_u64(t, bslice_get_u64_le(t, so + 104)), 10)) :
          (mode == 2 ?
            (let t = o_str(o_str(b6, 16979), 2304) in
             let t = o_str(o_str(t, 16999), so) in
             let t = o_u64(o_str(t, 17008), bslice_get_u64_le(t, so + 96)) in
             let t = o_u64(o_ch(t, 45), bslice_get_u64_le(t, so + 104)) in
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
                        o_ch(o_bytes(b6, 2097152 + st_off, se_off - st_off), 10)) :
            (let t = o_str(o_str(b6, 17374), so) in
             let t = o_str(o_str(t, 17390), 2304) in
             let t = o_u64(o_ch(t, 58), bslice_get_u64_le(t, so + 96)) in
             let t = o_u64(o_ch(t, 45), bslice_get_u64_le(t, so + 104)) in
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
        (let _w = o_flush(b7, 1) in 0)))))));

// ---- cmd_deps ----
effect(mmap)
fn deps_fwd_step(b:int, k:int) -> int =
  let cso = sym_off(bslice_get_u64_le(b, 40960 + k * 8)) in
  bslice_get_u64_le(b, 1960) != 0 ?
    (let t = k > 0 ? o_ch(b, 44) : b in
     o_ch(o_str(o_ch(t, 34), cso), 34)) :
    o_ch(o_str(b, cso), 10);

effect(mmap)
fn deps_rev_hit_step(b:int, k:int) -> int =
  let z = bslice_get_u64_le(b, 40960 + k * 8) == bslice_get_u64_le(b, 1880) ? bslice_put_u64_le(b, 496, 1) : 0 in
  b;

effect(mmap)
fn deps_rev_step(b:int, s:int) -> int =
  s == bslice_get_u64_le(b, 1880) ? b :
  (let ns = bslice_get_u64_le(b, 16) in
   let nc = collect_direct_calls(b, s, 0, ns) in
   let b1 = (let _w = bslice_put_u64_le(b, 496, 0) in (nc > 0)) ? iterate(deps_rev_hit_step, nc, b) : b in
   bslice_get_u64_le(b1, 496) == 0 ? b1 :
   (let em = bslice_get_u64_le(b1, 1936) in
    let b2 = bslice_get_u64_le(b1, 1960) != 0 ?
      (let t = em > 0 ? o_ch(b1, 44) : b1 in
       o_ch(o_str(o_ch(t, 34), sym_off(s)), 34)) :
      o_ch(o_str(b1, sym_off(s)), 10) in
    (let _w = bslice_put_u64_le(b2, 1936, em + 1) in b2)));

effect(mmap)
fn deps_parse_args_step(b:int, _k:int) -> int =
  let i = bslice_get_u64_le(b, 2024) in
  let ac = cli_argc() in
  (i >= ac || bslice_get_u64_le(b, 480) != 0) ? b :
  (argv_eq(b, i, 18394) != 0 ? ((let _w = bslice_put_u64_le(b, 1968, 1) + bslice_put_u64_le(b, 2024, i + 1) in b)) :
  (argv_eq(b, i, 18371) != 0 ? ((let _w = bslice_put_u64_le(b, 1960, 1) + bslice_put_u64_le(b, 2024, i + 1) in b)) :
  ((let _w = bslice_put_u64_le(b, 480, 2) in b))));

effect(mmap, openat, fstat, read, write, close)
fn cmd_deps(b:int, argi:int) -> int =
  let ac = cli_argc() in
  (ac - argi < 2) ? ((let _w = emit_usage(b) in 2)) :
  (let b1 = copy_argv(copy_argv(b, argi, 2304), argi + 1, 2560) in
   let z0 = bslice_put_u64_le(b1, 1960, 0) + bslice_put_u64_le(b1, 1968, 0) + bslice_put_u64_le(b1, 2024, argi + 2) + bslice_put_u64_le(b1, 480, 0) in
   let b2 = iterate(deps_parse_args_step, 32, b1) in
   bslice_get_u64_le(b2, 480) != 0 ? ((let _w = e_str(b2, 16573) in 2)) :
   (let fn_len = read_file(b2, 2304, 2097152, 1048576) in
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
effect(mmap)
fn graph_emit_step(b:int, e:int) -> int =
  let a_so = sym_off(bslice_get_u64_le(b, 786432 + e * 8)) in
  let b_so = sym_off(bslice_get_u64_le(b, 851968 + e * 8)) in
  let from_off = bslice_get_u64_le(b, 2008) in
  (from_off != 0 && seq_at(b, a_so, from_off, 96) == 0) ? b :
  (let af = file_off(bslice_get_u64_le(b, a_so + 136)) in
   let bf = file_off(bslice_get_u64_le(b, b_so + 136)) in
   let em = bslice_get_u64_le(b, 1936) in
   let b1 = bslice_get_u64_le(b, 1960) != 0 ?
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
   (let _w = bslice_put_u64_le(b1, 1936, em + 1) in b1));

effect(mmap)
fn graph_parse_args_step(b:int, _k:int) -> int =
  let i = bslice_get_u64_le(b, 2024) in
  let ac = cli_argc() in
  (i >= ac || bslice_get_u64_le(b, 480) != 0) ? b :
  (argv_eq(b, i, 18404) != 0 && i + 1 < ac ?
    (let b1 = copy_argv(b, i + 1, 2560) in
     (let _w = bslice_put_u64_le(b1, 2008, 2560) + bslice_put_u64_le(b1, 2024, i + 2) in b1)) :
  (argv_eq(b, i, 18371) != 0 ? ((let _w = bslice_put_u64_le(b, 1960, 1) + bslice_put_u64_le(b, 2024, i + 1) in b)) :
  ((let _w = bslice_put_u64_le(b, 480, 2) in b))));

effect(mmap, openat, fstat, read, write, close, getdents64, lstat)
fn cmd_graph(b:int, argi:int) -> int =
  let ac = cli_argc() in
  (ac - argi < 1) ? ((let _w = emit_usage(b) in 2)) :
  (let b1 = copy_argv(b, argi, 2304) in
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
effect(mmap)
fn inv_emit_json(b:int, i:int) -> int =
  buf_byte(b, 41472 + i) == 0 ? b :
  (let so = sym_off(i) in
   let fo = file_off(bslice_get_u64_le(b, so + 136)) in
   let em = bslice_get_u64_le(b, 1936) in
   let t0 = em > 0 ? o_ch(b, 44) : b in
   let t1 = o_json_str(o_str(t0, 17754), fo, slen_at(t0, fo, 256)) in
   let t2 = o_str(o_str(t1, 17190), so) in
   let t3 = o_str(o_str(t2, 17296), so + 144) in
   let t4 = o_str(t3, 17705) in
   (let _w = bslice_put_u64_le(t4, 1936, em + 1) in t4));

effect(mmap)
fn inv_emit_tsv(b:int, i:int) -> int =
  buf_byte(b, 41472 + i) == 0 ? b :
  (let so = sym_off(i) in
   let fo = file_off(bslice_get_u64_le(b, so + 136)) in
   let t0 = o_str(b, fo) in
   let t1 = o_ch(t0, 9) in
   let t2 = o_str(t1, so) in
   let t3 = o_ch(t2, 9) in
   let t4 = o_str(t3, so + 144) in
   o_ch(t4, 10));

effect(mmap)
fn inv_parse_args_step(b:int, _k:int) -> int =
  let i = bslice_get_u64_le(b, 2024) in
  let ac = cli_argc() in
  (i >= ac || bslice_get_u64_le(b, 480) != 0) ? b :
  (argv_eq(b, i, 18371) != 0 ? ((let _w = bslice_put_u64_le(b, 1960, 1) + bslice_put_u64_le(b, 2024, i + 1) in b)) :
  ((let _w = bslice_put_u64_le(b, 480, 2) in b)));

effect(mmap, openat, fstat, read, write, close, getdents64, lstat)
fn cmd_invalidate(b:int, argi:int) -> int =
  let ac = cli_argc() in
  (ac - argi < 2) ? ((let _w = emit_usage(b) in 2)) :
  (let b1 = copy_argv(copy_argv(b, argi, 2304), argi + 1, 2560) in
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
effect(mmap)
fn repl_line_step(b:int, _k:int) -> int =
  let pos = bslice_get_u64_le(b, 120) in
  let n = bslice_get_u64_le(b, 144) in
  pos >= n ? b :
  (let ls = pos in
   let le = find_nl_gen(b, 3145728, pos, n) in
   let np = le < n ? (le + 1) : le in
   let z0 = bslice_put_u64_le(b, 120, np) in
   let has = line_has_fn_decl_at(b, 3145728, n, ls, le, 5376, 96) in
   (has != 0 && seq_at(b, 5376, 2560, 96) != 0) ? ((let _w = bslice_put_u64_le(b, 2032, 1) in b)) : b);

effect(mmap)
fn repl_trim_end_step(b:int, _k:int) -> int =
  let end = bslice_get_u64_le(b, 232) in
  end == 0 ? b :
  (let c = buf_byte(b, 3145728 + end - 1) in
   (c == 10 || c == 13 || c == 32 || c == 9) ? ((let _w = bslice_put_u64_le(b, 232, end - 1) in b)) : b);

effect(mmap)
fn repl_ls_step(b:int, _k:int) -> int =
  let ls = bslice_get_u64_le(b, 192) in
  (ls > 0 && buf_byte(b, 3145728 + ls - 1) != 10) ? ((let _w = bslice_put_u64_le(b, 192, ls - 1) in b)) : b;

effect(mmap)
fn repl_valid(b:int, rn:int) -> int =
  let z = bslice_put_u64_le(b, 120, 0) + bslice_put_u64_le(b, 144, rn) + bslice_put_u64_le(b, 2032, 0) in
  let b1 = (rn > 0) ? iterate(repl_line_step, 8192, b) : b in
  bslice_get_u64_le(b1, 2032) == 0 ? 0 :
  (let b2 = (let _w = bslice_put_u64_le(b1, 232, rn) in iterate(repl_trim_end_step, rn, b1)) in
   let end = bslice_get_u64_le(b2, 232) in
   end == 0 ? 0 :
   (let b3 = (let _w = bslice_put_u64_le(b2, 192, end) in iterate(repl_ls_step, end, b2)) in
    line_ends_with_semi_at(b3, 3145728, bslice_get_u64_le(b3, 192), end)));

effect(mmap)
fn patch_parse_args_step(b:int, _k:int) -> int =
  let i = bslice_get_u64_le(b, 2024) in
  let ac = cli_argc() in
  (i >= ac || bslice_get_u64_le(b, 480) != 0) ? b :
  (argv_eq(b, i, 18411) != 0 ? ((let _w = bslice_put_u64_le(b, 1944, 1) + bslice_put_u64_le(b, 2024, i + 1) in b)) :
  (argv_eq(b, i, 18421) != 0 ? ((let _w = bslice_put_u64_le(b, 1952, 1) + bslice_put_u64_le(b, 2024, i + 1) in b)) :
  (argv_eq(b, i, 18430) != 0 && i + 1 < ac ?
    (let b1 = copy_argv(b, i + 1, 3072) in ((let _w = bslice_put_u64_le(b1, 1976, 3072) + bslice_put_u64_le(b1, 2024, i + 2) in b1))) :
  (argv_eq(b, i, 18446) != 0 && i + 1 < ac ?
    (let b1 = copy_argv(b, i + 1, 3328) in ((let _w = bslice_put_u64_le(b1, 1984, 3328) + bslice_put_u64_le(b1, 2024, i + 2) in b1))) :
  (argv_eq(b, i, 18467) != 0 && i + 1 < ac ?
    (let b1 = copy_argv(b, i + 1, 3584) in ((let _w = bslice_put_u64_le(b1, 1992, 3584) + bslice_put_u64_le(b1, 2024, i + 2) in b1))) :
  ((let _w = bslice_put_u64_le(b, 480, 2) in b)))))));

effect(mmap)
fn append_pid_at(b:int, dst:int, pid:int) -> int =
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

effect(mmap)
fn pid_rev_step(b:int, i:int) -> int =
  let cnt = bslice_get_u64_le(b, 488) in
  let dst = bslice_get_u64_le(b, 496) in
  buf_set_byte(b, dst + i, buf_byte(b, 6016 + cnt - 1 - i));

effect(mmap, openat, fstat, read, write, close, fsync, rename, unlink, getpid, getdents64, lstat)
fn cmd_patch(b:int, argi:int) -> int =
  let ac = cli_argc() in
  (ac - argi < 3) ? ((let _w = emit_usage(b) in 2)) :
  (let b1 = copy_argv(copy_argv(copy_argv(b, argi, 2304), argi + 1, 2560), argi + 2, 2816) in
   let z0 = bslice_put_u64_le(b1, 1944, 0) + bslice_put_u64_le(b1, 1952, 0) + bslice_put_u64_le(b1, 1976, 0) +
            bslice_put_u64_le(b1, 1984, 0) + bslice_put_u64_le(b1, 1992, 0) + bslice_put_u64_le(b1, 2024, argi + 3) + bslice_put_u64_le(b1, 480, 0) in
   let b2 = iterate(patch_parse_args_step, 32, b1) in
   bslice_get_u64_le(b2, 480) != 0 ? ((let _w = e_str(b2, 16573) in 2)) :
   (valid_sym_name(b2, 2560) == 0 ? ((let _w = e_str(b2, 16735) in 2)) :
    (let fn_len = read_file(b2, 2304, 2097152, 1048576) in
     fn_len < 0 ? ((let _w = e_str(b2, 16696) in 1)) :
     (let b3 = sha256_hex_at(b2, 2097152, fn_len, 5632) in
      let b4 = parse_file_syms(b3, fn_len, 0, 0) in
      find_sym_unique(b4, 2560) == 0 ? ((let _w = e_str(b4, 16779) in 1)) :
      (let idx = bslice_get_u64_le(b4, 1880) in
       let so = sym_off(idx) in
       let exp_file = bslice_get_u64_le(b4, 1984) in
       (exp_file != 0 && seq_at(b4, 5632, exp_file, 65) == 0) ?
         (let t = o_str(o_str(o_reset(b4), 17764), exp_file) in
          let t = o_str(o_str(t, 17883), 5632) in
          let t = o_ch(o_str(o_str(t, 17892), 2304), 10) in
          (let _w = o_flush(t, 2) in 3)) :
       (let exp_sym = bslice_get_u64_le(b4, 1976) in
        (exp_sym != 0 && seq_at(b4, so + 144, exp_sym, 65) == 0) ?
          (let t = o_str(o_str(o_reset(b4), 17818), 2560) in
           let t = o_str(o_str(t, 17872), exp_sym) in
           let t = o_str(o_str(t, 17883), so + 144) in
           let t = o_ch(o_str(o_str(t, 17892), 2304), 10) in
           (let _w = o_flush(t, 2) in 3)) :
        (let rn = (buf_byte(b4, 2816) == 45 && buf_byte(b4, 2817) == 0) ?
           read_file_fd(b4, 0, 3145728, 262144) : read_file(b4, 2816, 3145728, 262144) in
         rn < 0 ? ((let _w = e_str(b4, 17899) in 1)) :
         (repl_valid(b4, rn) == 0 ? ((let _w = e_str(b4, 17938) in 1)) :
          (bslice_get_u64_le(b4, 1944) != 0 ?
            (let t = o_str(o_str(o_reset(b4), 17975), 2304) in
             let t = o_str(o_str(t, 16999), 2560) in
             let t = o_u64(o_str(t, 17008), bslice_get_u64_le(t, so + 96)) in
             let t = o_u64(o_ch(t, 45), bslice_get_u64_le(t, so + 104)) in
             let t = o_str(o_str(t, 18243), so + 144) in
             let t = o_ch(o_str(o_str(t, 18282), 5632), 10) in
             (let _w = o_flush(t, 1) in 0)) :
           (let b5 = scopy_at(b4, 5888, so + 144, 65) in
            let st_off = bslice_get_u64_le(b5, so + 112) in
            let en_off = bslice_get_u64_le(b5, so + 120) in
            let bak_err = bslice_get_u64_le(b5, 1952) == 0 ? 0 :
              (let fl = slen_at(b5, 2304, 256) in
               fl + 5 >= 256 ? 0 :
               (let b_b = scopy_at(b5, 4608, 2304, 256) in
                let zb = buf_set_byte(b_b, 4608 + fl, 46) + buf_set_byte(b_b, 4608 + fl + 1, 98) +
                         buf_set_byte(b_b, 4608 + fl + 2, 97) + buf_set_byte(b_b, 4608 + fl + 3, 107) +
                         buf_set_byte(b_b, 4608 + fl + 4, 0) in
                let bfd = sys_openat(0 - 100, b_b + 4608, 655937, 420) in
                bfd < 0 ? 0 :
                (let bw = write_all(b_b, bfd, 2097152, fn_len) in
                 let bs = bw >= 0 ? sys_fsync(bfd) : (0 - 1) in
                 let bc = sys_close(bfd) in
                 (bw < 0 || bs < 0 || bc < 0) ? (sys_unlink(b_b + 4608) >= (0 - 1000000) ? 1 : 1) : 0))) in
            bak_err != 0 ? ((let _w = e_str(b5, 17998) in 1)) :
            (let fl = slen_at(b5, 2304, 256) in
             let b6 = scopy_at(b5, 4096, 2304, 256) in
             let zt = buf_set_byte(b6, 4096 + fl, 46) + buf_set_byte(b6, 4096 + fl + 1, 103) +
                      buf_set_byte(b6, 4096 + fl + 2, 115) + buf_set_byte(b6, 4096 + fl + 3, 112) +
                      buf_set_byte(b6, 4096 + fl + 4, 46) in
             let b7 = append_pid_at(b6, 4096 + fl + 5, sys_getpid()) in
             let ul0 = sys_unlink(b7 + 4096) in
             let tfd = ul0 >= (0 - 1000000) ? sys_openat(0 - 100, b7 + 4096, 655553, 420) : (0 - 1) in
             tfd < 0 ? ((let _w = e_str(b7, 18046) in 1)) :
             (let w1 = st_off > 0 ? write_all(b7, tfd, 2097152, st_off) : 0 in
              let w2 = w1 >= 0 ? write_all(b7, tfd, 3145728, rn) : (0 - 1) in
              let w3 = (w2 >= 0 && en_off < fn_len) ? write_all(b7, tfd, 2097152 + en_off, fn_len - en_off) : (w2 >= 0 ? 0 : (0 - 1)) in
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
              (let an = read_file(b7, 2304, 2097152, 1048576) in
               let b8 = sha256_hex_at(b7, 2097152, an > 0 ? an : 0, 5760) in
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
                  let tt = o_u64(o_ch(tt, 45), bslice_get_u64_le(tt, aso + 104)) in
                  let tt = o_str(o_str(tt, 18243), 5888) in
                  o_str(o_str(tt, 18263), aso + 144)) : t in
               let t = o_str(o_str(t, 18282), 5632) in
               let t = o_str(o_str(t, 18300), 5760) in
               let t = inv_dir != 0 ? o_u64(o_str(t, 18317), inv_cnt) : t in
               let t = o_ch(t, 10) in
               (let _w = o_flush(t, 1) in 0)))))))))))))))));

// ---- main ----
effect(mmap, openat, fstat, read, write, close, getdents64, lstat, fsync, rename, unlink, getpid)
fn main() -> int =
  let b0 = sys_mmap_rw(4194304) in
  let b = init_pool(b0) in
  let ac = cli_argc() in
  let b1 = (ac >= 3 && argv_eq(b, 1, 18484) != 0) ?
    (let bk = copy_argv(b, 2, 3840) in ((let _w = bslice_put_u64_le(bk, 2016, 3840) + bslice_put_u64_le(bk, 2024, 3) in bk))) :
    ((let _w = bslice_put_u64_le(b, 2016, 0) + bslice_put_u64_le(b, 2024, 1) in b)) in
  let argi = bslice_get_u64_le(b1, 2024) in
  argi >= ac ? ((let _w = emit_usage(b1) in 0)) :
  (argv_eq(b1, argi, 18493) != 0 ? cmd_index(b1, argi + 1) :
  (argv_eq(b1, argi, 18499) != 0 ? cmd_query(b1, argi + 1) :
  (argv_eq(b1, argi, 18505) != 0 ? cmd_deps(b1, argi + 1) :
  (argv_eq(b1, argi, 18510) != 0 ? cmd_graph(b1, argi + 1) :
  (argv_eq(b1, argi, 18516) != 0 ? cmd_invalidate(b1, argi + 1) :
  (argv_eq(b1, argi, 18527) != 0 ? cmd_patch(b1, argi + 1) :
  ((argv_eq(b1, argi, 18533) != 0 || argv_eq(b1, argi, 18538) != 0 || argv_eq(b1, argi, 18541) != 0) ?
    ((let _w = emit_usage(b1) in 0)) :
    ((let _w = e_str(b1, 16530) in 2)))))))));
