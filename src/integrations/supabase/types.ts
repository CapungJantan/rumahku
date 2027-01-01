export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      activity_log: {
        Row: {
          action: string
          actor_id: string | null
          amount: number | null
          created_at: string
          entity: string
          family_id: string
          id: number
          owner_member_id: string | null
          record_id: string
          shared: boolean
          title: string
          tx_type: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          amount?: number | null
          created_at?: string
          entity: string
          family_id: string
          id?: never
          owner_member_id?: string | null
          record_id: string
          shared?: boolean
          title?: string
          tx_type?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          amount?: number | null
          created_at?: string
          entity?: string
          family_id?: string
          id?: never
          owner_member_id?: string | null
          record_id?: string
          shared?: boolean
          title?: string
          tx_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activity_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "family_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_log_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
        ]
      }
      arisan: {
        Row: {
          amount: number
          created_at: string
          family_id: string
          id: string
          name: string
          next_date: string | null
          participants: string[]
          period: string
          received: number
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          family_id: string
          id?: string
          name: string
          next_date?: string | null
          participants?: string[]
          period?: string
          received?: number
        }
        Update: {
          amount?: number
          created_at?: string
          family_id?: string
          id?: string
          name?: string
          next_date?: string | null
          participants?: string[]
          period?: string
          received?: number
        }
        Relationships: [
          {
            foreignKeyName: "arisan_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
        ]
      }
      asset_expenses: {
        Row: {
          asset_id: string
          cost: number
          created_at: string
          done_at: string | null
          due_date: string | null
          family_id: string
          id: string
          item: string
          kind: string
          note: string
          status: string
          transaction_id: string | null
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          cost?: number
          created_at?: string
          done_at?: string | null
          due_date?: string | null
          family_id?: string
          id?: string
          item: string
          kind: string
          note?: string
          status?: string
          transaction_id?: string | null
        }
        Update: {
          asset_id?: string
          cost?: number
          created_at?: string
          done_at?: string | null
          due_date?: string | null
          family_id?: string
          id?: string
          item?: string
          kind?: string
          note?: string
          status?: string
          transaction_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "asset_expenses_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asset_expenses_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asset_expenses_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      assets: {
        Row: {
          buy_date: string | null
          buy_value: number
          category: string
          created_at: string
          family_id: string
          gold_grams: number
          gold_karat: number
          id: string
          name: string
          note: string
          value: number
        }
        ComputedFields: never
        Insert: {
          buy_date?: string | null
          buy_value?: number
          category: string
          created_at?: string
          family_id?: string
          gold_grams?: number
          gold_karat?: number
          id?: string
          name: string
          note?: string
          value?: number
        }
        Update: {
          buy_date?: string | null
          buy_value?: number
          category?: string
          created_at?: string
          family_id?: string
          gold_grams?: number
          gold_karat?: number
          id?: string
          name?: string
          note?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "assets_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
        ]
      }
      bills: {
        Row: {
          amount: number
          created_at: string
          due_date: string | null
          family_id: string
          id: string
          kind: string
          name: string
          paid: boolean
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          due_date?: string | null
          family_id: string
          id?: string
          kind?: string
          name: string
          paid?: boolean
        }
        Update: {
          amount?: number
          created_at?: string
          due_date?: string | null
          family_id?: string
          id?: string
          kind?: string
          name?: string
          paid?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "bills_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          budget: number
          family_id: string
          id: string
          kind: string
          name: string
        }
        ComputedFields: never
        Insert: {
          budget?: number
          family_id: string
          id?: string
          kind?: string
          name: string
        }
        Update: {
          budget?: number
          family_id?: string
          id?: string
          kind?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "categories_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
        ]
      }
      debts: {
        Row: {
          borrowed_on: string | null
          created_at: string
          direction: string
          due_date: string | null
          family_id: string
          id: string
          installment: number
          installment_count: number
          installment_paid: number
          note: string
          paid: number
          party: string
          remind_days: number
          total: number
        }
        ComputedFields: never
        Insert: {
          borrowed_on?: string | null
          created_at?: string
          direction?: string
          due_date?: string | null
          family_id: string
          id?: string
          installment?: number
          installment_count?: number
          installment_paid?: number
          note?: string
          paid?: number
          party: string
          remind_days?: number
          total?: number
        }
        Update: {
          borrowed_on?: string | null
          created_at?: string
          direction?: string
          due_date?: string | null
          family_id?: string
          id?: string
          installment?: number
          installment_count?: number
          installment_paid?: number
          note?: string
          paid?: number
          party?: string
          remind_days?: number
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "debts_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          created_by: string | null
          done: boolean
          end_at: string
          family_id: string
          id: string
          kind: string
          member_id: string | null
          note: string
          start_at: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_by?: string | null
          done?: boolean
          end_at: string
          family_id: string
          id?: string
          kind?: string
          member_id?: string | null
          note?: string
          start_at: string
          title: string
        }
        Update: {
          created_by?: string | null
          done?: boolean
          end_at?: string
          family_id?: string
          id?: string
          kind?: string
          member_id?: string | null
          note?: string
          start_at?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "family_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "events_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "family_members"
            referencedColumns: ["id"]
          },
        ]
      }
      families: {
        Row: {
          cover_url: string | null
          created_at: string
          id: string
          invite_code: string
          name: string
        }
        ComputedFields: never
        Insert: {
          cover_url?: string | null
          created_at?: string
          id?: string
          invite_code?: string
          name: string
        }
        Update: {
          cover_url?: string | null
          created_at?: string
          id?: string
          invite_code?: string
          name?: string
        }
        Relationships: []
      }
      family_members: {
        Row: {
          avatar_url: string | null
          birth_year: number | null
          created_at: string
          family_id: string
          generation: string
          id: string
          is_head: boolean
          is_pet: boolean
          name: string
          relation: string
          role: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          birth_year?: number | null
          created_at?: string
          family_id: string
          generation?: string
          id?: string
          is_head?: boolean
          is_pet?: boolean
          name: string
          relation?: string
          role?: string
          user_id?: string | null
        }
        Update: {
          avatar_url?: string | null
          birth_year?: number | null
          created_at?: string
          family_id?: string
          generation?: string
          id?: string
          is_head?: boolean
          is_pet?: boolean
          name?: string
          relation?: string
          role?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "family_members_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
        ]
      }
      goals: {
        Row: {
          category: string
          created_at: string
          deadline: string | null
          family_id: string
          id: string
          monthly: number
          name: string
          owner_member_id: string | null
          saved: number
          target: number
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          deadline?: string | null
          family_id: string
          id?: string
          monthly?: number
          name: string
          owner_member_id?: string | null
          saved?: number
          target: number
        }
        Update: {
          category?: string
          created_at?: string
          deadline?: string | null
          family_id?: string
          id?: string
          monthly?: number
          name?: string
          owner_member_id?: string | null
          saved?: number
          target?: number
        }
        Relationships: [
          {
            foreignKeyName: "goals_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goals_owner_member_id_fkey"
            columns: ["owner_member_id"]
            isOneToOne: false
            referencedRelation: "family_members"
            referencedColumns: ["id"]
          },
        ]
      }
      installments: {
        Row: {
          amount: number
          created_at: string
          family_id: string
          id: string
          name: string
          paid_count: number
          start_count: number
          start_date: string
          tenor: number | null
          wallet_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          family_id?: string
          id?: string
          name: string
          paid_count?: number
          start_count?: number
          start_date: string
          tenor?: number | null
          wallet_id?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          family_id?: string
          id?: string
          name?: string
          paid_count?: number
          start_count?: number
          start_date?: string
          tenor?: number | null
          wallet_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "installments_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "installments_wallet_id_fkey"
            columns: ["wallet_id"]
            isOneToOne: false
            referencedRelation: "wallets"
            referencedColumns: ["id"]
          },
        ]
      }
      journals: {
        Row: {
          body: string
          created_at: string
          family_id: string
          id: string
          member_id: string | null
          visibility: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          family_id: string
          id?: string
          member_id?: string | null
          visibility?: string
        }
        Update: {
          body?: string
          created_at?: string
          family_id?: string
          id?: string
          member_id?: string | null
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "journals_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journals_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "family_members"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string
          created_at: string
          family_id: string
          id: string
          member_id: string | null
          pinned: boolean
          read_by: string[]
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          family_id: string
          id?: string
          member_id?: string | null
          pinned?: boolean
          read_by?: string[]
        }
        Update: {
          body?: string
          created_at?: string
          family_id?: string
          id?: string
          member_id?: string | null
          pinned?: boolean
          read_by?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "messages_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "family_members"
            referencedColumns: ["id"]
          },
        ]
      }
      requests: {
        Row: {
          amount: number
          category: string
          created_at: string
          decided_by: string | null
          family_id: string
          id: string
          member_id: string | null
          reason: string
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          category?: string
          created_at?: string
          decided_by?: string | null
          family_id: string
          id?: string
          member_id?: string | null
          reason?: string
          status?: string
          title: string
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          decided_by?: string | null
          family_id?: string
          id?: string
          member_id?: string | null
          reason?: string
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "requests_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "requests_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "family_members"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          assignee_id: string | null
          created_at: string
          done_at: string | null
          due_date: string
          family_id: string
          id: string
          repeat: string
          status: string
          title: string
          xp: number
        }
        ComputedFields: never
        Insert: {
          assignee_id?: string | null
          created_at?: string
          done_at?: string | null
          due_date?: string
          family_id: string
          id?: string
          repeat?: string
          status?: string
          title: string
          xp?: number
        }
        Update: {
          assignee_id?: string | null
          created_at?: string
          done_at?: string | null
          due_date?: string
          family_id?: string
          id?: string
          repeat?: string
          status?: string
          title?: string
          xp?: number
        }
        Relationships: [
          {
            foreignKeyName: "tasks_assignee_id_fkey"
            columns: ["assignee_id"]
            isOneToOne: false
            referencedRelation: "family_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          amount: number
          category_id: string | null
          created_at: string
          date: string
          family_id: string
          fee: number
          id: string
          member_id: string | null
          note: string
          to_wallet_id: string | null
          type: string
          wallet_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          category_id?: string | null
          created_at?: string
          date?: string
          family_id: string
          fee?: number
          id?: string
          member_id?: string | null
          note?: string
          to_wallet_id?: string | null
          type: string
          wallet_id: string
        }
        Update: {
          amount?: number
          category_id?: string | null
          created_at?: string
          date?: string
          family_id?: string
          fee?: number
          id?: string
          member_id?: string | null
          note?: string
          to_wallet_id?: string | null
          type?: string
          wallet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transactions_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "family_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_to_wallet_id_fkey"
            columns: ["to_wallet_id"]
            isOneToOne: false
            referencedRelation: "wallets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_wallet_id_fkey"
            columns: ["wallet_id"]
            isOneToOne: false
            referencedRelation: "wallets"
            referencedColumns: ["id"]
          },
        ]
      }
      wallets: {
        Row: {
          card_type: string
          color: string
          created_at: string
          credit_limit: number | null
          due_day: number | null
          family_id: string
          id: string
          initial_balance: number
          kind: string
          label: string
          last4: string
          name: string
          owner_member_id: string | null
          sort: number
          statement_day: number | null
        }
        ComputedFields: never
        Insert: {
          card_type?: string
          color?: string
          created_at?: string
          credit_limit?: number | null
          due_day?: number | null
          family_id: string
          id?: string
          initial_balance?: number
          kind?: string
          label?: string
          last4?: string
          name: string
          owner_member_id?: string | null
          sort?: number
          statement_day?: number | null
        }
        Update: {
          card_type?: string
          color?: string
          created_at?: string
          credit_limit?: number | null
          due_day?: number | null
          family_id?: string
          id?: string
          initial_balance?: number
          kind?: string
          label?: string
          last4?: string
          name?: string
          owner_member_id?: string | null
          sort?: number
          statement_day?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "wallets_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallets_owner_member_id_fkey"
            columns: ["owner_member_id"]
            isOneToOne: false
            referencedRelation: "family_members"
            referencedColumns: ["id"]
          },
        ]
      }
      wishlist_items: {
        Row: {
          bought_at: string | null
          category_id: string | null
          created_at: string
          family_id: string
          id: string
          member_id: string | null
          name: string
          note: string
          price: number
          status: string
          transaction_id: string | null
        }
        ComputedFields: never
        Insert: {
          bought_at?: string | null
          category_id?: string | null
          created_at?: string
          family_id: string
          id?: string
          member_id?: string | null
          name: string
          note?: string
          price?: number
          status?: string
          transaction_id?: string | null
        }
        Update: {
          bought_at?: string | null
          category_id?: string | null
          created_at?: string
          family_id?: string
          id?: string
          member_id?: string | null
          name?: string
          note?: string
          price?: number
          status?: string
          transaction_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "wishlist_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wishlist_items_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "families"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wishlist_items_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "family_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wishlist_items_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      approve_and_set_role: {
        Args: { _make_parent?: boolean; _member_id: string; _relation: string }
        Returns: undefined
      }
      complete_asset_expense: {
        Args: { _date: string; _id: string; _wallet: string }
        Returns: undefined
      }
      create_family: {
        Args: { _family: string; _name: string; _relation: string }
        Returns: string
      }
      is_parent: { Args: Record<PropertyKey, never>; Returns: boolean }
      join_family: {
        Args: { _code: string; _name: string; _relation: string }
        Returns: string
      }
      my_family_id: { Args: Record<PropertyKey, never>; Returns: string }
      my_member_id: { Args: Record<PropertyKey, never>; Returns: string }
      process_installments: { Args: { _family?: string }; Returns: number }
      transfer_family_head: { Args: { _member: string }; Returns: undefined }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
