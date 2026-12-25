// Pure-GS Zero-Libc Adapters Pure-Logic Core (non-typescript subset of adapters_pure_logic_14)
// 1. src/adapters/python.mjs (canonical relative .py path & provider contract)
// 2. src/adapters/python-migration.mjs (suffix, type norm, op allowlist, lattice, receipt gate)
// ABI: 8 scalar i64 args -> 1 scalar i64 result. Zero libc, det=1 via gs_driver_p3.elf.
fn is_canonical_py_path(is_abs:int,has_dotdot:int,has_dot_seg:int,has_empty_seg:int,has_backslash:int,has_ctrl:int,has_py_ext:int,stem_len:int)->int=
  is_abs!=0?201:has_dotdot!=0?202:has_dot_seg!=0?203:has_empty_seg!=0?204:has_backslash!=0?205:has_ctrl!=0?206:has_py_ext!=1?207:stem_len<=0?208:0;
fn is_migration_py_file(is_string:int,has_py_ext:int)->int=is_string==1&&has_py_ext==1?1:0;
fn normalize_py_type(c:int)->int=c==1?1:c==2?2:c==3?3:c==4?3:c==5?4:c==6?4:c==7?4:201;
fn classify_py_op(c:int)->int=c==1?1:c==2?1:c==3?1:c==4?2:c==5?2:c==6?2:c==7?2:c==8?2:c==9?2:201;
fn constrain_slot(h:int,cur:int,nw:int)->int=nw<1||nw>4?201:h==0?1:cur==nw?0:201;
fn python_migration_receipt_gate(s:int,t:int,sh:int,cp:int,sc:int,ap:int)->int=s!=1?211:t!=1?212:sh!=1?213:sc!=1?214:cp!=0&&ap!=1?215:0;
fn python_provider_contract(fa:int,fn_:int,as_:int,ac:int,ar:int,tc:int)->int=fa!=1?221:fn_!=1?222:as_!=1?223:ac!=1?224:ar!=1?225:tc!=1?226:0;
fn dispatch(op:int,a:int,b:int,c:int,d:int,e:int,f:int,g:int)->int=
  op==0?is_canonical_py_path(a,b,c,d,e,f,g,1):op==1?is_canonical_py_path(0,0,0,0,0,0,a,b):op==2?is_migration_py_file(a,b):op==3?normalize_py_type(a):op==4?classify_py_op(a):op==5?constrain_slot(a,b,c):op==6?python_migration_receipt_gate(a,b,c,d,e,f):op==7?python_provider_contract(a,b,c,d,e,f):999;
