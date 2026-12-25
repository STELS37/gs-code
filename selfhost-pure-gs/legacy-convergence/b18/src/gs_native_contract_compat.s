.intel_syntax noprefix
.global _start

.section .rodata
s_usage:     .asciz "USAGE: gs_native_contract_compat <status-interface-changed|reason-removed|reason-sig-changed|same <a> <b>|is-status <s>>\n"
s_err_cmd:   .asciz "unknown-command\n"
s_stat_ic:   .asciz "interface-changed\n"
s_r_rem:     .asciz "Function removed\n"
s_r_sig:     .asciz "Signature changed\n"
s_true:      .asciz "true\n"
s_false:     .asciz "false\n"

c_st_ic:     .asciz "status-interface-changed"
c_r_rem:     .asciz "reason-removed"
c_r_sig:     .asciz "reason-sig-changed"
c_same:      .asciz "same"
c_is_stat:   .asciz "is-status"

st_ic:       .asciz "interface-changed"
st_ok:       .asciz "compatible"
st_no:       .asciz "incompatible"
st_unk:      .asciz "unknown"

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
    jl .usage

    mov r14, [r13 + 8]

    mov rdi, r14
    lea rsi, [rip + c_st_ic]
    call gs_cstr_eq
    test eax, eax
    jnz .do_st_ic

    mov rdi, r14
    lea rsi, [rip + c_r_rem]
    call gs_cstr_eq
    test eax, eax
    jnz .do_r_rem

    mov rdi, r14
    lea rsi, [rip + c_r_sig]
    call gs_cstr_eq
    test eax, eax
    jnz .do_r_sig

    mov rdi, r14
    lea rsi, [rip + c_same]
    call gs_cstr_eq
    test eax, eax
    jnz .do_same

    mov rdi, r14
    lea rsi, [rip + c_is_stat]
    call gs_cstr_eq
    test eax, eax
    jnz .do_is_stat

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_st_ic:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_stat_ic]
    jmp .ok_print

.do_r_rem:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_r_rem]
    jmp .ok_print

.do_r_sig:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_r_sig]
    jmp .ok_print

.do_same:
    cmp r12, 4
    jne .usage
    mov rdi, [r13 + 16]
    mov rsi, [r13 + 24]
    call gs_cstr_eq
    test eax, eax
    jnz .yes
    jmp .no

.do_is_stat:
    cmp r12, 3
    jne .usage
    mov r14, [r13 + 16]
    mov rdi, r14
    lea rsi, [rip + st_ic]
    call gs_cstr_eq
    test eax, eax
    jnz .yes
    mov rdi, r14
    lea rsi, [rip + st_ok]
    call gs_cstr_eq
    test eax, eax
    jnz .yes
    mov rdi, r14
    lea rsi, [rip + st_no]
    call gs_cstr_eq
    test eax, eax
    jnz .yes
    mov rdi, r14
    lea rsi, [rip + st_unk]
    call gs_cstr_eq
    test eax, eax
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
