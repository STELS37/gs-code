import "gs_multiarch_pq_common.gs"
// tools/gs-canon/gs_multiarch_pq_l5_emit.gs - Pure-GS zero-libc 3-way Level-5 PQC-Only emitter.

effect(mmap,openat,write,fsync,close)
/// [gs_multiarch_pq_l5_emit] main (argc) -> int.
fn main(argc:int) -> int = gc_pq_run(1);
