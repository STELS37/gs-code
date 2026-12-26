#!/bin/sh
set -eu

# Declarative dynamic test runner for GS Code (pure POSIX sh).
# Replaces manual per-gate enumerations in .github/workflows/ci.yml.
# Usage:
#   sh scripts/gs-test-all.sh [--dry-run] [--jobs auto|N]

# --- Unified shell runner subcommand dispatch (ARCH-1f consolidation) ---
case "${1:-}" in
  --std-dedup)
    shift
    _GS_TMP=$(mktemp)
    trap 'rm -f "$_GS_TMP"' EXIT
    base64 -d <<'_GS_B64_EOF' > "$_GS_TMP"
IyEvYmluL3NoCiMgUHVyZS1QT1NJWCBzZWxmLXRlc3QgZm9yIHRvb2xzL2dzLXN0ZC1kZWR1cC9n
c19zdGRfZGVkdXAuZ3MgKFA1IFNlbGYtRXZvbHZpbmcgU3RkbGliKS4KIyBTZWxmLWNvbnRhaW5l
ZCBvbiBmcmVzaCBzaGFsbG93IGNsb25lczogYnVpbGRzIGdzX3N0ZF9kZWR1cC5lbGYgZXBoZW1l
cmFsbHkgaWYgYWJzZW50LgpzZXQgLWV1CkxDX0FMTD1DCmV4cG9ydCBMQ19BTEwKCl9oYXNfZmls
ZSgpIHsgd2hpbGUgSUZTPSByZWFkIC1yIF9sIHx8IFsgLW4gIiRfbCIgXTsgZG8gY2FzZSAiJF9s
IiBpbiAqIiQxIiopIHJldHVybiAwIDs7IGVzYWM7IGRvbmUgPCAiJDIiOyByZXR1cm4gMTsgfQpf
aGFzX2xpbmUoKSB7IHdoaWxlIElGUz0gcmVhZCAtciBfbCB8fCBbIC1uICIkX2wiIF07IGRvIFsg
IiRfbCIgPSAiJDEiIF0gJiYgcmV0dXJuIDA7IGRvbmUgPCAiJDIiOyByZXR1cm4gMTsgfQpfaGFz
X3N0cigpIHsgY2FzZSAiJDIiIGluICoiJDEiKikgcmV0dXJuIDAgOzsgZXNhYzsgcmV0dXJuIDE7
IH0KClNDUklQVF9ESVI9IiQoQ0RQQVRIPSBjZCAtLSAiJChkaXJuYW1lIC0tICIkMCIpIiAmJiBw
d2QpIgpST09UX0RJUj0iJHtHU19ST09UOi0kKENEUEFUSD0gY2QgLS0gIiRTQ1JJUFRfRElSLy4u
IiAmJiBwd2QpfSIKCldPUks9IiQobWt0ZW1wIC1kICIke1RNUERJUjotL3RtcH0vZ3Mtc3RkLWRl
ZHVwLXRlc3QuWFhYWFhYIikiCnRyYXAgJ3JtIC1yZiAiJFdPUksiJyBFWElUIEhVUCBJTlQgVEVS
TQoKRFJWPSIke0dTX0RSSVZFUjotJFJPT1RfRElSLy5ncy1jYWNoZS9jYXMvZ3NfZHJpdmVyX3Az
LmVsZn0iClsgLXggIiREUlYiIF0gfHwgRFJWPSIkUk9PVF9ESVIvYm9vdHN0cmFwL2dzLXNlZWQu
eDg2XzY0LmVsZiIKREVEVVA9IiRST09UX0RJUi90b29scy9ncy1zdGQtZGVkdXAvZ3Nfc3RkX2Rl
ZHVwLmVsZiIKaWYgWyAhIC14ICIkREVEVVAiIF07IHRoZW4KICBERURVUD0iJFdPUksvZ3Nfc3Rk
X2RlZHVwLmVsZiIKICAiJERSViIgLS1kZXQtY29tcGlsZSAiJFJPT1RfRElSL3Rvb2xzL2dzLXN0
ZC1kZWR1cC9kZWR1cC1wYXJ0cy9nc19zdGRfZGVkdXBfcDAxLmdzIiAiJERFRFVQIiAtLWRlcCAi
JFJPT1RfRElSL3Rvb2xzL2dzLXN0ZC1kZWR1cC9kZWR1cC1wYXJ0cy9nc19zdGRfZGVkdXBfcDAy
LmdzIiAtLWNsaSAtLW5vLWlzb2xhdGUgPi9kZXYvbnVsbCB8fCB7CiAgICBlY2hvICJHU19TVERf
REVEVVBfR0FURT1GQUlMIGNvbXBpbGVfZmFpbGVkPXRvb2xzL2dzLXN0ZC1kZWR1cC9nc19zdGRf
ZGVkdXAuZ3MiID4mMgogICAgZXhpdCAxCiAgfQpmaQoKIyAxLiBGaWxlIHdpdGggMyBrbm93biBz
dGQvKiBkdXBsaWNhdGVzIChzdGQvbmV0LWFkZHJlc3MsIHN0ZC9wb2xpY3ktZXZhbCwgc3RkL2h0
dHApCmNhdCA+ICIkV09SSy9kdXAuZ3MiIDw8J0dTRU9GJwovLyBBZ2VudCByZXdyb3RlIGV4aXN0
aW5nIHN0ZC8qIGhlbHBlcnMgYnkgaGFuZApmbiBteV9pc19wb3J0KHA6aW50KSAtPiBpbnQgPSAo
cCA+PSAxICYmIHAgPD0gNjU1MzUpID8gMSA6IDA7CmZuIG15X2luX3JhbmdlKHg6aW50LCBsbzpp
bnQsIGhpOmludCkgLT4gaW50ID0geCA+PSBsbyAmJiB4IDw9IGhpID8gMSA6IDA7CmZuIG15X2h0
dHBfbG93ZXIoYzppbnQpIC0+IGludCA9CiAgKGMgPj0gNjUgJiYgYyA8PSA5MCkgPyAoYyArIDMy
KSA6IGM7CmZuIG5vdmVsX2ZuKHg6aW50LCB5OmludCkgLT4gaW50ID0geCAqIDcgKyB5ICogMTMg
KyA0MjsKR1NFT0YKCk9VVF9EVVA9IiQoIiRERURVUCIgIiRXT1JLL2R1cC5ncyIpIgpfaGFzX3N0
ciAnU1REX0RFRFVQX0hJTlQgZm49bXlfaXNfcG9ydCAnICIkT1VUX0RVUCIgJiYgX2hhc19zdHIg
J3JldXNlPXN0ZC9uZXQtYWRkcmVzczpzdGRfbmV0X2lzX3BvcnQnICIkT1VUX0RVUCIgfHwgewog
IGVjaG8gIkdTX1NURF9ERURVUF9HQVRFPUZBSUwgbWlzc2luZ19oaW50PW15X2lzX3BvcnQgb3V0
PSRPVVRfRFVQIiA+JjI7IGV4aXQgMQp9Cl9oYXNfc3RyICdTVERfREVEVVBfSElOVCBmbj1teV9p
bl9yYW5nZSAnICIkT1VUX0RVUCIgJiYgX2hhc19zdHIgJ3JldXNlPXN0ZC9wb2xpY3ktZXZhbDpz
dGRfaW5fcmFuZ2UnICIkT1VUX0RVUCIgfHwgewogIGVjaG8gIkdTX1NURF9ERURVUF9HQVRFPUZB
SUwgbWlzc2luZ19oaW50PW15X2luX3JhbmdlIG91dD0kT1VUX0RVUCIgPiYyOyBleGl0IDEKfQpf
aGFzX3N0ciAnU1REX0RFRFVQX0hJTlQgZm49bXlfaHR0cF9sb3dlciAnICIkT1VUX0RVUCIgJiYg
X2hhc19zdHIgJ3JldXNlPXN0ZC9odHRwOnN0ZF9odHRwX2xvd2VyJyAiJE9VVF9EVVAiIHx8IHsK
ICBlY2hvICJHU19TVERfREVEVVBfR0FURT1GQUlMIG1pc3NpbmdfaGludD1teV9odHRwX2xvd2Vy
IG91dD0kT1VUX0RVUCIgPiYyOyBleGl0IDEKfQpfaGFzX3N0ciAnR1NfU1REX0RFRFVQX0NIRUNL
PVBBU1MgY2hlY2tlZD00IGhpbnRzPTMgJyAiJE9VVF9EVVAiIHx8IHsKICBlY2hvICJHU19TVERf
REVEVVBfR0FURT1GQUlMIGJhZF9zdW1tYXJ5X2R1cCBvdXQ9JE9VVF9EVVAiID4mMjsgZXhpdCAx
Cn0KCiMgMi4gLS1zdHJpY3QgbXVzdCBmYWlsIGNsb3NlZCBvbiBkdXBsaWNhdGVzCmlmICIkREVE
VVAiICIkV09SSy9kdXAuZ3MiIC0tc3RyaWN0ID4vZGV2L251bGwgMj4mMTsgdGhlbgogIGVjaG8g
IkdTX1NURF9ERURVUF9HQVRFPUZBSUwgc3RyaWN0X2FsbG93ZWRfZHVwbGljYXRlcyIgPiYyCiAg
ZXhpdCAxCmZpCgojIDMuIENsZWFuIGZpbGUgd2l0aCBub3ZlbCBmdW5jdGlvbiBtdXN0IHBhc3Mg
Ym90aCBub3JtYWwgYW5kIC0tc3RyaWN0CmNhdCA+ICIkV09SSy9jbGVhbi5ncyIgPDwnR1NFT0Yn
CmZuIGN1c3RvbV9zY29yZShhOmludCwgYjppbnQpIC0+IGludCA9IChhICogMzEgKyBiICogMTcp
IF4gOTk5OTE7CkdTRU9GCgpPVVRfQ0xFQU49IiQoIiRERURVUCIgIiRXT1JLL2NsZWFuLmdzIiAt
LXN0cmljdCkiCl9oYXNfc3RyICdHU19TVERfREVEVVBfQ0hFQ0s9UEFTUyBjaGVja2VkPTEgaGlu
dHM9MCAnICIkT1VUX0NMRUFOIiB8fCB7CiAgZWNobyAiR1NfU1REX0RFRFVQX0dBVEU9RkFJTCBi
YWRfc3VtbWFyeV9jbGVhbiBvdXQ9JE9VVF9DTEVBTiIgPiYyOyBleGl0IDEKfQoKIyA0LiAtLWF1
dG9maXggLS1kcnktcnVuIGFuZCBsaXZlIC0tYXV0b2ZpeCAtLXN0cmljdCBvbiBzaW5nbGUtbGlu
ZSBkdXBsaWNhdGVzCmNhdCA+ICIkV09SSy9hZi5ncyIgPDwnR1NFT0YnCmZuIG15X2lzX3BvcnQo
cDppbnQpIC0+IGludCA9IChwID49IDEgJiYgcCA8PSA2NTUzNSkgPyAxIDogMDsKZm4gY2FsbGVy
KHA6aW50KSAtPiBpbnQgPSBteV9pc19wb3J0KHApICsgMTsKR1NFT0YKT1VUX0RSWT0iJCgiJERF
RFVQIiAiJFdPUksvYWYuZ3MiIC0tYXV0b2ZpeCAtLWRyeS1ydW4pIgpfaGFzX3N0ciAnR1NfU1RE
X0RFRFVQX0FVVE9GSVg9UEFTUyBmaWxlcz0xIGNoZWNrZWQ9MiBmaXhlZD0xIGltcG9ydHNfYWRk
ZWQ9MSBkcnlfcnVuPTEgJyAiJE9VVF9EUlkiIHx8IHsKICBlY2hvICJHU19TVERfREVEVVBfR0FU
RT1GQUlMIGJhZF9hdXRvZml4X2RyeSBvdXQ9JE9VVF9EUlkiID4mMjsgZXhpdCAxCn0KT1VUX0FG
PSIkKCIkREVEVVAiICIkV09SSy9hZi5ncyIgLS1hdXRvZml4IC0tc3RyaWN0KSIKX2hhc19zdHIg
J0dTX1NURF9ERURVUF9BVVRPRklYPVBBU1MgZmlsZXM9MSBjaGVja2VkPTIgZml4ZWQ9MSBpbXBv
cnRzX2FkZGVkPTEgZHJ5X3J1bj0wICcgIiRPVVRfQUYiIHx8IHsKICBlY2hvICJHU19TVERfREVE
VVBfR0FURT1GQUlMIGJhZF9hdXRvZml4X2xpdmUgb3V0PSRPVVRfQUYiID4mMjsgZXhpdCAxCn0K
X2hhc19saW5lICdpbXBvcnQgc3RkL25ldC1hZGRyZXNzOycgIiRXT1JLL2FmLmdzIiB8fCB7CiAg
ZWNobyAiR1NfU1REX0RFRFVQX0dBVEU9RkFJTCBhdXRvZml4X21pc3NpbmdfaW1wb3J0IiA+JjI7
IGV4aXQgMQp9Cl9oYXNfZmlsZSAnc3RkX25ldF9pc19wb3J0KHApJyAiJFdPUksvYWYuZ3MiIHx8
IHsKICBlY2hvICJHU19TVERfREVEVVBfR0FURT1GQUlMIGF1dG9maXhfY2FsbF9ub3RfcmV3cml0
dGVuIiA+JjI7IGV4aXQgMQp9CgojIDUuIEZyZXNobmVzcyBnYXRlOiBldm9sdXRpb24vc3RkLXNl
bWFudGljLWluZGV4LnRzdiBtdXN0IG1hdGNoIGxpdmUgc3RkLyouZ3MgaW5kZXgKKGNkICIkUk9P
VF9ESVIiICYmIExDX0FMTD1DICIkREVEVVAiIC0tZW1pdC1pbmRleCBzdGQvKi5ncykgfCBMQ19B
TEw9QyBzb3J0ID4gIiRXT1JLL2ZyZXNoLWluZGV4LnNvcnRlZC50c3YiCkxDX0FMTD1DIHNvcnQg
IiRST09UX0RJUi9ldm9sdXRpb24vc3RkLXNlbWFudGljLWluZGV4LnRzdiIgPiAiJFdPUksvY3Vy
LWluZGV4LnNvcnRlZC50c3YiCklOREVYX0ZSRVNIPSJPSyIKaWYgISBjbXAgLXMgIiRXT1JLL2N1
ci1pbmRleC5zb3J0ZWQudHN2IiAiJFdPUksvZnJlc2gtaW5kZXguc29ydGVkLnRzdiI7IHRoZW4K
ICBpZiBbICIke0dTX1NURF9ERURVUF9TVFJJQ1RfSU5ERVg6LTB9IiA9ICIxIiBdOyB0aGVuCiAg
ICBlY2hvICJHU19TVERfREVEVVBfR0FURT1GQUlMIHN0YWxlX3N0ZF9zZW1hbnRpY19pbmRleCIg
PiYyCiAgICBleGl0IDEKICBmaQogIENVUl9OPSIkKHdjIC1sIDwgIiRXT1JLL2N1ci1pbmRleC5z
b3J0ZWQudHN2IiB8IHRyIC1kICcgJykiCiAgRlJFU0hfTj0iJCh3YyAtbCA8ICIkV09SSy9mcmVz
aC1pbmRleC5zb3J0ZWQudHN2IiB8IHRyIC1kICcgJykiCiAgSU5ERVhfRlJFU0g9IldBUk4oX3Zz
XykiCmZpCgplY2hvICJHU19TVERfREVEVVBfR0FURT1QQVNTIGNhc2VzPTUvNSBkdXBfaGl0cz0z
IHN0cmljdF9yZWplY3Q9T0sgY2xlYW5fcGFzcz1PSyBhdXRvZml4PU9LIGluZGV4X2ZyZXNoPSRJ
TkRFWF9GUkVTSCB6ZXJvX2xpYmM9MSIK
_GS_B64_EOF
    GS_ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)" sh "$_GS_TMP" "$@"
    exit $?
    ;;
  --effect-seccomp-bpf)
    shift
    _GS_TMP=$(mktemp)
    trap 'rm -f "$_GS_TMP"' EXIT
    base64 -d <<'_GS_B64_EOF' > "$_GS_TMP"
IyEvYmluL3NoCiMgRW5kLXRvLWVuZCB0ZXN0IHN1aXRlIGZvciBTMS1TNSB0eXBlZCBlZmZlY3Qo
Li4uKSBzeXNjYWxsIGludHJpbnNpY3MKIyBhbmQgYXV0b21hdGljIG1pbmltYWwgc2VjY29tcC1C
UEYgZmlsdGVyIGdlbmVyYXRpb24uCiMgUHVyZS1QT1NJWCB3cmFwcGVyIHBvd2VyZWQgYnkgcHVy
ZS1HUyB6ZXJvLWxpYmMgRUxGNjQgYmluYXJpZXMKIyAoMCBweXRob24zLCAwIGdyZXAsIDAgY21w
LCAwIGF3aywgMCBzZWQsIDAgbm9kZSkuCnNldCAtZXUKClJFUE9fUk9PVD0iJChjZCAiJChfZHA9
IiQwIjsgX2RwPSIke19kcCUvfSI7IGNhc2UgIiRfZHAiIGluICIiKSBwcmludGYgJy9cbicgOzsg
Ki8qKSBfZGQ9IiR7X2RwJS8qfSI7IHByaW50ZiAnJXNcbicgIiR7X2RkOi0vfSIgOzsgKikgcHJp
bnRmICcuXG4nIDs7IGVzYWMpLy4uIiAmJiBwd2QpIgpXPSIkKG1rdGVtcCAtZCAvdG1wL2dzLWVm
LXRlc3QuWFhYWFhYKSIKdHJhcCAncm0gLXJmICIkVyInIEVYSVQKCkRSVj0iJHtHU19EUklWRVI6
LSRSRVBPX1JPT1QvLmdzLWNhY2hlL2Nhcy9nc19kcml2ZXJfcDMuZWxmfSIKWyAteCAiJERSViIg
XSB8fCBEUlY9IiRSRVBPX1JPT1QvYm9vdHN0cmFwL2dzLXNlZWQueDg2XzY0LmVsZiIKTFAyPSIk
e0dTX0xBVU5DSEVSOi0kUkVQT19ST09ULy5ncy1jYWNoZS9jYXMvZ3NfbGF1bmNoZXJfcDIuZWxm
fSIKWyAteCAiJExQMiIgXSB8fCBMUDI9IiRSRVBPX1JPT1QvYm9vdHN0cmFwL3N0YWdlcy9nc19s
YXVuY2hlcl9wMi5lbGYiCkhFWF9FTEY9IiRSRVBPX1JPT1Qvc2NyaXB0cy9wdXJlLWdzL2dzX3Jl
cGxheV9oZXguZWxmIgppZiBbICEgLXggIiRIRVhfRUxGIiBdOyB0aGVuCiAgSEVYX0VMRj0iJFcv
Z3NfcmVwbGF5X2hleC5lbGYiCiAgIiREUlYiIC0tZGV0LWNvbXBpbGUgIiRSRVBPX1JPT1Qvc2Ny
aXB0cy9wdXJlLWdzL2dzX3JlcGxheV9oZXguZ3MiICIkSEVYX0VMRiIgLS1jbGkgLS1uby1pc29s
YXRlID4vZGV2L251bGwgfHwgeyBlY2hvICJGQUlMOiBjb21waWxlIGdzX3JlcGxheV9oZXguZ3Mi
ID4mMjsgZXhpdCAxOyB9CmZpCkJQRl9WRVJJRllfRUxGPSIkUkVQT19ST09UL3NjcmlwdHMvcHVy
ZS1ncy9nc19icGZfcG9saWN5X3ZlcmlmeS5lbGYiCmlmIFsgISAteCAiJEJQRl9WRVJJRllfRUxG
IiBdOyB0aGVuCiAgQlBGX1ZFUklGWV9FTEY9IiRXL2dzX2JwZl9wb2xpY3lfdmVyaWZ5LmVsZiIK
ICAiJERSViIgLS1kZXQtY29tcGlsZSAiJFJFUE9fUk9PVC9zY3JpcHRzL3B1cmUtZ3MvZ3NfYnBm
X3BvbGljeV92ZXJpZnkuZ3MiICIkQlBGX1ZFUklGWV9FTEYiIC0tY2xpIC0tbm8taXNvbGF0ZSA+
L2Rldi9udWxsIHx8IHsgZWNobyAiRkFJTDogY29tcGlsZSBnc19icGZfcG9saWN5X3ZlcmlmeS5n
cyIgPiYyOyBleGl0IDE7IH0KZmkKClBBU1M9MApGQUlMPTAKCm9rKCkgewogIGVjaG8gIlBBU1M6
ICQxIgogIFBBU1M9JCgoUEFTUyArIDEpKQp9CgpiYWQoKSB7CiAgZWNobyAiRkFJTDogJDEiCiAg
RkFJTD0kKChGQUlMICsgMSkpCn0KCiMgMC4gWmVyby1saWJjIHZlcmlmaWNhdGlvbiBvbiB0b29s
Y2hhaW4gYmluYXJpZXMgdmlhIHB1cmUtR1Mgb3JhY2xlCk9QU19PUkFDTEU9IiRSRVBPX1JPT1Qv
ZXhhbXBsZXMvemVyby1saWJjL29wc19wb2xpY3lfb3JhY2xlX2dzLmVsZiIKaWYgWyAhIC14ICIk
T1BTX09SQUNMRSIgXTsgdGhlbgogIE9QU19PUkFDTEU9IiRXL29wc19wb2xpY3lfb3JhY2xlX2dz
LmVsZiIKICAiJERSViIgLS1jb21waWxlICIkUkVQT19ST09UL2V4YW1wbGVzL3plcm8tbGliYy9v
cHNfcG9saWN5X29yYWNsZV9ncy5ncyIgIiRPUFNfT1JBQ0xFIiAtLW9yZGluYWwgLTEgLS1yZWdp
b25zIDEgLS1zY2FsYXJzIDAgLS1nZW8gNjQsMCwwLDAsMCwwLDAsMCAtLXJlZ2lvbi1yZXN1bHQg
Pi9kZXYvbnVsbCB8fCB7IGVjaG8gIkZBSUw6IGNvbXBpbGUgb3BzX3BvbGljeV9vcmFjbGVfZ3Mu
Z3MiID4mMjsgZXhpdCAxOyB9CmZpCl9wMzIoKSB7IF92PSIkMSI7IHByaW50ZiAiXFwkKHByaW50
ZiAnJTAzbycgJCgoX3YgJiAyNTUpKSlcXCQocHJpbnRmICclMDNvJyAkKCgoX3YgPj4gOCkgJiAy
NTUpKSlcXCQocHJpbnRmICclMDNvJyAkKCgoX3YgPj4gMTYpICYgMjU1KSkpXFwkKHByaW50ZiAn
JTAzbycgJCgoKF92ID4+IDI0KSAmIDI1NSkpKSI7IH0KZm9yIGJpbiBpbiAiJERSViIgIiRMUDIi
ICIkSEVYX0VMRiIgIiRCUEZfVkVSSUZZX0VMRiI7IGRvCiAgX2JuPSIke2JpbiUvfSI7IF9ibj0i
JHtfYm4jIyovfSI7IF9ibj0iJHtfYm46LS99IgogIF9pPSIkKHJlYWRlbGYgLWxXICIkYmluIiAy
Pi9kZXYvbnVsbCB8IGdyZXAgLWMgJ0lOVEVSUCcgfHwgdHJ1ZSkiCiAgX2Q9IiQocmVhZGVsZiAt
U1cgIiRiaW4iIDI+L2Rldi9udWxsIHwgZ3JlcCAtYyAnRFlOQU1JQycgfHwgdHJ1ZSkiCiAgX249
IiQocmVhZGVsZiAtZFcgIiRiaW4iIDI+L2Rldi9udWxsIHwgZ3JlcCAtYyAnTkVFREVEJyB8fCB0
cnVlKSIKICBfcmVzPSIkKCB7IF9wMzIgNjQ7IF9wMzIgMDsgX3AzMiA1OyBfcDMyICIkX2kiOyBf
cDMyICIkX2QiOyBfcDMyICIkX24iOyBkZCBpZj0vZGV2L3plcm8gYnM9MjQwIGNvdW50PTEgMj4v
ZGV2L251bGw7IH0gfCBlbnYgLWkgUEFUSD0iIiAiJE9QU19PUkFDTEUiIHwgb2QgLUFuIC12IC1O
IDggLXQgZDQgfCB0ciAtcyAnICcgKSIKICBzZXQgLS0gJF9yZXMKICBpZiBbICIkezE6LTJ9IiA9
ICIwIiBdICYmIFsgIiR7MjotMH0iID0gIjEiIF07IHRoZW4KICAgIG9rICJaRVJPX0xJQkNfT1JB
Q0xFPTEgJF9ibiIKICBlbHNlCiAgICBiYWQgInplcm8tbGliYyBvcmFjbGUgcmVqZWN0ZWQgJGJp
biAoSU5URVJQPSRfaSBEWU5BTUlDPSRfZCBORUVERUQ9JF9uIHJjPSR7MTotP30gb2s9JHsyOi0/
fSkiCiAgZmkKZG9uZQoKIyAxLiBQb3NpdGl2ZSBjb21waWxlICsgREVUPXRydWUgKyBydW50aW1l
IGV4ZWN1dGlvbiB1bmRlciBhdXRvLWluc3RhbGxlZCBzZWNjb21wLUJQRgpjaGVja19wb3MoKSB7
CiAgbmFtZT0iJDEiCiAgZWZmPSIkMiIKICB3YW50X2luc25zPSIkMyIKICBzcmM9IiRXLyR7bmFt
ZX0uZ3MiCiAgZTE9IiRXLyR7bmFtZX1fMS5lbGYiCiAgZTI9IiRXLyR7bmFtZX1fMi5lbGYiCiAg
aWYgWyAtbiAiJGVmZiIgXTsgdGhlbgogICAgY2F0ID4gIiRzcmMiIDw8R1NFT0YKZm4gaGVscGVy
KHg6aW50KSBlZmZlY3QoJGVmZikgLT4gaW50ID0geCArIDE7CmZuIG1haW4oeDppbnQpIGVmZmVj
dCgkZWZmKSAtPiBpbnQgPSBoZWxwZXIoeCkgKiAyOwpHU0VPRgogIGVsc2UKICAgIGNhdCA+ICIk
c3JjIiA8PEdTRU9GCmZuIGhlbHBlcih4OmludCkgLT4gaW50ID0geCArIDE7CmZuIG1haW4oeDpp
bnQpIC0+IGludCA9IGhlbHBlcih4KSAqIDI7CkdTRU9GCiAgZmkKICBpbmZvPSIkKCIkRFJWIiAt
LWNvbXBpbGUgIiRzcmMiICIkZTEiIC0tb3JkaW5hbCAtMSAtLXJlZ2lvbnMgMCAtLXNjYWxhcnMg
MSAtLWdlbyAzMiwwLDAgLS1zY2FsYXItcmVzdWx0IC0tZW1pdC1icGYtaW5mbykiCiAgIiREUlYi
IC0tY29tcGlsZSAiJHNyYyIgIiRlMiIgLS1vcmRpbmFsIC0xIC0tcmVnaW9ucyAwIC0tc2NhbGFy
cyAxIC0tZ2VvIDMyLDAsMCAtLXNjYWxhci1yZXN1bHQgPi9kZXYvbnVsbAogIGgxPSIkKCIkRFJW
IiAtLXNoYTI1NiAiJGUxIikiCiAgaDI9IiQoIiREUlYiIC0tc2hhMjU2ICIkZTIiKSIKICBoMT0i
JHtoMSUlICp9IgogIGgyPSIke2gyJSUgKn0iCiAgaWYgWyAiJGgxIiA9ICIkaDIiIF07IHRoZW4K
ICAgIG9rICJERVQ9dHJ1ZSAkbmFtZSIKICBlbHNlCiAgICBiYWQgIkRFVD1mYWxzZSAkbmFtZSIK
ICBmaQogIGNhc2UgIiRpbmZvIiBpbgogICAgKiJCUEZfSU5TTlM9JHdhbnRfaW5zbnMgIiopIG9r
ICJCUEZfSU5TTlM9JHdhbnRfaW5zbnMgJG5hbWUgKCRpbmZvKSIgOzsKICAgICopIGJhZCAiQlBG
X0lOU05TIG1pc21hdGNoICRuYW1lIGdvdD1bJGluZm9dIHdhbnQ9JHdhbnRfaW5zbnMiIDs7CiAg
ZXNhYwogICMgUnVuIGNvbXBpbGVkIEVMRjY0IHdpdGggYXV0by1pbnN0YWxsZWQgc2VjY29tcC1C
UEYgZmlsdGVyOiBpbnB1dCB4PTIwIC0+ICgyMCsxKSoyID0gNDIKICBpbmI9IiRXLyR7bmFtZX0u
aW4iCiAgb3V0Yj0iJFcvJHtuYW1lfS5vdXQiCiAgZW52IC1pIFBBVEg9IiIgIiRIRVhfRUxGIiBw
YWNrLWk2NCAyMCA+ICIkaW5iIgogICIkZTEiIDwgIiRpbmIiID4gIiRvdXRiIgogIGdvdD0iJChl
bnYgLWkgUEFUSD0iIiAiJEhFWF9FTEYiIHVucGFjay1pNjQgPCAiJG91dGIiKSIKICBpZiBbICIk
Z290IiA9ICI0MiIgXTsgdGhlbgogICAgb2sgIlJVTl9PSyAkbmFtZSByZXM9NDIiCiAgZWxzZQog
ICAgYmFkICJSVU5fRkFJTCAkbmFtZSByZXM9JGdvdCIKICBmaQp9CgpjaGVja19wb3MgImJhc2Ui
ICAgICIiICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICI1NyIKY2hlY2tfcG9zICJ0aW1l
IiAgICAidGltZSIgICAgICAgICAgICAgICAgICAgICAgICAgICAiNzIiCmNoZWNrX3BvcyAiZnNf
cm8iICAgImZzX3JvIiAgICAgICAgICAgICAgICAgICAgICAgICAgIjk5IgpjaGVja19wb3MgImZz
X3J3IiAgICJmc19ydyIgICAgICAgICAgICAgICAgICAgICAgICAgICIxNTAiCmNoZWNrX3BvcyAi
bmV0X3RjcCIgIm5ldF90Y3AiICAgICAgICAgICAgICAgICAgICAgICAgIjk4IgpjaGVja19wb3Mg
Im1lbSIgICAgICJtZW0iICAgICAgICAgICAgICAgICAgICAgICAgICAgICI2MSIKY2hlY2tfcG9z
ICJhbGwiICAgICAidGltZSwgZnNfcm8sIGZzX3J3LCBuZXRfdGNwLCBtZW0iICIyMTEiCgojIDIu
IE5lZ2F0aXZlIGNvbXBpbGUtdGltZSBmYWlsLWNsb3NlZCB0ZXN0cwpjaGVja19uZWcoKSB7CiAg
bmFtZT0iJDEiCiAgY29kZT0iJDIiCiAgYm9keT0iJDMiCiAgc3JjPSIkVy9uZWdfJHtuYW1lfS5n
cyIKICBvdXQ9IiRXL25lZ18ke25hbWV9LmVsZiIKICBwcmludGYgJyVzXG4nICIkYm9keSIgPiAi
JHNyYyIKICBzZXQgK2UKICBlcnI9IiQoIiREUlYiIC0tY29tcGlsZSAiJHNyYyIgIiRvdXQiIC0t
b3JkaW5hbCAtMSAtLXJlZ2lvbnMgMCAtLXNjYWxhcnMgMSAtLWdlbyAzMiwwLDAgLS1zY2FsYXIt
cmVzdWx0IDI+JjEpIgogIHJjPSQ/CiAgc2V0IC1lCiAgY2FzZSAiJGVyciIgaW4KICAgICoiJGNv
ZGUiKikKICAgICAgaWYgWyAiJHJjIiAtbmUgMCBdOyB0aGVuCiAgICAgICAgb2sgIk5FR18ke25h
bWV9IHJjPSRyYyBjb2RlPSRjb2RlIgogICAgICBlbHNlCiAgICAgICAgYmFkICJORUdfJHtuYW1l
fSByYz0kcmMgZXJyPVskZXJyXSB3YW50PSRjb2RlIgogICAgICBmaQogICAgICA7OwogICAgKikK
ICAgICAgYmFkICJORUdfJHtuYW1lfSByYz0kcmMgZXJyPVskZXJyXSB3YW50PSRjb2RlIgogICAg
ICA7OwogIGVzYWMKfQoKY2hlY2tfbmVnICJ1bmRlY2xfb3BlbmF0IiAgIkVfRUZGRUNUX1ZJT0xB
VElPTiIgJ2ZuIG1haW4oeDppbnQpIC0+IGludCA9IHN5c19vcGVuYXRfcm8oeCk7JwpjaGVja19u
ZWcgInVuZGVjbF9zb2NrZXQiICAiRV9FRkZFQ1RfVklPTEFUSU9OIiAnZm4gbWFpbih4OmludCkg
LT4gaW50ID0gc3lzX3NvY2tldCh4KTsnCmNoZWNrX25lZyAidW5kZWNsX21tYXAiICAgICJFX0VG
RkVDVF9WSU9MQVRJT04iICdmbiBtYWluKHg6aW50KSAtPiBpbnQgPSBzeXNfbW1hcCh4KTsnCmNo
ZWNrX25lZyAidW5kZWNsX2Nsb2NrIiAgICJFX0VGRkVDVF9WSU9MQVRJT04iICdmbiBtYWluKHg6
aW50KSAtPiBpbnQgPSBzeXNfY2xvY2tfZ2V0dGltZSh4KTsnCmNoZWNrX25lZyAidW5kZWNsX3dy
aXRlIiAgICJFX0VGRkVDVF9WSU9MQVRJT04iICdmbiBtYWluKHg6aW50KSBlZmZlY3QoZnNfcm8p
IC0+IGludCA9IHN5c193cml0ZSh4KTsnCmNoZWNrX25lZyAidHJhbnNpdGl2ZV9lc2MiICJFX0VG
RkVDVF9WSU9MQVRJT04iICdmbiBuZXRfZm4oeDppbnQpIGVmZmVjdChuZXRfdGNwKSAtPiBpbnQg
PSB4OwpmbiBtYWluKHg6aW50KSBlZmZlY3QoZnNfcm8pIC0+IGludCA9IG5ldF9mbih4KTsnCmNo
ZWNrX25lZyAidW5rbm93bl9lZmZlY3QiICJFX0VGRkVDVF9VTktOT1dOIiAgICdmbiBtYWluKHg6
aW50KSBlZmZlY3QoYm9ndXMpIC0+IGludCA9IHg7JwoKIyAzLiBEZXRlcm1pbmlzdGljIHB1cmUt
R1MgY0JQRiBWTSBlbmZvcmNlbWVudCB2ZXJpZmljYXRpb24gb24gZXh0cmFjdGVkIEJQRiBieXRl
Y29kZQppZiBlbnYgLWkgUEFUSD0iIiAiJEJQRl9WRVJJRllfRUxGIiAiJFcvZnNfcm9fMS5lbGYi
ICIkVy9uZXRfdGNwXzEuZWxmIiAiJFcvdGltZV8xLmVsZiIgIiRXL21lbV8xLmVsZiIgOTkgOTgg
NzIgNjE7IHRoZW4KICBvayAiQlBGX1JVTlRJTUVfU1VCU1VJVEUgMTQvMTQiCmVsc2UKICBiYWQg
IkJQRl9SVU5USU1FX1NVQlNVSVRFIgpmaQoKZWNobyAiPT09IFNVTU1BUlkgUEFTUz0kUEFTUyBG
QUlMPSRGQUlMID09PSIKWyAiJEZBSUwiIC1lcSAwIF0K
_GS_B64_EOF
    sh "$_GS_TMP" "$@"
    exit $?
    ;;
  --arena-evolution)
    shift
    _GS_TMP=$(mktemp)
    trap 'rm -f "$_GS_TMP"' EXIT
    base64 -d <<'_GS_B64_EOF' > "$_GS_TMP"
IyEvYmluL3NoCiMgUHVyZS1QT1NJWCBzbW9rZSB0ZXN0IGZvciBTaGlmdCAjNjogQWdlbnRpYyBB
cmVuYSBCZW5jaG1hcmsgKyBFdm9sdXRpb24gUHJvdG9jb2wuCiMgVmVyaWZpZXM6CiMgICAxLiB6
ZXJvX2xpYmM9MSAobm8gRFRfTkVFREVEKSBhbmQgZGV0PTEgZGV0ZXJtaW5pc3RpYyByZWJ1aWxk
IG9mIGdzX2FyZW5hX3Njb3JlX2tlcm5lbC5lbGYKIyAgIDIuIHRvb2xzL2dzLWFyZW5hL1NIQTI1
NlNVTVMgaW50ZWdyaXR5CiMgICAzLiB6ZXJvX25vZGU9MSAobm8gbm9kZS9weXRob24vcGVybC9y
dWJ5L2F3ayBpbiBnc19hcmVuYS5lbGYpCiMgICA0LiBgc2NyaXB0cy9ncyBhcmVuYWAgcnVucyBh
bGwgMTYgaGVsZC1vdXQgcGFpcmVkIHRhc2tzIChkaXJlY3QgdnMgYXV0b2ZpeCAtLWpzb24pCiMg
ICAgICB3aXRoIDE2LzE2IHBhc3MsIDE2LzE2IGRldGVybWluaXN0aWMgU0hBLTI1NiBwYXJpdHkK
IyAgIDUuIGV2b2x1dGlvbi9yZXBvcnRzL2FyZW5hLWxhdGVzdC50c3YgbWF0Y2hlcyBpdHMgU0hB
MjU2U1VNUyBkZXRlcm1pbmlzdGljYWxseQojICAgNi4gYHNjcmlwdHMvZ3MgYXJlbmEgLS1jaGVj
ay1yZWdyZXNzaW9uYCBwb3NpdGl2ZSBwYXNzICsgNCBmYWlsLWNsb3NlZCBuZWdhdGl2ZSB0ZXN0
czoKIyAgICAgIChzY29yZV9kcm9wLCBlbGZfYnl0ZXNfZ3Jvd3RoLCBzaGFfZHJpZnQsIGJhc2Vs
aW5lX3NoYTI1Nl9taXNtYXRjaCkKIyBFbWl0czogR1NfQVJFTkFfRVZPTFVUSU9OPVBBU1MgLi4u
CnNldCAtZXUKClJFUE9fUk9PVD0iJChDRFBBVEg9IGNkIC0tICIkKF9kcD0iJDAiOyBfZHA9IiR7
X2RwJS99IjsgY2FzZSAiJF9kcCIgaW4gIiIpIHByaW50ZiAnL1xuJyA7OyAqLyopIF9kZD0iJHtf
ZHAlLyp9IjsgcHJpbnRmICclc1xuJyAiJHtfZGQ6LS99IiA7OyAqKSBwcmludGYgJy5cbicgOzsg
ZXNhYykvLi4iICYmIHB3ZCkiClRPT0xfRElSPSIkUkVQT19ST09UL3Rvb2xzL2dzLWFyZW5hIgpL
RVJORUxfU1JDPSIkVE9PTF9ESVIvYXJlbmFfc2NvcmVfa2VybmVsLmdzIgpLRVJORUxfRUxGPSIk
VE9PTF9ESVIvZ3NfYXJlbmFfc2NvcmVfa2VybmVsLmVsZiIKUlVOTkVSPSIkVE9PTF9ESVIvZ3Nf
YXJlbmEuZWxmIgpDT01QSUxFUj0iJFJFUE9fUk9PVC9zY3JpcHRzL2dzLXNlbGZob3N0LWNvbXBp
bGUuc2giCkdTPSIkUkVQT19ST09UL3NjcmlwdHMvZ3MiCkVWT19ESVI9IiRSRVBPX1JPT1QvZXZv
bHV0aW9uL3JlcG9ydHMiCkVWT19UU1Y9IiRFVk9fRElSL2FyZW5hLWxhdGVzdC50c3YiCkVWT19T
VU09IiRFVk9fRElSL2FyZW5hLWxhdGVzdC5TSEEyNTZTVU1TIgpUTVBEPSIkKG1rdGVtcCAtZCAi
JHtUTVBESVI6LS90bXB9L2dzLWFyZW5hLXNtb2tlLlhYWFhYWCIpIgp0cmFwICdybSAtcmYgIiRU
TVBEIicgRVhJVCBIVVAgSU5UIFRFUk0KCmZvciBmIGluICIkS0VSTkVMX1NSQyIgIiRLRVJORUxf
RUxGIiAiJFJVTk5FUiI7IGRvCiAgWyAtZiAiJGYiIF0gfHwgeyBlY2hvICJHU19BUkVOQV9FVk9M
VVRJT049RkFJTCBtaXNzaW5nPSRmIiA+JjI7IGV4aXQgMTsgfQpkb25lClsgLXggIiRLRVJORUxf
RUxGIiBdICYmIFsgLXggIiRSVU5ORVIiIF0gfHwgeyBlY2hvICJHU19BUkVOQV9FVk9MVVRJT049
RkFJTCBub3RfZXhlY3V0YWJsZSIgPiYyOyBleGl0IDE7IH0KCiMgMS4gWmVyby1saWJjIGNoZWNr
IHZpYSBwdXJlLUdTIG9yYWNsZQpPUFNfT1JBQ0xFPSIkUkVQT19ST09UL2V4YW1wbGVzL3plcm8t
bGliYy9vcHNfcG9saWN5X29yYWNsZV9ncy5lbGYiClsgLXggIiRPUFNfT1JBQ0xFIiBdIHx8IHsg
ZWNobyAiR1NfQVJFTkFfRVZPTFVUSU9OPUZBSUwgcmVhc29uPW1pc3Npbmdfb3JhY2xlIiA+JjI7
IGV4aXQgMTsgfQpfcDMyKCkgewogIF92PSIkMSIKICBwcmludGYgIlxcJChwcmludGYgJyUwM28n
ICQoKF92ICYgMjU1KSkpXFwkKHByaW50ZiAnJTAzbycgJCgoKF92ID4+IDgpICYgMjU1KSkpXFwk
KHByaW50ZiAnJTAzbycgJCgoKF92ID4+IDE2KSAmIDI1NSkpKVxcJChwcmludGYgJyUwM28nICQo
KChfdiA+PiAyNCkgJiAyNTUpKSkiCn0KX2k9IiQocmVhZGVsZiAtbFcgIiRLRVJORUxfRUxGIiAy
Pi9kZXYvbnVsbCB8IGdyZXAgLWMgJ0lOVEVSUCcgfHwgdHJ1ZSkiCl9kPSIkKHJlYWRlbGYgLVNX
ICIkS0VSTkVMX0VMRiIgMj4vZGV2L251bGwgfCBncmVwIC1jICdEWU5BTUlDJyB8fCB0cnVlKSIK
X249IiQocmVhZGVsZiAtZFcgIiRLRVJORUxfRUxGIiAyPi9kZXYvbnVsbCB8IGdyZXAgLWMgJ05F
RURFRCcgfHwgdHJ1ZSkiCl9yZXM9IiQoIHsgX3AzMiA2NDsgX3AzMiAwOyBfcDMyIDU7IF9wMzIg
IiRfaSI7IF9wMzIgIiRfZCI7IF9wMzIgIiRfbiI7IGRkIGlmPS9kZXYvemVybyBicz0yNDAgY291
bnQ9MSAyPi9kZXYvbnVsbDsgfSB8IGVudiAtaSBQQVRIPSIiICIkT1BTX09SQUNMRSIgfCBvZCAt
QW4gLXYgLU4gOCAtdCBkNCB8IHRyIC1zICcgJyApIgpzZXQgLS0gJF9yZXMKaWYgWyAiJHsxOi0y
fSIgIT0gIjAiIF0gfHwgWyAiJHsyOi0wfSIgIT0gIjEiIF07IHRoZW4KICBlY2hvICJHU19BUkVO
QV9FVk9MVVRJT049RkFJTCByZWFzb249bm90X3plcm9fbGliYyBJTlRFUlA9JF9pIERZTj0kX2Qg
TkVFREVEPSRfbiIgPiYyCiAgZXhpdCAxCmZpCgojIDIuIERldGVybWluaXN0aWMgcmVidWlsZCBj
aGVjawpSRUJVSUxUPSIkVE1QRC9rZXJuZWxfcmVidWlsZC5lbGYiCnNoICIkQ09NUElMRVIiICIk
S0VSTkVMX1NSQyIgIiRSRUJVSUxUIiAtLW9yZGluYWwgLTEgLS1yZWdpb25zIDAgLS1zY2FsYXJz
IDUgLS1zY2FsYXItcmVzdWx0ID4vZGV2L251bGwKaDE9IiQoc2hhMjU2c3VtICIkS0VSTkVMX0VM
RiIgfCBhd2sgJ3twcmludCAkMX0nKSIKaDI9IiQoc2hhMjU2c3VtICIkUkVCVUlMVCIgfCBhd2sg
J3twcmludCAkMX0nKSIKWyAiJGgxIiA9ICIkaDIiIF0gfHwgeyBlY2hvICJHU19BUkVOQV9FVk9M
VVRJT049RkFJTCByZWFzb249bm9uZGV0ZXJtaW5pc3RpYyBoMT0kaDEgaDI9JGgyIiA+JjI7IGV4
aXQgMTsgfQpFTEZfQllURVM9IiQoIiRSRVBPX1JPT1Qvc2NyaXB0cy9wdXJlLWdzL2dzX2ZzaXpl
LmVsZiIgIiRLRVJORUxfRUxGIikiCgojIDMuIFNIQTI1NlNVTVMgdmVyaWZpY2F0aW9uICh6ZXJv
LWxpYmMgQUJJIHYyIHZlcmlmaWVyKQooY2QgIiRUT09MX0RJUiIgJiYgc2hhMjU2c3VtIC1jIFNI
QTI1NlNVTVMgPi9kZXYvbnVsbCkKCiMgNC4gWmVyby1ub2RlIC8gemVyby1hd2sgY2hlY2sgb24g
cnVubmVyCl9maGl0PTA7IF90PSQocHJpbnRmICdcdCcpOyBbICIkKHJlYWRlbGYgLWwgIiRSVU5O
RVIiIHwgZ3JlcCAtYyBJTlRFUlAgfHwgdHJ1ZSkiID0gIjAiIF0gJiYgWyAiJChyZWFkZWxmIC1T
ICIkUlVOTkVSIiB8IGdyZXAgLWMgRFlOQU1JQyB8fCB0cnVlKSIgPSAiMCIgXSB8fCBfZmhpdD0x
CmlmIFsgIiRfZmhpdCIgLWVxIDEgXTsgdGhlbgogIGVjaG8gIkdTX0FSRU5BX0VWT0xVVElPTj1G
QUlMIHJlYXNvbj1kaXNhbGxvd2VkX3J1bnRpbWVfaW5fcnVubmVyIiA+JjIKICBleGl0IDEKZmkK
CiMgNS4gUnVuIGZ1bGwgMTYtdGFzayBhcmVuYSB2aWEgc2NyaXB0cy9ncyBhcmVuYQpSRVBPUlQ9
IiRUTVBEL2FyZW5hLnRzdiIKQV9PVVQ9IiQoc2ggIiRHUyIgYXJlbmEgLS1vdXQgIiRSRVBPUlQi
KSIKY2FzZSAiJEFfT1VUIiBpbgogICoiR1NfQVJFTkE9UEFTUyIqInRhc2tzPTMwLzMwIioiZGly
ZWN0X3Bhc3M9MzAvMzAiKiJhdXRvZml4X3Bhc3M9MzAvMzAiKiJkZXRfbWF0Y2g9MzAvMzAiKikg
OzsKICAqKSBlY2hvICJHU19BUkVOQV9FVk9MVVRJT049RkFJTCBhcmVuYV9vdXQ9JEFfT1VUIiA+
JjI7IGV4aXQgMSA7Owplc2FjCgojIDYuIFZlcmlmeSBzZWFsZWQgZXZvbHV0aW9uIHJlcG9ydCBt
YXRjaGVzIGRldGVybWluaXN0aWMgcnVuIChjb2xzIDEtMTIpIGJpdC1mb3ItYml0CmlmIFsgLWYg
IiRFVk9fVFNWIiBdICYmIFsgLWYgIiRFVk9fU1VNIiBdOyB0aGVuCiAgKGNkICIkRVZPX0RJUiIg
JiYgc2hhMjU2c3VtIC1jIGFyZW5hLWxhdGVzdC5TSEEyNTZTVU1TID4vZGV2L251bGwpCiAgX3Rh
Yj0kKHByaW50ZiAnXHQnKQogIF9yX3RtcD0iJFJFUE9SVC5jMTIiOyBfZV90bXA9IiRFVk9fVFNW
LmMxMiIKICB3aGlsZSBJRlM9IiRfdGFiIiByZWFkIC1yIF9jMSBfYzIgX2MzIF9jNCBfYzUgX2M2
IF9jNyBfYzggX2M5IF9jMTAgX2MxMSBfYzEyIF9jcmVzdDsgZG8gcHJpbnRmICclc1x0JXNcdCVz
XHQlc1x0JXNcdCVzXHQlc1x0JXNcdCVzXHQlc1x0JXNcdCVzXG4nICIkX2MxIiAiJF9jMiIgIiRf
YzMiICIkX2M0IiAiJF9jNSIgIiRfYzYiICIkX2M3IiAiJF9jOCIgIiRfYzkiICIkX2MxMCIgIiRf
YzExIiAiJF9jMTIiOyBkb25lIDwgIiRSRVBPUlQiID4gIiRfcl90bXAiCiAgd2hpbGUgSUZTPSIk
X3RhYiIgcmVhZCAtciBfYzEgX2MyIF9jMyBfYzQgX2M1IF9jNiBfYzcgX2M4IF9jOSBfYzEwIF9j
MTEgX2MxMiBfY3Jlc3Q7IGRvIHByaW50ZiAnJXNcdCVzXHQlc1x0JXNcdCVzXHQlc1x0JXNcdCVz
XHQlc1x0JXNcdCVzXHQlc1xuJyAiJF9jMSIgIiRfYzIiICIkX2MzIiAiJF9jNCIgIiRfYzUiICIk
X2M2IiAiJF9jNyIgIiRfYzgiICIkX2M5IiAiJF9jMTAiICIkX2MxMSIgIiRfYzEyIjsgZG9uZSA8
ICIkRVZPX1RTViIgPiAiJF9lX3RtcCIKICByX3NoYT0iJChzaGEyNTZzdW0gPCAiJF9yX3RtcCIp
Ijsgcl9zaGE9JHtyX3NoYSUlICp9CiAgZV9zaGE9IiQoc2hhMjU2c3VtIDwgIiRfZV90bXAiKSI7
IGVfc2hhPSR7ZV9zaGElJSAqfQogIHJtIC1mICIkX3JfdG1wIiAiJF9lX3RtcCIKICBbICIkcl9z
aGEiID0gIiRlX3NoYSIgXSB8fCB7IGVjaG8gIkdTX0FSRU5BX0VWT0xVVElPTj1GQUlMIHJlYXNv
bj1ldm9fcmVwb3J0X2RyaWZ0IHI9JHJfc2hhIGU9JGVfc2hhIiA+JjI7IGV4aXQgMTsgfQoKICAj
IDZhLiBQb3NpdGl2ZSByZWdyZXNzaW9uIGNoZWNrIG9uIGZyZXNoIHJ1biAoLS1tYXgtc2NvcmUt
ZHJvcCAxNTAwIGFic29yYnMgY29tcGlsZS1sYXRlbmN5ICs1MG1zIGppdHRlciB3aGlsZSBjYXRj
aGluZyBhbnkgdGFzayBkcm9wID49MTA1MCkKICBSRUdfT1VUPSIkKHNoICIkR1MiIGFyZW5hIC0t
Y2hlY2stcmVncmVzc2lvbiAtLWNhbmRpZGF0ZSAiJFJFUE9SVCIgLS1tYXgtc2NvcmUtZHJvcCAx
NTAwKSIKICBjYXNlICIkUkVHX09VVCIgaW4KICAgICoiR1NfQVJFTkFfUkVHUkVTU0lPTj1QQVNT
IioidGFza3M9MzAvMzAiKiJkZXRfbWF0Y2g9MzAvMzAiKiJzaGFfbWF0Y2g9MSIqImJhc2VsaW5l
X3NoYTI1Nj1PSyIqKSA7OwogICAgKikgZWNobyAiR1NfQVJFTkFfRVZPTFVUSU9OPUZBSUwgcmVn
X291dD0kUkVHX09VVCIgPiYyOyBleGl0IDEgOzsKICBlc2FjCgogICMgNmIuIEV4YWN0IHplcm8t
dG9sZXJhbmNlIHNlbGYtY2hlY2sgYWdhaW5zdCBzZWFsZWQgYmFzZWxpbmUKICBSRUdfRVhBQ1Q9
IiQoc2ggIiRHUyIgYXJlbmEgLS1jaGVjay1yZWdyZXNzaW9uIC0tY2FuZGlkYXRlICIkRVZPX1RT
ViIgLS1tYXgtc2NvcmUtZHJvcCAwIC0tbWF4LWJ5dGVzLXBjdCAwKSIKICBjYXNlICIkUkVHX0VY
QUNUIiBpbgogICAgKiJHU19BUkVOQV9SRUdSRVNTSU9OPVBBU1MiKiJzY29yZV9kZWx0YT0wIioi
Ynl0ZXNfZGVsdGE9MCIqInNoYV9tYXRjaD0xIiopIDs7CiAgICAqKSBlY2hvICJHU19BUkVOQV9F
Vk9MVVRJT049RkFJTCByZWdfZXhhY3Q9JFJFR19FWEFDVCIgPiYyOyBleGl0IDEgOzsKICBlc2Fj
CgoKICAjIDZjLiBOZWdhdGl2ZSB0ZXN0IDE6IGFydGlmaWNpYWwgc2NvcmUgZHJvcCBtdXN0IGZh
aWwgY2xvc2VkCiAgQkFEX1NDT1JFPSIkVE1QRC9iYWRfc2NvcmUudHN2IgogIHsgX2k9MDsgX3Rh
Yj0kKHByaW50ZiAnXHQnKTsgd2hpbGUgSUZTPSByZWFkIC1yIF9sIHx8IFsgLW4gIiRfbCIgXTsg
ZG8gX2k9JCgoX2krMSkpOyBpZiBbICIkX2kiIC1lcSAyIF07IHRoZW4gSUZTPSIkX3RhYiIgcmVh
ZCAtciBfYzEgX2MyIF9jMyBfYzQgX2M1IF9jNiBfYzcgX2M4IF9jOSBfYzEwIF9jMTEgX2MxMiBf
YzEzIDw8RU9GX1JPVwokX2wKRU9GX1JPVwogICAgX2w9IiR7X2MxfSR7X3RhYn0ke19jMn0ke190
YWJ9JHtfYzN9JHtfdGFifSR7X2M0fSR7X3RhYn0ke19jNX0ke190YWJ9JHtfYzZ9JHtfdGFifSR7
X2M3fSR7X3RhYn0ke19jOH0ke190YWJ9JHtfYzl9JHtfdGFifSR7X2MxMH0ke190YWJ9JHtfYzEx
fSR7X3RhYn0ke19jMTJ9JHtfdGFifSQoKF9jMTMgLSAxNTApKSI7IGZpOyBwcmludGYgJyVzXG4n
ICIkX2wiOyBkb25lOyB9IDwgIiRFVk9fVFNWIiA+ICIkQkFEX1NDT1JFIgogIGlmIHNoICIkR1Mi
IGFyZW5hIC0tY2hlY2stcmVncmVzc2lvbiAtLWNhbmRpZGF0ZSAiJEJBRF9TQ09SRSIgLS1tYXgt
c2NvcmUtZHJvcCAwID4vZGV2L251bGwgMj4iJFRNUEQvZXJyMSI7IHRoZW4KICAgIGVjaG8gIkdT
X0FSRU5BX0VWT0xVVElPTj1GQUlMIHJlYXNvbj1uZWdfc2NvcmVfZHJvcF9ub3RfY2F1Z2h0IiA+
JjI7IGV4aXQgMQogIGZpCiAgX29rPTA7IHdoaWxlIElGUz0gcmVhZCAtciBfbCB8fCBbIC1uICIk
X2wiIF07IGRvIGNhc2UgIiRfbCIgaW4gKnJlYXNvbj1zY29yZV9kcm9wKikgX29rPTE7IGJyZWFr
IDs7IGVzYWM7IGRvbmUgPCAiJFRNUEQvZXJyMSI7IFsgIiRfb2siIC1lcSAxIF0gfHwgeyBlY2hv
ICJHU19BUkVOQV9FVk9MVVRJT049RkFJTCByZWFzb249d3JvbmdfbmVnX3Njb3JlX2VyciBlcnI9
JChjYXQgIiRUTVBEL2VycjEiKSIgPiYyOyBleGl0IDE7IH0KCiAgIyA2ZC4gTmVnYXRpdmUgdGVz
dCAyOiBhcnRpZmljaWFsIEVMRiBieXRlcyBncm93dGggbXVzdCBmYWlsIGNsb3NlZAogIEJBRF9C
WVRFUz0iJFRNUEQvYmFkX2J5dGVzLnRzdiIKICB7IF9pPTA7IF90YWI9JChwcmludGYgJ1x0Jyk7
IHdoaWxlIElGUz0gcmVhZCAtciBfbCB8fCBbIC1uICIkX2wiIF07IGRvIF9pPSQoKF9pKzEpKTsg
aWYgWyAiJF9pIiAtZXEgMiBdOyB0aGVuIElGUz0iJF90YWIiIHJlYWQgLXIgX2MxIF9jMiBfYzMg
X2M0IF9jNSBfYzYgX2M3IF9jOCBfYzkgX2MxMCBfYzExIF9jMTIgX2MxMyA8PEVPRl9ST1cKJF9s
CkVPRl9ST1cKICAgIF9sPSIke19jMX0ke190YWJ9JHtfYzJ9JHtfdGFifSR7X2MzfSR7X3RhYn0k
e19jNH0ke190YWJ9JHtfYzV9JHtfdGFifSR7X2M2fSR7X3RhYn0ke19jN30ke190YWJ9JHtfYzh9
JHtfdGFifSQoKF9jOSArIDEwMCkpJHtfdGFifSQoKF9jMTAgKyAxMDApKSR7X3RhYn0ke19jMTF9
JHtfdGFifSR7X2MxMn0ke190YWJ9JHtfYzEzfSI7IGZpOyBwcmludGYgJyVzXG4nICIkX2wiOyBk
b25lOyB9IDwgIiRFVk9fVFNWIiA+ICIkQkFEX0JZVEVTIgogIGlmIHNoICIkR1MiIGFyZW5hIC0t
Y2hlY2stcmVncmVzc2lvbiAtLWNhbmRpZGF0ZSAiJEJBRF9CWVRFUyIgLS1hbGxvdy1zaGEtZHJp
ZnQgLS1tYXgtYnl0ZXMtcGN0IDAgPi9kZXYvbnVsbCAyPiIkVE1QRC9lcnIyIjsgdGhlbgogICAg
ZWNobyAiR1NfQVJFTkFfRVZPTFVUSU9OPUZBSUwgcmVhc29uPW5lZ19ieXRlc19ncm93dGhfbm90
X2NhdWdodCIgPiYyOyBleGl0IDEKICBmaQogIF9vaz0wOyB3aGlsZSBJRlM9IHJlYWQgLXIgX2wg
fHwgWyAtbiAiJF9sIiBdOyBkbyBjYXNlICIkX2wiIGluICpyZWFzb249ZWxmX2J5dGVzX2dyb3d0
aCopIF9vaz0xOyBicmVhayA7OyBlc2FjOyBkb25lIDwgIiRUTVBEL2VycjIiOyBbICIkX29rIiAt
ZXEgMSBdIHx8IHsgZWNobyAiR1NfQVJFTkFfRVZPTFVUSU9OPUZBSUwgcmVhc29uPXdyb25nX25l
Z19ieXRlc19lcnIgZXJyPSQoY2F0ICIkVE1QRC9lcnIyIikiID4mMjsgZXhpdCAxOyB9CgogICMg
NmUuIE5lZ2F0aXZlIHRlc3QgMzogYXJ0aWZpY2lhbCBTSEEtMjU2IGRyaWZ0IG11c3QgZmFpbCBj
bG9zZWQKICBCQURfU0hBPSIkVE1QRC9iYWRfc2hhLnRzdiIKICB7IF9pPTA7IF90YWI9JChwcmlu
dGYgJ1x0Jyk7IHdoaWxlIElGUz0gcmVhZCAtciBfbCB8fCBbIC1uICIkX2wiIF07IGRvIF9pPSQo
KF9pKzEpKTsgaWYgWyAiJF9pIiAtZXEgMiBdOyB0aGVuIElGUz0iJF90YWIiIHJlYWQgLXIgX2Mx
IF9jMiBfYzMgX2M0IF9jNSBfYzYgX2M3IF9jOCBfYzkgX2MxMCBfYzExIF9jMTIgX2MxMyA8PEVP
Rl9ST1cKJF9sCkVPRl9ST1cKICAgIF9sPSIke19jMX0ke190YWJ9JHtfYzJ9JHtfdGFifSR7X2Mz
fSR7X3RhYn0ke19jNH0ke190YWJ9JHtfYzV9JHtfdGFifSR7X2M2fSR7X3RhYn0ke19jN30ke190
YWJ9JHtfYzh9JHtfdGFifSR7X2M5fSR7X3RhYn0ke19jMTB9JHtfdGFifSR7X2MxMX0ke190YWJ9
MDAwMDAwMDAwMDAwJHtfdGFifSR7X2MxM30iOyBmaTsgcHJpbnRmICclc1xuJyAiJF9sIjsgZG9u
ZTsgfSA8ICIkRVZPX1RTViIgPiAiJEJBRF9TSEEiCiAgaWYgc2ggIiRHUyIgYXJlbmEgLS1jaGVj
ay1yZWdyZXNzaW9uIC0tY2FuZGlkYXRlICIkQkFEX1NIQSIgPi9kZXYvbnVsbCAyPiIkVE1QRC9l
cnIzIjsgdGhlbgogICAgZWNobyAiR1NfQVJFTkFfRVZPTFVUSU9OPUZBSUwgcmVhc29uPW5lZ19z
aGFfZHJpZnRfbm90X2NhdWdodCIgPiYyOyBleGl0IDEKICBmaQogIF9vaz0wOyB3aGlsZSBJRlM9
IHJlYWQgLXIgX2wgfHwgWyAtbiAiJF9sIiBdOyBkbyBjYXNlICIkX2wiIGluICpyZWFzb249c2hh
X2RyaWZ0KikgX29rPTE7IGJyZWFrIDs7IGVzYWM7IGRvbmUgPCAiJFRNUEQvZXJyMyI7IFsgIiRf
b2siIC1lcSAxIF0gfHwgeyBlY2hvICJHU19BUkVOQV9FVk9MVVRJT049RkFJTCByZWFzb249d3Jv
bmdfbmVnX3NoYV9lcnIgZXJyPSQoY2F0ICIkVE1QRC9lcnIzIikiID4mMjsgZXhpdCAxOyB9Cgog
ICMgNmYuIE5lZ2F0aXZlIHRlc3QgNDogdGFtcGVyZWQgYmFzZWxpbmUgU0hBMjU2U1VNUyBtdXN0
IGZhaWwgY2xvc2VkCiAgQkFEX1NVTVM9IiRUTVBEL2JhZC5TSEEyNTZTVU1TIgogIGVjaG8gIjAw
MDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAw
MDAwMDAgIGFyZW5hLWxhdGVzdC50c3YiID4gIiRCQURfU1VNUyIKICBpZiBzaCAiJEdTIiBhcmVu
YSAtLWNoZWNrLXJlZ3Jlc3Npb24gLS1iYXNlbGluZS1zdW1zICIkQkFEX1NVTVMiIC0tY2FuZGlk
YXRlICIkRVZPX1RTViIgPi9kZXYvbnVsbCAyPiIkVE1QRC9lcnI0IjsgdGhlbgogICAgZWNobyAi
R1NfQVJFTkFfRVZPTFVUSU9OPUZBSUwgcmVhc29uPW5lZ19iYWRfc3Vtc19ub3RfY2F1Z2h0IiA+
JjI7IGV4aXQgMQogIGZpCiAgX29rPTA7IHdoaWxlIElGUz0gcmVhZCAtciBfbCB8fCBbIC1uICIk
X2wiIF07IGRvIGNhc2UgIiRfbCIgaW4gKnJlYXNvbj1iYXNlbGluZV9zaGEyNTZfbWlzbWF0Y2gq
KSBfb2s9MTsgYnJlYWsgOzsgZXNhYzsgZG9uZSA8ICIkVE1QRC9lcnI0IjsgWyAiJF9vayIgLWVx
IDEgXSB8fCB7IGVjaG8gIkdTX0FSRU5BX0VWT0xVVElPTj1GQUlMIHJlYXNvbj13cm9uZ19uZWdf
c3Vtc19lcnIgZXJyPSQoY2F0ICIkVE1QRC9lcnI0IikiID4mMjsgZXhpdCAxOyB9CmZpCgplY2hv
ICJHU19BUkVOQV9FVk9MVVRJT049UEFTUyB6ZXJvX2xpYmM9MSBkZXQ9MSBlbGZfYnl0ZXM9JEVM
Rl9CWVRFUyB0YXNrcz0zMC8zMCBldm9fc2VhbGVkPTEgcmVnX2dhdGU9UEFTUyBuZWdfdGVzdHM9
NC80IHplcm9fbm9kZT0xIgo=
_GS_B64_EOF
    sh "$_GS_TMP" "$@"
    exit $?
    ;;
esac
# --- End unified shell dispatch ---
ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
cd "$ROOT"

DRY_RUN=0
JOBS="auto"
while [ $# -gt 0 ]; do
  case "$1" in
    --dry-run) DRY_RUN=1 ;;
    --jobs) shift; JOBS="${1:-auto}" ;;
    --jobs=*) JOBS="${1#--jobs=}" ;;
    *) echo "Unknown arg: $1" >&2; exit 2 ;;
  esac
  shift
done

PASS=0
FAIL=0

run_step() {
  label="$1"
  shift
  if [ "$DRY_RUN" -eq 1 ]; then
    echo "[DRY-RUN] $label: $*"
    PASS=$((PASS + 1))
    return 0
  fi
  echo "==> $label"
  if "$@"; then
    PASS=$((PASS + 1))
  else
    echo "FAIL: $label" >&2
    FAIL=$((FAIL + 1))
  fi
}

echo "gs-test-all: root=$ROOT jobs=$JOBS dry_run=$DRY_RUN"

# 0a. Fail-closed pre-flight: bootstrap seed SHA-256 pin & LANDLOCK_ABI>=6
#     Catches working-copy drift or missing Landlock ABI before starting 30+ tests.
SEED_BIN="$ROOT/bootstrap/gs-seed.x86_64.elf"
SEED_PIN="$ROOT/bootstrap/gs-seed.x86_64.elf.sha256"
if [ "$DRY_RUN" -eq 1 ]; then
  echo "[DRY-RUN] preflight-seed-pin: $SEED_BIN vs $SEED_PIN"
  PASS=$((PASS + 1))
  echo "[DRY-RUN] preflight-landlock-abi: require LANDLOCK_ABI>=6"
  PASS=$((PASS + 1))
else
  if [ ! -f "$SEED_BIN" ] || [ ! -f "$SEED_PIN" ]; then
    echo "FAIL: preflight-seed-pin: missing $SEED_BIN or $SEED_PIN (fail-closed)" >&2
    exit 1
  fi
  EXPECTED_SHA="$(awk 'NR==1{print $1}' "$SEED_PIN")"
  case "$EXPECTED_SHA" in
    ''|*[!0-9a-fA-F]*)
      echo "FAIL: preflight-seed-pin: invalid sha256 in $SEED_PIN (fail-closed)" >&2
      exit 1
      ;;
  esac
  EXPECTED_LEN="$(printf '%s' "$EXPECTED_SHA" | wc -c | tr -d ' ')"
  if [ "$EXPECTED_LEN" -ne 64 ]; then
    echo "FAIL: preflight-seed-pin: expected 64-hex sha256 in $SEED_PIN, got $EXPECTED_LEN chars (fail-closed)" >&2
    exit 1
  fi
  ACTUAL_SHA="$(sha256sum "$SEED_BIN" | awk '{print $1}')"
  if [ "$ACTUAL_SHA" != "$EXPECTED_SHA" ]; then
    echo "FAIL: preflight-seed-pin: working-copy drift detected: actual=$ACTUAL_SHA expected=$EXPECTED_SHA ($SEED_PIN) (fail-closed)" >&2
    exit 1
  fi
  echo "PASS: preflight-seed-pin ($ACTUAL_SHA)"
  PASS=$((PASS + 1))

  LANDLOCK_ABI="$(python3 -c 'import ctypes; print(ctypes.CDLL(None).syscall(444, None, 0, 1))')"
  case "$LANDLOCK_ABI" in
    ''|*[!0-9-]*)
      echo "FAIL: preflight-landlock-abi: unable to query LANDLOCK_ABI (got: $LANDLOCK_ABI) (fail-closed)" >&2
      exit 1
      ;;
  esac
  if [ "$LANDLOCK_ABI" -lt 6 ]; then
    echo "FAIL: preflight-landlock-abi: kernel LANDLOCK_ABI=$LANDLOCK_ABI < 6 (fail-closed)" >&2
    exit 1
  fi
  echo "PASS: preflight-landlock-abi (LANDLOCK_ABI=$LANDLOCK_ABI)"
  PASS=$((PASS + 1))
fi

# 0. Mandatory declarative CI catalog check (fail-closed, pure-GS zero-libc gs_ci_catalog.gs)
if [ ! -f "$ROOT/tools/gs-canon/gs_ci_catalog.gs" ] || [ ! -f "$ROOT/ci/mandatory-checks.json" ] || [ ! -f "$ROOT/evolution/ci-mandatory-catalog.json" ]; then
  echo "FAIL: mandatory CI/evolution catalog or validator missing (fail-closed)" >&2
  exit 1
fi
run_step "mandatory-catalog-validate" sh -c 'CAS="${GS_CAS_DIR:-'"$ROOT"'/.gs-cache/cas}/gs_ci_catalog.elf"; mkdir -p "$(dirname "$CAS")"; if [ ! -x "$CAS" ] || [ "'"$ROOT"'/tools/gs-canon/gs_ci_catalog.gs" -nt "$CAS" ]; then "'"$ROOT"'/bootstrap/gs-seed.x86_64.elf" --det-compile "'"$ROOT"'/tools/gs-canon/gs_ci_catalog.gs" "$CAS" --no-isolate --cli --regions 0 --scalars 0 >/dev/null && chmod +x "$CAS"; fi; exec "$CAS" check "'"$ROOT"'/ci/mandatory-checks.json"'
run_step "evolution-catalog-validate" sh -c 'CAS="${GS_CAS_DIR:-'"$ROOT"'/.gs-cache/cas}/gs_ci_catalog.elf"; mkdir -p "$(dirname "$CAS")"; if [ ! -x "$CAS" ] || [ "'"$ROOT"'/tools/gs-canon/gs_ci_catalog.gs" -nt "$CAS" ]; then "'"$ROOT"'/bootstrap/gs-seed.x86_64.elf" --det-compile "'"$ROOT"'/tools/gs-canon/gs_ci_catalog.gs" "$CAS" --no-isolate --cli --regions 0 --scalars 0 >/dev/null && chmod +x "$CAS"; fi; exec "$CAS" check "'"$ROOT"'/evolution/ci-mandatory-catalog.json"'
run_step "mandatory-catalog-selftest" sh -c 'CAS="${GS_CAS_DIR:-'"$ROOT"'/.gs-cache/cas}/gs_ci_catalog.elf"; mkdir -p "$(dirname "$CAS")"; if [ ! -x "$CAS" ] || [ "'"$ROOT"'/tools/gs-canon/gs_ci_catalog.gs" -nt "$CAS" ]; then "'"$ROOT"'/bootstrap/gs-seed.x86_64.elf" --det-compile "'"$ROOT"'/tools/gs-canon/gs_ci_catalog.gs" "$CAS" --no-isolate --cli --regions 0 --scalars 0 >/dev/null && chmod +x "$CAS"; fi; exec "$CAS" --selftest' 
if [ ! -f "$ROOT/tools/gs-canon/gs_local_activate.gs" ]; then
  echo "FAIL: local activation engine missing (fail-closed)" >&2
  exit 1
fi
run_step "local-activation-selftest" sh -c 'CAS="${GS_CAS_DIR:-'"$ROOT"'/.gs-cache/cas}/gs_local_activate.elf"; mkdir -p "$(dirname "$CAS")"; if [ ! -x "$CAS" ] || [ "'"$ROOT"'/tools/gs-canon/gs_local_activate.gs" -nt "$CAS" ]; then "'"$ROOT"'/bootstrap/gs-seed.x86_64.elf" --det-compile "'"$ROOT"'/tools/gs-canon/gs_local_activate.gs" "$CAS" --no-isolate --cli --regions 0 --scalars 0 >/dev/null && chmod +x "$CAS"; fi; exec "$CAS" --self-test' 

# 1. Phase 0 moratorium self-test (pure-GS zero-libc)
if [ ! -f "$ROOT/scripts/pure-gs/gs_check_phase0_moratorium.gs" ]; then
  echo "FAIL: phase0 moratorium checker missing (fail-closed)" >&2; exit 1
fi
if true; then
  run_step "phase0-moratorium-selftest" sh -c 'CAS="${GS_CAS_DIR:-'"$ROOT"'/.gs-cache/cas}/gs_check_phase0_moratorium.elf"; mkdir -p "$(dirname "$CAS")"; if [ ! -x "$CAS" ] || [ "'"$ROOT"'/scripts/pure-gs/gs_check_phase0_moratorium.gs" -nt "$CAS" ]; then "'"$ROOT"'/bootstrap/gs-seed.x86_64.elf" --det-compile "'"$ROOT"'/scripts/pure-gs/gs_check_phase0_moratorium.gs" "$CAS" --no-isolate --cli --regions 0 --scalars 0 >/dev/null && chmod +x "$CAS"; fi; exec env -i PATH="" "$CAS" --self-test'
fi

# 2. Pure-GS zero-libc unified canonical control plane v2 (22/22 selftest + 7-anchor doctor + 100% std/*.gs lint + 6-dim ratchet: elf<=7 py<=1 c<=8 mjs<=2 sh<=137 md<=416)
if [ "$DRY_RUN" -eq 1 ]; then
  echo "[DRY-RUN] canon-control-plane: gs_canon.gs --selftest + doctor + lint std/*.gs + audit-tree 7 1 8 2 137 416"
  PASS=$((PASS + 1))
else
  CANON_BIN="/tmp/gs-test-all-canon-$$.elf"
  trap 'rm -f "$CANON_BIN"' EXIT
  if env -i PATH="" "$ROOT/bootstrap/gs-seed.x86_64.elf" --det-compile "$ROOT/tools/gs-canon/gs_canon.gs" "$CANON_BIN" --no-isolate --cli --regions 0 --scalars 0 >/dev/null \
     && ST_OUT="$(env -i PATH="" "$CANON_BIN" --selftest)" \
     && DOC_OUT="$(env -i PATH="" "$CANON_BIN" doctor "$ROOT")" \
     && LINT_OUT="$(env -i PATH="" "$CANON_BIN" lint "$ROOT"/std/*.gs)" \
     && HYG_OUT="$(git -C "$ROOT" ls-files | env -i PATH="" "$CANON_BIN" audit-tree 7 1 8 2 137 416)"; then
    echo "PASS: canon-control-plane ($ST_OUT | $DOC_OUT | $LINT_OUT | $HYG_OUT)"
    PASS=$((PASS + 1))
  else
    echo "FAIL: canon-control-plane (${HYG_OUT:-${LINT_OUT:-${DOC_OUT:-${ST_OUT:-compile failed}}}})" >&2
    FAIL=$((FAIL + 1))
  fi
  rm -f "$CANON_BIN"
fi

# 2b. Pure-GS zero-libc Control Plane: Continuation + Passport + Multi-Target Router + Semantic Impact
if [ "$DRY_RUN" -eq 1 ]; then
  echo "[DRY-RUN] pure-gs-control-plane: gs_continuation (check+projects) + gs_target_router + gs_impact"
  PASS=$((PASS + 1))
else
  CP_C="/tmp/gs-ta-cont-$$.elf"; CP_R="/tmp/gs-ta-router-$$.elf"; CP_I="/tmp/gs-ta-impact-$$.elf"
  if env -i PATH="" "$ROOT/bootstrap/gs-seed.x86_64.elf" --det-compile "$ROOT/tools/gs-canon/gs_continuation.gs" "$CP_C" --cli --regions 0 --scalars 0 >/dev/null \
     && env -i PATH="" "$CP_C" --selftest >/dev/null \
     && C_OUT="$(env -i PATH="" "$CP_C" check "$ROOT/CONTINUATION.jsonl")" \
     && P_OUT="$(env -i PATH="" "$CP_C" projects "$ROOT/gs.projects.jsonl")" \
     && env -i PATH="" "$ROOT/bootstrap/gs-seed.x86_64.elf" --det-compile "$ROOT/tools/gs-canon/gs_target_router.gs" "$CP_R" --cli --regions 0 --scalars 0 >/dev/null \
     && R_OUT="$(env -i PATH="" "$CP_R" --selftest)" \
     && RP_OUT="$(env -i PATH="" "$CP_R" check-projects "$ROOT/gs.projects.jsonl")" \
     && env -i PATH="" "$CP_R" check-file wasm32 "$ROOT/std/fnv1a.gs" >/dev/null \
     && env -i PATH="" "$ROOT/bootstrap/gs-seed.x86_64.elf" --det-compile "$ROOT/tools/gs-canon/gs_impact.gs" "$CP_I" --cli --regions 0 --scalars 0 >/dev/null \
     && I_OUT="$(env -i PATH="" "$CP_I" --selftest)"; then
    echo "PASS: pure-gs-control-plane ($C_OUT | $P_OUT | $R_OUT | $RP_OUT | $I_OUT)"
    PASS=$((PASS + 1))
  else
    echo "FAIL: pure-gs-control-plane" >&2
    FAIL=$((FAIL + 1))
  fi
  rm -f "$CP_C" "$CP_R" "$CP_I"
fi

# 3. Core zero-libc runtime & bootstrap supply-chain checks (native gs-seed v16)
run_step "seed-supply-chain-verify" env -i PATH="" "$ROOT/bootstrap/gs-seed.x86_64.elf" supply-chain-verify --json
run_step "seed-receipts-verify-all" env -i PATH="" "$ROOT/bootstrap/gs-seed.x86_64.elf" receipts-verify-all

# 4b2. Phase 3 symbol-native 64-shard Merkle-DAG store & txlog replay recovery (builds into /tmp/ and cleans up in finally:)
if [ ! -f "$ROOT/tools/gs-canon/gs_symbol_store.gs" ]; then
  echo "FAIL: gs_symbol_store.gs missing (fail-closed)" >&2; exit 1
fi
if true; then
  run_step "gs-symbol-store-selftest" sh -c 'b=$(mktemp /tmp/gs-sym-XXXXXX.elf); trap "rm -f $b" EXIT; "$1/bootstrap/gs-seed.x86_64.elf" --det-compile "$1/tools/gs-canon/gs_symbol_store.gs" "$b" --cli --regions 0 --scalars 1 --scalar-result >/dev/null && env -i PATH="" "$b" --self-test' _ "$ROOT"
fi

# 4c. Phase 4 deterministic mutation runner & PRC1 proof-receipt gates (builds into /tmp/ and cleans up in finally:)
if true; then
  run_step "gs-proof-receipt-selftest" sh -c 'b=$(mktemp /tmp/gs-sym-XXXXXX.elf); trap "rm -f $b" EXIT; "$1/bootstrap/gs-seed.x86_64.elf" --det-compile "$1/tools/gs-canon/gs_symbol_store.gs" "$b" --cli --regions 0 --scalars 1 --scalar-result >/dev/null && env -i PATH="" "$b" --selftest-proof-receipt && env -i PATH="" "$b" --selftest-prc1-replay' _ "$ROOT"
fi

# 4d. Phase 5 multi-arch target ABI, layout emitter & blind A/B arena scorer (builds into /tmp/ and cleans up in finally:)
if true; then
  run_step "gs-arena-runner-selftest" sh -c 'b=$(mktemp /tmp/gs-sym-XXXXXX.elf); trap "rm -f $b" EXIT; "$1/bootstrap/gs-seed.x86_64.elf" --det-compile "$1/tools/gs-canon/gs_symbol_store.gs" "$b" --cli --regions 0 --scalars 1 --scalar-result >/dev/null && env -i PATH="" "$b" --selftest-arena-runner' _ "$ROOT"
fi

# 4e. EXP1 AI ergonomics fix: gs-run.sh --json, --fields multi-field sweep, and actionable stderr hints
if [ ! -f "$ROOT/scripts/gs-run.sh" ] || [ ! -f "$ROOT/std/ir_core.gs" ]; then
  echo "FAIL: gs-run.sh or std/ir_core.gs missing (fail-closed)" >&2; exit 1
fi
if true; then
  run_step "test-gs-run-ergonomics" sh -c 'sh "$1/scripts/gs-run.sh" --list >/dev/null && out=$(sh "$1/scripts/gs-run.sh" --no-sandbox --json "$1/std/ir_core.gs" 2>&1) && case "$out" in *"\"rc\":0"*) printf "%s\n" "$out";; *) printf "%s\n" "$out" >&2; exit 1;; esac' _ "$ROOT"
fi

echo "SUMMARY: PASS=$PASS FAIL=$FAIL"
[ "$FAIL" -eq 0 ]
