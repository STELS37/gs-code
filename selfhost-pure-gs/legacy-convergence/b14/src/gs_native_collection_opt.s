.intel_syntax noprefix
.global _start

.section .rodata
s_usage:     .asciz "USAGE: gs_native_collection_opt <key-type <t>|pred-op <op>|fold-kind <k>>\n"
s_err_cmd:   .asciz "unknown-command\n"
s_true:      .asciz "true\n"
s_false:     .asciz "false\n"

c_key_type:  .asciz "key-type"
c_pred_op:   .asciz "pred-op"
c_fold_kind: .asciz "fold-kind"

k_int:       .asciz "int"
k_bool:      .asciz "bool"
k_text:      .asciz "text"

p_eq:        .asciz "eq"
p_ne:        .asciz "ne"

f_count:     .asciz "count"
f_first:     .asciz "first"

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
    cmp r12, 3
    jne .usage

    mov r14, [r13 + 8]
    mov r15, [r13 + 16]

    mov rdi, r14
    lea rsi, [rip + c_key_type]
    call gs_cstr_eq
    test rax, rax
    jnz .do_key_type

    mov rdi, r14
    lea rsi, [rip + c_pred_op]
    call gs_cstr_eq
    test rax, rax
    jnz .do_pred_op

    mov rdi, r14
    lea rsi, [rip + c_fold_kind]
    call gs_cstr_eq
    test rax, rax
    jnz .do_fold_kind

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_key_type:
    mov rdi, r15
    lea rsi, [rip + k_int]
    call gs_cstr_eq
    test rax, rax
    jnz .yes
    mov rdi, r15
    lea rsi, [rip + k_bool]
    call gs_cstr_eq
    test rax, rax
    jnz .yes
    mov rdi, r15
    lea rsi, [rip + k_text]
    call gs_cstr_eq
    test rax, rax
    jnz .yes
    jmp .no

.do_pred_op:
    mov rdi, r15
    lea rsi, [rip + p_eq]
    call gs_cstr_eq
    test rax, rax
    jnz .yes
    mov rdi, r15
    lea rsi, [rip + p_ne]
    call gs_cstr_eq
    test rax, rax
    jnz .yes
    jmp .no

.do_fold_kind:
    mov rdi, r15
    lea rsi, [rip + f_count]
    call gs_cstr_eq
    test rax, rax
    jnz .yes
    mov rdi, r15
    lea rsi, [rip + f_first]
    call gs_cstr_eq
    test rax, rax
    jnz .yes
    jmp .no

.yes:
    lea rsi, [rip + s_true]
    jmp .ok_print
.no:
    lea rsi, [rip + s_false]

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
