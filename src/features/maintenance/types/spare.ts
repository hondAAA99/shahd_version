export type Spare = {
  id: string;
  name: string;
  price: number;
};

export type SpareFormValues = {
  name: string;
  price: number;
};

export type SparePage = {
  items: Spare[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
};
