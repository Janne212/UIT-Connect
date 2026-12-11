export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  public: {
    Tables: {
      Attachment: {
        Row: {
          attachment_kind: Database['public']['Enums']['AttachmentKind']
          connection_id: string | null
          created_at: string
          external_url: string | null
          file_name: string | null
          id: string
          is_public: boolean
          label: string | null
          mime_type: string | null
          post_id: string | null
          size_bytes: number | null
          storage_path: string | null
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          attachment_kind: Database['public']['Enums']['AttachmentKind']
          connection_id?: string | null
          created_at?: string
          external_url?: string | null
          file_name?: string | null
          id?: string
          is_public?: boolean
          label?: string | null
          mime_type?: string | null
          post_id?: string | null
          size_bytes?: number | null
          storage_path?: string | null
          uploaded_by: string
        }
        Update: {
          attachment_kind?: Database['public']['Enums']['AttachmentKind']
          connection_id?: string | null
          created_at?: string
          external_url?: string | null
          file_name?: string | null
          id?: string
          is_public?: boolean
          label?: string | null
          mime_type?: string | null
          post_id?: string | null
          size_bytes?: number | null
          storage_path?: string | null
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: 'Attachment_connection_id_fkey'
            columns: ['connection_id']
            isOneToOne: false
            referencedRelation: 'ConnectionDashboard'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'Attachment_connection_id_fkey'
            columns: ['connection_id']
            isOneToOne: false
            referencedRelation: 'ConnectionProgress'
            referencedColumns: ['connection_id']
          },
          {
            foreignKeyName: 'Attachment_connection_id_fkey'
            columns: ['connection_id']
            isOneToOne: false
            referencedRelation: 'ConnectionRequest'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'Attachment_post_id_fkey'
            columns: ['post_id']
            isOneToOne: false
            referencedRelation: 'ModerationQueue'
            referencedColumns: ['post_id']
          },
          {
            foreignKeyName: 'Attachment_post_id_fkey'
            columns: ['post_id']
            isOneToOne: false
            referencedRelation: 'Post'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'Attachment_uploaded_by_fkey'
            columns: ['uploaded_by']
            isOneToOne: false
            referencedRelation: 'Profile'
            referencedColumns: ['id']
          },
        ]
      }
      BusinessProblem: {
        Row: {
          collaboration_type: Database['public']['Enums']['CollaborationType']
          company_id: string
          deadline_on: string
          estimated_duration_days: number | null
          extra: NonNullable<Json>
          funding_amount_vnd: number | null
          id: string
          post_type: Database['public']['Enums']['PostType']
          solve_status: Database['public']['Enums']['SolveStatus']
          team_size_max: number
          team_size_min: number
        }
        ComputedFields: never
        Insert: {
          collaboration_type: Database['public']['Enums']['CollaborationType']
          company_id: string
          deadline_on: string
          estimated_duration_days?: number | null
          extra?: NonNullable<Json>
          funding_amount_vnd?: number | null
          id: string
          post_type?: Database['public']['Enums']['PostType']
          solve_status?: Database['public']['Enums']['SolveStatus']
          team_size_max?: number
          team_size_min?: number
        }
        Update: {
          collaboration_type?: Database['public']['Enums']['CollaborationType']
          company_id?: string
          deadline_on?: string
          estimated_duration_days?: number | null
          extra?: NonNullable<Json>
          funding_amount_vnd?: number | null
          id?: string
          post_type?: Database['public']['Enums']['PostType']
          solve_status?: Database['public']['Enums']['SolveStatus']
          team_size_max?: number
          team_size_min?: number
        }
        Relationships: [
          {
            foreignKeyName: 'BusinessProblem_company_id_fkey'
            columns: ['company_id']
            isOneToOne: false
            referencedRelation: 'Company'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'fk_problem_post'
            columns: ['id', 'post_type']
            isOneToOne: false
            referencedRelation: 'ModerationQueue'
            referencedColumns: ['post_id', 'post_type']
          },
          {
            foreignKeyName: 'fk_problem_post'
            columns: ['id', 'post_type']
            isOneToOne: false
            referencedRelation: 'Post'
            referencedColumns: ['id', 'post_type']
          },
        ]
      }
      Company: {
        Row: {
          contact_email: string
          created_at: string
          description: string | null
          extra: NonNullable<Json>
          id: string
          logo_url: string | null
          name: string
          owner_id: string
          partner_since_year: number | null
          phone: string | null
          representative_email: string | null
          representative_name: string | null
          representative_phone: string | null
          representative_title: string | null
          representative_website: string | null
          short_description: string | null
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          contact_email: string
          created_at?: string
          description?: string | null
          extra?: NonNullable<Json>
          id?: string
          logo_url?: string | null
          name: string
          owner_id: string
          partner_since_year?: number | null
          phone?: string | null
          representative_email?: string | null
          representative_name?: string | null
          representative_phone?: string | null
          representative_title?: string | null
          representative_website?: string | null
          short_description?: string | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          contact_email?: string
          created_at?: string
          description?: string | null
          extra?: NonNullable<Json>
          id?: string
          logo_url?: string | null
          name?: string
          owner_id?: string
          partner_since_year?: number | null
          phone?: string | null
          representative_email?: string | null
          representative_name?: string | null
          representative_phone?: string | null
          representative_title?: string | null
          representative_website?: string | null
          short_description?: string | null
          updated_at?: string
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'Company_owner_id_fkey'
            columns: ['owner_id']
            isOneToOne: true
            referencedRelation: 'Profile'
            referencedColumns: ['id']
          },
        ]
      }
      CompanyTag: {
        Row: {
          company_id: string
          tag_id: number
        }
        ComputedFields: never
        Insert: {
          company_id: string
          tag_id: number
        }
        Update: {
          company_id?: string
          tag_id?: number
        }
        Relationships: [
          {
            foreignKeyName: 'CompanyTag_company_id_fkey'
            columns: ['company_id']
            isOneToOne: false
            referencedRelation: 'Company'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'CompanyTag_tag_id_fkey'
            columns: ['tag_id']
            isOneToOne: false
            referencedRelation: 'FieldInterest'
            referencedColumns: ['tag_id']
          },
          {
            foreignKeyName: 'CompanyTag_tag_id_fkey'
            columns: ['tag_id']
            isOneToOne: false
            referencedRelation: 'Tag'
            referencedColumns: ['id']
          },
        ]
      }
      ConnectionMail: {
        Row: {
          attempts: number
          body: string
          connection_id: string
          created_at: string
          error: string | null
          id: string
          kind: Database['public']['Enums']['ConnectionMailKind']
          recipient_ids: string[]
          sender_id: string
          sent_at: string | null
          status: Database['public']['Enums']['EmailStatus']
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          body: string
          connection_id: string
          created_at?: string
          error?: string | null
          id?: string
          kind: Database['public']['Enums']['ConnectionMailKind']
          recipient_ids: string[]
          sender_id: string
          sent_at?: string | null
          status?: Database['public']['Enums']['EmailStatus']
        }
        Update: {
          attempts?: number
          body?: string
          connection_id?: string
          created_at?: string
          error?: string | null
          id?: string
          kind?: Database['public']['Enums']['ConnectionMailKind']
          recipient_ids?: string[]
          sender_id?: string
          sent_at?: string | null
          status?: Database['public']['Enums']['EmailStatus']
        }
        Relationships: [
          {
            foreignKeyName: 'ConnectionMail_connection_id_fkey'
            columns: ['connection_id']
            isOneToOne: false
            referencedRelation: 'ConnectionDashboard'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'ConnectionMail_connection_id_fkey'
            columns: ['connection_id']
            isOneToOne: false
            referencedRelation: 'ConnectionProgress'
            referencedColumns: ['connection_id']
          },
          {
            foreignKeyName: 'ConnectionMail_connection_id_fkey'
            columns: ['connection_id']
            isOneToOne: false
            referencedRelation: 'ConnectionRequest'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'ConnectionMail_sender_id_fkey'
            columns: ['sender_id']
            isOneToOne: false
            referencedRelation: 'Profile'
            referencedColumns: ['id']
          },
        ]
      }
      ConnectionMilestone: {
        Row: {
          completed_at: string | null
          completed_by: string | null
          connection_id: string
          created_at: string
          disbursement_amount_vnd: number | null
          id: string
          seq: number
          status: Database['public']['Enums']['MilestoneStatus']
          target_percent: number
          title: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          completed_by?: string | null
          connection_id: string
          created_at?: string
          disbursement_amount_vnd?: number | null
          id?: string
          seq: number
          status?: Database['public']['Enums']['MilestoneStatus']
          target_percent: number
          title: string
        }
        Update: {
          completed_at?: string | null
          completed_by?: string | null
          connection_id?: string
          created_at?: string
          disbursement_amount_vnd?: number | null
          id?: string
          seq?: number
          status?: Database['public']['Enums']['MilestoneStatus']
          target_percent?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: 'ConnectionMilestone_completed_by_fkey'
            columns: ['completed_by']
            isOneToOne: false
            referencedRelation: 'Profile'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'ConnectionMilestone_connection_id_fkey'
            columns: ['connection_id']
            isOneToOne: false
            referencedRelation: 'ConnectionDashboard'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'ConnectionMilestone_connection_id_fkey'
            columns: ['connection_id']
            isOneToOne: false
            referencedRelation: 'ConnectionProgress'
            referencedColumns: ['connection_id']
          },
          {
            foreignKeyName: 'ConnectionMilestone_connection_id_fkey'
            columns: ['connection_id']
            isOneToOne: false
            referencedRelation: 'ConnectionRequest'
            referencedColumns: ['id']
          },
        ]
      }
      ConnectionParticipant: {
        Row: {
          connection_id: string
          invited_by: string
          notified_at: string | null
          participant_role: Database['public']['Enums']['ParticipantRole']
          profile_id: string
        }
        ComputedFields: never
        Insert: {
          connection_id: string
          invited_by: string
          notified_at?: string | null
          participant_role: Database['public']['Enums']['ParticipantRole']
          profile_id: string
        }
        Update: {
          connection_id?: string
          invited_by?: string
          notified_at?: string | null
          participant_role?: Database['public']['Enums']['ParticipantRole']
          profile_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'ConnectionParticipant_connection_id_fkey'
            columns: ['connection_id']
            isOneToOne: false
            referencedRelation: 'ConnectionDashboard'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'ConnectionParticipant_connection_id_fkey'
            columns: ['connection_id']
            isOneToOne: false
            referencedRelation: 'ConnectionProgress'
            referencedColumns: ['connection_id']
          },
          {
            foreignKeyName: 'ConnectionParticipant_connection_id_fkey'
            columns: ['connection_id']
            isOneToOne: false
            referencedRelation: 'ConnectionRequest'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'ConnectionParticipant_invited_by_fkey'
            columns: ['invited_by']
            isOneToOne: false
            referencedRelation: 'Profile'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'ConnectionParticipant_profile_id_fkey'
            columns: ['profile_id']
            isOneToOne: false
            referencedRelation: 'Profile'
            referencedColumns: ['id']
          },
        ]
      }
      ConnectionRequest: {
        Row: {
          applicant_id: string | null
          applicant_type: Database['public']['Enums']['ApplicantType']
          company_id: string
          context_goal: string | null
          created_at: string
          deliverable_name: string | null
          direction: Database['public']['Enums']['RequestDirection']
          ended_at: string | null
          ended_by: string | null
          expected_end_at: string | null
          expires_at: string
          id: string
          is_showcase: boolean
          item_id: string | null
          message: string | null
          outcome_summary: string | null
          phase: Database['public']['Enums']['ConnectionPhase'] | null
          problem_id: string | null
          proposal_approved_at: string | null
          reason_note: string | null
          reason_option_id: number | null
          reminder_sent_at: string | null
          requested_by: string
          resources_support: string | null
          responded_at: string | null
          responded_by: string | null
          revised_at: string | null
          revision_no: number
          started_at: string | null
          status: Database['public']['Enums']['ConnectionStatus']
          team_id: string | null
          team_info: string | null
          technical_proposal: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          applicant_id?: string | null
          applicant_type?: Database['public']['Enums']['ApplicantType']
          company_id: string
          context_goal?: string | null
          created_at?: string
          deliverable_name?: string | null
          direction: Database['public']['Enums']['RequestDirection']
          ended_at?: string | null
          ended_by?: string | null
          expected_end_at?: string | null
          expires_at?: string
          id?: string
          is_showcase?: boolean
          item_id?: string | null
          message?: string | null
          outcome_summary?: string | null
          phase?: Database['public']['Enums']['ConnectionPhase'] | null
          problem_id?: string | null
          proposal_approved_at?: string | null
          reason_note?: string | null
          reason_option_id?: number | null
          reminder_sent_at?: string | null
          requested_by: string
          resources_support?: string | null
          responded_at?: string | null
          responded_by?: string | null
          revised_at?: string | null
          revision_no?: number
          started_at?: string | null
          status?: Database['public']['Enums']['ConnectionStatus']
          team_id?: string | null
          team_info?: string | null
          technical_proposal?: string | null
          updated_at?: string
        }
        Update: {
          applicant_id?: string | null
          applicant_type?: Database['public']['Enums']['ApplicantType']
          company_id?: string
          context_goal?: string | null
          created_at?: string
          deliverable_name?: string | null
          direction?: Database['public']['Enums']['RequestDirection']
          ended_at?: string | null
          ended_by?: string | null
          expected_end_at?: string | null
          expires_at?: string
          id?: string
          is_showcase?: boolean
          item_id?: string | null
          message?: string | null
          outcome_summary?: string | null
          phase?: Database['public']['Enums']['ConnectionPhase'] | null
          problem_id?: string | null
          proposal_approved_at?: string | null
          reason_note?: string | null
          reason_option_id?: number | null
          reminder_sent_at?: string | null
          requested_by?: string
          resources_support?: string | null
          responded_at?: string | null
          responded_by?: string | null
          revised_at?: string | null
          revision_no?: number
          started_at?: string | null
          status?: Database['public']['Enums']['ConnectionStatus']
          team_id?: string | null
          team_info?: string | null
          technical_proposal?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'ConnectionRequest_applicant_id_fkey'
            columns: ['applicant_id']
            isOneToOne: false
            referencedRelation: 'Profile'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'ConnectionRequest_company_id_fkey'
            columns: ['company_id']
            isOneToOne: false
            referencedRelation: 'Company'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'ConnectionRequest_ended_by_fkey'
            columns: ['ended_by']
            isOneToOne: false
            referencedRelation: 'Profile'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'ConnectionRequest_problem_id_fkey'
            columns: ['problem_id']
            isOneToOne: false
            referencedRelation: 'BusinessProblem'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'ConnectionRequest_reason_option_id_fkey'
            columns: ['reason_option_id']
            isOneToOne: false
            referencedRelation: 'ReasonOption'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'ConnectionRequest_requested_by_fkey'
            columns: ['requested_by']
            isOneToOne: false
            referencedRelation: 'Profile'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'ConnectionRequest_responded_by_fkey'
            columns: ['responded_by']
            isOneToOne: false
            referencedRelation: 'Profile'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'ConnectionRequest_team_id_fkey'
            columns: ['team_id']
            isOneToOne: false
            referencedRelation: 'StudentTeam'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'fk_cr_item'
            columns: ['item_id', 'team_id']
            isOneToOne: false
            referencedRelation: 'PortfolioItem'
            referencedColumns: ['id', 'team_id']
          },
          {
            foreignKeyName: 'fk_cr_item_id'
            columns: ['item_id']
            isOneToOne: false
            referencedRelation: 'PortfolioItem'
            referencedColumns: ['id']
          },
        ]
      }
      ConnectionReview: {
        Row: {
          comment: string | null
          connection_id: string
          created_at: string
          id: string
          is_featured: boolean
          is_public: boolean
          rating: number
          reviewer_id: string
          reviewer_side: Database['public']['Enums']['ReviewerSide']
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          connection_id: string
          created_at?: string
          id?: string
          is_featured?: boolean
          is_public?: boolean
          rating: number
          reviewer_id: string
          reviewer_side: Database['public']['Enums']['ReviewerSide']
        }
        Update: {
          comment?: string | null
          connection_id?: string
          created_at?: string
          id?: string
          is_featured?: boolean
          is_public?: boolean
          rating?: number
          reviewer_id?: string
          reviewer_side?: Database['public']['Enums']['ReviewerSide']
        }
        Relationships: [
          {
            foreignKeyName: 'ConnectionReview_connection_id_fkey'
            columns: ['connection_id']
            isOneToOne: false
            referencedRelation: 'ConnectionDashboard'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'ConnectionReview_connection_id_fkey'
            columns: ['connection_id']
            isOneToOne: false
            referencedRelation: 'ConnectionProgress'
            referencedColumns: ['connection_id']
          },
          {
            foreignKeyName: 'ConnectionReview_connection_id_fkey'
            columns: ['connection_id']
            isOneToOne: false
            referencedRelation: 'ConnectionRequest'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'ConnectionReview_reviewer_id_fkey'
            columns: ['reviewer_id']
            isOneToOne: false
            referencedRelation: 'Profile'
            referencedColumns: ['id']
          },
        ]
      }
      Faculty: {
        Row: {
          code: string
          description: string | null
          id: number
          is_active: boolean
          name: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          code: string
          description?: string | null
          id?: never
          is_active?: boolean
          name: string
          sort_order?: number
        }
        Update: {
          code?: string
          description?: string | null
          id?: never
          is_active?: boolean
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      Major: {
        Row: {
          code: string
          faculty_id: number
          id: number
          is_active: boolean
          name: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          code: string
          faculty_id: number
          id?: never
          is_active?: boolean
          name: string
          sort_order?: number
        }
        Update: {
          code?: string
          faculty_id?: number
          id?: never
          is_active?: boolean
          name?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: 'Major_faculty_id_fkey'
            columns: ['faculty_id']
            isOneToOne: false
            referencedRelation: 'Faculty'
            referencedColumns: ['id']
          },
        ]
      }
      Notification: {
        Row: {
          body: string | null
          category: Database['public']['Enums']['NotificationCategory'] | null
          connection_id: string | null
          created_at: string
          dedupe_key: string | null
          email_attempts: number
          email_error: string | null
          email_sent_at: string | null
          email_status: Database['public']['Enums']['EmailStatus']
          id: string
          link_path: string | null
          payload: NonNullable<Json>
          post_id: string | null
          read_at: string | null
          recipient_id: string
          team_id: string | null
          title: string
          type: Database['public']['Enums']['NotificationType']
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          category?: never
          connection_id?: string | null
          created_at?: string
          dedupe_key?: string | null
          email_attempts?: number
          email_error?: string | null
          email_sent_at?: string | null
          email_status?: Database['public']['Enums']['EmailStatus']
          id?: string
          link_path?: string | null
          payload?: NonNullable<Json>
          post_id?: string | null
          read_at?: string | null
          recipient_id: string
          team_id?: string | null
          title: string
          type: Database['public']['Enums']['NotificationType']
        }
        Update: {
          body?: string | null
          category?: never
          connection_id?: string | null
          created_at?: string
          dedupe_key?: string | null
          email_attempts?: number
          email_error?: string | null
          email_sent_at?: string | null
          email_status?: Database['public']['Enums']['EmailStatus']
          id?: string
          link_path?: string | null
          payload?: NonNullable<Json>
          post_id?: string | null
          read_at?: string | null
          recipient_id?: string
          team_id?: string | null
          title?: string
          type?: Database['public']['Enums']['NotificationType']
        }
        Relationships: [
          {
            foreignKeyName: 'Notification_connection_id_fkey'
            columns: ['connection_id']
            isOneToOne: false
            referencedRelation: 'ConnectionDashboard'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'Notification_connection_id_fkey'
            columns: ['connection_id']
            isOneToOne: false
            referencedRelation: 'ConnectionProgress'
            referencedColumns: ['connection_id']
          },
          {
            foreignKeyName: 'Notification_connection_id_fkey'
            columns: ['connection_id']
            isOneToOne: false
            referencedRelation: 'ConnectionRequest'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'Notification_post_id_fkey'
            columns: ['post_id']
            isOneToOne: false
            referencedRelation: 'ModerationQueue'
            referencedColumns: ['post_id']
          },
          {
            foreignKeyName: 'Notification_post_id_fkey'
            columns: ['post_id']
            isOneToOne: false
            referencedRelation: 'Post'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'Notification_recipient_id_fkey'
            columns: ['recipient_id']
            isOneToOne: false
            referencedRelation: 'Profile'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'Notification_team_id_fkey'
            columns: ['team_id']
            isOneToOne: false
            referencedRelation: 'StudentTeam'
            referencedColumns: ['id']
          },
        ]
      }
      PortfolioItem: {
        Row: {
          advisor_id: string | null
          cover_image_url: string | null
          faculty_id: number | null
          finished_on: string | null
          id: string
          links: NonNullable<Json>
          paper_application: string | null
          parent_id: string | null
          parent_post_type: Database['public']['Enums']['PostType']
          post_type: Database['public']['Enums']['PostType']
          project_form: Database['public']['Enums']['ProjectForm'] | null
          started_on: string | null
          team_id: string | null
        }
        ComputedFields: never
        Insert: {
          advisor_id?: string | null
          cover_image_url?: string | null
          faculty_id?: number | null
          finished_on?: string | null
          id: string
          links?: NonNullable<Json>
          paper_application?: string | null
          parent_id?: string | null
          parent_post_type?: Database['public']['Enums']['PostType']
          post_type: Database['public']['Enums']['PostType']
          project_form?: Database['public']['Enums']['ProjectForm'] | null
          started_on?: string | null
          team_id?: string | null
        }
        Update: {
          advisor_id?: string | null
          cover_image_url?: string | null
          faculty_id?: number | null
          finished_on?: string | null
          id?: string
          links?: NonNullable<Json>
          paper_application?: string | null
          parent_id?: string | null
          parent_post_type?: Database['public']['Enums']['PostType']
          post_type?: Database['public']['Enums']['PostType']
          project_form?: Database['public']['Enums']['ProjectForm'] | null
          started_on?: string | null
          team_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'fk_item_parent'
            columns: ['parent_id', 'team_id', 'parent_post_type']
            isOneToOne: false
            referencedRelation: 'PortfolioItem'
            referencedColumns: ['id', 'team_id', 'post_type']
          },
          {
            foreignKeyName: 'fk_item_post'
            columns: ['id', 'post_type']
            isOneToOne: false
            referencedRelation: 'ModerationQueue'
            referencedColumns: ['post_id', 'post_type']
          },
          {
            foreignKeyName: 'fk_item_post'
            columns: ['id', 'post_type']
            isOneToOne: false
            referencedRelation: 'Post'
            referencedColumns: ['id', 'post_type']
          },
          {
            foreignKeyName: 'PortfolioItem_advisor_id_fkey'
            columns: ['advisor_id']
            isOneToOne: false
            referencedRelation: 'Profile'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'PortfolioItem_faculty_id_fkey'
            columns: ['faculty_id']
            isOneToOne: false
            referencedRelation: 'Faculty'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'PortfolioItem_team_id_fkey'
            columns: ['team_id']
            isOneToOne: false
            referencedRelation: 'StudentTeam'
            referencedColumns: ['id']
          },
        ]
      }
      Post: {
        Row: {
          created_at: string
          created_by: string
          deleted_at: string | null
          description: string
          hidden_at: string | null
          id: string
          post_code: string
          post_type: Database['public']['Enums']['PostType']
          published_at: string | null
          review_status: Database['public']['Enums']['PostReviewStatus']
          search_owner: string
          search_tsv: unknown
          summary: string
          title: string
          updated_at: string
          view_count: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          deleted_at?: string | null
          description: string
          hidden_at?: string | null
          id?: string
          post_code?: string
          post_type: Database['public']['Enums']['PostType']
          published_at?: string | null
          review_status?: Database['public']['Enums']['PostReviewStatus']
          search_owner?: string
          search_tsv?: never
          summary: string
          title: string
          updated_at?: string
          view_count?: number
        }
        Update: {
          created_at?: string
          created_by?: string
          deleted_at?: string | null
          description?: string
          hidden_at?: string | null
          id?: string
          post_code?: string
          post_type?: Database['public']['Enums']['PostType']
          published_at?: string | null
          review_status?: Database['public']['Enums']['PostReviewStatus']
          search_owner?: string
          search_tsv?: never
          summary?: string
          title?: string
          updated_at?: string
          view_count?: number
        }
        Relationships: [
          {
            foreignKeyName: 'Post_created_by_fkey'
            columns: ['created_by']
            isOneToOne: false
            referencedRelation: 'Profile'
            referencedColumns: ['id']
          },
        ]
      }
      PostContentItem: {
        Row: {
          content_kind: Database['public']['Enums']['ContentItemKind']
          description: string | null
          id: string
          metric_value: string | null
          post_id: string
          sort_order: number
          title: string
        }
        ComputedFields: never
        Insert: {
          content_kind: Database['public']['Enums']['ContentItemKind']
          description?: string | null
          id?: string
          metric_value?: string | null
          post_id: string
          sort_order?: number
          title: string
        }
        Update: {
          content_kind?: Database['public']['Enums']['ContentItemKind']
          description?: string | null
          id?: string
          metric_value?: string | null
          post_id?: string
          sort_order?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: 'PostContentItem_post_id_fkey'
            columns: ['post_id']
            isOneToOne: false
            referencedRelation: 'ModerationQueue'
            referencedColumns: ['post_id']
          },
          {
            foreignKeyName: 'PostContentItem_post_id_fkey'
            columns: ['post_id']
            isOneToOne: false
            referencedRelation: 'Post'
            referencedColumns: ['id']
          },
        ]
      }
      PostDeletionLog: {
        Row: {
          deleted_at: string
          id: string
          owner_id: string
          post_code: string
          post_id: string
          post_type: Database['public']['Enums']['PostType']
          submitted_at: string | null
          team_id: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          deleted_at?: string
          id?: string
          owner_id: string
          post_code: string
          post_id: string
          post_type: Database['public']['Enums']['PostType']
          submitted_at?: string | null
          team_id?: string | null
          title: string
        }
        Update: {
          deleted_at?: string
          id?: string
          owner_id?: string
          post_code?: string
          post_id?: string
          post_type?: Database['public']['Enums']['PostType']
          submitted_at?: string | null
          team_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: 'PostDeletionLog_owner_id_fkey'
            columns: ['owner_id']
            isOneToOne: false
            referencedRelation: 'Profile'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'PostDeletionLog_team_id_fkey'
            columns: ['team_id']
            isOneToOne: false
            referencedRelation: 'StudentTeam'
            referencedColumns: ['id']
          },
        ]
      }
      PostReview: {
        Row: {
          allow_resubmit: boolean
          created_at: string
          decided_at: string | null
          expires_at: string
          id: string
          post_id: string
          reason_note: string | null
          reason_option_id: number | null
          reviewer_id: string | null
          staff_initiated: boolean
          status: Database['public']['Enums']['PostReviewStatus']
          submission_no: number
          submitted_at: string
          submitted_by: string
        }
        ComputedFields: never
        Insert: {
          allow_resubmit?: boolean
          created_at?: string
          decided_at?: string | null
          expires_at?: string
          id?: string
          post_id: string
          reason_note?: string | null
          reason_option_id?: number | null
          reviewer_id?: string | null
          staff_initiated?: boolean
          status?: Database['public']['Enums']['PostReviewStatus']
          submission_no: number
          submitted_at?: string
          submitted_by: string
        }
        Update: {
          allow_resubmit?: boolean
          created_at?: string
          decided_at?: string | null
          expires_at?: string
          id?: string
          post_id?: string
          reason_note?: string | null
          reason_option_id?: number | null
          reviewer_id?: string | null
          staff_initiated?: boolean
          status?: Database['public']['Enums']['PostReviewStatus']
          submission_no?: number
          submitted_at?: string
          submitted_by?: string
        }
        Relationships: [
          {
            foreignKeyName: 'PostReview_post_id_fkey'
            columns: ['post_id']
            isOneToOne: false
            referencedRelation: 'ModerationQueue'
            referencedColumns: ['post_id']
          },
          {
            foreignKeyName: 'PostReview_post_id_fkey'
            columns: ['post_id']
            isOneToOne: false
            referencedRelation: 'Post'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'PostReview_reason_option_id_fkey'
            columns: ['reason_option_id']
            isOneToOne: false
            referencedRelation: 'ReasonOption'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'PostReview_reviewer_id_fkey'
            columns: ['reviewer_id']
            isOneToOne: false
            referencedRelation: 'Profile'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'PostReview_submitted_by_fkey'
            columns: ['submitted_by']
            isOneToOne: false
            referencedRelation: 'Profile'
            referencedColumns: ['id']
          },
        ]
      }
      PostTag: {
        Row: {
          post_id: string
          sort_order: number
          tag_id: number
        }
        ComputedFields: never
        Insert: {
          post_id: string
          sort_order?: number
          tag_id: number
        }
        Update: {
          post_id?: string
          sort_order?: number
          tag_id?: number
        }
        Relationships: [
          {
            foreignKeyName: 'PostTag_post_id_fkey'
            columns: ['post_id']
            isOneToOne: false
            referencedRelation: 'ModerationQueue'
            referencedColumns: ['post_id']
          },
          {
            foreignKeyName: 'PostTag_post_id_fkey'
            columns: ['post_id']
            isOneToOne: false
            referencedRelation: 'Post'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'PostTag_tag_id_fkey'
            columns: ['tag_id']
            isOneToOne: false
            referencedRelation: 'FieldInterest'
            referencedColumns: ['tag_id']
          },
          {
            foreignKeyName: 'PostTag_tag_id_fkey'
            columns: ['tag_id']
            isOneToOne: false
            referencedRelation: 'Tag'
            referencedColumns: ['id']
          },
        ]
      }
      Profile: {
        Row: {
          academic_title: string | null
          avatar_url: string | null
          bio: string | null
          cohort: string | null
          consented_at: string | null
          contact_email: string | null
          created_at: string
          faculty_id: number | null
          full_name: string
          github_url: string | null
          headline: string | null
          id: string
          is_active: boolean
          major: string | null
          phone: string | null
          portfolio_url: string | null
          privacy_version_accepted: string | null
          role: Database['public']['Enums']['UserRole']
          signup_pending: boolean
          student_code: string | null
          terms_version_accepted: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          academic_title?: string | null
          avatar_url?: string | null
          bio?: string | null
          cohort?: string | null
          consented_at?: string | null
          contact_email?: string | null
          created_at?: string
          faculty_id?: number | null
          full_name: string
          github_url?: string | null
          headline?: string | null
          id: string
          is_active?: boolean
          major?: string | null
          phone?: string | null
          portfolio_url?: string | null
          privacy_version_accepted?: string | null
          role?: Database['public']['Enums']['UserRole']
          signup_pending?: boolean
          student_code?: string | null
          terms_version_accepted?: string | null
          updated_at?: string
        }
        Update: {
          academic_title?: string | null
          avatar_url?: string | null
          bio?: string | null
          cohort?: string | null
          consented_at?: string | null
          contact_email?: string | null
          created_at?: string
          faculty_id?: number | null
          full_name?: string
          github_url?: string | null
          headline?: string | null
          id?: string
          is_active?: boolean
          major?: string | null
          phone?: string | null
          portfolio_url?: string | null
          privacy_version_accepted?: string | null
          role?: Database['public']['Enums']['UserRole']
          signup_pending?: boolean
          student_code?: string | null
          terms_version_accepted?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'Profile_faculty_id_fkey'
            columns: ['faculty_id']
            isOneToOne: false
            referencedRelation: 'Faculty'
            referencedColumns: ['id']
          },
        ]
      }
      ProfileAchievement: {
        Row: {
          achieved_year: number
          created_at: string
          description: string | null
          id: string
          is_featured: boolean
          profile_id: string
          sort_order: number
          team_id: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          achieved_year: number
          created_at?: string
          description?: string | null
          id?: string
          is_featured?: boolean
          profile_id: string
          sort_order?: number
          team_id?: string | null
          title: string
        }
        Update: {
          achieved_year?: number
          created_at?: string
          description?: string | null
          id?: string
          is_featured?: boolean
          profile_id?: string
          sort_order?: number
          team_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: 'ProfileAchievement_profile_id_fkey'
            columns: ['profile_id']
            isOneToOne: false
            referencedRelation: 'Profile'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'ProfileAchievement_team_id_fkey'
            columns: ['team_id']
            isOneToOne: false
            referencedRelation: 'StudentTeam'
            referencedColumns: ['id']
          },
        ]
      }
      ProfileExperience: {
        Row: {
          activity_name: string
          description: string | null
          ended_on: string | null
          id: string
          organization: string | null
          profile_id: string
          sort_order: number
          started_on: string
        }
        ComputedFields: never
        Insert: {
          activity_name: string
          description?: string | null
          ended_on?: string | null
          id?: string
          organization?: string | null
          profile_id: string
          sort_order?: number
          started_on: string
        }
        Update: {
          activity_name?: string
          description?: string | null
          ended_on?: string | null
          id?: string
          organization?: string | null
          profile_id?: string
          sort_order?: number
          started_on?: string
        }
        Relationships: [
          {
            foreignKeyName: 'ProfileExperience_profile_id_fkey'
            columns: ['profile_id']
            isOneToOne: false
            referencedRelation: 'Profile'
            referencedColumns: ['id']
          },
        ]
      }
      ProfileTag: {
        Row: {
          level_label: string | null
          profile_id: string
          sort_order: number
          tag_id: number
        }
        ComputedFields: never
        Insert: {
          level_label?: string | null
          profile_id: string
          sort_order?: number
          tag_id: number
        }
        Update: {
          level_label?: string | null
          profile_id?: string
          sort_order?: number
          tag_id?: number
        }
        Relationships: [
          {
            foreignKeyName: 'ProfileTag_profile_id_fkey'
            columns: ['profile_id']
            isOneToOne: false
            referencedRelation: 'Profile'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'ProfileTag_tag_id_fkey'
            columns: ['tag_id']
            isOneToOne: false
            referencedRelation: 'FieldInterest'
            referencedColumns: ['tag_id']
          },
          {
            foreignKeyName: 'ProfileTag_tag_id_fkey'
            columns: ['tag_id']
            isOneToOne: false
            referencedRelation: 'Tag'
            referencedColumns: ['id']
          },
        ]
      }
      ReasonOption: {
        Row: {
          code: string
          id: number
          is_active: boolean
          is_other: boolean
          label: string
          reason_context: Database['public']['Enums']['ReasonContext']
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          code: string
          id?: never
          is_active?: boolean
          is_other?: boolean
          label: string
          reason_context: Database['public']['Enums']['ReasonContext']
          sort_order?: number
        }
        Update: {
          code?: string
          id?: never
          is_active?: boolean
          is_other?: boolean
          label?: string
          reason_context?: Database['public']['Enums']['ReasonContext']
          sort_order?: number
        }
        Relationships: []
      }
      SpamReport: {
        Row: {
          created_at: string
          handled_at: string | null
          handled_by: string | null
          id: string
          note: string | null
          request_count: number
          request_ids: string[]
          sender_id: string
          status: Database['public']['Enums']['SpamReportStatus']
          updated_at: string
          window_end: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          note?: string | null
          request_count: number
          request_ids: string[]
          sender_id: string
          status?: Database['public']['Enums']['SpamReportStatus']
          updated_at?: string
          window_end: string
          window_start: string
        }
        Update: {
          created_at?: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          note?: string | null
          request_count?: number
          request_ids?: string[]
          sender_id?: string
          status?: Database['public']['Enums']['SpamReportStatus']
          updated_at?: string
          window_end?: string
          window_start?: string
        }
        Relationships: [
          {
            foreignKeyName: 'SpamReport_handled_by_fkey'
            columns: ['handled_by']
            isOneToOne: false
            referencedRelation: 'Profile'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'SpamReport_sender_id_fkey'
            columns: ['sender_id']
            isOneToOne: false
            referencedRelation: 'Profile'
            referencedColumns: ['id']
          },
        ]
      }
      StudentTeam: {
        Row: {
          avatar_url: string | null
          created_at: string
          created_by: string
          deleted_at: string | null
          description: string | null
          id: string
          join_code: string | null
          name: string
          team_type: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          created_by: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          join_code?: string | null
          name: string
          team_type?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          created_by?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          join_code?: string | null
          name?: string
          team_type?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'StudentTeam_created_by_fkey'
            columns: ['created_by']
            isOneToOne: false
            referencedRelation: 'Profile'
            referencedColumns: ['id']
          },
        ]
      }
      SystemSetting: {
        Row: {
          description: string | null
          setting_key: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          setting_key: string
          updated_at?: string
          updated_by?: string | null
          value: NonNullable<Json>
        }
        Update: {
          description?: string | null
          setting_key?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: 'SystemSetting_updated_by_fkey'
            columns: ['updated_by']
            isOneToOne: false
            referencedRelation: 'Profile'
            referencedColumns: ['id']
          },
        ]
      }
      Tag: {
        Row: {
          created_at: string
          created_by: string | null
          id: number
          is_active: boolean
          name: string
          slug: string
          tag_kind: Database['public']['Enums']['TagKind']
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: never
          is_active?: boolean
          name: string
          slug: string
          tag_kind: Database['public']['Enums']['TagKind']
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: never
          is_active?: boolean
          name?: string
          slug?: string
          tag_kind?: Database['public']['Enums']['TagKind']
        }
        Relationships: [
          {
            foreignKeyName: 'Tag_created_by_fkey'
            columns: ['created_by']
            isOneToOne: false
            referencedRelation: 'Profile'
            referencedColumns: ['id']
          },
        ]
      }
      TeamMember: {
        Row: {
          expires_at: string | null
          invited_at: string | null
          invited_by: string | null
          joined_at: string | null
          left_at: string | null
          member_role: Database['public']['Enums']['TeamRole']
          membership_status: Database['public']['Enums']['TeamMembershipStatus']
          profile_id: string
          responded_at: string | null
          team_id: string
        }
        ComputedFields: never
        Insert: {
          expires_at?: string | null
          invited_at?: string | null
          invited_by?: string | null
          joined_at?: string | null
          left_at?: string | null
          member_role?: Database['public']['Enums']['TeamRole']
          membership_status?: Database['public']['Enums']['TeamMembershipStatus']
          profile_id: string
          responded_at?: string | null
          team_id: string
        }
        Update: {
          expires_at?: string | null
          invited_at?: string | null
          invited_by?: string | null
          joined_at?: string | null
          left_at?: string | null
          member_role?: Database['public']['Enums']['TeamRole']
          membership_status?: Database['public']['Enums']['TeamMembershipStatus']
          profile_id?: string
          responded_at?: string | null
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'TeamMember_invited_by_fkey'
            columns: ['invited_by']
            isOneToOne: false
            referencedRelation: 'Profile'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'TeamMember_profile_id_fkey'
            columns: ['profile_id']
            isOneToOne: false
            referencedRelation: 'Profile'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'TeamMember_team_id_fkey'
            columns: ['team_id']
            isOneToOne: false
            referencedRelation: 'StudentTeam'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Views: {
      ConnectionDashboard: {
        Row: {
          applicant_id: string | null
          applicant_name: string | null
          applicant_type: Database['public']['Enums']['ApplicantType']
          company_id: string
          company_logo_url: string | null
          company_name: string
          company_owner_id: string
          company_rating: number | null
          created_at: string
          direction: Database['public']['Enums']['RequestDirection']
          ended_at: string | null
          ended_by: string | null
          execution_days: number | null
          expected_end_at: string | null
          expires_at: string
          id: string
          is_overdue: boolean | null
          item_id: string | null
          item_title: string | null
          phase: Database['public']['Enums']['ConnectionPhase'] | null
          problem_deleted: boolean | null
          problem_hidden: boolean | null
          problem_id: string | null
          problem_title: string | null
          progress_percent: number | null
          proposal_approved_at: string | null
          requested_by: string
          responded_at: string | null
          response_days: number | null
          revision_no: number
          started_at: string | null
          status: Database['public']['Enums']['ConnectionStatus']
          target: string | null
          team_id: string | null
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: 'Company_owner_id_fkey'
            columns: ['company_owner_id']
            isOneToOne: true
            referencedRelation: 'Profile'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'ConnectionRequest_applicant_id_fkey'
            columns: ['applicant_id']
            isOneToOne: false
            referencedRelation: 'Profile'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'ConnectionRequest_company_id_fkey'
            columns: ['company_id']
            isOneToOne: false
            referencedRelation: 'Company'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'ConnectionRequest_ended_by_fkey'
            columns: ['ended_by']
            isOneToOne: false
            referencedRelation: 'Profile'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'ConnectionRequest_problem_id_fkey'
            columns: ['problem_id']
            isOneToOne: false
            referencedRelation: 'BusinessProblem'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'ConnectionRequest_requested_by_fkey'
            columns: ['requested_by']
            isOneToOne: false
            referencedRelation: 'Profile'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'ConnectionRequest_team_id_fkey'
            columns: ['team_id']
            isOneToOne: false
            referencedRelation: 'StudentTeam'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'fk_cr_item'
            columns: ['item_id', 'team_id']
            isOneToOne: false
            referencedRelation: 'PortfolioItem'
            referencedColumns: ['id', 'team_id']
          },
          {
            foreignKeyName: 'fk_cr_item_id'
            columns: ['item_id']
            isOneToOne: false
            referencedRelation: 'PortfolioItem'
            referencedColumns: ['id']
          },
        ]
      }
      ConnectionProgress: {
        Row: {
          connection_id: string
          progress_percent: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      FieldInterest: {
        Row: {
          approved_problems: number | null
          company_initiated_requests: number | null
          field_name: string
          tag_id: number
        }
        ComputedFields: never
        Relationships: []
      }
      ModerationQueue: {
        Row: {
          author_name: string | null
          created_by: string
          expires_at: string
          owner_name: string | null
          post_code: string
          post_id: string
          post_type: Database['public']['Enums']['PostType']
          review_id: string
          submission_no: number
          submitted_at: string
          title: string
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: 'Post_created_by_fkey'
            columns: ['created_by']
            isOneToOne: false
            referencedRelation: 'Profile'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Functions: {
      admin_list_accounts: {
        Args: { p_limit?: number; p_offset?: number; p_query?: string; p_role?: string; p_status?: string }
        Returns: {
          company_name: string
          created_at: string
          email: string
          faculty_name: string
          full_name: string
          id: string
          is_active: boolean
          last_sign_in_at: string
          major: string
          role: Database['public']['Enums']['UserRole']
          signup_pending: boolean
          student_code: string
          total_count: number
        }[]
      }
      admin_update_account: { Args: { p: Json; p_user: string }; Returns: undefined }
      attachment_link: { Args: { p_id: string }; Returns: Json }
      complete_connection: {
        Args: {
          p_comment?: string
          p_deliverable_name?: string
          p_id: string
          p_outcome_summary?: string
          p_rating: number
        }
        Returns: undefined
      }
      complete_signup: { Args: { p: Json }; Returns: undefined }
      create_business_problem: { Args: { p: Json }; Returns: string }
      create_portfolio_item: { Args: { p: Json }; Returns: string }
      custom_access_token_hook: { Args: { event: Json }; Returns: Json }
      delete_pending_post: { Args: { p_post: string }; Returns: string[] }
      discard_connection_request: { Args: { p_id: string }; Returns: undefined }
      get_team_join_code: { Args: { p_team: string }; Returns: string }
      home_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      increment_post_view: { Args: { p_post: string }; Returns: undefined }
      join_team_by_code: { Args: { p_code: string }; Returns: string }
      list_busy_members: {
        Args: { p_connection?: string; p_team?: string }
        Returns: { full_name: string; profile_id: string }[]
      }
      list_spam_reports: {
        Args: { p_status?: Database['public']['Enums']['SpamReportStatus'] }
        Returns: {
          created_at: string
          handled_at: string
          handled_by: string
          handled_by_name: string
          id: string
          note: string
          request_count: number
          request_ids: string[]
          sender_id: string
          sender_name: string
          sender_role: Database['public']['Enums']['UserRole']
          status: Database['public']['Enums']['SpamReportStatus']
          window_end: string
          window_start: string
        }[]
      }
      platform_scale: { Args: Record<PropertyKey, never>; Returns: string }
      resolve_spam_report: {
        Args: { p_id: string; p_note?: string; p_status: Database['public']['Enums']['SpamReportStatus'] }
        Returns: undefined
      }
      review_post: {
        Args: {
          p_allow_resubmit?: boolean
          p_decision: string
          p_post: string
          p_reason_note?: string
          p_reason_option_id?: number
        }
        Returns: undefined
      }
      save_student_profile: { Args: { p: Json }; Returns: undefined }
      scan_connection_spam: { Args: Record<PropertyKey, never>; Returns: number }
      search_students: {
        Args: { p_limit?: number; p_query: string }
        Returns: {
          avatar_url: string
          cohort: string
          full_name: string
          id: string
          major: string
          student_code: string
        }[]
      }
      transfer_team_leadership: { Args: { p_new_leader: string; p_team: string }; Returns: undefined }
      update_connection_request: { Args: { p: Json; p_id: string }; Returns: undefined }
      update_post: { Args: { p: Json; p_post: string }; Returns: undefined }
    }
    Enums: {
      ApplicantType: 'team' | 'individual'
      AttachmentKind: 'post_file' | 'proposal' | 'deliverable' | 'termination_agreement' | 'handover_photo'
      CollaborationType: 'research_funded' | 'research_unfunded' | 'internship' | 'other'
      ConnectionMailKind: 'request' | 'accept' | 'reject'
      ConnectionPhase: 'proposal_review' | 'execution' | 'closing'
      ConnectionStatus:
        'pending' | 'expired' | 'rejected' | 'withdrawn' | 'in_progress' | 'cancelled' | 'completed'
      ContentItemKind: 'requirement' | 'deliverable' | 'benefit' | 'highlight'
      EmailStatus: 'not_required' | 'pending' | 'sent' | 'failed'
      MilestoneStatus: 'pending' | 'completed'
      NotificationCategory: 'review' | 'connection' | 'group' | 'system'
      NotificationType:
        | 'review_submitted'
        | 'review_resubmitted'
        | 'review_approved'
        | 'review_rejected'
        | 'review_expired'
        | 'connection_received'
        | 'connection_accepted'
        | 'connection_rejected'
        | 'connection_expired'
        | 'connection_withdrawn'
        | 'connection_cancelled'
        | 'connection_completed'
        | 'connection_progress'
        | 'connection_overdue_reminder'
        | 'problem_deadline_approaching'
        | 'team_invitation_received'
        | 'team_invitation_accepted'
        | 'team_member_joined'
        | 'system'
        | 'connection_updated'
        | 'connection_proposal_approved'
        | 'connection_proposal_rejected'
        | 'connection_execution_done'
      ParticipantRole: 'member' | 'advisor' | 'company_rep'
      PostReviewStatus: 'pending' | 'approved' | 'rejected' | 'expired'
      PostType: 'business_problem' | 'project' | 'product' | 'paper'
      ProjectForm: 'graduation_project' | 'course_project' | 'research_project' | 'other'
      ReasonContext: 'post_rejection' | 'connection_rejection' | 'connection_cancellation'
      RequestDirection: 'team_to_company' | 'company_to_team'
      ReviewerSide: 'company' | 'team'
      SolveStatus: 'open' | 'in_progress' | 'solved'
      SpamReportStatus: 'open' | 'dismissed' | 'confirmed'
      TagKind:
        | 'field'
        | 'skill'
        | 'programming_language'
        | 'technology'
        | 'foreign_language'
        | 'solution'
        | 'industry'
      TeamMembershipStatus: 'invited' | 'active' | 'declined' | 'revoked' | 'expired' | 'left'
      TeamRole: 'leader' | 'member'
      UserRole: 'student' | 'company' | 'lecturer' | 'admin'
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    keyof (DefaultSchema['Tables'] & DefaultSchema['Views']) | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      ApplicantType: ['team', 'individual'],
      AttachmentKind: ['post_file', 'proposal', 'deliverable', 'termination_agreement', 'handover_photo'],
      CollaborationType: ['research_funded', 'research_unfunded', 'internship', 'other'],
      ConnectionMailKind: ['request', 'accept', 'reject'],
      ConnectionPhase: ['proposal_review', 'execution', 'closing'],
      ConnectionStatus: [
        'pending',
        'expired',
        'rejected',
        'withdrawn',
        'in_progress',
        'cancelled',
        'completed',
      ],
      ContentItemKind: ['requirement', 'deliverable', 'benefit', 'highlight'],
      EmailStatus: ['not_required', 'pending', 'sent', 'failed'],
      MilestoneStatus: ['pending', 'completed'],
      NotificationCategory: ['review', 'connection', 'group', 'system'],
      NotificationType: [
        'review_submitted',
        'review_resubmitted',
        'review_approved',
        'review_rejected',
        'review_expired',
        'connection_received',
        'connection_accepted',
        'connection_rejected',
        'connection_expired',
        'connection_withdrawn',
        'connection_cancelled',
        'connection_completed',
        'connection_progress',
        'connection_overdue_reminder',
        'problem_deadline_approaching',
        'team_invitation_received',
        'team_invitation_accepted',
        'team_member_joined',
        'system',
        'connection_updated',
        'connection_proposal_approved',
        'connection_proposal_rejected',
        'connection_execution_done',
      ],
      ParticipantRole: ['member', 'advisor', 'company_rep'],
      PostReviewStatus: ['pending', 'approved', 'rejected', 'expired'],
      PostType: ['business_problem', 'project', 'product', 'paper'],
      ProjectForm: ['graduation_project', 'course_project', 'research_project', 'other'],
      ReasonContext: ['post_rejection', 'connection_rejection', 'connection_cancellation'],
      RequestDirection: ['team_to_company', 'company_to_team'],
      ReviewerSide: ['company', 'team'],
      SolveStatus: ['open', 'in_progress', 'solved'],
      SpamReportStatus: ['open', 'dismissed', 'confirmed'],
      TagKind: [
        'field',
        'skill',
        'programming_language',
        'technology',
        'foreign_language',
        'solution',
        'industry',
      ],
      TeamMembershipStatus: ['invited', 'active', 'declined', 'revoked', 'expired', 'left'],
      TeamRole: ['leader', 'member'],
      UserRole: ['student', 'company', 'lecturer', 'admin'],
    },
  },
} as const
