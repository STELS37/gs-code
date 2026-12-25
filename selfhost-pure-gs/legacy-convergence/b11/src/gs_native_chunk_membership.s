.intel_syntax noprefix
.global _start

.section .rodata
s_usage:      .asciz "USAGE: gs_native_chunk_membership <header-bytes|entry-bytes|cell-bytes|stats-fields>\n"
s_err_cmd:    .asciz "unknown-command\n"

c_hdr:        .asciz "header-bytes"
c_ent:        .asciz "entry-bytes"
c_cell:       .asciz "cell-bytes"
c_stats:      .asciz "stats-fields"

v_hdr:        .asciz "256\n"
v_ent:        .asciz "192\n"
v_cell:       .asciz "128\n"
v_stats:      .asciz "revisions\nloadedBlocks\nloadedCells\naffectedKeys\nrebuiltChunks\nretainedChunks\n"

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

gs_cstr_eq:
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
    mov r12, [rsp]
    lea r13, [rsp + 8]
    cmp r12, 2
    jne .usage

    mov r14, [r13 + 8]

    mov rdi, r14
    lea rsi, [rip + c_hdr]
    call gs_cstr_eq
    test rax, rax
    jnz .do_hdr

    mov rdi, r14
    lea rsi, [rip + c_ent]
    call gs_cstr_eq
    test rax, rax
    jnz .do_ent

    mov rdi, r14
    lea rsi, [rip + c_cell]
    call gs_cstr_eq
    test rax, rax
    jnz .do_cell

    mov rdi, r14
    lea rsi, [rip + c_stats]
    call gs_cstr_eq
    test rax, rax
    jnz .do_stats

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_hdr:
    lea rsi, [rip + v_hdr]
    jmp .ok_print
.do_ent:
    lea rsi, [rip + v_ent]
    jmp .ok_print
.do_cell:
    lea rsi, [rip + v_cell]
    jmp .ok_print
.do_stats:
    lea rsi, [rip + v_stats]

.ok_print:
    mov edi, 1
    call print_fd
    xor edi, edi
    call gs_sys_exit_group

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
