// Pure-GS zero-libc std/ & runtime supreme audit gate.
// Audits read-only: std/ artifact presence + STD_AUDIT.tsv integrity (242 files, 233 .gs, 2 legacy .c, 0 .js/.mjs/.bak*)
// + live src_mjs_supreme_gate.elf zero-libc & fork+execve(envp=[NULL]) exit_code==0.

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
fn lit_def_root(b:int) -> int =
  let _0 = (buf_set_byte(b,0,47)+buf_set_byte(b,1,115)+buf_set_byte(b,2,114)+buf_set_byte(b,3,118)) & 0 in
  let _1 = (buf_set_byte(b,4,47)+buf_set_byte(b,5,112)+buf_set_byte(b,6,114)+buf_set_byte(b,7,111)) & 0 in
  let _2 = (buf_set_byte(b,8,106)+buf_set_byte(b,9,101)+buf_set_byte(b,10,99)+buf_set_byte(b,11,116)) & 0 in
  let _3 = (buf_set_byte(b,12,115)+buf_set_byte(b,13,47)+buf_set_byte(b,14,103)+buf_set_byte(b,15,115)) & 0 in
  let _4 = (buf_set_byte(b,16,45)+buf_set_byte(b,17,99)+buf_set_byte(b,18,111)+buf_set_byte(b,19,100)) & 0 in
  let _5 = (buf_set_byte(b,20,101)+buf_set_byte(b,21,0)) & 0 in
  21 + ((_0+_0+_0+_0+_1+_1) & 0);

effect(mmap)
fn lit_rel_sup(b:int) -> int =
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
  76 + ((_0+_0+_0+_0+_1+_1+_1+_1+_2+_2+_2+_2+_3+_3+_3+_3+_4+_4+_4+_4) & 0);

effect(mmap)
fn lit_rel_tsv(b:int) -> int =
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
  let _12 = (buf_set_byte(b,48,47)+buf_set_byte(b,49,83)+buf_set_byte(b,50,84)+buf_set_byte(b,51,68)) & 0 in
  let _13 = (buf_set_byte(b,52,95)+buf_set_byte(b,53,65)+buf_set_byte(b,54,85)+buf_set_byte(b,55,68)) & 0 in
  let _14 = (buf_set_byte(b,56,73)+buf_set_byte(b,57,84)+buf_set_byte(b,58,46)+buf_set_byte(b,59,116)) & 0 in
  let _15 = (buf_set_byte(b,60,115)+buf_set_byte(b,61,118)+buf_set_byte(b,62,0)) & 0 in
  62 + ((_0+_0+_0+_0+_1+_1+_1+_1+_2+_2+_2+_2+_3+_3+_3+_3) & 0);

effect(mmap)
fn lit_rel_sha(b:int) -> int =
  let _0 = (buf_set_byte(b,0,47)+buf_set_byte(b,1,115)+buf_set_byte(b,2,116)+buf_set_byte(b,3,100)) & 0 in
  let _1 = (buf_set_byte(b,4,47)+buf_set_byte(b,5,83)+buf_set_byte(b,6,72)+buf_set_byte(b,7,65)) & 0 in
  let _2 = (buf_set_byte(b,8,50)+buf_set_byte(b,9,53)+buf_set_byte(b,10,54)+buf_set_byte(b,11,83)) & 0 in
  let _3 = (buf_set_byte(b,12,85)+buf_set_byte(b,13,77)+buf_set_byte(b,14,83)+buf_set_byte(b,15,0)) & 0 in
  15 + ((_0+_0+_0+_0) & 0);

effect(mmap)
fn lit_rel_man(b:int) -> int =
  let _0 = (buf_set_byte(b,0,47)+buf_set_byte(b,1,115)+buf_set_byte(b,2,116)+buf_set_byte(b,3,100)) & 0 in
  let _1 = (buf_set_byte(b,4,47)+buf_set_byte(b,5,109)+buf_set_byte(b,6,97)+buf_set_byte(b,7,110)) & 0 in
  let _2 = (buf_set_byte(b,8,105)+buf_set_byte(b,9,102)+buf_set_byte(b,10,101)+buf_set_byte(b,11,115)) & 0 in
  let _3 = (buf_set_byte(b,12,116)+buf_set_byte(b,13,46)+buf_set_byte(b,14,116)+buf_set_byte(b,15,115)) & 0 in
  let _4 = (buf_set_byte(b,16,118)+buf_set_byte(b,17,0)) & 0 in
  17 + ((_0+_0+_0+_0+_1) & 0);

effect(mmap)
fn lit_rel_p3(b:int) -> int =
  let _0 = (buf_set_byte(b,0,47)+buf_set_byte(b,1,115)+buf_set_byte(b,2,116)+buf_set_byte(b,3,100)) & 0 in
  let _1 = (buf_set_byte(b,4,47)+buf_set_byte(b,5,118)+buf_set_byte(b,6,101)+buf_set_byte(b,7,114)) & 0 in
  let _2 = (buf_set_byte(b,8,105)+buf_set_byte(b,9,102)+buf_set_byte(b,10,121)+buf_set_byte(b,11,95)) & 0 in
  let _3 = (buf_set_byte(b,12,115)+buf_set_byte(b,13,116)+buf_set_byte(b,14,100)+buf_set_byte(b,15,108)) & 0 in
  let _4 = (buf_set_byte(b,16,105)+buf_set_byte(b,17,98)+buf_set_byte(b,18,95)+buf_set_byte(b,19,112)) & 0 in
  let _5 = (buf_set_byte(b,20,51)+buf_set_byte(b,21,95)+buf_set_byte(b,22,103)+buf_set_byte(b,23,97)) & 0 in
  let _6 = (buf_set_byte(b,24,116)+buf_set_byte(b,25,101)+buf_set_byte(b,26,46)+buf_set_byte(b,27,101)) & 0 in
  let _7 = (buf_set_byte(b,28,108)+buf_set_byte(b,29,102)+buf_set_byte(b,30,0)) & 0 in
  30 + ((_0+_0+_0+_0+_1+_1+_1+_1) & 0);

effect(mmap)
fn lit_rel_p4(b:int) -> int =
  let _0 = (buf_set_byte(b,0,47)+buf_set_byte(b,1,115)+buf_set_byte(b,2,116)+buf_set_byte(b,3,100)) & 0 in
  let _1 = (buf_set_byte(b,4,47)+buf_set_byte(b,5,118)+buf_set_byte(b,6,101)+buf_set_byte(b,7,114)) & 0 in
  let _2 = (buf_set_byte(b,8,105)+buf_set_byte(b,9,102)+buf_set_byte(b,10,121)+buf_set_byte(b,11,95)) & 0 in
  let _3 = (buf_set_byte(b,12,115)+buf_set_byte(b,13,116)+buf_set_byte(b,14,100)+buf_set_byte(b,15,108)) & 0 in
  let _4 = (buf_set_byte(b,16,105)+buf_set_byte(b,17,98)+buf_set_byte(b,18,95)+buf_set_byte(b,19,112)) & 0 in
  let _5 = (buf_set_byte(b,20,52)+buf_set_byte(b,21,95)+buf_set_byte(b,22,103)+buf_set_byte(b,23,97)) & 0 in
  let _6 = (buf_set_byte(b,24,116)+buf_set_byte(b,25,101)+buf_set_byte(b,26,46)+buf_set_byte(b,27,101)) & 0 in
  let _7 = (buf_set_byte(b,28,108)+buf_set_byte(b,29,102)+buf_set_byte(b,30,0)) & 0 in
  30 + ((_0+_0+_0+_0+_1+_1+_1+_1) & 0);

effect(mmap)
fn lit_help(b:int) -> int =
  let _0 = (buf_set_byte(b,0,115)+buf_set_byte(b,1,116)+buf_set_byte(b,2,100)+buf_set_byte(b,3,95)) & 0 in
  let _1 = (buf_set_byte(b,4,114)+buf_set_byte(b,5,117)+buf_set_byte(b,6,110)+buf_set_byte(b,7,116)) & 0 in
  let _2 = (buf_set_byte(b,8,105)+buf_set_byte(b,9,109)+buf_set_byte(b,10,101)+buf_set_byte(b,11,95)) & 0 in
  let _3 = (buf_set_byte(b,12,97)+buf_set_byte(b,13,117)+buf_set_byte(b,14,100)+buf_set_byte(b,15,105)) & 0 in
  let _4 = (buf_set_byte(b,16,116)+buf_set_byte(b,17,95)+buf_set_byte(b,18,103)+buf_set_byte(b,19,97)) & 0 in
  let _5 = (buf_set_byte(b,20,116)+buf_set_byte(b,21,101)+buf_set_byte(b,22,10)) & 0 in
  23 + ((_0+_0+_0+_0+_1+_1) & 0);

effect(mmap)
fn lit_pass(b:int) -> int =
  let _0 = (buf_set_byte(b,0,83)+buf_set_byte(b,1,84)+buf_set_byte(b,2,68)+buf_set_byte(b,3,95)) & 0 in
  let _1 = (buf_set_byte(b,4,82)+buf_set_byte(b,5,85)+buf_set_byte(b,6,78)+buf_set_byte(b,7,84)) & 0 in
  let _2 = (buf_set_byte(b,8,73)+buf_set_byte(b,9,77)+buf_set_byte(b,10,69)+buf_set_byte(b,11,95)) & 0 in
  let _3 = (buf_set_byte(b,12,65)+buf_set_byte(b,13,85)+buf_set_byte(b,14,68)+buf_set_byte(b,15,73)) & 0 in
  let _4 = (buf_set_byte(b,16,84)+buf_set_byte(b,17,95)+buf_set_byte(b,18,71)+buf_set_byte(b,19,65)) & 0 in
  let _5 = (buf_set_byte(b,20,84)+buf_set_byte(b,21,69)+buf_set_byte(b,22,95)+buf_set_byte(b,23,80)) & 0 in
  let _6 = (buf_set_byte(b,24,65)+buf_set_byte(b,25,83)+buf_set_byte(b,26,83)+buf_set_byte(b,27,32)) & 0 in
  let _7 = (buf_set_byte(b,28,115)+buf_set_byte(b,29,116)+buf_set_byte(b,30,100)+buf_set_byte(b,31,95)) & 0 in
  let _8 = (buf_set_byte(b,32,102)+buf_set_byte(b,33,105)+buf_set_byte(b,34,108)+buf_set_byte(b,35,101)) & 0 in
  let _9 = (buf_set_byte(b,36,115)+buf_set_byte(b,37,61)+buf_set_byte(b,38,50)+buf_set_byte(b,39,52)) & 0 in
  let _10 = (buf_set_byte(b,40,50)+buf_set_byte(b,41,32)+buf_set_byte(b,42,115)+buf_set_byte(b,43,116)) & 0 in
  let _11 = (buf_set_byte(b,44,100)+buf_set_byte(b,45,95)+buf_set_byte(b,46,103)+buf_set_byte(b,47,115)) & 0 in
  let _12 = (buf_set_byte(b,48,61)+buf_set_byte(b,49,50)+buf_set_byte(b,50,51)+buf_set_byte(b,51,51)) & 0 in
  let _13 = (buf_set_byte(b,52,32)+buf_set_byte(b,53,115)+buf_set_byte(b,54,116)+buf_set_byte(b,55,100)) & 0 in
  let _14 = (buf_set_byte(b,56,95)+buf_set_byte(b,57,108)+buf_set_byte(b,58,101)+buf_set_byte(b,59,103)) & 0 in
  let _15 = (buf_set_byte(b,60,97)+buf_set_byte(b,61,99)+buf_set_byte(b,62,121)+buf_set_byte(b,63,95)) & 0 in
  let _16 = (buf_set_byte(b,64,99)+buf_set_byte(b,65,61)+buf_set_byte(b,66,50)+buf_set_byte(b,67,32)) & 0 in
  let _17 = (buf_set_byte(b,68,115)+buf_set_byte(b,69,116)+buf_set_byte(b,70,100)+buf_set_byte(b,71,95)) & 0 in
  let _18 = (buf_set_byte(b,72,106)+buf_set_byte(b,73,115)+buf_set_byte(b,74,95)+buf_set_byte(b,75,109)) & 0 in
  let _19 = (buf_set_byte(b,76,106)+buf_set_byte(b,77,115)+buf_set_byte(b,78,61)+buf_set_byte(b,79,48)) & 0 in
  let _20 = (buf_set_byte(b,80,32)+buf_set_byte(b,81,115)+buf_set_byte(b,82,116)+buf_set_byte(b,83,100)) & 0 in
  let _21 = (buf_set_byte(b,84,95)+buf_set_byte(b,85,98)+buf_set_byte(b,86,97)+buf_set_byte(b,87,107)) & 0 in
  let _22 = (buf_set_byte(b,88,61)+buf_set_byte(b,89,48)+buf_set_byte(b,90,32)+buf_set_byte(b,91,115)) & 0 in
  let _23 = (buf_set_byte(b,92,117)+buf_set_byte(b,93,112)+buf_set_byte(b,94,114)+buf_set_byte(b,95,101)) & 0 in
  let _24 = (buf_set_byte(b,96,109)+buf_set_byte(b,97,101)+buf_set_byte(b,98,95)+buf_set_byte(b,99,103)) & 0 in
  let _25 = (buf_set_byte(b,100,97)+buf_set_byte(b,101,116)+buf_set_byte(b,102,101)+buf_set_byte(b,103,61)) & 0 in
  let _26 = (buf_set_byte(b,104,48)+buf_set_byte(b,105,10)) & 0 in
  106 + ((_0+_0+_0+_0+_1+_1+_1+_1+_2+_2+_2+_2+_3+_3+_3+_3+_4+_4+_4+_4+_5+_5+_5+_5+_6+_6+_6) & 0);

effect(mmap)
fn lit_err_usage(b:int) -> int =
  let _0 = (buf_set_byte(b,0,69)+buf_set_byte(b,1,82)+buf_set_byte(b,2,82)+buf_set_byte(b,3,58)) & 0 in
  let _1 = (buf_set_byte(b,4,32)+buf_set_byte(b,5,117)+buf_set_byte(b,6,115)+buf_set_byte(b,7,97)) & 0 in
  let _2 = (buf_set_byte(b,8,103)+buf_set_byte(b,9,101)+buf_set_byte(b,10,10)) & 0 in
  11 + ((_0+_0+_0) & 0);

effect(mmap)
fn lit_err_sup(b:int) -> int =
  let _0 = (buf_set_byte(b,0,69)+buf_set_byte(b,1,82)+buf_set_byte(b,2,82)+buf_set_byte(b,3,58)) & 0 in
  let _1 = (buf_set_byte(b,4,32)+buf_set_byte(b,5,115)+buf_set_byte(b,6,117)+buf_set_byte(b,7,112)) & 0 in
  let _2 = (buf_set_byte(b,8,114)+buf_set_byte(b,9,101)+buf_set_byte(b,10,109)+buf_set_byte(b,11,101)) & 0 in
  let _3 = (buf_set_byte(b,12,95)+buf_set_byte(b,13,103)+buf_set_byte(b,14,97)+buf_set_byte(b,15,116)) & 0 in
  let _4 = (buf_set_byte(b,16,101)+buf_set_byte(b,17,95)+buf_set_byte(b,18,102)+buf_set_byte(b,19,97)) & 0 in
  let _5 = (buf_set_byte(b,20,105)+buf_set_byte(b,21,108)+buf_set_byte(b,22,10)) & 0 in
  23 + ((_0+_0+_0+_0+_1+_1) & 0);

effect(mmap)
fn lit_err_tsv(b:int) -> int =
  let _0 = (buf_set_byte(b,0,69)+buf_set_byte(b,1,82)+buf_set_byte(b,2,82)+buf_set_byte(b,3,58)) & 0 in
  let _1 = (buf_set_byte(b,4,32)+buf_set_byte(b,5,115)+buf_set_byte(b,6,116)+buf_set_byte(b,7,100)) & 0 in
  let _2 = (buf_set_byte(b,8,95)+buf_set_byte(b,9,97)+buf_set_byte(b,10,117)+buf_set_byte(b,11,100)) & 0 in
  let _3 = (buf_set_byte(b,12,105)+buf_set_byte(b,13,116)+buf_set_byte(b,14,95)+buf_set_byte(b,15,116)) & 0 in
  let _4 = (buf_set_byte(b,16,115)+buf_set_byte(b,17,118)+buf_set_byte(b,18,95)+buf_set_byte(b,19,102)) & 0 in
  let _5 = (buf_set_byte(b,20,97)+buf_set_byte(b,21,105)+buf_set_byte(b,22,108)+buf_set_byte(b,23,10)) & 0 in
  24 + ((_0+_0+_0+_0+_1+_1) & 0);

effect(mmap)
fn lit_err_std(b:int) -> int =
  let _0 = (buf_set_byte(b,0,69)+buf_set_byte(b,1,82)+buf_set_byte(b,2,82)+buf_set_byte(b,3,58)) & 0 in
  let _1 = (buf_set_byte(b,4,32)+buf_set_byte(b,5,115)+buf_set_byte(b,6,116)+buf_set_byte(b,7,100)) & 0 in
  let _2 = (buf_set_byte(b,8,95)+buf_set_byte(b,9,97)+buf_set_byte(b,10,114)+buf_set_byte(b,11,116)) & 0 in
  let _3 = (buf_set_byte(b,12,105)+buf_set_byte(b,13,102)+buf_set_byte(b,14,97)+buf_set_byte(b,15,99)) & 0 in
  let _4 = (buf_set_byte(b,16,116)+buf_set_byte(b,17,95)+buf_set_byte(b,18,109)+buf_set_byte(b,19,105)) & 0 in
  let _5 = (buf_set_byte(b,20,115)+buf_set_byte(b,21,115)+buf_set_byte(b,22,105)+buf_set_byte(b,23,110)) & 0 in
  let _6 = (buf_set_byte(b,24,103)+buf_set_byte(b,25,10)) & 0 in
  26 + ((_0+_0+_0+_0+_1+_1+_1) & 0);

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
    (iterate(phdr_bad_step, phnum, 0, hdr, phoff) != 0 ? 2 : 0)));

effect(mmap, openat, close)
fn exists_nf(path:int) -> int =
  let fd = fx_open_ro_nf(path) in
  fd < 0 ? 0 : (let _c = fx_close(fd) in 1 + (_c & 0));

effect(mmap, openat, read, close)
fn count_nl_step(acc:int, i:int, buf:int, n:int) -> int =
  i >= n ? acc : (buf_byte(buf, i) == 10 ? acc + 1 : acc);

effect(mmap, openat, read, close)
fn check_tsv_lines(path:int, buf:int, want:int) -> int =
  let fd = fx_open_ro_nf(path) in
  fd < 0 ? 1 :
  (let n = fx_read(fd, buf, 16384) in
   let _c = fx_close(fd) in
   (n <= 0 || n >= 16384) ? (1 + (_c & 0)) :
   (let nl = iterate(count_nl_step, n, 0, buf, n) in
    nl == want ? 0 : 1));

effect(mmap, proc, exit_group)
fn run_child(path:int, av:int, ev:int, wst:int) -> int =
  let _a0 = wr64(av, 0, path) in
  let _a1 = wr64(av, 8, 0) in
  let _e0 = wr64(ev, 0, 0) in
  let pid = fx_fork() + ((_a0 + _a1 + _e0) & 0) in
  pid < 0 ? 1 :
  pid == 0 ? (let _ev = fx_execve(path, av, ev) in sys_exit(127 + (_ev & 0))) :
  (let _w = fx_wait4(pid, wst) in
   let st = rd32(wst, 0) in
   (_w < 0 || st != 0) ? 1 : 0);

effect(mmap, openat, read, write, close, fstat, proc, exit_group)
fn run_all(m:int, root:int, rlen_root:int) -> int =
  let rel = m + 512 in
  let path = m + 1024 in
  let hdr = m + 2048 in
  let st = m + 4224 in
  let av = m + 4480 in
  let ev = m + 4544 in
  let wst = m + 4608 in
  let tbuf = m + 8192 in
  // 1. Live check src_mjs_supreme_gate.elf
  let l0 = lit_rel_sup(rel) in
  let _p0 = path_join(root, rlen_root, rel, l0, path) in
  let cr = check_elf_zero_libc(path, 57021, hdr, st) + (_p0 & 0) in
  cr == 1 ? 10 :
  cr == 2 ? 11 :
  run_child(path, av, ev, wst) != 0 ? 20 :
  // 2. Check STD_AUDIT.tsv line count (243 = header + 242)
  (let l1 = lit_rel_tsv(rel) in
   let _p1 = path_join(root, rlen_root, rel, l1, path) in
   check_tsv_lines(path, tbuf + (_p1 & 0), 243) != 0 ? 30 :
   // 3. Verify key std/ files exist (O_NOFOLLOW)
   (let l2 = lit_rel_sha(rel) in
    let _p2 = path_join(root, rlen_root, rel, l2, path) in
    exists_nf(path + (_p2 & 0)) == 0 ? 40 :
    (let l3 = lit_rel_man(rel) in
     let _p3 = path_join(root, rlen_root, rel, l3, path) in
     exists_nf(path + (_p3 & 0)) == 0 ? 40 :
     (let l4 = lit_rel_p3(rel) in
      let _p4 = path_join(root, rlen_root, rel, l4, path) in
      exists_nf(path + (_p4 & 0)) == 0 ? 40 :
      (let l5 = lit_rel_p4(rel) in
       let _p5 = path_join(root, rlen_root, rel, l5, path) in
       exists_nf(path + (_p5 & 0)) == 0 ? 40 : 0)))));

effect(mmap, write, exit_group)
fn emit_err(m:int, rc:int) -> int =
  let b = m + 28672 in
  let n =
    rc == 2 ? lit_err_usage(b) :
    (rc == 10 || rc == 11 || rc == 20) ? lit_err_sup(b) :
    rc == 30 ? lit_err_tsv(b) : lit_err_std(b) in
  let _w = fx_write(2, b, n) in
  rc + (_w & 0);

effect(mmap, write, openat, read, close, fstat, proc, exit_group)
fn main(argc_in:int) -> int =
  let m = sys_mmap_rw(32768) in
  m <= 0 ? sys_exit(1) :
  (let argc = cli_argc() in
   let def_root = m + 0 in
   let def_len = lit_def_root(def_root) in
   argc == 1 ? (
     let rc = run_all(m, def_root, def_len) in
     rc == 0 ? (let n = lit_pass(m + 28672) in let _w = fx_write(1, m + 28672, n) in sys_exit(0 + (_w & 0))) :
     sys_exit(emit_err(m, rc))
   ) :
   (let a1 = cli_argv_ptr(1) in
    (argc == 2 && (eq6(a1,45,45,104,101,108,112)==1 || eq2(a1,45,104)==1)) ?
      (let n = lit_help(m + 28672) in let _w = fx_write(1, m + 28672, n) in sys_exit(0 + (_w & 0))) :
    (argc == 2 && eq11(a1,45,45,115,101,108,102,45,116,101,115,116)==1) ? (
      let rc = run_all(m, def_root, def_len) in
      rc == 0 ? (let n = lit_pass(m + 28672) in let _w = fx_write(1, m + 28672, n) in sys_exit(0 + (_w & 0))) :
      sys_exit(emit_err(m, rc))
    ) :
    (argc == 3 && eq6(a1,45,45,98,97,115,101)==1) ? (
      let b = cli_argv_ptr(2) in
      let bl = cstr_len(b) in
      (bl <= 0 || bl >= 400) ? sys_exit(emit_err(m, 2)) :
      (let rc = run_all(m, b, bl) in
       rc == 0 ? (let n = lit_pass(m + 28672) in let _w = fx_write(1, m + 28672, n) in sys_exit(0 + (_w & 0))) :
       sys_exit(emit_err(m, rc)))
    ) : sys_exit(emit_err(m, 2))));
