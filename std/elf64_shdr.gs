import std/elf
// std/elf64_shdr.gs — ELF64 Section Header (64-Byte) Geometry & Bounds Contract (Pure-GS)
// Validates sh_entsize==64 table geometry, non-NOBITS offset+size<=file_size, and sh_link/sh_addralign.

fn shdr_entry_size() -> int = 64;
fn shdr_ok() -> int = 0;
fn shdr_err_size() -> int = -1;
fn shdr_err_oob() -> int = -2;
fn shdr_err_align() -> int = -3;
fn shdr_err_link() -> int = -4;

fn shdr_is_pow2_or_zero(v: int) -> bool =
  v == 0 || (v > 0 && (v & (v - 1)) == 0);

fn shdr_validate_entry(sh_type: int, sh_offset: int, sh_size: int, sh_link: int,
                       sh_addralign: int, sh_entsize: int, file_size: int, shnum: int) -> int =
  !shdr_is_pow2_or_zero(sh_addralign) ? shdr_err_align() :
  (sh_link < 0 || sh_link >= shnum ? shdr_err_link() :
  (sh_offset < 0 || sh_size < 0 ? shdr_err_oob() :
  (sh_type != 8 && (sh_offset > file_size || sh_size > file_size - sh_offset) ? shdr_err_oob() :
  (sh_entsize > 0 && (sh_size % sh_entsize) != 0 ? shdr_err_size() : shdr_ok()))));
