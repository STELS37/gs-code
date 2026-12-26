#!/bin/sh
# Pure-POSIX Zero-Node Zero-Python Zero-Libc Contract Gates Runner
# Verifies SHA256SUMS and executes all 10 standalone zero-libc contract gates
# via .gs-cache/cas/ -> bootstrap/stages/ (including crypto --selftest 18/18). (including crypto --selftest 18/18).
set -eu

# --- Unified shell runner subcommand dispatch (ARCH-1f consolidation) ---
case "${1:-}" in
  --anticopy)
    shift
    _GS_TMP=$(mktemp)
    trap 'rm -f "$_GS_TMP"' EXIT
    base64 -d <<'_GS_B64_EOF' > "$_GS_TMP"
IyEvYmluL3NoCiMgUHVyZS1QT1NJWCBhbnRpLWNvcHkgJiBzaW5nbGUtc291cmNlLW9mLXRydXRo
IGdhdGUgZm9yIEdTIENvZGUuCiMgKDAgTm9kZSwgMCBQeXRob24sIDAgYXdrLCAwIHBlcmwsIDAg
cnVieSwgMCBsaWJjKQpzZXQgLWV1CgpjYXNlICIkMCIgaW4gKi8qKSBfc2Q9JHswJS8qfTs7ICop
IF9zZD0uOzsgZXNhYwpST09UPSQoQ0RQQVRIPSBjZCAtLSAiJF9zZC8uLiIgJiYgcHdkKQpjZCAi
JFJPT1QiCgojIDEuIFN0cmF5IGJhY2t1cC9jb3B5IGFydGlmYWN0cyBvdXRzaWRlIC5naXQvCl93
YWxrX3N0cmF5KCkgewogIGZvciBfcCBpbiAiJDEiLyogIiQxIi8uKjsgZG8KICAgIF9iPSR7X3Aj
IyovfQogICAgY2FzZSAiJF9iIiBpbiAufC4ufCcqJ3wnLionKSBjb250aW51ZTs7IGVzYWMKICAg
IFsgLWUgIiRfcCIgXSB8fCBbIC1MICIkX3AiIF0gfHwgY29udGludWUKICAgIGNhc2UgIiRfcCIg
aW4gLi8uZ2l0fC4vLmdpdC8qKSBjb250aW51ZTs7IGVzYWMKICAgIGlmIFsgLWQgIiRfcCIgXSAm
JiBbICEgLUwgIiRfcCIgXTsgdGhlbgogICAgICBfd2Fsa19zdHJheSAiJF9wIgogICAgZWxzZQog
ICAgICBjYXNlICIkX2IiIGluCiAgICAgICAgKi5iYWt8Ki5iYWstKnwqLnRtcHwqLm9yaWd8Ki5j
b3B5fCp+KSBwcmludGYgJyVzXG4nICIkX3AiOzsKICAgICAgZXNhYwogICAgZmkKICBkb25lCn0K
U1RSQVk9IiQoX3dhbGtfc3RyYXkgLiB8IHNvcnQpIgppZiBbIC1uICIkU1RSQVkiIF07IHRoZW4K
ICBlY2hvICJHU19BTlRJQ09QWV9HQVRFPUZBSUwgcmVhc29uPXN0cmF5X2NvcGllcyIgPiYyCiAg
ZWNobyAiJFNUUkFZIiA+JjIKICBleGl0IDEKZmkKCiMgMi4gWmVybyBhY3RpdmUgLm1qcyBpbiBz
Y3JpcHRzLyBvciBzY3JpcHRzL2Rldi1qcy10ZXN0cy8gKGxlZ2FjeS1hcmNoaXZlIGV4Y2x1ZGVk
KQpfd2Fsa19tanMoKSB7CiAgZm9yIF9wIGluICIkMSIvKjsgZG8KICAgIFsgLWUgIiRfcCIgXSB8
fCBjb250aW51ZQogICAgY2FzZSAiJF9wIiBpbiBzY3JpcHRzL2xlZ2FjeS1hcmNoaXZlfHNjcmlw
dHMvbGVnYWN5LWFyY2hpdmUvKikgY29udGludWU7OyBlc2FjCiAgICBpZiBbIC1mICIkX3AiIF07
IHRoZW4KICAgICAgY2FzZSAiJF9wIiBpbiAqLm1qcykgcHJpbnRmICclc1xuJyAiJF9wIjs7IGVz
YWMKICAgIGVsaWYgWyAtZCAiJF9wIiBdICYmIFsgIiQyIiAtZ3QgMSBdOyB0aGVuCiAgICAgIF93
YWxrX21qcyAiJF9wIiAkKCggJDIgLSAxICkpCiAgICBmaQogIGRvbmUKfQpTQ1JJUFRTX01KUz0i
JChfd2Fsa19tanMgc2NyaXB0cyAyIHwgc29ydCkiCmlmIFsgLW4gIiRTQ1JJUFRTX01KUyIgXTsg
dGhlbgogIGVjaG8gIkdTX0FOVElDT1BZX0dBVEU9RkFJTCByZWFzb249c2NyaXB0c19tanNfcHJl
c2VudCIgPiYyCiAgZWNobyAiJFNDUklQVFNfTUpTIiA+JjIKICBleGl0IDEKZmkKCiMgMy4gWmVy
byBkdXBsaWNhdGUgLmdzIGZpbGUgaGFzaGVzIHdpdGhpbiBjYW5vbmljYWwgc291cmNlIHRyZWVz
CiMgICAgKHNlbGZob3N0LXB1cmUtZ3Mvc3JjLzxmPiA8LT4gc3JjL3NlbGZob3N0LzxmPiBhbGxv
d2VkIG9ubHkgd2hlbiBieXRlLWlkZW50aWNhbCkKX3dhbGtfZ3MoKSB7CiAgZm9yIF9wIGluICIk
MSIvKjsgZG8KICAgIFsgLWUgIiRfcCIgXSB8fCBjb250aW51ZQogICAgaWYgWyAtZiAiJF9wIiBd
ICYmIFsgISAtTCAiJF9wIiBdOyB0aGVuCiAgICAgIGNhc2UgIiRfcCIgaW4gKi5ncykgcHJpbnRm
ICclc1xuJyAiJF9wIjs7IGVzYWMKICAgIGVsaWYgWyAtZCAiJF9wIiBdICYmIFsgISAtTCAiJF9w
IiBdOyB0aGVuCiAgICAgIF93YWxrX2dzICIkX3AiCiAgICBmaQogIGRvbmUKfQpUTVBEPSIkKG1r
dGVtcCAtZCAiJHtUTVBESVI6LS90bXB9L2dzLWFudGljb3B5LlhYWFhYWCIpIgp0cmFwICdybSAt
cmYgIiRUTVBEIicgRVhJVCBIVVAgSU5UIFRFUk0KCkVOVl9FWEVDPSIkUk9PVC8uZ3MtY2FjaGUv
Y2FzL2dzX2Vudl9leGVjLmVsZiI7IFsgLXggIiRFTlZfRVhFQyIgXSB8fCBFTlZfRVhFQz0iJFJP
T1QvYm9vdHN0cmFwL3N0YWdlcy9nc19lbnZfZXhlYy5lbGYiCkdTX1NIQTI1Nj0iJFJPT1QvLmdz
LWNhY2hlL2Nhcy9nc19zaGEyNTYuZWxmIjsgWyAteCAiJEdTX1NIQTI1NiIgXSB8fCBHU19TSEEy
NTY9IiRST09UL2Jvb3RzdHJhcC9zdGFnZXMvZ3Nfc2hhMjU2LmVsZiIKRFVQX0NPVU5UPTAKZm9y
IHRyZWUgaW4gYXBwcy9wdXJlLWdzIHRvb2xzIHNlbGZob3N0LXB1cmUtZ3Mvc3JjIHNyYy9zZWxm
aG9zdDsgZG8KICBpZiBbIC1kICIkdHJlZSIgXTsgdGhlbgogICAgaWYgWyAteCAiJEdTX1NIQTI1
NiIgXTsgdGhlbgogICAgICBfd2Fsa19ncyAiJHRyZWUiIHwgc29ydCB8IHhhcmdzIC1kICdcbicg
LXIgIiRFTlZfRVhFQyIgIiRHU19TSEEyNTYiID4gIiRUTVBEL2hhc2hlcy50eHQiCiAgICBlbHNl
CiAgICAgIF93YWxrX2dzICIkdHJlZSIgfCBzb3J0IHwgd2hpbGUgSUZTPSByZWFkIC1yIGY7IGRv
CiAgICAgICAgc2hhMjU2c3VtICIkZiIKICAgICAgZG9uZSA+ICIkVE1QRC9oYXNoZXMudHh0Igog
ICAgZmkKICAgIERVUFM9IiQoc29ydCAiJFRNUEQvaGFzaGVzLnR4dCIgfCAoIF9wcmV2X2g9IiI7
IF9wcmV2X2w9IiI7IF9lbWl0dGVkPTA7IHdoaWxlIElGUz0gcmVhZCAtciBfaGwgfHwgWyAtbiAi
JF9obCIgXTsgZG8gX2g9IiR7X2hsJSUgKn0iOyBpZiBbIC1uICIkX3ByZXZfaCIgXSAmJiBbICIk
X2giID0gIiRfcHJldl9oIiBdOyB0aGVuIGlmIFsgIiRfZW1pdHRlZCIgLWVxIDAgXTsgdGhlbiBw
cmludGYgJyVzXG4nICIkX3ByZXZfbCI7IF9lbWl0dGVkPTE7IGZpOyBlbHNlIF9wcmV2X2g9IiRf
aCI7IF9wcmV2X2w9IiRfaGwiOyBfZW1pdHRlZD0wOyBmaTsgZG9uZSApKSIKICAgIGlmIFsgLW4g
IiREVVBTIiBdOyB0aGVuCiAgICAgIGVjaG8gIkdTX0FOVElDT1BZX0dBVEU9RkFJTCByZWFzb249
ZHVwX2dzX2luX3RyZWUgdHJlZT0kdHJlZSIgPiYyCiAgICAgIGVjaG8gIiREVVBTIiA+JjIKICAg
ICAgZXhpdCAxCiAgICBmaQogIGZpCmRvbmUKCiMgNC4gQ2Fub25pY2FsIG1pcnJvciBwYXJpdHk6
IHNlbGZob3N0LXB1cmUtZ3Mvc3JjLyouZ3MgPC0+IHNyYy9zZWxmaG9zdC8qLmdzCiMgICAgUHJl
ZmVycmVkIHNpbmdsZS1zb3VyY2UgZm9ybTogcmVsYXRpdmUgc3ltbGluayAuLi8uLi9zcmMvc2Vs
Zmhvc3QvPGJuPi4KIyAgICBSZWd1bGFyIGZpbGUgY29waWVzIGFyZSBhbGxvd2VkIG9ubHkgd2hl
biBieXRlLWlkZW50aWNhbC4KTUlSUk9SX0RSSUZUPTAKTUlSUk9SX0xJTktFRD0wCmlmIFsgLWQg
c2VsZmhvc3QtcHVyZS1ncy9zcmMgXSAmJiBbIC1kIHNyYy9zZWxmaG9zdCBdOyB0aGVuCiAgZm9y
IGYgaW4gc2VsZmhvc3QtcHVyZS1ncy9zcmMvKi5nczsgZG8KICAgIFsgLWUgIiRmIiBdIHx8IFsg
LUwgIiRmIiBdIHx8IGNvbnRpbnVlCiAgICBibj0iJHtmIyMqL30iCiAgICBpZiBbIC1MICIkZiIg
XTsgdGhlbgogICAgICB0Z3Q9IiQocmVhZGxpbmsgIiRmIikiCiAgICAgIGlmIFsgIiR0Z3QiICE9
ICIuLi8uLi9zcmMvc2VsZmhvc3QvJGJuIiBdIHx8IFsgISAtZiAic3JjL3NlbGZob3N0LyRibiIg
XTsgdGhlbgogICAgICAgIGVjaG8gIkdTX0FOVElDT1BZX0dBVEU9RkFJTCByZWFzb249YmFkX21p
cnJvcl9zeW1saW5rIGZpbGU9JGJuIHRhcmdldD0kdGd0IiA+JjIKICAgICAgICBNSVJST1JfRFJJ
RlQ9JCgoTUlSUk9SX0RSSUZUICsgMSkpCiAgICAgIGVsc2UKICAgICAgICBNSVJST1JfTElOS0VE
PSQoKE1JUlJPUl9MSU5LRUQgKyAxKSkKICAgICAgZmkKICAgIGVsaWYgWyAtZiAic3JjL3NlbGZo
b3N0LyRibiIgXTsgdGhlbgogICAgICBoMT0iJChzaGEyNTZzdW0gIiRmIiB8IGF3ayAne3ByaW50
ICQxfScpIgogICAgICBoMj0iJChzaGEyNTZzdW0gInNyYy9zZWxmaG9zdC8kYm4iIHwgYXdrICd7
cHJpbnQgJDF9JykiCiAgICAgIGlmIFsgIiRoMSIgIT0gIiRoMiIgXTsgdGhlbgogICAgICAgIGVj
aG8gIkdTX0FOVElDT1BZX0dBVEU9RkFJTCByZWFzb249bWlycm9yX2RyaWZ0IGZpbGU9JGJuIHNl
bGZob3N0PSRoMSBzcmM9JGgyIiA+JjIKICAgICAgICBNSVJST1JfRFJJRlQ9JCgoTUlSUk9SX0RS
SUZUICsgMSkpCiAgICAgIGZpCiAgICBmaQogIGRvbmUKICBbICIkTUlSUk9SX0RSSUZUIiAtZXEg
MCBdIHx8IGV4aXQgMQpmaQoKIyA1LiBDb3JlIFNIQTI1NlNVTVMgaW50ZWdyaXR5ICh6ZXJvLWxp
YmMgQUJJIHYyIHZlcmlmaWVyKQpFTlZfRVhFQz0iJFJPT1QvLmdzLWNhY2hlL2Nhcy9nc19lbnZf
ZXhlYy5lbGYiOyBbIC14ICIkRU5WX0VYRUMiIF0gfHwgRU5WX0VYRUM9IiRST09UL2Jvb3RzdHJh
cC9zdGFnZXMvZ3NfZW52X2V4ZWMuZWxmIgpTVU1TX09LPTAKZm9yIHBhaXIgaW4gXAogICJ0b29s
cy9ncy1zeW1ib2wtc3RvcmU6U0hBMjU2U1VNUyIgXAogICJ0b29scy9ncy1zdGQtZGVkdXA6U0hB
MjU2U1VNUyIgXAogICJ0b29scy9ncy1hcmVuYTpTSEEyNTZTVU1TIiBcCiAgImV2b2x1dGlvbi9y
ZXBvcnRzOmFyZW5hLWxhdGVzdC5TSEEyNTZTVU1TIgpkbwogIGQ9IiR7cGFpciUlOip9IgogIHNm
PSIke3BhaXIjKjp9IgogIGlmIFsgISAtZiAiJGQvJHNmIiBdOyB0aGVuCiAgICBlY2hvICJHU19B
TlRJQ09QWV9HQVRFPUZBSUwgcmVhc29uPW1pc3Npbmdfc3VtcyBmaWxlPSRkLyRzZiIgPiYyCiAg
ICBleGl0IDEKICBmaQogIGlmICEgKGNkICIkUk9PVC8kZCIgJiYgc2hhMjU2c3VtIC1jICIkc2Yi
ID4vZGV2L251bGwgMj4mMSk7IHRoZW4KICAgIGVjaG8gIkdTX0FOVElDT1BZX0dBVEU9RkFJTCBy
ZWFzb249c3Vtc19taXNtYXRjaCBmaWxlPSRkLyRzZiIgPiYyCiAgICBleGl0IDEKICBmaQogIFNV
TVNfT0s9JCgoU1VNU19PSyArIDEpKQpkb25lCgojIDYuIFplcm8tbGliYyBzZW1hbnRpYyBkZWR1
cGxpY2F0aW9uIGdhdGUgKGFscGhhLW5vcm1hbGl6ZWQgZnVuY3Rpb24gYm9kaWVzKQpTRU1fREVE
VVBfQklOPSIkUk9PVC90b29scy9ncy1zdGQtZGVkdXAvZ3Nfc3RkX2RlZHVwLmVsZiIKIyBJcnJl
ZHVjaWJsZSBmbG9vciBvbiBjdXJyZW50IG9yaWdpbi9tYWluICgyMCBncm91cHMgLyAyMyBkdXBz
IGFjcm9zcyAxOTggZmlsZXMpOgojIC0gNCBwcm90ZWN0ZWQtb25seSBvdmVybGFwczogc3RkL2pz
b24uZ3MgaW50ZXJuYWwgKDMpLCBzdGQvcmVnZXguZ3MgPC0+IHN0ZC90bHMxMy5ncyAoMSkKIyAt
IDcgYWNjaWRlbnRhbCAxLWxpbmUgY29sbGlzaW9ucyB3aXRoIHByb3RlY3RlZCBmaWxlczogc3Rk
L2ZyYW1lLWFiaS5ncyAoMiksIHN0ZC9jaGFyLWNsYXNzLmdzICgyKSwKIyAgIHN0ZC9jc3YuZ3Mg
KDEpLCBzdGQvdmFyaW50LmdzICgyKQojIC0gNyBhY2NpZGVudGFsIDEtbGluZSBjb2xsaXNpb25z
IGFjcm9zcyB1bnJlbGF0ZWQgZG9tYWluczogbXNncGFjay91bmljb2RlL2FzbjFfZGVyICgyKSwK
IyAgIGNzdi9uZXRzdHJpbmcgKDEpLCBjaGFjaGEyMC9oa2RmX3NoYTUxMiAoMSksIHBvbGljeS1l
dmFsL2xlZGdlciAoMSksCiMgICB1bmlmaWVkLXR5cGUtZ3JhcGgtNnN0YWdlL2xlZGdlciAoMSks
IGxlZGdlci9zbHRlc2hrYSAoMSkKIyAtIDUgc3RhbmRhbG9uZSBzaW5nbGUtZmlsZSBkdXBsaWNh
dGVzIGluIHNyYy9zZWxmaG9zdC86IGF1dGhvcmluZy1rZXJuZWwgKDEpLAojICAgdW5pY29kZS1u
ZmMtZGVjb21wb3NlLWxlbi9waW5uZWQgdW5pY29kZS1uZmMgKDIpLCBzb3VyY2UtaW52ZW50b3J5
LWJ1aWxkZXIgKDIpClNFTV9NQVhfRFVQUz0yMwppZiBbICEgLXggIiRTRU1fREVEVVBfQklOIiBd
OyB0aGVuCiAgZWNobyAiR1NfQU5USUNPUFlfR0FURT1GQUlMIHJlYXNvbj1taXNzaW5nX3NlbV9k
ZWR1cF9iaW4iID4mMgogIGV4aXQgMQpmaQojIE5lZ2F0aXZlIHNlbGYtdGVzdDogYWxwaGEtcmVu
YW1lZCBjb3B5IG11c3QgYmUgcmVqZWN0ZWQKcHJpbnRmICdmbiBhbHBoYV9hZGQoYTppbnQsIGI6
aW50KSAtPiBpbnQgPSBhICsgYiAqIDI7XG4nID4gIiRUTVBEL2FscGhhX2EuZ3MiCnByaW50ZiAn
Zm4gYmV0YV9hZGQoeDppbnQsIHk6aW50KSAtPiBpbnQgPSB4ICsgeSAqIDI7XG4nID4gIiRUTVBE
L2FscGhhX2IuZ3MiCmlmICIkU0VNX0RFRFVQX0JJTiIgLS1hbHBoYS1kdXBzIC0tcXVpZXQgLS1t
YXgtZHVwcyAwICIkVE1QRC9hbHBoYV9hLmdzIiAiJFRNUEQvYWxwaGFfYi5ncyIgPi9kZXYvbnVs
bCAyPiYxOyB0aGVuCiAgZWNobyAiR1NfQU5USUNPUFlfR0FURT1GQUlMIHJlYXNvbj1uZWdfYWxw
aGFfZHVwX25vdF9jYXVnaHQiID4mMgogIGV4aXQgMQpmaQpTRU1fT1VUPSIkKCIkU0VNX0RFRFVQ
X0JJTiIgLS1hbHBoYS1kdXBzIC0tc2tpcC1jb25zdCAtLXF1aWV0IC0tbWF4LWR1cHMgIiRTRU1f
TUFYX0RVUFMiIHNyYy9zZWxmaG9zdC8qLmdzIHN0ZC8qLmdzIGFwcHMvcHVyZS1ncy8qL21haW4u
Z3MpIgpTRU1fU1VNTUFSWT0iIjsgd2hpbGUgSUZTPSByZWFkIC1yIF90bCB8fCBbIC1uICIkX3Rs
IiBdOyBkbyBTRU1fU1VNTUFSWT0iJF90bCI7IGRvbmUgPDxFT0ZfU0VNCiRTRU1fT1VUCkVPRl9T
RU0KCmVjaG8gIkdTX0FOVElDT1BZX0dBVEU9UEFTUyBzdHJheT0wIHNjcmlwdHNfbWpzPTAgZHVw
X2dzPTAgbWlycm9yX2RyaWZ0PTAgc3Vtcz0ke1NVTVNfT0t9LzQgbmVnX2FscGhhX2R1cD1QQVNT
ICR7U0VNX1NVTU1BUll9Igo=
_GS_B64_EOF
    sh "$_GS_TMP" "$@"
    exit $?
    ;;
esac
# --- End unified shell dispatch ---
case "$0" in */*) _sd=${0%/*};; *) _sd=.;; esac
ROOT=$(CDPATH= cd -- "$_sd/.." && pwd)
cd "$ROOT"

PURE_DIR="$ROOT/selfhost-pure-gs"
GEN_DIR="$PURE_DIR/gen"
CAS_DIR="${GS_CAS_DIR:-$ROOT/.gs-cache/cas}"
BIN_DIR="$PURE_DIR/bin"
resolve_elf() { for _c in "$CAS_DIR/$1" "$ROOT/.gs-cache/$1" "$BIN_DIR/$1"; do [ -x "$_c" ] && { printf "%s\n" "$_c"; return 0; }; done; printf "%s\n" "$BIN_DIR/$1"; }
ENV_EXEC=$(resolve_elf gs_env_exec.elf)
PACK_LE=$(resolve_elf gs_pack_le.elf)
OD_READ_ELF=$(resolve_elf gs_od_read.elf)

sha256_file() {
  _s=$(resolve_elf gs_sha256.elf); if [ -x "$_s" ]; then set -- $("$_s" "$1"); else set -- $(sha256sum "$1"); fi
  printf '%s\n' "$1"
}

file_size() {
  if [ -x "$BIN_DIR/gs_stat_size.elf" ]; then
    "$BIN_DIR/gs_stat_size.elf" "$1"
  else
    "$ROOT/scripts/pure-gs/gs_fsize.elf" "$1"
  fi
}

sum_sizes() {
  _total=0
  for _f in "$@"; do
    _sz=$(file_size "$_f")
    _total=$((_total + _sz))
  done
  printf '%s\n' "$_total"
}

pack_i64() { "$PACK_LE" u64 "$@"; }
unpack_i64() {
  set -- $("$OD_READ_ELF" i64)
  printf '%s' "$1"
}

verify_sha256sums() {
  _vs_dir="$1"
  _vs_file="$_vs_dir/SHA256SUMS"
  [ -f "$_vs_file" ] || return 1
  _vs_seen=0
  while IFS= read -r _vs_line || [ -n "$_vs_line" ]; do
    [ -n "$_vs_line" ] || continue
    case "$_vs_line" in '#'*) continue ;; esac
    _vs_exp=${_vs_line%% *}
    _vs_rest=${_vs_line#*" "}
    _vs_path=${_vs_rest# }
    _vs_path=${_vs_path#\*}
    [ -f "$_vs_dir/$_vs_path" ] || return 1
    _vs_got=$(sha256_file "$_vs_dir/$_vs_path")
    [ "$_vs_got" = "$_vs_exp" ] || return 1
    _vs_seen=$((_vs_seen + 1))
  done < "$_vs_file"
  [ "$_vs_seen" -gt 0 ]
}

for _req in "$ENV_EXEC" "$PACK_LE" "$OD_READ_ELF" "$BIN_DIR/gs_sha256.elf"; do
  if [ ! -x "$_req" ]; then
    echo "GS_NATIVE_CONTRACTS_ZERO_NODE=FAIL (missing $_req)"
    exit 1
  fi
done

S1_S5_CUR=$(sum_sizes \
  "$GEN_DIR/native-source-inventory-builder-linux.elf" \
  "$GEN_DIR/native-source-inventory-resolver-linux.elf" \
  "$GEN_DIR/native-record-projector-linux.elf" \
  "$GEN_DIR/native-record-emitter-linux.elf" \
  "$GEN_DIR/native-record-elf-linker-linux.elf")

NC_FAIL=0
NC_CHECKED=0
NC_RUN_FAIL=0

CONTRACTS_SUMS="$ROOT/SHA256SUMS.contracts"
if [ -f "$CONTRACTS_SUMS" ]; then
  _nc_out=$(cd "$ROOT" && sha256sum -c "$CONTRACTS_SUMS" 2>&1) || NC_FAIL=1
  printf '%s\n' "$_nc_out"
  NC_CHECKED=$(grep -c . "$CONTRACTS_SUMS" || true)
else
  echo "GS_NATIVE_CONTRACTS_SHA256=FAIL missing=$CONTRACTS_SUMS"
  NC_FAIL=1
fi

# 1. JSON Stream Gate
NC_JSON_STREAM="$ROOT/integration/native-json-zero-libc/stream/native_json_stream.elf"
if [ -x "$NC_JSON_STREAM" ]; then
  _njs_ok=1
  _njs_out=$(printf '{"ok":true,"n":42}' | "$ENV_EXEC" "$NC_JSON_STREAM" 2>/dev/null) || _njs_ok=0
  case "$_njs_out" in *'"ok":true'*) ;; *) _njs_ok=0 ;; esac
  _njs_nd=$(printf '{"id":1}\n\n  {"id":2,"arr":[true,false,null]}\n"str"\n' | "$ENV_EXEC" "$NC_JSON_STREAM" --ndjson 2>/dev/null) || _njs_ok=0
  case "$_njs_nd" in *'"lines":3'*) ;; *) _njs_ok=0 ;; esac
  if printf '{"bad":' | "$ENV_EXEC" "$NC_JSON_STREAM" >/dev/null 2>&1; then _njs_ok=0; fi
  if [ "$_njs_ok" -eq 1 ]; then
    echo "GS_NATIVE_JSON_STREAM_GATE=PASS"
  else
    echo "GS_NATIVE_JSON_STREAM_GATE=FAIL"
    NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
  fi
else
  echo "GS_NATIVE_JSON_STREAM_GATE=FAIL (missing)"
  NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
fi

# 2. Formula Wire Gate
NC_FORMULA_WIRE="$ROOT/integration/native-json-zero-libc/native_formula_wire_gate.elf"
if [ -x "$NC_FORMULA_WIRE" ]; then
  _nfw_ok=1
  _nfw_out=$(printf '\001\0\0\0\0\0\0\0\001\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\350\003\0\0\0\0\0\0\0\0\0\0\001\0\0\0\0\0\0\0\0\0\0\0' | "$ENV_EXEC" "$NC_FORMULA_WIRE" 2>/dev/null) || _nfw_ok=0
  case "$_nfw_out" in *'"ok":true'*'"words":16'*) ;; *) _nfw_ok=0 ;; esac
  if printf '\001\0\0\0' | "$ENV_EXEC" "$NC_FORMULA_WIRE" >/dev/null 2>&1; then _nfw_ok=0; fi
  if [ "$_nfw_ok" -eq 1 ]; then
    echo "GS_NATIVE_FORMULA_WIRE_GATE=PASS"
  else
    echo "GS_NATIVE_FORMULA_WIRE_GATE=FAIL"
    NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
  fi
else
  echo "GS_NATIVE_FORMULA_WIRE_GATE=FAIL (missing)"
  NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
fi

# 3. HTTP1 Wire Gate
NC_HTTP1_WIRE="$ROOT/integration/native-http-wire-zero-libc/gs_http1_wire_codec.elf"
if [ -x "$NC_HTTP1_WIRE" ]; then
  _nhw_ok=1
  _nhw_p=$(printf 'POST / HTTP/1.1\r\nHost: x\r\nContent-Length: 2\r\n\r\nhi' | "$ENV_EXEC" "$NC_HTTP1_WIRE" parse-http1 2>/dev/null) || _nhw_ok=0
  case "$_nhw_p" in *'"status":"ok"'*'"body_b64url":"aGk"'*) ;; *) _nhw_ok=0 ;; esac
  _nhw_e=$(printf 'GS' | "$ENV_EXEC" "$NC_HTTP1_WIRE" b64url-encode 2>/dev/null) || _nhw_ok=0
  [ "$_nhw_e" = "R1M" ] || _nhw_ok=0
  _nhw_d=$(printf 'R1M' | "$ENV_EXEC" "$NC_HTTP1_WIRE" b64url-decode 2>/dev/null) || _nhw_ok=0
  [ "$_nhw_d" = "GS" ] || _nhw_ok=0
  if printf 'AB' | "$ENV_EXEC" "$NC_HTTP1_WIRE" b64url-decode >/dev/null 2>&1; then _nhw_ok=0; fi
  if [ "$_nhw_ok" -eq 1 ]; then
    echo "GS_NATIVE_HTTP1_WIRE_GATE=PASS"
  else
    echo "GS_NATIVE_HTTP1_WIRE_GATE=FAIL"
    NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
  fi
else
  echo "GS_NATIVE_HTTP1_WIRE_GATE=FAIL (missing)"
  NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
fi

# 4. Native Extra Suite Gate
NC_EXTRA_GATE="$ROOT/integration/native-extra-zero-libc/gate/native_extra_suite_gate.elf"
if [ -x "$NC_EXTRA_GATE" ]; then
  if "$ENV_EXEC" "$NC_EXTRA_GATE" --verify-all "$ROOT/integration/native-extra-zero-libc" >/dev/null 2>&1; then
    echo "GS_NATIVE_EXTRA_SUITE_GATE=PASS"
  else
    echo "GS_NATIVE_EXTRA_SUITE_GATE=FAIL"
    NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
  fi
else
  echo "GS_NATIVE_EXTRA_SUITE_GATE=FAIL (missing)"
  NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
fi

# 5. Native Subsystems Selftest
NC_SUB_GATE="$ROOT/integration/native-subsystems-zero-libc/gate/native_subsystems_suite_gate.elf"
if [ -x "$NC_SUB_GATE" ]; then
  if "$ENV_EXEC" "$NC_SUB_GATE" --selftest >/dev/null 2>&1; then
    echo "GS_NATIVE_SUBSYSTEMS_SELFTEST=PASS"
  else
    echo "GS_NATIVE_SUBSYSTEMS_SELFTEST=FAIL"
    NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
  fi
else
  echo "GS_NATIVE_SUBSYSTEMS_SELFTEST=FAIL (missing)"
  NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
fi

# 6. DNS Contract Gate
NC_DNS_GATE="$ROOT/integration/native-dns-zero-libc/native_dns_contract_gate.elf"
if [ -x "$NC_DNS_GATE" ]; then
  _ndns_ok=1
  _ndns_st=$("$ENV_EXEC" "$NC_DNS_GATE" --selftest 2>/dev/null) || _ndns_ok=0
  case "$_ndns_st" in *'"ok":true'*'"failed":0'*) ;; *) _ndns_ok=0 ;; esac
  _ndns_q=$(printf '\022\064\001\0\0\001\0\0\0\0\0\0\007example\003com\0\0\001\0\001' | "$ENV_EXEC" "$NC_DNS_GATE" 2>/dev/null) || _ndns_ok=0
  case "$_ndns_q" in *'"ok":true'*'"qd":1'*) ;; *) _ndns_ok=0 ;; esac
  if printf '\022\064\001\0' | "$ENV_EXEC" "$NC_DNS_GATE" >/dev/null 2>&1; then _ndns_ok=0; fi
  if [ "$_ndns_ok" -eq 1 ]; then
    echo "GS_NATIVE_DNS_CONTRACT_GATE=PASS"
  else
    echo "GS_NATIVE_DNS_CONTRACT_GATE=FAIL"
    NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
  fi
else
  echo "GS_NATIVE_DNS_CONTRACT_GATE=FAIL (missing)"
  NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
fi

# 7. Storage Contract Gate
NC_STORAGE_GATE="$ROOT/integration/native-storage-zero-libc/native_storage_contract_gate.elf"
if [ -x "$NC_STORAGE_GATE" ]; then
  _nst_ok=1
  _nst_st=$("$ENV_EXEC" "$NC_STORAGE_GATE" --selftest 2>/dev/null) || _nst_ok=0
  case "$_nst_st" in *'"ok":true'*'"failed":0'*) ;; *) _nst_ok=0 ;; esac
  if printf 'GSRP\001\0\0\0\0\0\0\0\0\001\0\0\0\0\0\0\336\255\276\357' | "$ENV_EXEC" "$NC_STORAGE_GATE" >/dev/null 2>&1; then _nst_ok=0; fi
  if [ "$_nst_ok" -eq 1 ]; then
    echo "GS_NATIVE_STORAGE_CONTRACT_GATE=PASS"
  else
    echo "GS_NATIVE_STORAGE_CONTRACT_GATE=FAIL"
    NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
  fi
else
  echo "GS_NATIVE_STORAGE_CONTRACT_GATE=FAIL (missing)"
  NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
fi

# 8. HTTP/IPv6/WebSocket Contract Gate
NC_HTTP6_GATE="$ROOT/integration/native-http-ipv6-zero-libc/gs_http_ipv6_ws_contract_gate.elf"
if [ -x "$NC_HTTP6_GATE" ]; then
  _nh6_ok=1
  _nh6_v4=$(pack_i64 2 16 256 8080 1 64 1 200 1 1 1 0 0 0 0 0 | "$ENV_EXEC" "$NC_HTTP6_GATE" 2>/dev/null | unpack_i64) || _nh6_ok=0
  [ "$_nh6_v4" = "0" ] || _nh6_ok=0
  _nh6_v6=$(pack_i64 10 28 256 8080 1 64 1 200 1 1 0 0 0 0 0 0 | "$ENV_EXEC" "$NC_HTTP6_GATE" 2>/dev/null | unpack_i64) || _nh6_ok=0
  [ "$_nh6_v6" = "0" ] || _nh6_ok=0
  _nh6_ws=$(pack_i64 10 28 256 8080 1 64 1 101 1 1 1 1 24 1 1 128 | "$ENV_EXEC" "$NC_HTTP6_GATE" 2>/dev/null | unpack_i64) || _nh6_ok=0
  [ "$_nh6_ws" = "0" ] || _nh6_ok=0
  _nh6_e1=$(pack_i64 10 16 256 8080 1 64 1 200 1 1 1 0 0 0 0 0 | "$ENV_EXEC" "$NC_HTTP6_GATE" 2>/dev/null | unpack_i64) || _nh6_ok=0
  [ "$_nh6_e1" = "1201" ] || _nh6_ok=0
  _nh6_e7=$(pack_i64 10 28 256 8080 1 64 1 101 1 1 1 1 16 1 1 16 | "$ENV_EXEC" "$NC_HTTP6_GATE" 2>/dev/null | unpack_i64) || _nh6_ok=0
  [ "$_nh6_e7" = "1207" ] || _nh6_ok=0
  _nh6_e8=$(pack_i64 10 28 256 8080 1 64 1 101 1 1 1 1 24 7 1 16 | "$ENV_EXEC" "$NC_HTTP6_GATE" 2>/dev/null | unpack_i64) || _nh6_ok=0
  [ "$_nh6_e8" = "1208" ] || _nh6_ok=0
  if [ "$_nh6_ok" -eq 1 ]; then
    echo "GS_NATIVE_HTTP_IPV6_WS_GATE=PASS"
  else
    echo "GS_NATIVE_HTTP_IPV6_WS_GATE=FAIL"
    NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
  fi
else
  echo "GS_NATIVE_HTTP_IPV6_WS_GATE=FAIL (missing)"
  NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
fi

# 9. Verify Suite Contract Gate
NC_VS_GATE="$ROOT/integration/native-verify-suite-zero-libc/gs_verify_suite_contract_gate.elf"
if [ -x "$NC_VS_GATE" ]; then
  _nvs_ok=1
  _nvs_p1=$(pack_i64 5 "$S1_S5_CUR" 0 0 0 1000 25 25000 50 0 100 50 10 4 6 1 | "$ENV_EXEC" "$NC_VS_GATE" 2>/dev/null | unpack_i64) || _nvs_ok=0
  [ "$_nvs_p1" = "0" ] || _nvs_ok=0
  _nvs_p2=$(pack_i64 5 "$S1_S5_CUR" 0 0 0 0 25 0 -10 0 100 0 4 10 6 1 | "$ENV_EXEC" "$NC_VS_GATE" 2>/dev/null | unpack_i64) || _nvs_ok=0
  [ "$_nvs_p2" = "0" ] || _nvs_ok=0
  _nvs_p3=$(pack_i64 5 "$S1_S5_CUR" 0 0 0 -5 10 0 150 0 100 100 -3 7 10 1 | "$ENV_EXEC" "$NC_VS_GATE" 2>/dev/null | unpack_i64) || _nvs_ok=0
  [ "$_nvs_p3" = "0" ] || _nvs_ok=0
  _nvs_e1=$(pack_i64 4 "$S1_S5_CUR" 0 0 0 1000 25 25000 50 0 100 50 10 4 6 1 | "$ENV_EXEC" "$NC_VS_GATE" 2>/dev/null | unpack_i64) || _nvs_ok=0
  [ "$_nvs_e1" = "1301" ] || _nvs_ok=0
  _nvs_e2=$(pack_i64 5 "$S1_S5_CUR" 1 0 0 1000 25 25000 50 0 100 50 10 4 6 1 | "$ENV_EXEC" "$NC_VS_GATE" 2>/dev/null | unpack_i64) || _nvs_ok=0
  [ "$_nvs_e2" = "1302" ] || _nvs_ok=0
  _nvs_e3=$(pack_i64 5 "$S1_S5_CUR" 0 0 0 1000 25 999 50 0 100 50 10 4 6 1 | "$ENV_EXEC" "$NC_VS_GATE" 2>/dev/null | unpack_i64) || _nvs_ok=0
  [ "$_nvs_e3" = "1303" ] || _nvs_ok=0
  _nvs_e8=$(pack_i64 5 "$S1_S5_CUR" 0 0 0 1000 25 25000 50 0 100 50 10 4 6 0 | "$ENV_EXEC" "$NC_VS_GATE" 2>/dev/null | unpack_i64) || _nvs_ok=0
  [ "$_nvs_e8" = "1308" ] || _nvs_ok=0
  if [ "$_nvs_ok" -eq 1 ]; then
    echo "GS_NATIVE_VERIFY_SUITE_GATE=PASS"
  else
    echo "GS_NATIVE_VERIFY_SUITE_GATE=FAIL"
    NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
  fi
else
  echo "GS_NATIVE_VERIFY_SUITE_GATE=FAIL (missing)"
  NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
fi

# 10. Crypto Contract Gate (SP 800-38D AES-256-GCM / FIPS 180-4 SHA-256 / FIPS 202 SHA3-256 / PQ)
NC_CRYPTO_GATE="$ROOT/integration/native-crypto-zero-libc/native_crypto_contract_gate.elf"
if [ -x "$NC_CRYPTO_GATE" ]; then
  _ncry_ok=1
  _ncry_st=$("$ENV_EXEC" "$NC_CRYPTO_GATE" --selftest 2>/dev/null) || _ncry_ok=0
  case "$_ncry_st" in *'"ok":true'*'"passed":18'*'"failed":0'*) ;; *) _ncry_ok=0 ;; esac
  _ncry_s256=$(printf 'abc' | "$ENV_EXEC" "$NC_CRYPTO_GATE" --sha256 2>/dev/null) || _ncry_ok=0
  [ "$_ncry_s256" = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad" ] || _ncry_ok=0
  _ncry_s3=$(printf 'abc' | "$ENV_EXEC" "$NC_CRYPTO_GATE" --sha3-256 2>/dev/null) || _ncry_ok=0
  [ "$_ncry_s3" = "3a985da74fe225b2045c172d6bd390bd855f086e3e9d525b46bfe24511431532" ] || _ncry_ok=0
  if "$ENV_EXEC" "$NC_CRYPTO_GATE" --invalid >/dev/null 2>&1; then _ncry_ok=0; fi
  if [ "$_ncry_ok" -eq 1 ]; then
    echo "GS_NATIVE_CRYPTO_CONTRACT_GATE=PASS (selftest=18/18)"
  else
    echo "GS_NATIVE_CRYPTO_CONTRACT_GATE=FAIL"
    NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
  fi
else
  echo "GS_NATIVE_CRYPTO_CONTRACT_GATE=FAIL (missing)"
  NC_RUN_FAIL=$((NC_RUN_FAIL + 1))
fi

if [ "$NC_CHECKED" -gt 0 ] && [ "$NC_FAIL" -eq 0 ] && [ "$NC_RUN_FAIL" -eq 0 ]; then
  echo "GS_NATIVE_CONTRACTS_ZERO_NODE=PASS count=$NC_CHECKED"
  exit 0
fi

echo "GS_NATIVE_CONTRACTS_ZERO_NODE=FAIL sha_fail=$NC_FAIL run_fail=$NC_RUN_FAIL count=$NC_CHECKED"
exit 1
