import "fleet_watchdog_helpers.gs"
// Pure-GS zero-libc replacement for /srv/projects/mexc/tools/browser_daemon.sh
// Prepares /srv/data/mexc/chrome-profile (0700), checks CDP port 19224 (0x4B18) in /proc/net/tcp{,6},
// preserves caller environment from /proc/self/environ, and execve()s Chromium directly.
import "std/slice.gs"

/// Writes a single byte value v to raw memory at offset o.
effect(mmap) fn mb_sb(dst:int, off:int, v:int) -> int = buf_set_byte(dst, off, v);




// Match ":4B18 " (port 19224 in uppercase hex) followed on the same line by state " 0A " (TCP_LISTEN).
/// Checks whether a 4-hex-digit port string equals 0x4B18 (19224).
effect(mmap) fn mb_hex4_is_19224(p:int, off:int) -> int =
  (buf_byte(p, off) & 255) == 52 &&
  (buf_byte(p, off + 1) & 255) == 66 &&
  (buf_byte(p, off + 2) & 255) == 49 &&
  (buf_byte(p, off + 3) & 255) == 56 &&
  (buf_byte(p, off + 4) & 255) == 32 ? 1 : 0;

/// Scans one byte while locating a LISTEN socket entry.
effect(mmap) fn mb_find_listen_step(acc:int, i:int, cfg:int) -> int =
  let found = acc >> 32 in
  found != 0 ? acc : (
    let buf = fw_get64(cfg, 0) in
    let n = fw_get64(cfg, 8) in
    let pos = acc & 4294967295 in
    pos >= n ? ((2 << 32) | pos) : (
      let c = buf_byte(buf, pos) & 255 in
      c == 10 ? ((2 << 32) | pos) : (
        c == 32 && pos + 3 < n &&
        (buf_byte(buf, pos + 1) & 255) == 48 &&
        (buf_byte(buf, pos + 2) & 255) == 65 &&
        (buf_byte(buf, pos + 3) & 255) == 32 ? ((1 << 32) | pos) : (pos + 1)
      )
    )
  );

/// Parses one line from /proc/net/tcp for port 19224.
effect(mmap) fn mb_scan_tcp_step(acc:int, i:int, cfg:int) -> int =
  let found = acc >> 32 in
  found != 0 ? acc : (
    let buf = fw_get64(cfg, 0) in
    let n = fw_get64(cfg, 8) in
    let pos = acc & 4294967295 in
    pos + 6 >= n ? acc : (
      let c = buf_byte(buf, pos) & 255 in
      c == 58 && mb_hex4_is_19224(buf, pos + 1) == 1 ? (
        let res = iterate(mb_find_listen_step, 80, pos + 6, cfg) in
        (res >> 32) == 1 ? ((1 << 32) | pos) : (pos + 1)
      ) : (pos + 1)
    )
  );

/// Returns 1 if port 19224 is present in /proc/net/tcp data.
effect(mmap) fn mb_has_port_19224(buf:int, n:int, cfg:int) -> int =
  let c0 = fw_put64(cfg, 0, buf) in
  let c1 = fw_put64(cfg, 8, n) in
  let r = iterate(mb_scan_tcp_step, 32000, (c0 + c1) & 0, cfg) in
  (r >> 32) == 1 ? 1 : 0;


/// Scans one environment variable entry for browser settings.
effect(mmap) fn mb_env_scan_step(acc:int, i:int, cfg:int) -> int =
  let raw = fw_get64(cfg, 0) in
  let elen = fw_get64(cfg, 8) in
  let envp = fw_get64(cfg, 16) in
  let pos = acc & 4294967295 in
  let cnt = acc >> 32 in
  pos >= elen || cnt >= 240 ? acc : (
    let wp = fw_put64(envp, cnt * 8, raw + pos) in
    let nul = iterate(fw_env_next_nul_step, 4096, pos + (wp & 0), cfg) & 4294967295 in
    ((cnt + 1) << 32) | (nul + 1)
  );

/// Writes the browser profile directory argument literal.
effect(mmap) fn mb_w_prof(d:int)->int =
  let c0=mb_sb(d,0,47) + mb_sb(d,1,115) + mb_sb(d,2,114) + mb_sb(d,3,118) + mb_sb(d,4,47) + mb_sb(d,5,100) + mb_sb(d,6,97) + mb_sb(d,7,116) in
  let c1=mb_sb(d,8,97) + mb_sb(d,9,47) + mb_sb(d,10,109) + mb_sb(d,11,101) + mb_sb(d,12,120) + mb_sb(d,13,99) + mb_sb(d,14,47) + mb_sb(d,15,99) in
  let c2=mb_sb(d,16,104) + mb_sb(d,17,114) + mb_sb(d,18,111) + mb_sb(d,19,109) + mb_sb(d,20,101) + mb_sb(d,21,45) + mb_sb(d,22,112) + mb_sb(d,23,114) in
  let c3=mb_sb(d,24,111) + mb_sb(d,25,102) + mb_sb(d,26,105) + mb_sb(d,27,108) + mb_sb(d,28,101) + mb_sb(d,29,0) in
  (c0 + c1 + c2 + c3) & 0;

/// Writes the /proc/net/tcp path literal into the buffer.
effect(mmap) fn mb_w_tcp4(d:int)->int =
  let c0=mb_sb(d,0,47) + mb_sb(d,1,112) + mb_sb(d,2,114) + mb_sb(d,3,111) + mb_sb(d,4,99) + mb_sb(d,5,47) + mb_sb(d,6,110) + mb_sb(d,7,101) in
  let c1=mb_sb(d,8,116) + mb_sb(d,9,47) + mb_sb(d,10,116) + mb_sb(d,11,99) + mb_sb(d,12,112) + mb_sb(d,13,0) in
  (c0 + c1) & 0;

/// Writes the /proc/net/tcp6 path literal into the buffer.
effect(mmap) fn mb_w_tcp6(d:int)->int =
  let c0=mb_sb(d,0,47) + mb_sb(d,1,112) + mb_sb(d,2,114) + mb_sb(d,3,111) + mb_sb(d,4,99) + mb_sb(d,5,47) + mb_sb(d,6,110) + mb_sb(d,7,101) in
  let c1=mb_sb(d,8,116) + mb_sb(d,9,47) + mb_sb(d,10,116) + mb_sb(d,11,99) + mb_sb(d,12,112) + mb_sb(d,13,54) + mb_sb(d,14,0) in
  (c0 + c1) & 0;

/// Writes the executable entrypoint path literal into the buffer.
effect(mmap) fn mb_w_ep(d:int)->int =
  let c0=mb_sb(d,0,47) + mb_sb(d,1,112) + mb_sb(d,2,114) + mb_sb(d,3,111) + mb_sb(d,4,99) + mb_sb(d,5,47) + mb_sb(d,6,115) + mb_sb(d,7,101) in
  let c1=mb_sb(d,8,108) + mb_sb(d,9,102) + mb_sb(d,10,47) + mb_sb(d,11,101) + mb_sb(d,12,110) + mb_sb(d,13,118) + mb_sb(d,14,105) + mb_sb(d,15,114) in
  let c2=mb_sb(d,16,111) + mb_sb(d,17,110) + mb_sb(d,18,0) in
  (c0 + c1 + c2) & 0;

/// Writes browser candidate binary path segment 0.
effect(mmap) fn mb_w_b0(d:int)->int =
  let c0=mb_sb(d,0,47) + mb_sb(d,1,115) + mb_sb(d,2,114) + mb_sb(d,3,118) + mb_sb(d,4,47) + mb_sb(d,5,112) + mb_sb(d,6,114) + mb_sb(d,7,111) in
  let c1=mb_sb(d,8,106) + mb_sb(d,9,101) + mb_sb(d,10,99) + mb_sb(d,11,116) + mb_sb(d,12,115) + mb_sb(d,13,47) + mb_sb(d,14,109) + mb_sb(d,15,101) in
  let c2=mb_sb(d,16,120) + mb_sb(d,17,99) + mb_sb(d,18,47) + mb_sb(d,19,46) + mb_sb(d,20,112) + mb_sb(d,21,119) + mb_sb(d,22,45) + mb_sb(d,23,98) in
  let c3=mb_sb(d,24,114) + mb_sb(d,25,111) + mb_sb(d,26,119) + mb_sb(d,27,115) + mb_sb(d,28,101) + mb_sb(d,29,114) + mb_sb(d,30,115) + mb_sb(d,31,47) in
  let c4=mb_sb(d,32,99) + mb_sb(d,33,104) + mb_sb(d,34,114) + mb_sb(d,35,111) + mb_sb(d,36,109) + mb_sb(d,37,105) + mb_sb(d,38,117) + mb_sb(d,39,109) in
  let c5=mb_sb(d,40,45) + mb_sb(d,41,49) + mb_sb(d,42,50) + mb_sb(d,43,53) + mb_sb(d,44,53) + mb_sb(d,45,47) + mb_sb(d,46,99) + mb_sb(d,47,104) in
  let c6=mb_sb(d,48,114) + mb_sb(d,49,111) + mb_sb(d,50,109) + mb_sb(d,51,101) + mb_sb(d,52,45) + mb_sb(d,53,108) + mb_sb(d,54,105) + mb_sb(d,55,110) in
  let c7=mb_sb(d,56,117) + mb_sb(d,57,120) + mb_sb(d,58,54) + mb_sb(d,59,52) + mb_sb(d,60,47) + mb_sb(d,61,99) + mb_sb(d,62,104) + mb_sb(d,63,114) in
  let c8=mb_sb(d,64,111) + mb_sb(d,65,109) + mb_sb(d,66,101) + mb_sb(d,67,0) in
  (c0 + c1 + c2 + c3 + c4 + c5 + c6 + c7 + c8) & 0;

/// Writes browser candidate binary path segment 1.
effect(mmap) fn mb_w_b1(d:int)->int =
  let c0=mb_sb(d,0,47) + mb_sb(d,1,117) + mb_sb(d,2,115) + mb_sb(d,3,114) + mb_sb(d,4,47) + mb_sb(d,5,98) + mb_sb(d,6,105) + mb_sb(d,7,110) in
  let c1=mb_sb(d,8,47) + mb_sb(d,9,99) + mb_sb(d,10,104) + mb_sb(d,11,114) + mb_sb(d,12,111) + mb_sb(d,13,109) + mb_sb(d,14,105) + mb_sb(d,15,117) in
  let c2=mb_sb(d,16,109) + mb_sb(d,17,0) in
  (c0 + c1 + c2) & 0;

/// Writes browser candidate binary path segment 2.
effect(mmap) fn mb_w_b2(d:int)->int =
  let c0=mb_sb(d,0,47) + mb_sb(d,1,117) + mb_sb(d,2,115) + mb_sb(d,3,114) + mb_sb(d,4,47) + mb_sb(d,5,98) + mb_sb(d,6,105) + mb_sb(d,7,110) in
  let c1=mb_sb(d,8,47) + mb_sb(d,9,103) + mb_sb(d,10,111) + mb_sb(d,11,111) + mb_sb(d,12,103) + mb_sb(d,13,108) + mb_sb(d,14,101) + mb_sb(d,15,45) in
  let c2=mb_sb(d,16,99) + mb_sb(d,17,104) + mb_sb(d,18,114) + mb_sb(d,19,111) + mb_sb(d,20,109) + mb_sb(d,21,101) + mb_sb(d,22,0) in
  (c0 + c1 + c2) & 0;

/// Writes Chromium launch argument literal 1.
effect(mmap) fn mb_w_a1(d:int)->int =
  let c0=mb_sb(d,0,45) + mb_sb(d,1,45) + mb_sb(d,2,117) + mb_sb(d,3,115) + mb_sb(d,4,101) + mb_sb(d,5,114) + mb_sb(d,6,45) + mb_sb(d,7,100) in
  let c1=mb_sb(d,8,97) + mb_sb(d,9,116) + mb_sb(d,10,97) + mb_sb(d,11,45) + mb_sb(d,12,100) + mb_sb(d,13,105) + mb_sb(d,14,114) + mb_sb(d,15,61) in
  let c2=mb_sb(d,16,47) + mb_sb(d,17,115) + mb_sb(d,18,114) + mb_sb(d,19,118) + mb_sb(d,20,47) + mb_sb(d,21,100) + mb_sb(d,22,97) + mb_sb(d,23,116) in
  let c3=mb_sb(d,24,97) + mb_sb(d,25,47) + mb_sb(d,26,109) + mb_sb(d,27,101) + mb_sb(d,28,120) + mb_sb(d,29,99) + mb_sb(d,30,47) + mb_sb(d,31,99) in
  let c4=mb_sb(d,32,104) + mb_sb(d,33,114) + mb_sb(d,34,111) + mb_sb(d,35,109) + mb_sb(d,36,101) + mb_sb(d,37,45) + mb_sb(d,38,112) + mb_sb(d,39,114) in
  let c5=mb_sb(d,40,111) + mb_sb(d,41,102) + mb_sb(d,42,105) + mb_sb(d,43,108) + mb_sb(d,44,101) + mb_sb(d,45,0) in
  (c0 + c1 + c2 + c3 + c4 + c5) & 0;

/// Writes Chromium launch argument literal 2.
effect(mmap) fn mb_w_a2(d:int)->int =
  let c0=mb_sb(d,0,45) + mb_sb(d,1,45) + mb_sb(d,2,114) + mb_sb(d,3,101) + mb_sb(d,4,109) + mb_sb(d,5,111) + mb_sb(d,6,116) + mb_sb(d,7,101) in
  let c1=mb_sb(d,8,45) + mb_sb(d,9,100) + mb_sb(d,10,101) + mb_sb(d,11,98) + mb_sb(d,12,117) + mb_sb(d,13,103) + mb_sb(d,14,103) + mb_sb(d,15,105) in
  let c2=mb_sb(d,16,110) + mb_sb(d,17,103) + mb_sb(d,18,45) + mb_sb(d,19,97) + mb_sb(d,20,100) + mb_sb(d,21,100) + mb_sb(d,22,114) + mb_sb(d,23,101) in
  let c3=mb_sb(d,24,115) + mb_sb(d,25,115) + mb_sb(d,26,61) + mb_sb(d,27,49) + mb_sb(d,28,50) + mb_sb(d,29,55) + mb_sb(d,30,46) + mb_sb(d,31,48) in
  let c4=mb_sb(d,32,46) + mb_sb(d,33,48) + mb_sb(d,34,46) + mb_sb(d,35,49) + mb_sb(d,36,0) in
  (c0 + c1 + c2 + c3 + c4) & 0;

/// Writes Chromium launch argument literal 3.
effect(mmap) fn mb_w_a3(d:int)->int =
  let c0=mb_sb(d,0,45) + mb_sb(d,1,45) + mb_sb(d,2,114) + mb_sb(d,3,101) + mb_sb(d,4,109) + mb_sb(d,5,111) + mb_sb(d,6,116) + mb_sb(d,7,101) in
  let c1=mb_sb(d,8,45) + mb_sb(d,9,100) + mb_sb(d,10,101) + mb_sb(d,11,98) + mb_sb(d,12,117) + mb_sb(d,13,103) + mb_sb(d,14,103) + mb_sb(d,15,105) in
  let c2=mb_sb(d,16,110) + mb_sb(d,17,103) + mb_sb(d,18,45) + mb_sb(d,19,112) + mb_sb(d,20,111) + mb_sb(d,21,114) + mb_sb(d,22,116) + mb_sb(d,23,61) in
  let c3=mb_sb(d,24,49) + mb_sb(d,25,57) + mb_sb(d,26,50) + mb_sb(d,27,50) + mb_sb(d,28,52) + mb_sb(d,29,0) in
  (c0 + c1 + c2 + c3) & 0;

/// Writes Chromium launch argument literal 4.
effect(mmap) fn mb_w_a4(d:int)->int =
  let c0=mb_sb(d,0,45) + mb_sb(d,1,45) + mb_sb(d,2,110) + mb_sb(d,3,111) + mb_sb(d,4,45) + mb_sb(d,5,115) + mb_sb(d,6,97) + mb_sb(d,7,110) in
  let c1=mb_sb(d,8,100) + mb_sb(d,9,98) + mb_sb(d,10,111) + mb_sb(d,11,120) + mb_sb(d,12,0) in
  (c0 + c1) & 0;

/// Writes Chromium launch argument literal 5.
effect(mmap) fn mb_w_a5(d:int)->int =
  let c0=mb_sb(d,0,45) + mb_sb(d,1,45) + mb_sb(d,2,100) + mb_sb(d,3,105) + mb_sb(d,4,115) + mb_sb(d,5,97) + mb_sb(d,6,98) + mb_sb(d,7,108) in
  let c1=mb_sb(d,8,101) + mb_sb(d,9,45) + mb_sb(d,10,100) + mb_sb(d,11,101) + mb_sb(d,12,118) + mb_sb(d,13,45) + mb_sb(d,14,115) + mb_sb(d,15,104) in
  let c2=mb_sb(d,16,109) + mb_sb(d,17,45) + mb_sb(d,18,117) + mb_sb(d,19,115) + mb_sb(d,20,97) + mb_sb(d,21,103) + mb_sb(d,22,101) + mb_sb(d,23,0) in
  (c0 + c1 + c2) & 0;

/// Writes Chromium launch argument literal 6.
effect(mmap) fn mb_w_a6(d:int)->int =
  let c0=mb_sb(d,0,45) + mb_sb(d,1,45) + mb_sb(d,2,110) + mb_sb(d,3,111) + mb_sb(d,4,45) + mb_sb(d,5,102) + mb_sb(d,6,105) + mb_sb(d,7,114) in
  let c1=mb_sb(d,8,115) + mb_sb(d,9,116) + mb_sb(d,10,45) + mb_sb(d,11,114) + mb_sb(d,12,117) + mb_sb(d,13,110) + mb_sb(d,14,0) in
  (c0 + c1) & 0;

/// Writes Chromium launch argument literal 7.
effect(mmap) fn mb_w_a7(d:int)->int =
  let c0=mb_sb(d,0,45) + mb_sb(d,1,45) + mb_sb(d,2,110) + mb_sb(d,3,111) + mb_sb(d,4,45) + mb_sb(d,5,100) + mb_sb(d,6,101) + mb_sb(d,7,102) in
  let c1=mb_sb(d,8,97) + mb_sb(d,9,117) + mb_sb(d,10,108) + mb_sb(d,11,116) + mb_sb(d,12,45) + mb_sb(d,13,98) + mb_sb(d,14,114) + mb_sb(d,15,111) in
  let c2=mb_sb(d,16,119) + mb_sb(d,17,115) + mb_sb(d,18,101) + mb_sb(d,19,114) + mb_sb(d,20,45) + mb_sb(d,21,99) + mb_sb(d,22,104) + mb_sb(d,23,101) in
  let c3=mb_sb(d,24,99) + mb_sb(d,25,107) + mb_sb(d,26,0) in
  (c0 + c1 + c2 + c3) & 0;

/// Writes Chromium launch argument literal 8.
effect(mmap) fn mb_w_a8(d:int)->int =
  let c0=mb_sb(d,0,45) + mb_sb(d,1,45) + mb_sb(d,2,112) + mb_sb(d,3,97) + mb_sb(d,4,115) + mb_sb(d,5,115) + mb_sb(d,6,119) + mb_sb(d,7,111) in
  let c1=mb_sb(d,8,114) + mb_sb(d,9,100) + mb_sb(d,10,45) + mb_sb(d,11,115) + mb_sb(d,12,116) + mb_sb(d,13,111) + mb_sb(d,14,114) + mb_sb(d,15,101) in
  let c2=mb_sb(d,16,61) + mb_sb(d,17,98) + mb_sb(d,18,97) + mb_sb(d,19,115) + mb_sb(d,20,105) + mb_sb(d,21,99) + mb_sb(d,22,0) in
  (c0 + c1 + c2) & 0;

/// Writes Chromium launch argument literal 9.
effect(mmap) fn mb_w_a9(d:int)->int =
  let c0=mb_sb(d,0,45) + mb_sb(d,1,45) + mb_sb(d,2,117) + mb_sb(d,3,115) + mb_sb(d,4,101) + mb_sb(d,5,45) + mb_sb(d,6,109) + mb_sb(d,7,111) in
  let c1=mb_sb(d,8,99) + mb_sb(d,9,107) + mb_sb(d,10,45) + mb_sb(d,11,107) + mb_sb(d,12,101) + mb_sb(d,13,121) + mb_sb(d,14,99) + mb_sb(d,15,104) in
  let c2=mb_sb(d,16,97) + mb_sb(d,17,105) + mb_sb(d,18,110) + mb_sb(d,19,0) in
  (c0 + c1 + c2) & 0;

/// Writes Chromium launch argument literal 10.
effect(mmap) fn mb_w_a10(d:int)->int =
  let c0=mb_sb(d,0,45) + mb_sb(d,1,45) + mb_sb(d,2,100) + mb_sb(d,3,105) + mb_sb(d,4,115) + mb_sb(d,5,107) + mb_sb(d,6,45) + mb_sb(d,7,99) in
  let c1=mb_sb(d,8,97) + mb_sb(d,9,99) + mb_sb(d,10,104) + mb_sb(d,11,101) + mb_sb(d,12,45) + mb_sb(d,13,100) + mb_sb(d,14,105) + mb_sb(d,15,114) in
  let c2=mb_sb(d,16,61) + mb_sb(d,17,47) + mb_sb(d,18,114) + mb_sb(d,19,117) + mb_sb(d,20,110) + mb_sb(d,21,47) + mb_sb(d,22,109) + mb_sb(d,23,101) in
  let c3=mb_sb(d,24,120) + mb_sb(d,25,99) + mb_sb(d,26,45) + mb_sb(d,27,99) + mb_sb(d,28,104) + mb_sb(d,29,114) + mb_sb(d,30,111) + mb_sb(d,31,109) in
  let c4=mb_sb(d,32,105) + mb_sb(d,33,117) + mb_sb(d,34,109) + mb_sb(d,35,45) + mb_sb(d,36,99) + mb_sb(d,37,97) + mb_sb(d,38,99) + mb_sb(d,39,104) in
  let c5=mb_sb(d,40,101) + mb_sb(d,41,0) in
  (c0 + c1 + c2 + c3 + c4 + c5) & 0;

/// Writes Chromium launch argument literal 11.
effect(mmap) fn mb_w_a11(d:int)->int =
  let c0=mb_sb(d,0,45) + mb_sb(d,1,45) + mb_sb(d,2,100) + mb_sb(d,3,105) + mb_sb(d,4,115) + mb_sb(d,5,107) + mb_sb(d,6,45) + mb_sb(d,7,99) in
  let c1=mb_sb(d,8,97) + mb_sb(d,9,99) + mb_sb(d,10,104) + mb_sb(d,11,101) + mb_sb(d,12,45) + mb_sb(d,13,115) + mb_sb(d,14,105) + mb_sb(d,15,122) in
  let c2=mb_sb(d,16,101) + mb_sb(d,17,61) + mb_sb(d,18,54) + mb_sb(d,19,55) + mb_sb(d,20,49) + mb_sb(d,21,48) + mb_sb(d,22,56) + mb_sb(d,23,56) in
  let c3=mb_sb(d,24,54) + mb_sb(d,25,52) + mb_sb(d,26,0) in
  (c0 + c1 + c2 + c3) & 0;

/// Writes Chromium launch argument literal 12.
effect(mmap) fn mb_w_a12(d:int)->int =
  let c0=mb_sb(d,0,45) + mb_sb(d,1,45) + mb_sb(d,2,109) + mb_sb(d,3,101) + mb_sb(d,4,100) + mb_sb(d,5,105) + mb_sb(d,6,97) + mb_sb(d,7,45) in
  let c1=mb_sb(d,8,99) + mb_sb(d,9,97) + mb_sb(d,10,99) + mb_sb(d,11,104) + mb_sb(d,12,101) + mb_sb(d,13,45) + mb_sb(d,14,115) + mb_sb(d,15,105) in
  let c2=mb_sb(d,16,122) + mb_sb(d,17,101) + mb_sb(d,18,61) + mb_sb(d,19,49) + mb_sb(d,20,54) + mb_sb(d,21,55) + mb_sb(d,22,55) + mb_sb(d,23,55) in
  let c3=mb_sb(d,24,50) + mb_sb(d,25,49) + mb_sb(d,26,54) + mb_sb(d,27,0) in
  (c0 + c1 + c2 + c3) & 0;

/// Writes Chromium launch argument literal 13.
effect(mmap) fn mb_w_a13(d:int)->int =
  let c0=mb_sb(d,0,45) + mb_sb(d,1,45) + mb_sb(d,2,106) + mb_sb(d,3,115) + mb_sb(d,4,45) + mb_sb(d,5,102) + mb_sb(d,6,108) + mb_sb(d,7,97) in
  let c1=mb_sb(d,8,103) + mb_sb(d,9,115) + mb_sb(d,10,61) + mb_sb(d,11,45) + mb_sb(d,12,45) + mb_sb(d,13,109) + mb_sb(d,14,97) + mb_sb(d,15,120) in
  let c2=mb_sb(d,16,45) + mb_sb(d,17,111) + mb_sb(d,18,108) + mb_sb(d,19,100) + mb_sb(d,20,45) + mb_sb(d,21,115) + mb_sb(d,22,112) + mb_sb(d,23,97) in
  let c3=mb_sb(d,24,99) + mb_sb(d,25,101) + mb_sb(d,26,45) + mb_sb(d,27,115) + mb_sb(d,28,105) + mb_sb(d,29,122) + mb_sb(d,30,101) + mb_sb(d,31,61) in
  let c4=mb_sb(d,32,51) + mb_sb(d,33,56) + mb_sb(d,34,52) + mb_sb(d,35,0) in
  (c0 + c1 + c2 + c3 + c4) & 0;

/// Writes Chromium launch argument literal 14.
effect(mmap) fn mb_w_a14(d:int)->int =
  let c0=mb_sb(d,0,45) + mb_sb(d,1,45) + mb_sb(d,2,114) + mb_sb(d,3,101) + mb_sb(d,4,110) + mb_sb(d,5,100) + mb_sb(d,6,101) + mb_sb(d,7,114) in
  let c1=mb_sb(d,8,101) + mb_sb(d,9,114) + mb_sb(d,10,45) + mb_sb(d,11,112) + mb_sb(d,12,114) + mb_sb(d,13,111) + mb_sb(d,14,99) + mb_sb(d,15,101) in
  let c2=mb_sb(d,16,115) + mb_sb(d,17,115) + mb_sb(d,18,45) + mb_sb(d,19,108) + mb_sb(d,20,105) + mb_sb(d,21,109) + mb_sb(d,22,105) + mb_sb(d,23,116) in
  let c3=mb_sb(d,24,61) + mb_sb(d,25,52) + mb_sb(d,26,0) in
  (c0 + c1 + c2 + c3) & 0;

/// Writes Chromium launch argument literal 15.
effect(mmap) fn mb_w_a15(d:int)->int =
  let c0=mb_sb(d,0,45) + mb_sb(d,1,45) + mb_sb(d,2,119) + mb_sb(d,3,105) + mb_sb(d,4,110) + mb_sb(d,5,100) + mb_sb(d,6,111) + mb_sb(d,7,119) in
  let c1=mb_sb(d,8,45) + mb_sb(d,9,115) + mb_sb(d,10,105) + mb_sb(d,11,122) + mb_sb(d,12,101) + mb_sb(d,13,61) + mb_sb(d,14,49) + mb_sb(d,15,52) in
  let c2=mb_sb(d,16,52) + mb_sb(d,17,48) + mb_sb(d,18,44) + mb_sb(d,19,49) + mb_sb(d,20,48) + mb_sb(d,21,48) + mb_sb(d,22,48) + mb_sb(d,23,0) in
  (c0 + c1 + c2) & 0;

/// Writes Chromium launch argument literal 16.
effect(mmap) fn mb_w_a16(d:int)->int =
  let c0=mb_sb(d,0,45) + mb_sb(d,1,45) + mb_sb(d,2,108) + mb_sb(d,3,97) + mb_sb(d,4,110) + mb_sb(d,5,103) + mb_sb(d,6,61) + mb_sb(d,7,101) in
  let c1=mb_sb(d,8,110) + mb_sb(d,9,45) + mb_sb(d,10,85) + mb_sb(d,11,83) + mb_sb(d,12,0) in
  (c0 + c1) & 0;

/// Writes Chromium launch argument literal 17.
effect(mmap) fn mb_w_a17(d:int)->int =
  let c0=mb_sb(d,0,104) + mb_sb(d,1,116) + mb_sb(d,2,116) + mb_sb(d,3,112) + mb_sb(d,4,115) + mb_sb(d,5,58) + mb_sb(d,6,47) + mb_sb(d,7,47) in
  let c1=mb_sb(d,8,119) + mb_sb(d,9,119) + mb_sb(d,10,119) + mb_sb(d,11,46) + mb_sb(d,12,109) + mb_sb(d,13,101) + mb_sb(d,14,120) + mb_sb(d,15,99) in
  let c2=mb_sb(d,16,46) + mb_sb(d,17,99) + mb_sb(d,18,111) + mb_sb(d,19,109) + mb_sb(d,20,47) + mb_sb(d,21,0) in
  (c0 + c1 + c2) & 0;

/// Copies one remaining tail byte between buffers.
effect(mmap) fn mb_copy_tail_step(acc:int, i:int, cfg:int) -> int =
  let tbuf = fw_get64(cfg, 24) in
  let src_off = fw_get64(cfg, 32) in
  let len = fw_get64(cfg, 40) in
  i >= len ? acc : (
    let w = buf_set_byte(tbuf, i, buf_byte(tbuf, src_off + i) & 255) in
    acc + (w & 0)
  );

/// Reads and scans one chunk from /proc/net/tcp*.
effect(mmap, read, fs_ro, proc) fn mb_read_tcp_chunk_step(acc:int, i:int, cfg:int) -> int =
  let state = acc >> 32 in
  state != 0 ? acc : (
    let carry = acc & 4294967295 in
    let fd = fw_get64(cfg, 16) in
    let tbuf = fw_get64(cfg, 24) in
    let nr = sys_read(fd, tbuf + carry, 31800) in
    nr <= 0 ? ((2 << 32) | carry) : (
      let total = carry + nr in
      let hit = mb_has_port_19224(tbuf, total, cfg) in
      hit == 1 ? ((1 << 32) | total) : (
        total <= 128 ? total : (
          let s0 = fw_put64(cfg, 32, total - 128) in
          let s1 = fw_put64(cfg, 40, 128) in
          let cp = iterate(mb_copy_tail_step, 128, (s0 + s1) & 0, cfg) in
          128 + (cp & 0)
        )
      )
    )
  );

/// Checks /proc/net/tcp and /proc/net/tcp6 for active port 19224.
effect(mmap, openat, read, close, fs_ro, proc) fn mb_check_proc_tcp(path:int, tbuf:int, cfg:int) -> int =
  let fd = sys_openat(0 - 100, path, 131072, 0) in
  fd < 0 ? 0 : (
    let c16 = fw_put64(cfg, 16, fd) in
    let c24 = fw_put64(cfg, 24, tbuf) in
    let res = iterate(mb_read_tcp_chunk_step, 512, (c16 + c24) & 0, cfg) in
    let cl = sys_close(fd) in
    (res >> 32) == 1 ? (1 + (cl & 0)) : (0 + (cl & 0))
  );

/// Zero-fills one padding byte in the argv/env workspace.
effect(mmap) fn mb_fill_pad_step(acc:int, i:int, cfg:int) -> int =
  let tbuf = fw_get64(cfg, 24) in
  let w = buf_set_byte(tbuf, i, 32) in
  acc + (w & 0);

/// Runs the built-in TCP port matcher and argv self-tests.
effect(mmap, openat, read, write, close, mkdirat, fs_ro, fs_rw, proc, execve, exit_group) fn mb_run_selftest(mem:int, cfg:int) -> int =
  let tbuf = mem + 8192 in
  let w0 = mb_sb(tbuf, 0, 58) + mb_sb(tbuf, 1, 52) + mb_sb(tbuf, 2, 66) + mb_sb(tbuf, 3, 49) + mb_sb(tbuf, 4, 56) + mb_sb(tbuf, 5, 32) in
  let w1 = mb_sb(tbuf, 6, 48) + mb_sb(tbuf, 7, 48) + mb_sb(tbuf, 8, 58) + mb_sb(tbuf, 9, 48) + mb_sb(tbuf, 10, 48) + mb_sb(tbuf, 11, 32) in
  let w2 = mb_sb(tbuf, 12, 48) + mb_sb(tbuf, 13, 65) + mb_sb(tbuf, 14, 32) + mb_sb(tbuf, 15, 10) in
  let hit = mb_has_port_19224(tbuf, 16 + ((w0 + w1 + w2) & 0), cfg) in
  let m0 = mb_sb(tbuf, 13, 54) in
  let miss = mb_has_port_19224(tbuf, 16 + (m0 & 0), cfg) in
  let p0 = fw_put64(cfg, 24, tbuf) in
  let pf = iterate(mb_fill_pad_step, 31796, p0 & 0, cfg) in
  let q0 = mb_sb(tbuf, 31796, 58) + mb_sb(tbuf, 31797, 52) + mb_sb(tbuf, 31798, 66) + mb_sb(tbuf, 31799, 49) + mb_sb(tbuf, 31800, 56) + mb_sb(tbuf, 31801, 32) in
  let q1 = mb_sb(tbuf, 31802, 48) + mb_sb(tbuf, 31803, 48) + mb_sb(tbuf, 31804, 58) + mb_sb(tbuf, 31805, 48) + mb_sb(tbuf, 31806, 48) + mb_sb(tbuf, 31807, 32) in
  let q2 = mb_sb(tbuf, 31808, 48) + mb_sb(tbuf, 31809, 65) + mb_sb(tbuf, 31810, 32) + mb_sb(tbuf, 31811, 10) in
  let bhit = mb_has_port_19224(tbuf, 31812 + ((pf + q0 + q1 + q2) & 0), cfg) in
  let o0 = fw_put64(cfg, 32, 31812 - 128) in
  let o1 = fw_put64(cfg, 40, 128) in
  let ocp = iterate(mb_copy_tail_step, 128, (o0 + o1) & 0, cfg) in
  let ohit = mb_has_port_19224(tbuf, 128 + (ocp & 0), cfg) in
  hit != 1 || miss != 0 || bhit != 1 || ohit != 1 ? sys_exit(11) : (
    let ow = sys_write(1, "MEXC_BROWSER_WRAPPER_SELFTEST=PASS port=19224\n", 46) in
    sys_exit(ow == 46 ? 0 : 16)
  );

/// Selects the first existing executable Chromium binary path.
effect(mmap, openat, read, write, close, mkdirat, fs_ro, fs_rw, proc, execve, exit_group) fn mb_pick_bin(b0:int, b1:int, b2:int) -> int =
  let f0 = sys_openat(0 - 100, b0, 131072, 0) in
  f0 >= 0 ? (let c0 = sys_close(f0) in b0 + (c0 & 0)) : (
    let f1 = sys_openat(0 - 100, b1, 131072, 0) in
    f1 >= 0 ? (let c1 = sys_close(f1) in b1 + (c1 & 0)) : (
      let f2 = sys_openat(0 - 100, b2, 131072, 0) in
      f2 >= 0 ? (let c2 = sys_close(f2) in b2 + (c2 & 0)) : 0
    )
  );

/// Populates the execve argv array for headless Chromium launch.
effect(mmap, openat, read, write, close, mkdirat, fs_ro, fs_rw, proc, execve, exit_group) fn mb_fill_argv(argv:int, abuf:int, bin:int) -> int =
  let s1 = mb_w_a1(abuf + 0) in let s2 = mb_w_a2(abuf + 96) in let s3 = mb_w_a3(abuf + 192) in
  let s4 = mb_w_a4(abuf + 288) in let s5 = mb_w_a5(abuf + 384) in let s6 = mb_w_a6(abuf + 480) in
  let s7 = mb_w_a7(abuf + 576) in let s8 = mb_w_a8(abuf + 672) in let s9 = mb_w_a9(abuf + 768) in
  let s10 = mb_w_a10(abuf + 864) in let s11 = mb_w_a11(abuf + 960) in let s12 = mb_w_a12(abuf + 1056) in
  let s13 = mb_w_a13(abuf + 1152) in let s14 = mb_w_a14(abuf + 1248) in let s15 = mb_w_a15(abuf + 1344) in
  let s16 = mb_w_a16(abuf + 1440) in let s17 = mb_w_a17(abuf + 1536) in
  let ws = (s1 + s2 + s3 + s4 + s5 + s6 + s7 + s8 + s9 + s10 + s11 + s12 + s13 + s14 + s15 + s16 + s17) & 0 in
  let p0 = fw_put64(argv, 0, bin + ws) in
  let p1 = fw_put64(argv, 8, abuf + 0) in let p2 = fw_put64(argv, 16, abuf + 96) in let p3 = fw_put64(argv, 24, abuf + 192) in
  let p4 = fw_put64(argv, 32, abuf + 288) in let p5 = fw_put64(argv, 40, abuf + 384) in let p6 = fw_put64(argv, 48, abuf + 480) in
  let p7 = fw_put64(argv, 56, abuf + 576) in let p8 = fw_put64(argv, 64, abuf + 672) in let p9 = fw_put64(argv, 72, abuf + 768) in
  let p10 = fw_put64(argv, 80, abuf + 864) in let p11 = fw_put64(argv, 88, abuf + 960) in let p12 = fw_put64(argv, 96, abuf + 1056) in
  let p13 = fw_put64(argv, 104, abuf + 1152) in let p14 = fw_put64(argv, 112, abuf + 1248) in let p15 = fw_put64(argv, 120, abuf + 1344) in
  let p16 = fw_put64(argv, 128, abuf + 1440) in let p17 = fw_put64(argv, 136, abuf + 1536) in let p18 = fw_put64(argv, 144, 0) in
  (p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9 + p10 + p11 + p12 + p13 + p14 + p15 + p16 + p17 + p18) & 0;

/// Invokes execve to launch Chromium with the prepared argv.
effect(mmap, openat, read, write, close, mkdirat, fs_ro, fs_rw, proc, execve, exit_group) fn mb_exec_chromium(mem:int, cfg:int, bin:int) -> int =
  let epath = mem + 512 in
  let argv = mem + 1280 in
  let envp = mem + 1536 in
  let abuf = mem + 4096 in
  let eraw = mem + 40960 in
  let ep0 = mb_w_ep(epath) in
  let efd = sys_openat(0 - 100, epath + (ep0 & 0), 131072, 0) in
  let enr = efd >= 0 ? sys_read(efd, eraw, 24000) : 0 in
  let ecl = efd >= 0 ? sys_close(efd) : 0 in
  let eterm = enr > 0 ? mb_sb(eraw, enr, 0) : 0 in
  let c0 = fw_put64(cfg, 0, eraw) in
  let c1 = fw_put64(cfg, 8, enr > 0 ? enr : 0) in
  let c2 = fw_put64(cfg, 16, envp) in
  let scan = enr > 0 ? iterate(mb_env_scan_step, 240, (c0 + c1 + c2 + ecl + eterm) & 0, cfg) : 0 in
  let ecnt = scan >> 32 in
  let pe_end = fw_put64(envp, ecnt * 8, 0) in
  let af = mb_fill_argv(argv, abuf, bin) in
  let ex = sys_execve(bin + ((pe_end + af) & 0), argv, envp) in
  sys_exit(ex != 0 ? 127 : 0);

/// Checks port state and runs or skips Chromium exec.
effect(mmap, openat, read, write, close, mkdirat, fs_ro, fs_rw, proc, execve, exit_group) fn mb_run_exec(mem:int, cfg:int) -> int =
  let prof = mem + 256 in
  let tcp4 = mem + 384 in
  let tcp6 = mem + 448 in
  let tbuf = mem + 8192 in
  let wp = mb_w_prof(prof) in
  let mk = sys_mkdirat(0 - 100, prof + (wp & 0), 448) in
  let wt4 = mb_w_tcp4(tcp4) in
  let wt6 = mb_w_tcp6(tcp6) in
  let occ4 = mb_check_proc_tcp(tcp4 + ((mk + wt4) & 0), tbuf, cfg) in
  let occ6 = occ4 == 1 ? 1 : mb_check_proc_tcp(tcp6 + (wt6 & 0), tbuf, cfg) in
  occ6 == 1 ? (
    let ew = sys_write(2, "MEXC CDP port 19224 is already occupied; refusing ambiguous browser start\n", 74) in
    sys_exit(98 + (ew & 0))
  ) : (
    let b0 = mem + 640 in
    let b1 = mem + 896 in
    let b2 = mem + 1024 in
    let wb0 = mb_w_b0(b0) in
    let wb1 = mb_w_b1(b1) in
    let wb2 = mb_w_b2(b2) in
    let bin = mb_pick_bin(b0 + (wb0 & 0), b1 + (wb1 & 0), b2 + (wb2 & 0)) in
    bin == 0 ? (
      let ew = sys_write(2, "Chromium executable not found\n", 30) in
      sys_exit(3 + (ew & 0))
    ) : mb_exec_chromium(mem, cfg, bin)
  );

/// Entry point for mexc_browser_wrapper CLI.
effect(mmap, openat, read, write, close, mkdirat, fs_ro, fs_rw, proc, execve, exit_group) fn main() -> int =
  let mem = sys_mmap_rw(65536) in
  let cfg = mem in
  let argc = cli_argc() in
  fw_is_selftest(argc) == 1 ? mb_run_selftest(mem, cfg) : mb_run_exec(mem, cfg);
