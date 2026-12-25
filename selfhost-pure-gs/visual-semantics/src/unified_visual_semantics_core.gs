// Unified Visual Semantics Core for 6 GS Code Applications (Pure GS, zero libc)
// ABI: g:ints len 16 -> int (i64le). Zero division, modulo, bitwise, recursion.
// Common Contract:
//   1. Source data and visual presentation are strictly separate.
//   2. MISSING(0), NULL(1), EMPTY_STRING(2), ZERO(3), PRESENT(4) are distinct.
//   3. Semantic color/style roles never coalesce even when values match.
//   4. Breakpoint/media/priority rules are separate from measured geometry.
//   5. loading, error, empty, visible flags are orthogonal and coexist (0..15).
//   6. Font metrics, final layout, and actual render require explicit confirmation.

fn uvs_g(g:ints,i:int) -> int = ints_get(g,i,0);
fn uvs_b(v:int) -> int = v!=0?1:0;

// ---- app=0: Shared Visual Contract ----
fn uvs_presence_valid(p:int) -> int = p>=0?(p<=4?1:0):0;

fn uvs_contract(op:int,a0:int,a1:int,a2:int,a3:int) -> int =
  op==0?(
    uvs_presence_valid(a0)==0?0-1:
    uvs_presence_valid(a1)==0?0-1:
    a0==a1?0:1
  ):
  op==1?(a0==a1?1:0):
  op==2?(a0==a1?0:1):
  op==3?(uvs_b(a0)+2*uvs_b(a1)+4*uvs_b(a2)+8*uvs_b(a3)):
  op==4?(a0==15?1:0):
  op==5?(a0<0?0-1:a1<0?0-1:a2<0?0-1:1):
  0-2;

// ---- app=1: GreenChat Desktop (rev 3e7ca8c) ----
// Fractional boundaries 760/761 px represented in tenths (7600/7609/7610).
fn uvs_gc_wband(wx10:int) -> int =
  wx10<0?0-1:
  wx10<7600?0:
  wx10<7610?1:
  2;

fn uvs_gc_hband(h:int) -> int =
  h<0?0-1:
  h<300?0:
  h<620?1:
  2;

fn uvs_greenchat(op:int,a0:int,a1:int,a2:int) -> int =
  op==0?uvs_gc_wband(a0):
  op==1?uvs_gc_hband(a0):
  op==2?(
    let pb=uvs_gc_wband(a0) in
    let vb=uvs_gc_wband(a1) in
    pb<0?0-1:vb<0?0-1:pb*10+vb
  ):
  op==3?(a0<0?0-1:a0>6?0-1:a1>a2?1:0):
  op==4?(a0<0?0-1:a0>8?0-1:a0+1):
  op==5?(a0==0?7:a0==1?9:0-1):
  0-2;

// ---- app=2: Tender (rev 4158dbd8) ----
// 35 semantic roles x 2 palettes (light=0, dark=1) from theme.css.
// Roles with identical colors remain distinct by role_id.
fn uvs_tender_light(r:int) -> int =
  r==0?15857145:r==1?16777215:r==2?16317180:r==3?14870768:r==4?1976635:
  r==5?6385541:r==6?6780298:r==7?14870768:r==8?4674921:r==9?16708551:
  r==10?9584654:r==11?1013358:r==12?1920728:r==13?1920728:r==14?12984866:
  r==15?10820379:r==16?10820379:r==17?12984866:r==18?16096779:r==19?1096065:
  r==20?16777215:r==21?1976635:r==22?3359061:r==23?15857145:r==24?14870768:
  r==25?6253696:r==26?16777215:r==27?16777215:r==28?16777215:r==29?15857145:
  r==30?14870768:r==31?1001:r==32?1002:r==33?1003:r==34?1004:
  0-1;

fn uvs_tender_dark(r:int) -> int =
  r==0?725536:r==1?1121326:r==2?1450810:r==3?2504271:r==4?15265527:
  r==5?10136516:r==6?8228520:r==7?2504271:r==8?12767459:r==9?4862992:
  r==10?16570239:r==11?5101764:r==12?5211121:r==13?3170512:r==14?13712187:
  r==15?12727348:r==16?15034986:r==17?15034986:r==18?16096779:r==19?3462041:
  r==20?659744:r==21?15265527:r==22?12175324:r==23?1845826:r==24?2240842:
  r==25?9149363:r==26?1121326:r==27?1121326:r==28?725536:r==29?1845826:
  r==30?2504271:r==31?2001:r==32?2002:r==33?2003:r==34?2004:
  0-1;

fn uvs_tender_spinner(overlay:int,reduced:int,msg_pres:int) -> int =
  let ov=uvs_b(overlay) in
  let anim=reduced!=0?0:1 in
  let op70=reduced!=0?1:0 in
  let smsg=(msg_pres==2?0:msg_pres==0?0:msg_pres==1?0:1) in
  16*ov+4*anim+2*op70+smsg;

fn uvs_tender_trend(change_pres:int,trend_tag:int) -> int =
  change_pres<=2?0:
  trend_tag==2?1:
  trend_tag==3?2:
  3;

fn uvs_tender(op:int,a0:int,a1:int,a2:int,a3:int) -> int =
  op==0?(
    a0==0?uvs_tender_light(a1):
    a0==1?uvs_tender_dark(a1):
    0-1
  ):
  op==1?uvs_tender_spinner(a0,a1,a2):
  op==2?uvs_tender_trend(a0,a1):
  op==3?(uvs_b(a0)+2*uvs_b(a1)+4*uvs_b(a2)+8*uvs_b(a3)):
  op==4?(a0==0?2:a0==1?35:0-1):
  0-2;

// ---- app=3: AI Call (rev 8ad432f6) ----
// 29 named icons + 1 fallback (29), 71 primitives, 56 style names (13 aliases), 768 px.
fn uvs_aicall(op:int,a0:int) -> int =
  op==0?(a0>=0?(a0<=28?a0:29):29):
  op==1?(a0<0?0-1:a0>55?0-1:a0>=43?1:0):
  op==2?(a0<0?0-1:a0<768?0:1):
  op==3?(
    a0==0?29:a0==1?1:a0==2?71:a0==3?56:a0==4?13:a0==5?768:0-1
  ):
  0-2;

// ---- app=4: SLT / TU v2 (rev 24afda1e) ----
// 42 analytical + 57 control cases, UTF-16 surrogate boundary safety.
fn uvs_utf16_high(u:int) -> int = u>=55296?(u<=56319?1:0):0;
fn uvs_utf16_low(u:int) -> int = u>=56320?(u<=57343?1:0):0;

fn uvs_slt(op:int,a0:int,a1:int,a2:int,a3:int) -> int =
  op==0?(
    a0==0?(a1>=0?(a1<=41?1:0):0):
    a0==1?(a1>=0?(a1<=56?1:0):0):
    0-1
  ):
  op==1?(
    uvs_utf16_high(a0)!=0?(uvs_utf16_low(a1)!=0?0:1):1
  ):
  op==2?(
    let ok=(uvs_b(a0)+uvs_b(a1)+uvs_b(a2)==3?1:0) in
    ok+(a3!=0?10:0)
  ):
  op==3?(a0==0?42:a0==1?57:a0==2?99:0-1):
  0-2;

// ---- app=5: MyFit (rev 2cb954e9) ----
// 5 components; cardMaxWidth quirk passed directly as actual width.
fn uvs_myfit(op:int,a0:int,a1:int,a2:int) -> int =
  op==0?(
    a0==0?7:
    a0==1?24:
    a0==2?56:
    a0==3?70:
    a0==4?132:
    0-1
  ):
  op==1?(
    a2<=1?0-1:a0
  ):
  op==2?(
    a1<0?0-1:a1>4?0-1:
    let sc=a0>0?a0:0 in
    sc*100+a1*10+uvs_b(a2)
  ):
  op==3?(a0==0?5:0-1):
  0-2;

// ---- app=6: Avto Oil Truck (rev 95dd97c2) ----
// 4 CSS blocks (14,019 B total), screen vs print media, min cols, priority, hover/focus.
fn uvs_avto_cols(n:int,vw:int,is_print:int) -> int =
  n<1?0-1:n>6?0-1:vw<0?0-1:
  is_print!=0?n:
  vw<=560?(n>=2?2:1):
  vw<=991?(n>=5?3:n==4?2:n):
  n;

fn uvs_avto_item_h(vw:int,is_print:int) -> int =
  vw<0?0-1:
  is_print!=0?112:
  vw<=385?72:
  vw<=560?84:
  vw<=839?96:
  vw<=991?104:
  112;

fn uvs_avto_svc_cols(vw:int) -> int =
  vw<0?0-1:
  vw<=500?1:
  vw<=800?2:
  vw<=1100?3:
  4;

fn uvs_avto(op:int,a0:int,a1:int,a2:int) -> int =
  op==0?(
    a0==0?1809:a0==1?930:a0==2?4024:a0==3?7256:a0==4?14019:0-1
  ):
  op==1?uvs_avto_cols(a0,a1,a2):
  op==2?uvs_avto_item_h(a0,a1):
  op==3?uvs_avto_svc_cols(a0):
  op==4?(a0<0?0-1:a0<=991?140:190):
  op==5?(4*uvs_b(a0)+2*uvs_b(a1)+uvs_b(a2)):
  0-2;

fn unified_visual_semantics_core(g:ints) -> int =
  ints_len(g)!=16?999:
  let app=uvs_g(g,0) in
  let op=uvs_g(g,1) in
  app==0?uvs_contract(op,uvs_g(g,2),uvs_g(g,3),uvs_g(g,4),uvs_g(g,5)):
  app==1?uvs_greenchat(op,uvs_g(g,2),uvs_g(g,3),uvs_g(g,4)):
  app==2?uvs_tender(op,uvs_g(g,2),uvs_g(g,3),uvs_g(g,4),uvs_g(g,5)):
  app==3?uvs_aicall(op,uvs_g(g,2)):
  app==4?uvs_slt(op,uvs_g(g,2),uvs_g(g,3),uvs_g(g,4),uvs_g(g,5)):
  app==5?uvs_myfit(op,uvs_g(g,2),uvs_g(g,3),uvs_g(g,4)):
  app==6?uvs_avto(op,uvs_g(g,2),uvs_g(g,3),uvs_g(g,4)):
  0-3;
