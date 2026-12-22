import type { Descendant } from 'slate';
import type { NoteTreeItem } from 'lib/store';
import type { PlanId, BillingFrequency } from 'constants/pricing';
import type { Database as GeneratedDatabase } from 'types/database';

type Tables = Database['public']['Tables'];

export type User = Tables['users']['Row'];
export type Note = Tables['notes']['Row'];
export type NoteInsert = Tables['notes']['Insert'];
export type Subscription = Tables['subscriptions']['Row'];
export type Site = Tables['sites']['Row'];

type Functions = Database['public']['Functions'];

export type PublishedSite = Functions['get_published_site']['Returns'][number];

export enum SubscriptionStatus {
  Active = 'active',
  Inactive = 'inactive',
}

export enum Visibility {
  Private = 'private',
  Public = 'public',
}

type GeneratedSchema = GeneratedDatabase['public'];
type GeneratedEnums = GeneratedSchema['Enums'];

// Fails to compile if the database enum has a value the TypeScript enum lacks,
// and resolves to never if the TypeScript enum has one the database lacks.
type MatchingEnum<
  Enum extends string,
  Values extends `${Enum}`,
> = `${Enum}` extends Values ? Enum : never;

// Columns that need a more specific type than the generated one. Nullability
// and optionality still come from the generated types. The excluded enum values
// belonged to a one-time plan that has been removed.
type ColumnTypes = {
  notes: {
    content: Descendant[];
    visibility: MatchingEnum<Visibility, GeneratedEnums['visibility']>;
  };
  note_backlink_index: {
    content: Descendant[];
  };
  subscriptions: {
    frequency: MatchingEnum<
      BillingFrequency,
      Exclude<GeneratedEnums['billing_frequency'], 'one_time'>
    >;
    plan_id: MatchingEnum<
      PlanId,
      Exclude<GeneratedEnums['plan_id'], 'catalyst'>
    >;
    subscription_status: MatchingEnum<
      SubscriptionStatus,
      GeneratedEnums['subscription_status']
    >;
  };
  users: {
    note_tree: NoteTreeItem[];
  };
};

type OverrideColumns<Columns, Types> = {
  [Name in keyof Columns]: Name extends keyof Types
    ? Types[Name] | Extract<Columns[Name], null | undefined>
    : Columns[Name];
};

type OverrideRelations<Relations> = {
  [Name in keyof Relations]: Name extends keyof ColumnTypes
    ? {
        [Key in keyof Relations[Name]]: Key extends 'Row' | 'Insert' | 'Update'
          ? OverrideColumns<Relations[Name][Key], ColumnTypes[Name]>
          : Relations[Name][Key];
      }
    : Relations[Name];
};

export type Database = {
  public: Omit<GeneratedSchema, 'Tables' | 'Views'> & {
    Tables: OverrideRelations<GeneratedSchema['Tables']>;
    Views: OverrideRelations<GeneratedSchema['Views']>;
  };
};
