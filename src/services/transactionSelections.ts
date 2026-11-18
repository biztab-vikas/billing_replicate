import { API_BASE_URL } from './api';

export type SelectionOption = { value: string; label: string };
export type SelectionContext = { roleCode: string; moduleCode: string; transactionCode: string };

type SelectionResponse = {
  BDOC_Response?: { Data?: { Item?: unknown[] } };
  data?: { items?: unknown[]; Item?: unknown[] };
  items?: unknown[];
};

function normalizeOptions(payload: SelectionResponse): SelectionOption[] {
  const records = payload.BDOC_Response?.Data?.Item ?? payload.data?.items ?? payload.data?.Item ?? payload.items ?? [];
  return records.flatMap(record => {
    if (typeof record === 'string' || typeof record === 'number') return [{ value: String(record), label: String(record) }];
    if (!record || typeof record !== 'object') return [];
    const item = record as Record<string, unknown>;
    const value = item.Value ?? item.value ?? item.ID ?? item.id ?? item.Code ?? item.code;
    const label = item.Label ?? item.label ?? item.Name ?? item.name ?? value;
    return value == null ? [] : [{ value: String(value), label: String(label) }];
  });
}

/**
 * Requests the current field values for one transaction. The frontend uses a
 * single BDOC-compatible endpoint contract; set VITE_API_BASE_URL when the
 * backend is available. Local sample rows are passed as a fallback for demo mode.
 */
export async function loadTransactionSelections(
  context: SelectionContext,
  field: string,
  fallback: SelectionOption[],
  signal?: AbortSignal,
): Promise<SelectionOption[]> {
  if (!API_BASE_URL) return fallback;
  const requestId = `REQ-SEL-${crypto.randomUUID()}`;
  const body = {
    BDOC_Request: {
      Header: {
        Request_ID: requestId,
        Correlation_ID: requestId.replace('REQ-', 'CORR-'),
        API_Name: 'GET_TRANSACTION_SELECTIONS',
        API_Version: '1.0',
        Request_DateTime: new Date().toISOString(),
        Organization_ID: '',
        User_ID: '',
        Filter: { Role_Code: context.roleCode, Module_Code: context.moduleCode, Transaction_Code: context.transactionCode, Field_Name: field },
      },
      Data: { Item: [] },
    },
  };
  try {
    const response = await fetch(`${API_BASE_URL.replace(/\/$/, '')}/api/selection-options`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
      signal,
    });
    if (!response.ok) return fallback;
    const options = normalizeOptions(await response.json() as SelectionResponse);
    return options.length ? options : fallback;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    return fallback;
  }
}

export function optionsFromValues(values: Iterable<string | undefined | null>): SelectionOption[] {
  const unique = new Map<string, SelectionOption>();
  for (const value of values) {
    if (value) unique.set(value, { value, label: value });
  }
  return [...unique.values()];
}
