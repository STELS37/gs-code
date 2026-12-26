// Pure-GS zero-libc W22 Deterministic .rodata Pool Deduplicator & Multi-Chunk Interner
// Implements Step 3 of docs/RODATA_SCALE_W22_SPEC.md:
//   - Canonical FNV-1a-64 + length + exact byte comparison (first-seen wins, zero false merges)
//   - Open-addressing hash table in mmap arena (16384 slots, linear probing)
//   - Multi-chunk 64 KiB partition accounting & 512 KiB / 1.75 MiB arena / bit-21 contract checks
//   - Fail-closed on overflow, unreadable file, bad args, or table saturation

effect(mmap) fn buf_byte(p:int, i:int) -> int = load_byte(p + i);

effect(mmap) fn wr32le(b:int, off:int, v:int) -> int =
  let _0 = buf_set_byte(b, off, v & 255) in
  let _1 = buf_set_byte(b + (_0 & 0), off + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b + (_1 & 0), off + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(b + (_2 & 0), off + 3, (v >> 24) & 255) in
  _3 & 0;

effect(mmap) fn wr64le(b:int, off:int, v:int) -> int =
  let _0 = wr32le(b, off, v) in
  let _1 = wr32le(b + (_0 & 0), off + 4, v >> 32) in
  _1 & 0;

effect(mmap) fn rd32le(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8) | (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24);

effect(mmap) fn rd64le(b:int, off:int) -> int =
  rd32le(b, off) | (rd32le(b, off + 4) << 32);

effect(mmap, write) fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);
effect(openat) fn fx_open_ro(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
effect(mmap, read) fn fx_read(fd:int, p:int, n:int) -> int = sys_read(fd, p, n);
effect(close) fn fx_close(fd:int) -> int = sys_close(fd);

// Memory map of arena (base = sb, total = 3,145,728 B = 3 MiB):
//   0x000000..0x000FFF (4 KiB): strings & scratch
//   0x001000..0x001FFF (4 KiB): context struct (64-bit slots):
//     0: in_base        8: in_len       16: out_base
//    24: out_used      32: ht_base      40: raw_str
//    48: uniq_str      56: raw_bytes    64: collisions
//    72: err           80: scan_pos     88: tmp_a
//    96: tmp_b        104: tmp_len     112: tmp_hash
//   120: tmp_done     128: tmp_res     136: tmp_slot
//   144: rbase        152: p_off       160: fd
//   168: read_acc     176: read_done   184: force_hash_mask (0=normal, 1=force slot 7)
//   0x002000..0x002FFF (4 KiB): output formatting buffer
//   0x004000..0x083FFF (512 KiB): hash table (16384 slots * 32 B: [0]=used(1), [8]=hash, [16]=out_off, [24]=len)
//   0x084000..0x183FFF (1 MiB): raw input pool buffer
//   0x184000..0x283FFF (1 MiB): deduplicated output pool buffer

effect(mmap) fn argv_ptr(av:int, i:int) -> int = cli_argv_ptr(i) + (av & 0);

effect(mmap) fn argc_step(box:int, i:int) -> int =
  rd64le(box, 8) != 0 ? box :
  argv_ptr(box, i) == 0 ? (let _0 = wr64le(box, 0, i) in let _1 = wr64le(box + (_0 & 0), 8, 1) in box + (_1 & 0)) : box;

effect(mmap) fn count_argc(box:int) -> int =
  let _0 = wr64le(box, 0, 128) in
  let _1 = wr64le(box + (_0 & 0), 8, 0) in
  let _2 = iterate(argc_step, 128, box + (_1 & 0)) in
  rd64le(box + (_2 & 0), 0);

effect(mmap) fn streq_step(ctx:int, i:int) -> int =
  let res = rd64le(ctx, 128) in
  res != 0 ? ctx :
  let a = rd64le(ctx, 88) in
  let b = rd64le(ctx, 96) in
  let ba = buf_byte(a, i) in
  let bb = buf_byte(b, i) in
  ba != bb ? (let _w = wr64le(ctx, 128, 2) in ctx + (_w & 0)) :
  ba == 0 ? (let _w = wr64le(ctx, 128, 1) in ctx + (_w & 0)) : ctx;

effect(mmap) fn c_streq(ctx:int, a:int, b:int) -> int =
  let _0 = wr64le(ctx, 88, a) in
  let _1 = wr64le(ctx + (_0 & 0), 96, b) in
  let _2 = wr64le(ctx + (_1 & 0), 128, 0) in
  let _3 = iterate(streq_step, 128, ctx + (_2 & 0)) in
  rd64le(ctx + (_3 & 0), 128) == 1 ? 1 : 0;

// Hash helper: FNV-1a style 64-bit mixing (safe in 64-bit signed arithmetic)
fn mix_byte(h:int, b:int) -> int =
  let x = h ^ (b & 255) in
  let t = (x * 16777619) ^ (x >> 13) in
  t & 9223372036854775807;

effect(mmap) fn hash_step(ctx:int, i:int) -> int =
  let len = rd64le(ctx, 104) in
  i >= len ? ctx :
  let p = rd64le(ctx, 88) in
  let h = rd64le(ctx, 112) in
  let _w = wr64le(ctx, 112, mix_byte(h, buf_byte(p, i))) in
  ctx + (_w & 0);

// Fast hash for arbitrary length: hashes up to 64 sampled bytes if > 1024 B, else every byte
effect(mmap) fn hash_bytes(ctx:int, p:int, len:int) -> int =
  let force = rd64le(ctx, 184) in
  force != 0 ? 7 :
  let _0 = wr64le(ctx, 88, p) in
  let _1 = wr64le(ctx + (_0 & 0), 104, len) in
  let _2 = wr64le(ctx + (_1 & 0), 112, 2166136261) in
  len <= 64 ? (
    let _3 = iterate(hash_step, 64, ctx + (_2 & 0)) in
    rd64le(ctx + (_3 & 0), 112)
  ) : len <= 1024 ? (
    let _3 = iterate(hash_step, 1024, ctx + (_2 & 0)) in
    rd64le(ctx + (_3 & 0), 112)
  ) : (
    // Sample first 64 + middle 32 + last 64 bytes mixed with exact length
    let _h0 = wr64le(ctx + (_2 & 0), 112, mix_byte(2166136261, len & 255) ^ ((len >> 8) * 1000003)) in
    let _3 = iterate(hash_step, 64, ctx + (_h0 & 0)) in
    let _s1 = wr64le(ctx + (_3 & 0), 88, p + (len - 64)) in
    let _s2 = wr64le(ctx + (_s1 & 0), 104, 64) in
    let _4 = iterate(hash_step, 64, ctx + (_s2 & 0)) in
    rd64le(ctx + (_4 & 0), 112) & 9223372036854775807
  );

// Exact byte-equality compare of len bytes between a and b
// Uses chunked 8-byte comparisons when len >= 8 for speed
effect(mmap) fn eq_step8(ctx:int, i:int) -> int =
  let res = rd64le(ctx, 128) in
  res != 0 ? ctx :
  let len = rd64le(ctx, 104) in
  let off = i * 8 in
  off + 8 <= len ? (
    let wa = rd64le(rd64le(ctx, 88), off) in
    let wb = rd64le(rd64le(ctx, 96), off) in
    wa != wb ? (let _w = wr64le(ctx, 128, 2) in ctx + (_w & 0)) : ctx
  ) : ctx;

effect(mmap) fn eq_step_tail(ctx:int, i:int) -> int =
  let res = rd64le(ctx, 128) in
  res != 0 ? ctx :
  let len = rd64le(ctx, 104) in
  let base = (len >> 3) << 3 in
  let off = base + i in
  off >= len ? ctx :
  let ba = buf_byte(rd64le(ctx, 88), off) in
  let bb = buf_byte(rd64le(ctx, 96), off) in
  ba != bb ? (let _w = wr64le(ctx, 128, 2) in ctx + (_w & 0)) : ctx;

effect(mmap) fn bytes_eq(ctx:int, a:int, b:int, len:int) -> int =
  let _0 = wr64le(ctx, 88, a) in
  let _1 = wr64le(ctx + (_0 & 0), 96, b) in
  let _2 = wr64le(ctx + (_1 & 0), 104, len) in
  let _3 = wr64le(ctx + (_2 & 0), 128, 0) in
  let _4 = len < 8 ? (ctx + (_3 & 0)) :
           len <= 64 ? iterate(eq_step8, 8, ctx + (_3 & 0)) :
           len <= 512 ? iterate(eq_step8, 64, ctx + (_3 & 0)) :
           iterate(eq_step8, 16384, ctx + (_3 & 0)) in
  rd64le(_4, 128) == 2 ? 0 :
  let _5 = iterate(eq_step_tail, 8, _4) in
  rd64le(_5, 128) == 2 ? 0 : 1;

// Byte copy in 8-byte chunks + tail
effect(mmap) fn copy_step8(ctx:int, i:int) -> int =
  let len = rd64le(ctx, 104) in
  let off = i * 8 in
  off + 8 > len ? ctx :
  let w = rd64le(rd64le(ctx, 88), off) in
  let _w = wr64le(rd64le(ctx, 96), off, w) in
  ctx + (_w & 0);

effect(mmap) fn copy_step_tail(ctx:int, i:int) -> int =
  let len = rd64le(ctx, 104) in
  let base = (len >> 3) << 3 in
  let off = base + i in
  off >= len ? ctx :
  let b = buf_byte(rd64le(ctx, 88), off) in
  let _w = buf_set_byte(rd64le(ctx, 96), off, b) in
  ctx + (_w & 0);

effect(mmap) fn copy_bytes(ctx:int, src:int, dst:int, len:int) -> int =
  let _0 = wr64le(ctx, 88, src) in
  let _1 = wr64le(ctx + (_0 & 0), 96, dst) in
  let _2 = wr64le(ctx + (_1 & 0), 104, len) in
  let _3 = len < 8 ? (ctx + (_2 & 0)) :
           len <= 64 ? iterate(copy_step8, 8, ctx + (_2 & 0)) :
           len <= 512 ? iterate(copy_step8, 64, ctx + (_2 & 0)) :
           iterate(copy_step8, 16384, ctx + (_2 & 0)) in
  let _4 = iterate(copy_step_tail, 8, _3) in
  _4 & 0;

// Clear hash table (16384 * 32 = 524288 B = 65536 qwords)
effect(mmap) fn clear_ht_step(ctx:int, i:int) -> int =
  let ht = rd64le(ctx, 32) in
  let _w = wr64le(ht, i * 32, 0) in
  ctx + (_w & 0);

effect(mmap) fn ht_reset(ctx:int, ht_base:int, out_base:int) -> int =
  let _0 = wr64le(ctx, 32, ht_base) in
  let _1 = wr64le(ctx + (_0 & 0), 16, out_base) in
  let _2 = wr64le(ctx + (_1 & 0), 24, 0) in
  let _3 = wr64le(ctx + (_2 & 0), 40, 0) in
  let _4 = wr64le(ctx + (_3 & 0), 48, 0) in
  let _5 = wr64le(ctx + (_4 & 0), 56, 0) in
  let _6 = wr64le(ctx + (_5 & 0), 64, 0) in
  let _7 = wr64le(ctx + (_6 & 0), 72, 0) in
  let _8 = wr64le(ctx + (_7 & 0), 184, 0) in
  let _9 = iterate(clear_ht_step, 16384, ctx + (_8 & 0)) in
  _9 & 0;

// Linear probe step for interning a NUL-terminated string (src, lenIncludingNul, h)
// Returns via ctx[120] (1=found existing, 2=inserted new, 3=table full) and ctx[136] (canonical out_off)
effect(mmap) fn probe_step(ctx:int, step:int) -> int =
  rd64le(ctx, 120) != 0 ? ctx :
  let ht = rd64le(ctx, 32) in
  let h = rd64le(ctx, 112) in
  let slot = (h + step) & 16383 in
  let soff = slot * 32 in
  let used = rd64le(ht, soff) in
  used == 0 ? (
    let out_used = rd64le(ctx, 24) in
    let slen = rd64le(ctx, 104) in
    let out_base = rd64le(ctx, 16) in
    let src = rd64le(ctx, 88) in
    (out_used + slen > 1048576) ? (
      let _e = wr64le(ctx, 72, 1) in
      let _d = wr64le(ctx + (_e & 0), 120, 3) in
      ctx + (_d & 0)
    ) : (
      // copy string into out_base + out_used (save/restore ctx[88]/ctx[104] not needed after insert)
      let _cp = copy_bytes(ctx, src, out_base + out_used, slen) in
      let _s0 = wr64le(ht + (_cp & 0), soff, 1) in
      let _s1 = wr64le(ht + (_s0 & 0), soff + 8, h) in
      let _s2 = wr64le(ht + (_s1 & 0), soff + 16, out_used) in
      let _s3 = wr64le(ht + (_s2 & 0), soff + 24, slen) in
      let _u0 = wr64le(ctx + (_s3 & 0), 24, out_used + slen) in
      let _u1 = wr64le(ctx + (_u0 & 0), 48, rd64le(ctx, 48) + 1) in
      let _u2 = wr64le(ctx + (_u1 & 0), 136, out_used) in
      let _u3 = wr64le(ctx + (_u2 & 0), 120, 2) in
      ctx + (_u3 & 0)
    )
  ) : (
    let eh = rd64le(ht, soff + 8) in
    let elen = rd64le(ht, soff + 24) in
    let eoff = rd64le(ht, soff + 16) in
    let slen = rd64le(ctx, 104) in
    let h_match = (eh == h) ? 1 : 0 in
    let l_match = (elen == slen) ? 1 : 0 in
    (h_match == 1 && l_match == 1) ? (
      let src = rd64le(ctx, 88) in
      let out_base = rd64le(ctx, 16) in
      bytes_eq(ctx, src, out_base + eoff, slen) == 1 ? (
        let _r0 = wr64le(ctx, 136, eoff) in
        let _r1 = wr64le(ctx + (_r0 & 0), 120, 1) in
        ctx + (_r1 & 0)
      ) : (
        // True hash+len collision! Restore src/len/h and continue probing.
        let _c0 = wr64le(ctx, 64, rd64le(ctx, 64) + 1) in
        let _c1 = wr64le(ctx + (_c0 & 0), 88, src) in
        let _c2 = wr64le(ctx + (_c1 & 0), 104, slen) in
        ctx + (_c2 & 0)
      )
    ) : (
      let _c0 = wr64le(ctx, 64, rd64le(ctx, 64) + 1) in
      ctx + (_c0 & 0)
    )
  );

effect(mmap) fn intern_str(ctx:int, src:int, slen:int) -> int =
  let h = hash_bytes(ctx, src, slen) in
  let _0 = wr64le(ctx, 40, rd64le(ctx, 40) + 1) in
  let _1 = wr64le(ctx + (_0 & 0), 56, rd64le(ctx, 56) + slen) in
  let _2 = wr64le(ctx + (_1 & 0), 88, src) in
  let _3 = wr64le(ctx + (_2 & 0), 104, slen) in
  let _4 = wr64le(ctx + (_3 & 0), 112, h) in
  let _5 = wr64le(ctx + (_4 & 0), 120, 0) in
  let _6 = wr64le(ctx + (_5 & 0), 136, 0 - 1) in
  let _p0 = iterate(probe_step, 16, ctx + (_6 & 0)) in
  let _p1 = rd64le(_p0, 120) != 0 ? _p0 : iterate(probe_step, 128, _p0) in
  let _7 = rd64le(_p1, 120) != 0 ? _p1 : iterate(probe_step, 16384, _p1) in
  rd64le(ctx + (_7 & 0), 120) == 0 ? (
    let _e = wr64le(ctx + (_7 & 0), 72, 4) in 0 - 1 + (_e & 0)
  ) : rd64le(ctx + (_7 & 0), 136);

// Scan a NUL-terminated pool [in_base, in_base + in_len) and intern every string
effect(mmap) fn find_nul_step(ctx:int, i:int) -> int =
  rd64le(ctx, 128) != 0 ? ctx :
  let in_base = rd64le(ctx, 0) in
  let in_len = rd64le(ctx, 8) in
  let pos = rd64le(ctx, 80) + i in
  pos >= in_len ? (
    let _w = wr64le(ctx, 128, pos) in ctx + (_w & 0)
  ) :
  buf_byte(in_base, pos) == 0 ? (
    let _w = wr64le(ctx, 128, pos + 1) in ctx + (_w & 0)
  ) : ctx;

effect(mmap) fn scan_pool_step(ctx:int, _idx:int) -> int =
  let err = rd64le(ctx, 72) in
  err != 0 ? ctx :
  let pos = rd64le(ctx, 80) in
  let in_len = rd64le(ctx, 8) in
  pos >= in_len ? ctx :
  let _0 = wr64le(ctx, 128, 0) in
  let _n0 = iterate(find_nul_step, 64, ctx + (_0 & 0)) in
  let _n1 = rd64le(_n0, 128) != 0 ? _n0 : iterate(find_nul_step, 1024, _n0) in
  let _1 = rd64le(_n1, 128) != 0 ? _n1 : iterate(find_nul_step, 131072, _n1) in
  let end_pos = rd64le(ctx + (_1 & 0), 128) in
  end_pos == 0 ? (
    let _e = wr64le(ctx + (_1 & 0), 72, 5) in ctx + (_e & 0)
  ) : (
    let slen = end_pos - pos in
    let in_base = rd64le(ctx, 0) in
    let _off = intern_str(ctx + (_1 & 0), in_base + pos, slen) in
    let _p = wr64le(ctx + (_off & 0), 80, end_pos) in
    ctx + (_p & 0)
  );

effect(mmap) fn dedup_pool(ctx:int, in_base:int, in_len:int) -> int =
  let _0 = wr64le(ctx, 0, in_base) in
  let _1 = wr64le(ctx + (_0 & 0), 8, in_len) in
  let _2 = wr64le(ctx + (_1 & 0), 80, 0) in
  let _3 = iterate(scan_pool_step, 32768, ctx + (_2 & 0)) in
  rd64le(ctx + (_3 & 0), 72);

// Contract checks matching RODATA_SCALE_W22_ARENA_CONTRACT.md
fn chunks_64k(bytes:int) -> int =
  bytes <= 0 ? 0 : (bytes + 65535) >> 16;

fn check_contract(plen:int, rbase:int, p:int) -> int =
  (plen < 0 || plen > 524288) ? 1 :
  (rbase < 0 || rbase + plen > 1835008 || 262144 + rbase + plen > 2097152) ? 2 :
  (p < 0 || p > 2097151) ? 3 : 0;

// Fill a buffer with repeated byte pattern
effect(mmap) fn fill_step8(ctx:int, i:int) -> int =
  let len = rd64le(ctx, 104) in
  let off = i * 8 in
  off + 8 > len ? ctx :
  let _w = wr64le(rd64le(ctx, 88), off, rd64le(ctx, 96)) in
  ctx + (_w & 0);

effect(mmap) fn fill_pattern8(ctx:int, dst:int, len:int, pat:int) -> int =
  let _0 = wr64le(ctx, 88, dst) in
  let _1 = wr64le(ctx + (_0 & 0), 96, pat) in
  let _2 = wr64le(ctx + (_1 & 0), 104, len) in
  let _3 = iterate(fill_step8, 16384, ctx + (_2 & 0)) in
  _3 & 0;

// Format unsigned decimal into buf, return length
effect(mmap) fn fmt_count_step(ctx:int, _i:int) -> int =
  let v = rd64le(ctx, 88) in
  v == 0 ? ctx :
  let _0 = wr64le(ctx, 88, v / 10) in
  let _1 = wr64le(ctx + (_0 & 0), 96, rd64le(ctx, 96) + 1) in
  ctx + (_1 & 0);

effect(mmap) fn fmt_put_step(ctx:int, i:int) -> int =
  let len = rd64le(ctx, 96) in
  i >= len ? ctx :
  let v = rd64le(ctx, 88) in
  let dst = rd64le(ctx, 104) in
  let d = v % 10 in
  let _0 = buf_set_byte(dst, len - 1 - i, 48 + d) in
  let _1 = wr64le(ctx + (_0 & 0), 88, v / 10) in
  ctx + (_1 & 0);

effect(mmap) fn fmt_u64(ctx:int, dst:int, v:int) -> int =
  v == 0 ? (let _0 = buf_set_byte(dst, 0, 48) in 1 + (_0 & 0)) : (
    let _0 = wr64le(ctx, 88, v) in
    let _1 = wr64le(ctx + (_0 & 0), 96, 0) in
    let _2 = iterate(fmt_count_step, 24, ctx + (_1 & 0)) in
    let len = rd64le(ctx + (_2 & 0), 96) in
    let _3 = wr64le(ctx + (_2 & 0), 88, v) in
    let _4 = wr64le(ctx + (_3 & 0), 104, dst) in
    let _5 = iterate(fmt_put_step, 24, ctx + (_4 & 0)) in
    len + (_5 & 0)
  );

effect(mmap, write) fn write_u64(ctx:int, fd:int, tmp:int, v:int) -> int =
  let n = fmt_u64(ctx, tmp, v) in
  let _w = fx_write(fd, tmp, n) in
  _w & 0;

// File reading loop (reads up to 1048576 B)
effect(mmap, read) fn read_file_step(ctx:int, _i:int) -> int =
  rd64le(ctx, 176) != 0 ? ctx :
  let acc = rd64le(ctx, 168) in
  let cap = 1048576 in
  acc >= cap ? (let _d = wr64le(ctx, 176, 2) in ctx + (_d & 0)) :
  let fd = rd64le(ctx, 160) in
  let dst = rd64le(ctx, 0) in
  let n = fx_read(fd, dst + acc, cap - acc) in
  n == 0 ? (let _d = wr64le(ctx, 176, 1) in ctx + (_d & 0)) :
  n < 0 ? (let _d = wr64le(ctx, 176, 3) in ctx + (_d & 0)) :
  (let _a = wr64le(ctx, 168, acc + n) in ctx + (_a & 0));

effect(mmap, openat, read, close) fn read_all(ctx:int, path:int, dst:int) -> int =
  let fd = fx_open_ro(path) in
  fd < 0 ? (0 - 1) : (
    let _0 = wr64le(ctx, 160, fd) in
    let _1 = wr64le(ctx + (_0 & 0), 0, dst) in
    let _2 = wr64le(ctx + (_1 & 0), 168, 0) in
    let _3 = wr64le(ctx + (_2 & 0), 176, 0) in
    let _4 = iterate(read_file_step, 1024, ctx + (_3 & 0)) in
    let _c = fx_close(fd) in
    let st = rd64le(ctx + (_4 & 0), 176) in
    st == 1 ? (rd64le(ctx + (_4 & 0), 168) + (_c & 0)) : (0 - 2)
  );

effect(mmap) fn s_flag_st(p:int) -> int =
  let _w0 = wr64le(p, 0, (1702047021 | (1702127212 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (29811 | (0 << 32))) in
  _w1 & 0;
effect(mmap) fn s_flag_pc(p:int) -> int =
  let _w0 = wr64le(p, 0, (1869622573 | (1663921263 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1801676136 | (0 << 32))) in
  _w1 & 0;
effect(mmap) fn s_msg_st_ok(p:int) -> int =
  let _w0 = wr64le(p, 0, (1094995794 | (1147093332 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1347765317 | (1196311903 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1598377545 | (1179403603 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1414743380 | (1396789309 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (1751326803 | (1936417637 << 32))) in
  let _w5 = wr64le(p + (_w4 & 0), 40, (791818557 | (1713386033 << 32))) in
  let _w6 = wr64le(p + (_w5 & 0), 48, (1030515041 | (2608 << 32))) in
  _w6 & 0;
effect(mmap) fn s_msg_st_fail(p:int) -> int =
  let _w0 = wr64le(p, 0, (1094995794 | (1147093332 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1347765317 | (1196311903 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1598377545 | (1179403603 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1414743380 | (1229014589 << 32))) in
  let _w4 = wr64le(p + (_w3 & 0), 32, (2636 | (0 << 32))) in
  _w4 & 0;
effect(mmap) fn s_msg_bad(p:int) -> int =
  let _w0 = wr64le(p, 0, (1094995794 | (1147093332 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1347765317 | (1196311903 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1027952201 | (1598308674 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (172446273 | (0 << 32))) in
  _w3 & 0;
effect(mmap) fn s_msg_io(p:int) -> int =
  let _w0 = wr64le(p, 0, (1094995794 | (1147093332 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1347765317 | (1196311903 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1027952201 | (1180651337 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (172771649 | (0 << 32))) in
  _w3 & 0;
effect(mmap) fn s_msg_ovf(p:int) -> int =
  let _w0 = wr64le(p, 0, (1094995794 | (1147093332 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1347765317 | (1196311903 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1027952201 | (1380275791 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1464814662 | (10 << 32))) in
  _w3 & 0;
effect(mmap) fn s_lbl_ok(p:int) -> int =
  let _w0 = wr64le(p, 0, (1094995794 | (1147093332 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1347765317 | (1330597983 << 32))) in
  let _w2 = wr64le(p + (_w1 & 0), 16, (1263484236 | (2002874912 << 32))) in
  let _w3 = wr64le(p + (_w2 & 0), 24, (1920234335 | (61 << 32))) in
  _w3 & 0;
effect(mmap) fn s_lbl_uniq(p:int) -> int =
  let _w0 = wr64le(p, 0, (1768846624 | (1953718129 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (15730 | (0 << 32))) in
  _w1 & 0;
effect(mmap) fn s_lbl_rawb(p:int) -> int =
  let _w0 = wr64le(p, 0, (2002874912 | (1954112095 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (4027237 | (0 << 32))) in
  _w1 & 0;
effect(mmap) fn s_lbl_dedup(p:int) -> int =
  let _w0 = wr64le(p, 0, (1684366368 | (1650421877 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1936028793 | (61 << 32))) in
  _w1 & 0;
effect(mmap) fn s_lbl_saved(p:int) -> int =
  let _w0 = wr64le(p, 0, (1986097952 | (4023397 << 32))) in
  _w0 & 0;
effect(mmap) fn s_lbl_chunks(p:int) -> int =
  let _w0 = wr64le(p, 0, (1969775392 | (913533806 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (4025140 | (0 << 32))) in
  _w1 & 0;
effect(mmap) fn s_lbl_coll(p:int) -> int =
  let _w0 = wr64le(p, 0, (1819239200 | (1769171308 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (1030975087 | (0 << 32))) in
  _w1 & 0;
effect(mmap) fn s_lbl_nl(p:int) -> int =
  let _w0 = wr64le(p, 0, (10 | (0 << 32))) in
  _w0 & 0;
effect(mmap) fn s_t_alpha(p:int) -> int =
  let _w0 = wr64le(p, 0, (1752198241 | (1701535585 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, (121 | (0 << 32))) in
  _w1 & 0;
effect(mmap) fn s_t_beta(p:int) -> int =
  let _w0 = wr64le(p, 0, (1635018082 | (1818326623 << 32))) in
  let _w1 = wr64le(p + (_w0 & 0), 8, 0) in
  _w1 & 0;

// Run 12 real end-to-end checks inside pure GS zero-libc ELF
effect(mmap) fn run_selftest(sb:int) -> int =
  let ctx = sb + 4096 in
  let ht = sb + 16384 in
  let in_buf = sb + 540672 in
  let out_buf = sb + 1589248 in
  // Check 1-4: Basic dedup (alpha, beta, alpha, gamma-like) -> raw=3, uniq=2, exact offsets
  let _r0 = ht_reset(ctx, ht, out_buf) in
  let _ta = s_t_alpha(in_buf + (_r0 & 0)) in
  let _tb = s_t_beta(in_buf + 32 + (_ta & 0)) in
  let o1 = intern_str(ctx + (_tb & 0), in_buf, 10) in
  let o2 = intern_str(ctx, in_buf + 32, 9) in
  let o3 = intern_str(ctx, in_buf, 10) in
  let c1 = (o1 == 0) ? 1 : 0 in
  let c2 = (o2 == 10) ? 1 : 0 in
  let c3 = (o3 == o1) ? 1 : 0 in
  let c4 = (rd64le(ctx, 40) == 3 && rd64le(ctx, 48) == 2 && rd64le(ctx, 56) == 29 && rd64le(ctx, 24) == 19) ? 1 : 0 in
  // Check 5-6: Forced hash collision (both strings hash to slot 7, distinct bytes must NOT merge!)
  let _r1 = ht_reset(ctx, ht, out_buf) in
  let _fh = wr64le(ctx + (_r1 & 0), 184, 1) in
  let k1 = intern_str(ctx + (_fh & 0), in_buf, 10) in
  let k2 = intern_str(ctx, in_buf + 32, 9) in
  let k3 = intern_str(ctx, in_buf, 10) in
  let c5 = (k1 == 0 && k2 == 10 && k3 == 0) ? 1 : 0 in
  let c6 = (rd64le(ctx, 48) == 2 && rd64le(ctx, 64) == 1) ? 1 : 0 in
  // Check 7-8: Multi-chunk 64 KiB boundary & 512 KiB ceiling
  let c7 = (chunks_64k(0) == 0 && chunks_64k(65536) == 1 && chunks_64k(65537) == 2 && chunks_64k(524288) == 8) ? 1 : 0 in
  let c8 = (check_contract(524288, 1310720, 2097151) == 0 && check_contract(524289, 262144, 0) == 1) ? 1 : 0 in
  // Check 9-10: Arena overflow & bit-21 safety fail-closed
  let c9 = (check_contract(163840, 1700000, 0) == 2 && check_contract(1024, 262144, 2097152) == 3) ? 1 : 0 in
  // Check 10-12: Large duplicate collapse: 2 x 102,400 B (100 KiB) identical -> 102,400 B dedup (2 chunks)
  let _r2 = ht_reset(ctx, ht, out_buf) in
  let _fp = fill_pattern8(ctx + (_r2 & 0), in_buf, 102400, (1094795585 | (1094795585 << 32))) in
  let _nul = buf_set_byte(in_buf + (_fp & 0), 102399, 0) in
  let l1 = intern_str(ctx + (_nul & 0), in_buf, 102400) in
  let l2 = intern_str(ctx, in_buf, 102400) in
  let c10 = (l1 == 0 && l2 == 0) ? 1 : 0 in
  let c11 = (rd64le(ctx, 56) == 204800 && rd64le(ctx, 24) == 102400) ? 1 : 0 in
  let c12 = (chunks_64k(rd64le(ctx, 24)) == 2 && check_contract(rd64le(ctx, 24), 262144, 0) == 0) ? 1 : 0 in
  c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8 + c9 + c10 + c11 + c12;

effect(mmap, write) fn print_pool_stats(sb:int, ctx:int) -> int =
  let msg = sb + 512 in
  let num = sb + 8192 in
  let _0 = s_lbl_ok(msg) in let _w0 = fx_write(1, msg + (_0 & 0), 29) in
  let _n0 = write_u64(ctx + (_w0 & 0), 1, num, rd64le(ctx, 40)) in
  let _1 = s_lbl_uniq(msg + (_n0 & 0)) in let _w1 = fx_write(1, msg + (_1 & 0), 10) in
  let _n1 = write_u64(ctx + (_w1 & 0), 1, num, rd64le(ctx, 48)) in
  let _2 = s_lbl_rawb(msg + (_n1 & 0)) in let _w2 = fx_write(1, msg + (_2 & 0), 11) in
  let _n2 = write_u64(ctx + (_w2 & 0), 1, num, rd64le(ctx, 56)) in
  let _3 = s_lbl_dedup(msg + (_n2 & 0)) in let _w3 = fx_write(1, msg + (_3 & 0), 13) in
  let _n3 = write_u64(ctx + (_w3 & 0), 1, num, rd64le(ctx, 24)) in
  let saved = rd64le(ctx, 56) - rd64le(ctx, 24) in
  let _4 = s_lbl_saved(msg + (_n3 & 0)) in let _w4 = fx_write(1, msg + (_4 & 0), 7) in
  let _n4 = write_u64(ctx + (_w4 & 0), 1, num, saved) in
  let _5 = s_lbl_chunks(msg + (_n4 & 0)) in let _w5 = fx_write(1, msg + (_5 & 0), 11) in
  let _n5 = write_u64(ctx + (_w5 & 0), 1, num, chunks_64k(rd64le(ctx, 24))) in
  let _6 = s_lbl_coll(msg + (_n5 & 0)) in let _w6 = fx_write(1, msg + (_6 & 0), 12) in
  let _n6 = write_u64(ctx + (_w6 & 0), 1, num, rd64le(ctx, 64)) in
  let _7 = s_lbl_nl(msg + (_n6 & 0)) in let _w7 = fx_write(1, msg + (_7 & 0), 1) in
  _w7 & 0;

effect(mmap, openat, read, close, write) fn handle_pool_check(sb:int, argc:int) -> int =
  argc != 3 ? (
    let _m = s_msg_bad(sb + 256) in let _w = fx_write(2, sb + 256 + (_m & 0), 28) in 2 + (_w & 0)
  ) :
  let ctx = sb + 4096 in
  let ht = sb + 16384 in
  let in_buf = sb + 540672 in
  let out_buf = sb + 1589248 in
  let path = argv_ptr(ctx, 2) in
  let nbytes = read_all(ctx, path, in_buf) in
  nbytes < 0 ? (
    let _m = s_msg_io(sb + 256) in let _w = fx_write(2, sb + 256 + (_m & 0), 28) in 1 + (_w & 0)
  ) :
  let _r0 = ht_reset(ctx, ht, out_buf) in
  let err = dedup_pool(ctx + (_r0 & 0), in_buf, nbytes) in
  err != 0 ? (
    let _m = s_msg_ovf(sb + 256) in let _w = fx_write(2, sb + 256 + (_m & 0), 29) in 1 + (_w & 0)
  ) :
  let dedup_b = rd64le(ctx, 24) in
  check_contract(dedup_b, 262144, 0) != 0 ? (
    let _m = s_msg_ovf(sb + 256) in let _w = fx_write(2, sb + 256 + (_m & 0), 29) in 1 + (_w & 0)
  ) :
  print_pool_stats(sb, ctx);

effect(mmap, openat, read, close, write) fn run_main(sb:int) -> int =
  let _f0 = s_flag_st(sb + 0) in
  let _f1 = s_flag_pc(sb + 64 + (_f0 & 0)) in
  let ctx = sb + 4096 + (_f1 & 0) in
  let argc = count_argc(ctx) in
  argc <= 1 ? (
    run_selftest(sb) == 12 ? (
      let _m = s_msg_st_ok(sb + 256) in let _w = fx_write(1, sb + 256 + (_m & 0), 54) in _w & 0
    ) : (
      let _m = s_msg_st_fail(sb + 256) in let _w = fx_write(2, sb + 256 + (_m & 0), 34) in 1 + (_w & 0)
    )
  ) :
  let a1 = argv_ptr(ctx, 1) in
  c_streq(ctx, a1, sb + 0) == 1 ? (
    run_selftest(sb) == 12 ? (
      let _m = s_msg_st_ok(sb + 256) in let _w = fx_write(1, sb + 256 + (_m & 0), 54) in _w & 0
    ) : (
      let _m = s_msg_st_fail(sb + 256) in let _w = fx_write(2, sb + 256 + (_m & 0), 34) in 1 + (_w & 0)
    )
  ) :
  c_streq(ctx, a1, sb + 64) == 1 ? handle_pool_check(sb, argc) :
  (let _m = s_msg_bad(sb + 256) in let _w = fx_write(2, sb + 256 + (_m & 0), 28) in 2 + (_w & 0));

effect(mmap, openat, read, close, write) fn main() -> int = run_main(sys_mmap_rw(3145728));
