
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "deliveries": {
                  Row: {
                    "created_at": string,"error": string | null,"provider_message_id": string | null,"run_id": string,"sent_at": string | null,"status": string,"to_email": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"error"?: string | null,"provider_message_id"?: string | null,"run_id": string,"sent_at"?: string | null,"status"?: string,"to_email": string
                  }
                  Update: {
                    "created_at"?: string,"error"?: string | null,"provider_message_id"?: string | null,"run_id"?: string,"sent_at"?: string | null,"status"?: string,"to_email"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "deliveries_run_id_fkey"
      columns: ["run_id"]
isOneToOne: true
      referencedRelation: "runs"
      referencedColumns: ["id"]
    }
                  ]
                },"integrations": {
                  Row: {
                    "hint": string,"id": string,"secret_id": string,"sender": string | null,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "hint": string,"id": string,"secret_id": string,"sender"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "hint"?: string,"id"?: string,"secret_id"?: string,"sender"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "integrations_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "confirmed_at": string | null,"created_at": string,"email": string,"role": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "confirmed_at"?: string | null,"created_at"?: string,"email": string,"role"?: string,"user_id": string
                  }
                  Update: {
                    "confirmed_at"?: string | null,"created_at"?: string,"email"?: string,"role"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"prompt_templates": {
                  Row: {
                    "active": boolean,"banner_path": string | null,"created_at": string,"current_version_id": string | null,"deck_color": string,"deck_font": string,"description": string,"id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"banner_path"?: string | null,"created_at"?: string,"current_version_id"?: string | null,"deck_color"?: string,"deck_font"?: string,"description"?: string,"id"?: string,"name": string
                  }
                  Update: {
                    "active"?: boolean,"banner_path"?: string | null,"created_at"?: string,"current_version_id"?: string | null,"deck_color"?: string,"deck_font"?: string,"description"?: string,"id"?: string,"name"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "prompt_templates_current_version_fkey"
      columns: ["current_version_id","id"]
isOneToOne: false
      referencedRelation: "prompt_versions"
      referencedColumns: ["id","template_id"]
    }
                  ]
                },"prompt_versions": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"model": string,"provider": string,"system_prompt": string,"template_id": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"model": string,"provider": string,"system_prompt": string,"template_id": string,"version": number
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"model"?: string,"provider"?: string,"system_prompt"?: string,"template_id"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "prompt_versions_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    },{
      foreignKeyName: "prompt_versions_template_id_fkey"
      columns: ["template_id"]
isOneToOne: false
      referencedRelation: "prompt_templates"
      referencedColumns: ["id"]
    }
                  ]
                },"runs": {
                  Row: {
                    "cost_estimate": number | null,"created_at": string,"deck_color": string | null,"deck_font": string | null,"error": string | null,"finished_at": string | null,"id": string,"input": string,"output_json": Json | null,"output_text": string | null,"pptx_path": string | null,"started_at": string | null,"status": string,"template_name": string,"template_version_id": string,"tokens_in": number | null,"tokens_out": number | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cost_estimate"?: number | null,"created_at"?: string,"deck_color"?: string | null,"deck_font"?: string | null,"error"?: string | null,"finished_at"?: string | null,"id"?: string,"input": string,"output_json"?: Json | null,"output_text"?: string | null,"pptx_path"?: string | null,"started_at"?: string | null,"status"?: string,"template_name": string,"template_version_id": string,"tokens_in"?: number | null,"tokens_out"?: number | null,"user_id": string
                  }
                  Update: {
                    "cost_estimate"?: number | null,"created_at"?: string,"deck_color"?: string | null,"deck_font"?: string | null,"error"?: string | null,"finished_at"?: string | null,"id"?: string,"input"?: string,"output_json"?: Json | null,"output_text"?: string | null,"pptx_path"?: string | null,"started_at"?: string | null,"status"?: string,"template_name"?: string,"template_version_id"?: string,"tokens_in"?: number | null,"tokens_out"?: number | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "runs_template_version_id_fkey"
      columns: ["template_version_id"]
isOneToOne: false
      referencedRelation: "prompt_versions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "runs_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["user_id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "create_prompt_template":
{ Args: { "p_created_by": string,"p_deck_color"?: string,"p_deck_font"?: string,"p_description"?: string,"p_model": string,"p_name": string,"p_provider": string,"p_system_prompt": string }; Returns: string
                           },
"read_integration":
{ Args: { "p_id": string }; Returns: {
              "secret": string,"sender": string
            }[]
                           },
"remove_integration":
{ Args: { "p_id": string }; Returns: undefined
                           },
"save_integration":
{ Args: { "p_hint": string,"p_id": string,"p_secret": string,"p_sender": string,"p_updated_by": string }; Returns: undefined
                           },
"save_prompt_version":
{ Args: { "p_created_by": string,"p_expected_version": number,"p_model": string,"p_provider": string,"p_system_prompt": string,"p_template_id": string }; Returns: number
                           },
"save_template":
{ Args: { "p_active": boolean,"p_created_by": string,"p_deck_color": string,"p_deck_font": string,"p_description": string,"p_expected_version": number,"p_model": string,"p_name": string,"p_provider": string,"p_system_prompt": string,"p_template_id": string }; Returns: number
                           },
"usage_by_month":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "cost": number,"failed_runs": number,"month": string,"runs": number,"tokens_in": number,"tokens_out": number,"unknown_cost_runs": number
            }[]
                           },
"usage_by_template":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "cost": number,"failed_runs": number,"model": string,"provider": string,"runs": number,"template_id": string,"template_name": string,"tokens_in": number,"tokens_out": number,"unknown_cost_runs": number
            }[]
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
