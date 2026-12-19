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
    PostgrestVersion: "14.18"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      ai_conversations: {
        Row: {
          created_at: string
          id: string
          organization_id: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          organization_id: string
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          organization_id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_conversations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          files: NonNullable<Json>
          id: string
          organization_id: string
          role: Database["public"]["Enums"]["ai_role"]
          sources: NonNullable<Json>
          state: Database["public"]["Enums"]["ai_answer_state"] | null
          steps: NonNullable<Json>
          voice_seconds: number | null
          voice_url: string | null
        }
        ComputedFields: never
        Insert: {
          content?: string
          conversation_id: string
          created_at?: string
          files?: NonNullable<Json>
          id?: string
          organization_id: string
          role: Database["public"]["Enums"]["ai_role"]
          sources?: NonNullable<Json>
          state?: Database["public"]["Enums"]["ai_answer_state"] | null
          steps?: NonNullable<Json>
          voice_seconds?: number | null
          voice_url?: string | null
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          files?: NonNullable<Json>
          id?: string
          organization_id?: string
          role?: Database["public"]["Enums"]["ai_role"]
          sources?: NonNullable<Json>
          state?: Database["public"]["Enums"]["ai_answer_state"] | null
          steps?: NonNullable<Json>
          voice_seconds?: number | null
          voice_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "ai_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_messages_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_usage: {
        Row: {
          organization_id: string
          period_start: string
          updated_at: string
          used: number
        }
        ComputedFields: never
        Insert: {
          organization_id: string
          period_start: string
          updated_at?: string
          used?: number
        }
        Update: {
          organization_id?: string
          period_start?: string
          updated_at?: string
          used?: number
        }
        Relationships: [
          {
            foreignKeyName: "ai_usage_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      api_key_requests: {
        Row: {
          code: string | null
          created_at: string
          id: number
          ip: string | null
          key_id: string
          method: string
          organization_id: string
          path: string
          scope: string | null
          status: number
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          created_at?: string
          id?: never
          ip?: string | null
          key_id: string
          method: string
          organization_id: string
          path: string
          scope?: string | null
          status: number
          user_agent?: string | null
        }
        Update: {
          code?: string | null
          created_at?: string
          id?: never
          ip?: string | null
          key_id?: string
          method?: string
          organization_id?: string
          path?: string
          scope?: string | null
          status?: number
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "api_key_requests_key_id_fkey"
            columns: ["key_id"]
            isOneToOne: false
            referencedRelation: "api_keys"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "api_key_requests_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      api_keys: {
        Row: {
          allowed_ips: string[]
          created_at: string
          created_by: string | null
          description: string
          enabled: boolean
          expires_at: string | null
          id: string
          key_hash: string
          last_used_at: string | null
          last_used_ip: string | null
          name: string
          organization_id: string
          prefix: string
          rate_limit: number
          revoked_at: string | null
          rotated_at: string | null
          scopes: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allowed_ips?: string[]
          created_at?: string
          created_by?: string | null
          description?: string
          enabled?: boolean
          expires_at?: string | null
          id?: string
          key_hash: string
          last_used_at?: string | null
          last_used_ip?: string | null
          name: string
          organization_id: string
          prefix: string
          rate_limit?: number
          revoked_at?: string | null
          rotated_at?: string | null
          scopes: string[]
          updated_at?: string
        }
        Update: {
          allowed_ips?: string[]
          created_at?: string
          created_by?: string | null
          description?: string
          enabled?: boolean
          expires_at?: string | null
          id?: string
          key_hash?: string
          last_used_at?: string | null
          last_used_ip?: string | null
          name?: string
          organization_id?: string
          prefix?: string
          rate_limit?: number
          revoked_at?: string | null
          rotated_at?: string | null
          scopes?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "api_keys_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_assets: {
        Row: {
          created_at: string
          id: string
          name: string
          organization_id: string
          position: number
          url: string
          version_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          organization_id: string
          position?: number
          url: string
          version_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          organization_id?: string
          position?: number
          url?: string
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "approval_assets_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_assets_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "approval_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_comments: {
        Row: {
          approval_id: string
          author_name: string | null
          body: string
          created_at: string
          id: string
          organization_id: string
          version_id: string | null
        }
        ComputedFields: never
        Insert: {
          approval_id: string
          author_name?: string | null
          body: string
          created_at?: string
          id?: string
          organization_id: string
          version_id?: string | null
        }
        Update: {
          approval_id?: string
          author_name?: string | null
          body?: string
          created_at?: string
          id?: string
          organization_id?: string
          version_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "approval_comments_approval_id_fkey"
            columns: ["approval_id"]
            isOneToOne: false
            referencedRelation: "approval_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_comments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_comments_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "approval_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_decisions: {
        Row: {
          approval_id: string
          created_at: string
          decision: Database["public"]["Enums"]["approval_decision_type"]
          feedback: string | null
          id: string
          organization_id: string
          respondent_name: string | null
          version_id: string
        }
        ComputedFields: never
        Insert: {
          approval_id: string
          created_at?: string
          decision: Database["public"]["Enums"]["approval_decision_type"]
          feedback?: string | null
          id?: string
          organization_id: string
          respondent_name?: string | null
          version_id: string
        }
        Update: {
          approval_id?: string
          created_at?: string
          decision?: Database["public"]["Enums"]["approval_decision_type"]
          feedback?: string | null
          id?: string
          organization_id?: string
          respondent_name?: string | null
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "approval_decisions_approval_id_fkey"
            columns: ["approval_id"]
            isOneToOne: false
            referencedRelation: "approval_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_decisions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_decisions_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: true
            referencedRelation: "approval_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_requests: {
        Row: {
          client_id: string | null
          created_at: string
          created_by: string | null
          description: string
          expires_at: string
          id: string
          organization_id: string
          project_id: string
          reference: string
          share_token_hash: string
          share_token_version: number
          status: Database["public"]["Enums"]["approval_status"]
          task_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string
          expires_at?: string
          id?: string
          organization_id: string
          project_id: string
          reference: string
          share_token_hash: string
          share_token_version?: number
          status?: Database["public"]["Enums"]["approval_status"]
          task_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          client_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string
          expires_at?: string
          id?: string
          organization_id?: string
          project_id?: string
          reference?: string
          share_token_hash?: string
          share_token_version?: number
          status?: Database["public"]["Enums"]["approval_status"]
          task_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "approval_requests_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "client_balances"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "approval_requests_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_requests_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_requests_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_requests_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      approval_versions: {
        Row: {
          approval_id: string
          created_at: string
          created_by: string | null
          id: string
          notes: string
          organization_id: string
          preview_url: string | null
          published_at: string | null
          source_type: Database["public"]["Enums"]["approval_source_type"]
          title: string
          version_number: number
        }
        ComputedFields: never
        Insert: {
          approval_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string
          organization_id: string
          preview_url?: string | null
          published_at?: string | null
          source_type: Database["public"]["Enums"]["approval_source_type"]
          title: string
          version_number: number
        }
        Update: {
          approval_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string
          organization_id?: string
          preview_url?: string | null
          published_at?: string | null
          source_type?: Database["public"]["Enums"]["approval_source_type"]
          title?: string
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "approval_versions_approval_id_fkey"
            columns: ["approval_id"]
            isOneToOne: false
            referencedRelation: "approval_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "approval_versions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      automation_runs: {
        Row: {
          at: string
          automation_id: string
          created_at: string
          id: string
          mode: Database["public"]["Enums"]["automation_run_mode"]
          organization_id: string
          status: Database["public"]["Enums"]["automation_run_status"]
          steps: NonNullable<Json>
          trigger_label: string
        }
        ComputedFields: never
        Insert: {
          at?: string
          automation_id: string
          created_at?: string
          id?: string
          mode: Database["public"]["Enums"]["automation_run_mode"]
          organization_id: string
          status: Database["public"]["Enums"]["automation_run_status"]
          steps?: NonNullable<Json>
          trigger_label: string
        }
        Update: {
          at?: string
          automation_id?: string
          created_at?: string
          id?: string
          mode?: Database["public"]["Enums"]["automation_run_mode"]
          organization_id?: string
          status?: Database["public"]["Enums"]["automation_run_status"]
          steps?: NonNullable<Json>
          trigger_label?: string
        }
        Relationships: [
          {
            foreignKeyName: "automation_runs_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "automations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "automation_runs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      automations: {
        Row: {
          created_at: string
          created_by: string | null
          description: string
          edges: NonNullable<Json>
          id: string
          last_run_at: string | null
          name: string
          nodes: NonNullable<Json>
          organization_id: string
          run_count: number
          status: Database["public"]["Enums"]["automation_status"]
          template_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string
          edges?: NonNullable<Json>
          id?: string
          last_run_at?: string | null
          name: string
          nodes?: NonNullable<Json>
          organization_id: string
          run_count?: number
          status?: Database["public"]["Enums"]["automation_status"]
          template_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string
          edges?: NonNullable<Json>
          id?: string
          last_run_at?: string | null
          name?: string
          nodes?: NonNullable<Json>
          organization_id?: string
          run_count?: number
          status?: Database["public"]["Enums"]["automation_status"]
          template_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "automations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_events: {
        Row: {
          id: string
          organization_id: string | null
          payload: Json | null
          received_at: string
          type: string
        }
        ComputedFields: never
        Insert: {
          id: string
          organization_id?: string | null
          payload?: Json | null
          received_at?: string
          type: string
        }
        Update: {
          id?: string
          organization_id?: string | null
          payload?: Json | null
          received_at?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_plans: {
        Row: {
          code: Database["public"]["Enums"]["billing_plan"]
          created_at: string
          is_paid: boolean
          name: string
          tier: number
          trial_days: number
          trial_requires_payment_method: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: Database["public"]["Enums"]["billing_plan"]
          created_at?: string
          is_paid?: boolean
          name: string
          tier: number
          trial_days?: number
          trial_requires_payment_method?: boolean
          updated_at?: string
        }
        Update: {
          code?: Database["public"]["Enums"]["billing_plan"]
          created_at?: string
          is_paid?: boolean
          name?: string
          tier?: number
          trial_days?: number
          trial_requires_payment_method?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      billing_prices: {
        Row: {
          active: boolean
          created_at: string
          currency: string
          cycle: Database["public"]["Enums"]["billing_cycle"]
          plan: Database["public"]["Enums"]["billing_plan"]
          stripe_price_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          currency?: string
          cycle: Database["public"]["Enums"]["billing_cycle"]
          plan: Database["public"]["Enums"]["billing_plan"]
          stripe_price_id: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          currency?: string
          cycle?: Database["public"]["Enums"]["billing_cycle"]
          plan?: Database["public"]["Enums"]["billing_plan"]
          stripe_price_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_prices_plan_fkey"
            columns: ["plan"]
            isOneToOne: false
            referencedRelation: "billing_plans"
            referencedColumns: ["code"]
          },
        ]
      }
      billing_trials: {
        Row: {
          ends_at: string
          organization_id: string
          plan: Database["public"]["Enums"]["billing_plan"]
          started_at: string
        }
        ComputedFields: never
        Insert: {
          ends_at: string
          organization_id: string
          plan: Database["public"]["Enums"]["billing_plan"]
          started_at?: string
        }
        Update: {
          ends_at?: string
          organization_id?: string
          plan?: Database["public"]["Enums"]["billing_plan"]
          started_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_trials_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billing_trials_plan_fkey"
            columns: ["plan"]
            isOneToOne: false
            referencedRelation: "billing_plans"
            referencedColumns: ["code"]
          },
        ]
      }
      calendar_event_people: {
        Row: {
          created_at: string
          event_id: string
          organization_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          organization_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          event_id?: string
          organization_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_event_people_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "calendar_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendar_event_people_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      calendar_events: {
        Row: {
          checklist: NonNullable<Json>
          client_id: string | null
          closed_at: string | null
          confirmed_at: string | null
          conversation_id: string | null
          created_at: string
          created_by: string | null
          duration_minutes: number
          id: string
          kind: Database["public"]["Enums"]["calendar_event_kind"]
          location: string
          notes: string
          organization_id: string
          owner_id: string | null
          starts_at: string
          status: Database["public"]["Enums"]["calendar_event_status"]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          checklist?: NonNullable<Json>
          client_id?: string | null
          closed_at?: string | null
          confirmed_at?: string | null
          conversation_id?: string | null
          created_at?: string
          created_by?: string | null
          duration_minutes: number
          id?: string
          kind?: Database["public"]["Enums"]["calendar_event_kind"]
          location?: string
          notes?: string
          organization_id: string
          owner_id?: string | null
          starts_at: string
          status?: Database["public"]["Enums"]["calendar_event_status"]
          title: string
          updated_at?: string
        }
        Update: {
          checklist?: NonNullable<Json>
          client_id?: string | null
          closed_at?: string | null
          confirmed_at?: string | null
          conversation_id?: string | null
          created_at?: string
          created_by?: string | null
          duration_minutes?: number
          id?: string
          kind?: Database["public"]["Enums"]["calendar_event_kind"]
          location?: string
          notes?: string
          organization_id?: string
          owner_id?: string | null
          starts_at?: string
          status?: Database["public"]["Enums"]["calendar_event_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendar_events_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "client_balances"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "calendar_events_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendar_events_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "inbox_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calendar_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      catalog_items: {
        Row: {
          active: boolean
          barcode: string | null
          brand: string | null
          category: string
          cost: number | null
          created_at: string
          created_by: string | null
          deliverables: string[]
          description: string
          duration_max: number | null
          duration_min: number | null
          hue: Database["public"]["Enums"]["palette_hue"]
          id: string
          image_url: string | null
          kind: Database["public"]["Enums"]["catalog_kind"]
          max_discount: number
          name: string
          ncm: string | null
          notes: string | null
          organization_id: string
          price: number
          reference: string
          requirements: string[]
          revisions: number | null
          service_code: string | null
          sku: string | null
          stock_capacity: number | null
          stock_minimum: number | null
          stock_quantity: number | null
          support_days: number | null
          tags: string[]
          track_stock: boolean | null
          unit: Database["public"]["Enums"]["catalog_unit"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          barcode?: string | null
          brand?: string | null
          category?: string
          cost?: number | null
          created_at?: string
          created_by?: string | null
          deliverables?: string[]
          description?: string
          duration_max?: number | null
          duration_min?: number | null
          hue?: Database["public"]["Enums"]["palette_hue"]
          id?: string
          image_url?: string | null
          kind: Database["public"]["Enums"]["catalog_kind"]
          max_discount?: number
          name: string
          ncm?: string | null
          notes?: string | null
          organization_id: string
          price: number
          reference?: string
          requirements?: string[]
          revisions?: number | null
          service_code?: string | null
          sku?: string | null
          stock_capacity?: number | null
          stock_minimum?: number | null
          stock_quantity?: number | null
          support_days?: number | null
          tags?: string[]
          track_stock?: never
          unit: Database["public"]["Enums"]["catalog_unit"]
          updated_at?: string
        }
        Update: {
          active?: boolean
          barcode?: string | null
          brand?: string | null
          category?: string
          cost?: number | null
          created_at?: string
          created_by?: string | null
          deliverables?: string[]
          description?: string
          duration_max?: number | null
          duration_min?: number | null
          hue?: Database["public"]["Enums"]["palette_hue"]
          id?: string
          image_url?: string | null
          kind?: Database["public"]["Enums"]["catalog_kind"]
          max_discount?: number
          name?: string
          ncm?: string | null
          notes?: string | null
          organization_id?: string
          price?: number
          reference?: string
          requirements?: string[]
          revisions?: number | null
          service_code?: string | null
          sku?: string | null
          stock_capacity?: number | null
          stock_minimum?: number | null
          stock_quantity?: number | null
          support_days?: number | null
          tags?: string[]
          track_stock?: never
          unit?: Database["public"]["Enums"]["catalog_unit"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "catalog_items_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      channel_connections: {
        Row: {
          account_id: string | null
          auth_method: string
          business_id: string | null
          channel: Database["public"]["Enums"]["channel_kind"]
          coexistence: boolean
          connected_by: string | null
          contacts_synced_at: string | null
          created_at: string
          display_name: string
          external_id: string
          history_synced_at: string | null
          id: string
          meta_user_id: string | null
          organization_id: string
          pin_cipher: string | null
          platform_type: string | null
          token_cipher: string
          token_expires_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          auth_method?: string
          business_id?: string | null
          channel: Database["public"]["Enums"]["channel_kind"]
          coexistence?: boolean
          connected_by?: string | null
          contacts_synced_at?: string | null
          created_at?: string
          display_name?: string
          external_id: string
          history_synced_at?: string | null
          id?: string
          meta_user_id?: string | null
          organization_id: string
          pin_cipher?: string | null
          platform_type?: string | null
          token_cipher: string
          token_expires_at?: string | null
          updated_at?: string
        }
        Update: {
          account_id?: string | null
          auth_method?: string
          business_id?: string | null
          channel?: Database["public"]["Enums"]["channel_kind"]
          coexistence?: boolean
          connected_by?: string | null
          contacts_synced_at?: string | null
          created_at?: string
          display_name?: string
          external_id?: string
          history_synced_at?: string | null
          id?: string
          meta_user_id?: string | null
          organization_id?: string
          pin_cipher?: string | null
          platform_type?: string | null
          token_cipher?: string
          token_expires_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "channel_connections_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      charge_events: {
        Row: {
          actor: string | null
          at: string
          charge_id: string
          detail: string | null
          id: string
          kind: Database["public"]["Enums"]["charge_event_kind"]
          organization_id: string
        }
        ComputedFields: never
        Insert: {
          actor?: string | null
          at?: string
          charge_id: string
          detail?: string | null
          id?: string
          kind: Database["public"]["Enums"]["charge_event_kind"]
          organization_id: string
        }
        Update: {
          actor?: string | null
          at?: string
          charge_id?: string
          detail?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["charge_event_kind"]
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "charge_events_charge_id_fkey"
            columns: ["charge_id"]
            isOneToOne: false
            referencedRelation: "charges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "charge_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      charge_installments: {
        Row: {
          amount: number
          charge_id: string
          created_at: string
          due_date: string
          id: string
          number: number
          organization_id: string
          paid_at: string | null
          paid_method: Database["public"]["Enums"]["payment_method"] | null
          received: number
          reported: boolean
          transaction_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          charge_id: string
          created_at?: string
          due_date: string
          id?: string
          number: number
          organization_id: string
          paid_at?: string | null
          paid_method?: Database["public"]["Enums"]["payment_method"] | null
          received?: number
          reported?: boolean
          transaction_id?: string | null
        }
        Update: {
          amount?: number
          charge_id?: string
          created_at?: string
          due_date?: string
          id?: string
          number?: number
          organization_id?: string
          paid_at?: string | null
          paid_method?: Database["public"]["Enums"]["payment_method"] | null
          received?: number
          reported?: boolean
          transaction_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "charge_installments_charge_id_fkey"
            columns: ["charge_id"]
            isOneToOne: false
            referencedRelation: "charges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "charge_installments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "charge_installments_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      charges: {
        Row: {
          account_id: string | null
          amount: number
          cancelled_at: string | null
          category_id: string | null
          client_avatar_url: string | null
          client_company: string | null
          client_email: string | null
          client_id: string | null
          client_name: string | null
          contract_id: string | null
          created_at: string
          description: string
          direction: Database["public"]["Enums"]["charge_direction"]
          id: string
          image_url: string | null
          method: Database["public"]["Enums"]["payment_method"]
          notes: string
          organization_id: string
          owner_id: string | null
          payment_info: string
          project_id: string | null
          quote_id: string | null
          recurrence: Database["public"]["Enums"]["charge_recurrence"]
          recurring_from_id: string | null
          reference: string
          sales_invoice_id: string | null
          sent_at: string | null
          title: string
          token_hash: string
          token_version: number
          updated_at: string
          viewed_at: string | null
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          amount: number
          cancelled_at?: string | null
          category_id?: string | null
          client_avatar_url?: string | null
          client_company?: string | null
          client_email?: string | null
          client_id?: string | null
          client_name?: string | null
          contract_id?: string | null
          created_at?: string
          description?: string
          direction?: Database["public"]["Enums"]["charge_direction"]
          id?: string
          image_url?: string | null
          method?: Database["public"]["Enums"]["payment_method"]
          notes?: string
          organization_id: string
          owner_id?: string | null
          payment_info?: string
          project_id?: string | null
          quote_id?: string | null
          recurrence?: Database["public"]["Enums"]["charge_recurrence"]
          recurring_from_id?: string | null
          reference?: string
          sales_invoice_id?: string | null
          sent_at?: string | null
          title: string
          token_hash: string
          token_version?: number
          updated_at?: string
          viewed_at?: string | null
        }
        Update: {
          account_id?: string | null
          amount?: number
          cancelled_at?: string | null
          category_id?: string | null
          client_avatar_url?: string | null
          client_company?: string | null
          client_email?: string | null
          client_id?: string | null
          client_name?: string | null
          contract_id?: string | null
          created_at?: string
          description?: string
          direction?: Database["public"]["Enums"]["charge_direction"]
          id?: string
          image_url?: string | null
          method?: Database["public"]["Enums"]["payment_method"]
          notes?: string
          organization_id?: string
          owner_id?: string | null
          payment_info?: string
          project_id?: string | null
          quote_id?: string | null
          recurrence?: Database["public"]["Enums"]["charge_recurrence"]
          recurring_from_id?: string | null
          reference?: string
          sales_invoice_id?: string | null
          sent_at?: string | null
          title?: string
          token_hash?: string
          token_version?: number
          updated_at?: string
          viewed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "charges_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "finance_account_balances"
            referencedColumns: ["account_id"]
          },
          {
            foreignKeyName: "charges_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "finance_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "charges_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "finance_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "charges_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "client_balances"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "charges_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "charges_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "charges_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "charges_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "charges_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "charges_recurring_from_id_fkey"
            columns: ["recurring_from_id"]
            isOneToOne: false
            referencedRelation: "charges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "charges_sales_invoice_id_fkey"
            columns: ["sales_invoice_id"]
            isOneToOne: false
            referencedRelation: "sales_invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      client_credits: {
        Row: {
          amount: number
          cancelled_at: string | null
          client_id: string
          created_at: string
          credit_note_id: string | null
          description: string
          id: string
          organization_id: string
          receipt_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          cancelled_at?: string | null
          client_id: string
          created_at?: string
          credit_note_id?: string | null
          description: string
          id?: string
          organization_id: string
          receipt_id?: string | null
        }
        Update: {
          amount?: number
          cancelled_at?: string | null
          client_id?: string
          created_at?: string
          credit_note_id?: string | null
          description?: string
          id?: string
          organization_id?: string
          receipt_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "client_credits_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "client_balances"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "client_credits_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_credits_credit_note_id_fkey"
            columns: ["credit_note_id"]
            isOneToOne: false
            referencedRelation: "sales_credit_notes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_credits_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_credits_receipt_id_fkey"
            columns: ["receipt_id"]
            isOneToOne: false
            referencedRelation: "finance_receipts"
            referencedColumns: ["id"]
          },
        ]
      }
      client_feedback: {
        Row: {
          client_id: string | null
          comment: string | null
          created_at: string
          created_by: string | null
          expires_at: string
          id: string
          organization_id: string
          project_id: string
          prompt: string
          rating: number | null
          reference: string
          respondent_name: string | null
          share_token_hash: string
          share_token_version: number
          status: Database["public"]["Enums"]["client_feedback_status"]
          submitted_at: string | null
          title: string
          updated_at: string
          would_recommend: boolean | null
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          comment?: string | null
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          organization_id: string
          project_id: string
          prompt?: string
          rating?: number | null
          reference: string
          respondent_name?: string | null
          share_token_hash: string
          share_token_version?: number
          status?: Database["public"]["Enums"]["client_feedback_status"]
          submitted_at?: string | null
          title?: string
          updated_at?: string
          would_recommend?: boolean | null
        }
        Update: {
          client_id?: string | null
          comment?: string | null
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          organization_id?: string
          project_id?: string
          prompt?: string
          rating?: number | null
          reference?: string
          respondent_name?: string | null
          share_token_hash?: string
          share_token_version?: number
          status?: Database["public"]["Enums"]["client_feedback_status"]
          submitted_at?: string | null
          title?: string
          updated_at?: string
          would_recommend?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "client_feedback_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "client_balances"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "client_feedback_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_feedback_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_feedback_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: true
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          about: string | null
          active: boolean
          avatar_url: string | null
          city: string | null
          company: string | null
          company_logo_url: string | null
          created_at: string
          created_by: string | null
          credit_limit: number | null
          document: string | null
          email: string | null
          favorite: boolean
          id: string
          kind: Database["public"]["Enums"]["client_kind"]
          name: string
          organization_id: string
          phone: string | null
          profile_requested_at: string | null
          profile_submitted_at: string | null
          profile_token_hash: string | null
          profile_token_version: number
          reference: string
          role: string | null
          tags: string[]
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          about?: string | null
          active?: boolean
          avatar_url?: string | null
          city?: string | null
          company?: string | null
          company_logo_url?: string | null
          created_at?: string
          created_by?: string | null
          credit_limit?: number | null
          document?: string | null
          email?: string | null
          favorite?: boolean
          id?: string
          kind?: Database["public"]["Enums"]["client_kind"]
          name: string
          organization_id: string
          phone?: string | null
          profile_requested_at?: string | null
          profile_submitted_at?: string | null
          profile_token_hash?: string | null
          profile_token_version?: number
          reference?: string
          role?: string | null
          tags?: string[]
          updated_at?: string
          website?: string | null
        }
        Update: {
          about?: string | null
          active?: boolean
          avatar_url?: string | null
          city?: string | null
          company?: string | null
          company_logo_url?: string | null
          created_at?: string
          created_by?: string | null
          credit_limit?: number | null
          document?: string | null
          email?: string | null
          favorite?: boolean
          id?: string
          kind?: Database["public"]["Enums"]["client_kind"]
          name?: string
          organization_id?: string
          phone?: string | null
          profile_requested_at?: string | null
          profile_submitted_at?: string | null
          profile_token_hash?: string | null
          profile_token_version?: number
          reference?: string
          role?: string | null
          tags?: string[]
          updated_at?: string
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clients_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_events: {
        Row: {
          actor: string | null
          at: string
          contract_id: string
          id: string
          kind: Database["public"]["Enums"]["contract_event_kind"]
          organization_id: string
        }
        ComputedFields: never
        Insert: {
          actor?: string | null
          at?: string
          contract_id: string
          id?: string
          kind: Database["public"]["Enums"]["contract_event_kind"]
          organization_id: string
        }
        Update: {
          actor?: string | null
          at?: string
          contract_id?: string
          id?: string
          kind?: Database["public"]["Enums"]["contract_event_kind"]
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contract_events_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_parties: {
        Row: {
          avatar_url: string | null
          contract_id: string
          created_at: string
          email: string
          id: string
          name: string
          organization_id: string
          position: number
          role: Database["public"]["Enums"]["contract_party_role"]
          signature_url: string | null
          signed_at: string | null
          token_hash: string
          token_version: number
          viewed_at: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          contract_id: string
          created_at?: string
          email: string
          id?: string
          name: string
          organization_id: string
          position?: number
          role: Database["public"]["Enums"]["contract_party_role"]
          signature_url?: string | null
          signed_at?: string | null
          token_hash: string
          token_version?: number
          viewed_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          contract_id?: string
          created_at?: string
          email?: string
          id?: string
          name?: string
          organization_id?: string
          position?: number
          role?: Database["public"]["Enums"]["contract_party_role"]
          signature_url?: string | null
          signed_at?: string | null
          token_hash?: string
          token_version?: number
          viewed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contract_parties_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_parties_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_signature_fields: {
        Row: {
          contract_id: string
          created_at: string
          height: number
          id: string
          organization_id: string
          page: number
          party_id: string
          width: number
          x: number
          y: number
        }
        ComputedFields: never
        Insert: {
          contract_id: string
          created_at?: string
          height: number
          id?: string
          organization_id: string
          page: number
          party_id: string
          width: number
          x: number
          y: number
        }
        Update: {
          contract_id?: string
          created_at?: string
          height?: number
          id?: string
          organization_id?: string
          page?: number
          party_id?: string
          width?: number
          x?: number
          y?: number
        }
        Relationships: [
          {
            foreignKeyName: "contract_signature_fields_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_signature_fields_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contract_signature_fields_party_id_fkey"
            columns: ["party_id"]
            isOneToOne: false
            referencedRelation: "contract_parties"
            referencedColumns: ["id"]
          },
        ]
      }
      contracts: {
        Row: {
          amount: number | null
          body: Json | null
          cancelled_at: string | null
          client_id: string | null
          created_at: string
          description: string
          expires_at: string | null
          expires_in_days: number
          file_name: string | null
          file_pages: number | null
          file_path: string | null
          file_size: number | null
          id: string
          kind: Database["public"]["Enums"]["contract_kind"]
          organization_id: string
          owner_id: string | null
          project_id: string | null
          quote_id: string | null
          reference: string
          sent_at: string | null
          signed_at: string | null
          source: Database["public"]["Enums"]["contract_source"]
          status: Database["public"]["Enums"]["contract_status"]
          template_id: string | null
          theme: Database["public"]["Enums"]["contract_theme"]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          body?: Json | null
          cancelled_at?: string | null
          client_id?: string | null
          created_at?: string
          description?: string
          expires_at?: string | null
          expires_in_days?: number
          file_name?: string | null
          file_pages?: number | null
          file_path?: string | null
          file_size?: number | null
          id?: string
          kind?: Database["public"]["Enums"]["contract_kind"]
          organization_id: string
          owner_id?: string | null
          project_id?: string | null
          quote_id?: string | null
          reference?: string
          sent_at?: string | null
          signed_at?: string | null
          source: Database["public"]["Enums"]["contract_source"]
          status?: Database["public"]["Enums"]["contract_status"]
          template_id?: string | null
          theme?: Database["public"]["Enums"]["contract_theme"]
          title: string
          updated_at?: string
        }
        Update: {
          amount?: number | null
          body?: Json | null
          cancelled_at?: string | null
          client_id?: string | null
          created_at?: string
          description?: string
          expires_at?: string | null
          expires_in_days?: number
          file_name?: string | null
          file_pages?: number | null
          file_path?: string | null
          file_size?: number | null
          id?: string
          kind?: Database["public"]["Enums"]["contract_kind"]
          organization_id?: string
          owner_id?: string | null
          project_id?: string | null
          quote_id?: string | null
          reference?: string
          sent_at?: string | null
          signed_at?: string | null
          source?: Database["public"]["Enums"]["contract_source"]
          status?: Database["public"]["Enums"]["contract_status"]
          template_id?: string | null
          theme?: Database["public"]["Enums"]["contract_theme"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contracts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "client_balances"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "contracts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      credentials: {
        Row: {
          created_at: string
          created_by: string | null
          hint: string
          id: string
          kind: Database["public"]["Enums"]["credential_kind"]
          name: string
          organization_id: string
          secret_cipher: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          hint?: string
          id?: string
          kind: Database["public"]["Enums"]["credential_kind"]
          name: string
          organization_id: string
          secret_cipher: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          hint?: string
          id?: string
          kind?: Database["public"]["Enums"]["credential_kind"]
          name?: string
          organization_id?: string
          secret_cipher?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "credentials_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_folders: {
        Row: {
          created_at: string
          hue: Database["public"]["Enums"]["palette_hue"]
          id: string
          name: string
          organization_id: string
          parent_id: string | null
          position: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          hue?: Database["public"]["Enums"]["palette_hue"]
          id?: string
          name: string
          organization_id: string
          parent_id?: string | null
          position?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          hue?: Database["public"]["Enums"]["palette_hue"]
          id?: string
          name?: string
          organization_id?: string
          parent_id?: string | null
          position?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_folders_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_folders_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "crm_folders"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_funnels: {
        Row: {
          created_at: string
          folder_id: string | null
          glyph: Database["public"]["Enums"]["funnel_glyph"]
          hue: Database["public"]["Enums"]["palette_hue"]
          id: string
          name: string
          organization_id: string
          position: number
          reference: string
          slug: string
          stages: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          folder_id?: string | null
          glyph?: Database["public"]["Enums"]["funnel_glyph"]
          hue?: Database["public"]["Enums"]["palette_hue"]
          id?: string
          name: string
          organization_id: string
          position?: number
          reference?: string
          slug: string
          stages?: string[]
          updated_at?: string
        }
        Update: {
          created_at?: string
          folder_id?: string | null
          glyph?: Database["public"]["Enums"]["funnel_glyph"]
          hue?: Database["public"]["Enums"]["palette_hue"]
          id?: string
          name?: string
          organization_id?: string
          position?: number
          reference?: string
          slug?: string
          stages?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_funnels_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "crm_folders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_funnels_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_stage_definitions: {
        Row: {
          hue: Database["public"]["Enums"]["palette_hue"]
          id: string
          label: string
          organization_id: string
        }
        ComputedFields: never
        Insert: {
          hue?: Database["public"]["Enums"]["palette_hue"]
          id: string
          label: string
          organization_id: string
        }
        Update: {
          hue?: Database["public"]["Enums"]["palette_hue"]
          id?: string
          label?: string
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_stage_definitions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_accounts: {
        Row: {
          active: boolean
          agency: string | null
          bank: string | null
          created_at: string
          created_by: string | null
          hue: Database["public"]["Enums"]["palette_hue"]
          id: string
          is_default: boolean
          kind: Database["public"]["Enums"]["finance_account_kind"]
          last_digits: string | null
          name: string
          opening_balance: number
          opening_date: string
          organization_id: string
          pix_city: string | null
          pix_holder: string | null
          pix_keys: NonNullable<Json>
          position: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          agency?: string | null
          bank?: string | null
          created_at?: string
          created_by?: string | null
          hue?: Database["public"]["Enums"]["palette_hue"]
          id?: string
          is_default?: boolean
          kind?: Database["public"]["Enums"]["finance_account_kind"]
          last_digits?: string | null
          name: string
          opening_balance?: number
          opening_date?: string
          organization_id: string
          pix_city?: string | null
          pix_holder?: string | null
          pix_keys?: NonNullable<Json>
          position?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          agency?: string | null
          bank?: string | null
          created_at?: string
          created_by?: string | null
          hue?: Database["public"]["Enums"]["palette_hue"]
          id?: string
          is_default?: boolean
          kind?: Database["public"]["Enums"]["finance_account_kind"]
          last_digits?: string | null
          name?: string
          opening_balance?: number
          opening_date?: string
          organization_id?: string
          pix_city?: string | null
          pix_holder?: string | null
          pix_keys?: NonNullable<Json>
          position?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_accounts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_categories: {
        Row: {
          archived_at: string | null
          created_at: string
          hue: Database["public"]["Enums"]["palette_hue"]
          id: string
          kind: Database["public"]["Enums"]["finance_category_kind"]
          name: string
          nature: Database["public"]["Enums"]["finance_category_nature"] | null
          organization_id: string
          position: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          hue?: Database["public"]["Enums"]["palette_hue"]
          id?: string
          kind: Database["public"]["Enums"]["finance_category_kind"]
          name: string
          nature?: Database["public"]["Enums"]["finance_category_nature"] | null
          organization_id: string
          position?: number
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          hue?: Database["public"]["Enums"]["palette_hue"]
          id?: string
          kind?: Database["public"]["Enums"]["finance_category_kind"]
          name?: string
          nature?: Database["public"]["Enums"]["finance_category_nature"] | null
          organization_id?: string
          position?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_categories_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_receipts: {
        Row: {
          account_id: string
          advance: number
          amount: number
          cancel_reason: string | null
          cancelled_at: string | null
          client_avatar_url: string | null
          client_company: string | null
          client_id: string | null
          client_name: string
          created_at: string
          created_by: string | null
          credit_used: number
          id: string
          method: Database["public"]["Enums"]["payment_method"]
          note: string
          organization_id: string
          received_on: string
          reference: string
          transaction_id: string | null
        }
        ComputedFields: never
        Insert: {
          account_id: string
          advance?: number
          amount: number
          cancel_reason?: string | null
          cancelled_at?: string | null
          client_avatar_url?: string | null
          client_company?: string | null
          client_id?: string | null
          client_name: string
          created_at?: string
          created_by?: string | null
          credit_used?: number
          id?: string
          method: Database["public"]["Enums"]["payment_method"]
          note?: string
          organization_id: string
          received_on: string
          reference?: string
          transaction_id?: string | null
        }
        Update: {
          account_id?: string
          advance?: number
          amount?: number
          cancel_reason?: string | null
          cancelled_at?: string | null
          client_avatar_url?: string | null
          client_company?: string | null
          client_id?: string | null
          client_name?: string
          created_at?: string
          created_by?: string | null
          credit_used?: number
          id?: string
          method?: Database["public"]["Enums"]["payment_method"]
          note?: string
          organization_id?: string
          received_on?: string
          reference?: string
          transaction_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "finance_receipts_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "finance_account_balances"
            referencedColumns: ["account_id"]
          },
          {
            foreignKeyName: "finance_receipts_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "finance_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_receipts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "client_balances"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "finance_receipts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_receipts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_receipts_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_settings: {
        Row: {
          opening_balance: number
          organization_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          opening_balance?: number
          organization_id: string
          updated_at?: string
        }
        Update: {
          opening_balance?: number
          organization_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "finance_settings_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_transfers: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          date: string
          from_account_id: string
          id: string
          note: string
          organization_id: string
          reference: string
          to_account_id: string
          undone_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          date: string
          from_account_id: string
          id?: string
          note?: string
          organization_id: string
          reference?: string
          to_account_id: string
          undone_at?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          date?: string
          from_account_id?: string
          id?: string
          note?: string
          organization_id?: string
          reference?: string
          to_account_id?: string
          undone_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "finance_transfers_from_account_id_fkey"
            columns: ["from_account_id"]
            isOneToOne: false
            referencedRelation: "finance_account_balances"
            referencedColumns: ["account_id"]
          },
          {
            foreignKeyName: "finance_transfers_from_account_id_fkey"
            columns: ["from_account_id"]
            isOneToOne: false
            referencedRelation: "finance_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_transfers_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "finance_transfers_to_account_id_fkey"
            columns: ["to_account_id"]
            isOneToOne: false
            referencedRelation: "finance_account_balances"
            referencedColumns: ["account_id"]
          },
          {
            foreignKeyName: "finance_transfers_to_account_id_fkey"
            columns: ["to_account_id"]
            isOneToOne: false
            referencedRelation: "finance_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      gamification_days: {
        Row: {
          accesses: number
          day: string
          online_minutes: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accesses?: number
          day: string
          online_minutes?: number
          user_id: string
        }
        Update: {
          accesses?: number
          day?: string
          online_minutes?: number
          user_id?: string
        }
        Relationships: []
      }
      gamification_profiles: {
        Row: {
          bonus_claimed_on: string | null
          created_at: string
          points: number
          since: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bonus_claimed_on?: string | null
          created_at?: string
          points?: number
          since?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          bonus_claimed_on?: string | null
          created_at?: string
          points?: number
          since?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      inbox_conversations: {
        Row: {
          assignee_id: string | null
          channel: Database["public"]["Enums"]["channel_kind"]
          contact_city: string | null
          contact_company: string | null
          contact_email: string | null
          contact_external_id: string
          contact_name: string
          contact_phone: string | null
          contact_role: string | null
          contact_stage: string
          contact_tags: string[]
          contact_username: string | null
          created_at: string
          developer_ids: string[]
          handoff_at: string | null
          handoff_reason: string | null
          id: string
          last_message_at: string | null
          negotiation_value: number | null
          organization_id: string
          pinned: boolean
          sold_value: number | null
          starred: boolean
          status: string
          unread: number
          updated_at: string
          waiting_since: string | null
          window_expires_at: string | null
        }
        ComputedFields: never
        Insert: {
          assignee_id?: string | null
          channel: Database["public"]["Enums"]["channel_kind"]
          contact_city?: string | null
          contact_company?: string | null
          contact_email?: string | null
          contact_external_id: string
          contact_name?: string
          contact_phone?: string | null
          contact_role?: string | null
          contact_stage?: string
          contact_tags?: string[]
          contact_username?: string | null
          created_at?: string
          developer_ids?: string[]
          handoff_at?: string | null
          handoff_reason?: string | null
          id?: string
          last_message_at?: string | null
          negotiation_value?: number | null
          organization_id: string
          pinned?: boolean
          sold_value?: number | null
          starred?: boolean
          status?: string
          unread?: number
          updated_at?: string
          waiting_since?: string | null
          window_expires_at?: string | null
        }
        Update: {
          assignee_id?: string | null
          channel?: Database["public"]["Enums"]["channel_kind"]
          contact_city?: string | null
          contact_company?: string | null
          contact_email?: string | null
          contact_external_id?: string
          contact_name?: string
          contact_phone?: string | null
          contact_role?: string | null
          contact_stage?: string
          contact_tags?: string[]
          contact_username?: string | null
          created_at?: string
          developer_ids?: string[]
          handoff_at?: string | null
          handoff_reason?: string | null
          id?: string
          last_message_at?: string | null
          negotiation_value?: number | null
          organization_id?: string
          pinned?: boolean
          sold_value?: number | null
          starred?: boolean
          status?: string
          unread?: number
          updated_at?: string
          waiting_since?: string | null
          window_expires_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inbox_conversations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      inbox_messages: {
        Row: {
          attachment: Json | null
          author: string
          author_id: string | null
          author_name: string
          body: string
          conversation_id: string
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          error: string | null
          external_id: string | null
          id: string
          kind: string
          organization_id: string
          reactions: NonNullable<Json>
          reply_to_id: string | null
          status: string | null
          template: Json | null
        }
        ComputedFields: never
        Insert: {
          attachment?: Json | null
          author: string
          author_id?: string | null
          author_name?: string
          body?: string
          conversation_id: string
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          error?: string | null
          external_id?: string | null
          id?: string
          kind?: string
          organization_id: string
          reactions?: NonNullable<Json>
          reply_to_id?: string | null
          status?: string | null
          template?: Json | null
        }
        Update: {
          attachment?: Json | null
          author?: string
          author_id?: string | null
          author_name?: string
          body?: string
          conversation_id?: string
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          error?: string | null
          external_id?: string | null
          id?: string
          kind?: string
          organization_id?: string
          reactions?: NonNullable<Json>
          reply_to_id?: string | null
          status?: string | null
          template?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "inbox_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "inbox_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inbox_messages_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inbox_messages_reply_to_id_fkey"
            columns: ["reply_to_id"]
            isOneToOne: false
            referencedRelation: "inbox_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      inbox_quick_replies: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          organization_id: string
          position: number
          shortcut: string
          text: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          organization_id: string
          position?: number
          shortcut: string
          text: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          organization_id?: string
          position?: number
          shortcut?: string
          text?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inbox_quick_replies_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      installment_settlements: {
        Row: {
          amount: number
          cancelled_at: string | null
          created_at: string
          credit_note_id: string | null
          discount: number
          id: string
          installment_id: string
          interest: number
          organization_id: string
          receipt_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          cancelled_at?: string | null
          created_at?: string
          credit_note_id?: string | null
          discount?: number
          id?: string
          installment_id: string
          interest?: number
          organization_id: string
          receipt_id?: string | null
        }
        Update: {
          amount?: number
          cancelled_at?: string | null
          created_at?: string
          credit_note_id?: string | null
          discount?: number
          id?: string
          installment_id?: string
          interest?: number
          organization_id?: string
          receipt_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "installment_settlements_credit_note_id_fkey"
            columns: ["credit_note_id"]
            isOneToOne: false
            referencedRelation: "sales_credit_notes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "installment_settlements_installment_id_fkey"
            columns: ["installment_id"]
            isOneToOne: false
            referencedRelation: "charge_installments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "installment_settlements_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "installment_settlements_receipt_id_fkey"
            columns: ["receipt_id"]
            isOneToOne: false
            referencedRelation: "finance_receipts"
            referencedColumns: ["id"]
          },
        ]
      }
      intake_form_questions: {
        Row: {
          created_at: string
          description: string
          form_id: string
          id: string
          label: string
          options: NonNullable<Json>
          organization_id: string
          page: number
          placeholder: string
          position: number
          profile_field:
            | Database["public"]["Enums"]["intake_profile_field"]
            | null
          required: boolean
          type: Database["public"]["Enums"]["intake_question_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          form_id: string
          id?: string
          label: string
          options?: NonNullable<Json>
          organization_id: string
          page?: number
          placeholder?: string
          position?: number
          profile_field?:
            | Database["public"]["Enums"]["intake_profile_field"]
            | null
          required?: boolean
          type: Database["public"]["Enums"]["intake_question_type"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          form_id?: string
          id?: string
          label?: string
          options?: NonNullable<Json>
          organization_id?: string
          page?: number
          placeholder?: string
          position?: number
          profile_field?:
            | Database["public"]["Enums"]["intake_profile_field"]
            | null
          required?: boolean
          type?: Database["public"]["Enums"]["intake_question_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "intake_form_questions_form_id_fkey"
            columns: ["form_id"]
            isOneToOne: false
            referencedRelation: "intake_forms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intake_form_questions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      intake_form_submissions: {
        Row: {
          answers: NonNullable<Json>
          client_id: string | null
          consent_text: string
          consented_at: string
          created_at: string
          form_id: string
          id: string
          organization_id: string
          project_id: string
          respondent_email: string | null
          respondent_name: string | null
          respondent_phone: string | null
        }
        ComputedFields: never
        Insert: {
          answers: NonNullable<Json>
          client_id?: string | null
          consent_text: string
          consented_at: string
          created_at?: string
          form_id: string
          id?: string
          organization_id: string
          project_id: string
          respondent_email?: string | null
          respondent_name?: string | null
          respondent_phone?: string | null
        }
        Update: {
          answers?: NonNullable<Json>
          client_id?: string | null
          consent_text?: string
          consented_at?: string
          created_at?: string
          form_id?: string
          id?: string
          organization_id?: string
          project_id?: string
          respondent_email?: string | null
          respondent_name?: string | null
          respondent_phone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "intake_form_submissions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "client_balances"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "intake_form_submissions_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intake_form_submissions_form_id_fkey"
            columns: ["form_id"]
            isOneToOne: false
            referencedRelation: "intake_forms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intake_form_submissions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intake_form_submissions_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      intake_forms: {
        Row: {
          client_id: string | null
          closed_at: string | null
          consent_text: string
          created_at: string
          created_by: string | null
          description: string
          expires_at: string
          id: string
          organization_id: string
          project_id: string
          published_at: string | null
          reference: string
          share_token_hash: string
          share_token_version: number
          status: Database["public"]["Enums"]["intake_form_status"]
          submit_label: string
          success_message: string
          success_title: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          closed_at?: string | null
          consent_text?: string
          created_at?: string
          created_by?: string | null
          description?: string
          expires_at?: string
          id?: string
          organization_id: string
          project_id: string
          published_at?: string | null
          reference: string
          share_token_hash: string
          share_token_version?: number
          status?: Database["public"]["Enums"]["intake_form_status"]
          submit_label?: string
          success_message?: string
          success_title?: string
          title: string
          updated_at?: string
        }
        Update: {
          client_id?: string | null
          closed_at?: string | null
          consent_text?: string
          created_at?: string
          created_by?: string | null
          description?: string
          expires_at?: string
          id?: string
          organization_id?: string
          project_id?: string
          published_at?: string | null
          reference?: string
          share_token_hash?: string
          share_token_version?: number
          status?: Database["public"]["Enums"]["intake_form_status"]
          submit_label?: string
          success_message?: string
          success_title?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "intake_forms_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "client_balances"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "intake_forms_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intake_forms_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "intake_forms_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_campaign_clicks: {
        Row: {
          at: string
          campaign_id: string
          id: string
          organization_id: string
          recipient_id: string
          url: string
        }
        ComputedFields: never
        Insert: {
          at?: string
          campaign_id: string
          id?: string
          organization_id: string
          recipient_id: string
          url: string
        }
        Update: {
          at?: string
          campaign_id?: string
          id?: string
          organization_id?: string
          recipient_id?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketing_campaign_clicks_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "marketing_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_campaign_clicks_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_campaign_clicks_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "marketing_campaign_recipients"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_campaign_recipients: {
        Row: {
          bounced_at: string | null
          campaign_id: string
          clicked_at: string | null
          client_id: string | null
          company: string
          complained_at: string | null
          delivered_at: string | null
          email: string
          error: string
          id: string
          name: string
          opened_at: string | null
          organization_id: string
          resend_id: string | null
          sent_at: string | null
          status: string
          unsubscribe_hash: string | null
          unsubscribed_at: string | null
        }
        ComputedFields: never
        Insert: {
          bounced_at?: string | null
          campaign_id: string
          clicked_at?: string | null
          client_id?: string | null
          company?: string
          complained_at?: string | null
          delivered_at?: string | null
          email: string
          error?: string
          id?: string
          name?: string
          opened_at?: string | null
          organization_id: string
          resend_id?: string | null
          sent_at?: string | null
          status?: string
          unsubscribe_hash?: string | null
          unsubscribed_at?: string | null
        }
        Update: {
          bounced_at?: string | null
          campaign_id?: string
          clicked_at?: string | null
          client_id?: string | null
          company?: string
          complained_at?: string | null
          delivered_at?: string | null
          email?: string
          error?: string
          id?: string
          name?: string
          opened_at?: string | null
          organization_id?: string
          resend_id?: string | null
          sent_at?: string | null
          status?: string
          unsubscribe_hash?: string | null
          unsubscribed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "marketing_campaign_recipients_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "marketing_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_campaign_recipients_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "client_balances"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "marketing_campaign_recipients_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_campaign_recipients_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_campaigns: {
        Row: {
          audience: string[]
          created_at: string
          created_by: string | null
          doc: NonNullable<Json>
          error: string
          from_name: string
          id: string
          name: string
          organization_id: string
          preheader: string
          reply_to: string | null
          scheduled_at: string | null
          sent_at: string | null
          status: string
          subject: string
          template_id: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          audience?: string[]
          created_at?: string
          created_by?: string | null
          doc: NonNullable<Json>
          error?: string
          from_name?: string
          id?: string
          name: string
          organization_id: string
          preheader?: string
          reply_to?: string | null
          scheduled_at?: string | null
          sent_at?: string | null
          status?: string
          subject?: string
          template_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          audience?: string[]
          created_at?: string
          created_by?: string | null
          doc?: NonNullable<Json>
          error?: string
          from_name?: string
          id?: string
          name?: string
          organization_id?: string
          preheader?: string
          reply_to?: string | null
          scheduled_at?: string | null
          sent_at?: string | null
          status?: string
          subject?: string
          template_id?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "marketing_campaigns_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_email_templates: {
        Row: {
          accent: string
          category: string
          created_at: string
          created_by: string | null
          description: string
          doc: NonNullable<Json>
          id: string
          name: string
          organization_id: string
          preheader: string
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accent?: string
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string
          doc: NonNullable<Json>
          id?: string
          name: string
          organization_id: string
          preheader?: string
          subject?: string
          updated_at?: string
        }
        Update: {
          accent?: string
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string
          doc?: NonNullable<Json>
          id?: string
          name?: string
          organization_id?: string
          preheader?: string
          subject?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketing_email_templates_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_flow_runs: {
        Row: {
          contact: string
          created_at: string
          created_by: string | null
          flow_id: string
          id: string
          mode: string
          organization_id: string
          status: string
          steps: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          contact?: string
          created_at?: string
          created_by?: string | null
          flow_id: string
          id?: string
          mode?: string
          organization_id: string
          status: string
          steps?: NonNullable<Json>
        }
        Update: {
          contact?: string
          created_at?: string
          created_by?: string | null
          flow_id?: string
          id?: string
          mode?: string
          organization_id?: string
          status?: string
          steps?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "marketing_flow_runs_flow_id_fkey"
            columns: ["flow_id"]
            isOneToOne: false
            referencedRelation: "marketing_flows"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_flow_runs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_flows: {
        Row: {
          completed: number
          created_at: string
          created_by: string | null
          created_by_name: string
          edges: NonNullable<Json>
          entered: number
          folder: string
          id: string
          name: string
          organization_id: string
          published_at: string | null
          published_edges: Json | null
          published_steps: Json | null
          stats: NonNullable<Json>
          status: Database["public"]["Enums"]["flow_status"]
          steps: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed?: number
          created_at?: string
          created_by?: string | null
          created_by_name?: string
          edges?: NonNullable<Json>
          entered?: number
          folder?: string
          id?: string
          name: string
          organization_id: string
          published_at?: string | null
          published_edges?: Json | null
          published_steps?: Json | null
          stats?: NonNullable<Json>
          status?: Database["public"]["Enums"]["flow_status"]
          steps?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          completed?: number
          created_at?: string
          created_by?: string | null
          created_by_name?: string
          edges?: NonNullable<Json>
          entered?: number
          folder?: string
          id?: string
          name?: string
          organization_id?: string
          published_at?: string | null
          published_edges?: Json | null
          published_steps?: Json | null
          stats?: NonNullable<Json>
          status?: Database["public"]["Enums"]["flow_status"]
          steps?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketing_flows_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_unsubscribes: {
        Row: {
          at: string
          campaign_id: string | null
          email: string
          organization_id: string
        }
        ComputedFields: never
        Insert: {
          at?: string
          campaign_id?: string | null
          email: string
          organization_id: string
        }
        Update: {
          at?: string
          campaign_id?: string | null
          email?: string
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketing_unsubscribes_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "marketing_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_unsubscribes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      meta_deletion_requests: {
        Row: {
          app: string
          completed_at: string | null
          confirmation_code: string
          connections_removed: number
          created_at: string
          id: string
          meta_user_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          app: string
          completed_at?: string | null
          confirmation_code: string
          connections_removed?: number
          created_at?: string
          id?: string
          meta_user_id: string
          status?: string
        }
        Update: {
          app?: string
          completed_at?: string | null
          confirmation_code?: string
          connections_removed?: number
          created_at?: string
          id?: string
          meta_user_id?: string
          status?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          action_href: string | null
          action_label: string | null
          actor_avatar_url: string | null
          actor_name: string | null
          created_at: string
          description: string
          id: string
          kind: Database["public"]["Enums"]["notification_kind"]
          organization_id: string
          read_at: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_href?: string | null
          action_label?: string | null
          actor_avatar_url?: string | null
          actor_name?: string | null
          created_at?: string
          description?: string
          id?: string
          kind?: Database["public"]["Enums"]["notification_kind"]
          organization_id: string
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          action_href?: string | null
          action_label?: string | null
          actor_avatar_url?: string | null
          actor_name?: string | null
          created_at?: string
          description?: string
          id?: string
          kind?: Database["public"]["Enums"]["notification_kind"]
          organization_id?: string
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      nps_responses: {
        Row: {
          answered_at: string
          answers: NonNullable<Json>
          channel: string
          client_id: string | null
          comment: string
          id: string
          organization_id: string
          project_id: string | null
          project_name: string
          project_reference: string
          respondent_company: string
          respondent_email: string | null
          respondent_name: string
          score: number
          send_id: string | null
          sent_at: string | null
          service: string
          survey_id: string
          themes: string[]
        }
        ComputedFields: never
        Insert: {
          answered_at?: string
          answers?: NonNullable<Json>
          channel: string
          client_id?: string | null
          comment?: string
          id?: string
          organization_id: string
          project_id?: string | null
          project_name?: string
          project_reference?: string
          respondent_company?: string
          respondent_email?: string | null
          respondent_name?: string
          score: number
          send_id?: string | null
          sent_at?: string | null
          service?: string
          survey_id: string
          themes?: string[]
        }
        Update: {
          answered_at?: string
          answers?: NonNullable<Json>
          channel?: string
          client_id?: string | null
          comment?: string
          id?: string
          organization_id?: string
          project_id?: string | null
          project_name?: string
          project_reference?: string
          respondent_company?: string
          respondent_email?: string | null
          respondent_name?: string
          score?: number
          send_id?: string | null
          sent_at?: string | null
          service?: string
          survey_id?: string
          themes?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "nps_responses_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "client_balances"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "nps_responses_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nps_responses_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nps_responses_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nps_responses_send_id_fkey"
            columns: ["send_id"]
            isOneToOne: true
            referencedRelation: "nps_sends"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nps_responses_survey_id_fkey"
            columns: ["survey_id"]
            isOneToOne: false
            referencedRelation: "nps_surveys"
            referencedColumns: ["id"]
          },
        ]
      }
      nps_rules: {
        Row: {
          active: boolean
          channel: string
          cooldown_days: number
          created_at: string
          created_by: string | null
          delay_hours: number
          event: string
          id: string
          message: string
          name: string
          organization_id: string
          quiet_from: string
          quiet_to: string
          reminder_hours: number | null
          services: string[]
          survey_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          channel?: string
          cooldown_days?: number
          created_at?: string
          created_by?: string | null
          delay_hours?: number
          event: string
          id?: string
          message?: string
          name: string
          organization_id: string
          quiet_from?: string
          quiet_to?: string
          reminder_hours?: number | null
          services?: string[]
          survey_id: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          channel?: string
          cooldown_days?: number
          created_at?: string
          created_by?: string | null
          delay_hours?: number
          event?: string
          id?: string
          message?: string
          name?: string
          organization_id?: string
          quiet_from?: string
          quiet_to?: string
          reminder_hours?: number | null
          services?: string[]
          survey_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "nps_rules_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nps_rules_survey_id_fkey"
            columns: ["survey_id"]
            isOneToOne: false
            referencedRelation: "nps_surveys"
            referencedColumns: ["id"]
          },
        ]
      }
      nps_sends: {
        Row: {
          channel: string
          client_id: string | null
          contact_company: string
          contact_email: string | null
          contact_name: string
          contact_phone: string | null
          created_at: string
          created_by: string | null
          delivery_id: string | null
          error: string
          id: string
          message: string
          organization_id: string
          project_id: string | null
          project_name: string
          project_reference: string
          reminded: boolean
          reminded_at: string | null
          rule_id: string | null
          scheduled_at: string
          sent_at: string | null
          service: string
          status: string
          survey_id: string
          token_hash: string | null
          token_version: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          channel: string
          client_id?: string | null
          contact_company?: string
          contact_email?: string | null
          contact_name: string
          contact_phone?: string | null
          created_at?: string
          created_by?: string | null
          delivery_id?: string | null
          error?: string
          id?: string
          message?: string
          organization_id: string
          project_id?: string | null
          project_name?: string
          project_reference?: string
          reminded?: boolean
          reminded_at?: string | null
          rule_id?: string | null
          scheduled_at?: string
          sent_at?: string | null
          service?: string
          status?: string
          survey_id: string
          token_hash?: string | null
          token_version?: number
          updated_at?: string
        }
        Update: {
          channel?: string
          client_id?: string | null
          contact_company?: string
          contact_email?: string | null
          contact_name?: string
          contact_phone?: string | null
          created_at?: string
          created_by?: string | null
          delivery_id?: string | null
          error?: string
          id?: string
          message?: string
          organization_id?: string
          project_id?: string | null
          project_name?: string
          project_reference?: string
          reminded?: boolean
          reminded_at?: string | null
          rule_id?: string | null
          scheduled_at?: string
          sent_at?: string | null
          service?: string
          status?: string
          survey_id?: string
          token_hash?: string | null
          token_version?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "nps_sends_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "client_balances"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "nps_sends_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nps_sends_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nps_sends_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nps_sends_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "nps_rules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nps_sends_survey_id_fkey"
            columns: ["survey_id"]
            isOneToOne: false
            referencedRelation: "nps_surveys"
            referencedColumns: ["id"]
          },
        ]
      }
      nps_surveys: {
        Row: {
          accent: string
          created_at: string
          created_by: string | null
          id: string
          intro: string
          link_token_hash: string | null
          link_token_version: number
          name: string
          organization_id: string
          public_link: boolean
          questions: NonNullable<Json>
          services: string[]
          status: string
          testimonial: boolean
          thanks: NonNullable<Json>
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          accent?: string
          created_at?: string
          created_by?: string | null
          id?: string
          intro?: string
          link_token_hash?: string | null
          link_token_version?: number
          name: string
          organization_id: string
          public_link?: boolean
          questions?: NonNullable<Json>
          services?: string[]
          status?: string
          testimonial?: boolean
          thanks?: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          accent?: string
          created_at?: string
          created_by?: string | null
          id?: string
          intro?: string
          link_token_hash?: string | null
          link_token_version?: number
          name?: string
          organization_id?: string
          public_link?: boolean
          questions?: NonNullable<Json>
          services?: string[]
          status?: string
          testimonial?: boolean
          thanks?: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "nps_surveys_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      nps_treatment_events: {
        Row: {
          actor_id: string | null
          at: string
          id: string
          kind: string
          organization_id: string
          text: string
          treatment_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          at?: string
          id?: string
          kind: string
          organization_id: string
          text: string
          treatment_id: string
        }
        Update: {
          actor_id?: string | null
          at?: string
          id?: string
          kind?: string
          organization_id?: string
          text?: string
          treatment_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nps_treatment_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nps_treatment_events_treatment_id_fkey"
            columns: ["treatment_id"]
            isOneToOne: false
            referencedRelation: "nps_treatments"
            referencedColumns: ["id"]
          },
        ]
      }
      nps_treatments: {
        Row: {
          closed_at: string | null
          created_at: string
          due_at: string
          first_contact_at: string | null
          id: string
          organization_id: string
          owner_id: string | null
          recovered: boolean | null
          response_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          created_at?: string
          due_at?: string
          first_contact_at?: string | null
          id?: string
          organization_id: string
          owner_id?: string | null
          recovered?: boolean | null
          response_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          closed_at?: string | null
          created_at?: string
          due_at?: string
          first_contact_at?: string | null
          id?: string
          organization_id?: string
          owner_id?: string | null
          recovered?: boolean | null
          response_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "nps_treatments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nps_treatments_response_id_fkey"
            columns: ["response_id"]
            isOneToOne: true
            referencedRelation: "nps_responses"
            referencedColumns: ["id"]
          },
        ]
      }
      opportunities: {
        Row: {
          activity: number
          attachments: number
          attribution: NonNullable<Json>
          average_response_minutes: number | null
          city: string | null
          client_avatar_url: string | null
          client_company: string | null
          client_id: string | null
          client_name: string
          closed_at: string | null
          contact_email: string | null
          contact_name: string | null
          contact_phone: string | null
          created_at: string
          description: string
          entered_at: string
          expected_at: string | null
          first_response_minutes: number | null
          funnel_id: string | null
          id: string
          last_touch_at: string | null
          lost_note: string | null
          lost_reason: string | null
          next_step_at: string | null
          next_step_label: string | null
          organization_id: string
          owner_id: string | null
          partner_code: string | null
          probability: number
          quote_id: string | null
          reference: string
          source: Database["public"]["Enums"]["opportunity_source"]
          stage: string
          stage_since: string
          state: string | null
          tags: string[]
          temperature: Database["public"]["Enums"]["opportunity_temperature"]
          title: string
          updated_at: string
          value: number
        }
        ComputedFields: never
        Insert: {
          activity?: number
          attachments?: number
          attribution?: NonNullable<Json>
          average_response_minutes?: number | null
          city?: string | null
          client_avatar_url?: string | null
          client_company?: string | null
          client_id?: string | null
          client_name: string
          closed_at?: string | null
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          description?: string
          entered_at?: string
          expected_at?: string | null
          first_response_minutes?: number | null
          funnel_id?: string | null
          id?: string
          last_touch_at?: string | null
          lost_note?: string | null
          lost_reason?: string | null
          next_step_at?: string | null
          next_step_label?: string | null
          organization_id: string
          owner_id?: string | null
          partner_code?: string | null
          probability?: number
          quote_id?: string | null
          reference?: string
          source?: Database["public"]["Enums"]["opportunity_source"]
          stage?: string
          stage_since?: string
          state?: string | null
          tags?: string[]
          temperature?: Database["public"]["Enums"]["opportunity_temperature"]
          title: string
          updated_at?: string
          value?: number
        }
        Update: {
          activity?: number
          attachments?: number
          attribution?: NonNullable<Json>
          average_response_minutes?: number | null
          city?: string | null
          client_avatar_url?: string | null
          client_company?: string | null
          client_id?: string | null
          client_name?: string
          closed_at?: string | null
          contact_email?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          description?: string
          entered_at?: string
          expected_at?: string | null
          first_response_minutes?: number | null
          funnel_id?: string | null
          id?: string
          last_touch_at?: string | null
          lost_note?: string | null
          lost_reason?: string | null
          next_step_at?: string | null
          next_step_label?: string | null
          organization_id?: string
          owner_id?: string | null
          partner_code?: string | null
          probability?: number
          quote_id?: string | null
          reference?: string
          source?: Database["public"]["Enums"]["opportunity_source"]
          stage?: string
          stage_since?: string
          state?: string | null
          tags?: string[]
          temperature?: Database["public"]["Enums"]["opportunity_temperature"]
          title?: string
          updated_at?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "opportunities_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "client_balances"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "opportunities_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunities_funnel_id_fkey"
            columns: ["funnel_id"]
            isOneToOne: false
            referencedRelation: "crm_funnels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunities_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunities_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      opportunity_people: {
        Row: {
          created_at: string
          opportunity_id: string
          organization_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          opportunity_id: string
          organization_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          opportunity_id?: string
          organization_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "opportunity_people_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "opportunity_people_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_goals: {
        Row: {
          approved_quotes: number
          commission_base: string
          commission_rate: number
          commission_tiers: NonNullable<Json>
          new_clients: number
          organization_id: string
          revenue: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          approved_quotes?: number
          commission_base?: string
          commission_rate?: number
          commission_tiers?: NonNullable<Json>
          new_clients?: number
          organization_id: string
          revenue?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          approved_quotes?: number
          commission_base?: string
          commission_rate?: number
          commission_tiers?: NonNullable<Json>
          new_clients?: number
          organization_id?: string
          revenue?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "organization_goals_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_invites: {
        Row: {
          accepted_at: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string | null
          name: string | null
          organization_id: string
          role: Database["public"]["Enums"]["member_role"]
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          name?: string | null
          organization_id: string
          role?: Database["public"]["Enums"]["member_role"]
          token_hash: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          name?: string | null
          organization_id?: string
          role?: Database["public"]["Enums"]["member_role"]
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_invites_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_member_goals: {
        Row: {
          approved_quotes: number
          commission_base: string | null
          commission_rate: number
          commission_tiers: NonNullable<Json>
          new_clients: number
          organization_id: string
          revenue: number
          updated_at: string
          updated_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          approved_quotes?: number
          commission_base?: string | null
          commission_rate?: number
          commission_tiers?: NonNullable<Json>
          new_clients?: number
          organization_id: string
          revenue?: number
          updated_at?: string
          updated_by?: string | null
          user_id: string
        }
        Update: {
          approved_quotes?: number
          commission_base?: string | null
          commission_rate?: number
          commission_tiers?: NonNullable<Json>
          new_clients?: number
          organization_id?: string
          revenue?: number
          updated_at?: string
          updated_by?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_member_goals_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_members: {
        Row: {
          created_at: string
          organization_id: string
          role: Database["public"]["Enums"]["member_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          organization_id: string
          role?: Database["public"]["Enums"]["member_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          organization_id?: string
          role?: Database["public"]["Enums"]["member_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_subscriptions: {
        Row: {
          amount_cents: number | null
          cancel_at_period_end: boolean
          canceled_at: string | null
          created_at: string
          currency: string | null
          current_period_end: string | null
          current_period_start: string | null
          cycle: Database["public"]["Enums"]["billing_cycle"] | null
          organization_id: string
          payment_brand: string | null
          payment_last4: string | null
          plan: Database["public"]["Enums"]["billing_plan"]
          status: Database["public"]["Enums"]["subscription_status"]
          stripe_customer_id: string | null
          stripe_price_id: string | null
          stripe_subscription_id: string | null
          trial_end: string | null
          trial_start: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number | null
          cancel_at_period_end?: boolean
          canceled_at?: string | null
          created_at?: string
          currency?: string | null
          current_period_end?: string | null
          current_period_start?: string | null
          cycle?: Database["public"]["Enums"]["billing_cycle"] | null
          organization_id: string
          payment_brand?: string | null
          payment_last4?: string | null
          plan?: Database["public"]["Enums"]["billing_plan"]
          status?: Database["public"]["Enums"]["subscription_status"]
          stripe_customer_id?: string | null
          stripe_price_id?: string | null
          stripe_subscription_id?: string | null
          trial_end?: string | null
          trial_start?: string | null
          updated_at?: string
        }
        Update: {
          amount_cents?: number | null
          cancel_at_period_end?: boolean
          canceled_at?: string | null
          created_at?: string
          currency?: string | null
          current_period_end?: string | null
          current_period_start?: string | null
          cycle?: Database["public"]["Enums"]["billing_cycle"] | null
          organization_id?: string
          payment_brand?: string | null
          payment_last4?: string | null
          plan?: Database["public"]["Enums"]["billing_plan"]
          status?: Database["public"]["Enums"]["subscription_status"]
          stripe_customer_id?: string | null
          stripe_price_id?: string | null
          stripe_subscription_id?: string | null
          trial_end?: string | null
          trial_start?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_subscriptions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_subscriptions_plan_fkey"
            columns: ["plan"]
            isOneToOne: false
            referencedRelation: "billing_plans"
            referencedColumns: ["code"]
          },
        ]
      }
      organizations: {
        Row: {
          archived_at: string | null
          banner_url: string | null
          city: string | null
          created_at: string
          created_by: string | null
          custom_domain: string | null
          custom_domain_verified_at: string | null
          email: string | null
          horizontal_logo_url: string | null
          id: string
          industry: Database["public"]["Enums"]["organization_industry"] | null
          kind: Database["public"]["Enums"]["organization_kind"]
          logo_url: string | null
          name: string
          onboarding_completed_at: string | null
          phone: string | null
          slug: string
          state: string | null
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          banner_url?: string | null
          city?: string | null
          created_at?: string
          created_by?: string | null
          custom_domain?: string | null
          custom_domain_verified_at?: string | null
          email?: string | null
          horizontal_logo_url?: string | null
          id?: string
          industry?: Database["public"]["Enums"]["organization_industry"] | null
          kind?: Database["public"]["Enums"]["organization_kind"]
          logo_url?: string | null
          name: string
          onboarding_completed_at?: string | null
          phone?: string | null
          slug: string
          state?: string | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          archived_at?: string | null
          banner_url?: string | null
          city?: string | null
          created_at?: string
          created_by?: string | null
          custom_domain?: string | null
          custom_domain_verified_at?: string | null
          email?: string | null
          horizontal_logo_url?: string | null
          id?: string
          industry?: Database["public"]["Enums"]["organization_industry"] | null
          kind?: Database["public"]["Enums"]["organization_kind"]
          logo_url?: string | null
          name?: string
          onboarding_completed_at?: string | null
          phone?: string | null
          slug?: string
          state?: string | null
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      payment_connections: {
        Row: {
          account_label: string
          connected_by: string | null
          created_at: string
          id: string
          live: boolean
          organization_id: string
          provider: string
          secret_cipher: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_label?: string
          connected_by?: string | null
          created_at?: string
          id?: string
          live?: boolean
          organization_id: string
          provider: string
          secret_cipher: string
          updated_at?: string
        }
        Update: {
          account_label?: string
          connected_by?: string | null
          created_at?: string
          id?: string
          live?: boolean
          organization_id?: string
          provider?: string
          secret_cipher?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_connections_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_transactions: {
        Row: {
          amount: number
          charge_id: string | null
          conversation_id: string | null
          created_at: string
          created_by: string | null
          external_id: string | null
          fee: number
          id: string
          kind: string
          net: number | null
          organization_id: string
          paid_at: string | null
          payment_id: string | null
          provider: string
          provider_status: string | null
          reconciled_at: string | null
          reference: string
          release_at: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          charge_id?: string | null
          conversation_id?: string | null
          created_at?: string
          created_by?: string | null
          external_id?: string | null
          fee?: number
          id?: string
          kind: string
          net?: number | null
          organization_id: string
          paid_at?: string | null
          payment_id?: string | null
          provider: string
          provider_status?: string | null
          reconciled_at?: string | null
          reference: string
          release_at?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          charge_id?: string | null
          conversation_id?: string | null
          created_at?: string
          created_by?: string | null
          external_id?: string | null
          fee?: number
          id?: string
          kind?: string
          net?: number | null
          organization_id?: string
          paid_at?: string | null
          payment_id?: string | null
          provider?: string
          provider_status?: string | null
          reconciled_at?: string | null
          reference?: string
          release_at?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_transactions_charge_id_fkey"
            columns: ["charge_id"]
            isOneToOne: false
            referencedRelation: "charges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_transactions_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "inbox_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_transactions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_entitlements: {
        Row: {
          created_at: string
          enabled: boolean
          feature_key: string
          limit_value: number | null
          plan: Database["public"]["Enums"]["billing_plan"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          feature_key: string
          limit_value?: number | null
          plan: Database["public"]["Enums"]["billing_plan"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          feature_key?: string
          limit_value?: number | null
          plan?: Database["public"]["Enums"]["billing_plan"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "plan_entitlements_feature_key_fkey"
            columns: ["feature_key"]
            isOneToOne: false
            referencedRelation: "plan_features"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "plan_entitlements_plan_fkey"
            columns: ["plan"]
            isOneToOne: false
            referencedRelation: "billing_plans"
            referencedColumns: ["code"]
          },
        ]
      }
      plan_features: {
        Row: {
          created_at: string
          description: string | null
          key: string
          kind: Database["public"]["Enums"]["plan_feature_kind"]
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          key: string
          kind: Database["public"]["Enums"]["plan_feature_kind"]
          name: string
        }
        Update: {
          created_at?: string
          description?: string | null
          key?: string
          kind?: Database["public"]["Enums"]["plan_feature_kind"]
          name?: string
        }
        Relationships: []
      }
      platform_owners: {
        Row: {
          created_at: string
          email: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
        }
        Update: {
          created_at?: string
          email?: string
        }
        Relationships: []
      }
      portfolio_domains: {
        Row: {
          check_error: string | null
          checked_at: string | null
          created_at: string
          domain: string
          id: string
          user_id: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          check_error?: string | null
          checked_at?: string | null
          created_at?: string
          domain: string
          id?: string
          user_id: string
          verified_at?: string | null
        }
        Update: {
          check_error?: string | null
          checked_at?: string | null
          created_at?: string
          domain?: string
          id?: string
          user_id?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      portfolio_projects: {
        Row: {
          created_at: string
          organization_id: string
          project_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          organization_id: string
          project_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          organization_id?: string
          project_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "portfolio_projects_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "portfolio_projects_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          cover_url: string | null
          created_at: string
          current_organization_id: string | null
          email: string | null
          full_name: string | null
          headline: string | null
          id: string
          links: NonNullable<Json>
          location: string | null
          phone: string | null
          portfolio_slug: string | null
          skills: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          cover_url?: string | null
          created_at?: string
          current_organization_id?: string | null
          email?: string | null
          full_name?: string | null
          headline?: string | null
          id: string
          links?: NonNullable<Json>
          location?: string | null
          phone?: string | null
          portfolio_slug?: string | null
          skills?: string[]
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          cover_url?: string | null
          created_at?: string
          current_organization_id?: string | null
          email?: string | null
          full_name?: string | null
          headline?: string | null
          id?: string
          links?: NonNullable<Json>
          location?: string | null
          phone?: string | null
          portfolio_slug?: string | null
          skills?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_current_organization_id_fkey"
            columns: ["current_organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      project_events: {
        Row: {
          action: string
          actor_id: string | null
          at: string
          id: string
          organization_id: string
          project_id: string
          task_title: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          at?: string
          id?: string
          organization_id: string
          project_id: string
          task_title?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          at?: string
          id?: string
          organization_id?: string
          project_id?: string
          task_title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "project_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_events_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_folders: {
        Row: {
          created_at: string
          glyph: Database["public"]["Enums"]["project_glyph"]
          hue: Database["public"]["Enums"]["palette_hue"]
          id: string
          name: string
          organization_id: string
          parent_id: string | null
          position: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          glyph?: Database["public"]["Enums"]["project_glyph"]
          hue?: Database["public"]["Enums"]["palette_hue"]
          id?: string
          name: string
          organization_id: string
          parent_id?: string | null
          position?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          glyph?: Database["public"]["Enums"]["project_glyph"]
          hue?: Database["public"]["Enums"]["palette_hue"]
          id?: string
          name?: string
          organization_id?: string
          parent_id?: string | null
          position?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_folders_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_folders_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "project_folders"
            referencedColumns: ["id"]
          },
        ]
      }
      project_members: {
        Row: {
          created_at: string
          organization_id: string
          project_id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          organization_id: string
          project_id: string
          role?: string
          user_id: string
        }
        Update: {
          created_at?: string
          organization_id?: string
          project_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_members_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_stages: {
        Row: {
          created_at: string
          organization_id: string
          position: number
          project_id: string
          stage_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          organization_id: string
          position?: number
          project_id: string
          stage_id: string
        }
        Update: {
          created_at?: string
          organization_id?: string
          position?: number
          project_id?: string
          stage_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_stages_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_stages_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_stages_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "task_stages"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          board_only: boolean
          budget_max: number | null
          budget_min: number | null
          client_id: string | null
          cover_url: string | null
          created_at: string
          description: string
          due_at: string | null
          folder_id: string | null
          glyph: Database["public"]["Enums"]["project_glyph"]
          hue: Database["public"]["Enums"]["palette_hue"]
          id: string
          logo_url: string | null
          name: string
          organization_id: string
          owner_id: string | null
          progress: number
          reference: string
          service_line: string | null
          slug: string
          started_at: string
          status: Database["public"]["Enums"]["project_status"]
          tags: string[]
          tools: Database["public"]["Enums"]["project_tool"][]
          tracking_expires_at: string | null
          tracking_token_hash: string | null
          tracking_token_version: number
          tracking_viewed_at: string | null
          updated_at: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          board_only?: boolean
          budget_max?: number | null
          budget_min?: number | null
          client_id?: string | null
          cover_url?: string | null
          created_at?: string
          description?: string
          due_at?: string | null
          folder_id?: string | null
          glyph?: Database["public"]["Enums"]["project_glyph"]
          hue?: Database["public"]["Enums"]["palette_hue"]
          id?: string
          logo_url?: string | null
          name: string
          organization_id: string
          owner_id?: string | null
          progress?: number
          reference?: string
          service_line?: never
          slug: string
          started_at?: string
          status?: Database["public"]["Enums"]["project_status"]
          tags?: string[]
          tools?: Database["public"]["Enums"]["project_tool"][]
          tracking_expires_at?: string | null
          tracking_token_hash?: string | null
          tracking_token_version?: number
          tracking_viewed_at?: string | null
          updated_at?: string
          url?: string | null
        }
        Update: {
          board_only?: boolean
          budget_max?: number | null
          budget_min?: number | null
          client_id?: string | null
          cover_url?: string | null
          created_at?: string
          description?: string
          due_at?: string | null
          folder_id?: string | null
          glyph?: Database["public"]["Enums"]["project_glyph"]
          hue?: Database["public"]["Enums"]["palette_hue"]
          id?: string
          logo_url?: string | null
          name?: string
          organization_id?: string
          owner_id?: string | null
          progress?: number
          reference?: string
          service_line?: never
          slug?: string
          started_at?: string
          status?: Database["public"]["Enums"]["project_status"]
          tags?: string[]
          tools?: Database["public"]["Enums"]["project_tool"][]
          tracking_expires_at?: string | null
          tracking_token_hash?: string | null
          tracking_token_version?: number
          tracking_viewed_at?: string | null
          updated_at?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "projects_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "client_balances"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "projects_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "project_folders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_lines: {
        Row: {
          catalog_item_id: string | null
          courtesy: Database["public"]["Enums"]["quote_courtesy"]
          created_at: string
          description: string
          id: string
          name: string
          organization_id: string
          position: number
          quantity: number
          quote_id: string
          unit: Database["public"]["Enums"]["catalog_unit"]
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          catalog_item_id?: string | null
          courtesy?: Database["public"]["Enums"]["quote_courtesy"]
          created_at?: string
          description?: string
          id?: string
          name: string
          organization_id: string
          position?: number
          quantity?: number
          quote_id: string
          unit?: Database["public"]["Enums"]["catalog_unit"]
          unit_price: number
        }
        Update: {
          catalog_item_id?: string | null
          courtesy?: Database["public"]["Enums"]["quote_courtesy"]
          created_at?: string
          description?: string
          id?: string
          name?: string
          organization_id?: string
          position?: number
          quantity?: number
          quote_id?: string
          unit?: Database["public"]["Enums"]["catalog_unit"]
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "quote_lines_catalog_item_id_fkey"
            columns: ["catalog_item_id"]
            isOneToOne: false
            referencedRelation: "catalog_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_lines_catalog_item_id_fkey"
            columns: ["catalog_item_id"]
            isOneToOne: false
            referencedRelation: "catalog_stock_levels"
            referencedColumns: ["catalog_item_id"]
          },
          {
            foreignKeyName: "quote_lines_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quote_lines_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      quotes: {
        Row: {
          cash_discount: number
          client_avatar_url: string | null
          client_city: string | null
          client_company: string | null
          client_email: string | null
          client_id: string | null
          client_name: string
          client_phone: string | null
          conversation_id: string | null
          created_at: string
          discount_kind: Database["public"]["Enums"]["discount_kind"] | null
          discount_value: number | null
          id: string
          installments: number
          issued_at: string
          layout: Database["public"]["Enums"]["quote_layout"]
          notes: string
          organization_id: string
          owner_id: string | null
          payment_methods: Database["public"]["Enums"]["payment_method"][]
          reference: string
          responded_at: string | null
          sent_at: string | null
          share_token_hash: string
          share_token_version: number
          status: Database["public"]["Enums"]["quote_status"]
          title: string
          updated_at: string
          valid_until: string | null
          viewed_at: string | null
        }
        ComputedFields: never
        Insert: {
          cash_discount?: number
          client_avatar_url?: string | null
          client_city?: string | null
          client_company?: string | null
          client_email?: string | null
          client_id?: string | null
          client_name: string
          client_phone?: string | null
          conversation_id?: string | null
          created_at?: string
          discount_kind?: Database["public"]["Enums"]["discount_kind"] | null
          discount_value?: number | null
          id?: string
          installments?: number
          issued_at?: string
          layout?: Database["public"]["Enums"]["quote_layout"]
          notes?: string
          organization_id: string
          owner_id?: string | null
          payment_methods?: Database["public"]["Enums"]["payment_method"][]
          reference?: string
          responded_at?: string | null
          sent_at?: string | null
          share_token_hash: string
          share_token_version?: number
          status?: Database["public"]["Enums"]["quote_status"]
          title: string
          updated_at?: string
          valid_until?: string | null
          viewed_at?: string | null
        }
        Update: {
          cash_discount?: number
          client_avatar_url?: string | null
          client_city?: string | null
          client_company?: string | null
          client_email?: string | null
          client_id?: string | null
          client_name?: string
          client_phone?: string | null
          conversation_id?: string | null
          created_at?: string
          discount_kind?: Database["public"]["Enums"]["discount_kind"] | null
          discount_value?: number | null
          id?: string
          installments?: number
          issued_at?: string
          layout?: Database["public"]["Enums"]["quote_layout"]
          notes?: string
          organization_id?: string
          owner_id?: string | null
          payment_methods?: Database["public"]["Enums"]["payment_method"][]
          reference?: string
          responded_at?: string | null
          sent_at?: string | null
          share_token_hash?: string
          share_token_version?: number
          status?: Database["public"]["Enums"]["quote_status"]
          title?: string
          updated_at?: string
          valid_until?: string | null
          viewed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quotes_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "client_balances"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "quotes_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "inbox_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      record_history: {
        Row: {
          action: Database["public"]["Enums"]["history_action"]
          actor_id: string | null
          at: string
          changes: NonNullable<Json>
          id: string
          organization_id: string
          record_id: string
          record_type: Database["public"]["Enums"]["record_kind"]
          summary: string
        }
        ComputedFields: never
        Insert: {
          action: Database["public"]["Enums"]["history_action"]
          actor_id?: string | null
          at?: string
          changes?: NonNullable<Json>
          id?: string
          organization_id: string
          record_id: string
          record_type: Database["public"]["Enums"]["record_kind"]
          summary: string
        }
        Update: {
          action?: Database["public"]["Enums"]["history_action"]
          actor_id?: string | null
          at?: string
          changes?: NonNullable<Json>
          id?: string
          organization_id?: string
          record_id?: string
          record_type?: Database["public"]["Enums"]["record_kind"]
          summary?: string
        }
        Relationships: [
          {
            foreignKeyName: "record_history_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      reference_counters: {
        Row: {
          kind: string
          organization_id: string
          value: number
          year: number
        }
        ComputedFields: never
        Insert: {
          kind: string
          organization_id: string
          value?: number
          year: number
        }
        Update: {
          kind?: string
          organization_id?: string
          value?: number
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "reference_counters_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_credit_note_lines: {
        Row: {
          credit_note_id: string
          id: string
          invoice_line_id: string
          organization_id: string
          quantity: number
        }
        ComputedFields: never
        Insert: {
          credit_note_id: string
          id?: string
          invoice_line_id: string
          organization_id: string
          quantity: number
        }
        Update: {
          credit_note_id?: string
          id?: string
          invoice_line_id?: string
          organization_id?: string
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "sales_credit_note_lines_credit_note_id_fkey"
            columns: ["credit_note_id"]
            isOneToOne: false
            referencedRelation: "sales_credit_notes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_credit_note_lines_invoice_line_id_fkey"
            columns: ["invoice_line_id"]
            isOneToOne: false
            referencedRelation: "sales_invoice_lines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_credit_note_lines_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_credit_notes: {
        Row: {
          amount: number
          client_id: string | null
          client_name: string
          created_at: string
          created_by: string | null
          id: string
          invoice_id: string
          issued_on: string
          organization_id: string
          reason: string
          reference: string
          return_stock: boolean
        }
        ComputedFields: never
        Insert: {
          amount: number
          client_id?: string | null
          client_name: string
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_id: string
          issued_on: string
          organization_id: string
          reason: string
          reference?: string
          return_stock?: boolean
        }
        Update: {
          amount?: number
          client_id?: string | null
          client_name?: string
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_id?: string
          issued_on?: string
          organization_id?: string
          reason?: string
          reference?: string
          return_stock?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "sales_credit_notes_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "client_balances"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "sales_credit_notes_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_credit_notes_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "sales_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_credit_notes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_deliveries: {
        Row: {
          cancelled_at: string | null
          created_at: string
          created_by: string | null
          delivered_on: string
          id: string
          note: string
          order_id: string
          organization_id: string
          reference: string
        }
        ComputedFields: never
        Insert: {
          cancelled_at?: string | null
          created_at?: string
          created_by?: string | null
          delivered_on: string
          id?: string
          note?: string
          order_id: string
          organization_id: string
          reference?: string
        }
        Update: {
          cancelled_at?: string | null
          created_at?: string
          created_by?: string | null
          delivered_on?: string
          id?: string
          note?: string
          order_id?: string
          organization_id?: string
          reference?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_deliveries_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "sales_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_deliveries_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_delivery_lines: {
        Row: {
          delivery_id: string
          id: string
          order_line_id: string
          organization_id: string
          quantity: number
        }
        ComputedFields: never
        Insert: {
          delivery_id: string
          id?: string
          order_line_id: string
          organization_id: string
          quantity: number
        }
        Update: {
          delivery_id?: string
          id?: string
          order_line_id?: string
          organization_id?: string
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "sales_delivery_lines_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "sales_deliveries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_delivery_lines_order_line_id_fkey"
            columns: ["order_line_id"]
            isOneToOne: false
            referencedRelation: "sales_order_lines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_delivery_lines_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_invoice_lines: {
        Row: {
          catalog_item_id: string | null
          credited_quantity: number
          description: string
          id: string
          invoice_id: string
          item_kind: Database["public"]["Enums"]["catalog_kind"] | null
          moved_stock: boolean
          name: string
          order_line_id: string | null
          organization_id: string
          position: number
          quantity: number
          track_stock: boolean
          unit: Database["public"]["Enums"]["catalog_unit"]
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          catalog_item_id?: string | null
          credited_quantity?: number
          description?: string
          id?: string
          invoice_id: string
          item_kind?: never
          moved_stock?: boolean
          name: string
          order_line_id?: string | null
          organization_id: string
          position?: number
          quantity: number
          track_stock?: boolean
          unit?: Database["public"]["Enums"]["catalog_unit"]
          unit_price: number
        }
        Update: {
          catalog_item_id?: string | null
          credited_quantity?: number
          description?: string
          id?: string
          invoice_id?: string
          item_kind?: never
          moved_stock?: boolean
          name?: string
          order_line_id?: string | null
          organization_id?: string
          position?: number
          quantity?: number
          track_stock?: boolean
          unit?: Database["public"]["Enums"]["catalog_unit"]
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "sales_invoice_lines_catalog_item_id_fkey"
            columns: ["catalog_item_id"]
            isOneToOne: false
            referencedRelation: "catalog_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_invoice_lines_catalog_item_id_fkey"
            columns: ["catalog_item_id"]
            isOneToOne: false
            referencedRelation: "catalog_stock_levels"
            referencedColumns: ["catalog_item_id"]
          },
          {
            foreignKeyName: "sales_invoice_lines_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "sales_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_invoice_lines_order_line_id_fkey"
            columns: ["order_line_id"]
            isOneToOne: false
            referencedRelation: "sales_order_lines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_invoice_lines_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_invoices: {
        Row: {
          access_key: string | null
          authorized_at: string | null
          cancel_reason: string | null
          cancelled_at: string | null
          client_avatar_url: string | null
          client_company: string | null
          client_document: string | null
          client_email: string | null
          client_id: string | null
          client_name: string
          created_at: string
          created_by: string | null
          discount: number
          first_due_date: string
          fiscal_number: string | null
          fiscal_series: string | null
          id: string
          installments: number
          issued_on: string
          kind: Database["public"]["Enums"]["sales_invoice_kind"]
          notes: string
          order_id: string | null
          organization_id: string
          owner_id: string | null
          payment_method: Database["public"]["Enums"]["payment_method"]
          pdf_url: string | null
          protocol: string | null
          provider: string | null
          provider_reference: string | null
          reference: string
          rejection_reason: string | null
          status: Database["public"]["Enums"]["sales_invoice_status"]
          subtotal: number
          title: string
          total: number
          updated_at: string
          verification_code: string | null
          xml_url: string | null
        }
        ComputedFields: never
        Insert: {
          access_key?: string | null
          authorized_at?: string | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          client_avatar_url?: string | null
          client_company?: string | null
          client_document?: string | null
          client_email?: string | null
          client_id?: string | null
          client_name: string
          created_at?: string
          created_by?: string | null
          discount?: number
          first_due_date: string
          fiscal_number?: string | null
          fiscal_series?: string | null
          id?: string
          installments?: number
          issued_on: string
          kind: Database["public"]["Enums"]["sales_invoice_kind"]
          notes?: string
          order_id?: string | null
          organization_id: string
          owner_id?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"]
          pdf_url?: string | null
          protocol?: string | null
          provider?: string | null
          provider_reference?: string | null
          reference?: string
          rejection_reason?: string | null
          status?: Database["public"]["Enums"]["sales_invoice_status"]
          subtotal: number
          title: string
          total: number
          updated_at?: string
          verification_code?: string | null
          xml_url?: string | null
        }
        Update: {
          access_key?: string | null
          authorized_at?: string | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          client_avatar_url?: string | null
          client_company?: string | null
          client_document?: string | null
          client_email?: string | null
          client_id?: string | null
          client_name?: string
          created_at?: string
          created_by?: string | null
          discount?: number
          first_due_date?: string
          fiscal_number?: string | null
          fiscal_series?: string | null
          id?: string
          installments?: number
          issued_on?: string
          kind?: Database["public"]["Enums"]["sales_invoice_kind"]
          notes?: string
          order_id?: string | null
          organization_id?: string
          owner_id?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"]
          pdf_url?: string | null
          protocol?: string | null
          provider?: string | null
          provider_reference?: string | null
          reference?: string
          rejection_reason?: string | null
          status?: Database["public"]["Enums"]["sales_invoice_status"]
          subtotal?: number
          title?: string
          total?: number
          updated_at?: string
          verification_code?: string | null
          xml_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sales_invoices_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "client_balances"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "sales_invoices_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_invoices_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "sales_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_invoices_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_order_lines: {
        Row: {
          catalog_item_id: string | null
          created_at: string
          delivered_quantity: number
          description: string
          id: string
          invoiced_quantity: number
          item_kind: Database["public"]["Enums"]["catalog_kind"] | null
          name: string
          order_id: string
          organization_id: string
          position: number
          quantity: number
          track_stock: boolean
          unit: Database["public"]["Enums"]["catalog_unit"]
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          catalog_item_id?: string | null
          created_at?: string
          delivered_quantity?: number
          description?: string
          id?: string
          invoiced_quantity?: number
          item_kind?: never
          name: string
          order_id: string
          organization_id: string
          position?: number
          quantity: number
          track_stock?: boolean
          unit?: Database["public"]["Enums"]["catalog_unit"]
          unit_price: number
        }
        Update: {
          catalog_item_id?: string | null
          created_at?: string
          delivered_quantity?: number
          description?: string
          id?: string
          invoiced_quantity?: number
          item_kind?: never
          name?: string
          order_id?: string
          organization_id?: string
          position?: number
          quantity?: number
          track_stock?: boolean
          unit?: Database["public"]["Enums"]["catalog_unit"]
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "sales_order_lines_catalog_item_id_fkey"
            columns: ["catalog_item_id"]
            isOneToOne: false
            referencedRelation: "catalog_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_order_lines_catalog_item_id_fkey"
            columns: ["catalog_item_id"]
            isOneToOne: false
            referencedRelation: "catalog_stock_levels"
            referencedColumns: ["catalog_item_id"]
          },
          {
            foreignKeyName: "sales_order_lines_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "sales_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_order_lines_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_orders: {
        Row: {
          cancel_reason: string | null
          cancelled_at: string | null
          client_avatar_url: string | null
          client_company: string | null
          client_document: string | null
          client_email: string | null
          client_id: string | null
          client_name: string
          closed_at: string | null
          created_at: string
          created_by: string | null
          delivery_date: string | null
          discount: number
          id: string
          installments: number
          issued_on: string
          notes: string
          organization_id: string
          owner_id: string | null
          payment_method: Database["public"]["Enums"]["payment_method"]
          production_started_at: string | null
          quote_id: string | null
          reference: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cancel_reason?: string | null
          cancelled_at?: string | null
          client_avatar_url?: string | null
          client_company?: string | null
          client_document?: string | null
          client_email?: string | null
          client_id?: string | null
          client_name: string
          closed_at?: string | null
          created_at?: string
          created_by?: string | null
          delivery_date?: string | null
          discount?: number
          id?: string
          installments?: number
          issued_on?: string
          notes?: string
          organization_id: string
          owner_id?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"]
          production_started_at?: string | null
          quote_id?: string | null
          reference?: string
          title: string
          updated_at?: string
        }
        Update: {
          cancel_reason?: string | null
          cancelled_at?: string | null
          client_avatar_url?: string | null
          client_company?: string | null
          client_document?: string | null
          client_email?: string | null
          client_id?: string | null
          client_name?: string
          closed_at?: string | null
          created_at?: string
          created_by?: string | null
          delivery_date?: string | null
          discount?: number
          id?: string
          installments?: number
          issued_on?: string
          notes?: string
          organization_id?: string
          owner_id?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"]
          production_started_at?: string | null
          quote_id?: string | null
          reference?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_orders_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "client_balances"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "sales_orders_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_orders_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_orders_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_movements: {
        Row: {
          catalog_item_id: string
          created_at: string
          created_by: string | null
          credit_note_id: string | null
          delivery_id: string | null
          document_number: string | null
          id: string
          invoice_id: string | null
          kind: Database["public"]["Enums"]["stock_movement_kind"]
          note: string
          organization_id: string
          quantity: number
          reason: Database["public"]["Enums"]["stock_reason"] | null
          supplier_id: string | null
          unit_cost: number | null
        }
        ComputedFields: never
        Insert: {
          catalog_item_id: string
          created_at?: string
          created_by?: string | null
          credit_note_id?: string | null
          delivery_id?: string | null
          document_number?: string | null
          id?: string
          invoice_id?: string | null
          kind: Database["public"]["Enums"]["stock_movement_kind"]
          note?: string
          organization_id: string
          quantity: number
          reason?: Database["public"]["Enums"]["stock_reason"] | null
          supplier_id?: string | null
          unit_cost?: number | null
        }
        Update: {
          catalog_item_id?: string
          created_at?: string
          created_by?: string | null
          credit_note_id?: string | null
          delivery_id?: string | null
          document_number?: string | null
          id?: string
          invoice_id?: string | null
          kind?: Database["public"]["Enums"]["stock_movement_kind"]
          note?: string
          organization_id?: string
          quantity?: number
          reason?: Database["public"]["Enums"]["stock_reason"] | null
          supplier_id?: string | null
          unit_cost?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "stock_movements_catalog_item_id_fkey"
            columns: ["catalog_item_id"]
            isOneToOne: false
            referencedRelation: "catalog_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_catalog_item_id_fkey"
            columns: ["catalog_item_id"]
            isOneToOne: false
            referencedRelation: "catalog_stock_levels"
            referencedColumns: ["catalog_item_id"]
          },
          {
            foreignKeyName: "stock_movements_credit_note_id_fkey"
            columns: ["credit_note_id"]
            isOneToOne: false
            referencedRelation: "sales_credit_notes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "sales_deliveries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "sales_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_movements_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "client_balances"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "stock_movements_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      subtasks: {
        Row: {
          assignee_id: string | null
          created_at: string
          done: boolean
          due_date: string | null
          id: string
          organization_id: string
          position: number
          priority: Database["public"]["Enums"]["task_priority"] | null
          task_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          assignee_id?: string | null
          created_at?: string
          done?: boolean
          due_date?: string | null
          id?: string
          organization_id: string
          position?: number
          priority?: Database["public"]["Enums"]["task_priority"] | null
          task_id: string
          title: string
        }
        Update: {
          assignee_id?: string | null
          created_at?: string
          done?: boolean
          due_date?: string | null
          id?: string
          organization_id?: string
          position?: number
          priority?: Database["public"]["Enums"]["task_priority"] | null
          task_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "subtasks_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subtasks_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_access: {
        Row: {
          created_at: string
          created_by: string | null
          folder_id: string | null
          id: string
          organization_id: string
          project_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          folder_id?: string | null
          id?: string
          organization_id: string
          project_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          folder_id?: string | null
          id?: string
          organization_id?: string
          project_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_access_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "project_folders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_access_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_access_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      task_attachments: {
        Row: {
          created_at: string
          event_id: string | null
          id: string
          label: string | null
          name: string
          organization_id: string
          size_bytes: number | null
          task_id: string
          type: Database["public"]["Enums"]["task_attachment_type"]
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id?: string | null
          id?: string
          label?: string | null
          name: string
          organization_id: string
          size_bytes?: number | null
          task_id: string
          type: Database["public"]["Enums"]["task_attachment_type"]
          url: string
        }
        Update: {
          created_at?: string
          event_id?: string | null
          id?: string
          label?: string | null
          name?: string
          organization_id?: string
          size_bytes?: number | null
          task_id?: string
          type?: Database["public"]["Enums"]["task_attachment_type"]
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_attachments_event_fk"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "task_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_attachments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_attachments_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_events: {
        Row: {
          action: string
          actor_id: string | null
          at: string
          audio_seconds: number | null
          audio_url: string | null
          id: string
          kind: Database["public"]["Enums"]["task_event_kind"]
          mentions: NonNullable<Json>
          organization_id: string
          task_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          at?: string
          audio_seconds?: number | null
          audio_url?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["task_event_kind"]
          mentions?: NonNullable<Json>
          organization_id: string
          task_id: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          at?: string
          audio_seconds?: number | null
          audio_url?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["task_event_kind"]
          mentions?: NonNullable<Json>
          organization_id?: string
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_events_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_events_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_links: {
        Row: {
          client_id: string | null
          contract_id: string | null
          created_at: string
          id: string
          linked_project_id: string | null
          organization_id: string
          position: number
          quote_id: string | null
          task_id: string
        }
        ComputedFields: never
        Insert: {
          client_id?: string | null
          contract_id?: string | null
          created_at?: string
          id?: string
          linked_project_id?: string | null
          organization_id: string
          position?: number
          quote_id?: string | null
          task_id: string
        }
        Update: {
          client_id?: string | null
          contract_id?: string | null
          created_at?: string
          id?: string
          linked_project_id?: string | null
          organization_id?: string
          position?: number
          quote_id?: string | null
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_links_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "client_balances"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "task_links_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_links_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_links_linked_project_id_fkey"
            columns: ["linked_project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_links_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_links_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_links_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_people: {
        Row: {
          created_at: string
          organization_id: string
          task_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          organization_id: string
          task_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          organization_id?: string
          task_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_people_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_people_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_stages: {
        Row: {
          created_at: string
          glyph: Database["public"]["Enums"]["task_stage_glyph"]
          hue: Database["public"]["Enums"]["palette_hue"]
          id: string
          kind: Database["public"]["Enums"]["task_stage_kind"]
          name: string
          organization_id: string
          position: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          glyph?: Database["public"]["Enums"]["task_stage_glyph"]
          hue?: Database["public"]["Enums"]["palette_hue"]
          id?: string
          kind?: Database["public"]["Enums"]["task_stage_kind"]
          name: string
          organization_id: string
          position?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          glyph?: Database["public"]["Enums"]["task_stage_glyph"]
          hue?: Database["public"]["Enums"]["palette_hue"]
          id?: string
          kind?: Database["public"]["Enums"]["task_stage_kind"]
          name?: string
          organization_id?: string
          position?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_stages_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          alert: string | null
          created_at: string
          description: string
          description_doc: Json | null
          due_date: string
          estimate_minutes: number | null
          id: string
          organization_id: string
          owner_id: string | null
          position: number
          priority: Database["public"]["Enums"]["task_priority"]
          project_id: string | null
          reference: string
          stage_id: string
          start_date: string | null
          tags: string[]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alert?: string | null
          created_at?: string
          description?: string
          description_doc?: Json | null
          due_date: string
          estimate_minutes?: number | null
          id?: string
          organization_id: string
          owner_id?: string | null
          position?: number
          priority?: Database["public"]["Enums"]["task_priority"]
          project_id?: string | null
          reference?: string
          stage_id: string
          start_date?: string | null
          tags?: string[]
          title: string
          updated_at?: string
        }
        Update: {
          alert?: string | null
          created_at?: string
          description?: string
          description_doc?: Json | null
          due_date?: string
          estimate_minutes?: number | null
          id?: string
          organization_id?: string
          owner_id?: string | null
          position?: number
          priority?: Database["public"]["Enums"]["task_priority"]
          project_id?: string | null
          reference?: string
          stage_id?: string
          start_date?: string | null
          tags?: string[]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_stage_id_fkey"
            columns: ["stage_id"]
            isOneToOne: false
            referencedRelation: "task_stages"
            referencedColumns: ["id"]
          },
        ]
      }
      time_entries: {
        Row: {
          created_at: string
          duration_seconds: number | null
          id: string
          note: string
          organization_id: string
          project_id: string | null
          started_at: string
          stopped_at: string | null
          task_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_seconds?: number | null
          id?: string
          note?: string
          organization_id: string
          project_id?: string | null
          started_at?: string
          stopped_at?: string | null
          task_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          duration_seconds?: number | null
          id?: string
          note?: string
          organization_id?: string
          project_id?: string | null
          started_at?: string
          stopped_at?: string | null
          task_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "time_entries_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entries_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entries_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          account_id: string
          amount: number
          category_id: string | null
          charge_id: string | null
          created_at: string
          created_by: string | null
          date: string
          description: string
          id: string
          kind: Database["public"]["Enums"]["transaction_kind"]
          method_label: string | null
          method_type: Database["public"]["Enums"]["payment_method"] | null
          organization_id: string
          origin: Database["public"]["Enums"]["transaction_origin"]
          receipt_id: string | null
          reference: string
          status: Database["public"]["Enums"]["transaction_status"]
          time: string | null
          title: string
          transfer_id: string | null
          updated_at: string
          visual_avatar_url: string | null
          visual_name: string | null
          visual_type: Database["public"]["Enums"]["transaction_visual"] | null
        }
        ComputedFields: never
        Insert: {
          account_id: string
          amount: number
          category_id?: string | null
          charge_id?: string | null
          created_at?: string
          created_by?: string | null
          date: string
          description?: string
          id?: string
          kind: Database["public"]["Enums"]["transaction_kind"]
          method_label?: string | null
          method_type?: Database["public"]["Enums"]["payment_method"] | null
          organization_id: string
          origin?: Database["public"]["Enums"]["transaction_origin"]
          receipt_id?: string | null
          reference?: string
          status?: Database["public"]["Enums"]["transaction_status"]
          time?: string | null
          title: string
          transfer_id?: string | null
          updated_at?: string
          visual_avatar_url?: string | null
          visual_name?: string | null
          visual_type?: Database["public"]["Enums"]["transaction_visual"] | null
        }
        Update: {
          account_id?: string
          amount?: number
          category_id?: string | null
          charge_id?: string | null
          created_at?: string
          created_by?: string | null
          date?: string
          description?: string
          id?: string
          kind?: Database["public"]["Enums"]["transaction_kind"]
          method_label?: string | null
          method_type?: Database["public"]["Enums"]["payment_method"] | null
          organization_id?: string
          origin?: Database["public"]["Enums"]["transaction_origin"]
          receipt_id?: string | null
          reference?: string
          status?: Database["public"]["Enums"]["transaction_status"]
          time?: string | null
          title?: string
          transfer_id?: string | null
          updated_at?: string
          visual_avatar_url?: string | null
          visual_name?: string | null
          visual_type?: Database["public"]["Enums"]["transaction_visual"] | null
        }
        Relationships: [
          {
            foreignKeyName: "transactions_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "finance_account_balances"
            referencedColumns: ["account_id"]
          },
          {
            foreignKeyName: "transactions_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "finance_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "finance_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_charge_id_fkey"
            columns: ["charge_id"]
            isOneToOne: false
            referencedRelation: "charges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_receipt_id_fkey"
            columns: ["receipt_id"]
            isOneToOne: false
            referencedRelation: "finance_receipts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_transfer_id_fkey"
            columns: ["transfer_id"]
            isOneToOne: false
            referencedRelation: "finance_transfers"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_deliveries: {
        Row: {
          attempts: number
          created_at: string
          delivered_at: string | null
          duration_ms: number | null
          endpoint_id: string
          error: string | null
          event: string
          event_id: string
          id: string
          organization_id: string
          payload: NonNullable<Json>
          redelivery_of: string | null
          response_excerpt: string | null
          response_status: number | null
          status: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          delivered_at?: string | null
          duration_ms?: number | null
          endpoint_id: string
          error?: string | null
          event: string
          event_id: string
          id?: string
          organization_id: string
          payload: NonNullable<Json>
          redelivery_of?: string | null
          response_excerpt?: string | null
          response_status?: number | null
          status?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          delivered_at?: string | null
          duration_ms?: number | null
          endpoint_id?: string
          error?: string | null
          event?: string
          event_id?: string
          id?: string
          organization_id?: string
          payload?: NonNullable<Json>
          redelivery_of?: string | null
          response_excerpt?: string | null
          response_status?: number | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "webhook_deliveries_endpoint_id_fkey"
            columns: ["endpoint_id"]
            isOneToOne: false
            referencedRelation: "webhook_endpoints"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "webhook_deliveries_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "webhook_deliveries_redelivery_of_fkey"
            columns: ["redelivery_of"]
            isOneToOne: false
            referencedRelation: "webhook_deliveries"
            referencedColumns: ["id"]
          },
        ]
      }
      webhook_endpoints: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          description: string
          events: string[]
          id: string
          organization_id: string
          secret_rotated_at: string | null
          secret_version: number
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          description?: string
          events: string[]
          id?: string
          organization_id: string
          secret_rotated_at?: string | null
          secret_version?: number
          updated_at?: string
          url: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          description?: string
          events?: string[]
          id?: string
          organization_id?: string
          secret_rotated_at?: string | null
          secret_version?: number
          updated_at?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "webhook_endpoints_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_broadcast_recipients: {
        Row: {
          broadcast_id: string
          client_id: string | null
          error: string | null
          id: string
          message_id: string | null
          name: string
          organization_id: string
          phone: string
          sent_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          broadcast_id: string
          client_id?: string | null
          error?: string | null
          id?: string
          message_id?: string | null
          name?: string
          organization_id: string
          phone: string
          sent_at?: string | null
          status?: string
        }
        Update: {
          broadcast_id?: string
          client_id?: string | null
          error?: string | null
          id?: string
          message_id?: string | null
          name?: string
          organization_id?: string
          phone?: string
          sent_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_broadcast_recipients_broadcast_id_fkey"
            columns: ["broadcast_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_broadcasts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_broadcast_recipients_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "client_balances"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "whatsapp_broadcast_recipients_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_broadcast_recipients_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "inbox_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_broadcast_recipients_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_broadcasts: {
        Row: {
          created_at: string
          created_by: string | null
          finished_at: string | null
          id: string
          name: string
          organization_id: string
          reference: string
          segment_id: string | null
          segment_name: string
          started_at: string
          status: string
          template_body: string
          template_id: string | null
          template_language: string
          template_name: string
          total: number
          variables: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          finished_at?: string | null
          id?: string
          name: string
          organization_id: string
          reference?: string
          segment_id?: string | null
          segment_name?: string
          started_at?: string
          status?: string
          template_body: string
          template_id?: string | null
          template_language: string
          template_name: string
          total?: number
          variables?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          created_by?: string | null
          finished_at?: string | null
          id?: string
          name?: string
          organization_id?: string
          reference?: string
          segment_id?: string | null
          segment_name?: string
          started_at?: string
          status?: string
          template_body?: string
          template_id?: string | null
          template_language?: string
          template_name?: string
          total?: number
          variables?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_broadcasts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_broadcasts_segment_id_fkey"
            columns: ["segment_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_segments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_broadcasts_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_segments: {
        Row: {
          created_at: string
          created_by: string | null
          description: string
          id: string
          name: string
          organization_id: string
          rules: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          name: string
          organization_id: string
          rules?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          name?: string
          organization_id?: string
          rules?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_segments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_templates: {
        Row: {
          body: string
          buttons: NonNullable<Json>
          category: string
          created_at: string
          created_by: string | null
          examples: string[]
          footer: string | null
          header_text: string | null
          id: string
          language: string
          meta_id: string | null
          name: string
          organization_id: string
          rejection_reason: string | null
          status: string
          synced_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          buttons?: NonNullable<Json>
          category: string
          created_at?: string
          created_by?: string | null
          examples?: string[]
          footer?: string | null
          header_text?: string | null
          id?: string
          language?: string
          meta_id?: string | null
          name: string
          organization_id: string
          rejection_reason?: string | null
          status?: string
          synced_at?: string | null
          updated_at?: string
        }
        Update: {
          body?: string
          buttons?: NonNullable<Json>
          category?: string
          created_at?: string
          created_by?: string | null
          examples?: string[]
          footer?: string | null
          header_text?: string | null
          id?: string
          language?: string
          meta_id?: string | null
          name?: string
          organization_id?: string
          rejection_reason?: string | null
          status?: string
          synced_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_templates_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      catalog_stock_levels: {
        Row: {
          catalog_item_id: string | null
          committed: number | null
          on_hand: number | null
          organization_id: string | null
          stock_minimum: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "catalog_items_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      client_balances: {
        Row: {
          avatar_url: string | null
          client_id: string | null
          company: string | null
          credit: number | null
          credit_limit: number | null
          name: string | null
          organization_id: string | null
          overdue: number | null
          receivable: number | null
          to_invoice: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "clients_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      client_credit_balances: {
        Row: {
          balance: number | null
          client_id: string | null
          organization_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "client_credits_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "client_balances"
            referencedColumns: ["client_id"]
          },
          {
            foreignKeyName: "client_credits_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_credits_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      finance_account_balances: {
        Row: {
          account_id: string | null
          balance: number | null
          organization_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "finance_accounts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_campaign_stats: {
        Row: {
          bounces: number | null
          campaign_id: string | null
          clicks: number | null
          delivered: number | null
          failed: number | null
          opens: number | null
          organization_id: string | null
          pending: number | null
          recipients: number | null
          spam: number | null
          unsubscribes: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "marketing_campaign_recipients_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "marketing_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_campaign_recipients_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_broadcast_stats: {
        Row: {
          broadcast_id: string | null
          delivered: number | null
          failed: number | null
          organization_id: string | null
          pending: number | null
          read: number | null
          sent: number | null
          total: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "whatsapp_broadcast_recipients_broadcast_id_fkey"
            columns: ["broadcast_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_broadcasts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_broadcast_recipients_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      accept_invite: { Args: { p_token: string }; Returns: string }
      add_approval_comment: {
        Args: {
          p_author_name: string
          p_body: string
          p_token_hash: string
          p_version_id: string
        }
        Returns: Json
      }
      adjust_finance_account: {
        Args: {
          p_account_id: string
          p_balance: number
          p_date: string
          p_note?: string
          p_organization_id: string
        }
        Returns: undefined
      }
      approval_by_token: { Args: { p_token_hash: string }; Returns: Json }
      assert_credit_limit: {
        Args: { p_client_id: string; p_extra: number; p_ignore_order?: string }
        Returns: undefined
      }
      attach_billing_customer: {
        Args: { p_organization_id: string; p_stripe_customer_id: string }
        Returns: string
      }
      attach_task_board: {
        Args: { p_board: string; p_project: string }
        Returns: undefined
      }
      can_manage_billing: {
        Args: { p_organization_id: string }
        Returns: boolean
      }
      can_manage_logo: { Args: { p_name: string }; Returns: boolean }
      can_manage_org_file: { Args: { p_name: string }; Returns: boolean }
      can_manage_task_file: { Args: { p_name: string }; Returns: boolean }
      can_write: { Args: { p_organization_id: string }; Returns: boolean }
      can_write_own: { Args: Record<PropertyKey, never>; Returns: boolean }
      can_write_task: { Args: { p_task_id: string }; Returns: boolean }
      can_write_task_board: { Args: { p_project_id: string }; Returns: boolean }
      cancel_finance_receipt: {
        Args: {
          p_organization_id: string
          p_reason: string
          p_receipt_id: string
        }
        Returns: undefined
      }
      cancel_sales_delivery: {
        Args: { p_delivery_id: string; p_organization_id: string }
        Returns: undefined
      }
      cancel_sales_invoice: {
        Args: {
          p_invoice_id: string
          p_organization_id: string
          p_reason: string
        }
        Returns: undefined
      }
      change_charge_payment: {
        Args: {
          p_account_id?: string
          p_charge_id: string
          p_installment_id?: string
          p_method?: Database["public"]["Enums"]["payment_method"]
          p_operation: string
          p_organization_id: string
          p_paid_on?: string
        }
        Returns: undefined
      }
      change_sales_order: {
        Args: {
          p_operation: string
          p_order_id: string
          p_organization_id: string
          p_reason?: string
        }
        Returns: undefined
      }
      charge_by_token: { Args: { p_token_hash: string }; Returns: Json }
      claim_daily_bonus: { Args: { p_points: number }; Returns: boolean }
      client_feedback_by_token: {
        Args: { p_token_hash: string }
        Returns: Json
      }
      client_profile_by_token: { Args: { p_token_hash: string }; Returns: Json }
      complete_onboarding: {
        Args: { p_organization_id: string }
        Returns: undefined
      }
      configure_funnel_stages: {
        Args: {
          p_funnel_id: string
          p_organization_id: string
          p_replacements?: Json
          p_stages: Json
        }
        Returns: undefined
      }
      consume_ai_credit: {
        Args: { p_amount?: number; p_organization_id: string }
        Returns: number
      }
      contract_by_party_token: { Args: { p_token_hash: string }; Returns: Json }
      create_finance_receipt: {
        Args: { p_organization_id: string; p_payload: Json }
        Returns: string
      }
      create_finance_transfer: {
        Args: {
          p_amount: number
          p_date: string
          p_from_account_id: string
          p_note?: string
          p_organization_id: string
          p_to_account_id: string
        }
        Returns: string
      }
      create_invite: {
        Args: {
          p_email: string
          p_name?: string
          p_organization_id: string
          p_role?: Database["public"]["Enums"]["member_role"]
        }
        Returns: string
      }
      create_sales_credit_note: {
        Args: { p_organization_id: string; p_payload: Json }
        Returns: string
      }
      create_sales_delivery: {
        Args: {
          p_delivered_on: string
          p_lines: Json
          p_note?: string
          p_order_id: string
          p_organization_id: string
        }
        Returns: string
      }
      create_sales_invoice: {
        Args: {
          p_charge_id: string
          p_organization_id: string
          p_payload: Json
          p_token_hash: string
        }
        Returns: string
      }
      create_sales_order_from_quote: {
        Args: { p_organization_id: string; p_quote_id: string }
        Returns: string
      }
      crm_stage_kind: { Args: { p_stage: string }; Returns: string }
      current_org: { Args: Record<PropertyKey, never>; Returns: string }
      current_plan: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["billing_plan"]
      }
      delete_task_stage: {
        Args: { p_id: string; p_move_to?: string }
        Returns: undefined
      }
      enqueue_nps_sends: {
        Args: { p_event: string; p_project_id: string }
        Returns: number
      }
      finance_account_balance: {
        Args: { p_account_id: string }
        Returns: number
      }
      gamification_summary: {
        Args: Record<PropertyKey, never>
        Returns: {
          bonus_claimed_today: boolean
          daily_points: number
          points: number
          rank: number
          since: string
        }[]
      }
      goals_progress: {
        Args: { p_from: string; p_organization_id: string; p_to: string }
        Returns: {
          approved_quotes: number
          new_clients: number
          revenue: number
        }[]
      }
      has_role: {
        Args: {
          p_organization_id: string
          p_roles: Database["public"]["Enums"]["member_role"][]
        }
        Returns: boolean
      }
      intake_form_by_token: { Args: { p_token_hash: string }; Returns: Json }
      is_any_member: { Args: { p_organization_id: string }; Returns: boolean }
      is_member: { Args: { p_organization_id: string }; Returns: boolean }
      log_record_event: {
        Args: {
          p_action: Database["public"]["Enums"]["history_action"]
          p_changes?: Json
          p_organization_id: string
          p_record_id: string
          p_record_type: Database["public"]["Enums"]["record_kind"]
          p_summary: string
        }
        Returns: string
      }
      mark_charge_viewed: { Args: { p_token_hash: string }; Returns: undefined }
      mark_contract_party_viewed: {
        Args: { p_token_hash: string }
        Returns: undefined
      }
      mark_project_tracking_viewed: {
        Args: { p_token_hash: string }
        Returns: undefined
      }
      mark_quote_viewed: { Args: { p_token_hash: string }; Returns: undefined }
      member_goals_progress: {
        Args: { p_from: string; p_organization_id: string; p_to: string }
        Returns: {
          approved_quotes: number
          new_clients: number
          revenue: number
          user_id: string
        }[]
      }
      member_sales_progress: {
        Args: { p_from: string; p_organization_id: string; p_to: string }
        Returns: {
          net_sales: number
          user_id: string
        }[]
      }
      mfa_satisfied: { Args: Record<PropertyKey, never>; Returns: boolean }
      move_stock: {
        Args: {
          p_credit_note_id?: string
          p_delivery_id?: string
          p_invoice_id?: string
          p_item_id: string
          p_kind: Database["public"]["Enums"]["stock_movement_kind"]
          p_note?: string
          p_organization_id: string
          p_quantity: number
        }
        Returns: undefined
      }
      next_reference: {
        Args: { p_kind: string; p_organization_id: string; p_prefix: string }
        Returns: string
      }
      notify_member: {
        Args: {
          p_action_href?: string
          p_action_label?: string
          p_actor_avatar_url?: string
          p_actor_name?: string
          p_description?: string
          p_kind: Database["public"]["Enums"]["notification_kind"]
          p_organization_id: string
          p_title: string
          p_user_id: string
        }
        Returns: string
      }
      nps_after_quiet: {
        Args: { p_at: string; p_from: string; p_to: string }
        Returns: string
      }
      opportunity_open_counts: {
        Args: { p_organization_id: string }
        Returns: {
          funnel_id: string
          total: number
        }[]
      }
      organization_plan: {
        Args: { p_organization_id: string }
        Returns: Database["public"]["Enums"]["billing_plan"]
      }
      organization_plans: {
        Args: { p_organization_ids: string[] }
        Returns: {
          organization_id: string
          plan: Database["public"]["Enums"]["billing_plan"]
        }[]
      }
      plan_allows: {
        Args: { p_feature_key: string; p_organization_id: string }
        Returns: boolean
      }
      plan_at_least: {
        Args: {
          p_organization_id: string
          p_plan: Database["public"]["Enums"]["billing_plan"]
        }
        Returns: boolean
      }
      plan_feature_kind_of: {
        Args: { p_feature_key: string }
        Returns: Database["public"]["Enums"]["plan_feature_kind"]
      }
      plan_limit: {
        Args: { p_feature_key: string; p_organization_id: string }
        Returns: number
      }
      plan_tier: {
        Args: { p_plan: Database["public"]["Enums"]["billing_plan"] }
        Returns: number
      }
      plan_within_limit: {
        Args: {
          p_count: number
          p_feature_key: string
          p_organization_id: string
        }
        Returns: boolean
      }
      platform_unlocked: {
        Args: { p_organization_id: string }
        Returns: boolean
      }
      project_service_line: {
        Args: {
          p_name: string
          p_tags: string[]
          p_tools: Database["public"]["Enums"]["project_tool"][]
        }
        Returns: string
      }
      project_tracking_by_token: {
        Args: { p_token_hash: string }
        Returns: Json
      }
      public_portfolio: { Args: { p_slug: string }; Returns: Json }
      quote_by_token: { Args: { p_token_hash: string }; Returns: Json }
      reconcile_sales_invoice: {
        Args: {
          p_invoice_id: string
          p_organization_id: string
          p_payload: Json
        }
        Returns: undefined
      }
      record_access: { Args: { p_minutes?: number }; Returns: undefined }
      record_automation_run: {
        Args: {
          p_automation_id: string
          p_mode: Database["public"]["Enums"]["automation_run_mode"]
          p_status: Database["public"]["Enums"]["automation_run_status"]
          p_steps: Json
          p_trigger_label: string
        }
        Returns: string
      }
      register_stock_movement: {
        Args: { p_organization_id: string; p_payload: Json }
        Returns: string
      }
      reject_sales_invoice: {
        Args: {
          p_invoice_id: string
          p_organization_id: string
          p_reason: string
        }
        Returns: undefined
      }
      reorder_project_stages: {
        Args: { p_ids: string[]; p_project: string }
        Returns: undefined
      }
      reorder_task_stages: { Args: { p_ids: string[] }; Returns: undefined }
      report_installment_paid: {
        Args: { p_installment_id: string; p_token_hash: string }
        Returns: boolean
      }
      respond_quote: {
        Args: { p_approved: boolean; p_token_hash: string }
        Returns: boolean
      }
      sales_client: {
        Args: { p_client_id: string; p_organization_id: string }
        Returns: {
          about: string | null
          active: boolean
          avatar_url: string | null
          city: string | null
          company: string | null
          company_logo_url: string | null
          created_at: string
          created_by: string | null
          credit_limit: number | null
          document: string | null
          email: string | null
          favorite: boolean
          id: string
          kind: Database["public"]["Enums"]["client_kind"]
          name: string
          organization_id: string
          phone: string | null
          profile_requested_at: string | null
          profile_submitted_at: string | null
          profile_token_hash: string | null
          profile_token_version: number
          reference: string
          role: string | null
          tags: string[]
          updated_at: string
          website: string | null
        }
        SetofOptions: {
          from: "*"
          to: "clients"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      sales_money: { Args: { p_cents: number }; Returns: string }
      sales_today: { Args: Record<PropertyKey, never>; Returns: string }
      save_sales_order: {
        Args: {
          p_order_id?: string
          p_organization_id: string
          p_payload: Json
        }
        Returns: string
      }
      seed_finance_defaults: {
        Args: { p_organization: string }
        Returns: undefined
      }
      seed_task_stages: { Args: { p_organization: string }; Returns: undefined }
      set_calendar_event_people: {
        Args: { p_event_id: string; p_user_ids: string[] }
        Returns: undefined
      }
      set_current_org: {
        Args: { p_organization_id: string }
        Returns: undefined
      }
      set_organization_archived: {
        Args: { p_archived: boolean; p_organization_id: string }
        Returns: undefined
      }
      settle_installment: {
        Args: {
          p_amount: number
          p_credit_note_id: string
          p_discount: number
          p_installment_id: string
          p_interest: number
          p_label: string
          p_method: Database["public"]["Enums"]["payment_method"]
          p_organization_id: string
          p_paid_on: string
          p_receipt_id: string
          p_transaction_id: string
        }
        Returns: undefined
      }
      shares_org_with: { Args: { p_user_id: string }; Returns: boolean }
      sign_contract_party: {
        Args: { p_signature_url: string; p_token_hash: string }
        Returns: boolean
      }
      submit_approval_decision: {
        Args: {
          p_decision: Database["public"]["Enums"]["approval_decision_type"]
          p_feedback: string
          p_respondent_name: string
          p_token_hash: string
          p_version_id: string
        }
        Returns: Json
      }
      submit_client_feedback: {
        Args: {
          p_comment: string
          p_rating: number
          p_respondent_name: string
          p_token_hash: string
          p_would_recommend: boolean
        }
        Returns: Json
      }
      submit_client_profile: {
        Args: {
          p_city: string
          p_company: string
          p_document: string
          p_email: string
          p_name: string
          p_phone: string
          p_role: string
          p_token_hash: string
          p_website: string
        }
        Returns: string
      }
      submit_intake_form: {
        Args: { p_answers: Json; p_consent: boolean; p_token_hash: string }
        Returns: Json
      }
      submit_nps_response: {
        Args: {
          p_answers: Json
          p_comment: string
          p_email?: string
          p_name?: string
          p_score: number
          p_themes: string[]
          p_token_hash: string
        }
        Returns: Json
      }
      sync_subscription: {
        Args: {
          p_amount_cents?: number
          p_cancel_at_period_end: boolean
          p_canceled_at: string
          p_currency?: string
          p_current_period_end: string
          p_current_period_start: string
          p_cycle: Database["public"]["Enums"]["billing_cycle"]
          p_organization_id: string
          p_payment_brand?: string
          p_payment_last4?: string
          p_plan: Database["public"]["Enums"]["billing_plan"]
          p_status: Database["public"]["Enums"]["subscription_status"]
          p_stripe_customer_id: string
          p_stripe_price_id: string
          p_stripe_subscription_id: string
          p_trial_end: string
          p_trial_start: string
        }
        Returns: undefined
      }
      task_board_visible: { Args: { p_project_id: string }; Returns: boolean }
      task_folder_granted: { Args: { p_folder_id: string }; Returns: boolean }
      task_folder_visible: { Args: { p_folder_id: string }; Returns: boolean }
      task_open_counts: {
        Args: { p_organization_id: string }
        Returns: {
          project_id: string
          total: number
        }[]
      }
      task_visible: { Args: { p_task_id: string }; Returns: boolean }
      team_member_profiles: {
        Args: { p_organization_id: string }
        Returns: {
          bio: string
          cover_url: string
          links: Json
          location: string
          phone: string
          skills: string[]
          user_id: string
        }[]
      }
      team_members: {
        Args: { p_organization_id: string }
        Returns: {
          avatar_url: string
          created_at: string
          email: string
          headline: string
          last_sign_in_at: string
          name: string
          role: Database["public"]["Enums"]["member_role"]
          user_id: string
        }[]
      }
      text_array_ok: {
        Args: { p_max_items: number; p_max_length: number; p_values: string[] }
        Returns: boolean
      }
      text_len_ok: {
        Args: { p_max: number; p_min: number; p_value: string }
        Returns: boolean
      }
      trial_available: {
        Args: {
          p_organization_id: string
          p_plan: Database["public"]["Enums"]["billing_plan"]
        }
        Returns: boolean
      }
      undo_finance_transfer: {
        Args: { p_organization_id: string; p_transfer_id: string }
        Returns: undefined
      }
      unsubscribe_marketing_email: {
        Args: { p_token_hash: string }
        Returns: Json
      }
    }
    Enums: {
      ai_answer_state: "thinking" | "writing" | "done" | "stopped"
      ai_role: "person" | "assistant"
      approval_decision_type: "approved" | "changes_requested" | "rejected"
      approval_source_type: "url" | "images"
      approval_status:
        | "draft"
        | "pending"
        | "approved"
        | "changes_requested"
        | "rejected"
        | "closed"
      automation_run_mode: "event" | "test"
      automation_run_status: "ok" | "failed" | "waiting"
      automation_status: "active" | "paused" | "draft"
      billing_cycle: "monthly" | "yearly"
      billing_plan: "free" | "pro" | "alliance"
      calendar_event_kind:
        | "meeting"
        | "call"
        | "visit"
        | "delivery"
        | "task"
        | "reminder"
      calendar_event_status: "scheduled" | "done" | "canceled"
      catalog_kind: "product" | "service"
      catalog_unit:
        | "project"
        | "hour"
        | "month"
        | "unit"
        | "box"
        | "pack"
        | "kit"
        | "roll"
        | "meter"
        | "square_meter"
        | "kilogram"
      channel_kind: "whatsapp" | "instagram" | "messenger"
      charge_direction: "incoming" | "outgoing"
      charge_event_kind:
        | "created"
        | "sent"
        | "resent"
        | "viewed"
        | "reported"
        | "paid"
        | "reopened"
        | "cancelled"
      charge_recurrence: "none" | "monthly" | "quarterly" | "yearly"
      client_feedback_status: "pending" | "submitted" | "closed"
      client_kind: "customer" | "supplier" | "both"
      contract_event_kind:
        | "created"
        | "sent"
        | "resent"
        | "viewed"
        | "signed"
        | "cancelled"
      contract_kind:
        | "landing"
        | "institutional"
        | "ecommerce"
        | "app"
        | "branding"
        | "uiux"
        | "maintenance"
        | "content"
        | "other"
      contract_party_role: "issuer" | "client"
      contract_source: "pdf" | "template" | "scratch"
      contract_status: "draft" | "sent" | "partial" | "signed" | "cancelled"
      contract_theme: "plain" | "blue" | "green" | "yellow" | "purple"
      credential_kind: "bearer" | "basic" | "header" | "query"
      crm_stage:
        | "lead"
        | "contact"
        | "qualified"
        | "proposal"
        | "negotiation"
        | "won"
        | "lost"
      discount_kind: "percent" | "amount"
      finance_account_kind: "checking" | "savings" | "cash" | "acquirer"
      finance_category_kind: "income" | "expense"
      finance_category_nature: "fixed" | "variable"
      flow_status: "draft" | "live" | "paused"
      funnel_glyph:
        | "funnel"
        | "storefront"
        | "megaphone"
        | "handshake"
        | "target"
        | "buildings"
        | "tray"
      history_action:
        | "created"
        | "updated"
        | "archived"
        | "restored"
        | "deleted"
      intake_form_status: "draft" | "published" | "closed"
      intake_profile_field:
        | "name"
        | "email"
        | "phone"
        | "company"
        | "role"
        | "city"
        | "website"
        | "about"
      intake_question_type:
        | "short_text"
        | "long_text"
        | "email"
        | "phone"
        | "single_choice"
        | "multiple_choice"
        | "date"
      member_role: "owner" | "admin" | "member" | "tasks"
      notification_kind: "acao" | "revisao" | "sistema"
      opportunity_source:
        | "whatsapp"
        | "indicacao"
        | "site"
        | "instagram"
        | "google"
        | "facebook"
        | "evento"
        | "prospeccao"
        | "telefone"
        | "outro"
      opportunity_temperature: "cold" | "warm" | "hot"
      organization_industry:
        | "web_development"
        | "mobile_development"
        | "product_design"
        | "brand_design"
        | "design_and_development"
        | "other"
      organization_kind: "freelancer" | "agency"
      palette_hue:
        | "red"
        | "orange"
        | "yellow"
        | "green"
        | "mint"
        | "teal"
        | "cyan"
        | "blue"
        | "indigo"
        | "purple"
        | "pink"
        | "brown"
        | "gray"
      payment_method: "pix" | "transfer" | "boleto" | "card" | "cash"
      plan_feature_kind: "flag" | "limit"
      project_glyph:
        | "kanban"
        | "palette"
        | "globe"
        | "storefront"
        | "megaphone"
        | "binoculars"
        | "tray"
      project_status: "active" | "paused" | "done" | "cancelled"
      project_tool:
        | "figma"
        | "adobexd"
        | "adobeillustrator"
        | "adobephotoshop"
        | "adobepremierepro"
        | "after-effects"
        | "canva"
        | "webflow"
        | "wordpress"
        | "woocommerce"
        | "nextjs"
        | "react"
        | "vuejs"
        | "nuxtjs"
        | "angular"
        | "typescript"
        | "javascript"
        | "nodejs"
        | "python"
        | "php"
        | "flutter"
        | "dart"
        | "kotlin"
        | "swift"
        | "tailwindcss"
        | "sass"
        | "html5"
        | "css"
        | "firebase"
        | "vercel"
        | "cloudflare"
        | "aws"
        | "googlecloud"
        | "docker"
        | "github"
        | "gitlab"
        | "postgresSQL"
        | "mySQL"
        | "mongodb"
        | "redis"
        | "threejs"
        | "jest"
        | "vitejs"
      quote_courtesy: "no" | "yes" | "today"
      quote_layout: "standard" | "essential" | "compact" | "summary"
      quote_status:
        | "draft"
        | "sent"
        | "viewed"
        | "approved"
        | "declined"
        | "expired"
      record_kind:
        | "client"
        | "catalog"
        | "project"
        | "task"
        | "quote"
        | "contract"
        | "charge"
        | "opportunity"
        | "automation"
      sales_invoice_kind: "nfse" | "nfe"
      sales_invoice_status: "awaiting" | "authorized" | "rejected" | "cancelled"
      stock_movement_kind:
        | "opening"
        | "adjustment"
        | "delivery"
        | "delivery_reversal"
        | "invoice"
        | "invoice_reversal"
        | "return"
        | "entry"
        | "exit"
      stock_reason:
        | "purchase"
        | "production"
        | "loss"
        | "damage"
        | "internal_use"
        | "sample"
        | "count"
        | "other"
      subscription_status:
        | "incomplete"
        | "incomplete_expired"
        | "trialing"
        | "active"
        | "past_due"
        | "canceled"
        | "unpaid"
        | "paused"
      task_attachment_type: "pdf" | "image" | "figma" | "link" | "file"
      task_event_kind: "comment" | "change"
      task_priority: "low" | "normal" | "high" | "urgent"
      task_stage_glyph:
        | "tray"
        | "circle-dashed"
        | "circle-half"
        | "prohibit"
        | "eye"
        | "thumbs-up"
        | "rocket"
        | "check-circle"
        | "lightbulb"
        | "pencil"
        | "magnifier"
        | "chat"
        | "flag"
        | "star"
        | "clock"
        | "hourglass"
        | "package"
        | "paint-brush"
        | "code"
        | "megaphone"
        | "handshake"
        | "bug"
        | "crosshair"
        | "file-text"
        | "play"
        | "pause"
        | "archive"
        | "sparkle"
        | "users"
        | "truck"
        | "shield"
        | "seal"
        | "calendar"
        | "send"
        | "wrench"
        | "palette"
      task_stage_kind: "upcoming" | "ongoing" | "done"
      transaction_kind: "income" | "expense" | "scheduled"
      transaction_origin: "manual" | "charge" | "transfer" | "adjustment"
      transaction_status: "confirmed" | "pending" | "cancelled"
      transaction_visual: "person" | "brand"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      ai_answer_state: ["thinking", "writing", "done", "stopped"],
      ai_role: ["person", "assistant"],
      approval_decision_type: ["approved", "changes_requested", "rejected"],
      approval_source_type: ["url", "images"],
      approval_status: [
        "draft",
        "pending",
        "approved",
        "changes_requested",
        "rejected",
        "closed",
      ],
      automation_run_mode: ["event", "test"],
      automation_run_status: ["ok", "failed", "waiting"],
      automation_status: ["active", "paused", "draft"],
      billing_cycle: ["monthly", "yearly"],
      billing_plan: ["free", "pro", "alliance"],
      calendar_event_kind: [
        "meeting",
        "call",
        "visit",
        "delivery",
        "task",
        "reminder",
      ],
      calendar_event_status: ["scheduled", "done", "canceled"],
      catalog_kind: ["product", "service"],
      catalog_unit: [
        "project",
        "hour",
        "month",
        "unit",
        "box",
        "pack",
        "kit",
        "roll",
        "meter",
        "square_meter",
        "kilogram",
      ],
      channel_kind: ["whatsapp", "instagram", "messenger"],
      charge_direction: ["incoming", "outgoing"],
      charge_event_kind: [
        "created",
        "sent",
        "resent",
        "viewed",
        "reported",
        "paid",
        "reopened",
        "cancelled",
      ],
      charge_recurrence: ["none", "monthly", "quarterly", "yearly"],
      client_feedback_status: ["pending", "submitted", "closed"],
      client_kind: ["customer", "supplier", "both"],
      contract_event_kind: [
        "created",
        "sent",
        "resent",
        "viewed",
        "signed",
        "cancelled",
      ],
      contract_kind: [
        "landing",
        "institutional",
        "ecommerce",
        "app",
        "branding",
        "uiux",
        "maintenance",
        "content",
        "other",
      ],
      contract_party_role: ["issuer", "client"],
      contract_source: ["pdf", "template", "scratch"],
      contract_status: ["draft", "sent", "partial", "signed", "cancelled"],
      contract_theme: ["plain", "blue", "green", "yellow", "purple"],
      credential_kind: ["bearer", "basic", "header", "query"],
      crm_stage: [
        "lead",
        "contact",
        "qualified",
        "proposal",
        "negotiation",
        "won",
        "lost",
      ],
      discount_kind: ["percent", "amount"],
      finance_account_kind: ["checking", "savings", "cash", "acquirer"],
      finance_category_kind: ["income", "expense"],
      finance_category_nature: ["fixed", "variable"],
      flow_status: ["draft", "live", "paused"],
      funnel_glyph: [
        "funnel",
        "storefront",
        "megaphone",
        "handshake",
        "target",
        "buildings",
        "tray",
      ],
      history_action: ["created", "updated", "archived", "restored", "deleted"],
      intake_form_status: ["draft", "published", "closed"],
      intake_profile_field: [
        "name",
        "email",
        "phone",
        "company",
        "role",
        "city",
        "website",
        "about",
      ],
      intake_question_type: [
        "short_text",
        "long_text",
        "email",
        "phone",
        "single_choice",
        "multiple_choice",
        "date",
      ],
      member_role: ["owner", "admin", "member", "tasks"],
      notification_kind: ["acao", "revisao", "sistema"],
      opportunity_source: [
        "whatsapp",
        "indicacao",
        "site",
        "instagram",
        "google",
        "facebook",
        "evento",
        "prospeccao",
        "telefone",
        "outro",
      ],
      opportunity_temperature: ["cold", "warm", "hot"],
      organization_industry: [
        "web_development",
        "mobile_development",
        "product_design",
        "brand_design",
        "design_and_development",
        "other",
      ],
      organization_kind: ["freelancer", "agency"],
      palette_hue: [
        "red",
        "orange",
        "yellow",
        "green",
        "mint",
        "teal",
        "cyan",
        "blue",
        "indigo",
        "purple",
        "pink",
        "brown",
        "gray",
      ],
      payment_method: ["pix", "transfer", "boleto", "card", "cash"],
      plan_feature_kind: ["flag", "limit"],
      project_glyph: [
        "kanban",
        "palette",
        "globe",
        "storefront",
        "megaphone",
        "binoculars",
        "tray",
      ],
      project_status: ["active", "paused", "done", "cancelled"],
      project_tool: [
        "figma",
        "adobexd",
        "adobeillustrator",
        "adobephotoshop",
        "adobepremierepro",
        "after-effects",
        "canva",
        "webflow",
        "wordpress",
        "woocommerce",
        "nextjs",
        "react",
        "vuejs",
        "nuxtjs",
        "angular",
        "typescript",
        "javascript",
        "nodejs",
        "python",
        "php",
        "flutter",
        "dart",
        "kotlin",
        "swift",
        "tailwindcss",
        "sass",
        "html5",
        "css",
        "firebase",
        "vercel",
        "cloudflare",
        "aws",
        "googlecloud",
        "docker",
        "github",
        "gitlab",
        "postgresSQL",
        "mySQL",
        "mongodb",
        "redis",
        "threejs",
        "jest",
        "vitejs",
      ],
      quote_courtesy: ["no", "yes", "today"],
      quote_layout: ["standard", "essential", "compact", "summary"],
      quote_status: [
        "draft",
        "sent",
        "viewed",
        "approved",
        "declined",
        "expired",
      ],
      record_kind: [
        "client",
        "catalog",
        "project",
        "task",
        "quote",
        "contract",
        "charge",
        "opportunity",
        "automation",
      ],
      sales_invoice_kind: ["nfse", "nfe"],
      sales_invoice_status: ["awaiting", "authorized", "rejected", "cancelled"],
      stock_movement_kind: [
        "opening",
        "adjustment",
        "delivery",
        "delivery_reversal",
        "invoice",
        "invoice_reversal",
        "return",
        "entry",
        "exit",
      ],
      stock_reason: [
        "purchase",
        "production",
        "loss",
        "damage",
        "internal_use",
        "sample",
        "count",
        "other",
      ],
      subscription_status: [
        "incomplete",
        "incomplete_expired",
        "trialing",
        "active",
        "past_due",
        "canceled",
        "unpaid",
        "paused",
      ],
      task_attachment_type: ["pdf", "image", "figma", "link", "file"],
      task_event_kind: ["comment", "change"],
      task_priority: ["low", "normal", "high", "urgent"],
      task_stage_glyph: [
        "tray",
        "circle-dashed",
        "circle-half",
        "prohibit",
        "eye",
        "thumbs-up",
        "rocket",
        "check-circle",
        "lightbulb",
        "pencil",
        "magnifier",
        "chat",
        "flag",
        "star",
        "clock",
        "hourglass",
        "package",
        "paint-brush",
        "code",
        "megaphone",
        "handshake",
        "bug",
        "crosshair",
        "file-text",
        "play",
        "pause",
        "archive",
        "sparkle",
        "users",
        "truck",
        "shield",
        "seal",
        "calendar",
        "send",
        "wrench",
        "palette",
      ],
      task_stage_kind: ["upcoming", "ongoing", "done"],
      transaction_kind: ["income", "expense", "scheduled"],
      transaction_origin: ["manual", "charge", "transfer", "adjustment"],
      transaction_status: ["confirmed", "pending", "cancelled"],
      transaction_visual: ["person", "brand"],
    },
  },
} as const
