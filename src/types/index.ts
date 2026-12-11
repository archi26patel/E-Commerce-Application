import type { OrderStatus, SystemRoleCode } from '@/constants';

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  meta?: PaginationMeta;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface SessionUser {
  id: string;
  email: string | null;
  phone: string;
  fullName: string;
  roles: SystemRoleCode[];
  permissions: string[];
  activeRole: SystemRoleCode;
}

export interface SelectedLocation {
  label: string;
  pincode: string;
  city: string;
  stateCode: string;
  latitude: number;
  longitude: number;
  serviceableWarehouseIds: string[];
  etaMinutes: number | null;
}

export interface OrderSummaryDTO {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  totalAmount: number;
  createdAt: string;
}
