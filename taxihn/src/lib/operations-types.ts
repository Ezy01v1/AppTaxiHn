export type Zone = {
  id: string;
  name: string;
  lat: string;
  lng: string;
  radius_km: string;
  active: boolean;
};
export type Operations = {
  zones: Zone[];
  zoneFares: {
    id: string;
    origin_zone: string;
    destination_zone: string;
    origin_name: string;
    destination_name: string;
    amount: string;
  }[];
  charges: { id: string; label: string; amount: string; active: boolean }[];
  earnings: { day: string; week: string; month: string };
  rating: { average: string | null; count: number };
  statusCounts: { name: string; value: number }[];
  channelCounts: { name: string; value: number }[];
  methodCounts: { name: string; value: number }[];
  topDrivers: { name: string; value: number }[];
  closings: { day: string; amount: string; created_at: string }[];
  audit: {
    action: string;
    entity_id: string;
    created_at: string;
    actor_id: string;
  }[];
};
