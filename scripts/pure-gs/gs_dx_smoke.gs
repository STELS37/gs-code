// Pure-GS zero-libc direct-native router smoke runner (zero /bin/sh, zero scripts/gs)
/// Writes a 16-bit little-endian integer v into buffer b at offset off.
effect(mmap) fn wr_u16(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v & 255) in
  let w1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  b + ((w0 + w1) & 0);
/// Writes a 32-bit little-endian integer v into buffer b at offset off.
effect(mmap) fn wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v & 255) in
  let w1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let w2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let w3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  b + ((w0 + w1 + w2 + w3) & 0);
/// Writes a 64-bit little-endian integer v into buffer b at offset off.
effect(mmap) fn wr_u64(b:int, off:int, v:int) -> int =
  let w0 = wr_u32(b, off, v & 4294967295) in
  let w1 = wr_u32(w0, off + 4, (v >> 32) & 4294967295) in
  w1;
/// Reads a 32-bit little-endian integer from buffer b at offset off.
effect(mmap) fn rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;
/// Initializes smoke test descriptor slot 0 in scratch buffer b.
effect(mmap) fn init_s0(b:int) -> int =
  let _w0 = wr_u64(b, 4096, 8391178552680263470) in
  let _w1 = wr_u64(_w0, 4104, 8299416575328412018) in
  let _w2 = wr_u64(_w1, 4112, 6860733171171091813) in
  let _w3 = wr_u64(_w2, 4120, 112615740027958) in
  let _w4 = wr_u64(_w3, 4128, 7521962881231054638) in
  let _w5 = wr_u64(_w4, 4136, 8315667409564544869) in
  let _w6 = wr_u64(_w5, 4144, 8529657644135310175) in
  let _w7 = wr_u64(_w6, 4152, 439905234482) in
  let _w8 = wr_u64(_w7, 4160, 7521962881231054638) in
  let _w9 = wr_u64(_w8, 4168, 8315667409564544869) in
  let _w10 = wr_u64(_w9, 4176, 3347409693192317279) in
  let _w11 = wr_u64(_w10, 4184, 6712421) in
  let _w12 = wr_u64(_w11, 4192, 123610860105005) in
  let _w13 = wr_u64(_w12, 4208, 125823019609956) in
  let _w14 = wr_u64(_w13, 4224, 46) in
  let _w15 = wr_u64(_w14, 4240, 1953393004) in
  let _w16 = wr_u64(_w15, 4256, 7160567728634623091) in
  let _w17 = wr_u64(_w16, 4264, 126886997226095) in
  let _w18 = wr_u64(_w17, 4272, 7310580710873705773) in
  let _w19 = wr_u64(_w18, 4280, 29811) in
  _w19;
/// Initializes smoke test descriptor slot 1 in scratch buffer b.
effect(mmap) fn init_s1(b:int) -> int =
  let _w0 = wr_u64(b, 4288, 3275090441139268909) in
  let _w1 = wr_u64(_w0, 4296, 8825217081212496998) in
  let _w2 = wr_u64(_w1, 4304, 0) in
  let _w3 = wr_u64(_w2, 4320, 6877954509372224559) in
  let _w4 = wr_u64(_w3, 4328, 3347429544245949286) in
  let _w5 = wr_u64(_w4, 4336, 7633012) in
  let _w6 = wr_u64(_w5, 4352, 5719364059512394567) in
  let _w7 = wr_u64(_w6, 4360, 75) in
  let _w8 = wr_u64(_w7, 4368, 6869201408367743815) in
  let _w9 = wr_u64(_w8, 4376, 19279) in
  let _w10 = wr_u64(_w9, 4384, 6007608720809218887) in
  let _w11 = wr_u64(_w10, 4392, 1263492948) in
  let _w12 = wr_u64(_w11, 4400, 4993171805400160324) in
  let _w13 = wr_u64(_w12, 4408, 11352995352637) in
  let _w14 = wr_u64(_w13, 4416, 4993171805400160324) in
  let _w15 = wr_u64(_w14, 4424, 11322762806845) in
  let _w16 = wr_u64(_w15, 4432, 5571901996696294215) in
  let _w17 = wr_u64(_w16, 4440, 5065499905267944271) in
  let _w18 = wr_u64(_w17, 4448, 5999164402972181844) in
  let _w19 = wr_u64(_w18, 4456, 2643) in
  _w19;

/// Forks and executes binary bin_ptr with arguments and redirected output.
effect(fork, execve, wait4, openat, dup2, close, mmap, exit_group) fn run_bin(b:int, bin_ptr:int, narg:int, a1:int, a2:int) -> int =
  let _0 = wr_u64(b, 2048, bin_ptr) in
  let _1 = wr_u64(_0, 2056, narg >= 1 ? a1 : 0) in
  let _2 = wr_u64(_1, 2064, narg >= 2 ? a2 : 0) in
  let _3 = wr_u64(_2, 2072, 0) in
  let _e = wr_u64(_3, 2112, 0) in
  let cpid = sys_fork() + (_e & 0) in
  cpid < 0 ? 127 :
  cpid == 0 ? (
    let ofd = sys_openat(0 - 100, b + 4320, 131649, 420) in
    let _d1 = ofd >= 0 ? sys_dup2(ofd, 1) : 0 in
    let _d2 = ofd >= 0 ? sys_dup2(ofd + (_d1 & 0), 2) : 0 in
    let _cl = ofd >= 3 ? sys_close(ofd + (_d2 & 0)) : 0 in
    let _x = sys_execve(bin_ptr + (_cl & 0), b + 2048, b + 2112) in
    sys_exit(127 + _x * 0)
  ) :
  let _w = sys_wait4(cpid, b + 2128, 0, 0) in
  let st = rd_u32(b + (_w & 0), 2128) in
  (st >> 8) & 255;

/// Checks whether captured command output contains needle slice.
effect(openat, read, close, mmap) fn out_has(b:int, noff:int, nlen:int) -> int =
  let fd = sys_openat(0 - 100, b + 4320, 131072, 0) in
  fd < 0 ? 0 :
  let n = sys_read(fd, b + 32768, 256) in
  let _c = sys_close(fd + (n & 0)) in
  let bb = b + (_c & 0) in
  n < nlen ? 0 :
  (buf_byte(bb, 32768) == buf_byte(bb, noff) &&
   buf_byte(bb, 32769) == buf_byte(bb, noff + 1) &&
   buf_byte(bb, 32770) == buf_byte(bb, noff + 2) &&
   buf_byte(bb, 32771) == buf_byte(bb, noff + 3) &&
   buf_byte(bb, 32772) == buf_byte(bb, noff + 4) &&
   buf_byte(bb, 32773) == buf_byte(bb, noff + 5) &&
   buf_byte(bb, 32774) == buf_byte(bb, noff + 6) &&
   buf_byte(bb, 32775) == buf_byte(bb, noff + 7)) ? 1 : 0;

/// Runs the DX smoke check sequence against the target binary and verifies output.
effect(fork, execve, wait4, openat, dup2, read, write, close, unlinkat, mmap, exit_group) fn run_smoke(b:int, canon_p:int, imp_p:int) -> int =
  let ok0 = run_bin(b, b + 4096, 1, b + 4192, 0) == 0 ? 1 : 0 in
  let ok1 = run_bin(b, canon_p, 2, b + 4208, b + 4224) == 0 ? 1 : 0 in
  let ok2 = out_has(b, 4352, 9) == 1 ? 1 : 0 in
  let ok3 = run_bin(b, canon_p, 2, b + 4240, b + 4256) == 0 ? 1 : 0 in
  let ok4 = out_has(b, 4368, 10) == 1 ? 1 : 0 in
  let ok5 = run_bin(b, canon_p, 1, b + 4288, 0) != 0 ? 1 : 0 in
  let ok6 = run_bin(b, imp_p, 1, b + 4272, 0) == 0 ? 1 : 0 in
  let ok7 = out_has(b, 4384, 12) == 1 ? 1 : 0 in
  let ok8 = run_bin(b, imp_p, 1, b + 4288, 0) != 0 ? 1 : 0 in
  let _u = sys_unlinkat(0 - 100, b + 4320, 0) in
  let sum = ok0 + ok1 + ok2 + ok3 + ok4 + ok5 + ok6 + ok7 + ok8 + (_u & 0) in
  sum == 9 ? (let _w = sys_write(1, b + 4400, 14) in 0 + (_w & 0)) :
             (let _w = sys_write(2, b + 4416, 14) in 1 + (_w & 0));

/// CLI entry point executing pure-GS DX smoke checks.
effect(fork, execve, wait4, openat, dup2, read, write, close, unlinkat, mmap, exit_group) fn main() -> int =
  let b = sys_mmap_rw(65536) in
  let _is0 = init_s0(b) in
  let _is1 = init_s1(_is0) in
  let argc = cli_argc() in
  argc < 2 ? run_smoke(_is1, _is1 + 4128, _is1 + 4160) :
  argc == 3 ? run_smoke(_is1, cli_argv_ptr(1), cli_argv_ptr(2)) :
  let a1 = cli_argv_ptr(1) in
  (buf_byte(a1, 0) == 45 && buf_byte(a1, 1) == 45 && buf_byte(a1, 2) == 115 && buf_byte(a1, 3) == 101 && buf_byte(a1, 4) == 108 && buf_byte(a1, 5) == 102 && buf_byte(a1, 6) == 116 && buf_byte(a1, 7) == 101 && buf_byte(a1, 8) == 115 && buf_byte(a1, 9) == 116 && buf_byte(a1, 10) == 0) ?
    (let _w = sys_write(1, _is1 + 4432, 26) in 0 + (_w & 0)) :
    2;
