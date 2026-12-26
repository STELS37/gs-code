import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"
import "std/slice.gs"
import "std/hash_io.gs"

// Pure-GS ABI v2 zero-libc Release Checksum Seal (replaces scripts/gs-release-check.sh subprocess loop).
// Modes:
//   gs_release_seal.elf [--root <repo>]
//   gs_release_seal.elf --sums <dir>
//   gs_release_seal.elf --sha256 <file>
// Buffer layout inside sys_mmap_rw(2097152):
//   b +      0 ..    4095 : SHA-256 ctx (0..31=h0..h7, 32..63=len/blk? No: 0..31=H[0..7], 32..95=block[64],
//                           96..103=total_bits, 104..111=blen, 240..303=hex64, 320..575=K[0..63], 640..895=W[0..63])
//   b +   4096 ..    4351 : stat buf (256 B)
//   b +   8448 ..    8719 : u64 slots:
//                           8448=hash_fd, 8456=hash_rem,
//                           8464=total_files, 8472=fail_cnt,
//                           8480=seal_len, 8488=dir_count, 8496=dir_elfs,
//                           8504=s1s5_ok, 8512=bench_elfs, 8520=bench_files,
//                           8528=contracts_ok, 8536=contracts_total,
//                           8544=sub_ok, 8552=sub_total,
//                           8560=sums_len, 8568=sums_pos,
//                           8576=dents_n, 8584=dents_pos,
//                           8592=sub_cnt, 8600=sort_i
//   b +   8720 ..    9231 : root_path (512 B)
//   b +   9232 ..    9743 : cur_dir (512 B, relative to root)
//   b +   9744 ..   10255 : full_dir (512 B)
//   b +  10256 ..   10767 : full_path (512 B)
//   b +  10768 ..   11279 : entry_rel (512 B)
//   b +  11280 ..   11535 : exp_hex (256 B)
//   b +  11536 ..   11791 : tmp_name (256 B)
//   b +  11792 ..   12047 : label_buf (256 B)
//   b +  16384 ..   32767 : getdents64 buf (16384 B)
//   b +  32768 ..   98303 : streaming read chunk buf (65536 B)
//   b +  98304 ..  229375 : SHA256SUMS file buf (131072 B)
//   b + 262144 ..  524287 : seal lines buf (262144 B)
//   b + 524288 ..  540671 : sorted subsystem names (256 * 64 = 16384 B)

// SHA-256 compressor & zero-copy 64B feeder reused from:
//   selfhost-pure-gs/src-clusters/shared_sha256_pure.gs + std/hash_io.gs

// ---- String / Path helpers ----
effect(mmap)
/// Strips trailing '/' characters from path buffer p of length len.
fn trim_slash(p:int, len:int) -> int =
  (len > 1 && buf_byte(p, len - 1) == 47) ? len - 1 : len;

effect(mmap)
/// Joins NUL-terminated paths a and b with '/' into destination buffer dst.
fn w22_gs_release_seal_5bb55a_join_into(dst:int, a:int, b:int) -> int =
  let la = trim_slash(a, bslice_cstr_len(a, 512)) in
  let lb = bslice_cstr_len(b, 512) in
  let ns = (la == 1 && buf_byte(a, 0) == 47) ? 0 : 1 in
  (la + ns + lb + 1 > 511) ? (0 - 1) :
  let _0 = bslice_copy_n(dst, 0, a, 0, la) in
  let _1 = ns == 1 ? buf_set_byte(dst, la, 47) : 0 in
  let _2 = bslice_copy_n(dst + la + ns, 0, b, 0, lb) in
  let _3 = buf_set_byte(dst + la + ns + lb, 0, 0) in
  (_0+_1+_2+_3) >= 0 ? (la + ns + lb) : (0 - 1);

effect(mmap)
/// Compares one byte pair and clears equality state on mismatch.
fn w22_gs_release_seal_5bb55a_eq_bytes_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 : (buf_byte(b, i) == buf_byte(b + 240, i) ? 1 : 0);

effect(mmap)
/// Returns 1 if n-byte path p ends with the ".elf" extension.
fn w22_gs_release_seal_5bb55a_ends_with_elf(p:int, n:int) -> int =
  (n >= 4 && buf_byte(p, n - 4) == 46 && buf_byte(p, n - 3) == 101 &&
   buf_byte(p, n - 2) == 108 && buf_byte(p, n - 1) == 102) ? 1 : 0;

// ---- Streaming file SHA-256 -> hex64 at b+240 ----
effect(openat, read, close, mmap)
/// Reads one file chunk and feeds it into the streaming SHA-256 context.
fn hash_chunk_step(acc:int, i:int, b:int) -> int =
  acc != 0 ? acc :
  let rem = rd_u64_le(b, 8456) in
  rem == 0 ? 1 :
  let want = rem < 65536 ? rem : 65536 in
  let fd = rd_u64_le(b, 8448) in
  let got = sys_read(fd, b + 32768, want) in
  got <= 0 ? 2 :
  let _u = sha256_feed_fast(b, b + 32768, got) in
  let _r = wr_u64_le(b + (_u & 0), 8456, rem - got) in
  (_u + _r) & 0;

effect(openat, read, close, mmap)
/// Computes lowercase SHA-256 hex digest of file path using buffer b.
fn sha256_file_hex(b:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? 0 :
  let fst = sys_fstat(fd, b + 4096) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let okm = (fst == 0 && (mode / 4096) % 16 == 8) ? 1 : 0 in
  okm == 0 ? (let _c = sys_close(fd) in 0 + (_c & 0)) :
  let _si = s256_init(b) in
  let _wf = wr_u64_le(b + (_si & 0), 8448, fd) in
  let _wr = wr_u64_le(b + (_wf & 0), 8456, sz) in
  let b1 = b + ((_si + _wf + _wr) & 0) in
  let st = sz == 0 ? 1 : iterate(hash_chunk_step, 16384, 0, b1) in
  let _cl = sys_close(fd + (st & 0)) in
  (st == 1 && _cl == 0) ? (let _fx = s256_final_hex(b1 + (_cl & 0)) in 1 + (_fx & 0)) : 0;

// ---- Append canonical line "<hex64>  <full_path>\n" to seal buf (b + 262144) ----
effect(mmap)
/// Appends a "<sha256>  <path>" seal manifest line for path.
fn append_seal_line(b:int, path:int) -> int =
  let plen = bslice_cstr_len(path, 512) in
  let slen = rd_u64_le(b, 8480) in
  (slen + 64 + 2 + plen + 1 > 262140) ? (0 - 1) :
  let _0 = bslice_copy_n(b + 262144 + slen, 0, b + 240, 0, 64) in
  let _1 = buf_set_byte(b + 262144 + slen, 64, 32) in
  let _2 = buf_set_byte(b + 262144 + slen, 65, 32) in
  let _3 = bslice_copy_n(b + 262144 + slen + 66, 0, path, 0, plen) in
  let _4 = buf_set_byte(b + 262144 + slen + 66 + plen, 0, 10) in
  wr_u64_le(b + ((_0+_1+_2+_3+_4) & 0), 8480, slen + 67 + plen);

effect(openat, read, close, write, mmap)
/// Hashes and verifies one bootstrap stage artifact at name_off.
fn check_s1s5_one(b:int, name_off:int) -> int =
  let _jd = w22_gs_release_seal_5bb55a_join_into(b + 10256, b + 8720, name_off) in
  _jd < 0 ? wr_u64_le(b, 8472, rd_u64_le(b, 8472) + 1) :
  sha256_file_hex(b, b + 10256) == 0 ?
    (let _wf = wr_u64_le(b, 8472, rd_u64_le(b, 8472) + 1) in
     let _w0 = sys_write(1, "GS_RELEASE_SEAL_S1_S5=MISSING path=", 35) in
     let _w1 = sys_write(1, b + 10256, bslice_cstr_len(b + 10256, 512)) in
     let _w2 = sys_write(1, "\n", 1) in (_wf+_w0+_w1+_w2) & 0) :
  let _as = append_seal_line(b, name_off) in
  let _ok = wr_u64_le(b + (_as & 0), 8504, rd_u64_le(b + (_as & 0), 8504) + 1) in
  let _tf = wr_u64_le(b + (_ok & 0), 8464, rd_u64_le(b + (_ok & 0), 8464) + 1) in
  _tf & 0;

// ---- Read SHA256SUMS file into b+98304 (max 131071 B) ----
effect(openat, read, close, mmap)
/// Reads a SHA256SUMS manifest file into buffer b.
fn read_sums_file(b:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? (0 - 1) :
  let fst = sys_fstat(fd, b + 4096) in
  let mode = fst == 0 ? rd_u32_le(b, 4096 + 24) : 0 in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let okm = (fst == 0 && (mode / 4096) % 16 == 8 && sz < 131072) ? 1 : 0 in
  okm == 0 ? (let _c = sys_close(fd) in (0 - 1) + (_c & 0)) :
  let got = sz == 0 ? 0 : sys_read(fd, b + 98304, sz) in
  let _cl = sys_close(fd + (got & 0)) in
  (got == sz && _cl == 0) ? (let _z = buf_set_byte(b, 98304 + got, 0) in got + (_z & 0)) : (0 - 1);

effect(mmap)
/// Scans forward for the next newline byte inside manifest buffer p.
fn w22_gs_release_seal_5bb55a_find_nl_step(acc:int, i:int, p:int) -> int =
  acc >= 0 ? acc : (buf_byte(p, i) == 10 ? i : acc);

effect(mmap)
/// Validates one byte in a 64-character lowercase hex digest.
fn is_hex64_at_step(acc:int, i:int, p:int) -> int =
  acc == 0 ? 0 :
  let c = buf_byte(p, i) in
  ((c >= 48 && c <= 57) || (c >= 97 && c <= 102) || (c >= 65 && c <= 70)) ? 1 : 0;

effect(mmap)
/// Compares one byte of two 64-character hex digests.
fn w22_gs_release_seal_5bb55a_cmp_hex64_step(acc:int, i:int, b:int) -> int =
  acc == 0 ? 0 :
  let e0 = buf_byte(b, 11280 + i) in
  let e = (e0 >= 65 && e0 <= 70) ? e0 + 32 : e0 in
  e == buf_byte(b, 240 + i) ? 1 : 0;

// ---- Verify one SHA256SUMS line ----
effect(openat, read, close, write, mmap)
/// Parses and verifies one SHA256SUMS line against its file on disk.
fn w22_gs_release_seal_5bb55a_sums_line_step(acc:int, i:int, b:int) -> int =
  acc != 0 ? acc :
  let len = rd_u64_le(b, 8560) in
  let pos = rd_u64_le(b, 8568) in
  pos >= len ? 1 :
  let rem = len - pos in
  let nl_off = iterate(w22_gs_release_seal_5bb55a_find_nl_step, rem, 0 - 1, b + 98304 + pos) in
  let llen = nl_off < 0 ? rem : nl_off in
  let next_p = nl_off < 0 ? len : (pos + nl_off + 1) in
  let _wp = wr_u64_le(b, 8568, next_p) in
  let b0 = b + (_wp & 0) in
  let l0 = (llen > 0 && buf_byte(b0, 98304 + pos + llen - 1) == 13) ? llen - 1 : llen in
  (l0 == 0 || buf_byte(b0, 98304 + pos) == 35) ? 0 :
  (l0 < 67 || iterate(is_hex64_at_step, 64, 1, b0 + 98304 + pos) == 0 ||
   buf_byte(b0, 98304 + pos + 64) != 32) ?
    (let _wf = wr_u64_le(b0, 8472, rd_u64_le(b0, 8472) + 1) in _wf & 0) :
  let _ce = bslice_copy_n(b0 + 11280, 0, b0 + 98304 + pos, 0, 64) in
  let _ze = buf_set_byte(b0 + 11280, 64, 0) in
  let pskip = (buf_byte(b0, 98304 + pos + 65) == 32 || buf_byte(b0, 98304 + pos + 65) == 42) ? 66 : 65 in
  let plen = l0 - pskip in
  (plen <= 0 || plen >= 510) ?
    (let _wf = wr_u64_le(b0, 8472, rd_u64_le(b0, 8472) + 1) in _wf & 0) :
  let _cp = bslice_copy_n(b0 + 10768, 0, b0 + 98304 + pos + pskip, 0, plen) in
  let _zp = buf_set_byte(b0 + 10768, plen, 0) in
  let b1 = b0 + ((_ce + _ze + _cp + _zp) & 0) in
  let _jp = w22_gs_release_seal_5bb55a_join_into(b1 + 10256, b1 + 9744, b1 + 10768) in
  _jp < 0 ? (let _wf = wr_u64_le(b1, 8472, rd_u64_le(b1, 8472) + 1) in _wf & 0) :
  sha256_file_hex(b1, b1 + 10256) == 0 ?
    (let _wf = wr_u64_le(b1, 8472, rd_u64_le(b1, 8472) + 1) in
     let _w0 = sys_write(1, "GS_RELEASE_SEAL_FILE=MISSING path=", 34) in
     let _w1 = sys_write(1, b1 + 10256, bslice_cstr_len(b1 + 10256, 512)) in
     let _w2 = sys_write(1, "\n", 1) in (_wf+_w0+_w1+_w2) & 0) :
  iterate(w22_gs_release_seal_5bb55a_cmp_hex64_step, 64, 1, b1) == 0 ?
    (let _wf = wr_u64_le(b1, 8472, rd_u64_le(b1, 8472) + 1) in
     let _w0 = sys_write(1, "GS_RELEASE_SEAL_FILE=MISMATCH path=", 35) in
     let _w1 = sys_write(1, b1 + 10256, bslice_cstr_len(b1 + 10256, 512)) in
     let _w2 = sys_write(1, "\n", 1) in (_wf+_w0+_w1+_w2) & 0) :
  let _jr = w22_gs_release_seal_5bb55a_join_into(b1 + 10256, b1 + 9232, b1 + 10768) in
  let _as = append_seal_line(b1 + (_jr & 0), b1 + 10256) in
  let _dc = wr_u64_le(b1 + (_as & 0), 8488, rd_u64_le(b1 + (_as & 0), 8488) + 1) in
  let _de = w22_gs_release_seal_5bb55a_ends_with_elf(b1 + 10768, plen) == 1 ?
    wr_u64_le(b1 + (_dc & 0), 8496, rd_u64_le(b1 + (_dc & 0), 8496) + 1) : 0 in
  (_as + _dc + _de) & 0;

// ---- Verify <full_dir>/<sums_name> ----
effect(openat, read, close, write, mmap)
/// Verifies all checksum entries listed in manifest sname under current directory.
fn verify_dir_sums_named(b:int, sname:int) -> int =
  let _js = w22_gs_release_seal_5bb55a_join_into(b + 10256, b + 9744, sname) in
  let sz = _js >= 0 ? read_sums_file(b, b + 10256) : (0 - 1) in
  sz < 0 ?
    (let _wf = wr_u64_le(b, 8472, rd_u64_le(b, 8472) + 1) in
     let _w0 = sys_write(1, "GS_RELEASE_SEAL_DIR=MISSING dir=", 32) in
     let _w1 = sys_write(1, b + 9744, bslice_cstr_len(b + 9744, 512)) in
     let _w2 = sys_write(1, "\n", 1) in 0 + ((_wf+_w0+_w1+_w2) & 0)) :
  let _dc = wr_u64_le(b, 8488, 0) in
  let _de = wr_u64_le(b, 8496, 0) in
  let _sl = wr_u64_le(b, 8560, sz) in
  let _sp = wr_u64_le(b, 8568, 0) in
  let _it = iterate(w22_gs_release_seal_5bb55a_sums_line_step, 4096, 0, b + ((_dc+_de+_sl+_sp) & 0)) in
  let b1 = b + (_it & 0) in
  let cnt = rd_u64_le(b1, 8488) in
  cnt == 0 ?
    (let _wf = wr_u64_le(b1, 8472, rd_u64_le(b1, 8472) + 1) in 0 + (_wf & 0)) :
  let _tf = wr_u64_le(b1, 8464, rd_u64_le(b1, 8464) + cnt) in
  1 + (_tf & 0);

// ---- Verify <root>/<cur_dir>/SHA256SUMS (or absolute <full_dir>/SHA256SUMS) ----
effect(openat, read, close, write, mmap)
/// Verifies SHA256SUMS inside the staged absolute directory path in b.
fn verify_dir_sums_abs(b:int) -> int =
  let _s0 = buf_set_byte(b + 11536, 0, 83) in let _s1 = buf_set_byte(b + 11536, 1, 72) in
  let _s2 = buf_set_byte(b + 11536, 2, 65) in let _s3 = buf_set_byte(b + 11536, 3, 50) in
  let _s4 = buf_set_byte(b + 11536, 4, 53) in let _s5 = buf_set_byte(b + 11536, 5, 54) in
  let _s6 = buf_set_byte(b + 11536, 6, 83) in let _s7 = buf_set_byte(b + 11536, 7, 85) in
  let _s8 = buf_set_byte(b + 11536, 8, 77) in let _s9 = buf_set_byte(b + 11536, 9, 83) in
  let _sa = buf_set_byte(b + 11536, 10, 0) in
  verify_dir_sums_named(b + ((_s0+_s1+_s2+_s3+_s4+_s5+_s6+_s7+_s8+_s9+_sa) & 0), b + 11536);

effect(openat, read, close, write, mmap)
/// Verifies SHA256SUMS inside repository-relative directory rel.
fn verify_rel_dir(b:int, rel:int) -> int =
  let rl = bslice_cstr_len(rel, 512) in
  let _cr = bslice_copy_n(b + 9232, 0, rel, 0, rl) in
  let _zr = buf_set_byte(b + 9232, rl, 0) in
  let _j = w22_gs_release_seal_5bb55a_join_into(b + 9744, b + 8720, rel) in
  _j < 0 ? 0 : verify_dir_sums_abs(b + ((_cr + _zr + _j) & 0));

// ---- Write string helpers for fixed paths ----
effect(mmap)
/// Writes up to 8 literal ASCII bytes at dst+off for fixed string staging.
fn set_str_at(dst:int, off:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  let _0 = buf_set_byte(dst, off, c0) in let _1 = buf_set_byte(dst, off + 1, c1) in
  let _2 = buf_set_byte(dst, off + 2, c2) in let _3 = buf_set_byte(dst, off + 3, c3) in
  let _4 = buf_set_byte(dst, off + 4, c4) in let _5 = buf_set_byte(dst, off + 5, c5) in
  let _6 = buf_set_byte(dst, off + 6, c6) in let _7 = buf_set_byte(dst, off + 7, c7) in
  (_0+_1+_2+_3+_4+_5+_6+_7) & 0;

// ---- Discover & lexicographically sort selfhost-pure-gs/subsystems/*/SHA256SUMS ----
effect(mmap)
/// Compares one byte pair of two subsystem directory names for sorting.
fn cmp_sub_names_step(acc:int, i:int, b:int) -> int =
  // acc: bits 0..15=a_idx, bits 16..31=b_idx, bits 32..33=res(0=eq,1=lt,2=gt)
  ((acc >> 32) & 3) != 0 ? acc :
  let ai = acc & 65535 in
  let bi = (acc >> 16) & 65535 in
  let ca0 = buf_byte(b, 524288 + ai * 64 + i) in
  let cb0 = buf_byte(b, 524288 + bi * 64 + i) in
  let ca = ca0 == 0 ? 47 : ca0 in
  let cb = cb0 == 0 ? 47 : cb0 in
  ca == cb ? acc :
  ca < cb ? (acc | (1 << 32)) : (acc | (2 << 32));

effect(mmap)
/// Swaps one byte pair while exchanging two subsystem table entries.
fn swap_sub_step(acc:int, i:int, b:int) -> int =
  let ai = acc & 65535 in
  let bi = (acc >> 16) & 65535 in
  let oa = 524288 + ai * 64 + i in
  let ob = 524288 + bi * 64 + i in
  let va = buf_byte(b, oa) in
  let vb = buf_byte(b, ob) in
  let _0 = buf_set_byte(b, oa, vb) in
  let _1 = buf_set_byte(b, ob, va) in
  acc + ((_0 + _1) & 0);

effect(mmap)
/// Performs one inner comparison/swap pass over subsystem directory names.
fn w22_gs_release_seal_5bb55a_sort_inner_step(acc:int, j:int, b:int) -> int =
  let n = rd_u64_le(b, 8592) in
  let si = rd_u64_le(b, 8600) in
  let jj = si + 1 + j in
  jj >= n ? acc :
  let cmp = iterate(cmp_sub_names_step, 64, si | (jj << 16), b) in
  ((cmp >> 32) & 3) == 2 ?
    (let _sw = iterate(swap_sub_step, 64, si | (jj << 16), b) in acc + (_sw & 0)) :
    acc;

effect(mmap)
/// Performs one outer sorting pass over subsystem directory names.
fn w22_gs_release_seal_5bb55a_sort_outer_step(acc:int, i:int, b:int) -> int =
  let n = rd_u64_le(b, 8592) in
  i >= n ? acc :
  let _wi = wr_u64_le(b, 8600, i) in
  let _in = iterate(w22_gs_release_seal_5bb55a_sort_inner_step, n - i, 0, b + (_wi & 0)) in
  acc + ((_wi + _in) & 0);

effect(openat, read, close, mmap)
/// Returns 1 if file at path exists and opens read-only.
fn w22_gs_release_seal_5bb55a_file_exists(b:int, path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? 0 : (let _c = sys_close(fd) in 1 + (_c & 0));

effect(openat, read, close, mmap)
/// Processes one directory entry record while enumerating subsystems.
fn sub_dent_step(acc:int, i:int, b:int) -> int =
  let nr = rd_u64_le(b, 8576) in
  let pos = rd_u64_le(b, 8584) in
  pos >= nr ? acc :
  let reclen = rd_u16_le(b, 16384 + pos + 16) in
  (reclen < 20 || pos + reclen > nr) ? (let _w = wr_u64_le(b, 8584, nr) in acc + (_w & 0)) :
  let dtype = buf_byte(b, 16384 + pos + 18) in
  let np = b + 16384 + pos + 19 in
  let _wp = wr_u64_le(b, 8584, pos + reclen) in
  let is_dot = (buf_byte(np, 0) == 46 && (buf_byte(np, 1) == 0 || (buf_byte(np, 1) == 46 && buf_byte(np, 2) == 0))) ? 1 : 0 in
  (is_dot == 1 || (dtype != 4 && dtype != 0)) ? (acc + (_wp & 0)) :
  let nlen = bslice_cstr_len(np, 512) in
  let cnt = rd_u64_le(b + (_wp & 0), 8592) in
  (nlen == 0 || nlen >= 63 || cnt >= 256) ? (acc + (_wp & 0)) :
  // Check <root>/selfhost-pure-gs/subsystems/<name>/SHA256SUMS exists
  let _cn = bslice_copy_n(b + 11536, 0, np, 0, nlen) in
  let _zn = buf_set_byte(b + 11536, nlen, 0) in
  let _j1 = w22_gs_release_seal_5bb55a_join_into(b + 9744, b + 9232, b + 11536 + ((_cn + _zn) & 0)) in
  let _s0 = set_str_at(b + 10768, 0, 83, 72, 65, 50, 53, 54, 83, 85) in
  let _s1 = buf_set_byte(b + 10768, 8, 77) in
  let _s2 = buf_set_byte(b + 10768, 9, 83) in
  let _s3 = buf_set_byte(b + 10768, 10, 0) in
  let _j2 = w22_gs_release_seal_5bb55a_join_into(b + 10256, b + 9744 + (_j1 & 0), b + 10768 + ((_s0+_s1+_s2+_s3) & 0)) in
  (_j2 < 0 || w22_gs_release_seal_5bb55a_file_exists(b, b + 10256) == 0) ? (acc + (_wp & 0)) :
  let dst = b + 524288 + cnt * 64 in
  let _cp = bslice_copy_n(dst, 0, b + 11536, 0, nlen) in
  let _zz = buf_set_byte(dst, nlen, 0) in
  let _wc = wr_u64_le(b + ((_cp + _zz) & 0), 8592, cnt + 1) in
  acc + (_wc & 0);

effect(openat, read, close, write, mmap)
/// Verifies checksum manifest for discovered subsystem index i.
fn verify_sub_one_step(acc:int, i:int, b:int) -> int =
  let n = rd_u64_le(b, 8592) in
  i >= n ? acc :
  let _wt = wr_u64_le(b, 8552, rd_u64_le(b, 8552) + 1) in
  let _sb0 = set_str_at(b + 11792, 0, 115, 101, 108, 102, 104, 111, 115, 116) in
  let _sb1 = set_str_at(b + 11792, 8, 45, 112, 117, 114, 101, 45, 103, 115) in
  let _sb2 = set_str_at(b + 11792, 16, 47, 115, 117, 98, 115, 121, 115, 116) in
  let _sb3 = set_str_at(b + 11792, 24, 101, 109, 115, 0, 0, 0, 0, 0) in
  let _j = w22_gs_release_seal_5bb55a_join_into(b + 11536, b + 11792 + ((_wt+_sb0+_sb1+_sb2+_sb3) & 0), b + 524288 + i * 64) in
  let ok = _j >= 0 ? verify_rel_dir(b + (_j & 0), b + 11536) : 0 in
  let _wo = ok == 1 ? wr_u64_le(b, 8544, rd_u64_le(b, 8544) + 1) : 0 in
  acc + ((_wt + _wo) & 0);

effect(openat, getdents64, read, close, write, mmap)
/// Iterates over one getdents64 buffer chunk of subsystem directories.
fn scan_sub_chunk_step(acc:int, i:int, b:int) -> int =
  acc != 0 ? acc :
  let fd = rd_u64_le(b, 8448) in
  let nr = sys_getdents64(fd, b + 16384, 16384) in
  nr <= 0 ? 1 :
  let _0 = wr_u64_le(b, 8576, nr) in
  let _1 = wr_u64_le(b, 8584, 0) in
  let _it = iterate(sub_dent_step, 1024, 0, b + ((_0 + _1) & 0)) in
  _it & 0;

// ---- Main Release Check ----
effect(mmap)
/// Writes the generated-artifact relative directory prefix into buffer p.
fn put_gen_pfx(p:int) -> int =
  let _0 = set_str_at(p, 0, 115, 101, 108, 102, 104, 111, 115, 116) in   // selfhost
  let _1 = set_str_at(p, 8, 45, 112, 117, 114, 101, 45, 103, 115) in     // -pure-gs
  let _2 = set_str_at(p, 16, 47, 103, 101, 110, 47, 110, 97, 116) in     // /gen/nat
  let _3 = set_str_at(p, 24, 105, 118, 101, 45, 0, 0, 0, 0) in           // ive-
  (_0+_1+_2+_3) & 0;

effect(mmap)
/// Writes the integration relative directory prefix into buffer p.
fn put_int_pfx(p:int) -> int =
  let _0 = set_str_at(p, 0, 105, 110, 116, 101, 103, 114, 97, 116) in    // integrat
  let _1 = set_str_at(p, 8, 105, 111, 110, 47, 110, 97, 116, 105) in     // ion/nati
  let _2 = set_str_at(p, 16, 118, 101, 45, 0, 0, 0, 0, 0) in             // ve-
  (_0+_1+_2) & 0;

effect(openat, read, close, write, mmap)
/// Verifies existence and digest contract for one named release artifact.
fn check_contract(b:int, c0:int, c1:int, c2:int, c3:int, c4:int, c5:int, c6:int, c7:int) -> int =
  let _wt = wr_u64_le(b, 8536, rd_u64_le(b, 8536) + 1) in
  let ok = verify_rel_dir(b + (_wt & 0), b + 11792) in
  let _wo = ok == 1 ? wr_u64_le(b, 8528, rd_u64_le(b, 8528) + 1) : 0 in
  (_wt + _wo) & 0;

effect(openat, read, write, close, mmap)
/// Runs bootstrap S1..S5 integrity and benchmark seal checks.
fn run_s1s5_and_bench(b0:int, p:int) -> int =
  let _gp = put_gen_pfx(p) in
  let _s1a = set_str_at(p, 28, 115, 111, 117, 114, 99, 101, 45, 105) in
  let _s1b = set_str_at(p, 36, 110, 118, 101, 110, 116, 111, 114, 121) in
  let _s1c = set_str_at(p, 44, 45, 98, 117, 105, 108, 100, 101, 114) in
  let _s1d = set_str_at(p, 52, 45, 108, 105, 110, 117, 120, 46, 101) in
  let _s1e = set_str_at(p, 60, 108, 102, 0, 0, 0, 0, 0, 0) in
  let _c1 = check_s1s5_one(b0 + ((_gp+_s1a+_s1b+_s1c+_s1d+_s1e) & 0), p) in
  let _s2a = set_str_at(p, 44, 45, 114, 101, 115, 111, 108, 118, 101) in
  let _s2b = set_str_at(p, 52, 114, 45, 108, 105, 110, 117, 120, 46) in
  let _s2c = set_str_at(p, 60, 101, 108, 102, 0, 0, 0, 0, 0) in
  let _c2 = check_s1s5_one(b0 + ((_c1+_s2a+_s2b+_s2c) & 0), p) in
  let _s3a = set_str_at(p, 28, 114, 101, 99, 111, 114, 100, 45, 112) in
  let _s3b = set_str_at(p, 36, 114, 111, 106, 101, 99, 116, 111, 114) in
  let _s3c = set_str_at(p, 44, 45, 108, 105, 110, 117, 120, 46, 101) in
  let _s3d = set_str_at(p, 52, 108, 102, 0, 0, 0, 0, 0, 0) in
  let _c3 = check_s1s5_one(b0 + ((_c2+_s3a+_s3b+_s3c+_s3d) & 0), p) in
  let _s4a = set_str_at(p, 35, 101, 109, 105, 116, 116, 101, 114, 45) in
  let _s4b = set_str_at(p, 43, 108, 105, 110, 117, 120, 46, 101, 108) in
  let _s4c = set_str_at(p, 51, 102, 0, 0, 0, 0, 0, 0, 0) in
  let _c4 = check_s1s5_one(b0 + ((_c3+_s4a+_s4b+_s4c) & 0), p) in
  let _s5a = set_str_at(p, 35, 101, 108, 102, 45, 108, 105, 110, 107) in
  let _s5b = set_str_at(p, 43, 101, 114, 45, 108, 105, 110, 117, 120) in
  let _s5c = set_str_at(p, 51, 46, 101, 108, 102, 0, 0, 0, 0) in
  let _c5 = check_s1s5_one(b0 + ((_c4+_s5a+_s5b+_s5c) & 0), p) in
  let b1 = b0 + (_c5 & 0) in
  let _ws1 = sys_write(1, "GS_RELEASE_SEAL_S1_S5=checked:", 30) in
  let _ws2 = sys_write_i64(1, rd_u64_le(b1, 8504)) in
  let _ws3 = sys_write(1, "/5\n", 3) in
  let _ip = put_int_pfx(p + ((_ws1+_ws2+_ws3) & 0)) in
  let _bn0 = set_str_at(p, 19, 98, 101, 110, 99, 104, 45, 122, 101) in
  let _bn1 = set_str_at(p, 27, 114, 111, 45, 108, 105, 98, 99, 0) in
  let _bk = verify_rel_dir(b1 + ((_ip+_bn0+_bn1) & 0), p) in
  let _wb1 = _bk == 1 ? wr_u64_le(b1, 8520, rd_u64_le(b1, 8488)) : 0 in
  let _wb2 = _bk == 1 ? wr_u64_le(b1 + (_wb1 & 0), 8512, rd_u64_le(b1 + (_wb1 & 0), 8496)) : 0 in
  let b2 = b1 + ((_wb1 + _wb2) & 0) in
  let _wb3 = sys_write(1, "GS_RELEASE_SEAL_BENCH=benches:", 30) in
  let _wb4 = sys_write_i64(1, rd_u64_le(b2, 8512)) in
  let _wb5 = sys_write(1, " files:", 7) in
  let _wb6 = sys_write_i64(1, rd_u64_le(b2, 8520)) in
  let _wb7 = sys_write(1, "\n", 1) in
  (_wb3+_wb4+_wb5+_wb6+_wb7) & 0;

effect(openat, read, write, close, mmap)
/// Runs release contract verification checks under root path p.
fn run_contracts(b2:int, p:int) -> int =
  let _k0a = set_str_at(p, 19, 106, 115, 111, 110, 45, 122, 101, 114) in
  let _k0b = set_str_at(p, 27, 111, 45, 108, 105, 98, 99, 0, 0) in
  let _r0 = check_contract(b2 + ((_k0a+_k0b) & 0), 0,0,0,0,0,0,0,0) in
  let _k1a = set_str_at(p, 33, 47, 115, 116, 114, 101, 97, 109, 0) in
  let _r1 = check_contract(b2 + ((_r0+_k1a) & 0), 0,0,0,0,0,0,0,0) in
  let _k2a = set_str_at(p, 19, 104, 116, 116, 112, 45, 119, 105, 114) in
  let _k2b = set_str_at(p, 27, 101, 45, 122, 101, 114, 111, 45, 108) in
  let _k2c = set_str_at(p, 35, 105, 98, 99, 0, 0, 0, 0, 0) in
  let _r2 = check_contract(b2 + ((_r1+_k2a+_k2b+_k2c) & 0), 0,0,0,0,0,0,0,0) in
  let _k3a = set_str_at(p, 19, 101, 120, 116, 114, 97, 45, 122, 101) in
  let _k3b = set_str_at(p, 27, 114, 111, 45, 108, 105, 98, 99, 47) in
  let _k3c = set_str_at(p, 35, 103, 97, 116, 101, 0, 0, 0, 0) in
  let _r3 = check_contract(b2 + ((_r2+_k3a+_k3b+_k3c) & 0), 0,0,0,0,0,0,0,0) in
  let _k4a = set_str_at(p, 19, 115, 117, 98, 115, 121, 115, 116, 101) in
  let _k4b = set_str_at(p, 27, 109, 115, 45, 122, 101, 114, 111, 45) in
  let _k4c = set_str_at(p, 35, 108, 105, 98, 99, 47, 103, 97, 116) in
  let _k4d = set_str_at(p, 43, 101, 0, 0, 0, 0, 0, 0, 0) in
  let _r4 = check_contract(b2 + ((_r3+_k4a+_k4b+_k4c+_k4d) & 0), 0,0,0,0,0,0,0,0) in
  let _k5a = set_str_at(p, 19, 100, 110, 115, 45, 122, 101, 114, 111) in
  let _k5b = set_str_at(p, 27, 45, 108, 105, 98, 99, 0, 0, 0) in
  let _r5 = check_contract(b2 + ((_r4+_k5a+_k5b) & 0), 0,0,0,0,0,0,0,0) in
  let _k6a = set_str_at(p, 19, 115, 116, 111, 114, 97, 103, 101, 45) in
  let _k6b = set_str_at(p, 27, 122, 101, 114, 111, 45, 108, 105, 98) in
  let _k6c = set_str_at(p, 35, 99, 0, 0, 0, 0, 0, 0, 0) in
  let _r6 = check_contract(b2 + ((_r5+_k6a+_k6b+_k6c) & 0), 0,0,0,0,0,0,0,0) in
  let _k7a = set_str_at(p, 19, 104, 116, 116, 112, 45, 105, 112, 118) in
  let _k7b = set_str_at(p, 27, 54, 45, 122, 101, 114, 111, 45, 108) in
  let _k7c = set_str_at(p, 35, 105, 98, 99, 0, 0, 0, 0, 0) in
  let _r7 = check_contract(b2 + ((_r6+_k7a+_k7b+_k7c) & 0), 0,0,0,0,0,0,0,0) in
  let _k8a = set_str_at(p, 19, 118, 101, 114, 105, 102, 121, 45, 115) in
  let _k8b = set_str_at(p, 27, 117, 105, 116, 101, 45, 122, 101, 114) in
  let _k8c = set_str_at(p, 35, 111, 45, 108, 105, 98, 99, 0, 0) in
  let _r8 = check_contract(b2 + ((_r7+_k8a+_k8b+_k8c) & 0), 0,0,0,0,0,0,0,0) in
  let _k9a = set_str_at(p, 19, 99, 114, 121, 112, 116, 111, 45, 122) in
  let _k9b = set_str_at(p, 27, 101, 114, 111, 45, 108, 105, 98, 99) in
  let _k9c = set_str_at(p, 35, 0, 0, 0, 0, 0, 0, 0, 0) in
  let _r9 = check_contract(b2 + ((_r8+_k9a+_k9b+_k9c) & 0), 0,0,0,0,0,0,0,0) in
  let b3 = b2 + (_r9 & 0) in
  rd_u64_le(b3, 8608) == 1 ? 0 :
    (let _wc1 = sys_write(1, "GS_RELEASE_SEAL_CONTRACTS=checked:", 34) in
     let _wc2 = sys_write_i64(1, rd_u64_le(b3, 8528)) in
     let _wc3 = sys_write(1, "/", 1) in
     let _wc4 = sys_write_i64(1, rd_u64_le(b3, 8536)) in
     let _wc5 = sys_write(1, "\n", 1) in
     (_wc1+_wc2+_wc3+_wc4+_wc5) & 0);

effect(openat, getdents64, read, write, close, mmap)
/// Enumerates and verifies SHA256SUMS across all release subsystems under p.
fn run_subsystems(b3:int, p:int) -> int =
  let _sb0 = set_str_at(p, 0, 115, 101, 108, 102, 104, 111, 115, 116) in
  let _sb1 = set_str_at(p, 8, 45, 112, 117, 114, 101, 45, 103, 115) in
  let _sb2 = set_str_at(p, 16, 47, 115, 117, 98, 115, 121, 115, 116) in
  let _sb3 = set_str_at(p, 24, 101, 109, 115, 0, 0, 0, 0, 0) in
  let _jsb = w22_gs_release_seal_5bb55a_join_into(b3 + 9232, b3 + 8720, p + ((_sb0+_sb1+_sb2+_sb3) & 0)) in
  let dfd = _jsb >= 0 ? sys_openat(0 - 100, b3 + 9232, 720896, 0) : (0 - 1) in
  let _sc = dfd < 0 ? wr_u64_le(b3, 8472, rd_u64_le(b3, 8472) + 1) :
    (let _wf = wr_u64_le(b3, 8448, dfd) in
     let _wn = wr_u64_le(b3, 8592, 0) in
     let _it = iterate(scan_sub_chunk_step, 32, 0, b3 + ((_wf + _wn) & 0)) in
     let _cl = sys_close(dfd + (_it & 0)) in
     let nsub = rd_u64_le(b3 + (_cl & 0), 8592) in
     let _sr = nsub > 1 ? iterate(w22_gs_release_seal_5bb55a_sort_outer_step, nsub, 0, b3 + (_cl & 0)) : 0 in
     let _vs = nsub > 0 ? iterate(verify_sub_one_step, nsub, 0, b3 + (_sr & 0)) : 0 in
     (_cl + _sr + _vs) & 0) in
  let b4 = b3 + (_sc & 0) in
  rd_u64_le(b4, 8608) == 1 ? 0 :
    (let _wu1 = sys_write(1, "GS_RELEASE_SEAL_SUBSYSTEMS=checked:", 35) in
     let _wu2 = sys_write_i64(1, rd_u64_le(b4, 8544)) in
     let _wu3 = sys_write(1, "/", 1) in
     let _wu4 = sys_write_i64(1, rd_u64_le(b4, 8552)) in
     let _wu5 = sys_write(1, "\n", 1) in
     (_wu1+_wu2+_wu3+_wu4+_wu5) & 0);

effect(openat, getdents64, read, write, close, mmap, exit_group)
/// Executes the full release seal verification pipeline under root.
fn run_release_seal(b:int, root:int) -> int =
  let lr = bslice_cstr_len(root, 512) in
  let _cp = bslice_copy_n(b + 8720, 0, root, 0, lr) in
  let _zr = buf_set_byte(b + 8720, lr, 0) in
  let b0 = b + ((_cp + _zr) & 0) in
  let p = b0 + 11792 in
  let _r1 = run_s1s5_and_bench(b0, p) in
  let _r2 = run_contracts(b0 + (_r1 & 0), p) in
  let _r3 = run_subsystems(b0 + (_r2 & 0), p) in
  let b4 = b0 + (_r3 & 0) in
  let fail = rd_u64_le(b4, 8472) in
  let s1s5 = rd_u64_le(b4, 8504) in
  let belfs = rd_u64_le(b4, 8512) in
  let cok = rd_u64_le(b4, 8528) in
  let ctot = rd_u64_le(b4, 8536) in
  let sok = rd_u64_le(b4, 8544) in
  let stot = rd_u64_le(b4, 8552) in
  let tfiles = rd_u64_le(b4, 8464) in
  let ok = (fail == 0 && s1s5 == 5 && cok == ctot && stot > 0 && sok == stot) ? 1 : 0 in
  ok == 0 ?
    (let _e0 = sys_write(1, "GS_RELEASE_SEAL=FAIL fail=", 26) in
     let _e1 = sys_write_i64(1, fail) in
     let _e2 = sys_write(1, " files=", 7) in
     let _e3 = sys_write_i64(1, tfiles) in
     let _e4 = sys_write(1, "\n", 1) in
     sys_exit(((_e0+_e1+_e2+_e3+_e4) & 0) + 1)) :
    (let slen = rd_u64_le(b4, 8480) in
     let _si = s256_init(b4) in
     let _su = sha256_feed_fast(b4 + (_si & 0), b4 + 262144, slen) in
     let _sx = s256_final_hex(b4 + ((_si + _su) & 0)) in
     let b5 = b4 + ((_si + _su + _sx) & 0) in
     let _p0 = sys_write(1, "GS_RELEASE_SEAL=PASS s1_s5=", 27) in
     let _p1 = sys_write_i64(1, s1s5) in
     let _p2 = sys_write(1, " benches=", 9) in
     let _p3 = sys_write_i64(1, belfs) in
     let _p4 = sys_write(1, " contracts=", 11) in
     let _p5 = sys_write_i64(1, cok) in
     let _p6 = sys_write(1, " subsystems=", 12) in
     let _p7 = sys_write_i64(1, sok) in
     let _p8 = sys_write(1, " files=", 7) in
     let _p9 = sys_write_i64(1, tfiles) in
     let _pa = sys_write(1, " digest=", 8) in
     let _pb = sys_write(1, b5 + 240, 64) in
     let _pc = sys_write(1, "\n", 1) in
     sys_exit((_p0+_p1+_p2+_p3+_p4+_p5+_p6+_p7+_p8+_p9+_pa+_pb+_pc) >= 0 ? 0 : 1));

effect(openat, read, write, close, mmap, exit_group)
/// Verifies SHA256SUMS inside directory dir.
fn run_sums_dir(b:int, dir:int) -> int =
  let ld = bslice_cstr_len(dir, 512) in
  let _cp = bslice_copy_n(b + 9744, 0, dir, 0, ld) in
  let _zr = buf_set_byte(b + 9744, ld, 0) in
  let ok = verify_dir_sums_abs(b + ((_cp + _zr) & 0)) in
  let fail = rd_u64_le(b, 8472) in
  let cnt = rd_u64_le(b, 8488) in
  (ok == 1 && fail == 0) ?
    (let _0 = sys_write(1, "GS_SUMS_CHECK=PASS files=", 25) in
     let _1 = sys_write_i64(1, cnt) in
     let _2 = sys_write(1, "\n", 1) in
     sys_exit((_0+_1+_2) >= 0 ? 0 : 1)) :
    (let _0 = sys_write(1, "GS_SUMS_CHECK=FAIL fail=", 24) in
     let _1 = sys_write_i64(1, fail) in
     let _2 = sys_write(1, "\n", 1) in
     sys_exit(((_0+_1+_2) & 0) + 1));

/// Returns 1 if CLI argument a equals "--root".
fn w22_gs_release_seal_5bb55a_eq_root_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 114 &&
   buf_byte(a, 3) == 111 && buf_byte(a, 4) == 111 && buf_byte(a, 5) == 116 &&
   buf_byte(a, 6) == 0) ? 1 : 0;

/// Returns 1 if CLI argument a equals "--sums".
fn eq_sums_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 115 &&
   buf_byte(a, 3) == 117 && buf_byte(a, 4) == 109 && buf_byte(a, 5) == 115 &&
   buf_byte(a, 6) == 0) ? 1 : 0;

/// Returns 1 if CLI argument a equals "--sha".
fn w22_gs_release_seal_5bb55a_eq_sha_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 115 &&
   buf_byte(a, 3) == 104 && buf_byte(a, 4) == 97 && buf_byte(a, 5) == 50 &&
   buf_byte(a, 6) == 53 && buf_byte(a, 7) == 54 && buf_byte(a, 8) == 0) ? 1 : 0;

effect(openat, read, close, write, mmap)
/// Computes and appends seal entry for generated artifact at name_off.
fn check_gen_one(b:int, name_off:int) -> int =
  let _jd = w22_gs_release_seal_5bb55a_join_into(b + 10256, b + 8720, name_off) in
  _jd < 0 ? wr_u64_le(b, 8472, rd_u64_le(b, 8472) + 1) :
  sha256_file_hex(b, b + 10256) == 0 ?
    (let _wf = wr_u64_le(b, 8472, rd_u64_le(b, 8472) + 1) in
     let _w0 = sys_write(2, "GS_SEAL_NATIVE_RUNTIME=FAIL (missing ", 37) in
     let _w1 = sys_write(2, b + 10256, bslice_cstr_len(b + 10256, 512)) in
     let _w2 = sys_write(2, ")\n", 2) in (_wf+_w0+_w1+_w2) & 0) :
  let sz = rd_u64_le(b, 4096 + 48) in
  let _as = append_seal_line(b, name_off) in
  let _tb = wr_u64_le(b + (_as & 0), 8600, rd_u64_le(b + (_as & 0), 8600) + sz) in
  let _ok = wr_u64_le(b + (_tb & 0), 8504, rd_u64_le(b + (_tb & 0), 8504) + 1) in
  _ok & 0;

effect(openat, read, write, close, mmap, exit_group)
/// Generates a complete release seal manifest from root into out_path.
fn run_gen_seal(b:int, root:int, out_path:int) -> int =
  let lr = bslice_cstr_len(root, 512) in
  let _cp = bslice_copy_n(b + 8720, 0, root, 0, lr) in
  let _zr = buf_set_byte(b + 8720, lr, 0) in
  let _w0 = wr_u64_le(b + ((_cp + _zr) & 0), 8600, 0) in
  let b0 = b + ((_cp + _zr + _w0) & 0) in
  let p = b0 + 11792 in
  let _gp = put_gen_pfx(p) in
  let _s1a = set_str_at(p, 28, 115, 111, 117, 114, 99, 101, 45, 105) in
  let _s1b = set_str_at(p, 36, 110, 118, 101, 110, 116, 111, 114, 121) in
  let _s1c = set_str_at(p, 44, 45, 98, 117, 105, 108, 100, 101, 114) in
  let _s1d = set_str_at(p, 52, 45, 108, 105, 110, 117, 120, 46, 101) in
  let _s1e = set_str_at(p, 60, 108, 102, 0, 0, 0, 0, 0, 0) in
  let _c1 = check_gen_one(b0 + ((_gp+_s1a+_s1b+_s1c+_s1d+_s1e) & 0), p) in
  let _s2a = set_str_at(p, 44, 45, 114, 101, 115, 111, 108, 118, 101) in
  let _s2b = set_str_at(p, 52, 114, 45, 108, 105, 110, 117, 120, 46) in
  let _s2c = set_str_at(p, 60, 101, 108, 102, 0, 0, 0, 0, 0) in
  let _c2 = check_gen_one(b0 + ((_c1+_s2a+_s2b+_s2c) & 0), p) in
  let _s3a = set_str_at(p, 28, 114, 101, 99, 111, 114, 100, 45, 112) in
  let _s3b = set_str_at(p, 36, 114, 111, 106, 101, 99, 116, 111, 114) in
  let _s3c = set_str_at(p, 44, 45, 108, 105, 110, 117, 120, 46, 101) in
  let _s3d = set_str_at(p, 52, 108, 102, 0, 0, 0, 0, 0, 0) in
  let _c3 = check_gen_one(b0 + ((_c2+_s3a+_s3b+_s3c+_s3d) & 0), p) in
  let _s4a = set_str_at(p, 35, 101, 109, 105, 116, 116, 101, 114, 45) in
  let _s4b = set_str_at(p, 43, 108, 105, 110, 117, 120, 46, 101, 108) in
  let _s4c = set_str_at(p, 51, 102, 0, 0, 0, 0, 0, 0, 0) in
  let _c4 = check_gen_one(b0 + ((_c3+_s4a+_s4b+_s4c) & 0), p) in
  let _s5a = set_str_at(p, 35, 101, 108, 102, 45, 108, 105, 110, 107) in
  let _s5b = set_str_at(p, 43, 101, 114, 45, 108, 105, 110, 117, 120) in
  let _s5c = set_str_at(p, 51, 46, 101, 108, 102, 0, 0, 0, 0) in
  let _c5 = check_gen_one(b0 + ((_c4+_s5a+_s5b+_s5c) & 0), p) in
  let _s6a = set_str_at(p, 35, 105, 110, 115, 116, 114, 117, 99, 116) in
  let _s6b = set_str_at(p, 43, 105, 111, 110, 45, 97, 116, 108, 97) in
  let _s6c = set_str_at(p, 51, 115, 46, 115, 51, 50, 0, 0, 0) in
  let _c6 = check_gen_one(b0 + ((_c5+_s6a+_s6b+_s6c) & 0), p) in
  let b1 = b0 + (_c6 & 0) in
  let fail = rd_u64_le(b1, 8472) in
  let cnt = rd_u64_le(b1, 8504) in
  let tbytes = rd_u64_le(b1, 8600) in
  let slen = rd_u64_le(b1, 8480) in
  (fail != 0 || cnt != 6) ? sys_exit(1) :
  let _wo = out_path == 0 ? 0 :
    (let ofd = sys_openat(0 - 100, out_path, 131649, 420) in
     ofd < 0 ? sys_exit(1) :
     let _wr = sys_write(ofd, b1 + 262144, slen) in
     let _cl = sys_close(ofd + (_wr & 0)) in
     (_wr == slen && _cl == 0) ? 0 : sys_exit(1)) in
  let _si = s256_init(b1 + (_wo & 0)) in
  let _su = sha256_feed_fast(b1 + (_si & 0), b1 + 262144, slen) in
  let _sx = s256_final_hex(b1 + ((_si + _su) & 0)) in
  let b2 = b1 + ((_si + _su + _sx) & 0) in
  let _p0 = sys_write(1, "GS_SEAL_NATIVE_RUNTIME=PASS (artifacts=", 39) in
  let _p1 = sys_write_i64(1, cnt) in
  let _p2 = sys_write(1, " total_bytes=", 13) in
  let _p3 = sys_write_i64(1, tbytes) in
  let _p4 = sys_write(1, " zero_deps=1 release_ok=1 seal_sha256=", 38) in
  let _p5 = sys_write(1, b2 + 240, 64) in
  let _p6 = sys_write(1, ")\n", 2) in
  sys_exit((_p0+_p1+_p2+_p3+_p4+_p5+_p6) >= 0 ? 0 : 1);

effect(openat, read, write, close, mmap, exit_group)
/// Runs only the contract verification subset under root.
fn run_contracts_only(b:int, root:int) -> int =
  let lr = bslice_cstr_len(root, 512) in
  let _cp = bslice_copy_n(b + 8720, 0, root, 0, lr) in
  let _zr = buf_set_byte(b + 8720, lr, 0) in
  let _wq = wr_u64_le(b + ((_cp + _zr) & 0), 8608, 1) in
  let b0 = b + ((_cp + _zr + _wq) & 0) in
  let _ip = put_int_pfx(b0 + 11792) in
  let _rc = run_contracts(b0 + (_ip & 0), b0 + 11792) in
  let b1 = b0 + (_rc & 0) in
  let fail = rd_u64_le(b1, 8472) in
  let cok = rd_u64_le(b1, 8528) in
  let ctot = rd_u64_le(b1, 8536) in
  (ctot > 0 && fail == 0 && cok == ctot) ?
    (let _0 = sys_write(1, "GS_NATIVE_CONTRACTS_SHA256=PASS count=", 38) in
     let _1 = sys_write_i64(1, cok) in
     let _2 = sys_write(1, "\n", 1) in
     sys_exit((_0+_1+_2) >= 0 ? 0 : 1)) :
    (let _0 = sys_write(1, "GS_NATIVE_CONTRACTS_SHA256=FAIL fail=", 37) in
     let _1 = sys_write_i64(1, fail) in
     let _2 = sys_write(1, " count=", 7) in
     let _3 = sys_write_i64(1, cok) in
     let _4 = sys_write(1, "\n", 1) in
     sys_exit(((_0+_1+_2+_3+_4) & 0) + 1));

effect(openat, getdents64, read, write, close, mmap, exit_group)
/// Runs only the subsystem checksum verification subset under root.
fn run_subsystems_only(b:int, root:int) -> int =
  let lr = bslice_cstr_len(root, 512) in
  let _cp = bslice_copy_n(b + 8720, 0, root, 0, lr) in
  let _zr = buf_set_byte(b + 8720, lr, 0) in
  let _wq = wr_u64_le(b + ((_cp + _zr) & 0), 8608, 1) in
  let b0 = b + ((_cp + _zr + _wq) & 0) in
  let _rs = run_subsystems(b0, b0 + 11792) in
  let b1 = b0 + (_rs & 0) in
  let fail = rd_u64_le(b1, 8472) in
  let sok = rd_u64_le(b1, 8544) in
  let stot = rd_u64_le(b1, 8552) in
  (stot > 0 && fail == 0 && sok == stot) ?
    (let _0 = sys_write(1, "GS_SUBSYSTEMS_SHA256=PASS count=", 32) in
     let _1 = sys_write_i64(1, sok) in
     let _2 = sys_write(1, "\n", 1) in
     sys_exit((_0+_1+_2) >= 0 ? 0 : 1)) :
    (let _0 = sys_write(1, "GS_SUBSYSTEMS_SHA256=FAIL fail=", 31) in
     let _1 = sys_write_i64(1, fail) in
     let _2 = sys_write(1, " count=", 7) in
     let _3 = sys_write_i64(1, stot) in
     let _4 = sys_write(1, "\n", 1) in
     sys_exit(((_0+_1+_2+_3+_4) & 0) + 1));

/// Returns 1 if CLI argument a equals "--subsystems".
fn eq_subsystems_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 115 &&
   buf_byte(a, 3) == 117 && buf_byte(a, 4) == 98 && buf_byte(a, 5) == 115 &&
   buf_byte(a, 6) == 121 && buf_byte(a, 7) == 115 && buf_byte(a, 8) == 116 &&
   buf_byte(a, 9) == 101 && buf_byte(a, 10) == 109 && buf_byte(a, 11) == 115 &&
   buf_byte(a, 12) == 0) ? 1 : 0;

effect(openat, read, write, close, mmap, exit_group)
/// Verifies named checksum file sname inside directory dir.
fn run_sums_file(b:int, dir:int, sname:int) -> int =
  let ld = bslice_cstr_len(dir, 512) in
  let _cp = bslice_copy_n(b + 9744, 0, dir, 0, ld) in
  let _zr = buf_set_byte(b + 9744, ld, 0) in
  let ok = verify_dir_sums_named(b + ((_cp + _zr) & 0), sname) in
  let fail = rd_u64_le(b, 8472) in
  let cnt = rd_u64_le(b, 8488) in
  (ok == 1 && fail == 0) ?
    (let _0 = sys_write(1, "GS_SUMS_CHECK=PASS files=", 25) in
     let _1 = sys_write_i64(1, cnt) in
     let _2 = sys_write(1, "\n", 1) in
     sys_exit((_0+_1+_2) >= 0 ? 0 : 1)) :
    (let _0 = sys_write(1, "GS_SUMS_CHECK=FAIL fail=", 24) in
     let _1 = sys_write_i64(1, fail) in
     let _2 = sys_write(1, "\n", 1) in
     sys_exit(((_0+_1+_2) & 0) + 1));

/// Returns 1 if CLI argument a equals "--contracts".
fn eq_contracts_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 99 &&
   buf_byte(a, 3) == 111 && buf_byte(a, 4) == 110 && buf_byte(a, 5) == 116 &&
   buf_byte(a, 6) == 114 && buf_byte(a, 7) == 97 && buf_byte(a, 8) == 99 &&
   buf_byte(a, 9) == 116 && buf_byte(a, 10) == 115 && buf_byte(a, 11) == 0) ? 1 : 0;

/// Returns 1 if CLI argument a equals "--gen-seal".
fn eq_gen_seal_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 103 &&
   buf_byte(a, 3) == 101 && buf_byte(a, 4) == 110 && buf_byte(a, 5) == 45 &&
   buf_byte(a, 6) == 115 && buf_byte(a, 7) == 101 && buf_byte(a, 8) == 97 &&
   buf_byte(a, 9) == 108 && buf_byte(a, 10) == 0) ? 1 : 0;

/// Returns 1 if CLI argument a equals "--sums-file".
fn eq_sums_file_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 115 &&
   buf_byte(a, 3) == 117 && buf_byte(a, 4) == 109 && buf_byte(a, 5) == 115 &&
   buf_byte(a, 6) == 45 && buf_byte(a, 7) == 102 && buf_byte(a, 8) == 105 &&
   buf_byte(a, 9) == 108 && buf_byte(a, 10) == 101 && buf_byte(a, 11) == 0) ? 1 : 0;

/// Returns 1 if CLI argument a equals "--out".
fn eq_out_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 111 &&
   buf_byte(a, 3) == 117 && buf_byte(a, 4) == 116 && buf_byte(a, 5) == 0) ? 1 : 0;

/// Returns 1 if CLI argument a equals "--stat-sig".
fn eq_stat_sig_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 115 &&
   buf_byte(a, 3) == 116 && buf_byte(a, 4) == 97 && buf_byte(a, 5) == 116 &&
   buf_byte(a, 6) == 45 && buf_byte(a, 7) == 115 && buf_byte(a, 8) == 105 &&
   buf_byte(a, 9) == 103 && buf_byte(a, 10) == 0) ? 1 : 0;

effect(openat, read, write, close, mmap)
/// Reads and summarizes metadata for one file in stat-sig mode.
fn stat_sig_step(acc:int, i:int, b:int) -> int =
  let idx = i + 2 in
  idx >= cli_argc() ? acc :
  let p = cli_argv_ptr(idx) in
  let fd = sys_openat(0 - 100, p, 655360, 0) in
  fd < 0 ? acc :
  let fst = sys_fstat(fd, b + 4096) in
  let sz = fst == 0 ? rd_u64_le(b, 4096 + 48) : 0 in
  let mt = fst == 0 ? rd_u64_le(b, 4096 + 88) : 0 in
  let _cl = sys_close(fd) in
  fst != 0 ? (acc + (_cl & 0)) :
  (let _w0 = sys_write(1, p, bslice_cstr_len(p, 512)) in
   let _w1 = sys_write(1, ":", 1) in
   let _w2 = sys_write_i64(1, sz) in
   let _w3 = sys_write(1, ":", 1) in
   let _w4 = sys_write_i64(1, mt) in
   let _w5 = sys_write(1, ";", 1) in
   acc + 1 + ((_cl + _w0 + _w1 + _w2 + _w3 + _w4 + _w5) & 0));

effect(openat, read, write, close, mmap, exit_group)
/// Emits deterministic file metadata signature report from CLI paths.
fn run_stat_sig(b:int) -> int =
  let n = cli_argc() - 2 in
  let ok = n > 0 ? iterate(stat_sig_step, n, 0, b) : 0 in
  sys_exit(ok > 0 ? 0 : 1);


/// Returns 1 if CLI argument a equals "--pqc-level5".
fn eq_pqc_l5_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 112 && buf_byte(a, 3) == 113 && buf_byte(a, 4) == 99 && buf_byte(a, 5) == 45 && buf_byte(a, 6) == 108 && buf_byte(a, 7) == 101 && buf_byte(a, 8) == 118 && buf_byte(a, 9) == 101 && buf_byte(a, 10) == 108 && buf_byte(a, 11) == 53 && buf_byte(a, 12) == 0) ? 1 : 0;

/// Writes the PQC Level-5 KEM artifact relative path into buffer p.
fn put_pqc_l5_kem(p:int) -> int =
  let _s0 = set_str_at(p, 0, 116, 111, 111, 108, 115, 47, 103, 115) in
  let _s1 = set_str_at(p, 8, 45, 99, 97, 110, 111, 110, 47, 103) in
  let _s2 = set_str_at(p, 16, 115, 95, 109, 108, 107, 101, 109, 49) in
  let _s3 = set_str_at(p, 24, 48, 50, 52, 95, 103, 97, 116, 101) in
  let _s4 = set_str_at(p, 32, 46, 103, 115, 0, 0, 0, 0, 0) in
  (_s0 + _s1 + _s2 + _s3 + _s4) & 0;

/// Writes the PQC Level-5 DSA artifact relative path into buffer p.
fn put_pqc_l5_dsa(p:int) -> int =
  let _s0 = set_str_at(p, 0, 116, 111, 111, 108, 115, 47, 103, 115) in
  let _s1 = set_str_at(p, 8, 45, 99, 97, 110, 111, 110, 47, 103) in
  let _s2 = set_str_at(p, 16, 115, 95, 109, 108, 100, 115, 97, 56) in
  let _s3 = set_str_at(p, 24, 55, 95, 103, 97, 116, 101, 46, 103) in
  let _s4 = set_str_at(p, 32, 115, 0, 0, 0, 0, 0, 0, 0) in
  (_s0 + _s1 + _s2 + _s3 + _s4) & 0;

effect(openat, read, write, close, mmap, exit_group)
/// Verifies PQC Level-5 KEM and DSA release artifacts under root.
fn run_pqc_level5(b:int, root:int) -> int =
  let lr = bslice_cstr_len(root, 512) in
  let _cp = bslice_copy_n(b + 8720, 0, root, 0, lr) in
  let _zr = buf_set_byte(b + 8720, lr, 0) in
  let b0 = b + ((_cp + _zr) & 0) in
  let rel = b0 + 11792 in
  let _pk = put_pqc_l5_kem(rel) in
  let _jk = w22_gs_release_seal_5bb55a_join_into(b0 + 10256, b0 + 8720, rel + (_pk & 0)) in
  (_jk < 0 || sha256_file_hex(b0, b0 + 10256) == 0) ?
    (let _e = sys_write(2, "GS_RELEASE_PQC_L5=FAIL\n", 23) in sys_exit((_e & 0) + 1)) :
  let _sv = bslice_copy_n(b0 + 262144, 0, b0 + 240, 0, 64) in
  let b1 = b0 + (_sv & 0) in
  let _pd = put_pqc_l5_dsa(rel) in
  let _jd = w22_gs_release_seal_5bb55a_join_into(b1 + 10256, b1 + 8720, rel + (_pd & 0)) in
  (_jd < 0 || sha256_file_hex(b1, b1 + 10256) == 0) ?
    (let _e = sys_write(2, "GS_RELEASE_PQC_L5=FAIL\n", 23) in sys_exit((_e & 0) + 1)) :
  let _w0 = sys_write(1, "GS_RELEASE_PQC_L5=PASS MLKEM1024_SHA256=", 40) in
  let _w1 = sys_write(1, b1 + 262144, 64) in
  let _w2 = sys_write(1, " MLDSA87_SHA256=", 16) in
  let _w3 = sys_write(1, b1 + 240, 64) in
  let _w4 = sys_write(1, "\n", 1) in
  sys_exit((_w0 + _w1 + _w2 + _w3 + _w4) >= 0 ? 0 : 1);

/// Returns 1 if CLI argument a equals "--pqc-trifecta".
fn eq_pqc_trifecta_flag(a:int) -> int =
  (buf_byte(a, 0) == 45 && buf_byte(a, 1) == 45 && buf_byte(a, 2) == 112 && buf_byte(a, 3) == 113 && buf_byte(a, 4) == 99 && buf_byte(a, 5) == 45 && buf_byte(a, 6) == 116 && buf_byte(a, 7) == 114 && buf_byte(a, 8) == 105 && buf_byte(a, 9) == 102 && buf_byte(a, 10) == 101 && buf_byte(a, 11) == 99 && buf_byte(a, 12) == 116 && buf_byte(a, 13) == 97 && buf_byte(a, 14) == 0) ? 1 : 0;

/// Writes the PQC SLH-DSA artifact relative path into buffer p.
fn put_pqc_slhdsa(p:int) -> int =
  let _s0 = set_str_at(p, 0, 116, 111, 111, 108, 115, 47, 103, 115) in
  let _s1 = set_str_at(p, 8, 45, 99, 97, 110, 111, 110, 47, 103) in
  let _s2 = set_str_at(p, 16, 115, 95, 115, 108, 104, 100, 115, 97) in
  let _s3 = set_str_at(p, 24, 95, 103, 97, 116, 101, 46, 103, 115) in
  let _s4 = set_str_at(p, 32, 0, 0, 0, 0, 0, 0, 0, 0) in
  (_s0 + _s1 + _s2 + _s3 + _s4) & 0;

effect(openat, read, write, close, mmap, exit_group)
/// Verifies the PQC trifecta (KEM, DSA, SLH-DSA) artifacts under root.
fn run_pqc_trifecta(b:int, root:int) -> int =
  let lr = bslice_cstr_len(root, 512) in
  let _cp = bslice_copy_n(b + 8720, 0, root, 0, lr) in
  let _zr = buf_set_byte(b + 8720, lr, 0) in
  let b0 = b + ((_cp + _zr) & 0) in
  let rel = b0 + 11792 in
  let _pk = put_pqc_l5_kem(rel) in
  let _jk = w22_gs_release_seal_5bb55a_join_into(b0 + 10256, b0 + 8720, rel + (_pk & 0)) in
  (_jk < 0 || sha256_file_hex(b0, b0 + 10256) == 0) ?
    (let _e = sys_write(2, "GS_RELEASE_PQC_TRIFECTA=FAIL\n", 29) in sys_exit((_e & 0) + 1)) :
  let _svk = bslice_copy_n(b0 + 262144, 0, b0 + 240, 0, 64) in
  let b1 = b0 + (_svk & 0) in
  let _pd = put_pqc_l5_dsa(rel) in
  let _jd = w22_gs_release_seal_5bb55a_join_into(b1 + 10256, b1 + 8720, rel + (_pd & 0)) in
  (_jd < 0 || sha256_file_hex(b1, b1 + 10256) == 0) ?
    (let _e = sys_write(2, "GS_RELEASE_PQC_TRIFECTA=FAIL\n", 29) in sys_exit((_e & 0) + 1)) :
  let _svd = bslice_copy_n(b1 + 262208, 0, b1 + 240, 0, 64) in
  let b2 = b1 + (_svd & 0) in
  let _ps = put_pqc_slhdsa(rel) in
  let _js = w22_gs_release_seal_5bb55a_join_into(b2 + 10256, b2 + 8720, rel + (_ps & 0)) in
  (_js < 0 || sha256_file_hex(b2, b2 + 10256) == 0) ?
    (let _e = sys_write(2, "GS_RELEASE_PQC_TRIFECTA=FAIL\n", 29) in sys_exit((_e & 0) + 1)) :
  let _w0 = sys_write(1, "GS_RELEASE_PQC_TRIFECTA=PASS MLKEM1024_SHA256=", 46) in
  let _w1 = sys_write(1, b2 + 262144, 64) in
  let _w2 = sys_write(1, " MLDSA87_SHA256=", 16) in
  let _w3 = sys_write(1, b2 + 262208, 64) in
  let _w4 = sys_write(1, " SLHDSA128F_SHA256=", 19) in
  let _w5 = sys_write(1, b2 + 240, 64) in
  let _w6 = sys_write(1, "\n", 1) in
  sys_exit((_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6) >= 0 ? 0 : 1);

effect(openat, read, write, close, mmap, exit_group)
/// Computes and prints SHA-256 hex digest of a single file path.
fn run_sha_file(b:int, path:int) -> int =
  sha256_file_hex(b, path) == 0 ? sys_exit(1) :
  (let _0 = sys_write(1, b + 240, 64) in
   let _1 = sys_write(1, "\n", 1) in
   sys_exit((_0 + _1) >= 0 ? 0 : 1));

effect(openat, getdents64, read, write, close, mmap, exit_group)
/// Entrypoint dispatching release seal generation, checksum verification, and PQC modes.
fn main(x:int) -> int =
  let b = sys_mmap_rw(2097152) in
  b <= 0 ? sys_exit(1) :
  let ac = cli_argc() in
  ac == 1 ?
    (let _0 = buf_set_byte(b + 11536, 0, 46) in let _1 = buf_set_byte(b + 11536, 1, 0) in
     run_release_seal(b + ((_0 + _1 + (x & 0)) & 0), b + 11536)) :
  (ac == 3 && w22_gs_release_seal_5bb55a_eq_root_flag(cli_argv_ptr(1)) == 1) ?
    run_release_seal(b, cli_argv_ptr(2)) :
  (ac == 3 && eq_contracts_flag(cli_argv_ptr(1)) == 1) ?
    run_contracts_only(b, cli_argv_ptr(2)) :
  (ac == 3 && eq_subsystems_flag(cli_argv_ptr(1)) == 1) ?
    run_subsystems_only(b, cli_argv_ptr(2)) :
  (ac == 3 && eq_gen_seal_flag(cli_argv_ptr(1)) == 1) ?
    run_gen_seal(b, cli_argv_ptr(2), 0) :
  (ac == 5 && eq_gen_seal_flag(cli_argv_ptr(1)) == 1 && eq_out_flag(cli_argv_ptr(3)) == 1) ?
    run_gen_seal(b, cli_argv_ptr(2), cli_argv_ptr(4)) :
  (ac == 3 && eq_sums_flag(cli_argv_ptr(1)) == 1) ?
    run_sums_dir(b, cli_argv_ptr(2)) :
  (ac == 4 && eq_sums_file_flag(cli_argv_ptr(1)) == 1) ?
    run_sums_file(b, cli_argv_ptr(2), cli_argv_ptr(3)) :
  (ac == 3 && w22_gs_release_seal_5bb55a_eq_sha_flag(cli_argv_ptr(1)) == 1) ?
    run_sha_file(b, cli_argv_ptr(2)) :
  (ac == 3 && eq_pqc_l5_flag(cli_argv_ptr(1)) == 1) ?
    run_pqc_level5(b, cli_argv_ptr(2)) :
  (ac == 3 && eq_pqc_trifecta_flag(cli_argv_ptr(1)) == 1) ?
    run_pqc_trifecta(b, cli_argv_ptr(2)) :
  (ac >= 3 && eq_stat_sig_flag(cli_argv_ptr(1)) == 1) ?
    run_stat_sig(b) :
  (let _w = sys_write(2, "GS_RELEASE_SEAL=FAIL bad_args\n", 30) in
   sys_exit((_w & 0) + 2));
