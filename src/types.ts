export type Role = 'student' | 'admin';

export type Category = 'Books' | 'Electronics' | 'Lab gear' | 'Notes';

export type ExchangeType = 'donate' | 'lend' | 'sell';

export type ItemStatus = 'Available' | 'Requested';

export interface User {
  id: number;
  name: string;
  usn: string;
  email: string;
  role: Role;
}

export type ItemCondition = 'New' | 'Like new' | 'Good' | 'Fair';

export interface Item {
  id: number;
  owner_id: number;
  owner_name: string;
  owner_usn: string;
  title: string;
  category: Category;
  exchange_type: ExchangeType;
  mobile: string;
  description: string;
  condition: ItemCondition;
  pickup_location: string;
  status: ItemStatus;
  requester_name: string | null;
  requester_usn: string | null;
  created_at: string;
}
