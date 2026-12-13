import { transfer } from "./transfer";
export function preview(balance: number, amount: number): string {
  return String(transfer(balance, amount));
}
