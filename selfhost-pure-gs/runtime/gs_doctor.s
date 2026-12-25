.intel_syntax noprefix
.text
.global _start

# Standalone Zero-Libc Pure-GS Project Doctor (`gs_doctor.elf`)
# Replaces core filesystem/guard/stack checks of scripts/gs-doctor.sh with zero
# shell forks, zero coreutils loops, zero Python/Node, INTERP=0 DYN_SEC=0 NEEDED=0.
#
# Usage:
#   ./gs_doctor.elf           # compact key=value report
#   ./gs_doctor.elf --json    # strict canonical JSON report (validated with gs_json_validate_strict)

.extern gs_sys_openat
.extern gs_sys_close
.extern gs_sys_lstat
.extern gs_sys_getdents64
.extern gs_sys_write_all
.extern gs_sys_exit_group
.extern gs_arena_init
.extern gs_arena_append_bytes
.extern gs_arena_append_u8
.extern gs_arena_append_cstr
.extern gs_arena_append_i64_dec
.extern gs_cstr_len
.extern gs_json_validate_strict
.extern gs_json_emit_kv_i64

_start:
    # Check argv[1] == "--json"
    xor r15d, r15d          # json_mode = 0
    mov rax, [rsp]          # argc
    cmp rax, 2
    jl .init
    mov rsi, [rsp + 16]     # argv[1]
    cmp byte ptr [rsi], 45      # '-'
    jne .init
    cmp byte ptr [rsi + 1], 45  # '-'
    jne .init
    cmp byte ptr [rsi + 2], 106 # 'j'
    jne .init
    cmp byte ptr [rsi + 3], 115 # 's'
    jne .init
    cmp byte ptr [rsi + 4], 111 # 'o'
    jne .init
    cmp byte ptr [rsi + 5], 110 # 'n'
    jne .init
    cmp byte ptr [rsi + 6], 0
    jne .init
    mov r15d, 1

.init:
    lea rdi, [rip + out_arena]
    lea rsi, [rip + out_buf]
    mov edx, 4096
    call gs_arena_init

    # 1. Check 6 control-plane binaries via lstat
    xor r12d, r12d          # guard_ok = 0
    xor r13d, r13d          # guard_miss = 0
    lea rbx, [rip + guard_paths]
    mov r14d, 6
.g_loop:
    mov rdi, [rbx]
    lea rsi, [rip + statbuf]
    call gs_sys_lstat
    test rax, rax
    js .g_miss
    inc r12d
    jmp .g_next
.g_miss:
    inc r13d
.g_next:
    add rbx, 8
    dec r14d
    jnz .g_loop

    # 2. Sum exact byte sizes of S1..S5 compiler ELFs (statbuf.st_size at offset 48)
    xor r14, r14            # s1_s5_bytes = 0
    lea rbx, [rip + stack_paths]
    mov ecx, 5
.s_loop:
    push rcx
    mov rdi, [rbx]
    lea rsi, [rip + statbuf]
    call gs_sys_lstat
    pop rcx
    test rax, rax
    js .s_next
    add r14, [rip + statbuf + 48]
.s_next:
    add rbx, 8
    dec ecx
    jnz .s_loop

    # 3. Count .gs-cache residue entries matching ".verify.", ".run.", ".selftest."
    xor rbp, rbp            # tmp_residue = 0
    mov rdi, -100           # AT_FDCWD
    lea rsi, [rip + cache_dir]
    mov edx, 0x90000        # O_DIRECTORY | O_CLOEXEC
    xor ecx, ecx
    call gs_sys_openat
    test rax, rax
    js .emit
    mov [rip + dir_fd], rax
.d_read:
    mov rdi, [rip + dir_fd]
    lea rsi, [rip + dent_buf]
    mov edx, 4096
    call gs_sys_getdents64
    test rax, rax
    jle .d_close
    mov r8, rax             # nread
    xor r9, r9              # off
.d_entry:
    cmp r9, r8
    jge .d_read
    lea r10, [rip + dent_buf]
    add r10, r9
    movzx r11d, word ptr [r10 + 16] # d_reclen
    lea rsi, [r10 + 19]             # d_name
    # check prefix ".verify." / ".run." / ".selftest."
    cmp byte ptr [rsi], 46          # '.'
    jne .d_next
    cmp dword ptr [rsi + 1], 0x69726576 # "veri"
    je .d_hit
    cmp dword ptr [rsi + 1], 0x2e6e7572 # "run."
    je .d_hit
    cmp dword ptr [rsi + 1], 0x746c6573 # "selt"
    je .d_hit
    jmp .d_next
.d_hit:
    inc rbp
.d_next:
    add r9, r11
    jmp .d_entry
.d_close:
    mov rdi, [rip + dir_fd]
    call gs_sys_close

.emit:
    test r15d, r15d
    jnz .emit_json

    # Text mode
    lea rdi, [rip + out_arena]
    lea rsi, [rip + txt_hdr]
    call gs_arena_append_cstr
    lea rdi, [rip + out_arena]
    mov rsi, r12
    call gs_arena_append_i64_dec

    lea rdi, [rip + out_arena]
    lea rsi, [rip + txt_miss]
    call gs_arena_append_cstr
    lea rdi, [rip + out_arena]
    mov rsi, r13
    call gs_arena_append_i64_dec

    lea rdi, [rip + out_arena]
    lea rsi, [rip + txt_s1s5]
    call gs_arena_append_cstr
    lea rdi, [rip + out_arena]
    mov rsi, r14
    call gs_arena_append_i64_dec

    lea rdi, [rip + out_arena]
    lea rsi, [rip + txt_res]
    call gs_arena_append_cstr
    lea rdi, [rip + out_arena]
    mov rsi, rbp
    call gs_arena_append_i64_dec

    lea rdi, [rip + out_arena]
    mov sil, 10
    call gs_arena_append_u8
    jmp .flush

.emit_json:
    lea rdi, [rip + out_arena]
    mov sil, 0x7B           # '{'
    call gs_arena_append_u8

    lea rdi, [rip + out_arena]
    lea rsi, [rip + jk_ok]
    mov edx, 8
    mov rcx, r12
    call gs_json_emit_kv_i64

    lea rdi, [rip + out_arena]
    mov sil, 0x2C
    call gs_arena_append_u8

    lea rdi, [rip + out_arena]
    lea rsi, [rip + jk_miss]
    mov edx, 10
    mov rcx, r13
    call gs_json_emit_kv_i64

    lea rdi, [rip + out_arena]
    mov sil, 0x2C
    call gs_arena_append_u8

    lea rdi, [rip + out_arena]
    lea rsi, [rip + jk_s1s5]
    mov edx, 11
    mov rcx, r14
    call gs_json_emit_kv_i64

    lea rdi, [rip + out_arena]
    mov sil, 0x2C
    call gs_arena_append_u8

    lea rdi, [rip + out_arena]
    lea rsi, [rip + jk_res]
    mov edx, 11
    mov rcx, rbp
    call gs_json_emit_kv_i64

    lea rdi, [rip + out_arena]
    mov sil, 0x7D           # '}'
    call gs_arena_append_u8

    # Self-verify strict JSON before emitting
    lea rdi, [rip + j_scratch]
    lea rsi, [rip + j_sbuf]
    mov edx, 1024
    call gs_arena_init

    lea rdi, [rip + out_buf]
    mov rsi, [rip + out_arena + 16]
    lea rdx, [rip + j_scratch]
    call gs_json_validate_strict
    test rax, rax
    jnz .fail_json

    lea rdi, [rip + out_arena]
    mov sil, 10
    call gs_arena_append_u8

.flush:
    mov edi, 1
    lea rsi, [rip + out_buf]
    mov rdx, [rip + out_arena + 16]
    call gs_sys_write_all

    # Exit 0 if all 6 guard binaries present, else 1
    test r13d, r13d
    jnz .fail_guard
    xor edi, edi
    call gs_sys_exit_group

.fail_guard:
    mov edi, 1
    call gs_sys_exit_group

.fail_json:
    mov edi, 2
    call gs_sys_exit_group

.section .rodata
cache_dir: .asciz ".gs-cache"
txt_hdr:   .asciz "GS_DOCTOR_ELF=OK guard_ok="
txt_miss:  .asciz " guard_miss="
txt_s1s5:  .asciz " s1_s5_bytes="
txt_res:   .asciz " tmp_residue="

jk_ok:     .ascii "guard_ok"
jk_miss:   .ascii "guard_miss"
jk_s1s5:   .ascii "s1_s5_bytes"
jk_res:    .ascii "tmp_residue"

g0: .asciz "selfhost-pure-gs/bin/gs_launcher_p2.elf"
g1: .asciz "selfhost-pure-gs/bin/gs_elf64_guard.elf"
g2: .asciz "selfhost-pure-gs/bin/gs_system_gate.elf"
g3: .asciz "selfhost-pure-gs/bin/gs_app_policy.elf"
g4: .asciz "selfhost-pure-gs/bin/gs_abi_guard.elf"
g5: .asciz "selfhost-pure-gs/bin/gs_cas_guard.elf"
.align 8
guard_paths: .quad g0, g1, g2, g3, g4, g5

s0: .asciz "selfhost-pure-gs/gen/native-source-inventory-builder-linux.elf"
s1: .asciz "selfhost-pure-gs/gen/native-source-inventory-resolver-linux.elf"
s2: .asciz "selfhost-pure-gs/gen/native-record-projector-linux.elf"
s3: .asciz "selfhost-pure-gs/gen/native-record-emitter-linux.elf"
s4: .asciz "selfhost-pure-gs/gen/native-record-elf-linker-linux.elf"
.align 8
stack_paths: .quad s0, s1, s2, s3, s4

.bss
.align 8
statbuf:   .skip 144
dir_fd:    .skip 8
dent_buf:  .skip 4096
out_arena: .skip 24
out_buf:   .skip 4096
j_scratch: .skip 24
j_sbuf:    .skip 1024
