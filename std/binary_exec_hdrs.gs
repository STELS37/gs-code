// std/binary_exec_hdrs.gs — Consolidated domain module (Stage 2 Wave 3: 6 modules merged)
import "std/elf_runtime.gs"
import "std/hdr_status.gs"

// ---- merged from std/elf64_shdr.gs ----
// std/elf64_shdr.gs — ELF64 Section Header (64-Byte) Geometry & Bounds Contract (Pure-GS)
// Validates sh_entsize==64 table geometry, non-NOBITS offset+size<=file_size, and sh_link/sh_addralign.

/// [binary exec hdrs] shdr is pow2 or zero. Params: (v). Returns: bool (negative/non-zero signals contract error).
fn shdr_is_pow2_or_zero(v: int) -> bool =
  v == 0 || (v > 0 && (v & (v - 1)) == 0);

/// [binary exec hdrs] shdr validate entry. Params: (sh_type, sh_offset, sh_size, sh_link, sh_addralign, sh_entsize, file_size, shnum). Returns: int (negative/non-zero signals contract error).
fn shdr_validate_entry(sh_type: int, sh_offset: int, sh_size: int, sh_link: int, sh_addralign: int, sh_entsize: int, file_size: int, shnum: int) -> int =
  !shdr_is_pow2_or_zero(sh_addralign) ? gs_hdr_err3() :
  (sh_link < 0 || sh_link >= shnum ? gs_hdr_err4() :
  (sh_offset < 0 || sh_size < 0 ? gs_hdr_err2() :
  (sh_type != 8 && (sh_offset > file_size || sh_size > file_size - sh_offset) ? gs_hdr_err2() :
  (sh_entsize > 0 && (sh_size % sh_entsize) != 0 ? gs_hdr_err1() : gs_hdr_ok()))));

// ---- merged from std/macho64_hdr.gs ----
// std/macho64_hdr.gs — Mach-O 64-bit Header (32 B) Contract (Pure-GS)
// Validates avail>=32, magic==0xFEEDFACF (4277009103), cputype in {x86_64=16777223,arm64=16777228},
// filetype in [1,11], sizeofcmds>=0 and avail>=32+sizeofcmds.

/// [binary exec hdrs] macho64 validate. Params: (magic, cpu, ftype, szcmds, avail). Returns: int (negative/non-zero signals contract error).
fn macho64_validate(magic: int, cpu: int, ftype: int, szcmds: int, avail: int) -> int =
  avail < 32 ? gs_hdr_err1() :
  (magic != 4277009103 ? gs_hdr_err2() :
  ((cpu != 16777223 && cpu != 16777228) ? gs_hdr_err3() :
  ((ftype < 1 || ftype > 11) ? gs_hdr_err4() :
  ((szcmds < 0 || avail < 32 + szcmds) ? gs_hdr_err5() : gs_hdr_ok()))));

// ---- merged from std/pe_coff_hdr.gs ----
// std/pe_coff_hdr.gs — PE/COFF (MZ + PE\0\0 + COFF) Structural Bounds Contract (Pure-GS)
// Validates MZ magic 0x5a4d, PE sig 0x00004550, e_lfanew bounds, machine (x86_64/i386/arm64), num_sec<=96.

/// [binary exec hdrs] pe mz magic. Params: (none). Returns: int (negative/non-zero signals contract error).
fn pe_mz_magic() -> int = 23117; // 0x5a4d
/// [binary exec hdrs] pe sig. Params: (none). Returns: int (negative/non-zero signals contract error).
fn pe_sig() -> int = 17744;      // 0x00004550 "PE\0\0"
/// [binary exec hdrs] pe max sections. Params: (none). Returns: int (negative/non-zero signals contract error).
fn pe_max_sections() -> int = 96;

/// [binary exec hdrs] pe valid machine. Params: (m). Returns: bool (negative/non-zero signals contract error).
fn pe_valid_machine(m: int) -> bool =
  m == 332 || m == 34404 || m == 43620; // i386=0x014c, x86_64=0x8664, arm64=0xaa64

/// [binary exec hdrs] pe validate hdr. Params: (mz, e_lfanew, sig, machine, num_sec, file_size). Returns: int (negative/non-zero signals contract error).
fn pe_validate_hdr(mz: int, e_lfanew: int, sig: int, machine: int, num_sec: int, file_size: int) -> int =
  mz != pe_mz_magic() ? gs_hdr_err1() :
  (e_lfanew < 64 || e_lfanew + 24 > file_size ? gs_hdr_err3() :
  (sig != pe_sig() ? gs_hdr_err2() :
  (!pe_valid_machine(machine) ? gs_hdr_err4() :
  (num_sec < 1 || num_sec > pe_max_sections() ? gs_hdr_err5() : gs_hdr_ok()))));

// ---- merged from std/nvme_sqe_hdr.gs ----
// std/nvme_sqe_hdr.gs — NVMe Base Spec Submission Queue Entry (64 B) Contract (Pure-GS)
// Validates avail>=64, fuse (0..2), psdt (0..2), opcode (0..255), cid (0..65535).

/// [binary exec hdrs] nvme sqe validate. Params: (opcode, fuse, psdt, cid, avail). Returns: int (negative/non-zero signals contract error).
fn nvme_sqe_validate(opcode: int, fuse: int, psdt: int, cid: int, avail: int) -> int =
  avail < 64 ? gs_hdr_err1() :
  ((opcode < 0 || opcode > 255) ? gs_hdr_err2() :
  ((fuse < 0 || fuse > 2) ? gs_hdr_err3() :
  ((psdt < 0 || psdt > 2) ? gs_hdr_err4() :
  ((cid < 0 || cid > 65535) ? gs_hdr_err5() : gs_hdr_ok()))));

// ---- merged from std/scsi_cdb_hdr.gs ----
// std/scsi_cdb_hdr.gs — SPC-5 SCSI CDB Group-Code Length Contract (Pure-GS)
// Groups 0->6 B, 1/2->10 B, 4->16 B, 5->12 B; groups 3/6/7 vendor/reserved (-1).

/// [binary exec hdrs] scsi cdb len. Params: (opcode). Returns: int (negative/non-zero signals contract error).
fn scsi_cdb_len(opcode: int) -> int =
  (opcode < 0 || opcode > 255) ? -1 :
  (((opcode >> 5) == 0) ? 6 :
  (((opcode >> 5) == 1 || (opcode >> 5) == 2) ? 10 :
  (((opcode >> 5) == 4) ? 16 :
  (((opcode >> 5) == 5) ? 12 : -1))));

/// [binary exec hdrs] scsi cdb validate. Params: (opcode, avail). Returns: int (negative/non-zero signals contract error).
fn scsi_cdb_validate(opcode: int, avail: int) -> int =
  (opcode < 0 || opcode > 255) ? gs_hdr_err1() :
  (scsi_cdb_len(opcode) < 0 ? gs_hdr_err2() :
  (avail < scsi_cdb_len(opcode) ? gs_hdr_err3() : gs_hdr_ok()));

// ---- merged from std/ed25519_sig_layout.gs ----
// std/ed25519_sig_layout.gs — RFC 8032 Ed25519 Signature & Canonical S<L Bounds Contract (Pure-GS)
// Validates exact 32-byte pubkey, 64-byte signature, and top-byte S[31] canonicality guard.


/// [binary exec hdrs] ed25519 validate layout. Params: (pk_len, sig_len, s_top_byte, s_is_zero). Returns: int (negative/non-zero signals contract error).
/// Validate Ed25519 key/signature lengths and scalar top-byte bound.
fn ed25519_validate_layout(pk_len: int, sig_len: int, s_top_byte: int, s_is_zero: bool) -> int =
  pk_len != gs_c_32() ? gs_hdr_err1() :
  (sig_len != gs_c_64() ? gs_hdr_err2() :
  (s_is_zero ? gs_hdr_err4() :
  (s_top_byte < 0 || s_top_byte > 16 ? gs_hdr_err3() : gs_hdr_ok())));

/// Restored Wave 9 PQC-safe std helper `elf64_ehdr_validate`.
fn elf64_ehdr_validate(magic: int, cls: int, data: int, ehsize: int, avail: int) -> int =
  avail < 64 ? gs_hdr_err1() :
  (magic != 2135247942 ? gs_hdr_err2() :
  (cls != 2 ? gs_hdr_err3() :
  ((data != 1 && data != 2) ? gs_hdr_err4() :
  (ehsize != 64 ? gs_hdr_err5() : gs_hdr_ok()))));

/// Restored Wave 10 helper `ed25519_max_top_byte` verbatim from 2907418e9:std/ed25519_sig_layout.gs.
fn ed25519_max_top_byte() -> int = 16; // L < 2^252 + 27742317777372353535851937790883648493 => S[31] <= 0x10

/// Validate Ed25519 key/signature lengths and scalar top-byte bound (restored tail).
fn ed25519_validate_layout(pk_len: int, sig_len: int, s_top_byte: int, s_is_zero: bool) -> int =
  pk_len != gs_c_32() ? gs_hdr_err1() :
  (sig_len != gs_c_64() ? gs_hdr_err2() :
  (s_is_zero ? gs_hdr_err4() :
  (s_top_byte < 0 || s_top_byte > ed25519_max_top_byte() ? gs_hdr_err3() : gs_hdr_ok())));
