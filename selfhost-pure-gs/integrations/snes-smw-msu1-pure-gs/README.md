# snes-smw-msu1-pure-gs

Standalone Pure-GS zero-libc static ELF64 validator for SNES MSU-1 `.pcm` streaming audio `"MSU1"` 8-byte headers (`0x00..0x07`) and loop-point bounds.

- Header magic: exact `"MSU1"` (`0x00..0x03`)
- `loop_point` (`0x04..0x07`): LE32 in 4-byte stereo 16-bit PCM samples, bit-31 clear
- Payload alignment: `(buf_len - 8) % 4 == 0`, `sample_count = (buf_len - 8) / 4 >= 1`
- Loop bounds: `loop_point < sample_count`
- Gate ABI: `geo=8192,0,0,0,0,0,0,0 --region-result`, summary magic `1297306932` (`"MSU4"`) at `words[7936]`
- Self-tests: `44/44 PASS`
- Build: `gs_driver_p3.elf --det-compile`, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`
