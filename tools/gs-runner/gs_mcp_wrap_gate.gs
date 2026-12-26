// Pure-GS zero-libc test-gs-mcp-wrapper-ghb3-e2e gate.
// Spawns /usr/local/libexec/gs/gs.elf dispatch --root . mcp directly (no shell):
//   1. initialize (id:1), ping (id:2), gsd_status (gsd_sock), 0 NUL bytes
//   2. poisoned GS_MCP_BIN env -> still returns gsd_sock with 0 NUL bytes
//      (native gs.elf serves MCP directly without materializing $GS_CAS_DIR copy).

fn ub(p:int, i:int) -> int = buf_byte(p, i) & 255;
fn sget(st:int, slot:int) -> int =
  let o = slot * 8 in
  ub(st, o) | (ub(st, o+1) << 8) | (ub(st, o+2) << 16) | (ub(st, o+3) << 24) |
  (ub(st, o+4) << 32) | (ub(st, o+5) << 40) | (ub(st, o+6) << 48) | (ub(st, o+7) << 56);
fn sset(st:int, slot:int, v:int) -> int =
  let o = slot * 8 in
  let u0 = buf_set_byte(st, o, v & 255) + buf_set_byte(st, o+1, (v >> 8) & 255) +
           buf_set_byte(st, o+2, (v >> 16) & 255) + buf_set_byte(st, o+3, (v >> 24) & 255) in
  let u1 = buf_set_byte(st, o+4, (v >> 32) & 255) + buf_set_byte(st, o+5, (v >> 40) & 255) +
           buf_set_byte(st, o+6, (v >> 48) & 255) + buf_set_byte(st, o+7, (v >> 56) & 255) in
  st + ((u0 + u1) & 0);

effect(mmap) fn lit_gs_elf(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 47) + buf_set_byte(b, o + 1, 117) + buf_set_byte(b, o + 2, 115) + buf_set_byte(b, o + 3, 114) + buf_set_byte(b, o + 4, 47) + buf_set_byte(b, o + 5, 108) + buf_set_byte(b, o + 6, 111) + buf_set_byte(b, o + 7, 99) in
  let _w8 = buf_set_byte(b, o + 8, 97) + buf_set_byte(b, o + 9, 108) + buf_set_byte(b, o + 10, 47) + buf_set_byte(b, o + 11, 108) + buf_set_byte(b, o + 12, 105) + buf_set_byte(b, o + 13, 98) + buf_set_byte(b, o + 14, 101) + buf_set_byte(b, o + 15, 120) in
  let _w16 = buf_set_byte(b, o + 16, 101) + buf_set_byte(b, o + 17, 99) + buf_set_byte(b, o + 18, 47) + buf_set_byte(b, o + 19, 103) + buf_set_byte(b, o + 20, 115) + buf_set_byte(b, o + 21, 47) + buf_set_byte(b, o + 22, 103) + buf_set_byte(b, o + 23, 115) in
  let _w24 = buf_set_byte(b, o + 24, 46) + buf_set_byte(b, o + 25, 101) + buf_set_byte(b, o + 26, 108) + buf_set_byte(b, o + 27, 102) + buf_set_byte(b, o + 28, 0) in
  28;
effect(mmap) fn lit_dispatch(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 100) + buf_set_byte(b, o + 1, 105) + buf_set_byte(b, o + 2, 115) + buf_set_byte(b, o + 3, 112) + buf_set_byte(b, o + 4, 97) + buf_set_byte(b, o + 5, 116) + buf_set_byte(b, o + 6, 99) + buf_set_byte(b, o + 7, 104) in
  let _w8 = buf_set_byte(b, o + 8, 0) in
  8;
effect(mmap) fn lit_root_flag(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 45) + buf_set_byte(b, o + 1, 45) + buf_set_byte(b, o + 2, 114) + buf_set_byte(b, o + 3, 111) + buf_set_byte(b, o + 4, 111) + buf_set_byte(b, o + 5, 116) + buf_set_byte(b, o + 6, 0) in
  6;
effect(mmap) fn lit_dot(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 46) + buf_set_byte(b, o + 1, 0) in
  1;
effect(mmap) fn lit_mcp(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 109) + buf_set_byte(b, o + 1, 99) + buf_set_byte(b, o + 2, 112) + buf_set_byte(b, o + 3, 0) in
  3;
effect(mmap) fn lit_bad_env(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 71) + buf_set_byte(b, o + 1, 83) + buf_set_byte(b, o + 2, 95) + buf_set_byte(b, o + 3, 77) + buf_set_byte(b, o + 4, 67) + buf_set_byte(b, o + 5, 80) + buf_set_byte(b, o + 6, 95) + buf_set_byte(b, o + 7, 66) in
  let _w8 = buf_set_byte(b, o + 8, 73) + buf_set_byte(b, o + 9, 78) + buf_set_byte(b, o + 10, 61) + buf_set_byte(b, o + 11, 47) + buf_set_byte(b, o + 12, 116) + buf_set_byte(b, o + 13, 109) + buf_set_byte(b, o + 14, 112) + buf_set_byte(b, o + 15, 47) in
  let _w16 = buf_set_byte(b, o + 16, 46) + buf_set_byte(b, o + 17, 103) + buf_set_byte(b, o + 18, 115) + buf_set_byte(b, o + 19, 95) + buf_set_byte(b, o + 20, 110) + buf_set_byte(b, o + 21, 111) + buf_set_byte(b, o + 22, 110) + buf_set_byte(b, o + 23, 101) in
  let _w24 = buf_set_byte(b, o + 24, 120) + buf_set_byte(b, o + 25, 105) + buf_set_byte(b, o + 26, 115) + buf_set_byte(b, o + 27, 116) + buf_set_byte(b, o + 28, 101) + buf_set_byte(b, o + 29, 110) + buf_set_byte(b, o + 30, 116) + buf_set_byte(b, o + 31, 95) in
  let _w32 = buf_set_byte(b, o + 32, 112) + buf_set_byte(b, o + 33, 111) + buf_set_byte(b, o + 34, 105) + buf_set_byte(b, o + 35, 115) + buf_set_byte(b, o + 36, 111) + buf_set_byte(b, o + 37, 110) + buf_set_byte(b, o + 38, 95) + buf_set_byte(b, o + 39, 109) in
  let _w40 = buf_set_byte(b, o + 40, 99) + buf_set_byte(b, o + 41, 112) + buf_set_byte(b, o + 42, 46) + buf_set_byte(b, o + 43, 101) + buf_set_byte(b, o + 44, 108) + buf_set_byte(b, o + 45, 102) + buf_set_byte(b, o + 46, 0) in
  46;
effect(mmap) fn lit_req1(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 123) + buf_set_byte(b, o + 1, 34) + buf_set_byte(b, o + 2, 106) + buf_set_byte(b, o + 3, 115) + buf_set_byte(b, o + 4, 111) + buf_set_byte(b, o + 5, 110) + buf_set_byte(b, o + 6, 114) + buf_set_byte(b, o + 7, 112) in
  let _w8 = buf_set_byte(b, o + 8, 99) + buf_set_byte(b, o + 9, 34) + buf_set_byte(b, o + 10, 58) + buf_set_byte(b, o + 11, 34) + buf_set_byte(b, o + 12, 50) + buf_set_byte(b, o + 13, 46) + buf_set_byte(b, o + 14, 48) + buf_set_byte(b, o + 15, 34) in
  let _w16 = buf_set_byte(b, o + 16, 44) + buf_set_byte(b, o + 17, 34) + buf_set_byte(b, o + 18, 105) + buf_set_byte(b, o + 19, 100) + buf_set_byte(b, o + 20, 34) + buf_set_byte(b, o + 21, 58) + buf_set_byte(b, o + 22, 49) + buf_set_byte(b, o + 23, 44) in
  let _w24 = buf_set_byte(b, o + 24, 34) + buf_set_byte(b, o + 25, 109) + buf_set_byte(b, o + 26, 101) + buf_set_byte(b, o + 27, 116) + buf_set_byte(b, o + 28, 104) + buf_set_byte(b, o + 29, 111) + buf_set_byte(b, o + 30, 100) + buf_set_byte(b, o + 31, 34) in
  let _w32 = buf_set_byte(b, o + 32, 58) + buf_set_byte(b, o + 33, 34) + buf_set_byte(b, o + 34, 105) + buf_set_byte(b, o + 35, 110) + buf_set_byte(b, o + 36, 105) + buf_set_byte(b, o + 37, 116) + buf_set_byte(b, o + 38, 105) + buf_set_byte(b, o + 39, 97) in
  let _w40 = buf_set_byte(b, o + 40, 108) + buf_set_byte(b, o + 41, 105) + buf_set_byte(b, o + 42, 122) + buf_set_byte(b, o + 43, 101) + buf_set_byte(b, o + 44, 34) + buf_set_byte(b, o + 45, 44) + buf_set_byte(b, o + 46, 34) + buf_set_byte(b, o + 47, 112) in
  let _w48 = buf_set_byte(b, o + 48, 97) + buf_set_byte(b, o + 49, 114) + buf_set_byte(b, o + 50, 97) + buf_set_byte(b, o + 51, 109) + buf_set_byte(b, o + 52, 115) + buf_set_byte(b, o + 53, 34) + buf_set_byte(b, o + 54, 58) + buf_set_byte(b, o + 55, 123) in
  let _w56 = buf_set_byte(b, o + 56, 125) + buf_set_byte(b, o + 57, 125) + buf_set_byte(b, o + 58, 10) + buf_set_byte(b, o + 59, 123) + buf_set_byte(b, o + 60, 34) + buf_set_byte(b, o + 61, 106) + buf_set_byte(b, o + 62, 115) + buf_set_byte(b, o + 63, 111) in
  let _w64 = buf_set_byte(b, o + 64, 110) + buf_set_byte(b, o + 65, 114) + buf_set_byte(b, o + 66, 112) + buf_set_byte(b, o + 67, 99) + buf_set_byte(b, o + 68, 34) + buf_set_byte(b, o + 69, 58) + buf_set_byte(b, o + 70, 34) + buf_set_byte(b, o + 71, 50) in
  let _w72 = buf_set_byte(b, o + 72, 46) + buf_set_byte(b, o + 73, 48) + buf_set_byte(b, o + 74, 34) + buf_set_byte(b, o + 75, 44) + buf_set_byte(b, o + 76, 34) + buf_set_byte(b, o + 77, 105) + buf_set_byte(b, o + 78, 100) + buf_set_byte(b, o + 79, 34) in
  let _w80 = buf_set_byte(b, o + 80, 58) + buf_set_byte(b, o + 81, 50) + buf_set_byte(b, o + 82, 44) + buf_set_byte(b, o + 83, 34) + buf_set_byte(b, o + 84, 109) + buf_set_byte(b, o + 85, 101) + buf_set_byte(b, o + 86, 116) + buf_set_byte(b, o + 87, 104) in
  let _w88 = buf_set_byte(b, o + 88, 111) + buf_set_byte(b, o + 89, 100) + buf_set_byte(b, o + 90, 34) + buf_set_byte(b, o + 91, 58) + buf_set_byte(b, o + 92, 34) + buf_set_byte(b, o + 93, 112) + buf_set_byte(b, o + 94, 105) + buf_set_byte(b, o + 95, 110) in
  let _w96 = buf_set_byte(b, o + 96, 103) + buf_set_byte(b, o + 97, 34) + buf_set_byte(b, o + 98, 44) + buf_set_byte(b, o + 99, 34) + buf_set_byte(b, o + 100, 112) + buf_set_byte(b, o + 101, 97) + buf_set_byte(b, o + 102, 114) + buf_set_byte(b, o + 103, 97) in
  let _w104 = buf_set_byte(b, o + 104, 109) + buf_set_byte(b, o + 105, 115) + buf_set_byte(b, o + 106, 34) + buf_set_byte(b, o + 107, 58) + buf_set_byte(b, o + 108, 123) + buf_set_byte(b, o + 109, 125) + buf_set_byte(b, o + 110, 125) + buf_set_byte(b, o + 111, 10) in
  let _w112 = buf_set_byte(b, o + 112, 123) + buf_set_byte(b, o + 113, 34) + buf_set_byte(b, o + 114, 106) + buf_set_byte(b, o + 115, 115) + buf_set_byte(b, o + 116, 111) + buf_set_byte(b, o + 117, 110) + buf_set_byte(b, o + 118, 114) + buf_set_byte(b, o + 119, 112) in
  let _w120 = buf_set_byte(b, o + 120, 99) + buf_set_byte(b, o + 121, 34) + buf_set_byte(b, o + 122, 58) + buf_set_byte(b, o + 123, 34) + buf_set_byte(b, o + 124, 50) + buf_set_byte(b, o + 125, 46) + buf_set_byte(b, o + 126, 48) + buf_set_byte(b, o + 127, 34) in
  let _w128 = buf_set_byte(b, o + 128, 44) + buf_set_byte(b, o + 129, 34) + buf_set_byte(b, o + 130, 105) + buf_set_byte(b, o + 131, 100) + buf_set_byte(b, o + 132, 34) + buf_set_byte(b, o + 133, 58) + buf_set_byte(b, o + 134, 51) + buf_set_byte(b, o + 135, 44) in
  let _w136 = buf_set_byte(b, o + 136, 34) + buf_set_byte(b, o + 137, 109) + buf_set_byte(b, o + 138, 101) + buf_set_byte(b, o + 139, 116) + buf_set_byte(b, o + 140, 104) + buf_set_byte(b, o + 141, 111) + buf_set_byte(b, o + 142, 100) + buf_set_byte(b, o + 143, 34) in
  let _w144 = buf_set_byte(b, o + 144, 58) + buf_set_byte(b, o + 145, 34) + buf_set_byte(b, o + 146, 116) + buf_set_byte(b, o + 147, 111) + buf_set_byte(b, o + 148, 111) + buf_set_byte(b, o + 149, 108) + buf_set_byte(b, o + 150, 115) + buf_set_byte(b, o + 151, 47) in
  let _w152 = buf_set_byte(b, o + 152, 99) + buf_set_byte(b, o + 153, 97) + buf_set_byte(b, o + 154, 108) + buf_set_byte(b, o + 155, 108) + buf_set_byte(b, o + 156, 34) + buf_set_byte(b, o + 157, 44) + buf_set_byte(b, o + 158, 34) + buf_set_byte(b, o + 159, 112) in
  let _w160 = buf_set_byte(b, o + 160, 97) + buf_set_byte(b, o + 161, 114) + buf_set_byte(b, o + 162, 97) + buf_set_byte(b, o + 163, 109) + buf_set_byte(b, o + 164, 115) + buf_set_byte(b, o + 165, 34) + buf_set_byte(b, o + 166, 58) + buf_set_byte(b, o + 167, 123) in
  let _w168 = buf_set_byte(b, o + 168, 34) + buf_set_byte(b, o + 169, 110) + buf_set_byte(b, o + 170, 97) + buf_set_byte(b, o + 171, 109) + buf_set_byte(b, o + 172, 101) + buf_set_byte(b, o + 173, 34) + buf_set_byte(b, o + 174, 58) + buf_set_byte(b, o + 175, 34) in
  let _w176 = buf_set_byte(b, o + 176, 103) + buf_set_byte(b, o + 177, 115) + buf_set_byte(b, o + 178, 100) + buf_set_byte(b, o + 179, 95) + buf_set_byte(b, o + 180, 115) + buf_set_byte(b, o + 181, 116) + buf_set_byte(b, o + 182, 97) + buf_set_byte(b, o + 183, 116) in
  let _w184 = buf_set_byte(b, o + 184, 117) + buf_set_byte(b, o + 185, 115) + buf_set_byte(b, o + 186, 34) + buf_set_byte(b, o + 187, 44) + buf_set_byte(b, o + 188, 34) + buf_set_byte(b, o + 189, 97) + buf_set_byte(b, o + 190, 114) + buf_set_byte(b, o + 191, 103) in
  let _w192 = buf_set_byte(b, o + 192, 117) + buf_set_byte(b, o + 193, 109) + buf_set_byte(b, o + 194, 101) + buf_set_byte(b, o + 195, 110) + buf_set_byte(b, o + 196, 116) + buf_set_byte(b, o + 197, 115) + buf_set_byte(b, o + 198, 34) + buf_set_byte(b, o + 199, 58) in
  let _w200 = buf_set_byte(b, o + 200, 123) + buf_set_byte(b, o + 201, 125) + buf_set_byte(b, o + 202, 125) + buf_set_byte(b, o + 203, 125) + buf_set_byte(b, o + 204, 10) in
  205;
effect(mmap) fn lit_req2(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 123) + buf_set_byte(b, o + 1, 34) + buf_set_byte(b, o + 2, 106) + buf_set_byte(b, o + 3, 115) + buf_set_byte(b, o + 4, 111) + buf_set_byte(b, o + 5, 110) + buf_set_byte(b, o + 6, 114) + buf_set_byte(b, o + 7, 112) in
  let _w8 = buf_set_byte(b, o + 8, 99) + buf_set_byte(b, o + 9, 34) + buf_set_byte(b, o + 10, 58) + buf_set_byte(b, o + 11, 34) + buf_set_byte(b, o + 12, 50) + buf_set_byte(b, o + 13, 46) + buf_set_byte(b, o + 14, 48) + buf_set_byte(b, o + 15, 34) in
  let _w16 = buf_set_byte(b, o + 16, 44) + buf_set_byte(b, o + 17, 34) + buf_set_byte(b, o + 18, 105) + buf_set_byte(b, o + 19, 100) + buf_set_byte(b, o + 20, 34) + buf_set_byte(b, o + 21, 58) + buf_set_byte(b, o + 22, 57) + buf_set_byte(b, o + 23, 44) in
  let _w24 = buf_set_byte(b, o + 24, 34) + buf_set_byte(b, o + 25, 109) + buf_set_byte(b, o + 26, 101) + buf_set_byte(b, o + 27, 116) + buf_set_byte(b, o + 28, 104) + buf_set_byte(b, o + 29, 111) + buf_set_byte(b, o + 30, 100) + buf_set_byte(b, o + 31, 34) in
  let _w32 = buf_set_byte(b, o + 32, 58) + buf_set_byte(b, o + 33, 34) + buf_set_byte(b, o + 34, 116) + buf_set_byte(b, o + 35, 111) + buf_set_byte(b, o + 36, 111) + buf_set_byte(b, o + 37, 108) + buf_set_byte(b, o + 38, 115) + buf_set_byte(b, o + 39, 47) in
  let _w40 = buf_set_byte(b, o + 40, 99) + buf_set_byte(b, o + 41, 97) + buf_set_byte(b, o + 42, 108) + buf_set_byte(b, o + 43, 108) + buf_set_byte(b, o + 44, 34) + buf_set_byte(b, o + 45, 44) + buf_set_byte(b, o + 46, 34) + buf_set_byte(b, o + 47, 112) in
  let _w48 = buf_set_byte(b, o + 48, 97) + buf_set_byte(b, o + 49, 114) + buf_set_byte(b, o + 50, 97) + buf_set_byte(b, o + 51, 109) + buf_set_byte(b, o + 52, 115) + buf_set_byte(b, o + 53, 34) + buf_set_byte(b, o + 54, 58) + buf_set_byte(b, o + 55, 123) in
  let _w56 = buf_set_byte(b, o + 56, 34) + buf_set_byte(b, o + 57, 110) + buf_set_byte(b, o + 58, 97) + buf_set_byte(b, o + 59, 109) + buf_set_byte(b, o + 60, 101) + buf_set_byte(b, o + 61, 34) + buf_set_byte(b, o + 62, 58) + buf_set_byte(b, o + 63, 34) in
  let _w64 = buf_set_byte(b, o + 64, 103) + buf_set_byte(b, o + 65, 115) + buf_set_byte(b, o + 66, 100) + buf_set_byte(b, o + 67, 95) + buf_set_byte(b, o + 68, 115) + buf_set_byte(b, o + 69, 116) + buf_set_byte(b, o + 70, 97) + buf_set_byte(b, o + 71, 116) in
  let _w72 = buf_set_byte(b, o + 72, 117) + buf_set_byte(b, o + 73, 115) + buf_set_byte(b, o + 74, 34) + buf_set_byte(b, o + 75, 44) + buf_set_byte(b, o + 76, 34) + buf_set_byte(b, o + 77, 97) + buf_set_byte(b, o + 78, 114) + buf_set_byte(b, o + 79, 103) in
  let _w80 = buf_set_byte(b, o + 80, 117) + buf_set_byte(b, o + 81, 109) + buf_set_byte(b, o + 82, 101) + buf_set_byte(b, o + 83, 110) + buf_set_byte(b, o + 84, 116) + buf_set_byte(b, o + 85, 115) + buf_set_byte(b, o + 86, 34) + buf_set_byte(b, o + 87, 58) in
  let _w88 = buf_set_byte(b, o + 88, 123) + buf_set_byte(b, o + 89, 125) + buf_set_byte(b, o + 90, 125) + buf_set_byte(b, o + 91, 125) + buf_set_byte(b, o + 92, 10) in
  93;
effect(mmap) fn lit_id1(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 34) + buf_set_byte(b, o + 1, 105) + buf_set_byte(b, o + 2, 100) + buf_set_byte(b, o + 3, 34) + buf_set_byte(b, o + 4, 58) + buf_set_byte(b, o + 5, 49) in
  6;
effect(mmap) fn lit_id2(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 34) + buf_set_byte(b, o + 1, 105) + buf_set_byte(b, o + 2, 100) + buf_set_byte(b, o + 3, 34) + buf_set_byte(b, o + 4, 58) + buf_set_byte(b, o + 5, 50) in
  6;
effect(mmap) fn lit_sock(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 103) + buf_set_byte(b, o + 1, 115) + buf_set_byte(b, o + 2, 100) + buf_set_byte(b, o + 3, 95) + buf_set_byte(b, o + 4, 115) + buf_set_byte(b, o + 5, 111) + buf_set_byte(b, o + 6, 99) + buf_set_byte(b, o + 7, 107) in
  8;
effect(mmap) fn lit_pass(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 77) + buf_set_byte(b, o + 1, 67) + buf_set_byte(b, o + 2, 80) + buf_set_byte(b, o + 3, 95) + buf_set_byte(b, o + 4, 87) + buf_set_byte(b, o + 5, 82) + buf_set_byte(b, o + 6, 65) + buf_set_byte(b, o + 7, 80) in
  let _w8 = buf_set_byte(b, o + 8, 95) + buf_set_byte(b, o + 9, 71) + buf_set_byte(b, o + 10, 65) + buf_set_byte(b, o + 11, 84) + buf_set_byte(b, o + 12, 69) + buf_set_byte(b, o + 13, 61) + buf_set_byte(b, o + 14, 80) + buf_set_byte(b, o + 15, 65) in
  let _w16 = buf_set_byte(b, o + 16, 83) + buf_set_byte(b, o + 17, 83) + buf_set_byte(b, o + 18, 32) + buf_set_byte(b, o + 19, 53) + buf_set_byte(b, o + 20, 47) + buf_set_byte(b, o + 21, 53) + buf_set_byte(b, o + 22, 10) in
  23;
effect(mmap) fn lit_fail_pre(b:int, o:int) -> int =
  let _w0 = buf_set_byte(b, o + 0, 77) + buf_set_byte(b, o + 1, 67) + buf_set_byte(b, o + 2, 80) + buf_set_byte(b, o + 3, 95) + buf_set_byte(b, o + 4, 87) + buf_set_byte(b, o + 5, 82) + buf_set_byte(b, o + 6, 65) + buf_set_byte(b, o + 7, 80) in
  let _w8 = buf_set_byte(b, o + 8, 95) + buf_set_byte(b, o + 9, 71) + buf_set_byte(b, o + 10, 65) + buf_set_byte(b, o + 11, 84) + buf_set_byte(b, o + 12, 69) + buf_set_byte(b, o + 13, 61) + buf_set_byte(b, o + 14, 70) + buf_set_byte(b, o + 15, 65) in
  let _w16 = buf_set_byte(b, o + 16, 73) + buf_set_byte(b, o + 17, 76) + buf_set_byte(b, o + 18, 32) + buf_set_byte(b, o + 19, 109) + buf_set_byte(b, o + 20, 61) in
  21;

fn match_at_step(ok:int, i:int, hay:int, off:int, needle:int, nlen:int) -> int =
  (ok == 0 || i >= nlen) ? ok : (ub(hay, off + i) == ub(needle, i) ? 1 : 0);

fn match_at(hay:int, off:int, needle:int, nlen:int) -> int =
  iterate(match_at_step, 32, 1, hay, off, needle, nlen);

fn find_sub_step(found:int, pos:int, hay:int, hlen:int, needle:int, nlen:int) -> int =
  (found == 1 || pos + nlen > hlen) ? found : match_at(hay, pos, needle, nlen);

fn find_sub(hay:int, hlen:int, needle:int, nlen:int) -> int =
  iterate(find_sub_step, 2048, 0, hay, hlen, needle, nlen);

fn count_nul_step(acc:int, i:int, buf:int, n:int) -> int =
  i >= n ? acc : (ub(buf, i) == 0 ? acc + 1 : acc);

fn count_nul(buf:int, n:int) -> int =
  iterate(count_nul_step, 2048, 0, buf, n);

effect(fs_ro, fs_rw, proc, mmap)
fn drain_fd_step(pos:int, i:int, fd:int, out:int, cap:int) -> int =
  pos >= cap ? pos :
  let n = sys_read(fd, out + pos, cap - pos) in
  n <= 0 ? pos : (pos + n);

effect(fs_ro, fs_rw, proc, mmap)
fn drain_fd(fd:int, out:int, cap:int) -> int =
  iterate(drain_fd_step, 32, 0, fd, out, cap);

effect(fs_ro, fs_rw, proc, mmap)
fn run_mcp(b:int, req:int, rlen:int, out:int, cap:int, envp:int) -> int =
  let p_in = b + 256 in
  let p_out = b + 320 in
  let _r1 = sys_pipe2(p_in, 0) in
  let _r2 = sys_pipe2(p_out, 0) in
  (_r1 < 0 || _r2 < 0) ? (0 - 1) :
  let in_r = ub(p_in, 0) | (ub(p_in, 1) << 8) | (ub(p_in, 2) << 16) | (ub(p_in, 3) << 24) in
  let in_w = ub(p_in, 4) | (ub(p_in, 5) << 8) | (ub(p_in, 6) << 16) | (ub(p_in, 7) << 24) in
  let out_r = ub(p_out, 0) | (ub(p_out, 1) << 8) | (ub(p_out, 2) << 16) | (ub(p_out, 3) << 24) in
  let out_w = ub(p_out, 4) | (ub(p_out, 5) << 8) | (ub(p_out, 6) << 16) | (ub(p_out, 7) << 24) in
  let pid = sys_fork() in
  pid < 0 ? (0 - 2) :
  pid == 0 ? (
    let _d0 = sys_dup2(in_r, 0) in
    let _d1 = sys_dup2(out_w, 1) in
    let _c1 = sys_close(in_r) + sys_close(in_w) + sys_close(out_r) + sys_close(out_w) in
    let _ex = sys_execve(b + 1024, b + 4096, envp) in
    sys_exit(127 + ((_d0 + _d1 + _c1 + _ex) & 0))
  ) : (
    let _c0 = sys_close(in_r) + sys_close(out_w) in
    let _wr = sys_write(in_w, req, rlen) in
    let _cw = sys_close(in_w) in
    let n = drain_fd(out_r, out, cap) in
    let _cr = sys_close(out_r) in
    let _z = sset(b + 0, 0, 0) in
    let _w4 = sys_wait4(pid, b + 0, 0, 0) in
    n + ((_c0 + _wr + _cw + _cr + _z + _w4) & 0)
  );

effect(fs_ro, fs_rw, proc, mmap)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(65536) in
  b <= 0 ? 90 :
  let _l0 = lit_gs_elf(b + 1024, 0) + lit_dispatch(b + 1088, 0) + lit_root_flag(b + 1120, 0) + lit_dot(b + 1152, 0) + lit_mcp(b + 1184, 0) + lit_bad_env(b + 1216, 0) in
  let av = b + 4096 in
  let _av = sset(av, 0, b + 1024) + sset(av, 1, b + 1088) + sset(av, 2, b + 1120) + sset(av, 3, b + 1152) + sset(av, 4, b + 1184) + sset(av, 5, 0) in
  let env_ok = b + 4224 in let _eo = sset(env_ok, 0, 0) in
  let env_fb = b + 4288 in let _ef = sset(env_fb, 0, b + 1216) + sset(env_fb, 1, 0) in
  let req1 = b + 2048 in let rlen1 = lit_req1(req1, 0) in
  let req2 = b + 2560 in let rlen2 = lit_req2(req2, 0) in
  let k_id1 = b + 3072 in let n_id1 = lit_id1(k_id1, 0) in
  let k_id2 = b + 3104 in let n_id2 = lit_id2(k_id2, 0) in
  let k_sock = b + 3136 in let n_sock = lit_sock(k_sock, 0) in
  let out1 = b + 16384 in let out2 = b + 32768 in
  let _g = (_l0 + _av + _eo + _ef + argc_dummy) & 0 in
  let n1 = run_mcp(b, req1, rlen1, out1, 16000, env_ok + _g) in
  let n2 = run_mcp(b, req2, rlen2, out2, 16000, env_fb) in
  let f0 = (n1 > 0 && find_sub(out1, n1, k_id1, n_id1) == 1) ? 0 : 1 in
  let f1 = (n1 > 0 && find_sub(out1, n1, k_id2, n_id2) == 1) ? 0 : 2 in
  let f2 = (n1 > 0 && find_sub(out1, n1, k_sock, n_sock) == 1) ? 0 : 4 in
  let f3 = (n1 > 0 && count_nul(out1, n1) == 0) ? 0 : 8 in
  let f4 = (n2 > 0 && find_sub(out2, n2, k_sock, n_sock) == 1 && count_nul(out2, n2) == 0) ? 0 : 16 in
  let mask = f0 + f1 + f2 + f3 + f4 in
  let msg = b + 8192 in
  mask == 0 ? (
    let nm = lit_pass(msg, 0) in
    let _o = sys_write(1, msg, nm) in
    0 + (_o & 0)
  ) : (
    let nm = lit_fail_pre(msg, 0) in
    let _d0 = buf_set_byte(msg, nm, 48 + ((mask >> 4) & 1)) in
    let _d1 = buf_set_byte(msg, nm + 1, 48 + ((mask >> 3) & 1)) in
    let _d2 = buf_set_byte(msg, nm + 2, 48 + ((mask >> 2) & 1)) in
    let _d3 = buf_set_byte(msg, nm + 3, 48 + ((mask >> 1) & 1)) in
    let _d4 = buf_set_byte(msg, nm + 4, 48 + (mask & 1)) in
    let _nl = buf_set_byte(msg, nm + 5, 10) in
    let _o = sys_write(1, msg, nm + 6 + ((_d0 + _d1 + _d2 + _d3 + _d4 + _nl) & 0)) in
    mask + (_o & 0)
  );
