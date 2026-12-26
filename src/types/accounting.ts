// Mirrors kt_backend/KTransport.API/DTOs/AccountingDto.cs and AutoPostingDto.cs.
//
// Wire-format notes that matter when editing this file:
//  - Enums travel as their readable name in BOTH directions. The backend enums carry
//    [JsonStringEnumConverter]; sending an integer still works but has no reason to.
//  - C# DateOnly serialises as "YYYY-MM-DD". Never send an ISO datetime for those fields —
//    the model binder rejects it. Use `toDateOnly()` from utils/accounting.
//  - Money is decimal server-side and arrives as a JSON number.

export type AccountType = "Asset" | "Liability" | "Equity" | "Income" | "Expense";
export type DrCr = "DR" | "CR";
export type VoucherStatus = "Draft" | "Posted" | "Reversed";
export type PeriodStatus = "Open" | "Closed";

export type VoucherType =
  | "Contra"
  | "Payment"
  | "Receipt"
  | "Journal"
  | "Sales"
  | "Purchase"
  | "CreditNote"
  | "DebitNote";

export const ACCOUNT_TYPES: AccountType[] = ["Asset", "Liability", "Equity", "Income", "Expense"];

export const VOUCHER_TYPES: VoucherType[] = [
  "Contra",
  "Payment",
  "Receipt",
  "Journal",
  "Sales",
  "Purchase",
  "CreditNote",
  "DebitNote",
];

// ---------------- Accounts (chart of accounts) ----------------

export interface AccountDto {
  id: number;
  tenantId: string;
  parentId: number | null;
  code: string;
  name: string;
  accountType: AccountType;
  nature: DrCr;
  isGroup: boolean;
  /** System accounts are created by provisioning and cannot be deleted. */
  isSystem: boolean;
  sourcePartyId: number | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string | null;
}

export interface AccountNodeDto extends AccountDto {
  children: AccountNodeDto[];
}

export interface CreateAccountRequest {
  parentId?: number | null;
  /** Omit to let the server generate the next code under the parent group. */
  code?: string | null;
  name: string;
  /** Omit to inherit from the parent group. */
  accountType?: AccountType | null;
  /** Omit to inherit from the parent group. */
  nature?: DrCr | null;
  sourcePartyId?: number | null;
}

export interface UpdateAccountRequest {
  name?: string | null;
  isActive?: boolean | null;
}

// ---------------- Financial periods ----------------

export interface FinancialPeriodDto {
  id: number;
  fyLabel: string;
  startDate: string;
  endDate: string;
  status: PeriodStatus;
  createdAt: string;
  updatedAt: string | null;
}

export interface CreatePeriodRequest {
  /** "2026-27". Server defaults the dates to 1 Apr – 31 Mar of that year. */
  fyLabel: string;
  startDate?: string | null;
  endDate?: string | null;
}

// ---------------- Opening balances ----------------

export interface OpeningBalanceLineInput {
  accountId: number;
  drCr: DrCr;
  amount: number;
}

/** Full replace of a year's opening figures. ΣDR must equal ΣCR; zero lines are dropped. */
export interface SetOpeningBalancesRequest {
  periodId: number;
  lines: OpeningBalanceLineInput[];
}

export interface OpeningBalanceRowDto {
  accountId: number;
  accountCode: string;
  accountName: string;
  accountType: AccountType;
  drCr: DrCr;
  amount: number;
}

export interface OpeningBalanceSetDto {
  periodId: number;
  fyLabel: string;
  periodStatus: PeriodStatus;
  rows: OpeningBalanceRowDto[];
  totalDebit: number;
  totalCredit: number;
  balanced: boolean;
}

// ---------------- Vouchers ----------------

export interface VoucherLineInput {
  accountId: number;
  drCr: DrCr;
  amount: number;
  lineNarration?: string | null;
}

export interface CreateVoucherRequest {
  voucherType: VoucherType;
  /** DateOnly — "YYYY-MM-DD". */
  date: string;
  narration?: string | null;
  /** At least two lines, and they must balance. */
  lines: VoucherLineInput[];
}

export interface ReverseVoucherRequest {
  /** Defaults to the original voucher's date. */
  date?: string | null;
  narration?: string | null;
}

export interface VoucherLineDto {
  id: number;
  accountId: number;
  accountCode: string;
  accountName: string;
  drCr: DrCr;
  amount: number;
  lineNarration: string | null;
}

export interface VoucherDto {
  id: number;
  voucherType: VoucherType;
  voucherNo: string;
  date: string;
  periodId: number;
  narration: string | null;
  status: VoucherStatus;
  /** Set when the voucher was raised by auto-posting rather than by hand. */
  sourceType: string | null;
  sourceId: number | null;
  reversalOfId: number | null;
  createdBy: number | null;
  createdAt: string;
  totalDebit: number;
  totalCredit: number;
  lines: VoucherLineDto[];
}

export interface VoucherListItemDto {
  id: number;
  voucherType: VoucherType;
  voucherNo: string;
  date: string;
  narration: string | null;
  status: VoucherStatus;
  amount: number;
}

/** In-body paged envelope. There is no X-Total-Count header on these endpoints. */
export interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export type VoucherListResponse = PagedResult<VoucherListItemDto>;

// ---------------- Reports ----------------

export interface DayBookEntryDto {
  voucherId: number;
  voucherType: VoucherType;
  voucherNo: string;
  date: string;
  accountCode: string;
  accountName: string;
  drCr: DrCr;
  amount: number;
  narration: string | null;
}

export interface LedgerLineDto {
  date: string;
  voucherType: VoucherType;
  voucherNo: string;
  narration: string | null;
  dr: number;
  cr: number;
  runningBalance: number;
}

export interface AccountLedgerDto {
  accountId: number;
  accountCode: string;
  accountName: string;
  openingDr: number;
  openingCr: number;
  lines: LedgerLineDto[];
  closingDr: number;
  closingCr: number;
}

export interface TrialBalanceRowDto {
  accountId: number;
  code: string;
  name: string;
  accountType: AccountType;
  debit: number;
  credit: number;
}

export interface TrialBalanceDto {
  asOf: string;
  rows: TrialBalanceRowDto[];
  totalDebit: number;
  totalCredit: number;
  balanced: boolean;
}

// ---------------- Auto-posting & reconciliation ----------------

export interface AutoPostingSettingsDto {
  tenantId: string;
  autoPostingEnabled: boolean;
  defaultBankAccountId: number | null;
  enabledAt: string | null;
  enabledBy: number | null;
}

export interface UpdateAutoPostingSettingsRequest {
  autoPostingEnabled: boolean;
  defaultBankAccountId?: number | null;
}

export interface AutoPostingQueueItemDto {
  id: number;
  sourceType: string;
  sourceId: number;
  operation: string;
  status: string;
  attempts: number;
  lastError: string | null;
  enqueuedAt: string;
  processedAt: string | null;
  linkedVoucherId: number | null;
}

export interface ReconciliationCheckDto {
  name: string;
  expected: number;
  actual: number;
  difference: number;
  ok: boolean;
}

export interface ReconciliationReportDto {
  checks: ReconciliationCheckDto[];
  pendingCount: number;
  deferredCount: number;
  failedCount: number;
}

export interface VoucherLinkDto {
  sourceType: string;
  sourceId: number;
  voucherId: number | null;
  voucherNo: string | null;
  status: string | null;
}
