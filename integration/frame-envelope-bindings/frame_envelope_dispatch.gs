import std/frame-envelope
// integration/frame-envelope-bindings/frame_envelope_dispatch.gs
// Pure-GS 4-region GSE4 service envelope round-trip entry point.
// Compiled with: --regions 4 --scalars 0 --geo 64,16,64,16,0,0,0,0 --region-result

fn feb_dispatch_entry(resp: ints, hdr: ints, req: ints, auth: ints) -> ints =
  fenv_dispatch_envelope(resp, hdr, req, auth);
