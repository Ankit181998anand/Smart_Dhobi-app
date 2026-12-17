import COLORS from './constant';

export interface StatusColorPair {
  text: string;
  background: string;
  border: string;
}

/**
 * Shared status badge colors.
 *
 * Keep text dark and backgrounds light for readability.
 * Validate final text/background contrast in the rendered UI.
 */
export const DEFAULT_STATUS_COLOR: StatusColorPair = {
  text: COLORS.GRAY_700,
  background: COLORS.GRAY_100,
  border: COLORS.GRAY_300,
};

const PENDING_STATUS_COLOR: StatusColorPair = {
  text: COLORS.AMBER_800,
  background: COLORS.AMBER_100,
  border: COLORS.AMBER_200,
};

const INFO_STATUS_COLOR: StatusColorPair = {
  text: COLORS.BLUE_700,
  background: COLORS.BLUE_100,
  border: COLORS.BLUE_200,
};

const IN_PROGRESS_STATUS_COLOR: StatusColorPair = {
  text: COLORS.VIOLET_700,
  background: COLORS.VIOLET_100,
  border: COLORS.VIOLET_200,
};

const READY_STATUS_COLOR: StatusColorPair = {
  text: COLORS.CYAN_700,
  background: COLORS.CYAN_100,
  border: COLORS.CYAN_200,
};

const SUCCESS_STATUS_COLOR: StatusColorPair = {
  text: COLORS.GREEN_700,
  background: COLORS.GREEN_100,
  border: COLORS.GREEN_200,
};

const COMPLETED_STATUS_COLOR: StatusColorPair = {
  text: COLORS.GREEN_800,
  background: COLORS.GREEN_200,
  border: COLORS.GREEN_300,
};

const ERROR_STATUS_COLOR: StatusColorPair = {
  text: COLORS.RED_700,
  background: COLORS.RED_100,
  border: COLORS.RED_200,
};

const NEUTRAL_STATUS_COLOR: StatusColorPair = {
  text: COLORS.GRAY_700,
  background: COLORS.GRAY_100,
  border: COLORS.GRAY_300,
};

/**
 * Order lifecycle:
 * pending -> accepted -> in_progress -> ready -> delivered -> completed
 * cancelled is a negative/terminal outcome and uses red.
 */
export const ORDER_STATUS_COLORS: Record<string, StatusColorPair> = {
  pending: PENDING_STATUS_COLOR,
  accepted: INFO_STATUS_COLOR,
  in_progress: IN_PROGRESS_STATUS_COLOR,
  ready: READY_STATUS_COLOR,
  delivered: SUCCESS_STATUS_COLOR,
  completed: COMPLETED_STATUS_COLOR,
  cancelled: ERROR_STATUS_COLOR,
};

/** Rider task lifecycle and handoff statuses. */
export const RIDER_TASK_STATUS_COLORS: Record<string, StatusColorPair> = {
  unassigned: NEUTRAL_STATUS_COLOR,
  assigned: INFO_STATUS_COLOR,
  pending: PENDING_STATUS_COLOR,
  arrived: IN_PROGRESS_STATUS_COLOR,
  picked_up: {
    text: COLORS.SKY_700,
    background: COLORS.SKY_100,
    border: COLORS.SKY_200,
  },
  dropped_at_dhobi: READY_STATUS_COLOR,
  picked_up_from_dhobi: {
    text: COLORS.SKY_700,
    background: COLORS.SKY_100,
    border: COLORS.SKY_200,
  },
  delivered: SUCCESS_STATUS_COLOR,
};

/** Rider's response to a task assignment. */
export const RIDER_RESPONSE_COLORS: Record<string, StatusColorPair> = {
  pending: PENDING_STATUS_COLOR,
  accepted: SUCCESS_STATUS_COLOR,
  declined: ERROR_STATUS_COLOR,
};

/** Payment states. Keep failed distinct from pending and successful payments. */
export const PAYMENT_STATUS_COLORS: Record<string, StatusColorPair> = {
  pending: PENDING_STATUS_COLOR,
  cash_collected: INFO_STATUS_COLOR,
  paid: SUCCESS_STATUS_COLOR,
  completed: COMPLETED_STATUS_COLOR,
  failed: ERROR_STATUS_COLOR,
  refunded: IN_PROGRESS_STATUS_COLOR,
};

/** Approval workflow states. */
export const APPROVAL_STATUS_COLORS: Record<string, StatusColorPair> = {
  pending: PENDING_STATUS_COLOR,
  approved: SUCCESS_STATUS_COLOR,
  rejected: ERROR_STATUS_COLOR,
};

/** Rider availability. */
export const ACTIVE_DUTY_COLORS: Record<'online' | 'offline', StatusColorPair> = {
  online: {
    text: COLORS.GREEN_700,
    background: COLORS.GREEN_100,
    border: COLORS.GREEN_300,
  },
  offline: {
    text: COLORS.GRAY_700,
    background: COLORS.GRAY_100,
    border: COLORS.GRAY_300,
  },
};

/** Settlement workflow states. */
export const SETTLEMENT_STATUS_COLORS: Record<string, StatusColorPair> = {
  pending: PENDING_STATUS_COLOR,
  paid: SUCCESS_STATUS_COLOR,
  completed: COMPLETED_STATUS_COLOR,
};

/**
 * Normalize API values such as "In Progress", "in-progress", or " IN_PROGRESS "
 * into a consistent lookup key.
 */
const normalizeStatusKey = (value?: string | null): string => {
  if (typeof value !== 'string') return '';

  return value
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
};

const getStatusColor = (
  status: string | null | undefined,
  colorMap: Record<string, StatusColorPair>,
): StatusColorPair => {
  const normalizedStatus = normalizeStatusKey(status);

  if (!normalizedStatus) {
    return DEFAULT_STATUS_COLOR;
  }

  return colorMap[normalizedStatus] ?? DEFAULT_STATUS_COLOR;
};

export const getOrderStatusColor = (
  status?: string | null,
): StatusColorPair => getStatusColor(status, ORDER_STATUS_COLORS);

export const getRiderTaskStatusColor = (
  status?: string | null,
): StatusColorPair => getStatusColor(status, RIDER_TASK_STATUS_COLORS);

export const getRiderResponseColor = (
  response?: string | null,
): StatusColorPair => getStatusColor(response, RIDER_RESPONSE_COLORS);

export const getPaymentStatusColor = (
  paymentStatus?: string | null,
): StatusColorPair => getStatusColor(paymentStatus, PAYMENT_STATUS_COLORS);

export const getApprovalStatusColor = (
  approvalStatus?: string | null,
): StatusColorPair => getStatusColor(approvalStatus, APPROVAL_STATUS_COLORS);

export const getActiveDutyColor = (
  isActive?: boolean | null,
): StatusColorPair =>
  isActive ? ACTIVE_DUTY_COLORS.online : ACTIVE_DUTY_COLORS.offline;

export const getSettlementStatusColor = (
  settlementStatus?: string | null,
): StatusColorPair =>
  getStatusColor(settlementStatus, SETTLEMENT_STATUS_COLORS);
