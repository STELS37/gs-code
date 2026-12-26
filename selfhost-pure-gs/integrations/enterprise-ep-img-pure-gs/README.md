# enterprise-ep-img-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Enterprise 64/128 EXOS 16-byte module headers (`0x00..0x0F`).

## Validation Rules
- Minimum length `>= 16` bytes
- Lead byte `0x00 == 0x00`
- `module_type` at `0x01` in `1..10` (e.g., `4` relocatable, `5` Z80 program, `10` extension)
- LE16 `module_len` at `0x02..0x03`: `> 0` and `16 + module_len <= buf_len`
- Reserved bytes `0x04..0x0F` all `0x00`

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/enterprise-ep-img-pure-gs/enterprise_ep_img_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/enterprise-ep-img-pure-gs/enterprise_ep_img_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/enterprise-ep-img-pure-gs/SHA256SUMS
```

## Results
- Binary: `enterprise_ep_img_pure_gs_gate.elf` (`10634` B, `sha256: b608431edb38b54ec2b81155829f82de341fc48eb6b9b37de34f2ebe6c03681d`)
- Static zero-libc: `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=1`
- Self-test (`env -i PATH=""`): `44/44 PASS` (15 positive, 29 negative)
- 2-run stdout SHA-256 parity: `83b19cbba9a80c9f01522346ba1b35c3acc444c74a0fc2a088b2e02534f9a6b1`
