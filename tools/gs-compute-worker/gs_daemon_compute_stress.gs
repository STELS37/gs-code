// tools/gs-compute-worker/gs_daemon_compute_stress.gs — Pure-GS Zero-Libc
// Loopback Event-Loop Multi-Client Compute Stress & Fault-Injection Harness
// over GSDP0001 Daemon Protocol Bridge (dispatch / probe / snapshot).

fn st_frame_ok(magic_ok: int, op: int, payload_bytes: int) -> int =
  (magic_ok < 0 || magic_ok > 1 || payload_bytes < 0) ? 3 :
  (magic_ok != 1 ? 2 :
   ((payload_bytes < 48 || payload_bytes > 4194304) ? 1 :
    ((op < 1 || op > 3) ? 3 : 0)));

fn st_step(client_phase: int, lane: int, slack_ok: int,
           magic_ok: int, payload_bytes: int, rem_mask: int) -> int =
  (client_phase < 0 || client_phase > 5 || rem_mask < 0 || rem_mask > 3) ? 3 :
  (client_phase == 0 ?
    (let f = st_frame_ok(magic_ok, 1, payload_bytes) in
     f != 0 ? f :
     ((lane < 0 || lane > 1 || slack_ok < 0 || slack_ok > 1) ? 3 :
      ((lane == 1 && slack_ok == 0) ? 1 :
       (rem_mask == 3 ? 12 : (rem_mask == 2 ? 12 : (rem_mask == 1 ? 11 : 10)))))) :
   (client_phase == 1 ?
    (let f = st_frame_ok(magic_ok, 2, payload_bytes) in f != 0 ? f : 2) :
   (client_phase == 2 ?
    (let f = st_frame_ok(magic_ok, 2, payload_bytes) in f != 0 ? f : 1) :
   (client_phase == 3 ?
    (let f = st_frame_ok(magic_ok, 2, payload_bytes) in f != 0 ? f : 0) :
   (client_phase == 4 ?
    (let f = st_frame_ok(magic_ok, 3, payload_bytes) in
     f != 0 ? f : (rem_mask == 3 ? 30 : (rem_mask == 0 ? 21 : 22))) :
    2)))));

fn st_selftest() -> int =
  (st_step(0, 0, 0, 1, 172, 3) == 12 &&
   st_step(0, 0, 0, 1, 172, 1) == 11 &&
   st_step(0, 0, 0, 1, 172, 0) == 10 &&
   st_step(0, 1, 0, 1, 172, 3) == 1 &&
   st_step(0, 1, 1, 1, 172, 3) == 12 &&
   st_step(0, 0, 0, 0, 172, 3) == 2 &&
   st_step(0, 0, 0, 1, 8000000, 3) == 1 &&
   st_step(1, 0, 0, 1, 64, 0) == 2 &&
   st_step(2, 0, 0, 1, 64, 0) == 1 &&
   st_step(3, 0, 0, 1, 64, 3) == 0 &&
   st_step(4, 0, 0, 1, 64, 3) == 30 &&
   st_step(4, 0, 0, 1, 64, 1) == 22 &&
   st_step(4, 0, 0, 1, 64, 0) == 21 &&
   st_step(5, 0, 0, 1, 64, 0) == 2) ? 0 : 1;

fn main() -> int = st_selftest();
