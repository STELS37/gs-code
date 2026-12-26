// tools/gs-compute-worker/gssr_lru_dispatch.gs — Stateless Pure-GS Zero-Libc
// GSSR0001 LRU-256 Priority-Lane Admission & CAS Dispatch Core.
// Companion to gs_compute_worker.gs for Stage 3.2 cross-node de3 <-> de2 offload.
// Contracts:
//   gssr_admit:   1 = ALLOW (P0 bypass or within burst/TAT), 0 = GCRA_SHED
//   gssr_compute: CAS hit shortcut (seed+salt), -1 = LOAD_SHED, else compute value
//   gssr_frame_ok: 1 = exact valid frame (41..64 B), 0 = REJECT (truncated/oversized)

fn gssr_admit(prio:int, burst_limit:int, used:int, now_ms:int, tat_ms:int) -> int
  requires prio >= 0 && prio <= 1
  requires burst_limit >= 0 && burst_limit <= 10000
  requires used >= 0 && used <= 100000
  requires now_ms >= 0 && now_ms <= 100000000
  requires tat_ms >= 0 && tat_ms <= 100000000
  ensures result >= 0 && result <= 1
= prio == 1 ? 1 : (used < burst_limit ? 1 : (now_ms >= tat_ms ? 1 : 0));

fn gssr_compute(seed:int, salt:int, cas_hit:int, load_pct:int, max_load:int) -> int
  requires seed >= 0 && seed <= 1000000
  requires salt >= 0 && salt <= 1000000
  requires cas_hit >= 0 && cas_hit <= 1
  requires load_pct >= 0 && load_pct <= 100
  requires max_load >= 0 && max_load <= 100
  ensures result >= -1 && result <= 20000000
= cas_hit == 1 ? (seed + salt) : (load_pct > max_load ? -1 : (seed * 13 + salt * 7));

fn gssr_frame_ok(frame_bytes:int, min_bytes:int, max_bytes:int) -> int
  requires frame_bytes >= 0 && frame_bytes <= 1000000
  requires min_bytes >= 1 && min_bytes <= 64
  requires max_bytes >= min_bytes && max_bytes <= 4096
  ensures result >= 0 && result <= 1
= (frame_bytes >= min_bytes && frame_bytes <= max_bytes) ? 1 : 0;

fn main() -> int =
  (gssr_admit(1, 12, 25, 1000, 1200) == 1 &&
   gssr_admit(0, 12, 25, 1000, 1200) == 0 &&
   gssr_admit(0, 12, 2, 1000, 1200) == 1 &&
   gssr_compute(10, 17, 1, 95, 90) == 27 &&
   gssr_compute(10, 17, 0, 95, 90) == -1 &&
   gssr_compute(10, 17, 0, 50, 90) == 249 &&
   gssr_frame_ok(41, 41, 64) == 1 &&
   gssr_frame_ok(40, 41, 64) == 0 &&
   gssr_frame_ok(80, 41, 64) == 0) ? 0 : 1;
