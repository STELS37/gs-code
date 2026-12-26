// Unified Pure-GS Zero-Libc Supervisor for ALL 4/4 waves of std/verify_stdlib_suite.c (A+B+C+D = 185/185 sections, 1622/1622 checks)

effect(write) fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);
effect(proc)  fn fx_fork() -> int = sys_fork();
effect(proc)  fn fx_execve(p:int, av:int, ev:int) -> int = sys_execve(p, av, ev);
effect(proc)  fn fx_wait4(pid:int, st:int) -> int = sys_wait4(pid, st, 0, 0);

effect(mmap)
fn buf_byte(p:int, i:int) -> int = load_byte(p + i);

effect(mmap)
fn wr64le(b:int, off:int, v:int) -> int =
  let _0 = (buf_set_byte(b,off,v&255)+buf_set_byte(b,off+1,(v>>8)&255)+buf_set_byte(b,off+2,(v>>16)&255)+buf_set_byte(b,off+3,(v>>24)&255)) & 0 in
  let _1 = (buf_set_byte(b,off+4,(v>>32)&255)+buf_set_byte(b,off+5,(v>>40)&255)+buf_set_byte(b,off+6,(v>>48)&255)+buf_set_byte(b,off+7,(v>>56)&255)) & 0 in
  (_0 + _1) & 0;

effect(mmap)
fn rd32le(b:int, off:int) -> int =
  buf_byte(b,off) | (buf_byte(b,off+1) << 8) | (buf_byte(b,off+2) << 16) | (buf_byte(b,off+3) << 24);

effect(mmap, proc, exit_group)
fn run_child(path:int, av:int, ev:int, st:int) -> int =
  let _a0 = wr64le(av, 0, path) in
  let _a1 = wr64le(av, 8, 0) in
  let _e0 = wr64le(ev, 0, 0) in
  let pid = fx_fork() + ((_a0 + _a1 + _e0) & 0) in
  pid < 0 ? 90 :
  pid == 0 ? (let _r = fx_execve(path, av, ev) in sys_exit(127 + (_r & 0))) :
  (let w = fx_wait4(pid, st) in
   w < 0 ? 91 :
   (let ws = rd32le(st + (w & 0), 0) in
    (ws & 127) != 0 ? 92 : ((ws >> 8) & 255)));

effect(mmap)
fn wr_path_1(b:int) -> int =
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
  let _12 = (buf_set_byte(b,48,101)+buf_set_byte(b,49,114)+buf_set_byte(b,50,115)+buf_set_byte(b,51,47)) & 0 in
  let _13 = (buf_set_byte(b,52,115)+buf_set_byte(b,53,116)+buf_set_byte(b,54,100)+buf_set_byte(b,55,45)) & 0 in
  let _14 = (buf_set_byte(b,56,118)+buf_set_byte(b,57,101)+buf_set_byte(b,58,114)+buf_set_byte(b,59,105)) & 0 in
  let _15 = (buf_set_byte(b,60,102)+buf_set_byte(b,61,121)+buf_set_byte(b,62,45)+buf_set_byte(b,63,115)) & 0 in
  let _16 = (buf_set_byte(b,64,117)+buf_set_byte(b,65,105)+buf_set_byte(b,66,116)+buf_set_byte(b,67,101)) & 0 in
  let _17 = (buf_set_byte(b,68,47)+buf_set_byte(b,69,119)+buf_set_byte(b,70,97)+buf_set_byte(b,71,118)) & 0 in
  let _18 = (buf_set_byte(b,72,101)+buf_set_byte(b,73,95)+buf_set_byte(b,74,97)+buf_set_byte(b,75,47)) & 0 in
  let _19 = (buf_set_byte(b,76,118)+buf_set_byte(b,77,101)+buf_set_byte(b,78,114)+buf_set_byte(b,79,105)) & 0 in
  let _20 = (buf_set_byte(b,80,102)+buf_set_byte(b,81,121)+buf_set_byte(b,82,95)+buf_set_byte(b,83,115)) & 0 in
  let _21 = (buf_set_byte(b,84,116)+buf_set_byte(b,85,100)+buf_set_byte(b,86,108)+buf_set_byte(b,87,105)) & 0 in
  let _22 = (buf_set_byte(b,88,98)+buf_set_byte(b,89,95)+buf_set_byte(b,90,119)+buf_set_byte(b,91,97)) & 0 in
  let _23 = (buf_set_byte(b,92,118)+buf_set_byte(b,93,101)+buf_set_byte(b,94,95)+buf_set_byte(b,95,97)) & 0 in
  let _24 = (buf_set_byte(b,96,46)+buf_set_byte(b,97,101)+buf_set_byte(b,98,108)+buf_set_byte(b,99,102)) & 0 in
  let _25 = (buf_set_byte(b,100,0)) & 0 in
  101 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20+_21+_22+_23+_24+_25) & 0);

effect(mmap)
fn wr_path_2(b:int) -> int =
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
  let _12 = (buf_set_byte(b,48,101)+buf_set_byte(b,49,114)+buf_set_byte(b,50,115)+buf_set_byte(b,51,47)) & 0 in
  let _13 = (buf_set_byte(b,52,115)+buf_set_byte(b,53,116)+buf_set_byte(b,54,100)+buf_set_byte(b,55,45)) & 0 in
  let _14 = (buf_set_byte(b,56,118)+buf_set_byte(b,57,101)+buf_set_byte(b,58,114)+buf_set_byte(b,59,105)) & 0 in
  let _15 = (buf_set_byte(b,60,102)+buf_set_byte(b,61,121)+buf_set_byte(b,62,45)+buf_set_byte(b,63,115)) & 0 in
  let _16 = (buf_set_byte(b,64,117)+buf_set_byte(b,65,105)+buf_set_byte(b,66,116)+buf_set_byte(b,67,101)) & 0 in
  let _17 = (buf_set_byte(b,68,47)+buf_set_byte(b,69,119)+buf_set_byte(b,70,97)+buf_set_byte(b,71,118)) & 0 in
  let _18 = (buf_set_byte(b,72,101)+buf_set_byte(b,73,95)+buf_set_byte(b,74,98)+buf_set_byte(b,75,47)) & 0 in
  let _19 = (buf_set_byte(b,76,118)+buf_set_byte(b,77,101)+buf_set_byte(b,78,114)+buf_set_byte(b,79,105)) & 0 in
  let _20 = (buf_set_byte(b,80,102)+buf_set_byte(b,81,121)+buf_set_byte(b,82,95)+buf_set_byte(b,83,115)) & 0 in
  let _21 = (buf_set_byte(b,84,116)+buf_set_byte(b,85,100)+buf_set_byte(b,86,108)+buf_set_byte(b,87,105)) & 0 in
  let _22 = (buf_set_byte(b,88,98)+buf_set_byte(b,89,95)+buf_set_byte(b,90,119)+buf_set_byte(b,91,97)) & 0 in
  let _23 = (buf_set_byte(b,92,118)+buf_set_byte(b,93,101)+buf_set_byte(b,94,95)+buf_set_byte(b,95,98)) & 0 in
  let _24 = (buf_set_byte(b,96,46)+buf_set_byte(b,97,101)+buf_set_byte(b,98,108)+buf_set_byte(b,99,102)) & 0 in
  let _25 = (buf_set_byte(b,100,0)) & 0 in
  101 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20+_21+_22+_23+_24+_25) & 0);

effect(mmap)
fn wr_path_3(b:int) -> int =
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
  let _12 = (buf_set_byte(b,48,101)+buf_set_byte(b,49,114)+buf_set_byte(b,50,115)+buf_set_byte(b,51,47)) & 0 in
  let _13 = (buf_set_byte(b,52,115)+buf_set_byte(b,53,116)+buf_set_byte(b,54,100)+buf_set_byte(b,55,45)) & 0 in
  let _14 = (buf_set_byte(b,56,118)+buf_set_byte(b,57,101)+buf_set_byte(b,58,114)+buf_set_byte(b,59,105)) & 0 in
  let _15 = (buf_set_byte(b,60,102)+buf_set_byte(b,61,121)+buf_set_byte(b,62,45)+buf_set_byte(b,63,115)) & 0 in
  let _16 = (buf_set_byte(b,64,117)+buf_set_byte(b,65,105)+buf_set_byte(b,66,116)+buf_set_byte(b,67,101)) & 0 in
  let _17 = (buf_set_byte(b,68,47)+buf_set_byte(b,69,119)+buf_set_byte(b,70,97)+buf_set_byte(b,71,118)) & 0 in
  let _18 = (buf_set_byte(b,72,101)+buf_set_byte(b,73,95)+buf_set_byte(b,74,99)+buf_set_byte(b,75,47)) & 0 in
  let _19 = (buf_set_byte(b,76,118)+buf_set_byte(b,77,101)+buf_set_byte(b,78,114)+buf_set_byte(b,79,105)) & 0 in
  let _20 = (buf_set_byte(b,80,102)+buf_set_byte(b,81,121)+buf_set_byte(b,82,95)+buf_set_byte(b,83,115)) & 0 in
  let _21 = (buf_set_byte(b,84,116)+buf_set_byte(b,85,100)+buf_set_byte(b,86,108)+buf_set_byte(b,87,105)) & 0 in
  let _22 = (buf_set_byte(b,88,98)+buf_set_byte(b,89,95)+buf_set_byte(b,90,119)+buf_set_byte(b,91,97)) & 0 in
  let _23 = (buf_set_byte(b,92,118)+buf_set_byte(b,93,101)+buf_set_byte(b,94,95)+buf_set_byte(b,95,99)) & 0 in
  let _24 = (buf_set_byte(b,96,46)+buf_set_byte(b,97,101)+buf_set_byte(b,98,108)+buf_set_byte(b,99,102)) & 0 in
  let _25 = (buf_set_byte(b,100,0)) & 0 in
  101 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20+_21+_22+_23+_24+_25) & 0);

effect(mmap)
fn wr_path_4(b:int) -> int =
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
  let _12 = (buf_set_byte(b,48,101)+buf_set_byte(b,49,114)+buf_set_byte(b,50,115)+buf_set_byte(b,51,47)) & 0 in
  let _13 = (buf_set_byte(b,52,115)+buf_set_byte(b,53,116)+buf_set_byte(b,54,100)+buf_set_byte(b,55,45)) & 0 in
  let _14 = (buf_set_byte(b,56,118)+buf_set_byte(b,57,101)+buf_set_byte(b,58,114)+buf_set_byte(b,59,105)) & 0 in
  let _15 = (buf_set_byte(b,60,102)+buf_set_byte(b,61,121)+buf_set_byte(b,62,45)+buf_set_byte(b,63,115)) & 0 in
  let _16 = (buf_set_byte(b,64,117)+buf_set_byte(b,65,105)+buf_set_byte(b,66,116)+buf_set_byte(b,67,101)) & 0 in
  let _17 = (buf_set_byte(b,68,47)+buf_set_byte(b,69,119)+buf_set_byte(b,70,97)+buf_set_byte(b,71,118)) & 0 in
  let _18 = (buf_set_byte(b,72,101)+buf_set_byte(b,73,95)+buf_set_byte(b,74,100)+buf_set_byte(b,75,47)) & 0 in
  let _19 = (buf_set_byte(b,76,118)+buf_set_byte(b,77,101)+buf_set_byte(b,78,114)+buf_set_byte(b,79,105)) & 0 in
  let _20 = (buf_set_byte(b,80,102)+buf_set_byte(b,81,121)+buf_set_byte(b,82,95)+buf_set_byte(b,83,115)) & 0 in
  let _21 = (buf_set_byte(b,84,116)+buf_set_byte(b,85,100)+buf_set_byte(b,86,108)+buf_set_byte(b,87,105)) & 0 in
  let _22 = (buf_set_byte(b,88,98)+buf_set_byte(b,89,95)+buf_set_byte(b,90,119)+buf_set_byte(b,91,97)) & 0 in
  let _23 = (buf_set_byte(b,92,118)+buf_set_byte(b,93,101)+buf_set_byte(b,94,95)+buf_set_byte(b,95,100)) & 0 in
  let _24 = (buf_set_byte(b,96,46)+buf_set_byte(b,97,101)+buf_set_byte(b,98,108)+buf_set_byte(b,99,102)) & 0 in
  let _25 = (buf_set_byte(b,100,0)) & 0 in
  101 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17+_18+_19+_20+_21+_22+_23+_24+_25) & 0);

effect(mmap)
fn wr_pass(b:int) -> int =
  let _0 = (buf_set_byte(b,0,83)+buf_set_byte(b,1,84)+buf_set_byte(b,2,68)+buf_set_byte(b,3,76)) & 0 in
  let _1 = (buf_set_byte(b,4,73)+buf_set_byte(b,5,66)+buf_set_byte(b,6,95)+buf_set_byte(b,7,83)) & 0 in
  let _2 = (buf_set_byte(b,8,85)+buf_set_byte(b,9,73)+buf_set_byte(b,10,84)+buf_set_byte(b,11,69)) & 0 in
  let _3 = (buf_set_byte(b,12,95)+buf_set_byte(b,13,80)+buf_set_byte(b,14,85)+buf_set_byte(b,15,82)) & 0 in
  let _4 = (buf_set_byte(b,16,69)+buf_set_byte(b,17,95)+buf_set_byte(b,18,71)+buf_set_byte(b,19,83)) & 0 in
  let _5 = (buf_set_byte(b,20,95)+buf_set_byte(b,21,80)+buf_set_byte(b,22,65)+buf_set_byte(b,23,83)) & 0 in
  let _6 = (buf_set_byte(b,24,83)+buf_set_byte(b,25,32)+buf_set_byte(b,26,119)+buf_set_byte(b,27,97)) & 0 in
  let _7 = (buf_set_byte(b,28,118)+buf_set_byte(b,29,101)+buf_set_byte(b,30,115)+buf_set_byte(b,31,61)) & 0 in
  let _8 = (buf_set_byte(b,32,52)+buf_set_byte(b,33,47)+buf_set_byte(b,34,52)+buf_set_byte(b,35,32)) & 0 in
  let _9 = (buf_set_byte(b,36,115)+buf_set_byte(b,37,101)+buf_set_byte(b,38,99)+buf_set_byte(b,39,116)) & 0 in
  let _10 = (buf_set_byte(b,40,105)+buf_set_byte(b,41,111)+buf_set_byte(b,42,110)+buf_set_byte(b,43,115)) & 0 in
  let _11 = (buf_set_byte(b,44,61)+buf_set_byte(b,45,49)+buf_set_byte(b,46,56)+buf_set_byte(b,47,53)) & 0 in
  let _12 = (buf_set_byte(b,48,47)+buf_set_byte(b,49,49)+buf_set_byte(b,50,56)+buf_set_byte(b,51,53)) & 0 in
  let _13 = (buf_set_byte(b,52,32)+buf_set_byte(b,53,99)+buf_set_byte(b,54,104)+buf_set_byte(b,55,101)) & 0 in
  let _14 = (buf_set_byte(b,56,99)+buf_set_byte(b,57,107)+buf_set_byte(b,58,115)+buf_set_byte(b,59,61)) & 0 in
  let _15 = (buf_set_byte(b,60,49)+buf_set_byte(b,61,54)+buf_set_byte(b,62,50)+buf_set_byte(b,63,50)) & 0 in
  let _16 = (buf_set_byte(b,64,47)+buf_set_byte(b,65,49)+buf_set_byte(b,66,54)+buf_set_byte(b,67,50)) & 0 in
  let _17 = (buf_set_byte(b,68,50)+buf_set_byte(b,69,10)) & 0 in
  70 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16+_17) & 0);

effect(mmap)
fn wr_fail(b:int) -> int =
  let _0 = (buf_set_byte(b,0,83)+buf_set_byte(b,1,84)+buf_set_byte(b,2,68)+buf_set_byte(b,3,76)) & 0 in
  let _1 = (buf_set_byte(b,4,73)+buf_set_byte(b,5,66)+buf_set_byte(b,6,95)+buf_set_byte(b,7,83)) & 0 in
  let _2 = (buf_set_byte(b,8,85)+buf_set_byte(b,9,73)+buf_set_byte(b,10,84)+buf_set_byte(b,11,69)) & 0 in
  let _3 = (buf_set_byte(b,12,95)+buf_set_byte(b,13,80)+buf_set_byte(b,14,85)+buf_set_byte(b,15,82)) & 0 in
  let _4 = (buf_set_byte(b,16,69)+buf_set_byte(b,17,95)+buf_set_byte(b,18,71)+buf_set_byte(b,19,83)) & 0 in
  let _5 = (buf_set_byte(b,20,95)+buf_set_byte(b,21,70)+buf_set_byte(b,22,65)+buf_set_byte(b,23,73)) & 0 in
  let _6 = (buf_set_byte(b,24,76)+buf_set_byte(b,25,10)) & 0 in
  26 + ((_0+_1+_2+_3+_4+_5+_6) & 0);

effect(mmap)
fn wr_usage(b:int) -> int =
  let _0 = (buf_set_byte(b,0,85)+buf_set_byte(b,1,83)+buf_set_byte(b,2,65)+buf_set_byte(b,3,71)) & 0 in
  let _1 = (buf_set_byte(b,4,69)+buf_set_byte(b,5,58)+buf_set_byte(b,6,32)+buf_set_byte(b,7,118)) & 0 in
  let _2 = (buf_set_byte(b,8,101)+buf_set_byte(b,9,114)+buf_set_byte(b,10,105)+buf_set_byte(b,11,102)) & 0 in
  let _3 = (buf_set_byte(b,12,121)+buf_set_byte(b,13,95)+buf_set_byte(b,14,115)+buf_set_byte(b,15,116)) & 0 in
  let _4 = (buf_set_byte(b,16,100)+buf_set_byte(b,17,108)+buf_set_byte(b,18,105)+buf_set_byte(b,19,98)) & 0 in
  let _5 = (buf_set_byte(b,20,95)+buf_set_byte(b,21,115)+buf_set_byte(b,22,117)+buf_set_byte(b,23,105)) & 0 in
  let _6 = (buf_set_byte(b,24,116)+buf_set_byte(b,25,101)+buf_set_byte(b,26,95)+buf_set_byte(b,27,112)) & 0 in
  let _7 = (buf_set_byte(b,28,117)+buf_set_byte(b,29,114)+buf_set_byte(b,30,101)+buf_set_byte(b,31,95)) & 0 in
  let _8 = (buf_set_byte(b,32,103)+buf_set_byte(b,33,115)+buf_set_byte(b,34,32)+buf_set_byte(b,35,91)) & 0 in
  let _9 = (buf_set_byte(b,36,45)+buf_set_byte(b,37,45)+buf_set_byte(b,38,115)+buf_set_byte(b,39,101)) & 0 in
  let _10 = (buf_set_byte(b,40,108)+buf_set_byte(b,41,102)+buf_set_byte(b,42,116)+buf_set_byte(b,43,101)) & 0 in
  let _11 = (buf_set_byte(b,44,115)+buf_set_byte(b,45,116)+buf_set_byte(b,46,124)+buf_set_byte(b,47,45)) & 0 in
  let _12 = (buf_set_byte(b,48,45)+buf_set_byte(b,49,115)+buf_set_byte(b,50,101)+buf_set_byte(b,51,108)) & 0 in
  let _13 = (buf_set_byte(b,52,102)+buf_set_byte(b,53,45)+buf_set_byte(b,54,116)+buf_set_byte(b,55,101)) & 0 in
  let _14 = (buf_set_byte(b,56,115)+buf_set_byte(b,57,116)+buf_set_byte(b,58,124)+buf_set_byte(b,59,45)) & 0 in
  let _15 = (buf_set_byte(b,60,45)+buf_set_byte(b,61,104)+buf_set_byte(b,62,101)+buf_set_byte(b,63,108)) & 0 in
  let _16 = (buf_set_byte(b,64,112)+buf_set_byte(b,65,93)+buf_set_byte(b,66,10)) & 0 in
  67 + ((_0+_1+_2+_3+_4+_5+_6+_7+_8+_9+_10+_11+_12+_13+_14+_15+_16) & 0);

effect(mmap)
fn eq6_help(p:int) -> int =
  (buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==104 && buf_byte(p,3)==101 && buf_byte(p,4)==108 && buf_byte(p,5)==112 && buf_byte(p,6)==0) ? 1 : 0;

effect(mmap)
fn eq11_selftest(p:int) -> int =
  (buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==115 && buf_byte(p,3)==101 && buf_byte(p,4)==108 && buf_byte(p,5)==102 && buf_byte(p,6)==45 && buf_byte(p,7)==116 && buf_byte(p,8)==101 && buf_byte(p,9)==115 && buf_byte(p,10)==116 && buf_byte(p,11)==0) ? 1 : 0;

effect(mmap)
fn eq10_selftest(p:int) -> int =
  (buf_byte(p,0)==45 && buf_byte(p,1)==45 && buf_byte(p,2)==115 && buf_byte(p,3)==101 && buf_byte(p,4)==108 && buf_byte(p,5)==102 && buf_byte(p,6)==116 && buf_byte(p,7)==101 && buf_byte(p,8)==115 && buf_byte(p,9)==116 && buf_byte(p,10)==0) ? 1 : 0;

effect(mmap, write, proc, exit_group)
fn run_all(m:int) -> int =
  let pbuf = m + 0 in let av = m + 512 in let ev = m + 544 in let st = m + 576 in let out = m + 1024 in
  (let _l1 = wr_path_1(pbuf) in let r1 = run_child(pbuf + (_l1 & 0), av, ev, st) in
   r1 != 0 ? (let n = wr_fail(out) in let _w = fx_write(2, out, n) in 10 + (_w & 0)) :
   (let _l2 = wr_path_2(pbuf) in let r2 = run_child(pbuf + (_l2 & 0), av, ev, st) in
   r2 != 0 ? (let n = wr_fail(out) in let _w = fx_write(2, out, n) in 20 + (_w & 0)) :
   (let _l3 = wr_path_3(pbuf) in let r3 = run_child(pbuf + (_l3 & 0), av, ev, st) in
   r3 != 0 ? (let n = wr_fail(out) in let _w = fx_write(2, out, n) in 30 + (_w & 0)) :
   (let _l4 = wr_path_4(pbuf) in let r4 = run_child(pbuf + (_l4 & 0), av, ev, st) in
   r4 != 0 ? (let n = wr_fail(out) in let _w = fx_write(2, out, n) in 40 + (_w & 0)) :
   (let n = wr_pass(out) in let _w = fx_write(1, out, n) in 0 + (_w & 0))))));

effect(mmap, write, proc, exit_group)
fn main(argc_in:int) -> int =
  let m = sys_mmap_rw(4096) in
  m <= 0 ? sys_exit(1) :
  (let argc = cli_argc() in
   argc == 1 ? sys_exit(run_all(m)) :
   (argc == 2 ? (
      let a1 = cli_argv_ptr(1) in
      eq6_help(a1) == 1 ? (let n = wr_usage(m + 1024) in let _w = fx_write(1, m + 1024, n) in sys_exit(0 + (_w & 0))) :
      ((eq11_selftest(a1) == 1 || eq10_selftest(a1) == 1) ? sys_exit(run_all(m)) :
       (let n = wr_usage(m + 1024) in let _w = fx_write(2, m + 1024, n) in sys_exit(2 + (_w & 0))))
    ) : (let n = wr_usage(m + 1024) in let _w = fx_write(2, m + 1024, n) in sys_exit(2 + (_w & 0)))));
