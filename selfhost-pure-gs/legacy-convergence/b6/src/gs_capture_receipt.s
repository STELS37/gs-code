.intel_syntax noprefix
.global _start

.section .rodata
s_usage:   .asciz "USAGE: gs_capture_receipt <schema|kernel-files|manifest-readers>\n"
s_cmd_sch: .asciz "schema"
s_cmd_kf:  .asciz "kernel-files"
s_cmd_mr:  .asciz "manifest-readers"

s_sch:
    .asciz "gs-code/capture-receipt-v1\n"

s_kf:
    .ascii "engine.mjs\n"
    .ascii "capture-receipt.mjs\n"
    .ascii "observations.mjs\n"
    .ascii "workspace.mjs\n"
    .ascii "snapshot.mjs\n"
    .ascii "snapshot-merkle.mjs\n"
    .ascii "fragment-snapshot.mjs\n"
    .ascii "flow-model.mjs\n"
    .ascii "interfaces.mjs\n"
    .ascii "http-shapes.mjs\n"
    .ascii "traversal.mjs\n"
    .asciz "ordered-records.mjs\n"

s_mr:
    .ascii "gs.manifest\n"
    .asciz "gs.realpath\n"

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
    mov r12, [rsp]
    lea r13, [rsp + 8]
    cmp r12, 2
    jne .usage

    mov r14, [r13 + 8]

    mov rdi, r14
    lea rsi, [rip + s_cmd_sch]
    call eq_cstr
    test eax, eax
    jz .chk_kf
    lea rsi, [rip + s_sch]
    jmp .ok

.chk_kf:
    mov rdi, r14
    lea rsi, [rip + s_cmd_kf]
    call eq_cstr
    test eax, eax
    jz .chk_mr
    lea rsi, [rip + s_kf]
    jmp .ok

.chk_mr:
    mov rdi, r14
    lea rsi, [rip + s_cmd_mr]
    call eq_cstr
    test eax, eax
    jz .usage
    lea rsi, [rip + s_mr]

.ok:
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
