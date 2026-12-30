import "std/slice.gs"
import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"

// Passive fixture/receipt consistency only. Three explicit local TSV documents and
// one explicitly declared SHA-256 reference. Does not execute a test or inspect
// source files, Git, actual artifacts, build services, hosted CI, or publication.
// v1 bounded fixture profile: 64 KiB/table, 256 nonempty rows/table, ASCII LF/TSV,
// one local dependency inventory per project, native x86-64 CLI explicit exit.

/// One row occupies 288 bytes: 16 (ptr,len) cells, then raw row ptr/len.
effect(mmap) fn pr_row(t:int,r:int)->int = t+64+r*288;
/// Locate the fixed-width cell descriptor of a validated row.
effect(mmap) fn pr_cell(t:int,r:int,c:int)->int = pr_row(t,r)+c*16;
/// Read the absolute pointer stored in a validated cell.
effect(mmap) fn pr_ptr(c:int)->int = buf_u64(c,0);
/// Read the byte length stored in a validated cell.
effect(mmap) fn pr_len(c:int)->int = buf_u64(c,8);
/// Read the number of complete parsed data rows.
effect(mmap) fn pr_rows(t:int)->int = buf_u64(t,0);
/// Mark a malformed table and stop further scanning.
effect(mmap) fn pr_bad(t:int)->int = t+(buf_set_u64(t,32,1)&0);
/// Scan one canonical ASCII byte and record complete nonempty TSV cells.
effect(mmap) fn pr_scan(t:int,i:int,b:int,h:int)->int =
  buf_u64(t,32)!=0?t:
  let pos=h+i in let v=buf_byte(b,pos) in let row=pr_rows(t) in let col=buf_u64(t,8) in
  (v==9||v==10)?(
    let st=buf_u64(t,16) in let cols=buf_u64(t,40) in
    row>=256||col>=cols||pos<=st||(v==9&&col==cols-1)||(v==10&&col!=cols-1)?pr_bad(t):
    let a=buf_set_u64(pr_cell(t,row,col),0,b+st)+buf_set_u64(pr_cell(t,row,col),8,pos-st) in
    let z=buf_set_u64(t+(a&0),16,pos+1) in
    v==9 ? t+(buf_set_u64(t+(z&0),8,col+1)&0) :
      let rs=buf_u64(t,24) in let rp=pr_row(t,row) in
      let q=buf_set_u64(rp,256,b+rs)+buf_set_u64(rp,264,pos-rs+1) in
      let m=buf_set_u64(t+(q&0),24,pos+1)+buf_set_u64(t,8,0)+buf_set_u64(t,0,row+1) in t+(m&0)
  ):(v<33||v>126)?pr_bad(t):t;
/// Validate bounded table framing and record row/cell descriptors.
effect(mmap) fn pr_parse(t:int,b:int,n:int,h:int,cols:int)->bool =
  n<=h||n>65536||buf_byte(b,n-1)!=10?false:
  let k=buf_set_u64(t,0,0)+buf_set_u64(t,8,0)+buf_set_u64(t,16,h)+buf_set_u64(t,24,h)+buf_set_u64(t,32,0)+buf_set_u64(t,40,cols) in
  let q=iterate(pr_scan,n-h,t+(k&0),b,h) in
  buf_u64(q,32)==0&&pr_rows(q)>0&&buf_u64(q,8)==0&&buf_u64(q,16)==n;

/// Accumulate byte equality over exact supplied lengths.
effect(mmap) fn pr_byte_eq(ok:int,i:int,a:int,b:int)->int = ok==1&&buf_byte(a,i)==buf_byte(b,i)?1:0;
/// Compare same-length byte ranges, not strings or paths.
effect(mmap) fn pr_bytes(a:int,b:int,n:int)->bool = iterate(pr_byte_eq,n,1,a,b)==1;
/// Compare complete validated cell values with exact length.
effect(mmap) fn pr_eq(a:int,b:int)->bool = pr_len(a)==pr_len(b)&&pr_bytes(pr_ptr(a),pr_ptr(b),pr_len(a));
/// Validate one lowercase hexadecimal byte.
effect(mmap) fn pr_hex_step(ok:int,i:int,p:int)->int = let c=buf_byte(p,i) in ok==1&&((c>=48&&c<=57)||(c>=97&&c<=102))?1:0;
/// Require a fixed-width lowercase hexadecimal value.
effect(mmap) fn pr_hex(p:int,n:int,w:int)->bool = n==w&&iterate(pr_hex_step,n,1,p)==1;
/// Require an exact digest spelling in a validated cell.
effect(mmap) fn pr_hash(c:int,w:int)->bool = pr_hex(pr_ptr(c),pr_len(c),w);
/// Track nonempty lowercase alphanumeric identifier segments.
effect(mmap) fn pr_name_step(st:int,i:int,p:int)->int = let c=buf_byte(p,i) in st==0?0:((c>=97&&c<=122)||(c>=48&&c<=57))?1:(c==45&&st==1)?2:0;
/// Require a lowercase name, bounded to 64 bytes with nonempty hyphen segments.
effect(mmap) fn pr_name_ptr(p:int,n:int)->bool = n>=1&&n<=64&&buf_byte(p,0)>=97&&buf_byte(p,0)<=122&&iterate(pr_name_step,n,2,p)==1;
/// Validate an exact project or case identifier.
effect(mmap) fn pr_name(c:int)->bool = pr_name_ptr(pr_ptr(c),pr_len(c));
/// Validate inert cases/<canonical-name>.gs data spelling; never open this path.
effect(mmap) fn pr_source(c:int)->bool = let p=pr_ptr(c) in let n=pr_len(c) in n>=10&&n<=73&&buf_byte(p,0)==99&&buf_byte(p,1)==97&&buf_byte(p,2)==115&&buf_byte(p,3)==101&&buf_byte(p,4)==115&&buf_byte(p,5)==47&&buf_byte(p,n-3)==46&&buf_byte(p,n-2)==103&&buf_byte(p,n-1)==115&&pr_name_ptr(p+6,n-9);
/// Parse one decimal return-code digit without accepting signs.
effect(mmap) fn pr_rc_step(v:int,i:int,p:int)->int = let c=buf_byte(p,i) in v<0||c<48||c>57?0-1:v*10+c-48;
/// Require canonical decimal local status 0 through 255.
effect(mmap) fn pr_rc(c:int)->int = let p=pr_ptr(c) in let n=pr_len(c) in n<1||n>3||(n>1&&buf_byte(p,0)==48)?0-1:let v=iterate(pr_rc_step,n,0,p) in v<0||v>255?0-1:v;
/// Check one uppercase diagnostic-token byte.
effect(mmap) fn pr_diag_step(ok:int,i:int,p:int)->int = let c=buf_byte(p,i) in ok==1&&((c>=65&&c<=90)||(c>=48&&c<=57)||c==95)?1:0;
/// Validate the bounded E_ diagnostic code spelling, not its truth.
effect(mmap) fn pr_diagnostic(c:int)->bool = let p=pr_ptr(c) in let n=pr_len(c) in n>=3&&n<=96&&buf_byte(p,0)==69&&buf_byte(p,1)==95&&iterate(pr_diag_step,n-2,1,p+2)==1;
/// Match the exact FIXTURE_SOURCE_SHA256 token.
effect(mmap) fn pr_fixture(c:int)->bool = let p=pr_ptr(c) in pr_len(c)==21 && buf_u64(p,0)==6864983733436959046 && buf_u64(p,8)==6007596583381978963 && buf_byte(p,16)==72 && buf_byte(p,17)==65 && buf_byte(p,18)==50 && buf_byte(p,19)==53 && buf_byte(p,20)==54;
/// Match the exact x86_64-linux-elf64 token.
effect(mmap) fn pr_x86(c:int)->bool = let p=pr_ptr(c) in pr_len(c)==18 && buf_u64(p,0)==7794943938178463864 && buf_u64(p,8)==7380385135322295913 && buf_byte(p,16)==54 && buf_byte(p,17)==52;
/// Match the exact CLI_EXPLICIT_EXIT token.
effect(mmap) fn pr_entry(c:int)->bool = let p=pr_ptr(c) in pr_len(c)==17 && buf_u64(p,0)==5498992199994002499 && buf_u64(p,8)==5285050438457574217 && buf_byte(p,16)==84;
/// Match the exact LOCAL_SOURCE_ONLY token.
effect(mmap) fn pr_local(c:int)->bool = let p=pr_ptr(c) in pr_len(c)==17 && buf_u64(p,0)==5716017133180374860 && buf_u64(p,8)==5498419465668481621 && buf_byte(p,16)==89;
/// Match the exact REQUIRED token.
effect(mmap) fn pr_required(c:int)->bool = let p=pr_ptr(c) in pr_len(c)==8 && buf_u64(p,0)==4919428642889614674;
/// Match the exact COMPILE_REJECT token.
effect(mmap) fn pr_compile_reject(c:int)->bool = let p=pr_ptr(c) in pr_len(c)==14 && buf_u64(p,0)==6864977084759756611 && buf_byte(p,8)==82 && buf_byte(p,9)==69 && buf_byte(p,10)==74 && buf_byte(p,11)==69 && buf_byte(p,12)==67 && buf_byte(p,13)==84;
/// Match the exact RUN_OK token.
effect(mmap) fn pr_run_ok(c:int)->bool = let p=pr_ptr(c) in pr_len(c)==6 && buf_byte(p,0)==82 && buf_byte(p,1)==85 && buf_byte(p,2)==78 && buf_byte(p,3)==95 && buf_byte(p,4)==79 && buf_byte(p,5)==75;
/// Match the exact RUN_REJECT token.
effect(mmap) fn pr_run_reject(c:int)->bool = let p=pr_ptr(c) in pr_len(c)==10 && buf_u64(p,0)==4992879356982220114 && buf_byte(p,8)==67 && buf_byte(p,9)==84;
/// Match the exact NOT_APPLICABLE token.
effect(mmap) fn pr_na(c:int)->bool = let p=pr_ptr(c) in pr_len(c)==14 && buf_u64(p,0)==5498983386721832782 && buf_byte(p,8)==73 && buf_byte(p,9)==67 && buf_byte(p,10)==65 && buf_byte(p,11)==66 && buf_byte(p,12)==76 && buf_byte(p,13)==69;
/// Match the exact NONE token.
effect(mmap) fn pr_none(c:int)->bool = let p=pr_ptr(c) in pr_len(c)==4 && buf_byte(p,0)==78 && buf_byte(p,1)==79 && buf_byte(p,2)==78 && buf_byte(p,3)==69;
/// Match the exact ABSENT token.
effect(mmap) fn pr_absent(c:int)->bool = let p=pr_ptr(c) in pr_len(c)==6 && buf_byte(p,0)==65 && buf_byte(p,1)==66 && buf_byte(p,2)==83 && buf_byte(p,3)==69 && buf_byte(p,4)==78 && buf_byte(p,5)==84;
/// Match the exact PRESENT token.
effect(mmap) fn pr_present(c:int)->bool = let p=pr_ptr(c) in pr_len(c)==7 && buf_byte(p,0)==80 && buf_byte(p,1)==82 && buf_byte(p,2)==69 && buf_byte(p,3)==83 && buf_byte(p,4)==69 && buf_byte(p,5)==78 && buf_byte(p,6)==84;
/// Match the exact COMPLETE token.
effect(mmap) fn pr_complete(c:int)->bool = let p=pr_ptr(c) in pr_len(c)==8 && buf_u64(p,0)==4995694080727797571;
/// Match the exact COMPILE token.
effect(mmap) fn pr_compile(c:int)->bool = let p=pr_ptr(c) in pr_len(c)==7 && buf_byte(p,0)==67 && buf_byte(p,1)==79 && buf_byte(p,2)==77 && buf_byte(p,3)==80 && buf_byte(p,4)==73 && buf_byte(p,5)==76 && buf_byte(p,6)==69;
/// Match the exact RUN token.
effect(mmap) fn pr_run(c:int)->bool = let p=pr_ptr(c) in pr_len(c)==3 && buf_byte(p,0)==82 && buf_byte(p,1)==85 && buf_byte(p,2)==78;
/// Match the exact DET2 token.
effect(mmap) fn pr_det(c:int)->bool = let p=pr_ptr(c) in pr_len(c)==4 && buf_byte(p,0)==68 && buf_byte(p,1)==69 && buf_byte(p,2)==84 && buf_byte(p,3)==50;
/// Match the exact NOT_OBSERVED token.
effect(mmap) fn pr_no(c:int)->bool = let p=pr_ptr(c) in pr_len(c)==12 && buf_u64(p,0)==4995409320353222478 && buf_byte(p,8)==82 && buf_byte(p,9)==86 && buf_byte(p,10)==69 && buf_byte(p,11)==68;
/// Match the exact NOT_RUN token.
effect(mmap) fn pr_notrun(c:int)->bool = let p=pr_ptr(c) in pr_len(c)==7 && buf_byte(p,0)==78 && buf_byte(p,1)==79 && buf_byte(p,2)==84 && buf_byte(p,3)==95 && buf_byte(p,4)==82 && buf_byte(p,5)==85 && buf_byte(p,6)==78;
/// Match the exact UNKNOWN token.
effect(mmap) fn pr_unknown(c:int)->bool = let p=pr_ptr(c) in pr_len(c)==7 && buf_byte(p,0)==85 && buf_byte(p,1)==78 && buf_byte(p,2)==75 && buf_byte(p,3)==78 && buf_byte(p,4)==79 && buf_byte(p,5)==87 && buf_byte(p,6)==78;
/// Match the exact TIMEOUT token.
effect(mmap) fn pr_timeout(c:int)->bool = let p=pr_ptr(c) in pr_len(c)==7 && buf_byte(p,0)==84 && buf_byte(p,1)==73 && buf_byte(p,2)==77 && buf_byte(p,3)==69 && buf_byte(p,4)==79 && buf_byte(p,5)==85 && buf_byte(p,6)==84;
/// Match the exact SYNTHETIC_UNKNOWN_REFERENCE token.
effect(mmap) fn pr_unknown_scope(c:int)->bool = let p=pr_ptr(c) in pr_len(c)==27 && buf_u64(p,0)==5283924439766817107 && buf_u64(p,8)==6291333289803603779 && buf_u64(p,16)==4995131104820354894 && buf_byte(p,24)==78 && buf_byte(p,25)==67 && buf_byte(p,26)==69;
/// Match the exact SYNTHETIC_TIMEOUT_REFERENCE token.
effect(mmap) fn pr_timeout_scope(c:int)->bool = let p=pr_ptr(c) in pr_len(c)==27 && buf_u64(p,0)==5283924439766817107 && buf_u64(p,8)==6147208214629080899 && buf_u64(p,16)==4995131104820354900 && buf_byte(p,24)==78 && buf_byte(p,25)==67 && buf_byte(p,26)==69;
/// Require the exact v1 project declaration column header.
effect(mmap) fn pr_header_p(b:int,n:int)->bool = n>=157 && buf_u64(b,0)==6878231818130125424 && buf_u64(b,8)==7165919078631695465 && buf_u64(b,16)==7598819853036248933 && buf_u64(b,24)==676787243064457588 && buf_u64(b,32)==7592898974566412147 && buf_u64(b,40)==8751179571793327726 && buf_u64(b,48)==663776485582599007 && buf_u64(b,56)==7311152443934401892 && buf_u64(b,64)==7526464377481819246 && buf_u64(b,72)==8029764243537867361 && buf_u64(b,80)==7448793707578942316 && buf_u64(b,88)==8316308364998964329 && buf_u64(b,96)==7234299921194446697 && buf_u64(b,104)==663776485582599007 && buf_u64(b,112)==7020372283271246963 && buf_u64(b,120)==8313491476120496494 && buf_u64(b,128)==7022247847402824040 && buf_u64(b,136)==8389754247119726450 && buf_u64(b,144)==8289272460413466994 && buf_byte(b,152)==99 && buf_byte(b,153)==111 && buf_byte(b,154)==112 && buf_byte(b,155)==101 && buf_byte(b,156)==10;
/// Require the exact v1 case declaration column header.
effect(mmap) fn pr_header_c(b:int,n:int)->bool = n>=224 && buf_u64(b,0)==6878231818130125424 && buf_u64(b,8)==6874027268361512041 && buf_u64(b,16)==7599104626776433769 && buf_u64(b,24)==8289284606649001330 && buf_u64(b,32)==7021216708135384431 && buf_u64(b,40)==7165919078631696500 && buf_u64(b,48)==3906083645759381349 && buf_u64(b,56)==8028901497253487625 && buf_u64(b,64)==7018986872818005363 && buf_u64(b,72)==7309474570563892530 && buf_u64(b,80)==7956008274177127523 && buf_u64(b,88)==8386658464824625508 && buf_u64(b,96)==7597692896550020197 && buf_u64(b,104)==8675350579924395372 && buf_u64(b,112)==8241416230018442608 && buf_u64(b,120)==8675350579924397685 && buf_u64(b,128)==8241416230018442608 && buf_u64(b,136)==8462092676167069301 && buf_u64(b,144)==3906083645759381364 && buf_u64(b,152)==7310577382458942729 && buf_u64(b,160)==8391155458742837092 && buf_u64(b,168)==7018986873036105060 && buf_u64(b,176)==7309474570563892530 && buf_u64(b,184)==7019251855102669923 && buf_u64(b,192)==676500317909511783 && buf_u64(b,200)==7234316346693023845 && buf_u64(b,208)==7161117485607051615 && buf_u64(b,216)==749132874941423476;
/// Require the exact v1 observation receipt column header.
effect(mmap) fn pr_header_o(b:int,n:int)->bool = n>=238 && buf_u64(b,0)==6878231818130125424 && buf_u64(b,8)==6874027268361512041 && buf_u64(b,16)==7020095206284944489 && buf_u64(b,24)==8313484861938884978 && buf_u64(b,32)==7092898066557198696 && buf_u64(b,40)==8028075772712478067 && buf_u64(b,48)==677075280903495534 && buf_u64(b,56)==7809644627923985780 && buf_u64(b,64)==7136346630775140447 && buf_u64(b,72)==8241417359411146095 && buf_u64(b,80)==7811898643973343587 && buf_u64(b,88)==8391735957915918181 && buf_u64(b,96)==663776485582599007 && buf_u64(b,104)==6874019606364516195 && buf_u64(b,112)==8313489272802145395 && buf_u64(b,120)==7594205000078877032 && buf_u64(b,128)==7163384721449052001 && buf_u64(b,136)==8241879124146086751 && buf_u64(b,144)==8313491407333910900 && buf_u64(b,152)==8390875748729381236 && buf_u64(b,160)==7526464355754403433 && buf_u64(b,168)==7959393300336947809 && buf_u64(b,176)==6876562813685559903 && buf_u64(b,184)==8313491484878074995 && buf_u64(b,192)==8462836778207961448 && buf_u64(b,200)==8246765349793652590 && buf_u64(b,208)==663776485582599007 && buf_u64(b,216)==7310294850634802532 && buf_u64(b,224)==679603092494317170 && buf_byte(b,232)==115 && buf_byte(b,233)==99 && buf_byte(b,234)==111 && buf_byte(b,235)==112 && buf_byte(b,236)==101 && buf_byte(b,237)==10;

/// Find a project identifier in column zero. Positive result is row+1.
effect(mmap) fn pr_find_project_step(v:int,i:int,t:int,id:int)->int = v!=0?v:pr_eq(pr_cell(t,i,0),id)?i+1:0;
/// Validate the named bounded receipt field or relationship.
effect(mmap) fn pr_find_project(t:int,id:int)->int = iterate(pr_find_project_step,pr_rows(t),0,t,id);
/// Retain the first row matching a project and case identity.
effect(mmap) fn pr_find_case_step(v:int,i:int,t:int,p:int,c:int)->int = v!=0?v:(pr_eq(pr_cell(t,i,0),p)&&pr_eq(pr_cell(t,i,1),c))?i+1:0;
/// Find a case by exact project and case columns, or zero.
effect(mmap) fn pr_find_case(t:int,p:int,c:int)->int = iterate(pr_find_case_step,pr_rows(t),0,t,p,c);

/// Validate one declared project identity and its case coverage.
effect(mmap) fn pr_project_row(ok:int,i:int,p:int,c:int)->int =
  let id=pr_cell(p,i,0) in
  ok==1&&pr_name(id)&&pr_find_project(p,id)==i+1&&pr_find_project(c,id)>0&&pr_fixture(pr_cell(p,i,1))&&pr_hash(pr_cell(p,i,2),64)&&pr_hash(pr_cell(p,i,3),64)&&pr_hash(pr_cell(p,i,4),40)&&pr_hash(pr_cell(p,i,5),64)&&pr_hash(pr_cell(p,i,6),64)&&pr_x86(pr_cell(p,i,7))&&pr_entry(pr_cell(p,i,8))&&pr_local(pr_cell(p,i,9))?1:0;
/// Two declarations for the same project-local source path must bind identical source bytes.
effect(mmap) fn pr_same_source_step(ok:int,i:int,c:int,j:int)->int =
  ok!=1?0:pr_eq(pr_cell(c,i,0),pr_cell(c,j,0))&&pr_eq(pr_cell(c,i,3),pr_cell(c,j,3))?pr_eq(pr_cell(c,i,4),pr_cell(c,j,4))?1:0:1;
/// Check required case identity, source/hash consistency and declared expectation shape.
effect(mmap) fn pr_case_row(ok:int,i:int,p:int,c:int)->int =
  let id=pr_cell(c,i,0) in let caseid=pr_cell(c,i,1) in let j=pr_find_project(p,id)-1 in
  ok!=1||j<0||!pr_name(caseid)||pr_find_case(c,id,caseid)!=i+1||!pr_required(pr_cell(c,i,2))||!pr_source(pr_cell(c,i,3))||!pr_hash(pr_cell(c,i,4),64)||!pr_eq(pr_cell(c,i,5),pr_cell(p,j,3))||iterate(pr_same_source_step,pr_rows(c),1,c,i)!=1?0:
  let kind=pr_cell(c,i,6) in let cr=pr_rc(pr_cell(c,i,7)) in let rr=pr_rc(pr_cell(c,i,8)) in
  pr_compile_reject(kind)?(cr>0&&pr_na(pr_cell(c,i,8))&&pr_na(pr_cell(c,i,9))&&pr_na(pr_cell(c,i,10))&&pr_diagnostic(pr_cell(c,i,11))&&pr_absent(pr_cell(c,i,12))?1:0):
  (((pr_run_ok(kind)&&rr==0)||(pr_run_reject(kind)&&rr>0))&&cr==0&&pr_hash(pr_cell(c,i,9),64)&&pr_hash(pr_cell(c,i,10),64)&&pr_none(pr_cell(c,i,11))&&pr_present(pr_cell(c,i,12)))?1:0;

/// Initialize domain separators for the explicit declaration digest and row identity.
effect(mmap) fn pr_domain(d:int)->int =
  buf_set_u64(d,0,4992890351847953223) + buf_set_u64(d,8,6869206888880231491) + buf_set_u64(d,16,6864983647402018116) + buf_set_byte(d,24,86) + buf_set_byte(d,25,49) + buf_set_byte(d,26,10) + buf_set_u64(d,64,4992890351847953223) + buf_set_u64(d,72,6869206888880231491) + buf_set_u64(d,80,3555133767105593667) + buf_set_byte(d,88,10) + buf_set_byte(d,128,9);
/// Recompute SHA-256 over exact supplied project and case TSV bytes plus domain separators.
effect(mmap) fn pr_reference(h:int,d:int,p:int,c:int,lens:int,ref:int)->bool =
  let pn=lens>>32 in let cn=lens&4294967295 in
  let q=s256_init(h) in let a=s256_update(h+(q&0),d,27) in let b=s256_update(h+(a&0),p,pn) in let e=s256_update(h+(b&0),d+64,25) in let f=s256_update(h+(e&0),c,cn) in let z=s256_final_hex(h+(f&0)) in pr_bytes(h+240+(z&0),ref,64);
/// Bind one observation to exact project and case declaration row bytes.
effect(mmap) fn pr_case_identity(h:int,d:int,p:int,c:int,ref:int)->bool =
  let q=s256_init(h) in let a=s256_update(h+(q&0),buf_u64(p,256),buf_u64(p,264)-1) in let b=s256_update(h+(a&0),d+128,1) in let f=s256_update(h+(b&0),buf_u64(c,256),buf_u64(c,264)) in let z=s256_final_hex(h+(f&0)) in pr_bytes(h+240+(z&0),ref,64);

/// Repeatedly accept short nonzero reads until the declared regular-file length is complete.
effect(read,mmap) fn pr_read_step(acc:int,i:int,fd:int,out:int,n:int)->int =
  acc<0||acc>=n?acc:let r=sys_read(fd,out+acc,n-acc) in r<=0?0-1:acc+r;
/// Read a bounded regular local TSV and require an actual EOF; -2 means cap exceeded.
effect(openat,read,close,fstat,mmap) fn pr_read_file(out:int,path:int,stat:int)->int =
  let fd=sys_openat(0-100,path,657408,0) in fd<0?0-1:
  let rc=sys_fstat(fd,stat) in let mode=bslice_get_u32_le(stat,24) in let sz=bslice_get_u64_le(stat,48) in
  let regular=rc==0&&(mode&61440)==32768 in let ok=regular&&sz>=0&&sz<=65536 in
  let n=ok?iterate(pr_read_step,128,0,fd,out,sz):0-1 in
  let eof=ok&&n==sz?sys_read(fd,out+sz,1):0-1 in let cl=sys_close(fd) in
  regular&&sz>65536&&cl==0?0-2:ok&&n==sz&&eof==0&&cl==0?n:0-1;

/// Evaluation context: tables0,8,16; hash24; domain32; reason40; five counts48..80;
/// seen-case bitmap at128. Reasons: 2 shape,3 ref,4 declaration,5 accounting,
/// 6 identity,7 observation,8 I/O/usage. No actual evidence is fetched or run.
effect(mmap) fn pr_reason(s:int,why:int)->int = s+(buf_set_u64(s,40,why)&0);
/// Increment one recorded verdict counter, not a test execution counter.
effect(mmap) fn pr_add(s:int,k:int)->int = s+(buf_set_u64(s,48+k*8,buf_u64(s,48+k*8)+1)&0);
/// Require each terminal evidence field to be explicitly NOT_OBSERVED.
effect(mmap) fn pr_no_step(ok:int,k:int,o:int,i:int)->int = ok==1&&pr_no(pr_cell(o,i,5+k))?1:0;
/// Validate one observed row, case accounting, identity and recorded completeness.
effect(mmap) fn pr_observation(s:int,i:int)->int =
  buf_u64(s,40)!=0?s:
  let p=buf_u64(s,0) in let c=buf_u64(s,8) in let o=buf_u64(s,16) in let h=buf_u64(s,24) in let d=buf_u64(s,32) in
  let id=pr_cell(o,i,0) in let cid=pr_cell(o,i,1) in let j=pr_find_case(c,id,cid)-1 in let k=pr_find_project(p,id)-1 in
  j<0||k<0||buf_byte(s,128+j)!=0?pr_reason(s,5):
  let ref=pr_cell(o,i,2) in !pr_hash(ref,64)||!pr_case_identity(h,d,pr_row(p,k),pr_row(c,j),pr_ptr(ref))?pr_reason(s,6):
  let m=buf_set_byte(s,128+j,1) in let t=pr_cell(o,i,3) in let phase=pr_cell(o,i,4) in let scope=pr_cell(o,i,15) in
  pr_complete(t)?pr_complete_obs(s+(m&0),o,i,c,j):
  iterate(pr_no_step,10,1,o,i)!=1?pr_reason(s,7):
  pr_notrun(t)&&pr_na(phase)&&pr_local(scope)?pr_add(s+(m&0),2):
  pr_unknown(t)&&pr_na(phase)&&pr_unknown_scope(scope)?pr_add(s+(m&0),3):
  pr_timeout(t)&&(pr_compile(phase)||pr_run(phase))&&pr_timeout_scope(scope)?pr_add(s+(m&0),4):pr_reason(s,7);
/// Classify a completed recorded compile or run against its declared expectation.
effect(mmap) fn pr_complete_obs(s:int,o:int,i:int,c:int,j:int)->int =
  let cr=pr_rc(pr_cell(o,i,5)) in let phase=pr_cell(o,i,4) in let diag=pr_cell(o,i,8) in
  !pr_local(pr_cell(o,i,15))||!pr_det(pr_cell(o,i,14))||cr<0||!pr_hash(pr_cell(o,i,6),64)||!pr_hash(pr_cell(o,i,7),64)?pr_reason(s,7):
  pr_compile(phase)?(
    cr==0||!pr_diagnostic(diag)||!pr_absent(pr_cell(o,i,9))||!pr_na(pr_cell(o,i,10))||!pr_na(pr_cell(o,i,11))||!pr_na(pr_cell(o,i,12))||!pr_na(pr_cell(o,i,13))?pr_reason(s,7):
    pr_add(s,pr_compile_reject(pr_cell(c,j,6))&&pr_eq(pr_cell(o,i,5),pr_cell(c,j,7))&&pr_eq(diag,pr_cell(c,j,11))?0:1)
  ):pr_run(phase)?(
    cr!=0||!pr_none(diag)||!pr_present(pr_cell(o,i,9))||!pr_hash(pr_cell(o,i,10),64)||pr_rc(pr_cell(o,i,11))<0||!pr_hash(pr_cell(o,i,12),64)||!pr_hash(pr_cell(o,i,13),64)?pr_reason(s,7):
    pr_add(s,(pr_run_ok(pr_cell(c,j,6))||pr_run_reject(pr_cell(c,j,6)))&&pr_eq(pr_cell(o,i,11),pr_cell(c,j,8))&&pr_eq(pr_cell(o,i,12),pr_cell(c,j,9))&&pr_eq(pr_cell(o,i,13),pr_cell(c,j,10))?0:1)
  ):pr_reason(s,7);
/// Require one observation per declared case.
effect(mmap) fn pr_seen(ok:int,i:int,s:int)->int = ok==1&&buf_byte(s,128+i)==1?1:0;
/// Validate declaration and complete case accounting before computing recorded aggregate.
effect(mmap) fn pr_validate(s:int,p:int,c:int,o:int)->int =
  iterate(pr_project_row,pr_rows(p),1,p,c)!=1||iterate(pr_case_row,pr_rows(c),1,p,c)!=1?4:
  pr_rows(c)!=pr_rows(o)?5:
  let q=iterate(pr_observation,pr_rows(o),s) in let why=buf_u64(q,40) in
  why!=0?why:iterate(pr_seen,pr_rows(c),1,q)!=1?5:buf_u64(q,48)==pr_rows(c)?0:1;

/// Emit static consistency failure or reference hold, never a current-state claim.
effect(write) fn pr_error(why:int)->int =
  let w=why==2?sys_write(2,"GS_PROJECT_TEST_RECEIPT=FAIL reason=shape\n",42):
    why==3?sys_write(2,"GS_PROJECT_TEST_RECEIPT=HOLD reason=declaration_reference_mismatch\n",67):
    why==4?sys_write(2,"GS_PROJECT_TEST_RECEIPT=FAIL reason=declaration\n",48):
    why==5?sys_write(2,"GS_PROJECT_TEST_RECEIPT=FAIL reason=case_accounting\n",52):
    why==6?sys_write(2,"GS_PROJECT_TEST_RECEIPT=HOLD reason=case_identity_mismatch\n",59):
    why==7?sys_write(2,"GS_PROJECT_TEST_RECEIPT=FAIL reason=observation\n",48):sys_write(2,"GS_PROJECT_TEST_RECEIPT=FAIL reason=io_or_usage\n",48) in
  (why==8?2:1)+(w&0);
/// Emit explicit recorded counts and fail if the result could not be completely written.
effect(write) fn pr_report(s:int,why:int)->int =
  why>1?pr_error(why):
  let a=why==0?sys_write(1,"GS_PROJECT_TEST_RECEIPT=RECORDED_REQUIRED_COMPLETE_MATCH recorded_only=1 current=NOT_ASSERTED",93):sys_write(1,"GS_PROJECT_TEST_RECEIPT=HOLD_REQUIRED_INCOMPLETE_OR_MISMATCH recorded_only=1 current=NOT_ASSERTED",97) in
  let b=sys_write(1," match=",7) in let c=sys_write_i64(1,buf_u64(s,48)) in
  let d=sys_write(1," mismatch=",10) in let e=sys_write_i64(1,buf_u64(s,56)) in
  let f=sys_write(1," not_run=",9) in let g=sys_write_i64(1,buf_u64(s,64)) in
  let h=sys_write(1," unknown=",9) in let i=sys_write_i64(1,buf_u64(s,72)) in
  let j=sys_write(1," timeout=",9) in let k=sys_write_i64(1,buf_u64(s,80)) in let l=sys_write(1,"\n",1) in
  a!=(why==0?93:97)||b!=7||c!=pr_digits(buf_u64(s,48))||d!=10||e!=pr_digits(buf_u64(s,56))||f!=9||g!=pr_digits(buf_u64(s,64))||h!=9||i!=pr_digits(buf_u64(s,72))||j!=9||k!=pr_digits(buf_u64(s,80))||l!=1?2:why;
/// Return decimal output width for bounded row counts.
fn pr_digits(v:int)->int = v<10?1:v<100?2:3;

/// Read only three explicit local TSVs and compare to the caller-declared reference.
effect(openat,read,close,fstat,mmap,write,exit_group) fn main(x:int)->int =
  cli_argc()!=5?sys_exit(pr_error(8)):
  let pb=sys_mmap_rw(270336) in let cb=sys_mmap_rw(270336) in let ob=sys_mmap_rw(270336) in
  let p=sys_mmap_rw(77824) in let c=sys_mmap_rw(77824) in let o=sys_mmap_rw(77824) in let s=sys_mmap_rw(4096) in let h=sys_mmap_rw(4096) in let d=sys_mmap_rw(4096) in
  pb<=0||cb<=0||ob<=0||p<=0||c<=0||o<=0||s<=0||h<=0||d<=0?sys_exit(pr_error(8)):
  let ref=cli_argv_ptr(4) in !pr_hex(ref,bslice_cstr_len(ref,4096),64)?sys_exit(pr_error(8)):
  let pn=pr_read_file(pb,cli_argv_ptr(1),s+1024) in let cn=pr_read_file(cb,cli_argv_ptr(2),s+1024) in let on=pr_read_file(ob,cli_argv_ptr(3),s+1024) in
  pn==0-2||cn==0-2||on==0-2?sys_exit(pr_error(2)):
  pn<0||cn<0||on<0?sys_exit(pr_error(8)):
  pn>65536||cn>65536||on>65536||!pr_header_p(pb,pn)||!pr_header_c(cb,cn)||!pr_header_o(ob,on)||!pr_parse(p,pb,pn,157,10)||!pr_parse(c,cb,cn,224,13)||!pr_parse(o,ob,on,238,16)?sys_exit(pr_error(2)):
  let z=pr_domain(d) in !pr_reference(h, d+(z&0), pb, cb, ((pn) << 32) | ((cn) & 4294967295), ref)?sys_exit(pr_error(3)):
  let w=buf_set_u64(s,0,p)+buf_set_u64(s,8,c)+buf_set_u64(s,16,o)+buf_set_u64(s,24,h)+buf_set_u64(s,32,d) in
  let why=pr_validate(s+(w&0),p,c,o) in sys_exit(pr_report(s,why));
