# VMDK SparseExtentHeader Pure-GS Zero-Libc Guard

Standalone deterministic Pure-GS zero-libc parser and anti-bomb security verifier for VMware VMDK `SparseExtentHeader` (`"KDMV"` LE).

## Artifacts
- `vmdk_sparse_hdr_pure_gs_gate.gs` — strict linear `s:ints` source (zero recursion, zero nested `iterate`, zero signed i32 bit-31 shifts, zero external imports).
- `vmdk_sparse_hdr_pure_gs_gate.elf` — deterministic zero-libc ELF64 (`15,066 B`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- `SHA256SUMS` — checksum manifest (`3/3 OK`).

## Verification Scope (42/42 PASS)
1. **Header framing**: exact LE magic `"KDMV"` (`0x4B 0x44 0x4D 0x56`), `version == 1`, `grainSize` exact power-of-2 in `16..65536`, `capacity > 0` (`<= 268435456` sectors, multiple of `grainSize`, upper 32 bits zero), `numGTEsPerGT == 512`, `0 < overHead <= capacity`.
2. **Sentinels & compression**: `uncleanShutdown` in `{0, 1}`, exact newline/space sentinels (`'\n'`, `' '`, `'\r'`, `'\n'`), `compressAlgorithm` allowlist (`0` none, `1` deflate).
3. **Bounds & overlap guards**: `descriptorOffset`/`descriptorSize` both zero or `descriptorOffset + descriptorSize <= overHead` (with overflow guard), `gdOffset` non-zero `< overHead`, `rgdOffset` zero or `< overHead`, non-overlapping `gdOffset`/`rgdOffset` vs descriptor extent.

## Compile & Run
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/vmdk-sparse-hdr-pure-gs/vmdk_sparse_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/vmdk-sparse-hdr-pure-gs/vmdk_sparse_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Input: `struct.pack("<Q", 8192) + bytes(32768)` under `env -i PATH=""`.
Output summary header at `s[7936..7943]`: `(1, 42, 42, 0, 1, 1, 1, 1447904331)` (`"VMDK"`).
2-run SHA-256 parity: `36f4462fb2478346171b77cd9a82026ab12199a8c4d8b47a09d6736f369feddd`.
