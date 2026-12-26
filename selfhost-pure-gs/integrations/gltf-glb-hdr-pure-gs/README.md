# glTF 2.0 Binary (.glb) Container Pure-GS Zero-Libc Guard

Autonomous deterministic Pure-GS zero-libc parser and security verifier for glTF 2.0 Binary (`.glb`) headers and chunk framing (`selfhost-pure-gs/integrations/gltf-glb-hdr-pure-gs/`).

## Properties
- **Strict linear `s:ints`**: zero recursion, zero nested `iterate`, zero signed `i32` bit-31 shifts.
- **Header framing**: exact LE magic `"glTF"` (`0x67 0x6C 0x54 0x46`), `version == 2`, `total_length >= 20`, `hi16 == 0` anti-bomb cap (`<= 65535`), `total_length == buf_len`.
- **Chunk walker & security guards**: chunk 0 MUST be `JSON` (`0x4E4F534A`), non-empty, starting with `{` after optional leading whitespace; optional `BIN` (`0x004E4942`) chunk; 4-byte alignment; exact remaining-byte bounds (`hi16 == 0`); reject duplicate `JSON`/duplicate `BIN`, unknown critical chunk types, trailing garbage (`1..7` bytes), and chunk count `> 4`.
- **Standalone deterministic ELF64**: `gltf_glb_hdr_pure_gs_gate.elf` (`15,530` B, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/gltf-glb-hdr-pure-gs/gltf_glb_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/gltf-glb-hdr-pure-gs/gltf_glb_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

ABI: stdin `<Q` `8192` + `32768` zero bytes under `env -i PATH=""`; stdout `32768` bytes (`<8192i`).
- Summary `arr[7936:7944]`: `(1, 44, 44, 0, 1, 1, 1, 1196179778)` (`44/44 PASS`).
- Output SHA-256 (2-run parity): `d954ce31cd382a4f894111dfc05703c090ca00bb1f1b7d4187f91838a4772d17`.
- ELF64 SHA-256 (2-run det-compile parity): `bec433f2751a3d48015d0abfcade2040902073e2375f0bdefeda2318db0a3cd4`.

## Files
- `gltf_glb_hdr_pure_gs_gate.gs`
- `gltf_glb_hdr_pure_gs_gate.elf`
- `README.md`
- `SHA256SUMS`
