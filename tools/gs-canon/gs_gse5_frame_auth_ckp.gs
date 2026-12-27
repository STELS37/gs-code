import "gs_pqc_keccak_lib.gs"
import "gs_gsck_lib.gs"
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

/// [gs_gse5_frame_auth_ckp] ga get16le (b, o) -> int [effect: mmap].
effect(mmap) fn ga_get16le(b:int, o:int) -> int =
  pk_u8(b, o) | (pk_u8(b, o + 1) << 8);

/// [gs_gse5_frame_auth_ckp] ga put16le (b, o, v) -> int [effect: mmap].
effect(mmap) fn ga_put16le(b:int, o:int, v:int) -> int =
  let _0 = pk_sb(b, o, v & 255) in
  let _1 = pk_sb(b, o + 1, (v >> 8) & 255) in
  (_0 + _1) & 0;

/// [gs_gse5_frame_auth_ckp] ga get32le (b, o) -> int [effect: mmap].
effect(mmap) fn ga_get32le(b:int, o:int) -> int =
  pk_u8(b, o) | (pk_u8(b, o + 1) << 8) | (pk_u8(b, o + 2) << 16) | (pk_u8(b, o + 3) << 24);

/// [gs_gse5_frame_auth_ckp] ga put32le (b, o, v) -> int [effect: mmap].
effect(mmap) fn ga_put32le(b:int, o:int, v:int) -> int =
  let _0 = pk_sb(b, o, v & 255) in
  let _1 = pk_sb(b, o + 1, (v >> 8) & 255) in
  let _2 = pk_sb(b, o + 2, (v >> 16) & 255) in
  let _3 = pk_sb(b, o + 3, (v >> 24) & 255) in
  (_0 + _1 + _2 + _3) & 0;

/// [gs_gse5_frame_auth_ckp] ga get64le (b, o) -> int [effect: mmap].
effect(mmap) fn ga_get64le(b:int, o:int) -> int =
  ga_get32le(b, o) | (ga_get32le(b, o + 4) << 32);

/// [gs_gse5_frame_auth_ckp] ga put64le (b, o, v) -> int [effect: mmap].
effect(mmap) fn ga_put64le(b:int, o:int, v:int) -> int =
  let _0 = ga_put32le(b, o, v) in
  let _1 = ga_put32le(b, o + 4, v >> 32) in
  (_0 + _1) & 0;

/// [gs_gse5_frame_auth_ckp] ga key init step (acc, i, mem) -> int [effect: mmap].
effect(mmap) fn ga_key_init_step(acc:int, i:int, mem:int) -> int =
  let _0 = pk_sb(mem, 3072 + i, (i * 19 + 93) ^ 165) in
  acc + (_0 & 0);

// Direct zero-loop u64 SHAKE256 (rate=136, suffix=31, olen=32) into mem[0..31].
// Stages key(32B) || dom(4B) || payload(lenB) directly into Keccak state mem[0..199].
// For GSE5 frame: len=64 -> mlen=100 < 136; for GSCK ckp: len=32 -> mlen=68 < 136.
/// [gs_gse5_frame_auth_ckp] ga shake256 mac 64 (mem, dom0, dom1, dom2, ...) -> int [effect: mmap].
effect(mmap) fn ga_shake256_mac_64(mem:int, dom0:int, dom1:int, dom2:int, dom3:int, src:int, off:int) -> int =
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

/// [gs_gse5_frame_auth_ckp] ga shake256 mac 32 (mem, dom0, dom1, dom2, ...) -> int [effect: mmap].
effect(mmap) fn ga_shake256_mac_32(mem:int, dom0:int, dom1:int, dom2:int, dom3:int, src:int, off:int) -> int =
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
/// [gs_gse5_frame_auth_ckp] ga ct eq32 (mem, exp_ptr) -> int [effect: mmap].
effect(mmap) fn ga_ct_eq32(mem:int, exp_ptr:int) -> int =
  (buf_u64(mem, 0)  ^ buf_u64(exp_ptr, 0))  |
  (buf_u64(mem, 8)  ^ buf_u64(exp_ptr, 8))  |
  (buf_u64(mem, 16) ^ buf_u64(exp_ptr, 16)) |
  (buf_u64(mem, 24) ^ buf_u64(exp_ptr, 24));

/// [gs_gse5_frame_auth_ckp] ga store tag32 (mem, dst) -> int [effect: mmap].
effect(mmap) fn ga_store_tag32(mem:int, dst:int) -> int =
  let _0 = buf_set_u64(dst, 0,  buf_u64(mem, 0)) in
  let _1 = buf_set_u64(dst, 8,  buf_u64(mem, 8)) in
  let _2 = buf_set_u64(dst, 16, buf_u64(mem, 16)) in
  let _3 = buf_set_u64(dst, 24, buf_u64(mem, 24)) in
  (_0 + _1 + _2 + _3) & 0;

/// [gs_gse5_frame_auth_ckp] ga fill payload step (acc, i, mem) -> int [effect: mmap].
effect(mmap) fn ga_fill_payload_step(acc:int, i:int, mem:int) -> int =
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
/// [gs_gse5_frame_auth_ckp] ga build frame (mem, epoch, seq) -> int [effect: mmap].
effect(mmap) fn ga_build_frame(mem:int, epoch:int, seq:int) -> int =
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

/// [gs_gse5_frame_auth_ckp] ga verify frame (mem, fl) -> int [effect: mmap].
effect(mmap) fn ga_verify_frame(mem:int, fl:int) -> int =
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
/// [gs_gse5_frame_auth_ckp] ga st set (st, ep, hi, w) -> int [effect: mmap].
effect(mmap) fn ga_st_set(st:int, ep:int, hi:int, w:int) -> int =
  let _0 = ga_put64le(st, 0, ep) in
  let _1 = ga_put64le(st, 8, hi) in
  let _2 = ga_put64le(st, 16, w) in
  (_0 + _1 + _2) & 0;

/// [gs_gse5_frame_auth_ckp] ga replay advance (st, seq, cur_hi, cur_w) -> int [effect: mmap].
effect(mmap) fn ga_replay_advance(st:int, seq:int, cur_hi:int, cur_w:int) -> int =
  let diff = seq - cur_hi in
  let nw = (diff >= 64) ? 1 : ((cur_w << diff) | 1) in
  let _0 = ga_put64le(st, 8, seq) in
  let _1 = ga_put64le(st, 16, nw) in
  (_0 + _1) & 0;

/// [gs_gse5_frame_auth_ckp] ga replay in win (st, seq, cur_hi, cur_w) -> int [effect: mmap].
effect(mmap) fn ga_replay_in_win(st:int, seq:int, cur_hi:int, cur_w:int) -> int =
  let age = cur_hi - seq in
  (age >= 64) ? 48 :
  let bit = 1 << age in
  ((cur_w & bit) != 0) ? 47 :
  ga_put64le(st, 16, cur_w | bit);

/// [gs_gse5_frame_auth_ckp] ga replay check update (st, ep, seq) -> int [effect: mmap].
effect(mmap) fn ga_replay_check_update(st:int, ep:int, seq:int) -> int =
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
/// [gs_gse5_frame_auth_ckp] ga ckp save mem (mem, st) -> int [effect: mmap].
effect(mmap) fn ga_ckp_save_mem(mem:int, st:int) -> int =
  let ck = mem + 2816 in
  let _w = gsck_write_hdr(ck, ga_get64le(st, 0), ga_get64le(st, 8), ga_get64le(st, 16)) in
  let _h = ga_shake256_mac_32(mem + (_w & 0), 71, 83, 67, 75, ck, 0) in
  ga_store_tag32(mem + (_h & 0), ck + 32);

/// [gs_gse5_frame_auth_ckp] ga ckp load mem (mem, ck_len, st_out) -> int [effect: mmap].
effect(mmap) fn ga_ckp_load_mem(mem:int, ck_len:int, st_out:int) -> int =
  let ck = mem + 2816 in
  (gsck_hdr_valid(ck, ck_len) != 1) ? 52 :
  let _h = ga_shake256_mac_32(mem, 71, 83, 67, 75, ck, 0) in
  (gsck_ct_eq32(mem + (_h & 0), ck + 32) != 1) ? 52 :
  ga_st_set(st_out, ga_get32le(ck, 4), ga_get64le(ck, 8), ga_get64le(ck, 16));

// Atomic hardened disk save via shared gs_gsck_lib.gs.
/// [gs_gse5_frame_auth_ckp] ga ckp save disk (mem, st, path) -> int [effect: mmap, openat, write, fsync, close, rename].
effect(mmap,openat,write,fsync,close,rename) fn ga_ckp_save_disk(mem:int, st:int, path:int) -> int =
  let _cs = ga_ckp_save_mem(mem, st) in
  gsck_disk_commit(mem + 2816 + (_cs & 0), path, mem + 3584, mem + 4608);

// Hardened disk load via shared gs_gsck_lib.gs.
/// [gs_gse5_frame_auth_ckp] ga ckp load disk (mem, path, st_out) -> int [effect: mmap, openat, read, close, fstat].
effect(mmap,openat,read,close,fstat) fn ga_ckp_load_disk(mem:int, path:int, st_out:int) -> int =
  let rc = gsck_disk_read_verified(path, mem + 2816, mem + 4224) in
  (rc != 0) ? rc :
  ga_ckp_load_mem(mem, 64, st_out);

/// [gs_gse5_frame_auth_ckp] ga magic flip step (acc, i, mem) -> int [effect: mmap].
effect(mmap) fn ga_magic_flip_step(acc:int, i:int, mem:int) -> int =
  let f = mem + 2048 in
  let orig = pk_u8(f, i) in
  let _1 = pk_sb(f, i, orig ^ 1) in
  let rc = ga_verify_frame(mem, 102) in
  let _2 = pk_sb(f, i, orig) in
  (rc != 44 && acc == 0) ? (80 + i) : (acc + ((_1 + _2) & 0));

/// [gs_gse5_frame_auth_ckp] ga hlen flip step (acc, i, mem) -> int [effect: mmap].
effect(mmap) fn ga_hlen_flip_step(acc:int, i:int, mem:int) -> int =
  let f = mem + 2048 in
  let orig = pk_u8(f, 4 + i) in
  let _1 = pk_sb(f, 4 + i, orig ^ 1) in
  let rc = ga_verify_frame(mem, 102) in
  let _2 = pk_sb(f, 4 + i, orig) in
  (rc != 45 && acc == 0) ? (90 + i) : (acc + ((_1 + _2) & 0));

/// [gs_gse5_frame_auth_ckp] ga body flip step (acc, i, mem) -> int [effect: mmap].
effect(mmap) fn ga_body_flip_step(acc:int, i:int, mem:int) -> int =
  let f = mem + 2048 in
  let pos = 6 + i in
  let orig = pk_u8(f, pos) in
  let _1 = pk_sb(f, pos, orig ^ 1) in
  let rc = ga_verify_frame(mem, 102) in
  let _2 = pk_sb(f, pos, orig) in
  (rc != 46 && acc == 0) ? (100 + i) : (acc + ((_1 + _2) & 0));

/// [gs_gse5_frame_auth_ckp] ga ckp flip step (acc, i, mem) -> int [effect: mmap].
effect(mmap) fn ga_ckp_flip_step(acc:int, i:int, mem:int) -> int =
  let ck = mem + 2816 in
  let st2 = mem + 2560 in
  let orig = pk_u8(ck, i) in
  let _1 = pk_sb(ck, i, orig ^ 1) in
  let rc = ga_ckp_load_mem(mem, 64, st2) in
  let _2 = pk_sb(ck, i, orig) in
  (rc != 52 && acc == 0) ? (200 + i) : (acc + ((_1 + _2) & 0));

/// [gs_gse5_frame_auth_ckp] ga run selftest (mem) -> int [effect: mmap].
effect(mmap) fn ga_run_selftest(mem:int) -> int =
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

/// [gs_gse5_frame_auth_ckp] ga print ok (p) -> int [effect: mmap, write].
effect(mmap,write) fn ga_print_ok(p:int) -> int =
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

/// [gs_gse5_frame_auth_ckp] ga print saved (p) -> int [effect: mmap, write].
effect(mmap,write) fn ga_print_saved(p:int) -> int =
  let _0  = pk_sb(p, 0, 71) in let _1  = pk_sb(p, 1, 83) in
  let _2  = pk_sb(p, 2, 67) in let _3  = pk_sb(p, 3, 75) in
  let _4  = pk_sb(p, 4, 95) in let _5  = pk_sb(p, 5, 83) in
  let _6  = pk_sb(p, 6, 65) in let _7  = pk_sb(p, 7, 86) in
  let _8  = pk_sb(p, 8, 69) in let _9  = pk_sb(p, 9, 68) in
  let _10 = pk_sb(p, 10, 95) in let _11 = pk_sb(p, 11, 79) in
  let _12 = pk_sb(p, 12, 75) in let _13 = pk_sb(p, 13, 10) in
  (sys_write(1, p, 14) == 14) ? 0 : 1;

/// [gs_gse5_frame_auth_ckp] ga print restored (p) -> int [effect: mmap, write].
effect(mmap,write) fn ga_print_restored(p:int) -> int =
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

/// [gs_gse5_frame_auth_ckp] ga mode save (mem, path) -> int [effect: mmap, openat, read, write, fsync, close, rename].
effect(mmap,openat,read,write,fsync,close,rename) fn ga_mode_save(mem:int, path:int) -> int =
  let st = mem + 2304 in
  let _s = ga_st_set(st, 3, 0, 0) in
  let _0 = ga_replay_check_update(st, 3, 100) in
  let _1 = ga_replay_check_update(st, 3, 95) in
  let rc = ga_ckp_save_disk(mem, st + ((_s + _0 + _1) & 0), path) in
  (rc != 0) ? sys_exit(rc) :
  (ga_print_saved(mem + 3328) == 0) ? 0 : sys_exit(66);

/// [gs_gse5_frame_auth_ckp] ga mode load (mem, path) -> int [effect: mmap, openat, read, write, fsync, close, rename, fstat].
effect(mmap,openat,read,write,fsync,close,rename,fstat) fn ga_mode_load(mem:int, path:int) -> int =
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

/// [gs_gse5_frame_auth_ckp] main (argc_dummy) -> int [effect: mmap, openat, read, write, fsync, close, rename, fstat].
effect(mmap,openat,read,write,fsync,close,rename,fstat) fn main(argc_dummy:int) -> int =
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
