import sys
doc_type, days = int(sys.argv[1]), int(sys.argv[2])
ok = (1 <= doc_type <= 3) and (days <= 15)
clamped = 1 if doc_type < 1 else (3 if doc_type > 3 else doc_type)
print(100140 + clamped if ok else 90140)
