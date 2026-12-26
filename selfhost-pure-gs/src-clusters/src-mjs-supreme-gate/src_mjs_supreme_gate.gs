// Pure-GS zero-libc supreme acceptance gate for all 6 W22 src-mjs-* clusters (31/31 src/*.mjs).
// Live checks per cluster: O_RDONLY|O_NOFOLLOW open, exact size, ELF64 header, PT_INTERP=0, PT_DYNAMIC=0,
// fork+execve(--self-test, envp=[NULL]) exit_code==0, plus COVERAGE_31_31.tsv == 31 data rows.

effect(openat) fn fx_open_ro_nf(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
effect(read)   fn fx_read(fd:int, p:int, n:int) -> int = sys_read(fd, p, n);
effect(write)  fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);
effect(close)  fn fx_close(fd:int) -> int = sys_close(fd);
effect(fstat)  fn fx_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
effect(proc)   fn fx_fork() -> int = sys_fork();
effect(proc)   fn fx_execve(p:int, av:int, ev:int) -> int = sys_execve(p, av, ev);
effect(proc)   fn fx_wait4(pid:int, st:int) -> int = sys_wait4(pid, st, 0, 0);
effect(proc)   fn fx_dup2(o:int, n:int) -> int = sys_dup2(o, n);
effect(openat) fn fx_open_wo(p:int) -> int = sys_openat(0 - 100, p, 1, 0);

effect(mmap)
fn buf_byte(p:int, i:int) -> int = load_byte(p + i);

effect(mmap)
fn wr64(b:int, off:int, v:int) -> int =
  let _0 = (buf_set_byte(b,off,v&255)+buf_set_byte(b,off+1,(v>>8)&255)+buf_set_byte(b,off+2,(v>>16)&255)+buf_set_byte(b,off+3,(v>>24)&255)) & 0 in
  let _1 = (buf_set_byte(b,off+4,(v>>32)&255)+buf_set_byte(b,off+5,(v>>40)&255)+buf_set_byte(b,off+6,(v>>48)&255)+buf_set_byte(b,off+7,(v>>56)&255)) & 0 in
  (_0 + _1) & 0;

effect(mmap)
fn rd16(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8);

effect(mmap)
fn rd32(b:int, off:int) -> int =
  buf_byte(b, off) | (buf_byte(b, off + 1) << 8) | (buf_byte(b, off + 2) << 16) | (buf_byte(b, off + 3) << 24);

effect(mmap)
fn rd64(b:int, off:int) -> int =
  rd32(b, off) | (rd32(b, off + 4) << 32);

effect(mmap)
fn cstr_len_step(st:int, i:int, p:int) -> int =
  (st >> 32) != 0 ? st :
  buf_byte(p, i) == 0 ? ((1 << 32) | i) : (i + 1);

effect(mmap)
fn cstr_len(p:int) -> int =
  p == 0 ? 0 : (iterate(cstr_len_step, 512, 0, p) & 4294967295);

effect(mmap)
fn copy_step(st:int, i:int, src:int, dst:int, doff:int, n:int) -> int =
  i >= n ? st : (buf_set_byte(dst, doff + i, buf_byte(src, i)) & 0);

effect(mmap)
fn path_join(base:int, blen:int, rel:int, rlen:int, dst:int) -> int =
  let _a = iterate(copy_step, blen, 0, base, dst, 0, blen) in
  let _b = iterate(copy_step, rlen, 0, rel, dst, blen, rlen) in
  let _z = buf_set_byte(dst, blen + rlen, 0) in
  blen + rlen + ((_a + _b + _z) & 0);

effect(mmap)
fn eq2(p:int, a:int, b:int) -> int =
  (buf_byte(p,0)==a && buf_byte(p,1)==b && buf_byte(p,2)==0) ? 1 : 0;

effect(mmap)
fn eq6(p:int, a:int, b:int, c:int, d:int, e:int, f:int) -> int =
  (buf_byte(p,0)==a && buf_byte(p,1)==b && buf_byte(p,2)==c && buf_byte(p,3)==d &&
   buf_byte(p,4)==e && buf_byte(p,5)==f && buf_byte(p,6)==0) ? 1 : 0;

effect(mmap)
fn eq11(p:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int, i:int, j:int, k:int) -> int =
  (buf_byte(p,0)==a && buf_byte(p,1)==b && buf_byte(p,2)==c && buf_byte(p,3)==d &&
   buf_byte(p,4)==e && buf_byte(p,5)==f && buf_byte(p,6)==g && buf_byte(p,7)==h &&
   buf_byte(p,8)==i && buf_byte(p,9)==j && buf_byte(p,10)==k && buf_byte(p,11)==0) ? 1 : 0;

effect(mmap)
fn lit_default_base(b:int) -> int =
  let _0 = (buf_set_byte(b,0,47)+buf_set_byte(b,1,115)+buf_set_byte(b,2,114)+buf_set_byte(b,3,118)) & 0 in
  let _1 = (buf_set_byte(b,4,47)+buf_set_byte(b,5,112)+buf_set_byte(b,6,114)+buf_set_byte(b,7,111)) & 0 in
  let _2 = (buf_set_byte(b,8,106)+buf_set_byte(b,9,101)+buf_set_byte(b,10,99)+buf_set_byte(b,11,116)) & 0 in
  let _3 = (buf_set_byte(b,12,115)+buf_set_byte(b,13,47)+buf_set_byte(b,14,103)+buf_set_byte(b,15,115)) & 0 in
  let _4 = (buf_set_byte(b,16,45)+buf_set_byte(b,17,99)+buf_set_byte(b,18,111)+buf_set_byte(b,19,100)) & 0 in
  let _5 = (buf_set_byte(b,20,101)+buf_set_byte(b,21,47)+buf_set_byte(b,22,115)+buf_set_byte(b,23,101)) & 0 in
  let _6 = (buf_set_byte(b,24,108)+buf_set_byte(b,25,102)+buf_set_byte(b,26,104)+buf_set_byte(b,27,111)) & 0 in
  let _7 = (buf_set_byte(b,28,115)+buf_set_byte(b,29,116)+buf_set_byte(b,30,45)+buf_set_byte(b,31,112)) & 0 in
  let _8 = (buf_set_byte(b,32,117)+buf_set_byte(b,33,114)+buf_set_byte(b,34,101)+buf_set_byte(b,35,45)) & 0 in
  let _9 = (buf_set_byte(b,36,103)+buf_set_byte(b,37,115)+buf_set_byte(b,38,47)+buf_set_byte(b,39,115)) & 0 in
  let _10 = (buf_set_byte(b,40,114)+buf_set_byte(b,41,99)+buf_set_byte(b,42,45)+buf_set_byte(b,43,99)) & 0 in
  let _11 = (buf_set_byte(b,44,108)+buf_set_byte(b,45,117)+buf_set_byte(b,46,115)+buf_set_byte(b,47,116)) & 0 in
  let _12 = (buf_set_byte(b,48,101)+buf_set_byte(b,49,114)+buf_set_byte(b,50,115)+buf_set_byte(b,51,0)) & 0 in
  51 + ((_0+_0+_0+_0+_1+_1+_1+_1+_2+_2+_2+_2+_3) & 0);

effect(mmap)
fn lit_arg_selftest(b:int) -> int =
  let _0 = (buf_set_byte(b,0,45)+buf_set_byte(b,1,45)+buf_set_byte(b,2,115)+buf_set_byte(b,3,101)) & 0 in
  let _1 = (buf_set_byte(b,4,108)+buf_set_byte(b,5,102)+buf_set_byte(b,6,45)+buf_set_byte(b,7,116)) & 0 in
  let _2 = (buf_set_byte(b,8,101)+buf_set_byte(b,9,115)+buf_set_byte(b,10,116)+buf_set_byte(b,11,0)) & 0 in
  11 + ((_0+_0+_0) & 0);

effect(mmap)
fn lit_help(b:int) -> int =
  let _0 = (buf_set_byte(b,0,115)+buf_set_byte(b,1,114)+buf_set_byte(b,2,99)+buf_set_byte(b,3,95)) & 0 in
  let _1 = (buf_set_byte(b,4,109)+buf_set_byte(b,5,106)+buf_set_byte(b,6,115)+buf_set_byte(b,7,95)) & 0 in
  let _2 = (buf_set_byte(b,8,115)+buf_set_byte(b,9,117)+buf_set_byte(b,10,112)+buf_set_byte(b,11,114)) & 0 in
  let _3 = (buf_set_byte(b,12,101)+buf_set_byte(b,13,109)+buf_set_byte(b,14,101)+buf_set_byte(b,15,95)) & 0 in
  let _4 = (buf_set_byte(b,16,103)+buf_set_byte(b,17,97)+buf_set_byte(b,18,116)+buf_set_byte(b,19,101)) & 0 in
  let _5 = (buf_set_byte(b,20,10)) & 0 in
  21 + ((_0+_0+_0+_0+_1+_1) & 0);

effect(mmap)
fn lit_pass(b:int) -> int =
  let _0 = (buf_set_byte(b,0,83)+buf_set_byte(b,1,82)+buf_set_byte(b,2,67)+buf_set_byte(b,3,95)) & 0 in
  let _1 = (buf_set_byte(b,4,77)+buf_set_byte(b,5,74)+buf_set_byte(b,6,83)+buf_set_byte(b,7,95)) & 0 in
  let _2 = (buf_set_byte(b,8,83)+buf_set_byte(b,9,85)+buf_set_byte(b,10,80)+buf_set_byte(b,11,82)) & 0 in
  let _3 = (buf_set_byte(b,12,69)+buf_set_byte(b,13,77)+buf_set_byte(b,14,69)+buf_set_byte(b,15,95)) & 0 in
  let _4 = (buf_set_byte(b,16,71)+buf_set_byte(b,17,65)+buf_set_byte(b,18,84)+buf_set_byte(b,19,69)) & 0 in
  let _5 = (buf_set_byte(b,20,95)+buf_set_byte(b,21,80)+buf_set_byte(b,22,65)+buf_set_byte(b,23,83)) & 0 in
  let _6 = (buf_set_byte(b,24,83)+buf_set_byte(b,25,32)+buf_set_byte(b,26,99)+buf_set_byte(b,27,108)) & 0 in
  let _7 = (buf_set_byte(b,28,117)+buf_set_byte(b,29,115)+buf_set_byte(b,30,116)+buf_set_byte(b,31,101)) & 0 in
  let _8 = (buf_set_byte(b,32,114)+buf_set_byte(b,33,115)+buf_set_byte(b,34,61)+buf_set_byte(b,35,54)) & 0 in
  let _9 = (buf_set_byte(b,36,47)+buf_set_byte(b,37,54)+buf_set_byte(b,38,32)+buf_set_byte(b,39,99)) & 0 in
  let _10 = (buf_set_byte(b,40,111)+buf_set_byte(b,41,118)+buf_set_byte(b,42,101)+buf_set_byte(b,43,114)) & 0 in
  let _11 = (buf_set_byte(b,44,97)+buf_set_byte(b,45,103)+buf_set_byte(b,46,101)+buf_set_byte(b,47,61)) & 0 in
  let _12 = (buf_set_byte(b,48,51)+buf_set_byte(b,49,49)+buf_set_byte(b,50,47)+buf_set_byte(b,51,51)) & 0 in
  let _13 = (buf_set_byte(b,52,49)+buf_set_byte(b,53,32)+buf_set_byte(b,54,122)+buf_set_byte(b,55,101)) & 0 in
  let _14 = (buf_set_byte(b,56,114)+buf_set_byte(b,57,111)+buf_set_byte(b,58,95)+buf_set_byte(b,59,108)) & 0 in
  let _15 = (buf_set_byte(b,60,105)+buf_set_byte(b,61,98)+buf_set_byte(b,62,99)+buf_set_byte(b,63,61)) & 0 in
  let _16 = (buf_set_byte(b,64,54)+buf_set_byte(b,65,47)+buf_set_byte(b,66,54)+buf_set_byte(b,67,32)) & 0 in
  let _17 = (buf_set_byte(b,68,115)+buf_set_byte(b,69,101)+buf_set_byte(b,70,108)+buf_set_byte(b,71,102)) & 0 in
  let _18 = (buf_set_byte(b,72,116)+buf_set_byte(b,73,101)+buf_set_byte(b,74,115)+buf_set_byte(b,75,116)) & 0 in
  let _19 = (buf_set_byte(b,76,61)+buf_set_byte(b,77,54)+buf_set_byte(b,78,47)+buf_set_byte(b,79,54)) & 0 in
  let _20 = (buf_set_byte(b,80,10)) & 0 in
  81 + ((_0+_0+_0+_0+_1+_1+_1+_1+_2+_2+_2+_2+_3+_3+_3+_3+_4+_4+_4+_4+_5) & 0);

effect(mmap)
fn lit_err_usage(b:int) -> int =
  let _0 = (buf_set_byte(b,0,69)+buf_set_byte(b,1,82)+buf_set_byte(b,2,82)+buf_set_byte(b,3,58)) & 0 in
  let _1 = (buf_set_byte(b,4,32)+buf_set_byte(b,5,117)+buf_set_byte(b,6,115)+buf_set_byte(b,7,97)) & 0 in
  let _2 = (buf_set_byte(b,8,103)+buf_set_byte(b,9,101)+buf_set_byte(b,10,10)) & 0 in
  11 + ((_0+_0+_0) & 0);

effect(mmap)
fn lit_err_open(b:int) -> int =
  let _0 = (buf_set_byte(b,0,69)+buf_set_byte(b,1,82)+buf_set_byte(b,2,82)+buf_set_byte(b,3,58)) & 0 in
  let _1 = (buf_set_byte(b,4,32)+buf_set_byte(b,5,109)+buf_set_byte(b,6,105)+buf_set_byte(b,7,115)) & 0 in
  let _2 = (buf_set_byte(b,8,115)+buf_set_byte(b,9,105)+buf_set_byte(b,10,110)+buf_set_byte(b,11,103)) & 0 in
  let _3 = (buf_set_byte(b,12,95)+buf_set_byte(b,13,111)+buf_set_byte(b,14,114)+buf_set_byte(b,15,95)) & 0 in
  let _4 = (buf_set_byte(b,16,98)+buf_set_byte(b,17,97)+buf_set_byte(b,18,100)+buf_set_byte(b,19,95)) & 0 in
  let _5 = (buf_set_byte(b,20,115)+buf_set_byte(b,21,105)+buf_set_byte(b,22,122)+buf_set_byte(b,23,101)) & 0 in
  let _6 = (buf_set_byte(b,24,10)) & 0 in
  25 + ((_0+_0+_0+_0+_1+_1+_1) & 0);

effect(mmap)
fn lit_err_elf(b:int) -> int =
  let _0 = (buf_set_byte(b,0,69)+buf_set_byte(b,1,82)+buf_set_byte(b,2,82)+buf_set_byte(b,3,58)) & 0 in
  let _1 = (buf_set_byte(b,4,32)+buf_set_byte(b,5,101)+buf_set_byte(b,6,108)+buf_set_byte(b,7,102)) & 0 in
  let _2 = (buf_set_byte(b,8,95)+buf_set_byte(b,9,122)+buf_set_byte(b,10,101)+buf_set_byte(b,11,114)) & 0 in
  let _3 = (buf_set_byte(b,12,111)+buf_set_byte(b,13,95)+buf_set_byte(b,14,108)+buf_set_byte(b,15,105)) & 0 in
  let _4 = (buf_set_byte(b,16,98)+buf_set_byte(b,17,99)+buf_set_byte(b,18,95)+buf_set_byte(b,19,102)) & 0 in
  let _5 = (buf_set_byte(b,20,97)+buf_set_byte(b,21,105)+buf_set_byte(b,22,108)+buf_set_byte(b,23,10)) & 0 in
  24 + ((_0+_0+_0+_0+_1+_1) & 0);

effect(mmap)
fn lit_err_child(b:int) -> int =
  let _0 = (buf_set_byte(b,0,69)+buf_set_byte(b,1,82)+buf_set_byte(b,2,82)+buf_set_byte(b,3,58)) & 0 in
  let _1 = (buf_set_byte(b,4,32)+buf_set_byte(b,5,115)+buf_set_byte(b,6,101)+buf_set_byte(b,7,108)) & 0 in
  let _2 = (buf_set_byte(b,8,102)+buf_set_byte(b,9,116)+buf_set_byte(b,10,101)+buf_set_byte(b,11,115)) & 0 in
  let _3 = (buf_set_byte(b,12,116)+buf_set_byte(b,13,95)+buf_set_byte(b,14,102)+buf_set_byte(b,15,97)) & 0 in
  let _4 = (buf_set_byte(b,16,105)+buf_set_byte(b,17,108)+buf_set_byte(b,18,10)) & 0 in
  19 + ((_0+_0+_0+_0+_1) & 0);

effect(mmap)
fn lit_err_tsv(b:int) -> int =
  let _0 = (buf_set_byte(b,0,69)+buf_set_byte(b,1,82)+buf_set_byte(b,2,82)+buf_set_byte(b,3,58)) & 0 in
  let _1 = (buf_set_byte(b,4,32)+buf_set_byte(b,5,99)+buf_set_byte(b,6,111)+buf_set_byte(b,7,118)) & 0 in
  let _2 = (buf_set_byte(b,8,101)+buf_set_byte(b,9,114)+buf_set_byte(b,10,97)+buf_set_byte(b,11,103)) & 0 in
  let _3 = (buf_set_byte(b,12,101)+buf_set_byte(b,13,95)+buf_set_byte(b,14,116)+buf_set_byte(b,15,115)) & 0 in
  let _4 = (buf_set_byte(b,16,118)+buf_set_byte(b,17,95)+buf_set_byte(b,18,102)+buf_set_byte(b,19,97)) & 0 in
  let _5 = (buf_set_byte(b,20,105)+buf_set_byte(b,21,108)+buf_set_byte(b,22,10)) & 0 in
  23 + ((_0+_0+_0+_0+_1+_1) & 0);

effect(mmap)
fn lit_rel_0(b:int) -> int =
  let _0 = (buf_set_byte(b,0,47)+buf_set_byte(b,1,115)+buf_set_byte(b,2,114)+buf_set_byte(b,3,99)) & 0 in
  let _1 = (buf_set_byte(b,4,45)+buf_set_byte(b,5,109)+buf_set_byte(b,6,106)+buf_set_byte(b,7,115)) & 0 in
  let _2 = (buf_set_byte(b,8,45)+buf_set_byte(b,9,103)+buf_set_byte(b,10,101)+buf_set_byte(b,11,111)) & 0 in
  let _3 = (buf_set_byte(b,12,109)+buf_set_byte(b,13,101)+buf_set_byte(b,14,116)+buf_set_byte(b,15,114)) & 0 in
  let _4 = (buf_set_byte(b,16,121)+buf_set_byte(b,17,45)+buf_set_byte(b,18,99)+buf_set_byte(b,19,111)) & 0 in
  let _5 = (buf_set_byte(b,20,114)+buf_set_byte(b,21,101)+buf_set_byte(b,22,47)+buf_set_byte(b,23,103)) & 0 in
  let _6 = (buf_set_byte(b,24,115)+buf_set_byte(b,25,95)+buf_set_byte(b,26,115)+buf_set_byte(b,27,114)) & 0 in
  let _7 = (buf_set_byte(b,28,99)+buf_set_byte(b,29,95)+buf_set_byte(b,30,109)+buf_set_byte(b,31,106)) & 0 in
  let _8 = (buf_set_byte(b,32,115)+buf_set_byte(b,33,95)+buf_set_byte(b,34,103)+buf_set_byte(b,35,101)) & 0 in
  let _9 = (buf_set_byte(b,36,111)+buf_set_byte(b,37,109)+buf_set_byte(b,38,101)+buf_set_byte(b,39,116)) & 0 in
  let _10 = (buf_set_byte(b,40,114)+buf_set_byte(b,41,121)+buf_set_byte(b,42,95)+buf_set_byte(b,43,99)) & 0 in
  let _11 = (buf_set_byte(b,44,111)+buf_set_byte(b,45,114)+buf_set_byte(b,46,101)+buf_set_byte(b,47,46)) & 0 in
  let _12 = (buf_set_byte(b,48,101)+buf_set_byte(b,49,108)+buf_set_byte(b,50,102)+buf_set_byte(b,51,0)) & 0 in
  51 + ((_0+_0+_0+_0+_1+_1+_1+_1+_2+_2+_2+_2+_3) & 0);

effect(mmap)
fn lit_rel_1(b:int) -> int =
  let _0 = (buf_set_byte(b,0,47)+buf_set_byte(b,1,115)+buf_set_byte(b,2,114)+buf_set_byte(b,3,99)) & 0 in
  let _1 = (buf_set_byte(b,4,45)+buf_set_byte(b,5,109)+buf_set_byte(b,6,106)+buf_set_byte(b,7,115)) & 0 in
  let _2 = (buf_set_byte(b,8,45)+buf_set_byte(b,9,99)+buf_set_byte(b,10,117)+buf_set_byte(b,11,114)) & 0 in
  let _3 = (buf_set_byte(b,12,118)+buf_set_byte(b,13,101)+buf_set_byte(b,14,45)+buf_set_byte(b,15,114)) & 0 in
  let _4 = (buf_set_byte(b,16,97)+buf_set_byte(b,17,115)+buf_set_byte(b,18,116)+buf_set_byte(b,19,101)) & 0 in
  let _5 = (buf_set_byte(b,20,114)+buf_set_byte(b,21,45)+buf_set_byte(b,22,99)+buf_set_byte(b,23,111)) & 0 in
  let _6 = (buf_set_byte(b,24,114)+buf_set_byte(b,25,101)+buf_set_byte(b,26,47)+buf_set_byte(b,27,103)) & 0 in
  let _7 = (buf_set_byte(b,28,115)+buf_set_byte(b,29,95)+buf_set_byte(b,30,115)+buf_set_byte(b,31,114)) & 0 in
  let _8 = (buf_set_byte(b,32,99)+buf_set_byte(b,33,95)+buf_set_byte(b,34,109)+buf_set_byte(b,35,106)) & 0 in
  let _9 = (buf_set_byte(b,36,115)+buf_set_byte(b,37,95)+buf_set_byte(b,38,99)+buf_set_byte(b,39,117)) & 0 in
  let _10 = (buf_set_byte(b,40,114)+buf_set_byte(b,41,118)+buf_set_byte(b,42,101)+buf_set_byte(b,43,95)) & 0 in
  let _11 = (buf_set_byte(b,44,114)+buf_set_byte(b,45,97)+buf_set_byte(b,46,115)+buf_set_byte(b,47,116)) & 0 in
  let _12 = (buf_set_byte(b,48,101)+buf_set_byte(b,49,114)+buf_set_byte(b,50,95)+buf_set_byte(b,51,99)) & 0 in
  let _13 = (buf_set_byte(b,52,111)+buf_set_byte(b,53,114)+buf_set_byte(b,54,101)+buf_set_byte(b,55,46)) & 0 in
  let _14 = (buf_set_byte(b,56,101)+buf_set_byte(b,57,108)+buf_set_byte(b,58,102)+buf_set_byte(b,59,0)) & 0 in
  59 + ((_0+_0+_0+_0+_1+_1+_1+_1+_2+_2+_2+_2+_3+_3+_3) & 0);

effect(mmap)
fn lit_rel_2(b:int) -> int =
  let _0 = (buf_set_byte(b,0,47)+buf_set_byte(b,1,115)+buf_set_byte(b,2,114)+buf_set_byte(b,3,99)) & 0 in
  let _1 = (buf_set_byte(b,4,45)+buf_set_byte(b,5,109)+buf_set_byte(b,6,106)+buf_set_byte(b,7,115)) & 0 in
  let _2 = (buf_set_byte(b,8,45)+buf_set_byte(b,9,102)+buf_set_byte(b,10,114)+buf_set_byte(b,11,111)) & 0 in
  let _3 = (buf_set_byte(b,12,110)+buf_set_byte(b,13,116)+buf_set_byte(b,14,101)+buf_set_byte(b,15,110)) & 0 in
  let _4 = (buf_set_byte(b,16,100)+buf_set_byte(b,17,45)+buf_set_byte(b,18,115)+buf_set_byte(b,19,99)) & 0 in
  let _5 = (buf_set_byte(b,20,104)+buf_set_byte(b,21,101)+buf_set_byte(b,22,109)+buf_set_byte(b,23,97)) & 0 in
  let _6 = (buf_set_byte(b,24,45)+buf_set_byte(b,25,99)+buf_set_byte(b,26,111)+buf_set_byte(b,27,114)) & 0 in
  let _7 = (buf_set_byte(b,28,101)+buf_set_byte(b,29,47)+buf_set_byte(b,30,103)+buf_set_byte(b,31,115)) & 0 in
  let _8 = (buf_set_byte(b,32,95)+buf_set_byte(b,33,115)+buf_set_byte(b,34,114)+buf_set_byte(b,35,99)) & 0 in
  let _9 = (buf_set_byte(b,36,95)+buf_set_byte(b,37,109)+buf_set_byte(b,38,106)+buf_set_byte(b,39,115)) & 0 in
  let _10 = (buf_set_byte(b,40,95)+buf_set_byte(b,41,102)+buf_set_byte(b,42,114)+buf_set_byte(b,43,111)) & 0 in
  let _11 = (buf_set_byte(b,44,110)+buf_set_byte(b,45,116)+buf_set_byte(b,46,101)+buf_set_byte(b,47,110)) & 0 in
  let _12 = (buf_set_byte(b,48,100)+buf_set_byte(b,49,95)+buf_set_byte(b,50,115)+buf_set_byte(b,51,99)) & 0 in
  let _13 = (buf_set_byte(b,52,104)+buf_set_byte(b,53,101)+buf_set_byte(b,54,109)+buf_set_byte(b,55,97)) & 0 in
  let _14 = (buf_set_byte(b,56,95)+buf_set_byte(b,57,99)+buf_set_byte(b,58,111)+buf_set_byte(b,59,114)) & 0 in
  let _15 = (buf_set_byte(b,60,101)+buf_set_byte(b,61,46)+buf_set_byte(b,62,101)+buf_set_byte(b,63,108)) & 0 in
  let _16 = (buf_set_byte(b,64,102)+buf_set_byte(b,65,0)) & 0 in
  65 + ((_0+_0+_0+_0+_1+_1+_1+_1+_2+_2+_2+_2+_3+_3+_3+_3+_4) & 0);

effect(mmap)
fn lit_rel_3(b:int) -> int =
  let _0 = (buf_set_byte(b,0,47)+buf_set_byte(b,1,115)+buf_set_byte(b,2,114)+buf_set_byte(b,3,99)) & 0 in
  let _1 = (buf_set_byte(b,4,45)+buf_set_byte(b,5,109)+buf_set_byte(b,6,106)+buf_set_byte(b,7,115)) & 0 in
  let _2 = (buf_set_byte(b,8,45)+buf_set_byte(b,9,112)+buf_set_byte(b,10,97)+buf_set_byte(b,11,114)) & 0 in
  let _3 = (buf_set_byte(b,12,115)+buf_set_byte(b,13,101)+buf_set_byte(b,14,114)+buf_set_byte(b,15,45)) & 0 in
  let _4 = (buf_set_byte(b,16,100)+buf_set_byte(b,17,105)+buf_set_byte(b,18,114)+buf_set_byte(b,19,45)) & 0 in
  let _5 = (buf_set_byte(b,20,99)+buf_set_byte(b,21,111)+buf_set_byte(b,22,114)+buf_set_byte(b,23,101)) & 0 in
  let _6 = (buf_set_byte(b,24,47)+buf_set_byte(b,25,103)+buf_set_byte(b,26,115)+buf_set_byte(b,27,95)) & 0 in
  let _7 = (buf_set_byte(b,28,115)+buf_set_byte(b,29,114)+buf_set_byte(b,30,99)+buf_set_byte(b,31,95)) & 0 in
  let _8 = (buf_set_byte(b,32,109)+buf_set_byte(b,33,106)+buf_set_byte(b,34,115)+buf_set_byte(b,35,95)) & 0 in
  let _9 = (buf_set_byte(b,36,112)+buf_set_byte(b,37,97)+buf_set_byte(b,38,114)+buf_set_byte(b,39,115)) & 0 in
  let _10 = (buf_set_byte(b,40,101)+buf_set_byte(b,41,114)+buf_set_byte(b,42,95)+buf_set_byte(b,43,100)) & 0 in
  let _11 = (buf_set_byte(b,44,105)+buf_set_byte(b,45,114)+buf_set_byte(b,46,95)+buf_set_byte(b,47,99)) & 0 in
  let _12 = (buf_set_byte(b,48,111)+buf_set_byte(b,49,114)+buf_set_byte(b,50,101)+buf_set_byte(b,51,46)) & 0 in
  let _13 = (buf_set_byte(b,52,101)+buf_set_byte(b,53,108)+buf_set_byte(b,54,102)+buf_set_byte(b,55,0)) & 0 in
  55 + ((_0+_0+_0+_0+_1+_1+_1+_1+_2+_2+_2+_2+_3+_3) & 0);

effect(mmap)
fn lit_rel_4(b:int) -> int =
  let _0 = (buf_set_byte(b,0,47)+buf_set_byte(b,1,115)+buf_set_byte(b,2,114)+buf_set_byte(b,3,99)) & 0 in
  let _1 = (buf_set_byte(b,4,45)+buf_set_byte(b,5,109)+buf_set_byte(b,6,106)+buf_set_byte(b,7,115)) & 0 in
  let _2 = (buf_set_byte(b,8,45)+buf_set_byte(b,9,114)+buf_set_byte(b,10,101)+buf_set_byte(b,11,115)) & 0 in
  let _3 = (buf_set_byte(b,12,111)+buf_set_byte(b,13,117)+buf_set_byte(b,14,114)+buf_set_byte(b,15,99)) & 0 in
  let _4 = (buf_set_byte(b,16,101)+buf_set_byte(b,17,45)+buf_set_byte(b,18,98)+buf_set_byte(b,19,117)) & 0 in
  let _5 = (buf_set_byte(b,20,102)+buf_set_byte(b,21,102)+buf_set_byte(b,22,101)+buf_set_byte(b,23,114)) & 0 in
  let _6 = (buf_set_byte(b,24,45)+buf_set_byte(b,25,99)+buf_set_byte(b,26,111)+buf_set_byte(b,27,114)) & 0 in
  let _7 = (buf_set_byte(b,28,101)+buf_set_byte(b,29,47)+buf_set_byte(b,30,103)+buf_set_byte(b,31,115)) & 0 in
  let _8 = (buf_set_byte(b,32,95)+buf_set_byte(b,33,115)+buf_set_byte(b,34,114)+buf_set_byte(b,35,99)) & 0 in
  let _9 = (buf_set_byte(b,36,95)+buf_set_byte(b,37,109)+buf_set_byte(b,38,106)+buf_set_byte(b,39,115)) & 0 in
  let _10 = (buf_set_byte(b,40,95)+buf_set_byte(b,41,114)+buf_set_byte(b,42,101)+buf_set_byte(b,43,115)) & 0 in
  let _11 = (buf_set_byte(b,44,111)+buf_set_byte(b,45,117)+buf_set_byte(b,46,114)+buf_set_byte(b,47,99)) & 0 in
  let _12 = (buf_set_byte(b,48,101)+buf_set_byte(b,49,95)+buf_set_byte(b,50,98)+buf_set_byte(b,51,117)) & 0 in
  let _13 = (buf_set_byte(b,52,102)+buf_set_byte(b,53,102)+buf_set_byte(b,54,101)+buf_set_byte(b,55,114)) & 0 in
  let _14 = (buf_set_byte(b,56,95)+buf_set_byte(b,57,99)+buf_set_byte(b,58,111)+buf_set_byte(b,59,114)) & 0 in
  let _15 = (buf_set_byte(b,60,101)+buf_set_byte(b,61,46)+buf_set_byte(b,62,101)+buf_set_byte(b,63,108)) & 0 in
  let _16 = (buf_set_byte(b,64,102)+buf_set_byte(b,65,0)) & 0 in
  65 + ((_0+_0+_0+_0+_1+_1+_1+_1+_2+_2+_2+_2+_3+_3+_3+_3+_4) & 0);

effect(mmap)
fn lit_rel_5(b:int) -> int =
  let _0 = (buf_set_byte(b,0,47)+buf_set_byte(b,1,115)+buf_set_byte(b,2,114)+buf_set_byte(b,3,99)) & 0 in
  let _1 = (buf_set_byte(b,4,45)+buf_set_byte(b,5,109)+buf_set_byte(b,6,106)+buf_set_byte(b,7,115)) & 0 in
  let _2 = (buf_set_byte(b,8,45)+buf_set_byte(b,9,108)+buf_set_byte(b,10,97)+buf_set_byte(b,11,110)) & 0 in
  let _3 = (buf_set_byte(b,12,103)+buf_set_byte(b,13,45)+buf_set_byte(b,14,109)+buf_set_byte(b,15,97)) & 0 in
  let _4 = (buf_set_byte(b,16,99)+buf_set_byte(b,17,104)+buf_set_byte(b,18,105)+buf_set_byte(b,19,110)) & 0 in
  let _5 = (buf_set_byte(b,20,101)+buf_set_byte(b,21,45)+buf_set_byte(b,22,112)+buf_set_byte(b,23,114)) & 0 in
  let _6 = (buf_set_byte(b,24,111)+buf_set_byte(b,25,111)+buf_set_byte(b,26,102)+buf_set_byte(b,27,45)) & 0 in
  let _7 = (buf_set_byte(b,28,99)+buf_set_byte(b,29,111)+buf_set_byte(b,30,114)+buf_set_byte(b,31,101)) & 0 in
  let _8 = (buf_set_byte(b,32,47)+buf_set_byte(b,33,103)+buf_set_byte(b,34,115)+buf_set_byte(b,35,95)) & 0 in
  let _9 = (buf_set_byte(b,36,115)+buf_set_byte(b,37,114)+buf_set_byte(b,38,99)+buf_set_byte(b,39,95)) & 0 in
  let _10 = (buf_set_byte(b,40,109)+buf_set_byte(b,41,106)+buf_set_byte(b,42,115)+buf_set_byte(b,43,95)) & 0 in
  let _11 = (buf_set_byte(b,44,108)+buf_set_byte(b,45,97)+buf_set_byte(b,46,110)+buf_set_byte(b,47,103)) & 0 in
  let _12 = (buf_set_byte(b,48,95)+buf_set_byte(b,49,109)+buf_set_byte(b,50,97)+buf_set_byte(b,51,99)) & 0 in
  let _13 = (buf_set_byte(b,52,104)+buf_set_byte(b,53,105)+buf_set_byte(b,54,110)+buf_set_byte(b,55,101)) & 0 in
  let _14 = (buf_set_byte(b,56,95)+buf_set_byte(b,57,112)+buf_set_byte(b,58,114)+buf_set_byte(b,59,111)) & 0 in
  let _15 = (buf_set_byte(b,60,111)+buf_set_byte(b,61,102)+buf_set_byte(b,62,95)+buf_set_byte(b,63,99)) & 0 in
  let _16 = (buf_set_byte(b,64,111)+buf_set_byte(b,65,114)+buf_set_byte(b,66,101)+buf_set_byte(b,67,46)) & 0 in
  let _17 = (buf_set_byte(b,68,101)+buf_set_byte(b,69,108)+buf_set_byte(b,70,102)+buf_set_byte(b,71,0)) & 0 in
  71 + ((_0+_0+_0+_0+_1+_1+_1+_1+_2+_2+_2+_2+_3+_3+_3+_3+_4+_4) & 0);

effect(mmap)
fn lit_rel_tsv(b:int) -> int =
  let _0 = (buf_set_byte(b,0,47)+buf_set_byte(b,1,115)+buf_set_byte(b,2,114)+buf_set_byte(b,3,99)) & 0 in
  let _1 = (buf_set_byte(b,4,45)+buf_set_byte(b,5,109)+buf_set_byte(b,6,106)+buf_set_byte(b,7,115)) & 0 in
  let _2 = (buf_set_byte(b,8,45)+buf_set_byte(b,9,115)+buf_set_byte(b,10,117)+buf_set_byte(b,11,112)) & 0 in
  let _3 = (buf_set_byte(b,12,114)+buf_set_byte(b,13,101)+buf_set_byte(b,14,109)+buf_set_byte(b,15,101)) & 0 in
  let _4 = (buf_set_byte(b,16,45)+buf_set_byte(b,17,103)+buf_set_byte(b,18,97)+buf_set_byte(b,19,116)) & 0 in
  let _5 = (buf_set_byte(b,20,101)+buf_set_byte(b,21,47)+buf_set_byte(b,22,67)+buf_set_byte(b,23,79)) & 0 in
  let _6 = (buf_set_byte(b,24,86)+buf_set_byte(b,25,69)+buf_set_byte(b,26,82)+buf_set_byte(b,27,65)) & 0 in
  let _7 = (buf_set_byte(b,28,71)+buf_set_byte(b,29,69)+buf_set_byte(b,30,95)+buf_set_byte(b,31,51)) & 0 in
  let _8 = (buf_set_byte(b,32,49)+buf_set_byte(b,33,95)+buf_set_byte(b,34,51)+buf_set_byte(b,35,49)) & 0 in
  let _9 = (buf_set_byte(b,36,46)+buf_set_byte(b,37,116)+buf_set_byte(b,38,115)+buf_set_byte(b,39,118)) & 0 in
  let _10 = (buf_set_byte(b,40,0)) & 0 in
  40 + ((_0+_0+_0+_0+_1+_1+_1+_1+_2+_2+_2) & 0);

effect(mmap, openat, read, close, fstat)
fn check_elf_zero_libc(path:int, exp_size:int, hdr:int, st:int) -> int =
  let fd = fx_open_ro_nf(path) in
  fd < 0 ? 1 :
  (let fr = fx_fstat(fd, st) in
   let fsize = rd64(st, 48) in
   let n = fx_read(fd, hdr, 2048) in
   let _c = fx_close(fd) in
   (fr < 0 || fsize != exp_size || n < 64) ? (1 + ((_c & 0))) :
   (let magic = rd32(hdr, 0) in
    let cls = buf_byte(hdr, 4) in
    let phoff = rd64(hdr, 32) in
    let phentsz = rd16(hdr, 54) in
    let phnum = rd16(hdr, 56) in
    (magic != 1179403647 || cls != 2 || phentsz != 56 || phnum < 1 || phnum > 16 || phoff + phnum * 56 > n) ? 2 :
    (let bad = iterate(phdr_bad_step, phnum, 0, hdr, phoff) in
     bad != 0 ? 2 : 0)));

effect(mmap)
fn phdr_bad_step(bad:int, i:int, hdr:int, phoff:int) -> int =
  let ptype = rd32(hdr, phoff + i * 56) in
  (ptype == 2 || ptype == 3) ? 1 : bad;

effect(mmap, openat, write, close, proc, exit_group)
fn run_child_selftest(path:int, arg_st:int, argv_buf:int, envp_buf:int, wst:int) -> int =
  let _a0 = wr64(argv_buf, 0, path) in
  let _a1 = wr64(argv_buf, 8, arg_st) in
  let _a2 = wr64(argv_buf, 16, 0) in
  let _e0 = wr64(envp_buf, 0, 0) in
  let pid = fx_fork() + ((_a0 + _a1 + _a2 + _e0) & 0) in
  pid < 0 ? 1 :
  pid == 0 ? (
    let _ev = fx_execve(path, argv_buf, envp_buf) in
    sys_exit(127 + (_ev & 0))
  ) : (
    let _w = fx_wait4(pid, wst) in
    let st = rd32(wst, 0) in
    (_w < 0 || st != 0) ? 1 : 0
  );

effect(mmap, openat, read, close)
fn count_newlines_step(acc:int, i:int, buf:int, n:int) -> int =
  i >= n ? acc : (buf_byte(buf, i) == 10 ? acc + 1 : acc);

effect(mmap, openat, read, close)
fn check_tsv(path:int, buf:int) -> int =
  let fd = fx_open_ro_nf(path) in
  fd < 0 ? 1 :
  (let n = fx_read(fd, buf, 4096) in
   let _c = fx_close(fd) in
   (n <= 0 || n >= 4096) ? (1 + (_c & 0)) :
   (let nl = iterate(count_newlines_step, n, 0, buf, n) in
    nl == 32 ? 0 : 1));

effect(mmap, openat, read, write, close, fstat, proc, exit_group)
fn check_one(idx:int, base:int, blen:int, exp_size:int, m:int) -> int =
  let rel = m + 512 in
  let path = m + 1024 in
  let hdr = m + 2048 in
  let st = m + 4224 in
  let arg_st = m + 4480 in
  let av = m + 4608 in
  let ev = m + 4672 in
  let wst = m + 4736 in
  let rlen =
    idx == 0 ? lit_rel_0(rel) :
    idx == 1 ? lit_rel_1(rel) :
    idx == 2 ? lit_rel_2(rel) :
    idx == 3 ? lit_rel_3(rel) :
    idx == 4 ? lit_rel_4(rel) : lit_rel_5(rel) in
  let _pl = path_join(base, blen, rel, rlen, path) in
  let _as = lit_arg_selftest(arg_st) in
  let cr = check_elf_zero_libc(path, exp_size, hdr, st) + ((_pl + _as) & 0) in
  cr == 1 ? (10 + idx) :
  cr == 2 ? (16 + idx) :
  (run_child_selftest(path, arg_st, av, ev, wst) != 0 ? (20 + idx) : 0);

effect(mmap, openat, read, write, close, fstat, proc, exit_group)
fn run_all(m:int, base:int, blen:int) -> int =
  let c0 = check_one(0, base, blen, 48285, m) in
  c0 != 0 ? c0 :
  (let c1 = check_one(1, base, blen, 51101, m) in
   c1 != 0 ? c1 :
   (let c2 = check_one(2, base, blen, 41805, m) in
    c2 != 0 ? c2 :
    (let c3 = check_one(3, base, blen, 37629, m) in
     c3 != 0 ? c3 :
     (let c4 = check_one(4, base, blen, 51693, m) in
      c4 != 0 ? c4 :
      (let c5 = check_one(5, base, blen, 36685, m) in
       c5 != 0 ? c5 :
       (let rel = m + 512 in
        let path = m + 1024 in
        let tbuf = m + 8192 in
        let rlen = lit_rel_tsv(rel) in
        let _pl = path_join(base, blen, rel, rlen, path) in
        check_tsv(path, tbuf + (_pl & 0)) != 0 ? 30 : 0))))));

effect(mmap, write, openat, read, close, fstat, proc, exit_group)
fn emit_err(m:int, rc:int) -> int =
  let b = m + 12288 in
  let n =
    rc == 2 ? lit_err_usage(b) :
    (rc >= 10 && rc < 16) ? lit_err_open(b) :
    (rc >= 16 && rc < 20) ? lit_err_elf(b) :
    (rc >= 20 && rc < 26) ? lit_err_child(b) : lit_err_tsv(b) in
  let _w = fx_write(2, b, n) in
  rc + (_w & 0);

effect(mmap, write, openat, read, close, fstat, proc, exit_group)
fn main(argc_in:int) -> int =
  let m = sys_mmap_rw(16384) in
  m <= 0 ? sys_exit(1) :
  (let argc = cli_argc() in
   let def_base = m + 0 in
   let def_len = lit_default_base(def_base) in
   argc == 1 ? (
     let rc = run_all(m, def_base, def_len) in
     rc == 0 ? (let n = lit_pass(m + 12288) in let _w = fx_write(1, m + 12288, n) in sys_exit(0 + (_w & 0))) :
     sys_exit(emit_err(m, rc))
   ) :
   (let a1 = cli_argv_ptr(1) in
    (argc == 2 && (eq6(a1,45,45,104,101,108,112)==1 || eq2(a1,45,104)==1)) ?
      (let n = lit_help(m + 12288) in let _w = fx_write(1, m + 12288, n) in sys_exit(0 + (_w & 0))) :
    (argc == 2 && eq11(a1,45,45,115,101,108,102,45,116,101,115,116)==1) ? (
      let rc = run_all(m, def_base, def_len) in
      rc == 0 ? (let n = lit_pass(m + 12288) in let _w = fx_write(1, m + 12288, n) in sys_exit(0 + (_w & 0))) :
      sys_exit(emit_err(m, rc))
    ) :
    (argc == 3 && eq6(a1,45,45,98,97,115,101)==1) ? (
      let b = cli_argv_ptr(2) in
      let bl = cstr_len(b) in
      (bl <= 0 || bl >= 400) ? sys_exit(emit_err(m, 2)) :
      (let rc = run_all(m, b, bl) in
       rc == 0 ? (let n = lit_pass(m + 12288) in let _w = fx_write(1, m + 12288, n) in sys_exit(0 + (_w & 0))) :
       sys_exit(emit_err(m, rc)))
    ) : sys_exit(emit_err(m, 2))));
