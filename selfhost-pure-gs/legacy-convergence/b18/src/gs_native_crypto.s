.intel_syntax noprefix
.global _start

.section .rodata
s_usage:     .asciz "USAGE: gs_native_crypto <sha256-block-bytes|sha256-hash-bytes|keccak-rate <p>|keccak-digest <p>|keccak-suffix <p>>\n"
s_err_cmd:   .asciz "unknown-command\n"
s_err_prof:  .asciz "unknown-profile\n"
s_64:        .asciz "64\n"
s_32:        .asciz "32\n"
s_28:        .asciz "28\n"
s_48:        .asciz "48\n"
s_72:        .asciz "72\n"
s_104:       .asciz "104\n"
s_136:       .asciz "136\n"
s_144:       .asciz "144\n"
s_168:       .asciz "168\n"
s_6:         .asciz "6\n"
s_31:        .asciz "31\n"

c_blk:       .asciz "sha256-block-bytes"
c_hash:      .asciz "sha256-hash-bytes"
c_krate:     .asciz "keccak-rate"
c_kdig:      .asciz "keccak-digest"
c_ksuf:      .asciz "keccak-suffix"

p_s224:      .asciz "sha3-224"
p_s256:      .asciz "sha3-256"
p_s384:      .asciz "sha3-384"
p_s512:      .asciz "sha3-512"
p_k128:      .asciz "shake128"
p_k256:      .asciz "shake256"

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
    lea rsi, [rip + c_blk]
    call gs_cstr_eq
    test eax, eax
    jnz .do_blk

    mov rdi, r14
    lea rsi, [rip + c_hash]
    call gs_cstr_eq
    test eax, eax
    jnz .do_hash

    mov rdi, r14
    lea rsi, [rip + c_krate]
    call gs_cstr_eq
    test eax, eax
    jnz .do_krate

    mov rdi, r14
    lea rsi, [rip + c_kdig]
    call gs_cstr_eq
    test eax, eax
    jnz .do_kdig

    mov rdi, r14
    lea rsi, [rip + c_ksuf]
    call gs_cstr_eq
    test eax, eax
    jnz .do_ksuf

    mov edi, 2
    lea rsi, [rip + s_err_cmd]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.do_blk:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_64]
    jmp .ok_print

.do_hash:
    cmp r12, 2
    jne .usage
    lea rsi, [rip + s_32]
    jmp .ok_print

.do_krate:
    cmp r12, 3
    jne .usage
    mov r14, [r13 + 16]
    mov rdi, r14
    lea rsi, [rip + p_s224]
    call gs_cstr_eq
    test eax, eax
    jz 1f
    lea rsi, [rip + s_144]
    jmp .ok_print
1:  mov rdi, r14
    lea rsi, [rip + p_s256]
    call gs_cstr_eq
    test eax, eax
    jz 2f
    lea rsi, [rip + s_136]
    jmp .ok_print
2:  mov rdi, r14
    lea rsi, [rip + p_s384]
    call gs_cstr_eq
    test eax, eax
    jz 3f
    lea rsi, [rip + s_104]
    jmp .ok_print
3:  mov rdi, r14
    lea rsi, [rip + p_s512]
    call gs_cstr_eq
    test eax, eax
    jz 4f
    lea rsi, [rip + s_72]
    jmp .ok_print
4:  mov rdi, r14
    lea rsi, [rip + p_k128]
    call gs_cstr_eq
    test eax, eax
    jz 5f
    lea rsi, [rip + s_168]
    jmp .ok_print
5:  mov rdi, r14
    lea rsi, [rip + p_k256]
    call gs_cstr_eq
    test eax, eax
    jz .bad_prof
    lea rsi, [rip + s_136]
    jmp .ok_print

.do_kdig:
    cmp r12, 3
    jne .usage
    mov r14, [r13 + 16]
    mov rdi, r14
    lea rsi, [rip + p_s224]
    call gs_cstr_eq
    test eax, eax
    jz 1f
    lea rsi, [rip + s_28]
    jmp .ok_print
1:  mov rdi, r14
    lea rsi, [rip + p_s256]
    call gs_cstr_eq
    test eax, eax
    jz 2f
    lea rsi, [rip + s_32]
    jmp .ok_print
2:  mov rdi, r14
    lea rsi, [rip + p_s384]
    call gs_cstr_eq
    test eax, eax
    jz 3f
    lea rsi, [rip + s_48]
    jmp .ok_print
3:  mov rdi, r14
    lea rsi, [rip + p_s512]
    call gs_cstr_eq
    test eax, eax
    jz .bad_prof
    lea rsi, [rip + s_64]
    jmp .ok_print

.do_ksuf:
    cmp r12, 3
    jne .usage
    mov r14, [r13 + 16]
    mov rdi, r14
    lea rsi, [rip + p_s224]
    call gs_cstr_eq
    test eax, eax
    jnz .suf_6
    mov rdi, r14
    lea rsi, [rip + p_s256]
    call gs_cstr_eq
    test eax, eax
    jnz .suf_6
    mov rdi, r14
    lea rsi, [rip + p_s384]
    call gs_cstr_eq
    test eax, eax
    jnz .suf_6
    mov rdi, r14
    lea rsi, [rip + p_s512]
    call gs_cstr_eq
    test eax, eax
    jnz .suf_6
    mov rdi, r14
    lea rsi, [rip + p_k128]
    call gs_cstr_eq
    test eax, eax
    jnz .suf_31
    mov rdi, r14
    lea rsi, [rip + p_k256]
    call gs_cstr_eq
    test eax, eax
    jnz .suf_31
    jmp .bad_prof
.suf_6:
    lea rsi, [rip + s_6]
    jmp .ok_print
.suf_31:
    lea rsi, [rip + s_31]

.ok_print:
    mov edi, 1
    call print_fd
    xor edi, edi
    call gs_sys_exit_group

.bad_prof:
    mov edi, 2
    lea rsi, [rip + s_err_prof]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
