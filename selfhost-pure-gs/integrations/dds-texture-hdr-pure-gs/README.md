# DirectDraw Surface (.dds) Texture Header Pure-GS Zero-Libc Guard

Autonomous deterministic Pure-GS zero-libc parser and security verifier for DirectDraw Surface (`.dds`) texture headers and optional `DDS_HEADER_DXT10` extension (`selfhost-pure-gs/integrations/dds-texture-hdr-pure-gs/`).

## Properties
- **Strict linear `s:ints`**: zero recursion, zero nested `iterate`, zero signed `i32` bit-31 shifts.
- **Header framing**: exact LE magic `"DDS "` (`0x44 0x44 0x53 0x20`), `dwSize == 124`, required flags `(dwFlags & 0x1007) == 0x1007` (`CAPS|HEIGHT|WIDTH|PIXELFORMAT`), anti-bomb bounds `1 <= dwHeight <= 16384`, `1 <= dwWidth <= 16384`, `dwDepth <= 2048`, `dwMipMapCount <= 16`, `ddspf.dwSize == 32`.
- **PixelFormat & DX10 guards**: if `DDPF_FOURCC` (`0x4`) set, enforce FourCC allowlist (`"DXT1"`, `"DXT3"`, `"DXT5"`, `"DX10"`); for `"DX10"`, require `+20`-byte `DDS_HEADER_DXT10` (`len >= 148`, `dxgiFormat` in `1..255`, `resourceDimension` in `{2, 3, 4}`, `arraySize` in `1..64`); uncompressed formats without `DDPF_FOURCC` accepted cleanly.
- **Standalone deterministic ELF64**: `dds_texture_hdr_pure_gs_gate.elf` (`12,714` B, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/dds-texture-hdr-pure-gs/dds_texture_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/dds-texture-hdr-pure-gs/dds_texture_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

ABI: stdin `<Q` `8192` + `32768` zero bytes under `env -i PATH=""`; stdout `32768` bytes (`<8192i`).
- Summary `arr[0:8]`: `(1, 48, 48, 0, 1, 1, 1, 1145324032)` (`48/48 PASS`).
- Output SHA-256 (2-run parity): `8fa356c0e1c664d48c5061276a8b2f38eed7763c03352d208932b6f9c303788b`.
- ELF64 SHA-256 (2-run det-compile parity): `ef645d48030eebb76d621b6d7a69c2a7680e92296919e7c3c04455f149d2f23b`.

## Files
- `dds_texture_hdr_pure_gs_gate.gs`
- `dds_texture_hdr_pure_gs_gate.elf`
- `README.md`
- `SHA256SUMS`
