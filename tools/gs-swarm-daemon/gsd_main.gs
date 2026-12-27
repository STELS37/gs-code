import "gsd_cli_common.gs"
// Resident zero-libc gsd unified Unix-socket daemon entrypoint (GS Core v2 Stage 1.3).
// CLI: --socket <path> --wal <path> [--max-clients <1..4096>]
// Fails closed with exit code 11 when required flags are missing or invalid.
// Keeps tools/gs-swarm-daemon/gsd_loop_server.gs 0-arg self-test intact for mandatory catalogs.
// Features:
//   - SIGPIPE=SIG_IGN via sys_rt_sigaction(13) so abrupt client disconnects never kill gsd
//   - Startup WAL replay into 262,144-slot bitmap for idempotent TX:<seq>: deduplication (DUP:<seq>)
//   - Stale Unix socket unlink on startup and clean unlink + fsync on QUIT drain (exit 0)
//   - Persistent epoll accept loop with O_NOFOLLOW|O_CLOEXEC WAL append + fsync per committed TX

/// Writes a single masked byte into buffer b at offset off.
effect(mmap) fn gp_put_u8(b:int, off:int, v:int) -> int = buf_set_byte(b, off, v & 255);

/// Reads a single unsigned byte from buffer b at offset off.
effect(mmap) fn gp_get_u8(b:int, off:int) -> int = buf_byte(b, off) & 255;

/// Writes a 16-bit little-endian integer into buffer b at offset off.
effect(mmap) fn gp_put_u16_le(b:int, off:int, v:int) -> int = (buf_set_byte(b, off, v & 255) + buf_set_byte(b, off + 1, (v >> 8) & 255)) & 0;

/// Writes a 32-bit little-endian integer into buffer b at offset off.
effect(mmap) fn gp_put_u32_le(b:int, off:int, v:int) -> int =
  (buf_set_byte(b, off, v & 255) + buf_set_byte(b, off + 1, (v >> 8) & 255) +
   buf_set_byte(b, off + 2, (v >> 16) & 255) + buf_set_byte(b, off + 3, (v >> 24) & 255)) & 0;

/// Writes a 64-bit little-endian integer into buffer b at offset off.
effect(mmap) fn gp_put_u64_le(b:int, off:int, v:int) -> int = (gp_put_u32_le(b, off, v) + gp_put_u32_le(b, off + 4, v >> 32)) & 0;

/// Reads a 64-bit little-endian integer from buffer b at offset off.
effect(mmap) fn gp_get_u64_le(b:int, off:int) -> int =
  buf_u64(b, off);

/// Populates an epoll_event struct entry with event mask and descriptor.
effect(mmap) fn gp_put_epoll_ev(ev:int, events:int, fd:int) -> int = (gp_put_u32_le(ev, 0, events) + gp_put_u64_le(ev, 4, fd)) & 0;

/// Extracts the file descriptor from an epoll_event entry in the event array.
effect(mmap) fn gp_get_epoll_fd(ev:int) -> int = buf_u64(ev, 4) & 4294967295;

/// Writes the literal /proc/self/cmdline path into the destination buffer.
effect(mmap) fn gp_write_cmdline_path(b:int) -> int =
  (buf_set_byte(b, 0, 47)+buf_set_byte(b, 1, 112)+buf_set_byte(b, 2, 114)+buf_set_byte(b, 3, 111)+buf_set_byte(b, 4, 99)+
   buf_set_byte(b, 5, 47)+buf_set_byte(b, 6, 115)+buf_set_byte(b, 7, 101)+buf_set_byte(b, 8, 108)+buf_set_byte(b, 9, 102)+
   buf_set_byte(b, 10, 47)+buf_set_byte(b, 11, 99)+buf_set_byte(b, 12, 109)+buf_set_byte(b, 13, 100)+buf_set_byte(b, 14, 108)+
   buf_set_byte(b, 15, 105)+buf_set_byte(b, 16, 110)+buf_set_byte(b, 17, 101)+buf_set_byte(b, 18, 0)) & 0;

/// Installs a SIG_IGN handler for SIGPIPE so disconnected clients do not kill gsd.
effect(mmap, proc) fn gp_ignore_sigpipe(act:int) -> int =
  let a = (gp_put_u64_le(act, 0, 1) + gp_put_u64_le(act, 8, 0) +
           gp_put_u64_le(act, 16, 0) + gp_put_u64_le(act, 24, 0)) & 0 in
  sys_rt_sigaction(13, act + a, 0, 8);

/// Returns the seen bitmap bit for transaction sequence id.
effect(mmap) fn gp_seen_get(bmap:int, seq:int) -> int = (seq < 0 || seq >= 262144) ? 0 : ((buf_byte(bmap, seq >> 3) >> (seq & 7)) & 1);

/// Sets the seen bitmap bit for transaction sequence id.
effect(mmap) fn gp_seen_set(bmap:int, seq:int) -> int =
  (seq < 0 || seq >= 262144) ? 0 : (
    let off = seq >> 3 in
    gp_put_u8(bmap, off, buf_byte(bmap, off) | (1 << (seq & 7)))
  );

/// Copies one byte step from source offset into the destination buffer.
effect(mmap) fn gp_copy_step(acc:int, idx:int, ctx:int) -> int = acc + (gp_put_u8(gp_get_u64_le(ctx, 8), idx, buf_byte(gp_get_u64_le(ctx, 0), gp_get_u64_le(ctx, 16) + idx)) & 0);

/// Copies a NUL-terminated string into the destination buffer and returns length.
effect(mmap) fn gp_copy_z(dst:int, src:int, off:int, len:int, tctx:int) -> int =
  let c = (gp_put_u64_le(tctx, 0, src) + gp_put_u64_le(tctx, 8, dst) + gp_put_u64_le(tctx, 16, off)) & 0 in
  let r = iterate(gp_copy_step, len, 0, tctx + c) in
  len + ((r + buf_set_byte(dst, len, 0)) & 0);

/// Checks whether a CLI token matches the --socket flag.
effect(mmap) fn gp_eq_socket(b:int, off:int, len:int) -> int =
  (len == 8 && buf_byte(b,off)==45 && buf_byte(b,off+1)==45 && buf_byte(b,off+2)==115 &&
   buf_byte(b,off+3)==111 && buf_byte(b,off+4)==99 && buf_byte(b,off+5)==107 &&
   buf_byte(b,off+6)==101 && buf_byte(b,off+7)==116) ? 1 : 0;

/// Checks whether a CLI token matches the --wal flag.
effect(mmap) fn gp_eq_wal(b:int, off:int, len:int) -> int =
  (len == 5 && buf_byte(b,off)==45 && buf_byte(b,off+1)==45 &&
   buf_byte(b,off+2)==119 && buf_byte(b,off+3)==97 && buf_byte(b,off+4)==108) ? 1 : 0;

/// Checks whether a CLI token matches the --max-clients flag.
effect(mmap) fn gp_eq_maxc(b:int, off:int, len:int) -> int =
  (len == 13 && buf_byte(b,off)==45 && buf_byte(b,off+1)==45 && buf_byte(b,off+2)==109 &&
   buf_byte(b,off+3)==97 && buf_byte(b,off+4)==120 && buf_byte(b,off+5)==45 &&
   buf_byte(b,off+6)==99 && buf_byte(b,off+7)==108 && buf_byte(b,off+8)==105 &&
   buf_byte(b,off+9)==101 && buf_byte(b,off+10)==110 && buf_byte(b,off+11)==116 && buf_byte(b,off+12)==115) ? 1 : 0;

/// Accumulates one decimal digit during unsigned integer parsing.
effect(mmap) fn gp_uint_step(acc:int, idx:int, ctx:int) -> int =
  acc < 0 ? acc : (
    let ch = buf_byte(gp_get_u64_le(ctx, 0), gp_get_u64_le(ctx, 8) + idx) in
    (ch < 48 || ch > 57) ? (0 - 1) : (acc * 10 + (ch - 48))
  );

/// Parses a decimal unsigned integer from the given buffer slice.
effect(mmap) fn gp_parse_uint(b:int, off:int, len:int, tctx:int) -> int =
  len <= 0 ? (0 - 1) : (
    let c = (gp_put_u64_le(tctx, 0, b) + gp_put_u64_le(tctx, 8, off)) & 0 in
    iterate(gp_uint_step, len, 0, tctx + c)
  );

/// Finds the index of the next NUL byte in the command-line buffer.
effect(mmap) fn gp_find_nul_step(found:int, idx:int, ctx:int) -> int =
  found >= 0 ? found : (
    let pos = gp_get_u64_le(ctx, 8) + idx in
    let clen = gp_get_u64_le(ctx, 16) in
    pos >= clen ? clen : (buf_byte(gp_get_u64_le(ctx, 0), pos) == 0 ? pos : (0 - 1))
  );

/// Parses one CLI flag token from /proc/self/cmdline into daemon configuration.
effect(mmap) fn gp_parse_tok_step(done:int, iter:int, ctx:int) -> int =
  let pos = gp_get_u64_le(ctx, 64) in
  let clen = gp_get_u64_le(ctx, 8) in
  pos >= clen ? 1 : (
    let b = gp_get_u64_le(ctx, 0) in
    let sctx = ctx + 128 in
    let sc = (gp_put_u64_le(sctx, 0, b) + gp_put_u64_le(sctx, 8, pos) + gp_put_u64_le(sctx, 16, clen)) & 0 in
    let endp_raw = iterate(gp_find_nul_step, 512, 0 - 1, sctx + sc) in
    let endp = endp_raw < 0 ? clen : endp_raw in
    let tlen = endp - pos in
    let npos = gp_put_u64_le(ctx, 64, endp + 1) in
    let expect = gp_get_u64_le(ctx, 56) in
    let r =
      expect == 1 ? ((tlen > 0 && tlen <= 100) ? ((gp_put_u64_le(ctx, 32, gp_copy_z(gp_get_u64_le(ctx, 16), b, pos, tlen, ctx+256)) + gp_put_u64_le(ctx, 56, 0)) & 0) : (gp_put_u64_le(ctx, 56, 99) & 0)) :
      expect == 2 ? ((tlen > 0 && tlen <= 250) ? ((gp_put_u64_le(ctx, 40, gp_copy_z(gp_get_u64_le(ctx, 24), b, pos, tlen, ctx+256)) + gp_put_u64_le(ctx, 56, 0)) & 0) : (gp_put_u64_le(ctx, 56, 99) & 0)) :
      expect == 3 ? (let mc = gp_parse_uint(b, pos, tlen, ctx+256) in (mc > 0 && mc <= 4096) ? ((gp_put_u64_le(ctx, 48, mc) + gp_put_u64_le(ctx, 56, 0)) & 0) : (gp_put_u64_le(ctx, 56, 99) & 0)) :
      (gp_eq_socket(b, pos, tlen) == 1 ? (gp_put_u64_le(ctx, 56, 1) & 0) :
       gp_eq_wal(b, pos, tlen) == 1 ? (gp_put_u64_le(ctx, 56, 2) & 0) :
       gp_eq_maxc(b, pos, tlen) == 1 ? (gp_put_u64_le(ctx, 56, 3) & 0) : 0) in
    (done + npos + r) & 0
  );

/// Emits digits of a sequence number in reverse order into the scratch buffer.
effect(mmap) fn gp_digit_rev_step(rem:int, idx:int, ctx:int) -> int =
  rem == 0 ? 0 : (
    let tmp = gp_get_u64_le(ctx, 0) in
    let k = gp_get_u64_le(ctx, 8) in
    (rem / 10) + ((gp_put_u8(tmp, k, 48 + (rem % 10)) + gp_put_u64_le(ctx, 8, k + 1)) & 0)
  );

/// Copies reversed decimal digits forward into the formatted reply buffer.
effect(mmap) fn gp_digit_cpy_step(acc:int, idx:int, ctx:int) -> int =
  let tmp = gp_get_u64_le(ctx, 0) in
  let out = gp_get_u64_le(ctx, 16) in
  let k = gp_get_u64_le(ctx, 8) in
  let off = gp_get_u64_le(ctx, 24) in
  acc + (gp_put_u8(out, off + idx, buf_byte(tmp, k - 1 - idx)) & 0);

/// Formats a protocol reply line (such as OK or DUP) with transaction sequence.
effect(mmap) fn gp_fmt_reply(out:int, is_dup:int, seq:int, tmp:int, dctx:int) -> int =
  let hdr = is_dup == 1 ? (
    buf_set_byte(out, 0, 68) + buf_set_byte(out, 1, 85) + buf_set_byte(out, 2, 80) + buf_set_byte(out, 3, 58)
  ) : (
    buf_set_byte(out, 0, 79) + buf_set_byte(out, 1, 75) + buf_set_byte(out, 2, 58)
  ) in
  let hlen = is_dup == 1 ? 4 : 3 in
  let c = (gp_put_u64_le(dctx, 0, tmp) + gp_put_u64_le(dctx, 8, 0) +
           gp_put_u64_le(dctx, 16, out) + gp_put_u64_le(dctx, 24, hlen)) & 0 in
  let k = seq == 0 ? (1 + ((buf_set_byte(tmp, 0, 48) + gp_put_u64_le(dctx, 8, 1)) & 0)) : (
    let rv = iterate(gp_digit_rev_step, 16, seq, dctx + c) in
    gp_get_u64_le(dctx, 8) + (rv & 0)
  ) in
  let cp = iterate(gp_digit_cpy_step, k, 0, dctx) in
  hlen + k + 1 + ((hdr + cp + buf_set_byte(out, hlen + k, 10)) & 0);

/// Accumulates one digit while parsing a TX:<seq>: frame header.
effect(mmap) fn gp_tx_seq_step(acc:int, idx:int, ctx:int) -> int =
  acc < -1 ? acc : (
    let b = gp_get_u64_le(ctx, 0) in
    let base = gp_get_u64_le(ctx, 16) in
    let n = gp_get_u64_le(ctx, 8) in
    let p = base + 3 + idx in
    p >= n ? (0 - 2) : (
      let ch = buf_byte(b, p) in
      ch == 58 ? (acc < 0 ? (0 - 2) : (0 - 1000000 - acc)) :
      (ch < 48 || ch > 57) ? (0 - 2) :
      ((acc < 0 ? 0 : acc) * 10 + (ch - 48))
    )
  );

/// Parses a TX:<seq>: transaction sequence starting at the given buffer offset.
effect(mmap) fn gp_parse_tx_seq_at(b:int, base:int, n:int, tctx:int) -> int =
  (base + 5 > n || buf_byte(b, base) != 84 || buf_byte(b, base+1) != 88 || buf_byte(b, base+2) != 58) ? (0 - 1) : (
    let c = (gp_put_u64_le(tctx, 0, b) + gp_put_u64_le(tctx, 8, n) + gp_put_u64_le(tctx, 16, base)) & 0 in
    let r = iterate(gp_tx_seq_step, 16, 0 - 1, tctx + c) in
    r <= -1000000 ? (0 - r - 1000000) : (0 - 1)
  );


/// Formats an error reply line for a malformed client frame.
effect(mmap) fn gp_fmt_bad_frame(out:int) -> int =
  (buf_set_byte(out, 0, 69)+buf_set_byte(out, 1, 82)+buf_set_byte(out, 2, 82)+buf_set_byte(out, 3, 58)+
   buf_set_byte(out, 4, 66)+buf_set_byte(out, 5, 65)+buf_set_byte(out, 6, 68)+buf_set_byte(out, 7, 95)+
   buf_set_byte(out, 8, 70)+buf_set_byte(out, 9, 82)+buf_set_byte(out, 10, 65)+buf_set_byte(out, 11, 77)+
   buf_set_byte(out, 12, 69)+buf_set_byte(out, 13, 10)) & 0;

/// Checks whether the client request frame is the QUIT shutdown command.
effect(mmap) fn gp_is_quit(b:int, n:int) -> int = (n >= 4 && buf_byte(b,0)==81 && buf_byte(b,1)==85 && buf_byte(b,2)==73 && buf_byte(b,3)==84) ? 1 : 0;

/// Checks whether the client request frame is the COMPACT WAL command.
effect(mmap) fn gp_is_compact(b:int, n:int) -> int =
  (n >= 7 && buf_byte(b,0)==67 && buf_byte(b,1)==79 && buf_byte(b,2)==77 &&
   buf_byte(b,3)==80 && buf_byte(b,4)==65 && buf_byte(b,5)==67 && buf_byte(b,6)==84) ? 1 : 0;

/// Copies one byte while constructing the temporary WAL compaction path.
effect(mmap) fn gp_tmp_cpy_step(acc:int, idx:int, ctx:int) -> int = acc + (gp_put_u8(gp_get_u64_le(ctx, 0), idx, buf_byte(gp_get_u64_le(ctx, 8), idx)) & 0);

/// Builds the temporary file path used for atomic WAL compaction.
effect(mmap) fn gp_make_tmp_path(dst:int, src:int, slen:int, tctx:int) -> int =
  let c = (gp_put_u64_le(tctx, 0, dst) + gp_put_u64_le(tctx, 8, src)) & 0 in
  let cp = iterate(gp_tmp_cpy_step, slen, 0, tctx + c) in
  let sfx = buf_set_byte(dst, slen, 46) + buf_set_byte(dst, slen+1, 116) +
            buf_set_byte(dst, slen+2, 109) + buf_set_byte(dst, slen+3, 112) +
            buf_set_byte(dst, slen+4, 0) in
  (cp + sfx) & 0;

/// Formats one seen transaction sequence entry as a compacted WAL line.
effect(mmap) fn gp_fmt_compact_line(out:int, off:int, seq:int, tmp:int, dctx:int) -> int =
  let h = buf_set_byte(out, off, 84) + buf_set_byte(out, off+1, 88) + buf_set_byte(out, off+2, 58) in
  let c = (gp_put_u64_le(dctx, 0, tmp) + gp_put_u64_le(dctx, 8, 0) +
           gp_put_u64_le(dctx, 16, out) + gp_put_u64_le(dctx, 24, off + 3)) & 0 in
  let k = seq == 0 ? (1 + ((buf_set_byte(tmp, 0, 48) + gp_put_u64_le(dctx, 8, 1)) & 0)) : (
    let rv = iterate(gp_digit_rev_step, 16, seq, dctx + c) in
    gp_get_u64_le(dctx, 8) + (rv & 0)
  ) in
  let cp = iterate(gp_digit_cpy_step, k, 0, dctx) in
  let t = buf_set_byte(out, off + 3 + k, 58) + buf_set_byte(out, off + 4 + k, 67) + buf_set_byte(out, off + 5 + k, 10) in
  6 + k + ((h + cp + t) & 0);

/// Formats the COMPACT command reply with compacted entry count.
effect(mmap) fn gp_fmt_compact_reply(out:int, cnt:int, tmp:int, dctx:int) -> int =
  let h = buf_set_byte(out, 0, 79)+buf_set_byte(out, 1, 75)+buf_set_byte(out, 2, 58)+
          buf_set_byte(out, 3, 67)+buf_set_byte(out, 4, 79)+buf_set_byte(out, 5, 77)+
          buf_set_byte(out, 6, 80)+buf_set_byte(out, 7, 65)+buf_set_byte(out, 8, 67)+
          buf_set_byte(out, 9, 84)+buf_set_byte(out, 10, 58) in
  let c = (gp_put_u64_le(dctx, 0, tmp) + gp_put_u64_le(dctx, 8, 0) +
           gp_put_u64_le(dctx, 16, out) + gp_put_u64_le(dctx, 24, 11)) & 0 in
  let k = cnt == 0 ? (1 + ((buf_set_byte(tmp, 0, 48) + gp_put_u64_le(dctx, 8, 1)) & 0)) : (
    let rv = iterate(gp_digit_rev_step, 16, cnt, dctx + c) in
    gp_get_u64_le(dctx, 8) + (rv & 0)
  ) in
  let cp = iterate(gp_digit_cpy_step, k, 0, dctx) in
  12 + k + ((h + cp + buf_set_byte(out, 11 + k, 10)) & 0);

/// Emits a compacted WAL record if the indexed seen bitmap bit is set.
effect(mmap, write) fn gp_compact_bit_step(acc:int, bit:int, cctx:int) -> int =
  let bval = gp_get_u64_le(cctx, 40) in
  ((bval >> bit) & 1) == 0 ? acc : (
    let tfd = gp_get_u64_le(cctx, 0) in
    let out = gp_get_u64_le(cctx, 8) in
    let tmp = gp_get_u64_le(cctx, 16) in
    let dctx = gp_get_u64_le(cctx, 24) in
    let off = gp_get_u64_le(cctx, 32) in
    let byte_idx = gp_get_u64_le(cctx, 48) in
    let seq = byte_idx * 8 + bit in
    let wlen = gp_fmt_compact_line(out, off, seq, tmp, dctx) in
    let noff = off + wlen in
    noff >= 59000 ? (
      let wr = sys_write(tfd, out, noff) in
      let we = wr == noff ? 0 : gp_put_u64_le(cctx, 64, 1) in
      let z = gp_put_u64_le(cctx, 32, 0) in
      (acc + 1) + ((wr + we + z) & 0)
    ) : (
      (acc + 1) + (gp_put_u64_le(cctx, 32, noff) & 0)
    )
  );

/// Scans all 8 bits in one seen bitmap byte during WAL compaction.
effect(mmap, write) fn gp_compact_byte_step(acc:int, byte_idx:int, cctx:int) -> int =
  let bmap = gp_get_u64_le(cctx, 56) in
  let bval = buf_byte(bmap, byte_idx) in
  bval == 0 ? acc : (
    let s = (gp_put_u64_le(cctx, 40, bval) + gp_put_u64_le(cctx, 48, byte_idx)) & 0 in
    let got = iterate(gp_compact_bit_step, 8, 0, cctx + s) in
    acc + got
  );

/// Writes a deduplicated WAL snapshot to a temp file, fsyncs, and renames atomically.
effect(mmap, fs_rw, read, write, close, rename) fn gp_compact_wal(sctx:int, out:int, cctx:int) -> int =
  let old_wfd = gp_get_u64_le(sctx, 16) in
  let wal_path = gp_get_u64_le(sctx, 96) in
  let wal_tmp = gp_get_u64_le(sctx, 104) in
  let bmap = gp_get_u64_le(sctx, 80) in
  let tmp = gp_get_u64_le(sctx, 48) in
  let dctx = gp_get_u64_le(sctx, 56) in
  let tfd = sys_openat(0 - 100, wal_tmp, 131649, 384) in
  tfd < 0 ? (0 - 1) : (
    let c = (gp_put_u64_le(cctx,0,tfd) + gp_put_u64_le(cctx,8,out) +
             gp_put_u64_le(cctx,16,tmp) + gp_put_u64_le(cctx,24,dctx) +
             gp_put_u64_le(cctx,32,0) + gp_put_u64_le(cctx,40,0) +
             gp_put_u64_le(cctx,48,0) + gp_put_u64_le(cctx,56,bmap) +
             gp_put_u64_le(cctx,64,0)) & 0 in
    let cnt = iterate(gp_compact_byte_step, 32768, 0, cctx + c) in
    let werr = gp_get_u64_le(cctx, 64) in
    let rem = gp_get_u64_le(cctx, 32) in
    let fw = (werr == 0 && rem > 0) ? sys_write(tfd, out, rem) : 0 in
    let bad_w = (werr != 0 || (rem > 0 && fw != rem)) ? 1 : 0 in
    bad_w != 0 ? (
      let cl = sys_close(tfd) in
      let ut = sys_unlinkat(0 - 100, wal_tmp, 0) in
      (0 - 1) + ((cl + ut) & 0)
    ) : (
      let fs = sys_fsync(tfd) in
      let cl = sys_close(tfd) in
      let rn = sys_rename(wal_tmp, wal_path) in
      let c_old = sys_close(old_wfd) in
      let nwfd = sys_openat(0 - 100, wal_path, 656449, 384) in
      let upd = gp_put_u64_le(sctx, 16, nwfd) + gp_put_u64_le(sctx, 112, gp_get_u64_le(sctx, 112) + 1) in
      cnt + ((fw + fs + cl + rn + c_old + upd) & 0)
    )
  );

/// Processes one byte of a WAL replay chunk to extract committed TX sequences.
effect(mmap) fn gp_replay_byte_step(acc:int, idx:int, rctx:int) -> int =
  let ch = buf_byte(gp_get_u64_le(rctx, 0), idx) in
  let _nl = ch == 10 ? (gp_put_u64_le(rctx, 64, gp_get_u64_le(rctx, 8) + idx + 1) & 0) : 0 in
  let st = gp_get_u64_le(rctx, 32) in
  st == 5 ? (
    ch == 10 ? (
      let seq = gp_get_u64_le(rctx, 40) in
      let bm = gp_get_u64_le(rctx, 16) in
      let was = gp_seen_get(bm, seq) in
      let mk = was == 1 ? 0 : gp_seen_set(bm, seq) in
      let ns = gp_put_u64_le(rctx, 32, 0) in
      (acc + (was == 1 ? 0 : 1)) + ((mk + ns) & 0)
    ) : acc
  ) :
  st == 4 ? (ch == 10 ? (acc + (gp_put_u64_le(rctx, 32, 0) & 0)) : acc) :
  st == 3 ? (
    (ch >= 48 && ch <= 57) ? (
      let ns = gp_put_u64_le(rctx, 40, gp_get_u64_le(rctx, 40) * 10 + (ch - 48)) in
      let sd = gp_put_u64_le(rctx, 48, 1) in
      acc + ((ns + sd) & 0)
    ) :
    ch == 58 ? (
      gp_get_u64_le(rctx, 48) == 1 ? (acc + (gp_put_u64_le(rctx, 32, 5) & 0)) :
      (acc + (gp_put_u64_le(rctx, 32, 4) & 0))
    ) :
    ch == 10 ? (acc + (gp_put_u64_le(rctx, 32, 0) & 0)) :
    (acc + (gp_put_u64_le(rctx, 32, 4) & 0))
  ) :
  st == 2 ? (
    ch == 58 ? (acc + ((gp_put_u64_le(rctx, 32, 3) + gp_put_u64_le(rctx, 40, 0) + gp_put_u64_le(rctx, 48, 0)) & 0)) :
    ch == 10 ? (acc + (gp_put_u64_le(rctx, 32, 0) & 0)) :
    (acc + (gp_put_u64_le(rctx, 32, 4) & 0))
  ) :
  st == 1 ? (
    ch == 88 ? (acc + (gp_put_u64_le(rctx, 32, 2) & 0)) :
    ch == 10 ? (acc + (gp_put_u64_le(rctx, 32, 0) & 0)) :
    (acc + (gp_put_u64_le(rctx, 32, 4) & 0))
  ) : (
    ch == 84 ? (acc + (gp_put_u64_le(rctx, 32, 1) & 0)) :
    ch == 10 ? acc :
    (acc + (gp_put_u64_le(rctx, 32, 4) & 0))
  );

/// Reads and replays one chunk of existing WAL bytes into the seen bitmap.
effect(mmap, fs_ro, read) fn gp_replay_chunk_step(acc:int, iter:int, rctx:int) -> int =
  gp_get_u64_le(rctx, 56) != 0 ? acc : (
    let n = sys_read(gp_get_u64_le(rctx, 24), gp_get_u64_le(rctx, 0), 60000) in
    n <= 0 ? (acc + (gp_put_u64_le(rctx, 56, 1) & 0)) : (
      let got = iterate(gp_replay_byte_step, n, 0, rctx) in
      let noff = gp_get_u64_le(rctx, 8) + n in
      let adv = (gp_put_u64_le(rctx, 8, noff) + gp_put_u64_le(rctx, 72, noff)) & 0 in
      acc + got + adv
    )
  );

/// Replays the existing WAL file at startup after fence/lease guard check.
effect(mmap, fs_ro, fs_rw, read, close, ftruncate) fn gp_replay_wal(wal_path:int, buf:int, bmap:int, rctx:int, tctx:int) -> int =
  let fl = gsd_c_fence_lease_ok(buf_u64(rctx, 144), buf_u64(rctx, 128), buf_u64(rctx, 152), buf_u64(rctx, 136)) in
  fl != 0 ? (0 - fl) :
  let fd = sys_openat(0 - 100, wal_path, 131074, 0) in
  fd < 0 ? 0 : (
    let c = (gp_put_u64_le(rctx,0,buf) + gp_put_u64_le(rctx,8,0) +
             gp_put_u64_le(rctx,16,bmap) + gp_put_u64_le(rctx,24,fd) +
             gp_put_u64_le(rctx,32,0) + gp_put_u64_le(rctx,40,0) +
             gp_put_u64_le(rctx,48,0) + gp_put_u64_le(rctx,56,0) +
             gp_put_u64_le(rctx,64,0) + gp_put_u64_le(rctx,72,0)) & 0 in
    let total_seen = iterate(gp_replay_chunk_step, 1024, 0, rctx + c) in
    let last_nl = gp_get_u64_le(rctx, 64) in
    let total_b = gp_get_u64_le(rctx, 72) in
    let tr = total_b > last_nl ? (sys_ftruncate(fd, last_nl) + sys_fsync(fd)) : 0 in
    let cc = sys_close(fd) in
    total_seen + ((tr + cc) & 0)
  );

/// Executes one iteration of the resident epoll accept, request dispatch, and WAL append loop.
effect(mmap, net_tcp, fs_rw, read, write, close, rename) fn gp_loop_step(stopped:int, iter:int, sctx:int) -> int =
  gp_get_u64_le(sctx, 72) != 0 ? 1 : (
    let ep = gp_get_u64_le(sctx, 0) in
    let lfd = gp_get_u64_le(sctx, 8) in
    let wfd = gp_get_u64_le(sctx, 16) in
    let ev_out = gp_get_u64_le(sctx, 24) in
    let req_buf = gp_get_u64_le(sctx, 32) in
    let rep_buf = gp_get_u64_le(sctx, 40) in
    let num_tmp = gp_get_u64_le(sctx, 48) in
    let aux_ctx = gp_get_u64_le(sctx, 56) in
    let bmap = gp_get_u64_le(sctx, 80) in
    let nev = sys_epoll_wait(ep, ev_out, 16, 500) in
    nev <= 0 ? 0 : (
      gp_get_epoll_fd(ev_out) != lfd ? 0 : (
        let cfd = sys_accept(lfd, 0, 0) in
        cfd < 0 ? 0 : (
          let _tv0 = gp_put_u64_le(req_buf, 0, 5) + gp_put_u64_le(req_buf, 8, 0) in
          let _so = sys_setsockopt(cfd, 1, 20, req_buf + (_tv0 & 0), 16) + sys_setsockopt(cfd, 1, 21, req_buf + (_tv0 & 0), 16) in
          let rn = sys_read(cfd + (_so & 0), req_buf, 4000) in
          rn <= 0 ? (sys_close(cfd) & 0) : (
            gp_is_quit(req_buf, rn) == 1 ? (
              let qw = gp_write_all(aux_ctx, cfd, rep_buf + ((buf_set_byte(rep_buf, 0, 66)+buf_set_byte(rep_buf, 1, 89)+buf_set_byte(rep_buf, 2, 69)+buf_set_byte(rep_buf, 3, 10)) & 0), 4) in
              let qc = sys_close(cfd) in
              let sf = gp_put_u64_le(sctx, 72, 1) in
              1 + ((qw + qc + sf) & 0)
            ) :
            gp_is_compact(req_buf, rn) == 1 ? (
              let ccnt = gp_compact_wal(sctx, gp_get_u64_le(sctx, 128), gp_get_u64_le(sctx, 136)) in
              let rlen = gp_fmt_compact_reply(rep_buf, ccnt, num_tmp, aux_ctx) in
              let cw = gp_write_all(aux_ctx, cfd, rep_buf, rlen) in
              let cc = sys_close(cfd) in
              (cw + cc) & 0
            ) : (
              let pseq = gp_parse_tx_seq_at(req_buf, 0, rn, aux_ctx) in
              let bad_frame = (rn >= 4000 || buf_byte(req_buf, rn - 1) != 10 || pseq < 0) ? 1 : 0 in
              bad_frame == 1 ? (
                let bf = gp_fmt_bad_frame(rep_buf) in
                let wr = gp_write_all(aux_ctx, cfd, rep_buf + bf, 14) in
                let cc = sys_close(cfd) in
                (wr + cc) & 0
              ) : (
                let is_dup = gp_seen_get(bmap, pseq) == 1 ? 1 : 0 in
                let wr_wal = is_dup == 1 ? 0 : (
                  let ww = sys_write(wfd, req_buf, rn) in
                  ww != rn ? (0 - 1) : (
                    let mk = gp_seen_set(bmap, pseq) in
                    let ucnt = gp_get_u64_le(sctx, 88) + 1 in
                    let us = gp_put_u64_le(sctx, 88, ucnt) in
                    let fs = sys_fsync(wfd) in
                    let ac = (ucnt >= gp_get_u64_le(sctx, 120) && gp_get_u64_le(sctx, 112) == 0) ?
                             gp_compact_wal(sctx, gp_get_u64_le(sctx, 128), gp_get_u64_le(sctx, 136)) : 0 in
                    (mk + us + ww + fs + ac) & 0
                  )
                ) in
                wr_wal < 0 ? (
                  let cc = sys_close(cfd) in
                  let sf = gp_put_u64_le(sctx, 72, 1) in
                  1 + ((cc + sf) & 0)
                ) : (
                  let seq = gp_get_u64_le(sctx, 64) + 1 in
                  let sqw = gp_put_u64_le(sctx, 64, seq) in
                  let rlen = gp_fmt_reply(rep_buf, is_dup, pseq, num_tmp, aux_ctx) in
                  let wr = gp_write_all(aux_ctx, cfd, rep_buf, rlen) in
                  let cc = sys_close(cfd) in
                  (wr_wal + sqw + wr + cc) & 0
                )
              )
            )
          )
        )
      )
    )
  );

/// Writes remaining response bytes in one retry step to the client socket.
effect(mmap, write) fn gp_write_all_step(acc:int, i:int, wctx:int) -> int =
  let err = gp_get_u64_le(wctx, 32) in
  let off = gp_get_u64_le(wctx, 24) in
  let total = gp_get_u64_le(wctx, 16) in
  (err != 0 || off >= total) ? acc : (
    let fd = gp_get_u64_le(wctx, 0) in
    let buf = gp_get_u64_le(wctx, 8) in
    let nw = sys_write(fd, buf + off, total - off) in
    nw > 0 ? (let u = gp_put_u64_le(wctx, 24, off + nw) in acc + nw + (u & 0) + (i & 0)) :
    (nw == (0 - 4) || nw == (0 - 11)) ? acc : (let u = gp_put_u64_le(wctx, 32, 1) in acc + (u & 0))
  );

/// Writes the full response buffer to a file descriptor, handling short writes.
effect(mmap, write) fn gp_write_all(wctx:int, fd:int, buf:int, total:int) -> int =
  total <= 0 ? 0 : (
    let _i = gp_put_u64_le(wctx, 0, fd) + gp_put_u64_le(wctx, 8, buf) + gp_put_u64_le(wctx, 16, total) + gp_put_u64_le(wctx, 24, 0) + gp_put_u64_le(wctx, 32, 0) in
    let _n = iterate(gp_write_all_step, 32, 0 + (_i & 0), wctx) in
    let err = gp_get_u64_le(wctx, 32) in
    let off = gp_get_u64_le(wctx, 24) in
    (err == 0 && off == total) ? (off + (_n & 0)) : (0 - 1)
  );

/// Copies one byte of the Unix socket path into the sockaddr_un structure.
effect(mmap) fn gp_sa_copy_step(acc:int, idx:int, ctx:int) -> int = acc + (gp_put_u8(gp_get_u64_le(ctx, 0), 2 + idx, buf_byte(gp_get_u64_le(ctx, 8), idx)) & 0);

/// Writes the literal /proc/self/environ path into the destination buffer.
effect(mmap) fn gp_write_environ_path(b:int) -> int =
  (buf_set_byte(b, 0, 47)+buf_set_byte(b, 1, 112)+buf_set_byte(b, 2, 114)+buf_set_byte(b, 3, 111)+buf_set_byte(b, 4, 99)+
   buf_set_byte(b, 5, 47)+buf_set_byte(b, 6, 115)+buf_set_byte(b, 7, 101)+buf_set_byte(b, 8, 108)+buf_set_byte(b, 9, 102)+
   buf_set_byte(b, 10, 47)+buf_set_byte(b, 11, 101)+buf_set_byte(b, 12, 110)+buf_set_byte(b, 13, 118)+buf_set_byte(b, 14, 105)+
   buf_set_byte(b, 15, 114)+buf_set_byte(b, 16, 111)+buf_set_byte(b, 17, 110)+buf_set_byte(b, 18, 0)) & 0;

/// Checks whether LISTEN_FDS=1 appears at offset i in /proc/self/environ.
effect(mmap) fn gp_match_listen_fds1(b:int, off:int, n:int) -> int =
  (off + 12 >= n) ? 0 :
  (buf_byte(b,off)==76 && buf_byte(b,off+1)==73 && buf_byte(b,off+2)==83 &&
   buf_byte(b,off+3)==84 && buf_byte(b,off+4)==69 && buf_byte(b,off+5)==78 &&
   buf_byte(b,off+6)==95 && buf_byte(b,off+7)==70 && buf_byte(b,off+8)==68 &&
   buf_byte(b,off+9)==83 && buf_byte(b,off+10)==61 && buf_byte(b,off+11)==49 &&
   buf_byte(b,off+12)==0) ? 1 : 0;

/// Scans one byte offset in /proc/self/environ for systemd socket activation.
effect(mmap) fn gp_scan_lfd_step(found:int, idx:int, ectx:int) -> int =
  found != 0 ? 1 : (
    let b = gp_get_u64_le(ectx, 0) in
    let n = gp_get_u64_le(ectx, 8) in
    let at_start = (idx == 0 || (idx > 0 && buf_byte(b, idx - 1) == 0)) ? 1 : 0 in
    at_start == 1 ? gp_match_listen_fds1(b, idx, n) : 0
  );

/// Reads /proc/self/environ to determine whether systemd passed LISTEN_FDS=1.
effect(mmap, fs_ro, read, close) fn gp_check_listen_fds(pbuf:int, ebuf:int, ectx:int) -> int =
  let wp = gp_write_environ_path(pbuf) in
  let fd = sys_openat(0 - 100, pbuf + wp, 655360, 0) in
  fd < 0 ? 0 : (
    let n = sys_read(fd, ebuf, 7900) in
    let cc = sys_close(fd) in
    n <= 0 ? (0 + (cc & 0)) : (
      let s = (gp_put_u64_le(ectx, 0, ebuf) + gp_put_u64_le(ectx, 8, n)) & 0 in
      iterate(gp_scan_lfd_step, n, 0, ectx + s) + (cc & 0)
    )
  );

/// Returns the systemd-activated fd or unlinks stale socket and binds a new AF_UNIX listener.
effect(mmap, net_tcp, fs_rw, close) fn gp_open_listen_fd(use_sd:int, sock_path:int, sock_len:int, sa:int, max_c:int, aux_ctx:int) -> int =
  use_sd == 1 ? 3 : (
    let _u1 = sys_unlinkat(0 - 100, sock_path, 0) in
    let lfd = sys_socket(1, 1, 0) in
    lfd < 0 ? (0 - 13) : (
      let f0 = gp_put_u16_le(sa, 0, 1) + gp_put_u64_le(aux_ctx, 0, sa) + gp_put_u64_le(aux_ctx, 8, sock_path) in
      let f3 = iterate(gp_sa_copy_step, sock_len, 0, aux_ctx + (f0 & 0)) in
      let f4 = buf_set_byte(sa, 2 + sock_len, 0) in
      let sa_len = 2 + sock_len + 1 + ((f3 + f4) & 0) in
      sys_bind(lfd, sa, sa_len) < 0 ? (0 - 14) : (
        sys_listen(lfd, max_c) < 0 ? (0 - 15) : (lfd + (_u1 & 0))
      )
    )
  );

/// Checks exact NUL-terminated "--fence-selftest" flag on argv[1] when argc==2.
effect(mmap) fn gp_is_fence_selftest(p:int) -> int =
  (cli_argc() == 2 && p != 0 &&buf_u64(p, 0) == 3271130030153280813 && buf_u64(p, 8) == 8391162081330357619 && buf_byte(p, 16) == 0) ? 1 : 0;

/// Runs read-only stale-epoch (-7), expired-lease (-3), and valid (0) fence/lease checks.
effect(mmap, fs_ro, fs_rw, read, write, close, ftruncate) fn gp_fence_selftest(buf:int, bmap:int, rctx:int, aux_ctx:int) -> int =
  let _s0 = (buf_set_u64(rctx, 128, 1) + buf_set_u64(rctx, 136, 1000) + buf_set_u64(rctx, 144, 0) + buf_set_u64(rctx, 152, 2000)) & 0 in
  let r_se = gp_replay_wal(buf, buf, bmap, rctx + _s0, aux_ctx) in
  let _s1 = (buf_set_u64(rctx, 144, 1) + buf_set_u64(rctx, 136, 2000)) & 0 in
  let r_ex = gp_replay_wal(buf, buf, bmap, rctx + _s1, aux_ctx) in
  let r_ok = gsd_c_fence_lease_ok(1, 1, 2000, 1000) in
  let ok = (r_se == -7 && r_ex == -3 && r_ok == 0) ? 1 : 0 in
  let _w = ok == 1 ? sys_write(1, "GSD_MAIN_FENCE_SELFTEST:PASS\n", 29) : sys_write(2, "GSD_MAIN_FENCE_SELFTEST:FAIL\n", 29) in
  ok == 1 ? (0 + (_w & 0)) : (1 + (_w & 0));

/// Checks exact NUL-terminated "--wal-selftest" flag on argv[1] when argc==2.
effect(mmap) fn gp_is_wal_selftest(p:int) -> int =
  (cli_argc() == 2 && p != 0 &&
   buf_byte(p, 0) == 45 && buf_byte(p, 1) == 45 && buf_byte(p, 2) == 119 && buf_byte(p, 3) == 97 &&
   buf_byte(p, 4) == 108 && buf_byte(p, 5) == 45 && buf_byte(p, 6) == 115 && buf_byte(p, 7) == 101 &&
   buf_byte(p, 8) == 108 && buf_byte(p, 9) == 102 && buf_byte(p, 10) == 116 && buf_byte(p, 11) == 101 &&
   buf_byte(p, 12) == 115 && buf_byte(p, 13) == 116 && buf_byte(p, 14) == 0) ? 1 : 0;

/// Tests truncated-WAL replay truncation (total_b > last_nl) on TX:<seq>:<payload> lines.
effect(mmap, fs_ro, fs_rw, read, write, close, ftruncate) fn gp_wal_selftest(pbuf:int, buf:int, bmap:int, rctx:int, aux_ctx:int) -> int =
  let _pp = (buf_set_u64(pbuf, 0, 8315666018247472175) + buf_set_u64(pbuf, 8, 8601715212186115940) + buf_set_u64(pbuf, 16, 7886979925119298657) + buf_set_byte(pbuf, 24, 112) + buf_set_byte(pbuf, 25, 0)) & 0 in
  let fd0 = sys_openat(0 - 100, pbuf + _pp, 131649, 384) in
  fd0 < 0 ? (let _w = sys_write(2, "GSD_MAIN_WAL_SELFTEST:FAIL\n", 27) in 1 + (_w & 0)) : (
    let ww = sys_write(fd0, "TX:1:a\nTX:2:b\nTX:3:", 19) in
    let _c0 = sys_close(fd0) in
    let _fl = (buf_set_u64(rctx, 128, 1) + buf_set_u64(rctx, 136, 1000) + buf_set_u64(rctx, 144, 1) + buf_set_u64(rctx, 152, 2000)) & 0 in
    let seen = gp_replay_wal(pbuf, buf, bmap, rctx + _fl, aux_ctx) in
    let last_nl = gp_get_u64_le(rctx, 64) in
    let total_b = gp_get_u64_le(rctx, 72) in
    let fd1 = sys_openat(0 - 100, pbuf, 655360, 0) in
    let rlen = fd1 < 0 ? (0 - 1) : sys_read(fd1, buf, 64) in
    let _c1 = fd1 < 0 ? 0 : sys_close(fd1) in
    let _ul = sys_unlinkat(0 - 100, pbuf, 0) in
    let ok = (ww == 19 && seen == 2 && last_nl == 14 && total_b == 19 && rlen == 14) ? 1 : 0 in
    let _w = ok == 1 ? sys_write(1, "GSD_MAIN_WAL_SELFTEST:PASS\n", 27) : sys_write(2, "GSD_MAIN_WAL_SELFTEST:FAIL\n", 27) in
    ok == 1 ? (0 + ((_c0 + _c1 + _ul + _w) & 0)) : (1 + ((_c0 + _c1 + _ul + _w) & 0))
  );

/// Entry point for gsd_main parsing CLI flags, replaying WAL, opening socket, and running epoll loop.
effect(mmap, net_tcp, proc, fs_ro, fs_rw, read, write, close, ftruncate, rename, time, exit_group) fn main() -> int =
  let mem = sys_mmap_rw(131072) in
  mem <= 0 ? sys_exit(10) : (
    let path_cmd = mem in
    let cmd_buf = mem + 128 in
    let sock_path = mem + 8192 in
    let wal_path = mem + 8512 in
    let wal_tmp = mem + 8800 in
    let sa = mem + 9216 in
    let ev_add = mem + 9600 in
    let ev_out = mem + 9728 in
    let req_buf = mem + 10240 in
    let rep_buf = mem + 14336 in
    let num_tmp = mem + 14592 in
    let ctx = mem + 16384 in
    let sctx = mem + 18432 in
    let aux_ctx = mem + 19456 in
    let sig_act = mem + 20000 in
    let rctx = mem + 20256 in
    let bmap = mem + 24576 in
    let replay_buf = mem + 57344 in

    gp_is_fence_selftest(cli_argv_ptr(1)) == 1 ? sys_exit(gp_fence_selftest(replay_buf, bmap, rctx, aux_ctx)) :
    gp_is_wal_selftest(cli_argv_ptr(1)) == 1 ? sys_exit(gp_wal_selftest(wal_path, replay_buf, bmap, rctx, aux_ctx)) :
    let wc = gp_write_cmdline_path(path_cmd) in
    let cfd = sys_openat(0 - 100, path_cmd, 655360, 0) in
    cfd < 0 ? sys_exit(11 + (wc & 0)) : (
      let clen = sys_read(cfd, cmd_buf, 7900) in
      let cc = sys_close(cfd) in
      clen <= 0 ? sys_exit(11 + (cc & 0)) : (
        let p = (gp_put_u64_le(ctx,0,cmd_buf)+gp_put_u64_le(ctx,8,clen)+gp_put_u64_le(ctx,16,sock_path)+
                 gp_put_u64_le(ctx,24,wal_path)+gp_put_u64_le(ctx,32,0)+gp_put_u64_le(ctx,40,0)+
                 gp_put_u64_le(ctx,48,256)+gp_put_u64_le(ctx,56,0)+gp_put_u64_le(ctx,64,0)) & 0 in
        let pr = iterate(gp_parse_tok_step, 32, 0, ctx + p) in
        let sock_len = gp_get_u64_le(ctx, 32) in
        let wal_len = gp_get_u64_le(ctx, 40) in
        let max_c = gp_get_u64_le(ctx, 48) in
        let bad = gp_get_u64_le(ctx, 56) in
        (sock_len <= 0 || wal_len <= 0 || bad == 99) ? sys_exit(11 + (pr & 0)) : (
          let sp_rc = gp_ignore_sigpipe(sig_act) in
          sp_rc != 0 ? sys_exit(18) : (
            let _tmpp = gp_make_tmp_path(wal_tmp, wal_path, wal_len, aux_ctx) in
            let _ut = sys_unlinkat(0 - 100, wal_tmp, 0) in
            let _fl0 = (buf_set_u64(rctx, 128, 1) + buf_set_u64(rctx, 136, 1000) + buf_set_u64(rctx, 144, 1) + buf_set_u64(rctx, 152, 2000000000000)) & 0 in
            let _rp = gp_replay_wal(wal_path, replay_buf, bmap, rctx, aux_ctx) in
            let wfd = sys_openat(0 - 100, wal_path, 656449, 384) in
            wfd < 0 ? sys_exit(12) : (
              let use_sd = gp_check_listen_fds(path_cmd, cmd_buf, aux_ctx) in
              let lfd = gp_open_listen_fd(use_sd, sock_path, sock_len, sa, max_c, aux_ctx) in
              lfd < 0 ? sys_exit(0 - lfd) : (
                    let ep = sys_epoll_create1(0) in
                    ep < 0 ? sys_exit(16) : (
                      let ev0 = gp_put_epoll_ev(ev_add, 1, lfd) in
                      sys_epoll_ctl(ep, 1, lfd, ev_add + (ev0 & 0)) < 0 ? sys_exit(17) : (
                        let s = (gp_put_u64_le(sctx,0,ep)+gp_put_u64_le(sctx,8,lfd)+gp_put_u64_le(sctx,16,wfd)+
                                 gp_put_u64_le(sctx,24,ev_out)+gp_put_u64_le(sctx,32,req_buf)+gp_put_u64_le(sctx,40,rep_buf)+
                                 gp_put_u64_le(sctx,48,num_tmp)+gp_put_u64_le(sctx,56,aux_ctx)+
                                 gp_put_u64_le(sctx,64,0)+gp_put_u64_le(sctx,72,0)+gp_put_u64_le(sctx,80,bmap)+
                                 gp_put_u64_le(sctx,88,_rp)+gp_put_u64_le(sctx,96,wal_path)+
                                 gp_put_u64_le(sctx,104,wal_tmp)+gp_put_u64_le(sctx,112,0)+
                                 gp_put_u64_le(sctx,120,200000)+gp_put_u64_le(sctx,128,replay_buf)+
                                 gp_put_u64_le(sctx,136,rctx)) & 0 in
                        let lr = iterate(gp_loop_step, 1000000, 0, sctx + s) in
                        let ce = sys_close(ep) in
                        let cl = sys_close(lfd) in
                        let u2 = use_sd == 1 ? 0 : sys_unlinkat(0 - 100, sock_path, 0) in
                        let fsf = sys_fsync(wfd) in
                        let cw = sys_close(wfd) in
                        sys_exit(0 + ((_tmpp + _ut + _rp + lr + ce + cl + u2 + fsf + cw) & 0))
                      )
                    )
              )
            )
          )
        )
      )
    )
  );
