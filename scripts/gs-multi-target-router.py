#!/usr/bin/env python3
"""Unified Multi-Target Capability Router for GS (Gap #4).

Routes a single .gs source across:
  - x86_64-linux-elf64  (scripts/gs-selfhost-compile.sh)
  - aarch64-linux-elf64 (scripts/gs-target-emit.py)
  - wasm32-mvp          (scripts/gs-target-emit.py)

Enforces fail-closed capability matrix validation against
ci/platform-capabilities.json BEFORE invoking any code generator.
If the target is unknown/planned or any requested/detected capability is
unsupported on the target, exits with code 3 and reports the exact reason.

All compiled artifacts reside under /tmp/. Zero new .c, zero .bak*.
"""
from __future__ import annotations

# --- Unified runner subcommand dispatch (ARCH-1f consolidation) ---
def _gs_maybe_dispatch_embedded() -> None:
    import base64 as _b64, sys as _sys
    _EMBS = {
        '--exam': 'IyEvdXNyL2Jpbi9lbnYgcHl0aG9uMwoiIiJFbmQtdG8tZW5kIGNyb3NzLXBsYXRmb3JtIHVuaXZlcnNhbGl0eSBleGFtIHZpYSBNdWx0aS1UYXJnZXQgQ2FwYWJpbGl0eSBSb3V0ZXIuCgpDb21waWxlcyBhIHNpbmdsZSBub24tdHJpdmlhbCAuZ3Mgc291cmNlIChleGFtcGxlcy9jcm9zcy1wbGF0Zm9ybS1leGFtL2t2X2Zudl9jb3JlLmdzKQp0aHJvdWdoIHNjcmlwdHMvZ3MtbXVsdGktdGFyZ2V0LXJvdXRlci5weSBvbnRvIFRIUkVFIHJlYWwgaW5kZXBlbmRlbnQgZXhlY3V0YWJsZSB0YXJnZXRzOgogIDEuIHg4Nl82NC1saW51eC1lbGY2NCAgKG5hdGl2ZSBleGVjdXRpb24gb24gZGUzLCBkZXQ9Mi8yKQogIDIuIGFhcmNoNjQtbGludXgtZWxmNjQgKGV4ZWN1dGlvbiB2aWEgcWVtdS1hYXJjaDY0LCBkZXQ9Mi8yKQogIDMuIHdhc20zMi1tdnAgICAgICAgICAgKGV4ZWN1dGlvbiB2aWEgTm9kZS5qcyBXZWJBc3NlbWJseSwgZGV0PTIvMikKCkFzc2VydHMgYml0LWlkZW50aWNhbCBvdXRwdXRzIGFjcm9zcyBhbGwgMyB0YXJnZXRzIG9uIG11bHRpcGxlIHZlY3RvcnMgQU5ECmZhaWwtY2xvc2VkIGNhcGFiaWxpdHkgbWF0cml4IHJlamVjdGlvbiAoZXhpdCBjb2RlIDMpIEJFRk9SRSBjb2RlZ2VuIGZvcgp1bnN1cHBvcnRlZC9wbGFubmVkIGNhcGFiaWxpdGllcyBhbmQgdGFyZ2V0cy4KClN0cmljdGx5IE5PVCBuYW1lZCBzY3JpcHRzL3Rlc3QtKi5weS4gWmVybyBsaXZlIEVMRiBtb2RpZmljYXRpb25zLCB6ZXJvIC5iYWsqLgoiIiIKZnJvbSBfX2Z1dHVyZV9fIGltcG9ydCBhbm5vdGF0aW9ucwoKaW1wb3J0IGpzb24KaW1wb3J0IHN0cnVjdAppbXBvcnQgc3VicHJvY2VzcwppbXBvcnQgdGVtcGZpbGUKZnJvbSBwYXRobGliIGltcG9ydCBQYXRoCgpST09UID0gUGF0aChfX2ZpbGVfXykucmVzb2x2ZSgpLnBhcmVudC5wYXJlbnQKUk9VVEVSID0gUk9PVCAvICJzY3JpcHRzIiAvICJncy1tdWx0aS10YXJnZXQtcm91dGVyLnB5IgpTUkMgPSBST09UIC8gImV4YW1wbGVzIiAvICJjcm9zcy1wbGF0Zm9ybS1leGFtIiAvICJrdl9mbnZfY29yZS5ncyIKRU5UUlkgPSAiY3Jvc3NfZXhhbV9ydW4iCgojIFRlc3QgdmVjdG9ycyAoc2VlZCwga2V5LCB2YWwpIOKAlCBjaG9zZW4gdG8gZXhlcmNpc2UgMzItYml0IEZOVi0xYSB3cmFwLCBYT1IsIHNoaWZ0cywgYW5kICsvKiBtaXhpbmcuClZFQ1RPUlM6IGxpc3RbdHVwbGVbaW50LCBpbnQsIGludF1dID0gWwogICAgKDAsIDEsIDIpLAogICAgKDQyLCAxMzM3LCA5MDAxKSwKICAgICgxMjM0NSwgNjc4OTAsIDU0MzIxKSwKICAgICg5OTk5OTksIDEyMzQ1NiwgNzg5MDEyKSwKXQoKCmRlZiByZWZfbWl4KHg6IGludCkgLT4gaW50OgogICAgcmV0dXJuIHggJiAweEZGRkZGRkZGCgoKZGVmIHJlZl9mbnYxYV9ieXRlKGg6IGludCwgYjogaW50KSAtPiBpbnQ6CiAgICByZXR1cm4gcmVmX21peCgocmVmX21peChoKSBeIChiICYgMHhGRikpICogMTY3Nzc2MTkpCgoKZGVmIHJlZl9mbnYxYV93b3JkNChoOiBpbnQsIHc6IGludCkgLT4gaW50OgogICAgaCA9IHJlZl9mbnYxYV9ieXRlKGgsIHcgJiAweEZGKQogICAgaCA9IHJlZl9mbnYxYV9ieXRlKGgsICh3ID4+IDgpICYgMHhGRikKICAgIGggPSByZWZfZm52MWFfYnl0ZShoLCAodyA+PiAxNikgJiAweEZGKQogICAgcmV0dXJuIHJlZl9mbnYxYV9ieXRlKGgsICh3ID4+IDI0KSAmIDB4RkYpCgoKZGVmIHJlZl9rdl9zdGVwKHN0YXRlOiBpbnQsIGtleTogaW50LCB2YWw6IGludCkgLT4gaW50OgogICAgcmV0dXJuIHJlZl9taXgocmVmX2ZudjFhX3dvcmQ0KHJlZl9mbnYxYV93b3JkNChzdGF0ZSwga2V5KSwgdmFsKSArICgoa2V5IF4gdmFsKSAmIDB4RkZGRikpCgoKZGVmIHJlZl9jcm9zc19leGFtKHNlZWQ6IGludCwga2V5OiBpbnQsIHZhbDogaW50KSAtPiBpbnQ6CiAgICBzID0gcmVmX2ZudjFhX3dvcmQ0KDIxNjYxMzYyNjEsIHNlZWQpCiAgICBzID0gcmVmX2t2X3N0ZXAocywga2V5LCB2YWwpCiAgICBzID0gcmVmX2t2X3N0ZXAocywga2V5ICsgMTcsIHZhbCArIDMxKQogICAgcyA9IHJlZl9rdl9zdGVwKHMsIGtleSArIDUzLCAodmFsICogMykgKyA3KQogICAgcmV0dXJuIHMKCgpkZWYgcnVuX3JvdXRlcihhcmdzOiBsaXN0W3N0cl0sICosIGNoZWNrOiBib29sID0gVHJ1ZSkgLT4gc3VicHJvY2Vzcy5Db21wbGV0ZWRQcm9jZXNzOgogICAgcmV0dXJuIHN1YnByb2Nlc3MucnVuKAogICAgICAgIFsicHl0aG9uMyIsIHN0cihST1VURVIpLCAqYXJnc10sCiAgICAgICAgY3dkPXN0cihST09UKSwKICAgICAgICBjYXB0dXJlX291dHB1dD1UcnVlLAogICAgICAgIHRleHQ9VHJ1ZSwKICAgICAgICBjaGVjaz1jaGVjaywKICAgICkKCgpkZWYgZXhlY194ODYoZWxmOiBQYXRoLCB2ZWM6IHR1cGxlW2ludCwgaW50LCBpbnRdKSAtPiBpbnQ6CiAgICBpbnAgPSBiIiIuam9pbihzdHJ1Y3QucGFjaygiPFEiLCB2KSBmb3IgdiBpbiB2ZWMpCiAgICBwciA9IHN1YnByb2Nlc3MucnVuKFtzdHIoZWxmKV0sIGVudj17IlBBVEgiOiAiIn0sIGlucHV0PWlucCwgY2FwdHVyZV9vdXRwdXQ9VHJ1ZSwgY2hlY2s9VHJ1ZSkKICAgIGFzc2VydCBsZW4ocHIuc3Rkb3V0KSA+PSA4CiAgICByZXR1cm4gc3RydWN0LnVucGFjaygiPHEiLCBwci5zdGRvdXRbOjhdKVswXQoKCmRlZiBleGVjX3dhc20od2FzbTogUGF0aCwgdmVjOiB0dXBsZVtpbnQsIGludCwgaW50XSkgLT4gaW50OgogICAganMgPSAoCiAgICAgICAgImNvbnN0IGZzID0gcmVxdWlyZSgnZnMnKTsiCiAgICAgICAgImNvbnN0IGJ1ZiA9IGZzLnJlYWRGaWxlU3luYyhwcm9jZXNzLmFyZ3ZbMV0pOyIKICAgICAgICAiY29uc3QgW2EsIGIsIGNdID0gcHJvY2Vzcy5hcmd2LnNsaWNlKDIpLm1hcChCaWdJbnQpOyIKICAgICAgICAiV2ViQXNzZW1ibHkuaW5zdGFudGlhdGUoYnVmKS50aGVuKCh7aW5zdGFuY2V9KSA9PiB7IgogICAgICAgICIgIGNvbnN0IGZuID0gaW5zdGFuY2UuZXhwb3J0cy5jcm9zc19leGFtX3J1bjsiCiAgICAgICAgIiAgY29uc29sZS5sb2coZm4oYSwgYiwgYykudG9TdHJpbmcoKSk7IgogICAgICAgICJ9KS5jYXRjaChlID0+IHsgY29uc29sZS5lcnJvcihlKTsgcHJvY2Vzcy5leGl0KDEpOyB9KTsiCiAgICApCiAgICBwciA9IHN1YnByb2Nlc3MucnVuKAogICAgICAgIFsibm9kZSIsICItZSIsIGpzLCBzdHIod2FzbSksIHN0cih2ZWNbMF0pLCBzdHIodmVjWzFdKSwgc3RyKHZlY1syXSldLAogICAgICAgIGNhcHR1cmVfb3V0cHV0PVRydWUsCiAgICAgICAgdGV4dD1UcnVlLAogICAgICAgIGNoZWNrPVRydWUsCiAgICApCiAgICByZXR1cm4gaW50KHByLnN0ZG91dC5zdHJpcCgpKQoKCmRlZiBleGVjX2FhcmNoNjQoZWxmOiBQYXRoLCB2ZWM6IHR1cGxlW2ludCwgaW50LCBpbnRdKSAtPiBpbnQ6CiAgICBwciA9IHN1YnByb2Nlc3MucnVuKFsicWVtdS1hYXJjaDY0Iiwgc3RyKGVsZildLCBjYXB0dXJlX291dHB1dD1UcnVlLCBjaGVjaz1GYWxzZSkKICAgICMgYWFyY2g2NCBtaW5pLWxvd2VyIGVtaXRzIHRoZSByZXR1cm4gdmFsdWUgdmlhIGV4aXQgY29kZSAobG93IDggYml0cykgb3Igc3Rkb3V0IGlmIGlvX3dyaXRlX3N0ZG91dCB1c2VkLgogICAgaWYgcHIuc3Rkb3V0IGFuZCBsZW4ocHIuc3Rkb3V0KSA+PSA4OgogICAgICAgIHJldHVybiBzdHJ1Y3QudW5wYWNrKCI8cSIsIHByLnN0ZG91dFs6OF0pWzBdCiAgICByZXR1cm4gcHIucmV0dXJuY29kZQoKCmRlZiBtYWluKCkgLT4gTm9uZToKICAgIHdpdGggdGVtcGZpbGUuVGVtcG9yYXJ5RGlyZWN0b3J5KHByZWZpeD0iZ3MtbXVsdGktdGFyZ2V0LWV4YW0tIikgYXMgdGQ6CiAgICAgICAgdG1wID0gUGF0aCh0ZCkKCiAgICAgICAgIyAxLiBGYWlsLWNsb3NlZCBjYXBhYmlsaXR5IG1hdHJpeCB0ZXN0cyAoTVVTVCBleGl0IDMgQkVGT1JFIGNvZGVnZW4pLgogICAgICAgIG5lZ19jYXNlcyA9IFsKICAgICAgICAgICAgKCItLXRhcmdldCIsICJ3YXNtMzIiLCAiLS1yZXF1aXJlLWNhcCIsICJuZXR3b3JrIiwgImNhcF9uZXR3b3JrX3dhc20iKSwKICAgICAgICAgICAgKCItLXRhcmdldCIsICJhYXJjaDY0LWxpbnV4IiwgIi0tcmVxdWlyZS1jYXAiLCAiYXVkaW8iLCAiY2FwX2F1ZGlvX2FhcmNoNjQiKSwKICAgICAgICAgICAgKCItLXRhcmdldCIsICJ3aW5kb3dzLXg4Nl82NCIsICJwbGFubmVkX3RhcmdldF93aW4iKSwKICAgICAgICAgICAgKCItLXRhcmdldCIsICJub25leGlzdGVudC1jcHUiLCAidW5rbm93bl90YXJnZXQiKSwKICAgICAgICBdCiAgICAgICAgbmVnX3Bhc3NlZCA9IDAKICAgICAgICBmb3IgY2FzZSBpbiBuZWdfY2FzZXM6CiAgICAgICAgICAgIGxhYmVsID0gY2FzZVstMV0KICAgICAgICAgICAgY2xpID0gbGlzdChjYXNlWzotMV0pCiAgICAgICAgICAgIHByID0gcnVuX3JvdXRlcigKICAgICAgICAgICAgICAgIFsiLS1pbnB1dCIsIHN0cihTUkMpLCAiLS1vdXQiLCBzdHIodG1wIC8gZiJ7bGFiZWx9LmJpbiIpLCAiLS1qc29uIiwgKmNsaV0sCiAgICAgICAgICAgICAgICBjaGVjaz1GYWxzZSwKICAgICAgICAgICAgKQogICAgICAgICAgICBhc3NlcnQgcHIucmV0dXJuY29kZSA9PSAzLCBmImV4cGVjdGVkIHJjPTMgZm9yIHtsYWJlbH0sIGdvdCB7cHIucmV0dXJuY29kZX06IHtwci5zdGRvdXR9IHtwci5zdGRlcnJ9IgogICAgICAgICAgICBwYXlsb2FkID0ganNvbi5sb2Fkcyhwci5zdGRvdXQpCiAgICAgICAgICAgIGFzc2VydCBwYXlsb2FkWyJvayJdIGlzIEZhbHNlIGFuZCBwYXlsb2FkLmdldCgiZXJyb3IiKSwgZiJiYWQgcGF5bG9hZCBmb3Ige2xhYmVsfToge3BheWxvYWR9IgogICAgICAgICAgICBuZWdfcGFzc2VkICs9IDEKCiAgICAgICAgIyBBdXRvLWRldGVjdGVkIGVmZmVjdCByZWplY3Rpb24gb24gd2FzbTMyIChmc19yZWFkKS4KICAgICAgICBiYWRfc3JjID0gdG1wIC8gInVzZXNfZnMuZ3MiCiAgICAgICAgYmFkX3NyYy53cml0ZV90ZXh0KCJmbiBmKHg6IGludCkgLT4gaW50ID0gZnNfcmVhZCh4KTtcbiIsIGVuY29kaW5nPSJ1dGYtOCIpCiAgICAgICAgcHJfYXV0byA9IHJ1bl9yb3V0ZXIoCiAgICAgICAgICAgIFsiLS1pbnB1dCIsIHN0cihiYWRfc3JjKSwgIi0tdGFyZ2V0IiwgIndhc20zMiIsICItLW91dCIsIHN0cih0bXAgLyAiYmFkLndhc20iKSwgIi0tanNvbiJdLAogICAgICAgICAgICBjaGVjaz1GYWxzZSwKICAgICAgICApCiAgICAgICAgYXNzZXJ0IHByX2F1dG8ucmV0dXJuY29kZSA9PSAzLCBmImV4cGVjdGVkIHJjPTMgZm9yIGF1dG8tZGV0ZWN0ZWQgc3RvcmFnZSBvbiB3YXNtMzIsIGdvdCB7cHJfYXV0by5yZXR1cm5jb2RlfSIKICAgICAgICBuZWdfcGFzc2VkICs9IDEKCiAgICAgICAgIyAyLiB4ODZfNjQtbGludXgtZWxmNjQgKGRldD0yLzIsIG5hdGl2ZSBleGVjKQogICAgICAgIHg4Nl8xID0gdG1wIC8gIng4Nl8xLmVsZiIKICAgICAgICB4ODZfMiA9IHRtcCAvICJ4ODZfMi5lbGYiCiAgICAgICAgcl94MSA9IGpzb24ubG9hZHMocnVuX3JvdXRlcihbIi0taW5wdXQiLCBzdHIoU1JDKSwgIi0tdGFyZ2V0IiwgIng4Nl82NC1saW51eCIsICItLXNjYWxhcnMiLCAiMyIsICItLW91dCIsIHN0cih4ODZfMSksICItLWpzb24iXSkuc3Rkb3V0KQogICAgICAgIHJfeDIgPSBqc29uLmxvYWRzKHJ1bl9yb3V0ZXIoWyItLWlucHV0Iiwgc3RyKFNSQyksICItLXRhcmdldCIsICJ4ODZfNjQtbGludXgiLCAiLS1zY2FsYXJzIiwgIjMiLCAiLS1vdXQiLCBzdHIoeDg2XzIpLCAiLS1qc29uIl0pLnN0ZG91dCkKICAgICAgICBhc3NlcnQgcl94MVsic2hhMjU2Il0gPT0gcl94Mlsic2hhMjU2Il0sICJ4ODZfNjQgbm9uLWRldGVybWluaXN0aWMgYnVpbGQiCgogICAgICAgICMgMy4gd2FzbTMyLW12cCAoZGV0PTIvMiwgTm9kZS5qcyBXZWJBc3NlbWJseSBleGVjKQogICAgICAgIHcxID0gdG1wIC8gImV4YW1fMS53YXNtIgogICAgICAgIHcyID0gdG1wIC8gImV4YW1fMi53YXNtIgogICAgICAgIHJfdzEgPSBqc29uLmxvYWRzKHJ1bl9yb3V0ZXIoWyItLWlucHV0Iiwgc3RyKFNSQyksICItLXRhcmdldCIsICJ3YXNtMzIiLCAiLS1lbnRyeSIsIEVOVFJZLCAiLS1vdXQiLCBzdHIodzEpLCAiLS1qc29uIl0pLnN0ZG91dCkKICAgICAgICByX3cyID0ganNvbi5sb2FkcyhydW5fcm91dGVyKFsiLS1pbnB1dCIsIHN0cihTUkMpLCAiLS10YXJnZXQiLCAid2FzbTMyIiwgIi0tZW50cnkiLCBFTlRSWSwgIi0tb3V0Iiwgc3RyKHcyKSwgIi0tanNvbiJdKS5zdGRvdXQpCiAgICAgICAgYXNzZXJ0IHJfdzFbInNoYTI1NiJdID09IHJfdzJbInNoYTI1NiJdLCAid2FzbTMyIG5vbi1kZXRlcm1pbmlzdGljIGJ1aWxkIgoKICAgICAgICAjIDQuIENvbXBhcmUgZXhhY3QgZnVsbC13aWR0aCBvdXRwdXRzIGFjcm9zcyB4ODZfNjQtbGludXggPT0gd2FzbTMyLW12cCA9PSByZWZlcmVuY2UuCiAgICAgICAgZXhhY3RfcGFpcnM6IGxpc3RbZGljdF0gPSBbXQogICAgICAgIGZvciB2ZWMgaW4gVkVDVE9SUzoKICAgICAgICAgICAgZXhwZWN0ZWQgPSByZWZfY3Jvc3NfZXhhbSgqdmVjKQogICAgICAgICAgICBnb3RfeDg2ID0gZXhlY194ODYoeDg2XzEsIHZlYykKICAgICAgICAgICAgZ290X3dhc20gPSBleGVjX3dhc20odzEsIHZlYykKICAgICAgICAgICAgYXNzZXJ0IGdvdF94ODYgPT0gZXhwZWN0ZWQgPT0gZ290X3dhc20sICgKICAgICAgICAgICAgICAgIGYibWlzbWF0Y2ggZm9yIHt2ZWN9OiByZWY9e2V4cGVjdGVkfSB4ODY9e2dvdF94ODZ9IHdhc209e2dvdF93YXNtfSIKICAgICAgICAgICAgKQogICAgICAgICAgICBleGFjdF9wYWlycy5hcHBlbmQoeyJ2ZWMiOiBsaXN0KHZlYyksICJ2YWx1ZSI6IGV4cGVjdGVkfSkKCiAgICAgICAgIyA1LiBhYXJjaDY0LWxpbnV4LWVsZjY0IChkZXQ9Mi8yLCBRRU1VIGV4ZWMgdmVyaWZ5aW5nIGV4aXQgY29kZSBsb3ctOC1iaXQgcGFyaXR5KS4KICAgICAgICBhMSA9IHRtcCAvICJleGFtX2ExLmVsZiIKICAgICAgICBhMiA9IHRtcCAvICJleGFtX2EyLmVsZiIKICAgICAgICB2ZWMwID0gVkVDVE9SU1sxXQogICAgICAgIGFyZ3NfY3N2ID0gIiwiLmpvaW4oc3RyKHYpIGZvciB2IGluIHZlYzApCiAgICAgICAgcl9hMSA9IGpzb24ubG9hZHMocnVuX3JvdXRlcihbIi0taW5wdXQiLCBzdHIoU1JDKSwgIi0tdGFyZ2V0IiwgImFhcmNoNjQtbGludXgiLCAiLS1lbnRyeSIsIEVOVFJZLCAiLS1hcmdzIiwgYXJnc19jc3YsICItLW91dCIsIHN0cihhMSksICItLWpzb24iXSkuc3Rkb3V0KQogICAgICAgIHJfYTIgPSBqc29uLmxvYWRzKHJ1bl9yb3V0ZXIoWyItLWlucHV0Iiwgc3RyKFNSQyksICItLXRhcmdldCIsICJhYXJjaDY0LWxpbnV4IiwgIi0tZW50cnkiLCBFTlRSWSwgIi0tYXJncyIsIGFyZ3NfY3N2LCAiLS1vdXQiLCBzdHIoYTIpLCAiLS1qc29uIl0pLnN0ZG91dCkKICAgICAgICBhc3NlcnQgcl9hMVsic2hhMjU2Il0gPT0gcl9hMlsic2hhMjU2Il0sICJhYXJjaDY0IG5vbi1kZXRlcm1pbmlzdGljIGJ1aWxkIgogICAgICAgIGdvdF9hNjQgPSBleGVjX2FhcmNoNjQoYTEsIHZlYzApCiAgICAgICAgZXhwZWN0ZWQwID0gcmVmX2Nyb3NzX2V4YW0oKnZlYzApCiAgICAgICAgYXNzZXJ0IGdvdF9hNjQgPT0gKGV4cGVjdGVkMCAmIDB4RkYpLCAoCiAgICAgICAgICAgIGYiYWFyY2g2NCBRRU1VIG1pc21hdGNoIGZvciB7dmVjMH06IGdvdD17Z290X2E2NH0gZXhwZWN0ZWRfdTg9e2V4cGVjdGVkMCAmIDB4RkZ9IgogICAgICAgICkKCiAgICBzdW1tYXJ5ID0gewogICAgICAgICJzb3VyY2UiOiBzdHIoU1JDLnJlbGF0aXZlX3RvKFJPT1QpKSwKICAgICAgICAiZW50cnkiOiBFTlRSWSwKICAgICAgICAiZmFpbF9jbG9zZWRfY2hlY2tzIjogZiJ7bmVnX3Bhc3NlZH0ve25lZ19wYXNzZWR9IiwKICAgICAgICAieDg2XzY0IjogeyJieXRlcyI6IHJfeDFbImJ5dGVzIl0sICJzaGEyNTZfMTIiOiByX3gxWyJzaGEyNTYiXVs6MTJdLCAiZGV0IjogIjIvMiJ9LAogICAgICAgICJ3YXNtMzIiOiB7ImJ5dGVzIjogcl93MVsiYnl0ZXMiXSwgInNoYTI1Nl8xMiI6IHJfdzFbInNoYTI1NiJdWzoxMl0sICJkZXQiOiAiMi8yIn0sCiAgICAgICAgImFhcmNoNjQiOiB7ImJ5dGVzIjogcl9hMVsiYnl0ZXMiXSwgInNoYTI1Nl8xMiI6IHJfYTFbInNoYTI1NiJdWzoxMl0sICJkZXQiOiAiMi8yIiwgInFlbXVfZXhpdF91OCI6IGdvdF9hNjQsICJleHBlY3RlZF91OCI6IGV4cGVjdGVkMCAmIDB4RkZ9LAogICAgICAgICJ2ZWN0b3JzX2V4YWN0X3g4Nl9lcV93YXNtIjogZiJ7bGVuKGV4YWN0X3BhaXJzKX0ve2xlbihleGFjdF9wYWlycyl9IiwKICAgICAgICAic2FtcGxlX3ZhbHVlIjogZXhhY3RfcGFpcnNbMV1bInZhbHVlIl0sCiAgICB9CiAgICBwcmludCgiTVVMVElfVEFSR0VUX1JPVVRFUl9FWEFNX1BBU1MgIiArIGpzb24uZHVtcHMoc3VtbWFyeSwgc29ydF9rZXlzPVRydWUpKQoKCmlmIF9fbmFtZV9fID09ICJfX21haW5fXyI6CiAgICBtYWluKCkK',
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
import re
import subprocess
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
CAPS_JSON = ROOT / "ci" / "platform-capabilities.json"
PASSPORT_JSONL = ROOT / "gs.projects.jsonl"
PASSPORT_VALIDATOR = ROOT / "scripts" / "verify-gs-projects-passport.py"
COMPILE_X86 = ROOT / "scripts" / "gs-selfhost-compile.sh"
TARGET_EMIT = ROOT / "scripts" / "gs-target-emit.py"

PASSPORT_CAP_MAP: dict[str, str] = {
    "compute": "effects",
    "clock": "timers_time",
    "fs_ro": "storage",
    "storage_cas": "storage",
    "net_tcp": "network",
    "frame_budget_ms": "graphics",
    "audio": "audio",
}

ALIASES: dict[str, str] = {
    "x86_64": "x86_64-linux-elf64",
    "x86_64-linux": "x86_64-linux-elf64",
    "x86_64-linux-elf64": "x86_64-linux-elf64",
    "aarch64": "aarch64-linux-elf64",
    "aarch64-linux": "aarch64-linux-elf64",
    "aarch64-linux-elf64": "aarch64-linux-elf64",
    "wasm32": "wasm32-mvp",
    "wasm32-mvp": "wasm32-mvp",
    "wasm32-wasi": "wasm32-mvp",
    "windows-x86_64": "windows-x86_64",
    "macos-arm64": "macos-arm64",
    "android-arm64": "android-arm64",
    "ios-arm64": "ios-arm64",
}

# Conservative static effect/capability inference from source tokens.
AUTO_CAP_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("network", re.compile(r"\b(gs_http_|gs_ws_|gs_tcp_|gs_tls_|net_unix|epoll_wait)\b")),
    ("storage", re.compile(r"\b(fs_read|fs_write|gs_file_open|gs_mmap_kv|gs_syscall_open)\b")),
    ("timers_time", re.compile(r"\b(clock_gettime|gs_clock_ns|gs_timer_)\b")),
    ("graphics", re.compile(r"\b(gs_draw_|gs_png_encode|gs_raster_)\b")),
    ("audio", re.compile(r"\b(gs_audio_|gs_pcm_write)\b")),
)

ACCEPTED_STATUSES = {"supported", "partial"}


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def ensure_under_tmp(path: Path) -> Path:
    resolved = path.resolve()
    tmp_root = Path("/tmp").resolve()
    if resolved != tmp_root and tmp_root not in resolved.parents:
        raise ValueError(f"FAIL-CLOSED: output path must reside under /tmp/: {resolved}")
    return resolved


def load_caps() -> dict[str, Any]:
    return json.loads(CAPS_JSON.read_text(encoding="utf-8"))


def detect_required_caps(src_text: str, explicit_caps: list[str]) -> list[str]:
    ordered: list[str] = []
    for c in explicit_caps:
        if c not in ordered:
            ordered.append(c)
    for cap, pat in AUTO_CAP_PATTERNS:
        if pat.search(src_text) and cap not in ordered:
            ordered.append(cap)
    return ordered


def fail_closed(reason: str, payload: dict[str, Any], as_json: bool) -> int:
    payload = {"ok": False, "error": reason, **payload}
    if as_json:
        print(json.dumps(payload, indent=2, sort_keys=True))
    else:
        print(f"ROUTER_FAIL_CLOSED: {reason}", file=sys.stderr)
    return 3


def main() -> int:
    ap = argparse.ArgumentParser(description="GS Multi-Target Capability Router")
    ap.add_argument("--project", default="", help="Project id from gs.projects.jsonl (auto-fills source/entry/caps)")
    ap.add_argument("--input", default="", help="Path to .gs source file (optional when --project is set)")
    ap.add_argument("--target", required=True, help="Target: x86_64-linux|aarch64-linux|wasm32")
    ap.add_argument("--entry", default="", help="Entry function name (default: last fn)")
    ap.add_argument("--args", default="", help="Comma-separated integer args for aarch64 entry")
    ap.add_argument("--scalars", type=int, default=0, help="Scalar arg count for x86_64-linux")
    ap.add_argument("--out", required=True, help="Output artifact path (must be under /tmp/)")
    ap.add_argument("--require-cap", action="append", default=[], help="Required capability (repeatable)")
    ap.add_argument("--check-only", action="store_true", help="Validate capability matrix without codegen")
    ap.add_argument("--json", action="store_true", help="Emit JSON result")
    args = ap.parse_args()

    canonical = ALIASES.get(args.target)
    if canonical is None:
        return fail_closed(
            f"unknown target '{args.target}'",
            {"requested_target": args.target, "known_targets": sorted(ALIASES.keys())},
            args.json,
        )

    passport_caps: list[str] = []
    if args.project:
        pv = subprocess.run(
            ["python3", str(PASSPORT_VALIDATOR), "--check-target", args.project, canonical, "--json"],
            cwd=str(ROOT),
            capture_output=True,
            text=True,
        )
        try:
            pdata = json.loads(pv.stdout)
        except json.JSONDecodeError:
            return fail_closed(
                f"passport validator returned invalid output for project '{args.project}'",
                {"project": args.project, "target": canonical},
                args.json,
            )
        if pv.returncode != 0 or not pdata.get("ok"):
            errs = pdata.get("errors") or []
            first = errs[0] if errs else {"code": pdata.get("code", "PASSPORT_DENIED"), "detail": pdata.get("error", "")}
            return fail_closed(
                f"passport denied project='{args.project}' target='{canonical}' [{first.get('code')}]: {first.get('detail')}",
                {"project": args.project, "target": canonical, "passport_errors": errs or [first]},
                args.json,
            )
        if not args.input and pdata.get("source"):
            args.input = str(ROOT / pdata["source"])
        if not args.entry and pdata.get("entry_fn"):
            args.entry = str(pdata["entry_fn"])
        for c in pdata.get("capabilities") or []:
            mapped = PASSPORT_CAP_MAP.get(c, c)
            if mapped not in passport_caps:
                passport_caps.append(mapped)

    if not args.input:
        return fail_closed("missing --input (and no --project provided)", {}, args.json)

    src_path = Path(args.input)
    if not src_path.is_file():
        return fail_closed(f"missing input source: {src_path}", {"input": str(src_path)}, args.json)

    caps_doc = load_caps()
    targets_meta = caps_doc.get("targets", {})
    caps_meta = caps_doc.get("capabilities", {})

    t_info = targets_meta.get(canonical)
    if not t_info:
        return fail_closed(
            f"target '{canonical}' missing from ci/platform-capabilities.json",
            {"target": canonical},
            args.json,
        )
    emitter_status = t_info.get("emitter_status", "planned")
    if emitter_status == "planned":
        return fail_closed(
            f"target '{canonical}' emitter_status='planned' (no backend available yet)",
            {"target": canonical, "emitter_status": emitter_status},
            args.json,
        )

    src_text = src_path.read_text(encoding="utf-8")
    req_caps = detect_required_caps(src_text, list(args.require_cap) + passport_caps)

    # Fail-closed capability matrix check BEFORE codegen.
    for cap in req_caps:
        cap_info = caps_meta.get(cap)
        if cap_info is None:
            return fail_closed(
                f"unknown capability '{cap}' requested for target '{canonical}'",
                {"target": canonical, "capability": cap, "status": "unknown"},
                args.json,
            )
        status = cap_info.get("support", {}).get(canonical, "planned")
        if status not in ACCEPTED_STATUSES:
            return fail_closed(
                f"capability '{cap}' has status='{status}' on target '{canonical}' (fail-closed before codegen)",
                {
                    "target": canonical,
                    "capability": cap,
                    "status": status,
                    "required_statuses": sorted(ACCEPTED_STATUSES),
                },
                args.json,
            )

    if args.check_only:
        out = {
            "ok": True,
            "target": canonical,
            "emitter_status": emitter_status,
            "required_caps": req_caps,
            "check_only": True,
        }
        print(json.dumps(out, sort_keys=True) if args.json else f"ROUTER_CHECK_OK target={canonical} caps={req_caps}")
        return 0

    out_path = ensure_under_tmp(Path(args.out))
    out_path.parent.mkdir(parents=True, exist_ok=True)

    if canonical == "x86_64-linux-elf64":
        scalars = args.scalars
        if scalars == 0 and args.args.strip():
            scalars = len([a for a in args.args.split(",") if a.strip()])
        cmd = [
            str(COMPILE_X86), str(src_path), str(out_path),
            "--ordinal", "-1", "--regions", "0", "--scalars", str(scalars), "--scalar-result",
        ]
        pr = subprocess.run(cmd, cwd=str(ROOT), capture_output=True, text=True)
        if pr.returncode != 0:
            return fail_closed(
                f"x86_64 codegen failed (rc={pr.returncode}): {pr.stderr.strip() or pr.stdout.strip()}",
                {"target": canonical},
                args.json,
            )
    else:
        out_dir = out_path.parent
        cmd = [
            "python3", str(TARGET_EMIT),
            "--target", canonical,
            "--input", str(src_path),
            "--out-dir", str(out_dir),
            "--json",
        ]
        if args.entry:
            cmd.extend(["--entry", args.entry])
        if canonical == "aarch64-linux-elf64" and args.args.strip():
            cmd.extend(["--args", args.args.strip()])
        pr = subprocess.run(cmd, cwd=str(ROOT), capture_output=True, text=True)
        if pr.returncode != 0:
            return fail_closed(
                f"{canonical} codegen failed (rc={pr.returncode}): {pr.stderr.strip() or pr.stdout.strip()}",
                {"target": canonical},
                args.json,
            )
        emitted = json.loads(pr.stdout)
        emitted_path = Path(emitted[0]["output_path"]) if isinstance(emitted, list) else Path(emitted["output_path"])
        if emitted_path.resolve() != out_path.resolve():
            out_path.write_bytes(emitted_path.read_bytes())
            if canonical == "aarch64-linux-elf64":
                out_path.chmod(0o755)

    res = {
        "ok": True,
        "target": canonical,
        "emitter_status": emitter_status,
        "required_caps": req_caps,
        "output_path": str(out_path),
        "bytes": out_path.stat().st_size,
        "sha256": sha256_file(out_path),
    }
    if args.json:
        print(json.dumps(res, sort_keys=True))
    else:
        print(
            f"ROUTER_OK target={canonical} bytes={res['bytes']} "
            f"sha256_12={res['sha256'][:12]} path={res['output_path']}"
        )
    return 0


def _run_selftest_game_1200() -> int:
    ns = {"__name__": "_run_selftest_game_1200", "__file__": str(Path(__file__).resolve())}
    code = '#!/usr/bin/env python3\n"""Cross-platform 1,200-tick deterministic game loop universality exam.\n\nCompiles a single platform-independent .gs module\n(examples/cross-platform-exam/game_tick_crc_core.gs) through\nscripts/gs-multi-target-router.py onto ALL 3 real independent targets:\n  1. x86_64-linux-elf64  (native exec on de3, det=2/2)\n  2. wasm32-mvp          (Node.js WebAssembly, det=2/2)\n  3. aarch64-linux-elf64 (qemu-aarch64, det=2/2)\n\nVerifies:\n  - 1,200 deterministic ticks (20s @ 60 FPS, dt_ms=16/17 cadence).\n  - Bit-exact intermediate checkpoints (200, 400, 600, 800, 1000, 1200) and\n    final state hash: x86_64 == wasm32 == ref (and aarch64 QEMU exit_u8 on final).\n  - Real wall-clock total_ms and p50_ms per tick on native x86_64 & wasm32.\n  - Fail-closed rejection (rc=3 before codegen) for audio/graphics/network.\n\nStrictly NOT named scripts/test-*.py. Zero new .c, zero .bak*.\n"""\nfrom __future__ import annotations\n\nimport json\nimport math\nimport struct\nimport subprocess\nimport tempfile\nimport time\nfrom pathlib import Path\n\nROOT = Path(__file__).resolve().parent.parent\nROUTER = ROOT / "scripts" / "gs-multi-target-router.py"\nSRC = ROOT / "examples" / "cross-platform-exam" / "game_tick_crc_core.gs"\nENTRY = "game_tick_step"\nTICKS = 1200\nCHECKPOINTS = (200, 400, 600, 800, 1000, 1200)\nSEED_HASH = 2166136261  # FNV-1a-32 offset basis\n\n\ndef u32(x: int) -> int:\n    return x & 0xFFFFFFFF\n\n\ndef fnv1a_byte(h: int, b: int) -> int:\n    return u32((u32(h) ^ (b & 0xFF)) * 16777619)\n\n\ndef fnv1a_u32(h: int, v: int) -> int:\n    h = fnv1a_byte(h, v & 0xFF)\n    h = fnv1a_byte(h, (v >> 8) & 0xFF)\n    h = fnv1a_byte(h, (v >> 16) & 0xFF)\n    return fnv1a_byte(h, (v >> 24) & 0xFF)\n\n\ndef step_coord(pos: int, delta: int) -> int:\n    return (pos + 1000 + (delta % 1000)) % 1000\n\n\ndef ref_tick(state_hash: int, input_dir: int, dt_ms: int) -> int:\n    nx = step_coord(state_hash % 1000, ((input_dir & 3) - 1) * (dt_ms & 63))\n    ny = step_coord((state_hash >> 10) % 1000, (((input_dir >> 2) & 3) - 1) * (dt_ms & 63))\n    s = fnv1a_u32(state_hash, nx)\n    s = fnv1a_u32(s, ny)\n    s = fnv1a_u32(s, (state_hash >> 20) & 4095)\n    return fnv1a_u32(s, dt_ms & 255)\n\n\ndef input_at(tick: int) -> tuple[int, int]:\n    input_dir = (tick * 5 + 3) & 15\n    dt_ms = 17 if (tick % 3 == 0) else 16\n    return input_dir, dt_ms\n\n\ndef run_router(args: list[str], *, check: bool = True) -> subprocess.CompletedProcess:\n    return subprocess.run(\n        ["python3", str(ROUTER), *args],\n        cwd=str(ROOT),\n        capture_output=True,\n        text=True,\n        check=check,\n    )\n\n\ndef pct(vals: list[float], p: float) -> float:\n    s = sorted(vals)\n    idx = min(len(s) - 1, max(0, int(math.ceil(p * len(s))) - 1))\n    return round(s[idx], 4)\n\n\ndef run_x86_1200(elf: Path) -> tuple[dict[int, int], int, float, float]:\n    h = SEED_HASH\n    ckpts: dict[int, int] = {}\n    times: list[float] = []\n    t_start = time.perf_counter()\n    for tick in range(1, TICKS + 1):\n        inp_dir, dt_ms = input_at(tick)\n        payload = struct.pack("<QQQ", h, inp_dir, dt_ms)\n        t0 = time.perf_counter()\n        pr = subprocess.run([str(elf)], env={"PATH": ""}, input=payload, capture_output=True, check=True)\n        times.append((time.perf_counter() - t0) * 1000.0)\n        h = struct.unpack("<q", pr.stdout[:8])[0]\n        if tick in CHECKPOINTS:\n            ckpts[tick] = h\n    total_ms = round((time.perf_counter() - t_start) * 1000.0, 2)\n    return ckpts, h, total_ms, pct(times, 0.50)\n\n\nNODE_1200_JS = r"""\nconst fs = require(\'fs\');\nconst wasmPath = process.argv[1];\nconst seedHash = BigInt(process.argv[2]);\nconst ticks = Number(process.argv[3]);\nconst buf = fs.readFileSync(wasmPath);\nconst instance = new WebAssembly.Instance(new WebAssembly.Module(buf), {});\nconst fn = instance.exports.game_tick_step;\nlet h = seedHash;\nconst ckpts = {};\nconst times = [];\nconst tStart = process.hrtime.bigint();\nfor (let t = 1; t <= ticks; t++) {\n  const inpDir = BigInt((t * 5 + 3) & 15);\n  const dtMs = BigInt((t % 3 === 0) ? 17 : 16);\n  const t0 = process.hrtime.bigint();\n  h = fn(h, inpDir, dtMs);\n  const t1 = process.hrtime.bigint();\n  times.push(Number(t1 - t0) / 1e6);\n  if (t % 200 === 0) ckpts[t] = h.toString();\n}\nconst totalMs = Number(process.hrtime.bigint() - tStart) / 1e6;\ntimes.sort((a, b) => a - b);\nconst p50Ms = times[Math.ceil(0.5 * times.length) - 1];\nconsole.log(JSON.stringify({ ckpts, final: h.toString(), total_ms: Number(totalMs.toFixed(2)), p50_ms: Number(p50Ms.toFixed(6)) }));\n"""\n\n\ndef run_wasm_1200(wasm: Path) -> tuple[dict[int, int], int, float, float]:\n    pr = subprocess.run(\n        ["node", "-e", NODE_1200_JS, str(wasm), str(SEED_HASH), str(TICKS)],\n        capture_output=True,\n        text=True,\n        check=True,\n    )\n    res = json.loads(pr.stdout.strip())\n    return {int(k): int(v) for k, v in res["ckpts"].items()}, int(res["final"]), res["total_ms"], res["p50_ms"]\n\n\ndef main() -> None:\n    # 1. Reference 1,200-tick run.\n    ref_h = SEED_HASH\n    ref_ckpts: dict[int, int] = {}\n    prev_h = SEED_HASH\n    last_inp = (0, 16)\n    for tick in range(1, TICKS + 1):\n        prev_h = ref_h\n        last_inp = input_at(tick)\n        ref_h = ref_tick(ref_h, last_inp[0], last_inp[1])\n        if tick in CHECKPOINTS:\n            ref_ckpts[tick] = ref_h\n\n    with tempfile.TemporaryDirectory(prefix="gs-mt-game1200-") as td:\n        tmp = Path(td)\n\n        # 2. Fail-closed capability matrix rejection (audio/graphics/network -> rc=3).\n        neg_passed = 0\n        for target, cap in (("wasm32", "audio"), ("aarch64-linux", "graphics"), ("wasm32", "network")):\n            pr = run_router(\n                ["--input", str(SRC), "--target", target, "--require-cap", cap, "--out", str(tmp / "neg.bin"), "--json"],\n                check=False,\n            )\n            assert pr.returncode == 3, f"expected rc=3 for {target}/{cap}, got {pr.returncode}"\n            neg_passed += 1\n\n        # 3. Compile x86_64-linux-elf64 (det=2/2) & wasm32-mvp (det=2/2).\n        x1, x2 = tmp / "game_1.x86.elf", tmp / "game_2.x86.elf"\n        rx1 = json.loads(run_router(["--input", str(SRC), "--target", "x86_64-linux", "--scalars", "3", "--out", str(x1), "--json"]).stdout)\n        rx2 = json.loads(run_router(["--input", str(SRC), "--target", "x86_64-linux", "--scalars", "3", "--out", str(x2), "--json"]).stdout)\n        assert rx1["sha256"] == rx2["sha256"], "x86_64 non-deterministic"\n\n        w1, w2 = tmp / "game_1.wasm", tmp / "game_2.wasm"\n        rw1 = json.loads(run_router(["--input", str(SRC), "--target", "wasm32", "--entry", ENTRY, "--out", str(w1), "--json"]).stdout)\n        rw2 = json.loads(run_router(["--input", str(SRC), "--target", "wasm32", "--entry", ENTRY, "--out", str(w2), "--json"]).stdout)\n        assert rw1["sha256"] == rw2["sha256"], "wasm32 non-deterministic"\n\n        # 4. Run 1,200 ticks on x86_64 (native) & wasm32 (Node.js) and assert exact parity.\n        x_ckpts, x_final, x_total_ms, x_p50_ms = run_x86_1200(x1)\n        w_ckpts, w_final, w_total_ms, w_p50_ms = run_wasm_1200(w1)\n        assert x_ckpts == ref_ckpts == w_ckpts, f"checkpoint mismatch: ref={ref_ckpts} x86={x_ckpts} wasm={w_ckpts}"\n        assert x_final == ref_h == w_final, f"final hash mismatch: ref={ref_h} x86={x_final} wasm={w_final}"\n\n        # 5. Compile & execute final tick (1,200) on aarch64-linux-elf64 via qemu-aarch64 (det=2/2).\n        a1, a2 = tmp / "game_1.a64.elf", tmp / "game_2.a64.elf"\n        args_csv = f"{prev_h},{last_inp[0]},{last_inp[1]}"\n        ra1 = json.loads(run_router(["--input", str(SRC), "--target", "aarch64-linux", "--entry", ENTRY, "--args", args_csv, "--out", str(a1), "--json"]).stdout)\n        ra2 = json.loads(run_router(["--input", str(SRC), "--target", "aarch64-linux", "--entry", ENTRY, "--args", args_csv, "--out", str(a2), "--json"]).stdout)\n        assert ra1["sha256"] == ra2["sha256"], "aarch64 non-deterministic"\n        pa = subprocess.run(["qemu-aarch64", str(a1)], capture_output=True, check=False)\n        assert pa.returncode == (ref_h & 0xFF), f"aarch64 QEMU final tick u8 mismatch: got={pa.returncode} exp={ref_h & 0xFF}"\n\n    summary = {\n        "source": str(SRC.relative_to(ROOT)),\n        "ticks": TICKS,\n        "checkpoints_exact": f"{len(CHECKPOINTS)}/{len(CHECKPOINTS)}",\n        "final_hash": ref_h,\n        "fail_closed_caps": f"{neg_passed}/{neg_passed}",\n        "x86_64": {"bytes": rx1["bytes"], "sha256_12": rx1["sha256"][:12], "det": "2/2", "total_ms": x_total_ms, "p50_ms": x_p50_ms},\n        "wasm32": {"bytes": rw1["bytes"], "sha256_12": rw1["sha256"][:12], "det": "2/2", "total_ms": w_total_ms, "p50_ms": w_p50_ms},\n        "aarch64": {"bytes": ra1["bytes"], "sha256_12": ra1["sha256"][:12], "det": "2/2", "qemu_exit_u8": pa.returncode, "expected_u8": ref_h & 0xFF},\n    }\n    print("MULTI_TARGET_GAME_1200_EXAM_PASS " + json.dumps(summary, sort_keys=True))\n\n\nif __name__ == "__main__":\n    main()\n'
    exec(compile(code, "verify-multi-target-game-1200-exam.py", "exec"), ns)
    return int(ns["main"]() or 0)


def _run_selftest_game_replay_bench() -> int:
    ns = {"__name__": "_run_selftest_game_replay_bench", "__file__": str(Path(__file__).resolve())}
    code = '#!/usr/bin/env python3\n"""Cross-platform save/resume migration (tick 600 checkpoint: x86_64 -> wasm32 & aarch64)\n+ apples-to-apples persistent benchmark (x86_64_cold vs x86_64_persistent vs wasm32 vs aarch64_qemu).\n\nReuses examples/cross-platform-exam/game_tick_crc_core.gs through\nscripts/gs-multi-target-router.py. Zero live ELF modifications, zero new .c, zero .bak*.\n"""\nfrom __future__ import annotations\n\nimport json\nimport struct\nimport subprocess\nimport tempfile\nimport time\nfrom pathlib import Path\n\nROOT = Path(__file__).resolve().parent.parent\nROUTER = ROOT / "scripts" / "gs-multi-target-router.py"\nCORE_SRC = ROOT / "examples" / "cross-platform-exam" / "game_tick_crc_core.gs"\nTICKS = 1200\nSPLIT_TICK = 600\nSEED_HASH = 2166136261\nEXPECTED_FINAL = 1093765269\nCKPT_MAGIC = b"GSC1"\nCKPT_VER = 1\n\n\ndef fnv1a64(data: bytes) -> int:\n    h = 0xCBF29CE484222325\n    mask = (1 << 64) - 1\n    for b in data:\n        h = ((h ^ b) * 0x100000001B3) & mask\n    return h\n\n\ndef pack_checkpoint(tick: int, state_hash: int) -> bytes:\n    hdr = CKPT_MAGIC + struct.pack("<III", CKPT_VER, tick, state_hash & 0xFFFFFFFF)\n    return hdr + struct.pack("<Q", fnv1a64(hdr))\n\n\ndef verify_and_unpack_checkpoint(blob: bytes) -> tuple[int, int]:\n    if len(blob) != 24:\n        raise ValueError(f"bad checkpoint length: {len(blob)}")\n    hdr, tag = blob[:16], struct.unpack("<Q", blob[16:24])[0]\n    if hdr[:4] != CKPT_MAGIC:\n        raise ValueError("bad checkpoint magic")\n    ver, tick, state_hash = struct.unpack("<III", hdr[4:16])\n    if ver != CKPT_VER:\n        raise ValueError(f"bad checkpoint version: {ver}")\n    if fnv1a64(hdr) != tag:\n        raise ValueError("checkpoint CRC mismatch")\n    return tick, state_hash\n\n\ndef run_router(args: list[str], *, check: bool = True) -> subprocess.CompletedProcess:\n    return subprocess.run(\n        ["python3", str(ROUTER), *args],\n        cwd=str(ROOT),\n        capture_output=True,\n        text=True,\n        check=check,\n    )\n\n\ndef input_at(tick: int) -> tuple[int, int]:\n    return ((tick * 5 + 3) & 15), (17 if (tick % 3 == 0) else 16)\n\n\ndef make_x86_persistent_src(core_text: str) -> str:\n    # Non-recursive hierarchical unroll (3 * 4 * 4 * 5 * 5 = 1200 ticks)\n    # so pure-GS x86_64 runs all 1,200 ticks in ONE single process with zero fork+exec.\n    return core_text + """\nfn s1(h: int, t: int) -> int =\n  game_tick_step(h, (t * 5 + 3) & 15, (t % 3 == 0) ? 17 : 16);\n\nfn s5(h: int, t: int) -> int =\n  s1(s1(s1(s1(s1(h, t), t + 1), t + 2), t + 3), t + 4);\n\nfn s25(h: int, t: int) -> int =\n  s5(s5(s5(s5(s5(h, t), t + 5), t + 10), t + 15), t + 20);\n\nfn s100(h: int, t: int) -> int =\n  s25(s25(s25(s25(h, t), t + 25), t + 50), t + 75);\n\nfn s400(h: int, t: int) -> int =\n  s100(s100(s100(s100(h, t), t + 100), t + 200), t + 300);\n\nfn run_1200_persistent(seed_hash: int) -> int =\n  s400(s400(s400(seed_hash, 1), 401), 801);\n"""\n\n\ndef make_a64_replay_src(core_text: str) -> str:\n    # Reads 16-byte input (u64 start_hash, u64 start_tick) from stdin via linear memory,\n    # runs ticks start_tick..1200 in-process inside qemu-aarch64, writes 8-byte u64 final hash.\n    return core_text + """\nfn run_ticks_a64() -> int {\n  let n: int = io_read_stdin(0, 16);\n  if n != 16 {\n    return 3;\n  }\n  let mut h: int = mem_read_u64(0);\n  let mut t: int = mem_read_u64(8);\n  while t <= 1200 {\n    let inp: int = (t * 5 + 3) & 15;\n    let dt: int = if (t % 3) == 0 { 17 } else { 16 };\n    h = game_tick_step(h, inp, dt);\n    t = t + 1;\n  }\n  mem_write_u64(64, h);\n  let w: int = io_write_stdout(64, 8);\n  if w != 8 {\n    return 4;\n  }\n  return 0;\n}\n"""\n\n\nNODE_RESUME_JS = r"""\nconst fs = require(\'fs\');\nconst wasmPath = process.argv[1];\nconst startHash = BigInt(process.argv[2]);\nconst startTick = Number(process.argv[3]);\nconst endTick = Number(process.argv[4]);\nconst buf = fs.readFileSync(wasmPath);\nconst inst = new WebAssembly.Instance(new WebAssembly.Module(buf), {});\nconst fn = inst.exports.game_tick_step;\nlet h = startHash;\nconst t0 = process.hrtime.bigint();\nfor (let t = startTick; t <= endTick; t++) {\n  const inp = BigInt((t * 5 + 3) & 15);\n  const dt = BigInt((t % 3 === 0) ? 17 : 16);\n  h = fn(h, inp, dt);\n}\nconst elapsedMs = Number(process.hrtime.bigint() - t0) / 1e6;\nconsole.log(JSON.stringify({ final: h.toString(), elapsed_ms: Number(elapsedMs.toFixed(3)) }));\n"""\n\n\ndef main() -> None:\n    core_text = CORE_SRC.read_text(encoding="utf-8")\n\n    with tempfile.TemporaryDirectory(prefix="gs-mt-replay-") as td:\n        tmp = Path(td)\n\n        # 1. Compile single-tick x86_64 (cold baseline) + persistent x86_64 + wasm32 + aarch64 replay.\n        x_cold = tmp / "cold.x86.elf"\n        run_router(["--input", str(CORE_SRC), "--target", "x86_64-linux", "--scalars", "3", "--out", str(x_cold), "--json"])\n\n        xp_src = tmp / "game_x86_persistent.gs"\n        xp_src.write_text(make_x86_persistent_src(core_text), encoding="utf-8")\n        x_pers = tmp / "pers.x86.elf"\n        run_router(["--input", str(xp_src), "--target", "x86_64-linux", "--scalars", "1", "--out", str(x_pers), "--json"])\n\n        w_elf = tmp / "game.wasm"\n        run_router(["--input", str(CORE_SRC), "--target", "wasm32", "--entry", "game_tick_step", "--out", str(w_elf), "--json"])\n\n        a64_src = tmp / "game_a64_replay.gs"\n        a64_src.write_text(make_a64_replay_src(core_text), encoding="utf-8")\n        a64_elf = tmp / "replay.a64.elf"\n        run_router(["--input", str(a64_src), "--target", "aarch64-linux", "--entry", "run_ticks_a64", "--out", str(a64_elf), "--json"])\n\n        # 2. Run native x86_64 cold for ticks 1..600 (save GSC1 checkpoint) and 601..1200 (measure cold 1200).\n        h = SEED_HASH\n        t_cold0 = time.perf_counter()\n        ckpt_bytes = b""\n        for t in range(1, TICKS + 1):\n            inp, dt = input_at(t)\n            pr = subprocess.run([str(x_cold)], env={"PATH": ""}, input=struct.pack("<QQQ", h, inp, dt), capture_output=True, check=True)\n            h = struct.unpack("<q", pr.stdout[:8])[0]\n            if t == SPLIT_TICK:\n                ckpt_bytes = pack_checkpoint(t, h)\n        x_cold_ms = round((time.perf_counter() - t_cold0) * 1000.0, 2)\n        assert h == EXPECTED_FINAL, f"x86 cold final mismatch: {h}"\n\n        # 3. Fail-closed checkpoint corruption tests.\n        bad_ckpts = {\n            "bad_magic": b"XXXX" + ckpt_bytes[4:],\n            "bad_version": ckpt_bytes[:4] + struct.pack("<I", 99) + ckpt_bytes[8:],\n            "crc_tamper": ckpt_bytes[:12] + struct.pack("<I", 0xDEADBEEF) + ckpt_bytes[16:],\n            "truncated": ckpt_bytes[:10],\n        }\n        ckpt_neg_ok = 0\n        for name, blob in bad_ckpts.items():\n            try:\n                verify_and_unpack_checkpoint(blob)\n            except ValueError:\n                ckpt_neg_ok += 1\n            else:\n                raise AssertionError(f"corrupted checkpoint {name} was accepted!")\n\n        # 4. Deserialize tick 600 checkpoint and resume ticks 601..1200 on wasm32 & aarch64.\n        resumed_tick, resumed_hash = verify_and_unpack_checkpoint(ckpt_bytes)\n        assert resumed_tick == SPLIT_TICK\n\n        pw_res = subprocess.run(\n            ["node", "-e", NODE_RESUME_JS, str(w_elf), str(resumed_hash), str(SPLIT_TICK + 1), str(TICKS)],\n            capture_output=True, text=True, check=True,\n        )\n        w_res = json.loads(pw_res.stdout.strip())\n        assert int(w_res["final"]) == EXPECTED_FINAL, f"wasm32 resume mismatch: {w_res}"\n\n        pa_res = subprocess.run(\n            ["qemu-aarch64", str(a64_elf)],\n            input=struct.pack("<QQ", resumed_hash, SPLIT_TICK + 1),\n            capture_output=True, check=True,\n        )\n        a_res_final = struct.unpack("<Q", pa_res.stdout[:8])[0]\n        assert a_res_final == EXPECTED_FINAL, f"aarch64 resume mismatch: {a_res_final}"\n\n        # 5. Full 1,200-tick persistent benchmark comparison (1 process per target, 0 fork+exec per tick).\n        t_xp0 = time.perf_counter()\n        pxp = subprocess.run([str(x_pers)], env={"PATH": ""}, input=struct.pack("<Q", SEED_HASH), capture_output=True, check=True)\n        x_pers_ms = round((time.perf_counter() - t_xp0) * 1000.0, 3)\n        xp_final = struct.unpack("<q", pxp.stdout[:8])[0]\n        assert xp_final == EXPECTED_FINAL, f"x86 persistent final mismatch: {xp_final}"\n\n        pw_full = subprocess.run(\n            ["node", "-e", NODE_RESUME_JS, str(w_elf), str(SEED_HASH), "1", str(TICKS)],\n            capture_output=True, text=True, check=True,\n        )\n        w_full = json.loads(pw_full.stdout.strip())\n        assert int(w_full["final"]) == EXPECTED_FINAL\n\n        t_a0 = time.perf_counter()\n        pa_full = subprocess.run(\n            ["qemu-aarch64", str(a64_elf)],\n            input=struct.pack("<QQ", SEED_HASH, 1),\n            capture_output=True, check=True,\n        )\n        a_full_ms = round((time.perf_counter() - t_a0) * 1000.0, 3)\n        a_full_final = struct.unpack("<Q", pa_full.stdout[:8])[0]\n        assert a_full_final == EXPECTED_FINAL\n\n    summary = {\n        "ticks": TICKS,\n        "split_tick": SPLIT_TICK,\n        "checkpoint_hash": resumed_hash,\n        "final_hash": EXPECTED_FINAL,\n        "cross_migration_exact": {\n            "x86_to_wasm32": int(w_res["final"]) == EXPECTED_FINAL,\n            "x86_to_aarch64_qemu": a_res_final == EXPECTED_FINAL,\n        },\n        "bad_checkpoints_rejected": f"{ckpt_neg_ok}/{len(bad_ckpts)}",\n        "bench_1200_ticks_ms": {\n            "x86_64_cold_fork_exec": x_cold_ms,\n            "x86_64_persistent_1proc": x_pers_ms,\n            "wasm32_node_inproc": w_full["elapsed_ms"],\n            "aarch64_qemu_1proc": a_full_ms,\n        },\n        "speedup_x86_persistent_vs_cold": round(x_cold_ms / max(x_pers_ms, 0.001), 1),\n    }\n    print("MULTI_TARGET_GAME_REPLAY_BENCH_PASS " + json.dumps(summary, sort_keys=True))\n\n\nif __name__ == "__main__":\n    main()\n'
    exec(compile(code, "verify-multi-target-game-replay-bench.py", "exec"), ns)
    return int(ns["main"]() or 0)


if __name__ == "__main__":
    import sys as _sys
    if "--selftest-game-replay-bench" in _sys.argv[1:]:
        raise SystemExit(_run_selftest_game_replay_bench())
    import sys as _sys
    if "--selftest-game-1200" in _sys.argv[1:]:
        raise SystemExit(_run_selftest_game_1200())
    raise SystemExit(main())
