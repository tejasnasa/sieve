export type FieldType = 'text' | 'number' | 'date' | 'select';

export type ConditionOperator = 'is' | 'is-not';

export interface FieldCondition {
  fieldId: string;
  operator: ConditionOperator;
  value: string;
}

export interface CustomField {
  id: string;
  label: string;
  type: FieldType;
  required: boolean;
  options: string[];
  condition: FieldCondition | null;
}

export interface Person {
  id: string;
  name: string;
}

export type CustomValue = string | number | null;

export type Shares = Record<string, number>;

export type Split =
  | { mode: 'equal'; shares: Shares }
  | { mode: 'percentage'; percentsBps: Record<string, number>; shares: Shares }
  | { mode: 'exact'; amounts: Record<string, number>; shares: Shares };

export type SplitMode = Split['mode'];

export interface Expense {
  id: string;
  title: string;
  amount: number;
  date: string;
  payerId: string;
  memberIds: string[];
  split: Split;
  custom: Record<string, CustomValue>;
  createdAt: number;
}

export interface WorkspaceMeta {
  version: 1;
  fields: CustomField[];
  people: Person[];
}
