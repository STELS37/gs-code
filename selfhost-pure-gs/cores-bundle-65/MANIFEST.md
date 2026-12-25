# bundle-65 Manifest

Assembled in `/tmp/gs-staging-src-bundle-65/` on `de3` from three verified standalone pure-GS zero-libc static ELF64 cores:

| Staging | Core | `.gs` (B) | `.gs` SHA-256 | `.elf` (B) | `.elf` SHA-256 | ABI |
|---|---|---:|---|---:|---|---|
| `next-193` | `native_machine_linux_header_verify_core` | 3,423 | `a5b5a470c6118b3bdefa2ad456b558c918e01a28b4deb9017dfa8b487a1d1a73` | 11,168 | `a56500e89c2171498c1fff5d8ce41160fb3d63d22ee42aa572860b2d70608127` | 64B -> 8B |
| `next-194` | `gs_machine_linux_borrowed_core` | 3,520 | `4153ca2e880c22c61c8b9c71bee7f759019472e9d08740d4e7735caad0939420` | 8,160 | `1f605fd353e217047f403c35585e2cdb731ffd0fe8cd1c6d970919d9e68fe72a` | 128B -> 8B |
| `next-195` | `gs_verification_priority_core` | 3,816 | `c865346d9a5abd9ab653577506156605c86b4521432b4355313b712d97179ebd` | 10,240 | `388c85ff8fd063e08f940a0f2fab023e628a5203d55bae46692d76bdfd63f3cb` | 64B -> 8B |

Totals: `.gs` `10,759 B`, `.elf` `29,568 B`.
Gate: `/tmp/gs-locks/gs_bundle_gate/bin/gs_bundle_gate.elf` (`env -i PATH=""`, modes 0/1/2).
Hardening: `ZERO_LIBC=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `ELF64_COUNT=3/3`.
