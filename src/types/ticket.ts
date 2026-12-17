export interface Contestant {
  id: number;
  name: string;
  category: string;
  is_active: boolean;
  sort_order: number;
}

export interface PublicTicket {
  ticket_id: string;
  full_name: string;
  department: string;
  level: string;
  matric_number: string;
  contestant_name: string;
  checked_in: boolean;
  checked_in_at: string | null;
  created_at: string;
}

export interface AdminRegistration extends PublicTicket {
  id: number;
  whatsapp_number: string;
  contestant_id: number | null;
}

export interface ContestantStat {
  key: string;
  contestantId: number | null;
  name: string;
  category: string;
  isActive: boolean;
  registered: number;
  checkedIn: number;
}

export interface AdminStatsResponse {
  totalRegistered: number;
  totalCheckedIn: number;
  remaining: number;
  checkInRate: number;
  byContestant: ContestantStat[];
  contestants: Contestant[];
  registrations: AdminRegistration[];
}

export type CheckInStatus = 'checked_in' | 'already_used' | 'not_found';

export interface CheckInResponse {
  status: CheckInStatus;
  ticket?: PublicTicket;
  code?: string;
  canRescue?: boolean;
  rescued?: boolean;
}
