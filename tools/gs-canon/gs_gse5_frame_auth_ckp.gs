import "gs_pqc_keccak_lib.gs"
// tools/gs-canon/gs_gse5_frame_auth_ckp.gs
// Pure-GS zero-libc GSE5 PQC-Only frame authentication (all 96 body bytes)
// with full FIPS 202 SHAKE256 256-bit MAC (constant-time compare)
// and atomic disk persistent checkpoint (GSCK, 64B: openat/write/fsync/close/rename/read).
// Zero recursion (bounded iterate), zero Keccak duplication (imports gs_pqc_keccak_lib.gs).
//
// Arena layout (mem, 8192 B):
//   [0..1599]    gs_pqc_keccak_lib.gs workspace (A, C, B, RC, block, out[840], exp[968], msg[1096])
//   [2048..2175] GSE5 frame buffer (102 B)
//   [2304..2335] anti-replay state st (24 B: epoch u64, seq_hi u64, win64 u64)
//   [2560..2591] restored anti-replay state st2 (24 B)
//   [2816..2879] checkpoint buffer ck (64 B)
//   [3072..3103] 32-byte symmetric MAC key
//   [3328..3391] stdout banner buffer
//   [3584..4095] path.tmp buffer (<= 500 B + ".tmp\0")
//   [4096..4127] scratch (src_base u64, src_off u64)

effect(mmap)
fn ga_get16le(b:int, o:int) -> int =
  pk_u8(b, o) | (pk_u8(b, o + 1) << 8);

effect(mmap)
fn ga_put16le(b:int, o:int, v:int) -> int =
  let _0 = pk_sb(b, o, v & 255) in
  let _1 = pk_sb(b, o + 1, (v >> 8) & 255) in
  (_0 + _1) & 0;

effect(mmap)
fn ga_get32le(b:int, o:int) -> int =
  pk_u8(b, o) | (pk_u8(b, o + 1) << 8) | (pk_u8(b, o + 2) << 16) | (pk_u8(b, o + 3) << 24);

effect(mmap)
fn ga_put32le(b:int, o:int, v:int) -> int =
  let _0 = pk_sb(b, o, v & 255) in
  let _1 = pk_sb(b, o + 1, (v >> 8) & 255) in
  let _2 = pk_sb(b, o + 2, (v >> 16) & 255) in
  let _3 = pk_sb(b, o + 3, (v >> 24) & 255) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
fn ga_get64le(b:int, o:int) -> int =
  ga_get32le(b, o) | (ga_get32le(b, o + 4) << 32);

effect(mmap)
fn ga_put64le(b:int, o:int, v:int) -> int =
  let _0 = ga_put32le(b, o, v) in
  let _1 = ga_put32le(b, o + 4, v >> 32) in
  (_0 + _1) & 0;

effect(mmap)
fn ga_key_init_step(acc:int, i:int, mem:int) -> int =
  let _0 = pk_sb(mem, 3072 + i, (i * 19 + 93) ^ 165) in
  acc + (_0 & 0);

// Direct zero-loop u64 SHAKE256 (rate=136, suffix=31, olen=32) into mem[0..31].
// Stages key(32B) || dom(4B) || payload(lenB) directly into Keccak state mem[0..199].
// For GSE5 frame: len=64 -> mlen=100 < 136; for GSCK ckp: len=32 -> mlen=68 < 136.
effect(mmap)
fn ga_shake256_mac_64(mem:int, dom0:int, dom1:int, dom2:int, dom3:int, src:int, off:int) -> int =
  let z = pk_zero_state_u64(mem) in
  let _k0 = buf_set_u64(mem, 0,  buf_u64(mem, 3072)) in
  let _k1 = buf_set_u64(mem, 8,  buf_u64(mem, 3080)) in
  let _k2 = buf_set_u64(mem, 16, buf_u64(mem, 3088)) in
  let _k3 = buf_set_u64(mem, 24, buf_u64(mem, 3096)) in
  let _d0 = pk_sb(mem, 32, dom0) in
  let _d1 = pk_sb(mem, 33, dom1) in
  let _d2 = pk_sb(mem, 34, dom2) in
  let _d3 = pk_sb(mem, 35, dom3) in
  let _m0 = buf_set_u64(mem, 36, buf_u64(src, off)) in
  let _m1 = buf_set_u64(mem, 44, buf_u64(src, off + 8)) in
  let _m2 = buf_set_u64(mem, 52, buf_u64(src, off + 16)) in
  let _m3 = buf_set_u64(mem, 60, buf_u64(src, off + 24)) in
  let _m4 = buf_set_u64(mem, 68, buf_u64(src, off + 32)) in
  let _m5 = buf_set_u64(mem, 76, buf_u64(src, off + 40)) in
  let _m6 = buf_set_u64(mem, 84, buf_u64(src, off + 48)) in
  let _m7 = buf_set_u64(mem, 92, buf_u64(src, off + 56)) in
  let _p0 = pk_sb(mem, 100, 31) in
  let _p1 = pk_sb(mem, 135, 128) in
  keccak_f1600(mem + ((z + _k0 + _k1 + _k2 + _k3 + _d0 + _d1 + _d2 + _d3 + _m0 + _m1 + _m2 + _m3 + _m4 + _m5 + _m6 + _m7 + _p0 + _p1) & 0));

effect(mmap)
fn ga_shake256_mac_32(mem:int, dom0:int, dom1:int, dom2:int, dom3:int, src:int, off:int) -> int =
  let z = pk_zero_state_u64(mem) in
  let _k0 = buf_set_u64(mem, 0,  buf_u64(mem, 3072)) in
  let _k1 = buf_set_u64(mem, 8,  buf_u64(mem, 3080)) in
  let _k2 = buf_set_u64(mem, 16, buf_u64(mem, 3088)) in
  let _k3 = buf_set_u64(mem, 24, buf_u64(mem, 3096)) in
  let _d0 = pk_sb(mem, 32, dom0) in
  let _d1 = pk_sb(mem, 33, dom1) in
  let _d2 = pk_sb(mem, 34, dom2) in
  let _d3 = pk_sb(mem, 35, dom3) in
  let _m0 = buf_set_u64(mem, 36, buf_u64(src, off)) in
  let _m1 = buf_set_u64(mem, 44, buf_u64(src, off + 8)) in
  let _m2 = buf_set_u64(mem, 52, buf_u64(src, off + 16)) in
  let _m3 = buf_set_u64(mem, 60, buf_u64(src, off + 24)) in
  let _p0 = pk_sb(mem, 68, 31) in
  let _p1 = pk_sb(mem, 135, 128) in
  keccak_f1600(mem + ((z + _k0 + _k1 + _k2 + _k3 + _d0 + _d1 + _d2 + _d3 + _m0 + _m1 + _m2 + _m3 + _p0 + _p1) & 0));

// Branchless constant-time 32-byte tag comparison: compares mem[0..31] with exp_ptr[0..31].
effect(mmap)
fn ga_ct_eq32(mem:int, exp_ptr:int) -> int =
  (buf_u64(mem, 0)  ^ buf_u64(exp_ptr, 0))  |
  (buf_u64(mem, 8)  ^ buf_u64(exp_ptr, 8))  |
  (buf_u64(mem, 16) ^ buf_u64(exp_ptr, 16)) |
  (buf_u64(mem, 24) ^ buf_u64(exp_ptr, 24));

effect(mmap)
fn ga_store_tag32(mem:int, dst:int) -> int =
  let _0 = buf_set_u64(dst, 0,  buf_u64(mem, 0)) in
  let _1 = buf_set_u64(dst, 8,  buf_u64(mem, 8)) in
  let _2 = buf_set_u64(dst, 16, buf_u64(mem, 16)) in
  let _3 = buf_set_u64(dst, 24, buf_u64(mem, 24)) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
fn ga_fill_payload_step(acc:int, i:int, mem:int) -> int =
  let _0 = pk_sb(mem, 2048 + 18 + i, (17 + i * 37 + 91) & 255) in
  acc + (_0 & 0);

// GSE5 Frame layout (102 bytes at mem + 2048):
//   [0..3]   magic "GSE5" (71,83,69,53)
//   [4..5]   body length u16le == 96
//   [6..9]   epoch u32le
//   [10..17] seq u64le
//   [18..69] payload (52 B)
//   [70..101] 32-byte SHAKE256 MAC tag over key(32B) || "G5MA" || frame[6..69](64B)
// Reject codes: 43=fl!=102, 44=bad magic, 45=bad hdr len, 46=body/tag auth fail.
effect(mmap)
fn ga_build_frame(mem:int, epoch:int, seq:int) -> int =
  let f = mem + 2048 in
  let _m0 = pk_sb(f, 0, 71) in
  let _m1 = pk_sb(f, 1, 83) in
  let _m2 = pk_sb(f, 2, 69) in
  let _m3 = pk_sb(f, 3, 53) in
  let _l  = ga_put16le(f, 4, 96) in
  let _e  = ga_put32le(f, 6, epoch) in
  let _s  = ga_put64le(f, 10, seq) in
  let _p  = iterate(ga_fill_payload_step, 52, 0, mem) in
  let _h  = ga_shake256_mac_64(mem + ((_m0 + _m1 + _m2 + _m3 + _l + _e + _s + _p) & 0), 71, 53, 77, 65, f, 6) in
  ga_store_tag32(mem + (_h & 0), f + 70);

effect(mmap)
fn ga_verify_frame(mem:int, fl:int) -> int =
  let f = mem + 2048 in
  (fl != 102) ? 43 :
  (pk_u8(f, 0) != 71 || pk_u8(f, 1) != 83 || pk_u8(f, 2) != 69 || pk_u8(f, 3) != 53) ? 44 :
  (ga_get16le(f, 4) != 96) ? 45 :
  let _h = ga_shake256_mac_64(mem, 71, 53, 77, 65, f, 6) in
  (ga_ct_eq32(mem + (_h & 0), f + 70) != 0) ? 46 :
  0;

// Anti-replay 64-bit sliding window state (24 bytes):
//   [0..7]   epoch (u64le)
//   [8..15]  seq_hi (u64le)
//   [16..23] win64 (u64le)
// Return codes: 0=accept, 47=duplicate replay, 48=too old, 49=epoch rollback.
effect(mmap)
fn ga_st_set(st:int, ep:int, hi:int, w:int) -> int =
  let _0 = ga_put64le(st, 0, ep) in
  let _1 = ga_put64le(st, 8, hi) in
  let _2 = ga_put64le(st, 16, w) in
  (_0 + _1 + _2) & 0;

effect(mmap)
fn ga_replay_advance(st:int, seq:int, cur_hi:int, cur_w:int) -> int =
  let diff = seq - cur_hi in
  let nw = (diff >= 64) ? 1 : ((cur_w << diff) | 1) in
  let _0 = ga_put64le(st, 8, seq) in
  let _1 = ga_put64le(st, 16, nw) in
  (_0 + _1) & 0;

effect(mmap)
fn ga_replay_in_win(st:int, seq:int, cur_hi:int, cur_w:int) -> int =
  let age = cur_hi - seq in
  (age >= 64) ? 48 :
  let bit = 1 << age in
  ((cur_w & bit) != 0) ? 47 :
  ga_put64le(st, 16, cur_w | bit);

effect(mmap)
fn ga_replay_check_update(st:int, ep:int, seq:int) -> int =
  let cur_ep = ga_get64le(st, 0) in
  let cur_hi = ga_get64le(st, 8) in
  let cur_w  = ga_get64le(st, 16) in
  (ep < cur_ep) ? 49 :
  (ep > cur_ep) ? ga_st_set(st, ep, seq, 1) :
  (cur_w == 0) ? ga_st_set(st, ep, seq, 1) :
  (seq > cur_hi) ? ga_replay_advance(st, seq, cur_hi, cur_w) :
  ga_replay_in_win(st, seq, cur_hi, cur_w);

// Checkpoint layout (64 bytes at ck = mem + 2816):
//   [0..3]   magic "GSCK" (71,83,67,75)
//   [4..7]   epoch u32le
//   [8..15]  seq_hi u64le
//   [16..23] win64 u64le
//   [24..31] rsv u64le == 0
//   [32..63] 32-byte SHAKE256 MAC tag over key(32B) || "GSCK" || ck[0..31](32B)
effect(mmap)
fn ga_ckp_save_mem(mem:int, st:int) -> int =
  let ck = mem + 2816 in
  let _m0 = pk_sb(ck, 0, 71) in
  let _m1 = pk_sb(ck, 1, 83) in
  let _m2 = pk_sb(ck, 2, 67) in
  let _m3 = pk_sb(ck, 3, 75) in
  let _e  = ga_put32le(ck, 4, ga_get64le(st, 0)) in
  let _hi = ga_put64le(ck, 8, ga_get64le(st, 8)) in
  let _w  = ga_put64le(ck, 16, ga_get64le(st, 16)) in
  let _r  = ga_put64le(ck, 24, 0) in
  let _h  = ga_shake256_mac_32(mem + ((_m0 + _m1 + _m2 + _m3 + _e + _hi + _w + _r) & 0), 71, 83, 67, 75, ck, 0) in
  ga_store_tag32(mem + (_h & 0), ck + 32);

effect(mmap)
fn ga_ckp_load_mem(mem:int, ck_len:int, st_out:int) -> int =
  let ck = mem + 2816 in
  (ck_len != 64) ? 52 :
  (pk_u8(ck, 0) != 71 || pk_u8(ck, 1) != 83 || pk_u8(ck, 2) != 67 || pk_u8(ck, 3) != 75) ? 52 :
  (ga_get64le(ck, 24) != 0) ? 52 :
  let _h = ga_shake256_mac_32(mem, 71, 83, 67, 75, ck, 0) in
  (ga_ct_eq32(mem + (_h & 0), ck + 32) != 0) ? 52 :
  ga_st_set(st_out, ga_get32le(ck, 4), ga_get64le(ck, 8), ga_get64le(ck, 16));

// Atomic disk save: write 64B GSCK to <path>.tmp -> fsync -> close -> rename(<path>.tmp, <path>).
effect(mmap)
fn ga_cstr_copy_step(len:int, i:int, mem:int) -> int =
  let src = ga_get64le(mem, 4096) in
  (i != len) ? len :
  let ch = pk_u8(src, i) in
  (ch == 0) ? len :
  let _0 = pk_sb(mem, 3584 + i, ch) in
  len + 1 + (_0 & 0);

effect(mmap)
fn ga_make_tmp_path(mem:int, path:int) -> int =
  let _s = ga_put64le(mem, 4096, path) in
  let n = iterate(ga_cstr_copy_step, 480, _s & 0, mem) in
  (n <= 0 || n >= 480) ? 0 :
  let _0 = pk_sb(mem, 3584 + n + 0, 46) in
  let _1 = pk_sb(mem, 3584 + n + 1, 116) in
  let _2 = pk_sb(mem, 3584 + n + 2, 109) in
  let _3 = pk_sb(mem, 3584 + n + 3, 112) in
  let _4 = pk_sb(mem, 3584 + n + 4, 0) in
  n + ((_0 + _1 + _2 + _3 + _4) & 0);

effect(mmap)
fn ga_last_slash_step(last:int, i:int, mem:int) -> int =
  let ch = pk_u8(mem, 3584 + i) in
  (ch == 47) ? i : last;

effect(mmap)
fn ga_copy_dir_step(acc:int, i:int, mem:int) -> int =
  let _0 = pk_sb(mem, 4608 + i, pk_u8(mem, 3584 + i)) in
  acc + (_0 & 0);

// Extracts parent directory of tmp path (mem+3584, len n) into mem+4608 (or "." if no '/').
effect(mmap)
fn ga_make_parent_dir(mem:int, n:int) -> int =
  let last = iterate(ga_last_slash_step, n, 0 - 1, mem) in
  (last < 0) ? (
    let _0 = pk_sb(mem, 4608, 46) in
    let _1 = pk_sb(mem, 4609, 0) in
    (_0 + _1) & 0
  ) :
  (last == 0) ? (
    let _0 = pk_sb(mem, 4608, 47) in
    let _1 = pk_sb(mem, 4609, 0) in
    (_0 + _1) & 0
  ) :
  let _c = iterate(ga_copy_dir_step, last, 0, mem) in
  let _z = pk_sb(mem, 4608 + last, 0) in
  (_c + _z) & 0;

// Atomic hardened disk save:
//   O_WRONLY|O_CREAT|O_TRUNC|O_NOFOLLOW (131649), mode 0600 (384)
//   -> write(64) -> fsync(fd) -> close(fd) -> rename(tmp, path)
//   -> openat(parent_dir, O_RDONLY|O_DIRECTORY|O_NOFOLLOW (196608)) -> fsync(dfd) -> close(dfd).
effect(mmap,openat,write,fsync,close,rename)
fn ga_ckp_save_disk(mem:int, st:int, path:int) -> int =
  let n = ga_make_tmp_path(mem, path) in
  (n <= 0) ? 51 :
  let _cs = ga_ckp_save_mem(mem, st) in
  let tpath = mem + 3584 in
  let fd = sys_openat(0 - 100, tpath, 131649, 384) in
  (fd < 0) ? 53 :
  let nw = sys_write(fd, mem + 2816 + (_cs & 0), 64) in
  let fs = sys_fsync(fd) in
  let cl = sys_close(fd) in
  (nw != 64 || fs != 0 || cl != 0) ? 54 :
  (sys_rename(tpath, path) != 0) ? 55 :
  let _pd = ga_make_parent_dir(mem, n) in
  let dfd = sys_openat(0 - 100, mem + 4608 + (_pd & 0), 196608, 0) in
  (dfd < 0) ? 56 :
  let dfs = sys_fsync(dfd) in
  let dcl = sys_close(dfd) in
  (dfs != 0 || dcl != 0) ? 56 :
  0;

// Hardened disk load:
//   O_RDONLY|O_NOFOLLOW (131072) -> fstat regular file & exact mode 0600 (33152) -> read(65) == 64 -> MAC check.
effect(mmap,openat,read,close,fstat)
fn ga_ckp_load_disk(mem:int, path:int, st_out:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  (fd < 0) ? 52 :
  let fst = sys_fstat(fd, mem + 4224) in
  let mode = (fst == 0) ? (ga_get32le(mem, 4224 + 24) & 65535) : 0 in
  (fst != 0 || mode != 33152) ? (let _c0 = sys_close(fd) in 52 + (_c0 & 0)) :
  let nr = sys_read(fd, mem + 2816, 65) in
  let cl = sys_close(fd) in
  (nr != 64 || cl != 0) ? 52 :
  ga_ckp_load_mem(mem, nr, st_out);

effect(mmap)
fn ga_magic_flip_step(acc:int, i:int, mem:int) -> int =
  let f = mem + 2048 in
  let orig = pk_u8(f, i) in
  let _1 = pk_sb(f, i, orig ^ 1) in
  let rc = ga_verify_frame(mem, 102) in
  let _2 = pk_sb(f, i, orig) in
  (rc != 44 && acc == 0) ? (80 + i) : (acc + ((_1 + _2) & 0));

effect(mmap)
fn ga_hlen_flip_step(acc:int, i:int, mem:int) -> int =
  let f = mem + 2048 in
  let orig = pk_u8(f, 4 + i) in
  let _1 = pk_sb(f, 4 + i, orig ^ 1) in
  let rc = ga_verify_frame(mem, 102) in
  let _2 = pk_sb(f, 4 + i, orig) in
  (rc != 45 && acc == 0) ? (90 + i) : (acc + ((_1 + _2) & 0));

effect(mmap)
fn ga_body_flip_step(acc:int, i:int, mem:int) -> int =
  let f = mem + 2048 in
  let pos = 6 + i in
  let orig = pk_u8(f, pos) in
  let _1 = pk_sb(f, pos, orig ^ 1) in
  let rc = ga_verify_frame(mem, 102) in
  let _2 = pk_sb(f, pos, orig) in
  (rc != 46 && acc == 0) ? (100 + i) : (acc + ((_1 + _2) & 0));

effect(mmap)
fn ga_ckp_flip_step(acc:int, i:int, mem:int) -> int =
  let ck = mem + 2816 in
  let st2 = mem + 2560 in
  let orig = pk_u8(ck, i) in
  let _1 = pk_sb(ck, i, orig ^ 1) in
  let rc = ga_ckp_load_mem(mem, 64, st2) in
  let _2 = pk_sb(ck, i, orig) in
  (rc != 52 && acc == 0) ? (200 + i) : (acc + ((_1 + _2) & 0));

effect(mmap)
fn ga_run_selftest(mem:int) -> int =
  let st = mem + 2304 in
  let st2 = mem + 2560 in
  let _0 = ga_build_frame(mem, 3, 100) in
  (ga_verify_frame(mem, 102) != 0) ? 1 :
  (ga_verify_frame(mem, 101) != 43) ? 2 :
  (ga_verify_frame(mem, 103) != 43) ? 3 :
  let fm = iterate(ga_magic_flip_step, 4, _0 & 0, mem) in
  (fm != 0) ? fm :
  let fl = iterate(ga_hlen_flip_step, 2, 0, mem) in
  (fl != 0) ? fl :
  let fb = iterate(ga_body_flip_step, 96, 0, mem) in
  (fb != 0) ? fb :
  let _s = ga_st_set(st, 3, 0, 0) in
  (ga_replay_check_update(st, 3, 100) != 0) ? 6 :
  (ga_replay_check_update(st, 3, 100) != 47) ? 7 :
  (ga_replay_check_update(st, 3, 95) != 0) ? 8 :
  (ga_replay_check_update(st, 3, 95) != 47) ? 9 :
  (ga_replay_check_update(st, 3, 36) != 48) ? 10 :
  (ga_replay_check_update(st, 2, 500) != 49) ? 11 :
  let _cs = ga_ckp_save_mem(mem, st) in
  (ga_ckp_load_mem(mem, 63, st2) != 52) ? 12 :
  (ga_ckp_load_mem(mem, 65, st2) != 52) ? 13 :
  let fc = iterate(ga_ckp_flip_step, 64, (_s + _cs) & 0, mem) in
  (fc != 0) ? fc :
  (ga_ckp_load_mem(mem, 64, st2) != 0) ? 14 :
  (ga_replay_check_update(st2, 3, 100) != 47) ? 15 :
  (ga_replay_check_update(st2, 3, 95) != 47) ? 16 :
  (ga_replay_check_update(st2, 3, 99) != 0) ? 17 :
  (ga_replay_check_update(st2, 3, 36) != 48) ? 18 :
  (ga_replay_check_update(st2, 4, 1) != 0) ? 19 :
  (ga_replay_check_update(st2, 4, 1) != 47) ? 20 :
  (ga_replay_check_update(st2, 3, 200) != 49) ? 21 :
  0;

effect(mmap,write)
fn ga_print_ok(p:int) -> int =
  let _0  = pk_sb(p, 0, 71) in let _1  = pk_sb(p, 1, 83) in
  let _2  = pk_sb(p, 2, 69) in let _3  = pk_sb(p, 3, 53) in
  let _4  = pk_sb(p, 4, 95) in let _5  = pk_sb(p, 5, 65) in
  let _6  = pk_sb(p, 6, 85) in let _7  = pk_sb(p, 7, 84) in
  let _8  = pk_sb(p, 8, 72) in let _9  = pk_sb(p, 9, 95) in
  let _10 = pk_sb(p, 10, 67) in let _11 = pk_sb(p, 11, 75) in
  let _12 = pk_sb(p, 12, 80) in let _13 = pk_sb(p, 13, 95) in
  let _14 = pk_sb(p, 14, 79) in let _15 = pk_sb(p, 15, 75) in
  let _16 = pk_sb(p, 16, 10) in
  (sys_write(1, p, 17) == 17) ? 0 : 1;

effect(mmap,write)
fn ga_print_saved(p:int) -> int =
  let _0  = pk_sb(p, 0, 71) in let _1  = pk_sb(p, 1, 83) in
  let _2  = pk_sb(p, 2, 67) in let _3  = pk_sb(p, 3, 75) in
  let _4  = pk_sb(p, 4, 95) in let _5  = pk_sb(p, 5, 83) in
  let _6  = pk_sb(p, 6, 65) in let _7  = pk_sb(p, 7, 86) in
  let _8  = pk_sb(p, 8, 69) in let _9  = pk_sb(p, 9, 68) in
  let _10 = pk_sb(p, 10, 95) in let _11 = pk_sb(p, 11, 79) in
  let _12 = pk_sb(p, 12, 75) in let _13 = pk_sb(p, 13, 10) in
  (sys_write(1, p, 14) == 14) ? 0 : 1;

effect(mmap,write)
fn ga_print_restored(p:int) -> int =
  let _0  = pk_sb(p, 0, 71) in let _1  = pk_sb(p, 1, 83) in
  let _2  = pk_sb(p, 2, 67) in let _3  = pk_sb(p, 3, 75) in
  let _4  = pk_sb(p, 4, 95) in let _5  = pk_sb(p, 5, 82) in
  let _6  = pk_sb(p, 6, 69) in let _7  = pk_sb(p, 7, 83) in
  let _8  = pk_sb(p, 8, 84) in let _9  = pk_sb(p, 9, 79) in
  let _10 = pk_sb(p, 10, 82) in let _11 = pk_sb(p, 11, 69) in
  let _12 = pk_sb(p, 12, 68) in let _13 = pk_sb(p, 13, 95) in
  let _14 = pk_sb(p, 14, 79) in let _15 = pk_sb(p, 15, 75) in
  let _16 = pk_sb(p, 16, 10) in
  (sys_write(1, p, 17) == 17) ? 0 : 1;

effect(mmap,openat,read,write,fsync,close,rename)
fn ga_mode_save(mem:int, path:int) -> int =
  let st = mem + 2304 in
  let _s = ga_st_set(st, 3, 0, 0) in
  let _0 = ga_replay_check_update(st, 3, 100) in
  let _1 = ga_replay_check_update(st, 3, 95) in
  let rc = ga_ckp_save_disk(mem, st + ((_s + _0 + _1) & 0), path) in
  (rc != 0) ? sys_exit(rc) :
  (ga_print_saved(mem + 3328) == 0) ? 0 : sys_exit(66);

effect(mmap,openat,read,write,fsync,close,rename,fstat)
fn ga_mode_load(mem:int, path:int) -> int =
  let st2 = mem + 2560 in
  let rc = ga_ckp_load_disk(mem, path, st2) in
  (rc != 0) ? sys_exit(rc) :
  (ga_replay_check_update(st2, 3, 100) != 47) ? sys_exit(15) :
  (ga_replay_check_update(st2, 3, 95) != 47) ? sys_exit(16) :
  (ga_replay_check_update(st2, 3, 99) != 0) ? sys_exit(17) :
  (ga_replay_check_update(st2, 3, 36) != 48) ? sys_exit(18) :
  (ga_replay_check_update(st2, 2, 500) != 49) ? sys_exit(19) :
  (ga_replay_check_update(st2, 4, 1) != 0) ? sys_exit(20) :
  (ga_print_restored(mem + 3328) == 0) ? 0 : sys_exit(66);

effect(mmap,openat,read,write,fsync,close,rename,fstat)
fn main(argc_dummy:int) -> int =
  let mem = sys_mmap_rw(8192) in
  (mem < 0) ? sys_exit(10) :
  let _rc0 = pk_init_rc(mem) in
  let _ki  = iterate(ga_key_init_step, 32, _rc0 & 0, mem) in
  let ac = cli_argc() in
  (ac <= 1) ? (
    let rc = ga_run_selftest(mem + (_ki & 0)) in
    (rc != 0) ? sys_exit(rc) :
    (ga_print_ok(mem + 3328) == 0) ? 0 : sys_exit(66)
  ) :
  let cmd = cli_argv_ptr(1) in
  let c0 = pk_u8(cmd, 0) in
  (ac >= 3 && c0 == 115) ? ga_mode_save(mem + (_ki & 0), cli_argv_ptr(2)) :
  (ac >= 3 && c0 == 108) ? ga_mode_load(mem + (_ki & 0), cli_argv_ptr(2)) :
  sys_exit(64);
