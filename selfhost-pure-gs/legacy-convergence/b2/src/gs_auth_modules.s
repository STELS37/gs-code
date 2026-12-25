.intel_syntax noprefix
.global _start

.section .rodata
s_usage:    .asciz "USAGE: gs_auth_modules <list|deps <source>>\n"
s_cmd_list: .asciz "list"
s_cmd_deps: .asciz "deps"
s_err_unk:  .asciz "ERROR: Unknown authentication module\n"
s_nl:       .asciz "\n"

m_sha:      .asciz "selfhost/sha256.gs"
m_pbkdf2:   .asciz "stdlib/pbkdf2.gs"
m_scram:    .asciz "stdlib/scram.gs"
m_wire:     .asciz "stdlib/wire.gs"
m_pg:       .asciz "stdlib/postgres.gs"
m_pg_scram: .asciz "stdlib/postgres-scram.gs"
m_example:  .asciz "../examples/native-scram.gs"

.align 8
list_tbl:
    .quad m_sha
    .quad m_pbkdf2
    .quad m_scram
    .quad m_pg
    .quad m_pg_scram
    .quad m_example
    .quad 0

d_pbkdf2:
    .quad m_sha, 0
d_scram:
    .quad m_pbkdf2, m_wire, 0
d_pg_scram:
    .quad m_scram, m_pg, 0
d_example:
    .quad m_pg_scram, 0
d_empty:
    .quad 0

.align 8
deps_tbl:
    .quad m_sha, d_empty
    .quad m_pbkdf2, d_pbkdf2
    .quad m_scram, d_scram
    .quad m_pg, d_empty
    .quad m_pg_scram, d_pg_scram
    .quad m_example, d_example
    .quad 0, 0

.section .text

print_fd:
    push rbx
    push r12
    mov rbx, rdi
    mov r12, rsi
    mov rdi, rsi
    call gs_cstr_len
    mov rdx, rax
    mov rdi, rbx
    mov rsi, r12
    call gs_sys_write_all
    pop r12
    pop rbx
    ret

eq_cstr:
.eq_l:
    mov al, [rdi]
    mov cl, [rsi]
    cmp al, cl
    jne .eq_no
    test al, al
    jz .eq_yes
    inc rdi
    inc rsi
    jmp .eq_l
.eq_yes:
    mov eax, 1
    ret
.eq_no:
    xor eax, eax
    ret

_start:
    mov r12, [rsp]          # argc
    lea r13, [rsp + 8]      # argv
    cmp r12, 2
    jl .usage

    mov r14, [r13 + 8]
    mov rdi, r14
    lea rsi, [rip + s_cmd_list]
    call eq_cstr
    test eax, eax
    jz .chk_deps
    cmp r12, 2
    jne .usage
    lea rbx, [rip + list_tbl]
.ll:
    mov rsi, [rbx]
    test rsi, rsi
    jz .done
    mov edi, 1
    call print_fd
    mov edi, 1
    lea rsi, [rip + s_nl]
    call print_fd
    add rbx, 8
    jmp .ll

.chk_deps:
    mov rdi, r14
    lea rsi, [rip + s_cmd_deps]
    call eq_cstr
    test eax, eax
    jz .usage
    cmp r12, 3
    jne .usage
    mov r15, [r13 + 16]
    lea rbx, [rip + deps_tbl]
.dl:
    mov rsi, [rbx]
    test rsi, rsi
    jz .bad_unk
    mov rdi, r15
    call eq_cstr
    test eax, eax
    jnz .d_hit
    add rbx, 16
    jmp .dl
.d_hit:
    mov rbx, [rbx + 8]
.dp:
    mov rsi, [rbx]
    test rsi, rsi
    jz .done
    mov edi, 1
    call print_fd
    mov edi, 1
    lea rsi, [rip + s_nl]
    call print_fd
    add rbx, 8
    jmp .dp

.done:
    xor edi, edi
    call gs_sys_exit_group

.bad_unk:
    mov edi, 2
    lea rsi, [rip + s_err_unk]
    call print_fd
    mov edi, 1
    call gs_sys_exit_group

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
