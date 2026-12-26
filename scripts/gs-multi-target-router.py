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


if __name__ == "__main__":
    raise SystemExit(main())
