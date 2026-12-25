.intel_syntax noprefix
.global _start

.section .rodata
s_usage:     .asciz "USAGE: gs_native_cohort_kernel <path|hash|verify <hash>>\n"
s_err_hash:  .asciz "ERROR: GS module cohort: pinned GS policy identity differs\n"
s_cmd_path:  .asciz "path"
s_cmd_hash:  .asciz "hash"
s_cmd_ver:   .asciz "verify"

s_path_out:  .asciz "selfhost/module-cohort-policy.gs\n"
s_hash_out:  .asciz "70550af04fd3c942de691a1bcb2ef3505e3d33640e78090c71f018a0f76dfa0a\n"
s_hash_ref:  .asciz "70550af04fd3c942de691a1bcb2ef3505e3d33640e78090c71f018a0f76dfa0a"
s_ok_out:    .asciz "OK\n"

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
    jl .usage

    mov r14, [r13 + 8]

    mov rdi, r14
    lea rsi, [rip + s_cmd_path]
    call eq_cstr
    test eax, eax
    jz .chk_hash
    cmp r12, 2
    jne .usage
    mov edi, 1
    lea rsi, [rip + s_path_out]
    call print_fd
    jmp .done

.chk_hash:
    mov rdi, r14
    lea rsi, [rip + s_cmd_hash]
    call eq_cstr
    test eax, eax
    jz .chk_ver
    cmp r12, 2
    jne .usage
    mov edi, 1
    lea rsi, [rip + s_hash_out]
    call print_fd
    jmp .done

.chk_ver:
    mov rdi, r14
    lea rsi, [rip + s_cmd_ver]
    call eq_cstr
    test eax, eax
    jz .usage
    cmp r12, 3
    jne .usage
    mov rdi, [r13 + 16]
    lea rsi, [rip + s_hash_ref]
    call eq_cstr
    test eax, eax
    jz .mismatch
    mov edi, 1
    lea rsi, [rip + s_ok_out]
    call print_fd

.done:
    xor edi, edi
    call gs_sys_exit_group

.mismatch:
    mov edi, 2
    lea rsi, [rip + s_err_hash]
    call print_fd
    mov edi, 1
    call gs_sys_exit_group

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
