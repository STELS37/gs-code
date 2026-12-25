// Generated from canonical GS Code IR. Regenerate from the GS source.
export const semanticHash="c6d6b3988def4f0d6bf66b2561164cdf66334df6164feafbd1f847ac51e9c8bd";
export class NativeCompiledPreconditionError extends Error {
  constructor(callee,values){super("GS precondition failed for "+callee);this.name="NativeCompiledPreconditionError";this.callee=callee;this.argumentsMap=values;}
}
function ints(...values){return Object.freeze(values);}
function f0(){
  return ints((72n),(131n),(248n),(2n),(15n),(130n),(-2n),(72n),(131n),(248n),(3n),(15n),(135n),(-2n));
}
function f1(){
  return ints((72n),(131n),(248n),(3n),(15n),(133n),(-2n));
}
function f2(){
  return ints((72n),(139n),(180n),(36n),(-1n));
}
function f3(){
  return ints((102n),(131n),(62n),(45n),(15n),(132n),(-2n));
}
function f4(){
  return ints((191n),(156n),(255n),(255n),(255n),(186n),(0n),(0n),(8n),(0n),(69n),(49n),(210n),(184n),(1n),(1n),(0n),(0n),(15n),(5n),(72n),(131n),(248n),(252n),(15n),(132n),(-2n),(72n),(133n),(192n),(15n),(136n),(-2n));
}
function f5(){
  return ints((72n),(139n),(188n),(36n),(-1n));
}
function f6(){
  return ints((76n),(137n),(238n),(186n),(-1n));
}
function f7(){
  return ints((49n),(192n),(15n),(5n),(72n),(131n),(248n),(252n),(15n),(132n),(-2n),(72n),(133n),(192n),(15n),(136n),(-2n),(15n),(132n),(-2n),(72n),(1n),(198n),(72n),(41n),(194n),(15n),(132n),(-2n),(233n),(-2n));
}
function f8(){
  return ints((184n),(-1n),(72n),(41n),(208n));
}
function f9(){
  return ints((184n),(3n),(0n),(0n),(0n),(15n),(5n),(72n),(131n),(248n),(252n),(116n),(9n),(72n),(133n),(192n),(15n),(136n),(-2n));
}
function f10(){
  return ints((72n),(139n),(180n),(36n),(-1n),(76n),(137n),(239n),(72n),(3n),(188n),(36n),(-1n),(72n),(139n),(140n),(36n),(-1n),(252n),(243n),(164n));
}
function f11(){
  return ints((72n),(139n),(188n),(36n),(-1n),(190n),(-1n),(184n),(11n),(0n),(0n),(0n),(15n),(5n),(72n),(133n),(192n),(15n),(136n),(-2n));
}
function f12(){
  return ints((76n),(137n),(232n));
}
function f13(){
  return ints((72n),(139n),(180n),(36n),(-1n),(49n),(201n),(128n),(60n),(14n),(0n),(116n),(19n),(72n),(255n),(193n),(72n),(59n),(140n),(36n),(-1n),(15n),(135n),(-2n),(235n),(231n),(72n),(133n),(201n),(15n),(132n),(-2n),(72n),(137n),(200n));
}
function f14(){
  return ints((76n),(137n),(239n),(72n),(3n),(188n),(36n),(-1n),(252n),(243n),(164n));
}
function f15(){
  return ints((72n),(141n),(53n),(-2n),(186n),(-1n));
}
function f16(){
  return ints((85n),(115n),(97n),(103n),(101n),(58n),(32n),(103n),(115n),(45n),(110n),(97n),(116n),(105n),(118n),(101n),(32n),(60n),(115n),(111n),(117n),(114n),(99n),(101n),(46n),(103n),(115n),(124n),(45n),(62n),(32n),(91n),(101n),(110n),(116n),(114n),(121n),(93n),(10n));
}
function f17(){
  return ints((103n),(115n),(45n),(110n),(97n),(116n),(105n),(118n),(101n),(58n),(32n),(105n),(110n),(112n),(117n),(116n),(47n),(111n),(117n),(116n),(112n),(117n),(116n),(32n),(102n),(97n),(105n),(108n),(101n),(100n),(10n));
}
function f18(){
  return ints((103n),(115n),(45n),(110n),(97n),(116n),(105n),(118n),(101n),(58n),(32n),(115n),(111n),(117n),(114n),(99n),(101n),(44n),(32n),(101n),(110n),(116n),(114n),(121n),(32n),(111n),(114n),(32n),(110n),(97n),(116n),(105n),(118n),(101n),(32n),(112n),(114n),(111n),(106n),(101n),(99n),(116n),(105n),(111n),(110n),(32n),(114n),(101n),(106n),(101n),(99n),(116n),(101n),(100n),(10n));
}
function f19(){
  return ints((103n),(115n),(45n),(110n),(97n),(116n),(105n),(118n),(101n),(58n),(32n),(109n),(101n),(109n),(111n),(114n),(121n),(32n),(97n),(108n),(108n),(111n),(99n),(97n),(116n),(105n),(111n),(110n),(32n),(102n),(97n),(105n),(108n),(101n),(100n),(10n));
}
function f20(){
  return ints((72n),(131n),(248n),(2n),(15n),(133n),(-2n));
}
function f21(){
  return ints((128n),(62n),(45n),(15n),(133n),(-2n),(128n),(126n),(1n),(45n),(15n),(133n),(-2n),(128n),(126n),(2n),(104n),(15n),(133n),(-2n),(128n),(126n),(3n),(101n),(15n),(133n),(-2n),(128n),(126n),(4n),(108n),(15n),(133n),(-2n),(128n),(126n),(5n),(112n),(15n),(133n),(-2n),(128n),(126n),(6n),(0n),(15n),(133n),(-2n),(233n),(-2n));
}
export const nativeFunctions=Object.freeze(Object.assign(Object.create(null),Object.fromEntries([["command_args",f0],["command_three",f1],["command_path",f2],["command_stdin",f3],["command_open",f4],["command_fd",f5],["command_read_view",f6],["command_read",f7],["command_count",f8],["command_close",f9],["command_copy",f10],["command_unmap",f11],["command_map_pointer",f12],["command_name_scan",f13],["command_name_copy",f14],["command_message",f15],["command_usage_text",f16],["command_io_text",f17],["command_reject_text",f18],["command_allocation_text",f19],["command_two",f20],["command_help",f21]])));
