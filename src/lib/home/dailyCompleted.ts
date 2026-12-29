import { useSyncExternalStore } from "react";
import { DAILY_COMPLETED_KEY } from "@/lib/home/universe";

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function subscribe(onStoreChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === DAILY_COMPLETED_KEY || event.key === null) {
      onStoreChange();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}

function read(): boolean {
  try {
    return localStorage.getItem(DAILY_COMPLETED_KEY) === todayKey();
  } catch {
    return false;
  }
}

/** Whether today's question has been answered on this device. */
export function useDailyCompleted(): boolean {
  return useSyncExternalStore(subscribe, read, () => false);
}
