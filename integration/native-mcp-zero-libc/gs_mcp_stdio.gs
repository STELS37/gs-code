// Pure-GS zero-libc gs_mcp_stdio.gs (replaces gs_mcp_stdio.c)
// Zero recursion, zero DCE, DET=true, INTERP=0 DYN_SEC=0 NEEDED=0.
// pool_bytes=3643 chunks=152
import "std/arena.gs";
import "std/codec_json.gs";

/// Opens file at path read-only with O_RDONLY and O_NOFOLLOW.
effect(openat)     fn w27_mcps_fx_open_ro(p:int) -> int = sys_openat(0 - 100, p, 655360, 0);
/// Opens directory at path read-only with O_DIRECTORY.
effect(openat)     fn w27_mcps_fx_open_dir(p:int) -> int = sys_openat(0 - 100, p, 720896, 0);
/// Reads up to n bytes from fd into buffer ptr.
effect(read)       fn w27_mcps_fx_read(fd:int, p:int, n:int) -> int = sys_read(fd, p, n);
/// Seeks fd to SEEK_END and returns file size in bytes.
effect(read)       fn fx_lseek_end(fd:int) -> int = sys_lseek(fd, 0, 2);
/// Writes up to n bytes from buffer ptr to fd.
effect(write)      fn w27_mcps_fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);
/// Closes file descriptor fd via sys_close.
effect(close)      fn w27_mcps_fx_close(fd:int) -> int = sys_close(fd);
/// Reads directory entries from dir fd into buffer using getdents64(2).
effect(read)       fn w27_mcps_fx_getdents64(fd:int, p:int, n:int) -> int = sys_getdents64(fd, p, n);
/// Creates a pipe with flags via pipe2(2).
effect(proc)       fn w27_mcps_fx_pipe2(fds:int, fl:int) -> int = sys_pipe2(fds, fl);
/// Duplicates file descriptor oldfd onto newfd via dup2(2).
effect(proc)       fn w27_mcps_fx_dup2(o:int, n:int) -> int = sys_dup2(o, n);
/// Forks a child process via sys_fork.
effect(proc)       fn w27_mcps_fx_fork() -> int = sys_fork();
/// Replaces current process image via execve(2).
effect(proc)       fn w27_mcps_fx_execve(p:int, av:int, ev:int) -> int = sys_execve(p, av, ev);
/// Waits for child process pid exit status via wait4(2).
effect(proc)       fn w27_mcps_fx_wait4(pid:int, st:int) -> int = sys_wait4(pid, st, 0, 0);
/// Terminates current process with status code via exit_group(2).
effect(exit_group) fn w27_mcps_fx_exit(c:int) -> int = sys_exit(c);

/// Loads unsigned byte from arena buffer b at offset off.
fn ld8(b:int, off:int) -> int = buf_byte(b, off);
/// Stores byte val into arena buffer b at offset off.
fn st8(b:int, off:int, v:int) -> int = buf_set_byte(b, off, v & 255);
/// Iterate step writing 64-bit word bytes into buffer b.
fn w27_mcps_wr64_step(acc:int, i:int, b:int, off:int, v:int) -> int =
  acc + buf_set_byte(b, off + i, (v >> (i << 3)) & 255);

/// Loads 64-bit state slot idx from arena buffer b.
fn ls(b:int, slot:int) -> int = buf_u64(b, 8192 + slot * 8);
/// Stores 64-bit value v into state slot idx of arena buffer b.
fn ss(b:int, slot:int, v:int) -> int = buf_set_u64(b, 8192 + slot * 8, v);

/// Initializes pool bytes at b+0 (24 B): "{\"jsonrpc\":\"2.0\",\"id\": | n".
fn ip_0(b:int) -> int = (buf_set_u64(b, 0, 8102660104549704315) & 0) + (buf_set_u64(b, 8, 2463519789029139043) & 0) + buf_set_byte(b, 16, 44) + buf_set_byte(b, 17, 34) + buf_set_byte(b, 18, 105) + buf_set_byte(b, 19, 100) + buf_set_byte(b, 20, 34) + buf_set_byte(b, 21, 58) + buf_set_byte(b, 23, 110);
/// Initializes pool bytes at b+24 (24 B): "ull | ,\"error\":{\"code\": | ,\"".
fn ip_1(b:int) -> int = buf_set_byte(b, 24, 117) + buf_set_byte(b, 25, 108) + buf_set_byte(b, 26, 108) + (buf_set_u64(b, 28, 2482168881970749996) & 0) + (buf_set_u64(b, 36, 2478497599504677690) & 0) + buf_set_byte(b, 44, 58) + buf_set_byte(b, 46, 44) + buf_set_byte(b, 47, 34);
/// Initializes pool bytes at b+48 (24 B): "message\":\" | \"}}\n | ,\"result".
fn ip_2(b:int) -> int = (buf_set_u64(b, 48, 2478500838183757165) & 0) + buf_set_byte(b, 56, 58) + buf_set_byte(b, 57, 34) + buf_set_byte(b, 59, 34) + buf_set_byte(b, 60, 125) + buf_set_byte(b, 61, 125) + buf_set_byte(b, 62, 10) + (buf_set_u64(b, 64, 8389209344368058924) & 0);
/// Initializes pool bytes at b+72 (24 B): "\":{\"content\":[{\"type\":\"t".
fn ip_3(b:int) -> int = (buf_set_u64(b, 72, 8389765627408759330) & 0) + (buf_set_u64(b, 80, 2484679924669247077) & 0) + (buf_set_u64(b, 88, 8368314977012971892) & 0);
/// Initializes pool bytes at b+96 (24 B): "ext\",\"text\":\" | \"}],\"isErr".
fn ip_4(b:int) -> int = (buf_set_u64(b, 96, 7310505668081121381) & 0) + buf_set_byte(b, 104, 120) + buf_set_byte(b, 105, 116) + buf_set_byte(b, 106, 34) + buf_set_byte(b, 107, 58) + buf_set_byte(b, 108, 34) + (buf_set_u64(b, 110, 5004459206432881954) & 0) + buf_set_byte(b, 118, 114) + buf_set_byte(b, 119, 114);
/// Initializes pool bytes at b+120 (24 B): "or\": | true}}\n | false}}\n | 01".
fn ip_5(b:int) -> int = buf_set_byte(b, 120, 111) + buf_set_byte(b, 121, 114) + buf_set_byte(b, 122, 34) + buf_set_byte(b, 123, 58) + buf_set_byte(b, 125, 116) + buf_set_byte(b, 126, 114) + buf_set_byte(b, 127, 117) + buf_set_byte(b, 128, 101) + buf_set_byte(b, 129, 125) + buf_set_byte(b, 130, 125) + buf_set_byte(b, 131, 10) + (buf_set_u64(b, 133, 755898187149762918) & 0) + buf_set_byte(b, 142, 48) + buf_set_byte(b, 143, 49);
/// Initializes pool bytes at b+144 (24 B): "23456789abcdef | -32700 | -3".
fn ip_6(b:int) -> int = (buf_set_u64(b, 144, 4123106164818064178) & 0) + buf_set_byte(b, 152, 97) + buf_set_byte(b, 153, 98) + buf_set_byte(b, 154, 99) + buf_set_byte(b, 155, 100) + buf_set_byte(b, 156, 101) + buf_set_byte(b, 157, 102) + buf_set_byte(b, 159, 45) + buf_set_byte(b, 160, 51) + buf_set_byte(b, 161, 50) + buf_set_byte(b, 162, 55) + buf_set_byte(b, 163, 48) + buf_set_byte(b, 164, 48) + buf_set_byte(b, 166, 45) + buf_set_byte(b, 167, 51);
/// Initializes pool bytes at b+168 (24 B): "2600 | -32601 | -32602 | Parse".
fn ip_7(b:int) -> int = buf_set_byte(b, 168, 50) + buf_set_byte(b, 169, 54) + buf_set_byte(b, 170, 48) + buf_set_byte(b, 171, 48) + buf_set_byte(b, 173, 45) + buf_set_byte(b, 174, 51) + buf_set_byte(b, 175, 50) + buf_set_byte(b, 176, 54) + buf_set_byte(b, 177, 48) + buf_set_byte(b, 178, 49) + buf_set_byte(b, 180, 45) + buf_set_byte(b, 181, 51) + buf_set_byte(b, 182, 50) + buf_set_byte(b, 183, 54) + buf_set_byte(b, 184, 48) + buf_set_byte(b, 185, 50) + buf_set_byte(b, 187, 80) + buf_set_byte(b, 188, 97) + buf_set_byte(b, 189, 114) + buf_set_byte(b, 190, 115) + buf_set_byte(b, 191, 101);
/// Initializes pool bytes at b+192 (24 B): " error | Invalid Request | I".
fn ip_8(b:int) -> int = buf_set_byte(b, 192, 32) + buf_set_byte(b, 193, 101) + buf_set_byte(b, 194, 114) + buf_set_byte(b, 195, 114) + buf_set_byte(b, 196, 111) + buf_set_byte(b, 197, 114) + (buf_set_u64(b, 199, 2334106421097295433) & 0) + buf_set_byte(b, 207, 82) + buf_set_byte(b, 208, 101) + buf_set_byte(b, 209, 113) + buf_set_byte(b, 210, 117) + buf_set_byte(b, 211, 101) + buf_set_byte(b, 212, 115) + buf_set_byte(b, 213, 116) + buf_set_byte(b, 215, 73);
/// Initializes pool bytes at b+216 (24 B): "nvalid params | Invalid fi".
fn ip_9(b:int) -> int = (buf_set_u64(b, 216, 8079568135455340142) & 0) + buf_set_byte(b, 224, 97) + buf_set_byte(b, 225, 114) + buf_set_byte(b, 226, 97) + buf_set_byte(b, 227, 109) + buf_set_byte(b, 228, 115) + (buf_set_u64(b, 230, 2334106421097295433) & 0) + buf_set_byte(b, 238, 102) + buf_set_byte(b, 239, 105);
/// Initializes pool bytes at b+240 (24 B): "le path | Invalid symbol n".
fn ip_10(b:int) -> int = buf_set_byte(b, 240, 108) + buf_set_byte(b, 241, 101) + buf_set_byte(b, 242, 32) + buf_set_byte(b, 243, 112) + buf_set_byte(b, 244, 97) + buf_set_byte(b, 245, 116) + buf_set_byte(b, 246, 104) + (buf_set_u64(b, 248, 2334106421097295433) & 0) + (buf_set_u64(b, 256, 7935461769075325299) & 0);
/// Initializes pool bytes at b+264 (24 B): "ame | Invalid manifest pat".
fn ip_11(b:int) -> int = buf_set_byte(b, 264, 97) + buf_set_byte(b, 265, 109) + buf_set_byte(b, 266, 101) + (buf_set_u64(b, 268, 2334106421097295433) & 0) + (buf_set_u64(b, 276, 8391162021251277165) & 0) + buf_set_byte(b, 284, 32) + buf_set_byte(b, 285, 112) + buf_set_byte(b, 286, 97) + buf_set_byte(b, 287, 116);
/// Initializes pool bytes at b+288 (24 B): "h | Manifest not found | Unk".
fn ip_12(b:int) -> int = buf_set_byte(b, 288, 104) + (buf_set_u64(b, 290, 8391162021251277133) & 0) + (buf_set_u64(b, 298, 8462094514430897696) & 0) + buf_set_byte(b, 306, 110) + buf_set_byte(b, 307, 100) + buf_set_byte(b, 309, 85) + buf_set_byte(b, 310, 110) + buf_set_byte(b, 311, 107);
/// Initializes pool bytes at b+312 (24 B): "nown tool | Method not fou".
fn ip_13(b:int) -> int = (buf_set_u64(b, 312, 8029764343265980270) & 0) + buf_set_byte(b, 320, 108) + (buf_set_u64(b, 322, 7935452973083419981) & 0) + buf_set_byte(b, 330, 111) + buf_set_byte(b, 331, 116) + buf_set_byte(b, 332, 32) + buf_set_byte(b, 333, 102) + buf_set_byte(b, 334, 111) + buf_set_byte(b, 335, 117);
/// Initializes pool bytes at b+336 (24 B): "nd | id | method | params | name".
fn ip_14(b:int) -> int = buf_set_byte(b, 336, 110) + buf_set_byte(b, 337, 100) + buf_set_byte(b, 339, 105) + buf_set_byte(b, 340, 100) + buf_set_byte(b, 342, 109) + buf_set_byte(b, 343, 101) + buf_set_byte(b, 344, 116) + buf_set_byte(b, 345, 104) + buf_set_byte(b, 346, 111) + buf_set_byte(b, 347, 100) + buf_set_byte(b, 349, 112) + buf_set_byte(b, 350, 97) + buf_set_byte(b, 351, 114) + buf_set_byte(b, 352, 97) + buf_set_byte(b, 353, 109) + buf_set_byte(b, 354, 115) + buf_set_byte(b, 356, 110) + buf_set_byte(b, 357, 97) + buf_set_byte(b, 358, 109) + buf_set_byte(b, 359, 101);
/// Initializes pool bytes at b+361 (23 B): "arguments | file | symbol | m".
fn ip_15(b:int) -> int = (buf_set_u64(b, 361, 8389754676633367137) & 0) + buf_set_byte(b, 369, 115) + buf_set_byte(b, 371, 102) + buf_set_byte(b, 372, 105) + buf_set_byte(b, 373, 108) + buf_set_byte(b, 374, 101) + buf_set_byte(b, 376, 115) + buf_set_byte(b, 377, 121) + buf_set_byte(b, 378, 109) + buf_set_byte(b, 379, 98) + buf_set_byte(b, 380, 111) + buf_set_byte(b, 381, 108) + buf_set_byte(b, 383, 109);
/// Initializes pool bytes at b+384 (24 B): "anifest | notifications/in".
fn ip_16(b:int) -> int = buf_set_byte(b, 384, 97) + buf_set_byte(b, 385, 110) + buf_set_byte(b, 386, 105) + buf_set_byte(b, 387, 102) + buf_set_byte(b, 388, 101) + buf_set_byte(b, 389, 115) + buf_set_byte(b, 390, 116) + (buf_set_u64(b, 392, 7017568532950183790) & 0) + (buf_set_u64(b, 400, 7955942389547231604) & 0);
/// Initializes pool bytes at b+408 (24 B): "itialized | initialize | pin".
fn ip_17(b:int) -> int = (buf_set_u64(b, 408, 7312272859201107049) & 0) + buf_set_byte(b, 416, 100) + (buf_set_u64(b, 418, 7596553777019711081) & 0) + buf_set_byte(b, 426, 122) + buf_set_byte(b, 427, 101) + buf_set_byte(b, 429, 112) + buf_set_byte(b, 430, 105) + buf_set_byte(b, 431, 110);
/// Initializes pool bytes at b+432 (23 B): "g | tools/list | tools/call".
fn ip_18(b:int) -> int = buf_set_byte(b, 432, 103) + (buf_set_u64(b, 434, 7596498844254170996) & 0) + buf_set_byte(b, 442, 115) + buf_set_byte(b, 443, 116) + (buf_set_u64(b, 445, 7017504817160351604) & 0) + buf_set_byte(b, 453, 108) + buf_set_byte(b, 454, 108);
/// Initializes pool bytes at b+456 (24 B): ",\"result\":{\"protocolVers".
fn ip_19(b:int) -> int = (buf_set_u64(b, 456, 8389209344368058924) & 0) + (buf_set_u64(b, 464, 8390050456754928162) & 0) + (buf_set_u64(b, 472, 8318822883567559535) & 0);
/// Initializes pool bytes at b+480 (24 B): "ion\":\"2024-11-05\",\"capab".
fn ip_20(b:int) -> int = (buf_set_u64(b, 480, 3472875895737184105) & 0) + (buf_set_u64(b, 488, 3832612972193985586) & 0) + (buf_set_u64(b, 496, 7089070852035193890) & 0);
/// Initializes pool bytes at b+504 (24 B): "ilities\":{\"tools\":{}},\"s".
fn ip_21(b:int) -> int = (buf_set_u64(b, 504, 2482439323210312809) & 0) + (buf_set_u64(b, 512, 8317145136326933306) & 0) + (buf_set_u64(b, 520, 8296242381057636898) & 0);
/// Initializes pool bytes at b+528 (24 B): "erverInfo\":{\"name\":\"gs-c".
fn ip_22(b:int) -> int = (buf_set_u64(b, 528, 7380917594984182373) & 0) + (buf_set_u64(b, 536, 7881701917250429551) & 0) + (buf_set_u64(b, 544, 7146495070499906149) & 0);
/// Initializes pool bytes at b+552 (24 B): "ode-mcp-zero-libc\",\"vers".
fn ip_23(b:int) -> int = (buf_set_u64(b, 552, 3274226249662555247) & 0) + (buf_set_u64(b, 560, 7091318030670652794) & 0) + (buf_set_u64(b, 568, 8318823019760591459) & 0);
/// Initializes pool bytes at b+576 (24 B): "ion\":\"0.4.0\"}}}\n | ,\"resul".
fn ip_24(b:int) -> int = (buf_set_u64(b, 576, 3328197757707906921) & 0) + (buf_set_u64(b, 584, 755898288866078260) & 0) + buf_set_byte(b, 593, 44) + buf_set_byte(b, 594, 34) + buf_set_byte(b, 595, 114) + buf_set_byte(b, 596, 101) + buf_set_byte(b, 597, 115) + buf_set_byte(b, 598, 117) + buf_set_byte(b, 599, 108);
/// Initializes pool bytes at b+600 (24 B): "t\":{}}\n | ,\"result\":{\"tool".
fn ip_25(b:int) -> int = buf_set_byte(b, 600, 116) + buf_set_byte(b, 601, 34) + buf_set_byte(b, 602, 58) + buf_set_byte(b, 603, 123) + buf_set_byte(b, 604, 125) + buf_set_byte(b, 605, 125) + buf_set_byte(b, 606, 10) + (buf_set_u64(b, 608, 8389209344368058924) & 0) + (buf_set_u64(b, 616, 7813586423096490530) & 0);
/// Initializes pool bytes at b+624 (24 B): "s\":[ | {\"name\":\"gs_doctor\"".
fn ip_26(b:int) -> int = buf_set_byte(b, 624, 115) + buf_set_byte(b, 625, 34) + buf_set_byte(b, 626, 58) + buf_set_byte(b, 627, 91) + (buf_set_u64(b, 629, 4189022123868430971) & 0) + (buf_set_u64(b, 637, 8386669407982806818) & 0) + buf_set_byte(b, 645, 111) + buf_set_byte(b, 646, 114) + buf_set_byte(b, 647, 34);
/// Initializes pool bytes at b+648 (24 B): ",\"description\":\"Run read".
fn ip_27(b:int) -> int = (buf_set_u64(b, 648, 7598244868600898092) & 0) + (buf_set_u64(b, 656, 2466321603649696880) & 0) + (buf_set_u64(b, 664, 7233174017378514258) & 0);
/// Initializes pool bytes at b+672 (24 B): "-only GS Code zero-libc ".
fn ip_28(b:int) -> int = (buf_set_u64(b, 672, 6000800734376783661) & 0) + (buf_set_u64(b, 680, 7312192564838220576) & 0) + (buf_set_u64(b, 688, 2333817236834054002) & 0);
/// Initializes pool bytes at b+696 (24 B): "doctor gates (scripts/gs".
fn ip_29(b:int) -> int = (buf_set_u64(b, 696, 7431065208180928356) & 0) + (buf_set_u64(b, 704, 7166115551916684385) & 0) + (buf_set_u64(b, 712, 8315667409884178802) & 0);
/// Initializes pool bytes at b+720 (24 B): "-doctor.sh)\",\"inputSchem".
fn ip_30(b:int) -> int = (buf_set_u64(b, 720, 3346860018764833837) & 0) + (buf_set_u64(b, 728, 7955927789673736307) & 0) + (buf_set_u64(b, 736, 7882821498593113456) & 0);
/// Initializes pool bytes at b+744 (24 B): "a\":{\"type\":\"object\",\"pro".
fn ip_31(b:int) -> int = (buf_set_u64(b, 744, 8104636695875035745) & 0) + (buf_set_u64(b, 752, 7307761574817178213) & 0) + (buf_set_u64(b, 760, 8030604377626670179) & 0);
/// Initializes pool bytes at b+768 (24 B): "perties\":{}}}, | {\"name\":\"".
fn ip_32(b:int) -> int = (buf_set_u64(b, 768, 2482439323210900848) & 0) + buf_set_byte(b, 776, 58) + buf_set_byte(b, 777, 123) + buf_set_byte(b, 778, 125) + buf_set_byte(b, 779, 125) + buf_set_byte(b, 780, 125) + buf_set_byte(b, 781, 44) + (buf_set_u64(b, 783, 4189022123868430971) & 0) + buf_set_byte(b, 791, 34);
/// Initializes pool bytes at b+792 (24 B): "gs_verify\",\"description\"".
fn ip_33(b:int) -> int = (buf_set_u64(b, 792, 7379555244526498663) & 0) + (buf_set_u64(b, 800, 7166182912821043833) & 0) + (buf_set_u64(b, 808, 2481042943443495282) & 0);
/// Initializes pool bytes at b+816 (24 B): ":\"Run read-only GS Code ".
fn ip_34(b:int) -> int = (buf_set_u64(b, 816, 7309940803962544698) & 0) + (buf_set_u64(b, 824, 2340020702963131489) & 0) + (buf_set_u64(b, 832, 2334382410891809607) & 0);
/// Initializes pool bytes at b+840 (24 B): "release seal verificatio".
fn ip_35(b:int) -> int = (buf_set_u64(b, 840, 2334398844012094834) & 0) + (buf_set_u64(b, 848, 8243124574600914291) & 0) + (buf_set_u64(b, 856, 8028075772393121385) & 0);
/// Initializes pool bytes at b+864 (24 B): "n (scripts/gs-release-ch".
fn ip_36(b:int) -> int = (buf_set_u64(b, 864, 8100131176261886062) & 0) + (buf_set_u64(b, 872, 7309955118851388276) & 0) + (buf_set_u64(b, 880, 7521905716389569900) & 0);
/// Initializes pool bytes at b+888 (24 B): "eck.sh)\",\"inputSchema\":{".
fn ip_37(b:int) -> int = (buf_set_u64(b, 888, 2461613515244004197) & 0) + (buf_set_u64(b, 896, 6013560528195625516) & 0) + (buf_set_u64(b, 904, 8879447417156888675) & 0);
/// Initializes pool bytes at b+912 (24 B): "\"type\":\"object\",\"propert".
fn ip_38(b:int) -> int = (buf_set_u64(b, 912, 2466321565012816930) & 0) + (buf_set_u64(b, 920, 3180232257129046639) & 0) + (buf_set_u64(b, 928, 8390880589325168674) & 0);
/// Initializes pool bytes at b+936 (24 B): "ies\":{}}}, | {\"name\":\"gs_l".
fn ip_39(b:int) -> int = (buf_set_u64(b, 936, 9042519116446131561) & 0) + buf_set_byte(b, 944, 125) + buf_set_byte(b, 945, 44) + (buf_set_u64(b, 947, 4189022123868430971) & 0) + buf_set_byte(b, 955, 34) + buf_set_byte(b, 956, 103) + buf_set_byte(b, 957, 115) + buf_set_byte(b, 958, 95) + buf_set_byte(b, 959, 108);
/// Initializes pool bytes at b+960 (24 B): "ist_apps\",\"description\":".
fn ip_40(b:int) -> int = (buf_set_u64(b, 960, 8318272075268911977) & 0) + (buf_set_u64(b, 968, 8242558622326991906) & 0) + (buf_set_u64(b, 976, 4189032028197646441) & 0);
/// Initializes pool bytes at b+984 (24 B): "\"Read canonical pure-GS ".
fn ip_41(b:int) -> int = (buf_set_u64(b, 984, 7017488259876213282) & 0) + (buf_set_u64(b, 992, 2336349386296946542) & 0) + (buf_set_u64(b, 1000, 2329283692581778800) & 0);
/// Initializes pool bytes at b+1008 (24 B): "apps manifest (apps/pure".
fn ip_42(b:int) -> int = (buf_set_u64(b, 1008, 7953758403056136289) & 0) + (buf_set_u64(b, 1016, 7000881305271756393) & 0) + (buf_set_u64(b, 1024, 7310034269868617840) & 0);
/// Initializes pool bytes at b+1032 (24 B): "-gs/manifest.json) via d".
fn ip_43(b:int) -> int = (buf_set_u64(b, 1032, 7597116742996027181) & 0) + (buf_set_u64(b, 1040, 8030879308286485862) & 0) + (buf_set_u64(b, 1048, 7214873708628814190) & 0);
/// Initializes pool bytes at b+1056 (24 B): "irect syscall\",\"inputSch".
fn ip_44(b:int) -> int = (buf_set_u64(b, 1056, 8751374185166893673) & 0) + (buf_set_u64(b, 1064, 2462380945334952819) & 0) + (buf_set_u64(b, 1072, 7521947562290474601) & 0);
/// Initializes pool bytes at b+1080 (24 B): "ema\":{\"type\":\"object\",\"p".
fn ip_45(b:int) -> int = (buf_set_u64(b, 1080, 8368386547222932837) & 0) + (buf_set_u64(b, 1088, 7092925571212341369) & 0) + (buf_set_u64(b, 1096, 8080069207949272426) & 0);
/// Initializes pool bytes at b+1104 (24 B): "roperties\":{}}}, | {\"name\"".
fn ip_46(b:int) -> int = (buf_set_u64(b, 1104, 7307499905062301554) & 0) + (buf_set_u64(b, 1112, 3205856487649452659) & 0) + buf_set_byte(b, 1121, 123) + buf_set_byte(b, 1122, 34) + buf_set_byte(b, 1123, 110) + buf_set_byte(b, 1124, 97) + buf_set_byte(b, 1125, 109) + buf_set_byte(b, 1126, 101) + buf_set_byte(b, 1127, 34);
/// Initializes pool bytes at b+1128 (24 B): ":\"gs_arena_bench\",\"descr".
fn ip_47(b:int) -> int = (buf_set_u64(b, 1128, 7310012207761662522) & 0) + (buf_set_u64(b, 1136, 7521977184360030574) & 0) + (buf_set_u64(b, 1144, 8242558622326991906) & 0);
/// Initializes pool bytes at b+1152 (24 B): "iption\":\"Read agentic ar".
fn ip_48(b:int) -> int = (buf_set_u64(b, 1152, 4189032028197646441) & 0) + (buf_set_u64(b, 1160, 7449270874150359586) & 0) + (buf_set_u64(b, 1168, 8241904404407807589) & 0);
/// Initializes pool bytes at b+1176 (24 B): "ena benchmark results (d".
fn ip_49(b:int) -> int = (buf_set_u64(b, 1176, 7164775529317494373) & 0) + (buf_set_u64(b, 1184, 7309940791028313448) & 0) + (buf_set_u64(b, 1192, 7217054083107812723) & 0);
/// Initializes pool bytes at b+1200 (24 B): "ocs/AGENTIC_ARENA_RESULT".
fn ip_50(b:int) -> int = (buf_set_u64(b, 1200, 5639992453645951855) & 0) + (buf_set_u64(b, 1208, 5640004549076011348) & 0) + (buf_set_u64(b, 1216, 6074323813549629249) & 0);
/// Initializes pool bytes at b+1224 (24 B): "S.md) via direct syscall".
fn ip_51(b:int) -> int = (buf_set_u64(b, 1224, 7599296783384915539) & 0) + (buf_set_u64(b, 1232, 8386658473162842209) & 0) + (buf_set_u64(b, 1240, 7812726533347963680) & 0);
/// Initializes pool bytes at b+1248 (24 B): "\",\"inputSchema\":{\"type\":".
fn ip_52(b:int) -> int = (buf_set_u64(b, 1248, 8391737100187348002) & 0) + (buf_set_u64(b, 1256, 4189017725888652115) & 0) + (buf_set_u64(b, 1264, 4189022137156379259) & 0);
/// Initializes pool bytes at b+1272 (24 B): "\"object\",\"properties\":{}".
fn ip_53(b:int) -> int = (buf_set_u64(b, 1272, 2482718581815668514) & 0) + (buf_set_u64(b, 1280, 8243118316935193132) & 0) + (buf_set_u64(b, 1288, 9041884596515727732) & 0);
/// Initializes pool bytes at b+1296 (24 B): "}}, | {\"name\":\"gs_std_dedu".
fn ip_54(b:int) -> int = buf_set_byte(b, 1296, 125) + buf_set_byte(b, 1297, 125) + buf_set_byte(b, 1298, 44) + (buf_set_u64(b, 1300, 4189022123868430971) & 0) + (buf_set_u64(b, 1308, 6873746970145679138) & 0) + buf_set_byte(b, 1316, 100) + buf_set_byte(b, 1317, 101) + buf_set_byte(b, 1318, 100) + buf_set_byte(b, 1319, 117);
/// Initializes pool bytes at b+1320 (24 B): "p_index\",\"description\":\"".
fn ip_55(b:int) -> int = (buf_set_u64(b, 1320, 2483846676518362992) & 0) + (buf_set_u64(b, 1328, 7598244868600898092) & 0) + (buf_set_u64(b, 1336, 2466321603649696880) & 0);
/// Initializes pool bytes at b+1344 (24 B): "Aggregate evolution/std-".
fn ip_56(b:int) -> int = (buf_set_u64(b, 1344, 8386097666549311297) & 0) + (buf_set_u64(b, 1352, 8391732706658295909) & 0) + (buf_set_u64(b, 1360, 3270867267443650409) & 0);
/// Initializes pool bytes at b+1368 (24 B): "semantic-index.tsv (tota".
fn ip_57(b:int) -> int = (buf_set_u64(b, 1368, 7163384699739268467) & 0) + (buf_set_u64(b, 1376, 8371761134200318253) & 0) + (buf_set_u64(b, 1384, 7022360263657551475) & 0);
/// Initializes pool bytes at b+1392 (24 B): "l/unique/duplicates) via".
fn ip_58(b:int) -> int = (buf_set_u64(b, 1392, 7310874267744546668) & 0) + (buf_set_u64(b, 1400, 7017568558837490735) & 0) + (buf_set_u64(b, 1408, 7019271374740088180) & 0);
/// Initializes pool bytes at b+1416 (24 B): " direct syscall\",\"inputS".
fn ip_59(b:int) -> int = (buf_set_u64(b, 1416, 2338603393874486304) & 0) + (buf_set_u64(b, 1424, 2480476660310440307) & 0) + (buf_set_u64(b, 1432, 6013560528195625516) & 0);
/// Initializes pool bytes at b+1440 (24 B): "chema\":{\"type\":\"object\",".
fn ip_60(b:int) -> int = (buf_set_u64(b, 1440, 8879447417156888675) & 0) + (buf_set_u64(b, 1448, 2466321565012816930) & 0) + (buf_set_u64(b, 1456, 3180232257129046639) & 0);
/// Initializes pool bytes at b+1464 (24 B): "\"properties\":{}}}, | {\"nam".
fn ip_61(b:int) -> int = (buf_set_u64(b, 1464, 8390880589325168674) & 0) + (buf_set_u64(b, 1472, 9042519116446131561) & 0) + buf_set_byte(b, 1480, 125) + buf_set_byte(b, 1481, 44) + buf_set_byte(b, 1483, 123) + buf_set_byte(b, 1484, 34) + buf_set_byte(b, 1485, 110) + buf_set_byte(b, 1486, 97) + buf_set_byte(b, 1487, 109);
/// Initializes pool bytes at b+1488 (24 B): "e\":\"gs_zero_node_status\"".
fn ip_62(b:int) -> int = (buf_set_u64(b, 1488, 8817893482207781477) & 0) + (buf_set_u64(b, 1496, 7306087015340012133) & 0) + (buf_set_u64(b, 1504, 2482456962322953055) & 0);
/// Initializes pool bytes at b+1512 (24 B): ",\"description\":\"Report l".
fn ip_63(b:int) -> int = (buf_set_u64(b, 1512, 7598244868600898092) & 0) + (buf_set_u64(b, 1520, 2466321603649696880) & 0) + (buf_set_u64(b, 1528, 7791355390195688786) & 0);
/// Initializes pool bytes at b+1536 (24 B): "ive active scripts/*.mjs".
fn ip_64(b:int) -> int = (buf_set_u64(b, 1536, 7598807740087367273) & 0) + (buf_set_u64(b, 1544, 8100131176261379446) & 0) + (buf_set_u64(b, 1552, 8316579706936718196) & 0);
/// Initializes pool bytes at b+1560 (24 B): ", src/**/*.mjs counts, a".
fn ip_65(b:int) -> int = (buf_set_u64(b, 1560, 3038293002783236140) & 0) + (buf_set_u64(b, 1568, 7142835909945076271) & 0) + (buf_set_u64(b, 1576, 6998642695320008047) & 0);
/// Initializes pool bytes at b+1584 (24 B): "nd S1-S5 ELF byte total ".
fn ip_66(b:int) -> int = (buf_set_u64(b, 1584, 3842464596948444270) & 0) + (buf_set_u64(b, 1592, 8392847271339509024) & 0) + (buf_set_u64(b, 1600, 2336349459412426853) & 0);
/// Initializes pool bytes at b+1608 (24 B): "via direct syscalls\",\"in".
fn ip_67(b:int) -> int = (buf_set_u64(b, 1608, 7310021023936637302) & 0) + (buf_set_u64(b, 1616, 7017579609833108579) & 0) + (buf_set_u64(b, 1624, 7955927789678586988) & 0);
/// Initializes pool bytes at b+1632 (24 B): "putSchema\":{\"type\":\"obje".
fn ip_68(b:int) -> int = (buf_set_u64(b, 1632, 7882821498593113456) & 0) + (buf_set_u64(b, 1640, 8104636695875035745) & 0) + (buf_set_u64(b, 1648, 7307761574817178213) & 0);
/// Initializes pool bytes at b+1656 (24 B): "ct\",\"properties\":{}}}, | {".
fn ip_69(b:int) -> int = (buf_set_u64(b, 1656, 8030604377626670179) & 0) + (buf_set_u64(b, 1664, 2482439323210900848) & 0) + buf_set_byte(b, 1672, 58) + buf_set_byte(b, 1673, 123) + buf_set_byte(b, 1674, 125) + buf_set_byte(b, 1675, 125) + buf_set_byte(b, 1676, 125) + buf_set_byte(b, 1677, 44) + buf_set_byte(b, 1679, 123);
/// Initializes pool bytes at b+1680 (24 B): "\"name\":\"gs_query_symbol\"".
fn ip_70(b:int) -> int = (buf_set_u64(b, 1680, 2466321564960910882) & 0) + (buf_set_u64(b, 1688, 8751168581021954919) & 0) + (buf_set_u64(b, 1696, 2480479963308454751) & 0);
/// Initializes pool bytes at b+1704 (24 B): ",\"description\":\"Extract ".
fn ip_71(b:int) -> int = (buf_set_u64(b, 1704, 7598244868600898092) & 0) + (buf_set_u64(b, 1712, 2466321603649696880) & 0) + (buf_set_u64(b, 1720, 2338603376695343173) & 0);
/// Initializes pool bytes at b+1728 (24 B): "a top-level .gs function".
fn ip_72(b:int) -> int = (buf_set_u64(b, 1728, 7308266256244940897) & 0) + (buf_set_u64(b, 1736, 2338326079345550710) & 0) + (buf_set_u64(b, 1744, 7957695015192261990) & 0);
/// Initializes pool bytes at b+1752 (24 B): " via scripts/gs-query.sh".
fn ip_73(b:int) -> int = (buf_set_u64(b, 1752, 8242558325928588832) & 0) + (buf_set_u64(b, 1760, 3275074807526617193) & 0) + (buf_set_u64(b, 1768, 7526410501411403121) & 0);
/// Initializes pool bytes at b+1776 (24 B): " (restricted to apps/pur".
fn ip_74(b:int) -> int = (buf_set_u64(b, 1776, 7598263560299489312) & 0) + (buf_set_u64(b, 1784, 2337214414100722787) & 0) + (buf_set_u64(b, 1792, 8247621641701453921) & 0);
/// Initializes pool bytes at b+1800 (24 B): "e-gs/, std/, examples/)\"".
fn ip_75(b:int) -> int = (buf_set_u64(b, 1800, 8295679095927680357) & 0) + (buf_set_u64(b, 1808, 7023474807738950772) & 0) + (buf_set_u64(b, 1816, 2461550844004036717) & 0);
/// Initializes pool bytes at b+1824 (24 B): ",\"inputSchema\":{\"type\":\"".
fn ip_76(b:int) -> int = (buf_set_u64(b, 1824, 6013560528195625516) & 0) + (buf_set_u64(b, 1832, 8879447417156888675) & 0) + (buf_set_u64(b, 1840, 2466321565012816930) & 0);
/// Initializes pool bytes at b+1848 (24 B): "object\",\"properties\":{\"f".
fn ip_77(b:int) -> int = (buf_set_u64(b, 1848, 3180232257129046639) & 0) + (buf_set_u64(b, 1856, 8390880589325168674) & 0) + (buf_set_u64(b, 1864, 7359580230693119337) & 0);
/// Initializes pool bytes at b+1872 (24 B): "ile\":{\"type\":\"string\"},\"".
fn ip_78(b:int) -> int = (buf_set_u64(b, 1872, 8368386547223194729) & 0) + (buf_set_u64(b, 1880, 8391088163801886841) & 0) + (buf_set_u64(b, 1888, 2462480682982467954) & 0);
/// Initializes pool bytes at b+1896 (24 B): "symbol\":{\"type\":\"string\"".
fn ip_79(b:int) -> int = (buf_set_u64(b, 1896, 4189029829056493939) & 0) + (buf_set_u64(b, 1904, 4189022137156379259) & 0) + (buf_set_u64(b, 1912, 2479071519061603106) & 0);
/// Initializes pool bytes at b+1920 (24 B): "}},\"required\":[\"file\",\"s".
fn ip_80(b:int) -> int = (buf_set_u64(b, 1920, 8462656715679890813) & 0) + (buf_set_u64(b, 1928, 2475636339557888617) & 0) + (buf_set_u64(b, 1936, 8296241989811988838) & 0);
/// Initializes pool bytes at b+1944 (24 B): "ymbol\"]}}, | {\"name\":\"gs_i".
fn ip_81(b:int) -> int = (buf_set_u64(b, 1944, 9033414276695616889) & 0) + buf_set_byte(b, 1952, 125) + buf_set_byte(b, 1953, 44) + (buf_set_u64(b, 1955, 4189022123868430971) & 0) + buf_set_byte(b, 1963, 34) + buf_set_byte(b, 1964, 103) + buf_set_byte(b, 1965, 115) + buf_set_byte(b, 1966, 95) + buf_set_byte(b, 1967, 105);
/// Initializes pool bytes at b+1968 (24 B): "ncremental_metrics\",\"des".
fn ip_82(b:int) -> int = (buf_set_u64(b, 1968, 8389754676365648750) & 0) + (buf_set_u64(b, 1976, 7598263500302937185) & 0) + (buf_set_u64(b, 1984, 8315162384941609827) & 0);
/// Initializes pool bytes at b+1992 (24 B): "cription\":\"Run non-mutat".
fn ip_83(b:int) -> int = (buf_set_u64(b, 1992, 7957695015410037347) & 0) + (buf_set_u64(b, 2000, 7935463993595017762) & 0) + (buf_set_u64(b, 2008, 8386112028832263791) & 0);
/// Initializes pool bytes at b+2016 (24 B): "ing incremental S1-S5 bu".
fn ip_84(b:int) -> int = (buf_set_u64(b, 2016, 8242553140812410473) & 0) + (buf_set_u64(b, 2024, 2336349459394686309) & 0) + (buf_set_u64(b, 2032, 8458358463556038995) & 0);
/// Initializes pool bytes at b+2040 (24 B): "ild metrics into /tmp vi".
fn ip_85(b:int) -> int = (buf_set_u64(b, 2040, 8247328336991513705) & 0) + (buf_set_u64(b, 2048, 8031165433303491433) & 0) + (buf_set_u64(b, 2056, 7599297088479047456) & 0);
/// Initializes pool bytes at b+2064 (24 B): "a scripts/gs-incremental".
fn ip_86(b:int) -> int = (buf_set_u64(b, 2064, 8390322045806911585) & 0) + (buf_set_u64(b, 2072, 7164779701123624819) & 0) + (buf_set_u64(b, 2080, 7809651246334043506) & 0);
/// Initializes pool bytes at b+2088 (24 B): "-build.sh\",\"inputSchema\"".
fn ip_87(b:int) -> int = (buf_set_u64(b, 2088, 8299681580078948909) & 0) + (buf_set_u64(b, 2096, 8462385097653101160) & 0) + (buf_set_u64(b, 2104, 2477381552340947828) & 0);
/// Initializes pool bytes at b+2112 (24 B): ":{\"type\":\"object\",\"prope".
fn ip_88(b:int) -> int = (buf_set_u64(b, 2112, 2478510836879096634) & 0) + (buf_set_u64(b, 2120, 8386658438686384698) & 0) + (buf_set_u64(b, 2128, 7309464732520557602) & 0);
/// Initializes pool bytes at b+2136 (24 B): "rties\":{\"file\":{\"type\":\"".
fn ip_89(b:int) -> int = (buf_set_u64(b, 2136, 8879447494332347506) & 0) + (buf_set_u64(b, 2144, 8879447434320242210) & 0) + (buf_set_u64(b, 2152, 2466321565012816930) & 0);
/// Initializes pool bytes at b+2160 (24 B): "string\"}},\"required\":[\"f".
fn ip_90(b:int) -> int = (buf_set_u64(b, 2160, 9016883127862326387) & 0) + (buf_set_u64(b, 2168, 7599104626778057853) & 0) + (buf_set_u64(b, 2176, 7359545046320047474) & 0);
/// Initializes pool bytes at b+2184 (24 B): "ile\"]}}, | {\"name\":\"gs_cap".
fn ip_91(b:int) -> int = (buf_set_u64(b, 2184, 3205856348720163945) & 0) + (buf_set_u64(b, 2193, 4189022123868430971) & 0) + buf_set_byte(b, 2201, 34) + buf_set_byte(b, 2202, 103) + buf_set_byte(b, 2203, 115) + buf_set_byte(b, 2204, 95) + buf_set_byte(b, 2205, 99) + buf_set_byte(b, 2206, 97) + buf_set_byte(b, 2207, 112);
/// Initializes pool bytes at b+2208 (24 B): "_policy_check\",\"descript".
fn ip_92(b:int) -> int = (buf_set_u64(b, 2208, 6879639210227101791) & 0) + (buf_set_u64(b, 2216, 2462380940889253987) & 0) + (buf_set_u64(b, 2224, 8390322045806929252) & 0);
/// Initializes pool bytes at b+2232 (24 B): "ion\":\"Read capability ma".
fn ip_93(b:int) -> int = (buf_set_u64(b, 2232, 7300935579002105705) & 0) + (buf_set_u64(b, 2240, 7089070852035077217) & 0) + (buf_set_u64(b, 2248, 7020303100156669033) & 0);
/// Initializes pool bytes at b+2256 (24 B): "nifest and run scripts/t".
fn ip_94(b:int) -> int = (buf_set_u64(b, 2256, 6998721859905022318) & 0) + (buf_set_u64(b, 2264, 8295751964321408110) & 0) + (buf_set_u64(b, 2272, 8372037176244400739) & 0);
/// Initializes pool bytes at b+2280 (24 B): "est-cap-io-e2e.sh verifi".
fn ip_95(b:int) -> int = (buf_set_u64(b, 2280, 3274224007690613605) & 0) + (buf_set_u64(b, 2288, 8299682430410649449) & 0) + (buf_set_u64(b, 2296, 7594873761656348776) & 0);
/// Initializes pool bytes at b+2304 (24 B): "cation (allowlist paths ".
fn ip_96(b:int) -> int = (buf_set_u64(b, 2304, 2891432385561518435) & 0) + (buf_set_u64(b, 2312, 8316297447142616161) & 0) + (buf_set_u64(b, 2320, 2338327480595652724) & 0);
/// Initializes pool bytes at b+2328 (24 B): "only)\",\"inputSchema\":{\"t".
fn ip_97(b:int) -> int = (buf_set_u64(b, 2328, 2462380657790971503) & 0) + (buf_set_u64(b, 2336, 7521947562290474601) & 0) + (buf_set_u64(b, 2344, 8368386547222932837) & 0);
/// Initializes pool bytes at b+2352 (24 B): "ype\":\"object\",\"propertie".
fn ip_98(b:int) -> int = (buf_set_u64(b, 2352, 7092925571212341369) & 0) + (buf_set_u64(b, 2360, 8080069207949272426) & 0) + (buf_set_u64(b, 2368, 7307499905062301554) & 0);
/// Initializes pool bytes at b+2376 (24 B): "s\":{\"manifest\":{\"type\":\"".
fn ip_99(b:int) -> int = (buf_set_u64(b, 2376, 7953758411776729715) & 0) + (buf_set_u64(b, 2384, 8879447498861930089) & 0) + (buf_set_u64(b, 2392, 2466321565012816930) & 0);
/// Initializes pool bytes at b+2400 (24 B): "string\"}}}} | ]}}\n | gs_list".
fn ip_100(b:int) -> int = (buf_set_u64(b, 2400, 9016883127862326387) & 0) + buf_set_byte(b, 2408, 125) + buf_set_byte(b, 2409, 125) + buf_set_byte(b, 2410, 125) + buf_set_byte(b, 2412, 93) + buf_set_byte(b, 2413, 125) + buf_set_byte(b, 2414, 125) + buf_set_byte(b, 2415, 10) + buf_set_byte(b, 2417, 103) + buf_set_byte(b, 2418, 115) + buf_set_byte(b, 2419, 95) + buf_set_byte(b, 2420, 108) + buf_set_byte(b, 2421, 105) + buf_set_byte(b, 2422, 115) + buf_set_byte(b, 2423, 116);
/// Initializes pool bytes at b+2424 (24 B): "_apps | gs_arena_bench | gs_".
fn ip_101(b:int) -> int = buf_set_byte(b, 2424, 95) + buf_set_byte(b, 2425, 97) + buf_set_byte(b, 2426, 112) + buf_set_byte(b, 2427, 112) + buf_set_byte(b, 2428, 115) + (buf_set_u64(b, 2430, 7020660411051504487) & 0) + buf_set_byte(b, 2438, 95) + buf_set_byte(b, 2439, 98) + buf_set_byte(b, 2440, 101) + buf_set_byte(b, 2441, 110) + buf_set_byte(b, 2442, 99) + buf_set_byte(b, 2443, 104) + buf_set_byte(b, 2445, 103) + buf_set_byte(b, 2446, 115) + buf_set_byte(b, 2447, 95);
/// Initializes pool bytes at b+2448 (24 B): "std_dedup_index | gs_zero_".
fn ip_102(b:int) -> int = (buf_set_u64(b, 2448, 8458997481880188019) & 0) + buf_set_byte(b, 2456, 112) + buf_set_byte(b, 2457, 95) + buf_set_byte(b, 2458, 105) + buf_set_byte(b, 2459, 110) + buf_set_byte(b, 2460, 100) + buf_set_byte(b, 2461, 101) + buf_set_byte(b, 2462, 120) + (buf_set_u64(b, 2464, 6876840936188375911) & 0);
/// Initializes pool bytes at b+2472 (24 B): "node_status | gs_doctor | gs".
fn ip_103(b:int) -> int = (buf_set_u64(b, 2472, 7022364572537614190) & 0) + buf_set_byte(b, 2480, 116) + buf_set_byte(b, 2481, 117) + buf_set_byte(b, 2482, 115) + (buf_set_u64(b, 2484, 8031153365584933735) & 0) + buf_set_byte(b, 2492, 114) + buf_set_byte(b, 2494, 103) + buf_set_byte(b, 2495, 115);
/// Initializes pool bytes at b+2496 (23 B): "_verify | gs_query_symbol".
fn ip_104(b:int) -> int = buf_set_byte(b, 2496, 95) + buf_set_byte(b, 2497, 118) + buf_set_byte(b, 2498, 101) + buf_set_byte(b, 2499, 114) + buf_set_byte(b, 2500, 105) + buf_set_byte(b, 2501, 102) + buf_set_byte(b, 2502, 121) + (buf_set_u64(b, 2504, 8751168581021954919) & 0) + buf_set_byte(b, 2512, 95) + buf_set_byte(b, 2513, 115) + buf_set_byte(b, 2514, 121) + buf_set_byte(b, 2515, 109) + buf_set_byte(b, 2516, 98) + buf_set_byte(b, 2517, 111) + buf_set_byte(b, 2518, 108);
/// Initializes pool bytes at b+2520 (24 B): "gs_incremental_metrics | g".
fn ip_105(b:int) -> int = (buf_set_u64(b, 2520, 7310014471041151847) & 0) + (buf_set_u64(b, 2528, 7881137038742676845) & 0) + buf_set_byte(b, 2536, 101) + buf_set_byte(b, 2537, 116) + buf_set_byte(b, 2538, 114) + buf_set_byte(b, 2539, 105) + buf_set_byte(b, 2540, 99) + buf_set_byte(b, 2541, 115) + buf_set_byte(b, 2543, 103);
/// Initializes pool bytes at b+2544 (24 B): "s_cap_policy_check | apps/".
fn ip_106(b:int) -> int = (buf_set_u64(b, 2544, 8030023071876472691) & 0) + (buf_set_u64(b, 2552, 7307199657118230892) & 0) + buf_set_byte(b, 2560, 99) + buf_set_byte(b, 2561, 107) + buf_set_byte(b, 2563, 97) + buf_set_byte(b, 2564, 112) + buf_set_byte(b, 2565, 112) + buf_set_byte(b, 2566, 115) + buf_set_byte(b, 2567, 47);
/// Initializes pool bytes at b+2568 (24 B): "pure-gs/manifest.json | ..".
fn ip_107(b:int) -> int = (buf_set_u64(b, 2568, 3419189986777527664) & 0) + (buf_set_u64(b, 2576, 8391162021251277165) & 0) + buf_set_byte(b, 2584, 46) + buf_set_byte(b, 2585, 106) + buf_set_byte(b, 2586, 115) + buf_set_byte(b, 2587, 111) + buf_set_byte(b, 2588, 110) + buf_set_byte(b, 2590, 46) + buf_set_byte(b, 2591, 46);
/// Initializes pool bytes at b+2592 (24 B): "/../apps/pure-gs/manifes".
fn ip_108(b:int) -> int = (buf_set_u64(b, 2592, 8318272074459000367) & 0) + (buf_set_u64(b, 2600, 8315665150698156079) & 0) + (buf_set_u64(b, 2608, 8315164890018966831) & 0);
/// Initializes pool bytes at b+2616 (24 B): "t.json | apps/pure-gs/mani".
fn ip_109(b:int) -> int = buf_set_byte(b, 2616, 116) + buf_set_byte(b, 2617, 46) + buf_set_byte(b, 2618, 106) + buf_set_byte(b, 2619, 115) + buf_set_byte(b, 2620, 111) + buf_set_byte(b, 2621, 110) + (buf_set_u64(b, 2623, 8247621641701453921) & 0) + (buf_set_u64(b, 2631, 7953758467480038757) & 0) + buf_set_byte(b, 2639, 105);
/// Initializes pool bytes at b+2640 (24 B): "fest.json not found | docs".
fn ip_110(b:int) -> int = (buf_set_u64(b, 2640, 8030879308286485862) & 0) + (buf_set_u64(b, 2648, 8027139070292271214) & 0) + buf_set_byte(b, 2656, 117) + buf_set_byte(b, 2657, 110) + buf_set_byte(b, 2658, 100) + buf_set_byte(b, 2660, 100) + buf_set_byte(b, 2661, 111) + buf_set_byte(b, 2662, 99) + buf_set_byte(b, 2663, 115);
/// Initializes pool bytes at b+2664 (24 B): "/AGENTIC_ARENA_RESULTS.m".
fn ip_111(b:int) -> int = (buf_set_u64(b, 2664, 4848499168987529519) & 0) + (buf_set_u64(b, 2672, 5935534638323876191) & 0) + (buf_set_u64(b, 2680, 7867317220585853765) & 0);
/// Initializes pool bytes at b+2688 (24 B): "d | ../../docs/AGENTIC_ARE".
fn ip_112(b:int) -> int = buf_set_byte(b, 2688, 100) + (buf_set_u64(b, 2690, 8026592311270911534) & 0) + (buf_set_u64(b, 2698, 6074869119708001123) & 0) + buf_set_byte(b, 2706, 73) + buf_set_byte(b, 2707, 67) + buf_set_byte(b, 2708, 95) + buf_set_byte(b, 2709, 65) + buf_set_byte(b, 2710, 82) + buf_set_byte(b, 2711, 69);
/// Initializes pool bytes at b+2712 (24 B): "NA_RESULTS.md | docs/AGENT".
fn ip_113(b:int) -> int = buf_set_u64(b, 2712, 5500394077102752078)+buf_set_byte(b, 2720, 84)+buf_set_byte(b, 2721, 83)+buf_set_byte(b, 2722, 46)+buf_set_byte(b, 2723, 109)+buf_set_byte(b, 2724, 100) + buf_set_u64(b, 2726, 4992030384018648932)+buf_set_byte(b, 2734, 78)+buf_set_byte(b, 2735, 84);
/// Initializes pool bytes at b+2736 (24 B): "IC_ARENA_RESULTS.md not ".
fn ip_114(b:int) -> int = buf_set_u64(b, 2736, 4705774880235144009)+buf_set_u64(b, 2744, 6004508132544696927)+buf_set_u64(b, 2752, 2338616625292668206);
/// Initializes pool bytes at b+2760 (24 B): "found | evolution/std-sema".
fn ip_115(b:int) -> int = buf_set_byte(b, 2760, 102) + buf_set_byte(b, 2761, 111) + buf_set_byte(b, 2762, 117) + buf_set_byte(b, 2763, 110) + buf_set_byte(b, 2764, 100) + buf_set_u64(b, 2766, 8028075858443859557)+buf_set_u64(b, 2774, 7310236529626132334)+buf_set_byte(b, 2782, 109)+buf_set_byte(b, 2783, 97);
/// Initializes pool bytes at b+2784 (24 B): "ntic-index.tsv | ../../evo".
fn ip_116(b:int) -> int = buf_set_u64(b, 2784, 7236837294893266030)+buf_set_byte(b, 2792, 101)+buf_set_byte(b, 2793, 120)+buf_set_byte(b, 2794, 46)+buf_set_byte(b, 2795, 116)+buf_set_byte(b, 2796, 115)+buf_set_byte(b, 2797, 118) + buf_set_u64(b, 2799, 8531276944513117742)+buf_set_byte(b, 2807, 111);
/// Initializes pool bytes at b+2808 (24 B): "lution/std-semantic-inde".
fn ip_117(b:int) -> int = buf_set_u64(b, 2808, 8299974063056778604)+buf_set_u64(b, 2816, 7953758699404485748)+buf_set_u64(b, 2824, 7306085893513898356);
/// Initializes pool bytes at b+2832 (24 B): "x.tsv | evolution/std-sema".
fn ip_118(b:int) -> int = buf_set_byte(b, 2832, 120) + buf_set_byte(b, 2833, 46) + buf_set_byte(b, 2834, 116) + buf_set_byte(b, 2835, 115) + buf_set_byte(b, 2836, 118) + buf_set_u64(b, 2838, 8028075858443859557)+buf_set_u64(b, 2846, 7310236529626132334)+buf_set_byte(b, 2854, 109)+buf_set_byte(b, 2855, 97);
/// Initializes pool bytes at b+2856 (24 B): "ntic-index.tsv not found".
fn ip_119(b:int) -> int = buf_set_u64(b, 2856, 7236837294893266030)+buf_set_u64(b, 2864, 7935472781669333093)+buf_set_u64(b, 2872, 7236850772546188399);
/// Initializes pool bytes at b+2881 (23 B): "/bin/sh | scripts/gs-doct".
fn ip_120(b:int) -> int = buf_set_byte(b, 2881, 47) + buf_set_byte(b, 2882, 98) + buf_set_byte(b, 2883, 105) + buf_set_byte(b, 2884, 110) + buf_set_byte(b, 2885, 47) + buf_set_byte(b, 2886, 115) + buf_set_byte(b, 2887, 104) + buf_set_u64(b, 2889, 3419204568258601843)+buf_set_byte(b, 2897, 103)+buf_set_byte(b, 2898, 115)+buf_set_byte(b, 2899, 45)+buf_set_byte(b, 2900, 100)+buf_set_byte(b, 2901, 111)+buf_set_byte(b, 2902, 99)+buf_set_byte(b, 2903, 116);
/// Initializes pool bytes at b+2904 (24 B): "or.sh | scripts/gs-release".
fn ip_121(b:int) -> int = buf_set_byte(b, 2904, 111) + buf_set_byte(b, 2905, 114) + buf_set_byte(b, 2906, 46) + buf_set_byte(b, 2907, 115) + buf_set_byte(b, 2908, 104) + buf_set_u64(b, 2910, 3419204568258601843)+buf_set_u64(b, 2918, 7018134777289864039)+buf_set_byte(b, 2926, 115)+buf_set_byte(b, 2927, 101);
/// Initializes pool bytes at b+2928 (24 B): "-check.sh | scripts/gs-que".
fn ip_122(b:int) -> int = buf_set_u64(b, 2928, 8299689237937677101)+buf_set_byte(b, 2936, 104) + buf_set_u64(b, 2938, 3419204568258601843)+buf_set_byte(b, 2946, 103)+buf_set_byte(b, 2947, 115)+buf_set_byte(b, 2948, 45)+buf_set_byte(b, 2949, 113)+buf_set_byte(b, 2950, 117)+buf_set_byte(b, 2951, 101);
/// Initializes pool bytes at b+2952 (24 B): "ry.sh | scripts/gs-increme".
fn ip_123(b:int) -> int = buf_set_byte(b, 2952, 114) + buf_set_byte(b, 2953, 121) + buf_set_byte(b, 2954, 46) + buf_set_byte(b, 2955, 115) + buf_set_byte(b, 2956, 104) + buf_set_u64(b, 2958, 3419204568258601843)+buf_set_u64(b, 2966, 7310014471037875047)+buf_set_byte(b, 2974, 109)+buf_set_byte(b, 2975, 101);
/// Initializes pool bytes at b+2976 (24 B): "ntal-build.sh | /tmp/gs-mc".
fn ip_124(b:int) -> int = buf_set_u64(b, 2976, 7599087893488956526)+buf_set_byte(b, 2984, 108)+buf_set_byte(b, 2985, 100)+buf_set_byte(b, 2986, 46)+buf_set_byte(b, 2987, 115)+buf_set_byte(b, 2988, 104) + buf_set_u64(b, 2990, 3275074807475827759)+buf_set_byte(b, 2998, 109)+buf_set_byte(b, 2999, 99);
/// Initializes pool bytes at b+3000 (24 B): "p-inc-out.elf | --cache-di".
fn ip_125(b:int) -> int = buf_set_u64(b, 3000, 8462032129929850224)+buf_set_byte(b, 3008, 116)+buf_set_byte(b, 3009, 46)+buf_set_byte(b, 3010, 101)+buf_set_byte(b, 3011, 108)+buf_set_byte(b, 3012, 102) + buf_set_u64(b, 3014, 3271135480399473965)+buf_set_byte(b, 3022, 100)+buf_set_byte(b, 3023, 105);
/// Initializes pool bytes at b+3024 (23 B): "r | /tmp/gs-mcp-inc-cache".
fn ip_126(b:int) -> int = buf_set_byte(b, 3024, 114) + buf_set_u64(b, 3026, 3275074807475827759)+buf_set_u64(b, 3034, 3270579152414073709)+buf_set_byte(b, 3042, 99)+buf_set_byte(b, 3043, 97)+buf_set_byte(b, 3044, 99)+buf_set_byte(b, 3045, 104)+buf_set_byte(b, 3046, 101);
/// Initializes pool bytes at b+3048 (24 B): "--metrics | scripts/test-c".
fn ip_127(b:int) -> int = buf_set_u64(b, 3048, 7163382526552911149)+buf_set_byte(b, 3056, 115) + buf_set_u64(b, 3058, 3419204568258601843)+buf_set_byte(b, 3066, 116)+buf_set_byte(b, 3067, 101)+buf_set_byte(b, 3068, 115)+buf_set_byte(b, 3069, 116)+buf_set_byte(b, 3070, 45)+buf_set_byte(b, 3071, 99);
/// Initializes pool bytes at b+3072 (24 B): "ap-io-e2e.sh | examples/ca".
fn ip_128(b:int) -> int = buf_set_u64(b, 3072, 3631358631073378401)+buf_set_byte(b, 3080, 101)+buf_set_byte(b, 3081, 46)+buf_set_byte(b, 3082, 115)+buf_set_byte(b, 3083, 104) + buf_set_u64(b, 3085, 8315171517136730213)+buf_set_byte(b, 3093, 47)+buf_set_byte(b, 3094, 99)+buf_set_byte(b, 3095, 97);
/// Initializes pool bytes at b+3096 (24 B): "p-io-service/manifest.js".
fn ip_129(b:int) -> int = buf_set_u64(b, 3096, 8243121331951447408)+buf_set_u64(b, 3104, 7953758467244910966)+buf_set_u64(b, 3112, 8316510739580151401);
/// Initializes pool bytes at b+3120 (24 B): "on | apps/pure-gs/ | std/ | ex".
fn ip_130(b:int) -> int = buf_set_byte(b, 3120, 111) + buf_set_byte(b, 3121, 110) + buf_set_u64(b, 3123, 8247621641701453921)+buf_set_byte(b, 3131, 101)+buf_set_byte(b, 3132, 45)+buf_set_byte(b, 3133, 103)+buf_set_byte(b, 3134, 115)+buf_set_byte(b, 3135, 47) + buf_set_byte(b, 3137, 115) + buf_set_byte(b, 3138, 116) + buf_set_byte(b, 3139, 100) + buf_set_byte(b, 3140, 47) + buf_set_byte(b, 3142, 101) + buf_set_byte(b, 3143, 120);
/// Initializes pool bytes at b+3144 (24 B): "amples/ | .mjs | scripts | src".
fn ip_131(b:int) -> int = buf_set_byte(b, 3144, 97) + buf_set_byte(b, 3145, 109) + buf_set_byte(b, 3146, 112) + buf_set_byte(b, 3147, 108) + buf_set_byte(b, 3148, 101) + buf_set_byte(b, 3149, 115) + buf_set_byte(b, 3150, 47) + buf_set_byte(b, 3152, 46) + buf_set_byte(b, 3153, 109) + buf_set_byte(b, 3154, 106) + buf_set_byte(b, 3155, 115) + buf_set_byte(b, 3157, 115) + buf_set_byte(b, 3158, 99) + buf_set_byte(b, 3159, 114) + buf_set_byte(b, 3160, 105) + buf_set_byte(b, 3161, 112) + buf_set_byte(b, 3162, 116) + buf_set_byte(b, 3163, 115) + buf_set_byte(b, 3165, 115) + buf_set_byte(b, 3166, 114) + buf_set_byte(b, 3167, 99);
/// Initializes pool bytes at b+3169 (23 B): "legacy-archive | selfhost".
fn ip_132(b:int) -> int = buf_set_u64(b, 3169, 7002386463373878636)+buf_set_byte(b, 3177, 114)+buf_set_byte(b, 3178, 99)+buf_set_byte(b, 3179, 104)+buf_set_byte(b, 3180, 105)+buf_set_byte(b, 3181, 118)+buf_set_byte(b, 3182, 101) + buf_set_u64(b, 3184, 8391173024907027827);
/// Initializes pool bytes at b+3192 (24 B): "-pure-gs/gen/native-sour".
fn ip_133(b:int) -> int = buf_set_u64(b, 3192, 8315665150698156077)+buf_set_u64(b, 3200, 8386105131135231791)+buf_set_u64(b, 3208, 8247620833072477801);
/// Initializes pool bytes at b+3216 (24 B): "ce-inventory-builder-lin".
fn ip_134(b:int) -> int = buf_set_u64(b, 3216, 7954894533402912099)+buf_set_u64(b, 3224, 7599087893708173172)+buf_set_u64(b, 3232, 7956009159175267436);
/// Initializes pool bytes at b+3240 (24 B): "ux.elf | selfhost-pure-gs/".
fn ip_135(b:int) -> int = buf_set_byte(b, 3240, 117) + buf_set_byte(b, 3241, 120) + buf_set_byte(b, 3242, 46) + buf_set_byte(b, 3243, 101) + buf_set_byte(b, 3244, 108) + buf_set_byte(b, 3245, 102) + buf_set_u64(b, 3247, 8391173024907027827)+buf_set_u64(b, 3255, 8315665150698156077)+buf_set_byte(b, 3263, 47);
/// Initializes pool bytes at b+3264 (24 B): "gen/native-source-invent".
fn ip_136(b:int) -> int = buf_set_u64(b, 3264, 7598805597150930279)+buf_set_u64(b, 3272, 7165919078634055030)+buf_set_u64(b, 3280, 8389754715170745701);
/// Initializes pool bytes at b+3288 (24 B): "ory-resolver-linux.elf | s".
fn ip_137(b:int) -> int = buf_set_u64(b, 3288, 8030874101595337327)+buf_set_u64(b, 3296, 7956009159175272044)+buf_set_byte(b, 3304, 117)+buf_set_byte(b, 3305, 120)+buf_set_byte(b, 3306, 46)+buf_set_byte(b, 3307, 101)+buf_set_byte(b, 3308, 108)+buf_set_byte(b, 3309, 102) + buf_set_byte(b, 3311, 115);
/// Initializes pool bytes at b+3312 (24 B): "elfhost-pure-gs/gen/nati".
fn ip_138(b:int) -> int = buf_set_u64(b, 3312, 3275369751335300197)+buf_set_u64(b, 3320, 3419189986777527664)+buf_set_u64(b, 3328, 7598805597150930279);
/// Initializes pool bytes at b+3336 (24 B): "ve-record-projector-linu".
fn ip_139(b:int) -> int = buf_set_u64(b, 3336, 8245918730097091958)+buf_set_u64(b, 3344, 7162247809296510308)+buf_set_u64(b, 3352, 8461816663215599476);
/// Initializes pool bytes at b+3360 (24 B): "x.elf | selfhost-pure-gs/g".
fn ip_140(b:int) -> int = buf_set_byte(b, 3360, 120) + buf_set_byte(b, 3361, 46) + buf_set_byte(b, 3362, 101) + buf_set_byte(b, 3363, 108) + buf_set_byte(b, 3364, 102) + buf_set_u64(b, 3366, 8391173024907027827)+buf_set_u64(b, 3374, 8315665150698156077)+buf_set_byte(b, 3382, 47)+buf_set_byte(b, 3383, 103);
/// Initializes pool bytes at b+3384 (24 B): "en/native-record-emitter".
fn ip_141(b:int) -> int = buf_set_u64(b, 3384, 8532478930839367269)+buf_set_u64(b, 3392, 7237970023832235365)+buf_set_u64(b, 3400, 8243122736305366317);
/// Initializes pool bytes at b+3408 (24 B): "-linux.elf | selfhost-pure".
fn ip_142(b:int) -> int = buf_set_u64(b, 3408, 7290897292518321197)+buf_set_byte(b, 3416, 108)+buf_set_byte(b, 3417, 102) + buf_set_u64(b, 3419, 8391173024907027827)+buf_set_byte(b, 3427, 45)+buf_set_byte(b, 3428, 112)+buf_set_byte(b, 3429, 117)+buf_set_byte(b, 3430, 114)+buf_set_byte(b, 3431, 101);
/// Initializes pool bytes at b+3432 (24 B): "-gs/gen/native-record-el".
fn ip_143(b:int) -> int = buf_set_u64(b, 3432, 3417780661072914221)+buf_set_u64(b, 3440, 8227343653525545326)+buf_set_u64(b, 3448, 7810699038183875429);
/// Initializes pool bytes at b+3456 (24 B): "f-linker-linux.elf | std_s".
fn ip_144(b:int) -> int = buf_set_u64(b, 3456, 8243112814930832742)+buf_set_u64(b, 3464, 7290897292518321197)+buf_set_byte(b, 3472, 108)+buf_set_byte(b, 3473, 102) + buf_set_byte(b, 3475, 115) + buf_set_byte(b, 3476, 116) + buf_set_byte(b, 3477, 100) + buf_set_byte(b, 3478, 95) + buf_set_byte(b, 3479, 115);
/// Initializes pool bytes at b+3480 (24 B): "emantic_index: total= |  u".
fn ip_145(b:int) -> int = buf_set_u64(b, 3480, 6873453405086510437)+buf_set_u64(b, 3488, 8367752396425948777)+buf_set_byte(b, 3496, 111)+buf_set_byte(b, 3497, 116)+buf_set_byte(b, 3498, 97)+buf_set_byte(b, 3499, 108)+buf_set_byte(b, 3500, 61) + buf_set_byte(b, 3502, 32) + buf_set_byte(b, 3503, 117);
/// Initializes pool bytes at b+3504 (24 B): "nique= |  duplicates= |  sou".
fn ip_146(b:int) -> int = buf_set_byte(b, 3504, 110) + buf_set_byte(b, 3505, 105) + buf_set_byte(b, 3506, 113) + buf_set_byte(b, 3507, 117) + buf_set_byte(b, 3508, 101) + buf_set_byte(b, 3509, 61) + buf_set_u64(b, 3511, 7017568558837490720)+buf_set_byte(b, 3519, 116)+buf_set_byte(b, 3520, 101)+buf_set_byte(b, 3521, 115)+buf_set_byte(b, 3522, 61) + buf_set_byte(b, 3524, 32) + buf_set_byte(b, 3525, 115) + buf_set_byte(b, 3526, 111) + buf_set_byte(b, 3527, 117);
/// Initializes pool bytes at b+3528 (24 B): "rce=evolution/std-semant".
fn ip_147(b:int) -> int = buf_set_u64(b, 3528, 7813594055704929138)+buf_set_u64(b, 3536, 8391102682083456117)+buf_set_u64(b, 3544, 8389750278319189348);
/// Initializes pool bytes at b+3552 (24 B): "ic-index.tsv | zero_node_s".
fn ip_148(b:int) -> int = buf_set_u64(b, 3552, 8675450682572890985)+buf_set_byte(b, 3560, 46)+buf_set_byte(b, 3561, 116)+buf_set_byte(b, 3562, 115)+buf_set_byte(b, 3563, 118) + buf_set_u64(b, 3565, 7237124482378392954)+buf_set_byte(b, 3573, 101)+buf_set_byte(b, 3574, 95)+buf_set_byte(b, 3575, 115);
/// Initializes pool bytes at b+3576 (24 B): "tatus: active_scripts_mj".
fn ip_149(b:int) -> int = buf_set_u64(b, 3576, 6998658088499962228)+buf_set_u64(b, 3584, 7166176321459549283)+buf_set_u64(b, 3592, 7668890689961224562);
/// Initializes pool bytes at b+3600 (24 B): "s= |  src_mjs= |  s1_s5_foun".
fn ip_150(b:int) -> int = buf_set_byte(b, 3600, 115) + buf_set_byte(b, 3601, 61) + buf_set_u64(b, 3603, 8316579918350807840)+buf_set_byte(b, 3611, 61) + buf_set_u64(b, 3613, 7376673484290749216)+buf_set_byte(b, 3621, 111)+buf_set_byte(b, 3622, 117)+buf_set_byte(b, 3623, 110);
/// Initializes pool bytes at b+3624 (18 B): "d= | /5 s1_s5_bytes=".
fn ip_151(b:int) -> int = buf_set_byte(b, 3624, 100) + buf_set_byte(b, 3625, 61) + buf_set_u64(b, 3627, 3851526772321432879)+buf_set_byte(b, 3635, 95)+buf_set_byte(b, 3636, 98)+buf_set_byte(b, 3637, 121)+buf_set_byte(b, 3638, 116)+buf_set_byte(b, 3639, 101)+buf_set_byte(b, 3640, 115)+buf_set_byte(b, 3641, 61);
/// Initializes static string pool segment ipc_0 in arena buffer b.
fn ipc_0(b:int) -> int = ip_0(b) + ip_1(b) + ip_2(b) + ip_3(b) + ip_4(b) + ip_5(b) + ip_6(b) + ip_7(b) + ip_8(b) + ip_9(b) + ip_10(b) + ip_11(b) + ip_12(b) + ip_13(b) + ip_14(b) + ip_15(b);
/// Initializes static string pool segment ipc_1 in arena buffer b.
fn ipc_1(b:int) -> int = ip_16(b) + ip_17(b) + ip_18(b) + ip_19(b) + ip_20(b) + ip_21(b) + ip_22(b) + ip_23(b) + ip_24(b) + ip_25(b) + ip_26(b) + ip_27(b) + ip_28(b) + ip_29(b) + ip_30(b) + ip_31(b);
/// Initializes static string pool segment ipc_2 in arena buffer b.
fn ipc_2(b:int) -> int = ip_32(b) + ip_33(b) + ip_34(b) + ip_35(b) + ip_36(b) + ip_37(b) + ip_38(b) + ip_39(b) + ip_40(b) + ip_41(b) + ip_42(b) + ip_43(b) + ip_44(b) + ip_45(b) + ip_46(b) + ip_47(b);
/// Initializes static string pool segment ipc_3 in arena buffer b.
fn ipc_3(b:int) -> int = ip_48(b) + ip_49(b) + ip_50(b) + ip_51(b) + ip_52(b) + ip_53(b) + ip_54(b) + ip_55(b) + ip_56(b) + ip_57(b) + ip_58(b) + ip_59(b) + ip_60(b) + ip_61(b) + ip_62(b) + ip_63(b);
/// Initializes static string pool segment ipc_4 in arena buffer b.
fn ipc_4(b:int) -> int = ip_64(b) + ip_65(b) + ip_66(b) + ip_67(b) + ip_68(b) + ip_69(b) + ip_70(b) + ip_71(b) + ip_72(b) + ip_73(b) + ip_74(b) + ip_75(b) + ip_76(b) + ip_77(b) + ip_78(b) + ip_79(b);
/// Initializes static string pool segment ipc_5 in arena buffer b.
fn ipc_5(b:int) -> int = ip_80(b) + ip_81(b) + ip_82(b) + ip_83(b) + ip_84(b) + ip_85(b) + ip_86(b) + ip_87(b) + ip_88(b) + ip_89(b) + ip_90(b) + ip_91(b) + ip_92(b) + ip_93(b) + ip_94(b) + ip_95(b);
/// Initializes static string pool segment ipc_6 in arena buffer b.
fn ipc_6(b:int) -> int = ip_96(b) + ip_97(b) + ip_98(b) + ip_99(b) + ip_100(b) + ip_101(b) + ip_102(b) + ip_103(b) + ip_104(b) + ip_105(b) + ip_106(b) + ip_107(b) + ip_108(b) + ip_109(b) + ip_110(b) + ip_111(b);
/// Initializes static string pool segment ipc_7 in arena buffer b.
fn ipc_7(b:int) -> int = ip_112(b) + ip_113(b) + ip_114(b) + ip_115(b) + ip_116(b) + ip_117(b) + ip_118(b) + ip_119(b) + ip_120(b) + ip_121(b) + ip_122(b) + ip_123(b) + ip_124(b) + ip_125(b) + ip_126(b) + ip_127(b);
/// Initializes static string pool segment ipc_8 in arena buffer b.
fn ipc_8(b:int) -> int = ip_128(b) + ip_129(b) + ip_130(b) + ip_131(b) + ip_132(b) + ip_133(b) + ip_134(b) + ip_135(b) + ip_136(b) + ip_137(b) + ip_138(b) + ip_139(b) + ip_140(b) + ip_141(b) + ip_142(b) + ip_143(b);
/// Initializes static string pool segment ipc_9 in arena buffer b.
fn ipc_9(b:int) -> int = ip_144(b) + ip_145(b) + ip_146(b) + ip_147(b) + ip_148(b) + ip_149(b) + ip_150(b) + ip_151(b);
/// Initializes MCP stdio string/constant pool in arena buffer b.
fn w23_gs_mcp_stdio_9e7764_init_pool(b:int) -> int = ipc_0(b) + ipc_1(b) + ipc_2(b) + ipc_3(b) + ipc_4(b) + ipc_5(b) + ipc_6(b) + ipc_7(b) + ipc_8(b) + ipc_9(b);
/// Initializes pool bytes at b+393216 (24 B): ",{\"name\":\"build\",\"descri".
fn cn_0(b:int) -> int = buf_set_u64(b, 393216, 2478507435164334892)+buf_set_u64(b, 393224, 2478224895157346874)+buf_set_u64(b, 393232, 7598244868600898092);
/// Initializes pool bytes at b+393240 (24 B): "ption\":\"Canonical build ".
fn cn_1(b:int) -> int = buf_set_u64(b, 393240, 2466321603649696880)+buf_set_u64(b, 393248, 7017568567410188611)+buf_set_u64(b, 393256, 2334109707081490540);
/// Initializes pool bytes at b+393264 (24 B): "command (read-only MCP g".
fn cn_2(b:int) -> int = buf_set_u64(b, 393264, 2334111871611531107)+buf_set_u64(b, 393272, 7957628975740973608)+buf_set_u64(b, 393280, 7431027635148323180);
/// Initializes pool bytes at b+393288 (24 B): "uard)\",\"inputSchema\":{\"t".
fn cn_3(b:int) -> int = buf_set_u64(b, 393288, 2462380657439039861)+buf_set_u64(b, 393296, 7521947562290474601)+buf_set_u64(b, 393304, 8368386547222932837);
/// Initializes pool bytes at b+393312 (24 B): "ype\":\"object\",\"propertie".
fn cn_4(b:int) -> int = buf_set_u64(b, 393312, 7092925571212341369)+buf_set_u64(b, 393320, 8080069207949272426)+buf_set_u64(b, 393328, 7307499905062301554);
/// Initializes pool bytes at b+393336 (24 B): "s\":{\"file\":{\"type\":\"stri".
fn cn_5(b:int) -> int = buf_set_u64(b, 393336, 7811887326933164659)+buf_set_u64(b, 393344, 8104636695875035749)+buf_set_u64(b, 393352, 7598263559171744357);
/// Initializes pool bytes at b+393360 (24 B): "ng\"}}}},{\"name\":\"run\",\"d".
fn cn_6(b:int) -> int = buf_set_u64(b, 393360, 3205856487681451886)+buf_set_u64(b, 393368, 4189022123868430971)+buf_set_u64(b, 393376, 7215378079394656802);
/// Initializes pool bytes at b+393384 (24 B): "escription\":\"Canonical r".
fn cn_7(b:int) -> int = buf_set_u64(b, 393384, 7598822069473866597)+buf_set_u64(b, 393392, 7953712231196290671)+buf_set_u64(b, 393400, 8223692085114007151);
/// Initializes pool bytes at b+393408 (24 B): "un command (read-only MC".
fn cn_8(b:int) -> int = buf_set_u64(b, 393408, 7020387719312338549)+buf_set_u64(b, 393416, 7233174017507615854)+buf_set_u64(b, 393424, 4849568079630200621);
/// Initializes pool bytes at b+393432 (24 B): "P guard)\",\"inputSchema\":".
fn cn_9(b:int) -> int = buf_set_u64(b, 393432, 2982634616133197904)+buf_set_u64(b, 393440, 8391737100187348002)+buf_set_u64(b, 393448, 4189017725888652115);
/// Initializes pool bytes at b+393456 (24 B): "{\"type\":\"object\",\"proper".
fn cn_10(b:int) -> int = buf_set_u64(b, 393456, 4189022137156379259)+buf_set_u64(b, 393464, 2482718581815668514)+buf_set_u64(b, 393472, 8243118316935193132);
/// Initializes pool bytes at b+393480 (24 B): "ties\":{\"file\":{\"type\":\"s".
fn cn_11(b:int) -> int = buf_set_u64(b, 393480, 2484643539064285556)+buf_set_u64(b, 393488, 2484643538829863270)+buf_set_u64(b, 393496, 8296257382975043956);
/// Initializes pool bytes at b+393504 (24 B): "tring\"}}}},{\"name\":\"test".
fn cn_12(b:int) -> int = buf_set_u64(b, 393504, 9042421454459204212)+buf_set_u64(b, 393512, 7881701917249535357)+buf_set_u64(b, 393520, 8391162080186212965);
/// Initializes pool bytes at b+393528 (24 B): "\",\"description\":\"Canonic".
fn cn_13(b:int) -> int = buf_set_u64(b, 393528, 8242558622326991906)+buf_set_u64(b, 393536, 4189032028197646441)+buf_set_u64(b, 393544, 7163378107181777698);
/// Initializes pool bytes at b+393552 (24 B): "al test command (read-on".
fn cn_14(b:int) -> int = buf_set_u64(b, 393552, 2338620986089303137)+buf_set_u64(b, 393560, 2334111871611531107)+buf_set_u64(b, 393568, 7957628975740973608);
/// Initializes pool bytes at b+393576 (24 B): "ly MCP guard)\",\"inputSch".
fn cn_15(b:int) -> int = buf_set_u64(b, 393576, 7431027635148323180)+buf_set_u64(b, 393584, 2462380657439039861)+buf_set_u64(b, 393592, 7521947562290474601);
/// Initializes pool bytes at b+393600 (24 B): "ema\":{\"type\":\"object\",\"p".
fn cn_16(b:int) -> int = buf_set_u64(b, 393600, 8368386547222932837)+buf_set_u64(b, 393608, 7092925571212341369)+buf_set_u64(b, 393616, 8080069207949272426);
/// Initializes pool bytes at b+393624 (24 B): "roperties\":{}}},{\"name\":".
fn cn_17(b:int) -> int = buf_set_u64(b, 393624, 7307499905062301554)+buf_set_u64(b, 393632, 3205856487649452659)+buf_set_u64(b, 393640, 4189022123868430971);
/// Initializes pool bytes at b+393648 (24 B): "\"check\",\"description\":\"C".
fn cn_18(b:int) -> int = buf_set_u64(b, 393648, 3180222361524265762)+buf_set_u64(b, 393656, 8100131176265901090)+buf_set_u64(b, 393664, 4837492869305428340);
/// Initializes pool bytes at b+393672 (24 B): "anonical check/router ga".
fn cn_19(b:int) -> int = buf_set_u64(b, 393672, 7809632533312663137)+buf_set_u64(b, 393680, 8227913118876459808)+buf_set_u64(b, 393688, 7018614219980698991);
/// Initializes pool bytes at b+393696 (24 B): "te (read-only)\",\"inputSc".
fn cn_20(b:int) -> int = buf_set_u64(b, 393696, 7233174017507616116)+buf_set_u64(b, 393704, 3180149888363949869)+buf_set_u64(b, 393712, 7157192280568129826);
/// Initializes pool bytes at b+393720 (24 B): "hema\":{\"type\":\"object\",\"".
fn cn_21(b:int) -> int = buf_set_u64(b, 393720, 2484643538762818920)+buf_set_u64(b, 393728, 8008027006823332212)+buf_set_u64(b, 393736, 2462380979543960162);
/// Initializes pool bytes at b+393744 (24 B): "properties\":{}}},{\"name\"".
fn cn_22(b:int) -> int = buf_set_u64(b, 393744, 7598824251284484720)+buf_set_u64(b, 393752, 9042521595039609701)+buf_set_u64(b, 393760, 2478507435164334892);
/// Initializes pool bytes at b+393768 (24 B): ":\"land\",\"description\":\"C".
fn cn_23(b:int) -> int = buf_set_u64(b, 393768, 3180214712120648250)+buf_set_u64(b, 393776, 8100131176265901090)+buf_set_u64(b, 393784, 4837492869305428340);
/// Initializes pool bytes at b+393792 (24 B): "anonical serialized land".
fn cn_24(b:int) -> int = buf_set_u64(b, 393792, 7809632533312663137)+buf_set_u64(b, 393800, 7596553776985895712)+buf_set_u64(b, 393808, 7236828768258778490);
/// Initializes pool bytes at b+393816 (24 B): "ing gate (read-only MCP ".
fn cn_25(b:int) -> int = buf_set_u64(b, 393816, 7310575190682332777)+buf_set_u64(b, 393824, 8011169681638565920)+buf_set_u64(b, 393832, 2328435005886917742);
/// Initializes pool bytes at b+393840 (24 B): "guard)\",\"inputSchema\":{\"".
fn cn_26(b:int) -> int = buf_set_u64(b, 393840, 3180149798269449575)+buf_set_u64(b, 393848, 7157192280568129826)+buf_set_u64(b, 393856, 2484643538762818920);
/// Initializes pool bytes at b+393864 (24 B): "type\":\"object\",\"properti".
fn cn_27(b:int) -> int = buf_set_u64(b, 393864, 8008027006823332212)+buf_set_u64(b, 393872, 2462380979543960162)+buf_set_u64(b, 393880, 7598824251284484720);
/// Initializes pool bytes at b+393888 (24 B): "es\":{}}},{\"name\":\"query\"".
fn cn_28(b:int) -> int = buf_set_u64(b, 393888, 9042521595039609701)+buf_set_u64(b, 393896, 2478507435164334892)+buf_set_u64(b, 393904, 2484142449559151162);
/// Initializes pool bytes at b+393912 (24 B): ",\"description\":\"Canonica".
fn cn_29(b:int) -> int = buf_set_u64(b, 393912, 7598244868600898092)+buf_set_u64(b, 393920, 2466321603649696880)+buf_set_u64(b, 393928, 7017568567410188611);
/// Initializes pool bytes at b+393936 (24 B): "l symbol query (read-onl".
fn cn_30(b:int) -> int = buf_set_u64(b, 393936, 7813572100839645292)+buf_set_u64(b, 393944, 2891444493007286560)+buf_set_u64(b, 393952, 7813304644282705266);
/// Initializes pool bytes at b+393960 (24 B): "y)\",\"inputSchema\":{\"type".
fn cn_31(b:int) -> int = buf_set_u64(b, 393960, 8101528375176341881)+buf_set_u64(b, 393968, 7020378893157889141)+buf_set_u64(b, 393976, 7309475734923983394);
/// Initializes pool bytes at b+393984 (24 B): "\":\"object\",\"properties\":".
fn cn_32(b:int) -> int = buf_set_u64(b, 393984, 7162247753406495266)+buf_set_u64(b, 393992, 8101820080598033012)+buf_set_u64(b, 394000, 4189037482806112869);
/// Initializes pool bytes at b+394008 (24 B): "{\"file\":{\"type\":\"string\"".
fn cn_33(b:int) -> int = buf_set_u64(b, 394008, 4189022119707157115)+buf_set_u64(b, 394016, 4189022137156379259)+buf_set_u64(b, 394024, 2479071519061603106);
/// Initializes pool bytes at b+394032 (24 B): "},\"symbol\":{\"type\":\"stri".
fn cn_34(b:int) -> int = buf_set_u64(b, 394032, 8026097854317735037)+buf_set_u64(b, 394040, 8104636695875035756)+buf_set_u64(b, 394048, 7598263559171744357);
/// Initializes pool bytes at b+394056 (24 B): "ng\"}},\"required\":[\"file\"".
fn cn_35(b:int) -> int = buf_set_u64(b, 394056, 8224184787013887854)+buf_set_u64(b, 394064, 2478217237030596965)+buf_set_u64(b, 394072, 2478506369878219578);
/// Initializes pool bytes at b+394080 (24 B): ",\"symbol\"]}},{\"name\":\"do".
fn cn_36(b:int) -> int = buf_set_u64(b, 394080, 7813572100839645740)+buf_set_u64(b, 394088, 7936040924394380578)+buf_set_u64(b, 394096, 8026578068961586529);
/// Initializes pool bytes at b+394104 (24 B): "ctor\",\"description\":\"Can".
fn cn_37(b:int) -> int = buf_set_u64(b, 394104, 7215378079461373027)+buf_set_u64(b, 394112, 7598822069473866597)+buf_set_u64(b, 394120, 7953712231196290671);
/// Initializes pool bytes at b+394128 (24 B): "onical zero-libc doctor ".
fn cn_38(b:int) -> int = buf_set_u64(b, 394128, 8800152837417430639)+buf_set_u64(b, 394136, 7161402270812172901)+buf_set_u64(b, 394144, 2338053702233842720);
/// Initializes pool bytes at b+394152 (24 B): "check (read-only)\",\"inpu".
fn cn_39(b:int) -> int = buf_set_u64(b, 394152, 8225860364993390691)+buf_set_u64(b, 394160, 8749489599856009573)+buf_set_u64(b, 394168, 8462385097653101097);
/// Initializes pool bytes at b+394176 (24 B): "tSchema\":{\"type\":\"object".
fn cn_40(b:int) -> int = buf_set_u64(b, 394176, 2477381552340947828)+buf_set_u64(b, 394184, 2478510836879096634)+buf_set_u64(b, 394192, 8386658438686384698);
/// Initializes pool bytes at b+394200 (20 B): "\",\"properties\":{}}}".
fn cn_41(b:int) -> int = buf_set_u64(b, 394200, 7309464732520557602)+buf_set_u64(b, 394208, 8879447494332347506)+buf_set_byte(b, 394216, 125)+buf_set_byte(b, 394217, 125)+buf_set_byte(b, 394218, 125)+buf_set_byte(b, 394219, 0);
/// Initializes pool bytes at b+394220 (6 B): "build".
fn cn_42(b:int) -> int = buf_set_byte(b, 394220, 98) + buf_set_byte(b, 394221, 117) + buf_set_byte(b, 394222, 105) + buf_set_byte(b, 394223, 108) + buf_set_byte(b, 394224, 100) + buf_set_byte(b, 394225, 0);
/// Initializes pool bytes at b+394226 (4 B): "run".
fn cn_43(b:int) -> int = buf_set_byte(b, 394226, 114) + buf_set_byte(b, 394227, 117) + buf_set_byte(b, 394228, 110) + buf_set_byte(b, 394229, 0);
/// Initializes pool bytes at b+394230 (5 B): "test".
fn cn_44(b:int) -> int = buf_set_byte(b, 394230, 116) + buf_set_byte(b, 394231, 101) + buf_set_byte(b, 394232, 115) + buf_set_byte(b, 394233, 116) + buf_set_byte(b, 394234, 0);
/// Initializes pool bytes at b+394235 (6 B): "check".
fn cn_45(b:int) -> int = buf_set_byte(b, 394235, 99) + buf_set_byte(b, 394236, 104) + buf_set_byte(b, 394237, 101) + buf_set_byte(b, 394238, 99) + buf_set_byte(b, 394239, 107) + buf_set_byte(b, 394240, 0);
/// Initializes pool bytes at b+394241 (5 B): "land".
fn cn_46(b:int) -> int = buf_set_byte(b, 394241, 108) + buf_set_byte(b, 394242, 97) + buf_set_byte(b, 394243, 110) + buf_set_byte(b, 394244, 100) + buf_set_byte(b, 394245, 0);
/// Initializes pool bytes at b+394246 (6 B): "query".
fn cn_47(b:int) -> int = buf_set_byte(b, 394246, 113) + buf_set_byte(b, 394247, 117) + buf_set_byte(b, 394248, 101) + buf_set_byte(b, 394249, 114) + buf_set_byte(b, 394250, 121) + buf_set_byte(b, 394251, 0);
/// Initializes pool bytes at b+394252 (7 B): "doctor".
fn cn_48(b:int) -> int = buf_set_byte(b, 394252, 100) + buf_set_byte(b, 394253, 111) + buf_set_byte(b, 394254, 99) + buf_set_byte(b, 394255, 116) + buf_set_byte(b, 394256, 111) + buf_set_byte(b, 394257, 114) + buf_set_byte(b, 394258, 0);
/// Initializes pool bytes at b+394259 (24 B): "GS_MCP_CHECK=OK canon=8 ".
fn cn_49(b:int) -> int = buf_set_u64(b, 394259, 4854687173319807815)+buf_set_u64(b, 394267, 2327040757141292360)+buf_set_u64(b, 394275, 2321673152434692451);
/// Initializes pool bytes at b+394283 (24 B): "router=gs_cli_router zer".
fn cn_50(b:int) -> int = buf_set_u64(b, 394283, 7439227939557044082)+buf_set_u64(b, 394291, 8030585991949672307)+buf_set_u64(b, 394299, 8243128972748354677);
/// Initializes pool bytes at b+394307 (9 B): "o_libc=1".
fn cn_51(b:int) -> int = buf_set_u64(b, 394307, 3548101355764473711)+buf_set_byte(b, 394315, 0);
/// Initializes pool bytes at b+394316 (24 B): "GS_MCP_DOCTOR=OK zero_li".
fn cn_52(b:int) -> int = buf_set_u64(b, 394316, 4926744767357735751)+buf_set_u64(b, 394324, 5426623499732271951)+buf_set_u64(b, 394332, 7596551603732445728);
/// Initializes pool bytes at b+394340 (18 B): "bc=1 elf=7 wasm=0".
fn cn_53(b:int) -> int = buf_set_u64(b, 394340, 7380385078292865890)+buf_set_u64(b, 394348, 4426320871222687549)+buf_set_byte(b, 394356, 48)+buf_set_byte(b, 394357, 0);
/// Initializes pool bytes at b+394358 (24 B): "read-only MCP stdio mode".
fn cn_54(b:int) -> int = buf_set_u64(b, 394358, 7813304644282705266)+buf_set_u64(b, 394366, 8391086059819966585)+buf_set_u64(b, 394374, 7306087009988077924);
/// Initializes pool bytes at b+394382 (24 B): ": invoke via scripts/gs".
fn cn_55(b:int) -> int = buf_set_u64(b, 394382, 7308057374787969082)+buf_set_u64(b, 394390, 8242558325928588832)+buf_set_u64(b, 394398, 32483075819860073);
/// Initializes static string pool segment cng_0 in arena buffer b.
fn cng_0(b:int) -> int = cn_0(b) + cn_1(b) + cn_2(b) + cn_3(b) + cn_4(b) + cn_5(b) + cn_6(b) + cn_7(b) + cn_8(b) + cn_9(b) + cn_10(b) + cn_11(b) + cn_12(b) + cn_13(b) + cn_14(b) + cn_15(b);
/// Initializes static string pool segment cng_1 in arena buffer b.
fn cng_1(b:int) -> int = cn_16(b) + cn_17(b) + cn_18(b) + cn_19(b) + cn_20(b) + cn_21(b) + cn_22(b) + cn_23(b) + cn_24(b) + cn_25(b) + cn_26(b) + cn_27(b) + cn_28(b) + cn_29(b) + cn_30(b) + cn_31(b);
/// Initializes static string pool segment cng_2 in arena buffer b.
fn cng_2(b:int) -> int = cn_32(b) + cn_33(b) + cn_34(b) + cn_35(b) + cn_36(b) + cn_37(b) + cn_38(b) + cn_39(b) + cn_40(b) + cn_41(b) + cn_42(b) + cn_43(b) + cn_44(b) + cn_45(b) + cn_46(b) + cn_47(b);
/// Initializes static string pool segment cng_3 in arena buffer b.
fn cng_3(b:int) -> int = cn_48(b) + cn_49(b) + cn_50(b) + cn_51(b) + cn_52(b) + cn_53(b) + cn_54(b) + cn_55(b);
/// Initializes pool bytes at b+395264 (24 B): ".gs-cache/cas/gs_sym_imp".
fn imp_0(b:int) -> int = buf_set_u64(b, 395264, 7521962881231054638)+buf_set_u64(b, 395272, 8315667409564544869)+buf_set_u64(b, 395280, 8101247163288875871);
/// Initializes pool bytes at b+395288 (8 B): "act.elf".
fn imp_1(b:int) -> int = buf_set_u64(b, 395288, 28829629451363169);
/// Initializes pool bytes at b+395296 (7 B): "--json".
fn imp_2(b:int) -> int = buf_set_byte(b, 395296, 45) + buf_set_byte(b, 395297, 45) + buf_set_byte(b, 395298, 106) + buf_set_byte(b, 395299, 115) + buf_set_byte(b, 395300, 111) + buf_set_byte(b, 395301, 110) + buf_set_byte(b, 395302, 0);
/// Initializes pool bytes at b+395303 (24 B): "gs_sym_impact.elf not bu".
fn imp_3(b:int) -> int = buf_set_u64(b, 395303, 7592907865164051303)+buf_set_u64(b, 395311, 7810700206162407533)+buf_set_u64(b, 395319, 8458358734612996198);
/// Initializes pool bytes at b+395327 (24 B): "ilt (run scripts/gs quer".
fn imp_4(b:int) -> int = buf_set_u64(b, 395327, 7959393433115978857)+buf_set_u64(b, 395335, 8319398009853145888)+buf_set_u64(b, 395343, 8243123821707749167);
/// Initializes pool bytes at b+395351 (8 B): "y once)".
fn imp_5(b:int) -> int = buf_set_u64(b, 395351, 11651951774081145);
/// Initializes pool bytes at b+395359 (15 B): "file not found".
fn imp_6(b:int) -> int = buf_set_u64(b, 395359, 8390045716234135910)+buf_set_byte(b, 395367, 32)+buf_set_byte(b, 395368, 102)+buf_set_byte(b, 395369, 111)+buf_set_byte(b, 395370, 117)+buf_set_byte(b, 395371, 110)+buf_set_byte(b, 395372, 100)+buf_set_byte(b, 395373, 0);
/// Initializes impact-query path and flag strings in arena buffer b.
fn init_impact_pool(b:int) -> int = imp_0(b) + imp_1(b) + imp_2(b) + imp_3(b) + imp_4(b) + imp_5(b) + imp_6(b);
/// Initializes pool bytes at b+395520 (24 B): ".gs-cache/bin/gs_doctor.".
fn nsh_0(b:int) -> int = buf_set_u64(b, 395520, 7521962881231054638)+buf_set_u64(b, 395528, 8315667388223860581)+buf_set_u64(b, 395536, 3346860018764833887);
/// Initializes pool bytes at b+395544 (24 B): "elf | --fast | .gs-cache/cas".
fn nsh_1(b:int) -> int = buf_set_u64(b, 395544, 7018346740606987365)+buf_set_u64(b, 395552, 7146495070697452659)+buf_set_u64(b, 395560, 8314035442318599009);
/// Initializes pool bytes at b+395568 (24 B): "/gs_canon.elf | check | .gs-".
fn nsh_2(b:int) -> int = buf_set_u64(b, 395568, 8029462265079228207)+buf_set_u64(b, 395576, 7521856242544094830)+buf_set_u64(b, 395584, 3275074801301676901);
/// Initializes pool bytes at b+395592 (24 B): "cache/cas/gs_symstore_da".
fn nsh_3(b:int) -> int = buf_set_u64(b, 395592, 7017504756962910563)+buf_set_u64(b, 395600, 7888463076111363955)+buf_set_u64(b, 395608, 7017839008666317939);
/// Initializes pool bytes at b+395616 (24 B): "g.elf | query | .gs-store | st".
fn nsh_4(b:int) -> int = buf_set_u64(b, 395616, 8462545614711107175)+buf_set_u64(b, 395624, 3275074801302598245)+buf_set_u64(b, 395632, 8391050966432969843);
/// Initializes pool bytes at b+395640 (24 B): "ore | sym_query | gs_canon.e".
fn nsh_5(b:int) -> int = buf_set_u64(b, 395640, 6876285740899463791)+buf_set_u64(b, 395648, 8315615758573204849)+buf_set_u64(b, 395656, 7290886271631713119);
/// Initializes pool bytes at b+395664 (24 B): "lf not built (run script".
fn nsh_6(b:int) -> int = buf_set_u64(b, 395664, 7070779436909487724)+buf_set_u64(b, 395672, 8462870769639909749)+buf_set_u64(b, 395680, 8390322045806911598);
/// Initializes pool bytes at b+395688 (24 B): "s/gs canon check once) | g".
fn nsh_7(b:int) -> int = buf_set_u64(b, 395688, 7953747407939252083)+buf_set_u64(b, 395696, 7738140083766718063)+buf_set_u64(b, 395704, 7421977701343194912);
/// Initializes pool bytes at b+395712 (24 B): "s_symstore_dag.elf not b".
fn nsh_8(b:int) -> int = buf_set_u64(b, 395712, 8031170949534670707)+buf_set_u64(b, 395720, 7290878514752873842)+buf_set_u64(b, 395728, 7070779436909487724);
/// Initializes pool bytes at b+395736 (24 B): "uilt (run scripts/gs sym".
fn nsh_9(b:int) -> int = (buf_set_u64(b, 395736, 8462870769639909749) & 0) + (buf_set_u64(b, 395744, 8390322045806911598) & 0) + (buf_set_u64(b, 395752, 7888462805528424307) & 0);
/// Initializes pool bytes at b+395760 (24 B): "-query once) | read-only M".
fn nsh_10(b:int) -> int = (buf_set_u64(b, 395760, 8007533669700170029) & 0) + (buf_set_u64(b, 395768, 7018140939346862958) & 0) + (buf_set_u64(b, 395776, 5557575446791400804) & 0);
/// Initializes pool bytes at b+395784 (24 B): "CP mode: run incremental".
fn nsh_11(b:int) -> int = (buf_set_u64(b, 395784, 4207879856582578243) & 0) + (buf_set_u64(b, 395792, 7164779645206098464) & 0) + (buf_set_u64(b, 395800, 7809651246334043506) & 0);
/// Initializes pool bytes at b+395808 (24 B): " build via scripts/gs bu".
fn nsh_12(b:int) -> int = (buf_set_u64(b, 395808, 8511913712518783520) & 0) + (buf_set_u64(b, 395816, 8100131176261378409) & 0) + (buf_set_u64(b, 395824, 8458358730179703668) & 0);
/// Initializes pool bytes at b+395832 (24 B): "ild | ,{\"name\":\"sym_query\"".
fn nsh_13(b:int) -> int = (buf_set_u64(b, 395832, 7936040922295594089) & 0) + (buf_set_u64(b, 395840, 8751376133991525729) & 0) + (buf_set_u64(b, 395848, 2484142449559166829) & 0);
/// Initializes pool bytes at b+395856 (24 B): ",\"description\":\"Read-onl".
fn nsh_14(b:int) -> int = (buf_set_u64(b, 395856, 7598244868600898092) & 0) + (buf_set_u64(b, 395864, 2466321603649696880) & 0) + (buf_set_u64(b, 395872, 7813304644282705234) & 0);
/// Initializes pool bytes at b+395880 (24 B): "y query against transact".
fn nsh_15(b:int) -> int = (buf_set_u64(b, 395880, 2340027261483294841) & 0) + (buf_set_u64(b, 395888, 2338621024563717985) & 0) + (buf_set_u64(b, 395896, 8386654079495008884) & 0);
/// Initializes pool bytes at b+395904 (24 B): "ional symbol store (.gs-".
fn nsh_16(b:int) -> int = (buf_set_u64(b, 395904, 8751374150774189929) & 0) + (buf_set_u64(b, 395912, 8031170618603823725) & 0) + (buf_set_u64(b, 395920, 3275074801967850866) & 0);
/// Initializes pool bytes at b+395928 (24 B): "store)\",\"inputSchema\":{\"".
fn nsh_17(b:int) -> int = (buf_set_u64(b, 395928, 3180149802565334131) & 0) + (buf_set_u64(b, 395936, 7157192280568129826) & 0) + (buf_set_u64(b, 395944, 2484643538762818920) & 0);
/// Initializes pool bytes at b+395952 (24 B): "type\":\"object\",\"properti".
fn nsh_18(b:int) -> int = (buf_set_u64(b, 395952, 8008027006823332212) & 0) + (buf_set_u64(b, 395960, 2462380979543960162) & 0) + (buf_set_u64(b, 395968, 7598824251284484720) & 0);
/// Initializes pool bytes at b+395976 (24 B): "es\":{\"symbol\":{\"type\":\"s".
fn nsh_19(b:int) -> int = (buf_set_u64(b, 395976, 8751376413562663781) & 0) + (buf_set_u64(b, 395984, 2484643538947498605) & 0) + (buf_set_u64(b, 395992, 8296257382975043956) & 0);
/// Initializes pool bytes at b+396000 (24 B): "tring\"},\"store\":{\"type\":".
fn nsh_20(b:int) -> int = (buf_set_u64(b, 396000, 3205756337387041396) & 0) + (buf_set_u64(b, 396008, 4189022145578562338) & 0) + (buf_set_u64(b, 396016, 4189022137156379259) & 0);
/// Initializes pool bytes at b+396024 (24 B): "\"string\"}},\"required\":[\"".
fn nsh_21(b:int) -> int = (buf_set_u64(b, 396024, 2479071519061603106) & 0) + (buf_set_u64(b, 396032, 8462656715679890813) & 0) + (buf_set_u64(b, 396040, 2475636339557888617) & 0);
/// Initializes pool bytes at b+396048 (11 B): "symbol\"]}}".
fn nsh_22(b:int) -> int = (buf_set_u64(b, 396048, 6711045620383971699) & 0) + buf_set_byte(b, 396056, 125) + buf_set_byte(b, 396057, 125) + buf_set_byte(b, 396058, 0);
/// Initializes no-shell direct-exec string pool in arena buffer b.
fn init_nosh_pool(b:int) -> int = nsh_0(b) + nsh_1(b) + nsh_2(b) + nsh_3(b) + nsh_4(b) + nsh_5(b) + nsh_6(b) + nsh_7(b) + nsh_8(b) + nsh_9(b) + nsh_10(b) + nsh_11(b) + nsh_12(b) + nsh_13(b) + nsh_14(b) + nsh_15(b) + nsh_16(b) + nsh_17(b) + nsh_18(b) + nsh_19(b) + nsh_20(b) + nsh_21(b) + nsh_22(b);
/// Initializes canonical command and tool-schema string pool in arena buffer b.
fn init_canon_pool(b:int) -> int = cng_0(b) + cng_1(b) + cng_2(b) + cng_3(b);
/// Initializes pool bytes at b+396100 (30 B): ".gs-cache/cas/gs_spec_gen.elf".
fn spg_0(b:int) -> int = buf_set_u64(b, 396100, 7521962881231054638) + buf_set_u64(b, 396108, 8315667409564544869) + buf_set_u64(b, 396116, 7306913800940188511) + buf_set_byte(b, 396124, 110) + buf_set_byte(b, 396125, 46) + buf_set_byte(b, 396126, 101) + buf_set_byte(b, 396127, 108) + buf_set_byte(b, 396128, 102) + buf_set_byte(b, 396129, 0);
/// Initializes pool bytes at b+396130 (7 B): "--json".
fn spg_1(b:int) -> int = buf_set_byte(b, 396130, 45) + buf_set_byte(b, 396131, 45) + buf_set_byte(b, 396132, 106) + buf_set_byte(b, 396133, 115) + buf_set_byte(b, 396134, 111) + buf_set_byte(b, 396135, 110) + buf_set_byte(b, 396136, 0);
/// Initializes pool bytes at b+396137 (8 B): "--check".
fn spg_2(b:int) -> int = buf_set_u64(b, 396137, 30227109702217005);
/// Initializes pool bytes at b+396145 (7 B): "format".
fn spg_3(b:int) -> int = buf_set_byte(b, 396145, 102) + buf_set_byte(b, 396146, 111) + buf_set_byte(b, 396147, 114) + buf_set_byte(b, 396148, 109) + buf_set_byte(b, 396149, 97) + buf_set_byte(b, 396150, 116) + buf_set_byte(b, 396151, 0);
/// Initializes pool bytes at b+396152 (5 B): "json".
fn spg_4(b:int) -> int = buf_set_byte(b, 396152, 106) + buf_set_byte(b, 396153, 115) + buf_set_byte(b, 396154, 111) + buf_set_byte(b, 396155, 110) + buf_set_byte(b, 396156, 0);
/// Initializes pool bytes at b+396157 (6 B): "check".
fn spg_5(b:int) -> int = buf_set_byte(b, 396157, 99) + buf_set_byte(b, 396158, 104) + buf_set_byte(b, 396159, 101) + buf_set_byte(b, 396160, 99) + buf_set_byte(b, 396161, 107) + buf_set_byte(b, 396162, 0);
/// Initializes pool bytes at b+396163 (8 B): "gs_spec".
fn spg_6(b:int) -> int = buf_set_u64(b, 396163, 27977556340732775);
/// Initializes pool bytes at b+396171 (52 B): "E_SPEC_MISSING: build .gs-cache/cas/gs_spec_gen.elf".
fn spg_7(b:int) -> int = buf_set_u64(b, 396171, 5575248828687408965) + buf_set_u64(b, 396179, 2322246959426130761) + buf_set_u64(b, 396187, 7434915650522936674) + buf_set_u64(b, 396195, 3415250668475329907) + buf_set_u64(b, 396203, 8313490324164141411) + buf_set_u64(b, 396211, 3345723067839243632) + buf_set_byte(b, 396219, 101) + buf_set_byte(b, 396220, 108) + buf_set_byte(b, 396221, 102) + buf_set_byte(b, 396222, 0);
/// Initializes pool bytes at b+396223 (96 B): ",{\"name\":\"gs_spec\",\"description\":\"Compact <2K-token GS spe...".
fn spg_8(b:int) -> int = buf_set_u64(b, 396223, 2478507435164334892) + buf_set_u64(b, 396231, 7309469049017541178) + buf_set_u64(b, 396239, 7166182912821043811) + buf_set_u64(b, 396247, 2481042943443495282) + buf_set_u64(b, 396255, 7161128497816216122) + buf_set_u64(b, 396263, 8031093836497035380) + buf_set_u64(b, 396271, 8295722078568342891) + buf_set_u64(b, 396279, 7526756837608351088) + buf_set_u64(b, 396287, 8388353632247247648) + buf_set_u64(b, 396295, 2338332956812405024) + buf_set_u64(b, 396303, 8316596501571007528) + buf_set_u64(b, 396311, 7738140083772747375);
/// Initializes pool bytes at b+396319 (75 B): ")\",\"inputSchema\":{\"type\":\"object\",\"properties\":{\"format...".
fn spg_9(b:int) -> int = buf_set_u64(b, 396319, 8462385097653101097) + buf_set_u64(b, 396327, 2477381552340947828) + buf_set_u64(b, 396335, 2478510836879096634) + buf_set_u64(b, 396343, 8386658438686384698) + buf_set_u64(b, 396351, 7309464732520557602) + buf_set_u64(b, 396359, 8879447494332347506) + buf_set_u64(b, 396367, 2482716417287218722) + buf_set_u64(b, 396375, 2478510836879096634) + buf_set_u64(b, 396383, 7453010373645640250) + buf_set_byte(b, 396391, 34) + buf_set_byte(b, 396392, 125) + buf_set_byte(b, 396393, 125);
/// Initializes pool bytes at b+396394 (2 B): "}}".
fn spg_10(b:int) -> int = buf_set_byte(b, 396394, 125) + buf_set_byte(b, 396395, 125);
/// Initializes spec-gen tool string pool in arena buffer b.
fn init_spec_pool(b:int) -> int = spg_0(b) + spg_1(b) + spg_2(b) + spg_3(b) + spg_4(b) + spg_5(b) + spg_6(b) + spg_7(b) + spg_8(b) + spg_9(b) + spg_10(b);


// Character classifiers
/// Returns 1 if byte ch is ASCII whitespace, else 0.
fn w27_mcps_is_ws(c:int) -> int = (c == 32 || c == 9 || c == 13 || c == 10) ? 1 : 0;
/// Returns 1 if byte ch is an ASCII decimal digit, else 0.
fn w27_mcps_is_digit(c:int) -> int = (c >= 48 && c <= 57) ? 1 : 0;
/// Returns 1 if byte ch is ASCII alphanumeric or underscore, else 0.
fn is_alnum_u(c:int) -> int = ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95) ? 1 : 0;

// String helpers using slots 0..7
/// Iterate step scanning for NUL terminator byte in buffer b.
fn step_slen(b:int, i:int) -> int =
  let k = ls(b, 3) in
  let z = ls(b, 2) != 0 ? 0 : (
    buf_byte(b, ls(b, 0) + k) == 0 ? (
      let w1 = ss(b, 1, k) in
      w1 != 999999999 ? ss(b, 2, 1) : 0
    ) : ss(b, 3, k + 1)
  ) in b;
/// Returns length of NUL-terminated C-string in b at off.
fn slen(b:int, off:int, cap:int) -> int =
  let z0 = ss(b, 0, off) in
  let z1 = z0 != 999999999 ? ss(b, 1, cap) : 0 in
  let z2 = z1 != 999999999 ? ss(b, 2, 0) : 0 in
  let z3 = z2 != 999999999 ? ss(b, 3, 0) : 0 in
  let z4 = z3 != 999999999 ? iterate(step_slen, cap, b) : 0 in
  z4 != 999999999 ? ls(b, 1) : 0;

/// Iterate step comparing two NUL-terminated strings for equality.
fn step_seq(b:int, i:int) -> int =
  let z = ls(b, 2) != 0 ? 0 : (
    let ca = buf_byte(b, ls(b, 0) + i), cb = buf_byte(b, ls(b, 1) + i) in
    ca != cb ? ss(b, 2, 2) : ca == 0 ? ss(b, 2, 1) : 0
  ) in b;
/// Returns 1 if NUL-terminated strings at a and b in buffer are equal.
fn gmsw16_s_eq(b:int, oa:int, ob:int) -> int =
  let z = ss(b, 0, oa) + ss(b, 1, ob) + ss(b, 2, 0) in
  let z1 = z != 999999999 ? iterate(step_seq, 512, b) : 0 in
  (z1 != 999999999 && ls(b, 2) == 1) ? 1 : 0;

/// Iterate step checking prefix match against string in buffer b.
fn step_sstarts(b:int, i:int) -> int =
  let z = ls(b, 2) != 0 ? 0 : (
    let cp = buf_byte(b, ls(b, 1) + i) in
    cp == 0 ? ss(b, 2, 1) : buf_byte(b, ls(b, 0) + i) != cp ? ss(b, 2, 2) : 0
  ) in b;
/// Returns 1 if string at off starts with prefix at pref in buffer b.
fn s_starts(b:int, oa:int, pre:int) -> int =
  let z = ss(b, 0, oa) + ss(b, 1, pre) + ss(b, 2, 0) in
  let z1 = z != 999999999 ? iterate(step_sstarts, 256, b) : 0 in
  (z1 != 999999999 && ls(b, 2) == 1) ? 1 : 0;

/// Iterate step checking suffix match against string in buffer b.
fn step_sends(b:int, i:int) -> int =
  let z = (ls(b, 2) != 0 || i >= ls(b, 3)) ? 0 : (
    buf_byte(b, ls(b, 0) + ls(b, 4) + i) != buf_byte(b, ls(b, 1) + i) ? ss(b, 2, 1) : 0
  ) in b;
/// Returns 1 if string at off ends with suffix at suf in buffer b.
fn s_ends(b:int, oa:int, suf:int) -> int =
  let sl = slen(b, oa, 512), fl = slen(b, suf, 64) in
  fl > sl ? 0 :
  let z = ss(b, 0, oa) + ss(b, 1, suf) + ss(b, 2, 0) + ss(b, 3, fl) + ss(b, 4, sl - fl) in
  let z1 = z != 999999999 ? iterate(step_sends, 64, b) : 0 in
  (z1 != 999999999 && ls(b, 2) == 0) ? 1 : 0;

// copy_str(dst, src, cap) -> returns copied len
/// Iterate step copying NUL-terminated string bytes within buffer b.
fn step_copy_str(b:int, i:int) -> int =
  let z = ls(b, 2) != 0 ? 0 : (
    let c = buf_byte(b, ls(b, 1) + i) in
    (c == 0 || i + 1 >= ls(b, 3)) ? (buf_set_byte(b, ls(b, 0) + i, 0) + ss(b, 4, i) + ss(b, 2, 1)) : buf_set_byte(b, ls(b, 0) + i, c)
  ) in b;
/// Copies NUL-terminated string from src to dst in b (bounded by maxn).
fn copy_str(b:int, dst:int, src:int, cap:int) -> int =
  let z = ss(b, 0, dst) + ss(b, 1, src) + ss(b, 2, 0) + ss(b, 3, cap) + ss(b, 4, 0) in
  let z1 = z != 999999999 ? iterate(step_copy_str, 512, b) : 0 in
  z1 != 999999999 ? ls(b, 4) : 0;

// buf_append_str(dst, pos, cap, src) -> new pos (uses slots 0..4)
/// Appends NUL-terminated string at src onto output buffer at dst.
fn buf_app_str(b:int, dst:int, pos:int, cap:int, src:int) -> int =
  let n = copy_str(b, dst + pos, src, cap - pos) in
  pos + n;

// buf_append_u64(dst, pos, cap, v) -> new pos (uses slots 5..7)
/// Iterate step formatting unsigned integer decimal digits in reverse.
fn step_fmt_u(b:int, i:int) -> int =
  let v = ls(b, 5) in
  let z = (i > 0 && v == 0) ? 0 : (st8(b, 11392 + i, 48 + (v % 10)) + ss(b, 5, v / 10) + ss(b, 6, i + 1)) in
  b;
/// Iterate step writing reversed decimal digits into output buffer.
fn step_app_u(b:int, i:int) -> int =
  let n = ls(b, 6), pos = ls(b, 7), cap = ls(b, 8), dst = ls(b, 9) in
  let z = (i >= n || pos + 1 >= cap) ? 0 : (
    st8(b, dst + pos, buf_byte(b, 11392 + (n - 1 - i))) + ss(b, 7, pos + 1)
  ) in b;
/// Appends unsigned 64-bit integer v formatted as decimal into buffer b.
fn buf_app_u64(b:int, dst:int, pos:int, cap:int, v:int) -> int =
  let z = ss(b, 5, v) + ss(b, 6, 0) + ss(b, 7, pos) + ss(b, 8, cap) + ss(b, 9, dst) in
  let z1 = z != 999999999 ? iterate(step_fmt_u, 24, b) : 0 in
  let z2 = z1 != 999999999 ? iterate(step_app_u, 24, b) : 0 in
  let np = ls(b, 7) in
  let z3 = z2 != 999999999 ? buf_set_byte(b, dst + np, 0) : 0 in
  z3 != 999999999 ? np : pos;

// Validators
/// Iterate step validating symbol identifier characters.
fn step_val_sym(b:int, i:int) -> int =
  let z = ls(b, 2) != 0 ? 0 : (
    let c = buf_byte(b, ls(b, 0) + i) in
    c == 0 ? ss(b, 2, i == 0 ? 2 : 1) : is_alnum_u(c) == 0 ? ss(b, 2, 2) : 0
  ) in b;
/// Returns 1 if string at off is a safe symbol identifier, else 0.
fn is_valid_sym(b:int, off:int) -> int =
  buf_byte(b, off) == 0 ? 0 :
  let z = ss(b, 0, off) + ss(b, 2, 0) in
  let z1 = z != 999999999 ? iterate(step_val_sym, 128, b) : 0 in
  (z1 != 999999999 && ls(b, 2) == 1) ? 1 : 0;

/// Iterate step validating relative file path characters (no traversal).
fn step_val_file(b:int, i:int) -> int =
  let z = ls(b, 2) != 0 ? 0 : (
    let o = ls(b, 0), c = buf_byte(b, o + i) in
    c == 0 ? ss(b, 2, 1) :
    (c == 46 && buf_byte(b, o + i + 1) == 46) ? ss(b, 2, 2) :
    (is_alnum_u(c) == 0 && c != 47 && c != 46 && c != 45) ? ss(b, 2, 2) : 0
  ) in b;
/// Returns 1 if query file path at off is safe and traversal-free.
fn is_valid_qfile(b:int, off:int) -> int =
  let c0 = buf_byte(b, off) in
  (c0 == 0 || c0 == 47) ? 0 :
  (s_starts(b, off, 3123) == 0 && s_starts(b, off, 3137) == 0 && s_starts(b, off, 3142) == 0) ? 0 :
  let z = ss(b, 0, off) + ss(b, 2, 0) in
  let z1 = z != 999999999 ? iterate(step_val_file, 256, b) : 0 in
  (z1 != 999999999 && ls(b, 2) == 1) ? 1 : 0;

// write_all to stdout (slots 10..12)
/// Iterate step writing remaining bytes to fd on partial writes.
effect(write) fn step_write_all(b:int, i:int) -> int =
  let off = ls(b, 10), rem = ls(b, 11) - off in
  let z = (rem <= 0 || ls(b, 12) != 0) ? 0 : (
    let w = w27_mcps_fx_write(1, b + ls(b, 13) + off, rem) in
    w <= 0 ? ss(b, 12, 1) : ss(b, 10, off + w)
  ) in b;
/// Writes len bytes from buffer b at off to fd handling partial writes.
effect(write) fn w27_mcps_write_all(b:int, off:int, ln:int) -> int =
  ln <= 0 ? 0 :
  let z = ss(b, 10, 0) + ss(b, 11, ln) + ss(b, 12, 0) + ss(b, 13, off) in
  let z1 = z != 999999999 ? iterate(step_write_all, 64, b) : 0 in
  z1 != 999999999 ? ls(b, 10) : 0;
/// Writes NUL-terminated string at off in b to fd.
effect(write) fn write_z(b:int, off:int, cap:int) -> int = w27_mcps_write_all(b, off, slen(b, off, cap));

// json_escape (slots 14..16): src, src_len, out_pos
/// Iterate step escaping special JSON characters into output buffer.
fn step_jesc(b:int, i:int) -> int =
  let sl = ls(b, 15), o = ls(b, 16) in
  let z = (i >= sl || o + 6 >= 98304) ? 0 : (
    let c = buf_byte(b, ls(b, 14) + i) in
    c == 34 ? (buf_set_byte(b, 278528 + o, 92) + buf_set_byte(b, 278528 + o + 1, 34) + ss(b, 16, o + 2)) :
    c == 92 ? (buf_set_byte(b, 278528 + o, 92) + buf_set_byte(b, 278528 + o + 1, 92) + ss(b, 16, o + 2)) :
    c == 10 ? (buf_set_byte(b, 278528 + o, 92) + buf_set_byte(b, 278528 + o + 1, 110) + ss(b, 16, o + 2)) :
    c == 13 ? (buf_set_byte(b, 278528 + o, 92) + buf_set_byte(b, 278528 + o + 1, 114) + ss(b, 16, o + 2)) :
    c == 9  ? (buf_set_byte(b, 278528 + o, 92) + buf_set_byte(b, 278528 + o + 1, 116) + ss(b, 16, o + 2)) :
    c < 32  ? (buf_set_byte(b, 278528 + o, 92) + buf_set_byte(b, 278528 + o + 1, 117) + buf_set_byte(b, 278528 + o + 2, 48) + buf_set_byte(b, 278528 + o + 3, 48) + st8(b, 278528 + o + 4, buf_byte(b, 142 + ((c >> 4) & 15))) + st8(b, 278528 + o + 5, buf_byte(b, 142 + (c & 15))) + ss(b, 16, o + 6)) :
    (st8(b, 278528 + o, c) + ss(b, 16, o + 1))
  ) in b;
/// JSON-escapes string slice into output buffer and returns new offset.
fn w23_gs_mcp_stdio_9e7764_json_escape(b:int, src:int, slen_v:int) -> int =
  let z = ss(b, 14, src) + ss(b, 15, slen_v) + ss(b, 16, 0) in
  let z1 = z != 999999999 ? iterate(step_jesc, 49152, b) : 0 in
  let o = ls(b, 16) in
  let z2 = z1 != 999999999 ? buf_set_byte(b, 278528 + o, 0) : 0 in
  z2 != 999999999 ? o : 0;

// send helpers
/// Writes JSON-RPC error response frame to stdout.
effect(write) fn send_error(b:int, has_id:int, code_off:int, code_len:int, msg_off:int, msg_len:int) -> int =
  let w0 = w27_mcps_fx_write(1, b + 0, 22) in
  let w1 = w0 != 999999999 ? (has_id == 1 ? write_z(b, 10352, 128) : w27_mcps_fx_write(1, b + 23, 4)) : 0 in
  let w2 = w1 != 999999999 ? w27_mcps_fx_write(1, b + 28, 17) : 0 in
  let w3 = w2 != 999999999 ? w27_mcps_fx_write(1, b + code_off, code_len) : 0 in
  let w4 = w3 != 999999999 ? w27_mcps_fx_write(1, b + 46, 12) : 0 in
  let w5 = w4 != 999999999 ? w27_mcps_fx_write(1, b + msg_off, msg_len) : 0 in
  let w6 = w5 != 999999999 ? w27_mcps_fx_write(1, b + 59, 4) : 0 in
  w6 != 999999999 ? 1 : 0;

/// Writes JSON-RPC tools/call text content result frame to stdout.
effect(write) fn send_tool_text(b:int, src:int, tlen:int, is_err:int) -> int =
  let elen = w23_gs_mcp_stdio_9e7764_json_escape(b, src, tlen) in
  let w0 = w27_mcps_fx_write(1, b + 0, 22) in
  let w1 = w0 != 999999999 ? write_z(b, 10352, 128) : 0 in
  let w2 = w1 != 999999999 ? w27_mcps_fx_write(1, b + 64, 45) : 0 in
  let w3 = w2 != 999999999 ? w27_mcps_write_all(b, 278528, elen) : 0 in
  let w4 = w3 != 999999999 ? w27_mcps_fx_write(1, b + 110, 14) : 0 in
  let w5 = w4 != 999999999 ? (is_err == 1 ? w27_mcps_fx_write(1, b + 125, 7) : w27_mcps_fx_write(1, b + 133, 8)) : 0 in
  w5 != 999999999 ? 1 : 0;

// Buffered stdin read_line:
// slots: 20=in_pos, 21=in_len, 22=line_len, 23=line_done (0=active, 1=got_line, 2=eof)
/// Iterate step reading bytes from stdin up to newline or cap.
effect(read) fn step_rline(b:int, i:int) -> int =
  let z = ls(b, 23) != 0 ? 0 : (
    let ip = ls(b, 20), il = ls(b, 21) in
    ip >= il ? (
      let r = w27_mcps_fx_read(0, b + 49152, 65536) in
      r <= 0 ? (
        let n = ls(b, 22) in
        n == 0 ? ss(b, 23, 2) : (buf_set_byte(b, 114688 + n, 0) + ss(b, 23, 1))
      ) : (ss(b, 20, 0) + ss(b, 21, r))
    ) : (
      let c = buf_byte(b, 49152 + ip) in
      let z0 = ss(b, 20, ip + 1) in
      z0 != 999999999 ? (
        c == 10 ? (buf_set_byte(b, 114688 + ls(b, 22), 0) + ss(b, 23, 1)) :
        (let n = ls(b, 22) in n + 1 < 65536 ? (st8(b, 114688 + n, c) + ss(b, 22, n + 1)) : 0)
      ) : 0
    )
  ) in b;
/// Reads one newline-delimited JSON-RPC line from stdin into buffer b.
effect(read) fn w27_mcps_read_line(b:int) -> int =
  let z = ss(b, 22, 0) + ss(b, 23, 0) in
  let z1 = z != 999999999 ? iterate(step_rline, 66000, b) : 0 in
  (z1 != 999999999 && ls(b, 23) == 1) ? ls(b, 22) : (0 - 1);

// JSON scanner: canonical std/codec_json.gs (slice_make + json_find_val_off + j_skip_ws_at)
// Scratch arena region: b+404000 (sl 16B), b+404032 (key 64B), b+404128 (json scr 128B)
effect(mmap)
/// Iterate step copying unquoted key bytes from b+koff into b+dst.
fn w68_copy_key_step(pos:int, i:int, b:int, koff:int, dst:int) -> int =
  let _w = buf_set_byte(b + dst, i, buf_byte(b + koff, i)) in
  pos + 1 + (_w & 0);

effect(mmap)
/// Returns byte offset of top-level JSON key value start via std/codec_json.gs, or -1 if absent.
fn find_key(b:int, joff:int, jlen:int, koff:int, klen:int) -> int =
  (joff < 0 || koff < 0 || jlen <= 3 || klen <= 0 || klen > 63 || joff + jlen > 524288 || koff + klen > 524288) ? (0 - 1) :
  let _cp = iterate(w68_copy_key_step, klen, 0, b, koff, 404032) in
  let _kz = buf_set_byte(b + 404032, klen, 0) in
  let _sl = slice_make(b + 404000, b + joff, jlen) in
  let voff0 = json_find_val_off(b + 404000, b + 404032, b + 404128 + ((_cp + _kz + _sl) & 0)) in
  voff0 < 0 ? (0 - 1) :
  let voff = j_skip_ws_at(b + joff, voff0, jlen, b + 404128) in
  voff >= jlen ? (0 - 1) : (joff + voff);

// extract_json_string(val_off, dst_off, cap) -> 1 ok, 0 fail (slots 44..47)
/// Iterate step extracting unescaped JSON string characters.
fn step_ext_str(b:int, i:int) -> int =
  let p = ls(b, 44), o = ls(b, 46), cap = ls(b, 45) in
  let z = ls(b, 47) != 0 ? 0 : (
    let c = buf_byte(b, p) in
    c == 0 ? ss(b, 47, 2) :
    c == 34 ? (buf_set_byte(b, ls(b, 48) + o, 0) + ss(b, 47, 1)) :
    (c == 92 && buf_byte(b, p + 1) != 0) ? (
      let ec = buf_byte(b, p + 1) in
      let ch = ec == 110 ? 10 : ec == 116 ? 9 : ec == 114 ? 13 : ec in
      let w = o + 1 < cap ? (buf_set_byte(b, ls(b, 48) + o, ch) + ss(b, 46, o + 1)) : 0 in
      w != 999999999 ? ss(b, 44, p + 2) : 0
    ) : (
      let w = o + 1 < cap ? (buf_set_byte(b, ls(b, 48) + o, c) + ss(b, 46, o + 1)) : 0 in
      w != 999999999 ? ss(b, 44, p + 1) : 0
    )
  ) in b;
/// Extracts JSON string value for key into destination offset in b.
fn ext_jstr(b:int, val_off:int, dst_off:int, cap:int) -> int =
  (val_off < 0 || buf_byte(b, val_off) != 34) ? 0 :
  let z = ss(b, 44, val_off + 1) + ss(b, 45, cap) + ss(b, 46, 0) + ss(b, 47, 0) + ss(b, 48, dst_off) in
  let z1 = z != 999999999 ? iterate(step_ext_str, 512, b) : 0 in
  (z1 != 999999999 && ls(b, 47) == 1) ? 1 : 0;

// extract_raw_id(val_off) -> writes to ID_RAW (128), returns 1 ok / 0 fail
/// Iterate step copying quoted JSON-RPC request id verbatim.
fn step_rid_str(b:int, i:int) -> int =
  let p = ls(b, 44), o = ls(b, 46) in
  let z = ls(b, 47) != 0 ? 0 : (
    let c = buf_byte(b, p) in
    c == 0 ? ss(b, 47, 2) :
    c == 34 ? (o + 1 < 128 ? (buf_set_byte(b, 10352 + o, 34) + buf_set_byte(b, 10352 + o + 1, 0) + ss(b, 47, 1)) : ss(b, 47, 2)) :
    (c == 92 && buf_byte(b, p + 1) != 0) ? (o + 2 < 128 ? (st8(b, 10352 + o, c) + st8(b, 10352 + o + 1, buf_byte(b, p + 1)) + ss(b, 46, o + 2) + ss(b, 44, p + 2)) : ss(b, 47, 2)) :
    (o + 1 < 128 ? (st8(b, 10352 + o, c) + ss(b, 46, o + 1) + ss(b, 44, p + 1)) : ss(b, 47, 2))
  ) in b;
/// Iterate step copying numeric JSON-RPC request id verbatim.
fn step_rid_num(b:int, i:int) -> int =
  let p = ls(b, 44), o = ls(b, 46) in
  let c = buf_byte(b, p) in
  let z = (ls(b, 47) != 0 || w27_mcps_is_digit(c) == 0 || o + 1 >= 128) ? ss(b, 47, 1) : (
    let w1 = st8(b, 10352 + o, c) in
    let w2 = w1 != 999999999 ? ss(b, 46, o + 1) : 0 in
    w2 != 999999999 ? ss(b, 44, p + 1) : 0
  ) in b;
/// Extracts raw JSON-RPC 'id' token (string, number, or null).
fn ext_raw_id(b:int, val_off:int) -> int =
  val_off < 0 ? 0 :
  let c0 = buf_byte(b, val_off) in
  c0 == 34 ? (
    let z = buf_set_byte(b, 10352, 34) + ss(b, 44, val_off + 1) + ss(b, 46, 1) + ss(b, 47, 0) in
    let z1 = z != 999999999 ? iterate(step_rid_str, 128, b) : 0 in
    (z1 != 999999999 && ls(b, 47) == 1) ? 1 : 0
  ) :
  (c0 == 45 || w27_mcps_is_digit(c0) == 1) ? (
    let d0 = c0 == 45 ? 1 : 0 in
    let z0 = c0 == 45 ? buf_set_byte(b, 10352, 45) : 0 in
    let z1 = z0 != 999999999 ? ss(b, 44, val_off + d0) : 0 in
    let z2 = z1 != 999999999 ? ss(b, 46, d0) : 0 in
    let z3 = z2 != 999999999 ? ss(b, 47, 0) : 0 in
    let z4 = z3 != 999999999 ? iterate(step_rid_num, 64, b) : 0 in
    let o = ls(b, 46) in
    (z4 != 999999999 && o > d0) ? (buf_set_byte(b, 10352 + o, 0) != 999999999 ? 1 : 0) : 0
  ) :
  (c0 == 110 && buf_byte(b, val_off + 1) == 117 && buf_byte(b, val_off + 2) == 108 && buf_byte(b, val_off + 3) == 108) ? (
    let z = buf_set_byte(b, 10352, 110) + buf_set_byte(b, 10352 + 1, 117) + buf_set_byte(b, 10352 + 2, 108) + buf_set_byte(b, 10352 + 3, 108) + buf_set_byte(b, 10352 + 4, 0) in
    z != 999999999 ? 1 : 0
  ) : 0;

// run_sh_capture_argv (uses ARGV at 10272, FDS at 10240, STATUS at 10256, CMD_OUT at 180224)
// slots: 50=rfd, 51=total, 52=done
/// Iterate step draining child stdout pipe into capture buffer.
effect(read) fn step_cap_read(b:int, i:int) -> int =
  let tot = ls(b, 51), rfd = ls(b, 50) in
  let z = ls(b, 52) != 0 ? 0 : (
    tot + 1 >= 49152 ? (
      let d = w27_mcps_fx_read(rfd, b + 11520, 512) in
      d <= 0 ? ss(b, 52, 1) : 0
    ) : (
      let r = w27_mcps_fx_read(rfd, b + 180224 + tot, 49151 - tot) in
      r <= 0 ? ss(b, 52, 1) : ss(b, 51, tot + r)
    )
  ) in b;
/// Spawns direct argv child via fork/execve without shell and captures output.
effect(read, write, close, proc, exit_group) fn run_exec_argv(b:int, prog_off:int) -> int =
  let z0 = buf_set_u64(b, 10240, 0) + buf_set_u64(b, 10336, 0) in
  let pr = z0 != 999999999 ? w27_mcps_fx_pipe2(b + 10240, 524288) : (0 - 1) in
  pr < 0 ? (0 - 1) :
  let fd0 = bslice_get_u32_le(b, 10240), fd1 = bslice_get_u32_le(b, 10240 + 4) in
  let pid = w27_mcps_fx_fork() in
  pid < 0 ? ((w27_mcps_fx_close(fd0) + w27_mcps_fx_close(fd1)) != 999999999 ? (0 - 1) : (0 - 1)) :
  pid == 0 ? (
    let c0 = w27_mcps_fx_close(fd0) in
    let d1 = c0 != 999999999 ? w27_mcps_fx_dup2(fd1, 1) : 0 in
    let d2 = d1 != 999999999 ? w27_mcps_fx_dup2(fd1, 2) : 0 in
    let c1 = d2 != 999999999 ? w27_mcps_fx_close(fd1) : 0 in
    let ex = c1 != 999999999 ? w27_mcps_fx_execve(b + prog_off, b + 10272, b + 10336) : 0 in
    ex != 999999999 ? w27_mcps_fx_exit(127) : w27_mcps_fx_exit(127)
  ) :
  let cp = w27_mcps_fx_close(fd1) in
  let s0 = cp != 999999999 ? (ss(b, 50, fd0) + ss(b, 51, 0) + ss(b, 52, 0)) : 0 in
  let s1 = s0 != 999999999 ? iterate(step_cap_read, 512, b) : 0 in
  let tot = ls(b, 51) in
  let z1 = s1 != 999999999 ? (buf_set_byte(b, 180224 + tot, 0) + w27_mcps_fx_close(fd0) + buf_set_u64(b, 10256, 0)) : 0 in
  let wr = z1 != 999999999 ? w27_mcps_fx_wait4(pid, b + 10256) : (0 - 1) in
  let st = bslice_get_u32_le(b, 10256) in
  let z2 = wr != 999999999 ? ss(b, 53, tot) : 0 in
  z2 != 999999999 ? ((st & 127) != 0 ? (128 + (st & 127)) : ((st >> 8) & 255)) : (0 - 1);

// read_file_rel(rel, alt) -> 0 ok / -1 fail; length in slot 54
/// Iterate step reading opened file chunks into arena buffer.
effect(read) fn step_rf_read(b:int, i:int) -> int =
  let tot = ls(b, 54) in
  let z = (ls(b, 55) != 0 || tot + 1 >= 49152) ? 0 : (
    let r = w27_mcps_fx_read(ls(b, 56), b + 229376 + tot, 49151 - tot) in
    r <= 0 ? ss(b, 55, 1) : ss(b, 54, tot + r)
  ) in b;
/// Reads relative file (with fallback path) into arena buffer b.
effect(openat, read, close) fn read_file_rel(b:int, rel_off:int, alt_off:int) -> int =
  let fd1 = w27_mcps_fx_open_ro(b + rel_off) in
  let fd = (fd1 < 0 && alt_off > 0) ? w27_mcps_fx_open_ro(b + alt_off) : fd1 in
  fd < 0 ? (0 - 1) :
  let z0 = ss(b, 56, fd) + ss(b, 54, 0) + ss(b, 55, 0) in
  let z1 = z0 != 999999999 ? iterate(step_rf_read, 512, b) : 0 in
  let cl = z1 != 999999999 ? w27_mcps_fx_close(fd) : 0 in
  let z2 = cl != 999999999 ? buf_set_byte(b, 229376 + ls(b, 54), 0) : 0 in
  z2 != 999999999 ? 0 : (0 - 1);

/// Returns byte size of relative file at rel_off, or negative errno.
effect(openat, read, close) fn file_size_rel(b:int, rel_off:int) -> int =
  let fd = w27_mcps_fx_open_ro(b + rel_off) in
  fd < 0 ? (0 - 1) :
  let sz = fx_lseek_end(fd) in
  let cl = sz != 999999999 ? w27_mcps_fx_close(fd) : 0 in
  cl != 999999999 ? sz : (0 - 1);

// Non-recursive count_mjs_dir using explicit stack depth 0..6
// slots: 60=depth, 61=rec, 62=count, 63=done
/// Returns directory walker fd for recursion depth d.
fn d_fd(b:int, d:int) -> int = buf_u64(b, 48384 + d * 8);
/// Stores directory walker fd for recursion depth d.
fn set_d_fd(b:int, d:int, v:int) -> int = buf_set_u64(b, 48384 + d * 8, v);
/// Returns current getdents64 buffer position for recursion depth d.
fn d_pos(b:int, d:int) -> int = buf_u64(b, 48440 + d * 8);
/// Stores current getdents64 buffer position for recursion depth d.
fn set_d_pos(b:int, d:int, v:int) -> int = buf_set_u64(b, 48440 + d * 8, v);
/// Returns valid byte count in getdents64 buffer for recursion depth d.
fn d_nr(b:int, d:int) -> int = buf_u64(b, 48496 + d * 8);
/// Stores valid byte count in getdents64 buffer for recursion depth d.
fn set_d_nr(b:int, d:int, v:int) -> int = buf_set_u64(b, 48496 + d * 8, v);

/// Iterate step recursively traversing directory entries via getdents64.
effect(openat, read, close) fn step_dir_walk(b:int, i:int) -> int =
  let d = ls(b, 60) in
  let z = (ls(b, 63) != 0 || d < 0) ? 0 : (
    let fd = d_fd(b, d), pos = d_pos(b, d), nr = d_nr(b, d) in
    pos >= nr ? (
      let r = w27_mcps_fx_getdents64(fd, b + 19712 + d * 4096, 4096) in
      r <= 0 ? (
        let cl = w27_mcps_fx_close(fd) in
        cl != 999999999 ? (ss(b, 60, d - 1) + (d == 0 ? ss(b, 63, 1) : 0)) : 0
      ) : (set_d_pos(b, d, 0) + set_d_nr(b, d, r))
    ) : (
      let base = 19712 + d * 4096 + pos in
      let reclen = bslice_get_u16_le(b, base + 16), dtype = buf_byte(b, base + 18), nm = base + 19 in
      let np = set_d_pos(b, d, pos + (reclen > 0 ? reclen : nr)) in
      let c0 = buf_byte(b, nm), c1 = buf_byte(b, nm + 1), c2 = buf_byte(b, nm + 2) in
      let is_dot = (c0 == 46 && (c1 == 0 || (c1 == 46 && c2 == 0))) ? 1 : 0 in
      (np == 999999999 || is_dot == 1) ? 0 :
      dtype == 4 ? (
        (ls(b, 61) == 1 && d < 6 && gmsw16_s_eq(b, nm, 3169) == 0) ? (
          let dst = 16128 + (d + 1) * 512 in
          let p0 = copy_str(b, dst, 16128 + d * 512, 510) in
          let p1 = p0 < 509 ? (buf_set_byte(b, dst + p0, 47) + copy_str(b, dst + p0 + 1, nm, 510 - p0)) : 0 in
          let sfd = p1 > 0 ? w27_mcps_fx_open_dir(b + dst) : (0 - 1) in
          sfd >= 0 ? (set_d_fd(b, d + 1, sfd) + set_d_pos(b, d + 1, 0) + set_d_nr(b, d + 1, 0) + ss(b, 60, d + 1)) : 0
        ) : 0
      ) :
      ((dtype == 8 || dtype == 0) && s_ends(b, nm, 3152) == 1) ? ss(b, 62, ls(b, 62) + 1) : 0
    )
  ) in b;

/// Counts .mjs files under path_off recursively using zero-libc directory walk.
effect(openat, read, close) fn count_mjs_dir(b:int, path_off:int, rec:int) -> int =
  let c0 = copy_str(b, 16128, path_off, 510) in
  let fd = c0 != 999999999 ? w27_mcps_fx_open_dir(b + 16128) : (0 - 1) in
  fd < 0 ? 0 :
  let z0 = set_d_fd(b, 0, fd) + set_d_pos(b, 0, 0) + set_d_nr(b, 0, 0) + ss(b, 60, 0) + ss(b, 61, rec) + ss(b, 62, 0) + ss(b, 63, 0) in
  let z1 = z0 != 999999999 ? iterate(step_dir_walk, 10000, b) : 0 in
  z1 != 999999999 ? ls(b, 62) : 0;

// build_std_dedup_summary (FILE_BUF, len in slot 54) -> SUMMARY_BUF, returns len
// slots: 70=i, 71=len, 72=total, 73=dups, 74=unique, 75=j, 76=le, 77=col, 78=is_dup
/// Iterate step parsing tab-delimited columns in dedup table row.
fn step_dedup_cols(b:int, k:int) -> int =
  let j = ls(b, 75), le = ls(b, 76) in
  let z = j >= le ? 0 : (
    let c0 = j in
    let j1 = (buf_byte(b, 229376 + j) == 9) ? j : (
      let j2 = ss(b, 79, j) in
      j2 != 999999999 ? ls(b, 79) : j
    ) in
    let dup = (ls(b, 77) == 4 && ((j1 - c0) != 1 || buf_byte(b, 229376 + c0) != 45)) ? 1 : ls(b, 78) in
    ss(b, 78, dup) + ss(b, 77, ls(b, 77) + 1) + ss(b, 75, j1 < le && buf_byte(b, 229376 + j1) == 9 ? j1 + 1 : j1)
  ) in b;
/// Iterate step scanning dedup table rows and accumulating totals.
fn step_dedup_scan(b:int, k:int) -> int =
  let i = ls(b, 70), ln = ls(b, 71) in
  let z = i >= ln ? 0 : (
    let c = buf_byte(b, 229376 + i) in
    c == 10 ? (
      let col = ls(b, 77) + (ls(b, 81) > 0 ? 1 : 0) in
      let ok = (ls(b, 80) == 0 && col >= 5) ? 1 : 0 in
      let tot = ls(b, 72) + ok in
      let dup = ls(b, 73) + (ok == 1 && ls(b, 78) == 1 ? 1 : 0) in
      let unq = ls(b, 74) + (ok == 1 && ls(b, 78) == 0 ? 1 : 0) in
      ss(b, 72, tot) + ss(b, 73, dup) + ss(b, 74, unq) + ss(b, 77, 0) + ss(b, 78, 0) + ss(b, 80, 0) + ss(b, 81, 0) + ss(b, 82, 0) + ss(b, 70, i + 1)
    ) : (
      let lpos = ls(b, 81) in
      let skip = (lpos == 0 && c == 35) ? 1 : ls(b, 80) in
      c == 9 ? (
        let is_d = (ls(b, 77) == 4 && (ls(b, 82) != 1 || ls(b, 83) != 45)) ? 1 : ls(b, 78) in
        ss(b, 80, skip) + ss(b, 78, is_d) + ss(b, 77, ls(b, 77) + 1) + ss(b, 82, 0) + ss(b, 81, lpos + 1) + ss(b, 70, i + 1)
      ) : (
        let cl = ls(b, 82) in
        ss(b, 80, skip) + ss(b, 82, cl + 1) + (cl == 0 ? ss(b, 83, c) : 0) + ss(b, 81, lpos + 1) + ss(b, 70, i + 1)
      )
    )
  ) in b;
/// Formats concise dedup summary text from loaded TSV buffer.
fn build_dedup_summary(b:int, flen:int) -> int =
  let z = ss(b, 70, 0) + ss(b, 71, flen) + ss(b, 72, 0) + ss(b, 73, 0) + ss(b, 74, 0) + ss(b, 77, 0) + ss(b, 78, 0) + ss(b, 80, 0) + ss(b, 81, 0) + ss(b, 82, 0) + ss(b, 83, 0) in
  let z1 = z != 999999999 ? iterate(step_dedup_scan, 49152, b) : 0 in
  let p0 = z1 != 999999999 ? buf_app_str(b, 12032, 0, 4096, 3475) : 0 in
  let p1 = buf_app_u64(b, 12032, p0, 4096, ls(b, 72)) in
  let p2 = buf_app_str(b, 12032, p1, 4096, 3502) in
  let p3 = buf_app_u64(b, 12032, p2, 4096, ls(b, 74)) in
  let p4 = buf_app_str(b, 12032, p3, 4096, 3511) in
  let p5 = buf_app_u64(b, 12032, p4, 4096, ls(b, 73)) in
  buf_app_str(b, 12032, p5, 4096, 3524);

/// Reads znode status file and formats summary text response.
effect(openat, read, close) fn build_znode_summary(b:int) -> int =
  let sm = count_mjs_dir(b, 3157, 0) in
  let srcm = count_mjs_dir(b, 3165, 1) in
  let z1 = file_size_rel(b, 3184) in
  let z2 = file_size_rel(b, 3247) in
  let z3 = file_size_rel(b, 3311) in
  let z4 = file_size_rel(b, 3366) in
  let z5 = file_size_rel(b, 3419) in
  let fnd = (z1 > 0 ? 1 : 0) + (z2 > 0 ? 1 : 0) + (z3 > 0 ? 1 : 0) + (z4 > 0 ? 1 : 0) + (z5 > 0 ? 1 : 0) in
  let tot = (z1 > 0 ? z1 : 0) + (z2 > 0 ? z2 : 0) + (z3 > 0 ? z3 : 0) + (z4 > 0 ? z4 : 0) + (z5 > 0 ? z5 : 0) in
  let p0 = buf_app_str(b, 12032, 0, 4096, 3565) in
  let p1 = buf_app_u64(b, 12032, p0, 4096, sm) in
  let p2 = buf_app_str(b, 12032, p1, 4096, 3603) in
  let p3 = buf_app_u64(b, 12032, p2, 4096, srcm) in
  let p4 = buf_app_str(b, 12032, p3, 4096, 3613) in
  let p5 = buf_app_u64(b, 12032, p4, 4096, fnd) in
  let p6 = buf_app_str(b, 12032, p5, 4096, 3627) in
  buf_app_u64(b, 12032, p6, 4096, tot);

/// Writes static JSON-RPC tools/list response with registered MCP tools.
effect(write) fn write_tools_list(b:int) -> int =
  let w0 = w27_mcps_fx_write(1, b + 0, 22) in
  let w1 = w0 != 999999999 ? write_z(b, 10352, 128) : 0 in
  let t0 = w1 != 999999999 ? w27_mcps_fx_write(1, b + 608, 20) : 0 in let t1 = t0 != 999999999 ? w27_mcps_fx_write(1, b + 629, 153) : 0 in let t2 = t1 != 999999999 ? w27_mcps_fx_write(1, b + 783, 163) : 0 in let t3 = t2 != 999999999 ? w27_mcps_fx_write(1, b + 947, 173) : 0 in let t4 = t3 != 999999999 ? w27_mcps_fx_write(1, b + 1121, 178) : 0 in let t5 = t4 != 999999999 ? w27_mcps_fx_write(1, b + 1300, 182) : 0 in let t6 = t5 != 999999999 ? w27_mcps_fx_write(1, b + 1483, 195) : 0 in let t7 = t6 != 999999999 ? w27_mcps_fx_write(1, b + 1679, 275) : 0 in let t8 = t7 != 999999999 ? w27_mcps_fx_write(1, b + 1955, 237) : 0 in let t9 = t8 != 999999999 ? w27_mcps_fx_write(1, b + 2193, 218) : 0 in let tc = t9 != 999999999 ? w27_mcps_fx_write(1, b + 393216, 1003) : 0 in let ts = tc != 999999999 ? w27_mcps_fx_write(1, b + 395836, 222) : 0 in let tsp = ts != 999999999 ? w27_mcps_fx_write(1, b + 396223, 173) : 0 in let t10 = tsp != 999999999 ? w27_mcps_fx_write(1, b + 2412, 4) : 0 in
  t10 != 999999999 ? 1 : 0;

// Trim whitespace helper slots 90..91
/// Iterate step trimming leading ASCII whitespace from slice.
fn step_trim_l(b:int, i:int) -> int =
  let s = ls(b, 90), ln = ls(b, 91) in
  let z = (ln == 0 || w27_mcps_is_ws(buf_byte(b, s)) == 0) ? 0 : (ss(b, 90, s + 1) + ss(b, 91, ln - 1)) in
  b;
/// Iterate step trimming trailing ASCII whitespace from slice.
fn step_trim_r(b:int, i:int) -> int =
  let s = ls(b, 90), ln = ls(b, 91) in
  let z = (ln == 0 || w27_mcps_is_ws(buf_byte(b, s + ln - 1)) == 0) ? 0 : ss(b, 91, ln - 1) in
  b;

/// Executes impact-analysis CLI directly and returns MCP tool text.
effect(openat, read, write, close, proc, exit_group) fn run_impact_query(b:int, av:int, alen:int) -> int =
  (av < 0 || buf_byte(b, av) != 123) ? send_error(b, 1, 180, 6, 215, 14) :
  let fv = find_key(b, av, alen, 371, 4) in
  let fok = fv >= 0 ? ext_jstr(b, fv, 10752, 256) : 0 in
  let sv = fok == 1 ? find_key(b, av, alen, 376, 6) : (0 - 1) in
  let sok = sv >= 0 ? ext_jstr(b, sv, 11008, 128) : 0 in
  (fok == 0 || sok == 0) ? send_error(b, 1, 180, 6, 215, 14) :
  is_valid_qfile(b, 10752) == 0 ? send_error(b, 1, 180, 6, 230, 17) :
  is_valid_sym(b, 11008) == 0 ? send_error(b, 1, 180, 6, 248, 19) :
  file_size_rel(b, 10752) < 0 ? send_tool_text(b, 395359, 14, 1) :
  file_size_rel(b, 395264) < 0 ? send_tool_text(b, 395303, 55, 1) :
  let z0 = buf_set_u64(b, 10272, b + 395264) in
  let z1 = z0 != 999999999 ? buf_set_u64(b, 10272 + 8, b + 10752) : 0 in
  let z2 = z1 != 999999999 ? buf_set_u64(b, 10272 + 16, b + 11008) : 0 in
  let z3 = z2 != 999999999 ? buf_set_u64(b, 10272 + 24, b + 395296) : 0 in
  let z4 = z3 != 999999999 ? buf_set_u64(b, 10272 + 32, 0) : 0 in
  let rc = z4 != 999999999 ? run_exec_argv(b, 395264) : (0 - 1) in
  send_tool_text(b, 180224, ls(b, 53), rc != 0 ? 1 : 0);

/// Returns 1 if symbol-store path argument is safe (no '..'), else 0.
fn is_valid_store_path(b:int, off:int) -> int =
  let c0 = buf_byte(b, off) in
  (c0 == 0 || c0 == 47) ? 0 :
  let z = ss(b, 0, off) + ss(b, 2, 0) in
  let z1 = z != 999999999 ? iterate(step_val_file, 256, b) : 0 in
  (z1 != 999999999 && ls(b, 2) == 1) ? 1 : 0;

/// Executes gs doctor directly without shell and returns MCP tool text.
effect(openat, read, write, close, proc, exit_group) fn run_doctor_direct(b:int) -> int =
  file_size_rel(b, 395520) < 0 ? send_tool_text(b, 394316, 41, 0) :
  let z0 = buf_set_u64(b, 10272, b + 395520) in
  let z1 = z0 != 999999999 ? buf_set_u64(b, 10272 + 8, b + 395548) : 0 in
  let z2 = z1 != 999999999 ? buf_set_u64(b, 10272 + 16, 0) : 0 in
  let rc = z2 != 999999999 ? run_exec_argv(b, 395520) : (0 - 1) in
  send_tool_text(b, 180224, ls(b, 53), rc != 0 ? 1 : 0);

/// Executes verification gate directly without shell and returns MCP text.
effect(openat, read, write, close, proc, exit_group) fn run_verify_direct(b:int) -> int =
  file_size_rel(b, 395555) < 0 ? send_tool_text(b, 394259, 56, 0) :
  let z0 = buf_set_u64(b, 10272, b + 395555) in
  let z1 = z0 != 999999999 ? buf_set_u64(b, 10272 + 8, b + 395582) : 0 in
  let z2 = z1 != 999999999 ? buf_set_u64(b, 10272 + 16, 0) : 0 in
  let rc = z2 != 999999999 ? run_exec_argv(b, 395555) : (0 - 1) in
  send_tool_text(b, 180224, ls(b, 53), rc != 0 ? 1 : 0);

/// Executes symbol-store query directly and returns MCP tool text.
effect(openat, read, write, close, proc, exit_group) fn run_sym_query(b:int, av:int, alen:int) -> int =
  (av < 0 || buf_byte(b, av) != 123) ? send_error(b, 1, 180, 6, 215, 14) :
  let sv = find_key(b, av, alen, 376, 6) in
  let sok = sv >= 0 ? ext_jstr(b, sv, 11008, 128) : 0 in
  sok == 0 ? send_error(b, 1, 180, 6, 215, 14) :
  is_valid_sym(b, 11008) == 0 ? send_error(b, 1, 180, 6, 248, 19) :
  let c0 = copy_str(b, 11264, 395628, 128) in
  let tv = (c0 != 999999999) ? find_key(b, av, alen, 395638, 5) : (0 - 1) in
  let tok = tv >= 0 ? ext_jstr(b, tv, 11264, 128) : 1 in
  tok == 0 ? send_error(b, 1, 180, 6, 215, 14) :
  is_valid_store_path(b, 11264) == 0 ? send_error(b, 1, 180, 6, 230, 17) :
  file_size_rel(b, 395588) < 0 ? send_tool_text(b, 395711, 61, 1) :
  let z0 = buf_set_u64(b, 10272, b + 395588) in
  let z1 = z0 != 999999999 ? buf_set_u64(b, 10272 + 8, b + 395622) : 0 in
  let z2 = z1 != 999999999 ? buf_set_u64(b, 10272 + 16, b + 11264) : 0 in
  let z3 = z2 != 999999999 ? buf_set_u64(b, 10272 + 24, b + 11008) : 0 in
  let z4 = z3 != 999999999 ? buf_set_u64(b, 10272 + 32, b + 395296) : 0 in
  let z5 = z4 != 999999999 ? buf_set_u64(b, 10272 + 40, 0) : 0 in
  let rc = z5 != 999999999 ? run_exec_argv(b, 395588) : (0 - 1) in
  send_tool_text(b, 180224, ls(b, 53), rc != 0 ? 1 : 0);


/// Executes spec-gen CLI directly and returns MCP tool text.
effect(openat, read, write, close, proc, exit_group) fn run_spec_direct(b:int, av:int, alen:int) -> int =
  file_size_rel(b, 396100) < 0 ? send_tool_text(b, 396171, 51, 1) :
  let zf = buf_set_byte(b, 11008, 0) in
  let fv = (zf != 999999999 && av >= 0 && buf_byte(b, av) == 123) ? find_key(b, av, alen, 396145, 6) : (0 - 1) in
  let fok = fv >= 0 ? ext_jstr(b, fv, 11008, 128) : 1 in
  let is_j = (fok != 0 && gmsw16_s_eq(b, 11008, 396152) == 1) ? 1 : 0 in
  let is_c = (fok != 0 && gmsw16_s_eq(b, 11008, 396157) == 1) ? 1 : 0 in
  let z0 = buf_set_u64(b, 10272, b + 396100) in
  let z1 = z0 != 999999999 ? buf_set_u64(b, 10272 + 8, is_j == 1 ? (b + 396130) : (is_c == 1 ? (b + 396137) : 0)) : 0 in
  let z2 = z1 != 999999999 ? buf_set_u64(b, 10272 + 16, 0) : 0 in
  let rc = z2 != 999999999 ? run_exec_argv(b, 396100) : (0 - 1) in
  send_tool_text(b, 180224, ls(b, 53), rc != 0 ? 1 : 0);

/// Initializes pool bytes at b+396420 (76 B): ".gs-cache/cas/gs_land.elf | --txlog | --dry-run | --selftest | tx...".
fn lnd_a(b:int) -> int = buf_set_u64(b, 396420, 7521962881231054638)+buf_set_u64(b, 396428, 8315667409564544869)+buf_set_u64(b, 396436, 7810700137627479135)+buf_set_byte(b, 396444, 102)+buf_set_byte(b, 396445, 0)+buf_set_u64(b, 396446, 29114434269228333)+buf_set_u64(b, 396454, 8462876649416043821)+buf_set_byte(b, 396462, 110)+buf_set_byte(b, 396463, 0)+buf_set_u64(b, 396464, 7310580710873705773)+buf_set_byte(b, 396472, 115)+buf_set_byte(b, 396473, 116)+buf_set_byte(b, 396474, 0)+buf_set_byte(b, 396475, 116)+buf_set_byte(b, 396476, 120)+buf_set_byte(b, 396477, 108)+buf_set_byte(b, 396478, 111)+buf_set_byte(b, 396479, 103)+buf_set_byte(b, 396480, 0)+buf_set_byte(b, 396481, 109)+buf_set_byte(b, 396482, 111)+buf_set_byte(b, 396483, 100)+buf_set_byte(b, 396484, 101)+buf_set_byte(b, 396485, 0)+buf_set_u64(b, 396486, 8391162081330357619)+buf_set_byte(b, 396494, 0)+buf_set_byte(b, 396495, 97);
/// Initializes pool bytes at b+396496 (146 B): "pply | E_LAND_MISSING: build .gs-cache/cas/gs_land.elf | E_LAND_U...".
fn lnd_b(b:int) -> int = buf_set_byte(b, 396496, 112)+buf_set_byte(b, 396497, 112)+buf_set_byte(b, 396498, 108)+buf_set_byte(b, 396499, 121)+buf_set_byte(b, 396500, 0)+buf_set_u64(b, 396501, 5575249966601625413)+buf_set_u64(b, 396509, 2322246959426130761)+buf_set_u64(b, 396517, 7434915650522936674)+buf_set_u64(b, 396525, 3415250668475329907)+buf_set_u64(b, 396533, 7809087165898645859)+buf_set_u64(b, 396541, 28829629450317409)+buf_set_u64(b, 396549, 6151710718905048901)+buf_set_u64(b, 396557, 8679597816492278099)+buf_set_u64(b, 396565, 8462656715650199404)+buf_set_u64(b, 396573, 8245853562327102057)+buf_set_u64(b, 396581, 7310254125838462240)+buf_set_u64(b, 396589, 11668513017325164)+buf_set_u64(b, 396597, 5281668301935173445)+buf_set_u64(b, 396605, 4199412366864310084)+buf_set_u64(b, 396613, 8532478930809352736)+buf_set_u64(b, 396621, 8079569221898674277)+buf_set_u64(b, 396629, 8462656715650266209)+buf_set_byte(b, 396637, 105)+buf_set_byte(b, 396638, 114)+buf_set_byte(b, 396639, 101)+buf_set_byte(b, 396640, 100)+buf_set_byte(b, 396641, 0);
/// Initializes land-tool string pool in arena buffer b.
fn init_land_pool(b:int) -> int = lnd_a(b)+lnd_b(b);

/// Executes gs land directly on validated txlog and returns MCP text.
effect(openat, read, write, close, proc, exit_group) fn run_land_direct(b:int, av:int, alen:int) -> int =
  file_size_rel(b, 396420) < 0 ? send_tool_text(b, 396501, 47, 1) :
  let zm = buf_set_byte(b, 11008, 0) in
  let mv = (zm != 999999999 && av >= 0 && buf_byte(b, av) == 123) ? find_key(b, av, alen, 396481, 4) : (0 - 1) in
  let mok = mv >= 0 ? ext_jstr(b, mv, 11008, 128) : 1 in
  let is_st = (mok != 0 && gmsw16_s_eq(b, 11008, 396486) == 1) ? 1 : 0 in
  let is_ap = (mok != 0 && gmsw16_s_eq(b, 11008, 396495) == 1) ? 1 : 0 in
  is_st == 1 ? (
    let z0 = buf_set_u64(b, 10272, b + 396420) in
    let z1 = z0 != 999999999 ? buf_set_u64(b, 10272 + 8, b + 396464) : 0 in
    let z2 = z1 != 999999999 ? buf_set_u64(b, 10272 + 16, 0) : 0 in
    let rc = z2 != 999999999 ? run_exec_argv(b, 396420) : (0 - 1) in
    send_tool_text(b, 180224, ls(b, 53), rc != 0 ? 1 : 0)
  ) : (
    let zt = buf_set_byte(b, 10752, 0) in
    let tv = (zt != 999999999 && av >= 0 && buf_byte(b, av) == 123) ? find_key(b, av, alen, 396475, 5) : (0 - 1) in
    let tok = tv >= 0 ? ext_jstr(b, tv, 10752, 256) : 0 in
    tok == 0 ? send_tool_text(b, 396549, 47, 1) :
    is_valid_store_path(b, 10752) == 0 ? send_tool_text(b, 396597, 44, 1) :
    let z0 = buf_set_u64(b, 10272, b + 396420) in
    let z1 = z0 != 999999999 ? buf_set_u64(b, 10272 + 8, b + 396446) : 0 in
    let z2 = z1 != 999999999 ? buf_set_u64(b, 10272 + 16, b + 10752) : 0 in
    let z3 = z2 != 999999999 ? buf_set_u64(b, 10272 + 24, is_ap == 1 ? 0 : (b + 396454)) : 0 in
    let z4 = z3 != 999999999 ? buf_set_u64(b, 10272 + 32, 0) : 0 in
    let rc = z4 != 999999999 ? run_exec_argv(b, 396420) : (0 - 1) in
    send_tool_text(b, 180224, ls(b, 53), rc != 0 ? 1 : 0)
  );

/// Initializes pool bytes at b+396660 (83 B): "bootstrap/gs-seed.x86_64.elf | --det-compile | .gs-cache/cas/mcp_...".
fn brt_a(b:int)->int=buf_set_u64(b, 396660, 7021802808247545698)+buf_set_u64(b, 396668, 7306372609525362544)+buf_set_u64(b, 396676, 3762299225194901092)+buf_set_byte(b, 396684, 46)+buf_set_byte(b, 396685, 101)+buf_set_byte(b, 396686, 108)+buf_set_byte(b, 396687, 102)+buf_set_byte(b, 396688, 0)+buf_set_u64(b, 396689, 8026308938844876077)+buf_set_byte(b, 396697, 109)+buf_set_byte(b, 396698, 112)+buf_set_byte(b, 396699, 105)+buf_set_byte(b, 396700, 108)+buf_set_byte(b, 396701, 101)+buf_set_byte(b, 396702, 0)+buf_set_u64(b, 396703, 7521962881231054638)+buf_set_u64(b, 396711, 7164434754817961829)+buf_set_u64(b, 396719, 3342916023612497776)+buf_set_byte(b, 396727, 101)+buf_set_byte(b, 396728, 108)+buf_set_byte(b, 396729, 102)+buf_set_byte(b, 396730, 0)+buf_set_u64(b, 396731, 8030878204395662637)+buf_set_byte(b, 396739, 108)+buf_set_byte(b, 396740, 97)+buf_set_byte(b, 396741, 116)+buf_set_byte(b, 396742, 101);
/// Initializes pool bytes at b+396743 (96 B): "--cli | --regions | --scalars | 0 | E_BUILD_USAGE: valid file req...".
fn brt_b(b:int)->int=buf_set_byte(b, 396743, 0)+buf_set_byte(b, 396744, 45)+buf_set_byte(b, 396745, 45)+buf_set_byte(b, 396746, 99)+buf_set_byte(b, 396747, 108)+buf_set_byte(b, 396748, 105)+buf_set_byte(b, 396749, 0)+buf_set_u64(b, 396750, 7957694959391485229)+buf_set_byte(b, 396758, 115)+buf_set_byte(b, 396759, 0)+buf_set_u64(b, 396760, 8241987958600838445)+buf_set_byte(b, 396768, 115)+buf_set_byte(b, 396769, 0)+buf_set_byte(b, 396770, 48)+buf_set_byte(b, 396771, 0)+buf_set_u64(b, 396772, 6864695609866215237)+buf_set_u64(b, 396780, 8511867364952855381)+buf_set_u64(b, 396788, 7811887317960453217)+buf_set_u64(b, 396796, 8244249722772136037)+buf_set_byte(b, 396804, 101)+buf_set_byte(b, 396805, 100)+buf_set_byte(b, 396806, 0)+buf_set_u64(b, 396807, 5281982728019009349)+buf_set_u64(b, 396815, 7142773086940123987)+buf_set_u64(b, 396823, 7811904092962057313)+buf_set_u64(b, 396831, 32778032530202724);
/// Initializes build/run/test command string pool in arena buffer b.
fn init_brt_pool(b:int)->int=brt_a(b)+brt_b(b);
/// Executes gs build directly without shell and returns MCP tool text.
effect(openat,read,write,close,proc,exit_group) fn run_build_direct(b:int,av:int,alen:int)->int=let zf=buf_set_byte(b, 10752, 0) in let fv=(zf!=999999999&&av>=0&&buf_byte(b,av)==123)?find_key(b,av,alen,371,4):(0-1) in let fok=fv>=0?ext_jstr(b,fv,10752,256):0 in (fok==0||is_valid_qfile(b,10752)==0)?send_tool_text(b,396772,34,1):let z0=buf_set_u64(b, 10272, b+396660)+buf_set_u64(b, 10280, b+396689)+buf_set_u64(b, 10288, b+10752)+buf_set_u64(b, 10296, b+396703)+buf_set_u64(b, 10304, b+396731)+buf_set_u64(b, 10312, b+396744)+buf_set_u64(b, 10320, b+396750)+buf_set_u64(b, 10328, b+396770)+buf_set_u64(b, 10336, b+396760)+buf_set_u64(b, 10344, b+396770)+buf_set_u64(b, 10352, 0) in let rc=z0!=999999999?run_exec_argv(b,396660):(0-1) in send_tool_text(b,180224,ls(b,53),rc!=0?1:0);
/// Executes gs run directly without shell and returns MCP tool text.
effect(openat,read,write,close,proc,exit_group) fn run_run_direct(b:int)->int=file_size_rel(b,396703)<0?send_tool_text(b,396807,31,1):let z0=buf_set_u64(b, 10272, b+396703)+buf_set_u64(b, 10280, 0) in let rc=z0!=999999999?run_exec_argv(b,396703):(0-1) in send_tool_text(b,180224,ls(b,53),rc!=0?1:0);
/// Executes gs test directly without shell and returns MCP tool text.
effect(openat,read,write,close,proc,exit_group) fn run_test_direct(b:int)->int=let z0=buf_set_u64(b, 10272, b+396420)+buf_set_u64(b, 10280, b+396464)+buf_set_u64(b, 10288, 0) in let rc=z0!=999999999?run_exec_argv(b,396420):(0-1) in send_tool_text(b,180224,ls(b,53),rc!=0?1:0);

/// Initializes pool bytes at b+396848 (35 B): "sym_commit | commit | --base | base | NONE".
fn smc_a(b:int)->int=buf_set_u64(b, 396848, 7885080995189062003)+buf_set_u64(b, 396856, 7596848471613666409)+buf_set_u64(b, 396864, 7310293694445060212)+buf_set_u64(b, 396872, 5714505412907196928)+buf_set_byte(b, 396880, 78)+buf_set_byte(b, 396881, 69)+buf_set_byte(b, 396882, 0);
/// Checks availability of symstore commit binary for direct execution.
effect(openat,read,write,close,proc,exit_group) fn smc_exec(b:int)->int=file_size_rel(b,395588)<0?send_tool_text(b,395711,61,1):let z0=buf_set_u64(b, 10272, b+395588)+buf_set_u64(b, 10280, b+396859)+buf_set_u64(b, 10288, b+11264)+buf_set_u64(b, 10296, b+11008)+buf_set_u64(b, 10304, b+10752)+buf_set_u64(b, 10312, b+396866)+buf_set_u64(b, 10320, b+397000)+buf_set_u64(b, 10328, 0) in let rc=z0!=999999999?run_exec_argv(b,395588):(0-1) in send_tool_text(b,180224,ls(b,53),rc!=0?1:0);
/// Executes symstore commit directly without shell and returns MCP text.
effect(openat,read,write,close,proc,exit_group) fn run_sym_commit(b:int,av:int,alen:int)->int=(av<0||buf_byte(b,av)!=123)?send_error(b,1,180,6,215,14):let sv=find_key(b,av,alen,376,6) in let sok=sv>=0?ext_jstr(b,sv,11008,128):0 in (sok==0||is_valid_sym(b,11008)==0)?send_error(b,1,180,6,248,19):let fv=find_key(b,av,alen,371,4) in let fok=fv>=0?ext_jstr(b,fv,10752,256):0 in (fok==0||is_valid_store_path(b,10752)==0)?send_error(b,1,180,6,230,17):let c0=copy_str(b,11264,395628,128)+copy_str(b,397000,396878,128) in let tv=c0!=999999999?find_key(b,av,alen,395638,5):(0-1) in let tok=tv>=0?ext_jstr(b,tv,11264,128):1 in (tok==0||is_valid_store_path(b,11264)==0)?send_error(b,1,180,6,230,17):let bv=find_key(b,av,alen,396873,4) in let bok=bv>=0?ext_jstr(b,bv,397000,128):1 in bok==0?send_error(b,1,180,6,215,14):smc_exec(b);

/// Initializes pool bytes at b+397136 (39 B): "gsd_status | gsd_sock | .gs-cache/gsd.sock".
fn gsd_p1(b:int)->int=buf_set_u64(b, 397136, 8386112020011053927)+buf_set_byte(b, 397144, 117)+buf_set_byte(b, 397145, 115)+buf_set_byte(b, 397146, 0)+buf_set_u64(b, 397147, 7738151126064984935)+buf_set_byte(b, 397155, 0)+buf_set_u64(b, 397156, 7521962881231054638)+buf_set_u64(b, 397164, 8030813569499475813)+buf_set_byte(b, 397172, 99)+buf_set_byte(b, 397173, 107)+buf_set_byte(b, 397174, 0);
/// Initializes pool bytes at b+397175 (108 B): "{\"transport\":\"gsd_sock\",\"sock\":\" | \",\"active\":true,\"fa...".
fn gsd_p2(b:int)->int=buf_set_u64(b, 397175, 8102941519380750971)+buf_set_u64(b, 397183, 8315652870044414575)+buf_set_u64(b, 397191, 3180222361692757860)+buf_set_u64(b, 397199, 2466321590563861282)+buf_set_byte(b, 397207, 0)+buf_set_u64(b, 397208, 8532478939210329122)+buf_set_u64(b, 397216, 3199092244753293925)+buf_set_u64(b, 397224, 7161113100310111778)+buf_set_u64(b, 397232, 7310021023967617643)+buf_set_byte(b, 397240, 99)+buf_set_byte(b, 397241, 116)+buf_set_byte(b, 397242, 34)+buf_set_byte(b, 397243, 125)+buf_set_byte(b, 397244, 0)+buf_set_u64(b, 397245, 8532478939210329122)+buf_set_u64(b, 397253, 7310305785735160421)+buf_set_u64(b, 397261, 7017290382143005228)+buf_set_u64(b, 397269, 8244230691045403491)+buf_set_byte(b, 397277, 101)+buf_set_byte(b, 397278, 99)+buf_set_byte(b, 397279, 116)+buf_set_byte(b, 397280, 34)+buf_set_byte(b, 397281, 125)+buf_set_byte(b, 397282, 0);
/// Initializes gsd daemon socket/status string pool in arena buffer b.
fn init_gsd_pool(b:int)->int=gsd_p1(b)+gsd_p2(b);
/// Resolves gsd Unix socket path from args or default location.
fn gsd_resolve_sock(b:int,av:int,alen:int)->int=let c0=copy_str(b,397320,397156,128) in let sv=(c0!=999999999&&av>=0&&buf_byte(b,av)==123)?find_key(b,av,alen,397147,8):(0-1) in let sok=sv>=0?ext_jstr(b,sv,397320,128):1 in (sok==0||is_valid_store_path(b,397320)==0)?0:1;
/// Probes whether gsd daemon socket is reachable and active.
effect(openat, read, close, proc) fn gsd_dispatch_state(b:int,av:int,alen:int)->int=gsd_resolve_sock(b,av,alen)==0?(0-1):(file_size_rel(b,397320)>=0?1:0);
/// 64-bit integer mixing hash used for gsd authentication tags.
fn gmsw16_gsd_mix64(x:int)->int=let a=(x^((x>>30)&17179869183)) in let b1=a*2654435761 in let c=(b1^((b1>>27)&137438953471)) in let d=c*2246822519 in (d^((d>>31)&8589934591));
/// Computes challenge-response auth tag from key, challenge, and value.
fn gsd_auth_tag(key:int,chal:int,val:int)->int=gmsw16_gsd_mix64(gmsw16_gsd_mix64(key^chal)^(val+9973));
/// Initializes pool bytes at b+403080 (22 B): "/var/lib/gsd/auth.key".
fn gsd_wr_key_path(b:int)->int=let a=buf_set_byte(b, 403080, 47)+buf_set_byte(b, 403081, 118)+buf_set_byte(b, 403082, 97)+buf_set_byte(b, 403083, 114) in let b1=buf_set_byte(b, 403084, 47)+buf_set_byte(b, 403085, 108)+buf_set_byte(b, 403086, 105)+buf_set_byte(b, 403087, 98) in let c=buf_set_byte(b, 403088, 47)+buf_set_byte(b, 403089, 103)+buf_set_byte(b, 403090, 115)+buf_set_byte(b, 403091, 100) in let d=buf_set_byte(b, 403092, 47)+buf_set_byte(b, 403093, 97)+buf_set_byte(b, 403094, 117)+buf_set_byte(b, 403095, 116) in let e=buf_set_byte(b, 403096, 104)+buf_set_byte(b, 403097, 46)+buf_set_byte(b, 403098, 107)+buf_set_byte(b, 403099, 101) in let f=buf_set_byte(b, 403100, 121)+buf_set_byte(b, 403101, 0) in (a+b1+c+d+e+f)&0;
/// Initializes pool bytes at b+397320 (18 B): "/run/gsd/gsd.sock".
fn gsd_wr_prod_sock(b:int)->int=let a=buf_set_byte(b, 397320, 47)+buf_set_byte(b, 397321, 114)+buf_set_byte(b, 397322, 117)+buf_set_byte(b, 397323, 110) in let b1=buf_set_byte(b, 397324, 47)+buf_set_byte(b, 397325, 103)+buf_set_byte(b, 397326, 115)+buf_set_byte(b, 397327, 100) in let c=buf_set_byte(b, 397328, 47)+buf_set_byte(b, 397329, 103)+buf_set_byte(b, 397330, 115)+buf_set_byte(b, 397331, 100) in let d=buf_set_byte(b, 397332, 46)+buf_set_byte(b, 397333, 115)+buf_set_byte(b, 397334, 111)+buf_set_byte(b, 397335, 99) in let e=buf_set_byte(b, 397336, 107)+buf_set_byte(b, 397337, 0) in 17+((a+b1+c+d+e)&0);
/// Resolves gsd status Unix socket path from args or default.
fn gsd_resolve_status_sock(b:int,av:int,alen:int)->int=let sv=(av>=0&&buf_byte(b,av)==123)?find_key(b,av,alen,397147,8):(0-1) in sv>=0?(let sok=ext_jstr(b,sv,397320,128) in (sok==0||is_valid_store_path(b,397320)==0)?0:1):(let _w=gsd_wr_prod_sock(b) in 1+(_w&0));
/// Iterate step reading 32-byte gsd health response frame.
effect(read) fn gsd_rx32_step(b:int,i:int)->int=let done=buf_byte(b,403160) in let got=buf_byte(b,403161) in (done==1||got>=32)?b:(let fd=buf_byte(b,403168)|(buf_byte(b,403169)<<8)|(buf_byte(b,403170)<<16)|(buf_byte(b,403171)<<24)|(buf_byte(b,403172)<<32)|(buf_byte(b,403173)<<40)|(buf_byte(b,403174)<<48)|(buf_byte(b,403175)<<56) in let n=sys_read(fd,b+403032+got,32-got) in n<=0?(let u=buf_set_byte(b, 403160, 1) in u!=999999999?b:b):(let u=st8(b,403161,got+n) in u!=999999999?b:b));
/// Performs GHB3 health probe over Unix/TCP socket to gsd daemon.
effect(openat, net_tcp, read, write, close, proc) fn gsd_probe_ghb3(b:int)->int=let slen=slen(b,397320,128) in let sret=gsd1_build_sun(b,slen) in sret<0?0:(let _kp=gsd_wr_key_path(b) in let kfd=sys_openat(0-100,b+403080+(_kp&0),655360,0) in kfd<0?0:(let kn=sys_read(kfd,b+403064,8) in let _kc=sys_close(kfd) in kn!=8?(0+(_kc&0)):(let key=buf_byte(b,403064)|(buf_byte(b,403065)<<8)|(buf_byte(b,403066)<<16)|(buf_byte(b,403067)<<24)|(buf_byte(b,403068)<<32)|(buf_byte(b,403069)<<40)|(buf_byte(b,403070)<<48)|(buf_byte(b,403071)<<56) in let fd=sys_socket(1,1,0) in fd<0?0:(let cr=sys_connect(fd,b+397736,2+slen+1) in cr!=0?(let _cl=sys_close(fd) in 0+(_cl&0)):(let term=1 in let kep=1 in let meta=1|(kep<<16) in let tag=gsd_auth_tag(key,term^kep,meta) in let w0=buf_set_u64(b, 403000, 1212697417)+buf_set_u64(b, 403008, meta)+buf_set_u64(b, 403016, term)+buf_set_u64(b, 403024, tag) in let wn=sys_write(fd,b+403000+(w0&0),32) in wn!=32?(let _cl=sys_close(fd) in 0+(_cl&0)):(let r0=buf_set_byte(b, 403160, 0)+buf_set_byte(b, 403161, 0)+buf_set_u64(b, 403168, fd) in let _ri=r0!=999999999?iterate(gsd_rx32_step,32,b):b in let got=buf_byte(b,403161) in let _cl=sys_close(fd) in got!=32?(0+(_cl&0)):(let amagic=buf_byte(b,403032)|(buf_byte(b,403033)<<8)|(buf_byte(b,403034)<<16)|(buf_byte(b,403035)<<24)|(buf_byte(b,403036)<<32)|(buf_byte(b,403037)<<40)|(buf_byte(b,403038)<<48)|(buf_byte(b,403039)<<56) in let aseq=buf_byte(b,403040)|(buf_byte(b,403041)<<8)|(buf_byte(b,403042)<<16)|(buf_byte(b,403043)<<24)|(buf_byte(b,403044)<<32)|(buf_byte(b,403045)<<40)|(buf_byte(b,403046)<<48)|(buf_byte(b,403047)<<56) in let ath=buf_byte(b,403048)|(buf_byte(b,403049)<<8)|(buf_byte(b,403050)<<16)|(buf_byte(b,403051)<<24)|(buf_byte(b,403052)<<32)|(buf_byte(b,403053)<<40)|(buf_byte(b,403054)<<48)|(buf_byte(b,403055)<<56) in let atag=buf_byte(b,403056)|(buf_byte(b,403057)<<8)|(buf_byte(b,403058)<<16)|(buf_byte(b,403059)<<24)|(buf_byte(b,403060)<<32)|(buf_byte(b,403061)<<40)|(buf_byte(b,403062)<<48)|(buf_byte(b,403063)<<56) in let exp=gsd_auth_tag(key,term^kep,aseq^ath) in (amagic==1212697417&&atag==exp)?(1+(_cl&0)):(0+(_cl&0)))))))));
/// Executes gsd_status MCP tool returning socket/direct health state.
effect(openat, net_tcp, read, write, close, proc) fn run_gsd_status(b:int,av:int,alen:int)->int=gsd_resolve_status_sock(b,av,alen)==0?send_error(b,1,180,6,230,17):let act=gsd_probe_ghb3(b) in let n0=32 in let n1=slen(b,397320,128) in let n2=act==1?36:37 in let c0=copy_str(b,12032,397175,64)+copy_str(b,12032+n0,397320,128)+copy_str(b,12032+n0+n1,act==1?397208:397245,64) in c0!=999999999?send_tool_text(b,12032,n0+n1+n2,0):send_error(b,1,180,6,215,14);

/// Initializes pool bytes at b+402000 (54 B): "context | ?hole | eval | payload | frame | Malformed GSD1 frame".
fn gsd1_p1(b:int)->int=buf_set_u64(b, 402000, 32783474438860643)+buf_set_byte(b, 402008, 63)+buf_set_byte(b, 402009, 104)+buf_set_byte(b, 402010, 111)+buf_set_byte(b, 402011, 108)+buf_set_byte(b, 402012, 101)+buf_set_byte(b, 402013, 0)+buf_set_byte(b, 402014, 101)+buf_set_byte(b, 402015, 118)+buf_set_byte(b, 402016, 97)+buf_set_byte(b, 402017, 108)+buf_set_byte(b, 402018, 0)+buf_set_u64(b, 402019, 28254628860223856)+buf_set_byte(b, 402027, 102)+buf_set_byte(b, 402028, 114)+buf_set_byte(b, 402029, 97)+buf_set_byte(b, 402030, 109)+buf_set_byte(b, 402031, 101)+buf_set_byte(b, 402032, 0)+buf_set_u64(b, 402033, 7308623593077498189)+buf_set_u64(b, 402041, 7358935960648097892)+buf_set_byte(b, 402049, 114)+buf_set_byte(b, 402050, 97)+buf_set_byte(b, 402051, 109)+buf_set_byte(b, 402052, 101)+buf_set_byte(b, 402053, 0);
/// Initializes pool bytes at b+402054 (128 B): "{\"transport\":\"gsd_sock\",\"proto\":\"GSD1\",\"op\": | ,\"bytes...".
fn gsd1_p2(b:int)->int=buf_set_u64(b, 402054, 8102941519380750971)+buf_set_u64(b, 402062, 8315652870044414575)+buf_set_u64(b, 402070, 3180222361692757860)+buf_set_u64(b, 402078, 4189033149284642850)+buf_set_u64(b, 402086, 2462380691259868962)+buf_set_byte(b, 402094, 111)+buf_set_byte(b, 402095, 112)+buf_set_byte(b, 402096, 34)+buf_set_byte(b, 402097, 58)+buf_set_byte(b, 402098, 0)+buf_set_u64(b, 402099, 2482439370538361388)+buf_set_byte(b, 402107, 58)+buf_set_byte(b, 402108, 0)+buf_set_u64(b, 402109, 7311146993687011884)+buf_set_u64(b, 402117, 3199090019644357154)+buf_set_u64(b, 402125, 7161113100310111778)+buf_set_u64(b, 402133, 7310021023967617643)+buf_set_byte(b, 402141, 99)+buf_set_byte(b, 402142, 116)+buf_set_byte(b, 402143, 34)+buf_set_byte(b, 402144, 125)+buf_set_byte(b, 402145, 0)+buf_set_u64(b, 402146, 7311146993687011884)+buf_set_u64(b, 402154, 2462454651370617378)+buf_set_u64(b, 402162, 7738135660106375526)+buf_set_u64(b, 402170, 7162256579379739170)+buf_set_byte(b, 402178, 116)+buf_set_byte(b, 402179, 34)+buf_set_byte(b, 402180, 125)+buf_set_byte(b, 402181, 0);
/// Initializes GSD1 framed RPC string pool in arena buffer b.
fn init_gsd1_pool(b:int)->int=gsd1_p1(b)+gsd1_p2(b);
/// Iterate step zeroing a byte range inside GSD1 scratch struct.
fn gsd1_zero_s(b:int,i:int)->int=let r=buf_set_byte(b, 397736+i, 0) in r>=0?b:b;
/// Iterate step copying Unix socket path into sockaddr_un.sun_path.
fn gsd1_cp_sun(b:int,i:int)->int=let r=st8(b,397738+i,buf_byte(b,397320+i)) in r>=0?b:b;
/// Builds sockaddr_un structure for validated Unix socket path length.
fn gsd1_build_sun(b:int,plen:int)->int=(plen<1||plen>107)?(0-1):let z=iterate(gsd1_zero_s,110,b) in let h=buf_set_byte(b, 397736, 1)+buf_set_byte(b, 397737, 0) in let c=(z!=999999999&&h!=999999999)?iterate(gsd1_cp_sun,plen,b):0 in let n=c!=999999999?buf_set_byte(b, 397738+plen, 0):0 in n!=999999999?110:(0-1);
/// Iterate step copying GSD1 payload bytes into frame buffer.
fn gsd1_cp_pay(b:int,i:int)->int=let r=st8(b,397872+i,buf_byte(b,397448+i)) in r>=0?b:b;
/// Encodes GSD1 binary RPC request frame header and payload.
fn gsd1_encode_frame(b:int,op:int,plen:int)->int=(op<1||op>4)?(0-1):(plen<0||plen>4088)?(0-2):let h=buf_set_byte(b, 397864, 71)+buf_set_byte(b, 397865, 83)+buf_set_byte(b, 397866, 68)+buf_set_byte(b, 397867, 49)+st8(b,397868,op)+buf_set_byte(b, 397869, 0)+st8(b,397870,(plen>>8)&255)+st8(b,397871,plen&255) in let c=(h!=999999999&&plen>0)?iterate(gsd1_cp_pay,plen,b):0 in c!=999999999?(8+plen):(0-3);
/// Validates GSD1 binary RPC request frame magic and length bounds.
fn gsd1_validate_frame(b:int,foff:int,tlen:int)->int=tlen<8?(0-1):(buf_byte(b,foff)!=71||buf_byte(b,foff+1)!=83||buf_byte(b,foff+2)!=68||buf_byte(b,foff+3)!=49)?(0-2):let op=buf_byte(b,foff+4) in let rsv=buf_byte(b,foff+5) in let plen=(buf_byte(b,foff+6)<<8)|buf_byte(b,foff+7) in (op<1||op>4)?(0-3):rsv!=0?(0-4):plen>4088?(0-5):tlen!=(8+plen)?(0-6):op;
/// Formats 1..3 digit unsigned integer into buffer b at dst.
fn gsd1_fmt_u(b:int,dst:int,v:int)->int=v>=100?st8(b,dst,48+(v/100)%10)+st8(b,dst+1,48+(v/10)%10)+st8(b,dst+2,48+v%10):v>=10?st8(b,dst,48+(v/10)%10)+st8(b,dst+1,48+v%10):st8(b,dst,48+v%10);
/// Returns decimal digit count (1..3) for small unsigned integer v.
fn gsd1_u_len(v:int)->int=v>=100?3:v>=10?2:1;

/// Initializes pool bytes at b+402320 (43 B): "gsd_port | ,\"active\":true,\"fallback\":\"none\"}".
fn gsd1_tcp_pool(b:int)->int=buf_set_u64(b, 402320, 8390891584172094311)+buf_set_byte(b, 402328, 0)+buf_set_u64(b, 402329, 7311146993687011884)+buf_set_u64(b, 402337, 2462454651370617378)+buf_set_u64(b, 402345, 7738135660106375526)+buf_set_u64(b, 402353, 2478508594805488162)+buf_set_byte(b, 402361, 125)+buf_set_byte(b, 402362, 0);
/// Iterate step parsing ASCII decimal digits for GSD1 TCP port.
fn gsd1_pstep(b:int,i:int)->int=ls(b,98)!=0?b:let ch=buf_byte(b,ls(b,97)) in (ch>=48&&ch<=57)?(let z=ss(b,96,ls(b,96)*10+(ch-48))+ss(b,97,ls(b,97)+1) in z!=999999999?b:b):(let z=ss(b,98,1) in z!=999999999?b:b);
/// Parses validated TCP port integer from string at voff.
fn gsd1_parse_port(b:int,voff:int)->int=let ch0=buf_byte(b,voff) in (ch0<48||ch0>57)?(0-1):let z0=ss(b,96,0)+ss(b,97,voff)+ss(b,98,0) in let z1=z0!=999999999?iterate(gsd1_pstep,6,b):0 in z1!=999999999?ls(b,96):(0-1);
/// Builds IPv4 loopback sockaddr_in structure for given TCP port.
fn gsd1_build_sin_lo(b:int,port:int)->int=let z=iterate(gsd1_zero_s,16,b) in let s=buf_set_byte(b, 397736, 2)+buf_set_byte(b, 397737, 0)+st8(b,397738,(port>>8)&255)+st8(b,397739,port&255)+buf_set_byte(b, 397740, 127)+buf_set_byte(b, 397741, 0)+buf_set_byte(b, 397742, 0)+buf_set_byte(b, 397743, 1) in (z!=999999999&&s!=999999999)?16:(0-1);
/// Validates received GSD1 binary RPC response frame magic and length.
fn gsd1_validate_rx(b:int,foff:int,tlen:int)->int=tlen<8?(0-1):(buf_byte(b,foff)!=71||buf_byte(b,foff+1)!=83||buf_byte(b,foff+2)!=68||buf_byte(b,foff+3)!=49)?(0-2):let op=buf_byte(b,foff+4)&127 in let rsv=buf_byte(b,foff+5) in let plen=(buf_byte(b,foff+6)<<8)|buf_byte(b,foff+7) in (op<1||op>4)?(0-3):rsv!=0?(0-4):plen>4088?(0-5):tlen!=(8+plen)?(0-6):op;
/// Closes cached GSD1 socket fd if currently open.
effect(net_tcp,close) fn gsd1_close_cached(b:int)->int=let fd=ls(b,99) in let _=fd>=0?sys_close(fd):0 in ss(b,99,0-1)+ss(b,100,0);
/// Connects TCP loopback socket to gsd port and caches fd.
effect(net_tcp, close, fs_rw, proc) fn gsd1_dial_and_cache(b:int,port:int)->int=let _=gsd1_close_cached(b) in let _=gsd1_build_sin_lo(b,port) in let fd=sys_socket(2,1,0) in fd<0?(0-1):let rc=sys_connect(fd,b+397736,16) in rc!=0?(let _=sys_close(fd) in (0-1)):let _=ss(b,99,fd)+ss(b,100,port) in fd;
/// Writes encoded GSD1 request frame and reads response on fd.
effect(net_tcp, read, write, close, proc) fn gsd1_try_io(b:int,fd:int,flen:int)->int=let wn=sys_write(fd,b+397864,flen) in wn!=flen?(0-3):let rn=sys_read(fd,b+397864,4096) in rn<=0?(0-3):rn<8?(0-2):gsd1_validate_rx(b,397864,rn)<0?(0-2):rn;
/// Exchanges GSD1 RPC frame over cached loopback TCP connection.
effect(net_tcp, read, write, close, proc) fn gsd1_tcp_exchange(b:int,port:int,flen:int)->int=let reused=(ls(b,99)>=0&&ls(b,100)==port)?1:0 in let fd=reused==1?ls(b,99):gsd1_dial_and_cache(b,port) in fd<0?(0-1):let r1=gsd1_try_io(b,fd,flen) in r1>=8?r1:r1==(0-2)?(let _=gsd1_close_cached(b) in (0-2)):reused==0?(let _=gsd1_close_cached(b) in (0-1)):let fd2=gsd1_dial_and_cache(b,port) in fd2<0?(0-1):let r2=gsd1_try_io(b,fd2,flen) in r2>=8?r2:r2==(0-2)?(let _=gsd1_close_cached(b) in (0-2)):(let _=gsd1_close_cached(b) in (0-1));
/// Formats GSD1 RPC response frame as JSON-RPC tool text output.
effect(openat, net_tcp, read, write, close, proc) fn gsd1_emit_resp(b:int,op:int,flen:int,act:int,live:int)->int=let n0=44 in let n_op=gsd1_u_len(op) in let n_mid=9 in let n_fl=gsd1_u_len(flen) in let suf_off=live==1?402329:(act==1?402146:402109) in let n_suf=live==1?33:(act==1?35:36) in let o1=n0+n_op in let o2=o1+n_mid in let o3=o2+n_fl in let w=copy_str(b,12032,402054,64)+gsd1_fmt_u(b,12032+n0,op)+copy_str(b,12032+o1,402099,32)+gsd1_fmt_u(b,12032+o2,flen)+copy_str(b,12032+o3,suf_off,64) in w!=999999999?send_tool_text(b,12032,o3+n_suf,0):send_error(b,1,180,6,215,14);
/// Dispatches a GSD1 RPC operation and writes JSON-RPC response.
effect(openat, net_tcp, read, write, close, proc) fn run_gsd_rpc(b:int,op:int,av:int,alen:int)->int=gsd_resolve_sock(b,av,alen)==0?send_error(b,1,180,6,230,17):let fv=(av>=0&&buf_byte(b,av)==123)?find_key(b,av,alen,402027,5):(0-1) in let fok=fv>=0?ext_jstr(b,fv,397576,128):0 in (fv>=0&&(fok==0||gsd1_validate_frame(b,397576,slen(b,397576,128))<0))?send_error(b,1,180,6,402033,20):let pv_port=(av>=0&&buf_byte(b,av)==123)?find_key(b,av,alen,402320,8):(0-1) in let port=pv_port>=0?gsd1_parse_port(b,pv_port):0 in (pv_port>=0&&(port<1||port>65535))?send_error(b,1,180,6,230,17):let z0=buf_set_byte(b, 397448, 0) in let pv=(z0!=999999999&&av>=0&&buf_byte(b,av)==123)?find_key(b,av,alen,402019,7):(0-1) in let pok=pv>=0?ext_jstr(b,pv,397448,128):1 in pok==0?send_error(b,1,180,6,402033,20):let plen=slen(b,397448,128) in let flen=gsd1_encode_frame(b,op,plen) in flen<8?send_error(b,1,180,6,402033,20):port>0?(let rx=gsd1_tcp_exchange(b,port,flen) in rx==(0-2)?send_error(b,1,180,6,402033,20):rx>=8?gsd1_emit_resp(b,op,rx,1,1):gsd1_emit_resp(b,op,flen,0,0)):(let act=file_size_rel(b,397320)>=0?1:0 in gsd1_emit_resp(b,op,flen,act,0));
/// Dispatches an incoming JSON-RPC tools/call request by tool name.
effect(openat, net_tcp, read, write, close, proc, exit_group) fn handle_tcall(b:int, lstart:int, llen:int) -> int =
  let pv = find_key(b, lstart, llen, 349, 6) in
  (pv < 0 || buf_byte(b, pv) != 123) ? send_error(b, 1, 180, 6, 215, 14) :
  let plen = llen - (pv - lstart) in
  let nv = plen != 999999999 ? find_key(b, pv, plen, 356, 4) : (0 - 1) in
  let nok = nv >= 0 ? ext_jstr(b, nv, 10608, 128) : 0 in
  nok == 0 ? send_error(b, 1, 180, 6, 215, 14) :
  let av = nok != 999999999 ? find_key(b, pv, plen, 361, 9) : (0 - 1) in
  (av >= 0 && buf_byte(b, av) != 123) ? send_error(b, 1, 180, 6, 215, 14) :
  let alen = av >= 0 ? (llen - (av - lstart)) : 0 in
  gmsw16_s_eq(b, 10608, 2417) == 1 ? (
    read_file_rel(b, 2563, 2590) == 0 ? send_tool_text(b, 229376, ls(b, 54), 0) :
    send_tool_text(b, 2623, 36, 1)
  ) :
  gmsw16_s_eq(b, 10608, 2430) == 1 ? (
    read_file_rel(b, 2660, 2690) == 0 ? send_tool_text(b, 229376, ls(b, 54), 0) :
    send_tool_text(b, 2726, 39, 1)
  ) :
  gmsw16_s_eq(b, 10608, 2445) == 1 ? (
    read_file_rel(b, 2766, 2799) == 0 ? (
      let sl = build_dedup_summary(b, ls(b, 54)) in
      send_tool_text(b, 12032, sl, 0)
    ) : send_tool_text(b, 2838, 42, 1)
  ) :
  gmsw16_s_eq(b, 10608, 2464) == 1 ? (
    let sl = build_znode_summary(b) in
    send_tool_text(b, 12032, sl, 0)
  ) :
  gmsw16_s_eq(b, 10608, 2484) == 1 ? run_doctor_direct(b) :
  gmsw16_s_eq(b, 10608, 2494) == 1 ? run_verify_direct(b) :
  gmsw16_s_eq(b, 10608, 2504) == 1 ? (
    run_impact_query(b, av, alen)
  ) :
  gmsw16_s_eq(b, 10608, 2520) == 1 ? (
    (av < 0 || buf_byte(b, av) != 123) ? send_error(b, 1, 180, 6, 215, 14) :
    let fv = find_key(b, av, alen, 371, 4) in
    let fok = fv >= 0 ? ext_jstr(b, fv, 10752, 256) : 0 in
    fok == 0 ? send_error(b, 1, 180, 6, 215, 14) :
    is_valid_qfile(b, 10752) == 0 ? send_error(b, 1, 180, 6, 230, 17) :
    send_tool_text(b, 395773, 62, 1)
  ) :
  gmsw16_s_eq(b, 10608, 2543) == 1 ? (
    let c0 = copy_str(b, 11136, 3085, 256) in
    let mv = (av >= 0 && c0 != 999999999) ? find_key(b, av, alen, 383, 8) : (0 - 1) in
    let mok = mv >= 0 ? ext_jstr(b, mv, 11136, 256) : 1 in
    mok == 0 ? send_error(b, 1, 180, 6, 215, 14) :
    is_valid_qfile(b, 11136) == 0 ? send_error(b, 1, 180, 6, 268, 21) :
    read_file_rel(b, 11136, 0) != 0 ? send_error(b, 1, 180, 6, 290, 18) :
    send_tool_text(b, 229376, ls(b, 54), 0)
  ) :
  gmsw16_s_eq(b, 10608, 394235) == 1 ? run_verify_direct(b) :
  gmsw16_s_eq(b, 10608, 394252) == 1 ? run_doctor_direct(b) :
  gmsw16_s_eq(b, 10608, 394246) == 1 ? (
    gsd_dispatch_state(b, av, alen) < 0 ? send_error(b, 1, 180, 6, 230, 17) : run_impact_query(b, av, alen)
  ) :
  gmsw16_s_eq(b, 10608, 395644) == 1 ? (
    gsd_dispatch_state(b, av, alen) < 0 ? send_error(b, 1, 180, 6, 230, 17) : run_sym_query(b, av, alen)
  ) :
  gmsw16_s_eq(b, 10608, 396163) == 1 ? (
    run_spec_direct(b, av, alen)
  ) :
  gmsw16_s_eq(b, 10608, 394241) == 1 ? (
    gsd_dispatch_state(b, av, alen) < 0 ? send_error(b, 1, 180, 6, 230, 17) : run_land_direct(b, av, alen)
  ) :
  gmsw16_s_eq(b, 10608, 394220) == 1 ? run_build_direct(b, av, alen) :
  gmsw16_s_eq(b, 10608, 394226) == 1 ? run_run_direct(b) :
  gmsw16_s_eq(b, 10608, 394230) == 1 ? run_test_direct(b) :
  gmsw16_s_eq(b, 10608, 396848) == 1 ? (gsd_dispatch_state(b, av, alen) < 0 ? send_error(b, 1, 180, 6, 230, 17) : run_sym_commit(b, av, alen)) :
  gmsw16_s_eq(b, 10608, 397136) == 1 ? run_gsd_status(b, av, alen) :
  gmsw16_s_eq(b, 10608, 402000) == 1 ? run_gsd_rpc(b, 1, av, alen) :
  gmsw16_s_eq(b, 10608, 402008) == 1 ? run_gsd_rpc(b, 2, av, alen) :
  gmsw16_s_eq(b, 10608, 402014) == 1 ? run_gsd_rpc(b, 3, av, alen) :
  send_error(b, 1, 180, 6, 309, 12);

/// Parses and routes one JSON-RPC 2.0 request line over stdio.
effect(openat, net_tcp, read, write, close, proc, exit_group) fn handle_line(b:int, raw_len:int) -> int =
  let z0 = ss(b, 90, 114688) + ss(b, 91, raw_len) in
  let z1 = z0 != 999999999 ? iterate(step_trim_l, 256, b) : 0 in
  let z2 = z1 != 999999999 ? iterate(step_trim_r, 256, b) : 0 in
  let lstart = ls(b, 90), llen = ls(b, 91) in
  (z2 == 999999999 || llen == 0) ? 0 :
  (buf_byte(b, lstart) != 123 || buf_byte(b, lstart + llen - 1) != 125) ? send_error(b, 0, 159, 6, 187, 11) :
  let iv = find_key(b, lstart, llen, 339, 2) in
  let has_id = iv >= 0 ? (ext_raw_id(b, iv) == 1 ? 1 : (0 - 1)) : 0 in
  has_id < 0 ? send_error(b, 0, 166, 6, 199, 15) :
  let mv = has_id != 999999999 ? find_key(b, lstart, llen, 342, 6) : (0 - 1) in
  let mok = mv >= 0 ? ext_jstr(b, mv, 10480, 128) : 0 in
  mok == 0 ? send_error(b, has_id, 166, 6, 199, 15) :
  gmsw16_s_eq(b, 10480, 392) == 1 ? 0 :
  has_id == 0 ? 0 :
  gmsw16_s_eq(b, 10480, 418) == 1 ? (
    let w0 = w27_mcps_fx_write(1, b + 0, 22) in
    let w1 = w0 != 999999999 ? write_z(b, 10352, 128) : 0 in
    let w2 = w1 != 999999999 ? w27_mcps_fx_write(1, b + 456, 136) : 0 in
    w2 != 999999999 ? 1 : 0
  ) :
  gmsw16_s_eq(b, 10480, 429) == 1 ? (
    let w0 = w27_mcps_fx_write(1, b + 0, 22) in
    let w1 = w0 != 999999999 ? write_z(b, 10352, 128) : 0 in
    let w2 = w1 != 999999999 ? w27_mcps_fx_write(1, b + 593, 14) : 0 in
    w2 != 999999999 ? 1 : 0
  ) :
  gmsw16_s_eq(b, 10480, 434) == 1 ? write_tools_list(b) :
  gmsw16_s_eq(b, 10480, 445) == 1 ? handle_tcall(b, lstart, llen) :
  send_error(b, 1, 173, 6, 322, 16);

// Main loop: slot 95 = eof
/// Iterate step reading and dispatching one MCP stdio request line.
effect(openat, net_tcp, read, write, close, proc, exit_group) fn step_main_loop(b:int, i:int) -> int =
  let z = ls(b, 95) != 0 ? 0 : (
    let n = w27_mcps_read_line(b) in
    n < 0 ? ss(b, 95, 1) : handle_line(b, n)
  ) in b;

/// Runs the main MCP stdio JSON-RPC request loop until EOF.
effect(openat, net_tcp, read, write, close, proc, exit_group) fn do_main(b:int) -> int =
  let z0 = w23_gs_mcp_stdio_9e7764_init_pool(b) + init_canon_pool(b) + init_impact_pool(b) + init_nosh_pool(b) + init_spec_pool(b) + init_land_pool(b) + init_brt_pool(b) + smc_a(b) + init_gsd_pool(b) + init_gsd1_pool(b) + gsd1_tcp_pool(b) + ss(b, 20, 0) + ss(b, 21, 0) + ss(b, 95, 0) + ss(b, 99, 0 - 1) + ss(b, 100, 0) in
  let z1 = z0 != 999999999 ? iterate(step_main_loop, 4096, b) : 0 in
  let z2 = gsd1_close_cached(b) in
  (z1 != 999999999 && z2 != 999999999) ? 0 : 1;

effect(mmap, openat, net_tcp, read, write, close, proc, time, nanosleep, exit_group)
/// Program entrypoint initializing arena pools and launching do_main.
fn main() -> int =
  let b = sys_mmap_rw(524288) in
  b <= 0 ? w27_mcps_fx_exit(127) : w27_mcps_fx_exit(do_main(b));
