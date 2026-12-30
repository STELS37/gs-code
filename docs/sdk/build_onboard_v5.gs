/// Pure-GS zero-libc reader & integrity verifier for sdk-onboard.v5.bin (GSONB5).
/// Verifies magic, version (5), section count (6), contiguous section directory,
/// per-section CRC32C (enforced if stored crc != 0), and full-body SHA-256 trailer.
/// Usage: build_onboard_v5 <sdk-onboard.v5.bin>
/// Exit: 0 = valid (prints concise connect summary), 1 = invalid/tampered (empty stdout).
/// Arena layout (1 MiB mmap):
///   0..511         : argv[1] capsule path (NUL-terminated)
///   512..1023      : 8-byte aligned scratch state slots
///   1024..3071     : 256 x u64 CRC32C lookup table (poly 0x82F63B78)
///   3072..3327     : 64 x u32 SHA-256 K round constants
///   3584..4095     : 64 x u64 SHA-256 W message schedule
///   4096..135167   : loaded GSONB5 capsule (max 128 KiB)
///   135168..266239 : padded SHA-256 body copy (max 128 KiB)
///   266240..270335 : formatted stdout buffer (zero .rodata)
///   270336..270847 : per-section lengths & CRC32C values

/// Mask value to unsigned 32-bit range.
fn u32(x: int) -> int = x & 4294967295;

/// Rotate a 32-bit unsigned word right by n bits.
fn rotr32(x: int, n: int) -> int =
  let v = x & 4294967295 in
  ((v >> n) | (v << (32 - n))) & 4294967295;

/// Read one byte at arena offset off via u64 load + mask.
effect(mmap) fn rd_u8(b: int, off: int) -> int =
  buf_u64(b, off) & 255;

/// Write one byte at arena offset off via read-modify-write u64.
effect(mmap) fn wr_u8(b: int, off: int, val: int) -> int =
  let w = buf_u64(b, off) in
  let _s = buf_set_u64(b, off, (w & (0 - 256)) | (val & 255)) in
  b;

/// Read a big-endian u32 from arena at byte offset off.
effect(mmap) fn rd_be32(b: int, off: int) -> int =
  (rd_u8(b, off) << 24) | (rd_u8(b, off + 1) << 16) | (rd_u8(b, off + 2) << 8) | rd_u8(b, off + 3);

/// Read a SHA-256 K[idx] constant from arena[3072 + idx*4].
effect(mmap) fn rd_k(b: int, idx: int) -> int =
  let pair = buf_u64(b, 3072 + ((idx >> 1) << 3)) in
  ((idx & 1) == 0 ? pair : (pair >> 32)) & 4294967295;

/// Copy one byte of argv[idx] into arena at base (slot 512) + i.
effect(mmap) fn copy_argv_step(b: int, i: int) -> int =
  buf_u64(b, 536) != 0 ? b :
  (let idx = buf_u64(b, 520) in
   let dst = buf_u64(b, 512) in
   let ch = cli_argv_byte(idx, i) in
   ch <= 0 ?
     (let _w = wr_u8(b, dst + i, 0) in
      let _l = buf_set_u64(b, 528, i) in
      let _d = buf_set_u64(b, 536, 1) in
      b) :
     wr_u8(b, dst + i, ch));

/// Copy NUL-terminated CLI argument idx into arena[dst .. dst+maxn].
effect(mmap) fn copy_argv_z(b: int, idx: int, dst: int, maxn: int) -> int =
  let _p0 = buf_set_u64(b, 512, dst) in
  let _p1 = buf_set_u64(b, 520, idx) in
  let _p2 = buf_set_u64(b, 528, maxn) in
  let _p3 = buf_set_u64(b, 536, 0) in
  iterate(copy_argv_step, maxn, b);

/// Build one byte entry of the reflected CRC32C table (8-bit inner step).
fn crc_bit_step(acc: int, i: int) -> int =
  (acc & 1) != 0 ? ((acc >> 1) ^ 2197175160) : (acc >> 1);

/// Populate CRC32C table entry i into arena[1024 + i*8].
effect(mmap) fn crc_tbl_step(b: int, i: int) -> int =
  let c = iterate(crc_bit_step, 8, i) & 4294967295 in
  let _w = buf_set_u64(b, 1024 + (i << 3), c) in
  b;

/// Update CRC32C state c by one byte raw using table at arena[1024].
effect(mmap) fn crc_mix1(b: int, c: int, raw: int) -> int =
  let idx = (c ^ raw) & 255 in
  ((buf_u64(b, 1024 + (idx << 3)) & 4294967295) ^ ((c & 4294967295) >> 8)) & 4294967295;

/// Hash one byte of slice starting at arena[544] into CRC32C state at arena[552].
effect(mmap) fn crc_byte_step(b: int, i: int) -> int =
  let base = buf_u64(b, 544) in
  let c0 = buf_u64(b, 552) & 4294967295 in
  let _u = buf_set_u64(b, 552, crc_mix1(b, c0, rd_u8(b, base + i))) in
  b;

/// Compute CRC32C of arena[off .. off + slen).
effect(mmap) fn calc_slice_crc32c(b: int, off: int, slen: int) -> int =
  let _p0 = buf_set_u64(b, 544, off) in
  let _p1 = buf_set_u64(b, 552, 4294967295) in
  let b1 = iterate(crc_byte_step, slen, b) in
  (buf_u64(b1, 552) ^ 4294967295) & 4294967295;

/// Populate all 64 SHA-256 K round constants as 32 packed u64 pairs at arena[3072].
effect(mmap) fn init_sha256_k(b: int) -> int =
  let _k0 = buf_set_u64(b, 3072, 8158064640682241944) in
  let _k2 = buf_set_u64(b, 3080, 16840607886387248079) in
  let _k4 = buf_set_u64(b, 3088, 6480981066509632091) in
  let _k6 = buf_set_u64(b, 3096, 12329834151208256164) in
  let _k8 = buf_set_u64(b, 3104, 1334009978109274776) in
  let _k10 = buf_set_u64(b, 3112, 6128411470023722430) in
  let _k12 = buf_set_u64(b, 3120, 9286055188089429364) in
  let _k14 = buf_set_u64(b, 3128, 13951009753843631783) in
  let _k16 = buf_set_u64(b, 3136, 17275323865326381505) in
  let _k18 = buf_set_u64(b, 3144, 2597628982895680966) in
  let _k20 = buf_set_u64(b, 3152, 5365058922554666095) in
  let _k22 = buf_set_u64(b, 3160, 8573033837115779548) in
  let _k24 = buf_set_u64(b, 3168, 12119686246238671186) in
  let _k26 = buf_set_u64(b, 3176, 13788192229799700424) in
  let _k28 = buf_set_u64(b, 3184, 15395433588654607347) in
  let _k30 = buf_set_u64(b, 3192, 1452737877275992913) in
  let _k32 = buf_set_u64(b, 3200, 3322285675184065157) in
  let _k34 = buf_set_u64(b, 3208, 5996557280394112508) in
  let _k36 = buf_set_u64(b, 3216, 8532644243977171796) in
  let _k38 = buf_set_u64(b, 3224, 10552545828801792302) in
  let _k40 = buf_set_u64(b, 3232, 12113106622805436577) in
  let _k42 = buf_set_u64(b, 3240, 14369950274813660016) in
  let _k44 = buf_set_u64(b, 3248, 15463397550757963801) in
  let _k46 = buf_set_u64(b, 3256, 1182934259129529733) in
  let _k48 = buf_set_u64(b, 3264, 2177327726902690070) in
  let _k50 = buf_set_u64(b, 3272, 3796741972107491148) in
  let _k52 = buf_set_u64(b, 3280, 5681478165690322099) in
  let _k54 = buf_set_u64(b, 3288, 7507060719877933647) in
  let _k56 = buf_set_u64(b, 3296, 8693463986056692462) in
  let _k58 = buf_set_u64(b, 3304, 10144078921286055956) in
  let _k60 = buf_set_u64(b, 3312, 11840083179358584826) in
  let _k62 = buf_set_u64(b, 3320, 14299343275859485687) in
  b;

/// Copy one byte of capsule body from arena[4096+i] to padded SHA-256 buffer arena[135168+i].
effect(mmap) fn sha_copy_step(b: int, i: int) -> int =
  wr_u8(b, 135168 + i, rd_u8(b, 4096 + i));

/// Load first 16 big-endian words of current SHA-256 block into W[0..15] at arena[3584].
effect(mmap) fn sha_load_w_step(b: int, i: int) -> int =
  let blk = buf_u64(b, 640) in
  let w = rd_be32(b, blk + (i << 2)) in
  let _s = buf_set_u64(b, 3584 + (i << 3), w) in
  b;

/// Expand SHA-256 message schedule word W[16+i] at arena[3584].
effect(mmap) fn sha_expand_w_step(b: int, idx: int) -> int =
  let i = idx + 16 in
  let w15 = buf_u64(b, 3584 + ((i - 15) << 3)) & 4294967295 in
  let w2 = buf_u64(b, 3584 + ((i - 2) << 3)) & 4294967295 in
  let w16 = buf_u64(b, 3584 + ((i - 16) << 3)) & 4294967295 in
  let w7 = buf_u64(b, 3584 + ((i - 7) << 3)) & 4294967295 in
  let s0 = rotr32(w15, 7) ^ rotr32(w15, 18) ^ (w15 >> 3) in
  let s1 = rotr32(w2, 17) ^ rotr32(w2, 19) ^ (w2 >> 10) in
  let _s = buf_set_u64(b, 3584 + (i << 3), u32(w16 + s0 + w7 + s1)) in
  b;

/// Execute one SHA-256 compression round i using working state a..h at arena[704..760].
effect(mmap) fn sha_round_step(b: int, i: int) -> int =
  let a = buf_u64(b, 704) & 4294967295 in
  let bv = buf_u64(b, 712) & 4294967295 in
  let c = buf_u64(b, 720) & 4294967295 in
  let d = buf_u64(b, 728) & 4294967295 in
  let e = buf_u64(b, 736) & 4294967295 in
  let f = buf_u64(b, 744) & 4294967295 in
  let g = buf_u64(b, 752) & 4294967295 in
  let h = buf_u64(b, 760) & 4294967295 in
  let s1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25) in
  let ch = (e & f) ^ ((e ^ 4294967295) & g) in
  let t1 = u32(h + s1 + ch + rd_k(b, i) + (buf_u64(b, 3584 + (i << 3)) & 4294967295)) in
  let s0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22) in
  let maj = (a & bv) ^ (a & c) ^ (bv & c) in
  let t2 = u32(s0 + maj) in
  let _0 = buf_set_u64(b, 760, g) in
  let _1 = buf_set_u64(b, 752, f) in
  let _2 = buf_set_u64(b, 744, e) in
  let _3 = buf_set_u64(b, 736, u32(d + t1)) in
  let _4 = buf_set_u64(b, 728, c) in
  let _5 = buf_set_u64(b, 720, bv) in
  let _6 = buf_set_u64(b, 712, a) in
  let _7 = buf_set_u64(b, 704, u32(t1 + t2)) in
  b;

/// Compress one 64-byte SHA-256 block at arena[135168 + bi*64] into H[0..7] at arena[576..632].
effect(mmap) fn sha_block_step(b: int, bi: int) -> int =
  let _blk = buf_set_u64(b, 640, 135168 + (bi << 6)) in
  let b1 = iterate(sha_load_w_step, 16, b) in
  let b2 = iterate(sha_expand_w_step, 48, b1) in
  let _0 = buf_set_u64(b2, 704, buf_u64(b2, 576)) in
  let _1 = buf_set_u64(b2, 712, buf_u64(b2, 584)) in
  let _2 = buf_set_u64(b2, 720, buf_u64(b2, 592)) in
  let _3 = buf_set_u64(b2, 728, buf_u64(b2, 600)) in
  let _4 = buf_set_u64(b2, 736, buf_u64(b2, 608)) in
  let _5 = buf_set_u64(b2, 744, buf_u64(b2, 616)) in
  let _6 = buf_set_u64(b2, 752, buf_u64(b2, 624)) in
  let _7 = buf_set_u64(b2, 760, buf_u64(b2, 632)) in
  let b3 = iterate(sha_round_step, 64, b2) in
  let _a0 = buf_set_u64(b3, 576, u32(buf_u64(b3, 576) + buf_u64(b3, 704))) in
  let _a1 = buf_set_u64(b3, 584, u32(buf_u64(b3, 584) + buf_u64(b3, 712))) in
  let _a2 = buf_set_u64(b3, 592, u32(buf_u64(b3, 592) + buf_u64(b3, 720))) in
  let _a3 = buf_set_u64(b3, 600, u32(buf_u64(b3, 600) + buf_u64(b3, 728))) in
  let _a4 = buf_set_u64(b3, 608, u32(buf_u64(b3, 608) + buf_u64(b3, 736))) in
  let _a5 = buf_set_u64(b3, 616, u32(buf_u64(b3, 616) + buf_u64(b3, 744))) in
  let _a6 = buf_set_u64(b3, 624, u32(buf_u64(b3, 624) + buf_u64(b3, 752))) in
  let _a7 = buf_set_u64(b3, 632, u32(buf_u64(b3, 632) + buf_u64(b3, 760))) in
  b3;

/// Verify SHA-256 of capsule body [0..body_len) matches 32-byte trailer at [body_len..body_len+32).
effect(mmap) fn verify_sha256_trailer(b: int, body_len: int) -> int =
  let b0 = init_sha256_k(b) in
  let b1 = iterate(sha_copy_step, body_len, b0) in
  let _m1 = wr_u8(b1, 135168 + body_len, 128) in
  let pad_len = (((body_len + 9) + 63) >> 6) << 6 in
  let bit_len = body_len << 3 in
  let lo_off = 135168 + pad_len - 4 in
  let _l0 = wr_u8(b1, lo_off, (bit_len >> 24) & 255) in
  let _l1 = wr_u8(b1, lo_off + 1, (bit_len >> 16) & 255) in
  let _l2 = wr_u8(b1, lo_off + 2, (bit_len >> 8) & 255) in
  let _l3 = wr_u8(b1, lo_off + 3, bit_len & 255) in
  let _h0 = buf_set_u64(b1, 576, 1779033703) in
  let _h1 = buf_set_u64(b1, 584, 3144134277) in
  let _h2 = buf_set_u64(b1, 592, 1013904242) in
  let _h3 = buf_set_u64(b1, 600, 2773480762) in
  let _h4 = buf_set_u64(b1, 608, 1359893119) in
  let _h5 = buf_set_u64(b1, 616, 2600822924) in
  let _h6 = buf_set_u64(b1, 624, 528734635) in
  let _h7 = buf_set_u64(b1, 632, 1541459225) in
  let nblk = pad_len >> 6 in
  let b2 = iterate(sha_block_step, nblk, b1) in
  let t = 4096 + body_len in
  rd_be32(b2, t) != (buf_u64(b2, 576) & 4294967295) ? 1 :
  rd_be32(b2, t + 4) != (buf_u64(b2, 584) & 4294967295) ? 1 :
  rd_be32(b2, t + 8) != (buf_u64(b2, 592) & 4294967295) ? 1 :
  rd_be32(b2, t + 12) != (buf_u64(b2, 600) & 4294967295) ? 1 :
  rd_be32(b2, t + 16) != (buf_u64(b2, 608) & 4294967295) ? 1 :
  rd_be32(b2, t + 20) != (buf_u64(b2, 616) & 4294967295) ? 1 :
  rd_be32(b2, t + 24) != (buf_u64(b2, 624) & 4294967295) ? 1 :
  rd_be32(b2, t + 28) != (buf_u64(b2, 632) & 4294967295) ? 1 : 0;

/// Validate one section directory entry i and compute its CRC32C into arena[270336].
effect(mmap) fn check_sec_step(b: int, i: int) -> int =
  buf_u64(b, 656) != 0 ? b :
  (let exp_off = buf_u64(b, 664) in
   let body_len = buf_u64(b, 672) in
   let doff = 4096 + 16 + (i << 4) in
   let tag = rd_be32(b, doff) in
   let off = rd_be32(b, doff + 4) in
   let slen = rd_be32(b, doff + 8) in
   let stored_crc = rd_be32(b, doff + 12) in
   tag != (i + 1) ? (let _e = buf_set_u64(b, 656, 1) in b) :
   off != exp_off ? (let _e = buf_set_u64(b, 656, 1) in b) :
   slen <= 0 ? (let _e = buf_set_u64(b, 656, 1) in b) :
   (off + slen) > body_len ? (let _e = buf_set_u64(b, 656, 1) in b) :
   (let crc = calc_slice_crc32c(b, 4096 + off, slen) in
    (stored_crc != 0 ? (crc != stored_crc ? 1 : 0) : 0) != 0 ?
      (let _e = buf_set_u64(b, 656, 1) in b) :
      (let _l = buf_set_u64(b, 270336 + (i << 4), slen) in
       let _c = buf_set_u64(b, 270336 + (i << 4) + 8, crc) in
       let _s6 = i == 5 ? buf_set_u64(b, 848, 4096 + off) : 0 in
       let _s6l = i == 5 ? buf_set_u64(b, 856, slen) : 0 in
       let _o = buf_set_u64(b, 664, off + slen) in
       b)));

/// Append one byte to stdout buffer (arena[266240]) using cursor at arena[800].
effect(mmap) fn out_ch(b: int, ch: int) -> int =
  let pos = buf_u64(b, 800) in
  let _w = wr_u8(b, 266240 + pos, ch) in
  let _p = buf_set_u64(b, 800, pos + 1) in
  b;

/// Append 8 lowercase hex digits of unsigned 32-bit val to stdout buffer.
effect(mmap) fn out_hex8_step(b: int, i: int) -> int =
  let v = buf_u64(b, 808) in
  let shift = (7 - i) << 2 in
  let nib = (v >> shift) & 15 in
  let ch = nib < 10 ? (48 + nib) : (87 + nib) in
  out_ch(b, ch);

/// Extract decimal digits of arena[816] in reverse into arena[832+i], count in arena[824].
effect(mmap) fn dec_div_step(b: int, i: int) -> int =
  let v = buf_u64(b, 816) in
  (v == 0 ? (i == 0 ? 1 : 0) : 1) == 0 ? b :
  (let cnt = buf_u64(b, 824) in
   let _d = wr_u8(b, 832 + cnt, 48 + (v % 10)) in
   let _v = buf_set_u64(b, 816, v / 10) in
   let _c = buf_set_u64(b, 824, cnt + 1) in
   b);

/// Emit extracted decimal digits in forward order into stdout buffer.
effect(mmap) fn dec_emit_step(b: int, i: int) -> int =
  let cnt = buf_u64(b, 824) in
  out_ch(b, rd_u8(b, 832 + (cnt - 1 - i)));

/// Append decimal representation of non-negative integer val to stdout buffer.
effect(mmap) fn out_dec(b: int, val: int) -> int =
  let _v = buf_set_u64(b, 816, val) in
  let _c = buf_set_u64(b, 824, 0) in
  let b1 = iterate(dec_div_step, 16, b) in
  iterate(dec_emit_step, buf_u64(b1, 824), b1);

/// Append one section summary line "s<idx>_len=<len> crc32c=<hex>\n".
effect(mmap) fn out_sec_line(b: int, i: int) -> int =
  let slen = buf_u64(b, 270336 + (i << 4)) in
  let crc = buf_u64(b, 270336 + (i << 4) + 8) in
  let b1 = out_ch(out_ch(b, 115), 49 + i) in
  let b2 = out_ch(out_ch(out_ch(out_ch(out_ch(b1, 95), 108), 101), 110), 61) in
  let b3 = out_dec(b2, slen) in
  let pos = buf_u64(b3, 800) in
  let _pfx = buf_set_u64(b3, 266240 + pos, 4423434455301120800) in
  let _p = buf_set_u64(b3, 800, pos + 8) in
  let _hv = buf_set_u64(b3, 808, crc) in
  let b4 = iterate(out_hex8_step, 8, b3) in
  out_ch(b4, 10);

/// Scan one byte of Section 6 global_goals[] array counting string elements.
/// arena[864]=in_str (1 inside quotes), [872]=esc, [880]=done, [888]=count.
effect(mmap) fn gg_scan_step(b: int, i: int) -> int =
  buf_u64(b, 880) != 0 ? b :
  (let base = buf_u64(b, 848) + 17 in
   let ch = rd_u8(b, base + i) in
   let esc = buf_u64(b, 872) in
   let instr = buf_u64(b, 864) in
   esc != 0 ? (let _e = buf_set_u64(b, 872, 0) in b) :
   instr != 0 ?
     (ch == 92 ? (let _e = buf_set_u64(b, 872, 1) in b) :
      ch == 34 ? (let _s = buf_set_u64(b, 864, 0) in b) : b) :
     (ch == 34 ? (let _s = buf_set_u64(b, 864, 1) in
                  let _c = buf_set_u64(b, 888, buf_u64(b, 888) + 1) in b) :
      ch == 93 ? (let _d = buf_set_u64(b, 880, 1) in b) : b));

/// Verify Section 6 starts with {"global_goals":[" and has >= 1 element.
effect(mmap) fn verify_global_goals(b: int) -> int =
  let off = buf_u64(b, 848) in
  let slen = buf_u64(b, 856) in
  slen < 24 ? 1 :
  buf_u64(b, off) != 7809631459536740987 ? 1 :
  buf_u64(b, off + 8) != 4189037512736335711 ? 1 :
  (buf_u64(b, off + 16) & 65535) != 8795 ? 1 :
  (let _s0 = buf_set_u64(b, 864, 0) in
   let _s1 = buf_set_u64(b, 872, 0) in
   let _s2 = buf_set_u64(b, 880, 0) in
   let _s3 = buf_set_u64(b, 888, 0) in
   let b1 = iterate(gg_scan_step, slen - 17, b) in
   buf_u64(b1, 880) == 1 ? (buf_u64(b1, 888) >= 1 ? 0 : 1) : 1);

/// Format and emit concise connect summary via a single sys_write to stdout.
effect(mmap, write) fn emit_summary(b: int) -> int =
  let _h0 = buf_set_u64(b, 266240, 7439209281966596979) in
  let _h1 = buf_set_u64(b, 266248, 3852318437593214835) in
  let _h2 = buf_set_u64(b, 266256, 7957695015191671562) in
  let _h3 = buf_set_u64(b, 266264, 171326835) in
  let _p = buf_set_u64(b, 800, 28) in
  let b1 = out_sec_line(b, 0) in
  let b2 = out_sec_line(b1, 1) in
  let b3 = out_sec_line(b2, 2) in
  let b4 = out_sec_line(b3, 3) in
  let b5 = out_sec_line(b4, 4) in
  let b6 = out_sec_line(b5, 5) in
  let p0 = buf_u64(b6, 800) in
  let _g0 = buf_set_u64(b6, 266240 + p0, 7448791474213186663) in
  let _g1 = buf_set_u64(b6, 266248 + p0, 8462091486461976943) in
  let _g2 = buf_set_u64(b6, 266256 + p0, 4027502) in
  let _gp = buf_set_u64(b6, 800, p0 + 19) in
  let b7 = out_ch(out_dec(b6, buf_u64(b6, 888)), 10) in
  let pos = buf_u64(b7, 800) in
  let _ok0 = buf_set_u64(b7, 266240 + pos, 8388361569363586665) in
  let _ok1 = buf_set_u64(b7, 266248 + pos, 3906083645759372665) in
  let _ok2 = buf_set_u64(b7, 266256 + pos, 174813023) in
  let total = pos + 20 in
  let _wr = sys_write(1, b7 + 266240, total) in
  0;

/// Validate GSONB5 header, all 6 directory entries + CRC32C, global_goals[], and SHA-256 trailer.
effect(mmap, write) fn validate_capsule(b: int, nread: int) -> int =
  nread < 144 ? 1 :
  nread > 131072 ? 1 :
  (let magic = buf_u64(b, 4096) in
   let ver = rd_be32(b, 4096 + 8) in
   let nsec = rd_be32(b, 4096 + 12) in
   let body_len = nread - 32 in
   magic != 58558897935175 ? 1 :
   ver != 5 ? 1 :
   nsec != 6 ? 1 :
   (let b1 = iterate(crc_tbl_step, 256, b) in
    let _e0 = buf_set_u64(b1, 656, 0) in
    let _e1 = buf_set_u64(b1, 664, 112) in
    let _e2 = buf_set_u64(b1, 672, body_len) in
    let b2 = iterate(check_sec_step, 6, b1) in
    buf_u64(b2, 656) != 0 ? 1 :
    buf_u64(b2, 664) != body_len ? 1 :
    verify_global_goals(b2) != 0 ? 1 :
    verify_sha256_trailer(b2, body_len) != 0 ? 1 :
    emit_summary(b2)));

/// Entrypoint: open argv[1] capsule, validate integrity, emit summary on exit 0.
effect(mmap, openat, read, write, close) fn main() -> int =
  let argc = cli_argc() in
  argc != 2 ? 1 :
  (let b0 = sys_mmap_rw(1048576) in
   let b1 = copy_argv_z(b0, 1, 0, 511) in
   let fd = sys_openat(0 - 100, b1, 0, 0) in
   fd < 0 ? 1 :
   (let nread = sys_read(fd, b1 + 4096, 131072) in
    let _cl = sys_close(fd) in
    nread <= 0 ? 1 : validate_capsule(b1, nread)));
