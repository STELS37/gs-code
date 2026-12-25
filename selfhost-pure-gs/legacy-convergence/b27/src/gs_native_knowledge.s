.intel_syntax noprefix
.global _start

.section .rodata
s_usage:   .asciz "USAGE: gs_native_knowledge <knowledge-schema|theorem-schema>\n"
s_err_cmd: .asciz "unknown-command\n"
s_ks:      .asciz "gs-code/native-formula-knowledge-v2\n"
s_ts:      .asciz "gs-code/native-theorem-reference-v1\n"

c_ks:      .asciz "knowledge-schema"
c_ts:      .asciz "theorem-schema"

.section .text

print_fd:
    push rbx; push r12
    mov rbx, rdi; mov r12, rsi
    mov rdi, rsi; call gs_cstr_len
    mov rdx, rax; mov rdi, rbx; mov rsi, r12
    call gs_sys_write_all
    pop r12; pop rbx; ret

gs_cstr_eq:
.eq_l:
    mov al, [rdi]; mov cl, [rsi]
    cmp al, cl; jne .eq_no
    test al, al; jz .eq_yes
    inc rdi; inc rsi; jmp .eq_l
.eq_yes: mov eax, 1; ret
.eq_no:  xor eax, eax; ret

_start:
    mov r12, [rsp]; lea r13, [rsp + 8]
    cmp r12, 2; jne .usage
    mov rdi, [r13 + 8]; lea rsi, [rip + c_ks]; call gs_cstr_eq; test eax, eax; jnz .do_ks
    mov rdi, [r13 + 8]; lea rsi, [rip + c_ts]; call gs_cstr_eq; test eax, eax; jnz .do_ts
    mov edi, 2; lea rsi, [rip + s_err_cmd]; call print_fd; mov edi, 2; call gs_sys_exit_group

.do_ks: lea rsi, [rip + s_ks]; jmp .ok_print
.do_ts: lea rsi, [rip + s_ts]
.ok_print:
    mov edi, 1; call print_fd; xor edi, edi; call gs_sys_exit_group
.usage:
    mov edi, 2; lea rsi, [rip + s_usage]; call print_fd; mov edi, 2; call gs_sys_exit_group
