/// Pure zero-libc single-pass O(N) GS core indexer/scanner for server-fs-indexd (Goal #4 Wave 3 #8, 296570).
/// Replaces O(N^2) span_until_nl iterate() tail scan with a single-pass O(N) byte state machine.
/// Zero nested iterate() calls, zero .rodata, zero heap/brk, zero libc, fn params <= 6, iterate() nargs <= 6.
/// Arena layout (256 KiB mmap):
///   0..511          : argv[1] input path (NUL-terminated)
///   1024..1535      : 8-byte aligned scratch slots
///   4096..69631     : input path list bytes (max 64 KiB)
///   69632..73727    : formatted stdout buffer
/// State slots:
///   1088=nr, 1096=seg_start, 1104=seg_h, 1112=seg_len
///   1120=dot_seen, 1128=ext_h, 1136=in_line
///   1144=has_sens, 1152=has_prune, 1160=last_seg_start, 1168=last_seg_len
///   1176=last_seg_h, 1184=last_dot_seen, 1192=last_ext_h
///   1216=total, 1224=allowed, 1232=sensitive, 1240=pruned, 1248=skip_ext, 1256=digest

/// Read one byte at arena offset off.
effect(mmap) fn rd_u8(b: int, off: int) -> int =
  buf_u64(b, off) & 255;

/// Lowercase ASCII byte.
fn ascii_lo(ch: int) -> int =
  (ch >= 65 ? (ch <= 90 ? 1 : 0) : 0) != 0 ? ch + 32 : ch;

/// Write one byte at arena offset off.
effect(mmap) fn wr_u8(b: int, off: int, val: int) -> int =
  let w = buf_u64(b, off) in
  let _s = buf_set_u64(b, off, (w & (0 - 256)) | (val & 255)) in
  b;

/// Append one byte to stdout buffer (cursor at slot 1400).
effect(mmap) fn out_ch(b: int, ch: int) -> int =
  let n = buf_u64(b, 1400) in
  let _w = wr_u8(b, 69632 + n, ch) in
  let _u = buf_set_u64(b, 1400, n + 1) in
  b;

/// Copy one byte of argv[slot 1032] into arena[slot 1024 + i].
effect(mmap) fn copy_argv_step(b: int, i: int) -> int =
  buf_u64(b, 1040) != 0 ? b :
  (let idx = buf_u64(b, 1032) in
   let dst = buf_u64(b, 1024) in
   let ch = cli_argv_byte(idx, i) in
   ch <= 0 ?
     (let _w = wr_u8(b, dst + i, 0) in
      let _d = buf_set_u64(b, 1040, 1) in b) :
     wr_u8(b, dst + i, ch));

/// Copy NUL-terminated argv[idx] into arena[dst .. dst+maxn].
effect(mmap) fn copy_argv_z(b: int, idx: int, dst: int, maxn: int) -> int =
  let _a = buf_set_u64(b, 1024, dst) in
  let _c = buf_set_u64(b, 1032, idx) in
  let _d = buf_set_u64(b, 1040, 0) in
  iterate(copy_argv_step, maxn, b);

/// PLACEHOLDER_SENS_SEG
fn is_sens_seg_h(slen: int, h: int) -> int =
  slen == 4 ? (h == 11641939895240874597 ? 1 : (h == 1788137578956919266 ? 1 : 0)) :
  slen == 5 ? (h == 7632713910599023668 ? 1 : 0) :
  slen == 6 ? (h == 825287179129169642 ? 1 : 0) :
  slen == 7 ? (h == 12142531425326846113 ? 1 : 0) : 0;

/// PLACEHOLDER_PRUNE_SEG
fn is_prune_seg_h(slen: int, h: int) -> int =
  slen == 4 ? (h == 5672757240387757567 ? 1 : (h == 7428088355844551224 ? 1 : (h == 14574961654905149033 ? 1 : 0))) :
  slen == 5 ? (h == 4910899692583094228 ? 1 : (h == 9233812872986299139 ? 1 : 0)) :
  slen == 6 ? (h == 1653916590517707752 ? 1 : (h == 8916893357783118049 ? 1 : 0)) :
  slen == 8 ? (h == 11905750810449747863 ? 1 : 0) :
  slen == 11 ? (h == 8655453705693740240 ? 1 : 0) :
  slen == 12 ? (h == 1514038744918658275 ? 1 : 0) : 0;

/// PLACEHOLDER_SENS_NAME
fn is_sens_name_h(h: int) -> int =
  h == 16621688155931671137 ? 1 :
  h == 2196101175329188606 ? 1 :
  h == 12739502831557313841 ? 1 :
  h == 8999065870888479579 ? 1 :
  h == 7817937741579133978 ? 1 :
  h == 11642544807714689008 ? 1 :
  h == 8306301446258319827 ? 1 :
  h == 13679937670702241605 ? 1 :
  h == 12818072623828570710 ? 1 :
  h == 7870129892499983489 ? 1 :
  h == 14089452225030112991 ? 1 :
  h == 5608466945438013250 ? 1 :
  h == 10144921291486696436 ? 1 :
  h == 10592084722799941414 ? 1 : 0;

/// PLACEHOLDER_ALLOWED_EXT
fn is_allowed_ext_h(h: int) -> int =
  h == 17891828354507395710 ? 1 :
  h == 17912083557718325027 ? 1 :
  h == 17892944358809840650 ? 1 :
  h == 9378550405702602127 ? 1 :
  h == 17112266018948660906 ? 1 :
  h == 15308699024166244025 ? 1 :
  h == 12445041365703059985 ? 1 :
  h == 17917731748951309584 ? 1 :
  h == 13477291983564191395 ? 1 :
  h == 4509705881047495019 ? 1 :
  h == 6971879706803043137 ? 1 :
  h == 565849398678951382 ? 1 :
  h == 565857095260348859 ? 1 :
  h == 17893805276414540638 ? 1 :
  h == 17912079159671812183 ? 1 :
  h == 17916868632323353174 ? 1 :
  h == 17895784397344941988 ? 1 :
  h == 11643936608357327323 ? 1 : 0;

/// Return 1 if basename starts with ".env" (case-insensitive).
effect(mmap) fn is_dot_env(b: int, off: int, slen: int) -> int =
  slen < 4 ? 0 :
  (rd_u8(b, off) == 46 ?
    (ascii_lo(rd_u8(b, off + 1)) == 101 ?
      (ascii_lo(rd_u8(b, off + 2)) == 110 ?
        (ascii_lo(rd_u8(b, off + 3)) == 118 ? 1 : 0) : 0) : 0) : 0);

/// Commit current segment into line state in O(1).
effect(mmap) fn close_seg(b: int) -> int =
  let slen = buf_u64(b, 1112) in
  slen <= 0 ? b :
  (let sh = buf_u64(b, 1104) in
   let _ls = buf_set_u64(b, 1160, buf_u64(b, 1096)) in
   let _ll = buf_set_u64(b, 1168, slen) in
   let _lh = buf_set_u64(b, 1176, sh) in
   let _ld = buf_set_u64(b, 1184, buf_u64(b, 1120)) in
   let _le = buf_set_u64(b, 1192, buf_u64(b, 1128)) in
   let _fs = is_sens_seg_h(slen, sh) != 0 ? buf_set_u64(b, 1144, 1) : 0 in
   let _fp = is_prune_seg_h(slen, sh) != 0 ? buf_set_u64(b, 1152, 1) : 0 in
   let _rl = buf_set_u64(b, 1112, 0) in
   let _rh = buf_set_u64(b, 1104, 14695981039346656037) in
   let _rd = buf_set_u64(b, 1120, 0) in
   b);

/// Finalize current line classification and update counters + digest in O(1).
effect(mmap) fn close_line(b: int) -> int =
  let b1 = close_seg(b) in
  buf_u64(b1, 1136) == 0 ? b1 :
  (let code = buf_u64(b1, 1144) != 0 ? 1 :
              is_dot_env(b1, buf_u64(b1, 1160), buf_u64(b1, 1168)) != 0 ? 1 :
              is_sens_name_h(buf_u64(b1, 1176)) != 0 ? 1 :
              buf_u64(b1, 1152) != 0 ? 2 :
              (buf_u64(b1, 1184) != 0 ? is_allowed_ext_h(buf_u64(b1, 1192)) : 0) != 0 ? 0 : 3 in
   let _t = buf_set_u64(b1, 1216, buf_u64(b1, 1216) + 1) in
   let _h = buf_set_u64(b1, 1256, (buf_u64(b1, 1256) ^ (code + 48)) * 1099511628211) in
   let _u = code == 0 ? buf_set_u64(b1, 1224, buf_u64(b1, 1224) + 1) :
            code == 1 ? buf_set_u64(b1, 1232, buf_u64(b1, 1232) + 1) :
            code == 2 ? buf_set_u64(b1, 1240, buf_u64(b1, 1240) + 1) :
            buf_set_u64(b1, 1248, buf_u64(b1, 1248) + 1) in
   let _z0 = buf_set_u64(b1, 1136, 0) in
   let _z1 = buf_set_u64(b1, 1144, 0) in
   let _z2 = buf_set_u64(b1, 1152, 0) in
   let _z3 = buf_set_u64(b1, 1168, 0) in
   let _z4 = buf_set_u64(b1, 1176, 0) in
   let _z5 = buf_set_u64(b1, 1184, 0) in
   let _z6 = buf_set_u64(b1, 1192, 0) in
   b1);

/// Single-pass O(N) byte state-machine step over input buffer 4096..4096+nr.
effect(mmap) fn scan_byte_step(b: int, i: int) -> int =
  let nr = buf_u64(b, 1088) in
  let ch = i == nr ? 10 : rd_u8(b, 4096 + i) in
  ch == 10 ? close_line(b) :
  ch == 47 ? (let _in = buf_set_u64(b, 1136, 1) in close_seg(b)) :
  (let lo = ascii_lo(ch) in
   let slen = buf_u64(b, 1112) in
   let _ss = slen == 0 ? buf_set_u64(b, 1096, 4096 + i) : 0 in
   let _sd = slen == 0 ? buf_set_u64(b, 1120, 0) : 0 in
   let _sh = buf_set_u64(b, 1104, (buf_u64(b, 1104) ^ lo) * 1099511628211) in
   let _sl = buf_set_u64(b, 1112, slen + 1) in
   let _in = buf_set_u64(b, 1136, 1) in
   let _ex = ch == 46 ?
     (let _d = buf_set_u64(b, 1120, 1) in
      buf_set_u64(b, 1128, (14695981039346656037 ^ 46) * 1099511628211)) :
     (buf_u64(b, 1120) != 0 ?
      buf_set_u64(b, 1128, (buf_u64(b, 1128) ^ lo) * 1099511628211) : 0) in
   b);

/// Format unsigned decimal integer n into stdout buffer using reverse digit scratch at 1300.
effect(mmap) fn dec_rev_step(b: int, _i: int) -> int =
  let v = buf_u64(b, 1280) in
  let k = buf_u64(b, 1288) in
  (v == 0 ? (k > 0 ? 1 : 0) : 0) != 0 ? b :
  (let _w = wr_u8(b, 1300 + k, 48 + (v % 10)) in
   let _v = buf_set_u64(b, 1280, v / 10) in
   let _k = buf_set_u64(b, 1288, k + 1) in
   b);

/// Emit one reversed decimal digit from scratch slot 1300 at index i.
effect(mmap) fn dec_emit_step(b: int, i: int) -> int =
  let k = buf_u64(b, 1288) in
  out_ch(b, rd_u8(b, 1300 + (k - 1 - i)));

/// Format non-negative integer v as decimal ASCII digits into the output buffer.
effect(mmap) fn out_dec(b: int, v: int) -> int =
  let _a = buf_set_u64(b, 1280, v) in
  let _c = buf_set_u64(b, 1288, 0) in
  let b1 = iterate(dec_rev_step, 20, b) in
  iterate(dec_emit_step, buf_u64(b1, 1288), b1);

/// Emit one lowercase hex nibble for slot 1296 at index i.
effect(mmap) fn hex_emit_step(b: int, i: int) -> int =
  let nib = (buf_u64(b, 1296) >> ((15 - i) * 4)) & 15 in
  out_ch(b, nib < 10 ? 48 + nib : 87 + nib);

/// Format 64-bit integer v as 16 lowercase hexadecimal digits into the output buffer.
effect(mmap) fn out_hex64(b: int, v: int) -> int =
  let _a = buf_set_u64(b, 1296, v) in
  iterate(hex_emit_step, 16, b);

/// Emit compact summary line to stdout.
effect(mmap, write) fn emit_summary(b: int) -> int =
  let _z = buf_set_u64(b, 1400, 0) in
  let b1 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b, 111), 107), 32), 116), 111), 116), 97), 108) in
  let b2 = out_dec(out_ch(b1, 61), buf_u64(b1, 1216)) in
  let b3 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b2, 32), 97), 108), 108), 111), 119), 101), 100) in
  let b4 = out_dec(out_ch(b3, 61), buf_u64(b3, 1224)) in
  let b5 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b4, 32), 115), 101), 110), 115), 61) in
  let b6 = out_dec(b5, buf_u64(b5, 1232)) in
  let b7 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b6, 32), 112), 114), 117), 110), 101), 61) in
  let b8 = out_dec(b7, buf_u64(b7, 1240)) in
  let b9 = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(b8, 32), 115), 107), 105), 112), 61) in
  let ba = out_dec(b9, buf_u64(b9, 1248)) in
  let bb = out_ch(out_ch(out_ch(out_ch(out_ch(out_ch(ba, 32), 104), 97), 115), 104), 61) in
  let bc = out_ch(out_hex64(bb, buf_u64(bb, 1256)), 10) in
  let _wr = sys_write(1, bc + 69632, buf_u64(bc, 1400)) in
  0;

/// Entrypoint: open argv[1] path list, run single-pass O(N) classifier, emit summary.
effect(mmap, openat, read, write, close) fn main() -> int =
  cli_argc() != 2 ? 1 :
  (let b0 = sys_mmap_rw(262144) in
   let b1 = copy_argv_z(b0, 1, 0, 511) in
   let fd = sys_openat(0 - 100, b1, 131072, 0) in
   fd < 0 ? 1 :
   (let nr = sys_read(fd, b1 + 4096, 65536) in
    let _cl = sys_close(fd) in
    nr <= 0 ? 1 :
    (let _n = buf_set_u64(b1, 1088, nr) in
     let _s0 = buf_set_u64(b1, 1104, 14695981039346656037) in
     let _s1 = buf_set_u64(b1, 1112, 0) in
     let _s2 = buf_set_u64(b1, 1120, 0) in
     let _s3 = buf_set_u64(b1, 1136, 0) in
     let _s4 = buf_set_u64(b1, 1144, 0) in
     let _s5 = buf_set_u64(b1, 1152, 0) in
     let _s6 = buf_set_u64(b1, 1216, 0) in
     let _s7 = buf_set_u64(b1, 1224, 0) in
     let _s8 = buf_set_u64(b1, 1232, 0) in
     let _s9 = buf_set_u64(b1, 1240, 0) in
     let _sa = buf_set_u64(b1, 1248, 0) in
     let _sb = buf_set_u64(b1, 1256, 14695981039346656037) in
     let bf = iterate(scan_byte_step, nr + 1, b1) in
     buf_u64(bf, 1216) == 0 ? 1 :
     emit_summary(bf))));
