import type { Operations } from "./operations-types";
import type { Role, Trip } from "./domain";
import type { Location } from "@/components/map";
export type Driver = {
  photo_url: string | null;
  id: string;
  name: string;
  phone: string;
  license: string;
  license_expire: string;
  vehicle_id: string | null;
  profile_id: string | null;
  availability: string;
  active: boolean;
  unit: string | null;
  plate: string | null;
};
export type Vehicle = {
  documents_expire: string | null;
  insurance_expire: string | null;
  id: string;
  unit: string;
  plate: string;
  brand: string;
  model: string;
  year: number;
  color: string;
  capacity: number;
  status: string;
};
export type Customer = {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: Role;
  active: boolean;
};
export type Payment = {
  id: string;
  number: number;
  amount: string;
  company_amount: string;
  driver_amount: string;
  method: string;
  verified: boolean;
  driver_name: string;
  created_at: string;
};
export type Data = Operations & {
  actor: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    role: Role;
  };
  trips: Trip[];
  drivers: Driver[];
  vehicles: Vehicle[];
  customers: Customer[];
  payments: Payment[];
  settings: {
    logo_url: string | null;
    operating_hours: string;
    name: string;
    phone: string;
    color: string;
    commission_percent: string;
    cancellation_minutes: number;
  };
  pricing: {
    base: string;
    per_km: string;
    minimum: string;
    night_surcharge: string;
    night_start: number;
    night_end: number;
  };
  notifications: {
    id: string;
    message: string;
    created_at: string;
    read_at: string | null;
  }[];
  locations: Location[];
  addresses: {
    id: string;
    label: string;
    address: string;
    lat: string;
    lng: string;
  }[];
  stats: {
    today: number;
    completed: number;
    cancelled: number;
    pending: number;
    revenue_today: string;
    revenue_month: string;
  };
  chart: { day: string; trips: number; revenue: number }[];
  page: number;
};
export type Command = (action: string, data: unknown) => Promise<boolean>;
