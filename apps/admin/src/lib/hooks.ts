import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  adminApi,
  me,
  type CreatePaymentRequest,
  type Role,
  type DeliveryArea,
  type ProductRow,
  type Settings,
} from './api';
import type { Tier } from '@rf/mocks';

/** Signed-in staff member. No retry: a 401 means "go to login", not "try again". */
export function useMe() {
  return useQuery({ queryKey: ['me'], queryFn: me, retry: false, staleTime: 5 * 60_000 });
}

/** Settings → Staff (OWNER only). */
export function useStaff(enabled: boolean) {
  return useQuery({ queryKey: ['staff'], queryFn: adminApi.staff, enabled });
}
export function useStaffMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      op:
        | { kind: 'create'; body: { name: string; email: string; role: Role; password: string } }
        | {
            kind: 'update';
            id: number;
            patch: Partial<{ name: string; role: Role; is_active: boolean; password: string }>;
          },
    ): Promise<unknown> =>
      op.kind === 'create' ? adminApi.createStaff(op.body) : adminApi.updateStaff(op.id, op.patch),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['staff'] });
      void qc.invalidateQueries({ queryKey: ['me'] });
    },
  });
}

export function useDashboard() {
  return useQuery({ queryKey: ['dashboard'], queryFn: adminApi.dashboard });
}

export function useOrders(status: string, q: string) {
  return useQuery({ queryKey: ['orders', status, q], queryFn: () => adminApi.orders(status, q) });
}

export function useOrder(id: string | null) {
  return useQuery({
    queryKey: ['order', id],
    queryFn: () => adminApi.order(id as string),
    enabled: !!id,
  });
}

export function useTransition() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, action, body }: { id: string; action: string; body?: unknown }) =>
      adminApi.transition(id, action, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['orders'] });
      void qc.invalidateQueries({ queryKey: ['order'] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useProducts() {
  return useQuery({ queryKey: ['products'], queryFn: adminApi.products });
}

export function usePatchProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ slug, patch }: { slug: string; patch: Partial<ProductRow> }) =>
      adminApi.patchProduct(slug, patch),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['products'] }),
  });
}

export function useCreateProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Partial<ProductRow>) => adminApi.createProduct(body),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['products'] }),
  });
}

export function useBulkPrice() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ tier, pct, apply }: { tier: Tier; pct: number; apply: boolean }) =>
      adminApi.bulkPrice(tier, pct, apply),
    onSuccess: (_d, vars) => {
      if (vars.apply) void qc.invalidateQueries({ queryKey: ['products'] });
    },
  });
}

export function usePayments(source: string, status: string) {
  return useQuery({
    queryKey: ['payments', source, status],
    queryFn: () => adminApi.payments(source, status),
  });
}
export function usePayouts() {
  return useQuery({ queryKey: ['payouts'], queryFn: adminApi.payouts });
}
export function useDisputes() {
  return useQuery({ queryKey: ['disputes'], queryFn: adminApi.disputes });
}
export function usePaymentAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'capture' | 'cancel-hold' }) =>
      action === 'capture' ? adminApi.capturePayment(id) : adminApi.cancelHold(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['payments'] }),
  });
}

export function useRefundPayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      amount_cents,
      reason,
    }: {
      id: string;
      amount_cents: number;
      reason: string;
    }) => adminApi.refundPayment(id, amount_cents, reason),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['payments'] }),
  });
}

export function useInsights() {
  return useQuery({ queryKey: ['insights'], queryFn: adminApi.insights });
}

export function useSettings() {
  return useQuery({ queryKey: ['settings'], queryFn: adminApi.settings });
}
export function usePatchSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<Settings>) => adminApi.patchSettings(patch),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['settings'] }),
  });
}

/** Settings → Delivery areas (admin CRUD). Every change refetches the list. */
export function useAreas() {
  return useQuery({ queryKey: ['areas'], queryFn: adminApi.areas });
}
export function useAreaMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (
      op:
        | { kind: 'create'; body: Omit<DeliveryArea, 'id'> }
        | { kind: 'update'; id: number; patch: Partial<Omit<DeliveryArea, 'id'>> }
        | { kind: 'delete'; id: number },
    ): Promise<unknown> =>
      op.kind === 'create'
        ? adminApi.createArea(op.body)
        : op.kind === 'update'
          ? adminApi.updateArea(op.id, op.patch)
          : adminApi.deleteArea(op.id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['areas'] }),
  });
}

export function usePaymentRequests(status: string) {
  return useQuery({
    queryKey: ['payment-requests', status],
    queryFn: () => adminApi.paymentRequests(status),
  });
}
export function useCreatePaymentRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreatePaymentRequest) => adminApi.createPaymentRequest(body),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['payment-requests'] }),
  });
}
export function usePaymentRequestAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'cancel' | 'resend' | 'duplicate' }) =>
      action === 'cancel'
        ? adminApi.cancelPaymentRequest(id)
        : action === 'duplicate'
          ? adminApi.duplicatePaymentRequest(id)
          : adminApi.resendPaymentRequest(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['payment-requests'] }),
  });
}

export function useUpdatePaymentRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<CreatePaymentRequest> }) =>
      adminApi.updatePaymentRequest(id, body),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['payment-requests'] }),
  });
}

export function useCustomers() {
  return useQuery({ queryKey: ['customers'], queryFn: adminApi.customers });
}
