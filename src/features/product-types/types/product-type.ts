export type ProductType = {
  _id: string;
  name: string;
  createdAt?: string;
  sub?: string | ProductSubType | ProductType | null;
};

export type ProductSubType = {
  _id: string;
  name: string;
  createdAt?: string;
};

export type ProductTypeSortKey = "name" | "createdAt";
export type SortDirection = "ascending" | "descending";

export type ProductTypeApiItem = {
  _id: string;
  name: string;
  createdAt?: string;
  sub?: string | { _id: string; name?: string } | null;
};

export type ProductSubTypeApiItem = {
  _id: string;
  name: string;
  createdAt?: string;
};
