// Pure-GS zero-libc gs_mcp_stdio.gs (replaces gs_mcp_stdio.c)
// Zero recursion, zero DCE, DET=true, INTERP=0 DYN_SEC=0 NEEDED=0.
// pool_bytes=3643 chunks=152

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
fn ls(b:int, slot:int) -> int = bslice_get_u64_le(b, 8192 + slot * 8);
/// Stores 64-bit value v into state slot idx of arena buffer b.
fn ss(b:int, slot:int, v:int) -> int = bslice_put_u64_le_ret(b, 8192 + slot * 8, v);

/// Initializes pool bytes at b+0 (24 B): "{\"jsonrpc\":\"2.0\",\"id\": | n".
fn ip_0(b:int) -> int = st8(b, 0, 123) + st8(b, 1, 34) + st8(b, 2, 106) + st8(b, 3, 115) + st8(b, 4, 111) + st8(b, 5, 110) + st8(b, 6, 114) + st8(b, 7, 112) + st8(b, 8, 99) + st8(b, 9, 34) + st8(b, 10, 58) + st8(b, 11, 34) + st8(b, 12, 50) + st8(b, 13, 46) + st8(b, 14, 48) + st8(b, 15, 34) + st8(b, 16, 44) + st8(b, 17, 34) + st8(b, 18, 105) + st8(b, 19, 100) + st8(b, 20, 34) + st8(b, 21, 58) + st8(b, 23, 110);
/// Initializes pool bytes at b+24 (24 B): "ull | ,\"error\":{\"code\": | ,\"".
fn ip_1(b:int) -> int = st8(b, 24, 117) + st8(b, 25, 108) + st8(b, 26, 108) + st8(b, 28, 44) + st8(b, 29, 34) + st8(b, 30, 101) + st8(b, 31, 114) + st8(b, 32, 114) + st8(b, 33, 111) + st8(b, 34, 114) + st8(b, 35, 34) + st8(b, 36, 58) + st8(b, 37, 123) + st8(b, 38, 34) + st8(b, 39, 99) + st8(b, 40, 111) + st8(b, 41, 100) + st8(b, 42, 101) + st8(b, 43, 34) + st8(b, 44, 58) + st8(b, 46, 44) + st8(b, 47, 34);
/// Initializes pool bytes at b+48 (24 B): "message\":\" | \"}}\n | ,\"result".
fn ip_2(b:int) -> int = st8(b, 48, 109) + st8(b, 49, 101) + st8(b, 50, 115) + st8(b, 51, 115) + st8(b, 52, 97) + st8(b, 53, 103) + st8(b, 54, 101) + st8(b, 55, 34) + st8(b, 56, 58) + st8(b, 57, 34) + st8(b, 59, 34) + st8(b, 60, 125) + st8(b, 61, 125) + st8(b, 62, 10) + st8(b, 64, 44) + st8(b, 65, 34) + st8(b, 66, 114) + st8(b, 67, 101) + st8(b, 68, 115) + st8(b, 69, 117) + st8(b, 70, 108) + st8(b, 71, 116);
/// Initializes pool bytes at b+72 (24 B): "\":{\"content\":[{\"type\":\"t".
fn ip_3(b:int) -> int = st8(b, 72, 34) + st8(b, 73, 58) + st8(b, 74, 123) + st8(b, 75, 34) + st8(b, 76, 99) + st8(b, 77, 111) + st8(b, 78, 110) + st8(b, 79, 116) + st8(b, 80, 101) + st8(b, 81, 110) + st8(b, 82, 116) + st8(b, 83, 34) + st8(b, 84, 58) + st8(b, 85, 91) + st8(b, 86, 123) + st8(b, 87, 34) + st8(b, 88, 116) + st8(b, 89, 121) + st8(b, 90, 112) + st8(b, 91, 101) + st8(b, 92, 34) + st8(b, 93, 58) + st8(b, 94, 34) + st8(b, 95, 116);
/// Initializes pool bytes at b+96 (24 B): "ext\",\"text\":\" | \"}],\"isErr".
fn ip_4(b:int) -> int = st8(b, 96, 101) + st8(b, 97, 120) + st8(b, 98, 116) + st8(b, 99, 34) + st8(b, 100, 44) + st8(b, 101, 34) + st8(b, 102, 116) + st8(b, 103, 101) + st8(b, 104, 120) + st8(b, 105, 116) + st8(b, 106, 34) + st8(b, 107, 58) + st8(b, 108, 34) + st8(b, 110, 34) + st8(b, 111, 125) + st8(b, 112, 93) + st8(b, 113, 44) + st8(b, 114, 34) + st8(b, 115, 105) + st8(b, 116, 115) + st8(b, 117, 69) + st8(b, 118, 114) + st8(b, 119, 114);
/// Initializes pool bytes at b+120 (24 B): "or\": | true}}\n | false}}\n | 01".
fn ip_5(b:int) -> int = st8(b, 120, 111) + st8(b, 121, 114) + st8(b, 122, 34) + st8(b, 123, 58) + st8(b, 125, 116) + st8(b, 126, 114) + st8(b, 127, 117) + st8(b, 128, 101) + st8(b, 129, 125) + st8(b, 130, 125) + st8(b, 131, 10) + st8(b, 133, 102) + st8(b, 134, 97) + st8(b, 135, 108) + st8(b, 136, 115) + st8(b, 137, 101) + st8(b, 138, 125) + st8(b, 139, 125) + st8(b, 140, 10) + st8(b, 142, 48) + st8(b, 143, 49);
/// Initializes pool bytes at b+144 (24 B): "23456789abcdef | -32700 | -3".
fn ip_6(b:int) -> int = st8(b, 144, 50) + st8(b, 145, 51) + st8(b, 146, 52) + st8(b, 147, 53) + st8(b, 148, 54) + st8(b, 149, 55) + st8(b, 150, 56) + st8(b, 151, 57) + st8(b, 152, 97) + st8(b, 153, 98) + st8(b, 154, 99) + st8(b, 155, 100) + st8(b, 156, 101) + st8(b, 157, 102) + st8(b, 159, 45) + st8(b, 160, 51) + st8(b, 161, 50) + st8(b, 162, 55) + st8(b, 163, 48) + st8(b, 164, 48) + st8(b, 166, 45) + st8(b, 167, 51);
/// Initializes pool bytes at b+168 (24 B): "2600 | -32601 | -32602 | Parse".
fn ip_7(b:int) -> int = st8(b, 168, 50) + st8(b, 169, 54) + st8(b, 170, 48) + st8(b, 171, 48) + st8(b, 173, 45) + st8(b, 174, 51) + st8(b, 175, 50) + st8(b, 176, 54) + st8(b, 177, 48) + st8(b, 178, 49) + st8(b, 180, 45) + st8(b, 181, 51) + st8(b, 182, 50) + st8(b, 183, 54) + st8(b, 184, 48) + st8(b, 185, 50) + st8(b, 187, 80) + st8(b, 188, 97) + st8(b, 189, 114) + st8(b, 190, 115) + st8(b, 191, 101);
/// Initializes pool bytes at b+192 (24 B): " error | Invalid Request | I".
fn ip_8(b:int) -> int = st8(b, 192, 32) + st8(b, 193, 101) + st8(b, 194, 114) + st8(b, 195, 114) + st8(b, 196, 111) + st8(b, 197, 114) + st8(b, 199, 73) + st8(b, 200, 110) + st8(b, 201, 118) + st8(b, 202, 97) + st8(b, 203, 108) + st8(b, 204, 105) + st8(b, 205, 100) + st8(b, 206, 32) + st8(b, 207, 82) + st8(b, 208, 101) + st8(b, 209, 113) + st8(b, 210, 117) + st8(b, 211, 101) + st8(b, 212, 115) + st8(b, 213, 116) + st8(b, 215, 73);
/// Initializes pool bytes at b+216 (24 B): "nvalid params | Invalid fi".
fn ip_9(b:int) -> int = st8(b, 216, 110) + st8(b, 217, 118) + st8(b, 218, 97) + st8(b, 219, 108) + st8(b, 220, 105) + st8(b, 221, 100) + st8(b, 222, 32) + st8(b, 223, 112) + st8(b, 224, 97) + st8(b, 225, 114) + st8(b, 226, 97) + st8(b, 227, 109) + st8(b, 228, 115) + st8(b, 230, 73) + st8(b, 231, 110) + st8(b, 232, 118) + st8(b, 233, 97) + st8(b, 234, 108) + st8(b, 235, 105) + st8(b, 236, 100) + st8(b, 237, 32) + st8(b, 238, 102) + st8(b, 239, 105);
/// Initializes pool bytes at b+240 (24 B): "le path | Invalid symbol n".
fn ip_10(b:int) -> int = st8(b, 240, 108) + st8(b, 241, 101) + st8(b, 242, 32) + st8(b, 243, 112) + st8(b, 244, 97) + st8(b, 245, 116) + st8(b, 246, 104) + st8(b, 248, 73) + st8(b, 249, 110) + st8(b, 250, 118) + st8(b, 251, 97) + st8(b, 252, 108) + st8(b, 253, 105) + st8(b, 254, 100) + st8(b, 255, 32) + st8(b, 256, 115) + st8(b, 257, 121) + st8(b, 258, 109) + st8(b, 259, 98) + st8(b, 260, 111) + st8(b, 261, 108) + st8(b, 262, 32) + st8(b, 263, 110);
/// Initializes pool bytes at b+264 (24 B): "ame | Invalid manifest pat".
fn ip_11(b:int) -> int = st8(b, 264, 97) + st8(b, 265, 109) + st8(b, 266, 101) + st8(b, 268, 73) + st8(b, 269, 110) + st8(b, 270, 118) + st8(b, 271, 97) + st8(b, 272, 108) + st8(b, 273, 105) + st8(b, 274, 100) + st8(b, 275, 32) + st8(b, 276, 109) + st8(b, 277, 97) + st8(b, 278, 110) + st8(b, 279, 105) + st8(b, 280, 102) + st8(b, 281, 101) + st8(b, 282, 115) + st8(b, 283, 116) + st8(b, 284, 32) + st8(b, 285, 112) + st8(b, 286, 97) + st8(b, 287, 116);
/// Initializes pool bytes at b+288 (24 B): "h | Manifest not found | Unk".
fn ip_12(b:int) -> int = st8(b, 288, 104) + st8(b, 290, 77) + st8(b, 291, 97) + st8(b, 292, 110) + st8(b, 293, 105) + st8(b, 294, 102) + st8(b, 295, 101) + st8(b, 296, 115) + st8(b, 297, 116) + st8(b, 298, 32) + st8(b, 299, 110) + st8(b, 300, 111) + st8(b, 301, 116) + st8(b, 302, 32) + st8(b, 303, 102) + st8(b, 304, 111) + st8(b, 305, 117) + st8(b, 306, 110) + st8(b, 307, 100) + st8(b, 309, 85) + st8(b, 310, 110) + st8(b, 311, 107);
/// Initializes pool bytes at b+312 (24 B): "nown tool | Method not fou".
fn ip_13(b:int) -> int = st8(b, 312, 110) + st8(b, 313, 111) + st8(b, 314, 119) + st8(b, 315, 110) + st8(b, 316, 32) + st8(b, 317, 116) + st8(b, 318, 111) + st8(b, 319, 111) + st8(b, 320, 108) + st8(b, 322, 77) + st8(b, 323, 101) + st8(b, 324, 116) + st8(b, 325, 104) + st8(b, 326, 111) + st8(b, 327, 100) + st8(b, 328, 32) + st8(b, 329, 110) + st8(b, 330, 111) + st8(b, 331, 116) + st8(b, 332, 32) + st8(b, 333, 102) + st8(b, 334, 111) + st8(b, 335, 117);
/// Initializes pool bytes at b+336 (24 B): "nd | id | method | params | name".
fn ip_14(b:int) -> int = st8(b, 336, 110) + st8(b, 337, 100) + st8(b, 339, 105) + st8(b, 340, 100) + st8(b, 342, 109) + st8(b, 343, 101) + st8(b, 344, 116) + st8(b, 345, 104) + st8(b, 346, 111) + st8(b, 347, 100) + st8(b, 349, 112) + st8(b, 350, 97) + st8(b, 351, 114) + st8(b, 352, 97) + st8(b, 353, 109) + st8(b, 354, 115) + st8(b, 356, 110) + st8(b, 357, 97) + st8(b, 358, 109) + st8(b, 359, 101);
/// Initializes pool bytes at b+361 (23 B): "arguments | file | symbol | m".
fn ip_15(b:int) -> int = st8(b, 361, 97) + st8(b, 362, 114) + st8(b, 363, 103) + st8(b, 364, 117) + st8(b, 365, 109) + st8(b, 366, 101) + st8(b, 367, 110) + st8(b, 368, 116) + st8(b, 369, 115) + st8(b, 371, 102) + st8(b, 372, 105) + st8(b, 373, 108) + st8(b, 374, 101) + st8(b, 376, 115) + st8(b, 377, 121) + st8(b, 378, 109) + st8(b, 379, 98) + st8(b, 380, 111) + st8(b, 381, 108) + st8(b, 383, 109);
/// Initializes pool bytes at b+384 (24 B): "anifest | notifications/in".
fn ip_16(b:int) -> int = st8(b, 384, 97) + st8(b, 385, 110) + st8(b, 386, 105) + st8(b, 387, 102) + st8(b, 388, 101) + st8(b, 389, 115) + st8(b, 390, 116) + st8(b, 392, 110) + st8(b, 393, 111) + st8(b, 394, 116) + st8(b, 395, 105) + st8(b, 396, 102) + st8(b, 397, 105) + st8(b, 398, 99) + st8(b, 399, 97) + st8(b, 400, 116) + st8(b, 401, 105) + st8(b, 402, 111) + st8(b, 403, 110) + st8(b, 404, 115) + st8(b, 405, 47) + st8(b, 406, 105) + st8(b, 407, 110);
/// Initializes pool bytes at b+408 (24 B): "itialized | initialize | pin".
fn ip_17(b:int) -> int = st8(b, 408, 105) + st8(b, 409, 116) + st8(b, 410, 105) + st8(b, 411, 97) + st8(b, 412, 108) + st8(b, 413, 105) + st8(b, 414, 122) + st8(b, 415, 101) + st8(b, 416, 100) + st8(b, 418, 105) + st8(b, 419, 110) + st8(b, 420, 105) + st8(b, 421, 116) + st8(b, 422, 105) + st8(b, 423, 97) + st8(b, 424, 108) + st8(b, 425, 105) + st8(b, 426, 122) + st8(b, 427, 101) + st8(b, 429, 112) + st8(b, 430, 105) + st8(b, 431, 110);
/// Initializes pool bytes at b+432 (23 B): "g | tools/list | tools/call".
fn ip_18(b:int) -> int = st8(b, 432, 103) + st8(b, 434, 116) + st8(b, 435, 111) + st8(b, 436, 111) + st8(b, 437, 108) + st8(b, 438, 115) + st8(b, 439, 47) + st8(b, 440, 108) + st8(b, 441, 105) + st8(b, 442, 115) + st8(b, 443, 116) + st8(b, 445, 116) + st8(b, 446, 111) + st8(b, 447, 111) + st8(b, 448, 108) + st8(b, 449, 115) + st8(b, 450, 47) + st8(b, 451, 99) + st8(b, 452, 97) + st8(b, 453, 108) + st8(b, 454, 108);
/// Initializes pool bytes at b+456 (24 B): ",\"result\":{\"protocolVers".
fn ip_19(b:int) -> int = st8(b, 456, 44) + st8(b, 457, 34) + st8(b, 458, 114) + st8(b, 459, 101) + st8(b, 460, 115) + st8(b, 461, 117) + st8(b, 462, 108) + st8(b, 463, 116) + st8(b, 464, 34) + st8(b, 465, 58) + st8(b, 466, 123) + st8(b, 467, 34) + st8(b, 468, 112) + st8(b, 469, 114) + st8(b, 470, 111) + st8(b, 471, 116) + st8(b, 472, 111) + st8(b, 473, 99) + st8(b, 474, 111) + st8(b, 475, 108) + st8(b, 476, 86) + st8(b, 477, 101) + st8(b, 478, 114) + st8(b, 479, 115);
/// Initializes pool bytes at b+480 (24 B): "ion\":\"2024-11-05\",\"capab".
fn ip_20(b:int) -> int = st8(b, 480, 105) + st8(b, 481, 111) + st8(b, 482, 110) + st8(b, 483, 34) + st8(b, 484, 58) + st8(b, 485, 34) + st8(b, 486, 50) + st8(b, 487, 48) + st8(b, 488, 50) + st8(b, 489, 52) + st8(b, 490, 45) + st8(b, 491, 49) + st8(b, 492, 49) + st8(b, 493, 45) + st8(b, 494, 48) + st8(b, 495, 53) + st8(b, 496, 34) + st8(b, 497, 44) + st8(b, 498, 34) + st8(b, 499, 99) + st8(b, 500, 97) + st8(b, 501, 112) + st8(b, 502, 97) + st8(b, 503, 98);
/// Initializes pool bytes at b+504 (24 B): "ilities\":{\"tools\":{}},\"s".
fn ip_21(b:int) -> int = st8(b, 504, 105) + st8(b, 505, 108) + st8(b, 506, 105) + st8(b, 507, 116) + st8(b, 508, 105) + st8(b, 509, 101) + st8(b, 510, 115) + st8(b, 511, 34) + st8(b, 512, 58) + st8(b, 513, 123) + st8(b, 514, 34) + st8(b, 515, 116) + st8(b, 516, 111) + st8(b, 517, 111) + st8(b, 518, 108) + st8(b, 519, 115) + st8(b, 520, 34) + st8(b, 521, 58) + st8(b, 522, 123) + st8(b, 523, 125) + st8(b, 524, 125) + st8(b, 525, 44) + st8(b, 526, 34) + st8(b, 527, 115);
/// Initializes pool bytes at b+528 (24 B): "erverInfo\":{\"name\":\"gs-c".
fn ip_22(b:int) -> int = st8(b, 528, 101) + st8(b, 529, 114) + st8(b, 530, 118) + st8(b, 531, 101) + st8(b, 532, 114) + st8(b, 533, 73) + st8(b, 534, 110) + st8(b, 535, 102) + st8(b, 536, 111) + st8(b, 537, 34) + st8(b, 538, 58) + st8(b, 539, 123) + st8(b, 540, 34) + st8(b, 541, 110) + st8(b, 542, 97) + st8(b, 543, 109) + st8(b, 544, 101) + st8(b, 545, 34) + st8(b, 546, 58) + st8(b, 547, 34) + st8(b, 548, 103) + st8(b, 549, 115) + st8(b, 550, 45) + st8(b, 551, 99);
/// Initializes pool bytes at b+552 (24 B): "ode-mcp-zero-libc\",\"vers".
fn ip_23(b:int) -> int = st8(b, 552, 111) + st8(b, 553, 100) + st8(b, 554, 101) + st8(b, 555, 45) + st8(b, 556, 109) + st8(b, 557, 99) + st8(b, 558, 112) + st8(b, 559, 45) + st8(b, 560, 122) + st8(b, 561, 101) + st8(b, 562, 114) + st8(b, 563, 111) + st8(b, 564, 45) + st8(b, 565, 108) + st8(b, 566, 105) + st8(b, 567, 98) + st8(b, 568, 99) + st8(b, 569, 34) + st8(b, 570, 44) + st8(b, 571, 34) + st8(b, 572, 118) + st8(b, 573, 101) + st8(b, 574, 114) + st8(b, 575, 115);
/// Initializes pool bytes at b+576 (24 B): "ion\":\"0.4.0\"}}}\n | ,\"resul".
fn ip_24(b:int) -> int = st8(b, 576, 105) + st8(b, 577, 111) + st8(b, 578, 110) + st8(b, 579, 34) + st8(b, 580, 58) + st8(b, 581, 34) + st8(b, 582, 48) + st8(b, 583, 46) + st8(b, 584, 52) + st8(b, 585, 46) + st8(b, 586, 48) + st8(b, 587, 34) + st8(b, 588, 125) + st8(b, 589, 125) + st8(b, 590, 125) + st8(b, 591, 10) + st8(b, 593, 44) + st8(b, 594, 34) + st8(b, 595, 114) + st8(b, 596, 101) + st8(b, 597, 115) + st8(b, 598, 117) + st8(b, 599, 108);
/// Initializes pool bytes at b+600 (24 B): "t\":{}}\n | ,\"result\":{\"tool".
fn ip_25(b:int) -> int = st8(b, 600, 116) + st8(b, 601, 34) + st8(b, 602, 58) + st8(b, 603, 123) + st8(b, 604, 125) + st8(b, 605, 125) + st8(b, 606, 10) + st8(b, 608, 44) + st8(b, 609, 34) + st8(b, 610, 114) + st8(b, 611, 101) + st8(b, 612, 115) + st8(b, 613, 117) + st8(b, 614, 108) + st8(b, 615, 116) + st8(b, 616, 34) + st8(b, 617, 58) + st8(b, 618, 123) + st8(b, 619, 34) + st8(b, 620, 116) + st8(b, 621, 111) + st8(b, 622, 111) + st8(b, 623, 108);
/// Initializes pool bytes at b+624 (24 B): "s\":[ | {\"name\":\"gs_doctor\"".
fn ip_26(b:int) -> int = st8(b, 624, 115) + st8(b, 625, 34) + st8(b, 626, 58) + st8(b, 627, 91) + st8(b, 629, 123) + st8(b, 630, 34) + st8(b, 631, 110) + st8(b, 632, 97) + st8(b, 633, 109) + st8(b, 634, 101) + st8(b, 635, 34) + st8(b, 636, 58) + st8(b, 637, 34) + st8(b, 638, 103) + st8(b, 639, 115) + st8(b, 640, 95) + st8(b, 641, 100) + st8(b, 642, 111) + st8(b, 643, 99) + st8(b, 644, 116) + st8(b, 645, 111) + st8(b, 646, 114) + st8(b, 647, 34);
/// Initializes pool bytes at b+648 (24 B): ",\"description\":\"Run read".
fn ip_27(b:int) -> int = st8(b, 648, 44) + st8(b, 649, 34) + st8(b, 650, 100) + st8(b, 651, 101) + st8(b, 652, 115) + st8(b, 653, 99) + st8(b, 654, 114) + st8(b, 655, 105) + st8(b, 656, 112) + st8(b, 657, 116) + st8(b, 658, 105) + st8(b, 659, 111) + st8(b, 660, 110) + st8(b, 661, 34) + st8(b, 662, 58) + st8(b, 663, 34) + st8(b, 664, 82) + st8(b, 665, 117) + st8(b, 666, 110) + st8(b, 667, 32) + st8(b, 668, 114) + st8(b, 669, 101) + st8(b, 670, 97) + st8(b, 671, 100);
/// Initializes pool bytes at b+672 (24 B): "-only GS Code zero-libc ".
fn ip_28(b:int) -> int = st8(b, 672, 45) + st8(b, 673, 111) + st8(b, 674, 110) + st8(b, 675, 108) + st8(b, 676, 121) + st8(b, 677, 32) + st8(b, 678, 71) + st8(b, 679, 83) + st8(b, 680, 32) + st8(b, 681, 67) + st8(b, 682, 111) + st8(b, 683, 100) + st8(b, 684, 101) + st8(b, 685, 32) + st8(b, 686, 122) + st8(b, 687, 101) + st8(b, 688, 114) + st8(b, 689, 111) + st8(b, 690, 45) + st8(b, 691, 108) + st8(b, 692, 105) + st8(b, 693, 98) + st8(b, 694, 99) + st8(b, 695, 32);
/// Initializes pool bytes at b+696 (24 B): "doctor gates (scripts/gs".
fn ip_29(b:int) -> int = st8(b, 696, 100) + st8(b, 697, 111) + st8(b, 698, 99) + st8(b, 699, 116) + st8(b, 700, 111) + st8(b, 701, 114) + st8(b, 702, 32) + st8(b, 703, 103) + st8(b, 704, 97) + st8(b, 705, 116) + st8(b, 706, 101) + st8(b, 707, 115) + st8(b, 708, 32) + st8(b, 709, 40) + st8(b, 710, 115) + st8(b, 711, 99) + st8(b, 712, 114) + st8(b, 713, 105) + st8(b, 714, 112) + st8(b, 715, 116) + st8(b, 716, 115) + st8(b, 717, 47) + st8(b, 718, 103) + st8(b, 719, 115);
/// Initializes pool bytes at b+720 (24 B): "-doctor.sh)\",\"inputSchem".
fn ip_30(b:int) -> int = st8(b, 720, 45) + st8(b, 721, 100) + st8(b, 722, 111) + st8(b, 723, 99) + st8(b, 724, 116) + st8(b, 725, 111) + st8(b, 726, 114) + st8(b, 727, 46) + st8(b, 728, 115) + st8(b, 729, 104) + st8(b, 730, 41) + st8(b, 731, 34) + st8(b, 732, 44) + st8(b, 733, 34) + st8(b, 734, 105) + st8(b, 735, 110) + st8(b, 736, 112) + st8(b, 737, 117) + st8(b, 738, 116) + st8(b, 739, 83) + st8(b, 740, 99) + st8(b, 741, 104) + st8(b, 742, 101) + st8(b, 743, 109);
/// Initializes pool bytes at b+744 (24 B): "a\":{\"type\":\"object\",\"pro".
fn ip_31(b:int) -> int = st8(b, 744, 97) + st8(b, 745, 34) + st8(b, 746, 58) + st8(b, 747, 123) + st8(b, 748, 34) + st8(b, 749, 116) + st8(b, 750, 121) + st8(b, 751, 112) + st8(b, 752, 101) + st8(b, 753, 34) + st8(b, 754, 58) + st8(b, 755, 34) + st8(b, 756, 111) + st8(b, 757, 98) + st8(b, 758, 106) + st8(b, 759, 101) + st8(b, 760, 99) + st8(b, 761, 116) + st8(b, 762, 34) + st8(b, 763, 44) + st8(b, 764, 34) + st8(b, 765, 112) + st8(b, 766, 114) + st8(b, 767, 111);
/// Initializes pool bytes at b+768 (24 B): "perties\":{}}}, | {\"name\":\"".
fn ip_32(b:int) -> int = st8(b, 768, 112) + st8(b, 769, 101) + st8(b, 770, 114) + st8(b, 771, 116) + st8(b, 772, 105) + st8(b, 773, 101) + st8(b, 774, 115) + st8(b, 775, 34) + st8(b, 776, 58) + st8(b, 777, 123) + st8(b, 778, 125) + st8(b, 779, 125) + st8(b, 780, 125) + st8(b, 781, 44) + st8(b, 783, 123) + st8(b, 784, 34) + st8(b, 785, 110) + st8(b, 786, 97) + st8(b, 787, 109) + st8(b, 788, 101) + st8(b, 789, 34) + st8(b, 790, 58) + st8(b, 791, 34);
/// Initializes pool bytes at b+792 (24 B): "gs_verify\",\"description\"".
fn ip_33(b:int) -> int = st8(b, 792, 103) + st8(b, 793, 115) + st8(b, 794, 95) + st8(b, 795, 118) + st8(b, 796, 101) + st8(b, 797, 114) + st8(b, 798, 105) + st8(b, 799, 102) + st8(b, 800, 121) + st8(b, 801, 34) + st8(b, 802, 44) + st8(b, 803, 34) + st8(b, 804, 100) + st8(b, 805, 101) + st8(b, 806, 115) + st8(b, 807, 99) + st8(b, 808, 114) + st8(b, 809, 105) + st8(b, 810, 112) + st8(b, 811, 116) + st8(b, 812, 105) + st8(b, 813, 111) + st8(b, 814, 110) + st8(b, 815, 34);
/// Initializes pool bytes at b+816 (24 B): ":\"Run read-only GS Code ".
fn ip_34(b:int) -> int = st8(b, 816, 58) + st8(b, 817, 34) + st8(b, 818, 82) + st8(b, 819, 117) + st8(b, 820, 110) + st8(b, 821, 32) + st8(b, 822, 114) + st8(b, 823, 101) + st8(b, 824, 97) + st8(b, 825, 100) + st8(b, 826, 45) + st8(b, 827, 111) + st8(b, 828, 110) + st8(b, 829, 108) + st8(b, 830, 121) + st8(b, 831, 32) + st8(b, 832, 71) + st8(b, 833, 83) + st8(b, 834, 32) + st8(b, 835, 67) + st8(b, 836, 111) + st8(b, 837, 100) + st8(b, 838, 101) + st8(b, 839, 32);
/// Initializes pool bytes at b+840 (24 B): "release seal verificatio".
fn ip_35(b:int) -> int = st8(b, 840, 114) + st8(b, 841, 101) + st8(b, 842, 108) + st8(b, 843, 101) + st8(b, 844, 97) + st8(b, 845, 115) + st8(b, 846, 101) + st8(b, 847, 32) + st8(b, 848, 115) + st8(b, 849, 101) + st8(b, 850, 97) + st8(b, 851, 108) + st8(b, 852, 32) + st8(b, 853, 118) + st8(b, 854, 101) + st8(b, 855, 114) + st8(b, 856, 105) + st8(b, 857, 102) + st8(b, 858, 105) + st8(b, 859, 99) + st8(b, 860, 97) + st8(b, 861, 116) + st8(b, 862, 105) + st8(b, 863, 111);
/// Initializes pool bytes at b+864 (24 B): "n (scripts/gs-release-ch".
fn ip_36(b:int) -> int = st8(b, 864, 110) + st8(b, 865, 32) + st8(b, 866, 40) + st8(b, 867, 115) + st8(b, 868, 99) + st8(b, 869, 114) + st8(b, 870, 105) + st8(b, 871, 112) + st8(b, 872, 116) + st8(b, 873, 115) + st8(b, 874, 47) + st8(b, 875, 103) + st8(b, 876, 115) + st8(b, 877, 45) + st8(b, 878, 114) + st8(b, 879, 101) + st8(b, 880, 108) + st8(b, 881, 101) + st8(b, 882, 97) + st8(b, 883, 115) + st8(b, 884, 101) + st8(b, 885, 45) + st8(b, 886, 99) + st8(b, 887, 104);
/// Initializes pool bytes at b+888 (24 B): "eck.sh)\",\"inputSchema\":{".
fn ip_37(b:int) -> int = st8(b, 888, 101) + st8(b, 889, 99) + st8(b, 890, 107) + st8(b, 891, 46) + st8(b, 892, 115) + st8(b, 893, 104) + st8(b, 894, 41) + st8(b, 895, 34) + st8(b, 896, 44) + st8(b, 897, 34) + st8(b, 898, 105) + st8(b, 899, 110) + st8(b, 900, 112) + st8(b, 901, 117) + st8(b, 902, 116) + st8(b, 903, 83) + st8(b, 904, 99) + st8(b, 905, 104) + st8(b, 906, 101) + st8(b, 907, 109) + st8(b, 908, 97) + st8(b, 909, 34) + st8(b, 910, 58) + st8(b, 911, 123);
/// Initializes pool bytes at b+912 (24 B): "\"type\":\"object\",\"propert".
fn ip_38(b:int) -> int = st8(b, 912, 34) + st8(b, 913, 116) + st8(b, 914, 121) + st8(b, 915, 112) + st8(b, 916, 101) + st8(b, 917, 34) + st8(b, 918, 58) + st8(b, 919, 34) + st8(b, 920, 111) + st8(b, 921, 98) + st8(b, 922, 106) + st8(b, 923, 101) + st8(b, 924, 99) + st8(b, 925, 116) + st8(b, 926, 34) + st8(b, 927, 44) + st8(b, 928, 34) + st8(b, 929, 112) + st8(b, 930, 114) + st8(b, 931, 111) + st8(b, 932, 112) + st8(b, 933, 101) + st8(b, 934, 114) + st8(b, 935, 116);
/// Initializes pool bytes at b+936 (24 B): "ies\":{}}}, | {\"name\":\"gs_l".
fn ip_39(b:int) -> int = st8(b, 936, 105) + st8(b, 937, 101) + st8(b, 938, 115) + st8(b, 939, 34) + st8(b, 940, 58) + st8(b, 941, 123) + st8(b, 942, 125) + st8(b, 943, 125) + st8(b, 944, 125) + st8(b, 945, 44) + st8(b, 947, 123) + st8(b, 948, 34) + st8(b, 949, 110) + st8(b, 950, 97) + st8(b, 951, 109) + st8(b, 952, 101) + st8(b, 953, 34) + st8(b, 954, 58) + st8(b, 955, 34) + st8(b, 956, 103) + st8(b, 957, 115) + st8(b, 958, 95) + st8(b, 959, 108);
/// Initializes pool bytes at b+960 (24 B): "ist_apps\",\"description\":".
fn ip_40(b:int) -> int = st8(b, 960, 105) + st8(b, 961, 115) + st8(b, 962, 116) + st8(b, 963, 95) + st8(b, 964, 97) + st8(b, 965, 112) + st8(b, 966, 112) + st8(b, 967, 115) + st8(b, 968, 34) + st8(b, 969, 44) + st8(b, 970, 34) + st8(b, 971, 100) + st8(b, 972, 101) + st8(b, 973, 115) + st8(b, 974, 99) + st8(b, 975, 114) + st8(b, 976, 105) + st8(b, 977, 112) + st8(b, 978, 116) + st8(b, 979, 105) + st8(b, 980, 111) + st8(b, 981, 110) + st8(b, 982, 34) + st8(b, 983, 58);
/// Initializes pool bytes at b+984 (24 B): "\"Read canonical pure-GS ".
fn ip_41(b:int) -> int = st8(b, 984, 34) + st8(b, 985, 82) + st8(b, 986, 101) + st8(b, 987, 97) + st8(b, 988, 100) + st8(b, 989, 32) + st8(b, 990, 99) + st8(b, 991, 97) + st8(b, 992, 110) + st8(b, 993, 111) + st8(b, 994, 110) + st8(b, 995, 105) + st8(b, 996, 99) + st8(b, 997, 97) + st8(b, 998, 108) + st8(b, 999, 32) + st8(b, 1000, 112) + st8(b, 1001, 117) + st8(b, 1002, 114) + st8(b, 1003, 101) + st8(b, 1004, 45) + st8(b, 1005, 71) + st8(b, 1006, 83) + st8(b, 1007, 32);
/// Initializes pool bytes at b+1008 (24 B): "apps manifest (apps/pure".
fn ip_42(b:int) -> int = st8(b, 1008, 97) + st8(b, 1009, 112) + st8(b, 1010, 112) + st8(b, 1011, 115) + st8(b, 1012, 32) + st8(b, 1013, 109) + st8(b, 1014, 97) + st8(b, 1015, 110) + st8(b, 1016, 105) + st8(b, 1017, 102) + st8(b, 1018, 101) + st8(b, 1019, 115) + st8(b, 1020, 116) + st8(b, 1021, 32) + st8(b, 1022, 40) + st8(b, 1023, 97) + st8(b, 1024, 112) + st8(b, 1025, 112) + st8(b, 1026, 115) + st8(b, 1027, 47) + st8(b, 1028, 112) + st8(b, 1029, 117) + st8(b, 1030, 114) + st8(b, 1031, 101);
/// Initializes pool bytes at b+1032 (24 B): "-gs/manifest.json) via d".
fn ip_43(b:int) -> int = st8(b, 1032, 45) + st8(b, 1033, 103) + st8(b, 1034, 115) + st8(b, 1035, 47) + st8(b, 1036, 109) + st8(b, 1037, 97) + st8(b, 1038, 110) + st8(b, 1039, 105) + st8(b, 1040, 102) + st8(b, 1041, 101) + st8(b, 1042, 115) + st8(b, 1043, 116) + st8(b, 1044, 46) + st8(b, 1045, 106) + st8(b, 1046, 115) + st8(b, 1047, 111) + st8(b, 1048, 110) + st8(b, 1049, 41) + st8(b, 1050, 32) + st8(b, 1051, 118) + st8(b, 1052, 105) + st8(b, 1053, 97) + st8(b, 1054, 32) + st8(b, 1055, 100);
/// Initializes pool bytes at b+1056 (24 B): "irect syscall\",\"inputSch".
fn ip_44(b:int) -> int = st8(b, 1056, 105) + st8(b, 1057, 114) + st8(b, 1058, 101) + st8(b, 1059, 99) + st8(b, 1060, 116) + st8(b, 1061, 32) + st8(b, 1062, 115) + st8(b, 1063, 121) + st8(b, 1064, 115) + st8(b, 1065, 99) + st8(b, 1066, 97) + st8(b, 1067, 108) + st8(b, 1068, 108) + st8(b, 1069, 34) + st8(b, 1070, 44) + st8(b, 1071, 34) + st8(b, 1072, 105) + st8(b, 1073, 110) + st8(b, 1074, 112) + st8(b, 1075, 117) + st8(b, 1076, 116) + st8(b, 1077, 83) + st8(b, 1078, 99) + st8(b, 1079, 104);
/// Initializes pool bytes at b+1080 (24 B): "ema\":{\"type\":\"object\",\"p".
fn ip_45(b:int) -> int = st8(b, 1080, 101) + st8(b, 1081, 109) + st8(b, 1082, 97) + st8(b, 1083, 34) + st8(b, 1084, 58) + st8(b, 1085, 123) + st8(b, 1086, 34) + st8(b, 1087, 116) + st8(b, 1088, 121) + st8(b, 1089, 112) + st8(b, 1090, 101) + st8(b, 1091, 34) + st8(b, 1092, 58) + st8(b, 1093, 34) + st8(b, 1094, 111) + st8(b, 1095, 98) + st8(b, 1096, 106) + st8(b, 1097, 101) + st8(b, 1098, 99) + st8(b, 1099, 116) + st8(b, 1100, 34) + st8(b, 1101, 44) + st8(b, 1102, 34) + st8(b, 1103, 112);
/// Initializes pool bytes at b+1104 (24 B): "roperties\":{}}}, | {\"name\"".
fn ip_46(b:int) -> int = st8(b, 1104, 114) + st8(b, 1105, 111) + st8(b, 1106, 112) + st8(b, 1107, 101) + st8(b, 1108, 114) + st8(b, 1109, 116) + st8(b, 1110, 105) + st8(b, 1111, 101) + st8(b, 1112, 115) + st8(b, 1113, 34) + st8(b, 1114, 58) + st8(b, 1115, 123) + st8(b, 1116, 125) + st8(b, 1117, 125) + st8(b, 1118, 125) + st8(b, 1119, 44) + st8(b, 1121, 123) + st8(b, 1122, 34) + st8(b, 1123, 110) + st8(b, 1124, 97) + st8(b, 1125, 109) + st8(b, 1126, 101) + st8(b, 1127, 34);
/// Initializes pool bytes at b+1128 (24 B): ":\"gs_arena_bench\",\"descr".
fn ip_47(b:int) -> int = st8(b, 1128, 58) + st8(b, 1129, 34) + st8(b, 1130, 103) + st8(b, 1131, 115) + st8(b, 1132, 95) + st8(b, 1133, 97) + st8(b, 1134, 114) + st8(b, 1135, 101) + st8(b, 1136, 110) + st8(b, 1137, 97) + st8(b, 1138, 95) + st8(b, 1139, 98) + st8(b, 1140, 101) + st8(b, 1141, 110) + st8(b, 1142, 99) + st8(b, 1143, 104) + st8(b, 1144, 34) + st8(b, 1145, 44) + st8(b, 1146, 34) + st8(b, 1147, 100) + st8(b, 1148, 101) + st8(b, 1149, 115) + st8(b, 1150, 99) + st8(b, 1151, 114);
/// Initializes pool bytes at b+1152 (24 B): "iption\":\"Read agentic ar".
fn ip_48(b:int) -> int = st8(b, 1152, 105) + st8(b, 1153, 112) + st8(b, 1154, 116) + st8(b, 1155, 105) + st8(b, 1156, 111) + st8(b, 1157, 110) + st8(b, 1158, 34) + st8(b, 1159, 58) + st8(b, 1160, 34) + st8(b, 1161, 82) + st8(b, 1162, 101) + st8(b, 1163, 97) + st8(b, 1164, 100) + st8(b, 1165, 32) + st8(b, 1166, 97) + st8(b, 1167, 103) + st8(b, 1168, 101) + st8(b, 1169, 110) + st8(b, 1170, 116) + st8(b, 1171, 105) + st8(b, 1172, 99) + st8(b, 1173, 32) + st8(b, 1174, 97) + st8(b, 1175, 114);
/// Initializes pool bytes at b+1176 (24 B): "ena benchmark results (d".
fn ip_49(b:int) -> int = st8(b, 1176, 101) + st8(b, 1177, 110) + st8(b, 1178, 97) + st8(b, 1179, 32) + st8(b, 1180, 98) + st8(b, 1181, 101) + st8(b, 1182, 110) + st8(b, 1183, 99) + st8(b, 1184, 104) + st8(b, 1185, 109) + st8(b, 1186, 97) + st8(b, 1187, 114) + st8(b, 1188, 107) + st8(b, 1189, 32) + st8(b, 1190, 114) + st8(b, 1191, 101) + st8(b, 1192, 115) + st8(b, 1193, 117) + st8(b, 1194, 108) + st8(b, 1195, 116) + st8(b, 1196, 115) + st8(b, 1197, 32) + st8(b, 1198, 40) + st8(b, 1199, 100);
/// Initializes pool bytes at b+1200 (24 B): "ocs/AGENTIC_ARENA_RESULT".
fn ip_50(b:int) -> int = st8(b, 1200, 111) + st8(b, 1201, 99) + st8(b, 1202, 115) + st8(b, 1203, 47) + st8(b, 1204, 65) + st8(b, 1205, 71) + st8(b, 1206, 69) + st8(b, 1207, 78) + st8(b, 1208, 84) + st8(b, 1209, 73) + st8(b, 1210, 67) + st8(b, 1211, 95) + st8(b, 1212, 65) + st8(b, 1213, 82) + st8(b, 1214, 69) + st8(b, 1215, 78) + st8(b, 1216, 65) + st8(b, 1217, 95) + st8(b, 1218, 82) + st8(b, 1219, 69) + st8(b, 1220, 83) + st8(b, 1221, 85) + st8(b, 1222, 76) + st8(b, 1223, 84);
/// Initializes pool bytes at b+1224 (24 B): "S.md) via direct syscall".
fn ip_51(b:int) -> int = st8(b, 1224, 83) + st8(b, 1225, 46) + st8(b, 1226, 109) + st8(b, 1227, 100) + st8(b, 1228, 41) + st8(b, 1229, 32) + st8(b, 1230, 118) + st8(b, 1231, 105) + st8(b, 1232, 97) + st8(b, 1233, 32) + st8(b, 1234, 100) + st8(b, 1235, 105) + st8(b, 1236, 114) + st8(b, 1237, 101) + st8(b, 1238, 99) + st8(b, 1239, 116) + st8(b, 1240, 32) + st8(b, 1241, 115) + st8(b, 1242, 121) + st8(b, 1243, 115) + st8(b, 1244, 99) + st8(b, 1245, 97) + st8(b, 1246, 108) + st8(b, 1247, 108);
/// Initializes pool bytes at b+1248 (24 B): "\",\"inputSchema\":{\"type\":".
fn ip_52(b:int) -> int = st8(b, 1248, 34) + st8(b, 1249, 44) + st8(b, 1250, 34) + st8(b, 1251, 105) + st8(b, 1252, 110) + st8(b, 1253, 112) + st8(b, 1254, 117) + st8(b, 1255, 116) + st8(b, 1256, 83) + st8(b, 1257, 99) + st8(b, 1258, 104) + st8(b, 1259, 101) + st8(b, 1260, 109) + st8(b, 1261, 97) + st8(b, 1262, 34) + st8(b, 1263, 58) + st8(b, 1264, 123) + st8(b, 1265, 34) + st8(b, 1266, 116) + st8(b, 1267, 121) + st8(b, 1268, 112) + st8(b, 1269, 101) + st8(b, 1270, 34) + st8(b, 1271, 58);
/// Initializes pool bytes at b+1272 (24 B): "\"object\",\"properties\":{}".
fn ip_53(b:int) -> int = st8(b, 1272, 34) + st8(b, 1273, 111) + st8(b, 1274, 98) + st8(b, 1275, 106) + st8(b, 1276, 101) + st8(b, 1277, 99) + st8(b, 1278, 116) + st8(b, 1279, 34) + st8(b, 1280, 44) + st8(b, 1281, 34) + st8(b, 1282, 112) + st8(b, 1283, 114) + st8(b, 1284, 111) + st8(b, 1285, 112) + st8(b, 1286, 101) + st8(b, 1287, 114) + st8(b, 1288, 116) + st8(b, 1289, 105) + st8(b, 1290, 101) + st8(b, 1291, 115) + st8(b, 1292, 34) + st8(b, 1293, 58) + st8(b, 1294, 123) + st8(b, 1295, 125);
/// Initializes pool bytes at b+1296 (24 B): "}}, | {\"name\":\"gs_std_dedu".
fn ip_54(b:int) -> int = st8(b, 1296, 125) + st8(b, 1297, 125) + st8(b, 1298, 44) + st8(b, 1300, 123) + st8(b, 1301, 34) + st8(b, 1302, 110) + st8(b, 1303, 97) + st8(b, 1304, 109) + st8(b, 1305, 101) + st8(b, 1306, 34) + st8(b, 1307, 58) + st8(b, 1308, 34) + st8(b, 1309, 103) + st8(b, 1310, 115) + st8(b, 1311, 95) + st8(b, 1312, 115) + st8(b, 1313, 116) + st8(b, 1314, 100) + st8(b, 1315, 95) + st8(b, 1316, 100) + st8(b, 1317, 101) + st8(b, 1318, 100) + st8(b, 1319, 117);
/// Initializes pool bytes at b+1320 (24 B): "p_index\",\"description\":\"".
fn ip_55(b:int) -> int = st8(b, 1320, 112) + st8(b, 1321, 95) + st8(b, 1322, 105) + st8(b, 1323, 110) + st8(b, 1324, 100) + st8(b, 1325, 101) + st8(b, 1326, 120) + st8(b, 1327, 34) + st8(b, 1328, 44) + st8(b, 1329, 34) + st8(b, 1330, 100) + st8(b, 1331, 101) + st8(b, 1332, 115) + st8(b, 1333, 99) + st8(b, 1334, 114) + st8(b, 1335, 105) + st8(b, 1336, 112) + st8(b, 1337, 116) + st8(b, 1338, 105) + st8(b, 1339, 111) + st8(b, 1340, 110) + st8(b, 1341, 34) + st8(b, 1342, 58) + st8(b, 1343, 34);
/// Initializes pool bytes at b+1344 (24 B): "Aggregate evolution/std-".
fn ip_56(b:int) -> int = st8(b, 1344, 65) + st8(b, 1345, 103) + st8(b, 1346, 103) + st8(b, 1347, 114) + st8(b, 1348, 101) + st8(b, 1349, 103) + st8(b, 1350, 97) + st8(b, 1351, 116) + st8(b, 1352, 101) + st8(b, 1353, 32) + st8(b, 1354, 101) + st8(b, 1355, 118) + st8(b, 1356, 111) + st8(b, 1357, 108) + st8(b, 1358, 117) + st8(b, 1359, 116) + st8(b, 1360, 105) + st8(b, 1361, 111) + st8(b, 1362, 110) + st8(b, 1363, 47) + st8(b, 1364, 115) + st8(b, 1365, 116) + st8(b, 1366, 100) + st8(b, 1367, 45);
/// Initializes pool bytes at b+1368 (24 B): "semantic-index.tsv (tota".
fn ip_57(b:int) -> int = st8(b, 1368, 115) + st8(b, 1369, 101) + st8(b, 1370, 109) + st8(b, 1371, 97) + st8(b, 1372, 110) + st8(b, 1373, 116) + st8(b, 1374, 105) + st8(b, 1375, 99) + st8(b, 1376, 45) + st8(b, 1377, 105) + st8(b, 1378, 110) + st8(b, 1379, 100) + st8(b, 1380, 101) + st8(b, 1381, 120) + st8(b, 1382, 46) + st8(b, 1383, 116) + st8(b, 1384, 115) + st8(b, 1385, 118) + st8(b, 1386, 32) + st8(b, 1387, 40) + st8(b, 1388, 116) + st8(b, 1389, 111) + st8(b, 1390, 116) + st8(b, 1391, 97);
/// Initializes pool bytes at b+1392 (24 B): "l/unique/duplicates) via".
fn ip_58(b:int) -> int = st8(b, 1392, 108) + st8(b, 1393, 47) + st8(b, 1394, 117) + st8(b, 1395, 110) + st8(b, 1396, 105) + st8(b, 1397, 113) + st8(b, 1398, 117) + st8(b, 1399, 101) + st8(b, 1400, 47) + st8(b, 1401, 100) + st8(b, 1402, 117) + st8(b, 1403, 112) + st8(b, 1404, 108) + st8(b, 1405, 105) + st8(b, 1406, 99) + st8(b, 1407, 97) + st8(b, 1408, 116) + st8(b, 1409, 101) + st8(b, 1410, 115) + st8(b, 1411, 41) + st8(b, 1412, 32) + st8(b, 1413, 118) + st8(b, 1414, 105) + st8(b, 1415, 97);
/// Initializes pool bytes at b+1416 (24 B): " direct syscall\",\"inputS".
fn ip_59(b:int) -> int = st8(b, 1416, 32) + st8(b, 1417, 100) + st8(b, 1418, 105) + st8(b, 1419, 114) + st8(b, 1420, 101) + st8(b, 1421, 99) + st8(b, 1422, 116) + st8(b, 1423, 32) + st8(b, 1424, 115) + st8(b, 1425, 121) + st8(b, 1426, 115) + st8(b, 1427, 99) + st8(b, 1428, 97) + st8(b, 1429, 108) + st8(b, 1430, 108) + st8(b, 1431, 34) + st8(b, 1432, 44) + st8(b, 1433, 34) + st8(b, 1434, 105) + st8(b, 1435, 110) + st8(b, 1436, 112) + st8(b, 1437, 117) + st8(b, 1438, 116) + st8(b, 1439, 83);
/// Initializes pool bytes at b+1440 (24 B): "chema\":{\"type\":\"object\",".
fn ip_60(b:int) -> int = st8(b, 1440, 99) + st8(b, 1441, 104) + st8(b, 1442, 101) + st8(b, 1443, 109) + st8(b, 1444, 97) + st8(b, 1445, 34) + st8(b, 1446, 58) + st8(b, 1447, 123) + st8(b, 1448, 34) + st8(b, 1449, 116) + st8(b, 1450, 121) + st8(b, 1451, 112) + st8(b, 1452, 101) + st8(b, 1453, 34) + st8(b, 1454, 58) + st8(b, 1455, 34) + st8(b, 1456, 111) + st8(b, 1457, 98) + st8(b, 1458, 106) + st8(b, 1459, 101) + st8(b, 1460, 99) + st8(b, 1461, 116) + st8(b, 1462, 34) + st8(b, 1463, 44);
/// Initializes pool bytes at b+1464 (24 B): "\"properties\":{}}}, | {\"nam".
fn ip_61(b:int) -> int = st8(b, 1464, 34) + st8(b, 1465, 112) + st8(b, 1466, 114) + st8(b, 1467, 111) + st8(b, 1468, 112) + st8(b, 1469, 101) + st8(b, 1470, 114) + st8(b, 1471, 116) + st8(b, 1472, 105) + st8(b, 1473, 101) + st8(b, 1474, 115) + st8(b, 1475, 34) + st8(b, 1476, 58) + st8(b, 1477, 123) + st8(b, 1478, 125) + st8(b, 1479, 125) + st8(b, 1480, 125) + st8(b, 1481, 44) + st8(b, 1483, 123) + st8(b, 1484, 34) + st8(b, 1485, 110) + st8(b, 1486, 97) + st8(b, 1487, 109);
/// Initializes pool bytes at b+1488 (24 B): "e\":\"gs_zero_node_status\"".
fn ip_62(b:int) -> int = st8(b, 1488, 101) + st8(b, 1489, 34) + st8(b, 1490, 58) + st8(b, 1491, 34) + st8(b, 1492, 103) + st8(b, 1493, 115) + st8(b, 1494, 95) + st8(b, 1495, 122) + st8(b, 1496, 101) + st8(b, 1497, 114) + st8(b, 1498, 111) + st8(b, 1499, 95) + st8(b, 1500, 110) + st8(b, 1501, 111) + st8(b, 1502, 100) + st8(b, 1503, 101) + st8(b, 1504, 95) + st8(b, 1505, 115) + st8(b, 1506, 116) + st8(b, 1507, 97) + st8(b, 1508, 116) + st8(b, 1509, 117) + st8(b, 1510, 115) + st8(b, 1511, 34);
/// Initializes pool bytes at b+1512 (24 B): ",\"description\":\"Report l".
fn ip_63(b:int) -> int = st8(b, 1512, 44) + st8(b, 1513, 34) + st8(b, 1514, 100) + st8(b, 1515, 101) + st8(b, 1516, 115) + st8(b, 1517, 99) + st8(b, 1518, 114) + st8(b, 1519, 105) + st8(b, 1520, 112) + st8(b, 1521, 116) + st8(b, 1522, 105) + st8(b, 1523, 111) + st8(b, 1524, 110) + st8(b, 1525, 34) + st8(b, 1526, 58) + st8(b, 1527, 34) + st8(b, 1528, 82) + st8(b, 1529, 101) + st8(b, 1530, 112) + st8(b, 1531, 111) + st8(b, 1532, 114) + st8(b, 1533, 116) + st8(b, 1534, 32) + st8(b, 1535, 108);
/// Initializes pool bytes at b+1536 (24 B): "ive active scripts/*.mjs".
fn ip_64(b:int) -> int = st8(b, 1536, 105) + st8(b, 1537, 118) + st8(b, 1538, 101) + st8(b, 1539, 32) + st8(b, 1540, 97) + st8(b, 1541, 99) + st8(b, 1542, 116) + st8(b, 1543, 105) + st8(b, 1544, 118) + st8(b, 1545, 101) + st8(b, 1546, 32) + st8(b, 1547, 115) + st8(b, 1548, 99) + st8(b, 1549, 114) + st8(b, 1550, 105) + st8(b, 1551, 112) + st8(b, 1552, 116) + st8(b, 1553, 115) + st8(b, 1554, 47) + st8(b, 1555, 42) + st8(b, 1556, 46) + st8(b, 1557, 109) + st8(b, 1558, 106) + st8(b, 1559, 115);
/// Initializes pool bytes at b+1560 (24 B): ", src/**/*.mjs counts, a".
fn ip_65(b:int) -> int = st8(b, 1560, 44) + st8(b, 1561, 32) + st8(b, 1562, 115) + st8(b, 1563, 114) + st8(b, 1564, 99) + st8(b, 1565, 47) + st8(b, 1566, 42) + st8(b, 1567, 42) + st8(b, 1568, 47) + st8(b, 1569, 42) + st8(b, 1570, 46) + st8(b, 1571, 109) + st8(b, 1572, 106) + st8(b, 1573, 115) + st8(b, 1574, 32) + st8(b, 1575, 99) + st8(b, 1576, 111) + st8(b, 1577, 117) + st8(b, 1578, 110) + st8(b, 1579, 116) + st8(b, 1580, 115) + st8(b, 1581, 44) + st8(b, 1582, 32) + st8(b, 1583, 97);
/// Initializes pool bytes at b+1584 (24 B): "nd S1-S5 ELF byte total ".
fn ip_66(b:int) -> int = st8(b, 1584, 110) + st8(b, 1585, 100) + st8(b, 1586, 32) + st8(b, 1587, 83) + st8(b, 1588, 49) + st8(b, 1589, 45) + st8(b, 1590, 83) + st8(b, 1591, 53) + st8(b, 1592, 32) + st8(b, 1593, 69) + st8(b, 1594, 76) + st8(b, 1595, 70) + st8(b, 1596, 32) + st8(b, 1597, 98) + st8(b, 1598, 121) + st8(b, 1599, 116) + st8(b, 1600, 101) + st8(b, 1601, 32) + st8(b, 1602, 116) + st8(b, 1603, 111) + st8(b, 1604, 116) + st8(b, 1605, 97) + st8(b, 1606, 108) + st8(b, 1607, 32);
/// Initializes pool bytes at b+1608 (24 B): "via direct syscalls\",\"in".
fn ip_67(b:int) -> int = st8(b, 1608, 118) + st8(b, 1609, 105) + st8(b, 1610, 97) + st8(b, 1611, 32) + st8(b, 1612, 100) + st8(b, 1613, 105) + st8(b, 1614, 114) + st8(b, 1615, 101) + st8(b, 1616, 99) + st8(b, 1617, 116) + st8(b, 1618, 32) + st8(b, 1619, 115) + st8(b, 1620, 121) + st8(b, 1621, 115) + st8(b, 1622, 99) + st8(b, 1623, 97) + st8(b, 1624, 108) + st8(b, 1625, 108) + st8(b, 1626, 115) + st8(b, 1627, 34) + st8(b, 1628, 44) + st8(b, 1629, 34) + st8(b, 1630, 105) + st8(b, 1631, 110);
/// Initializes pool bytes at b+1632 (24 B): "putSchema\":{\"type\":\"obje".
fn ip_68(b:int) -> int = st8(b, 1632, 112) + st8(b, 1633, 117) + st8(b, 1634, 116) + st8(b, 1635, 83) + st8(b, 1636, 99) + st8(b, 1637, 104) + st8(b, 1638, 101) + st8(b, 1639, 109) + st8(b, 1640, 97) + st8(b, 1641, 34) + st8(b, 1642, 58) + st8(b, 1643, 123) + st8(b, 1644, 34) + st8(b, 1645, 116) + st8(b, 1646, 121) + st8(b, 1647, 112) + st8(b, 1648, 101) + st8(b, 1649, 34) + st8(b, 1650, 58) + st8(b, 1651, 34) + st8(b, 1652, 111) + st8(b, 1653, 98) + st8(b, 1654, 106) + st8(b, 1655, 101);
/// Initializes pool bytes at b+1656 (24 B): "ct\",\"properties\":{}}}, | {".
fn ip_69(b:int) -> int = st8(b, 1656, 99) + st8(b, 1657, 116) + st8(b, 1658, 34) + st8(b, 1659, 44) + st8(b, 1660, 34) + st8(b, 1661, 112) + st8(b, 1662, 114) + st8(b, 1663, 111) + st8(b, 1664, 112) + st8(b, 1665, 101) + st8(b, 1666, 114) + st8(b, 1667, 116) + st8(b, 1668, 105) + st8(b, 1669, 101) + st8(b, 1670, 115) + st8(b, 1671, 34) + st8(b, 1672, 58) + st8(b, 1673, 123) + st8(b, 1674, 125) + st8(b, 1675, 125) + st8(b, 1676, 125) + st8(b, 1677, 44) + st8(b, 1679, 123);
/// Initializes pool bytes at b+1680 (24 B): "\"name\":\"gs_query_symbol\"".
fn ip_70(b:int) -> int = st8(b, 1680, 34) + st8(b, 1681, 110) + st8(b, 1682, 97) + st8(b, 1683, 109) + st8(b, 1684, 101) + st8(b, 1685, 34) + st8(b, 1686, 58) + st8(b, 1687, 34) + st8(b, 1688, 103) + st8(b, 1689, 115) + st8(b, 1690, 95) + st8(b, 1691, 113) + st8(b, 1692, 117) + st8(b, 1693, 101) + st8(b, 1694, 114) + st8(b, 1695, 121) + st8(b, 1696, 95) + st8(b, 1697, 115) + st8(b, 1698, 121) + st8(b, 1699, 109) + st8(b, 1700, 98) + st8(b, 1701, 111) + st8(b, 1702, 108) + st8(b, 1703, 34);
/// Initializes pool bytes at b+1704 (24 B): ",\"description\":\"Extract ".
fn ip_71(b:int) -> int = st8(b, 1704, 44) + st8(b, 1705, 34) + st8(b, 1706, 100) + st8(b, 1707, 101) + st8(b, 1708, 115) + st8(b, 1709, 99) + st8(b, 1710, 114) + st8(b, 1711, 105) + st8(b, 1712, 112) + st8(b, 1713, 116) + st8(b, 1714, 105) + st8(b, 1715, 111) + st8(b, 1716, 110) + st8(b, 1717, 34) + st8(b, 1718, 58) + st8(b, 1719, 34) + st8(b, 1720, 69) + st8(b, 1721, 120) + st8(b, 1722, 116) + st8(b, 1723, 114) + st8(b, 1724, 97) + st8(b, 1725, 99) + st8(b, 1726, 116) + st8(b, 1727, 32);
/// Initializes pool bytes at b+1728 (24 B): "a top-level .gs function".
fn ip_72(b:int) -> int = st8(b, 1728, 97) + st8(b, 1729, 32) + st8(b, 1730, 116) + st8(b, 1731, 111) + st8(b, 1732, 112) + st8(b, 1733, 45) + st8(b, 1734, 108) + st8(b, 1735, 101) + st8(b, 1736, 118) + st8(b, 1737, 101) + st8(b, 1738, 108) + st8(b, 1739, 32) + st8(b, 1740, 46) + st8(b, 1741, 103) + st8(b, 1742, 115) + st8(b, 1743, 32) + st8(b, 1744, 102) + st8(b, 1745, 117) + st8(b, 1746, 110) + st8(b, 1747, 99) + st8(b, 1748, 116) + st8(b, 1749, 105) + st8(b, 1750, 111) + st8(b, 1751, 110);
/// Initializes pool bytes at b+1752 (24 B): " via scripts/gs-query.sh".
fn ip_73(b:int) -> int = st8(b, 1752, 32) + st8(b, 1753, 118) + st8(b, 1754, 105) + st8(b, 1755, 97) + st8(b, 1756, 32) + st8(b, 1757, 115) + st8(b, 1758, 99) + st8(b, 1759, 114) + st8(b, 1760, 105) + st8(b, 1761, 112) + st8(b, 1762, 116) + st8(b, 1763, 115) + st8(b, 1764, 47) + st8(b, 1765, 103) + st8(b, 1766, 115) + st8(b, 1767, 45) + st8(b, 1768, 113) + st8(b, 1769, 117) + st8(b, 1770, 101) + st8(b, 1771, 114) + st8(b, 1772, 121) + st8(b, 1773, 46) + st8(b, 1774, 115) + st8(b, 1775, 104);
/// Initializes pool bytes at b+1776 (24 B): " (restricted to apps/pur".
fn ip_74(b:int) -> int = st8(b, 1776, 32) + st8(b, 1777, 40) + st8(b, 1778, 114) + st8(b, 1779, 101) + st8(b, 1780, 115) + st8(b, 1781, 116) + st8(b, 1782, 114) + st8(b, 1783, 105) + st8(b, 1784, 99) + st8(b, 1785, 116) + st8(b, 1786, 101) + st8(b, 1787, 100) + st8(b, 1788, 32) + st8(b, 1789, 116) + st8(b, 1790, 111) + st8(b, 1791, 32) + st8(b, 1792, 97) + st8(b, 1793, 112) + st8(b, 1794, 112) + st8(b, 1795, 115) + st8(b, 1796, 47) + st8(b, 1797, 112) + st8(b, 1798, 117) + st8(b, 1799, 114);
/// Initializes pool bytes at b+1800 (24 B): "e-gs/, std/, examples/)\"".
fn ip_75(b:int) -> int = st8(b, 1800, 101) + st8(b, 1801, 45) + st8(b, 1802, 103) + st8(b, 1803, 115) + st8(b, 1804, 47) + st8(b, 1805, 44) + st8(b, 1806, 32) + st8(b, 1807, 115) + st8(b, 1808, 116) + st8(b, 1809, 100) + st8(b, 1810, 47) + st8(b, 1811, 44) + st8(b, 1812, 32) + st8(b, 1813, 101) + st8(b, 1814, 120) + st8(b, 1815, 97) + st8(b, 1816, 109) + st8(b, 1817, 112) + st8(b, 1818, 108) + st8(b, 1819, 101) + st8(b, 1820, 115) + st8(b, 1821, 47) + st8(b, 1822, 41) + st8(b, 1823, 34);
/// Initializes pool bytes at b+1824 (24 B): ",\"inputSchema\":{\"type\":\"".
fn ip_76(b:int) -> int = st8(b, 1824, 44) + st8(b, 1825, 34) + st8(b, 1826, 105) + st8(b, 1827, 110) + st8(b, 1828, 112) + st8(b, 1829, 117) + st8(b, 1830, 116) + st8(b, 1831, 83) + st8(b, 1832, 99) + st8(b, 1833, 104) + st8(b, 1834, 101) + st8(b, 1835, 109) + st8(b, 1836, 97) + st8(b, 1837, 34) + st8(b, 1838, 58) + st8(b, 1839, 123) + st8(b, 1840, 34) + st8(b, 1841, 116) + st8(b, 1842, 121) + st8(b, 1843, 112) + st8(b, 1844, 101) + st8(b, 1845, 34) + st8(b, 1846, 58) + st8(b, 1847, 34);
/// Initializes pool bytes at b+1848 (24 B): "object\",\"properties\":{\"f".
fn ip_77(b:int) -> int = st8(b, 1848, 111) + st8(b, 1849, 98) + st8(b, 1850, 106) + st8(b, 1851, 101) + st8(b, 1852, 99) + st8(b, 1853, 116) + st8(b, 1854, 34) + st8(b, 1855, 44) + st8(b, 1856, 34) + st8(b, 1857, 112) + st8(b, 1858, 114) + st8(b, 1859, 111) + st8(b, 1860, 112) + st8(b, 1861, 101) + st8(b, 1862, 114) + st8(b, 1863, 116) + st8(b, 1864, 105) + st8(b, 1865, 101) + st8(b, 1866, 115) + st8(b, 1867, 34) + st8(b, 1868, 58) + st8(b, 1869, 123) + st8(b, 1870, 34) + st8(b, 1871, 102);
/// Initializes pool bytes at b+1872 (24 B): "ile\":{\"type\":\"string\"},\"".
fn ip_78(b:int) -> int = st8(b, 1872, 105) + st8(b, 1873, 108) + st8(b, 1874, 101) + st8(b, 1875, 34) + st8(b, 1876, 58) + st8(b, 1877, 123) + st8(b, 1878, 34) + st8(b, 1879, 116) + st8(b, 1880, 121) + st8(b, 1881, 112) + st8(b, 1882, 101) + st8(b, 1883, 34) + st8(b, 1884, 58) + st8(b, 1885, 34) + st8(b, 1886, 115) + st8(b, 1887, 116) + st8(b, 1888, 114) + st8(b, 1889, 105) + st8(b, 1890, 110) + st8(b, 1891, 103) + st8(b, 1892, 34) + st8(b, 1893, 125) + st8(b, 1894, 44) + st8(b, 1895, 34);
/// Initializes pool bytes at b+1896 (24 B): "symbol\":{\"type\":\"string\"".
fn ip_79(b:int) -> int = st8(b, 1896, 115) + st8(b, 1897, 121) + st8(b, 1898, 109) + st8(b, 1899, 98) + st8(b, 1900, 111) + st8(b, 1901, 108) + st8(b, 1902, 34) + st8(b, 1903, 58) + st8(b, 1904, 123) + st8(b, 1905, 34) + st8(b, 1906, 116) + st8(b, 1907, 121) + st8(b, 1908, 112) + st8(b, 1909, 101) + st8(b, 1910, 34) + st8(b, 1911, 58) + st8(b, 1912, 34) + st8(b, 1913, 115) + st8(b, 1914, 116) + st8(b, 1915, 114) + st8(b, 1916, 105) + st8(b, 1917, 110) + st8(b, 1918, 103) + st8(b, 1919, 34);
/// Initializes pool bytes at b+1920 (24 B): "}},\"required\":[\"file\",\"s".
fn ip_80(b:int) -> int = st8(b, 1920, 125) + st8(b, 1921, 125) + st8(b, 1922, 44) + st8(b, 1923, 34) + st8(b, 1924, 114) + st8(b, 1925, 101) + st8(b, 1926, 113) + st8(b, 1927, 117) + st8(b, 1928, 105) + st8(b, 1929, 114) + st8(b, 1930, 101) + st8(b, 1931, 100) + st8(b, 1932, 34) + st8(b, 1933, 58) + st8(b, 1934, 91) + st8(b, 1935, 34) + st8(b, 1936, 102) + st8(b, 1937, 105) + st8(b, 1938, 108) + st8(b, 1939, 101) + st8(b, 1940, 34) + st8(b, 1941, 44) + st8(b, 1942, 34) + st8(b, 1943, 115);
/// Initializes pool bytes at b+1944 (24 B): "ymbol\"]}}, | {\"name\":\"gs_i".
fn ip_81(b:int) -> int = st8(b, 1944, 121) + st8(b, 1945, 109) + st8(b, 1946, 98) + st8(b, 1947, 111) + st8(b, 1948, 108) + st8(b, 1949, 34) + st8(b, 1950, 93) + st8(b, 1951, 125) + st8(b, 1952, 125) + st8(b, 1953, 44) + st8(b, 1955, 123) + st8(b, 1956, 34) + st8(b, 1957, 110) + st8(b, 1958, 97) + st8(b, 1959, 109) + st8(b, 1960, 101) + st8(b, 1961, 34) + st8(b, 1962, 58) + st8(b, 1963, 34) + st8(b, 1964, 103) + st8(b, 1965, 115) + st8(b, 1966, 95) + st8(b, 1967, 105);
/// Initializes pool bytes at b+1968 (24 B): "ncremental_metrics\",\"des".
fn ip_82(b:int) -> int = st8(b, 1968, 110) + st8(b, 1969, 99) + st8(b, 1970, 114) + st8(b, 1971, 101) + st8(b, 1972, 109) + st8(b, 1973, 101) + st8(b, 1974, 110) + st8(b, 1975, 116) + st8(b, 1976, 97) + st8(b, 1977, 108) + st8(b, 1978, 95) + st8(b, 1979, 109) + st8(b, 1980, 101) + st8(b, 1981, 116) + st8(b, 1982, 114) + st8(b, 1983, 105) + st8(b, 1984, 99) + st8(b, 1985, 115) + st8(b, 1986, 34) + st8(b, 1987, 44) + st8(b, 1988, 34) + st8(b, 1989, 100) + st8(b, 1990, 101) + st8(b, 1991, 115);
/// Initializes pool bytes at b+1992 (24 B): "cription\":\"Run non-mutat".
fn ip_83(b:int) -> int = st8(b, 1992, 99) + st8(b, 1993, 114) + st8(b, 1994, 105) + st8(b, 1995, 112) + st8(b, 1996, 116) + st8(b, 1997, 105) + st8(b, 1998, 111) + st8(b, 1999, 110) + st8(b, 2000, 34) + st8(b, 2001, 58) + st8(b, 2002, 34) + st8(b, 2003, 82) + st8(b, 2004, 117) + st8(b, 2005, 110) + st8(b, 2006, 32) + st8(b, 2007, 110) + st8(b, 2008, 111) + st8(b, 2009, 110) + st8(b, 2010, 45) + st8(b, 2011, 109) + st8(b, 2012, 117) + st8(b, 2013, 116) + st8(b, 2014, 97) + st8(b, 2015, 116);
/// Initializes pool bytes at b+2016 (24 B): "ing incremental S1-S5 bu".
fn ip_84(b:int) -> int = st8(b, 2016, 105) + st8(b, 2017, 110) + st8(b, 2018, 103) + st8(b, 2019, 32) + st8(b, 2020, 105) + st8(b, 2021, 110) + st8(b, 2022, 99) + st8(b, 2023, 114) + st8(b, 2024, 101) + st8(b, 2025, 109) + st8(b, 2026, 101) + st8(b, 2027, 110) + st8(b, 2028, 116) + st8(b, 2029, 97) + st8(b, 2030, 108) + st8(b, 2031, 32) + st8(b, 2032, 83) + st8(b, 2033, 49) + st8(b, 2034, 45) + st8(b, 2035, 83) + st8(b, 2036, 53) + st8(b, 2037, 32) + st8(b, 2038, 98) + st8(b, 2039, 117);
/// Initializes pool bytes at b+2040 (24 B): "ild metrics into /tmp vi".
fn ip_85(b:int) -> int = st8(b, 2040, 105) + st8(b, 2041, 108) + st8(b, 2042, 100) + st8(b, 2043, 32) + st8(b, 2044, 109) + st8(b, 2045, 101) + st8(b, 2046, 116) + st8(b, 2047, 114) + st8(b, 2048, 105) + st8(b, 2049, 99) + st8(b, 2050, 115) + st8(b, 2051, 32) + st8(b, 2052, 105) + st8(b, 2053, 110) + st8(b, 2054, 116) + st8(b, 2055, 111) + st8(b, 2056, 32) + st8(b, 2057, 47) + st8(b, 2058, 116) + st8(b, 2059, 109) + st8(b, 2060, 112) + st8(b, 2061, 32) + st8(b, 2062, 118) + st8(b, 2063, 105);
/// Initializes pool bytes at b+2064 (24 B): "a scripts/gs-incremental".
fn ip_86(b:int) -> int = st8(b, 2064, 97) + st8(b, 2065, 32) + st8(b, 2066, 115) + st8(b, 2067, 99) + st8(b, 2068, 114) + st8(b, 2069, 105) + st8(b, 2070, 112) + st8(b, 2071, 116) + st8(b, 2072, 115) + st8(b, 2073, 47) + st8(b, 2074, 103) + st8(b, 2075, 115) + st8(b, 2076, 45) + st8(b, 2077, 105) + st8(b, 2078, 110) + st8(b, 2079, 99) + st8(b, 2080, 114) + st8(b, 2081, 101) + st8(b, 2082, 109) + st8(b, 2083, 101) + st8(b, 2084, 110) + st8(b, 2085, 116) + st8(b, 2086, 97) + st8(b, 2087, 108);
/// Initializes pool bytes at b+2088 (24 B): "-build.sh\",\"inputSchema\"".
fn ip_87(b:int) -> int = st8(b, 2088, 45) + st8(b, 2089, 98) + st8(b, 2090, 117) + st8(b, 2091, 105) + st8(b, 2092, 108) + st8(b, 2093, 100) + st8(b, 2094, 46) + st8(b, 2095, 115) + st8(b, 2096, 104) + st8(b, 2097, 34) + st8(b, 2098, 44) + st8(b, 2099, 34) + st8(b, 2100, 105) + st8(b, 2101, 110) + st8(b, 2102, 112) + st8(b, 2103, 117) + st8(b, 2104, 116) + st8(b, 2105, 83) + st8(b, 2106, 99) + st8(b, 2107, 104) + st8(b, 2108, 101) + st8(b, 2109, 109) + st8(b, 2110, 97) + st8(b, 2111, 34);
/// Initializes pool bytes at b+2112 (24 B): ":{\"type\":\"object\",\"prope".
fn ip_88(b:int) -> int = st8(b, 2112, 58) + st8(b, 2113, 123) + st8(b, 2114, 34) + st8(b, 2115, 116) + st8(b, 2116, 121) + st8(b, 2117, 112) + st8(b, 2118, 101) + st8(b, 2119, 34) + st8(b, 2120, 58) + st8(b, 2121, 34) + st8(b, 2122, 111) + st8(b, 2123, 98) + st8(b, 2124, 106) + st8(b, 2125, 101) + st8(b, 2126, 99) + st8(b, 2127, 116) + st8(b, 2128, 34) + st8(b, 2129, 44) + st8(b, 2130, 34) + st8(b, 2131, 112) + st8(b, 2132, 114) + st8(b, 2133, 111) + st8(b, 2134, 112) + st8(b, 2135, 101);
/// Initializes pool bytes at b+2136 (24 B): "rties\":{\"file\":{\"type\":\"".
fn ip_89(b:int) -> int = st8(b, 2136, 114) + st8(b, 2137, 116) + st8(b, 2138, 105) + st8(b, 2139, 101) + st8(b, 2140, 115) + st8(b, 2141, 34) + st8(b, 2142, 58) + st8(b, 2143, 123) + st8(b, 2144, 34) + st8(b, 2145, 102) + st8(b, 2146, 105) + st8(b, 2147, 108) + st8(b, 2148, 101) + st8(b, 2149, 34) + st8(b, 2150, 58) + st8(b, 2151, 123) + st8(b, 2152, 34) + st8(b, 2153, 116) + st8(b, 2154, 121) + st8(b, 2155, 112) + st8(b, 2156, 101) + st8(b, 2157, 34) + st8(b, 2158, 58) + st8(b, 2159, 34);
/// Initializes pool bytes at b+2160 (24 B): "string\"}},\"required\":[\"f".
fn ip_90(b:int) -> int = st8(b, 2160, 115) + st8(b, 2161, 116) + st8(b, 2162, 114) + st8(b, 2163, 105) + st8(b, 2164, 110) + st8(b, 2165, 103) + st8(b, 2166, 34) + st8(b, 2167, 125) + st8(b, 2168, 125) + st8(b, 2169, 44) + st8(b, 2170, 34) + st8(b, 2171, 114) + st8(b, 2172, 101) + st8(b, 2173, 113) + st8(b, 2174, 117) + st8(b, 2175, 105) + st8(b, 2176, 114) + st8(b, 2177, 101) + st8(b, 2178, 100) + st8(b, 2179, 34) + st8(b, 2180, 58) + st8(b, 2181, 91) + st8(b, 2182, 34) + st8(b, 2183, 102);
/// Initializes pool bytes at b+2184 (24 B): "ile\"]}}, | {\"name\":\"gs_cap".
fn ip_91(b:int) -> int = st8(b, 2184, 105) + st8(b, 2185, 108) + st8(b, 2186, 101) + st8(b, 2187, 34) + st8(b, 2188, 93) + st8(b, 2189, 125) + st8(b, 2190, 125) + st8(b, 2191, 44) + st8(b, 2193, 123) + st8(b, 2194, 34) + st8(b, 2195, 110) + st8(b, 2196, 97) + st8(b, 2197, 109) + st8(b, 2198, 101) + st8(b, 2199, 34) + st8(b, 2200, 58) + st8(b, 2201, 34) + st8(b, 2202, 103) + st8(b, 2203, 115) + st8(b, 2204, 95) + st8(b, 2205, 99) + st8(b, 2206, 97) + st8(b, 2207, 112);
/// Initializes pool bytes at b+2208 (24 B): "_policy_check\",\"descript".
fn ip_92(b:int) -> int = st8(b, 2208, 95) + st8(b, 2209, 112) + st8(b, 2210, 111) + st8(b, 2211, 108) + st8(b, 2212, 105) + st8(b, 2213, 99) + st8(b, 2214, 121) + st8(b, 2215, 95) + st8(b, 2216, 99) + st8(b, 2217, 104) + st8(b, 2218, 101) + st8(b, 2219, 99) + st8(b, 2220, 107) + st8(b, 2221, 34) + st8(b, 2222, 44) + st8(b, 2223, 34) + st8(b, 2224, 100) + st8(b, 2225, 101) + st8(b, 2226, 115) + st8(b, 2227, 99) + st8(b, 2228, 114) + st8(b, 2229, 105) + st8(b, 2230, 112) + st8(b, 2231, 116);
/// Initializes pool bytes at b+2232 (24 B): "ion\":\"Read capability ma".
fn ip_93(b:int) -> int = st8(b, 2232, 105) + st8(b, 2233, 111) + st8(b, 2234, 110) + st8(b, 2235, 34) + st8(b, 2236, 58) + st8(b, 2237, 34) + st8(b, 2238, 82) + st8(b, 2239, 101) + st8(b, 2240, 97) + st8(b, 2241, 100) + st8(b, 2242, 32) + st8(b, 2243, 99) + st8(b, 2244, 97) + st8(b, 2245, 112) + st8(b, 2246, 97) + st8(b, 2247, 98) + st8(b, 2248, 105) + st8(b, 2249, 108) + st8(b, 2250, 105) + st8(b, 2251, 116) + st8(b, 2252, 121) + st8(b, 2253, 32) + st8(b, 2254, 109) + st8(b, 2255, 97);
/// Initializes pool bytes at b+2256 (24 B): "nifest and run scripts/t".
fn ip_94(b:int) -> int = st8(b, 2256, 110) + st8(b, 2257, 105) + st8(b, 2258, 102) + st8(b, 2259, 101) + st8(b, 2260, 115) + st8(b, 2261, 116) + st8(b, 2262, 32) + st8(b, 2263, 97) + st8(b, 2264, 110) + st8(b, 2265, 100) + st8(b, 2266, 32) + st8(b, 2267, 114) + st8(b, 2268, 117) + st8(b, 2269, 110) + st8(b, 2270, 32) + st8(b, 2271, 115) + st8(b, 2272, 99) + st8(b, 2273, 114) + st8(b, 2274, 105) + st8(b, 2275, 112) + st8(b, 2276, 116) + st8(b, 2277, 115) + st8(b, 2278, 47) + st8(b, 2279, 116);
/// Initializes pool bytes at b+2280 (24 B): "est-cap-io-e2e.sh verifi".
fn ip_95(b:int) -> int = st8(b, 2280, 101) + st8(b, 2281, 115) + st8(b, 2282, 116) + st8(b, 2283, 45) + st8(b, 2284, 99) + st8(b, 2285, 97) + st8(b, 2286, 112) + st8(b, 2287, 45) + st8(b, 2288, 105) + st8(b, 2289, 111) + st8(b, 2290, 45) + st8(b, 2291, 101) + st8(b, 2292, 50) + st8(b, 2293, 101) + st8(b, 2294, 46) + st8(b, 2295, 115) + st8(b, 2296, 104) + st8(b, 2297, 32) + st8(b, 2298, 118) + st8(b, 2299, 101) + st8(b, 2300, 114) + st8(b, 2301, 105) + st8(b, 2302, 102) + st8(b, 2303, 105);
/// Initializes pool bytes at b+2304 (24 B): "cation (allowlist paths ".
fn ip_96(b:int) -> int = st8(b, 2304, 99) + st8(b, 2305, 97) + st8(b, 2306, 116) + st8(b, 2307, 105) + st8(b, 2308, 111) + st8(b, 2309, 110) + st8(b, 2310, 32) + st8(b, 2311, 40) + st8(b, 2312, 97) + st8(b, 2313, 108) + st8(b, 2314, 108) + st8(b, 2315, 111) + st8(b, 2316, 119) + st8(b, 2317, 108) + st8(b, 2318, 105) + st8(b, 2319, 115) + st8(b, 2320, 116) + st8(b, 2321, 32) + st8(b, 2322, 112) + st8(b, 2323, 97) + st8(b, 2324, 116) + st8(b, 2325, 104) + st8(b, 2326, 115) + st8(b, 2327, 32);
/// Initializes pool bytes at b+2328 (24 B): "only)\",\"inputSchema\":{\"t".
fn ip_97(b:int) -> int = st8(b, 2328, 111) + st8(b, 2329, 110) + st8(b, 2330, 108) + st8(b, 2331, 121) + st8(b, 2332, 41) + st8(b, 2333, 34) + st8(b, 2334, 44) + st8(b, 2335, 34) + st8(b, 2336, 105) + st8(b, 2337, 110) + st8(b, 2338, 112) + st8(b, 2339, 117) + st8(b, 2340, 116) + st8(b, 2341, 83) + st8(b, 2342, 99) + st8(b, 2343, 104) + st8(b, 2344, 101) + st8(b, 2345, 109) + st8(b, 2346, 97) + st8(b, 2347, 34) + st8(b, 2348, 58) + st8(b, 2349, 123) + st8(b, 2350, 34) + st8(b, 2351, 116);
/// Initializes pool bytes at b+2352 (24 B): "ype\":\"object\",\"propertie".
fn ip_98(b:int) -> int = st8(b, 2352, 121) + st8(b, 2353, 112) + st8(b, 2354, 101) + st8(b, 2355, 34) + st8(b, 2356, 58) + st8(b, 2357, 34) + st8(b, 2358, 111) + st8(b, 2359, 98) + st8(b, 2360, 106) + st8(b, 2361, 101) + st8(b, 2362, 99) + st8(b, 2363, 116) + st8(b, 2364, 34) + st8(b, 2365, 44) + st8(b, 2366, 34) + st8(b, 2367, 112) + st8(b, 2368, 114) + st8(b, 2369, 111) + st8(b, 2370, 112) + st8(b, 2371, 101) + st8(b, 2372, 114) + st8(b, 2373, 116) + st8(b, 2374, 105) + st8(b, 2375, 101);
/// Initializes pool bytes at b+2376 (24 B): "s\":{\"manifest\":{\"type\":\"".
fn ip_99(b:int) -> int = st8(b, 2376, 115) + st8(b, 2377, 34) + st8(b, 2378, 58) + st8(b, 2379, 123) + st8(b, 2380, 34) + st8(b, 2381, 109) + st8(b, 2382, 97) + st8(b, 2383, 110) + st8(b, 2384, 105) + st8(b, 2385, 102) + st8(b, 2386, 101) + st8(b, 2387, 115) + st8(b, 2388, 116) + st8(b, 2389, 34) + st8(b, 2390, 58) + st8(b, 2391, 123) + st8(b, 2392, 34) + st8(b, 2393, 116) + st8(b, 2394, 121) + st8(b, 2395, 112) + st8(b, 2396, 101) + st8(b, 2397, 34) + st8(b, 2398, 58) + st8(b, 2399, 34);
/// Initializes pool bytes at b+2400 (24 B): "string\"}}}} | ]}}\n | gs_list".
fn ip_100(b:int) -> int = st8(b, 2400, 115) + st8(b, 2401, 116) + st8(b, 2402, 114) + st8(b, 2403, 105) + st8(b, 2404, 110) + st8(b, 2405, 103) + st8(b, 2406, 34) + st8(b, 2407, 125) + st8(b, 2408, 125) + st8(b, 2409, 125) + st8(b, 2410, 125) + st8(b, 2412, 93) + st8(b, 2413, 125) + st8(b, 2414, 125) + st8(b, 2415, 10) + st8(b, 2417, 103) + st8(b, 2418, 115) + st8(b, 2419, 95) + st8(b, 2420, 108) + st8(b, 2421, 105) + st8(b, 2422, 115) + st8(b, 2423, 116);
/// Initializes pool bytes at b+2424 (24 B): "_apps | gs_arena_bench | gs_".
fn ip_101(b:int) -> int = st8(b, 2424, 95) + st8(b, 2425, 97) + st8(b, 2426, 112) + st8(b, 2427, 112) + st8(b, 2428, 115) + st8(b, 2430, 103) + st8(b, 2431, 115) + st8(b, 2432, 95) + st8(b, 2433, 97) + st8(b, 2434, 114) + st8(b, 2435, 101) + st8(b, 2436, 110) + st8(b, 2437, 97) + st8(b, 2438, 95) + st8(b, 2439, 98) + st8(b, 2440, 101) + st8(b, 2441, 110) + st8(b, 2442, 99) + st8(b, 2443, 104) + st8(b, 2445, 103) + st8(b, 2446, 115) + st8(b, 2447, 95);
/// Initializes pool bytes at b+2448 (24 B): "std_dedup_index | gs_zero_".
fn ip_102(b:int) -> int = st8(b, 2448, 115) + st8(b, 2449, 116) + st8(b, 2450, 100) + st8(b, 2451, 95) + st8(b, 2452, 100) + st8(b, 2453, 101) + st8(b, 2454, 100) + st8(b, 2455, 117) + st8(b, 2456, 112) + st8(b, 2457, 95) + st8(b, 2458, 105) + st8(b, 2459, 110) + st8(b, 2460, 100) + st8(b, 2461, 101) + st8(b, 2462, 120) + st8(b, 2464, 103) + st8(b, 2465, 115) + st8(b, 2466, 95) + st8(b, 2467, 122) + st8(b, 2468, 101) + st8(b, 2469, 114) + st8(b, 2470, 111) + st8(b, 2471, 95);
/// Initializes pool bytes at b+2472 (24 B): "node_status | gs_doctor | gs".
fn ip_103(b:int) -> int = st8(b, 2472, 110) + st8(b, 2473, 111) + st8(b, 2474, 100) + st8(b, 2475, 101) + st8(b, 2476, 95) + st8(b, 2477, 115) + st8(b, 2478, 116) + st8(b, 2479, 97) + st8(b, 2480, 116) + st8(b, 2481, 117) + st8(b, 2482, 115) + st8(b, 2484, 103) + st8(b, 2485, 115) + st8(b, 2486, 95) + st8(b, 2487, 100) + st8(b, 2488, 111) + st8(b, 2489, 99) + st8(b, 2490, 116) + st8(b, 2491, 111) + st8(b, 2492, 114) + st8(b, 2494, 103) + st8(b, 2495, 115);
/// Initializes pool bytes at b+2496 (23 B): "_verify | gs_query_symbol".
fn ip_104(b:int) -> int = st8(b, 2496, 95) + st8(b, 2497, 118) + st8(b, 2498, 101) + st8(b, 2499, 114) + st8(b, 2500, 105) + st8(b, 2501, 102) + st8(b, 2502, 121) + st8(b, 2504, 103) + st8(b, 2505, 115) + st8(b, 2506, 95) + st8(b, 2507, 113) + st8(b, 2508, 117) + st8(b, 2509, 101) + st8(b, 2510, 114) + st8(b, 2511, 121) + st8(b, 2512, 95) + st8(b, 2513, 115) + st8(b, 2514, 121) + st8(b, 2515, 109) + st8(b, 2516, 98) + st8(b, 2517, 111) + st8(b, 2518, 108);
/// Initializes pool bytes at b+2520 (24 B): "gs_incremental_metrics | g".
fn ip_105(b:int) -> int = st8(b, 2520, 103) + st8(b, 2521, 115) + st8(b, 2522, 95) + st8(b, 2523, 105) + st8(b, 2524, 110) + st8(b, 2525, 99) + st8(b, 2526, 114) + st8(b, 2527, 101) + st8(b, 2528, 109) + st8(b, 2529, 101) + st8(b, 2530, 110) + st8(b, 2531, 116) + st8(b, 2532, 97) + st8(b, 2533, 108) + st8(b, 2534, 95) + st8(b, 2535, 109) + st8(b, 2536, 101) + st8(b, 2537, 116) + st8(b, 2538, 114) + st8(b, 2539, 105) + st8(b, 2540, 99) + st8(b, 2541, 115) + st8(b, 2543, 103);
/// Initializes pool bytes at b+2544 (24 B): "s_cap_policy_check | apps/".
fn ip_106(b:int) -> int = st8(b, 2544, 115) + st8(b, 2545, 95) + st8(b, 2546, 99) + st8(b, 2547, 97) + st8(b, 2548, 112) + st8(b, 2549, 95) + st8(b, 2550, 112) + st8(b, 2551, 111) + st8(b, 2552, 108) + st8(b, 2553, 105) + st8(b, 2554, 99) + st8(b, 2555, 121) + st8(b, 2556, 95) + st8(b, 2557, 99) + st8(b, 2558, 104) + st8(b, 2559, 101) + st8(b, 2560, 99) + st8(b, 2561, 107) + st8(b, 2563, 97) + st8(b, 2564, 112) + st8(b, 2565, 112) + st8(b, 2566, 115) + st8(b, 2567, 47);
/// Initializes pool bytes at b+2568 (24 B): "pure-gs/manifest.json | ..".
fn ip_107(b:int) -> int = st8(b, 2568, 112) + st8(b, 2569, 117) + st8(b, 2570, 114) + st8(b, 2571, 101) + st8(b, 2572, 45) + st8(b, 2573, 103) + st8(b, 2574, 115) + st8(b, 2575, 47) + st8(b, 2576, 109) + st8(b, 2577, 97) + st8(b, 2578, 110) + st8(b, 2579, 105) + st8(b, 2580, 102) + st8(b, 2581, 101) + st8(b, 2582, 115) + st8(b, 2583, 116) + st8(b, 2584, 46) + st8(b, 2585, 106) + st8(b, 2586, 115) + st8(b, 2587, 111) + st8(b, 2588, 110) + st8(b, 2590, 46) + st8(b, 2591, 46);
/// Initializes pool bytes at b+2592 (24 B): "/../apps/pure-gs/manifes".
fn ip_108(b:int) -> int = st8(b, 2592, 47) + st8(b, 2593, 46) + st8(b, 2594, 46) + st8(b, 2595, 47) + st8(b, 2596, 97) + st8(b, 2597, 112) + st8(b, 2598, 112) + st8(b, 2599, 115) + st8(b, 2600, 47) + st8(b, 2601, 112) + st8(b, 2602, 117) + st8(b, 2603, 114) + st8(b, 2604, 101) + st8(b, 2605, 45) + st8(b, 2606, 103) + st8(b, 2607, 115) + st8(b, 2608, 47) + st8(b, 2609, 109) + st8(b, 2610, 97) + st8(b, 2611, 110) + st8(b, 2612, 105) + st8(b, 2613, 102) + st8(b, 2614, 101) + st8(b, 2615, 115);
/// Initializes pool bytes at b+2616 (24 B): "t.json | apps/pure-gs/mani".
fn ip_109(b:int) -> int = st8(b, 2616, 116) + st8(b, 2617, 46) + st8(b, 2618, 106) + st8(b, 2619, 115) + st8(b, 2620, 111) + st8(b, 2621, 110) + st8(b, 2623, 97) + st8(b, 2624, 112) + st8(b, 2625, 112) + st8(b, 2626, 115) + st8(b, 2627, 47) + st8(b, 2628, 112) + st8(b, 2629, 117) + st8(b, 2630, 114) + st8(b, 2631, 101) + st8(b, 2632, 45) + st8(b, 2633, 103) + st8(b, 2634, 115) + st8(b, 2635, 47) + st8(b, 2636, 109) + st8(b, 2637, 97) + st8(b, 2638, 110) + st8(b, 2639, 105);
/// Initializes pool bytes at b+2640 (24 B): "fest.json not found | docs".
fn ip_110(b:int) -> int = st8(b, 2640, 102) + st8(b, 2641, 101) + st8(b, 2642, 115) + st8(b, 2643, 116) + st8(b, 2644, 46) + st8(b, 2645, 106) + st8(b, 2646, 115) + st8(b, 2647, 111) + st8(b, 2648, 110) + st8(b, 2649, 32) + st8(b, 2650, 110) + st8(b, 2651, 111) + st8(b, 2652, 116) + st8(b, 2653, 32) + st8(b, 2654, 102) + st8(b, 2655, 111) + st8(b, 2656, 117) + st8(b, 2657, 110) + st8(b, 2658, 100) + st8(b, 2660, 100) + st8(b, 2661, 111) + st8(b, 2662, 99) + st8(b, 2663, 115);
/// Initializes pool bytes at b+2664 (24 B): "/AGENTIC_ARENA_RESULTS.m".
fn ip_111(b:int) -> int = st8(b, 2664, 47) + st8(b, 2665, 65) + st8(b, 2666, 71) + st8(b, 2667, 69) + st8(b, 2668, 78) + st8(b, 2669, 84) + st8(b, 2670, 73) + st8(b, 2671, 67) + st8(b, 2672, 95) + st8(b, 2673, 65) + st8(b, 2674, 82) + st8(b, 2675, 69) + st8(b, 2676, 78) + st8(b, 2677, 65) + st8(b, 2678, 95) + st8(b, 2679, 82) + st8(b, 2680, 69) + st8(b, 2681, 83) + st8(b, 2682, 85) + st8(b, 2683, 76) + st8(b, 2684, 84) + st8(b, 2685, 83) + st8(b, 2686, 46) + st8(b, 2687, 109);
/// Initializes pool bytes at b+2688 (24 B): "d | ../../docs/AGENTIC_ARE".
fn ip_112(b:int) -> int = st8(b, 2688, 100) + st8(b, 2690, 46) + st8(b, 2691, 46) + st8(b, 2692, 47) + st8(b, 2693, 46) + st8(b, 2694, 46) + st8(b, 2695, 47) + st8(b, 2696, 100) + st8(b, 2697, 111) + st8(b, 2698, 99) + st8(b, 2699, 115) + st8(b, 2700, 47) + st8(b, 2701, 65) + st8(b, 2702, 71) + st8(b, 2703, 69) + st8(b, 2704, 78) + st8(b, 2705, 84) + st8(b, 2706, 73) + st8(b, 2707, 67) + st8(b, 2708, 95) + st8(b, 2709, 65) + st8(b, 2710, 82) + st8(b, 2711, 69);
/// Initializes pool bytes at b+2712 (24 B): "NA_RESULTS.md | docs/AGENT".
fn ip_113(b:int) -> int = bslice_put_u64_le_ret(b, 2712, 5500394077102752078)+st8(b,2720,84)+st8(b,2721,83)+st8(b,2722,46)+st8(b,2723,109)+st8(b,2724,100) + bslice_put_u64_le_ret(b, 2726, 4992030384018648932)+st8(b,2734,78)+st8(b,2735,84);
/// Initializes pool bytes at b+2736 (24 B): "IC_ARENA_RESULTS.md not ".
fn ip_114(b:int) -> int = bslice_put_u64_le_ret(b, 2736, 4705774880235144009)+bslice_put_u64_le_ret(b, 2744, 6004508132544696927)+bslice_put_u64_le_ret(b, 2752, 2338616625292668206);
/// Initializes pool bytes at b+2760 (24 B): "found | evolution/std-sema".
fn ip_115(b:int) -> int = st8(b, 2760, 102) + st8(b, 2761, 111) + st8(b, 2762, 117) + st8(b, 2763, 110) + st8(b, 2764, 100) + bslice_put_u64_le_ret(b, 2766, 8028075858443859557)+bslice_put_u64_le_ret(b, 2774, 7310236529626132334)+st8(b,2782,109)+st8(b,2783,97);
/// Initializes pool bytes at b+2784 (24 B): "ntic-index.tsv | ../../evo".
fn ip_116(b:int) -> int = bslice_put_u64_le_ret(b, 2784, 7236837294893266030)+st8(b,2792,101)+st8(b,2793,120)+st8(b,2794,46)+st8(b,2795,116)+st8(b,2796,115)+st8(b,2797,118) + bslice_put_u64_le_ret(b, 2799, 8531276944513117742)+st8(b,2807,111);
/// Initializes pool bytes at b+2808 (24 B): "lution/std-semantic-inde".
fn ip_117(b:int) -> int = bslice_put_u64_le_ret(b, 2808, 8299974063056778604)+bslice_put_u64_le_ret(b, 2816, 7953758699404485748)+bslice_put_u64_le_ret(b, 2824, 7306085893513898356);
/// Initializes pool bytes at b+2832 (24 B): "x.tsv | evolution/std-sema".
fn ip_118(b:int) -> int = st8(b, 2832, 120) + st8(b, 2833, 46) + st8(b, 2834, 116) + st8(b, 2835, 115) + st8(b, 2836, 118) + bslice_put_u64_le_ret(b, 2838, 8028075858443859557)+bslice_put_u64_le_ret(b, 2846, 7310236529626132334)+st8(b,2854,109)+st8(b,2855,97);
/// Initializes pool bytes at b+2856 (24 B): "ntic-index.tsv not found".
fn ip_119(b:int) -> int = bslice_put_u64_le_ret(b, 2856, 7236837294893266030)+bslice_put_u64_le_ret(b, 2864, 7935472781669333093)+bslice_put_u64_le_ret(b, 2872, 7236850772546188399);
/// Initializes pool bytes at b+2881 (23 B): "/bin/sh | scripts/gs-doct".
fn ip_120(b:int) -> int = st8(b, 2881, 47) + st8(b, 2882, 98) + st8(b, 2883, 105) + st8(b, 2884, 110) + st8(b, 2885, 47) + st8(b, 2886, 115) + st8(b, 2887, 104) + bslice_put_u64_le_ret(b, 2889, 3419204568258601843)+st8(b,2897,103)+st8(b,2898,115)+st8(b,2899,45)+st8(b,2900,100)+st8(b,2901,111)+st8(b,2902,99)+st8(b,2903,116);
/// Initializes pool bytes at b+2904 (24 B): "or.sh | scripts/gs-release".
fn ip_121(b:int) -> int = st8(b, 2904, 111) + st8(b, 2905, 114) + st8(b, 2906, 46) + st8(b, 2907, 115) + st8(b, 2908, 104) + bslice_put_u64_le_ret(b, 2910, 3419204568258601843)+bslice_put_u64_le_ret(b, 2918, 7018134777289864039)+st8(b,2926,115)+st8(b,2927,101);
/// Initializes pool bytes at b+2928 (24 B): "-check.sh | scripts/gs-que".
fn ip_122(b:int) -> int = bslice_put_u64_le_ret(b, 2928, 8299689237937677101)+st8(b,2936,104) + bslice_put_u64_le_ret(b, 2938, 3419204568258601843)+st8(b,2946,103)+st8(b,2947,115)+st8(b,2948,45)+st8(b,2949,113)+st8(b,2950,117)+st8(b,2951,101);
/// Initializes pool bytes at b+2952 (24 B): "ry.sh | scripts/gs-increme".
fn ip_123(b:int) -> int = st8(b, 2952, 114) + st8(b, 2953, 121) + st8(b, 2954, 46) + st8(b, 2955, 115) + st8(b, 2956, 104) + bslice_put_u64_le_ret(b, 2958, 3419204568258601843)+bslice_put_u64_le_ret(b, 2966, 7310014471037875047)+st8(b,2974,109)+st8(b,2975,101);
/// Initializes pool bytes at b+2976 (24 B): "ntal-build.sh | /tmp/gs-mc".
fn ip_124(b:int) -> int = bslice_put_u64_le_ret(b, 2976, 7599087893488956526)+st8(b,2984,108)+st8(b,2985,100)+st8(b,2986,46)+st8(b,2987,115)+st8(b,2988,104) + bslice_put_u64_le_ret(b, 2990, 3275074807475827759)+st8(b,2998,109)+st8(b,2999,99);
/// Initializes pool bytes at b+3000 (24 B): "p-inc-out.elf | --cache-di".
fn ip_125(b:int) -> int = bslice_put_u64_le_ret(b, 3000, 8462032129929850224)+st8(b,3008,116)+st8(b,3009,46)+st8(b,3010,101)+st8(b,3011,108)+st8(b,3012,102) + bslice_put_u64_le_ret(b, 3014, 3271135480399473965)+st8(b,3022,100)+st8(b,3023,105);
/// Initializes pool bytes at b+3024 (23 B): "r | /tmp/gs-mcp-inc-cache".
fn ip_126(b:int) -> int = st8(b, 3024, 114) + bslice_put_u64_le_ret(b, 3026, 3275074807475827759)+bslice_put_u64_le_ret(b, 3034, 3270579152414073709)+st8(b,3042,99)+st8(b,3043,97)+st8(b,3044,99)+st8(b,3045,104)+st8(b,3046,101);
/// Initializes pool bytes at b+3048 (24 B): "--metrics | scripts/test-c".
fn ip_127(b:int) -> int = bslice_put_u64_le_ret(b, 3048, 7163382526552911149)+st8(b,3056,115) + bslice_put_u64_le_ret(b, 3058, 3419204568258601843)+st8(b,3066,116)+st8(b,3067,101)+st8(b,3068,115)+st8(b,3069,116)+st8(b,3070,45)+st8(b,3071,99);
/// Initializes pool bytes at b+3072 (24 B): "ap-io-e2e.sh | examples/ca".
fn ip_128(b:int) -> int = bslice_put_u64_le_ret(b, 3072, 3631358631073378401)+st8(b,3080,101)+st8(b,3081,46)+st8(b,3082,115)+st8(b,3083,104) + bslice_put_u64_le_ret(b, 3085, 8315171517136730213)+st8(b,3093,47)+st8(b,3094,99)+st8(b,3095,97);
/// Initializes pool bytes at b+3096 (24 B): "p-io-service/manifest.js".
fn ip_129(b:int) -> int = bslice_put_u64_le_ret(b, 3096, 8243121331951447408)+bslice_put_u64_le_ret(b, 3104, 7953758467244910966)+bslice_put_u64_le_ret(b, 3112, 8316510739580151401);
/// Initializes pool bytes at b+3120 (24 B): "on | apps/pure-gs/ | std/ | ex".
fn ip_130(b:int) -> int = st8(b, 3120, 111) + st8(b, 3121, 110) + bslice_put_u64_le_ret(b, 3123, 8247621641701453921)+st8(b,3131,101)+st8(b,3132,45)+st8(b,3133,103)+st8(b,3134,115)+st8(b,3135,47) + st8(b, 3137, 115) + st8(b, 3138, 116) + st8(b, 3139, 100) + st8(b, 3140, 47) + st8(b, 3142, 101) + st8(b, 3143, 120);
/// Initializes pool bytes at b+3144 (24 B): "amples/ | .mjs | scripts | src".
fn ip_131(b:int) -> int = st8(b, 3144, 97) + st8(b, 3145, 109) + st8(b, 3146, 112) + st8(b, 3147, 108) + st8(b, 3148, 101) + st8(b, 3149, 115) + st8(b, 3150, 47) + st8(b, 3152, 46) + st8(b, 3153, 109) + st8(b, 3154, 106) + st8(b, 3155, 115) + st8(b, 3157, 115) + st8(b, 3158, 99) + st8(b, 3159, 114) + st8(b, 3160, 105) + st8(b, 3161, 112) + st8(b, 3162, 116) + st8(b, 3163, 115) + st8(b, 3165, 115) + st8(b, 3166, 114) + st8(b, 3167, 99);
/// Initializes pool bytes at b+3169 (23 B): "legacy-archive | selfhost".
fn ip_132(b:int) -> int = bslice_put_u64_le_ret(b, 3169, 7002386463373878636)+st8(b,3177,114)+st8(b,3178,99)+st8(b,3179,104)+st8(b,3180,105)+st8(b,3181,118)+st8(b,3182,101) + bslice_put_u64_le_ret(b, 3184, 8391173024907027827);
/// Initializes pool bytes at b+3192 (24 B): "-pure-gs/gen/native-sour".
fn ip_133(b:int) -> int = bslice_put_u64_le_ret(b, 3192, 8315665150698156077)+bslice_put_u64_le_ret(b, 3200, 8386105131135231791)+bslice_put_u64_le_ret(b, 3208, 8247620833072477801);
/// Initializes pool bytes at b+3216 (24 B): "ce-inventory-builder-lin".
fn ip_134(b:int) -> int = bslice_put_u64_le_ret(b, 3216, 7954894533402912099)+bslice_put_u64_le_ret(b, 3224, 7599087893708173172)+bslice_put_u64_le_ret(b, 3232, 7956009159175267436);
/// Initializes pool bytes at b+3240 (24 B): "ux.elf | selfhost-pure-gs/".
fn ip_135(b:int) -> int = st8(b, 3240, 117) + st8(b, 3241, 120) + st8(b, 3242, 46) + st8(b, 3243, 101) + st8(b, 3244, 108) + st8(b, 3245, 102) + bslice_put_u64_le_ret(b, 3247, 8391173024907027827)+bslice_put_u64_le_ret(b, 3255, 8315665150698156077)+st8(b,3263,47);
/// Initializes pool bytes at b+3264 (24 B): "gen/native-source-invent".
fn ip_136(b:int) -> int = bslice_put_u64_le_ret(b, 3264, 7598805597150930279)+bslice_put_u64_le_ret(b, 3272, 7165919078634055030)+bslice_put_u64_le_ret(b, 3280, 8389754715170745701);
/// Initializes pool bytes at b+3288 (24 B): "ory-resolver-linux.elf | s".
fn ip_137(b:int) -> int = bslice_put_u64_le_ret(b, 3288, 8030874101595337327)+bslice_put_u64_le_ret(b, 3296, 7956009159175272044)+st8(b,3304,117)+st8(b,3305,120)+st8(b,3306,46)+st8(b,3307,101)+st8(b,3308,108)+st8(b,3309,102) + st8(b, 3311, 115);
/// Initializes pool bytes at b+3312 (24 B): "elfhost-pure-gs/gen/nati".
fn ip_138(b:int) -> int = bslice_put_u64_le_ret(b, 3312, 3275369751335300197)+bslice_put_u64_le_ret(b, 3320, 3419189986777527664)+bslice_put_u64_le_ret(b, 3328, 7598805597150930279);
/// Initializes pool bytes at b+3336 (24 B): "ve-record-projector-linu".
fn ip_139(b:int) -> int = bslice_put_u64_le_ret(b, 3336, 8245918730097091958)+bslice_put_u64_le_ret(b, 3344, 7162247809296510308)+bslice_put_u64_le_ret(b, 3352, 8461816663215599476);
/// Initializes pool bytes at b+3360 (24 B): "x.elf | selfhost-pure-gs/g".
fn ip_140(b:int) -> int = st8(b, 3360, 120) + st8(b, 3361, 46) + st8(b, 3362, 101) + st8(b, 3363, 108) + st8(b, 3364, 102) + bslice_put_u64_le_ret(b, 3366, 8391173024907027827)+bslice_put_u64_le_ret(b, 3374, 8315665150698156077)+st8(b,3382,47)+st8(b,3383,103);
/// Initializes pool bytes at b+3384 (24 B): "en/native-record-emitter".
fn ip_141(b:int) -> int = bslice_put_u64_le_ret(b, 3384, 8532478930839367269)+bslice_put_u64_le_ret(b, 3392, 7237970023832235365)+bslice_put_u64_le_ret(b, 3400, 8243122736305366317);
/// Initializes pool bytes at b+3408 (24 B): "-linux.elf | selfhost-pure".
fn ip_142(b:int) -> int = bslice_put_u64_le_ret(b, 3408, 7290897292518321197)+st8(b,3416,108)+st8(b,3417,102) + bslice_put_u64_le_ret(b, 3419, 8391173024907027827)+st8(b,3427,45)+st8(b,3428,112)+st8(b,3429,117)+st8(b,3430,114)+st8(b,3431,101);
/// Initializes pool bytes at b+3432 (24 B): "-gs/gen/native-record-el".
fn ip_143(b:int) -> int = bslice_put_u64_le_ret(b, 3432, 3417780661072914221)+bslice_put_u64_le_ret(b, 3440, 8227343653525545326)+bslice_put_u64_le_ret(b, 3448, 7810699038183875429);
/// Initializes pool bytes at b+3456 (24 B): "f-linker-linux.elf | std_s".
fn ip_144(b:int) -> int = bslice_put_u64_le_ret(b, 3456, 8243112814930832742)+bslice_put_u64_le_ret(b, 3464, 7290897292518321197)+st8(b,3472,108)+st8(b,3473,102) + st8(b, 3475, 115) + st8(b, 3476, 116) + st8(b, 3477, 100) + st8(b, 3478, 95) + st8(b, 3479, 115);
/// Initializes pool bytes at b+3480 (24 B): "emantic_index: total= |  u".
fn ip_145(b:int) -> int = bslice_put_u64_le_ret(b, 3480, 6873453405086510437)+bslice_put_u64_le_ret(b, 3488, 8367752396425948777)+st8(b,3496,111)+st8(b,3497,116)+st8(b,3498,97)+st8(b,3499,108)+st8(b,3500,61) + st8(b, 3502, 32) + st8(b, 3503, 117);
/// Initializes pool bytes at b+3504 (24 B): "nique= |  duplicates= |  sou".
fn ip_146(b:int) -> int = st8(b, 3504, 110) + st8(b, 3505, 105) + st8(b, 3506, 113) + st8(b, 3507, 117) + st8(b, 3508, 101) + st8(b, 3509, 61) + bslice_put_u64_le_ret(b, 3511, 7017568558837490720)+st8(b,3519,116)+st8(b,3520,101)+st8(b,3521,115)+st8(b,3522,61) + st8(b, 3524, 32) + st8(b, 3525, 115) + st8(b, 3526, 111) + st8(b, 3527, 117);
/// Initializes pool bytes at b+3528 (24 B): "rce=evolution/std-semant".
fn ip_147(b:int) -> int = bslice_put_u64_le_ret(b, 3528, 7813594055704929138)+bslice_put_u64_le_ret(b, 3536, 8391102682083456117)+bslice_put_u64_le_ret(b, 3544, 8389750278319189348);
/// Initializes pool bytes at b+3552 (24 B): "ic-index.tsv | zero_node_s".
fn ip_148(b:int) -> int = bslice_put_u64_le_ret(b, 3552, 8675450682572890985)+st8(b,3560,46)+st8(b,3561,116)+st8(b,3562,115)+st8(b,3563,118) + bslice_put_u64_le_ret(b, 3565, 7237124482378392954)+st8(b,3573,101)+st8(b,3574,95)+st8(b,3575,115);
/// Initializes pool bytes at b+3576 (24 B): "tatus: active_scripts_mj".
fn ip_149(b:int) -> int = bslice_put_u64_le_ret(b, 3576, 6998658088499962228)+bslice_put_u64_le_ret(b, 3584, 7166176321459549283)+bslice_put_u64_le_ret(b, 3592, 7668890689961224562);
/// Initializes pool bytes at b+3600 (24 B): "s= |  src_mjs= |  s1_s5_foun".
fn ip_150(b:int) -> int = st8(b, 3600, 115) + st8(b, 3601, 61) + bslice_put_u64_le_ret(b, 3603, 8316579918350807840)+st8(b,3611,61) + bslice_put_u64_le_ret(b, 3613, 7376673484290749216)+st8(b,3621,111)+st8(b,3622,117)+st8(b,3623,110);
/// Initializes pool bytes at b+3624 (18 B): "d= | /5 s1_s5_bytes=".
fn ip_151(b:int) -> int = st8(b, 3624, 100) + st8(b, 3625, 61) + bslice_put_u64_le_ret(b, 3627, 3851526772321432879)+st8(b,3635,95)+st8(b,3636,98)+st8(b,3637,121)+st8(b,3638,116)+st8(b,3639,101)+st8(b,3640,115)+st8(b,3641,61);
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
fn cn_0(b:int) -> int = bslice_put_u64_le_ret(b, 393216, 2478507435164334892)+bslice_put_u64_le_ret(b, 393224, 2478224895157346874)+bslice_put_u64_le_ret(b, 393232, 7598244868600898092);
/// Initializes pool bytes at b+393240 (24 B): "ption\":\"Canonical build ".
fn cn_1(b:int) -> int = bslice_put_u64_le_ret(b, 393240, 2466321603649696880)+bslice_put_u64_le_ret(b, 393248, 7017568567410188611)+bslice_put_u64_le_ret(b, 393256, 2334109707081490540);
/// Initializes pool bytes at b+393264 (24 B): "command (read-only MCP g".
fn cn_2(b:int) -> int = bslice_put_u64_le_ret(b, 393264, 2334111871611531107)+bslice_put_u64_le_ret(b, 393272, 7957628975740973608)+bslice_put_u64_le_ret(b, 393280, 7431027635148323180);
/// Initializes pool bytes at b+393288 (24 B): "uard)\",\"inputSchema\":{\"t".
fn cn_3(b:int) -> int = bslice_put_u64_le_ret(b, 393288, 2462380657439039861)+bslice_put_u64_le_ret(b, 393296, 7521947562290474601)+bslice_put_u64_le_ret(b, 393304, 8368386547222932837);
/// Initializes pool bytes at b+393312 (24 B): "ype\":\"object\",\"propertie".
fn cn_4(b:int) -> int = bslice_put_u64_le_ret(b, 393312, 7092925571212341369)+bslice_put_u64_le_ret(b, 393320, 8080069207949272426)+bslice_put_u64_le_ret(b, 393328, 7307499905062301554);
/// Initializes pool bytes at b+393336 (24 B): "s\":{\"file\":{\"type\":\"stri".
fn cn_5(b:int) -> int = bslice_put_u64_le_ret(b, 393336, 7811887326933164659)+bslice_put_u64_le_ret(b, 393344, 8104636695875035749)+bslice_put_u64_le_ret(b, 393352, 7598263559171744357);
/// Initializes pool bytes at b+393360 (24 B): "ng\"}}}},{\"name\":\"run\",\"d".
fn cn_6(b:int) -> int = bslice_put_u64_le_ret(b, 393360, 3205856487681451886)+bslice_put_u64_le_ret(b, 393368, 4189022123868430971)+bslice_put_u64_le_ret(b, 393376, 7215378079394656802);
/// Initializes pool bytes at b+393384 (24 B): "escription\":\"Canonical r".
fn cn_7(b:int) -> int = bslice_put_u64_le_ret(b, 393384, 7598822069473866597)+bslice_put_u64_le_ret(b, 393392, 7953712231196290671)+bslice_put_u64_le_ret(b, 393400, 8223692085114007151);
/// Initializes pool bytes at b+393408 (24 B): "un command (read-only MC".
fn cn_8(b:int) -> int = bslice_put_u64_le_ret(b, 393408, 7020387719312338549)+bslice_put_u64_le_ret(b, 393416, 7233174017507615854)+bslice_put_u64_le_ret(b, 393424, 4849568079630200621);
/// Initializes pool bytes at b+393432 (24 B): "P guard)\",\"inputSchema\":".
fn cn_9(b:int) -> int = bslice_put_u64_le_ret(b, 393432, 2982634616133197904)+bslice_put_u64_le_ret(b, 393440, 8391737100187348002)+bslice_put_u64_le_ret(b, 393448, 4189017725888652115);
/// Initializes pool bytes at b+393456 (24 B): "{\"type\":\"object\",\"proper".
fn cn_10(b:int) -> int = bslice_put_u64_le_ret(b, 393456, 4189022137156379259)+bslice_put_u64_le_ret(b, 393464, 2482718581815668514)+bslice_put_u64_le_ret(b, 393472, 8243118316935193132);
/// Initializes pool bytes at b+393480 (24 B): "ties\":{\"file\":{\"type\":\"s".
fn cn_11(b:int) -> int = bslice_put_u64_le_ret(b, 393480, 2484643539064285556)+bslice_put_u64_le_ret(b, 393488, 2484643538829863270)+bslice_put_u64_le_ret(b, 393496, 8296257382975043956);
/// Initializes pool bytes at b+393504 (24 B): "tring\"}}}},{\"name\":\"test".
fn cn_12(b:int) -> int = bslice_put_u64_le_ret(b, 393504, 9042421454459204212)+bslice_put_u64_le_ret(b, 393512, 7881701917249535357)+bslice_put_u64_le_ret(b, 393520, 8391162080186212965);
/// Initializes pool bytes at b+393528 (24 B): "\",\"description\":\"Canonic".
fn cn_13(b:int) -> int = bslice_put_u64_le_ret(b, 393528, 8242558622326991906)+bslice_put_u64_le_ret(b, 393536, 4189032028197646441)+bslice_put_u64_le_ret(b, 393544, 7163378107181777698);
/// Initializes pool bytes at b+393552 (24 B): "al test command (read-on".
fn cn_14(b:int) -> int = bslice_put_u64_le_ret(b, 393552, 2338620986089303137)+bslice_put_u64_le_ret(b, 393560, 2334111871611531107)+bslice_put_u64_le_ret(b, 393568, 7957628975740973608);
/// Initializes pool bytes at b+393576 (24 B): "ly MCP guard)\",\"inputSch".
fn cn_15(b:int) -> int = bslice_put_u64_le_ret(b, 393576, 7431027635148323180)+bslice_put_u64_le_ret(b, 393584, 2462380657439039861)+bslice_put_u64_le_ret(b, 393592, 7521947562290474601);
/// Initializes pool bytes at b+393600 (24 B): "ema\":{\"type\":\"object\",\"p".
fn cn_16(b:int) -> int = bslice_put_u64_le_ret(b, 393600, 8368386547222932837)+bslice_put_u64_le_ret(b, 393608, 7092925571212341369)+bslice_put_u64_le_ret(b, 393616, 8080069207949272426);
/// Initializes pool bytes at b+393624 (24 B): "roperties\":{}}},{\"name\":".
fn cn_17(b:int) -> int = bslice_put_u64_le_ret(b, 393624, 7307499905062301554)+bslice_put_u64_le_ret(b, 393632, 3205856487649452659)+bslice_put_u64_le_ret(b, 393640, 4189022123868430971);
/// Initializes pool bytes at b+393648 (24 B): "\"check\",\"description\":\"C".
fn cn_18(b:int) -> int = bslice_put_u64_le_ret(b, 393648, 3180222361524265762)+bslice_put_u64_le_ret(b, 393656, 8100131176265901090)+bslice_put_u64_le_ret(b, 393664, 4837492869305428340);
/// Initializes pool bytes at b+393672 (24 B): "anonical check/router ga".
fn cn_19(b:int) -> int = bslice_put_u64_le_ret(b, 393672, 7809632533312663137)+bslice_put_u64_le_ret(b, 393680, 8227913118876459808)+bslice_put_u64_le_ret(b, 393688, 7018614219980698991);
/// Initializes pool bytes at b+393696 (24 B): "te (read-only)\",\"inputSc".
fn cn_20(b:int) -> int = bslice_put_u64_le_ret(b, 393696, 7233174017507616116)+bslice_put_u64_le_ret(b, 393704, 3180149888363949869)+bslice_put_u64_le_ret(b, 393712, 7157192280568129826);
/// Initializes pool bytes at b+393720 (24 B): "hema\":{\"type\":\"object\",\"".
fn cn_21(b:int) -> int = bslice_put_u64_le_ret(b, 393720, 2484643538762818920)+bslice_put_u64_le_ret(b, 393728, 8008027006823332212)+bslice_put_u64_le_ret(b, 393736, 2462380979543960162);
/// Initializes pool bytes at b+393744 (24 B): "properties\":{}}},{\"name\"".
fn cn_22(b:int) -> int = bslice_put_u64_le_ret(b, 393744, 7598824251284484720)+bslice_put_u64_le_ret(b, 393752, 9042521595039609701)+bslice_put_u64_le_ret(b, 393760, 2478507435164334892);
/// Initializes pool bytes at b+393768 (24 B): ":\"land\",\"description\":\"C".
fn cn_23(b:int) -> int = bslice_put_u64_le_ret(b, 393768, 3180214712120648250)+bslice_put_u64_le_ret(b, 393776, 8100131176265901090)+bslice_put_u64_le_ret(b, 393784, 4837492869305428340);
/// Initializes pool bytes at b+393792 (24 B): "anonical serialized land".
fn cn_24(b:int) -> int = bslice_put_u64_le_ret(b, 393792, 7809632533312663137)+bslice_put_u64_le_ret(b, 393800, 7596553776985895712)+bslice_put_u64_le_ret(b, 393808, 7236828768258778490);
/// Initializes pool bytes at b+393816 (24 B): "ing gate (read-only MCP ".
fn cn_25(b:int) -> int = bslice_put_u64_le_ret(b, 393816, 7310575190682332777)+bslice_put_u64_le_ret(b, 393824, 8011169681638565920)+bslice_put_u64_le_ret(b, 393832, 2328435005886917742);
/// Initializes pool bytes at b+393840 (24 B): "guard)\",\"inputSchema\":{\"".
fn cn_26(b:int) -> int = bslice_put_u64_le_ret(b, 393840, 3180149798269449575)+bslice_put_u64_le_ret(b, 393848, 7157192280568129826)+bslice_put_u64_le_ret(b, 393856, 2484643538762818920);
/// Initializes pool bytes at b+393864 (24 B): "type\":\"object\",\"properti".
fn cn_27(b:int) -> int = bslice_put_u64_le_ret(b, 393864, 8008027006823332212)+bslice_put_u64_le_ret(b, 393872, 2462380979543960162)+bslice_put_u64_le_ret(b, 393880, 7598824251284484720);
/// Initializes pool bytes at b+393888 (24 B): "es\":{}}},{\"name\":\"query\"".
fn cn_28(b:int) -> int = bslice_put_u64_le_ret(b, 393888, 9042521595039609701)+bslice_put_u64_le_ret(b, 393896, 2478507435164334892)+bslice_put_u64_le_ret(b, 393904, 2484142449559151162);
/// Initializes pool bytes at b+393912 (24 B): ",\"description\":\"Canonica".
fn cn_29(b:int) -> int = bslice_put_u64_le_ret(b, 393912, 7598244868600898092)+bslice_put_u64_le_ret(b, 393920, 2466321603649696880)+bslice_put_u64_le_ret(b, 393928, 7017568567410188611);
/// Initializes pool bytes at b+393936 (24 B): "l symbol query (read-onl".
fn cn_30(b:int) -> int = bslice_put_u64_le_ret(b, 393936, 7813572100839645292)+bslice_put_u64_le_ret(b, 393944, 2891444493007286560)+bslice_put_u64_le_ret(b, 393952, 7813304644282705266);
/// Initializes pool bytes at b+393960 (24 B): "y)\",\"inputSchema\":{\"type".
fn cn_31(b:int) -> int = bslice_put_u64_le_ret(b, 393960, 8101528375176341881)+bslice_put_u64_le_ret(b, 393968, 7020378893157889141)+bslice_put_u64_le_ret(b, 393976, 7309475734923983394);
/// Initializes pool bytes at b+393984 (24 B): "\":\"object\",\"properties\":".
fn cn_32(b:int) -> int = bslice_put_u64_le_ret(b, 393984, 7162247753406495266)+bslice_put_u64_le_ret(b, 393992, 8101820080598033012)+bslice_put_u64_le_ret(b, 394000, 4189037482806112869);
/// Initializes pool bytes at b+394008 (24 B): "{\"file\":{\"type\":\"string\"".
fn cn_33(b:int) -> int = bslice_put_u64_le_ret(b, 394008, 4189022119707157115)+bslice_put_u64_le_ret(b, 394016, 4189022137156379259)+bslice_put_u64_le_ret(b, 394024, 2479071519061603106);
/// Initializes pool bytes at b+394032 (24 B): "},\"symbol\":{\"type\":\"stri".
fn cn_34(b:int) -> int = bslice_put_u64_le_ret(b, 394032, 8026097854317735037)+bslice_put_u64_le_ret(b, 394040, 8104636695875035756)+bslice_put_u64_le_ret(b, 394048, 7598263559171744357);
/// Initializes pool bytes at b+394056 (24 B): "ng\"}},\"required\":[\"file\"".
fn cn_35(b:int) -> int = bslice_put_u64_le_ret(b, 394056, 8224184787013887854)+bslice_put_u64_le_ret(b, 394064, 2478217237030596965)+bslice_put_u64_le_ret(b, 394072, 2478506369878219578);
/// Initializes pool bytes at b+394080 (24 B): ",\"symbol\"]}},{\"name\":\"do".
fn cn_36(b:int) -> int = bslice_put_u64_le_ret(b, 394080, 7813572100839645740)+bslice_put_u64_le_ret(b, 394088, 7936040924394380578)+bslice_put_u64_le_ret(b, 394096, 8026578068961586529);
/// Initializes pool bytes at b+394104 (24 B): "ctor\",\"description\":\"Can".
fn cn_37(b:int) -> int = bslice_put_u64_le_ret(b, 394104, 7215378079461373027)+bslice_put_u64_le_ret(b, 394112, 7598822069473866597)+bslice_put_u64_le_ret(b, 394120, 7953712231196290671);
/// Initializes pool bytes at b+394128 (24 B): "onical zero-libc doctor ".
fn cn_38(b:int) -> int = bslice_put_u64_le_ret(b, 394128, 8800152837417430639)+bslice_put_u64_le_ret(b, 394136, 7161402270812172901)+bslice_put_u64_le_ret(b, 394144, 2338053702233842720);
/// Initializes pool bytes at b+394152 (24 B): "check (read-only)\",\"inpu".
fn cn_39(b:int) -> int = bslice_put_u64_le_ret(b, 394152, 8225860364993390691)+bslice_put_u64_le_ret(b, 394160, 8749489599856009573)+bslice_put_u64_le_ret(b, 394168, 8462385097653101097);
/// Initializes pool bytes at b+394176 (24 B): "tSchema\":{\"type\":\"object".
fn cn_40(b:int) -> int = bslice_put_u64_le_ret(b, 394176, 2477381552340947828)+bslice_put_u64_le_ret(b, 394184, 2478510836879096634)+bslice_put_u64_le_ret(b, 394192, 8386658438686384698);
/// Initializes pool bytes at b+394200 (20 B): "\",\"properties\":{}}}".
fn cn_41(b:int) -> int = bslice_put_u64_le_ret(b, 394200, 7309464732520557602)+bslice_put_u64_le_ret(b, 394208, 8879447494332347506)+st8(b,394216,125)+st8(b,394217,125)+st8(b,394218,125)+st8(b,394219,0);
/// Initializes pool bytes at b+394220 (6 B): "build".
fn cn_42(b:int) -> int = st8(b, 394220, 98) + st8(b, 394221, 117) + st8(b, 394222, 105) + st8(b, 394223, 108) + st8(b, 394224, 100) + st8(b, 394225, 0);
/// Initializes pool bytes at b+394226 (4 B): "run".
fn cn_43(b:int) -> int = st8(b, 394226, 114) + st8(b, 394227, 117) + st8(b, 394228, 110) + st8(b, 394229, 0);
/// Initializes pool bytes at b+394230 (5 B): "test".
fn cn_44(b:int) -> int = st8(b, 394230, 116) + st8(b, 394231, 101) + st8(b, 394232, 115) + st8(b, 394233, 116) + st8(b, 394234, 0);
/// Initializes pool bytes at b+394235 (6 B): "check".
fn cn_45(b:int) -> int = st8(b, 394235, 99) + st8(b, 394236, 104) + st8(b, 394237, 101) + st8(b, 394238, 99) + st8(b, 394239, 107) + st8(b, 394240, 0);
/// Initializes pool bytes at b+394241 (5 B): "land".
fn cn_46(b:int) -> int = st8(b, 394241, 108) + st8(b, 394242, 97) + st8(b, 394243, 110) + st8(b, 394244, 100) + st8(b, 394245, 0);
/// Initializes pool bytes at b+394246 (6 B): "query".
fn cn_47(b:int) -> int = st8(b, 394246, 113) + st8(b, 394247, 117) + st8(b, 394248, 101) + st8(b, 394249, 114) + st8(b, 394250, 121) + st8(b, 394251, 0);
/// Initializes pool bytes at b+394252 (7 B): "doctor".
fn cn_48(b:int) -> int = st8(b, 394252, 100) + st8(b, 394253, 111) + st8(b, 394254, 99) + st8(b, 394255, 116) + st8(b, 394256, 111) + st8(b, 394257, 114) + st8(b, 394258, 0);
/// Initializes pool bytes at b+394259 (24 B): "GS_MCP_CHECK=OK canon=8 ".
fn cn_49(b:int) -> int = bslice_put_u64_le_ret(b, 394259, 4854687173319807815)+bslice_put_u64_le_ret(b, 394267, 2327040757141292360)+bslice_put_u64_le_ret(b, 394275, 2321673152434692451);
/// Initializes pool bytes at b+394283 (24 B): "router=gs_cli_router zer".
fn cn_50(b:int) -> int = bslice_put_u64_le_ret(b, 394283, 7439227939557044082)+bslice_put_u64_le_ret(b, 394291, 8030585991949672307)+bslice_put_u64_le_ret(b, 394299, 8243128972748354677);
/// Initializes pool bytes at b+394307 (9 B): "o_libc=1".
fn cn_51(b:int) -> int = bslice_put_u64_le_ret(b, 394307, 3548101355764473711)+st8(b,394315,0);
/// Initializes pool bytes at b+394316 (24 B): "GS_MCP_DOCTOR=OK zero_li".
fn cn_52(b:int) -> int = bslice_put_u64_le_ret(b, 394316, 4926744767357735751)+bslice_put_u64_le_ret(b, 394324, 5426623499732271951)+bslice_put_u64_le_ret(b, 394332, 7596551603732445728);
/// Initializes pool bytes at b+394340 (18 B): "bc=1 elf=7 wasm=0".
fn cn_53(b:int) -> int = bslice_put_u64_le_ret(b, 394340, 7380385078292865890)+bslice_put_u64_le_ret(b, 394348, 4426320871222687549)+st8(b,394356,48)+st8(b,394357,0);
/// Initializes pool bytes at b+394358 (24 B): "read-only MCP stdio mode".
fn cn_54(b:int) -> int = bslice_put_u64_le_ret(b, 394358, 7813304644282705266)+bslice_put_u64_le_ret(b, 394366, 8391086059819966585)+bslice_put_u64_le_ret(b, 394374, 7306087009988077924);
/// Initializes pool bytes at b+394382 (24 B): ": invoke via scripts/gs".
fn cn_55(b:int) -> int = bslice_put_u64_le_ret(b, 394382, 7308057374787969082)+bslice_put_u64_le_ret(b, 394390, 8242558325928588832)+bslice_put_u64_le_ret(b, 394398, 32483075819860073);
/// Initializes static string pool segment cng_0 in arena buffer b.
fn cng_0(b:int) -> int = cn_0(b) + cn_1(b) + cn_2(b) + cn_3(b) + cn_4(b) + cn_5(b) + cn_6(b) + cn_7(b) + cn_8(b) + cn_9(b) + cn_10(b) + cn_11(b) + cn_12(b) + cn_13(b) + cn_14(b) + cn_15(b);
/// Initializes static string pool segment cng_1 in arena buffer b.
fn cng_1(b:int) -> int = cn_16(b) + cn_17(b) + cn_18(b) + cn_19(b) + cn_20(b) + cn_21(b) + cn_22(b) + cn_23(b) + cn_24(b) + cn_25(b) + cn_26(b) + cn_27(b) + cn_28(b) + cn_29(b) + cn_30(b) + cn_31(b);
/// Initializes static string pool segment cng_2 in arena buffer b.
fn cng_2(b:int) -> int = cn_32(b) + cn_33(b) + cn_34(b) + cn_35(b) + cn_36(b) + cn_37(b) + cn_38(b) + cn_39(b) + cn_40(b) + cn_41(b) + cn_42(b) + cn_43(b) + cn_44(b) + cn_45(b) + cn_46(b) + cn_47(b);
/// Initializes static string pool segment cng_3 in arena buffer b.
fn cng_3(b:int) -> int = cn_48(b) + cn_49(b) + cn_50(b) + cn_51(b) + cn_52(b) + cn_53(b) + cn_54(b) + cn_55(b);
/// Initializes pool bytes at b+395264 (24 B): ".gs-cache/cas/gs_sym_imp".
fn imp_0(b:int) -> int = bslice_put_u64_le_ret(b, 395264, 7521962881231054638)+bslice_put_u64_le_ret(b, 395272, 8315667409564544869)+bslice_put_u64_le_ret(b, 395280, 8101247163288875871);
/// Initializes pool bytes at b+395288 (8 B): "act.elf".
fn imp_1(b:int) -> int = bslice_put_u64_le_ret(b, 395288, 28829629451363169);
/// Initializes pool bytes at b+395296 (7 B): "--json".
fn imp_2(b:int) -> int = st8(b, 395296, 45) + st8(b, 395297, 45) + st8(b, 395298, 106) + st8(b, 395299, 115) + st8(b, 395300, 111) + st8(b, 395301, 110) + st8(b, 395302, 0);
/// Initializes pool bytes at b+395303 (24 B): "gs_sym_impact.elf not bu".
fn imp_3(b:int) -> int = bslice_put_u64_le_ret(b, 395303, 7592907865164051303)+bslice_put_u64_le_ret(b, 395311, 7810700206162407533)+bslice_put_u64_le_ret(b, 395319, 8458358734612996198);
/// Initializes pool bytes at b+395327 (24 B): "ilt (run scripts/gs quer".
fn imp_4(b:int) -> int = bslice_put_u64_le_ret(b, 395327, 7959393433115978857)+bslice_put_u64_le_ret(b, 395335, 8319398009853145888)+bslice_put_u64_le_ret(b, 395343, 8243123821707749167);
/// Initializes pool bytes at b+395351 (8 B): "y once)".
fn imp_5(b:int) -> int = bslice_put_u64_le_ret(b, 395351, 11651951774081145);
/// Initializes pool bytes at b+395359 (15 B): "file not found".
fn imp_6(b:int) -> int = bslice_put_u64_le_ret(b, 395359, 8390045716234135910)+st8(b,395367,32)+st8(b,395368,102)+st8(b,395369,111)+st8(b,395370,117)+st8(b,395371,110)+st8(b,395372,100)+st8(b,395373,0);
/// Initializes impact-query path and flag strings in arena buffer b.
fn init_impact_pool(b:int) -> int = imp_0(b) + imp_1(b) + imp_2(b) + imp_3(b) + imp_4(b) + imp_5(b) + imp_6(b);
/// Initializes pool bytes at b+395520 (24 B): ".gs-cache/bin/gs_doctor.".
fn nsh_0(b:int) -> int = bslice_put_u64_le_ret(b, 395520, 7521962881231054638)+bslice_put_u64_le_ret(b, 395528, 8315667388223860581)+bslice_put_u64_le_ret(b, 395536, 3346860018764833887);
/// Initializes pool bytes at b+395544 (24 B): "elf | --fast | .gs-cache/cas".
fn nsh_1(b:int) -> int = bslice_put_u64_le_ret(b, 395544, 7018346740606987365)+bslice_put_u64_le_ret(b, 395552, 7146495070697452659)+bslice_put_u64_le_ret(b, 395560, 8314035442318599009);
/// Initializes pool bytes at b+395568 (24 B): "/gs_canon.elf | check | .gs-".
fn nsh_2(b:int) -> int = bslice_put_u64_le_ret(b, 395568, 8029462265079228207)+bslice_put_u64_le_ret(b, 395576, 7521856242544094830)+bslice_put_u64_le_ret(b, 395584, 3275074801301676901);
/// Initializes pool bytes at b+395592 (24 B): "cache/cas/gs_symstore_da".
fn nsh_3(b:int) -> int = bslice_put_u64_le_ret(b, 395592, 7017504756962910563)+bslice_put_u64_le_ret(b, 395600, 7888463076111363955)+bslice_put_u64_le_ret(b, 395608, 7017839008666317939);
/// Initializes pool bytes at b+395616 (24 B): "g.elf | query | .gs-store | st".
fn nsh_4(b:int) -> int = bslice_put_u64_le_ret(b, 395616, 8462545614711107175)+bslice_put_u64_le_ret(b, 395624, 3275074801302598245)+bslice_put_u64_le_ret(b, 395632, 8391050966432969843);
/// Initializes pool bytes at b+395640 (24 B): "ore | sym_query | gs_canon.e".
fn nsh_5(b:int) -> int = bslice_put_u64_le_ret(b, 395640, 6876285740899463791)+bslice_put_u64_le_ret(b, 395648, 8315615758573204849)+bslice_put_u64_le_ret(b, 395656, 7290886271631713119);
/// Initializes pool bytes at b+395664 (24 B): "lf not built (run script".
fn nsh_6(b:int) -> int = bslice_put_u64_le_ret(b, 395664, 7070779436909487724)+bslice_put_u64_le_ret(b, 395672, 8462870769639909749)+bslice_put_u64_le_ret(b, 395680, 8390322045806911598);
/// Initializes pool bytes at b+395688 (24 B): "s/gs canon check once) | g".
fn nsh_7(b:int) -> int = bslice_put_u64_le_ret(b, 395688, 7953747407939252083)+bslice_put_u64_le_ret(b, 395696, 7738140083766718063)+bslice_put_u64_le_ret(b, 395704, 7421977701343194912);
/// Initializes pool bytes at b+395712 (24 B): "s_symstore_dag.elf not b".
fn nsh_8(b:int) -> int = bslice_put_u64_le_ret(b, 395712, 8031170949534670707)+bslice_put_u64_le_ret(b, 395720, 7290878514752873842)+bslice_put_u64_le_ret(b, 395728, 7070779436909487724);
/// Initializes pool bytes at b+395736 (24 B): "uilt (run scripts/gs sym".
fn nsh_9(b:int) -> int = st8(b, 395736, 117) + st8(b, 395737, 105) + st8(b, 395738, 108) + st8(b, 395739, 116) + st8(b, 395740, 32) + st8(b, 395741, 40) + st8(b, 395742, 114) + st8(b, 395743, 117) + st8(b, 395744, 110) + st8(b, 395745, 32) + st8(b, 395746, 115) + st8(b, 395747, 99) + st8(b, 395748, 114) + st8(b, 395749, 105) + st8(b, 395750, 112) + st8(b, 395751, 116) + st8(b, 395752, 115) + st8(b, 395753, 47) + st8(b, 395754, 103) + st8(b, 395755, 115) + st8(b, 395756, 32) + st8(b, 395757, 115) + st8(b, 395758, 121) + st8(b, 395759, 109);
/// Initializes pool bytes at b+395760 (24 B): "-query once) | read-only M".
fn nsh_10(b:int) -> int = st8(b, 395760, 45) + st8(b, 395761, 113) + st8(b, 395762, 117) + st8(b, 395763, 101) + st8(b, 395764, 114) + st8(b, 395765, 121) + st8(b, 395766, 32) + st8(b, 395767, 111) + st8(b, 395768, 110) + st8(b, 395769, 99) + st8(b, 395770, 101) + st8(b, 395771, 41) + st8(b, 395772, 0) + st8(b, 395773, 114) + st8(b, 395774, 101) + st8(b, 395775, 97) + st8(b, 395776, 100) + st8(b, 395777, 45) + st8(b, 395778, 111) + st8(b, 395779, 110) + st8(b, 395780, 108) + st8(b, 395781, 121) + st8(b, 395782, 32) + st8(b, 395783, 77);
/// Initializes pool bytes at b+395784 (24 B): "CP mode: run incremental".
fn nsh_11(b:int) -> int = st8(b, 395784, 67) + st8(b, 395785, 80) + st8(b, 395786, 32) + st8(b, 395787, 109) + st8(b, 395788, 111) + st8(b, 395789, 100) + st8(b, 395790, 101) + st8(b, 395791, 58) + st8(b, 395792, 32) + st8(b, 395793, 114) + st8(b, 395794, 117) + st8(b, 395795, 110) + st8(b, 395796, 32) + st8(b, 395797, 105) + st8(b, 395798, 110) + st8(b, 395799, 99) + st8(b, 395800, 114) + st8(b, 395801, 101) + st8(b, 395802, 109) + st8(b, 395803, 101) + st8(b, 395804, 110) + st8(b, 395805, 116) + st8(b, 395806, 97) + st8(b, 395807, 108);
/// Initializes pool bytes at b+395808 (24 B): " build via scripts/gs bu".
fn nsh_12(b:int) -> int = st8(b, 395808, 32) + st8(b, 395809, 98) + st8(b, 395810, 117) + st8(b, 395811, 105) + st8(b, 395812, 108) + st8(b, 395813, 100) + st8(b, 395814, 32) + st8(b, 395815, 118) + st8(b, 395816, 105) + st8(b, 395817, 97) + st8(b, 395818, 32) + st8(b, 395819, 115) + st8(b, 395820, 99) + st8(b, 395821, 114) + st8(b, 395822, 105) + st8(b, 395823, 112) + st8(b, 395824, 116) + st8(b, 395825, 115) + st8(b, 395826, 47) + st8(b, 395827, 103) + st8(b, 395828, 115) + st8(b, 395829, 32) + st8(b, 395830, 98) + st8(b, 395831, 117);
/// Initializes pool bytes at b+395832 (24 B): "ild | ,{\"name\":\"sym_query\"".
fn nsh_13(b:int) -> int = st8(b, 395832, 105) + st8(b, 395833, 108) + st8(b, 395834, 100) + st8(b, 395835, 0) + st8(b, 395836, 44) + st8(b, 395837, 123) + st8(b, 395838, 34) + st8(b, 395839, 110) + st8(b, 395840, 97) + st8(b, 395841, 109) + st8(b, 395842, 101) + st8(b, 395843, 34) + st8(b, 395844, 58) + st8(b, 395845, 34) + st8(b, 395846, 115) + st8(b, 395847, 121) + st8(b, 395848, 109) + st8(b, 395849, 95) + st8(b, 395850, 113) + st8(b, 395851, 117) + st8(b, 395852, 101) + st8(b, 395853, 114) + st8(b, 395854, 121) + st8(b, 395855, 34);
/// Initializes pool bytes at b+395856 (24 B): ",\"description\":\"Read-onl".
fn nsh_14(b:int) -> int = st8(b, 395856, 44) + st8(b, 395857, 34) + st8(b, 395858, 100) + st8(b, 395859, 101) + st8(b, 395860, 115) + st8(b, 395861, 99) + st8(b, 395862, 114) + st8(b, 395863, 105) + st8(b, 395864, 112) + st8(b, 395865, 116) + st8(b, 395866, 105) + st8(b, 395867, 111) + st8(b, 395868, 110) + st8(b, 395869, 34) + st8(b, 395870, 58) + st8(b, 395871, 34) + st8(b, 395872, 82) + st8(b, 395873, 101) + st8(b, 395874, 97) + st8(b, 395875, 100) + st8(b, 395876, 45) + st8(b, 395877, 111) + st8(b, 395878, 110) + st8(b, 395879, 108);
/// Initializes pool bytes at b+395880 (24 B): "y query against transact".
fn nsh_15(b:int) -> int = st8(b, 395880, 121) + st8(b, 395881, 32) + st8(b, 395882, 113) + st8(b, 395883, 117) + st8(b, 395884, 101) + st8(b, 395885, 114) + st8(b, 395886, 121) + st8(b, 395887, 32) + st8(b, 395888, 97) + st8(b, 395889, 103) + st8(b, 395890, 97) + st8(b, 395891, 105) + st8(b, 395892, 110) + st8(b, 395893, 115) + st8(b, 395894, 116) + st8(b, 395895, 32) + st8(b, 395896, 116) + st8(b, 395897, 114) + st8(b, 395898, 97) + st8(b, 395899, 110) + st8(b, 395900, 115) + st8(b, 395901, 97) + st8(b, 395902, 99) + st8(b, 395903, 116);
/// Initializes pool bytes at b+395904 (24 B): "ional symbol store (.gs-".
fn nsh_16(b:int) -> int = st8(b, 395904, 105) + st8(b, 395905, 111) + st8(b, 395906, 110) + st8(b, 395907, 97) + st8(b, 395908, 108) + st8(b, 395909, 32) + st8(b, 395910, 115) + st8(b, 395911, 121) + st8(b, 395912, 109) + st8(b, 395913, 98) + st8(b, 395914, 111) + st8(b, 395915, 108) + st8(b, 395916, 32) + st8(b, 395917, 115) + st8(b, 395918, 116) + st8(b, 395919, 111) + st8(b, 395920, 114) + st8(b, 395921, 101) + st8(b, 395922, 32) + st8(b, 395923, 40) + st8(b, 395924, 46) + st8(b, 395925, 103) + st8(b, 395926, 115) + st8(b, 395927, 45);
/// Initializes pool bytes at b+395928 (24 B): "store)\",\"inputSchema\":{\"".
fn nsh_17(b:int) -> int = st8(b, 395928, 115) + st8(b, 395929, 116) + st8(b, 395930, 111) + st8(b, 395931, 114) + st8(b, 395932, 101) + st8(b, 395933, 41) + st8(b, 395934, 34) + st8(b, 395935, 44) + st8(b, 395936, 34) + st8(b, 395937, 105) + st8(b, 395938, 110) + st8(b, 395939, 112) + st8(b, 395940, 117) + st8(b, 395941, 116) + st8(b, 395942, 83) + st8(b, 395943, 99) + st8(b, 395944, 104) + st8(b, 395945, 101) + st8(b, 395946, 109) + st8(b, 395947, 97) + st8(b, 395948, 34) + st8(b, 395949, 58) + st8(b, 395950, 123) + st8(b, 395951, 34);
/// Initializes pool bytes at b+395952 (24 B): "type\":\"object\",\"properti".
fn nsh_18(b:int) -> int = st8(b, 395952, 116) + st8(b, 395953, 121) + st8(b, 395954, 112) + st8(b, 395955, 101) + st8(b, 395956, 34) + st8(b, 395957, 58) + st8(b, 395958, 34) + st8(b, 395959, 111) + st8(b, 395960, 98) + st8(b, 395961, 106) + st8(b, 395962, 101) + st8(b, 395963, 99) + st8(b, 395964, 116) + st8(b, 395965, 34) + st8(b, 395966, 44) + st8(b, 395967, 34) + st8(b, 395968, 112) + st8(b, 395969, 114) + st8(b, 395970, 111) + st8(b, 395971, 112) + st8(b, 395972, 101) + st8(b, 395973, 114) + st8(b, 395974, 116) + st8(b, 395975, 105);
/// Initializes pool bytes at b+395976 (24 B): "es\":{\"symbol\":{\"type\":\"s".
fn nsh_19(b:int) -> int = st8(b, 395976, 101) + st8(b, 395977, 115) + st8(b, 395978, 34) + st8(b, 395979, 58) + st8(b, 395980, 123) + st8(b, 395981, 34) + st8(b, 395982, 115) + st8(b, 395983, 121) + st8(b, 395984, 109) + st8(b, 395985, 98) + st8(b, 395986, 111) + st8(b, 395987, 108) + st8(b, 395988, 34) + st8(b, 395989, 58) + st8(b, 395990, 123) + st8(b, 395991, 34) + st8(b, 395992, 116) + st8(b, 395993, 121) + st8(b, 395994, 112) + st8(b, 395995, 101) + st8(b, 395996, 34) + st8(b, 395997, 58) + st8(b, 395998, 34) + st8(b, 395999, 115);
/// Initializes pool bytes at b+396000 (24 B): "tring\"},\"store\":{\"type\":".
fn nsh_20(b:int) -> int = st8(b, 396000, 116) + st8(b, 396001, 114) + st8(b, 396002, 105) + st8(b, 396003, 110) + st8(b, 396004, 103) + st8(b, 396005, 34) + st8(b, 396006, 125) + st8(b, 396007, 44) + st8(b, 396008, 34) + st8(b, 396009, 115) + st8(b, 396010, 116) + st8(b, 396011, 111) + st8(b, 396012, 114) + st8(b, 396013, 101) + st8(b, 396014, 34) + st8(b, 396015, 58) + st8(b, 396016, 123) + st8(b, 396017, 34) + st8(b, 396018, 116) + st8(b, 396019, 121) + st8(b, 396020, 112) + st8(b, 396021, 101) + st8(b, 396022, 34) + st8(b, 396023, 58);
/// Initializes pool bytes at b+396024 (24 B): "\"string\"}},\"required\":[\"".
fn nsh_21(b:int) -> int = st8(b, 396024, 34) + st8(b, 396025, 115) + st8(b, 396026, 116) + st8(b, 396027, 114) + st8(b, 396028, 105) + st8(b, 396029, 110) + st8(b, 396030, 103) + st8(b, 396031, 34) + st8(b, 396032, 125) + st8(b, 396033, 125) + st8(b, 396034, 44) + st8(b, 396035, 34) + st8(b, 396036, 114) + st8(b, 396037, 101) + st8(b, 396038, 113) + st8(b, 396039, 117) + st8(b, 396040, 105) + st8(b, 396041, 114) + st8(b, 396042, 101) + st8(b, 396043, 100) + st8(b, 396044, 34) + st8(b, 396045, 58) + st8(b, 396046, 91) + st8(b, 396047, 34);
/// Initializes pool bytes at b+396048 (11 B): "symbol\"]}}".
fn nsh_22(b:int) -> int = st8(b, 396048, 115) + st8(b, 396049, 121) + st8(b, 396050, 109) + st8(b, 396051, 98) + st8(b, 396052, 111) + st8(b, 396053, 108) + st8(b, 396054, 34) + st8(b, 396055, 93) + st8(b, 396056, 125) + st8(b, 396057, 125) + st8(b, 396058, 0);
/// Initializes no-shell direct-exec string pool in arena buffer b.
fn init_nosh_pool(b:int) -> int = nsh_0(b) + nsh_1(b) + nsh_2(b) + nsh_3(b) + nsh_4(b) + nsh_5(b) + nsh_6(b) + nsh_7(b) + nsh_8(b) + nsh_9(b) + nsh_10(b) + nsh_11(b) + nsh_12(b) + nsh_13(b) + nsh_14(b) + nsh_15(b) + nsh_16(b) + nsh_17(b) + nsh_18(b) + nsh_19(b) + nsh_20(b) + nsh_21(b) + nsh_22(b);
/// Initializes canonical command and tool-schema string pool in arena buffer b.
fn init_canon_pool(b:int) -> int = cng_0(b) + cng_1(b) + cng_2(b) + cng_3(b);
/// Initializes pool bytes at b+396100 (30 B): ".gs-cache/cas/gs_spec_gen.elf".
fn spg_0(b:int) -> int = bslice_put_u64_le_ret(b, 396100, 7521962881231054638) + bslice_put_u64_le_ret(b, 396108, 8315667409564544869) + bslice_put_u64_le_ret(b, 396116, 7306913800940188511) + st8(b, 396124, 110) + st8(b, 396125, 46) + st8(b, 396126, 101) + st8(b, 396127, 108) + st8(b, 396128, 102) + st8(b, 396129, 0);
/// Initializes pool bytes at b+396130 (7 B): "--json".
fn spg_1(b:int) -> int = st8(b, 396130, 45) + st8(b, 396131, 45) + st8(b, 396132, 106) + st8(b, 396133, 115) + st8(b, 396134, 111) + st8(b, 396135, 110) + st8(b, 396136, 0);
/// Initializes pool bytes at b+396137 (8 B): "--check".
fn spg_2(b:int) -> int = bslice_put_u64_le_ret(b, 396137, 30227109702217005);
/// Initializes pool bytes at b+396145 (7 B): "format".
fn spg_3(b:int) -> int = st8(b, 396145, 102) + st8(b, 396146, 111) + st8(b, 396147, 114) + st8(b, 396148, 109) + st8(b, 396149, 97) + st8(b, 396150, 116) + st8(b, 396151, 0);
/// Initializes pool bytes at b+396152 (5 B): "json".
fn spg_4(b:int) -> int = st8(b, 396152, 106) + st8(b, 396153, 115) + st8(b, 396154, 111) + st8(b, 396155, 110) + st8(b, 396156, 0);
/// Initializes pool bytes at b+396157 (6 B): "check".
fn spg_5(b:int) -> int = st8(b, 396157, 99) + st8(b, 396158, 104) + st8(b, 396159, 101) + st8(b, 396160, 99) + st8(b, 396161, 107) + st8(b, 396162, 0);
/// Initializes pool bytes at b+396163 (8 B): "gs_spec".
fn spg_6(b:int) -> int = bslice_put_u64_le_ret(b, 396163, 27977556340732775);
/// Initializes pool bytes at b+396171 (52 B): "E_SPEC_MISSING: build .gs-cache/cas/gs_spec_gen.elf".
fn spg_7(b:int) -> int = bslice_put_u64_le_ret(b, 396171, 5575248828687408965) + bslice_put_u64_le_ret(b, 396179, 2322246959426130761) + bslice_put_u64_le_ret(b, 396187, 7434915650522936674) + bslice_put_u64_le_ret(b, 396195, 3415250668475329907) + bslice_put_u64_le_ret(b, 396203, 8313490324164141411) + bslice_put_u64_le_ret(b, 396211, 3345723067839243632) + st8(b, 396219, 101) + st8(b, 396220, 108) + st8(b, 396221, 102) + st8(b, 396222, 0);
/// Initializes pool bytes at b+396223 (96 B): ",{\"name\":\"gs_spec\",\"description\":\"Compact <2K-token GS spe...".
fn spg_8(b:int) -> int = bslice_put_u64_le_ret(b, 396223, 2478507435164334892) + bslice_put_u64_le_ret(b, 396231, 7309469049017541178) + bslice_put_u64_le_ret(b, 396239, 7166182912821043811) + bslice_put_u64_le_ret(b, 396247, 2481042943443495282) + bslice_put_u64_le_ret(b, 396255, 7161128497816216122) + bslice_put_u64_le_ret(b, 396263, 8031093836497035380) + bslice_put_u64_le_ret(b, 396271, 8295722078568342891) + bslice_put_u64_le_ret(b, 396279, 7526756837608351088) + bslice_put_u64_le_ret(b, 396287, 8388353632247247648) + bslice_put_u64_le_ret(b, 396295, 2338332956812405024) + bslice_put_u64_le_ret(b, 396303, 8316596501571007528) + bslice_put_u64_le_ret(b, 396311, 7738140083772747375);
/// Initializes pool bytes at b+396319 (75 B): ")\",\"inputSchema\":{\"type\":\"object\",\"properties\":{\"format...".
fn spg_9(b:int) -> int = bslice_put_u64_le_ret(b, 396319, 8462385097653101097) + bslice_put_u64_le_ret(b, 396327, 2477381552340947828) + bslice_put_u64_le_ret(b, 396335, 2478510836879096634) + bslice_put_u64_le_ret(b, 396343, 8386658438686384698) + bslice_put_u64_le_ret(b, 396351, 7309464732520557602) + bslice_put_u64_le_ret(b, 396359, 8879447494332347506) + bslice_put_u64_le_ret(b, 396367, 2482716417287218722) + bslice_put_u64_le_ret(b, 396375, 2478510836879096634) + bslice_put_u64_le_ret(b, 396383, 7453010373645640250) + st8(b, 396391, 34) + st8(b, 396392, 125) + st8(b, 396393, 125);
/// Initializes pool bytes at b+396394 (2 B): "}}".
fn spg_10(b:int) -> int = st8(b, 396394, 125) + st8(b, 396395, 125);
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
    ld8(b, ls(b, 0) + k) == 0 ? (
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
    let ca = ld8(b, ls(b, 0) + i), cb = ld8(b, ls(b, 1) + i) in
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
    let cp = ld8(b, ls(b, 1) + i) in
    cp == 0 ? ss(b, 2, 1) : ld8(b, ls(b, 0) + i) != cp ? ss(b, 2, 2) : 0
  ) in b;
/// Returns 1 if string at off starts with prefix at pref in buffer b.
fn s_starts(b:int, oa:int, pre:int) -> int =
  let z = ss(b, 0, oa) + ss(b, 1, pre) + ss(b, 2, 0) in
  let z1 = z != 999999999 ? iterate(step_sstarts, 256, b) : 0 in
  (z1 != 999999999 && ls(b, 2) == 1) ? 1 : 0;

/// Iterate step checking suffix match against string in buffer b.
fn step_sends(b:int, i:int) -> int =
  let z = (ls(b, 2) != 0 || i >= ls(b, 3)) ? 0 : (
    ld8(b, ls(b, 0) + ls(b, 4) + i) != ld8(b, ls(b, 1) + i) ? ss(b, 2, 1) : 0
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
    let c = ld8(b, ls(b, 1) + i) in
    (c == 0 || i + 1 >= ls(b, 3)) ? (st8(b, ls(b, 0) + i, 0) + ss(b, 4, i) + ss(b, 2, 1)) : st8(b, ls(b, 0) + i, c)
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
    st8(b, dst + pos, ld8(b, 11392 + (n - 1 - i))) + ss(b, 7, pos + 1)
  ) in b;
/// Appends unsigned 64-bit integer v formatted as decimal into buffer b.
fn buf_app_u64(b:int, dst:int, pos:int, cap:int, v:int) -> int =
  let z = ss(b, 5, v) + ss(b, 6, 0) + ss(b, 7, pos) + ss(b, 8, cap) + ss(b, 9, dst) in
  let z1 = z != 999999999 ? iterate(step_fmt_u, 24, b) : 0 in
  let z2 = z1 != 999999999 ? iterate(step_app_u, 24, b) : 0 in
  let np = ls(b, 7) in
  let z3 = z2 != 999999999 ? st8(b, dst + np, 0) : 0 in
  z3 != 999999999 ? np : pos;

// Validators
/// Iterate step validating symbol identifier characters.
fn step_val_sym(b:int, i:int) -> int =
  let z = ls(b, 2) != 0 ? 0 : (
    let c = ld8(b, ls(b, 0) + i) in
    c == 0 ? ss(b, 2, i == 0 ? 2 : 1) : is_alnum_u(c) == 0 ? ss(b, 2, 2) : 0
  ) in b;
/// Returns 1 if string at off is a safe symbol identifier, else 0.
fn is_valid_sym(b:int, off:int) -> int =
  ld8(b, off) == 0 ? 0 :
  let z = ss(b, 0, off) + ss(b, 2, 0) in
  let z1 = z != 999999999 ? iterate(step_val_sym, 128, b) : 0 in
  (z1 != 999999999 && ls(b, 2) == 1) ? 1 : 0;

/// Iterate step validating relative file path characters (no traversal).
fn step_val_file(b:int, i:int) -> int =
  let z = ls(b, 2) != 0 ? 0 : (
    let o = ls(b, 0), c = ld8(b, o + i) in
    c == 0 ? ss(b, 2, 1) :
    (c == 46 && ld8(b, o + i + 1) == 46) ? ss(b, 2, 2) :
    (is_alnum_u(c) == 0 && c != 47 && c != 46 && c != 45) ? ss(b, 2, 2) : 0
  ) in b;
/// Returns 1 if query file path at off is safe and traversal-free.
fn is_valid_qfile(b:int, off:int) -> int =
  let c0 = ld8(b, off) in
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
    let c = ld8(b, ls(b, 14) + i) in
    c == 34 ? (st8(b, 278528 + o, 92) + st8(b, 278528 + o + 1, 34) + ss(b, 16, o + 2)) :
    c == 92 ? (st8(b, 278528 + o, 92) + st8(b, 278528 + o + 1, 92) + ss(b, 16, o + 2)) :
    c == 10 ? (st8(b, 278528 + o, 92) + st8(b, 278528 + o + 1, 110) + ss(b, 16, o + 2)) :
    c == 13 ? (st8(b, 278528 + o, 92) + st8(b, 278528 + o + 1, 114) + ss(b, 16, o + 2)) :
    c == 9  ? (st8(b, 278528 + o, 92) + st8(b, 278528 + o + 1, 116) + ss(b, 16, o + 2)) :
    c < 32  ? (st8(b, 278528 + o, 92) + st8(b, 278528 + o + 1, 117) + st8(b, 278528 + o + 2, 48) + st8(b, 278528 + o + 3, 48) + st8(b, 278528 + o + 4, ld8(b, 142 + ((c >> 4) & 15))) + st8(b, 278528 + o + 5, ld8(b, 142 + (c & 15))) + ss(b, 16, o + 6)) :
    (st8(b, 278528 + o, c) + ss(b, 16, o + 1))
  ) in b;
/// JSON-escapes string slice into output buffer and returns new offset.
fn w23_gs_mcp_stdio_9e7764_json_escape(b:int, src:int, slen_v:int) -> int =
  let z = ss(b, 14, src) + ss(b, 15, slen_v) + ss(b, 16, 0) in
  let z1 = z != 999999999 ? iterate(step_jesc, 49152, b) : 0 in
  let o = ls(b, 16) in
  let z2 = z1 != 999999999 ? st8(b, 278528 + o, 0) : 0 in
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
        n == 0 ? ss(b, 23, 2) : (st8(b, 114688 + n, 0) + ss(b, 23, 1))
      ) : (ss(b, 20, 0) + ss(b, 21, r))
    ) : (
      let c = ld8(b, 49152 + ip) in
      let z0 = ss(b, 20, ip + 1) in
      z0 != 999999999 ? (
        c == 10 ? (st8(b, 114688 + ls(b, 22), 0) + ss(b, 23, 1)) :
        (let n = ls(b, 22) in n + 1 < 65536 ? (st8(b, 114688 + n, c) + ss(b, 22, n + 1)) : 0)
      ) : 0
    )
  ) in b;
/// Reads one newline-delimited JSON-RPC line from stdin into buffer b.
effect(read) fn w27_mcps_read_line(b:int) -> int =
  let z = ss(b, 22, 0) + ss(b, 23, 0) in
  let z1 = z != 999999999 ? iterate(step_rline, 66000, b) : 0 in
  (z1 != 999999999 && ls(b, 23) == 1) ? ls(b, 22) : (0 - 1);

// JSON scanner: single-pass state machine, ZERO nested iterate
// slots: 30=joff, 31=jlen, 32=koff, 33=klen, 34=state, 35=depth, 36=esc, 37=found, 38=res, 39=kpos, 40=kmatch
// state: 0=norm, 1=skip_str, 2=key_str, 3=wait_colon, 4=wait_val
/// Iterate step scanning JSON line for a matching quoted key.
fn step_fkey(b:int, i:int) -> int =
  let joff = ls(b, 30), jlen = ls(b, 31), st = ls(b, 34) in
  let z = (ls(b, 37) != 0 || i >= jlen) ? 0 : (
    let c = ld8(b, joff + i) in
    st == 4 ? (
      w27_mcps_is_ws(c) == 1 ? 0 : (ss(b, 38, joff + i) + ss(b, 37, 1))
    ) :
    st == 3 ? (
      w27_mcps_is_ws(c) == 1 ? 0 : c == 58 ? ss(b, 34, 4) : ss(b, 34, 0)
    ) :
    st == 2 ? (
      ls(b, 36) == 1 ? (ss(b, 36, 0) + ss(b, 40, 0)) :
      c == 92 ? (ss(b, 36, 1) + ss(b, 40, 0)) :
      c == 34 ? ss(b, 34, (ls(b, 40) == 1 && ls(b, 39) == ls(b, 33)) ? 3 : 0) :
      let kp = ls(b, 39) in
      ((kp >= ls(b, 33) || c != ld8(b, ls(b, 32) + kp)) ? ss(b, 40, 0) : 0) + ss(b, 39, kp + 1)
    ) :
    st == 1 ? (
      ls(b, 36) == 1 ? ss(b, 36, 0) :
      c == 92 ? ss(b, 36, 1) :
      c == 34 ? ss(b, 34, 0) : 0
    ) : (
      (c == 123 || c == 91) ? ss(b, 35, ls(b, 35) + 1) :
      (c == 125 || c == 93) ? ss(b, 35, ls(b, 35) - 1) :
      c == 34 ? (
        ls(b, 35) == 1 ? (ss(b, 34, 2) + ss(b, 36, 0) + ss(b, 39, 0) + ss(b, 40, 1)) :
        (ss(b, 34, 1) + ss(b, 36, 0))
      ) : 0
    )
  ) in b;
/// Returns byte offset of JSON key value start, or -1 if absent.
fn find_key(b:int, joff:int, jlen:int, koff:int, klen:int) -> int =
  let a0 = ss(b, 30, joff) in
  let a1 = a0 != 999999999 ? ss(b, 31, jlen) : 0 in
  let a2 = a1 != 999999999 ? ss(b, 32, koff) : 0 in
  let a3 = a2 != 999999999 ? ss(b, 33, klen) : 0 in
  let a4 = a3 != 999999999 ? ss(b, 34, 0) : 0 in
  let a5 = a4 != 999999999 ? ss(b, 35, 0) : 0 in
  let a6 = a5 != 999999999 ? ss(b, 36, 0) : 0 in
  let a7 = a6 != 999999999 ? ss(b, 37, 0) : 0 in
  let a8 = a7 != 999999999 ? ss(b, 38, 0 - 1) : 0 in
  let z1 = a8 != 999999999 ? iterate(step_fkey, jlen < 4096 ? jlen : 4096, b) : 0 in
  (z1 != 999999999 && ls(b, 37) == 1) ? ls(b, 38) : (0 - 1);

// extract_json_string(val_off, dst_off, cap) -> 1 ok, 0 fail (slots 44..47)
/// Iterate step extracting unescaped JSON string characters.
fn step_ext_str(b:int, i:int) -> int =
  let p = ls(b, 44), o = ls(b, 46), cap = ls(b, 45) in
  let z = ls(b, 47) != 0 ? 0 : (
    let c = ld8(b, p) in
    c == 0 ? ss(b, 47, 2) :
    c == 34 ? (st8(b, ls(b, 48) + o, 0) + ss(b, 47, 1)) :
    (c == 92 && ld8(b, p + 1) != 0) ? (
      let ec = ld8(b, p + 1) in
      let ch = ec == 110 ? 10 : ec == 116 ? 9 : ec == 114 ? 13 : ec in
      let w = o + 1 < cap ? (st8(b, ls(b, 48) + o, ch) + ss(b, 46, o + 1)) : 0 in
      w != 999999999 ? ss(b, 44, p + 2) : 0
    ) : (
      let w = o + 1 < cap ? (st8(b, ls(b, 48) + o, c) + ss(b, 46, o + 1)) : 0 in
      w != 999999999 ? ss(b, 44, p + 1) : 0
    )
  ) in b;
/// Extracts JSON string value for key into destination offset in b.
fn ext_jstr(b:int, val_off:int, dst_off:int, cap:int) -> int =
  (val_off < 0 || ld8(b, val_off) != 34) ? 0 :
  let z = ss(b, 44, val_off + 1) + ss(b, 45, cap) + ss(b, 46, 0) + ss(b, 47, 0) + ss(b, 48, dst_off) in
  let z1 = z != 999999999 ? iterate(step_ext_str, 512, b) : 0 in
  (z1 != 999999999 && ls(b, 47) == 1) ? 1 : 0;

// extract_raw_id(val_off) -> writes to ID_RAW (128), returns 1 ok / 0 fail
/// Iterate step copying quoted JSON-RPC request id verbatim.
fn step_rid_str(b:int, i:int) -> int =
  let p = ls(b, 44), o = ls(b, 46) in
  let z = ls(b, 47) != 0 ? 0 : (
    let c = ld8(b, p) in
    c == 0 ? ss(b, 47, 2) :
    c == 34 ? (o + 1 < 128 ? (st8(b, 10352 + o, 34) + st8(b, 10352 + o + 1, 0) + ss(b, 47, 1)) : ss(b, 47, 2)) :
    (c == 92 && ld8(b, p + 1) != 0) ? (o + 2 < 128 ? (st8(b, 10352 + o, c) + st8(b, 10352 + o + 1, ld8(b, p + 1)) + ss(b, 46, o + 2) + ss(b, 44, p + 2)) : ss(b, 47, 2)) :
    (o + 1 < 128 ? (st8(b, 10352 + o, c) + ss(b, 46, o + 1) + ss(b, 44, p + 1)) : ss(b, 47, 2))
  ) in b;
/// Iterate step copying numeric JSON-RPC request id verbatim.
fn step_rid_num(b:int, i:int) -> int =
  let p = ls(b, 44), o = ls(b, 46) in
  let c = ld8(b, p) in
  let z = (ls(b, 47) != 0 || w27_mcps_is_digit(c) == 0 || o + 1 >= 128) ? ss(b, 47, 1) : (
    let w1 = st8(b, 10352 + o, c) in
    let w2 = w1 != 999999999 ? ss(b, 46, o + 1) : 0 in
    w2 != 999999999 ? ss(b, 44, p + 1) : 0
  ) in b;
/// Extracts raw JSON-RPC 'id' token (string, number, or null).
fn ext_raw_id(b:int, val_off:int) -> int =
  val_off < 0 ? 0 :
  let c0 = ld8(b, val_off) in
  c0 == 34 ? (
    let z = st8(b, 10352, 34) + ss(b, 44, val_off + 1) + ss(b, 46, 1) + ss(b, 47, 0) in
    let z1 = z != 999999999 ? iterate(step_rid_str, 128, b) : 0 in
    (z1 != 999999999 && ls(b, 47) == 1) ? 1 : 0
  ) :
  (c0 == 45 || w27_mcps_is_digit(c0) == 1) ? (
    let d0 = c0 == 45 ? 1 : 0 in
    let z0 = c0 == 45 ? st8(b, 10352, 45) : 0 in
    let z1 = z0 != 999999999 ? ss(b, 44, val_off + d0) : 0 in
    let z2 = z1 != 999999999 ? ss(b, 46, d0) : 0 in
    let z3 = z2 != 999999999 ? ss(b, 47, 0) : 0 in
    let z4 = z3 != 999999999 ? iterate(step_rid_num, 64, b) : 0 in
    let o = ls(b, 46) in
    (z4 != 999999999 && o > d0) ? (st8(b, 10352 + o, 0) != 999999999 ? 1 : 0) : 0
  ) :
  (c0 == 110 && ld8(b, val_off + 1) == 117 && ld8(b, val_off + 2) == 108 && ld8(b, val_off + 3) == 108) ? (
    let z = st8(b, 10352, 110) + st8(b, 10352 + 1, 117) + st8(b, 10352 + 2, 108) + st8(b, 10352 + 3, 108) + st8(b, 10352 + 4, 0) in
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
  let z0 = bslice_put_u64_le_ret(b, 10240, 0) + bslice_put_u64_le_ret(b, 10336, 0) in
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
  let z1 = s1 != 999999999 ? (st8(b, 180224 + tot, 0) + w27_mcps_fx_close(fd0) + bslice_put_u64_le_ret(b, 10256, 0)) : 0 in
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
  let z2 = cl != 999999999 ? st8(b, 229376 + ls(b, 54), 0) : 0 in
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
fn d_fd(b:int, d:int) -> int = bslice_get_u64_le(b, 48384 + d * 8);
/// Stores directory walker fd for recursion depth d.
fn set_d_fd(b:int, d:int, v:int) -> int = bslice_put_u64_le_ret(b, 48384 + d * 8, v);
/// Returns current getdents64 buffer position for recursion depth d.
fn d_pos(b:int, d:int) -> int = bslice_get_u64_le(b, 48440 + d * 8);
/// Stores current getdents64 buffer position for recursion depth d.
fn set_d_pos(b:int, d:int, v:int) -> int = bslice_put_u64_le_ret(b, 48440 + d * 8, v);
/// Returns valid byte count in getdents64 buffer for recursion depth d.
fn d_nr(b:int, d:int) -> int = bslice_get_u64_le(b, 48496 + d * 8);
/// Stores valid byte count in getdents64 buffer for recursion depth d.
fn set_d_nr(b:int, d:int, v:int) -> int = bslice_put_u64_le_ret(b, 48496 + d * 8, v);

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
      let reclen = bslice_get_u16_le(b, base + 16), dtype = ld8(b, base + 18), nm = base + 19 in
      let np = set_d_pos(b, d, pos + (reclen > 0 ? reclen : nr)) in
      let c0 = ld8(b, nm), c1 = ld8(b, nm + 1), c2 = ld8(b, nm + 2) in
      let is_dot = (c0 == 46 && (c1 == 0 || (c1 == 46 && c2 == 0))) ? 1 : 0 in
      (np == 999999999 || is_dot == 1) ? 0 :
      dtype == 4 ? (
        (ls(b, 61) == 1 && d < 6 && gmsw16_s_eq(b, nm, 3169) == 0) ? (
          let dst = 16128 + (d + 1) * 512 in
          let p0 = copy_str(b, dst, 16128 + d * 512, 510) in
          let p1 = p0 < 509 ? (st8(b, dst + p0, 47) + copy_str(b, dst + p0 + 1, nm, 510 - p0)) : 0 in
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
    let j1 = (ld8(b, 229376 + j) == 9) ? j : (
      let j2 = ss(b, 79, j) in
      j2 != 999999999 ? ls(b, 79) : j
    ) in
    let dup = (ls(b, 77) == 4 && ((j1 - c0) != 1 || ld8(b, 229376 + c0) != 45)) ? 1 : ls(b, 78) in
    ss(b, 78, dup) + ss(b, 77, ls(b, 77) + 1) + ss(b, 75, j1 < le && ld8(b, 229376 + j1) == 9 ? j1 + 1 : j1)
  ) in b;
/// Iterate step scanning dedup table rows and accumulating totals.
fn step_dedup_scan(b:int, k:int) -> int =
  let i = ls(b, 70), ln = ls(b, 71) in
  let z = i >= ln ? 0 : (
    let c = ld8(b, 229376 + i) in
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
  let z = (ln == 0 || w27_mcps_is_ws(ld8(b, s)) == 0) ? 0 : (ss(b, 90, s + 1) + ss(b, 91, ln - 1)) in
  b;
/// Iterate step trimming trailing ASCII whitespace from slice.
fn step_trim_r(b:int, i:int) -> int =
  let s = ls(b, 90), ln = ls(b, 91) in
  let z = (ln == 0 || w27_mcps_is_ws(ld8(b, s + ln - 1)) == 0) ? 0 : ss(b, 91, ln - 1) in
  b;

/// Executes impact-analysis CLI directly and returns MCP tool text.
effect(openat, read, write, close, proc, exit_group) fn run_impact_query(b:int, av:int, alen:int) -> int =
  (av < 0 || ld8(b, av) != 123) ? send_error(b, 1, 180, 6, 215, 14) :
  let fv = find_key(b, av, alen, 371, 4) in
  let fok = fv >= 0 ? ext_jstr(b, fv, 10752, 256) : 0 in
  let sv = fok == 1 ? find_key(b, av, alen, 376, 6) : (0 - 1) in
  let sok = sv >= 0 ? ext_jstr(b, sv, 11008, 128) : 0 in
  (fok == 0 || sok == 0) ? send_error(b, 1, 180, 6, 215, 14) :
  is_valid_qfile(b, 10752) == 0 ? send_error(b, 1, 180, 6, 230, 17) :
  is_valid_sym(b, 11008) == 0 ? send_error(b, 1, 180, 6, 248, 19) :
  file_size_rel(b, 10752) < 0 ? send_tool_text(b, 395359, 14, 1) :
  file_size_rel(b, 395264) < 0 ? send_tool_text(b, 395303, 55, 1) :
  let z0 = bslice_put_u64_le_ret(b, 10272, b + 395264) in
  let z1 = z0 != 999999999 ? bslice_put_u64_le_ret(b, 10272 + 8, b + 10752) : 0 in
  let z2 = z1 != 999999999 ? bslice_put_u64_le_ret(b, 10272 + 16, b + 11008) : 0 in
  let z3 = z2 != 999999999 ? bslice_put_u64_le_ret(b, 10272 + 24, b + 395296) : 0 in
  let z4 = z3 != 999999999 ? bslice_put_u64_le_ret(b, 10272 + 32, 0) : 0 in
  let rc = z4 != 999999999 ? run_exec_argv(b, 395264) : (0 - 1) in
  send_tool_text(b, 180224, ls(b, 53), rc != 0 ? 1 : 0);

/// Returns 1 if symbol-store path argument is safe (no '..'), else 0.
fn is_valid_store_path(b:int, off:int) -> int =
  let c0 = ld8(b, off) in
  (c0 == 0 || c0 == 47) ? 0 :
  let z = ss(b, 0, off) + ss(b, 2, 0) in
  let z1 = z != 999999999 ? iterate(step_val_file, 256, b) : 0 in
  (z1 != 999999999 && ls(b, 2) == 1) ? 1 : 0;

/// Executes gs doctor directly without shell and returns MCP tool text.
effect(openat, read, write, close, proc, exit_group) fn run_doctor_direct(b:int) -> int =
  file_size_rel(b, 395520) < 0 ? send_tool_text(b, 394316, 41, 0) :
  let z0 = bslice_put_u64_le_ret(b, 10272, b + 395520) in
  let z1 = z0 != 999999999 ? bslice_put_u64_le_ret(b, 10272 + 8, b + 395548) : 0 in
  let z2 = z1 != 999999999 ? bslice_put_u64_le_ret(b, 10272 + 16, 0) : 0 in
  let rc = z2 != 999999999 ? run_exec_argv(b, 395520) : (0 - 1) in
  send_tool_text(b, 180224, ls(b, 53), rc != 0 ? 1 : 0);

/// Executes verification gate directly without shell and returns MCP text.
effect(openat, read, write, close, proc, exit_group) fn run_verify_direct(b:int) -> int =
  file_size_rel(b, 395555) < 0 ? send_tool_text(b, 394259, 56, 0) :
  let z0 = bslice_put_u64_le_ret(b, 10272, b + 395555) in
  let z1 = z0 != 999999999 ? bslice_put_u64_le_ret(b, 10272 + 8, b + 395582) : 0 in
  let z2 = z1 != 999999999 ? bslice_put_u64_le_ret(b, 10272 + 16, 0) : 0 in
  let rc = z2 != 999999999 ? run_exec_argv(b, 395555) : (0 - 1) in
  send_tool_text(b, 180224, ls(b, 53), rc != 0 ? 1 : 0);

/// Executes symbol-store query directly and returns MCP tool text.
effect(openat, read, write, close, proc, exit_group) fn run_sym_query(b:int, av:int, alen:int) -> int =
  (av < 0 || ld8(b, av) != 123) ? send_error(b, 1, 180, 6, 215, 14) :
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
  let z0 = bslice_put_u64_le_ret(b, 10272, b + 395588) in
  let z1 = z0 != 999999999 ? bslice_put_u64_le_ret(b, 10272 + 8, b + 395622) : 0 in
  let z2 = z1 != 999999999 ? bslice_put_u64_le_ret(b, 10272 + 16, b + 11264) : 0 in
  let z3 = z2 != 999999999 ? bslice_put_u64_le_ret(b, 10272 + 24, b + 11008) : 0 in
  let z4 = z3 != 999999999 ? bslice_put_u64_le_ret(b, 10272 + 32, b + 395296) : 0 in
  let z5 = z4 != 999999999 ? bslice_put_u64_le_ret(b, 10272 + 40, 0) : 0 in
  let rc = z5 != 999999999 ? run_exec_argv(b, 395588) : (0 - 1) in
  send_tool_text(b, 180224, ls(b, 53), rc != 0 ? 1 : 0);


/// Executes spec-gen CLI directly and returns MCP tool text.
effect(openat, read, write, close, proc, exit_group) fn run_spec_direct(b:int, av:int, alen:int) -> int =
  file_size_rel(b, 396100) < 0 ? send_tool_text(b, 396171, 51, 1) :
  let zf = st8(b, 11008, 0) in
  let fv = (zf != 999999999 && av >= 0 && ld8(b, av) == 123) ? find_key(b, av, alen, 396145, 6) : (0 - 1) in
  let fok = fv >= 0 ? ext_jstr(b, fv, 11008, 128) : 1 in
  let is_j = (fok != 0 && gmsw16_s_eq(b, 11008, 396152) == 1) ? 1 : 0 in
  let is_c = (fok != 0 && gmsw16_s_eq(b, 11008, 396157) == 1) ? 1 : 0 in
  let z0 = bslice_put_u64_le_ret(b, 10272, b + 396100) in
  let z1 = z0 != 999999999 ? bslice_put_u64_le_ret(b, 10272 + 8, is_j == 1 ? (b + 396130) : (is_c == 1 ? (b + 396137) : 0)) : 0 in
  let z2 = z1 != 999999999 ? bslice_put_u64_le_ret(b, 10272 + 16, 0) : 0 in
  let rc = z2 != 999999999 ? run_exec_argv(b, 396100) : (0 - 1) in
  send_tool_text(b, 180224, ls(b, 53), rc != 0 ? 1 : 0);

/// Initializes pool bytes at b+396420 (76 B): ".gs-cache/cas/gs_land.elf | --txlog | --dry-run | --selftest | tx...".
fn lnd_a(b:int) -> int = bslice_put_u64_le_ret(b, 396420, 7521962881231054638)+bslice_put_u64_le_ret(b, 396428, 8315667409564544869)+bslice_put_u64_le_ret(b, 396436, 7810700137627479135)+st8(b,396444,102)+st8(b,396445,0)+bslice_put_u64_le_ret(b, 396446, 29114434269228333)+bslice_put_u64_le_ret(b, 396454, 8462876649416043821)+st8(b,396462,110)+st8(b,396463,0)+bslice_put_u64_le_ret(b, 396464, 7310580710873705773)+st8(b,396472,115)+st8(b,396473,116)+st8(b,396474,0)+st8(b,396475,116)+st8(b,396476,120)+st8(b,396477,108)+st8(b,396478,111)+st8(b,396479,103)+st8(b,396480,0)+st8(b,396481,109)+st8(b,396482,111)+st8(b,396483,100)+st8(b,396484,101)+st8(b,396485,0)+bslice_put_u64_le_ret(b, 396486, 8391162081330357619)+st8(b,396494,0)+st8(b,396495,97);
/// Initializes pool bytes at b+396496 (146 B): "pply | E_LAND_MISSING: build .gs-cache/cas/gs_land.elf | E_LAND_U...".
fn lnd_b(b:int) -> int = st8(b,396496,112)+st8(b,396497,112)+st8(b,396498,108)+st8(b,396499,121)+st8(b,396500,0)+bslice_put_u64_le_ret(b, 396501, 5575249966601625413)+bslice_put_u64_le_ret(b, 396509, 2322246959426130761)+bslice_put_u64_le_ret(b, 396517, 7434915650522936674)+bslice_put_u64_le_ret(b, 396525, 3415250668475329907)+bslice_put_u64_le_ret(b, 396533, 7809087165898645859)+bslice_put_u64_le_ret(b, 396541, 28829629450317409)+bslice_put_u64_le_ret(b, 396549, 6151710718905048901)+bslice_put_u64_le_ret(b, 396557, 8679597816492278099)+bslice_put_u64_le_ret(b, 396565, 8462656715650199404)+bslice_put_u64_le_ret(b, 396573, 8245853562327102057)+bslice_put_u64_le_ret(b, 396581, 7310254125838462240)+bslice_put_u64_le_ret(b, 396589, 11668513017325164)+bslice_put_u64_le_ret(b, 396597, 5281668301935173445)+bslice_put_u64_le_ret(b, 396605, 4199412366864310084)+bslice_put_u64_le_ret(b, 396613, 8532478930809352736)+bslice_put_u64_le_ret(b, 396621, 8079569221898674277)+bslice_put_u64_le_ret(b, 396629, 8462656715650266209)+st8(b,396637,105)+st8(b,396638,114)+st8(b,396639,101)+st8(b,396640,100)+st8(b,396641,0);
/// Initializes land-tool string pool in arena buffer b.
fn init_land_pool(b:int) -> int = lnd_a(b)+lnd_b(b);

/// Returns 1 if txlog path argument is safe (no '..'), else 0.
fn is_valid_txlog(b:int, off:int) -> int =
  let c0 = ld8(b, off) in
  (c0 == 0 || c0 == 47) ? 0 :
  let z = ss(b, 0, off) + ss(b, 2, 0) in
  let z1 = z != 999999999 ? iterate(step_val_file, 256, b) : 0 in
  (z1 != 999999999 && ls(b, 2) == 1) ? 1 : 0;

/// Executes gs land directly on validated txlog and returns MCP text.
effect(openat, read, write, close, proc, exit_group) fn run_land_direct(b:int, av:int, alen:int) -> int =
  file_size_rel(b, 396420) < 0 ? send_tool_text(b, 396501, 47, 1) :
  let zm = st8(b, 11008, 0) in
  let mv = (zm != 999999999 && av >= 0 && ld8(b, av) == 123) ? find_key(b, av, alen, 396481, 4) : (0 - 1) in
  let mok = mv >= 0 ? ext_jstr(b, mv, 11008, 128) : 1 in
  let is_st = (mok != 0 && gmsw16_s_eq(b, 11008, 396486) == 1) ? 1 : 0 in
  let is_ap = (mok != 0 && gmsw16_s_eq(b, 11008, 396495) == 1) ? 1 : 0 in
  is_st == 1 ? (
    let z0 = bslice_put_u64_le_ret(b, 10272, b + 396420) in
    let z1 = z0 != 999999999 ? bslice_put_u64_le_ret(b, 10272 + 8, b + 396464) : 0 in
    let z2 = z1 != 999999999 ? bslice_put_u64_le_ret(b, 10272 + 16, 0) : 0 in
    let rc = z2 != 999999999 ? run_exec_argv(b, 396420) : (0 - 1) in
    send_tool_text(b, 180224, ls(b, 53), rc != 0 ? 1 : 0)
  ) : (
    let zt = st8(b, 10752, 0) in
    let tv = (zt != 999999999 && av >= 0 && ld8(b, av) == 123) ? find_key(b, av, alen, 396475, 5) : (0 - 1) in
    let tok = tv >= 0 ? ext_jstr(b, tv, 10752, 256) : 0 in
    tok == 0 ? send_tool_text(b, 396549, 47, 1) :
    is_valid_txlog(b, 10752) == 0 ? send_tool_text(b, 396597, 44, 1) :
    let z0 = bslice_put_u64_le_ret(b, 10272, b + 396420) in
    let z1 = z0 != 999999999 ? bslice_put_u64_le_ret(b, 10272 + 8, b + 396446) : 0 in
    let z2 = z1 != 999999999 ? bslice_put_u64_le_ret(b, 10272 + 16, b + 10752) : 0 in
    let z3 = z2 != 999999999 ? bslice_put_u64_le_ret(b, 10272 + 24, is_ap == 1 ? 0 : (b + 396454)) : 0 in
    let z4 = z3 != 999999999 ? bslice_put_u64_le_ret(b, 10272 + 32, 0) : 0 in
    let rc = z4 != 999999999 ? run_exec_argv(b, 396420) : (0 - 1) in
    send_tool_text(b, 180224, ls(b, 53), rc != 0 ? 1 : 0)
  );

/// Initializes pool bytes at b+396660 (83 B): "bootstrap/gs-seed.x86_64.elf | --det-compile | .gs-cache/cas/mcp_...".
fn brt_a(b:int)->int=bslice_put_u64_le_ret(b, 396660, 7021802808247545698)+bslice_put_u64_le_ret(b, 396668, 7306372609525362544)+bslice_put_u64_le_ret(b, 396676, 3762299225194901092)+st8(b,396684,46)+st8(b,396685,101)+st8(b,396686,108)+st8(b,396687,102)+st8(b,396688,0)+bslice_put_u64_le_ret(b, 396689, 8026308938844876077)+st8(b,396697,109)+st8(b,396698,112)+st8(b,396699,105)+st8(b,396700,108)+st8(b,396701,101)+st8(b,396702,0)+bslice_put_u64_le_ret(b, 396703, 7521962881231054638)+bslice_put_u64_le_ret(b, 396711, 7164434754817961829)+bslice_put_u64_le_ret(b, 396719, 3342916023612497776)+st8(b,396727,101)+st8(b,396728,108)+st8(b,396729,102)+st8(b,396730,0)+bslice_put_u64_le_ret(b, 396731, 8030878204395662637)+st8(b,396739,108)+st8(b,396740,97)+st8(b,396741,116)+st8(b,396742,101);
/// Initializes pool bytes at b+396743 (96 B): "--cli | --regions | --scalars | 0 | E_BUILD_USAGE: valid file req...".
fn brt_b(b:int)->int=st8(b,396743,0)+st8(b,396744,45)+st8(b,396745,45)+st8(b,396746,99)+st8(b,396747,108)+st8(b,396748,105)+st8(b,396749,0)+bslice_put_u64_le_ret(b, 396750, 7957694959391485229)+st8(b,396758,115)+st8(b,396759,0)+bslice_put_u64_le_ret(b, 396760, 8241987958600838445)+st8(b,396768,115)+st8(b,396769,0)+st8(b,396770,48)+st8(b,396771,0)+bslice_put_u64_le_ret(b, 396772, 6864695609866215237)+bslice_put_u64_le_ret(b, 396780, 8511867364952855381)+bslice_put_u64_le_ret(b, 396788, 7811887317960453217)+bslice_put_u64_le_ret(b, 396796, 8244249722772136037)+st8(b,396804,101)+st8(b,396805,100)+st8(b,396806,0)+bslice_put_u64_le_ret(b, 396807, 5281982728019009349)+bslice_put_u64_le_ret(b, 396815, 7142773086940123987)+bslice_put_u64_le_ret(b, 396823, 7811904092962057313)+bslice_put_u64_le_ret(b, 396831, 32778032530202724);
/// Initializes build/run/test command string pool in arena buffer b.
fn init_brt_pool(b:int)->int=brt_a(b)+brt_b(b);
/// Executes gs build directly without shell and returns MCP tool text.
effect(openat,read,write,close,proc,exit_group) fn run_build_direct(b:int,av:int,alen:int)->int=let zf=st8(b,10752,0) in let fv=(zf!=999999999&&av>=0&&ld8(b,av)==123)?find_key(b,av,alen,371,4):(0-1) in let fok=fv>=0?ext_jstr(b,fv,10752,256):0 in (fok==0||is_valid_qfile(b,10752)==0)?send_tool_text(b,396772,34,1):let z0=bslice_put_u64_le_ret(b, 10272, b+396660)+bslice_put_u64_le_ret(b, 10280, b+396689)+bslice_put_u64_le_ret(b, 10288, b+10752)+bslice_put_u64_le_ret(b, 10296, b+396703)+bslice_put_u64_le_ret(b, 10304, b+396731)+bslice_put_u64_le_ret(b, 10312, b+396744)+bslice_put_u64_le_ret(b, 10320, b+396750)+bslice_put_u64_le_ret(b, 10328, b+396770)+bslice_put_u64_le_ret(b, 10336, b+396760)+bslice_put_u64_le_ret(b, 10344, b+396770)+bslice_put_u64_le_ret(b, 10352, 0) in let rc=z0!=999999999?run_exec_argv(b,396660):(0-1) in send_tool_text(b,180224,ls(b,53),rc!=0?1:0);
/// Executes gs run directly without shell and returns MCP tool text.
effect(openat,read,write,close,proc,exit_group) fn run_run_direct(b:int)->int=file_size_rel(b,396703)<0?send_tool_text(b,396807,31,1):let z0=bslice_put_u64_le_ret(b, 10272, b+396703)+bslice_put_u64_le_ret(b, 10280, 0) in let rc=z0!=999999999?run_exec_argv(b,396703):(0-1) in send_tool_text(b,180224,ls(b,53),rc!=0?1:0);
/// Executes gs test directly without shell and returns MCP tool text.
effect(openat,read,write,close,proc,exit_group) fn run_test_direct(b:int)->int=let z0=bslice_put_u64_le_ret(b, 10272, b+396420)+bslice_put_u64_le_ret(b, 10280, b+396464)+bslice_put_u64_le_ret(b, 10288, 0) in let rc=z0!=999999999?run_exec_argv(b,396420):(0-1) in send_tool_text(b,180224,ls(b,53),rc!=0?1:0);

/// Initializes pool bytes at b+396848 (35 B): "sym_commit | commit | --base | base | NONE".
fn smc_a(b:int)->int=bslice_put_u64_le_ret(b, 396848, 7885080995189062003)+bslice_put_u64_le_ret(b, 396856, 7596848471613666409)+bslice_put_u64_le_ret(b, 396864, 7310293694445060212)+bslice_put_u64_le_ret(b, 396872, 5714505412907196928)+st8(b,396880,78)+st8(b,396881,69)+st8(b,396882,0);
/// Checks availability of symstore commit binary for direct execution.
effect(openat,read,write,close,proc,exit_group) fn smc_exec(b:int)->int=file_size_rel(b,395588)<0?send_tool_text(b,395711,61,1):let z0=bslice_put_u64_le_ret(b, 10272, b+395588)+bslice_put_u64_le_ret(b, 10280, b+396859)+bslice_put_u64_le_ret(b, 10288, b+11264)+bslice_put_u64_le_ret(b, 10296, b+11008)+bslice_put_u64_le_ret(b, 10304, b+10752)+bslice_put_u64_le_ret(b, 10312, b+396866)+bslice_put_u64_le_ret(b, 10320, b+397000)+bslice_put_u64_le_ret(b, 10328, 0) in let rc=z0!=999999999?run_exec_argv(b,395588):(0-1) in send_tool_text(b,180224,ls(b,53),rc!=0?1:0);
/// Executes symstore commit directly without shell and returns MCP text.
effect(openat,read,write,close,proc,exit_group) fn run_sym_commit(b:int,av:int,alen:int)->int=(av<0||ld8(b,av)!=123)?send_error(b,1,180,6,215,14):let sv=find_key(b,av,alen,376,6) in let sok=sv>=0?ext_jstr(b,sv,11008,128):0 in (sok==0||is_valid_sym(b,11008)==0)?send_error(b,1,180,6,248,19):let fv=find_key(b,av,alen,371,4) in let fok=fv>=0?ext_jstr(b,fv,10752,256):0 in (fok==0||is_valid_store_path(b,10752)==0)?send_error(b,1,180,6,230,17):let c0=copy_str(b,11264,395628,128)+copy_str(b,397000,396878,128) in let tv=c0!=999999999?find_key(b,av,alen,395638,5):(0-1) in let tok=tv>=0?ext_jstr(b,tv,11264,128):1 in (tok==0||is_valid_store_path(b,11264)==0)?send_error(b,1,180,6,230,17):let bv=find_key(b,av,alen,396873,4) in let bok=bv>=0?ext_jstr(b,bv,397000,128):1 in bok==0?send_error(b,1,180,6,215,14):smc_exec(b);

/// Initializes pool bytes at b+397136 (39 B): "gsd_status | gsd_sock | .gs-cache/gsd.sock".
fn gsd_p1(b:int)->int=bslice_put_u64_le_ret(b, 397136, 8386112020011053927)+st8(b,397144,117)+st8(b,397145,115)+st8(b,397146,0)+bslice_put_u64_le_ret(b, 397147, 7738151126064984935)+st8(b,397155,0)+bslice_put_u64_le_ret(b, 397156, 7521962881231054638)+bslice_put_u64_le_ret(b, 397164, 8030813569499475813)+st8(b,397172,99)+st8(b,397173,107)+st8(b,397174,0);
/// Initializes pool bytes at b+397175 (108 B): "{\"transport\":\"gsd_sock\",\"sock\":\" | \",\"active\":true,\"fa...".
fn gsd_p2(b:int)->int=bslice_put_u64_le_ret(b, 397175, 8102941519380750971)+bslice_put_u64_le_ret(b, 397183, 8315652870044414575)+bslice_put_u64_le_ret(b, 397191, 3180222361692757860)+bslice_put_u64_le_ret(b, 397199, 2466321590563861282)+st8(b,397207,0)+bslice_put_u64_le_ret(b, 397208, 8532478939210329122)+bslice_put_u64_le_ret(b, 397216, 3199092244753293925)+bslice_put_u64_le_ret(b, 397224, 7161113100310111778)+bslice_put_u64_le_ret(b, 397232, 7310021023967617643)+st8(b,397240,99)+st8(b,397241,116)+st8(b,397242,34)+st8(b,397243,125)+st8(b,397244,0)+bslice_put_u64_le_ret(b, 397245, 8532478939210329122)+bslice_put_u64_le_ret(b, 397253, 7310305785735160421)+bslice_put_u64_le_ret(b, 397261, 7017290382143005228)+bslice_put_u64_le_ret(b, 397269, 8244230691045403491)+st8(b,397277,101)+st8(b,397278,99)+st8(b,397279,116)+st8(b,397280,34)+st8(b,397281,125)+st8(b,397282,0);
/// Initializes gsd daemon socket/status string pool in arena buffer b.
fn init_gsd_pool(b:int)->int=gsd_p1(b)+gsd_p2(b);
/// Resolves gsd Unix socket path from args or default location.
fn gsd_resolve_sock(b:int,av:int,alen:int)->int=let c0=copy_str(b,397320,397156,128) in let sv=(c0!=999999999&&av>=0&&ld8(b,av)==123)?find_key(b,av,alen,397147,8):(0-1) in let sok=sv>=0?ext_jstr(b,sv,397320,128):1 in (sok==0||is_valid_store_path(b,397320)==0)?0:1;
/// Probes whether gsd daemon socket is reachable and active.
effect(openat, read, close, proc) fn gsd_dispatch_state(b:int,av:int,alen:int)->int=gsd_resolve_sock(b,av,alen)==0?(0-1):(file_size_rel(b,397320)>=0?1:0);
/// 64-bit integer mixing hash used for gsd authentication tags.
fn gmsw16_gsd_mix64(x:int)->int=let a=(x^((x>>30)&17179869183)) in let b1=a*2654435761 in let c=(b1^((b1>>27)&137438953471)) in let d=c*2246822519 in (d^((d>>31)&8589934591));
/// Computes challenge-response auth tag from key, challenge, and value.
fn gsd_auth_tag(key:int,chal:int,val:int)->int=gmsw16_gsd_mix64(gmsw16_gsd_mix64(key^chal)^(val+9973));
/// Initializes pool bytes at b+403080 (22 B): "/var/lib/gsd/auth.key".
fn gsd_wr_key_path(b:int)->int=let a=st8(b,403080,47)+st8(b,403081,118)+st8(b,403082,97)+st8(b,403083,114) in let b1=st8(b,403084,47)+st8(b,403085,108)+st8(b,403086,105)+st8(b,403087,98) in let c=st8(b,403088,47)+st8(b,403089,103)+st8(b,403090,115)+st8(b,403091,100) in let d=st8(b,403092,47)+st8(b,403093,97)+st8(b,403094,117)+st8(b,403095,116) in let e=st8(b,403096,104)+st8(b,403097,46)+st8(b,403098,107)+st8(b,403099,101) in let f=st8(b,403100,121)+st8(b,403101,0) in (a+b1+c+d+e+f)&0;
/// Initializes pool bytes at b+397320 (18 B): "/run/gsd/gsd.sock".
fn gsd_wr_prod_sock(b:int)->int=let a=st8(b,397320,47)+st8(b,397321,114)+st8(b,397322,117)+st8(b,397323,110) in let b1=st8(b,397324,47)+st8(b,397325,103)+st8(b,397326,115)+st8(b,397327,100) in let c=st8(b,397328,47)+st8(b,397329,103)+st8(b,397330,115)+st8(b,397331,100) in let d=st8(b,397332,46)+st8(b,397333,115)+st8(b,397334,111)+st8(b,397335,99) in let e=st8(b,397336,107)+st8(b,397337,0) in 17+((a+b1+c+d+e)&0);
/// Resolves gsd status Unix socket path from args or default.
fn gsd_resolve_status_sock(b:int,av:int,alen:int)->int=let sv=(av>=0&&ld8(b,av)==123)?find_key(b,av,alen,397147,8):(0-1) in sv>=0?(let sok=ext_jstr(b,sv,397320,128) in (sok==0||is_valid_store_path(b,397320)==0)?0:1):(let _w=gsd_wr_prod_sock(b) in 1+(_w&0));
/// Iterate step reading 32-byte gsd health response frame.
effect(read) fn gsd_rx32_step(b:int,i:int)->int=let done=ld8(b,403160) in let got=ld8(b,403161) in (done==1||got>=32)?b:(let fd=ld8(b,403168)|(ld8(b,403169)<<8)|(ld8(b,403170)<<16)|(ld8(b,403171)<<24)|(ld8(b,403172)<<32)|(ld8(b,403173)<<40)|(ld8(b,403174)<<48)|(ld8(b,403175)<<56) in let n=sys_read(fd,b+403032+got,32-got) in n<=0?(let u=st8(b,403160,1) in u!=999999999?b:b):(let u=st8(b,403161,got+n) in u!=999999999?b:b));
/// Performs GHB3 health probe over Unix/TCP socket to gsd daemon.
effect(openat, net_tcp, read, write, close, proc) fn gsd_probe_ghb3(b:int)->int=let slen=slen(b,397320,128) in let sret=gsd1_build_sun(b,slen) in sret<0?0:(let _kp=gsd_wr_key_path(b) in let kfd=sys_openat(0-100,b+403080+(_kp&0),655360,0) in kfd<0?0:(let kn=sys_read(kfd,b+403064,8) in let _kc=sys_close(kfd) in kn!=8?(0+(_kc&0)):(let key=ld8(b,403064)|(ld8(b,403065)<<8)|(ld8(b,403066)<<16)|(ld8(b,403067)<<24)|(ld8(b,403068)<<32)|(ld8(b,403069)<<40)|(ld8(b,403070)<<48)|(ld8(b,403071)<<56) in let fd=sys_socket(1,1,0) in fd<0?0:(let cr=sys_connect(fd,b+397736,2+slen+1) in cr!=0?(let _cl=sys_close(fd) in 0+(_cl&0)):(let term=1 in let kep=1 in let meta=1|(kep<<16) in let tag=gsd_auth_tag(key,term^kep,meta) in let w0=bslice_put_u64_le_ret(b, 403000, 1212697417)+bslice_put_u64_le_ret(b, 403008, meta)+bslice_put_u64_le_ret(b, 403016, term)+bslice_put_u64_le_ret(b, 403024, tag) in let wn=sys_write(fd,b+403000+(w0&0),32) in wn!=32?(let _cl=sys_close(fd) in 0+(_cl&0)):(let r0=st8(b,403160,0)+st8(b,403161,0)+bslice_put_u64_le_ret(b, 403168, fd) in let _ri=r0!=999999999?iterate(gsd_rx32_step,32,b):b in let got=ld8(b,403161) in let _cl=sys_close(fd) in got!=32?(0+(_cl&0)):(let amagic=ld8(b,403032)|(ld8(b,403033)<<8)|(ld8(b,403034)<<16)|(ld8(b,403035)<<24)|(ld8(b,403036)<<32)|(ld8(b,403037)<<40)|(ld8(b,403038)<<48)|(ld8(b,403039)<<56) in let aseq=ld8(b,403040)|(ld8(b,403041)<<8)|(ld8(b,403042)<<16)|(ld8(b,403043)<<24)|(ld8(b,403044)<<32)|(ld8(b,403045)<<40)|(ld8(b,403046)<<48)|(ld8(b,403047)<<56) in let ath=ld8(b,403048)|(ld8(b,403049)<<8)|(ld8(b,403050)<<16)|(ld8(b,403051)<<24)|(ld8(b,403052)<<32)|(ld8(b,403053)<<40)|(ld8(b,403054)<<48)|(ld8(b,403055)<<56) in let atag=ld8(b,403056)|(ld8(b,403057)<<8)|(ld8(b,403058)<<16)|(ld8(b,403059)<<24)|(ld8(b,403060)<<32)|(ld8(b,403061)<<40)|(ld8(b,403062)<<48)|(ld8(b,403063)<<56) in let exp=gsd_auth_tag(key,term^kep,aseq^ath) in (amagic==1212697417&&atag==exp)?(1+(_cl&0)):(0+(_cl&0)))))))));
/// Executes gsd_status MCP tool returning socket/direct health state.
effect(openat, net_tcp, read, write, close, proc) fn run_gsd_status(b:int,av:int,alen:int)->int=gsd_resolve_status_sock(b,av,alen)==0?send_error(b,1,180,6,230,17):let act=gsd_probe_ghb3(b) in let n0=32 in let n1=slen(b,397320,128) in let n2=act==1?36:37 in let c0=copy_str(b,12032,397175,64)+copy_str(b,12032+n0,397320,128)+copy_str(b,12032+n0+n1,act==1?397208:397245,64) in c0!=999999999?send_tool_text(b,12032,n0+n1+n2,0):send_error(b,1,180,6,215,14);

/// Initializes pool bytes at b+402000 (54 B): "context | ?hole | eval | payload | frame | Malformed GSD1 frame".
fn gsd1_p1(b:int)->int=bslice_put_u64_le_ret(b, 402000, 32783474438860643)+st8(b,402008,63)+st8(b,402009,104)+st8(b,402010,111)+st8(b,402011,108)+st8(b,402012,101)+st8(b,402013,0)+st8(b,402014,101)+st8(b,402015,118)+st8(b,402016,97)+st8(b,402017,108)+st8(b,402018,0)+bslice_put_u64_le_ret(b, 402019, 28254628860223856)+st8(b,402027,102)+st8(b,402028,114)+st8(b,402029,97)+st8(b,402030,109)+st8(b,402031,101)+st8(b,402032,0)+bslice_put_u64_le_ret(b, 402033, 7308623593077498189)+bslice_put_u64_le_ret(b, 402041, 7358935960648097892)+st8(b,402049,114)+st8(b,402050,97)+st8(b,402051,109)+st8(b,402052,101)+st8(b,402053,0);
/// Initializes pool bytes at b+402054 (128 B): "{\"transport\":\"gsd_sock\",\"proto\":\"GSD1\",\"op\": | ,\"bytes...".
fn gsd1_p2(b:int)->int=bslice_put_u64_le_ret(b, 402054, 8102941519380750971)+bslice_put_u64_le_ret(b, 402062, 8315652870044414575)+bslice_put_u64_le_ret(b, 402070, 3180222361692757860)+bslice_put_u64_le_ret(b, 402078, 4189033149284642850)+bslice_put_u64_le_ret(b, 402086, 2462380691259868962)+st8(b,402094,111)+st8(b,402095,112)+st8(b,402096,34)+st8(b,402097,58)+st8(b,402098,0)+bslice_put_u64_le_ret(b, 402099, 2482439370538361388)+st8(b,402107,58)+st8(b,402108,0)+bslice_put_u64_le_ret(b, 402109, 7311146993687011884)+bslice_put_u64_le_ret(b, 402117, 3199090019644357154)+bslice_put_u64_le_ret(b, 402125, 7161113100310111778)+bslice_put_u64_le_ret(b, 402133, 7310021023967617643)+st8(b,402141,99)+st8(b,402142,116)+st8(b,402143,34)+st8(b,402144,125)+st8(b,402145,0)+bslice_put_u64_le_ret(b, 402146, 7311146993687011884)+bslice_put_u64_le_ret(b, 402154, 2462454651370617378)+bslice_put_u64_le_ret(b, 402162, 7738135660106375526)+bslice_put_u64_le_ret(b, 402170, 7162256579379739170)+st8(b,402178,116)+st8(b,402179,34)+st8(b,402180,125)+st8(b,402181,0);
/// Initializes GSD1 framed RPC string pool in arena buffer b.
fn init_gsd1_pool(b:int)->int=gsd1_p1(b)+gsd1_p2(b);
/// Iterate step zeroing a byte range inside GSD1 scratch struct.
fn gsd1_zero_s(b:int,i:int)->int=let r=st8(b,397736+i,0) in r>=0?b:b;
/// Iterate step copying Unix socket path into sockaddr_un.sun_path.
fn gsd1_cp_sun(b:int,i:int)->int=let r=st8(b,397738+i,ld8(b,397320+i)) in r>=0?b:b;
/// Builds sockaddr_un structure for validated Unix socket path length.
fn gsd1_build_sun(b:int,plen:int)->int=(plen<1||plen>107)?(0-1):let z=iterate(gsd1_zero_s,110,b) in let h=st8(b,397736,1)+st8(b,397737,0) in let c=(z!=999999999&&h!=999999999)?iterate(gsd1_cp_sun,plen,b):0 in let n=c!=999999999?st8(b,397738+plen,0):0 in n!=999999999?110:(0-1);
/// Iterate step copying GSD1 payload bytes into frame buffer.
fn gsd1_cp_pay(b:int,i:int)->int=let r=st8(b,397872+i,ld8(b,397448+i)) in r>=0?b:b;
/// Encodes GSD1 binary RPC request frame header and payload.
fn gsd1_encode_frame(b:int,op:int,plen:int)->int=(op<1||op>4)?(0-1):(plen<0||plen>4088)?(0-2):let h=st8(b,397864,71)+st8(b,397865,83)+st8(b,397866,68)+st8(b,397867,49)+st8(b,397868,op)+st8(b,397869,0)+st8(b,397870,(plen>>8)&255)+st8(b,397871,plen&255) in let c=(h!=999999999&&plen>0)?iterate(gsd1_cp_pay,plen,b):0 in c!=999999999?(8+plen):(0-3);
/// Validates GSD1 binary RPC request frame magic and length bounds.
fn gsd1_validate_frame(b:int,foff:int,tlen:int)->int=tlen<8?(0-1):(ld8(b,foff)!=71||ld8(b,foff+1)!=83||ld8(b,foff+2)!=68||ld8(b,foff+3)!=49)?(0-2):let op=ld8(b,foff+4) in let rsv=ld8(b,foff+5) in let plen=(ld8(b,foff+6)<<8)|ld8(b,foff+7) in (op<1||op>4)?(0-3):rsv!=0?(0-4):plen>4088?(0-5):tlen!=(8+plen)?(0-6):op;
/// Formats 1..3 digit unsigned integer into buffer b at dst.
fn gsd1_fmt_u(b:int,dst:int,v:int)->int=v>=100?st8(b,dst,48+(v/100)%10)+st8(b,dst+1,48+(v/10)%10)+st8(b,dst+2,48+v%10):v>=10?st8(b,dst,48+(v/10)%10)+st8(b,dst+1,48+v%10):st8(b,dst,48+v%10);
/// Returns decimal digit count (1..3) for small unsigned integer v.
fn gsd1_u_len(v:int)->int=v>=100?3:v>=10?2:1;

/// Initializes pool bytes at b+402320 (43 B): "gsd_port | ,\"active\":true,\"fallback\":\"none\"}".
fn gsd1_tcp_pool(b:int)->int=bslice_put_u64_le_ret(b, 402320, 8390891584172094311)+st8(b,402328,0)+bslice_put_u64_le_ret(b, 402329, 7311146993687011884)+bslice_put_u64_le_ret(b, 402337, 2462454651370617378)+bslice_put_u64_le_ret(b, 402345, 7738135660106375526)+bslice_put_u64_le_ret(b, 402353, 2478508594805488162)+st8(b,402361,125)+st8(b,402362,0);
/// Iterate step parsing ASCII decimal digits for GSD1 TCP port.
fn gsd1_pstep(b:int,i:int)->int=ls(b,98)!=0?b:let ch=ld8(b,ls(b,97)) in (ch>=48&&ch<=57)?(let z=ss(b,96,ls(b,96)*10+(ch-48))+ss(b,97,ls(b,97)+1) in z!=999999999?b:b):(let z=ss(b,98,1) in z!=999999999?b:b);
/// Parses validated TCP port integer from string at voff.
fn gsd1_parse_port(b:int,voff:int)->int=let ch0=ld8(b,voff) in (ch0<48||ch0>57)?(0-1):let z0=ss(b,96,0)+ss(b,97,voff)+ss(b,98,0) in let z1=z0!=999999999?iterate(gsd1_pstep,6,b):0 in z1!=999999999?ls(b,96):(0-1);
/// Builds IPv4 loopback sockaddr_in structure for given TCP port.
fn gsd1_build_sin_lo(b:int,port:int)->int=let z=iterate(gsd1_zero_s,16,b) in let s=st8(b,397736,2)+st8(b,397737,0)+st8(b,397738,(port>>8)&255)+st8(b,397739,port&255)+st8(b,397740,127)+st8(b,397741,0)+st8(b,397742,0)+st8(b,397743,1) in (z!=999999999&&s!=999999999)?16:(0-1);
/// Validates received GSD1 binary RPC response frame magic and length.
fn gsd1_validate_rx(b:int,foff:int,tlen:int)->int=tlen<8?(0-1):(ld8(b,foff)!=71||ld8(b,foff+1)!=83||ld8(b,foff+2)!=68||ld8(b,foff+3)!=49)?(0-2):let op=ld8(b,foff+4)&127 in let rsv=ld8(b,foff+5) in let plen=(ld8(b,foff+6)<<8)|ld8(b,foff+7) in (op<1||op>4)?(0-3):rsv!=0?(0-4):plen>4088?(0-5):tlen!=(8+plen)?(0-6):op;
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
effect(openat, net_tcp, read, write, close, proc) fn run_gsd_rpc(b:int,op:int,av:int,alen:int)->int=gsd_resolve_sock(b,av,alen)==0?send_error(b,1,180,6,230,17):let fv=(av>=0&&ld8(b,av)==123)?find_key(b,av,alen,402027,5):(0-1) in let fok=fv>=0?ext_jstr(b,fv,397576,128):0 in (fv>=0&&(fok==0||gsd1_validate_frame(b,397576,slen(b,397576,128))<0))?send_error(b,1,180,6,402033,20):let pv_port=(av>=0&&ld8(b,av)==123)?find_key(b,av,alen,402320,8):(0-1) in let port=pv_port>=0?gsd1_parse_port(b,pv_port):0 in (pv_port>=0&&(port<1||port>65535))?send_error(b,1,180,6,230,17):let z0=st8(b,397448,0) in let pv=(z0!=999999999&&av>=0&&ld8(b,av)==123)?find_key(b,av,alen,402019,7):(0-1) in let pok=pv>=0?ext_jstr(b,pv,397448,128):1 in pok==0?send_error(b,1,180,6,402033,20):let plen=slen(b,397448,128) in let flen=gsd1_encode_frame(b,op,plen) in flen<8?send_error(b,1,180,6,402033,20):port>0?(let rx=gsd1_tcp_exchange(b,port,flen) in rx==(0-2)?send_error(b,1,180,6,402033,20):rx>=8?gsd1_emit_resp(b,op,rx,1,1):gsd1_emit_resp(b,op,flen,0,0)):(let act=file_size_rel(b,397320)>=0?1:0 in gsd1_emit_resp(b,op,flen,act,0));
/// Dispatches an incoming JSON-RPC tools/call request by tool name.
effect(openat, net_tcp, read, write, close, proc, exit_group) fn handle_tcall(b:int, lstart:int, llen:int) -> int =
  let pv = find_key(b, lstart, llen, 349, 6) in
  (pv < 0 || ld8(b, pv) != 123) ? send_error(b, 1, 180, 6, 215, 14) :
  let plen = llen - (pv - lstart) in
  let nv = plen != 999999999 ? find_key(b, pv, plen, 356, 4) : (0 - 1) in
  let nok = nv >= 0 ? ext_jstr(b, nv, 10608, 128) : 0 in
  nok == 0 ? send_error(b, 1, 180, 6, 215, 14) :
  let av = nok != 999999999 ? find_key(b, pv, plen, 361, 9) : (0 - 1) in
  (av >= 0 && ld8(b, av) != 123) ? send_error(b, 1, 180, 6, 215, 14) :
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
    (av < 0 || ld8(b, av) != 123) ? send_error(b, 1, 180, 6, 215, 14) :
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
  (ld8(b, lstart) != 123 || ld8(b, lstart + llen - 1) != 125) ? send_error(b, 0, 159, 6, 187, 11) :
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
