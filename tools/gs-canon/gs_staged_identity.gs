import "std/slice.gs"
import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"

// Native staged identity binder. Inputs are exact read-only artifacts from
// fixed Git plumbing: frozen raw index, NUL stage manifest, planner receipt,
// and staged blob SHA256 rows. No checkout mutation or command execution.
// Supported index v2/v3, regular stage-zero entries, SHA1/SHA256 OID widths.
// SHA1 body checksum is verified by the fixed host adapter; native comparator
// also checks raw trailer/manifest/OIDs and hashes complete index with SHA256.
// SHA256 index bodies are independently checked natively.
/// Isolated scalar state.
effect(mmap) fn ix_g(st:int,k:int)->int=buf_u64(st,k*8);
/// Store scalar state.
effect(mmap) fn ix_s(st:int,k:int,v:int)->int=buf_set_u64(st,k*8,v);
/// Plan input buffer (8 MiB).
fn ix_plan(st:int)->int=st+1048576;
/// Frozen raw Git index input (16 MiB).
fn ix_index(st:int)->int=st+9437184;
/// NUL-delimited exact Git ls-files --stage input (16 MiB).
fn ix_stage(st:int)->int=st+26214400;
/// Staged blob digest table input (8 MiB).
fn ix_blobs(st:int)->int=st+42991616;
/// Parsed index entry table (path ptr/len, mode, raw OID ptr).
fn ix_ent(st:int,i:int)->int=st+51380224+i*40;
/// Required identity table (path ptr/len, expected SHA ptr, index id, PATH seen).
fn ix_req(st:int,i:int)->int=st+52700000+i*40;
/// Index-id to required row mapping, zero absent.
fn ix_map(st:int,i:int)->int=st+53030000+i*8;
/// Seen selected gate identifiers for exact plan cardinality.
fn ix_gate(st:int,i:int)->int=st+53300000+i*16;
/// Observed regular-file byte count for each required path.
fn ix_req_size(st:int,i:int)->int=st+53400000+i*8;
/// Temporary plan/manifest fields, offset and length.
fn ix_field(st:int,i:int)->int=st+512+i*16;
/// Stable literal storage, final word stores exact length.
fn ix_litptr(st:int,k:int)->int=st+20000+k*128;
/// Materialize exact control literals in the isolated scratch arena.
effect(mmap) fn ix_literals(st:int)->int=
  (buf_set_u64(ix_litptr(st,0),0,8315181416903224621)+
   buf_set_u64(ix_litptr(st,0),8,116)+
   buf_set_u64(ix_litptr(st,0),120,9)+
   buf_set_u64(ix_litptr(st,1),0,110425377221933)+
   buf_set_u64(ix_litptr(st,1),120,6)+
   buf_set_u64(ix_litptr(st,2),0,828467315)+
   buf_set_u64(ix_litptr(st,2),120,4)+
   buf_set_u64(ix_litptr(st,3),0,59602106411123)+
   buf_set_u64(ix_litptr(st,3),120,6)+
   buf_set_u64(ix_litptr(st,4),0,5062432190283862855)+
   buf_set_u64(ix_litptr(st,4),8,5791422710378874182)+
   buf_set_u64(ix_litptr(st,4),16,7306087009985904972)+
   buf_set_u64(ix_litptr(st,4),24,5642833604875997757)+
   buf_set_u64(ix_litptr(st,4),32,8458716092899023180)+
   buf_set_u64(ix_litptr(st,4),40,7309940536736245108)+
   buf_set_u64(ix_litptr(st,4),48,7310010034507834732)+
   buf_set_u64(ix_litptr(st,4),56,207189795937)+
   buf_set_u64(ix_litptr(st,4),120,61)+
   buf_set_u64(ix_litptr(st,5),0,20071912278606147)+
   buf_set_u64(ix_litptr(st,5),120,7)+
   buf_set_u64(ix_litptr(st,6),0,1145390419)+
   buf_set_u64(ix_litptr(st,6),120,4)+
   buf_set_u64(ix_litptr(st,7),0,4995159683649590594)+
   buf_set_u64(ix_litptr(st,7),8,98210136934727)+
   buf_set_u64(ix_litptr(st,7),120,14)+
   buf_set_u64(ix_litptr(st,8),0,5135601519189907525)+
   buf_set_u64(ix_litptr(st,8),8,383633347401)+
   buf_set_u64(ix_litptr(st,8),120,13)+
   buf_set_u64(ix_litptr(st,9),0,19216470974220355)+
   buf_set_u64(ix_litptr(st,9),120,7)+
   buf_set_u64(ix_litptr(st,10),0,1213481296)+
   buf_set_u64(ix_litptr(st,10),120,4)+
   buf_set_u64(ix_litptr(st,11),0,1163149639)+
   buf_set_u64(ix_litptr(st,11),120,4)+
   buf_set_u64(ix_litptr(st,12),0,4919433053720495442)+
   buf_set_u64(ix_litptr(st,12),120,8)+
   buf_set_u64(ix_litptr(st,13),0,4995694080727797571)+
   buf_set_u64(ix_litptr(st,13),120,8)+
   buf_set_u64(ix_litptr(st,14),0,5062432190283862855)+
   buf_set_u64(ix_litptr(st,14),8,5791422710378874182)+
   buf_set_u64(ix_litptr(st,14),16,2325069367488692556)+
   buf_set_u64(ix_litptr(st,14),24,7234316346692756851)+
   buf_set_u64(ix_litptr(st,14),32,61)+
   buf_set_u64(ix_litptr(st,14),120,33)+
   buf_set_u64(ix_litptr(st,15),0,7310597164893758752)+
   buf_set_u64(ix_litptr(st,15),8,7308327836156181860)+
   buf_set_u64(ix_litptr(st,15),16,7233174018434888545)+
   buf_set_u64(ix_litptr(st,15),24,3161465)+
   buf_set_u64(ix_litptr(st,15),120,27)+
   buf_set_u64(ix_litptr(st,16),0,7738140083767699811)+
   buf_set_u64(ix_litptr(st,16),8,508743134835)+
   buf_set_u64(ix_litptr(st,16),120,13)+
   buf_set_u64(ix_litptr(st,17),0,7021802808247545698)+
   buf_set_u64(ix_litptr(st,17),8,7306372609525362544)+
   buf_set_u64(ix_litptr(st,17),16,3762299225194901092)+
   buf_set_u64(ix_litptr(st,17),24,1718379822)+
   buf_set_u64(ix_litptr(st,17),120,28)+
   buf_set_u64(ix_litptr(st,18),0,7162256579380603235)+
   buf_set_u64(ix_litptr(st,18),8,3342916023612484980)+
   buf_set_u64(ix_litptr(st,18),16,7762804)+
   buf_set_u64(ix_litptr(st,18),120,19)+
   buf_set_u64(ix_litptr(st,19),0,7162256579380603235)+
   buf_set_u64(ix_litptr(st,19),8,8371738044791074164)+
   buf_set_u64(ix_litptr(st,19),16,30323)+
   buf_set_u64(ix_litptr(st,19),120,18)+
   buf_set_u64(ix_litptr(st,20),0,8029084054905253923)+
   buf_set_u64(ix_litptr(st,20),8,8289266993149338980)+
   buf_set_u64(ix_litptr(st,20),16,7526464287068873076)+
   buf_set_u64(ix_litptr(st,20),24,8392847172285313633)+
   buf_set_u64(ix_litptr(st,20),32,29541)+
   buf_set_u64(ix_litptr(st,20),120,34)+
   buf_set_u64(ix_litptr(st,21),0,4992030542395298631)+
   buf_set_u64(ix_litptr(st,21),8,5283934322217803588)+
   buf_set_u64(ix_litptr(st,21),16,11207018764628)+
   buf_set_u64(ix_litptr(st,21),120,22)+
   buf_set_u64(ix_litptr(st,22),0,46)+
   buf_set_u64(ix_litptr(st,22),120,1)+
   buf_set_u64(ix_litptr(st,23),0,57398852071473)+
   buf_set_u64(ix_litptr(st,23),120,6)+
   buf_set_u64(ix_litptr(st,24),0,58502675443761)+
   buf_set_u64(ix_litptr(st,24),120,6))&0;

/// Compare a byte pair exactly.
effect(mmap) fn ix_eq_step(ok:int,i:int,a:int,b:int)->int=ok==1&&buf_byte(a,i)==buf_byte(b,i)?1:0;
/// Exact bounded byte-slice equality.
effect(mmap) fn ix_eq(a:int,n:int,b:int,k:int)->int=n==k&&n>=0?iterate(ix_eq_step,n,1,a,b):0;
/// Compare against an exact materialized literal.
effect(mmap) fn ix_lit_eq(st:int,k:int,p:int,n:int)->int=
  let x=ix_litptr(st,k) in ix_eq(x,buf_u64(x,120),p,n);
/// Copy bounded bytes without relying on NUL termination.
effect(mmap) fn ix_copy_step(a:int,i:int,d:int,s:int)->int=a+(buf_set_byte(d,i,buf_byte(s,i))&0);
/// Copy exact source slice.
effect(mmap) fn ix_copy(d:int,s:int,n:int)->int=iterate(ix_copy_step,n,0,d,s);
/// Read one bounded regular-file chunk.
effect(read,mmap) fn ix_read_step(a:int,i:int,fd:int,p:int,n:int)->int=
  a<0||a>=n?a:let rem=n-a in let want=rem>65536?65536:rem in
  let got=sys_read(fd,p+a,want) in got<=0||got>want?0-1:a+got;
/// Exact bounded input artifact read, symlink leaf rejected, actual EOF required.
effect(openat,read,close,fstat,mmap) fn ix_read(path:int,p:int,cap:int,stat:int)->int=
  let fd=sys_openat(0-100,path,657408,0) in fd<0?0-1:
  let rc=sys_fstat(fd,stat) in let sz=bslice_get_u64_le(stat,48) in
  let ok=rc==0&&(bslice_get_u32_le(stat,24)&61440)==32768&&sz>=0&&sz<=cap?1:0 in
  let n=ok==1?iterate(ix_read_step,512,0,fd,p,sz):0-1 in
  let eof=ok==1&&n==sz?sys_read(fd,stat+128,1):0-1 in
  let sr=ok==1&&eof==0?sys_fstat(fd,stat+256):0-1 in let cl=sys_close(fd) in
  ok==1&&n==sz&&eof==0&&sr==0&&cl==0&&ix_stat_same(stat,stat+256)==1?n:0-1;
/// Big-endian Git index u16.
effect(mmap) fn ix_be16(p:int,o:int)->int=(buf_byte(p,o)<<8)|buf_byte(p,o+1);
/// Big-endian Git index u32.
effect(mmap) fn ix_be32(p:int,o:int)->int=(buf_byte(p,o)<<24)|(buf_byte(p,o+1)<<16)|(buf_byte(p,o+2)<<8)|buf_byte(p,o+3);
/// Recognize strictly lowercase hexadecimal receipt bytes.
effect(mmap) fn ix_hex_step(ok:int,i:int,p:int)->int=
  let c=buf_byte(p,i) in ok==1&&((c>=48&&c<=57)||(c>=97&&c<=102))?1:0;
/// Require an exact hex slice width.
effect(mmap) fn ix_hex(p:int,n:int,want:int)->int=n==want&&iterate(ix_hex_step,n,1,p)==1?1:0;
/// Convert one nibble to lowercase hex ASCII.
fn ix_nib(v:int)->int=(v&15)<10?48+(v&15):87+(v&15);
/// Compare one raw Git OID byte to its exact hex pair.
effect(mmap) fn ix_oid_step(ok:int,i:int,raw:int,hex:int)->int=
  let v=buf_byte(raw,i) in ok==1&&buf_byte(hex,i*2)==ix_nib(v>>4)&&buf_byte(hex,i*2+1)==ix_nib(v)?1:0;
/// Convert raw OID bytes to exact hex in caller scratch.
effect(mmap) fn ix_oid_emit_step(a:int,i:int,raw:int,out:int)->int=
  let v=buf_byte(raw,i) in a+((buf_set_byte(out,i*2,ix_nib(v>>4))+buf_set_byte(out,i*2+1,ix_nib(v)))&0);
/// Reject null OID entries (including intent-to-add).
effect(mmap) fn ix_nonzero_step(a:int,i:int,p:int)->int=a!=0||buf_byte(p,i)!=0?1:0;
/// Locate first NUL in a bounded index name.
effect(mmap) fn ix_nul_step(a:int,i:int,p:int)->int=a>=0?a:buf_byte(p,i)==0?i:0-1;
/// Verify all entry padding bytes are zero.
effect(mmap) fn ix_zero_step(ok:int,i:int,p:int)->int=ok==1&&buf_byte(p,i)==0?1:0;
/// Canonical relative Git path components; unrelated paths may contain UTF8/@.
effect(mmap) fn ix_path_part(a:int,i:int,p:int,n:int)->int=
  a<0?0-1:(i==n||buf_byte(p,i)==47)?
  (let l=i-a in l<=0||(l==1&&buf_byte(p,a)==46)||(l==2&&buf_byte(p,a)==46&&buf_byte(p,a+1)==46)?0-1:i+1):
  buf_byte(p,i)==0?0-1:a;
/// Require no absolute or traversal component; bounded path bytes.
effect(mmap) fn ix_path_valid(p:int,n:int)->int=
  n>0&&n<=4095&&buf_byte(p,0)!=47&&iterate(ix_path_part,n+1,0,p,n)>=0?1:0;
/// Lexicographic unsigned-byte comparison for sorted Git index identities.
effect(mmap) fn ix_cmp_step(a:int,i:int,p:int,q:int)->int=
  a!=0?a:let x=buf_byte(p,i) in let y=buf_byte(q,i) in x<y?0-1:x>y?1:0;
/// Compare two canonical Git path slices exactly.
effect(mmap) fn ix_cmp(p:int,n:int,q:int,k:int)->int=
  let m=n<k?n:k in let r=iterate(ix_cmp_step,m,0,p,q) in r!=0?r:n<k?0-1:n>k?1:0;
/// Exact mode text in the NUL Git stage manifest or staged blob table.
effect(mmap) fn ix_mode_eq(st:int,mode:int,p:int,n:int)->int=
  ix_lit_eq(st,mode==33188?23:24,p,n);
/// Compare one complete raw index entry to its Git --stage -z record.
effect(mmap) fn ix_stage_match(st:int,mode:int,oid:int,path:int,n:int)->int=
  let sp=ix_g(st,5) in let ow=ix_g(st,0) in let b=ix_stage(st) in
  let tail=sp+7+ow*2 in let end=tail+3+n in
  end>=ix_g(st,2)||ix_mode_eq(st,mode,b+sp,6)!=1||buf_byte(b,sp+6)!=32||
  iterate(ix_oid_step,ow,1,oid,b+sp+7)!=1||buf_byte(b,tail)!=32||buf_byte(b,tail+1)!=48||
  buf_byte(b,tail+2)!=9||ix_eq(b+tail+3,n,path,n)!=1||buf_byte(b,end)!=0?0:
  1+(ix_s(st,5,end+1)&0);
/// Parse one bounded ordinary Git index entry and cross-check Git stage manifest.
effect(mmap) fn ix_entry_step(ok:int,i:int,st:int)->int=
  ok==0?0:
  let p=ix_index(st) in let ow=ix_g(st,0) in let body=ix_g(st,1)-ow in
  let pos=ix_g(st,4) in let fixed=42+ow in
  pos+fixed>=body?0:
  let mode=ix_be32(p,pos+24) in let flags=ix_be16(p,pos+40+ow) in
  mode!=33188&&mode!=33261?0:
  (flags&61440)!=0?0:
  let po=pos+fixed in let rem=body-po in let lim=rem>4096?4096:rem in
  let len=iterate(ix_nul_step,lim,0-1,p+po) in
  len<=0||len>4095||(flags&4095)!=len||ix_path_valid(p+po,len)!=1?0:
  let entlen=((fixed+len+1+7)/8)*8 in let end=pos+entlen in
  end>body||iterate(ix_zero_step,end-(po+len),1,p+po+len)!=1||
  iterate(ix_nonzero_step,ow,0,p+pos+40)!=1?0:
  i>0&&ix_cmp(buf_u64(ix_ent(st,i-1),0),buf_u64(ix_ent(st,i-1),8),p+po,len)>=0?0:
  ix_stage_match(st,mode,p+pos+40,p+po,len)!=1?0:
  let row=ix_ent(st,i) in
  1+((buf_set_u64(row,0,p+po)+buf_set_u64(row,8,len)+buf_set_u64(row,16,mode)+buf_set_u64(row,24,p+pos+40)+ix_s(st,4,end))&0);
/// Recognize standard optional index extensions only; reject link/sdir/unknown.
effect(mmap) fn ix_extension_ok(p:int)->int=
  let a=ix_be32(p,0) in
  a==1414677829||a==1380275523||a==1431196754||a==1179864398||a==1162824005||a==1229279060?1:0;
/// Walk one length-delimited optional extension, never ignore invalid bounds.
effect(mmap) fn ix_ext_step(ok:int,i:int,st:int,end:int)->int=
  ok==0?0:let pos=ix_g(st,4) in pos==end?1:
  pos+8>end?0:
  let p=ix_index(st)+pos in let n=ix_be32(p,4) in
  ix_extension_ok(p)!=1||n<0||pos+8+n>end?0:1+(ix_s(st,4,pos+8+n)&0);
/// Exact SHA256 of a bounded artifact into lowercase hex receipt field.
effect(mmap) fn ix_sha(st:int,p:int,n:int,dst:int)->int=
  let c=st+4096 in let a=s256_init(c) in let b=s256_update(c+(a&0),p,n) in
  let f=s256_final_hex(c+(b&0)) in ix_copy(dst,c+240+(f&0),64);
/// Parse complete supported index and stage manifest; checksum width pinned.
effect(mmap) fn ix_index_parse(st:int,checksum:int)->int=
  let p=ix_index(st) in let n=ix_g(st,1) in let ow=ix_g(st,0) in
  n<12+ow||ix_be32(p,0)!=1145655875?0:
  let ver=ix_be32(p,4) in let cnt=ix_be32(p,8) in
  (ver!=2&&ver!=3)||cnt<=0||cnt>32768||ix_hex(checksum,bslice_cstr_len(checksum,65),ow*2)!=1?0:
  iterate(ix_oid_step,ow,1,p+n-ow,checksum)!=1?0:
  let sum=ow==32?ix_sha(st,p,n-ow,st+24000):0 in
  ow==32&&ix_eq(st+24000,64,checksum,64)!=1?0:
  let w=ix_s(st,3,cnt)+ix_s(st,4,12)+ix_s(st,5,0)+ix_s(st,14,ver) in
  let ok=iterate(ix_entry_step,cnt+(w&0)+(sum&0),1,st) in
  ok!=1||ix_g(st,5)!=ix_g(st,2)?0:
  let ext=iterate(ix_ext_step,1024,1,st,n-ow) in
  ext==1&&ix_g(st,4)==n-ow?1:0;
/// Binary search sorted index names without lossy path normalization.
effect(mmap) fn ix_find_step(a:int,i:int,st:int,p:int,n:int)->int=
  a>=0?a:let lo=ix_g(st,15) in let hi=ix_g(st,16) in lo>hi?0-1:
  let mid=(lo+hi)/2 in let row=ix_ent(st,mid) in
  let cmp=ix_cmp(p,n,buf_u64(row,0),buf_u64(row,8)) in cmp==0?mid:
  0-1+((cmp<0?ix_s(st,16,mid-1):ix_s(st,15,mid+1))&0);
/// Lookup exact staged index path.
effect(mmap) fn ix_find(st:int,p:int,n:int)->int=
  let w=ix_s(st,15,0)+ix_s(st,16,ix_g(st,3)-1) in iterate(ix_find_step,32+(w&0),0-1,st,p,n);
/// Precise mismatch diagnostic with identity path, no contents.
effect(write) fn ix_mismatch(p:int,n:int,kind:int)->int=
  let a=sys_write(2,"GS_QA_STAGED_IDENTITY_MISMATCH|",31) in let b=sys_write(2,p,n) in
  let c=kind==1?sys_write(2, "ERR: |MISSING_INDEX_PATH\n", 25):kind==2?sys_write(2, "ERR: |WORKTREE_CONTENT_OR_MODE\n", 31):sys_write(2, "ERR: |STAGED_BLOB_CONTENT\n", 26) in 13+((a+b+c)&0);
/// Add one required plan identity by exact staged index path; globals may dedup PATH.
effect(mmap,write) fn ix_add_req(st:int,p:int,n:int,sha:int,from_path:int)->int=
  ix_hex(sha,64,64)!=1||ix_path_valid(p,n)!=1?10:
  let id=ix_find(st,p,n) in id<0?ix_mismatch(p,n,1):
  let v=buf_u64(ix_map(st,id),0) in
  v>0?
    (let r=ix_req(st,v-1) in ix_eq(buf_u64(r,16),64,sha,64)!=1||(from_path==1&&buf_u64(r,32)!=0)?10:
     0+(buf_set_u64(r,32,from_path)&0)):
  let cnt=ix_g(st,7) in cnt>=8196?10:
  let r=ix_req(st,cnt) in
  (buf_set_u64(r,0,p)+buf_set_u64(r,8,n)+buf_set_u64(r,16,sha)+buf_set_u64(r,24,id)+buf_set_u64(r,32,from_path)+
   buf_set_u64(ix_map(st,id),0,cnt+1)+ix_s(st,7,cnt+1))&0;
/// Split a complete TSV line into exact non-empty field pointers.
effect(mmap) fn ix_split_step(a:int,i:int,st:int,p:int,n:int)->int=
  a<0?a:(i==n||buf_byte(p,i)==9)?
  (let k=ix_g(st,17) in i<=a||k>=8?0-1:
   let f=ix_field(st,k) in i+1+((buf_set_u64(f,0,p+a)+buf_set_u64(f,8,i-a)+ix_s(st,17,k+1))&0)):a;
/// Parse exact field count for plan and staged digest records.
effect(mmap) fn ix_split(st:int,p:int,n:int)->int=
  let w=ix_s(st,17,0) in let a=iterate(ix_split_step,n+1+(w&0),0,st,p,n) in a<0?0-1:ix_g(st,17);
/// Compare a parsed field to a fixed token.
effect(mmap) fn ix_field_is(st:int,i:int,k:int)->int=
  let f=ix_field(st,i) in ix_lit_eq(st,k,buf_u64(f,0),buf_u64(f,8));
/// Check parsed digest field.
effect(mmap) fn ix_field_hex(st:int,i:int,n:int)->int=
  let f=ix_field(st,i) in ix_hex(buf_u64(f,0),buf_u64(f,8),n);
/// Find duplicate gate ID in already observed plan rows.
effect(mmap) fn ix_gate_find(a:int,i:int,st:int,p:int,n:int)->int=
  a!=0?1:let r=ix_gate(st,i) in ix_eq(buf_u64(r,0),buf_u64(r,8),p,n);
/// Store exact unique selected gate identity; execution still unresolved.
effect(mmap) fn ix_gate_add(st:int,p:int,n:int)->int=
  let cnt=ix_g(st,9) in cnt>=4096||iterate(ix_gate_find,cnt,0,st,p,n)!=0?10:
  let r=ix_gate(st,cnt) in (buf_set_u64(r,0,p)+buf_set_u64(r,8,n)+ix_s(st,9,cnt+1))&0;
/// Parse decimal selected count up to next space.
effect(mmap) fn ix_dec_step(a:int,i:int,p:int)->int=
  a<0?a:let c=buf_byte(p,i) in c<48||c>57?0-1:a>4096?0-1:a*10+c-48;
/// Find exact delimiter within bounded slice.
effect(mmap) fn ix_space_step(a:int,i:int,p:int)->int=a>=0?a:buf_byte(p,i)==32?i:0-1;
/// Validate final plan summary cardinality and no release/execution claim.
effect(mmap) fn ix_summary(st:int,p:int,n:int)->int=
  let pre=ix_litptr(st,14) in let pl=buf_u64(pre,120) in let suf=ix_litptr(st,15) in let sl=buf_u64(suf,120) in
  n<=pl+sl||ix_eq(pre,pl,p,pl)!=1||ix_eq(suf,sl,p+n-sl,sl)!=1?10:
  let sp=iterate(ix_space_step,n-pl,0-1,p+pl) in sp<=0||sp>4?10:
  let v=iterate(ix_dec_step,sp,0,p+pl) in v!=ix_g(st,9)?10:0+(ix_s(st,11,1)&0);
/// Parse one exact planner receipt line, retaining every required path hash.
effect(mmap,write) fn ix_plan_line(st:int,p:int,n:int,row:int)->int=
  ix_g(st,11)!=0?10:
  row==0?(ix_lit_eq(st,4,p,n)==1?0:10):
  row>=1&&row<=5?
    (let f=ix_split(st,p,n) in f!=2||ix_field_is(st,0,4+row)!=1||ix_field_hex(st,1,64)!=1?10:
     row==5?0:
     let q=ix_litptr(st,15+row) in ix_add_req(st,q,buf_u64(q,120),buf_u64(ix_field(st,1),0),0)):
  let pre=ix_litptr(st,14) in let plen=buf_u64(pre,120) in
  n>=plen&&ix_eq(pre,plen,p,plen)==1?ix_summary(st,p,n):
  let f=ix_split(st,p,n) in
  f==4&&ix_field_is(st,0,10)==1?
    (ix_g(st,10)!=0?10:ix_field_is(st,2,12)!=1?13:ix_field_hex(st,3,64)!=1?10:
     let q=ix_field(st,1) in ix_add_req(st,buf_u64(q,0),buf_u64(q,8),buf_u64(ix_field(st,3),0),1)):
  f==7&&ix_field_is(st,0,11)==1?
    (ix_field_is(st,4,13)!=1?13:ix_field_hex(st,5,64)!=1||ix_field_hex(st,6,64)!=1?10:
     let w=ix_s(st,10,1) in let q=ix_field(st,1) in ix_gate_add(st+(w&0),buf_u64(q,0),buf_u64(q,8))):
  10;
/// Parse LF-terminated plan receipt without accepting partial rows or controls.
effect(mmap,write) fn ix_plan_step(a:int,i:int,st:int)->int=
  a<0?a:let c=buf_byte(ix_plan(st),i) in c==0||c==13?0-10:
  c!=10?a:
  let row=ix_g(st,8) in let rc=ix_plan_line(st,ix_plan(st)+a,i-a,row) in
  rc!=0?0-rc:i+1+(ix_s(st,8,row+1)&0);
/// Validate full observed plan receipt and required index paths.
effect(mmap,write) fn ix_plan_parse(st:int,n:int)->int=
  n<=0||buf_byte(ix_plan(st),n-1)!=10?10:
  let r=iterate(ix_plan_step,n,0,st) in r<0?0-r:
  r!=n||ix_g(st,11)!=1||ix_g(st,7)<4?10:0;

/// Compare two Linux stat snapshots without access-time (read may change atime).
effect(mmap) fn ix_stat_same(a:int,b:int)->int=
  buf_u64(a,0)==buf_u64(b,0)&&buf_u64(a,8)==buf_u64(b,8)&&
  bslice_get_u32_le(a,24)==bslice_get_u32_le(b,24)&&buf_u64(a,48)==buf_u64(b,48)&&
  buf_u64(a,88)==buf_u64(b,88)&&buf_u64(a,96)==buf_u64(b,96)&&
  buf_u64(a,104)==buf_u64(b,104)&&buf_u64(a,112)==buf_u64(b,112)?1:0;
/// Walk required worktree path components through a rooted descriptor, no symlinks.
effect(mmap,openat,close) fn ix_open_step(a:int,i:int,st:int,p:int,n:int)->int=
  a<0?a:(i==n||buf_byte(p,i)==47)?
  (let name=st+16384 in let l=i-a in let cp=ix_copy(name,p+a,l) in let z=buf_set_byte(name,l,0) in
   let prev=ix_g(st,18) in let fd=sys_openat(prev+((cp+z)&0),name,i==n?657408:720896,0) in
   let cl=prev==ix_g(st,13)?0:sys_close(prev) in let w=ix_s(st,18,fd) in fd<0?fd+((cl+w)&0):i+1+((cl+w)&0)):a;
/// Open one canonical required path inside already authorized repository cwd.
effect(mmap,openat,close) fn ix_open(st:int,p:int,n:int)->int=
  ix_path_valid(p,n)!=1?0-1:
  let w=ix_s(st,18,ix_g(st,13)) in let r=iterate(ix_open_step,n+1+(w&0),0,st,p,n) in r<0?r:ix_g(st,18);
/// Stream exact bounded worktree bytes into isolated SHA state.
effect(read,mmap) fn ix_hash_step(a:int,i:int,st:int,fd:int,n:int)->int=
  a<0||a>=n?a:
  let rem=n-a in let want=rem>65536?65536:rem in let p=st+131072 in
  let got=sys_read(fd,p,want) in got<=0||got>want?0-1:
  a+got+(s256_update(st+8192,p,got)&0);
/// Rehash current worktree bytes and Git executable mode; reject changed snapshot.
effect(mmap,openat,read,close,fstat,write) fn ix_verify_one(st:int,r:int)->int=
  let p=buf_u64(r,0) in let n=buf_u64(r,8) in let ent=ix_ent(st,buf_u64(r,24)) in
  let fd=ix_open(st,p,n) in fd<0?ix_mismatch(p,n,2):
  let stat=st+12288 in let rc=sys_fstat(fd,stat) in let m=bslice_get_u32_le(stat,24) in
  let sz=bslice_get_u64_le(stat,48) in let mode=(m&64)!=0?33261:33188 in
  let ok=rc==0&&(m&61440)==32768&&sz>=0&&sz<=16777216&&mode==buf_u64(ent,16)?1:0 in
  let c=st+8192 in let init=s256_init(c) in
  let got=ok==1?iterate(ix_hash_step,512+(init&0),0,st,fd,sz):0-1 in
  let eof=ok==1&&got==sz?sys_read(fd,stat+128,1):0-1 in
  let sr=ok==1&&eof==0?sys_fstat(fd,stat+256):0-1 in let cl=sys_close(fd) in
  ok!=1||got!=sz||eof!=0||sr!=0||cl!=0||ix_stat_same(stat,stat+256)!=1?ix_mismatch(p,n,2):
  let fin=s256_final_hex(c) in ix_eq(c+240+(fin&0),64,buf_u64(r,16),64)!=1?ix_mismatch(p,n,2):
  (buf_set_u64(ix_req_size(st,(r-ix_req(st,0))/40),0,sz)&0);
/// Verify every required worktree path before either request or bind output.
effect(mmap,openat,read,close,fstat,write) fn ix_verify_step(rc:int,i:int,st:int)->int=
  rc!=0?rc:ix_verify_one(st,ix_req(st,i));
/// Parse nonnegative declared staged blob size, capped consistently with plan.
effect(mmap) fn ix_size_step(a:int,i:int,p:int)->int=
  a<0?a:let c=buf_byte(p,i) in c<48||c>57||a>16777216?0-1:a*10+c-48;
/// Validate one complete staged blob receipt row in exact request order.
effect(mmap,write) fn ix_blob_line(st:int,p:int,n:int,row:int)->int=
  row==0?(ix_lit_eq(st,20,p,n)==1?0:10):
  row>ix_g(st,7)?10:
  let f=ix_split(st,p,n) in f!=5?10:
  let r=ix_req(st,row-1) in let ent=ix_ent(st,buf_u64(r,24)) in let ow=ix_g(st,0) in
  let path=ix_field(st,0) in let mode=ix_field(st,1) in let oid=ix_field(st,2) in let sha=ix_field(st,3) in let bytes=ix_field(st,4) in
  ix_eq(buf_u64(path,0),buf_u64(path,8),buf_u64(r,0),buf_u64(r,8))!=1||
  ix_mode_eq(st,buf_u64(ent,16),buf_u64(mode,0),buf_u64(mode,8))!=1||
  ix_hex(buf_u64(oid,0),buf_u64(oid,8),ow*2)!=1||
  iterate(ix_oid_step,ow,1,buf_u64(ent,24),buf_u64(oid,0))!=1||ix_field_hex(st,3,64)!=1?10:
  let v=iterate(ix_size_step,buf_u64(bytes,8),0,buf_u64(bytes,0)) in buf_u64(bytes,8)<=0||v<0||v>16777216?10:
  v!=buf_u64(ix_req_size(st,row-1),0)||ix_eq(buf_u64(sha,0),64,buf_u64(r,16),64)!=1?ix_mismatch(buf_u64(r,0),buf_u64(r,8),3):0;
/// Parse LF-terminated staged blob table, rejecting omitted or extra rows.
effect(mmap,write) fn ix_blob_step(a:int,i:int,st:int)->int=
  a<0?a:let c=buf_byte(ix_blobs(st),i) in c==0||c==13?0-10:
  c!=10?a:let row=ix_g(st,19) in let rc=ix_blob_line(st,ix_blobs(st)+a,i-a,row) in
  rc!=0?0-rc:i+1+(ix_s(st,19,row+1)&0);
/// Require one exact staged blob receipt per requested path.
effect(mmap,write) fn ix_blob_parse(st:int,n:int)->int=
  n<=0||buf_byte(ix_blobs(st),n-1)!=10?10:
  let r=iterate(ix_blob_step,n,0,st) in r<0?0-r:
  r!=n||ix_g(st,19)!=ix_g(st,7)+1?10:0;
/// Exact safe stdout write of a memory slice.
effect(write) fn ix_w(p:int,n:int)->int=sys_write(1,p,n)==n?1:0;
/// Emit one requested staged OID and expected content SHA (no command text).
effect(mmap,write) fn ix_request_row(ok:int,i:int,st:int)->int=
  ok==0?0:
  let r=ix_req(st,i) in let ent=ix_ent(st,buf_u64(r,24)) in let ow=ix_g(st,0) in
  let h=st+25000 in let z=iterate(ix_oid_emit_step,ow,0,buf_u64(ent,24),h) in
  let a=sys_write(1,"PATH\t",5) in let b=ix_w(buf_u64(r,0)+(z&0),buf_u64(r,8)) in let s=sys_write(1,"\t",1) in
  let c=ix_w(ix_litptr(st,buf_u64(ent,16)==33188?23:24),6) in let t=sys_write(1,"\t",1) in
  let d=ix_w(h,ow*2) in let u=sys_write(1,"\t",1) in let e=ix_w(buf_u64(r,16),64) in let f=sys_write(1,"\n",1) in
  a==5&&b==1&&s==1&&c==1&&t==1&&d==1&&u==1&&e==1&&f==1?1:0;
/// Emit bounded request only after exact index and observed worktree match.
effect(mmap,write) fn ix_emit_request(st:int)->int=
  let a=sys_write(1,"GS_QA_STAGED_REQUEST count=",27) in let b=sys_write_i64(1,ix_g(st,7)) in
  let c=sys_write(1," index_sha256=",14) in let d=ix_w(st+24000,64) in let e=sys_write(1,"\n",1) in
  let rows=iterate(ix_request_row,ix_g(st,7),1,st) in a>0&&b>=0&&c>0&&d==1&&e==1&&rows==1?0:203;
/// Emit one digest field of the identity-only bound receipt.
effect(write) fn ix_digest_line(st:int,k:int)->int=
  let a=k==0?sys_write(1,"INDEX_SHA256\t",13):k==1?sys_write(1,"STAGE_MANIFEST_SHA256\t",22):
    k==2?sys_write(1,"PLAN_SHA256\t",12):k==3?sys_write(1,"STAGED_BLOBS_SHA256\t",20):sys_write(1,"BOUND_RECEIPT_SHA256\t",21) in
  let b=ix_w(st+24000+k*64,64) in let c=sys_write(1,"\n",1) in a>0&&b==1&&c==1?1:0;
/// Emit exact index/worktree/blob identity binding, explicitly not execution proof.
effect(mmap,write) fn ix_emit_bound(st:int)->int=
  let c=st+4096 in let a=s256_init(c) in let p=ix_litptr(st,21) in
  let b=s256_update(c+(a&0),p,buf_u64(p,120)) in let z=s256_update(c+(b&0),st+24000,256) in
  let f=s256_final_hex(c+(z&0)) in let cp=ix_copy(st+24000+256,c+240+(f&0),64) in
  let h=sys_write(1,"GS_QA_STAGED_IDENTITY=PASS snapshot=INDEX_OBSERVED_MATCH required_paths=",72) in
  let n=sys_write_i64(1,ix_g(st,7)) in let s=sys_write(1," index_entries=",15) in let i=sys_write_i64(1,ix_g(st,3)) in
  let v=sys_write(1," index_version=",15) in let vv=sys_write_i64(1,ix_g(st,14)) in
  let o=sys_write(1," object_format=",15) in let fmt=ix_g(st,0)==20?sys_write(1,"sha1",4):sys_write(1,"sha256",6) in
  let end=sys_write(1," executed=0 release_ready=0\n",28) in
  let ds=ix_digest_line(st+(cp&0),0)+ix_digest_line(st,1)+ix_digest_line(st,2)+ix_digest_line(st,3)+ix_digest_line(st,4) in
  h>0&&n>=0&&s>0&&i>=0&&v>0&&vv>=0&&o>0&&fmt>0&&end>0&&ds==5?0:203;
/// Read all explicit snapshot artifacts and cross-check exact raw index and plan.
effect(mmap,openat,read,close,fstat,write) fn ix_run(st:int,mode:int)->int=
  let stat=st+12288 in
  let ni=ix_read(cli_argv_ptr(3),ix_index(st),16777216,stat) in
  let ns=ix_read(cli_argv_ptr(4),ix_stage(st),16777216,stat) in
  let np=ix_read(cli_argv_ptr(5),ix_plan(st),8388608,stat) in
  ni<=0||ns<=0||np<=0?203:
  let w=ix_s(st,1,ni)+ix_s(st,2,ns) in
  ix_index_parse(st+(w&0),cli_argv_ptr(6))!=1?10:
  let rc=ix_plan_parse(st,np) in rc!=0?rc:
  let h1=ix_sha(st,ix_index(st),ni,st+24000) in let h2=ix_sha(st,ix_stage(st),ns,st+24064) in
  let h3=ix_sha(st,ix_plan(st),np,st+24128) in
  let dot=ix_litptr(st,22) in let fd=sys_openat(0-100,dot+((h1+h2+h3)&0),720896,0) in fd<0?203:
  let s=ix_s(st,13,fd) in let ver=iterate(ix_verify_step,ix_g(st,7)+(s&0),0,st) in let cl=sys_close(fd) in
  ver!=0?ver:cl!=0?203:
  mode==1?ix_emit_request(st):
  let nb=ix_read(cli_argv_ptr(7),ix_blobs(st),8388608,stat) in nb<=0?203:
  let br=ix_blob_parse(st,nb) in br!=0?br:
  let h4=ix_sha(st,ix_blobs(st),nb,st+24192) in ix_emit_bound(st+(h4&0));
/// Native CLI accepts fixed request/bind modes and explicit object hash format.
effect(mmap,openat,read,close,fstat,write,exit_group) fn main(x:int)->int=
  let ac=cli_argc() in ac!=7&&ac!=8?sys_exit(201):
  let st=sys_mmap_rw(67108864) in st<=0?sys_exit(202):
  let w=ix_literals(st) in let a=cli_argv_ptr(1) in let fmt=cli_argv_ptr(2) in
  let mode=ix_lit_eq(st+(w&0),0,a,bslice_cstr_len(a,64))==1?1:ix_lit_eq(st,1,a,bslice_cstr_len(a,64))==1?2:0 in
  let ow=ix_lit_eq(st,2,fmt,bslice_cstr_len(fmt,16))==1?20:ix_lit_eq(st,3,fmt,bslice_cstr_len(fmt,16))==1?32:0 in
  mode==0||ow==0||(mode==1&&ac!=7)||(mode==2&&ac!=8)?sys_exit(201):
  let s=ix_s(st,0,ow) in let rc=ix_run(st+(s&0),mode) in
  rc==0?sys_exit(0):
  let m=sys_write(2,"GS_QA_STAGED_IDENTITY_FAIL rc=",30) in let n=sys_write_i64(2,rc) in let e=sys_write(2, "ERR: \n", 6) in
  sys_exit(rc+((m+n+e)&0));
