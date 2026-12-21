import { apiClient } from "@/lib/api-client";
import type { ClientReceiptPage } from "@/features/sales/services/sales-api-service";
import type {
  ClientListFilters,
  ClientPage,
  ClientRecord,
  DeferredClientRecord,
  DeferredPaymentHistoryPage,
  DeferredSalePage,
} from "../types/client";

type ClientListApiResponse = ClientPage;
type ClientMutationResponse = { message: string };
type DeferredClientAccountMutation = {
  _id: string;
  clientId: string;
  deferredAmount: number;
};
type ClientPhoneLookupResponse = {
  _id?: string;
  name?: string | null;
};

export async function getClientByPhoneNumberFromApi(
  token: string,
  phoneNumber: string,
): Promise<ClientPhoneLookupResponse | null> {
  return apiClient.get<ClientPhoneLookupResponse | null>("/client/filter", {
    token,
    cache: "no-store",
    params: { phone_number: phoneNumber },
  });
}

export async function createClientOnApi(
  token: string,
  input: { name: string; phone_number: string },
): Promise<ClientMutationResponse> {
  return apiClient.post<ClientMutationResponse>("/client", input, { token });
}

export async function createDeferredClientOnApi(
  token: string,
  input: { name: string; phone_number: string },
): Promise<DeferredClientAccountMutation> {
  return apiClient.post<DeferredClientAccountMutation>(
    "/client/deferred",
    input,
    { token },
  );
}

export async function listClientsFromApi(
  token: string,
  filters: ClientListFilters,
): Promise<ClientPage> {
  const response = await apiClient.get<ClientListApiResponse>("/client", {
    token,
    cache: "no-store",
    params: {
      page: filters.page,
      limit: filters.limit,
    },
  });

  return response;
}

export async function listClientReceiptsFromApi(
  token: string,
  clientId: string,
  params: { page: number; limit: number },
): Promise<ClientReceiptPage> {
  return apiClient.get<ClientReceiptPage>(
    `/client/${encodeURIComponent(clientId)}/receipts`,
    {
      token,
      cache: "no-store",
      params,
    },
  );
}

export async function listDeferredClientsFromApi(
  token: string,
  params: { page: number; limit: number; branchId?: string },
): Promise<{
  meta: ClientPage["meta"];
  data: DeferredClientRecord[];
}> {
  return apiClient.get("/client/deferred", {
    token,
    cache: "no-store",
    params: {
      page: params.page,
      limit: params.limit,
      ...(params.branchId ? { branchId: params.branchId } : {}),
    },
  });
}

export async function listAllDeferredClientsFromApi(
  token: string,
): Promise<DeferredClientRecord[]> {
  const firstPage = await listDeferredClientsFromApi(token, {
    page: 1,
    limit: 100,
  });
  const records = [...firstPage.data];
  for (let page = 2; page <= firstPage.meta.totalPages; page += 1) {
    const response = await listDeferredClientsFromApi(token, {
      page,
      limit: 100,
    });
    records.push(...response.data);
  }
  return records;
}

export async function listDeferredSalesForAccountFromApi(
  token: string,
  params: {
    clientDeferredAccountId: string;
    page: number;
    limit: number;
  },
): Promise<DeferredSalePage> {
  return listDeferredSalesFromApi(token, params);
}

export async function listDeferredSalesFromApi(
  token: string,
  params: {
    clientDeferredAccountId?: string;
    clientPhoneNumber?: string;
    receiptId?: string;
    branchId?: string;
    receiptNumber?: string;
    status?: string;
    dateFrom?: string;
    dateTo?: string;
    page: number;
    limit: number;
  },
): Promise<DeferredSalePage> {
  return apiClient.get<DeferredSalePage>("/client/deferred/sales", {
    token,
    cache: "no-store",
    params: {
      ...(params.clientDeferredAccountId
        ? { clientDeferredAccountId: params.clientDeferredAccountId }
        : {}),
      ...(params.clientPhoneNumber
        ? { clientPhoneNumber: params.clientPhoneNumber }
        : {}),
      ...(params.receiptId ? { receiptId: params.receiptId } : {}),
      ...(params.branchId ? { branchId: params.branchId } : {}),
      ...(params.receiptNumber?.trim()
        ? { receiptNumber: params.receiptNumber.trim() }
        : {}),
      ...(params.status ? { status: params.status } : {}),
      ...(params.dateFrom ? { dateFrom: params.dateFrom } : {}),
      ...(params.dateTo ? { dateTo: params.dateTo } : {}),
      page: params.page,
      limit: params.limit,
    },
  });
}

export async function listDeferredPaymentHistoryFromApi(
  token: string,
  params: {
    page: number;
    limit: number;
    clientPhoneNumber?: string;
    dateFrom?: string;
    dateTo?: string;
  },
): Promise<DeferredPaymentHistoryPage> {
  return apiClient.get<DeferredPaymentHistoryPage>(
    "/client/deferred/payments",
    {
      token,
      cache: "no-store",
      params: {
        page: params.page,
        limit: params.limit,
        ...(params.clientPhoneNumber?.trim()
          ? { clientPhoneNumber: params.clientPhoneNumber.trim() }
          : {}),
        ...(params.dateFrom ? { dateFrom: params.dateFrom } : {}),
        ...(params.dateTo ? { dateTo: params.dateTo } : {}),
      },
    },
  );
}

export async function updateClientOnApi(
  token: string,
  id: string,
  input: Pick<ClientRecord, "name" | "phone_number">,
): Promise<ClientMutationResponse> {
  return apiClient.put<ClientMutationResponse>(
    `/client/${encodeURIComponent(id)}`,
    input,
    { token },
  );
}

export async function deleteClientFromApi(
  token: string,
  id: string,
): Promise<ClientMutationResponse> {
  return apiClient.del<ClientMutationResponse>(
    `/client/${encodeURIComponent(id)}`,
    { token },
  );
}
