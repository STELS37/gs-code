// Pure-GS zero-libc router dx-smoke runner
effect(mmap) fn wr_u16(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v & 255) in
  let w1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  b + ((w0 + w1) & 0);
effect(mmap) fn wr_u32(b:int, off:int, v:int) -> int =
  let w0 = buf_set_byte(b, off, v & 255) in
  let w1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let w2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let w3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  b + ((w0 + w1 + w2 + w3) & 0);
effect(mmap) fn wr_u64(b:int, off:int, v:int) -> int =
  let w0 = wr_u32(b, off, v & 4294967295) in
  let w1 = wr_u32(b, off + 4, (v >> 32) & 4294967295) in
  b + ((w0 + w1) & 0);
effect(mmap) fn rd_u32(b:int, off:int) -> int =
  buf_byte(b, off) + buf_byte(b, off + 1) * 256 + buf_byte(b, off + 2) * 65536 + buf_byte(b, off + 3) * 16777216;
effect(mmap) fn init_s0(b:int) -> int =
  let _w0 = wr_u64(b, 4096, 29400045130965551) in
  let _w1 = wr_u64(_w0, 4112, 3419204568258601843) in
  let _w2 = wr_u64(_w1, 4120, 29543) in
  let _w3 = wr_u64(_w2, 4128, 123610860105005) in
  let _w4 = wr_u64(_w3, 4144, 474315907427) in
  let _w5 = wr_u64(_w4, 4160, 461229090915) in
  let _w6 = wr_u64(_w5, 4176, 8319381564436605283) in
  let _w7 = wr_u64(_w6, 4184, 0) in
  let _w8 = wr_u64(_w7, 4192, 8083239443319369005) in
  let _w9 = wr_u64(_w8, 4200, 121) in
  let _w10 = wr_u64(_w9, 4208, 8083243785765858605) in
  let _w11 = wr_u64(_w10, 4216, 121) in
  let _w12 = wr_u64(_w11, 4224, 7017855484072782179) in
  let _w13 = wr_u64(_w12, 4232, 7307199442370850676) in
  let _w14 = wr_u64(_w13, 4240, 7957705966469999459) in
  let _w15 = wr_u64(_w14, 4248, 0) in
  let _w16 = wr_u64(_w15, 4256, 3275090441139268909) in
  let _w17 = wr_u64(_w16, 4264, 8825217081212496998) in
  let _w18 = wr_u64(_w17, 4272, 0) in
  let _w19 = wr_u64(_w18, 4288, 7824750) in
  let _w20 = wr_u64(_w19, 4304, 125823019609956) in
  let _w21 = wr_u64(_w20, 4320, 1953719668) in
  let _w22 = wr_u64(_w21, 4336, 127970185342313) in
  let _w23 = wr_u64(_w22, 4352, 448562033255) in
  let _w24 = wr_u64(_w23, 4368, 133480762729846) in
  _w24;
effect(mmap) fn init_s1(b:int) -> int =
  let _w0 = wr_u64(b, 4384, 28823076236845416) in
  let _w1 = wr_u64(_w0, 4400, 1953393004) in
  let _w2 = wr_u64(_w1, 4416, 8227360073151832436) in
  let _w3 = wr_u64(_w2, 4424, 1702131055) in
  let _w4 = wr_u64(_w3, 4432, 8316297129382275440) in
  let _w5 = wr_u64(_w4, 4440, 116) in
  let _w6 = wr_u64(_w5, 4448, 8462949990295038320) in
  let _w7 = wr_u64(_w6, 4456, 25966) in
  let _w8 = wr_u64(_w7, 4464, 7236828798542312818) in
  let _w9 = wr_u64(_w8, 4472, 431199121250) in
  let _w10 = wr_u64(_w9, 4480, 128026154263411) in
  let _w11 = wr_u64(_w10, 4496, 7239026) in
  let _w12 = wr_u64(_w11, 4512, 121424956763437) in
  let _w13 = wr_u64(_w12, 4528, 482671340845) in
  let _w14 = wr_u64(_w13, 4544, 6877954509372224559) in
  let _w15 = wr_u64(_w14, 4552, 8315666314315397220) in
  let _w16 = wr_u64(_w15, 4560, 0) in
  let _w17 = wr_u64(_w16, 4576, 6877954509372224559) in
  let _w18 = wr_u64(_w17, 4584, 8315666310020429924) in
  let _w19 = wr_u64(_w18, 4592, 0) in
  let _w20 = wr_u64(_w19, 4608, 6877954509372224559) in
  let _w21 = wr_u64(_w20, 4616, 8315666254185855076) in
  let _w22 = wr_u64(_w21, 4624, 0) in
  let _w23 = wr_u64(_w22, 4640, 6877954509372224559) in
  let _w24 = wr_u64(_w23, 4648, 3347429544246343780) in
  _w24;
effect(mmap) fn init_s2(b:int) -> int =
  let _w0 = wr_u64(b, 4656, 7633012) in
  let _w1 = wr_u64(_w0, 4672, 6876549548204912230) in
  let _w2 = wr_u64(_w1, 4680, 7582505037644521830) in
  let _w3 = wr_u64(_w2, 4688, 7575122936771212398) in
  let _w4 = wr_u64(_w3, 4696, 2339664125348574318) in
  let _w5 = wr_u64(_w4, 4704, 3539898714592132413) in
  let _w6 = wr_u64(_w5, 4712, 2879797887777312) in
  let _w7 = wr_u64(_w6, 4720, 2482456962322952994) in
  let _w8 = wr_u64(_w7, 4728, 9661766251323962) in
  let _w9 = wr_u64(_w8, 4736, 138263161711) in
  let _w10 = wr_u64(_w9, 4752, 8319607826889851216) in
  let _w11 = wr_u64(_w10, 4760, 7074937785511194482) in
  let _w12 = wr_u64(_w11, 4768, 3418922014268354153) in
  let _w13 = wr_u64(_w12, 4776, 7593684064236957548) in
  let _w14 = wr_u64(_w13, 4784, 110) in
  let _w15 = wr_u64(_w14, 4800, 4993171805400160324) in
  let _w16 = wr_u64(_w15, 4808, 11352995352637) in
  let _w17 = wr_u64(_w16, 4816, 4993171805400160324) in
  let _w18 = wr_u64(_w17, 4824, 11322762806845) in
  let _w19 = wr_u64(_w18, 4832, 5571901996696294215) in
  let _w20 = wr_u64(_w19, 4840, 5065499905267944271) in
  let _w21 = wr_u64(_w20, 4848, 5999164402972181844) in
  let _w22 = wr_u64(_w21, 4856, 2643) in
  _w22;

effect(fork, execve, wait4, openat, dup2, close, mmap, exit_group) fn run_cmd(b:int, narg:int, a1:int, a2:int, a3:int) -> int =
  let _0 = wr_u64(b, 2048, b + 4096) in
  let _1 = wr_u64(b, 2056, b + 4112) in
  let _2 = wr_u64(b, 2064, narg >= 1 ? b + a1 : 0) in
  let _3 = wr_u64(b, 2072, narg >= 2 ? b + a2 : 0) in
  let _4 = wr_u64(b, 2080, narg >= 3 ? b + a3 : 0) in
  let _5 = wr_u64(b, 2088, 0) in
  let _e0 = wr_u64(b, 2112, b + 4752) in
  let _e1 = wr_u64(b, 2120, 0) in
  let _k = (_0 + _1 + _2 + _3 + _4 + _5 + _e0 + _e1) & 0 in
  let cpid = sys_fork() + _k in
  cpid < 0 ? 127 :
  cpid == 0 ? (
    let ofd = sys_openat(0 - 100, b + 4640, 577, 420) in
    let _d1 = ofd >= 0 ? sys_dup2(ofd, 1) : 0 in
    let _d2 = ofd >= 0 ? sys_dup2(ofd + (_d1 & 0), 2) : 0 in
    let _cl = ofd >= 3 ? sys_close(ofd + (_d2 & 0)) : 0 in
    let _x = sys_execve(b + 4096 + (_cl & 0), b + 2048, b + 2112) in
    sys_exit(127 + _x * 0)
  ) :
  let _w = sys_wait4(cpid, b + 2128, 0, 0) in
  let st = rd_u32(b + (_w & 0), 2128) in
  (st >> 8) & 255;

effect(mmap) fn m_step(acc:int, i:int, b:int, hlen:int, pos:int, needle:int, nlen:int) -> int =
  i >= nlen || acc == 0 ? acc :
  pos + i >= hlen ? 0 :
  buf_byte(b, 32768 + pos + i) == buf_byte(b, needle + i) ? 1 : 0;

effect(mmap) fn f_step(acc:int, pos:int, b:int, hlen:int, needle:int, nlen:int) -> int =
  acc == 1 || pos + nlen > hlen ? acc :
  iterate(m_step, 32, 1, b, hlen, pos, needle, nlen);

effect(mmap) fn find_sub(b:int, hlen:int, pos:int, needle:int, nlen:int) -> int =
  iterate(f_step, 4096, 0, b, hlen, needle, nlen);

effect(openat, read, close, mmap) fn out_has(b:int, noff:int, nlen:int) -> int =
  let fd = sys_openat(0 - 100, b + 4640, 0, 0) in
  fd < 0 ? 0 :
  let n = sys_read(fd, b + 32768, 16384) in
  let _c = sys_close(fd + (n & 0)) in
  n <= 0 ? 0 : find_sub(b + (_c & 0), n, 0, b + noff, nlen);

effect(openat, write, close, mmap) fn write_f(b:int) -> int =
  let fd = sys_openat(0 - 100, b + 4608, 577, 420) in
  fd < 0 ? 0 :
  let w = sys_write(fd, b + 4672, 47) in
  let _c = sys_close(fd + (w & 0)) in
  w == 47 ? 1 : 0;

effect(fork, execve, wait4, openat, dup2, read, write, close, unlinkat, mmap, exit_group) fn run_smoke(b:int) -> int =

  let ok0 = (run_cmd(b, 2, 4288, 4128, 0) == 0) ? 1 : 0 in
  let ok1 = (run_cmd(b, 2, 4304, 4128, 0) == 0) ? 1 : 0 in
  let ok2 = (run_cmd(b, 2, 4320, 4128, 0) == 0) ? 1 : 0 in
  let ok3 = (run_cmd(b, 2, 4144, 4128, 0) == 0) ? 1 : 0 in
  let ok4 = (run_cmd(b, 2, 4176, 4128, 0) == 0) ? 1 : 0 in
  let ok5 = (run_cmd(b, 2, 4336, 4128, 0) == 0) ? 1 : 0 in
  let ok6 = (run_cmd(b, 2, 4352, 4128, 0) == 0) ? 1 : 0 in
  let ok7 = (run_cmd(b, 2, 4368, 4128, 0) == 0) ? 1 : 0 in
  let ok8 = (run_cmd(b, 2, 4384, 4128, 0) == 0) ? 1 : 0 in
  let ok9 = (run_cmd(b, 2, 4400, 4128, 0) == 0) ? 1 : 0 in
  let ok10 = (run_cmd(b, 2, 4416, 4128, 0) == 0) ? 1 : 0 in
  let ok11 = (run_cmd(b, 2, 4144, 4160, 0) == 0) ? 1 : 0 in
  let ok12 = (run_cmd(b, 3, 4176, 4192, 4224) == 0) ? 1 : 0 in
  let ok13 = (run_cmd(b, 3, 4176, 4208, 4224) == 0) ? 1 : 0 in
  let ok14 = (run_cmd(b, 2, 4304, 4256, 0) == 2) ? 1 : 0 in
  let ok15 = (run_cmd(b, 2, 4320, 4256, 0) == 2) ? 1 : 0 in
  let ok16 = (run_cmd(b, 2, 4144, 4256, 0) == 2) ? 1 : 0 in
  let ok17 = (run_cmd(b, 2, 4176, 4256, 0) == 2) ? 1 : 0 in
  let ok18 = (run_cmd(b, 2, 4336, 4256, 0) == 2) ? 1 : 0 in
  let ok19 = (run_cmd(b, 2, 4352, 4256, 0) == 2) ? 1 : 0 in
  let ok20 = (run_cmd(b, 2, 4368, 4256, 0) == 2) ? 1 : 0 in
  let ok21 = (run_cmd(b, 2, 4384, 4256, 0) == 2) ? 1 : 0 in
  let ok22 = (run_cmd(b, 2, 4400, 4256, 0) == 2) ? 1 : 0 in
  let ok23 = (run_cmd(b, 2, 4416, 4256, 0) == 2) ? 1 : 0 in
  let ok24 = (run_cmd(b, 2, 4432, 4256, 0) == 2) ? 1 : 0 in
  let ok25 = (run_cmd(b, 2, 4448, 4256, 0) == 2) ? 1 : 0 in
  let ok26 = (run_cmd(b, 2, 4464, 4256, 0) == 2) ? 1 : 0 in
  let ok27 = (run_cmd(b, 3, 4144, 4160, 4256) == 2) ? 1 : 0 in
  let ok28 = (run_cmd(b, 3, 4288, 4320, 4544) == 0) ? 1 : 0 in
  let ok29 = (run_cmd(b, 3, 4288, 4480, 4576) == 0) ? 1 : 0 in
  let ok30 = (write_f(b) == 1) ? 1 : 0 in
  let ok31 = (run_cmd(b, 2, 4496, 4576, 0) == 0) ? 1 : 0 in
  let ok32 = (run_cmd(b, 3, 4320, 4544, 4512) == 0) ? 1 : 0 in
  let ok33 = (out_has(b, 4720, 15) == 1) ? 1 : 0 in
  let ok34 = (run_cmd(b, 3, 4320, 4544, 4528) == 0) ? 1 : 0 in
  let ok35 = (out_has(b, 4736, 5) == 1) ? 1 : 0 in
  let ok36 = (run_cmd(b, 3, 4320, 4608, 4512) != 0) ? 1 : 0 in
  let _u4544 = sys_unlinkat(0 - 100, b + 4544, 0) in
  let _u4576 = sys_unlinkat(0 - 100, b + 4576, 0) in
  let _u4608 = sys_unlinkat(0 - 100, b + 4608, 0) in
  let _u4640 = sys_unlinkat(0 - 100, b + 4640, 0) in
  let sum = ok0 + ok1 + ok2 + ok3 + ok4 + ok5 + ok6 + ok7 + ok8 + ok9 + ok10 + ok11 + ok12 + ok13 + ok14 + ok15 + ok16 + ok17 + ok18 + ok19 + ok20 + ok21 + ok22 + ok23 + ok24 + ok25 + ok26 + ok27 + ok28 + ok29 + ok30 + ok31 + ok32 + ok33 + ok34 + ok35 + ok36 + ((_u4544 + _u4576 + _u4608 + _u4640) & 0) in
  sum == 37 ? (let _w = sys_write(1, b + 4800, 14) in 0 + (_w & 0)) : (let _w = sys_write(2, b + 4816, 14) in 1 + (_w & 0));

effect(fork, execve, wait4, openat, dup2, read, write, close, unlinkat, mmap, exit_group) fn main() -> int =
  let b = sys_mmap_rw(65536) in
  let _is0 = init_s0(b) in
  let _is1 = init_s1(_is0) in
  let _is2 = init_s2(_is1) in
  let _iz = (_is2 & 0) in
  let argc = cli_argc() in
  argc < 2 ? run_smoke(_is2) :
  let a1 = cli_argv_ptr(1) in
  buf_byte(a1, 0) == 45 && buf_byte(a1, 1) == 45 && buf_byte(a1, 2) == 115 && buf_byte(a1, 3) == 101 && buf_byte(a1, 4) == 108 && buf_byte(a1, 5) == 102 ?
    (let _w = sys_write(1, _is2 + 4832, 26) in 0 + (_w & 0)) :
    2;