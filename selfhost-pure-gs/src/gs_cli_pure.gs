// Pure-GS zero-libc CLI replacement for src/gs_cli.c (selfhost-pure-gs/bin/gs.elf)
// Commands:
//   help | -h | --help
//   selftest
//   check-path <name> <target-dir>
//   list-std
//   new-service <name> <target-dir>
//   doctor | test | bench | seal | verify-deps | bootstrap | compile | parity | apps | init | build
// Built with: gs_driver_p3.elf --det-compile src/gs_cli_pure.gs bin/gs.elf --cli --no-isolate --regions 0 --scalars 0

fn ub(p:int, i:int) -> int = buf_byte(p, i) & 255;
fn wr_b(b:int, off:int, v:int) -> int =
  let rc = buf_set_byte(b, off, v & 255) in (rc >= 0) ? b : b;
fn rd16le(p:int, off:int) -> int = ub(p, off) | (ub(p, off + 1) << 8);
fn rd32le(p:int, off:int) -> int =
  ub(p, off) | (ub(p, off + 1) << 8) | (ub(p, off + 2) << 16) | (ub(p, off + 3) << 24);
fn rd64le(p:int, off:int) -> int =
  (rd32le(p, off) & 4294967295) | ((rd32le(p, off + 4) & 4294967295) << 32);
fn wr32le(b:int, off:int, v:int) -> int =
  let b1 = wr_b(b, off, v) in let b2 = wr_b(b1, off + 1, v >> 8) in
  let b3 = wr_b(b2, off + 2, v >> 16) in wr_b(b3, off + 3, v >> 24);
fn wr64le(b:int, off:int, v:int) -> int =
  let b1 = wr32le(b, off, v & 4294967295) in wr32le(b1, off + 4, (v >> 32) & 4294967295);

effect(mmap) fn fx_mmap(n:int) -> int = sys_mmap_rw(n);
effect(read) fn fx_read(fd:int, buf:int, n:int) -> int = sys_read(fd, buf, n);
effect(write) fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);
effect(close) fn fx_close(fd:int) -> int = sys_close(fd);
effect(dup2) fn fx_dup2(o:int, n:int) -> int = sys_dup2(o, n);
effect(fork) fn fx_fork() -> int = sys_fork();
effect(execve) fn fx_execve(p:int, av:int, ep:int) -> int = sys_execve(p, av, ep);
effect(exit_group) fn fx_exit(c:int) -> int = sys_exit(c);
effect(wait4) fn fx_wait4(pid:int, st:int, opt:int, ru:int) -> int = sys_wait4(pid, st, opt, ru);
effect(openat) fn fx_openat(dfd:int, p:int, fl:int, mode:int) -> int = sys_openat(dfd, p, fl, mode);
effect(mkdirat) fn fx_mkdirat(dfd:int, p:int, mode:int) -> int = sys_mkdirat(dfd, p, mode);
effect(pipe2) fn fx_pipe2(fds:int, fl:int) -> int = sys_pipe2(fds, fl);

fn ls_0(d:int) -> int =
  let w0 = wr_b(d, 0, 45) in
  wr_b(d, 1, 0) + ((w0) & 0);
fn ls_1(d:int) -> int =
  let w0 = wr_b(d, 0, 48) in
  wr_b(d, 1, 0) + ((w0) & 0);
fn ls_2(d:int) -> int =
  let w0 = wr64le(d, 0, 7310238724270485551) in
  let w1 = wr64le(d, 8, 8244250809394488940) in
  let w2 = wr_b(d, 16, 111) in
  let w3 = wr_b(d, 17, 110) in
  wr_b(d, 18, 0) + ((w0 + w1 + w2 + w3) & 0);
fn ls_3(d:int) -> int =
  let w0 = wr64le(d, 0, 8317981825891136303) in
  let w1 = wr64le(d, 8, 7434710102129519988) in
  let w2 = wr64le(d, 16, 8320808653258174323) in
  let w3 = wr64le(d, 24, 8243121340608767348) in
  let w4 = wr64le(d, 32, 7017579283185101174) in
  let w5 = wr64le(d, 40, 7593684030062552678) in
  let w6 = wr64le(d, 48, 7163386916009881454) in
  let w7 = wr64le(d, 56, 8027215954300854117) in
  let w8 = wr_b(d, 64, 108) in
  let w9 = wr_b(d, 65, 100) in
  let w10 = wr_b(d, 66, 46) in
  let w11 = wr_b(d, 67, 101) in
  let w12 = wr_b(d, 68, 108) in
  let w13 = wr_b(d, 69, 102) in
  wr_b(d, 70, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13) & 0);
fn ls_4(d:int) -> int =
  let w0 = wr64le(d, 0, 7953758467229250351) in
  let w1 = wr64le(d, 8, 8319325489347257961) in
  let w2 = wr_b(d, 16, 118) in
  wr_b(d, 17, 0) + ((w0 + w1 + w2) & 0);
fn ls_5(d:int) -> int =
  let w0 = wr64le(d, 0, 4998794703301202759) in
  let w1 = wr64le(d, 8, 7957404669980594770) in
  let w2 = wr64le(d, 16, 2336916790227006575) in
  let w3 = wr64le(d, 24, 7597116742995047539) in
  let w4 = wr64le(d, 32, 8535293461668259174) in
  let w5 = wr_b(d, 40, 10) in
  wr_b(d, 41, 0) + ((w0 + w1 + w2 + w3 + w4 + w5) & 0);
fn ls_6(d:int) -> int =
  let w0 = wr64le(d, 0, 6007616383114761031) in
  let w1 = wr64le(d, 8, 5061277711529824837) in
  let w2 = wr64le(d, 16, 7310034269614393665) in
  let w3 = wr64le(d, 24, 7237959110219753311) in
  let w4 = wr_b(d, 32, 105) in
  let w5 = wr_b(d, 33, 99) in
  let w6 = wr_b(d, 34, 116) in
  let w7 = wr_b(d, 35, 61) in
  wr_b(d, 36, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7) & 0);
fn ls_7(d:int) -> int =
  let w0 = wr64le(d, 0, 4426598025097736736) in
  let w1 = wr64le(d, 8, 4991189368469344070) in
  let w2 = wr64le(d, 16, 5791439250230697806) in
  let w3 = wr64le(d, 24, 5431151241638269525) in
  let w4 = wr64le(d, 32, 5631786845979169349) in
  let w5 = wr64le(d, 40, 5931290540620393807) in
  let w6 = wr64le(d, 48, 4993134451799444047) in
  wr64le(d, 56, 2860187505741394) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6) & 0);
fn ls_8(d:int) -> int =
  let w0 = wr64le(d, 0, 4426598025097736736) in
  let w1 = wr64le(d, 8, 4706917328767697232) in
  wr64le(d, 16, 2898593221592406) + ((w0 + w1) & 0);
fn ls_9(d:int) -> int =
  let w0 = wr64le(d, 0, 4426598025097736736) in
  let w1 = wr64le(d, 8, 6864692323881995849) in
  let w2 = wr64le(d, 16, 4704083887252128078) in
  let w3 = wr_b(d, 24, 82) in
  let w4 = wr_b(d, 25, 10) in
  wr_b(d, 26, 0) + ((w0 + w1 + w2 + w3 + w4) & 0);
fn ls_10(d:int) -> int =
  let w0 = wr64le(d, 0, 4426598025097736736) in
  let w1 = wr64le(d, 8, 6864692323881995849) in
  let w2 = wr_b(d, 16, 73) in
  let w3 = wr_b(d, 17, 78) in
  let w4 = wr_b(d, 18, 80) in
  let w5 = wr_b(d, 19, 85) in
  let w6 = wr_b(d, 20, 84) in
  let w7 = wr_b(d, 21, 10) in
  wr_b(d, 22, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7) & 0);
fn ls_11(d:int) -> int =
  let w0 = wr_b(d, 0, 47) in
  wr_b(d, 1, 0) + ((w0) & 0);
fn ls_12(d:int) -> int =
  let w0 = wr_b(d, 0, 47) in
  let w1 = wr_b(d, 1, 98) in
  let w2 = wr_b(d, 2, 105) in
  let w3 = wr_b(d, 3, 110) in
  wr_b(d, 4, 0) + ((w0 + w1 + w2 + w3) & 0);
fn ls_13(d:int) -> int =
  let w0 = wr64le(d, 0, 8315666288712183087) in
  wr_b(d, 8, 0) + ((w0) & 0);
fn ls_14(d:int) -> int =
  let w0 = wr_b(d, 0, 46) in
  let w1 = wr_b(d, 1, 101) in
  let w2 = wr_b(d, 2, 108) in
  let w3 = wr_b(d, 3, 102) in
  wr_b(d, 4, 0) + ((w0 + w1 + w2 + w3) & 0);
fn ls_15(d:int) -> int =
  let w0 = wr64le(d, 0, 7238537148460331823) in
  let w1 = wr64le(d, 8, 8534995789211134316) in
  let w2 = wr64le(d, 16, 3347416332087157609) in
  let w3 = wr_b(d, 24, 103) in
  let w4 = wr_b(d, 25, 115) in
  wr_b(d, 26, 0) + ((w0 + w1 + w2 + w3 + w4) & 0);
fn ls_16(d:int) -> int =
  let w0 = wr64le(d, 0, 8319398009853145903) in
  let w1 = wr64le(d, 8, 7380385434711582511) in
  let w2 = wr64le(d, 16, 7885630519427428200) in
  wr64le(d, 24, 29400040685201776) + ((w0 + w1 + w2) & 0);
fn ls_17(d:int) -> int =
  let w0 = wr64le(d, 0, 6007616383114761031) in
  let w1 = wr64le(d, 8, 5061277711529824837) in
  let w2 = wr64le(d, 16, 7526748011449043265) in
  let w3 = wr64le(d, 24, 7957698223734223967) in
  let w4 = wr_b(d, 32, 103) in
  let w5 = wr_b(d, 33, 10) in
  wr_b(d, 34, 0) + ((w0 + w1 + w2 + w3 + w4 + w5) & 0);
fn ls_18(d:int) -> int =
  let w0 = wr64le(d, 0, 6007616383114761031) in
  let w1 = wr64le(d, 8, 5061277711529824837) in
  let w2 = wr64le(d, 16, 7594312988090976577) in
  let w3 = wr64le(d, 24, 7594299799472594802) in
  let w4 = wr_b(d, 32, 114) in
  let w5 = wr_b(d, 33, 10) in
  wr_b(d, 34, 0) + ((w0 + w1 + w2 + w3 + w4 + w5) & 0);
fn ls_19(d:int) -> int =
  let w0 = wr64le(d, 0, 6007616383114761031) in
  let w1 = wr64le(d, 8, 5061277711529824837) in
  let w2 = wr64le(d, 16, 8388361636922804545) in
  let w3 = wr64le(d, 24, 7448793707579268965) in
  let w4 = wr_b(d, 32, 115) in
  let w5 = wr_b(d, 33, 10) in
  wr_b(d, 34, 0) + ((w0 + w1 + w2 + w3 + w4 + w5) & 0);
fn ls_20(d:int) -> int =
  let w0 = wr64le(d, 0, 2336921153460776751) in
  let w1 = wr64le(d, 8, 2329283692581778768) in
  let w2 = wr64le(d, 16, 2334381286471394675) in
  let w3 = wr64le(d, 24, 7957614750994101602) in
  let w4 = wr64le(d, 32, 8318823020956120352) in
  let w5 = wr64le(d, 40, 8299961981476039777) in
  let w6 = wr64le(d, 48, 7310238719874458740) in
  let w7 = wr64le(d, 56, 7596215109973276274) in
  let w8 = wr64le(d, 64, 2319124055051415156) in
  let w9 = wr64le(d, 72, 8511913682487109964) in
  let w10 = wr64le(d, 80, 8098989650089107817) in
  let w11 = wr64le(d, 88, 7238537148460331808) in
  let w12 = wr64le(d, 96, 8534995789211134316) in
  let w13 = wr64le(d, 104, 3347416332087157609) in
  let w14 = wr64le(d, 112, 5777361094085473127) in
  let w15 = wr64le(d, 120, 4992890351844676165) in
  let w16 = wr64le(d, 128, 4994019494367941699) in
  let w17 = wr64le(d, 136, 7863336828469334860) in
  let w18 = wr64le(d, 144, 7511212668500665455) in
  let w19 = wr64le(d, 152, 7310575191739888756) in
  let w20 = wr64le(d, 160, 7738135659313963052) in
  let w21 = wr64le(d, 168, 8015618025554601583) in
  let w22 = wr64le(d, 176, 8241439302449522038) in
  let w23 = wr64le(d, 184, 4409903835178628463) in
  let w24 = wr64le(d, 192, 8026363875923683427) in
  let w25 = wr64le(d, 200, 8303850600730488437) in
  let w26 = wr64le(d, 208, 753353917259476069) in
  let w27 = wr64le(d, 216, 7881127233310453350) in
  let w28 = wr64le(d, 224, 7306087010122230113) in
  let w29 = wr64le(d, 232, 4206678902244796730) in
  let w30 = wr64le(d, 240, 7582480812955954793) in
  let w31 = wr64le(d, 248, 7955954414142649454) in
  let w32 = wr64le(d, 256, 8389758855346662516) in
  let w33 = wr64le(d, 264, 8389758743040827433) in
  let w34 = wr64le(d, 272, 7237123110951599392) in
  let w35 = wr64le(d, 280, 4548688538668703845) in
  let w36 = wr64le(d, 288, 8103229621172663072) in
  let w37 = wr64le(d, 296, 3197881626619111263) in
  let w38 = wr64le(d, 304, 7214815407300698656) in
  let w39 = wr64le(d, 312, 2969617307916443692) in
  let w40 = wr64le(d, 320, 8029117829113068064) in
  let w41 = wr64le(d, 328, 2319670730463143268) in
  let w42 = wr64le(d, 336, 8104338989952213055) in
  let w43 = wr64le(d, 344, 7378707546512646751) in
  let w44 = wr64le(d, 352, 2318334734283141983) in
  let w45 = wr64le(d, 360, 736936851157298274) in
  let w46 = wr64le(d, 368, 7306087010117099552) in
  let w47 = wr64le(d, 376, 2323611332407803168) in
  let w48 = wr64le(d, 384, 7814419862790302579) in
  let w49 = wr64le(d, 392, 7310597216649836897) in
  let w50 = wr64le(d, 400, 7142757808967803176) in
  let w51 = wr64le(d, 408, 2314885530451058729) in
  let w52 = wr64le(d, 416, 4412718829741763880) in
  let w53 = wr64le(d, 424, 6875715838446416672) in
  let w54 = wr64le(d, 432, 8026363875923683427) in
  let w55 = wr64le(d, 440, 7070700210773847669) in
  let w56 = wr64le(d, 448, 2314885530451058729) in
  let w57 = wr64le(d, 456, 4404631917608904736) in
  let w58 = wr64le(d, 464, 8297917768925454397) in
  let w59 = wr64le(d, 472, 7017276106057539435) in
  let w60 = wr64le(d, 480, 7310291513562327907) in
  let w61 = wr64le(d, 488, 2318289619020556387) in
  let w62 = wr64le(d, 496, 8295677930746425401) in
  let w63 = wr64le(d, 504, 7020111699268034411) in
  let w64 = wr64le(d, 512, 2910860781894655865) in
  let w65 = wr64le(d, 520, 2968189003588709425) in
  let w66 = wr64le(d, 528, 7521960717736487712) in
  let w67 = wr64le(d, 536, 7959390389040541301) in
  let w68 = wr64le(d, 544, 3683993080667646068) in
  let w69 = wr64le(d, 552, 3543523915830208818) in
  let w70 = wr_b(d, 560, 41) in
  let w71 = wr_b(d, 561, 41) in
  let w72 = wr_b(d, 562, 41) in
  let w73 = wr_b(d, 563, 41) in
  let w74 = wr_b(d, 564, 59) in
  let w75 = wr_b(d, 565, 10) in
  wr_b(d, 566, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32 + w33 + w34 + w35 + w36 + w37 + w38 + w39 + w40 + w41 + w42 + w43 + w44 + w45 + w46 + w47 + w48 + w49 + w50 + w51 + w52 + w53 + w54 + w55 + w56 + w57 + w58 + w59 + w60 + w61 + w62 + w63 + w64 + w65 + w66 + w67 + w68 + w69 + w70 + w71 + w72 + w73 + w74 + w75) & 0);
fn ls_21(d:int) -> int =
  let w0 = wr_b(d, 0, 45) in
  let w1 = wr_b(d, 1, 45) in
  let w2 = wr_b(d, 2, 100) in
  let w3 = wr_b(d, 3, 101) in
  let w4 = wr_b(d, 4, 112) in
  wr_b(d, 5, 0) + ((w0 + w1 + w2 + w3 + w4) & 0);
fn ls_22(d:int) -> int =
  let w0 = wr64le(d, 0, 7957694959391485229) in
  let w1 = wr_b(d, 8, 115) in
  wr_b(d, 9, 0) + ((w0 + w1) & 0);
fn ls_23(d:int) -> int =
  let w0 = wr64le(d, 0, 8241987958600838445) in
  let w1 = wr_b(d, 8, 115) in
  wr_b(d, 9, 0) + ((w0 + w1) & 0);
fn ls_24(d:int) -> int =
  let w0 = wr_b(d, 0, 53) in
  wr_b(d, 1, 0) + ((w0) & 0);
fn ls_25(d:int) -> int =
  let w0 = wr64le(d, 0, 8241987958600838445) in
  wr64le(d, 8, 32770349001437741) + ((w0) & 0);
fn ls_26(d:int) -> int =
  let w0 = wr64le(d, 0, 6007616383114761031) in
  let w1 = wr64le(d, 8, 5061277711529824837) in
  let w2 = wr64le(d, 16, 8101253776243706177) in
  let w3 = wr64le(d, 24, 7811882120965876841) in
  let w4 = wr_b(d, 32, 101) in
  let w5 = wr_b(d, 33, 100) in
  let w6 = wr_b(d, 34, 10) in
  wr_b(d, 35, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6) & 0);
fn ls_27(d:int) -> int =
  let w0 = wr64le(d, 0, 6007616383114761031) in
  let w1 = wr64le(d, 8, 5061277711529824837) in
  let w2 = wr64le(d, 16, 3919939707261962561) in
  let w3 = wr64le(d, 24, 6873744694181322548) in
  wr64le(d, 32, 2925136540426598) + ((w0 + w1 + w2 + w3) & 0);
fn ls_28(d:int) -> int =
  let w0 = wr64le(d, 0, 6007616383114761031) in
  let w1 = wr64le(d, 8, 5781853651909104197) in
  let w2 = wr64le(d, 16, 7308604895908811585) in
  let w3 = wr_b(d, 24, 61) in
  wr_b(d, 25, 0) + ((w0 + w1 + w2 + w3) & 0);
fn ls_29(d:int) -> int =
  let w0 = wr64le(d, 0, 8315720126279544864) in
  let w1 = wr64le(d, 8, 4706329116555700063) in
  let w2 = wr64le(d, 16, 6876840936184238931) in
  let w3 = wr64le(d, 24, 8800087811612109164) in
  let w4 = wr64le(d, 32, 7160556777274045029) in
  let w5 = wr64le(d, 40, 8391735664730532204) in
  let w6 = wr_b(d, 48, 61) in
  wr_b(d, 49, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6) & 0);
fn ls_30(d:int) -> int =
  let w0 = wr_b(d, 0, 10) in
  wr_b(d, 1, 0) + ((w0) & 0);
fn ls_31(d:int) -> int =
  let w0 = wr64le(d, 0, 8532478930301506375) in
  let w1 = wr64le(d, 8, 5489166057951862885) in
  let w2 = wr64le(d, 16, 2326474533703475817) in
  let w3 = wr64le(d, 24, 8317981825891136296) in
  let w4 = wr64le(d, 32, 7434710102129519988) in
  let w5 = wr64le(d, 40, 8315667388223860595) in
  let w6 = wr64le(d, 48, 10700801343417509166) in
  let w7 = wr64le(d, 56, 3467820540194992160) in
  let w8 = wr64le(d, 64, 6127755749820558368) in
  let w9 = wr64le(d, 72, 8315650672144376179) in
  let w10 = wr64le(d, 80, 8026325070759355694) in
  let w11 = wr64le(d, 88, 6566316857775713645) in
  let w12 = wr64le(d, 96, 6714354871495520865) in
  let w13 = wr64le(d, 104, 7311146993652206090) in
  let w14 = wr64le(d, 112, 7517402159695354400) in
  let w15 = wr64le(d, 120, 7236828773846303520) in
  let w16 = wr64le(d, 128, 7810763615929776755) in
  let w17 = wr64le(d, 136, 2314885530818453616) in
  let w18 = wr64le(d, 144, 2314885530818453536) in
  let w19 = wr64le(d, 152, 2314885530818453536) in
  let w20 = wr64le(d, 160, 8367819428029734944) in
  let w21 = wr64le(d, 168, 8100961327628118376) in
  let w22 = wr64le(d, 176, 8387510539003109386) in
  let w23 = wr64le(d, 184, 2314885530823979877) in
  let w24 = wr64le(d, 192, 2314885530818453536) in
  let w25 = wr64le(d, 200, 2314885530818453536) in
  let w26 = wr64le(d, 208, 7310034132177679698) in
  let w27 = wr64le(d, 216, 8534995788958484269) in
  let w28 = wr64le(d, 224, 7377287011782452073) in
  let w29 = wr64le(d, 232, 7380385139281129318) in
  let w30 = wr64le(d, 240, 8295685700443058464) in
  let w31 = wr64le(d, 248, 8391162080373664869) in
  let w32 = wr64le(d, 256, 7738140083766697994) in
  let w33 = wr64le(d, 264, 7943259475775942701) in
  let w34 = wr64le(d, 272, 7594260980836953441) in
  let w35 = wr64le(d, 280, 2314885530818461298) in
  let w36 = wr64le(d, 288, 2334381325007875653) in
  let w37 = wr64le(d, 296, 5777364354637582158) in
  let w38 = wr64le(d, 304, 5417078574698614610) in
  let w39 = wr64le(d, 312, 8511894882775618117) in
  let w40 = wr64le(d, 320, 3271146552535572841) in
  let w41 = wr64le(d, 328, 7308905025183437639) in
  let w42 = wr64le(d, 336, 8391166443837721196) in
  let w43 = wr64le(d, 344, 2314885531964830509) in
  let w44 = wr64le(d, 352, 2314885530818453536) in
  let w45 = wr64le(d, 360, 2314885530818453536) in
  let w46 = wr64le(d, 368, 2336630870014972704) in
  let w47 = wr64le(d, 376, 7597116742995047539) in
  let w48 = wr64le(d, 384, 8535293461668259174) in
  let w49 = wr64le(d, 392, 7814980540757009440) in
  let w50 = wr64le(d, 400, 8751374103664271481) in
  let w51 = wr64le(d, 408, 2308784668492784499) in
  let w52 = wr64le(d, 416, 8243121332085419552) in
  let w53 = wr64le(d, 424, 7020614978954815862) in
  let w54 = wr64le(d, 432, 8244230802280179053) in
  let w55 = wr64le(d, 440, 7157099555171868734) in
  let w56 = wr64le(d, 448, 2747306189584229985) in
  let w57 = wr64le(d, 456, 7308332226908742432) in
  let w58 = wr64le(d, 464, 7312192603576366112) in
  let w59 = wr64le(d, 472, 2333817236834054002) in
  let w60 = wr64le(d, 480, 749114217636980083) in
  let w61 = wr64le(d, 488, 8245922092775395338) in
  let w62 = wr64le(d, 496, 8386107622130196589) in
  let w63 = wr64le(d, 504, 7020387718775466083) in
  let w64 = wr64le(d, 512, 7214801831349937262) in
  let w65 = wr64le(d, 520, 2340781582194074479) in
  let w66 = wr64le(d, 528, 7070787893806196084) in
  let w67 = wr64le(d, 536, 8295766992248598117) in
  let w68 = wr64le(d, 544, 7311066762574586213) in
  let w69 = wr64le(d, 552, 8098989651368765810) in
  let w70 = wr64le(d, 560, 8390047098057007219) in
  let w71 = wr64le(d, 568, 2340781573369132147) in
  let w72 = wr64le(d, 576, 2334391181975056227) in
  let w73 = wr64le(d, 584, 8751735915869642876) in
  let w74 = wr64le(d, 592, 2338336259503586336) in
  let w75 = wr64le(d, 600, 8944276856130576508) in
  wr64le(d, 608, 2925166555652640) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15 + w16 + w17 + w18 + w19 + w20 + w21 + w22 + w23 + w24 + w25 + w26 + w27 + w28 + w29 + w30 + w31 + w32 + w33 + w34 + w35 + w36 + w37 + w38 + w39 + w40 + w41 + w42 + w43 + w44 + w45 + w46 + w47 + w48 + w49 + w50 + w51 + w52 + w53 + w54 + w55 + w56 + w57 + w58 + w59 + w60 + w61 + w62 + w63 + w64 + w65 + w66 + w67 + w68 + w69 + w70 + w71 + w72 + w73 + w74 + w75) & 0);
fn ls_32(d:int) -> int =
  let w0 = wr64le(d, 0, 4998794703301202759) in
  let w1 = wr64le(d, 8, 7957404669980594770) in
  let w2 = wr64le(d, 16, 7813590758054720623) in
  let w3 = wr64le(d, 24, 2337210312637310326) in
  let w4 = wr64le(d, 32, 8030593375133462386) in
  let w5 = wr64le(d, 40, 3414695479776059501) in
  let w6 = wr64le(d, 48, 7311705249292248435) in
  let w7 = wr_b(d, 56, 10) in
  wr_b(d, 57, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7) & 0);
fn ls_33(d:int) -> int =
  let w0 = wr_b(d, 0, 104) in
  let w1 = wr_b(d, 1, 101) in
  let w2 = wr_b(d, 2, 108) in
  let w3 = wr_b(d, 3, 112) in
  wr_b(d, 4, 0) + ((w0 + w1 + w2 + w3) & 0);
fn ls_34(d:int) -> int =
  let w0 = wr_b(d, 0, 45) in
  let w1 = wr_b(d, 1, 104) in
  wr_b(d, 2, 0) + ((w0 + w1) & 0);
fn ls_35(d:int) -> int =
  let w0 = wr_b(d, 0, 45) in
  let w1 = wr_b(d, 1, 45) in
  let w2 = wr_b(d, 2, 104) in
  let w3 = wr_b(d, 3, 101) in
  let w4 = wr_b(d, 4, 108) in
  let w5 = wr_b(d, 5, 112) in
  wr_b(d, 6, 0) + ((w0 + w1 + w2 + w3 + w4 + w5) & 0);
fn ls_36(d:int) -> int =
  let w0 = wr64le(d, 0, 7238537140155672940) in
  wr_b(d, 8, 0) + ((w0) & 0);
fn ls_37(d:int) -> int =
  let w0 = wr64le(d, 0, 8391162081330357619) in
  wr_b(d, 8, 0) + ((w0) & 0);
fn ls_38(d:int) -> int = wr_b(d, 0, 0);
fn ls_39(d:int) -> int = wr64le(d, 0, 27996259749224802);
fn ls_40(d:int) -> int =
  let w0 = wr64le(d, 0, 8030604434708001583) in
  let w1 = wr64le(d, 8, 8315667409883325802) in
  let w2 = wr64le(d, 16, 8097805717512086317) in
  let w3 = wr64le(d, 24, 3271146553073431408) in
  let w4 = wr64le(d, 32, 8299400057735574375) in
  let w5 = wr_b(d, 40, 118) in
  let w6 = wr_b(d, 41, 99) in
  wr_b(d, 42, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6) & 0);
fn ls_41(d:int) -> int =
  let w0 = wr64le(d, 0, 6217593400026157895) in
  let w1 = wr64le(d, 8, 4995441180100747077) in
  let w2 = wr64le(d, 16, 5781870213235754572) in
  let w3 = wr64le(d, 24, 8247621610242265921) in
  let w4 = wr64le(d, 32, 8243121546766802789) in
  let w5 = wr64le(d, 40, 7017579497933465974) in
  let w6 = wr64le(d, 48, 3616739477280482918) in
  let w7 = wr64le(d, 56, 7093854847479460143) in
  let w8 = wr64le(d, 64, 6877964683897169001) in
  let w9 = wr64le(d, 72, 4427996518056883568) in
  let w10 = wr64le(d, 80, 8030592660755722289) in
  let w11 = wr64le(d, 88, 7312192340845163359) in
  let w12 = wr64le(d, 96, 4423487463937240946) in
  let w13 = wr_b(d, 104, 49) in
  let w14 = wr_b(d, 105, 41) in
  let w15 = wr_b(d, 106, 10) in
  wr_b(d, 107, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14 + w15) & 0);
fn ls_42(d:int) -> int =
  let w0 = wr64le(d, 0, 6217593400026157895) in
  let w1 = wr64le(d, 8, 4995441180100747077) in
  let w2 = wr64le(d, 16, 5061294272856475212) in
  let w3 = wr_b(d, 24, 65) in
  let w4 = wr_b(d, 25, 73) in
  let w5 = wr_b(d, 26, 76) in
  let w6 = wr_b(d, 27, 32) in
  let w7 = wr_b(d, 28, 114) in
  let w8 = wr_b(d, 29, 61) in
  wr_b(d, 30, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8) & 0);
fn ls_43(d:int) -> int =
  let w0 = wr64le(d, 0, 4423776605532284448) in
  wr_b(d, 8, 0) + ((w0) & 0);
fn ls_44(d:int) -> int =
  let w0 = wr64le(d, 0, 7021161758322944099) in
  let w1 = wr_b(d, 8, 116) in
  let w2 = wr_b(d, 9, 104) in
  wr_b(d, 10, 0) + ((w0 + w1 + w2) & 0);
fn ls_45(d:int) -> int =
  let w0 = wr64le(d, 0, 7431003592361866069) in
  let w1 = wr64le(d, 8, 7521891426916183667) in
  let w2 = wr64le(d, 16, 7526748011669185381) in
  let w3 = wr64le(d, 24, 2323405978230209568) in
  let w4 = wr64le(d, 32, 3275354323980219452) in
  let w5 = wr_b(d, 40, 100) in
  let w6 = wr_b(d, 41, 105) in
  let w7 = wr_b(d, 42, 114) in
  let w8 = wr_b(d, 43, 62) in
  let w9 = wr_b(d, 44, 10) in
  wr_b(d, 45, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9) & 0);
fn ls_46(d:int) -> int =
  let w0 = wr64le(d, 0, 5423254552954491719) in
  let w1 = wr64le(d, 8, 7311066540105879647) in
  let w2 = wr_b(d, 16, 114) in
  let w3 = wr_b(d, 17, 100) in
  let w4 = wr_b(d, 18, 105) in
  let w5 = wr_b(d, 19, 99) in
  let w6 = wr_b(d, 20, 116) in
  let w7 = wr_b(d, 21, 61) in
  wr_b(d, 22, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7) & 0);
fn ls_47(d:int) -> int = wr64le(d, 0, 17295753733041184);
fn ls_48(d:int) -> int =
  let w0 = wr64le(d, 0, 8534995789178955118) in
  let w1 = wr_b(d, 8, 105) in
  let w2 = wr_b(d, 9, 99) in
  let w3 = wr_b(d, 10, 101) in
  wr_b(d, 11, 0) + ((w0 + w1 + w2 + w3) & 0);
fn ls_49(d:int) -> int =
  let w0 = wr64le(d, 0, 7431003592361866069) in
  let w1 = wr64le(d, 8, 7308814869546217075) in
  let w2 = wr64le(d, 16, 7163386916009880951) in
  let w3 = wr64le(d, 24, 4496120068227997797) in
  let w4 = wr64le(d, 32, 8387223622006357024) in
  let w5 = wr_b(d, 40, 45) in
  let w6 = wr_b(d, 41, 100) in
  let w7 = wr_b(d, 42, 105) in
  let w8 = wr_b(d, 43, 114) in
  let w9 = wr_b(d, 44, 62) in
  let w10 = wr_b(d, 45, 10) in
  wr_b(d, 46, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10) & 0);
fn ls_50(d:int) -> int =
  let w0 = wr_b(d, 0, 100) in
  let w1 = wr_b(d, 1, 111) in
  let w2 = wr_b(d, 2, 99) in
  let w3 = wr_b(d, 3, 116) in
  let w4 = wr_b(d, 4, 111) in
  let w5 = wr_b(d, 5, 114) in
  wr_b(d, 6, 0) + ((w0 + w1 + w2 + w3 + w4 + w5) & 0);
fn ls_51(d:int) -> int =
  let w0 = wr64le(d, 0, 8319398009853145903) in
  let w1 = wr64le(d, 8, 8386669407143946031) in
  let w2 = wr_b(d, 16, 111) in
  let w3 = wr_b(d, 17, 114) in
  let w4 = wr_b(d, 18, 46) in
  let w5 = wr_b(d, 19, 115) in
  let w6 = wr_b(d, 20, 104) in
  wr_b(d, 21, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6) & 0);
fn ls_52(d:int) -> int =
  let w0 = wr_b(d, 0, 116) in
  let w1 = wr_b(d, 1, 101) in
  let w2 = wr_b(d, 2, 115) in
  let w3 = wr_b(d, 3, 116) in
  wr_b(d, 4, 0) + ((w0 + w1 + w2 + w3) & 0);
fn ls_53(d:int) -> int =
  let w0 = wr64le(d, 0, 8319398009853145903) in
  let w1 = wr64le(d, 8, 7380385434711582511) in
  let w2 = wr64le(d, 16, 7526410479953343533) in
  wr_b(d, 24, 0) + ((w0 + w1 + w2) & 0);
fn ls_54(d:int) -> int =
  let w0 = wr_b(d, 0, 98) in
  let w1 = wr_b(d, 1, 101) in
  let w2 = wr_b(d, 2, 110) in
  let w3 = wr_b(d, 3, 99) in
  let w4 = wr_b(d, 4, 104) in
  wr_b(d, 5, 0) + ((w0 + w1 + w2 + w3 + w4) & 0);
fn ls_55(d:int) -> int =
  let w0 = wr64le(d, 0, 7021788454466775343) in
  let w1 = wr64le(d, 8, 8386105131135887732) in
  let w2 = wr64le(d, 16, 7164775529535862377) in
  let w3 = wr64le(d, 24, 7795009067167657320) in
  let w4 = wr64le(d, 32, 3345740706464621161) in
  let w5 = wr_b(d, 40, 115) in
  let w6 = wr_b(d, 41, 104) in
  wr_b(d, 42, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6) & 0);
fn ls_56(d:int) -> int =
  let w0 = wr_b(d, 0, 115) in
  let w1 = wr_b(d, 1, 101) in
  let w2 = wr_b(d, 2, 97) in
  let w3 = wr_b(d, 3, 108) in
  wr_b(d, 4, 0) + ((w0 + w1 + w2 + w3) & 0);
fn ls_57(d:int) -> int =
  let w0 = wr64le(d, 0, 8319398009853145903) in
  let w1 = wr64le(d, 8, 7020598812630938415) in
  let w2 = wr64le(d, 16, 7959393455748573556) in
  wr64le(d, 24, 29400040685267316) + ((w0 + w1 + w2) & 0);
fn ls_58(d:int) -> int =
  let w0 = wr64le(d, 0, 7218559258507502966) in
  let w1 = wr_b(d, 8, 101) in
  let w2 = wr_b(d, 9, 112) in
  let w3 = wr_b(d, 10, 115) in
  wr_b(d, 11, 0) + ((w0 + w1 + w2 + w3) & 0);
fn ls_59(d:int) -> int =
  let w0 = wr64le(d, 0, 8319398009853145903) in
  let w1 = wr64le(d, 8, 3276762806965597743) in
  let w2 = wr64le(d, 16, 8098989651201779066) in
  let w3 = wr_b(d, 24, 115) in
  let w4 = wr_b(d, 25, 46) in
  let w5 = wr_b(d, 26, 115) in
  let w6 = wr_b(d, 27, 104) in
  wr_b(d, 28, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6) & 0);
fn ls_60(d:int) -> int =
  let w0 = wr64le(d, 0, 7021802808247545698) in
  let w1 = wr_b(d, 8, 112) in
  wr_b(d, 9, 0) + ((w0 + w1) & 0);
fn ls_61(d:int) -> int =
  let w0 = wr64le(d, 0, 8319398009853145903) in
  let w1 = wr64le(d, 8, 7380385434711582511) in
  let w2 = wr64le(d, 16, 8029744607991656296) in
  let w3 = wr64le(d, 24, 8299694727124775796) in
  let w4 = wr_b(d, 32, 104) in
  wr_b(d, 33, 0) + ((w0 + w1 + w2 + w3 + w4) & 0);
fn ls_62(d:int) -> int = wr64le(d, 0, 28548172761362275);
fn ls_63(d:int) -> int =
  let w0 = wr_b(d, 0, 112) in
  let w1 = wr_b(d, 1, 97) in
  let w2 = wr_b(d, 2, 114) in
  let w3 = wr_b(d, 3, 105) in
  let w4 = wr_b(d, 4, 116) in
  let w5 = wr_b(d, 5, 121) in
  wr_b(d, 6, 0) + ((w0 + w1 + w2 + w3 + w4 + w5) & 0);
fn ls_64(d:int) -> int =
  let w0 = wr64le(d, 0, 8317981825891136303) in
  let w1 = wr64le(d, 8, 7434710102129519988) in
  let w2 = wr64le(d, 16, 3419188092629102451) in
  let w3 = wr64le(d, 24, 3687737210778575216) in
  let w4 = wr64le(d, 32, 7598242655783696183) in
  let w5 = wr64le(d, 40, 6860450317593442676) in
  let w6 = wr64le(d, 48, 7290890626729407858) in
  let w7 = wr_b(d, 56, 108) in
  let w8 = wr_b(d, 57, 102) in
  wr_b(d, 58, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8) & 0);
fn ls_65(d:int) -> int =
  let w0 = wr_b(d, 0, 97) in
  let w1 = wr_b(d, 1, 112) in
  let w2 = wr_b(d, 2, 112) in
  let w3 = wr_b(d, 3, 115) in
  wr_b(d, 4, 0) + ((w0 + w1 + w2 + w3) & 0);
fn ls_66(d:int) -> int =
  let w0 = wr64le(d, 0, 8319398009853145903) in
  let w1 = wr64le(d, 8, 3276762806965597743) in
  let w2 = wr64le(d, 16, 3275074798701671792) in
  let w3 = wr64le(d, 24, 7598827579867817330) in
  let w4 = wr_b(d, 32, 111) in
  let w5 = wr_b(d, 33, 110) in
  let w6 = wr_b(d, 34, 46) in
  let w7 = wr_b(d, 35, 115) in
  let w8 = wr_b(d, 36, 104) in
  wr_b(d, 37, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8) & 0);
fn ls_67(d:int) -> int =
  let w0 = wr_b(d, 0, 105) in
  let w1 = wr_b(d, 1, 110) in
  let w2 = wr_b(d, 2, 105) in
  let w3 = wr_b(d, 3, 116) in
  wr_b(d, 4, 0) + ((w0 + w1 + w2 + w3) & 0);
fn ls_68(d:int) -> int =
  let w0 = wr64le(d, 0, 8319398009853145903) in
  let w1 = wr64le(d, 8, 8388357178967418671) in
  let w2 = wr_b(d, 16, 46) in
  let w3 = wr_b(d, 17, 115) in
  let w4 = wr_b(d, 18, 104) in
  wr_b(d, 19, 0) + ((w0 + w1 + w2 + w3 + w4) & 0);
fn ls_69(d:int) -> int =
  let w0 = wr_b(d, 0, 98) in
  let w1 = wr_b(d, 1, 117) in
  let w2 = wr_b(d, 2, 105) in
  let w3 = wr_b(d, 3, 108) in
  let w4 = wr_b(d, 4, 100) in
  wr_b(d, 5, 0) + ((w0 + w1 + w2 + w3 + w4) & 0);
fn ls_70(d:int) -> int =
  let w0 = wr64le(d, 0, 8319398009853145903) in
  let w1 = wr64le(d, 8, 7811904093180618543) in
  let w2 = wr_b(d, 16, 100) in
  let w3 = wr_b(d, 17, 46) in
  let w4 = wr_b(d, 18, 115) in
  let w5 = wr_b(d, 19, 104) in
  wr_b(d, 20, 0) + ((w0 + w1 + w2 + w3 + w4 + w5) & 0);
fn ls_71(d:int) -> int =
  let w0 = wr64le(d, 0, 4998794703301202759) in
  let w1 = wr64le(d, 8, 7956574616011035218) in
  let w2 = wr64le(d, 16, 7885080994132162415) in
  let w3 = wr_b(d, 24, 97) in
  let w4 = wr_b(d, 25, 110) in
  let w5 = wr_b(d, 26, 100) in
  let w6 = wr_b(d, 27, 58) in
  let w7 = wr_b(d, 28, 32) in
  wr_b(d, 29, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7) & 0);
fn ls_72(d:int) -> int =
  let w0 = wr64le(d, 0, 4998794703301202759) in
  let w1 = wr64le(d, 8, 7162263158130365010) in
  let w2 = wr64le(d, 16, 7308332162361615734) in
  let w3 = wr_b(d, 24, 100) in
  let w4 = wr_b(d, 25, 32) in
  let w5 = wr_b(d, 26, 102) in
  let w6 = wr_b(d, 27, 111) in
  let w7 = wr_b(d, 28, 114) in
  let w8 = wr_b(d, 29, 32) in
  wr_b(d, 30, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8) & 0);


// C-string helpers
fn len_step(st:int, _i:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let p = rd64le(st, 8) in let n = rd64le(st, 16) in
   (ub(p, n) == 0) ? wr64le(st, 0, 1) : wr64le(st, 16, n + 1));

fn cstr_len(p:int, scr:int) -> int =
  let s0 = wr64le(wr64le(wr64le(scr, 0, 0), 8, p), 16, 0) in
  rd64le(iterate(len_step, 4096, s0), 16);

fn eq_step(st:int, i:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let ca = ub(rd64le(st, 8), i) in let cb = ub(rd64le(st, 16), i) in
   (ca != cb) ? wr64le(st, 0, 2) : ((ca == 0) ? wr64le(st, 0, 1) : st));

fn cstr_eq(a:int, b:int, scr:int) -> int =
  let s0 = wr64le(wr64le(wr64le(scr, 0, 0), 8, a), 16, b) in
  (rd64le(iterate(eq_step, 64, s0), 0) == 1) ? 1 : 0;

fn copy_step(st:int, i:int) -> int =
  let n = rd64le(st, 0) in
  (i >= n) ? st :
  (let _w = wr_b(rd64le(st, 16), i, ub(rd64le(st, 8), i)) in st + (_w & 0));

fn copy_bytes(src:int, dst:int, n:int, scr:int) -> int =
  let s0 = wr64le(wr64le(wr64le(scr, 0, n), 8, src), 16, dst) in
  (iterate(copy_step, 4096, s0) & 0);

fn join2(dst:int, a:int, b:int, scr:int) -> int =
  let la = cstr_len(a, scr) in
  let lb = cstr_len(b, scr) in
  (la + lb + 1 > 1024) ? (0 - 1) :
  (let _c1 = copy_bytes(a, dst, la, scr) in
   let _c2 = copy_bytes(b, dst + la, lb, scr) in
   let _z = wr_b(dst, la + lb, 0) in
   0 + ((_c1 + _c2 + _z) & 0));

fn join3(dst:int, a:int, b:int, c:int, scr:int) -> int =
  let la = cstr_len(a, scr) in
  let lb = cstr_len(b, scr) in
  let lc = cstr_len(c, scr) in
  (la + lb + lc + 1 > 1024) ? (0 - 1) :
  (let _c1 = copy_bytes(a, dst, la, scr) in
   let _c2 = copy_bytes(b, dst + la, lb, scr) in
   let _c3 = copy_bytes(c, dst + la + lb, lc, scr) in
   let _z = wr_b(dst, la + lb + lc, 0) in
   0 + ((_c1 + _c2 + _c3 + _z) & 0));

effect(write)
fn write_all_step(st:int, _i:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let off = rd64le(st, 24) in let tot = rd64le(st, 32) in
   (off >= tot) ? wr64le(st, 0, 1) :
   (let w = fx_write(rd64le(st, 8), rd64le(st, 16) + off, tot - off) in
    (w <= 0) ? wr64le(st, 0, 2) : wr64le(st, 24, off + w)));

effect(write)
fn w_all(fd:int, buf:int, n:int, scr:int) -> int =
  let s0 = wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, fd), 16, buf), 24, 0), 32, n) in
  (rd64le(iterate(write_all_step, 1024, s0), 0) == 1) ? 0 : 1;

effect(write)
fn w_str(fd:int, s:int, scr:int, wscr:int) -> int =
  w_all(fd, s, cstr_len(s, scr), wscr);

fn digits_step(st:int, _i:int) -> int =
  let v = rd64le(st, 0) in let r = rd64le(st, 8) in
  (v <= 0) ? st :
  (let _w = wr_b(rd64le(st, 16), r, 48 + (v % 10)) in
   wr64le(wr64le(st, 0, v / 10), 8, r + 1) + (_w & 0));

fn rev_copy_step(st:int, i:int) -> int =
  let r = rd64le(st, 0) in
  (i >= r) ? st :
  (let _w = wr_b(rd64le(st, 16), i, ub(rd64le(st, 8), r - 1 - i)) in st + (_w & 0));

effect(write)
fn w_int(fd:int, v0:int, out:int, rev:int, scr:int) -> int =
  let neg = (v0 < 0) ? 1 : 0 in
  let v = (neg != 0) ? (0 - v0) : v0 in
  let _n = (neg != 0) ? w_all(fd, ls_0(scr + 48), 1, scr) : 0 in
  (v == 0) ? (w_all(fd, ls_1(scr + 48), 1, scr) + (_n & 0)) :
  (let df = iterate(digits_step, 24, wr64le(wr64le(wr64le(scr, 0, v), 8, 0), 16, rev)) in
   let r = rd64le(df, 8) in
   let cf = iterate(rev_copy_step, 24, wr64le(wr64le(wr64le(scr, 0, r), 8, rev), 16, out)) in
   w_all(fd, out + ((_n + cf) & 0), r, scr));

// Build envp pointer array from /proc/self/environ into ebuf (32768 B) + eptrs (256*8 B)
effect(read)
fn read_all_step(st:int, _i:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let got = rd64le(st, 24) in let cap = rd64le(st, 32) in
   (got >= cap) ? wr64le(st, 0, 1) :
   (let r = fx_read(rd64le(st, 8), rd64le(st, 16) + got, cap - got) in
    (r <= 0) ? wr64le(st, 0, 1) : wr64le(st, 24, got + r)));

fn env_split_step(st:int, i:int) -> int =
  let n = rd64le(st, 0) in
  (i >= n) ? st :
  (let ebuf = rd64le(st, 8) in
   let eptrs = rd64le(st, 16) in
   let cnt = rd64le(st, 24) in
   let at_start = rd64le(st, 32) in
   let b = ub(ebuf, i) in
   (b == 0) ? wr64le(st, 32, 1) :
   (at_start != 0 && cnt < 255) ?
     (let _wp = wr64le(eptrs, cnt * 8, ebuf + i) in
      wr64le(wr64le(st, 24, cnt + 1), 32, 0) + (_wp & 0)) :
   st);

effect(openat, read, close)
fn load_envp(ebuf:int, eptrs:int, scr:int) -> int =
  let fd = fx_openat(0 - 100, ls_2(scr + 48), 655360, 0) in
  (fd < 0) ? (let _z = wr64le(eptrs, 0, 0) in eptrs + (_z & 0)) :
  (let rf = iterate(read_all_step, 128, wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, fd), 16, ebuf), 24, 0), 32, 32767)) in
   let _cl = fx_close(fd) in
   let n = rd64le(rf, 24) in
   let _nz = wr_b(ebuf, n, 0) in
   let sf = iterate(env_split_step, 32767, wr64le(wr64le(wr64le(wr64le(wr64le(scr, 0, n), 8, ebuf), 16, eptrs), 24, 0), 32, 1)) in
   let cnt = rd64le(sf, 24) in
   let _end = wr64le(eptrs, cnt * 8, 0) in
   eptrs + ((_cl + _nz + _end) & 0));

// find_root: readlink("/proc/self/exe") and strip 3 path components
fn strip3_step(st:int, _k:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let i = rd64le(st, 8) in
   (i < 0) ? wr64le(st, 0, 2) :
   (let p = rd64le(st, 16) in
    (ub(p, i) == 47) ?
      (let sl = rd64le(st, 24) + 1 in
       (sl == 3) ? wr64le(st, 0, 1) : wr64le(wr64le(st, 24, sl), 8, i - 1)) :
    wr64le(st, 8, i - 1)));

fn find_pwd_step(st:int, i:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let eptrs = rd64le(st, 8) in
   let p = rd64le(eptrs, i * 8) in
   (p == 0) ? wr64le(st, 0, 2) :
   ((ub(p, 0) == 80 && ub(p, 1) == 87 && ub(p, 2) == 68 && ub(p, 3) == 61) ?
     wr64le(wr64le(st, 0, 1), 16, p + 4) : st));

fn find_root(root:int, exe:int, eptrs:int, scr:int) -> int =
  let av0 = cli_argv_ptr(0) in
  let l0 = cstr_len(av0, scr) in
  (l0 <= 0) ? (0 - 1) :
  (let _cp = (ub(av0, 0) == 47) ?
     (let _c = copy_bytes(av0, exe, l0, scr) in wr_b(exe, l0, 0) + (_c & 0)) :
     (let pf = iterate(find_pwd_step, 255, wr64le(wr64le(wr64le(scr, 0, 0), 8, eptrs), 16, 0)) in
      (rd64le(pf, 0) == 1) ?
        (let pwd = rd64le(pf, 16) in
         let lp = cstr_len(pwd, scr) in
         (lp + 1 + l0 + 1 > 1024) ? (0 - 1) :
         (let _c1 = copy_bytes(pwd, exe, lp, scr) in
          let _sl = wr_b(exe, lp, 47) in
          let _c2 = copy_bytes(av0, exe + lp + 1, l0, scr) in
          let _zz = wr_b(exe, lp + 1 + l0, 0) in
          0 + ((_c1 + _sl + _c2 + _zz) & 0))) :
        (let _c = copy_bytes(av0, exe, l0, scr) in wr_b(exe, l0, 0) + (_c & 0))) in
   let n = cstr_len(exe + (_cp & 0), scr) in
   let sf = iterate(strip3_step, 1024, wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, n - 1), 16, exe), 24, 0)) in
   (rd64le(sf, 0) != 1) ? (0 - 1) :
   (let idx = rd64le(sf, 8) in
    let _cp2 = copy_bytes(exe, root, idx, scr) in
    let _rz = wr_b(root, idx, 0) in
    0 + ((_cp2 + _rz) & 0)));

// mkdir_p (mode 0700 = 448)
effect(mkdirat)
fn mkdirp_step(st:int, i:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let dir = rd64le(st, 8) in let pbuf = rd64le(st, 16) in
   let c = ub(dir, i) in
   (c == 0) ?
     (let _z = wr_b(pbuf, i, 0) in
      (i == 0) ? wr64le(st, 0, 2) :
      (let r = fx_mkdirat(0 - 100, pbuf + (_z & 0), 448) in
       (r == 0 || r == (0 - 17)) ? wr64le(st, 0, 1) : wr64le(st, 0, 2))) :
   (let _w = wr_b(pbuf, i, c) in
    (c == 47 && i > 0) ?
      (let _z = wr_b(pbuf, i, 0) in
       let r = fx_mkdirat(0 - 100, pbuf + ((_w + _z) & 0), 448) in
       (r < 0 && r != (0 - 17)) ? wr64le(st, 0, 2) :
       (let _sl = wr_b(pbuf, i, 47) in st + (_sl & 0))) :
    st + (_w & 0)));

effect(mkdirat)
fn mkdir_p(path:int, pbuf:int, scr:int) -> int =
  let sf = iterate(mkdirp_step, 1024, wr64le(wr64le(wr64le(scr, 0, 0), 8, path), 16, pbuf)) in
  (rd64le(sf, 0) == 1) ? 0 : (0 - 1);

// call_pure_gs_scaffold(root, mode, name, path, mem)
fn zero_frame_step(st:int, i:int) -> int =
  let _w = wr32le(st, 32 + i * 4, 0) in st + (_w & 0);
fn fill_name_step(st:int, i:int) -> int =
  let n = rd64le(st, 0) in
  (i >= n || i >= 64) ? st :
  (let _w = wr32le(rd64le(st, 16), 32 + i * 4, ub(rd64le(st, 8), i)) in st + (_w & 0));
fn fill_path_step(st:int, i:int) -> int =
  let n = rd64le(st, 0) in
  (i >= n || i >= 192) ? st :
  (let _w = wr32le(rd64le(st, 16), 288 + i * 4, ub(rd64le(st, 8), i)) in st + (_w & 0));

effect(pipe2, fork, dup2, close, execve, exit_group, write, read, wait4)
fn call_pure_gs_scaffold(root:int, mode:int, name:int, path:int, tmp:int, frame:int, obuf:int, av:int, ep:int, scr:int, wscr:int) -> int =
  let _j = join2(tmp, root, ls_3(scr + 48), scr) in
  (_j < 0) ? (0 - 1) :
  (let in_p = frame + 1200 in
   let out_p = frame + 1216 in
   let wst = frame + 1232 in
   let p1 = fx_pipe2(in_p, 0) in
   let p2 = fx_pipe2(out_p, 0) in
   (p1 < 0 || p2 < 0) ? (0 - 2) :
   (let in0 = rd32le(in_p, 0) in let in1 = rd32le(in_p, 4) in
    let out0 = rd32le(out_p, 0) in let out1 = rd32le(out_p, 4) in
    let pid = fx_fork() in
    (pid < 0) ? (0 - 3) :
    (pid == 0) ?
      (let _d0 = fx_dup2(in0, 0) in
       let _d1 = fx_dup2(out1, 1) in
       let _c0 = fx_close(in0) in let _c1 = fx_close(in1) in
       let _c2 = fx_close(out0) in let _c3 = fx_close(out1) in
       let _a0 = wr64le(av, 0, tmp) in let _a1 = wr64le(av, 8, 0) in
       let _e0 = wr64le(ep, 0, 0) in
       let _ex = fx_execve(tmp + ((_d0 + _d1 + _c0 + _c1 + _c2 + _c3 + _a0 + _a1 + _e0) & 0), av, ep) in
       fx_exit(127 + (_ex & 0))) :
    (let _ci = fx_close(in0) in
     let _co = fx_close(out1) in
     let nl = cstr_len(name, scr) in
     let pl = cstr_len(path, scr) in
     let _fh = wr64le(wr64le(wr64le(wr64le(frame, 0, 256), 8, mode), 16, nl), 24, pl) in
     let _fz = iterate(zero_frame_step, 256, frame + ((_ci + _co + _fh) & 0)) in
     let _fn = iterate(fill_name_step, 64, wr64le(wr64le(wr64le(scr, 0, nl), 8, name), 16, frame + (_fz & 0))) in
     let _fp = iterate(fill_path_step, 192, wr64le(wr64le(wr64le(scr, 0, pl), 8, path), 16, frame + (_fn & 0))) in
     let _wr = w_all(in1, frame + (_fp & 0), 1056, wscr) in
     let _cw = fx_close(in1 + (_wr & 0)) in
     let rf = iterate(read_all_step, 64, wr64le(wr64le(wr64le(wr64le(wr64le(wscr, 0, 0), 8, out0 + (_cw & 0)), 16, obuf), 24, 0), 32, 1024)) in
     let got = rd64le(rf, 24) in
     let _cr = fx_close(out0 + (got & 0)) in
     let _ws = wr32le(wst, 0, 0) in
     let _wt = fx_wait4(pid, wst + ((_cw + _cr + _ws) & 0), 0, 0) in
     let st = rd32le(wst, 0) in
     (st != 0 || got != 1024) ? (0 - 4 + (_wt & 0)) :
     (rd32le(obuf, 1020) + (_wt & 0)))));

// run_exec_wait
effect(fork, execve, exit_group, wait4)
fn run_exec_wait(prog:int, av:int, ep:int, wst:int) -> int =
  let pid = fx_fork() in
  (pid < 0) ? (0 - 1) :
  (pid == 0) ? (let _ex = fx_execve(prog, av, ep) in fx_exit(127 + (_ex & 0))) :
  (let _ws = wr32le(wst, 0, 0) in
   let _wt = fx_wait4(pid, wst + (_ws & 0), 0, 0) in
   ((rd32le(wst, 0) >> 8) & 255) + (_wt & 0));

// verify_zero_libc_elf64
effect(openat, read, close)
fn ph_check_step(st:int, _i:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let rem = rd64le(st, 8) in
   (rem <= 0) ? wr64le(st, 0, 1) :
   (let fd = rd64le(st, 16) in let ph = rd64le(st, 24) in
    let n = fx_read(fd, ph, 56) in
    (n != 56) ? wr64le(st, 0, 2) :
    (let pt = rd32le(ph, 0) in
     (pt == 2 || pt == 3) ? wr64le(st, 0, 3) :
     wr64le(st, 8, rem - 1))));

effect(openat, read, close)
fn verify_zero_libc_elf64(path:int, hdr:int, scr:int) -> int =
  let fd = fx_openat(0 - 100, path, 655360, 0) in
  (fd < 0) ? (0 - 1) :
  (let n = fx_read(fd, hdr, 64) in
   (n != 64) ? (let _c = fx_close(fd) in (0 - 2) + (_c & 0)) :
   (ub(hdr, 0) != 127 || ub(hdr, 1) != 69 || ub(hdr, 2) != 76 || ub(hdr, 3) != 70 || ub(hdr, 4) != 2) ?
     (let _c = fx_close(fd) in (0 - 3) + (_c & 0)) :
   (let phoff = rd64le(hdr, 32) in
    let phentsz = rd16le(hdr, 54) in
    let phnum = rd16le(hdr, 56) in
    (phentsz < 56 || phnum == 0 || phnum > 32 || phoff != 64) ?
      (let _c = fx_close(fd) in (0 - 4) + (_c & 0)) :
    (let sf = iterate(ph_check_step, 32, wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, phnum), 16, fd), 24, hdr + 64)) in
     let _c = fx_close(fd) in
     let d = rd64le(sf, 0) in
     (d == 1) ? (0 + (_c & 0)) : ((d == 2) ? ((0 - 5) + (_c & 0)) : ((0 - 6) + (_c & 0))))));

// cmd_list_std
effect(read, write)
fn stream_fd_step(st:int, _i:int) -> int =
  (rd64le(st, 0) != 0) ? st :
  (let r = fx_read(rd64le(st, 8), rd64le(st, 16), 4096) in
   (r <= 0) ? wr64le(st, 0, 1) :
   (let _w = w_all(1, rd64le(st, 16), r, rd64le(st, 24)) in st + (_w & 0)));

effect(openat, read, write, close)
fn cmd_list_std(root:int, tmp:int, buf:int, scr:int, wscr:int) -> int =
  let _j = join2(tmp, root, ls_4(scr + 48), scr) in
  (_j < 0) ? 1 :
  (let fd = fx_openat(0 - 100, tmp, 655360, 0) in
   (fd < 0) ? (let _e = w_str(2, ls_5(scr + 48), scr, wscr) in 1 + (_e & 0)) :
   (let _sf = iterate(stream_fd_step, 1024, wr64le(wr64le(wr64le(wr64le(scr, 0, 0), 8, fd), 16, buf), 24, wscr)) in
    let _cl = fx_close(fd) in
    0 + ((_sf + _cl) & 0)));

// cmd_new_service
effect(pipe2, fork, dup2, close, execve, exit_group, write, read, wait4, openat, mkdirat)
fn cmd_new_service(root:int, name:int, tdir:int, mem:int, eptrs:int) -> int =
  let tmp = mem + 2048 in
  let frame = mem + 4096 in
  let obuf = mem + 6144 in
  let av = mem + 8192 in
  let ep = mem + 9216 in
  let scr = mem + 10240 in
  let wscr = mem + 10496 in
  let out = mem + 10752 in
  let rev = mem + 10816 in
  let v = call_pure_gs_scaffold(root, 0, name, tdir, tmp, frame, obuf, av, ep, scr, wscr) in
  (v != 0) ?
    (let _a = w_str(2, ls_6(scr + 48), scr, wscr) in
     let _b = w_int(2, v, out, rev, wscr) in
     let _c = (v == 104) ? w_str(2, ls_7(scr + 48), scr, wscr) :
              (v == 103) ? w_str(2, ls_8(scr + 48), scr, wscr) :
              (v == 102) ? w_str(2, ls_9(scr + 48), scr, wscr) :
              w_str(2, ls_10(scr + 48), scr, wscr) in
     1 + ((_a + _b + _c) & 0)) :
  (let svc_dir = mem + 12288 in
   let bin_dir = mem + 13312 in
   let main_gs = mem + 14336 in
   let out_elf = mem + 15360 in
   let out_ext = mem + 16384 in
   let kit_gs = mem + 17408 in
   let comp_sh = mem + 18432 in
   let j1 = join3(svc_dir, tdir, ls_11(scr + 48), name, scr) in
   let j2 = join2(bin_dir, svc_dir, ls_12(scr + 48), scr) in
   let j3 = join2(main_gs, svc_dir, ls_13(scr + 48), scr) in
   let j4 = join3(out_elf, bin_dir, ls_11(scr + 48), name, scr) in
   let j5 = join2(out_ext, out_elf, ls_14(scr + 48), scr) in
   let j6 = join2(kit_gs, root, ls_15(scr + 48), scr) in
   let j7 = join2(comp_sh, root, ls_16(scr + 48), scr) in
   (j1 < 0 || j2 < 0 || j3 < 0 || j4 < 0 || j5 < 0 || j6 < 0 || j7 < 0) ?
     (let _e = w_str(2, ls_17(scr + 48), scr, wscr) in 1 + (_e & 0)) :
   (let mp = mkdir_p(bin_dir, tmp, scr) in
    (mp < 0) ? (let _e = w_str(2, ls_18(scr + 48), scr, wscr) in 1 + (_e & 0)) :
    (let fd = fx_openat(0 - 100, main_gs, 131649, 420) in
     (fd < 0) ? (let _e = w_str(2, ls_19(scr + 48), scr, wscr) in 1 + (_e & 0)) :
     (let _wt = w_str(fd, ls_20(obuf), scr, wscr) in
      let _cl = fx_close(fd + (_wt & 0)) in
      let _a0 = wr64le(av, 0, comp_sh) in
      let _a1 = wr64le(av, 8, main_gs) in
      let _a2 = wr64le(av, 16, out_ext) in
      let _a3 = wr64le(av, 24, ls_21(scr + 48)) in
      let _a4 = wr64le(av, 32, kit_gs) in
      let _a5 = wr64le(av, 40, ls_22(scr + 48)) in
      let _a6 = wr64le(av, 48, ls_1(scr + 48)) in
      let _a7 = wr64le(av, 56, ls_23(scr + 48)) in
      let _a8 = wr64le(av, 64, ls_24(scr + 48)) in
      let _a9 = wr64le(av, 72, ls_25(scr + 48)) in
      let _a10 = wr64le(av, 80, 0) in
      let cr = run_exec_wait(comp_sh, av + ((_cl + _a0 + _a1 + _a2 + _a3 + _a4 + _a5 + _a6 + _a7 + _a8 + _a9 + _a10) & 0), eptrs, frame + 1232) in
      (cr != 0) ? (let _e = w_str(2, ls_26(scr + 48), scr, wscr) in 1 + (_e & 0)) :
      (let vr = verify_zero_libc_elf64(out_ext, obuf, scr) in
       (vr != 0) ? (let _e = w_str(2, ls_27(scr + 48), scr, wscr) in 1 + (_e & 0)) :
       (let _o1 = w_str(1, ls_28(scr + 48), scr, wscr) in
        let _o2 = w_str(1, name, scr, wscr) in
        let _o3 = w_str(1, ls_29(scr + 48), scr, wscr) in
        let _o4 = w_str(1, out_ext, scr, wscr) in
        let _o5 = w_str(1, ls_30(scr + 48), scr, wscr) in
        0 + ((_o1 + _o2 + _o3 + _o4 + _o5) & 0)))))));

fn copy_dargv_step(st:int, k:int) -> int =
  let ac = rd64le(st, 0) in
  let i = 2 + k in
  (i >= ac || k >= 62) ? st :
  (let _w = wr64le(rd64le(st, 8), (1 + k) * 8, cli_argv_ptr(i)) in
   wr64le(st, 16, 2 + k) + (_w & 0));

effect(write)
fn print_help(sbuf:int, scr:int, wscr:int) -> int =
  w_str(1, ls_31(sbuf), scr, wscr);

// Memory layout (65536 bytes):
//   0:     root (1024)
//   1024:  exe (1024)
//   2048:  tmp (1024)
//   4096:  frame (1536)
//   6144:  obuf (1024)
//   8192:  av (512)
//   9216:  ep (64)
//   10240: scr (256)
//   10496: wscr (256)
//   10752: out (64)
//   10816: rev (64)
//   12288..19456: new-service paths
//   20480: ebuf (32768)
//   53248: eptrs (2048)
//   55296: sbuf (4096)
effect(mmap, read, write, close, dup2, fork, execve, exit_group, wait4, openat, mkdirat, pipe2)
fn main() -> int =
  let ac = cli_argc() in
  let mem = fx_mmap(65536) in
  (mem < 0) ? 1 :
  (let root = mem in
   let exe = mem + 1024 in
   let tmp = mem + 2048 in
   let frame = mem + 4096 in
   let obuf = mem + 6144 in
   let av = mem + 8192 in
   let ep = mem + 9216 in
   let scr = mem + 10240 in
   let wscr = mem + 10496 in
   let out = mem + 10752 in
   let rev = mem + 10816 in
   let ebuf = mem + 20480 in
   let eptrs = mem + 53248 in
   let sbuf = mem + 55296 in
   (let eptrs_loaded = load_envp(ebuf, eptrs, scr) in find_root(root, exe, eptrs_loaded, scr) < 0) ?
     (let _e = w_str(2, ls_32(scr + 48), scr, wscr) in 1 + (_e & 0)) :
   (ac < 2 || cstr_eq(cli_argv_ptr(1), ls_33(scr + 48), scr) != 0 || cstr_eq(cli_argv_ptr(1), ls_34(scr + 48), scr) != 0 || cstr_eq(cli_argv_ptr(1), ls_35(scr + 48), scr) != 0) ?
     (let _h = print_help(sbuf, scr, wscr) in 0 + (_h & 0)) :
   (let cmd = cli_argv_ptr(1) in
    (cstr_eq(cmd, ls_36(scr + 48), scr) != 0) ?
      cmd_list_std(root, tmp, sbuf, scr, wscr) :
    (cstr_eq(cmd, ls_37(scr + 48), scr) != 0) ?
      (let r = call_pure_gs_scaffold(root, 2, ls_38(scr + 48), ls_38(scr + 48), tmp, frame, obuf, av, ep, scr, wscr) in
       let rf = call_pure_gs_scaffold(root, 0, ls_39(out), ls_40(obuf), tmp, frame, obuf, av, ep, scr, wscr) in
       (r == 12 && rf == 104) ?
         (let _o = w_str(1, ls_41(scr + 48), scr, wscr) in 0 + (_o & 0)) :
       (let _a = w_str(2, ls_42(scr + 48), scr, wscr) in
        let _b = w_int(2, r, out, rev, wscr) in
        let _c = w_str(2, ls_43(scr + 48), scr, wscr) in
        let _d = w_int(2, rf, out, rev, wscr) in
        let _e = w_str(2, ls_30(scr + 48), scr, wscr) in
        1 + ((_a + _b + _c + _d + _e) & 0))) :
    (cstr_eq(cmd, ls_44(scr + 48), scr) != 0) ?
      ((ac < 4) ? (let _e = w_str(2, ls_45(scr + 48), scr, wscr) in 2 + (_e & 0)) :
       (let v = call_pure_gs_scaffold(root, 0, cli_argv_ptr(2), cli_argv_ptr(3), tmp, frame, obuf, av, ep, scr, wscr) in
        let l = call_pure_gs_scaffold(root, 1, cli_argv_ptr(2), cli_argv_ptr(3), tmp, frame, obuf, av, ep, scr, wscr) in
        let _a = w_str(1, ls_46(scr + 48), scr, wscr) in
        let _b = w_int(1, v, out, rev, wscr) in
        let _c = w_str(1, ls_47(scr + 48), scr, wscr) in
        let _d = w_int(1, l, out, rev, wscr) in
        let _e = w_str(1, ls_30(scr + 48), scr, wscr) in
        ((v == 0) ? 0 : 1) + ((_a + _b + _c + _d + _e) & 0))) :
    (cstr_eq(cmd, ls_48(scr + 48), scr) != 0) ?
      ((ac < 4) ? (let _e = w_str(2, ls_49(scr + 48), scr, wscr) in 2 + (_e & 0)) :
       cmd_new_service(root, cli_argv_ptr(2), cli_argv_ptr(3), mem, load_envp(ebuf, eptrs, scr))) :
    (let rel =
       (cstr_eq(cmd, ls_50(scr + 48), scr) != 0) ? ls_51(scr + 48) :
       (cstr_eq(cmd, ls_52(scr + 48), scr) != 0) ? ls_53(scr + 48) :
       (cstr_eq(cmd, ls_54(scr + 48), scr) != 0) ? ls_55(scr + 48) :
       (cstr_eq(cmd, ls_56(scr + 48), scr) != 0) ? ls_57(scr + 48) :
       (cstr_eq(cmd, ls_58(scr + 48), scr) != 0) ? ls_59(scr + 48) :
       (cstr_eq(cmd, ls_60(scr + 48), scr) != 0) ? ls_61(scr + 48) :
       (cstr_eq(cmd, ls_62(scr + 48), scr) != 0) ? ls_16(scr + 48) :
       (cstr_eq(cmd, ls_63(scr + 48), scr) != 0) ? ls_64(scr + 48) :
       (cstr_eq(cmd, ls_65(scr + 48), scr) != 0) ? ls_66(scr + 48) :
       (cstr_eq(cmd, ls_67(scr + 48), scr) != 0) ? ls_68(scr + 48) :
       (cstr_eq(cmd, ls_69(scr + 48), scr) != 0) ? ls_70(scr + 48) : 0 in
     (rel == 0) ?
       (let _a = w_str(2, ls_71(scr + 48), scr, wscr) in
        let _b = w_str(2, cmd, scr, wscr) in
        let _c = w_str(2, ls_30(scr + 48), scr, wscr) in
        2 + ((_a + _b + _c) & 0)) :
     (let _j = join2(tmp, root, rel, scr) in
      (_j < 0) ? 1 :
      (let _ep = load_envp(ebuf, eptrs, scr) in
       let _a0 = wr64le(av, 0, tmp) in
       let df = iterate(copy_dargv_step, 62, wr64le(wr64le(wr64le(scr, 0, ac), 8, av + (_a0 & 0)), 16, 1)) in
       let k = rd64le(df, 16) in
       let _az = wr64le(av, k * 8, 0) in
       let _ex = fx_execve(tmp, av + (_az & 0), _ep) in
       let _e1 = w_str(2, ls_72(scr + 48), scr, wscr) in
       let _e2 = w_str(2, tmp, scr, wscr) in
       let _e3 = w_str(2, ls_30(scr + 48), scr, wscr) in
       127 + ((_ex + _e1 + _e2 + _e3) & 0))))));
