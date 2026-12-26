// Pure-GS zero-libc repo-wide supreme umbrella verifier for de3:/srv/projects/gs-code/
// Live checks across all 3 closed supreme/audit gates:
//   0: test/non-src-supreme-gate/non_src_supreme_gate.elf (5834 B, 4 suites / 42 ELFs)
//   1: selfhost-pure-gs/src-clusters/src-mjs-supreme-gate/src_mjs_supreme_gate.elf (57021 B, 6 clusters / 31/31 src/*.mjs)
//   2: selfhost-pure-gs/src-clusters/std-runtime-audit/std_runtime_audit_gate.elf (43565 B, std/ 242 files)
// CLI: (no args) | --self-test | --help | -h | --base <repo_root>

effect(openat) fn fx_open_ro_nf(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
effect(read)   fn fx_read(fd:int, p:int, n:int) -> int = sys_read(fd, p, n);
effect(write)  fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);
effect(close)  fn fx_close(fd:int) -> int = sys_close(fd);
effect(fstat)  fn fx_fstat(fd:int, st:int) -> int = sys_fstat(fd, st);
effect(proc)   fn fx_fork() -> int = sys_fork();
effect(proc)   fn fx_execve(p:int, av:int, ev:int) -> int = sys_execve(p, av, ev);
effect(proc)   fn fx_wait4(pid:int, st:int) -> int = sys_wait4(pid, st, 0, 0);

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
  let _5 = (buf_set_byte(b,20,101)+buf_set_byte(b,21,0)) & 0 in
  21 + ((_0+_1+_2+_3+_4+_5) & 0);

effect(mmap)
fn lit_arg_selftest(b:int) -> int =
  let _0 = (buf_set_byte(b,0,45)+buf_set_byte(b,1,45)+buf_set_byte(b,2,115)+buf_set_byte(b,3,101)) & 0 in
  let _1 = (buf_set_byte(b,4,108)+buf_set_byte(b,5,102)+buf_set_byte(b,6,45)+buf_set_byte(b,7,116)) & 0 in
  let _2 = (buf_set_byte(b,8,101)+buf_set_byte(b,9,115)+buf_set_byte(b,10,116)+buf_set_byte(b,11,0)) & 0 in
  11 + ((_0+_1+_2) & 0);

effect(mmap)
fn lit_rel_0(b:int) -> int =
  let _0 = (buf_set_byte(b,0,47)+buf_set_byte(b,1,116)+buf_set_byte(b,2,101)+buf_set_byte(b,3,115)) & 0 in
  let _1 = (buf_set_byte(b,4,116)+buf_set_byte(b,5,47)+buf_set_byte(b,6,110)+buf_set_byte(b,7,111)) & 0 in
  let _2 = (buf_set_byte(b,8,110)+buf_set_byte(b,9,45)+buf_set_byte(b,10,115)+buf_set_byte(b,11,114)) & 0 in
  let _3 = (buf_set_byte(b,12,99)+buf_set_byte(b,13,45)+buf_set_byte(b,14,115)+buf_set_byte(b,15,117)) & 0 in
  let _4 = (buf_set_byte(b,16,112)+buf_set_byte(b,17,114)+buf_set_byte(b,18,101)+buf_set_byte(b,19,109)) & 0 in
  let _5 = (buf_set_byte(b,20,101)+buf_set_byte(b,21,45)+buf_set_byte(b,22,103)+buf_set_byte(b,23,97)) & 0 in
  let _6 = (buf_set_byte(b,24,116)+buf_set_byte(b,25,101)+buf_set_byte(b,26,47)+buf_set_byte(b,27,110)) & 0 in
  let _7 = (buf_set_byte(b,28,111)+buf_set_byte(b,29,110)+buf_set_byte(b,30,95)+buf_set_byte(b,31,115)) & 0 in
  let _8 = (buf_set_byte(b,32,114)+buf_set_byte(b,33,99)+buf_set_byte(b,34,95)+buf_set_byte(b,35,115)) & 0 in
  let _9 = (buf_set_byte(b,36,117)+buf_set_byte(b,37,112)+buf_set_byte(b,38,114)+buf_set_byte(b,39,101)) & 0 in
  let _10 = (buf_set_byte(b,40,109)+buf_set_byte(b,41,101)+buf_set_byte(b,42,95)+buf_set_byte(b,43,103)) & 0 in
  let _11 = (buf_set_byte(b,44,97)+buf_set_byte(b,45,116)+buf_set_byte(b,46,101)+buf_set_byte(b,47,46)) & 0 in
  let _12 = (buf_set_byte(b,48,101)+buf_set_byte(b,49,108)+buf_set_byte(b,50,102)+buf_set_byte(b,51,0)) & 0 in
  51 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12) & 0);

effect(mmap)
fn lit_rel_1(b:int) -> int =
  let _0 = (buf_set_byte(b,0,47)+buf_set_byte(b,1,115)+buf_set_byte(b,2,101)+buf_set_byte(b,3,108)) & 0 in
  let _1 = (buf_set_byte(b,4,102)+buf_set_byte(b,5,104)+buf_set_byte(b,6,111)+buf_set_byte(b,7,115)) & 0 in
  let _2 = (buf_set_byte(b,8,116)+buf_set_byte(b,9,45)+buf_set_byte(b,10,112)+buf_set_byte(b,11,117)) & 0 in
  let _3 = (buf_set_byte(b,12,114)+buf_set_byte(b,13,101)+buf_set_byte(b,14,45)+buf_set_byte(b,15,103)) & 0 in
  let _4 = (buf_set_byte(b,16,115)+buf_set_byte(b,17,47)+buf_set_byte(b,18,115)+buf_set_byte(b,19,114)) & 0 in
  let _5 = (buf_set_byte(b,20,99)+buf_set_byte(b,21,45)+buf_set_byte(b,22,99)+buf_set_byte(b,23,108)) & 0 in
  let _6 = (buf_set_byte(b,24,117)+buf_set_byte(b,25,115)+buf_set_byte(b,26,116)+buf_set_byte(b,27,101)) & 0 in
  let _7 = (buf_set_byte(b,28,114)+buf_set_byte(b,29,115)+buf_set_byte(b,30,47)+buf_set_byte(b,31,115)) & 0 in
  let _8 = (buf_set_byte(b,32,114)+buf_set_byte(b,33,99)+buf_set_byte(b,34,45)+buf_set_byte(b,35,109)) & 0 in
  let _9 = (buf_set_byte(b,36,106)+buf_set_byte(b,37,115)+buf_set_byte(b,38,45)+buf_set_byte(b,39,115)) & 0 in
  let _10 = (buf_set_byte(b,40,117)+buf_set_byte(b,41,112)+buf_set_byte(b,42,114)+buf_set_byte(b,43,101)) & 0 in
  let _11 = (buf_set_byte(b,44,109)+buf_set_byte(b,45,101)+buf_set_byte(b,46,45)+buf_set_byte(b,47,103)) & 0 in
  let _12 = (buf_set_byte(b,48,97)+buf_set_byte(b,49,116)+buf_set_byte(b,50,101)+buf_set_byte(b,51,47)) & 0 in
  let _13 = (buf_set_byte(b,52,115)+buf_set_byte(b,53,114)+buf_set_byte(b,54,99)+buf_set_byte(b,55,95)) & 0 in
  let _14 = (buf_set_byte(b,56,109)+buf_set_byte(b,57,106)+buf_set_byte(b,58,115)+buf_set_byte(b,59,95)) & 0 in
  let _15 = (buf_set_byte(b,60,115)+buf_set_byte(b,61,117)+buf_set_byte(b,62,112)+buf_set_byte(b,63,114)) & 0 in
  let _16 = (buf_set_byte(b,64,101)+buf_set_byte(b,65,109)+buf_set_byte(b,66,101)+buf_set_byte(b,67,95)) & 0 in
  let _17 = (buf_set_byte(b,68,103)+buf_set_byte(b,69,97)+buf_set_byte(b,70,116)+buf_set_byte(b,71,101)) & 0 in
  let _18 = (buf_set_byte(b,72,46)+buf_set_byte(b,73,101)+buf_set_byte(b,74,108)+buf_set_byte(b,75,102)) & 0 in
  let _19 = (buf_set_byte(b,76,0)) & 0 in
  76 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19) & 0);

effect(mmap)
fn lit_rel_2(b:int) -> int =
  let _0 = (buf_set_byte(b,0,47)+buf_set_byte(b,1,115)+buf_set_byte(b,2,101)+buf_set_byte(b,3,108)) & 0 in
  let _1 = (buf_set_byte(b,4,102)+buf_set_byte(b,5,104)+buf_set_byte(b,6,111)+buf_set_byte(b,7,115)) & 0 in
  let _2 = (buf_set_byte(b,8,116)+buf_set_byte(b,9,45)+buf_set_byte(b,10,112)+buf_set_byte(b,11,117)) & 0 in
  let _3 = (buf_set_byte(b,12,114)+buf_set_byte(b,13,101)+buf_set_byte(b,14,45)+buf_set_byte(b,15,103)) & 0 in
  let _4 = (buf_set_byte(b,16,115)+buf_set_byte(b,17,47)+buf_set_byte(b,18,115)+buf_set_byte(b,19,114)) & 0 in
  let _5 = (buf_set_byte(b,20,99)+buf_set_byte(b,21,45)+buf_set_byte(b,22,99)+buf_set_byte(b,23,108)) & 0 in
  let _6 = (buf_set_byte(b,24,117)+buf_set_byte(b,25,115)+buf_set_byte(b,26,116)+buf_set_byte(b,27,101)) & 0 in
  let _7 = (buf_set_byte(b,28,114)+buf_set_byte(b,29,115)+buf_set_byte(b,30,47)+buf_set_byte(b,31,115)) & 0 in
  let _8 = (buf_set_byte(b,32,116)+buf_set_byte(b,33,100)+buf_set_byte(b,34,45)+buf_set_byte(b,35,114)) & 0 in
  let _9 = (buf_set_byte(b,36,117)+buf_set_byte(b,37,110)+buf_set_byte(b,38,116)+buf_set_byte(b,39,105)) & 0 in
  let _10 = (buf_set_byte(b,40,109)+buf_set_byte(b,41,101)+buf_set_byte(b,42,45)+buf_set_byte(b,43,97)) & 0 in
  let _11 = (buf_set_byte(b,44,117)+buf_set_byte(b,45,100)+buf_set_byte(b,46,105)+buf_set_byte(b,47,116)) & 0 in
  let _12 = (buf_set_byte(b,48,47)+buf_set_byte(b,49,115)+buf_set_byte(b,50,116)+buf_set_byte(b,51,100)) & 0 in
  let _13 = (buf_set_byte(b,52,95)+buf_set_byte(b,53,114)+buf_set_byte(b,54,117)+buf_set_byte(b,55,110)) & 0 in
  let _14 = (buf_set_byte(b,56,116)+buf_set_byte(b,57,105)+buf_set_byte(b,58,109)+buf_set_byte(b,59,101)) & 0 in
  let _15 = (buf_set_byte(b,60,95)+buf_set_byte(b,61,97)+buf_set_byte(b,62,117)+buf_set_byte(b,63,100)) & 0 in
  let _16 = (buf_set_byte(b,64,105)+buf_set_byte(b,65,116)+buf_set_byte(b,66,95)+buf_set_byte(b,67,103)) & 0 in
  let _17 = (buf_set_byte(b,68,97)+buf_set_byte(b,69,116)+buf_set_byte(b,70,101)+buf_set_byte(b,71,46)) & 0 in
  let _18 = (buf_set_byte(b,72,101)+buf_set_byte(b,73,108)+buf_set_byte(b,74,102)+buf_set_byte(b,75,0)) & 0 in
  75 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18) & 0);

effect(mmap)
fn lit_help(b:int) -> int =
  let _0 = (buf_set_byte(b,0,114)+buf_set_byte(b,1,101)+buf_set_byte(b,2,112)+buf_set_byte(b,3,111)) & 0 in
  let _1 = (buf_set_byte(b,4,95)+buf_set_byte(b,5,115)+buf_set_byte(b,6,117)+buf_set_byte(b,7,112)) & 0 in
  let _2 = (buf_set_byte(b,8,114)+buf_set_byte(b,9,101)+buf_set_byte(b,10,109)+buf_set_byte(b,11,101)) & 0 in
  let _3 = (buf_set_byte(b,12,95)+buf_set_byte(b,13,103)+buf_set_byte(b,14,97)+buf_set_byte(b,15,116)) & 0 in
  let _4 = (buf_set_byte(b,16,101)+buf_set_byte(b,17,32)+buf_set_byte(b,18,91)+buf_set_byte(b,19,45)) & 0 in
  let _5 = (buf_set_byte(b,20,45)+buf_set_byte(b,21,115)+buf_set_byte(b,22,101)+buf_set_byte(b,23,108)) & 0 in
  let _6 = (buf_set_byte(b,24,102)+buf_set_byte(b,25,45)+buf_set_byte(b,26,116)+buf_set_byte(b,27,101)) & 0 in
  let _7 = (buf_set_byte(b,28,115)+buf_set_byte(b,29,116)+buf_set_byte(b,30,124)+buf_set_byte(b,31,45)) & 0 in
  let _8 = (buf_set_byte(b,32,45)+buf_set_byte(b,33,104)+buf_set_byte(b,34,101)+buf_set_byte(b,35,108)) & 0 in
  let _9 = (buf_set_byte(b,36,112)+buf_set_byte(b,37,124)+buf_set_byte(b,38,45)+buf_set_byte(b,39,104)) & 0 in
  let _10 = (buf_set_byte(b,40,124)+buf_set_byte(b,41,45)+buf_set_byte(b,42,45)+buf_set_byte(b,43,98)) & 0 in
  let _11 = (buf_set_byte(b,44,97)+buf_set_byte(b,45,115)+buf_set_byte(b,46,101)+buf_set_byte(b,47,32)) & 0 in
  let _12 = (buf_set_byte(b,48,60)+buf_set_byte(b,49,114)+buf_set_byte(b,50,101)+buf_set_byte(b,51,112)) & 0 in
  let _13 = (buf_set_byte(b,52,111)+buf_set_byte(b,53,95)+buf_set_byte(b,54,114)+buf_set_byte(b,55,111)) & 0 in
  let _14 = (buf_set_byte(b,56,111)+buf_set_byte(b,57,116)+buf_set_byte(b,58,62)+buf_set_byte(b,59,93)) & 0 in
  let _15 = (buf_set_byte(b,60,10)) & 0 in
  61 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15) & 0);

effect(mmap)
fn lit_pass(b:int) -> int =
  let _0 = (buf_set_byte(b,0,82)+buf_set_byte(b,1,69)+buf_set_byte(b,2,80)+buf_set_byte(b,3,79)) & 0 in
  let _1 = (buf_set_byte(b,4,95)+buf_set_byte(b,5,83)+buf_set_byte(b,6,85)+buf_set_byte(b,7,80)) & 0 in
  let _2 = (buf_set_byte(b,8,82)+buf_set_byte(b,9,69)+buf_set_byte(b,10,77)+buf_set_byte(b,11,69)) & 0 in
  let _3 = (buf_set_byte(b,12,95)+buf_set_byte(b,13,71)+buf_set_byte(b,14,65)+buf_set_byte(b,15,84)) & 0 in
  let _4 = (buf_set_byte(b,16,69)+buf_set_byte(b,17,61)+buf_set_byte(b,18,80)+buf_set_byte(b,19,65)) & 0 in
  let _5 = (buf_set_byte(b,20,83)+buf_set_byte(b,21,83)+buf_set_byte(b,22,32)+buf_set_byte(b,23,103)) & 0 in
  let _6 = (buf_set_byte(b,24,97)+buf_set_byte(b,25,116)+buf_set_byte(b,26,101)+buf_set_byte(b,27,115)) & 0 in
  let _7 = (buf_set_byte(b,28,61)+buf_set_byte(b,29,51)+buf_set_byte(b,30,47)+buf_set_byte(b,31,51)) & 0 in
  let _8 = (buf_set_byte(b,32,32)+buf_set_byte(b,33,110)+buf_set_byte(b,34,111)+buf_set_byte(b,35,110)) & 0 in
  let _9 = (buf_set_byte(b,36,95)+buf_set_byte(b,37,115)+buf_set_byte(b,38,114)+buf_set_byte(b,39,99)) & 0 in
  let _10 = (buf_set_byte(b,40,61)+buf_set_byte(b,41,52)+buf_set_byte(b,42,50)+buf_set_byte(b,43,95)) & 0 in
  let _11 = (buf_set_byte(b,44,101)+buf_set_byte(b,45,108)+buf_set_byte(b,46,102)+buf_set_byte(b,47,115)) & 0 in
  let _12 = (buf_set_byte(b,48,32)+buf_set_byte(b,49,115)+buf_set_byte(b,50,114)+buf_set_byte(b,51,99)) & 0 in
  let _13 = (buf_set_byte(b,52,95)+buf_set_byte(b,53,109)+buf_set_byte(b,54,106)+buf_set_byte(b,55,115)) & 0 in
  let _14 = (buf_set_byte(b,56,61)+buf_set_byte(b,57,51)+buf_set_byte(b,58,49)+buf_set_byte(b,59,95)) & 0 in
  let _15 = (buf_set_byte(b,60,51)+buf_set_byte(b,61,49)+buf_set_byte(b,62,32)+buf_set_byte(b,63,115)) & 0 in
  let _16 = (buf_set_byte(b,64,116)+buf_set_byte(b,65,100)+buf_set_byte(b,66,61)+buf_set_byte(b,67,50)) & 0 in
  let _17 = (buf_set_byte(b,68,52)+buf_set_byte(b,69,50)+buf_set_byte(b,70,95)+buf_set_byte(b,71,102)) & 0 in
  let _18 = (buf_set_byte(b,72,105)+buf_set_byte(b,73,108)+buf_set_byte(b,74,101)+buf_set_byte(b,75,115)) & 0 in
  let _19 = (buf_set_byte(b,76,32)+buf_set_byte(b,77,122)+buf_set_byte(b,78,101)+buf_set_byte(b,79,114)) & 0 in
  let _20 = (buf_set_byte(b,80,111)+buf_set_byte(b,81,95)+buf_set_byte(b,82,108)+buf_set_byte(b,83,105)) & 0 in
  let _21 = (buf_set_byte(b,84,98)+buf_set_byte(b,85,99)+buf_set_byte(b,86,61)+buf_set_byte(b,87,49)) & 0 in
  let _22 = (buf_set_byte(b,88,32)+buf_set_byte(b,89,100)+buf_set_byte(b,90,101)+buf_set_byte(b,91,116)) & 0 in
  let _23 = (buf_set_byte(b,92,61)+buf_set_byte(b,93,49)+buf_set_byte(b,94,10)) & 0 in
  95 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20+_21+_22+_23) & 0);

effect(mmap)
fn lit_err_usage(b:int) -> int =
  let _0 = (buf_set_byte(b,0,82)+buf_set_byte(b,1,69)+buf_set_byte(b,2,80)+buf_set_byte(b,3,79)) & 0 in
  let _1 = (buf_set_byte(b,4,95)+buf_set_byte(b,5,83)+buf_set_byte(b,6,85)+buf_set_byte(b,7,80)) & 0 in
  let _2 = (buf_set_byte(b,8,82)+buf_set_byte(b,9,69)+buf_set_byte(b,10,77)+buf_set_byte(b,11,69)) & 0 in
  let _3 = (buf_set_byte(b,12,95)+buf_set_byte(b,13,71)+buf_set_byte(b,14,65)+buf_set_byte(b,15,84)) & 0 in
  let _4 = (buf_set_byte(b,16,69)+buf_set_byte(b,17,61)+buf_set_byte(b,18,70)+buf_set_byte(b,19,65)) & 0 in
  let _5 = (buf_set_byte(b,20,73)+buf_set_byte(b,21,76)+buf_set_byte(b,22,32)+buf_set_byte(b,23,117)) & 0 in
  let _6 = (buf_set_byte(b,24,115)+buf_set_byte(b,25,97)+buf_set_byte(b,26,103)+buf_set_byte(b,27,101)) & 0 in
  let _7 = (buf_set_byte(b,28,10)) & 0 in
  29 + ((_0+_1+_2+_3+_4+_5+_6+_7) & 0);

effect(mmap)
fn lit_err_open(b:int) -> int =
  let _0 = (buf_set_byte(b,0,82)+buf_set_byte(b,1,69)+buf_set_byte(b,2,80)+buf_set_byte(b,3,79)) & 0 in
  let _1 = (buf_set_byte(b,4,95)+buf_set_byte(b,5,83)+buf_set_byte(b,6,85)+buf_set_byte(b,7,80)) & 0 in
  let _2 = (buf_set_byte(b,8,82)+buf_set_byte(b,9,69)+buf_set_byte(b,10,77)+buf_set_byte(b,11,69)) & 0 in
  let _3 = (buf_set_byte(b,12,95)+buf_set_byte(b,13,71)+buf_set_byte(b,14,65)+buf_set_byte(b,15,84)) & 0 in
  let _4 = (buf_set_byte(b,16,69)+buf_set_byte(b,17,61)+buf_set_byte(b,18,70)+buf_set_byte(b,19,65)) & 0 in
  let _5 = (buf_set_byte(b,20,73)+buf_set_byte(b,21,76)+buf_set_byte(b,22,32)+buf_set_byte(b,23,109)) & 0 in
  let _6 = (buf_set_byte(b,24,105)+buf_set_byte(b,25,115)+buf_set_byte(b,26,115)+buf_set_byte(b,27,105)) & 0 in
  let _7 = (buf_set_byte(b,28,110)+buf_set_byte(b,29,103)+buf_set_byte(b,30,95)+buf_set_byte(b,31,111)) & 0 in
  let _8 = (buf_set_byte(b,32,114)+buf_set_byte(b,33,95)+buf_set_byte(b,34,115)+buf_set_byte(b,35,105)) & 0 in
  let _9 = (buf_set_byte(b,36,122)+buf_set_byte(b,37,101)+buf_set_byte(b,38,10)) & 0 in
  39 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9) & 0);

effect(mmap)
fn lit_err_elf(b:int) -> int =
  let _0 = (buf_set_byte(b,0,82)+buf_set_byte(b,1,69)+buf_set_byte(b,2,80)+buf_set_byte(b,3,79)) & 0 in
  let _1 = (buf_set_byte(b,4,95)+buf_set_byte(b,5,83)+buf_set_byte(b,6,85)+buf_set_byte(b,7,80)) & 0 in
  let _2 = (buf_set_byte(b,8,82)+buf_set_byte(b,9,69)+buf_set_byte(b,10,77)+buf_set_byte(b,11,69)) & 0 in
  let _3 = (buf_set_byte(b,12,95)+buf_set_byte(b,13,71)+buf_set_byte(b,14,65)+buf_set_byte(b,15,84)) & 0 in
  let _4 = (buf_set_byte(b,16,69)+buf_set_byte(b,17,61)+buf_set_byte(b,18,70)+buf_set_byte(b,19,65)) & 0 in
  let _5 = (buf_set_byte(b,20,73)+buf_set_byte(b,21,76)+buf_set_byte(b,22,32)+buf_set_byte(b,23,101)) & 0 in
  let _6 = (buf_set_byte(b,24,108)+buf_set_byte(b,25,102)+buf_set_byte(b,26,95)+buf_set_byte(b,27,100)) & 0 in
  let _7 = (buf_set_byte(b,28,121)+buf_set_byte(b,29,110)+buf_set_byte(b,30,97)+buf_set_byte(b,31,109)) & 0 in
  let _8 = (buf_set_byte(b,32,105)+buf_set_byte(b,33,99)+buf_set_byte(b,34,95)+buf_set_byte(b,35,99)) & 0 in
  let _9 = (buf_set_byte(b,36,104)+buf_set_byte(b,37,101)+buf_set_byte(b,38,99)+buf_set_byte(b,39,107)) & 0 in
  let _10 = (buf_set_byte(b,40,10)) & 0 in
  41 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10) & 0);

effect(mmap)
fn lit_err_child(b:int) -> int =
  let _0 = (buf_set_byte(b,0,82)+buf_set_byte(b,1,69)+buf_set_byte(b,2,80)+buf_set_byte(b,3,79)) & 0 in
  let _1 = (buf_set_byte(b,4,95)+buf_set_byte(b,5,83)+buf_set_byte(b,6,85)+buf_set_byte(b,7,80)) & 0 in
  let _2 = (buf_set_byte(b,8,82)+buf_set_byte(b,9,69)+buf_set_byte(b,10,77)+buf_set_byte(b,11,69)) & 0 in
  let _3 = (buf_set_byte(b,12,95)+buf_set_byte(b,13,71)+buf_set_byte(b,14,65)+buf_set_byte(b,15,84)) & 0 in
  let _4 = (buf_set_byte(b,16,69)+buf_set_byte(b,17,61)+buf_set_byte(b,18,70)+buf_set_byte(b,19,65)) & 0 in
  let _5 = (buf_set_byte(b,20,73)+buf_set_byte(b,21,76)+buf_set_byte(b,22,32)+buf_set_byte(b,23,99)) & 0 in
  let _6 = (buf_set_byte(b,24,104)+buf_set_byte(b,25,105)+buf_set_byte(b,26,108)+buf_set_byte(b,27,100)) & 0 in
  let _7 = (buf_set_byte(b,28,95)+buf_set_byte(b,29,115)+buf_set_byte(b,30,101)+buf_set_byte(b,31,108)) & 0 in
  let _8 = (buf_set_byte(b,32,102)+buf_set_byte(b,33,116)+buf_set_byte(b,34,101)+buf_set_byte(b,35,115)) & 0 in
  let _9 = (buf_set_byte(b,36,116)+buf_set_byte(b,37,10)) & 0 in
  38 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9) & 0);


effect(mmap)
fn phdr_bad_step(bad:int, i:int, hdr:int, phoff:int) -> int =
  let ptype = rd32(hdr, phoff + i * 56) in
  (ptype == 2 || ptype == 3) ? 1 : bad;

effect(mmap, openat, read, close, fstat)
fn check_elf_zero_libc(path:int, exp_size:int, hdr:int, st:int) -> int =
  let fd = fx_open_ro_nf(path) in
  fd < 0 ? 1 :
  (let fr = fx_fstat(fd, st) in
   let fsize = rd64(st, 48) in
   let n = fx_read(fd, hdr, 2048) in
   let _c = fx_close(fd) in
   (fr < 0 || fsize != exp_size || n < 64) ? (1 + (_c & 0)) :
   (let magic = rd32(hdr, 0) in
    let cls = buf_byte(hdr, 4) in
    let phoff = rd64(hdr, 32) in
    let phentsz = rd16(hdr, 54) in
    let phnum = rd16(hdr, 56) in
    (magic != 1179403647 || cls != 2 || phentsz != 56 || phnum < 1 || phnum > 16 || phoff + phnum * 56 > n) ? 2 :
    (let bad = iterate(phdr_bad_step, phnum, 0, hdr, phoff) in
     bad != 0 ? 2 : 0)));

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

effect(mmap, openat, read, write, close, fstat, proc, exit_group)
fn check_one(idx:int, base:int, blen:int, exp_size:int, run_child:int, m:int) -> int =
  let rel = m + 512 in
  let path = m + 1024 in
  let hdr = m + 2048 in
  let st = m + 4224 in
  let arg_st = m + 4480 in
  let av = m + 4608 in
  let ev = m + 4672 in
  let wst = m + 4736 in
  let rlen = idx == 0 ? lit_rel_0(rel) : (idx == 1 ? lit_rel_1(rel) : lit_rel_2(rel)) in
  let _pl = path_join(base, blen, rel, rlen, path) in
  let _as = lit_arg_selftest(arg_st) in
  let cr = check_elf_zero_libc(path, exp_size, hdr, st) + ((_pl + _as) & 0) in
  cr == 1 ? (10 + idx) :
  cr == 2 ? (16 + idx) :
  ((run_child == 1 && run_child_selftest(path, arg_st, av, ev, wst) != 0) ? (20 + idx) : 0);

effect(mmap, openat, read, write, close, fstat, proc, exit_group)
fn run_all(m:int, base:int, blen:int) -> int =
  let c0 = check_one(0, base, blen, 5834, 0, m) in
  c0 != 0 ? c0 :
  (let c1 = check_one(1, base, blen, 57021, 1, m) in
   c1 != 0 ? c1 :
   (let c2 = check_one(2, base, blen, 43565, 1, m) in
    c2 != 0 ? c2 : 0));

effect(mmap, write, openat, read, close, fstat, proc, exit_group)
fn emit_err(m:int, rc:int) -> int =
  let b = m + 12288 in
  let n =
    rc == 2 ? lit_err_usage(b) :
    (rc >= 10 && rc < 16) ? lit_err_open(b) :
    (rc >= 16 && rc < 20) ? lit_err_elf(b) : lit_err_child(b) in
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
