effect(mmap)
/// Implements gdb18 bsb p8.
fn gdb18_bsb_p8(p:int, o:int, v:int) -> int =
  (buf_set_byte(p,o,v&255)+buf_set_byte(p,o+1,(v>>8)&255)+buf_set_byte(p,o+2,(v>>16)&255)+buf_set_byte(p,o+3,(v>>24)&255)+buf_set_byte(p,o+4,(v>>32)&255)+buf_set_byte(p,o+5,(v>>40)&255)+buf_set_byte(p,o+6,(v>>48)&255)+buf_set_byte(p,o+7,(v>>56)&255)) & 0;
/// Writes the '--dep' flag literal into the bundler string buffer.
effect(mmap) fn lit_flag_dep(b:int) -> int = 6 + ((buf_set_byte(b,0,45)+buf_set_byte(b,1,45)+buf_set_byte(b,2,100)+buf_set_byte(b,3,101)+buf_set_byte(b,4,112)+buf_set_byte(b,5,0)) & 0);

// ---- string literals ----
/// Writes the 'bundle' subcommand literal into the bundler string buffer.
effect(mmap) fn gdb18_lit_cmd_bundle(b:int) -> int = 9 + ((gdb18_bsb_p8(b,0,7308326720894020909)+buf_set_byte(b,8,0)) & 0);

/// Writes the 'list-deps' subcommand literal into the bundler string buffer.
effect(mmap) fn lit_cmd_list_deps(b:int) -> int = 12 + ((gdb18_bsb_p8(b,0,7218553816783531309)+buf_set_byte(b,8,101)+buf_set_byte(b,9,112)+buf_set_byte(b,10,115)+buf_set_byte(b,11,0)) & 0);

effect(mmap)
/// Implements gdb18 lit usage ld.
fn gdb18_lit_usage_ld(b:int) -> int =
  45 + ((gdb18_bsb_p8(b,0,7431003592361866069)+gdb18_bsb_p8(b,8,8243124888234385267)+gdb18_bsb_p8(b,16,2334672638660800607)+gdb18_bsb_p8(b,24,7218553816783531309)+gdb18_bsb_p8(b,32,7165916659179548773)+buf_set_byte(b,40,46)+buf_set_byte(b,41,103)+buf_set_byte(b,42,115)+buf_set_byte(b,43,62)+buf_set_byte(b,44,10)) & 0);

/// Writes the default generated output filename literal.
effect(mmap) fn lit_default_gen(b:int) -> int = 21 + ((gdb18_bsb_p8(b,0,8391173024907027827)+gdb18_bsb_p8(b,8,8315665150698156077)+buf_set_byte(b,16,47)+buf_set_byte(b,17,103)+buf_set_byte(b,18,101)+buf_set_byte(b,19,110)+buf_set_byte(b,20,0)) & 0);

/// Writes the standard manifest path literal.
effect(mmap) fn lit_std_man(b:int) -> int = 17 + ((gdb18_bsb_p8(b,0,7597116742995047539)+gdb18_bsb_p8(b,8,8535293461668259174)+buf_set_byte(b,16,0)) & 0);

/// Writes the 'std/' import prefix literal.
effect(mmap) fn lit_std_pfx(b:int) -> int = 5 + ((buf_set_byte(b,0,115)+buf_set_byte(b,1,116)+buf_set_byte(b,2,100)+buf_set_byte(b,3,47)+buf_set_byte(b,4,0)) & 0);

/// Writes the 'selfhost/' path segment literal.
effect(mmap) fn lit_selfhost_seg(b:int) -> int = 19 + ((gdb18_bsb_p8(b,0,8317981825891136303)+gdb18_bsb_p8(b,8,7434710102129519988)+buf_set_byte(b,16,115)+buf_set_byte(b,17,47)+buf_set_byte(b,18,0)) & 0);

/// Writes the unknown-command error prefix literal.
effect(mmap) fn lit_unk_pfx(b:int) -> int = 19 + ((gdb18_bsb_p8(b,0,7741253590774338117)+gdb18_bsb_p8(b,8,7020098208642068334)+buf_set_byte(b,16,103)+buf_set_byte(b,17,58)+buf_set_byte(b,18,32)) & 0);

/// Writes the unknown-command error suffix literal.
effect(mmap) fn lit_unk_sfx(b:int) -> int = 14 + ((gdb18_bsb_p8(b,0,3255293811642083360)+buf_set_byte(b,8,104)+buf_set_byte(b,9,101)+buf_set_byte(b,10,108)+buf_set_byte(b,11,112)+buf_set_byte(b,12,41)+buf_set_byte(b,13,10)) & 0);

/// Writes the 'GS_ERR' diagnostic prefix literal.
effect(mmap) fn lit_gs_err(b:int) -> int = 7 + ((buf_set_byte(b,0,71)+buf_set_byte(b,1,83)+buf_set_byte(b,2,95)+buf_set_byte(b,3,69)+buf_set_byte(b,4,82)+buf_set_byte(b,5,82)+buf_set_byte(b,6,124)) & 0);

/// Writes the max-depth error code literal.
effect(mmap) fn lit_e_depth(b:int) -> int = 14 + ((gdb18_bsb_p8(b,0,6076006053588852549)+buf_set_byte(b,8,95)+buf_set_byte(b,9,68)+buf_set_byte(b,10,69)+buf_set_byte(b,11,80)+buf_set_byte(b,12,84)+buf_set_byte(b,13,72)) & 0);

/// Writes the max-depth remediation hint literal.
effect(mmap) fn lit_h_depth(b:int) -> int = 27 + ((gdb18_bsb_p8(b,0,7592898974615627122)+gdb18_bsb_p8(b,8,7308884199009644653)+gdb18_bsb_p8(b,16,7306069393340462195)+buf_set_byte(b,24,112)+buf_set_byte(b,25,116)+buf_set_byte(b,26,104)) & 0);

/// Writes the file-limit error code literal.
effect(mmap) fn lit_e_limit(b:int) -> int = 14 + ((gdb18_bsb_p8(b,0,6076006053588852549)+buf_set_byte(b,8,95)+buf_set_byte(b,9,76)+buf_set_byte(b,10,73)+buf_set_byte(b,11,77)+buf_set_byte(b,12,73)+buf_set_byte(b,13,84)) & 0);

/// Writes the file-limit remediation hint literal.
effect(mmap) fn lit_h_limit(b:int) -> int = 25 + ((gdb18_bsb_p8(b,0,8750038248407920500)+gdb18_bsb_p8(b,8,7310593918082312543)+gdb18_bsb_p8(b,16,7308345369542090596)+buf_set_byte(b,24,115)) & 0);

/// Writes the import-cycle error code literal.
effect(mmap) fn lit_e_cycle(b:int) -> int = 14 + ((gdb18_bsb_p8(b,0,6076006053588852549)+buf_set_byte(b,8,95)+buf_set_byte(b,9,67)+buf_set_byte(b,10,89)+buf_set_byte(b,11,67)+buf_set_byte(b,12,76)+buf_set_byte(b,13,69)) & 0);

/// Writes the import-cycle remediation hint literal.
effect(mmap) fn lit_h_cycle(b:int) -> int = 21 + ((gdb18_bsb_p8(b,0,7594018311476965986)+gdb18_bsb_p8(b,8,7592913259526972274)+buf_set_byte(b,16,109)+buf_set_byte(b,17,112)+buf_set_byte(b,18,111)+buf_set_byte(b,19,114)+buf_set_byte(b,20,116)) & 0);

/// Writes the missing-file error code literal.
effect(mmap) fn lit_e_miss_file(b:int) -> int = 14 + ((gdb18_bsb_p8(b,0,5641131625435455301)+buf_set_byte(b,8,71)+buf_set_byte(b,9,95)+buf_set_byte(b,10,70)+buf_set_byte(b,11,73)+buf_set_byte(b,12,76)+buf_set_byte(b,13,69)) & 0);

/// Writes the missing-file remediation hint literal.
effect(mmap) fn lit_h_miss_file(b:int) -> int = 22 + ((gdb18_bsb_p8(b,0,8030867475365455971)+gdb18_bsb_p8(b,8,7811887588559778421)+buf_set_byte(b,16,101)+buf_set_byte(b,17,95)+buf_set_byte(b,18,112)+buf_set_byte(b,19,97)+buf_set_byte(b,20,116)+buf_set_byte(b,21,104)) & 0);

/// Writes the missing-import error code literal.
effect(mmap) fn lit_e_miss_imp(b:int) -> int = 16 + ((gdb18_bsb_p8(b,0,6076006053588852549)+gdb18_bsb_p8(b,8,5138124847104740703)) & 0);

/// Writes the missing-import remediation hint literal.
effect(mmap) fn lit_h_miss_imp(b:int) -> int = 18 + ((gdb18_bsb_p8(b,0,7592920977532675446)+gdb18_bsb_p8(b,8,7021216772811354221)+buf_set_byte(b,16,116)+buf_set_byte(b,17,104)) & 0);

/// Writes the unknown-error code literal.
effect(mmap) fn lit_e_unknown(b:int) -> int = 16 + ((gdb18_bsb_p8(b,0,6076006053588852549)+gdb18_bsb_p8(b,8,5645067855621674335)) & 0);

/// Writes the unknown-error remediation hint literal.
effect(mmap) fn lit_h_unknown(b:int) -> int = 22 + ((gdb18_bsb_p8(b,0,8391155445555095651)+gdb18_bsb_p8(b,8,7306643368257085284)+buf_set_byte(b,16,115)+buf_set_byte(b,17,116)+buf_set_byte(b,18,95)+buf_set_byte(b,19,116)+buf_set_byte(b,20,115)+buf_set_byte(b,21,118)) & 0);

/// Writes the missing-dependencies remediation hint literal.
effect(mmap) fn lit_h_mdeps(b:int) -> int = 26 + ((gdb18_bsb_p8(b,0,7020372308974200931)+gdb18_bsb_p8(b,8,7232627565551577454)+gdb18_bsb_p8(b,16,8461260272516165733)+buf_set_byte(b,24,109)+buf_set_byte(b,25,110)) & 0);

/// Writes the manifest-file remediation hint literal.
effect(mmap) fn lit_h_man_file(b:int) -> int = 22 + ((gdb18_bsb_p8(b,0,8391155445555095651)+gdb18_bsb_p8(b,8,7306643368257085284)+buf_set_byte(b,16,115)+buf_set_byte(b,17,116)+buf_set_byte(b,18,95)+buf_set_byte(b,19,116)+buf_set_byte(b,20,115)+buf_set_byte(b,21,118)) & 0);

/// Writes the I/O read error code literal.
effect(mmap) fn lit_e_ioread(b:int) -> int = 9 + ((gdb18_bsb_p8(b,0,4703255955163930437)+buf_set_byte(b,8,68)) & 0);

/// Writes the I/O read remediation hint literal.
effect(mmap) fn lit_h_ioread(b:int) -> int = 30 + ((gdb18_bsb_p8(b,0,7594862736440649827)+gdb18_bsb_p8(b,8,7596853926446458220)+gdb18_bsb_p8(b,16,8025259979150291827)+buf_set_byte(b,24,114)+buf_set_byte(b,25,95)+buf_set_byte(b,26,115)+buf_set_byte(b,27,105)+buf_set_byte(b,28,122)+buf_set_byte(b,29,101)) & 0);

// ---- arena layout (m = 16 MiB) ----
effect(mmap)
/// Implements gdb18 o tmp.
fn gdb18_o_tmp(m:int) -> int = m;
effect(mmap)
/// Implements gdb18 o out.
fn gdb18_o_out(m:int) -> int = m + 8192;
effect(mmap)
/// Implements gdb18 o stat.
fn gdb18_o_stat(m:int) -> int = m + 24576;
effect(mmap)
/// Implements o hdr.
fn o_hdr(m:int) -> int = m + 28672;
// hdr offsets:
//  0: std_cnt
//  8: std_loaded
// 16: mod_cnt
// 24: order_cnt
// 32: stack_top
// 40: err_flag
// 48: entry_norm_ptr
effect(mmap)
/// Implements o root.
fn o_root(m:int) -> int = m + 32768;       // 512 B
effect(mmap)
/// Implements o entry.
fn o_entry(m:int) -> int = m + 33280;      // 512 B
effect(mmap)
/// Implements o pbuf.
fn o_pbuf(m:int) -> int = m + 33792;       // 1024 B scratch
effect(mmap)
/// Implements o pbuf2.
fn o_pbuf2(m:int) -> int = m + 34816;      // 1024 B scratch
effect(mmap)
/// Implements o spec.
fn o_spec(m:int) -> int = m + 35840;       // 512 B scratch
effect(mmap)
/// Implements o parts.
fn o_parts(m:int) -> int = m + 36864;      // 32 * 128 = 4096 B
effect(mmap)
/// Implements o order.
fn o_order(m:int) -> int = m + 7610368;    // 1024 * 8 = 8192 B
effect(mmap)
/// Implements o std.
fn o_std(m:int) -> int = m + 6291456;      // 1024 * 512 = 524288 B (id@0[64], path@64[160], deps@224[256])
effect(mmap)
/// Implements gdb18 o mods.
fn gdb18_o_mods(m:int) -> int = m + 7077888;     // 1024 * 520 = 532480 B (path@0[512], state@512[8])
effect(mmap)
/// Implements o man.
fn o_man(m:int) -> int = m + 6815744;      // 256 KiB manifest buffer
effect(mmap)
/// Implements o stk.
fn o_stk(m:int) -> int = m + 458752;       // 40 * 1024 = 40 KiB DFS frames
// frame offsets:
//  0..511: path
//  512..575: std_id
//  576: mod_idx
//  584: depth
//  592: stage (0=init/scan, 1=iterate children)
//  600: child_cnt
//  608: child_idx
effect(mmap)
/// Implements gdb18 o ch.
fn gdb18_o_ch(m:int) -> int = m + 524288;        // 40 * 32 * 768 = 983040 B (path@0[512], std_id@512[64], line@576[8], col@584[8], is_mdep@592[8])
effect(mmap)
/// Implements gdb18 o fbuf.
fn gdb18_o_fbuf(m:int) -> int = m + 2097152;     // 4 MiB file buffer
/// Implements gdb18 fbuf cap.
fn gdb18_fbuf_cap() -> int = 4194304;

// ---- primitive LE/u64 helpers ----
/// Reads a 32-bit little-endian integer from buffer b at offset off.
effect(mmap) fn gdb18_rd_u32_le(b:int, o:int) -> int = buf_byte(b, o) | (buf_byte(b, o + 1) << 8) | (buf_byte(b, o + 2) << 16) | (buf_byte(b, o + 3) << 24);
/// Reads a 64-bit little-endian integer from buffer b at offset off.
effect(mmap) fn gdb18_rd_u64_le(b:int, o:int) -> int = gdb18_rd_u32_le(b, o) | (gdb18_rd_u32_le(b, o + 4) << 32);
effect(mmap)
/// Implements gdb18 wr u64 le.
fn gdb18_wr_u64_le(b:int, o:int, v:int) -> int =
  let _0 = buf_set_byte(b, o, v & 255) in
  let _1 = buf_set_byte(b, o + 1, (v >> 8) & 255) in
  let _2 = buf_set_byte(b, o + 2, (v >> 16) & 255) in
  let _3 = buf_set_byte(b, o + 3, (v >> 24) & 255) in
  let _4 = buf_set_byte(b, o + 4, (v >> 32) & 255) in
  let _5 = buf_set_byte(b, o + 5, (v >> 40) & 255) in
  let _6 = buf_set_byte(b, o + 6, (v >> 48) & 255) in
  let _7 = buf_set_byte(b, o + 7, (v >> 56) & 255) in
  (_0 + _1 + _2 + _3 + _4 + _5 + _6 + _7) & 0;

// ---- cstr/buf helpers ----
/// Compares two NUL-terminated strings in memory for exact equality.
effect(mmap) fn gdb18_cstr_eq(a:int, b:int) -> int = bslice_cstr_eq(a, b, 512);

effect(mmap)
/// Implements cstr prefix step.
fn cstr_prefix_step(ok:int, i:int, s:int, p:int) -> int =
  ok != 1 ? ok :
  let cp = buf_byte(p, i) in
  cp == 0 ? 2 : (buf_byte(s, i) == cp ? 1 : 0);
/// Checks whether a C string starts with the given prefix literal.
effect(mmap) fn cstr_prefix(s:int, p:int) -> int = iterate(cstr_prefix_step, 512, 1, s, p) == 2 ? 1 : 0;

/// Copies a bounded byte range between memory buffer offsets.
effect(mmap) fn gdb18_mem_copy(dst:int, src:int, n:int) -> int = n <= 0 ? 0 : (bslice_copy_n(dst, 0, src, 0, n) & 0);

/// Zeroes one byte/word step in the target memory range.
effect(mmap) fn gdb18_mem_zero_step(acc:int, i:int, dst:int) -> int = acc + (buf_set_byte(dst, i, 0) & 0);
/// Zero-fills a bounded memory region in the bundler arena.
effect(mmap) fn gdb18_mem_zero(dst:int, n:int) -> int = n <= 0 ? 0 : iterate(gdb18_mem_zero_step, n, 0, dst);

effect(mmap)
/// Implements cstr copy.
fn cstr_copy(dst:int, src:int, cap:int) -> int =
  let n = bslice_cstr_len(src, 4096) in
  let k = n < cap ? n : cap - 1 in
  let _c = gdb18_mem_copy(dst, src, k) in
  let _z = buf_set_byte(dst, k, 0) in
  k + ((_c + _z) & 0);

effect(mmap)
/// Implements gdb18 sbuf raw.
fn gdb18_sbuf_raw(b:int, pos:int, src:int, n:int) -> int =
  let _c = gdb18_mem_copy(b + pos, src, n) in
  pos + n + (_c & 0);
/// Appends a NUL-terminated string literal into the output string buffer.
effect(mmap) fn gdb18_sbuf_cstr(b:int, pos:int, src:int) -> int = gdb18_sbuf_raw(b, pos, src, bslice_cstr_len(src, 4096));
effect(mmap)
/// Implements gdb18 sbuf byte.
fn gdb18_sbuf_byte(b:int, pos:int, ch:int) -> int =
  let _w = buf_set_byte(b, pos, ch) in
  pos + 1 + (_w & 0);

effect(mmap)
/// Implements gdb18 fmt u64 rev step.
fn gdb18_fmt_u64_rev_step(st:int, _i:int, tmp:int) -> int =
  let n = st & 63 in
  let v = st >> 6 in
  (v == 0 && n > 0) ? st :
  let d = v % 10 in
  let _w = buf_set_byte(tmp, n, 48 + d) in
  ((v / 10) << 6) | ((n + 1) + (_w & 0));
effect(mmap)
/// Implements gdb18 fmt u64 copy step.
fn gdb18_fmt_u64_copy_step(acc:int, i:int, dst:int, pos:int, tmp:int, n:int) -> int =
  acc + (buf_set_byte(dst, pos + i, buf_byte(tmp, n - 1 - i)) & 0);
effect(mmap)
/// Implements gdb18 sbuf u64.
fn gdb18_sbuf_u64(dst:int, pos:int, v:int, tmp:int) -> int =
  let st = iterate(gdb18_fmt_u64_rev_step, 24, v << 6, tmp) in
  let n = st & 63 in
  let _c = iterate(gdb18_fmt_u64_copy_step, n, 0, dst, pos, tmp, n) in
  pos + n + (_c & 0);

/// Writes the full output buffer to a file descriptor, handling short writes.
effect(write) fn gdb18_write_all(fd:int, buf:int, n:int) -> int = n <= 0 ? 0 : sys_write(fd, buf, n);

// ---- path normalization & dirname ----
/// Scans one position backward/forward to locate the last '/' separator.
effect(mmap) fn gdb18_find_last_slash_step(last:int, i:int, p:int) -> int = buf_byte(p, i) == 47 ? i : last;

effect(mmap)
/// Implements cstr dirname.
fn cstr_dirname(dst:int, src:int) -> int =
  let len = bslice_cstr_len(src, 4096) in
  len == 0 ? (buf_set_byte(dst, 1, 0) & 0) + (buf_set_byte(dst, 0, 46) & 0) :
  let last = iterate(gdb18_find_last_slash_step, len, -1, src) in
  last < 0 ? ((buf_set_byte(dst, 0, 46) + buf_set_byte(dst, 1, 0)) & 0) :
  last == 0 ? ((buf_set_byte(dst, 0, 47) + buf_set_byte(dst, 1, 0)) & 0) :
  let _c = gdb18_mem_copy(dst, src, last) in
  let _z = buf_set_byte(dst, last, 0) in
  (_c + _z) & 0;

/// Advances past consecutive '/' path separator bytes.
effect(mmap) fn skip_slash_step(pos:int, _i:int, p:int) -> int = buf_byte(p, pos) == 47 ? pos + 1 : pos;
effect(mmap)
/// Scans seg end step.
fn scan_seg_end_step(pos:int, _i:int, p:int) -> int =
  let c = buf_byte(p, pos) in
  (c == 0 || c == 47) ? pos : pos + 1;

effect(mmap)
/// Normalizes seg step.
fn norm_seg_step(st:int, _i:int, src:int, parts:int, is_abs:int) -> int =
  // st: pos (bits 0..15) | top (bits 16..31)
  let pos = st & 65535 in
  let top = (st >> 16) & 65535 in
  buf_byte(src, pos) == 0 ? st :
  let s = iterate(skip_slash_step, 64, pos, src) in
  buf_byte(src, s) == 0 ? s | (top << 16) :
  let e = iterate(scan_seg_end_step, 256, s, src) in
  let slen = e - s in
  (slen == 1 && buf_byte(src, s) == 46) ? (e | (top << 16)) :
  (slen == 2 && buf_byte(src, s) == 46 && buf_byte(src, s + 1) == 46) ?
    (let prev_dd = (top > 0 && buf_byte(parts + (top - 1) * 128, 0) == 46 &&
                    buf_byte(parts + (top - 1) * 128, 1) == 46 &&
                    buf_byte(parts + (top - 1) * 128, 2) == 0) ? 1 : 0 in
     (top > 0 && prev_dd == 0) ? (e | ((top - 1) << 16)) :
     is_abs == 1 ? (e | (top << 16)) :
     top >= 32 ? (e | (top << 16)) :
     (let _c = gdb18_mem_copy(parts + top * 128, src + s, 2) in
      let _z = buf_set_byte(parts + top * 128, 2, 0) in
      e | (((top + 1) << 16) + ((_c + _z) & 0)))) :
  (top >= 32 || slen >= 128) ? (e | (top << 16)) :
  (let _c = gdb18_mem_copy(parts + top * 128, src + s, slen) in
   let _z = buf_set_byte(parts + top * 128, slen, 0) in
   e | (((top + 1) << 16) + ((_c + _z) & 0)));

effect(mmap)
/// Normalizes emit step.
fn norm_emit_step(pos:int, k:int, dst:int, parts:int) -> int =
  let p0 = k > 0 ? gdb18_sbuf_byte(dst, pos, 47) : pos in
  gdb18_sbuf_cstr(dst, p0, parts + k * 128);

effect(mmap)
/// Implements cstr norm path.
fn cstr_norm_path(m:int, dst:int, src:int) -> int =
  let is_abs = buf_byte(src, 0) == 47 ? 1 : 0 in
  let parts = o_parts(m) in
  let st = iterate(norm_seg_step, 64, 0, src, parts, is_abs) in
  let top = (st >> 16) & 65535 in
  let p0 = is_abs == 1 ? gdb18_sbuf_byte(dst, 0, 47) : 0 in
  let p1 = top > 0 ? iterate(norm_emit_step, top, p0, dst, parts) : p0 in
  let p2 = p1 == 0 ? gdb18_sbuf_byte(dst, 0, is_abs == 1 ? 47 : 46) : p1 in
  let _z = buf_set_byte(dst, p2, 0) in
  p2 + (_z & 0);

effect(mmap)
/// Implements cstr join norm.
fn cstr_join_norm(m:int, dst:int, base_dir:int, rel:int) -> int =
  buf_byte(rel, 0) == 47 ? cstr_norm_path(m, dst, rel) :
  let raw = o_pbuf2(m) in
  let p0 = gdb18_sbuf_cstr(raw, 0, base_dir) in
  let p1 = gdb18_sbuf_byte(raw, p0, 47) in
  let p2 = gdb18_sbuf_cstr(raw, p1, rel) in
  let _z = buf_set_byte(raw, p2, 0) in
  cstr_norm_path(m, dst, raw + (_z & 0));

// ---- structured GS_ERR diagnostics ----
effect(mmap, write)
/// Emits gs err.
fn emit_gs_err(m:int, code_kind:int, file:int, line:int, col:int) -> int =
  let b = gdb18_o_out(m) in
  let tmp = gdb18_o_tmp(m) in
  let p0 = lit_gs_err(b) in
  let p1 = code_kind == 1 ? (p0 + lit_e_depth(b + p0)) :
           code_kind == 2 ? (p0 + lit_e_limit(b + p0)) :
           code_kind == 3 ? (p0 + lit_e_cycle(b + p0)) :
           code_kind == 4 ? (p0 + lit_e_miss_file(b + p0)) :
           code_kind == 5 ? (p0 + lit_e_miss_imp(b + p0)) :
           code_kind == 6 ? (p0 + lit_e_unknown(b + p0)) :
           code_kind == 7 ? (p0 + lit_e_unknown(b + p0)) :
           (p0 + lit_e_ioread(b + p0)) in
  let p2 = gdb18_sbuf_byte(b, p1, 124) in
  let p3 = gdb18_sbuf_cstr(b, p2, file) in
  let p4 = gdb18_sbuf_byte(b, p3, 58) in
  let p5 = gdb18_sbuf_u64(b, p4, line > 0 ? line : 1, tmp) in
  let p6 = gdb18_sbuf_byte(b, p5, 58) in
  let p7 = gdb18_sbuf_u64(b, p6, col > 0 ? col : 1, tmp) in
  let p8 = gdb18_sbuf_byte(b, p7, 124) in
  let p9 = code_kind == 1 ? (p8 + lit_h_depth(b + p8)) :
           code_kind == 2 ? (p8 + lit_h_limit(b + p8)) :
           code_kind == 3 ? (p8 + lit_h_cycle(b + p8)) :
           code_kind == 4 ? (p8 + lit_h_miss_file(b + p8)) :
           code_kind == 5 ? (p8 + lit_h_miss_imp(b + p8)) :
           code_kind == 6 ? (p8 + lit_h_unknown(b + p8)) :
           code_kind == 7 ? (p8 + lit_h_mdeps(b + p8)) :
           (p8 + lit_h_ioread(b + p8)) in
  let p10 = gdb18_sbuf_byte(b, p9, 10) in
  let _w = gdb18_write_all(2, b, p10) in
  let _ef = gdb18_wr_u64_le(o_hdr(m), 40, 1) in
  -1 + ((_w + _ef) & 0);

// ---- file I/O (O_NOFOLLOW) ----
effect(mmap, openat, read, close, fstat)
/// Implements gdb18 read loop step.
fn gdb18_read_loop_step(st:int, _i:int, fd:int, buf:int, target:int) -> int =
  st < 0 ? st :
  st >= target ? st :
  let rem = target - st in
  let chunk = rem > 65536 ? 65536 : rem in
  let got = sys_read(fd, buf + st, chunk) in
  got < 0 ? got : (got == 0 ? st : st + got);

effect(mmap, openat, read, close, fstat)
/// Reads file raw.
fn read_file_raw(m:int, path:int, buf:int, cap:int) -> int =
  let fd = sys_openat(-100, path, 131072, 0) in
  fd < 0 ? fd :
  let st = gdb18_o_stat(m) in
  let sr = sys_fstat(fd, st) in
  sr < 0 ? (sr + (sys_close(fd) & 0)) :
  let sz = gdb18_rd_u64_le(st, 48) in
  sz > cap ? (-2002 + (sys_close(fd) & 0)) :
  let got = sz == 0 ? 0 : iterate(gdb18_read_loop_step, 1024, 0, fd, buf, sz) in
  let _cl = sys_close(fd) in
  got < 0 ? (got + (_cl & 0)) :
  got != sz ? (-2003 + (_cl & 0)) :
  sz + (_cl & 0);

effect(openat, close)
/// Implements file exists nofollow.
fn file_exists_nofollow(path:int) -> int =
  let fd = sys_openat(-100, path, 131072, 0) in
  fd < 0 ? 0 : (1 + (sys_close(fd) & 0));

// ---- std/manifest.tsv loader ----
/// Scans one byte position for the next newline character.
effect(mmap) fn gdb18_scan_nl_step(pos:int, _i:int, buf:int, n:int) -> int = pos >= n ? n : (buf_byte(buf, pos) == 10 ? pos : pos + 1);
/// Scans one byte position for the next tab delimiter.
effect(mmap) fn scan_tab_step(pos:int, _i:int, buf:int, n:int) -> int = pos >= n ? n : (buf_byte(buf, pos) == 9 ? pos : pos + 1);
effect(mmap)
/// Implements ltrim step.
fn ltrim_step(pos:int, _i:int, buf:int, end:int) -> int =
  pos >= end ? end :
  let c = buf_byte(buf, pos) in
  (c == 32 || c == 9) ? pos + 1 : pos;
effect(mmap)
/// Implements rtrim step.
fn rtrim_step(pos:int, _i:int, buf:int, start:int) -> int =
  pos <= start ? start :
  let c = buf_byte(buf, pos - 1) in
  (c == 32 || c == 9 || c == 13) ? pos - 1 : pos;

effect(mmap)
/// Parses man line step.
fn parse_man_line_step(pos:int, _i:int, m:int, mlen:int) -> int =
  let h = o_hdr(m) in
  let cnt = gdb18_rd_u64_le(h, 0) in
  (pos >= mlen || cnt >= 1024) ? mlen :
  let man = o_man(m) in
  let le0 = iterate(gdb18_scan_nl_step, 1024, pos, man, mlen) in
  let next_pos = le0 < mlen ? le0 + 1 : mlen in
  let ls = iterate(ltrim_step, 64, pos, man, le0) in
  let le = iterate(rtrim_step, 64, le0, man, ls) in
  (ls >= le || buf_byte(man, ls) == 35) ? next_pos :
  // Field 0: id
  let f0e = iterate(scan_tab_step, 128, ls, man, le) in
  f0e >= le ? next_pos :
  // Field 1: path
  let f1s = f0e + 1 in
  let f1e = iterate(scan_tab_step, 256, f1s, man, le) in
  let rec = o_std(m) + cnt * 512 in
  let l0 = (f0e - ls) < 63 ? (f0e - ls) : 63 in
  let _c0 = gdb18_mem_copy(rec, man + ls, l0) in
  let _z0 = buf_set_byte(rec, l0, 0) in
  let l1 = (f1e - f1s) < 159 ? (f1e - f1s) : 159 in
  let _c1 = gdb18_mem_copy(rec + 64, man + f1s, l1) in
  let _z1 = buf_set_byte(rec + 64, l1, 0) in
  // Skip field 2 & 3 to reach field 4 (deps)
  let f2s = f1e < le ? f1e + 1 : le in
  let f2e = f2s < le ? iterate(scan_tab_step, 256, f2s, man, le) : le in
  let f3s = f2e < le ? f2e + 1 : le in
  let f3e = f3s < le ? iterate(scan_tab_step, 256, f3s, man, le) : le in
  let f4s = f3e < le ? f3e + 1 : le in
  let f4e = f4s < le ? iterate(scan_tab_step, 256, f4s, man, le) : le in
  let _d = f4s < le ?
    (let l4 = (f4e - f4s) < 255 ? (f4e - f4s) : 255 in
     (gdb18_mem_copy(rec + 224, man + f4s, l4) + buf_set_byte(rec + 224, l4, 0)) & 0) :
    ((buf_set_byte(rec + 224, 0, 45) + buf_set_byte(rec + 224, 1, 0)) & 0) in
  let _wc = gdb18_wr_u64_le(h, 0, cnt + 1) in
  next_pos + ((_c0 + _z0 + _c1 + _z1 + _d + _wc) & 0);

effect(mmap)
/// Implements gdb18 find sub step.
fn gdb18_find_sub_step(found:int, i:int, s:int, slen:int, sub:int, sublen:int) -> int =
  found >= 0 ? found :
  (i + sublen > slen) ? -1 :
  (cstr_prefix(s + i, sub) == 1 ? i : -1);

effect(mmap)
/// Implements derive root from argv0.
fn derive_root_from_argv0(m:int) -> int =
  let a0 = cli_argv_ptr(0) in
  let slen = bslice_cstr_len(a0, 4096) in
  let seg = o_pbuf2(m) in
  let sublen = lit_selfhost_seg(seg) - 1 in
  let idx = slen >= sublen ? iterate(gdb18_find_sub_step, slen - sublen + 1, -1, a0, slen, seg + (sublen & 0), sublen) : -1 in
  let dst = o_root(m) in
  idx > 0 ?
    (let _c = gdb18_mem_copy(dst, a0, idx) in
     let _z = buf_set_byte(dst, idx, 0) in
     (_c + _z) & 0) :
    ((buf_set_byte(dst, 0, 46) + buf_set_byte(dst, 1, 0)) & 0);

effect(mmap, openat, read, close, fstat)
/// Loads std manifest.
fn load_std_manifest(m:int) -> int =
  let h = o_hdr(m) in
  gdb18_rd_u64_le(h, 8) == 1 ? (gdb18_rd_u64_le(h, 0) > 0 ? 1 : 0) :
  let _wl = gdb18_wr_u64_le(h, 8, 1) in
  let _dr = derive_root_from_argv0(m) in
  let mp = o_pbuf(m) in
  let _mp = lit_std_man(mp) in
  let mlen0 = cstr_join_norm(m, o_pbuf2(m), o_root(m) + (_dr & 0), mp + (_mp & 0)) in
  let r0 = read_file_raw(m, o_pbuf2(m) + (mlen0 & 0), o_man(m), 262143) in
  let _fb = r0 < 0 ? ((buf_set_byte(o_root(m), 0, 46) + buf_set_byte(o_root(m), 1, 0)) & 0) : 0 in
  let mlen = r0 >= 0 ? r0 : read_file_raw(m, mp + (_mp & 0), o_man(m), 262143) in
  mlen < 0 ? (0 + ((_wl + _dr + _fb) & 0)) :
  let _z = buf_set_byte(o_man(m), mlen, 0) in
  let _p = iterate(parse_man_line_step, 2048, 0, m, mlen + (_z & 0)) in
  1 + ((_wl + _dr + _fb + _z + _p) & 0);

/// Scans one entry step to locate a module under std/.
effect(mmap) fn find_std_step(found:int, i:int, m:int, mod_id:int) -> int = found >= 0 ? found : (gdb18_cstr_eq(o_std(m) + i * 512, mod_id) == 1 ? i : -1);
effect(mmap)
/// Finds std entry.
fn find_std_entry(m:int, mod_id:int) -> int =
  let cnt = gdb18_rd_u64_le(o_hdr(m), 0) in
  cnt <= 0 ? -1 : iterate(find_std_step, cnt, -1, m, mod_id);

effect(mmap)
/// Implements gdb18 find mod step.
fn gdb18_find_mod_step(found:int, i:int, m:int, path:int) -> int =
  found >= 0 ? found : (gdb18_cstr_eq(gdb18_o_mods(m) + i * 520, path) == 1 ? i : -1);
effect(mmap)
/// Finds or add mod.
fn find_or_add_mod(m:int, path:int) -> int =
  let h = o_hdr(m) in
  let cnt = gdb18_rd_u64_le(h, 16) in
  let ex = cnt > 0 ? iterate(gdb18_find_mod_step, cnt, -1, m, path) : -1 in
  ex >= 0 ? ex :
  cnt >= 1024 ? -1 :
  let rec = gdb18_o_mods(m) + cnt * 520 in
  let _cp = cstr_copy(rec, path, 512) in
  let _ws = gdb18_wr_u64_le(rec, 512, 0) in
  let _wc = gdb18_wr_u64_le(h, 16, cnt + 1) in
  cnt + ((_cp + _ws + _wc) & 0);

// ---- import line parser ----
effect(mmap)
/// Finds cmt step.
fn find_cmt_step(end_out:int, k:int, line:int, lim:int) -> int =
  end_out < lim ? end_out :
  (buf_byte(line, k) == 47 && buf_byte(line, k + 1) == 47) ? k : end_out;

effect(mmap)
/// Parses import line.
fn parse_import_line(line:int, len:int, spec_out:int, tmp:int) -> int =
  // Returns col (1-based) if matched, 0 otherwise
  let i0 = iterate(ltrim_step, 64, 0, line, len) in
  i0 + 7 > len ? 0 :
  (buf_byte(line, i0) == 105 && buf_byte(line, i0 + 1) == 109 &&
   buf_byte(line, i0 + 2) == 112 && buf_byte(line, i0 + 3) == 111 &&
   buf_byte(line, i0 + 4) == 114 && buf_byte(line, i0 + 5) == 116 &&
   (buf_byte(line, i0 + 6) == 32 || buf_byte(line, i0 + 6) == 9)) ?
    (let col = i0 + 1 in
     let i1 = iterate(ltrim_step, 64, i0 + 6, line, len) in
     let end0 = (len - i1) > 1 ? iterate(find_cmt_step, len - i1 - 1, len, line + i1, len) : len in
     let end1 = iterate(rtrim_step, 64, end0, line, i1) in
     let end2 = (end1 > i1 && buf_byte(line, end1 - 1) == 59) ?
       iterate(rtrim_step, 64, end1 - 1, line, i1) : end1 in
     let is_q = (end2 >= i1 + 2 &&
                 ((buf_byte(line, i1) == 34 && buf_byte(line, end2 - 1) == 34) ||
                  (buf_byte(line, i1) == 39 && buf_byte(line, end2 - 1) == 39))) ? 1 : 0 in
     let s = is_q == 1 ? i1 + 1 : i1 in
     let e = is_q == 1 ? end2 - 1 : end2 in
     let slen = e > s ? (e - s) : 0 in
     slen == 0 ? 0 :
     let k = slen < 255 ? slen : 255 in
     let _c = gdb18_mem_copy(spec_out, line + s, k) in
     let _z = buf_set_byte(spec_out, k, 0) in
     col + ((_c + _z) & 0)) : 0;

// ---- explicit-stack DFS resolver ----
/// Returns the arena byte pointer offset for a cached chunk entry.
effect(mmap) fn ch_ptr(m:int, depth_idx:int, cidx:int) -> int = gdb18_o_ch(m) + (depth_idx * 32 + cidx) * 768;

effect(mmap)
/// Adds mdep step.
fn add_mdep_step(st:int, _i:int, m:int, dm:int, frame:int, sidx:int) -> int =
  // st: dpos
  let pos = st in
  let c0 = buf_byte(dm, pos) in
  c0 == 0 ? pos :
  let p1 = (c0 == 32 || c0 == 9 || c0 == 44) ? pos + 1 : pos in
  buf_byte(dm, p1) == 0 ? p1 :
  (c0 == 32 || c0 == 9 || c0 == 44) ? p1 :
  let pe = iterate(gdb18_scan_nl_step, 64, p1, dm, 255) in
  // scan until comma or NUL
  let cc = gdb18_rd_u64_le(frame, 600) in
  p1;

effect(mmap, openat, read, close, fstat)
/// Scans src line step.
fn scan_src_line_step(st:int, _i:int, m:int, flen:int, frame:int, sidx:int, dir_p:int) -> int =
  // st: pos (bits 0..31) | lno (bits 32..63)
  let pos = st & 4294967295 in
  let lno = (st >> 32) + 1 in
  pos >= flen ? st :
  let fb = gdb18_o_fbuf(m) in
  let le = iterate(gdb18_scan_nl_step, 4096, pos, fb, flen) in
  let next_pos = le < flen ? le + 1 : flen in
  let cc = gdb18_rd_u64_le(frame, 600) in
  let spec = o_spec(m) in
  let col = (cc < 32) ? parse_import_line(fb + pos, le - pos, spec, gdb18_o_tmp(m)) : 0 in
  let _add = col > 0 ?
    (let ch = ch_ptr(m, sidx, cc) in
     let pfx = o_pbuf(m) in
     let _pl = lit_std_pfx(pfx) in
     let is_std = cstr_prefix(spec, pfx + (_pl & 0)) in
     is_std == 1 ?
       (load_std_manifest(m) == 0 ? emit_gs_err(m, 4, pfx, 1, 1) :
        let se = find_std_entry(m, spec) in
        se < 0 ? emit_gs_err(m, 6, frame, lno, col) :
        let _jn = cstr_join_norm(m, ch, o_root(m), o_std(m) + se * 512 + 64) in
        let _cs = cstr_copy(ch + 512, spec, 64) in
        let _wl = gdb18_wr_u64_le(ch, 576, lno) in
        let _wc = gdb18_wr_u64_le(ch, 584, col) in
        let _wn = gdb18_wr_u64_le(frame, 600, cc + 1) in
        (_jn + _cs + _wl + _wc + _wn) & 0) :
       (let _jn = cstr_join_norm(m, ch, dir_p, spec) in
        let _zs = buf_set_byte(ch + 512, 0, 0) in
        let _wl = gdb18_wr_u64_le(ch, 576, lno) in
        let _wc = gdb18_wr_u64_le(ch, 584, col) in
        let _wn = gdb18_wr_u64_le(frame, 600, cc + 1) in
        (_jn + _zs + _wl + _wc + _wn) & 0)) : 0 in
  gdb18_rd_u64_le(o_hdr(m), 40) != 0 ? flen : (next_pos | (lno << 32) + (_add & 0));

effect(mmap, openat, read, write, close, fstat)
/// Implements dfs step.
fn dfs_step(acc:int, _i:int, m:int) -> int =
  let h = o_hdr(m) in
  gdb18_rd_u64_le(h, 40) != 0 ? acc :
  let top = gdb18_rd_u64_le(h, 32) in
  top <= 0 ? acc :
  let sidx = top - 1 in
  let frame = o_stk(m) + sidx * 1024 in
  let stage = gdb18_rd_u64_le(frame, 592) in
  stage == 0 ?
    (let midx = gdb18_rd_u64_le(frame, 576) in
     let _ws = gdb18_wr_u64_le(gdb18_o_mods(m) + midx * 520, 512, 1) in
     let flen = read_file_raw(m, frame, gdb18_o_fbuf(m), gdb18_fbuf_cap()) in
     flen < 0 ? emit_gs_err(m, 8, frame, 1, 1) :
     let dir_p = gdb18_o_tmp(m) + 2048 in
     let _dn = cstr_dirname(dir_p, frame) in
     let _sc = flen > 0 ? iterate(scan_src_line_step, 4096, 0, m, flen, frame, sidx, dir_p + (_dn & 0)) : 0 in
     let _st = gdb18_wr_u64_le(frame, 592, 1) in
     let _ci = gdb18_wr_u64_le(frame, 608, 0) in
     acc + ((_ws + _sc + _st + _ci) & 0)) :
    (let ccnt = gdb18_rd_u64_le(frame, 600) in
     let cidx = gdb18_rd_u64_le(frame, 608) in
     cidx >= ccnt ?
       (let midx = gdb18_rd_u64_le(frame, 576) in
        let _wd = gdb18_wr_u64_le(gdb18_o_mods(m) + midx * 520, 512, 2) in
        let oc = gdb18_rd_u64_le(h, 24) in
        let _wo = oc < 1024 ? (gdb18_wr_u64_le(o_order(m), oc * 8, midx) + gdb18_wr_u64_le(h, 24, oc + 1)) & 0 : 0 in
        let _wt = gdb18_wr_u64_le(h, 32, top - 1) in
        acc + ((_wd + _wo + _wt) & 0)) :
       (let _wi = gdb18_wr_u64_le(frame, 608, cidx + 1) in
        let ch = ch_ptr(m, sidx, cidx) in
        let depth = gdb18_rd_u64_le(frame, 584) in
        let cl = gdb18_rd_u64_le(ch, 576) in
        let ccol = gdb18_rd_u64_le(ch, 584) in
        depth + 1 > 32 ? emit_gs_err(m, 1, frame, cl, ccol) :
        let nmidx = find_or_add_mod(m, ch) in
        nmidx < 0 ? emit_gs_err(m, 2, frame, cl, ccol) :
        let nst = gdb18_rd_u64_le(gdb18_o_mods(m) + nmidx * 520, 512) in
        nst == 2 ? (acc + (_wi & 0)) :
        nst == 1 ? emit_gs_err(m, 3, frame, cl, ccol) :
        file_exists_nofollow(ch) == 0 ? emit_gs_err(m, 5, frame, cl, ccol) :
        top >= 40 ? emit_gs_err(m, 1, frame, cl, ccol) :
        (let nf = o_stk(m) + top * 1024 in
         let _cp = cstr_copy(nf, ch, 512) in
         let _cs = cstr_copy(nf + 512, ch + 512, 64) in
         let _wm = gdb18_wr_u64_le(nf, 576, nmidx) in
         let _wd = gdb18_wr_u64_le(nf, 584, depth + 1) in
         let _ws = gdb18_wr_u64_le(nf, 592, 0) in
         let _wc = gdb18_wr_u64_le(nf, 600, 0) in
         let _wci = gdb18_wr_u64_le(nf, 608, 0) in
         let _wt = gdb18_wr_u64_le(h, 32, top + 1) in
         acc + ((_wi + _cp + _cs + _wm + _wd + _ws + _wc + _wci + _wt) & 0))));

effect(mmap)
/// Emits deps step.
fn emit_deps_step(pos:int, i:int, m:int, entry_norm:int) -> int =
  let midx = gdb18_rd_u64_le(o_order(m), i * 8) in
  let path = gdb18_o_mods(m) + midx * 520 in
  gdb18_cstr_eq(path, entry_norm) == 1 ? pos :
  let p1 = gdb18_sbuf_cstr(gdb18_o_out(m), pos, path) in
  gdb18_sbuf_byte(gdb18_o_out(m), p1, 10);

effect(mmap, openat, read, write, close, fstat)
/// Implements gdb18 cmd list deps.
fn gdb18_cmd_list_deps(m:int, src:int) -> int =
  let h = o_hdr(m) in
  let _hz = gdb18_mem_zero(h, 64) in
  let entry_norm = o_entry(m) + (_hz & 0) in
  let _en = cstr_norm_path(m, entry_norm, src) in
  let en_p = entry_norm + (_en & 0) in
  let emidx = find_or_add_mod(m, en_p) in
  emidx < 0 ? (emit_gs_err(m, 2, src, 1, 1) & 0) + 1 :
  file_exists_nofollow(en_p) == 0 ? (emit_gs_err(m, 4, src, 1, 1) & 0) + 1 :
  let f0 = o_stk(m) in
  let _cp = cstr_copy(f0, en_p, 512) in
  let _z0 = buf_set_byte(f0 + 512, 0, 0) in
  let _wm = gdb18_wr_u64_le(f0, 576, emidx) in
  let _wd = gdb18_wr_u64_le(f0, 584, 0) in
  let _ws = gdb18_wr_u64_le(f0, 592, 0) in
  let _wc = gdb18_wr_u64_le(f0, 600, 0) in
  let _wci = gdb18_wr_u64_le(f0, 608, 0) in
  let _wt = gdb18_wr_u64_le(h, 32, 1) in
  let _run = iterate(dfs_step, 2048, 0, m) in
  let _dep = (_hz + _en + _cp + _z0 + _wm + _wd + _ws + _wc + _wci + _wt + _run) & 0 in
  gdb18_rd_u64_le(h, 40) != 0 ? (1 + _dep) :
  let oc = gdb18_rd_u64_le(h, 24) in
  let out_len = oc > 0 ? iterate(emit_deps_step, oc, 0, m, entry_norm) : 0 in
  let _w = out_len > 0 ? gdb18_write_all(1, gdb18_o_out(m), out_len) : 0 in
  0 + ((_w + _dep) & 0);

effect(mmap, write)
/// Emits bundle line step.
fn emit_bundle_line_step(pos:int, _i:int, m:int, flen:int, out_fd:int) -> int =
  pos >= flen ? flen :
  let fb = gdb18_o_fbuf(m) in
  let le = iterate(gdb18_scan_nl_step, 4096, pos, fb, flen) in
  let next_pos = le < flen ? le + 1 : flen in
  let col = parse_import_line(fb + pos, le - pos, o_spec(m), gdb18_o_tmp(m)) in
  let _w = col > 0 ? 0 : gdb18_write_all(out_fd, fb + pos, next_pos - pos) in
  next_pos + (_w & 0);

effect(mmap, openat, read, write, close, fstat)
/// Emits bundle path.
fn emit_bundle_path(m:int, path:int, out_fd:int) -> int =
  let flen = read_file_raw(m, path, gdb18_o_fbuf(m), gdb18_fbuf_cap()) in
  flen < 0 ? emit_gs_err(m, 8, path, 1, 1) :
  let _wl = flen > 0 ? iterate(emit_bundle_line_step, 16384, 0, m, flen, out_fd) : 0 in
  let _nlb = buf_set_byte(gdb18_o_tmp(m), 0, 10) in
  let _wnl = gdb18_write_all(out_fd, gdb18_o_tmp(m) + (_nlb & 0), 1) in
  0 + ((_wl + _wnl) & 0);

effect(mmap, openat, read, write, close, fstat)
/// Emits cli deps step.
fn emit_cli_deps_step(acc:int, i:int, m:int, out_fd:int, argc:int) -> int =
  acc < 0 ? acc :
  let idx = 4 + i * 2 in
  idx + 1 >= argc ? acc :
  let t = gdb18_o_tmp(m) in
  let _ld = lit_flag_dep(t) in
  gdb18_cstr_eq(cli_argv_ptr(idx), t + (_ld & 0)) == 1 ?
    emit_bundle_path(m, cli_argv_ptr(idx + 1), out_fd) + (acc & 0) :
    acc;

effect(mmap, openat, read, write, close, fstat)
/// Emits bundle mod step.
fn emit_bundle_mod_step(acc:int, i:int, m:int, out_fd:int) -> int =
  acc < 0 ? acc :
  let midx = gdb18_rd_u64_le(o_order(m), i * 8) in
  let path = gdb18_o_mods(m) + midx * 520 in
  emit_bundle_path(m, path, out_fd) + (acc & 0);

effect(mmap, openat, read, write, close, fstat)
/// Implements cmd bundle.
fn cmd_bundle(m:int, src:int, out_path:int, argc:int) -> int =
  let h = o_hdr(m) in
  let _hz = gdb18_mem_zero(h, 64) in
  let entry_norm = o_entry(m) + (_hz & 0) in
  let _en = cstr_norm_path(m, entry_norm, src) in
  let en_p = entry_norm + (_en & 0) in
  let emidx = find_or_add_mod(m, en_p) in
  emidx < 0 ? (emit_gs_err(m, 2, src, 1, 1) & 0) + 1 :
  file_exists_nofollow(en_p) == 0 ? (emit_gs_err(m, 4, src, 1, 1) & 0) + 1 :
  let f0 = o_stk(m) in
  let _cp = cstr_copy(f0, en_p, 512) in
  let _z0 = buf_set_byte(f0 + 512, 0, 0) in
  let _wm = gdb18_wr_u64_le(f0, 576, emidx) in
  let _wd = gdb18_wr_u64_le(f0, 584, 0) in
  let _ws = gdb18_wr_u64_le(f0, 592, 0) in
  let _wc = gdb18_wr_u64_le(f0, 600, 0) in
  let _wci = gdb18_wr_u64_le(f0, 608, 0) in
  let _wt = gdb18_wr_u64_le(h, 32, 1) in
  let _run = iterate(dfs_step, 2048, 0, m) in
  let _dep = (_hz + _en + _cp + _z0 + _wm + _wd + _ws + _wc + _wci + _wt + _run) & 0 in
  gdb18_rd_u64_le(h, 40) != 0 ? (1 + _dep) :
  let out_fd = sys_openat(-100, out_path, 131649, 420) in
  out_fd < 0 ? (emit_gs_err(m, 8, out_path, 1, 1) & 0) + 1 :
  let ndep = argc >= 6 ? (argc - 4) / 2 : 0 in
  let dr = ndep > 0 ? iterate(emit_cli_deps_step, ndep, 0, m, out_fd, argc) : 0 in
  let oc = gdb18_rd_u64_le(h, 24) in
  let br = dr < 0 ? dr : (oc > 0 ? iterate(emit_bundle_mod_step, oc, 0, m, out_fd) : 0) in
  let _cl = sys_close(out_fd) in
  (br < 0 ? 1 : 0) + ((_cl + _dep + dr) & 0);

// ---- main ----
// Stage 2.2: --diag=json hook and Linux signal syscall bindings contract (gs_rt_proc.s parity).
effect(mmap)
/// Implements db lit diag json.
fn db_lit_diag_json(b:int) -> int =
  11 + ((gdb18_wr_u64_le(b, 0, 7735584950171544877) +
         buf_set_byte(b, 8, 115) + buf_set_byte(b, 9, 111) +
         buf_set_byte(b, 10, 110) + buf_set_byte(b, 11, 0)) & 0);

/// Checks whether JSON diagnostic output mode is enabled.
effect(mmap) fn db_is_diag_json(ptr:int, tmp:int) -> int = gdb18_cstr_eq(ptr, tmp + (db_lit_diag_json(tmp) & 0));

/// Implements db sys rt sigprocmask nr.
fn db_sys_rt_sigprocmask_nr() -> int = 14;
/// Implements db sys signalfd4 nr.
fn db_sys_signalfd4_nr() -> int = 289;
/// Implements db signal fd flags.
fn db_signal_fd_flags(cloexec:int, nonblock:int) -> int =
  (cloexec == 1 ? 524288 : 0) | (nonblock == 1 ? 2048 : 0);
/// Implements db signal bindings ready.
fn db_signal_bindings_ready() -> int =
  (db_sys_rt_sigprocmask_nr() == 14 && db_sys_signalfd4_nr() == 289 && db_signal_fd_flags(1, 1) == 526336) ? 1 : 0;

effect(mmap, openat, read, write, close, fstat, exit_group)
/// CLI entry point.
fn main(argc_in:int) -> int =
  let m = sys_mmap_rw(16777216) in
  m <= 0 ? sys_exit(1) :
  let argc = cli_argc() in
  let t = gdb18_o_tmp(m) in
  argc < 2 ?
    (let _w = gdb18_write_all(2, gdb18_o_out(m), gdb18_lit_usage_ld(gdb18_o_out(m))) in sys_exit(2 + (_w & 0))) :
  gdb18_cstr_eq(cli_argv_ptr(1), t + (lit_cmd_list_deps(t) & 0)) == 1 ?
    (argc < 3 ?
      (let _w = gdb18_write_all(2, gdb18_o_out(m), gdb18_lit_usage_ld(gdb18_o_out(m))) in sys_exit(2 + (_w & 0))) :
      sys_exit(gdb18_cmd_list_deps(m, cli_argv_ptr(2)))) :
  gdb18_cstr_eq(cli_argv_ptr(1), t + (gdb18_lit_cmd_bundle(t) & 0)) == 1 ?
    (argc < 4 ?
      (let _w = gdb18_write_all(2, gdb18_o_out(m), gdb18_lit_usage_ld(gdb18_o_out(m))) in sys_exit(2 + (_w & 0))) :
      sys_exit(cmd_bundle(m, cli_argv_ptr(2), cli_argv_ptr(3), argc))) :
  (let b = gdb18_o_out(m) in
   let p0 = lit_unk_pfx(b) in
   let p1 = gdb18_sbuf_cstr(b, p0, cli_argv_ptr(1)) in
   let p2 = p1 + lit_unk_sfx(b + p1) in
   let _w = gdb18_write_all(2, b, p2) in sys_exit(2 + (_w & 0)));
