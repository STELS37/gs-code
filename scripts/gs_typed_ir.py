#!/usr/bin/env python3
"""Canonical platform-independent Typed IR (gs-typed-ir/v1) & pluggable backend bridge.

Bridges `.gs` source modules to pluggable target backends via a single verified,
JSON-serializable Typed IR carrying:
  - Type IDs aligned with `src/selfhost/unified-type-graph-6stage.gs`:
      1 = int (64-bit two's complement)
      2 = bool (represented as 0/1 int at ABI boundary)
      3 = text
      4 = ints
  - Explicit statically inferred capability set:
      compute, mem_linear, io_read, io_write
  - Fail-closed capability & type verification BEFORE any target codegen.

Backends in the pluggable registry:
  - wasm32-mvp          (executes via node WebAssembly API)
  - aarch64-linux-elf64 (standalone zero-libc ARMv8-A A64 ELF64, executes via qemu-aarch64)
  - x86_64-linux-elf64  (descriptor registered; full x86_64 compile uses scripts/gs-selfhost-compile.sh)
"""
from __future__ import annotations

# --- Unified runner subcommand dispatch (ARCH-1f consolidation) ---
def _gs_maybe_dispatch_embedded() -> None:
    import base64 as _b64, sys as _sys
    _EMBS = {
        '--test-bridge': 'IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwoiIiJFbmQtdG8tZW5kIHZlcmlmaWNhdGlvbiBvZiBVbmlmaWVkIFR5cGVkIElSIChncy10eXBlZC1pci92MSkgJiBwbHVnZ2FibGUgYmFja2VuZHMuCgpQcm92ZXMgT05FIGNhbm9uaWNhbCBwbGF0Zm9ybS1pbmRlcGVuZGVudCBUeXBlZCBJUiBhcnRpZmFjdCAoYWxpZ25lZCB3aXRoCmBzcmMvc2VsZmhvc3QvdW5pZmllZC10eXBlLWdyYXBoLTZzdGFnZS5nc2AgdHlwZSBJRHMgMS4uNCkgY29tcGlsZXMgY2xlYW5seQphbmQgZGV0ZXJtaW5pc3RpY2FsbHkgKGBkZXQ9Mi8yYCkgdG8gVFdPIGluZGVwZW5kZW50IGV4ZWN1dGFibGUgYmFja2VuZHM6CiAgLSB3YXNtMzItbXZwICAgICAgICAgIChleGVjdXRlZCBsaXZlIHZpYSBgbm9kZWAgV2ViQXNzZW1ibHkgQVBJKQogIC0gYWFyY2g2NC1saW51eC1lbGY2NCAoemVyby1saWJjIEVMRjY0LCBleGVjdXRlZCBsaXZlIHZpYSBgcWVtdS1hYXJjaDY0YCkKd2l0aCBmYWlsLWNsb3NlZCBjYXBhYmlsaXR5ICYgdHlwZSBlbmZvcmNlbWVudCBCRUZPUkUgY29kZWdlbi4KIiIiCmZyb20gX19mdXR1cmVfXyBpbXBvcnQgYW5ub3RhdGlvbnMKCmltcG9ydCBqc29uCmltcG9ydCBzaHV0aWwKaW1wb3J0IHN0cnVjdAppbXBvcnQgc3VicHJvY2VzcwppbXBvcnQgc3lzCmltcG9ydCB0ZW1wZmlsZQpmcm9tIHBhdGhsaWIgaW1wb3J0IFBhdGgKClJPT1QgPSBQYXRoKF9fZmlsZV9fKS5yZXNvbHZlKCkucGFyZW50LnBhcmVudApJUl9DTEkgPSBST09UIC8gInNjcmlwdHMiIC8gImdzX3R5cGVkX2lyLnB5IgpURzZfR1MgPSBST09UIC8gInNyYyIgLyAic2VsZmhvc3QiIC8gInVuaWZpZWQtdHlwZS1ncmFwaC02c3RhZ2UuZ3MiCkNBUFNfSlNPTiA9IFJPT1QgLyAiY2kiIC8gInBsYXRmb3JtLWNhcGFiaWxpdGllcy5qc29uIgoKS0VSTkVMX0dTID0gIiIiXApmbiByZWFkX3UzMl9sZShhZGRyOiBpbnQpIC0+IGludCB7CiAgICByZXR1cm4gbWVtX3JlYWRfdTgoYWRkcikKICAgICAgICB8IChtZW1fcmVhZF91OChhZGRyICsgMSkgPDwgOCkKICAgICAgICB8IChtZW1fcmVhZF91OChhZGRyICsgMikgPDwgMTYpCiAgICAgICAgfCAobWVtX3JlYWRfdTgoYWRkciArIDMpIDw8IDI0KTsKfQoKZm4gZm52MWFfc2xpY2UoYWRkcjogaW50LCBuOiBpbnQpIC0+IGludCB7CiAgICBsZXQgbXV0IGg6IGludCA9IDB4Y2JmMjljZTQ4NDIyMjMyNTsKICAgIGxldCBtdXQgaTogaW50ID0gMDsKICAgIHdoaWxlIGkgPCBuIHsKICAgICAgICBoID0gKGggXiBtZW1fcmVhZF91OChhZGRyICsgaSkpICogMHgxMDAwMDAwMDFiMzsKICAgICAgICBpID0gaSArIDE7CiAgICB9CiAgICByZXR1cm4gaDsKfQoKZm4gaGFuZGxlX2ZyYW1lKCkgLT4gaW50IHsKICAgIGxldCBuOiBpbnQgPSBpb19yZWFkX3N0ZGluKDAsIDUxMik7CiAgICBpZiBuIDwgOCB7CiAgICAgICAgcmV0dXJuIDM7CiAgICB9CiAgICBpZiByZWFkX3UzMl9sZSgwKSAhPSAweDMxNDY1MzQ3IHsKICAgICAgICByZXR1cm4gMzsKICAgIH0KICAgIGxldCBwbGVuOiBpbnQgPSByZWFkX3UzMl9sZSg0KTsKICAgIGlmIHBsZW4gPCAwIHx8IHBsZW4gPiA1MDQgfHwgbiA8IDggKyBwbGVuIHsKICAgICAgICByZXR1cm4gMzsKICAgIH0KICAgIGxldCBoOiBpbnQgPSBmbnYxYV9zbGljZSg4LCBwbGVuKTsKICAgIG1lbV93cml0ZV91OCgxMDI0LCA3MSk7CiAgICBtZW1fd3JpdGVfdTgoMTAyNSwgODMpOwogICAgbWVtX3dyaXRlX3U4KDEwMjYsIDgyKTsKICAgIG1lbV93cml0ZV91OCgxMDI3LCA0OSk7CiAgICBtZW1fd3JpdGVfdTgoMTAyOCwgcGxlbiAmIDB4ZmYpOwogICAgbWVtX3dyaXRlX3U4KDEwMjksIChwbGVuID4+IDgpICYgMHhmZik7CiAgICBtZW1fd3JpdGVfdTgoMTAzMCwgKHBsZW4gPj4gMTYpICYgMHhmZik7CiAgICBtZW1fd3JpdGVfdTgoMTAzMSwgKHBsZW4gPj4gMjQpICYgMHhmZik7CiAgICBtZW1fd3JpdGVfdTY0KDEwMzIsIGgpOwogICAgaWYgaW9fd3JpdGVfc3Rkb3V0KDEwMjQsIDE2KSAhPSAxNiB7CiAgICAgICAgcmV0dXJuIDQ7CiAgICB9CiAgICByZXR1cm4gMDsKfQoKZm4gb29iX3JlYWRfc3RkaW5fZWRnZSgpIC0+IGludCA9IGlvX3JlYWRfc3RkaW4oNjU1MzAsIDE2KTsKIiIiCgoKZGVmIHJ1bl9jbGkoKmFyZ3M6IHN0cikgLT4gc3VicHJvY2Vzcy5Db21wbGV0ZWRQcm9jZXNzW3N0cl06CiAgICByZXR1cm4gc3VicHJvY2Vzcy5ydW4oCiAgICAgICAgW3N5cy5leGVjdXRhYmxlLCBzdHIoSVJfQ0xJKSwgKmFyZ3NdLAogICAgICAgIGNhcHR1cmVfb3V0cHV0PVRydWUsCiAgICAgICAgdGV4dD1UcnVlLAogICAgICAgIHRpbWVvdXQ9MzAsCiAgICAgICAgY2hlY2s9RmFsc2UsCiAgICApCgoKZGVmIGNoZWNrX3plcm9fbGliYyhlbGY6IFBhdGgpIC0+IHR1cGxlW2ludCwgaW50LCBpbnRdOgogICAgbF9vdXQgPSBzdWJwcm9jZXNzLnJ1bihbInJlYWRlbGYiLCAiLWwiLCBzdHIoZWxmKV0sIGNhcHR1cmVfb3V0cHV0PVRydWUsIHRleHQ9VHJ1ZSwgdGltZW91dD0xNSkuc3Rkb3V0CiAgICBkX291dCA9IHN1YnByb2Nlc3MucnVuKFsicmVhZGVsZiIsICItZCIsIHN0cihlbGYpXSwgY2FwdHVyZV9vdXRwdXQ9VHJ1ZSwgdGV4dD1UcnVlLCB0aW1lb3V0PTE1KS5zdGRvdXQKICAgIHJldHVybiBsX291dC5jb3VudCgiSU5URVJQIiksIGxfb3V0LmNvdW50KCJEWU5BTUlDIiksIGRfb3V0LmNvdW50KCJORUVERUQiKQoKCmRlZiBtYWluKCkgLT4gaW50OgogICAgIyAxLiBWZXJpZnkgYWxpZ25tZW50IGFuY2hvciB3aXRoIHNyYy9zZWxmaG9zdC91bmlmaWVkLXR5cGUtZ3JhcGgtNnN0YWdlLmdzCiAgICB0ZzZfdGV4dCA9IFRHNl9HUy5yZWFkX3RleHQoZW5jb2Rpbmc9InV0Zi04IikKICAgIGFzc2VydCAidGdfdmFsaWRfcHJpbSh0OmludCkgLT4gYm9vbCA9IHQ+PTEgJiYgdDw9NDsiIGluIHRnNl90ZXh0CgogICAgY2FwcyA9IGpzb24ubG9hZHMoQ0FQU19KU09OLnJlYWRfdGV4dChlbmNvZGluZz0idXRmLTgiKSkKICAgIGNhcF9zdGF0dXNlcyA9IHt9CiAgICBmb3IgdG5hbWUgaW4gKCJ3YXNtMzItbXZwIiwgImFhcmNoNjQtbGludXgtZWxmNjQiKToKICAgICAgICBzdCA9IGNhcHNbInRhcmdldHMiXVt0bmFtZV1bImVtaXR0ZXJfc3RhdHVzIl0KICAgICAgICBhc3NlcnQgc3QgaW4gKCJlbWl0X29ubHkiLCAiZXhlY19zbGljZV9wdXJlX3NjYWxhciIsICJleGVjX3NsaWNlX2xpbmVhcl9tZW1faW8iKSwgZiJ1bmV4cGVjdGVkIHN0YXR1cyB7c3Qhcn0gZm9yIHt0bmFtZX0iCiAgICAgICAgZXYgPSBjYXBzWyJ0YXJnZXRzIl1bdG5hbWVdWyJleGVjX3ZlcmlmaWVkIl0KICAgICAgICBleHBfZXYgPSBzdCBpbiAoImV4ZWNfc2xpY2VfcHVyZV9zY2FsYXIiLCAiZXhlY19zbGljZV9saW5lYXJfbWVtX2lvIikKICAgICAgICBhc3NlcnQgZXYgaXMgZXhwX2V2LCBmImV4ZWNfdmVyaWZpZWQgbWlzbWF0Y2ggZm9yIHt0bmFtZX06IHN0YXR1cz17c3Qhcn0gZXhlY192ZXJpZmllZD17ZXYhcn0iCiAgICAgICAgY2FwX3N0YXR1c2VzW3RuYW1lXSA9IHN0CgogICAgbm9kZV9iaW4gPSBzaHV0aWwud2hpY2goIm5vZGUiKQogICAgcWVtdV9iaW4gPSBzaHV0aWwud2hpY2goInFlbXUtYWFyY2g2NCIpCiAgICBhc3NlcnQgbm9kZV9iaW4gYW5kIHFlbXVfYmluLCAibm9kZSBhbmQgcWVtdS1hYXJjaDY0IGFyZSByZXF1aXJlZCIKCiAgICBwYXlsb2FkID0gYiJ1bmlmaWVkLXR5cGVkLWlyLXNpbmdsZS1zb3VyY2UhIgogICAgcmVxX2ZyYW1lID0gYiJHU0YxIiArIHN0cnVjdC5wYWNrKCI8SSIsIGxlbihwYXlsb2FkKSkgKyBwYXlsb2FkCiAgICBoID0gMHhDQkYyOUNFNDg0MjIyMzI1CiAgICBmb3IgYmIgaW4gcGF5bG9hZDoKICAgICAgICBoID0gKChoIF4gYmIpICogMHgxMDAwMDAwMDFCMykgJiAoKDEgPDwgNjQpIC0gMSkKICAgIGV4cF9yZXNwID0gYiJHU1IxIiArIHN0cnVjdC5wYWNrKCI8SVEiLCBsZW4ocGF5bG9hZCksIGgpCiAgICBiYWRfbWFnaWMgPSBiIk5PUEUiICsgc3RydWN0LnBhY2soIjxJIiwgMikgKyBiInh4IgogICAgYmFkX3RydW5jID0gYiJHU0YxIiArIHN0cnVjdC5wYWNrKCI8SSIsIDEyKSArIGIidGlueSIKCiAgICB3aXRoIHRlbXBmaWxlLlRlbXBvcmFyeURpcmVjdG9yeShwcmVmaXg9ImdzLXRpci0xLSIsIGRpcj0iL3RtcCIpIGFzIGQxLCBcCiAgICAgICAgIHRlbXBmaWxlLlRlbXBvcmFyeURpcmVjdG9yeShwcmVmaXg9ImdzLXRpci0yLSIsIGRpcj0iL3RtcCIpIGFzIGQyOgogICAgICAgIHAxLCBwMiA9IFBhdGgoZDEpLCBQYXRoKGQyKQogICAgICAgIGdzX3BhdGggPSBwMSAvICJrZXJuZWwuZ3MiCiAgICAgICAgZ3NfcGF0aC53cml0ZV90ZXh0KEtFUk5FTF9HUywgZW5jb2Rpbmc9InV0Zi04IikKICAgICAgICBpcjFfcGF0aCwgaXIyX3BhdGggPSBwMSAvICJrZXJuZWwuaXIuanNvbiIsIHAyIC8gImtlcm5lbC5pci5qc29uIgoKICAgICAgICAjIDIuIEVtaXQgT05FIGNhbm9uaWNhbCBUeXBlZCBJUiB0d2ljZSAoZGV0PTIvMikKICAgICAgICByX2lyMSA9IHJ1bl9jbGkoIi0taW5wdXQiLCBzdHIoZ3NfcGF0aCksICItLWVtaXQtaXIiLCBzdHIoaXIxX3BhdGgpLCAiLS1qc29uIikKICAgICAgICByX2lyMiA9IHJ1bl9jbGkoIi0taW5wdXQiLCBzdHIoZ3NfcGF0aCksICItLWVtaXQtaXIiLCBzdHIoaXIyX3BhdGgpLCAiLS1qc29uIikKICAgICAgICBhc3NlcnQgcl9pcjEucmV0dXJuY29kZSA9PSAwIGFuZCByX2lyMi5yZXR1cm5jb2RlID09IDAsIGYie3JfaXIxLnN0ZGVycn1cbntyX2lyMi5zdGRlcnJ9IgogICAgICAgIGlyMV9pbmZvLCBpcjJfaW5mbyA9IGpzb24ubG9hZHMocl9pcjEuc3Rkb3V0KSwganNvbi5sb2FkcyhyX2lyMi5zdGRvdXQpCiAgICAgICAgYXNzZXJ0IGlyMV9pbmZvWyJpcl9zaGEyNTYiXSA9PSBpcjJfaW5mb1siaXJfc2hhMjU2Il0KICAgICAgICBhc3NlcnQgaXIxX3BhdGgucmVhZF9ieXRlcygpID09IGlyMl9wYXRoLnJlYWRfYnl0ZXMoKQogICAgICAgIGFzc2VydCBpcjFfaW5mb1sicmVxdWlyZWRfY2FwYWJpbGl0aWVzIl0gPT0gWyJjb21wdXRlIiwgImlvX3JlYWQiLCAiaW9fd3JpdGUiLCAibWVtX2xpbmVhciJdCgogICAgICAgICMgMy4gRmFpbC1jbG9zZWQgY2FwYWJpbGl0eSAmIHR5cGUgZ2F0ZXMgQkVGT1JFIGNvZGVnZW4gKDUvNSkKICAgICAgICBmYzEgPSBydW5fY2xpKCItLWlyIiwgc3RyKGlyMV9wYXRoKSwgIi0tdGFyZ2V0IiwgIndhc20zMi1tdnAiLCAiLS1hbGxvdy1jYXBzIiwgImNvbXB1dGUiLCAiLS1vdXQiLCBzdHIocDEgLyAiZmMxLndhc20iKSkKICAgICAgICBhc3NlcnQgZmMxLnJldHVybmNvZGUgPT0gMiBhbmQgIkNBUF9ERU5JRUQiIGluIGZjMS5zdGRlcnIgYW5kIG5vdCAocDEgLyAiZmMxLndhc20iKS5leGlzdHMoKQoKICAgICAgICBmYzIgPSBydW5fY2xpKCItLWlyIiwgc3RyKGlyMV9wYXRoKSwgIi0tdGFyZ2V0IiwgImFhcmNoNjQtbGludXgtZWxmNjQiLCAiLS1hbGxvdy1jYXBzIiwgImNvbXB1dGUsbWVtX2xpbmVhciIsICItLW91dCIsIHN0cihwMSAvICJmYzIuZWxmIikpCiAgICAgICAgYXNzZXJ0IGZjMi5yZXR1cm5jb2RlID09IDIgYW5kICJDQVBfREVOSUVEIiBpbiBmYzIuc3RkZXJyIGFuZCBub3QgKHAxIC8gImZjMi5lbGYiKS5leGlzdHMoKQoKICAgICAgICBmYzMgPSBydW5fY2xpKCItLWlyIiwgc3RyKGlyMV9wYXRoKSwgIi0tdGFyZ2V0IiwgIng4Nl82NC1saW51eC1lbGY2NCIsICItLW91dCIsIHN0cihwMSAvICJmYzMuZWxmIikpCiAgICAgICAgYXNzZXJ0IGZjMy5yZXR1cm5jb2RlID09IDIgYW5kICJDQVBfVU5TVVBQT1JURURfT05fVEFSR0VUIiBpbiBmYzMuc3RkZXJyCgogICAgICAgIGZjNCA9IHJ1bl9jbGkoIi0taXIiLCBzdHIoaXIxX3BhdGgpLCAiLS10YXJnZXQiLCAid2FzbTMyLW12cCIsICItLWFsbG93LWNhcHMiLCAiY29tcHV0ZSxncHVfcmF5dHJhY2UiLCAiLS1vdXQiLCBzdHIocDEgLyAiZmM0Lndhc20iKSkKICAgICAgICBhc3NlcnQgZmM0LnJldHVybmNvZGUgPT0gMiBhbmQgIkNBUF9VTktOT1dOIiBpbiBmYzQuc3RkZXJyCgogICAgICAgIGJhZF9pciA9IGpzb24ubG9hZHMoaXIxX3BhdGgucmVhZF90ZXh0KGVuY29kaW5nPSJ1dGYtOCIpKQogICAgICAgIGJhZF9pclsiZnVuY3Rpb25zIl1bMF1bInJldHVybl90eXBlX2lkIl0gPSA5OQogICAgICAgIGJhZF9pcl9wYXRoID0gcDEgLyAiYmFkX3R5cGUuaXIuanNvbiIKICAgICAgICBiYWRfaXJfcGF0aC53cml0ZV90ZXh0KGpzb24uZHVtcHMoYmFkX2lyKSwgZW5jb2Rpbmc9InV0Zi04IikKICAgICAgICBmYzUgPSBydW5fY2xpKCItLWlyIiwgc3RyKGJhZF9pcl9wYXRoKSwgIi0tdGFyZ2V0IiwgIndhc20zMi1tdnAiLCAiLS1vdXQiLCBzdHIocDEgLyAiZmM1Lndhc20iKSkKICAgICAgICBhc3NlcnQgZmM1LnJldHVybmNvZGUgPT0gMiBhbmQgInR5cGVfaWQiIGluIGZjNS5zdGRlcnIKCiAgICAgICAgIyA0LiBDb21waWxlIEVYQUNUIFNBTUUgSVIgdG8gd2FzbTMyLW12cCAoZGV0PTIvMiArIGxpdmUgbm9kZSkKICAgICAgICBjYXBzX2FsbCA9ICJjb21wdXRlLG1lbV9saW5lYXIsaW9fcmVhZCxpb193cml0ZSIKICAgICAgICB3MV9vdXQsIHcyX291dCA9IHAxIC8gImsud2FzbSIsIHAyIC8gImsud2FzbSIKICAgICAgICBydzEgPSBydW5fY2xpKCItLWlyIiwgc3RyKGlyMV9wYXRoKSwgIi0tdGFyZ2V0IiwgIndhc20zMi1tdnAiLCAiLS1hbGxvdy1jYXBzIiwgY2Fwc19hbGwsICItLW91dCIsIHN0cih3MV9vdXQpLCAiLS1qc29uIikKICAgICAgICBydzIgPSBydW5fY2xpKCItLWlyIiwgc3RyKGlyMV9wYXRoKSwgIi0tdGFyZ2V0IiwgIndhc20zMi1tdnAiLCAiLS1hbGxvdy1jYXBzIiwgY2Fwc19hbGwsICItLW91dCIsIHN0cih3Ml9vdXQpLCAiLS1qc29uIikKICAgICAgICBhc3NlcnQgcncxLnJldHVybmNvZGUgPT0gMCBhbmQgcncyLnJldHVybmNvZGUgPT0gMCwgZiJ7cncxLnN0ZGVycn1cbntydzIuc3RkZXJyfSIKICAgICAgICB3ajEsIHdqMiA9IGpzb24ubG9hZHMocncxLnN0ZG91dCksIGpzb24ubG9hZHMocncyLnN0ZG91dCkKICAgICAgICBhc3NlcnQgd2oxWyJzaGEyNTYiXSA9PSB3ajJbInNoYTI1NiJdCgogICAgICAgIGpzID0gKAogICAgICAgICAgICAiY29uc3QgZnM9cmVxdWlyZSgnZnMnKTsiCiAgICAgICAgICAgICJjb25zdCBidWY9ZnMucmVhZEZpbGVTeW5jKHByb2Nlc3MuYXJndlsxXSk7IgogICAgICAgICAgICAiY29uc3QgcmVxPWZzLnJlYWRGaWxlU3luYygwKTsiCiAgICAgICAgICAgICJsZXQgbWVtPW51bGwsIG91dD1CdWZmZXIuYWxsb2MoMCk7IgogICAgICAgICAgICAiY29uc3QgaW1wb3J0cz17ZW52OnsiCiAgICAgICAgICAgICJpb19yZWFkOihwLG0pPT57Y29uc3Qgbj1NYXRoLm1pbihyZXEubGVuZ3RoLG0pOyByZXEuY29weShCdWZmZXIuZnJvbShtZW0uYnVmZmVyLHAsbiksMCwwLG4pOyByZXR1cm4gbjt9LCIKICAgICAgICAgICAgImlvX3dyaXRlOihwLGwpPT57b3V0PUJ1ZmZlci5jb25jYXQoW291dCxCdWZmZXIuZnJvbShuZXcgVWludDhBcnJheShtZW0uYnVmZmVyLHAsbCkpXSk7IHJldHVybiBsO30iCiAgICAgICAgICAgICJ9fTsiCiAgICAgICAgICAgICJXZWJBc3NlbWJseS5pbnN0YW50aWF0ZShidWYsaW1wb3J0cykudGhlbigoe2luc3RhbmNlfSk9PnsiCiAgICAgICAgICAgICJjb25zdCBleD1pbnN0YW5jZS5leHBvcnRzOyBtZW09ZXgubWVtb3J5OyIKICAgICAgICAgICAgImlmKHByb2Nlc3MuYXJndlsyXT09PSd0cmFwJyl7bGV0IHQ9ZmFsc2U7IHRyeXtleC5vb2JfcmVhZF9zdGRpbl9lZGdlKCk7fWNhdGNoKGUpe3Q9dHJ1ZTt9IHByb2Nlc3MuZXhpdCh0PzEzOTo0KTt9IgogICAgICAgICAgICAiY29uc3QgcmM9TnVtYmVyKGV4LmhhbmRsZV9mcmFtZSgpKTsgaWYocmM9PT0wKSBwcm9jZXNzLnN0ZG91dC53cml0ZShvdXQpOyBwcm9jZXNzLmV4aXQocmMpOyIKICAgICAgICAgICAgIn0pLmNhdGNoKGU9Pntjb25zb2xlLmVycm9yKGUpO3Byb2Nlc3MuZXhpdCg1KTt9KTsiCiAgICAgICAgKQogICAgICAgIG53X29rID0gc3VicHJvY2Vzcy5ydW4oW25vZGVfYmluLCAiLWUiLCBqcywgc3RyKHcxX291dCldLCBpbnB1dD1yZXFfZnJhbWUsIGNhcHR1cmVfb3V0cHV0PVRydWUsIHRpbWVvdXQ9MTUpCiAgICAgICAgYXNzZXJ0IG53X29rLnJldHVybmNvZGUgPT0gMCBhbmQgbndfb2suc3Rkb3V0ID09IGV4cF9yZXNwCiAgICAgICAgYXNzZXJ0IHN1YnByb2Nlc3MucnVuKFtub2RlX2JpbiwgIi1lIiwganMsIHN0cih3MV9vdXQpXSwgaW5wdXQ9YmFkX21hZ2ljLCBjYXB0dXJlX291dHB1dD1UcnVlLCB0aW1lb3V0PTE1KS5yZXR1cm5jb2RlID09IDMKICAgICAgICBhc3NlcnQgc3VicHJvY2Vzcy5ydW4oW25vZGVfYmluLCAiLWUiLCBqcywgc3RyKHcxX291dCldLCBpbnB1dD1iYWRfdHJ1bmMsIGNhcHR1cmVfb3V0cHV0PVRydWUsIHRpbWVvdXQ9MTUpLnJldHVybmNvZGUgPT0gMwogICAgICAgIGFzc2VydCBzdWJwcm9jZXNzLnJ1bihbbm9kZV9iaW4sICItZSIsIGpzLCBzdHIodzFfb3V0KSwgInRyYXAiXSwgaW5wdXQ9YiIiLCBjYXB0dXJlX291dHB1dD1UcnVlLCB0aW1lb3V0PTE1KS5yZXR1cm5jb2RlID09IDEzOQoKICAgICAgICAjIDUuIENvbXBpbGUgRVhBQ1QgU0FNRSBJUiB0byBhYXJjaDY0LWxpbnV4LWVsZjY0IChkZXQ9Mi8yICsgemVyby1saWJjICsgbGl2ZSBxZW11LWFhcmNoNjQpCiAgICAgICAgYTFfb3V0LCBhMl9vdXQgPSBwMSAvICJrLmVsZiIsIHAyIC8gImsuZWxmIgogICAgICAgIHJhMSA9IHJ1bl9jbGkoIi0taXIiLCBzdHIoaXIxX3BhdGgpLCAiLS10YXJnZXQiLCAiYWFyY2g2NC1saW51eC1lbGY2NCIsICItLWVudHJ5IiwgImhhbmRsZV9mcmFtZSIsICItLWFsbG93LWNhcHMiLCBjYXBzX2FsbCwgIi0tb3V0Iiwgc3RyKGExX291dCksICItLWpzb24iKQogICAgICAgIHJhMiA9IHJ1bl9jbGkoIi0taXIiLCBzdHIoaXIxX3BhdGgpLCAiLS10YXJnZXQiLCAiYWFyY2g2NC1saW51eC1lbGY2NCIsICItLWVudHJ5IiwgImhhbmRsZV9mcmFtZSIsICItLWFsbG93LWNhcHMiLCBjYXBzX2FsbCwgIi0tb3V0Iiwgc3RyKGEyX291dCksICItLWpzb24iKQogICAgICAgIGFzc2VydCByYTEucmV0dXJuY29kZSA9PSAwIGFuZCByYTIucmV0dXJuY29kZSA9PSAwLCBmIntyYTEuc3RkZXJyfVxue3JhMi5zdGRlcnJ9IgogICAgICAgIGFqMSwgYWoyID0ganNvbi5sb2FkcyhyYTEuc3Rkb3V0KSwganNvbi5sb2FkcyhyYTIuc3Rkb3V0KQogICAgICAgIGFzc2VydCBhajFbInNoYTI1NiJdID09IGFqMlsic2hhMjU2Il0KICAgICAgICBhc3NlcnQgY2hlY2tfemVyb19saWJjKGExX291dCkgPT0gKDAsIDAsIDApCgogICAgICAgIHFhX29rID0gc3VicHJvY2Vzcy5ydW4oW3FlbXVfYmluLCBzdHIoYTFfb3V0KV0sIGlucHV0PXJlcV9mcmFtZSwgY2FwdHVyZV9vdXRwdXQ9VHJ1ZSwgdGltZW91dD0xMCkKICAgICAgICBhc3NlcnQgcWFfb2sucmV0dXJuY29kZSA9PSAwIGFuZCBxYV9vay5zdGRvdXQgPT0gZXhwX3Jlc3AKICAgICAgICBhc3NlcnQgc3VicHJvY2Vzcy5ydW4oW3FlbXVfYmluLCBzdHIoYTFfb3V0KV0sIGlucHV0PWJhZF9tYWdpYywgY2FwdHVyZV9vdXRwdXQ9VHJ1ZSwgdGltZW91dD0xMCkucmV0dXJuY29kZSA9PSAzCiAgICAgICAgYXNzZXJ0IHN1YnByb2Nlc3MucnVuKFtxZW11X2Jpbiwgc3RyKGExX291dCldLCBpbnB1dD1iYWRfdHJ1bmMsIGNhcHR1cmVfb3V0cHV0PVRydWUsIHRpbWVvdXQ9MTApLnJldHVybmNvZGUgPT0gMwoKICAgICAgICBhb19vdXQgPSBwMSAvICJrb29iLmVsZiIKICAgICAgICBybyA9IHJ1bl9jbGkoIi0taXIiLCBzdHIoaXIxX3BhdGgpLCAiLS10YXJnZXQiLCAiYWFyY2g2NC1saW51eC1lbGY2NCIsICItLWVudHJ5IiwgIm9vYl9yZWFkX3N0ZGluX2VkZ2UiLCAiLS1hbGxvdy1jYXBzIiwgY2Fwc19hbGwsICItLW91dCIsIHN0cihhb19vdXQpKQogICAgICAgIGFzc2VydCByby5yZXR1cm5jb2RlID09IDAKICAgICAgICBhc3NlcnQgc3VicHJvY2Vzcy5ydW4oW3FlbXVfYmluLCBzdHIoYW9fb3V0KV0sIGNhcHR1cmVfb3V0cHV0PVRydWUsIHRpbWVvdXQ9MTApLnJldHVybmNvZGUgPT0gMTM5CgogICAgcHJpbnQoCiAgICAgICAgZiJQQVNTOiBHUy1VTklGSUVELVRZUEVELUlSLVBMVUdHQUJMRS1CQUNLRU5EUy1CUklER0UgIgogICAgICAgIGYic2NoZW1hPWdzLXR5cGVkLWlyL3YxIGlyX3NoYT17aXIxX2luZm9bJ2lyX3NoYTI1Nl8xMiddfSBkZXQ9Mi8yICIKICAgICAgICBmImNhcF9nYXRlcz01LzUgemVyb19saWJjPTAvMC8wICIKICAgICAgICBmIndhc20zMj17d2oxWydieXRlcyddfUI6e3dqMVsnc2hhMjU2XzEyJ119ICIKICAgICAgICBmImFhcmNoNjQ9e2FqMVsnYnl0ZXMnXX1COnthajFbJ3NoYTI1Nl8xMiddfSAiCiAgICAgICAgZiJwYXJpdHk9MTZCKzJuZWcrb29iIGNhcHNfc3RhdHVzPXtjYXBfc3RhdHVzZXNbJ3dhc20zMi1tdnAnXX0iCiAgICApCiAgICByZXR1cm4gMAoKCmlmIF9fbmFtZV9fID09ICJfX21haW5fXyI6CiAgICByYWlzZSBTeXN0ZW1FeGl0KG1haW4oKSkK',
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
import argparse
import hashlib
import json
import os
import sys
import tempfile
from pathlib import Path
from typing import Any, Callable

SCRIPT_DIR = Path(__file__).resolve().parent
if str(SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPT_DIR))

from gs_mini_lower import (  # noqa: E402
    BUILTINS,
    FnDef,
    LowerError,
    _validate_module,
    compile_gs_to_aarch64_elf64,
    compile_gs_to_wasm32,
    parse_gs_module,
)

IR_SCHEMA = "gs-typed-ir/v1"

# Aligned with src/selfhost/unified-type-graph-6stage.gs Stage 1 primitive type IDs
TYPE_INT = 1
TYPE_BOOL = 2
TYPE_TEXT = 3
TYPE_INTS = 4
VALID_TYPES = {TYPE_INT, TYPE_BOOL, TYPE_TEXT, TYPE_INTS}

ALL_CAPS = frozenset({"compute", "mem_linear", "io_read", "io_write"})

BACKEND_CAPABILITIES: dict[str, frozenset[str]] = {
    "wasm32-mvp": frozenset({"compute", "mem_linear", "io_read", "io_write"}),
    "aarch64-linux-elf64": frozenset({"compute", "mem_linear", "io_read", "io_write"}),
    "x86_64-linux-elf64": frozenset({"compute"}),
}

BUILTIN_CAPS: dict[str, frozenset[str]] = {
    "mem_read_u8": frozenset({"mem_linear"}),
    "mem_write_u8": frozenset({"mem_linear"}),
    "mem_read_u64": frozenset({"mem_linear"}),
    "mem_write_u64": frozenset({"mem_linear"}),
    "io_write_stdout": frozenset({"mem_linear", "io_write"}),
    "io_read_stdin": frozenset({"mem_linear", "io_read"}),
}


class TypedIRError(ValueError):
    """Fail-closed Typed IR schema, type, or capability error."""


def canonical_ir_json(ir: dict[str, Any]) -> str:
    return json.dumps(ir, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def ir_sha256(ir: dict[str, Any]) -> str:
    return hashlib.sha256(canonical_ir_json(ir).encode("utf-8")).hexdigest()


def _expr_to_ir(e: Any) -> dict[str, Any]:
    k = e[0]
    if k == "int":
        return {"op": "const_i64", "type_id": TYPE_INT, "value": int(e[1])}
    if k == "var":
        return {"op": "var", "type_id": TYPE_INT, "name": e[1]}
    if k == "un":
        return {"op": "unary", "type_id": TYPE_INT, "unary_op": e[1], "arg": _expr_to_ir(e[2])}
    if k == "bin":
        op = e[1]
        tid = TYPE_BOOL if op in ("==", "!=", "<", "<=", ">", ">=", "&&", "||") else TYPE_INT
        return {"op": "binary", "type_id": tid, "bin_op": op, "lhs": _expr_to_ir(e[2]), "rhs": _expr_to_ir(e[3])}
    if k == "ifexpr":
        return {
            "op": "if_expr",
            "type_id": TYPE_INT,
            "cond": _expr_to_ir(e[1]),
            "then": _expr_to_ir(e[2]),
            "else": _expr_to_ir(e[3]),
        }
    if k == "call":
        callee, args = e[1], e[2]
        return {
            "op": "call",
            "type_id": TYPE_INT,
            "callee": callee,
            "is_builtin": callee in BUILTINS,
            "args": [_expr_to_ir(a) for a in args],
        }
    raise TypedIRError(f"unsupported expr node for Typed IR: {k!r}")


def _stmt_to_ir(st: tuple[str, ...]) -> dict[str, Any]:
    sk = st[0]
    if sk == "let":
        return {"stmt": "let", "name": st[1], "type_id": TYPE_INT, "value": _expr_to_ir(st[2])}
    if sk == "assign":
        return {"stmt": "assign", "name": st[1], "type_id": TYPE_INT, "value": _expr_to_ir(st[2])}
    if sk == "return":
        return {"stmt": "return", "value": _expr_to_ir(st[1])}
    if sk == "expr":
        return {"stmt": "expr", "value": _expr_to_ir(st[1])}
    if sk == "if":
        return {
            "stmt": "if",
            "cond": _expr_to_ir(st[1]),
            "then": [_stmt_to_ir(s) for s in st[2]],
            "else": [_stmt_to_ir(s) for s in st[3]],
        }
    if sk == "while":
        return {
            "stmt": "while",
            "cond": _expr_to_ir(st[1]),
            "body": [_stmt_to_ir(s) for s in st[2]],
        }
    if sk == "break":
        return {"stmt": "break"}
    if sk == "continue":
        return {"stmt": "continue"}
    raise TypedIRError(f"unsupported stmt node for Typed IR: {sk!r}")


def _ir_expr_to_gs(node: dict[str, Any]) -> str:
    op = node.get("op")
    tid = node.get("type_id")
    if tid not in VALID_TYPES:
        raise TypedIRError(f"invalid type_id {tid!r} in expr {op!r}")
    if op == "const_i64":
        return str(int(node["value"]))
    if op == "var":
        return str(node["name"])
    if op == "unary":
        return f"({node['unary_op']}{_ir_expr_to_gs(node['arg'])})"
    if op == "binary":
        return f"({_ir_expr_to_gs(node['lhs'])} {node['bin_op']} {_ir_expr_to_gs(node['rhs'])})"
    if op == "if_expr":
        return (
            f"(if {_ir_expr_to_gs(node['cond'])} {{ {_ir_expr_to_gs(node['then'])} }} "
            f"else {{ {_ir_expr_to_gs(node['else'])} }})"
        )
    if op == "call":
        args_s = ", ".join(_ir_expr_to_gs(a) for a in node["args"])
        return f"{node['callee']}({args_s})"
    raise TypedIRError(f"unknown IR expr op: {op!r}")


def _ir_stmt_to_gs(st: dict[str, Any]) -> str:
    sk = st.get("stmt")
    if sk == "let":
        if st.get("type_id") not in VALID_TYPES:
            raise TypedIRError(f"invalid type_id {st.get('type_id')!r} in let {st.get('name')!r}")
        return f"let mut {st['name']}: int = {_ir_expr_to_gs(st['value'])};"
    if sk == "assign":
        if st.get("type_id") not in VALID_TYPES:
            raise TypedIRError(f"invalid type_id {st.get('type_id')!r} in assign {st.get('name')!r}")
        return f"{st['name']} = {_ir_expr_to_gs(st['value'])};"
    if sk == "return":
        return f"return {_ir_expr_to_gs(st['value'])};"
    if sk == "expr":
        return f"{_ir_expr_to_gs(st['value'])};"
    if sk == "if":
        then_s = "\n".join(_ir_stmt_to_gs(s) for s in st["then"])
        else_s = "\n".join(_ir_stmt_to_gs(s) for s in st["else"])
        if st["else"]:
            return f"if {_ir_expr_to_gs(st['cond'])} {{\n{then_s}\n}} else {{\n{else_s}\n}}"
        return f"if {_ir_expr_to_gs(st['cond'])} {{\n{then_s}\n}}"
    if sk == "while":
        body_s = "\n".join(_ir_stmt_to_gs(s) for s in st["body"])
        return f"while {_ir_expr_to_gs(st['cond'])} {{\n{body_s}\n}}"
    if sk == "break":
        return "break;"
    if sk == "continue":
        return "continue;"
    raise TypedIRError(f"unknown IR stmt kind: {sk!r}")


def build_typed_ir(src: str, module_name: str = "module") -> dict[str, Any]:
    """Parse & validate `.gs` source into canonical platform-independent `gs-typed-ir/v1`."""
    try:
        fns: list[FnDef] = parse_gs_module(src)
        used_builtins = _validate_module(fns)
    except LowerError as exc:
        raise TypedIRError(f"frontend validation failed: {exc}") from exc

    caps: set[str] = {"compute"}
    for b in sorted(used_builtins):
        caps.update(BUILTIN_CAPS[b])

    ir_fns = [
        {
            "name": fn.name,
            "params": [{"name": p, "type_id": TYPE_INT} for p in fn.params],
            "return_type_id": TYPE_INT,
            "body": [_stmt_to_ir(s) for s in fn.body],
        }
        for fn in fns
    ]
    return {
        "schema_version": IR_SCHEMA,
        "type_graph_ref": "src/selfhost/unified-type-graph-6stage.gs",
        "module": module_name,
        "required_capabilities": sorted(caps),
        "used_builtins": sorted(used_builtins),
        "functions": ir_fns,
    }


def ir_to_gs_source(ir: dict[str, Any]) -> str:
    """Re-emit canonical `.gs` source from a validated Typed IR object."""
    parts: list[str] = []
    for fn in ir["functions"]:
        if fn.get("return_type_id") not in VALID_TYPES:
            raise TypedIRError(f"invalid return_type_id in fn {fn.get('name')!r}")
        params = []
        for p in fn["params"]:
            if p.get("type_id") not in VALID_TYPES:
                raise TypedIRError(f"invalid param type_id in fn {fn.get('name')!r}")
            params.append(f"{p['name']}: int")
        body = "\n".join(_ir_stmt_to_gs(s) for s in fn["body"])
        parts.append(f"fn {fn['name']}({', '.join(params)}) -> int {{\n{body}\n}}")
    return "\n\n".join(parts) + "\n"


def verify_typed_ir(
    ir: dict[str, Any],
    target: str,
    allowed_caps: set[str] | frozenset[str] | None = None,
) -> list[str]:
    """Fail-closed validation of schema, types, capabilities, and target compatibility."""
    if ir.get("schema_version") != IR_SCHEMA:
        raise TypedIRError(f"unsupported IR schema: {ir.get('schema_version')!r} (expected {IR_SCHEMA!r})")
    if target not in BACKEND_CAPABILITIES:
        raise TypedIRError(f"unknown backend target: {target!r}")
    req = ir.get("required_capabilities")
    if not isinstance(req, list) or not all(isinstance(c, str) for c in req):
        raise TypedIRError("required_capabilities must be a list of strings")
    unknown = set(req) - ALL_CAPS
    if unknown:
        raise TypedIRError(f"CAP_UNKNOWN: unknown capabilities {sorted(unknown)}")
    req_set = set(req)
    target_caps = BACKEND_CAPABILITIES[target]
    unsupported = req_set - target_caps
    if unsupported:
        raise TypedIRError(
            f"CAP_UNSUPPORTED_ON_TARGET: target {target!r} lacks capabilities {sorted(unsupported)}"
        )
    if allowed_caps is not None:
        unknown_allow = set(allowed_caps) - ALL_CAPS
        if unknown_allow:
            raise TypedIRError(f"CAP_UNKNOWN: unknown allowed capability {sorted(unknown_allow)}")
        denied = req_set - set(allowed_caps)
        if denied:
            raise TypedIRError(f"CAP_DENIED: required capabilities {sorted(denied)} not in allowed_caps")
    # Re-validate all type IDs & reconstructed AST structure before codegen
    _ = ir_to_gs_source(ir)
    return sorted(req_set)


def _backend_wasm32(
    ir: dict[str, Any], entry: str | None = None, entry_args: list[int] | None = None
) -> tuple[bytes, dict[str, Any]]:
    _ = entry, entry_args
    return compile_gs_to_wasm32(ir_to_gs_source(ir))


def _backend_aarch64(
    ir: dict[str, Any], entry: str | None = None, entry_args: list[int] | None = None
) -> tuple[bytes, dict[str, Any]]:
    return compile_gs_to_aarch64_elf64(ir_to_gs_source(ir), entry=entry, entry_args=entry_args)


BACKEND_REGISTRY: dict[str, Callable[[dict[str, Any], str | None, list[int] | None], tuple[bytes, dict[str, Any]]]] = {
    "wasm32-mvp": _backend_wasm32,
    "aarch64-linux-elf64": _backend_aarch64,
}


def compile_typed_ir(
    ir: dict[str, Any],
    target: str,
    allowed_caps: set[str] | frozenset[str] | None = None,
    entry: str | None = None,
    entry_args: list[int] | None = None,
) -> tuple[bytes, dict[str, Any]]:
    """Verify Typed IR fail-closed, then dispatch to pluggable target backend."""
    checked_caps = verify_typed_ir(ir, target, allowed_caps=allowed_caps)
    if target not in BACKEND_REGISTRY:
        raise TypedIRError(
            f"BACKEND_NOT_WIRED: target {target!r} has no direct Typed IR emitter in gs_typed_ir.py"
        )
    blob, meta = BACKEND_REGISTRY[target](ir, entry, entry_args)
    meta = dict(meta)
    meta["ir_schema"] = IR_SCHEMA
    meta["ir_sha256_12"] = ir_sha256(ir)[:12]
    meta["checked_capabilities"] = checked_caps
    return blob, meta


def _ensure_under_tmp(path: Path) -> Path:
    resolved = path.resolve()
    tmp_root = Path("/tmp").resolve()
    if resolved != tmp_root and tmp_root not in resolved.parents:
        raise TypedIRError(f"FAIL-CLOSED: output path must reside under /tmp/: {resolved}")
    return resolved


def main() -> int:
    p = argparse.ArgumentParser(description="GS Unified Typed IR (gs-typed-ir/v1) & pluggable backend CLI")
    p.add_argument("--input", default=None, help="Input .gs source file")
    p.add_argument("--ir", default=None, help="Input gs-typed-ir/v1 JSON file")
    p.add_argument("--emit-ir", default=None, help="Output path under /tmp/ for canonical IR JSON")
    p.add_argument("--target", default=None, help="Target backend: wasm32-mvp, aarch64-linux-elf64")
    p.add_argument("--out", default=None, help="Output binary path under /tmp/")
    p.add_argument("--entry", default=None, help="Entry function name (aarch64-linux-elf64)")
    p.add_argument("--args", default=None, help="Comma-separated integer args (aarch64-linux-elf64)")
    p.add_argument("--allow-caps", default=None, help="Comma-separated allowed capability tokens")
    p.add_argument("--json", action="store_true", help="Print JSON summary")
    args = p.parse_args()

    try:
        if bool(args.input) == bool(args.ir):
            raise TypedIRError("specify exactly one of --input or --ir")
        if args.input:
            in_path = Path(args.input)
            if not in_path.is_file():
                raise TypedIRError(f"input file not found: {in_path}")
            ir = build_typed_ir(in_path.read_text(encoding="utf-8"), module_name=in_path.stem)
        else:
            ir = json.loads(Path(args.ir).read_text(encoding="utf-8"))

        if args.emit_ir:
            out_ir = _ensure_under_tmp(Path(args.emit_ir))
            out_ir.parent.mkdir(parents=True, exist_ok=True)
            out_ir.write_text(canonical_ir_json(ir) + "\n", encoding="utf-8")

        if args.target is None:
            info = {
                "schema_version": ir.get("schema_version"),
                "ir_sha256_12": ir_sha256(ir)[:12],
                "ir_sha256": ir_sha256(ir),
                "required_capabilities": ir.get("required_capabilities"),
                "functions": [f["name"] for f in ir.get("functions", [])],
            }
            print(json.dumps(info, indent=2) if args.json else f"OK ir sha256_12={info['ir_sha256_12']} caps={','.join(info['required_capabilities'])}")
            return 0

        allowed = None
        if args.allow_caps is not None:
            allowed = {x.strip() for x in args.allow_caps.split(",") if x.strip()}
        entry_args: list[int] = []
        if args.args is not None and args.args.strip() != "":
            entry_args = [int(x.strip(), 0) for x in args.args.split(",")]

        blob, meta = compile_typed_ir(ir, args.target, allowed_caps=allowed, entry=args.entry, entry_args=entry_args)
        if args.out:
            out_bin = _ensure_under_tmp(Path(args.out))
            out_bin.parent.mkdir(parents=True, exist_ok=True)
        else:
            td = _ensure_under_tmp(Path(tempfile.mkdtemp(prefix="gs-ir-out-", dir="/tmp")))
            ext = ".wasm" if args.target == "wasm32-mvp" else ".elf"
            out_bin = td / f"{ir.get('module', 'out')}{ext}"
        out_bin.write_bytes(blob)
        if args.target != "wasm32-mvp":
            os.chmod(out_bin, 0o755)
        h = hashlib.sha256(blob).hexdigest()
        res = {
            "target": args.target,
            "bytes": len(blob),
            "sha256_12": h[:12],
            "sha256": h,
            "output_path": str(out_bin),
            "meta": meta,
        }
        print(json.dumps(res, indent=2) if args.json else f"OK backend={args.target} bytes={len(blob)} sha256_12={h[:12]} path={out_bin}")
        return 0
    except (TypedIRError, LowerError, ValueError) as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
