# Native Subsystems Zero-Libc Batch 22

Deterministic standalone zero-libc ELF64 gate (`native_tensor_graphs_gate.elf`) linked against `selfhost-pure-gs/runtime/gs_rt_{fs,arena}.s`. Closes **100% of `examples/*.gs`**.

## Covered modules
- `examples/native-tensor.gs` — attention graph shape compatibility and f32 tensor byte-sizing (`q(4,8), k(4,8), v(4,8) -> logits(4,4) 64B, attention(4,8) 128B`), fail-closed `171` on mismatch/non-positive dims.
- `examples/native-tensor-transformer.gs` — pre-normalized causal attention graph (`x(3,4), w(4), k(5,4), v(5,3), eps>0, offset`) shape/eps/offset checks, exact causal mask generation (`j <= i + offset`), fail-closed `172` on violation.
