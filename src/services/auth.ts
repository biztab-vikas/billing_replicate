import { API_BASE_URL } from './api';

export type LoginResult = {
  email: string;
  roles: string[];
};

type BdocLoginResponse = {
  BDOC_Response?: {
    Header?: {
      Status?: string;
      Message?: string;
    };
    Data?: {
      Item?: unknown[];
    };
  };
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export async function loginWithEmail(email: string): Promise<LoginResult> {
  const normalizedEmail = email.trim().toLowerCase();
  const requestId = `REQ-${crypto.randomUUID()}`;
  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL.replace(/\/$/, '')}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        BDOC_Request: {
          Header: {
            Request_ID: requestId,
            Correlation_ID: requestId.replace('REQ-', 'CORR-'),
            API_Name: 'ITASK_LOGIN',
            API_Version: '1.0',
            Request_DateTime: new Date().toISOString(),
            Organization_ID: 'BIZTAB',
            User_ID: normalizedEmail,
            Filter: {},
            Pagination: { Page_Number: 1, Page_Size: 1 },
            Sorting: [],
          },
          Data: { Item: [{ User_ID: normalizedEmail }] },
        },
      }),
    });
  } catch (reason) {
    const detail = reason instanceof Error ? ` ${reason.message}` : '';
    throw new Error(`Could not connect to the iTASK backend at ${API_BASE_URL || 'the configured API origin'}.${detail}`);
  }

  let payload: BdocLoginResponse;
  try {
    payload = await response.json() as BdocLoginResponse;
  } catch {
    throw new Error(`The iTASK backend returned an invalid response (HTTP ${response.status}).`);
  }

  const result = payload.BDOC_Response;
  const message = result?.Header?.Message;
  if (!response.ok || result?.Header?.Status !== 'SUCCESS') {
    throw new Error(message || `Login failed (HTTP ${response.status}).`);
  }

  const item = result.Data?.Item?.[0];
  if (!isRecord(item) || typeof item.User_ID !== 'string' || !Array.isArray(item.Roles)) {
    throw new Error('The iTASK backend response did not include a valid user and role list.');
  }

  const roles = item.Roles.filter((role): role is string => typeof role === 'string');
  if (roles.length === 0) {
    throw new Error('No roles are assigned to this account. Contact your iTASK administrator.');
  }

  return { email: item.User_ID, roles };
}
