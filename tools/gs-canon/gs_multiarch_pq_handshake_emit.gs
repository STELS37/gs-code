import "gs_multiarch_pq_common.gs"
// tools/gs-canon/gs_multiarch_pq_handshake_emit.gs - Pure-GS zero-libc 3-way PQC-Only Handshake E2E emitter.

effect(mmap,openat,write,fsync,close)
/// [gs_multiarch_pq_handshake_emit] main (argc) -> int.
fn main(argc:int) -> int = gc_pq_run(0);
