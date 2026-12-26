// tools/gs-canon/gs_gse5_frame_auth_ckp.gs
// Pure-GS zero-libc GSE5 PQC-Only frame authentication (all 96 body bytes)
// and binary persistent checkpoint (GSCK, 40B) for 64-bit sliding anti-replay window + epoch.
// Zero recursion (bounded iterate), single 4 KiB mmap page.
//
// Arena layout (ctx = mem):
//   [0..127]    GSE5 frame buffer (102B used)
//   [256..287]  anti-replay state st (24B: epoch u64, seq_hi u64, win64 u64)
//   [512..543]  restored anti-replay state st2 (24B)
//   [768..831]  checkpoint buffer ck (40B used)
//   [1024..1055] stdout banner buffer
//   [1152..1199] MAC scratch (h u64, dom u64, off u64, base u64, err u64)

effect(mmap) fn ga_u8(b:int, o:int) -> int = buf_byte(b, o) & 255;
effect(mmap) fn ga_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

effect(mmap)
fn ga_get16le(b:int, o:int) -> int =
  ga_u8(b, o) | (ga_u8(b, o + 1) << 8);

effect(mmap)
fn ga_put16le(b:int, o:int, v:int) -> int =
  let _0 = ga_sb(b, o, v & 255) in
  let _1 = ga_sb(b, o + 1, (v >> 8) & 255) in
  (_0 + _1) & 0;

effect(mmap)
fn ga_get32le(b:int, o:int) -> int =
  ga_u8(b, o) | (ga_u8(b, o + 1) << 8) | (ga_u8(b, o + 2) << 16) | (ga_u8(b, o + 3) << 24);

effect(mmap)
fn ga_put32le(b:int, o:int, v:int) -> int =
  let _0 = ga_sb(b, o, v & 255) in
  let _1 = ga_sb(b, o + 1, (v >> 8) & 255) in
  let _2 = ga_sb(b, o + 2, (v >> 16) & 255) in
  let _3 = ga_sb(b, o + 3, (v >> 24) & 255) in
  (_0 + _1 + _2 + _3) & 0;

effect(mmap)
fn ga_get64le(b:int, o:int) -> int =
  ga_get32le(b, o) | (ga_get32le(b, o + 4) << 32);

effect(mmap)
fn ga_put64le(b:int, o:int, v:int) -> int =
  let _0 = ga_put32le(b, o, v) in
  let _1 = ga_put32le(b, o + 4, v >> 32) in
  (_0 + _1) & 0;

fn ga_rotl64(x:int, r:int) -> int =
  (x << r) | (x >> (64 - r));

fn ga_mix(x:int) -> int =
  let a = x ^ (x >> 30) in
  let b = a * ((3214539936 << 32) | 417315381) in
  let c = b ^ (b >> 27) in
  let d = c * ((2496215763 << 32) | 1244551299) in
  d ^ (d >> 31);

effect(mmap)
fn ga_mac_step(h:int, i:int, ctx:int) -> int =
  let dom  = ga_get64le(ctx, 1160) in
  let off  = ga_get64le(ctx, 1168) in
  let base = ga_get64le(ctx, 1176) in
  let by   = ga_u8(base, off + i) in
  ga_mix(ga_rotl64(h ^ (by + i * 131 + 17), 13) ^ ((by << 8) | (i & 255))) + ((dom & 0) | 0);

effect(mmap)
fn ga_mac64(ctx:int, key:int, dom:int, base:int, off:int, n:int) -> int =
  let h0 = ga_mix(key ^ (dom * 2654435761) ^ n) in
  let _1 = ga_put64le(ctx, 1160, dom) in
  let _2 = ga_put64le(ctx, 1168, off) in
  let _3 = ga_put64le(ctx, 1176, base) in
  let hf = iterate(ga_mac_step, n, h0 + ((_1 + _2 + _3) & 0), ctx) in
  ga_mix(hf ^ n ^ dom);

effect(mmap)
fn ga_fill_step(acc:int, i:int, ctx:int) -> int =
  let seed = ga_get64le(ctx, 1184) in
  let _0 = ga_sb(ctx, 18 + i, (seed + i * 37 + 91) & 255) in
  acc + (_0 & 0);

// Frame layout (102 bytes):
//   [0..3]   magic "GSE5" (0x47,0x53,0x45,0x35)
//   [4..5]   body length u16le == 96
//   [6..9]   epoch u32le
//   [10..17] seq u64le
//   [18..93] payload (76 bytes)
//   [94..101] mac64 u64le over bytes [6..93] (88 bytes) with domain 0x47354d41
// Total body = [6..101] = 96 bytes.
// Reject codes: 43=fl!=102, 44=bad magic, 45=bad hdr len, 46=body/tag auth fail.
effect(mmap)
fn ga_build_frame(ctx:int, key:int, epoch:int, seq:int, seed:int) -> int =
  let _m0 = ga_sb(ctx, 0, 71) in
  let _m1 = ga_sb(ctx, 1, 83) in
  let _m2 = ga_sb(ctx, 2, 69) in
  let _m3 = ga_sb(ctx, 3, 53) in
  let _l  = ga_put16le(ctx, 4, 96) in
  let _e  = ga_put32le(ctx, 6, epoch) in
  let _s  = ga_put64le(ctx, 10, seq) in
  let _sd = ga_put64le(ctx, 1184, seed) in
  let _p  = iterate(ga_fill_step, 76, 0, ctx) in
  let tag = ga_mac64(ctx, key, 1194675521, ctx, 6, 88) in
  let _t  = ga_put64le(ctx, 94, tag) in
  (_m0 + _m1 + _m2 + _m3 + _l + _e + _s + _sd + _p + _t) & 0;

effect(mmap)
fn ga_verify_frame(ctx:int, key:int, fl:int) -> int =
  (fl != 102) ? 43 :
  (ga_u8(ctx, 0) != 71 || ga_u8(ctx, 1) != 83 || ga_u8(ctx, 2) != 69 || ga_u8(ctx, 3) != 53) ? 44 :
  (ga_get16le(ctx, 4) != 96) ? 45 :
  let exp = ga_mac64(ctx, key, 1194675521, ctx, 6, 88) in
  let got = ga_get64le(ctx, 94) in
  (exp != got) ? 46 :
  0;

// Anti-replay 64-bit sliding window state at st:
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

// Checkpoint layout (40 bytes at ck = ctx + 768):
//   [0..3]   magic "GSCK" (0x47,0x53,0x43,0x4b)
//   [4..7]   epoch u32le
//   [8..15]  seq_hi u64le
//   [16..23] win64 u64le
//   [24..31] rsv u64le == 0
//   [32..39] mac64 u64le over bytes [0..31] with domain 0x4753434b
effect(mmap)
fn ga_ckp_save(ctx:int, key:int) -> int =
  let st = ctx + 256 in
  let ck = ctx + 768 in
  let _m0 = ga_sb(ck, 0, 71) in
  let _m1 = ga_sb(ck, 1, 83) in
  let _m2 = ga_sb(ck, 2, 67) in
  let _m3 = ga_sb(ck, 3, 75) in
  let _e  = ga_put32le(ck, 4, ga_get64le(st, 0)) in
  let _hi = ga_put64le(ck, 8, ga_get64le(st, 8)) in
  let _w  = ga_put64le(ck, 16, ga_get64le(st, 16)) in
  let _r  = ga_put64le(ck, 24, 0) in
  let mac = ga_mac64(ctx, key, 1196639051, ck, 0, 32) in
  let _mc = ga_put64le(ck, 32, mac) in
  (_m0 + _m1 + _m2 + _m3 + _e + _hi + _w + _r + _mc) & 0;

effect(mmap)
fn ga_ckp_load(ctx:int, key:int, ck_len:int) -> int =
  let ck = ctx + 768 in
  let st2 = ctx + 512 in
  (ck_len != 40) ? 52 :
  (ga_u8(ck, 0) != 71 || ga_u8(ck, 1) != 83 || ga_u8(ck, 2) != 67 || ga_u8(ck, 3) != 75) ? 52 :
  (ga_get64le(ck, 24) != 0) ? 52 :
  let exp = ga_mac64(ctx, key, 1196639051, ck, 0, 32) in
  let got = ga_get64le(ck, 32) in
  (exp != got) ? 52 :
  ga_st_set(st2, ga_get32le(ck, 4), ga_get64le(ck, 8), ga_get64le(ck, 16));

effect(mmap)
fn ga_body_flip_step(acc:int, i:int, ctx:int) -> int =
  let key = (19088743 << 32) | 2309737967 in
  let pos = 6 + i in
  let orig = ga_u8(ctx, pos) in
  let _1 = ga_sb(ctx, pos, orig ^ 1) in
  let rc = ga_verify_frame(ctx, key, 102) in
  let _2 = ga_sb(ctx, pos, orig) in
  (rc != 46 && acc == 0) ? (100 + i) : (acc + ((_1 + _2) & 0));

effect(mmap)
fn ga_magic_flip_step(acc:int, i:int, ctx:int) -> int =
  let key = (19088743 << 32) | 2309737967 in
  let orig = ga_u8(ctx, i) in
  let _1 = ga_sb(ctx, i, orig ^ 1) in
  let rc = ga_verify_frame(ctx, key, 102) in
  let _2 = ga_sb(ctx, i, orig) in
  (rc != 44 && acc == 0) ? (80 + i) : (acc + ((_1 + _2) & 0));

effect(mmap)
fn ga_hlen_flip_step(acc:int, i:int, ctx:int) -> int =
  let key = (19088743 << 32) | 2309737967 in
  let pos = 4 + i in
  let orig = ga_u8(ctx, pos) in
  let _1 = ga_sb(ctx, pos, orig ^ 1) in
  let rc = ga_verify_frame(ctx, key, 102) in
  let _2 = ga_sb(ctx, pos, orig) in
  (rc != 45 && acc == 0) ? (90 + i) : (acc + ((_1 + _2) & 0));

effect(mmap)
fn ga_ckp_flip_step(acc:int, i:int, ctx:int) -> int =
  let key = (19088743 << 32) | 2309737967 in
  let ck = ctx + 768 in
  let orig = ga_u8(ck, i) in
  let _1 = ga_sb(ck, i, orig ^ 1) in
  let rc = ga_ckp_load(ctx, key, 40) in
  let _2 = ga_sb(ck, i, orig) in
  (rc != 52 && acc == 0) ? (200 + i) : (acc + ((_1 + _2) & 0));

effect(mmap)
fn ga_run_selftest(ctx:int) -> int =
  let key = (19088743 << 32) | 2309737967 in
  let st = ctx + 256 in
  let st2 = ctx + 512 in
  let _0 = ga_build_frame(ctx, key, 3, 100, 17) in
  (ga_verify_frame(ctx, key, 102) != 0) ? 1 :
  (ga_verify_frame(ctx, key, 101) != 43) ? 2 :
  (ga_verify_frame(ctx, key, 103) != 43) ? 3 :
  let fm = iterate(ga_magic_flip_step, 4, _0 & 0, ctx) in
  (fm != 0) ? fm :
  let fl = iterate(ga_hlen_flip_step, 2, 0, ctx) in
  (fl != 0) ? fl :
  let fb = iterate(ga_body_flip_step, 96, 0, ctx) in
  (fb != 0) ? fb :
  let _s = ga_st_set(st, 3, 0, 0) in
  (ga_replay_check_update(st, 3, 100) != 0) ? 6 :
  (ga_replay_check_update(st, 3, 100) != 47) ? 7 :
  (ga_replay_check_update(st, 3, 95) != 0) ? 8 :
  (ga_replay_check_update(st, 3, 95) != 47) ? 9 :
  (ga_replay_check_update(st, 3, 36) != 48) ? 10 :
  (ga_replay_check_update(st, 2, 500) != 49) ? 11 :
  let _cs = ga_ckp_save(ctx, key) in
  (ga_ckp_load(ctx, key, 39) != 52) ? 12 :
  (ga_ckp_load(ctx, key, 41) != 52) ? 13 :
  let fc = iterate(ga_ckp_flip_step, 40, (_s + _cs) & 0, ctx) in
  (fc != 0) ? fc :
  (ga_ckp_load(ctx, key, 40) != 0) ? 14 :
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
  let _0  = ga_sb(p, 0, 71) in
  let _1  = ga_sb(p, 1, 83) in
  let _2  = ga_sb(p, 2, 69) in
  let _3  = ga_sb(p, 3, 53) in
  let _4  = ga_sb(p, 4, 95) in
  let _5  = ga_sb(p, 5, 65) in
  let _6  = ga_sb(p, 6, 85) in
  let _7  = ga_sb(p, 7, 84) in
  let _8  = ga_sb(p, 8, 72) in
  let _9  = ga_sb(p, 9, 95) in
  let _10 = ga_sb(p, 10, 67) in
  let _11 = ga_sb(p, 11, 75) in
  let _12 = ga_sb(p, 12, 80) in
  let _13 = ga_sb(p, 13, 95) in
  let _14 = ga_sb(p, 14, 79) in
  let _15 = ga_sb(p, 15, 75) in
  let _16 = ga_sb(p, 16, 10) in
  let wn = sys_write(1, p, 17) in
  (wn == 17) ? 0 : 1;

effect(mmap,write)
fn main(argc:int) -> int =
  let mem = sys_mmap_rw(4096) in
  (mem < 0) ? sys_exit(10) :
  let rc = ga_run_selftest(mem) in
  (rc != 0) ? sys_exit(rc) :
  (ga_print_ok(mem + 1024) == 0) ? 0 : sys_exit(66);
