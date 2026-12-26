// Wrapper over AccountingController (api/accounting) and AutoPostingController.
//
// One function per endpoint, no cleverness: the pages are the only callers and they
// should read like the API docs. Dates in query strings are DateOnly ("YYYY-MM-DD") —
// passing an ISO datetime makes the model binder reject the request.

import { baseService } from "./baseservice";
import {
  AccountDto,
  AccountType,
  AccountLedgerDto,
  AccountNodeDto,
  AutoPostingQueueItemDto,
  AutoPostingSettingsDto,
  CreateAccountRequest,
  CreatePeriodRequest,
  CreateVoucherRequest,
  DayBookEntryDto,
  FinancialPeriodDto,
  OpeningBalanceSetDto,
  PagedResult,
  ReconciliationReportDto,
  ReverseVoucherRequest,
  SetOpeningBalancesRequest,
  TrialBalanceDto,
  UpdateAccountRequest,
  UpdateAutoPostingSettingsRequest,
  VoucherDto,
  VoucherListResponse,
  VoucherType,
} from "@/types/accounting";

const BASE = "/accounting";

function qs(params: Record<string, string | number | boolean | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "") continue;
    sp.append(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

export const accountingService = {
  // ---------------- Chart of accounts ----------------

  /** Flat list. `includeInactive` is needed to see accounts someone has retired. */
  getAccounts: (opts: { includeInactive?: boolean; search?: string; type?: AccountType } = {}) =>
    baseService.get<AccountDto[]>(
      `${BASE}/accounts${qs({ search: opts.search, type: opts.type, includeInactive: opts.includeInactive })}`,
    ),

  /** The same accounts as a parent/child tree — what the chart page renders. */
  getAccountTree: () => baseService.get<AccountNodeDto[]>(`${BASE}/accounts/tree`),

  getAccount: (id: number) => baseService.get<AccountDto>(`${BASE}/accounts/${id}`),

  createAccount: (body: CreateAccountRequest) =>
    baseService.post<AccountDto>(`${BASE}/accounts`, body),

  updateAccount: (id: number, body: UpdateAccountRequest) =>
    baseService.put<AccountDto>(`${BASE}/accounts/${id}`, body),

  /** Rejected by the server if the account is a system account or carries postings. */
  deleteAccount: (id: number) => baseService.delete<void>(`${BASE}/accounts/${id}`),

  // ---------------- Financial periods ----------------

  getPeriods: () => baseService.get<FinancialPeriodDto[]>(`${BASE}/periods`),

  createPeriod: (body: CreatePeriodRequest) =>
    baseService.post<FinancialPeriodDto>(`${BASE}/periods`, body),

  /** Closing blocks further postings dated inside the year. */
  closePeriod: (id: number) =>
    baseService.post<FinancialPeriodDto>(`${BASE}/periods/${id}/close`, {}),

  reopenPeriod: (id: number) =>
    baseService.post<FinancialPeriodDto>(`${BASE}/periods/${id}/reopen`, {}),

  // ---------------- Opening balances ----------------

  getOpeningBalances: (periodId: number) =>
    baseService.get<OpeningBalanceSetDto>(`${BASE}/opening-balances${qs({ periodId })}`),

  /** Full replace for the year. The set must balance or the server rejects it. */
  setOpeningBalances: (body: SetOpeningBalancesRequest) =>
    baseService.put<OpeningBalanceSetDto>(`${BASE}/opening-balances`, body),

  // ---------------- Vouchers ----------------

  /**
   * The filter parameter is `type`, not `voucherType`, and there is no status filter —
   * an unknown query key is silently dropped by the binder, so a wrong name here reads as
   * "the filter does nothing" rather than as an error.
   */
  getVouchers: (
    opts: {
      type?: VoucherType;
      from?: string;
      to?: string;
      accountId?: number;
      search?: string;
      page?: number;
      pageSize?: number;
    } = {},
  ) => baseService.get<VoucherListResponse>(`${BASE}/vouchers${qs(opts)}`),

  getVoucher: (id: number) => baseService.get<VoucherDto>(`${BASE}/vouchers/${id}`),

  createVoucher: (body: CreateVoucherRequest) =>
    baseService.post<VoucherDto>(`${BASE}/vouchers`, body),

  /** Posts a mirror-image voucher. The original stays, marked Reversed. */
  reverseVoucher: (id: number, body: ReverseVoucherRequest = {}) =>
    baseService.post<VoucherDto>(`${BASE}/vouchers/${id}/reverse`, body),

  // ---------------- Reports ----------------

  getDayBook: (from: string, to: string) =>
    baseService.get<DayBookEntryDto[]>(`${BASE}/reports/day-book${qs({ from, to })}`),

  getLedger: (accountId: number, from: string, to: string) =>
    baseService.get<AccountLedgerDto>(`${BASE}/reports/ledger${qs({ accountId, from, to })}`),

  getTrialBalance: (asOf: string) =>
    baseService.get<TrialBalanceDto>(`${BASE}/reports/trial-balance${qs({ asOf })}`),

  // ---------------- Auto-posting ----------------

  getAutoPostingSettings: () =>
    baseService.get<AutoPostingSettingsDto>(`${BASE}/auto-posting/settings`),

  updateAutoPostingSettings: (body: UpdateAutoPostingSettingsRequest) =>
    baseService.put<AutoPostingSettingsDto>(`${BASE}/auto-posting/settings`, body),

  getAutoPostingQueue: (
    opts: { status?: string; from?: string; to?: string; page?: number; pageSize?: number } = {},
  ) => baseService.get<PagedResult<AutoPostingQueueItemDto>>(`${BASE}/auto-posting/queue${qs(opts)}`),

  retryQueueItem: (id: number) =>
    baseService.post<AutoPostingQueueItemDto>(`${BASE}/auto-posting/queue/${id}/retry`, {}),

  // ---------------- Reconciliation ----------------

  getReconciliation: (opts: { from?: string; to?: string } = {}) =>
    baseService.get<ReconciliationReportDto>(`${BASE}/reconciliation${qs(opts)}`),

  /** Drill-through from an operational document to the voucher(s) it produced. */
  getVouchersBySource: (sourceType: string, sourceId: number) =>
    baseService.get<VoucherDto[]>(
      `${BASE}/vouchers/by-source/${encodeURIComponent(sourceType)}/${sourceId}`,
    ),
};

export default accountingService;
