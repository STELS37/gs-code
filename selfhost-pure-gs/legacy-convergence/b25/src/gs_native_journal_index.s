.intel_syntax noprefix
.global _start

.section .rodata
s_usage:   .asciz "USAGE: gs_native_journal_index <error-prefix|is-hash <hex>|is-natural <n>|default-min-records|default-proof-min-bytes>\n"
s_err_cmd: .asciz "unknown-command\n"
s_pref:    .asciz "Native journal index \n"
s_minrec:  .asciz "128\n"
s_proofb:  .asciz "1048576\n"
s_true:    .asciz "true\n"
s_false:   .asciz "false\n"

c_pref:    .asciz "error-prefix"
c_hash:    .asciz "is-hash"
c_nat:     .asciz "is-natural"
c_minrec:  .asciz "default-min-records"
c_proofb:  .asciz "default-proof-min-bytes"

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

is_hash64:
    xor ecx, ecx
.ih_l:
    movzx eax, byte ptr [rdi + rcx]
    test al, al; jz .ih_end
    cmp ecx, 64; jae .ih_no
    cmp al, '0'; jb .ih_no
    cmp al, '9'; jbe .ih_ok
    cmp al, 'a'; jb .ih_no
    cmp al, 'f'; ja .ih_no
.ih_ok: inc ecx; jmp .ih_l
.ih_end:
    cmp ecx, 64; jne .ih_no
    mov eax, 1; ret
.ih_no: xor eax, eax; ret

is_natural:
    movzx eax, byte ptr [rdi]; test al, al; jz .in_no
    xor r8, r8
    mov r9, 9007199254740991
    mov r10, 900719925474099
.in_l:
    movzx eax, byte ptr [rdi]; test al, al; jz .in_yes
    cmp al, '0'; jb .in_no
    cmp al, '9'; ja .in_no
    sub al, '0'; movzx rcx, al
    cmp r8, r10; ja .in_no; jb .in_mul
    cmp rcx, 1; ja .in_no
.in_mul:
    imul r8, r8, 10; add r8, rcx
    cmp r8, r9; ja .in_no
    inc rdi; jmp .in_l
.in_yes: mov eax, 1; ret
.in_no: xor eax, eax; ret

_start:
    mov r12, [rsp]; lea r13, [rsp + 8]
    cmp r12, 2; jb .usage
    mov rdi, [r13 + 8]; lea rsi, [rip + c_pref];   call gs_cstr_eq; test eax, eax; jnz .do_pref
    mov rdi, [r13 + 8]; lea rsi, [rip + c_minrec]; call gs_cstr_eq; test eax, eax; jnz .do_minrec
    mov rdi, [r13 + 8]; lea rsi, [rip + c_proofb]; call gs_cstr_eq; test eax, eax; jnz .do_proofb
    mov rdi, [r13 + 8]; lea rsi, [rip + c_hash];   call gs_cstr_eq; test eax, eax; jnz .do_hash
    mov rdi, [r13 + 8]; lea rsi, [rip + c_nat];    call gs_cstr_eq; test eax, eax; jnz .do_nat
    mov edi, 2; lea rsi, [rip + s_err_cmd]; call print_fd; mov edi, 2; call gs_sys_exit_group

.do_pref:   cmp r12, 2; jne .usage; lea rsi, [rip + s_pref];   jmp .ok_print
.do_minrec: cmp r12, 2; jne .usage; lea rsi, [rip + s_minrec]; jmp .ok_print
.do_proofb: cmp r12, 2; jne .usage; lea rsi, [rip + s_proofb]; jmp .ok_print
.do_hash:
    cmp r12, 3; jne .usage
    mov rdi, [r13 + 16]; call is_hash64
    test eax, eax; jnz .yes; jmp .no
.do_nat:
    cmp r12, 3; jne .usage
    mov rdi, [r13 + 16]; call is_natural
    test eax, eax; jnz .yes; jmp .no

.yes: lea rsi, [rip + s_true]; jmp .ok_print
.no:  lea rsi, [rip + s_false]
.ok_print:
    mov edi, 1; call print_fd; xor edi, edi; call gs_sys_exit_group
.usage:
    mov edi, 2; lea rsi, [rip + s_usage]; call print_fd; mov edi, 2; call gs_sys_exit_group
