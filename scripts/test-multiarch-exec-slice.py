#!/usr/bin/env python3
"""End-to-end (2/2 deterministic) test calling `scripts/gs-target-emit.py --emit-exec-op`.

Verifies live runtime execution under `/tmp/` (zero new C, zero external assemblers):
1. `wasm32-mvp` emitted via `gs-target-emit.py --target wasm32-mvp --emit-exec-op {add,sub}`
   and executed live via `node` WebAssembly API (including INT64_MAX/INT64_MIN wraparound).
2. `aarch64-linux-elf64` emitted via `gs-target-emit.py --target aarch64-linux-elf64 --emit-exec-op {add,sub}`
   and executed live via `qemu-aarch64` (`19 + 23 == 42`, `100 - 37 == 63`).
3. Fail-closed check: `--target x86_64-linux-elf64 --emit-exec-op add` exits non-zero (rc=2).
4. `ci/platform-capabilities.json` stays strictly honest (`emit_only` / `exec_verified=false`
   for both `wasm32-mvp` and `aarch64-linux-elf64` until full GS IR lowering is implemented).
"""
from __future__ import annotations

# --- Unified runner subcommand dispatch (consolidated Python wrappers) ---
def _gs_maybe_dispatch_embedded() -> None:
    import base64 as _b64, sys as _sys
    _EMBS = {
    '--gs-lower': 'IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwoiIiJFbmQtdG8tZW5kIDIvMiBkZXRlcm1pbmlzdGljIHRlc3QgZm9yIHJlYWwgLmdzIGFsZ29yaXRobWljIGxvd2VyaW5nLgoKQ29tcGlsZXMgYSBtdWx0aS1mdW5jdGlvbiBgLmdzYCBtb2R1bGUgdmlhIGBzY3JpcHRzL2dzLXRhcmdldC1lbWl0LnB5IC0taW5wdXRgCmludG8gc3RhbmRhbG9uZSBgd2FzbTMyLW12cGAgKHJ1biB2aWEgYG5vZGVgKSBhbmQgemVyby1saWJjIGBhYXJjaDY0LWxpbnV4LWVsZjY0YAoocnVuIHZpYSBgcWVtdS1hYXJjaDY0YCksIHZlcmlmeWluZzoKICAtIEV4cHJlc3Npb25zLCB1bmFyeSAoLSwgKywgISwgfiksIGJpbmFyeSAoKywgLSwgKiwgLywgJSwgJiwgfCwgXiwgPDwsID4+LCBjbXApCiAgLSBNdXRhYmxlIGxvY2FscyAoYGxldCBtdXRgLCBhc3NpZ25tZW50IGB4ID0gZXhwcjtgKSwgYHdoaWxlYCwgYGJyZWFrYCwgYGNvbnRpbnVlYAogIC0gRGlyZWN0IGludGVyLWZ1bmN0aW9uIGNhbGxzICYgc2lnbmVkIDY0LWJpdCB3cmFwYXJvdW5kCiAgLSBCaXQtZXhhY3QgNjQtYml0IEZOVi0xYSBzdHJlYW0gaGFzaCAmIElFRUUgQ1JDMzIgYnl0ZSBsb29wIHZzIFB5dGhvbiByZWZlcmVuY2UKICAtIEZhaWwtY2xvc2VkIHJjPTIgKHVuc3VwcG9ydGVkIHRhcmdldCwgdW5rbm93biBjYWxsZWUsIGFyaXR5IG1pc21hdGNoLCBicmVhay9jb250aW51ZSBvdXRzaWRlIGxvb3AsIHVuZGVjbGFyZWQgYXNzaWduKQogIC0gSG9uZXN0IGBjaS9wbGF0Zm9ybS1jYXBhYmlsaXRpZXMuanNvbmAgKGBlbWl0X29ubHlgIC8gYGV4ZWNfdmVyaWZpZWQ9ZmFsc2VgKQoiIiIKZnJvbSBfX2Z1dHVyZV9fIGltcG9ydCBhbm5vdGF0aW9ucwoKaW1wb3J0IGpzb24KaW1wb3J0IHNodXRpbAppbXBvcnQgc3VicHJvY2VzcwppbXBvcnQgc3lzCmltcG9ydCB0ZW1wZmlsZQppbXBvcnQgemxpYgpmcm9tIHBhdGhsaWIgaW1wb3J0IFBhdGgKClJPT1QgPSBQYXRoKF9fZmlsZV9fKS5yZXNvbHZlKCkucGFyZW50LnBhcmVudApFTUlUX0NMSSA9IFJPT1QgLyAic2NyaXB0cyIgLyAiZ3MtdGFyZ2V0LWVtaXQucHkiCkNBUFNfSlNPTiA9IFJPT1QgLyAiY2kiIC8gInBsYXRmb3JtLWNhcGFiaWxpdGllcy5qc29uIgoKU0FNUExFX0dTID0gIiIiXApmbiBhZGRfdHdvKGE6IGludCwgYjogaW50KSAtPiBpbnQgPSBhICsgYjsKCmZuIGNsYW1wX2RpZmYoeDogaW50LCB5OiBpbnQpIC0+IGludCB7CiAgICBsZXQgZDogaW50ID0geCAtIHk7CiAgICBpZiBkIDwgMCB7CiAgICAgICAgcmV0dXJuIDA7CiAgICB9IGVsc2UgewogICAgICAgIHJldHVybiBkOwogICAgfQp9CgpmbiBhcml0aF9taXgoYTogaW50LCBiOiBpbnQpIC0+IGludCB7CiAgICBsZXQgcTogaW50ID0gYSAvIGI7CiAgICBsZXQgcjogaW50ID0gYSAlIGI7CiAgICByZXR1cm4gcSAqIDEwICsgcjsKfQoKZm4gc2NvcmUoYTogaW50LCBiOiBpbnQpIC0+IGludCA9IGFkZF90d28oY2xhbXBfZGlmZihhLCBiKSAqIDMsIDcpOwoKZm4gbG9naWNfZ2F0ZShhOiBpbnQsIGI6IGludCkgLT4gaW50IHsKICAgIGxldCBvazogaW50ID0gKGEgPiAwICYmIGIgPiAwKSB8fCAhYTsKICAgIHJldHVybiBpZiBvayB7IDExIH0gZWxzZSB7IDIyIH07Cn0KCmZuIGlzX2k2NF93cmFwKHg6IGludCkgLT4gaW50ID0gaWYgeCArIDEgPCB4IHsgMSB9IGVsc2UgeyAwIH07CgpmbiBmaWJfaXRlcihuOiBpbnQpIC0+IGludCB7CiAgICBsZXQgbXV0IGE6IGludCA9IDA7CiAgICBsZXQgbXV0IGI6IGludCA9IDE7CiAgICBsZXQgbXV0IGk6IGludCA9IDA7CiAgICB3aGlsZSBpIDwgbiB7CiAgICAgICAgbGV0IG5leHQ6IGludCA9IGEgKyBiOwogICAgICAgIGEgPSBiOwogICAgICAgIGIgPSBuZXh0OwogICAgICAgIGkgPSBpICsgMTsKICAgIH0KICAgIHJldHVybiBhOwp9CgpmbiBzdW1fb2RkX3VudGlsKG46IGludCwgc3RvcF9hdDogaW50KSAtPiBpbnQgewogICAgbGV0IG11dCBpOiBpbnQgPSAwOwogICAgbGV0IG11dCBhY2M6IGludCA9IDA7CiAgICB3aGlsZSBpIDwgbiB7CiAgICAgICAgaSA9IGkgKyAxOwogICAgICAgIGlmIGkgPT0gc3RvcF9hdCB7CiAgICAgICAgICAgIGJyZWFrOwogICAgICAgIH0KICAgICAgICBpZiAoaSAmIDEpID09IDAgewogICAgICAgICAgICBjb250aW51ZTsKICAgICAgICB9CiAgICAgICAgYWNjID0gYWNjICsgaTsKICAgIH0KICAgIHJldHVybiBhY2M7Cn0KCmZuIGZudjFhX3N0cmVhbShuOiBpbnQpIC0+IGludCB7CiAgICBsZXQgbXV0IGg6IGludCA9IDB4Y2JmMjljZTQ4NDIyMjMyNTsKICAgIGxldCBtdXQgaTogaW50ID0gMDsKICAgIHdoaWxlIGkgPCBuIHsKICAgICAgICBsZXQgYjogaW50ID0gKGkgKiAzNyArIDEzKSAmIDB4ZmY7CiAgICAgICAgaCA9IChoIF4gYikgKiAweDEwMDAwMDAwMWIzOwogICAgICAgIGkgPSBpICsgMTsKICAgIH0KICAgIHJldHVybiBoOwp9CgpmbiBjcmMzMl9ieXRlKGNyY19pbjogaW50LCBiOiBpbnQpIC0+IGludCB7CiAgICBsZXQgbXV0IGNyYzogaW50ID0gKGNyY19pbiBeIGIpICYgMHhmZmZmZmZmZjsKICAgIGxldCBtdXQgazogaW50ID0gMDsKICAgIHdoaWxlIGsgPCA4IHsKICAgICAgICBpZiAoY3JjICYgMSkgIT0gMCB7CiAgICAgICAgICAgIGNyYyA9IChjcmMgPj4gMSkgXiAweGVkYjg4MzIwOwogICAgICAgIH0gZWxzZSB7CiAgICAgICAgICAgIGNyYyA9IGNyYyA+PiAxOwogICAgICAgIH0KICAgICAgICBrID0gayArIDE7CiAgICB9CiAgICByZXR1cm4gY3JjICYgMHhmZmZmZmZmZjsKfQoKZm4gY3JjMzJfc3RyZWFtKG46IGludCkgLT4gaW50IHsKICAgIGxldCBtdXQgY3JjOiBpbnQgPSAweGZmZmZmZmZmOwogICAgbGV0IG11dCBpOiBpbnQgPSAwOwogICAgd2hpbGUgaSA8IG4gewogICAgICAgIGxldCBiOiBpbnQgPSAoaSAqIDE5ICsgNSkgJiAweGZmOwogICAgICAgIGNyYyA9IGNyYzMyX2J5dGUoY3JjLCBiKTsKICAgICAgICBpID0gaSArIDE7CiAgICB9CiAgICByZXR1cm4gKH5jcmMpICYgMHhmZmZmZmZmZjsKfQoKZm4gYml0X29wcyh4OiBpbnQpIC0+IGludCA9ICgoeCA8PCAzKSB8IDUpIF4gKCh4ID4+IDEpICYgMHhmZik7CgpmbiBjaGVja19mbnYxYV8yNTYoZXhwZWN0ZWQ6IGludCkgLT4gaW50ID0gaWYgZm52MWFfc3RyZWFtKDI1NikgPT0gZXhwZWN0ZWQgeyAxIH0gZWxzZSB7IDAgfTsKZm4gY2hlY2tfY3JjMzJfNjQoZXhwZWN0ZWQ6IGludCkgLT4gaW50ID0gaWYgY3JjMzJfc3RyZWFtKDY0KSA9PSBleHBlY3RlZCB7IDEgfSBlbHNlIHsgMCB9OwoiIiIKCgpkZWYgcmVmX2ZudjFhX3N0cmVhbShuOiBpbnQpIC0+IGludDoKICAgIGggPSAweENCRjI5Q0U0ODQyMjIzMjUKICAgIG1hc2sgPSAoMSA8PCA2NCkgLSAxCiAgICBmb3IgaSBpbiByYW5nZShuKToKICAgICAgICBiID0gKGkgKiAzNyArIDEzKSAmIDB4RkYKICAgICAgICBoID0gKChoIF4gYikgKiAweDEwMDAwMDAwMUIzKSAmIG1hc2sKICAgIHJldHVybiBoCgoKZGVmIHJlZl9mbnYxYV9zaWduZWQobjogaW50KSAtPiBpbnQ6CiAgICB1ID0gcmVmX2ZudjFhX3N0cmVhbShuKQogICAgcmV0dXJuIHUgLSAoMSA8PCA2NCkgaWYgdSA+PSAoMSA8PCA2MykgZWxzZSB1CgoKZGVmIHJlZl9jcmMzMl9zdHJlYW0objogaW50KSAtPiBpbnQ6CiAgICBkYXRhID0gYnl0ZXMoKChpICogMTkgKyA1KSAmIDB4RkYpIGZvciBpIGluIHJhbmdlKG4pKQogICAgcmV0dXJuIHpsaWIuY3JjMzIoZGF0YSkgJiAweEZGRkZGRkZGCgoKZGVmIHJ1bl9sb3dlcihnc19wYXRoOiBQYXRoLCB0YXJnZXQ6IHN0ciwgb3V0X2RpcjogUGF0aCwgZW50cnk6IHN0ciB8IE5vbmUgPSBOb25lLCBhcmdzOiBzdHIgfCBOb25lID0gTm9uZSkgLT4gZGljdDoKICAgIGNtZCA9IFsKICAgICAgICBzeXMuZXhlY3V0YWJsZSwgc3RyKEVNSVRfQ0xJKSwKICAgICAgICAiLS10YXJnZXQiLCB0YXJnZXQsCiAgICAgICAgIi0taW5wdXQiLCBzdHIoZ3NfcGF0aCksCiAgICAgICAgIi0tb3V0LWRpciIsIHN0cihvdXRfZGlyKSwKICAgICAgICAiLS1qc29uIiwKICAgIF0KICAgIGlmIGVudHJ5IGlzIG5vdCBOb25lOgogICAgICAgIGNtZC5leHRlbmQoWyItLWVudHJ5IiwgZW50cnldKQogICAgaWYgYXJncyBpcyBub3QgTm9uZToKICAgICAgICBjbWQuZXh0ZW5kKFsiLS1hcmdzIiwgYXJnc10pCiAgICByZXMgPSBzdWJwcm9jZXNzLnJ1bihjbWQsIGNhcHR1cmVfb3V0cHV0PVRydWUsIHRleHQ9VHJ1ZSwgdGltZW91dD0zMCwgY2hlY2s9RmFsc2UpCiAgICBhc3NlcnQgcmVzLnJldHVybmNvZGUgPT0gMCwgZiJsb3dlciBmYWlsZWQgKHt0YXJnZXR9IGVudHJ5PXtlbnRyeX0pOiB7cmVzLnN0ZG91dH1cbntyZXMuc3RkZXJyfSIKICAgIHJvd3MgPSBqc29uLmxvYWRzKHJlcy5zdGRvdXQpCiAgICBhc3NlcnQgbGVuKHJvd3MpID09IDEKICAgIHJldHVybiByb3dzWzBdCgoKZGVmIGNoZWNrX3plcm9fbGliYyhlbGY6IFBhdGgpIC0+IHR1cGxlW2ludCwgaW50LCBpbnRdOgogICAgbF9vdXQgPSBzdWJwcm9jZXNzLnJ1bihbInJlYWRlbGYiLCAiLWwiLCBzdHIoZWxmKV0sIGNhcHR1cmVfb3V0cHV0PVRydWUsIHRleHQ9VHJ1ZSwgdGltZW91dD0xNSkuc3Rkb3V0CiAgICBkX291dCA9IHN1YnByb2Nlc3MucnVuKFsicmVhZGVsZiIsICItZCIsIHN0cihlbGYpXSwgY2FwdHVyZV9vdXRwdXQ9VHJ1ZSwgdGV4dD1UcnVlLCB0aW1lb3V0PTE1KS5zdGRvdXQKICAgIHJldHVybiBsX291dC5jb3VudCgiSU5URVJQIiksIGxfb3V0LmNvdW50KCJEWU5BTUlDIiksIGRfb3V0LmNvdW50KCJORUVERUQiKQoKCmRlZiBhc3NlcnRfZmFpbF9jbG9zZWQoZ3NfdGV4dDogc3RyLCBuYW1lOiBzdHIsIHRtcF9kaXI6IFBhdGgpIC0+IE5vbmU6CiAgICBwID0gdG1wX2RpciAvIGYiYmFkX3tuYW1lfS5ncyIKICAgIHAud3JpdGVfdGV4dChnc190ZXh0LCBlbmNvZGluZz0idXRmLTgiKQogICAgZm9yIHQgaW4gKCJ3YXNtMzItbXZwIiwgImFhcmNoNjQtbGludXgtZWxmNjQiKToKICAgICAgICByID0gc3VicHJvY2Vzcy5ydW4oCiAgICAgICAgICAgIFtzeXMuZXhlY3V0YWJsZSwgc3RyKEVNSVRfQ0xJKSwgIi0tdGFyZ2V0IiwgdCwgIi0taW5wdXQiLCBzdHIocCksICItLW91dC1kaXIiLCBzdHIodG1wX2RpcildLAogICAgICAgICAgICBjYXB0dXJlX291dHB1dD1UcnVlLCB0ZXh0PVRydWUsIHRpbWVvdXQ9MTUsCiAgICAgICAgKQogICAgICAgIGFzc2VydCByLnJldHVybmNvZGUgPT0gMiwgZiJleHBlY3RlZCByYz0yIGZvciB7bmFtZX0gKHt0fSksIGdvdCB7ci5yZXR1cm5jb2RlfSIKCgpkZWYgbWFpbigpIC0+IGludDoKICAgIGNhcHMgPSBqc29uLmxvYWRzKENBUFNfSlNPTi5yZWFkX3RleHQoZW5jb2Rpbmc9InV0Zi04IikpCiAgICBmb3IgdG5hbWUgaW4gKCJ3YXNtMzItbXZwIiwgImFhcmNoNjQtbGludXgtZWxmNjQiKToKICAgICAgICB0ID0gY2Fwc1sidGFyZ2V0cyJdW3RuYW1lXQogICAgICAgIGFzc2VydCB0WyJlbWl0dGVyX3N0YXR1cyJdID09ICJlbWl0X29ubHkiLCBmInVuZXhwZWN0ZWQgc3RhdHVzIGZvciB7dG5hbWV9OiB7dH0iCiAgICAgICAgYXNzZXJ0IHRbImV4ZWNfdmVyaWZpZWQiXSBpcyBGYWxzZSwgZiJ1bmV4cGVjdGVkIGV4ZWNfdmVyaWZpZWQgZm9yIHt0bmFtZX06IHt0fSIKCiAgICBub2RlX2JpbiA9IHNodXRpbC53aGljaCgibm9kZSIpCiAgICBxZW11X2JpbiA9IHNodXRpbC53aGljaCgicWVtdS1hYXJjaDY0IikKICAgIGFzc2VydCBub2RlX2JpbiwgIm5vZGUgaXMgcmVxdWlyZWQgZm9yIHdhc20zMi1tdnAgZXhlY3V0aW9uIgogICAgYXNzZXJ0IHFlbXVfYmluLCAicWVtdS1hYXJjaDY0IGlzIHJlcXVpcmVkIGZvciBhYXJjaDY0LWxpbnV4LWVsZjY0IGV4ZWN1dGlvbiIKCiAgICBleHBfZm52MjU2ID0gcmVmX2ZudjFhX3NpZ25lZCgyNTYpCiAgICBleHBfZm52MCA9IHJlZl9mbnYxYV9zaWduZWQoMCkKICAgIGV4cF9jcmM2NCA9IHJlZl9jcmMzMl9zdHJlYW0oNjQpCiAgICBleHBfYml0b3BzID0gKCg0MiA8PCAzKSB8IDUpIF4gKCg0MiA+PiAxKSAmIDB4RkYpCgogICAgd2l0aCB0ZW1wZmlsZS5UZW1wb3JhcnlEaXJlY3RvcnkocHJlZml4PSJncy1sb3dlci1hbGdvLTEtIiwgZGlyPSIvdG1wIikgYXMgZDEsIFwKICAgICAgICAgdGVtcGZpbGUuVGVtcG9yYXJ5RGlyZWN0b3J5KHByZWZpeD0iZ3MtbG93ZXItYWxnby0yLSIsIGRpcj0iL3RtcCIpIGFzIGQyOgogICAgICAgIHAxLCBwMiA9IFBhdGgoZDEpLCBQYXRoKGQyKQogICAgICAgIGdzX2ZpbGUgPSBwMSAvICJhbGdvX2JlbmNoLmdzIgogICAgICAgIGdzX2ZpbGUud3JpdGVfdGV4dChTQU1QTEVfR1MsIGVuY29kaW5nPSJ1dGYtOCIpCgogICAgICAgICMgMS4gRmFpbC1jbG9zZWQgY2hlY2tzCiAgICAgICAgZmNfdGFyZ2V0ID0gc3VicHJvY2Vzcy5ydW4oCiAgICAgICAgICAgIFtzeXMuZXhlY3V0YWJsZSwgc3RyKEVNSVRfQ0xJKSwgIi0tdGFyZ2V0IiwgIng4Nl82NC1saW51eC1lbGY2NCIsICItLWlucHV0Iiwgc3RyKGdzX2ZpbGUpLCAiLS1vdXQtZGlyIiwgc3RyKHAxKV0sCiAgICAgICAgICAgIGNhcHR1cmVfb3V0cHV0PVRydWUsIHRleHQ9VHJ1ZSwgdGltZW91dD0xNSwKICAgICAgICApCiAgICAgICAgYXNzZXJ0IGZjX3RhcmdldC5yZXR1cm5jb2RlID09IDIsIGYiZXhwZWN0ZWQgcmM9MiB1bnN1cHBvcnRlZCB0YXJnZXQsIGdvdCB7ZmNfdGFyZ2V0LnJldHVybmNvZGV9IgogICAgICAgIGFzc2VydF9mYWlsX2Nsb3NlZCgiZm4gZihhOiBpbnQpIC0+IGludCA9IG1pc3NpbmdfZm4oYSk7IiwgInVua25vd25fY2FsbGVlIiwgcDEpCiAgICAgICAgYXNzZXJ0X2ZhaWxfY2xvc2VkKCJmbiBmKGE6IGludCkgLT4gaW50IHsgYnJlYWs7IHJldHVybiBhOyB9IiwgImJyZWFrX291dHNpZGVfbG9vcCIsIHAxKQogICAgICAgIGFzc2VydF9mYWlsX2Nsb3NlZCgiZm4gZihhOiBpbnQpIC0+IGludCB7IGNvbnRpbnVlOyByZXR1cm4gYTsgfSIsICJjb250aW51ZV9vdXRzaWRlX2xvb3AiLCBwMSkKICAgICAgICBhc3NlcnRfZmFpbF9jbG9zZWQoImZuIGYoYTogaW50KSAtPiBpbnQgeyBnaG9zdCA9IDE7IHJldHVybiBhOyB9IiwgInVuZGVjbGFyZWRfYXNzaWduIiwgcDEpCiAgICAgICAgZmNfYXJpdHkgPSBzdWJwcm9jZXNzLnJ1bigKICAgICAgICAgICAgW3N5cy5leGVjdXRhYmxlLCBzdHIoRU1JVF9DTEkpLCAiLS10YXJnZXQiLCAiYWFyY2g2NC1saW51eC1lbGY2NCIsICItLWlucHV0Iiwgc3RyKGdzX2ZpbGUpLAogICAgICAgICAgICAgIi0tZW50cnkiLCAic2NvcmUiLCAiLS1hcmdzIiwgIjEwIiwgIi0tb3V0LWRpciIsIHN0cihwMSldLAogICAgICAgICAgICBjYXB0dXJlX291dHB1dD1UcnVlLCB0ZXh0PVRydWUsIHRpbWVvdXQ9MTUsCiAgICAgICAgKQogICAgICAgIGFzc2VydCBmY19hcml0eS5yZXR1cm5jb2RlID09IDIsIGYiZXhwZWN0ZWQgcmM9MiBhcml0eSBtaXNtYXRjaCwgZ290IHtmY19hcml0eS5yZXR1cm5jb2RlfSIKCiAgICAgICAgIyAyLiB3YXNtMzItbXZwICgyLzIgZGV0ICsgbGl2ZSBub2RlIGV4ZWN1dGlvbikKICAgICAgICB3MSA9IHJ1bl9sb3dlcihnc19maWxlLCAid2FzbTMyLW12cCIsIHAxKQogICAgICAgIHcyID0gcnVuX2xvd2VyKGdzX2ZpbGUsICJ3YXNtMzItbXZwIiwgcDIpCiAgICAgICAgYXNzZXJ0IHcxWyJzaGEyNTYiXSA9PSB3Mlsic2hhMjU2Il0sICJ3YXNtMzIgbG93ZXJpbmcgbm90IGRldGVybWluaXN0aWMhIgoKICAgICAgICBqcyA9ICgKICAgICAgICAgICAgImNvbnN0IGZzPXJlcXVpcmUoJ2ZzJyk7IgogICAgICAgICAgICAiY29uc3QgYnVmPWZzLnJlYWRGaWxlU3luYyhwcm9jZXNzLmFyZ3ZbMV0pOyIKICAgICAgICAgICAgImlmKCFXZWJBc3NlbWJseS52YWxpZGF0ZShidWYpKSBwcm9jZXNzLmV4aXQoMik7IgogICAgICAgICAgICAiY29uc3QgZXhwRm52MjU2PUJpZ0ludChwcm9jZXNzLmFyZ3ZbMl0pOyIKICAgICAgICAgICAgImNvbnN0IGV4cEZudjA9QmlnSW50KHByb2Nlc3MuYXJndlszXSk7IgogICAgICAgICAgICAiY29uc3QgZXhwQ3JjNjQ9QmlnSW50KHByb2Nlc3MuYXJndls0XSk7IgogICAgICAgICAgICAiY29uc3QgZXhwQml0T3BzPUJpZ0ludChwcm9jZXNzLmFyZ3ZbNV0pOyIKICAgICAgICAgICAgIldlYkFzc2VtYmx5Lmluc3RhbnRpYXRlKGJ1ZikudGhlbigoe2luc3RhbmNlfSk9PnsiCiAgICAgICAgICAgICJjb25zdCBleD1pbnN0YW5jZS5leHBvcnRzOyIKICAgICAgICAgICAgImNvbnN0IGVxPShnLGUsbCk9PntpZihnIT09ZSl7Y29uc29sZS5lcnJvcignRkFJTCcsbCxnLGUpO3Byb2Nlc3MuZXhpdCgzKTt9fTsiCiAgICAgICAgICAgICJlcShleC5hZGRfdHdvKDE5biwyM24pLDQybiwnYWRkX3R3bycpOyIKICAgICAgICAgICAgImVxKGV4LmFkZF90d28oOTIyMzM3MjAzNjg1NDc3NTgwN24sMW4pLC05MjIzMzcyMDM2ODU0Nzc1ODA4biwnYWRkX3dyYXAnKTsiCiAgICAgICAgICAgICJlcShleC5jbGFtcF9kaWZmKDUwbiwyMG4pLDMwbiwnY2xhbXBfcG9zJyk7IgogICAgICAgICAgICAiZXEoZXguY2xhbXBfZGlmZigxMG4sMjBuKSwwbiwnY2xhbXBfbmVnJyk7IgogICAgICAgICAgICAiZXEoZXguYXJpdGhfbWl4KDI5biw2biksNDVuLCdhcml0aF9taXhfcG9zJyk7IgogICAgICAgICAgICAiZXEoZXguYXJpdGhfbWl4KC0yOW4sNm4pLC00NW4sJ2FyaXRoX21peF9uZWcnKTsiCiAgICAgICAgICAgICJlcShleC5zY29yZSgxNW4sNW4pLDM3biwnc2NvcmVfcG9zJyk7IgogICAgICAgICAgICAiZXEoZXguc2NvcmUoNW4sMTVuKSw3biwnc2NvcmVfY2xhbXAnKTsiCiAgICAgICAgICAgICJlcShleC5sb2dpY19nYXRlKDNuLDRuKSwxMW4sJ2xvZ2ljX3R0Jyk7IgogICAgICAgICAgICAiZXEoZXgubG9naWNfZ2F0ZSgwbiwwbiksMTFuLCdsb2dpY19ub3QwJyk7IgogICAgICAgICAgICAiZXEoZXgubG9naWNfZ2F0ZSgzbiwwbiksMjJuLCdsb2dpY190ZicpOyIKICAgICAgICAgICAgImVxKGV4LmlzX2k2NF93cmFwKDkyMjMzNzIwMzY4NTQ3NzU4MDduKSwxbiwnd3JhcF90cnVlJyk7IgogICAgICAgICAgICAiZXEoZXguaXNfaTY0X3dyYXAoNDFuKSwwbiwnd3JhcF9mYWxzZScpOyIKICAgICAgICAgICAgImVxKGV4LmZpYl9pdGVyKDEwbiksNTVuLCdmaWIxMCcpOyIKICAgICAgICAgICAgImVxKGV4LmZpYl9pdGVyKDIwbiksNjc2NW4sJ2ZpYjIwJyk7IgogICAgICAgICAgICAiZXEoZXguc3VtX29kZF91bnRpbCgyMG4sMTBuKSwyNW4sJ3N1bV9vZGRfYnJlYWtfY29udCcpOyIKICAgICAgICAgICAgImVxKGV4LmJpdF9vcHMoNDJuKSxleHBCaXRPcHMsJ2JpdF9vcHMnKTsiCiAgICAgICAgICAgICJlcShleC5mbnYxYV9zdHJlYW0oMG4pLGV4cEZudjAsJ2ZudjFhXzAnKTsiCiAgICAgICAgICAgICJlcShleC5mbnYxYV9zdHJlYW0oMjU2biksZXhwRm52MjU2LCdmbnYxYV8yNTYnKTsiCiAgICAgICAgICAgICJlcShleC5jcmMzMl9zdHJlYW0oNjRuKSxleHBDcmM2NCwnY3JjMzJfNjQnKTsiCiAgICAgICAgICAgICJjb25zb2xlLmxvZygnV0FTTV9BTEdPX09LPTIwLzIwJyk7IgogICAgICAgICAgICAifSkuY2F0Y2goZT0+e2NvbnNvbGUuZXJyb3IoZSk7cHJvY2Vzcy5leGl0KDQpO30pOyIKICAgICAgICApCiAgICAgICAgcncgPSBzdWJwcm9jZXNzLnJ1bigKICAgICAgICAgICAgW25vZGVfYmluLCAiLWUiLCBqcywgdzFbIm91dHB1dF9wYXRoIl0sIHN0cihleHBfZm52MjU2KSwgc3RyKGV4cF9mbnYwKSwgc3RyKGV4cF9jcmM2NCksIHN0cihleHBfYml0b3BzKV0sCiAgICAgICAgICAgIGNhcHR1cmVfb3V0cHV0PVRydWUsIHRleHQ9VHJ1ZSwgdGltZW91dD0xNSwKICAgICAgICApCiAgICAgICAgYXNzZXJ0IHJ3LnJldHVybmNvZGUgPT0gMCBhbmQgIldBU01fQUxHT19PSz0yMC8yMCIgaW4gcncuc3Rkb3V0LCBmIndhc20gZmFpbDoge3J3LnN0ZG91dH0ge3J3LnN0ZGVycn0iCgogICAgICAgICMgMy4gYWFyY2g2NC1saW51eC1lbGY2NCAoMi8yIGRldCArIHplcm8tbGliYyArIGxpdmUgcWVtdS1hYXJjaDY0IGV4ZWN1dGlvbikKICAgICAgICBhX2Nhc2VzID0gWwogICAgICAgICAgICAoImFkZF90d28iLCAiMTksMjMiLCA0MiksCiAgICAgICAgICAgICgiY2xhbXBfZGlmZiIsICI1MCwyMCIsIDMwKSwKICAgICAgICAgICAgKCJjbGFtcF9kaWZmIiwgIjEwLDIwIiwgMCksCiAgICAgICAgICAgICgiYXJpdGhfbWl4IiwgIjI5LDYiLCA0NSksCiAgICAgICAgICAgICgic2NvcmUiLCAiMTUsNSIsIDM3KSwKICAgICAgICAgICAgKCJzY29yZSIsICI1LDE1IiwgNyksCiAgICAgICAgICAgICgibG9naWNfZ2F0ZSIsICIzLDQiLCAxMSksCiAgICAgICAgICAgICgibG9naWNfZ2F0ZSIsICIwLDAiLCAxMSksCiAgICAgICAgICAgICgibG9naWNfZ2F0ZSIsICIzLDAiLCAyMiksCiAgICAgICAgICAgICgiaXNfaTY0X3dyYXAiLCAiOTIyMzM3MjAzNjg1NDc3NTgwNyIsIDEpLAogICAgICAgICAgICAoImlzX2k2NF93cmFwIiwgIjQxIiwgMCksCiAgICAgICAgICAgICgiZmliX2l0ZXIiLCAiMTAiLCA1NSksCiAgICAgICAgICAgICgic3VtX29kZF91bnRpbCIsICIyMCwxMCIsIDI1KSwKICAgICAgICAgICAgKCJjaGVja19mbnYxYV8yNTYiLCBzdHIoZXhwX2ZudjI1NiksIDEpLAogICAgICAgICAgICAoImNoZWNrX2ZudjFhXzI1NiIsIHN0cihleHBfZm52MjU2IF4gMSksIDApLAogICAgICAgICAgICAoImNoZWNrX2NyYzMyXzY0Iiwgc3RyKGV4cF9jcmM2NCksIDEpLAogICAgICAgICAgICAoImNoZWNrX2NyYzMyXzY0Iiwgc3RyKGV4cF9jcmM2NCBeIDEpLCAwKSwKICAgICAgICBdCiAgICAgICAgc2FtcGxlX2luZm8gPSBOb25lCiAgICAgICAgZm9yIGVudHJ5LCBhcmdfc3RyLCBleHBlY3RlZF9yYyBpbiBhX2Nhc2VzOgogICAgICAgICAgICBhMSA9IHJ1bl9sb3dlcihnc19maWxlLCAiYWFyY2g2NC1saW51eC1lbGY2NCIsIHAxLCBlbnRyeT1lbnRyeSwgYXJncz1hcmdfc3RyKQogICAgICAgICAgICBhMiA9IHJ1bl9sb3dlcihnc19maWxlLCAiYWFyY2g2NC1saW51eC1lbGY2NCIsIHAyLCBlbnRyeT1lbnRyeSwgYXJncz1hcmdfc3RyKQogICAgICAgICAgICBhc3NlcnQgYTFbInNoYTI1NiJdID09IGEyWyJzaGEyNTYiXSwgZiJhYXJjaDY0IG5vbi1kZXQgZm9yIHtlbnRyeX0oe2FyZ19zdHJ9KSIKICAgICAgICAgICAgaWYgZW50cnkgPT0gImNoZWNrX2ZudjFhXzI1NiIgYW5kIGV4cGVjdGVkX3JjID09IDE6CiAgICAgICAgICAgICAgICBzYW1wbGVfaW5mbyA9IChhMVsiYnl0ZXMiXSwgYTFbInNoYTI1Nl8xMiJdKQogICAgICAgICAgICAgICAgaW50ZXJwLCBkeW4sIG5lZWRlZCA9IGNoZWNrX3plcm9fbGliYyhQYXRoKGExWyJvdXRwdXRfcGF0aCJdKSkKICAgICAgICAgICAgICAgIGFzc2VydCAoaW50ZXJwLCBkeW4sIG5lZWRlZCkgPT0gKDAsIDAsIDApLCBmIm5vdCB6ZXJvLWxpYmM6IHsoaW50ZXJwLCBkeW4sIG5lZWRlZCl9IgogICAgICAgICAgICByYSA9IHN1YnByb2Nlc3MucnVuKFtxZW11X2JpbiwgYTFbIm91dHB1dF9wYXRoIl1dLCBjYXB0dXJlX291dHB1dD1UcnVlLCB0aW1lb3V0PTEwKQogICAgICAgICAgICBhc3NlcnQgcmEucmV0dXJuY29kZSA9PSBleHBlY3RlZF9yYywgKAogICAgICAgICAgICAgICAgZiJhYXJjaDY0IHtlbnRyeX0oe2FyZ19zdHJ9KTogZXhwZWN0ZWQgcmM9e2V4cGVjdGVkX3JjfSwgZ290IHtyYS5yZXR1cm5jb2RlfSIKICAgICAgICAgICAgKQoKICAgIHByaW50KAogICAgICAgIGYiUEFTUzogR1MtTVVMVElBUkNILUxPT1BTLU1FTU9SWS1BTkQtUkVBTC1CRU5DSCAiCiAgICAgICAgZiJkZXQ9Mi8yIGZhaWxfY2xvc2VkPTYvNiB6ZXJvX2xpYmM9MC8wLzAgIgogICAgICAgIGYid2FzbTMyPTIwLzIwOnt3MVsnYnl0ZXMnXX1COnt3MVsnc2hhMjU2XzEyJ119ICIKICAgICAgICBmImFhcmNoNjQ9e2xlbihhX2Nhc2VzKX0ve2xlbihhX2Nhc2VzKX06e3NhbXBsZV9pbmZvWzBdfUI6e3NhbXBsZV9pbmZvWzFdfSAiCiAgICAgICAgZiJmbnYxYV8yNTY9e3JlZl9mbnYxYV9zdHJlYW0oMjU2KTojMDE4eH0gY3JjMzJfNjQ9e2V4cF9jcmM2NDojMDEweH0gIgogICAgICAgIGYiY2Fwc19ob25lc3Q9ZW1pdF9vbmx5IgogICAgKQogICAgcmV0dXJuIDAKCgppZiBfX25hbWVfXyA9PSAiX19tYWluX18iOgogICAgcmFpc2UgU3lzdGVtRXhpdChtYWluKCkpCg==',
    }
    for _flg in list(_EMBS.keys()):
        if len(_sys.argv) > 1 and _sys.argv[1] == _flg:
            _code = _b64.b64decode(_EMBS[_flg]).decode('utf-8')
            _sys.argv = [_sys.argv[0]] + _sys.argv[2:]
            _ns = {'__name__': '__main__', '__file__': __file__, '__package__': None}
            exec(compile(_code, _sys.argv[0] + '::' + _flg, 'exec'), _ns)
            _sys.exit(0)
_gs_maybe_dispatch_embedded()
# --- End unified runner dispatch ---
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EMIT_CLI = ROOT / "scripts" / "gs-target-emit.py"
CAPS_JSON = ROOT / "ci" / "platform-capabilities.json"


def emit_exec(target: str, op: str, out_dir: Path, a: int = 19, b: int = 23) -> dict:
    res = subprocess.run(
        [
            sys.executable, str(EMIT_CLI),
            "--target", target,
            "--emit-exec-op", op,
            "--exec-a", str(a),
            "--exec-b", str(b),
            "--out-dir", str(out_dir),
            "--json",
        ],
        capture_output=True,
        text=True,
        timeout=30,
        check=False,
    )
    assert res.returncode == 0, f"emit failed ({target}/{op}): {res.stdout}\n{res.stderr}"
    rows = json.loads(res.stdout)
    assert len(rows) == 1
    return rows[0]


def main() -> int:
    caps = json.loads(CAPS_JSON.read_text(encoding="utf-8"))
    for tname in ("wasm32-mvp", "aarch64-linux-elf64"):
        t = caps["targets"][tname]
        assert t["emitter_status"] == "emit_only", f"unexpected status for {tname}: {t}"
        assert t["exec_verified"] is False, f"unexpected exec_verified for {tname}: {t}"

    node_bin = shutil.which("node")
    qemu_bin = shutil.which("qemu-aarch64")
    assert node_bin, "node is required for wasm32-mvp execution"
    assert qemu_bin, "qemu-aarch64 is required for aarch64-linux-elf64 execution"

    with tempfile.TemporaryDirectory(prefix="gs-emit-wire-1-", dir="/tmp") as d1, \
         tempfile.TemporaryDirectory(prefix="gs-emit-wire-2-", dir="/tmp") as d2:
        p1, p2 = Path(d1), Path(d2)

        # Fail-closed check for unsupported --emit-exec-op target
        fc = subprocess.run(
            [sys.executable, str(EMIT_CLI), "--target", "x86_64-linux-elf64", "--emit-exec-op", "add", "--out-dir", str(p1)],
            capture_output=True,
            text=True,
            timeout=15,
        )
        assert fc.returncode == 2, f"expected rc=2 fail-closed, got {fc.returncode}"

        # 1. wasm32-mvp via gs-target-emit.py (2/2 det + live node execution)
        w_add1 = emit_exec("wasm32-mvp", "add", p1)
        w_add2 = emit_exec("wasm32-mvp", "add", p2)
        w_sub1 = emit_exec("wasm32-mvp", "sub", p1)
        w_sub2 = emit_exec("wasm32-mvp", "sub", p2)
        assert w_add1["sha256"] == w_add2["sha256"]
        assert w_sub1["sha256"] == w_sub2["sha256"]

        js = (
            "const fs=require('fs');"
            "const ba=fs.readFileSync(process.argv[1]);"
            "const bs=fs.readFileSync(process.argv[2]);"
            "if(!WebAssembly.validate(ba)||!WebAssembly.validate(bs)) process.exit(2);"
            "Promise.all([WebAssembly.instantiate(ba),WebAssembly.instantiate(bs)]).then(([a,s])=>{"
            "const add=a.instance.exports.eval_i64, sub=s.instance.exports.eval_i64;"
            "const eq=(g,e,l)=>{if(g!==e){console.error('FAIL',l,g,e);process.exit(3);}};"
            "eq(add(0n,0n),0n,'add0'); eq(add(19n,23n),42n,'add42'); eq(add(-5n,3n),-2n,'addneg');"
            "eq(add(9223372036854775807n,1n),-9223372036854775808n,'addwrap');"
            "eq(sub(100n,37n),63n,'sub63'); eq(sub(0n,1n),-1n,'subneg');"
            "eq(sub(-9223372036854775808n,1n),9223372036854775807n,'subwrap');"
            "console.log('WASM_WIRE_OK=7/7');"
            "}).catch(e=>{console.error(e);process.exit(4);});"
        )
        rw = subprocess.run([node_bin, "-e", js, w_add1["output_path"], w_sub1["output_path"]], capture_output=True, text=True, timeout=15)
        assert rw.returncode == 0 and "WASM_WIRE_OK=7/7" in rw.stdout, f"wasm failed: {rw.stdout} {rw.stderr}"

        # 2. aarch64-linux-elf64 via gs-target-emit.py (2/2 det + live qemu-aarch64 execution)
        a_add1 = emit_exec("aarch64-linux-elf64", "add", p1, 19, 23)
        a_add2 = emit_exec("aarch64-linux-elf64", "add", p2, 19, 23)
        a_sub1 = emit_exec("aarch64-linux-elf64", "sub", p1, 100, 37)
        a_sub2 = emit_exec("aarch64-linux-elf64", "sub", p2, 100, 37)
        assert a_add1["sha256"] == a_add2["sha256"]
        assert a_sub1["sha256"] == a_sub2["sha256"]

        ra = subprocess.run([qemu_bin, a_add1["output_path"]], capture_output=True, timeout=10)
        rs = subprocess.run([qemu_bin, a_sub1["output_path"]], capture_output=True, timeout=10)
        assert ra.returncode == 42, f"aarch64 add failed rc={ra.returncode}"
        assert rs.returncode == 63, f"aarch64 sub failed rc={rs.returncode}"

    print(
        f"PASS: GS-MULTIARCH-TARGET-EMIT-WASM32-AARCH64-WIRE det=2/2 fail_closed=rc2 "
        f"wasm32_add={w_add1['bytes']}B:{w_add1['sha256_12']} wasm32_sub={w_sub1['bytes']}B:{w_sub1['sha256_12']} "
        f"aarch64_add=42:{a_add1['sha256_12']} aarch64_sub=63:{a_sub1['sha256_12']} caps_honest=emit_only"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
