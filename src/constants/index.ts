export const SAUDI_TZ = "Asia/Riyadh";

// Generic Transaction Reference Constants
export const TRANSACTION_REFERENCES = {
  INITIAL: "INITIAL",
  MANUAL_ADJUSTMENT: "MANUAL_ADJUSTMENT",
  SYSTEM_UPDATE: "SYSTEM_UPDATE",
} as const;

// Generic Transaction Type Constants
export const TRANSACTION_TYPES = {
  IN: "IN",
  OUT: "OUT",
  TRANSFER: "TRANSFER",
} as const;

// Generic Operation Types
export const OPERATION_TYPES = {
  CREATE: "CREATE",
  UPDATE: "UPDATE",
  DELETE: "DELETE",
  MANUAL: "MANUAL",
  SYSTEM: "SYSTEM",
} as const;