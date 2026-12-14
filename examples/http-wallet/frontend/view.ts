import { loadBalance } from "./api";

export async function renderBalance(): Promise<string> {
  const balance = await loadBalance();
  return String(balance);
}
