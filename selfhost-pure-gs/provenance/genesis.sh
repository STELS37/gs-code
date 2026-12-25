#!/bin/sh
# One-time seed transport, intentionally restricted to known compiler ABI profiles.
# Inside the genesis namespace: /busybox, its loader/libs, five native compiler
# stages, declared sources, a private output, empty tmp, /dev. No prior launcher.
set -eu
set -o pipefail
export LC_ALL=C
B=/busybox
bb(){ "$B" "$@"; }
die(){ echo "genesis: $*" >&2; exit 65; }
size(){ bb stat -c %s "$1"; }
read32(){ bb od -An -v -tu4 -N4 -j "$(($2*4))" "$1"; }
grab(){ bb dd if="$1" bs=65536 iflag=skip_bytes,count_bytes skip="$2" count="$3" status=none; }
# Numeric parameters of this harness are small; -1 is the only negative u64.
qw(){ for x in "$@"; do if [ "$x" = -1 ]; then printf '\377\377\377\377\377\377\377\377'; else dw "$x"; printf '\000\000\000\000'; fi; done; }
dw(){ for x in "$@"; do bb awk -v x="$x" 'BEGIN{for(i=0;i<4;i++){printf "%c",x%256;x=int(x/256)}}'; done; }
widen(){ bb od -An -v -tu1 "$1" | bb awk '{for(i=1;i<=NF;i++)printf "%c%c%c%c",$i,0,0,0}'; }
narrow(){ bb od -An -v -tu4 | bb awk '{for(i=1;i<=NF;i++){if($i>255)exit 65;printf "%c",$i}}'; }
# Only this scoped, checked source declaration is ever admitted.
atlas(){ bb awk '
 function bad(){error=1;exit 65}
 BEGIN{phase=0;count=0}
 /^\/\//&&phase==0{next}
 /^fn gs_record_instruction_atlas\(\)->ints$/&&phase==0{phase=1;next}
 /^  ensures result==ints\($/&&phase==1{phase=2;next}
 {gsub(/[ \t\r]/,"");if(phase==3 && $0==");"){phase=4;next}
 if(phase!=2)bad();if(!sub(/,$/,""))phase=3;
 n=split($0,a,",");for(i=1;i<=n;i++){if(a[i]!~/^-?[0-9]+$/ || a[i]+0 < -2147483648 || a[i]+0 > 2147483647)bad();
 x=a[i]+0;if(x<0)x+=4294967296;for(j=0;j<4;j++){printf "%c",x%256;x=int(x/256)};count++}}
 END{if(error||phase!=4||count!=1963)exit 65}' /src/atlas.gs; }
check(){ got=$(bb sha256sum "$1"); got=${got%% *}; [ "$got" = "$2" ] || die "digest mismatch: $1"; }
st(){ "/seed/native-$1-linux.elf" < "$2" > "$3" || die "$1"; }
build(){
 src=$1; reg=$2; sca=$3; g0=$4; g1=$5; s5=$6; out=$7
 n=$(size "$src"); [ "$n" -gt 0 ] && [ "$n" -le 1048576 ] || die 'source length'
 { qw 1048576 "$n" "$n" -1; widen "$src"; } > /tmp/one
 st source-inventory-builder /tmp/one /tmp/a
 [ "$(size /tmp/a)" -eq 4194304 ] && [ "$(read32 /tmp/a 0)" -eq 1 ] || die S1
 n=$(read32 /tmp/a 1); [ "$n" -gt 0 ] && [ "$n" -le 262144 ] || die inventory
 { qw 1048576 $n "$g0" "$g1" 0 0 0 0 0 0; grab /tmp/a 8192 "$((4*n))"; } > /tmp/two
 st source-inventory-resolver /tmp/two /tmp/b
 [ "$(size /tmp/b)" -eq 4194304 ] && [ "$(read32 /tmp/b 0)" -eq 1 ] || die S2
 n=$(read32 /tmp/b 1); [ "$n" -gt 0 ] && [ "$n" -le 760000 ] || die resolved
 { qw 1048576 760000; grab /tmp/b 8192 "$((4*n))"; } > /tmp/three
 bb truncate -s 3040016 /tmp/three
 st record-projector /tmp/three /tmp/c
 [ "$(size /tmp/c)" -eq 4194304 ] && [ "$(read32 /tmp/c 11004)" -eq 91001 ] || die S3
 m=$(read32 /tmp/c 11005); [ "$m" -gt 0 ] && [ "$m" -le 207513 ] || die IR
 n=$((4+5*m)); { qw 2097152 "$((n+1963))"; grab /tmp/c 44016 "$((4*n))"; bb cat /out/atlas.s32; } > /tmp/four
 st record-emitter /tmp/four /tmp/d
 [ "$(size /tmp/d)" -eq 8388608 ] && [ "$(read32 /tmp/d 0)" -eq 1 ] && [ "$(read32 /tmp/d 3)" -eq 1 ] || die S4
 n=$(read32 /tmp/d 1); off=$(read32 /tmp/d 2)
 [ "$n" -gt 0 ] && [ "$n" -le 1835008 ] && [ "$off" -lt "$n" ] || die machine
 { qw 2097152 "$((8+n))"; dw 92001 $n $off "$reg" "$sca" 0 5 0; grab /tmp/d 1048576 "$((4*n))"; } > /tmp/five
 "$s5" < /tmp/five > /tmp/e || die S5
 [ "$(size /tmp/e)" -eq 8388608 ] && [ "$(read32 /tmp/e 0)" -eq 1 ] || die S5
 n=$(read32 /tmp/e 1); [ "$n" -gt 176 ] && [ "$n" -le 1834995 ] || die ELF
 grab /tmp/e 256 "$((4*n))" | narrow > "$out"
 [ "$(size "$out")" -eq "$n" ] || die size
 bb chmod 700 "$out"
}
case "$1" in
 genesis)
  [ -z "$(bb ls -A /out)" ] || die 'nonempty output'
  atlas > /tmp/at; check /tmp/at 08acb4c2026bd252fecbd2f67b4dedc8f5a43fc1f8135bb35c3dca78f4e42ba4
  bb cp /tmp/at /out/atlas.s32
  build /src/special.gs 2 0 2097152 1835016 /seed/native-record-elf-linker-linux.elf /out/s5.elf
  check /out/s5.elf 95bc40c3bd7c0c9913bac2a4ec299405747b092bcbc6fc184eb462ba2aa4588b
  build /src/emitter.gs 1 0 2048 0 /out/s5.elf /out/emitter.elf
  check /out/emitter.elf 30423b4e1915e4e3aeef6e1b4d739d434a686fc765747bee8ac817d75819cdb4
 ;;
 *) die 'unknown mode';;
esac
