// Hand-written types matching supabase/migrations/0001_initial_schema.sql.
// Once the Supabase project is set up, regenerate with:
//   npx supabase gen types typescript --project-id <project-id> > src/lib/types/database.types.ts

export type RegulatoryNotificationKind =
  | "serious_incident" | "abuse_allegation" | "complaint_serious_incident" | "complaint_breach"
  | "wwcc_status_change" | "reportable_conduct" | "mandatory_report" | "change_of_circumstances"
  | "infectious_disease" | "other";

export type EnergyLevel = "calm" | "moderate" | "high";
export type GroupSizeFit = "solo" | "small_group" | "whole_group";
export type GenerationMode = "materials" | "time" | "outcome" | "interest" | "surprise_me" | "shared_library";
export type RiskLikelihood = "rare" | "unlikely" | "possible" | "likely" | "almost_certain";
export type RiskConsequence = "insignificant" | "minor" | "moderate" | "significant" | "major";
export type RiskRating = "low" | "medium" | "high" | "extreme";
export type MilestoneDomain = "gross_motor" | "fine_motor" | "language" | "social_emotional" | "cognitive" | "physical";
export type ProfileRole = "educator" | "parent";
export type ChildInviteStatus = "pending" | "accepted" | "expired" | "revoked";
export type QipItemType = "strength" | "improvement";
export type QipItemPriority = "low" | "medium" | "high";
export type QipItemStatus = "not_started" | "in_progress" | "achieved";
export type IncidentRecordType = "incident" | "injury" | "trauma" | "illness";
export type PermissionSlipType = "excursion_consent" | "photo_media_consent" | "medication_authorisation" | "other";
export type PermissionSlipStatus = "draft" | "sent" | "closed";
export type MaterialCategory = "classroom" | "food";
export type WaitingListStatus = "enquiry" | "waitlisted" | "offered" | "enrolled" | "declined" | "withdrawn";
export interface RoutineBlock {
  id: string;
  time: string;
  title: string;
  duration_minutes: number;
  notes?: string;
  activity_id?: string | null;
  type: "routine" | "activity" | "meal" | "rest" | "outdoor" | "transition";
}
export interface QipCheckinResponse {
  qa: number;
  question: string;
  answer: "yes" | "mostly" | "no";
  notes: string;
}

export type InvoiceStatus = "draft" | "sent" | "paid" | "overdue" | "cancelled";
export type SessionPreference = "full_day" | "morning" | "afternoon" | "flexible";
export type StaffRole = "director" | "2ic" | "staff";
export type StaffMembershipStatus = "active" | "removed";
export type StaffInviteRole = "2ic" | "staff";
export type StaffInviteStatus = "pending" | "accepted" | "expired" | "revoked";

export type AttendanceStatus = "absent" | "signed_in" | "signed_out";
export type RatioTier = "under_2" | "2_to_3" | "3_to_6" | "school_age" | "unknown";

export type MedicationRoute = "oral" | "topical" | "inhaled" | "eye_drops" | "ear_drops" | "nasal" | "injection" | "other";
export type AuthorisationMethod = "written_form" | "verbal" | "standing_order" | "health_plan";
export type ShiftType = "morning" | "afternoon" | "full_day" | "split";
export type VisitorType = "volunteer" | "contractor" | "delivery" | "government_inspector" | "student_placement" | "parent_observer" | "other";

export type PosterTheme = "coral" | "sage" | "amber" | "ink" | "plain";
export type PosterImageSource = "upload" | "stock";

export type CulturalDayConfidence = "high" | "approximate";

export interface CulturalDay {
  name: string;
  date: string;
  origin: string;
  note: string;
  confidence: CulturalDayConfidence;
}

export type ProgramStatus = "draft" | "published";

export interface ProgramBlock {
  key: string;
  label: string;
}

export interface Hazard {
  hazard: string;
  who_could_be_harmed: string;
  likelihood: RiskLikelihood;
  consequence: RiskConsequence;
  risk_rating: RiskRating;
  control_measures: string[];
}

// One structural unit of a policy's procedure section (heading/list
// item/paragraph), preserving how it looked in the source document instead
// of flattening everything into plain strings.
export type PolicyStepType = "heading" | "list_item" | "paragraph";

export interface PolicyStep {
  type: PolicyStepType;
  level: number;
  text: string;
}

/** The editable content of a policy, as saved in policy_versions / proposals. */
export interface PolicySnapshot {
  title: string;
  purpose: string | null;
  scope: string | null;
  procedure_steps: PolicyStep[];
  related_legislation: string[];
}

export type SleepPosition = "back" | "side" | "tummy" | "upright";

export type ChangeProposalKind = "policy" | "qip_item" | "qip_checkin" | "qip_general";
export type ChangeProposalStatus = "open" | "accepted" | "declined" | "withdrawn";

/** policy: the full proposed policy (and what it was based on, for the side-by-side view). qip_item: a status to apply if accepted. */
export type ChangeProposalPayload =
  | { policy: PolicySnapshot; base: PolicySnapshot }
  | { status: "not_started" | "in_progress" | "achieved" };

export interface Database {
  public: {
    Tables: {
      eylf_outcomes: {
        Row: {
          id: string;
          code: string;
          outcome_number: number;
          outcome_title: string;
          sub_outcome_text: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          code: string;
          outcome_number: number;
          outcome_title: string;
          sub_outcome_text: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["eylf_outcomes"]["Insert"]>;
        Relationships: [];
      };
      children: {
        Row: {
          id: string;
          owner_user_id: string;
          first_name: string;
          date_of_birth: string | null;
          current_interests: string | null;
          additional_needs: string | null;
          address: string | null;
          medical_practice_name: string | null;
          medical_practice_phone: string | null;
          medicare_number: string | null;
          medical_conditions: string | null;
          is_anaphylaxis_risk: boolean;
          medical_management_plan: string | null;
          dietary_restrictions: string | null;
          immunisation_status: "up_to_date" | "medical_exemption" | "approved_catch_up" | "not_sighted" | "overdue" | null;
          immunisation_checked_date: string | null;
          immunisation_notes: string | null;
          room_id: string | null;
          enrolment_ended_at: string | null;
          enrolment_proof_exemption_category: "out_of_home_care" | "guardianship_order" | "atsi" | "emergency_care" | "state_of_emergency" | null;
          enrolment_proof_exemption_deadline: string | null;
          created_at: string;
          home_language: string | null;
          cultural_background: string | null;
          atsi_status: "aboriginal" | "torres_strait_islander" | "both" | "neither" | "not_stated" | null;
          court_orders_held: boolean;
          court_order_details: string | null;
          cwa_confirmed_at: string | null;
          cwa_confirmed_by_name: string | null;
          cwa_reference: string | null;
          family_access_revoked_at: string | null;
          media_consent_on: string | null;
          media_consent_refused: boolean;
          media_consent_note: string | null;
          media_consent_group: boolean;
          media_consent_display: boolean;
          media_consent_public: boolean;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          first_name: string;
          date_of_birth?: string | null;
          current_interests?: string | null;
          additional_needs?: string | null;
          address?: string | null;
          medical_practice_name?: string | null;
          medical_practice_phone?: string | null;
          medicare_number?: string | null;
          medical_conditions?: string | null;
          is_anaphylaxis_risk?: boolean;
          medical_management_plan?: string | null;
          dietary_restrictions?: string | null;
          immunisation_status?: "up_to_date" | "medical_exemption" | "approved_catch_up" | "not_sighted" | "overdue" | null;
          immunisation_checked_date?: string | null;
          immunisation_notes?: string | null;
          room_id?: string | null;
          enrolment_ended_at?: string | null;
          enrolment_proof_exemption_category?: "out_of_home_care" | "guardianship_order" | "atsi" | "emergency_care" | "state_of_emergency" | null;
          enrolment_proof_exemption_deadline?: string | null;
          created_at?: string;
          home_language?: string | null;
          cultural_background?: string | null;
          atsi_status?: "aboriginal" | "torres_strait_islander" | "both" | "neither" | "not_stated" | null;
          court_orders_held?: boolean;
          court_order_details?: string | null;
          cwa_confirmed_at?: string | null;
          cwa_confirmed_by_name?: string | null;
          cwa_reference?: string | null;
          family_access_revoked_at?: string | null;
          media_consent_on?: string | null;
          media_consent_refused?: boolean;
          media_consent_note?: string | null;
          media_consent_group?: boolean;
          media_consent_display?: boolean;
          media_consent_public?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["children"]["Insert"]>;
        Relationships: [];
      };
      wall_posts: {
        Row: {
          id: string;
          educator_user_id: string;
          author_user_id: string;
          author_role: "educator" | "parent";
          body: string;
          status: "pending" | "approved" | "rejected";
          moderated_by: string | null;
          moderated_at: string | null;
          rejection_reason: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          educator_user_id: string;
          author_user_id: string;
          author_role: "educator" | "parent";
          body: string;
          status?: "pending" | "approved" | "rejected";
          moderated_by?: string | null;
          moderated_at?: string | null;
          rejection_reason?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["wall_posts"]["Insert"]>;
        Relationships: [];
      };
      conversations: {
        Row: {
          id: string;
          parent_child_link_id: string;
          educator_user_id: string;
          parent_user_id: string;
          child_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          parent_child_link_id: string;
          educator_user_id: string;
          parent_user_id: string;
          child_id: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["conversations"]["Insert"]>;
        Relationships: [];
      };
      messages: {
        Row: {
          id: string;
          conversation_id: string;
          sender_user_id: string;
          body: string;
          created_at: string;
          read_at: string | null;
        };
        Insert: {
          id?: string;
          conversation_id: string;
          sender_user_id: string;
          body: string;
          created_at?: string;
          read_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["messages"]["Insert"]>;
        Relationships: [];
      };
      rooms: {
        Row: {
          id: string;
          owner_user_id: string;
          name: string;
          sort_order: number;
          capacity: number | null;
          min_age_months: number | null;
          max_age_months: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          name: string;
          sort_order?: number;
          capacity?: number | null;
          min_age_months?: number | null;
          max_age_months?: number | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["rooms"]["Insert"]>;
        Relationships: [];
      };
      room_staff_counts: {
        Row: {
          id: string;
          owner_user_id: string;
          room_id: string;
          date: string;
          staff_count: number;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          room_id: string;
          date: string;
          staff_count: number;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["room_staff_counts"]["Insert"]>;
        Relationships: [];
      };
      child_contacts: {
        Row: {
          id: string;
          child_id: string;
          owner_user_id: string;
          full_name: string;
          relationship: string | null;
          phone: string | null;
          email: string | null;
          address: string | null;
          is_parent_guardian: boolean;
          is_emergency_contact: boolean;
          is_authorised_nominee: boolean;
          can_consent_medical_treatment: boolean;
          can_authorise_medication: boolean;
          can_authorise_excursions: boolean;
          is_not_authorised_to_collect: boolean;
          restriction_notes: string | null;
          notes: string | null;
          created_at: string;
          can_authorise_transport: boolean;
        };
        Insert: {
          id?: string;
          child_id: string;
          owner_user_id: string;
          full_name: string;
          relationship?: string | null;
          phone?: string | null;
          email?: string | null;
          address?: string | null;
          is_parent_guardian?: boolean;
          is_emergency_contact?: boolean;
          is_authorised_nominee?: boolean;
          can_consent_medical_treatment?: boolean;
          can_authorise_medication?: boolean;
          can_authorise_excursions?: boolean;
          is_not_authorised_to_collect?: boolean;
          restriction_notes?: string | null;
          notes?: string | null;
          created_at?: string;
          can_authorise_transport?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["child_contacts"]["Insert"]>;
        Relationships: [];
      };
      child_enrolment_submissions: {
        Row: {
          id: string;
          child_id: string;
          educator_user_id: string;
          submitted_by: string;
          first_name: string | null;
          date_of_birth: string | null;
          current_interests: string | null;
          additional_needs: string | null;
          address: string | null;
          medical_practice_name: string | null;
          medical_practice_phone: string | null;
          medicare_number: string | null;
          medical_conditions: string | null;
          is_anaphylaxis_risk: boolean | null;
          medical_management_plan: string | null;
          dietary_restrictions: string | null;
          status: "pending" | "approved" | "rejected";
          moderated_by: string | null;
          moderated_at: string | null;
          rejection_reason: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          child_id: string;
          educator_user_id: string;
          submitted_by: string;
          first_name?: string | null;
          date_of_birth?: string | null;
          current_interests?: string | null;
          additional_needs?: string | null;
          address?: string | null;
          medical_practice_name?: string | null;
          medical_practice_phone?: string | null;
          medicare_number?: string | null;
          medical_conditions?: string | null;
          is_anaphylaxis_risk?: boolean | null;
          medical_management_plan?: string | null;
          dietary_restrictions?: string | null;
          status?: "pending" | "approved" | "rejected";
          moderated_by?: string | null;
          moderated_at?: string | null;
          rejection_reason?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["child_enrolment_submissions"]["Insert"]>;
        Relationships: [];
      };
      child_enrolment_documents: {
        Row: {
          id: string;
          child_id: string;
          educator_user_id: string;
          uploaded_by: string;
          document_type: "immunisation_statement" | "medical_management_plan" | "court_order" | "enrolment_form" | "other";
          storage_path: string;
          original_filename: string;
          file_size: number | null;
          mime_type: string | null;
          notes: string | null;
          status: "pending" | "approved" | "rejected";
          reviewed_by: string | null;
          reviewed_at: string | null;
          rejection_reason: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          child_id: string;
          educator_user_id: string;
          uploaded_by: string;
          document_type: "immunisation_statement" | "medical_management_plan" | "court_order" | "enrolment_form" | "other";
          storage_path: string;
          original_filename: string;
          file_size?: number | null;
          mime_type?: string | null;
          notes?: string | null;
          status?: "pending" | "approved" | "rejected";
          reviewed_by?: string | null;
          reviewed_at?: string | null;
          rejection_reason?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["child_enrolment_documents"]["Insert"]>;
        Relationships: [];
      };
      child_contact_submissions: {
        Row: {
          id: string;
          child_id: string;
          educator_user_id: string;
          submitted_by: string;
          action: "add" | "update" | "remove";
          existing_contact_id: string | null;
          full_name: string | null;
          relationship: string | null;
          phone: string | null;
          email: string | null;
          address: string | null;
          is_parent_guardian: boolean;
          is_emergency_contact: boolean;
          is_authorised_nominee: boolean;
          can_consent_medical_treatment: boolean;
          can_authorise_medication: boolean;
          can_authorise_excursions: boolean;
          notes: string | null;
          status: "pending" | "approved" | "rejected";
          moderated_by: string | null;
          moderated_at: string | null;
          rejection_reason: string | null;
          created_at: string;
          can_authorise_transport: boolean;
        };
        Insert: {
          id?: string;
          child_id: string;
          educator_user_id: string;
          submitted_by: string;
          action: "add" | "update" | "remove";
          existing_contact_id?: string | null;
          full_name?: string | null;
          relationship?: string | null;
          phone?: string | null;
          email?: string | null;
          address?: string | null;
          is_parent_guardian?: boolean;
          is_emergency_contact?: boolean;
          is_authorised_nominee?: boolean;
          can_consent_medical_treatment?: boolean;
          can_authorise_medication?: boolean;
          can_authorise_excursions?: boolean;
          notes?: string | null;
          status?: "pending" | "approved" | "rejected";
          moderated_by?: string | null;
          moderated_at?: string | null;
          rejection_reason?: string | null;
          created_at?: string;
          can_authorise_transport?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["child_contact_submissions"]["Insert"]>;
        Relationships: [];
      };
      materials: {
        Row: {
          id: string;
          owner_user_id: string;
          name: string;
          category: MaterialCategory;
          quantity: number | null;
          unit: string | null;
          low_stock_threshold: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          name: string;
          category?: MaterialCategory;
          quantity?: number | null;
          unit?: string | null;
          low_stock_threshold?: number | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["materials"]["Insert"]>;
        Relationships: [];
      };
      generated_activities: {
        Row: {
          id: string;
          owner_user_id: string;
          title: string;
          summary: string;
          steps: string[];
          materials_used: string[];
          reflection_prompts: string[];
          age_range: string | null;
          duration_minutes: number | null;
          energy_level: EnergyLevel | null;
          group_size_fit: GroupSizeFit | null;
          generation_mode: GenerationMode;
          is_archived: boolean;
          created_at: string;
          suggested_template:
            | "name_trace"
            | "name_colouring"
            | "name_label"
            | "letter_colouring"
            | "drawing_frame"
            | "writing_lines"
            | "card_set"
            | "matching_pairs"
            | "counting_groups"
            | "letter_trace"
            | "trace_maze"
            | "dot_to_dot"
            | "odd_one_out"
            | "feelings_checkin"
            | "cut_and_sort"
            | null;
          card_items: string[];
          card_pairs: boolean;
          image_subject: string | null;
          clipart_id: string | null;
          letter_text: string | null;
          matching_left: string[];
          matching_right: string[];
          counting_groups: { emoji: string; label: string; count: number }[];
          maze_start_emoji: string | null;
          maze_end_emoji: string | null;
          dot_to_dot_shape: string | null;
          odd_one_out_same: string[];
          odd_one_out_different: string | null;
          cut_and_sort_groups: { label: string; items: string[] }[];
          topic_tags: string[];
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          title: string;
          summary: string;
          steps?: string[];
          materials_used?: string[];
          reflection_prompts?: string[];
          age_range?: string | null;
          duration_minutes?: number | null;
          energy_level?: EnergyLevel | null;
          group_size_fit?: GroupSizeFit | null;
          generation_mode: GenerationMode;
          is_archived?: boolean;
          created_at?: string;
          suggested_template?:
            | "name_trace"
            | "name_colouring"
            | "name_label"
            | "letter_colouring"
            | "drawing_frame"
            | "writing_lines"
            | "card_set"
            | "matching_pairs"
            | "counting_groups"
            | "letter_trace"
            | "trace_maze"
            | "dot_to_dot"
            | "odd_one_out"
            | "feelings_checkin"
            | "cut_and_sort"
            | null;
          card_items?: string[];
          card_pairs?: boolean;
          image_subject?: string | null;
          clipart_id?: string | null;
          letter_text?: string | null;
          matching_left?: string[];
          matching_right?: string[];
          counting_groups?: { emoji: string; label: string; count: number }[];
          maze_start_emoji?: string | null;
          maze_end_emoji?: string | null;
          dot_to_dot_shape?: string | null;
          odd_one_out_same?: string[];
          odd_one_out_different?: string | null;
          cut_and_sort_groups?: { label: string; items: string[] }[];
          topic_tags?: string[];
        };
        Update: Partial<Database["public"]["Tables"]["generated_activities"]["Insert"]>;
        Relationships: [];
      };
      shared_library_activities: {
        Row: {
          id: string;
          origin_owner_user_id: string;
          source_activity_id: string | null;
          title: string;
          summary: string | null;
          steps: string[];
          materials_used: string[];
          reflection_prompts: string[];
          age_range: string | null;
          duration_minutes: number | null;
          energy_level: EnergyLevel | null;
          group_size_fit: GroupSizeFit | null;
          eylf_codes: string[];
          topic_tags: string[];
          suggested_template: string | null;
          card_items: string[];
          card_pairs: boolean;
          image_subject: string | null;
          clipart_id: string | null;
          letter_text: string | null;
          matching_left: string[];
          matching_right: string[];
          counting_groups: { emoji: string; label: string; count: number }[];
          maze_start_emoji: string | null;
          maze_end_emoji: string | null;
          dot_to_dot_shape: string | null;
          odd_one_out_same: string[];
          odd_one_out_different: string | null;
          cut_and_sort_groups: { label: string; items: string[] }[];
          status: "pending_ai_review" | "ai_flagged" | "pending_admin_review" | "approved" | "rejected";
          ai_review_notes: string | null;
          ai_reviewed_at: string | null;
          admin_reviewed_by: string | null;
          admin_reviewed_at: string | null;
          admin_rejection_reason: string | null;
          submitted_at: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          origin_owner_user_id: string;
          source_activity_id?: string | null;
          title: string;
          summary?: string | null;
          steps?: string[];
          materials_used?: string[];
          reflection_prompts?: string[];
          age_range?: string | null;
          duration_minutes?: number | null;
          energy_level?: EnergyLevel | null;
          group_size_fit?: GroupSizeFit | null;
          eylf_codes?: string[];
          topic_tags?: string[];
          suggested_template?: string | null;
          card_items?: string[];
          card_pairs?: boolean;
          image_subject?: string | null;
          clipart_id?: string | null;
          letter_text?: string | null;
          matching_left?: string[];
          matching_right?: string[];
          counting_groups?: { emoji: string; label: string; count: number }[];
          maze_start_emoji?: string | null;
          maze_end_emoji?: string | null;
          dot_to_dot_shape?: string | null;
          odd_one_out_same?: string[];
          odd_one_out_different?: string | null;
          cut_and_sort_groups?: { label: string; items: string[] }[];
          status?: "pending_ai_review" | "ai_flagged" | "pending_admin_review" | "approved" | "rejected";
          ai_review_notes?: string | null;
          ai_reviewed_at?: string | null;
          admin_reviewed_by?: string | null;
          admin_reviewed_at?: string | null;
          admin_rejection_reason?: string | null;
          submitted_at?: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["shared_library_activities"]["Insert"]>;
        Relationships: [];
      };
      sparkplay_learning_settings: {
        Row: {
          owner_user_id: string;
          enabled: boolean;
          family_requests_enabled: boolean;
          family_weekly_limit: number;
          photos_allowed: boolean;
          credits_per_child_per_month: number;
          office_reserve_credits: number;
          updated_at: string;
        };
        Insert: {
          owner_user_id: string;
          enabled?: boolean;
          family_requests_enabled?: boolean;
          family_weekly_limit?: number;
          photos_allowed?: boolean;
          credits_per_child_per_month?: number;
          office_reserve_credits?: number;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["sparkplay_learning_settings"]["Insert"]>;
        Relationships: [];
      };
      staff_meetings: {
        Row: {
          id: string;
          owner_user_id: string;
          title: string;
          meeting_date: string;
          start_time: string | null;
          location: string | null;
          status: "planned" | "held";
          covers_from: string;
          attendee_ids: string[];
          apologies: string | null;
          general_notes: string | null;
          created_by: string;
          created_at: string;
          updated_at: string;
          finalised_at: string | null;
          finalised_by: string | null;
        };
        Insert: {
          owner_user_id: string;
          title?: string;
          meeting_date: string;
          start_time?: string | null;
          location?: string | null;
          covers_from: string;
          attendee_ids?: string[];
          apologies?: string | null;
          general_notes?: string | null;
        };
        Update: {
          title?: string;
          meeting_date?: string;
          start_time?: string | null;
          location?: string | null;
          attendee_ids?: string[];
          apologies?: string | null;
          general_notes?: string | null;
          finalised_at?: string | null;
        };
        Relationships: [];
      };
      meeting_agenda_items: {
        Row: {
          id: string;
          meeting_id: string;
          owner_user_id: string;
          position: number;
          section: "actions" | "goals" | "incidents" | "family" | "staff" | "compliance" | "general";
          title: string;
          detail: string | null;
          source_type: string | null;
          source_id: string | null;
          link: string | null;
          discussion_notes: string | null;
          decision: string | null;
          created_at: string;
        };
        Insert: {
          meeting_id: string;
          owner_user_id?: string;
          position?: number;
          section: "actions" | "goals" | "incidents" | "family" | "staff" | "compliance" | "general";
          title: string;
          detail?: string | null;
          source_type?: string | null;
          source_id?: string | null;
          link?: string | null;
          discussion_notes?: string | null;
          decision?: string | null;
        };
        Update: {
          position?: number;
          title?: string;
          detail?: string | null;
          discussion_notes?: string | null;
          decision?: string | null;
        };
        Relationships: [];
      };
      meeting_actions: {
        Row: {
          id: string;
          owner_user_id: string;
          meeting_id: string;
          agenda_item_id: string | null;
          description: string;
          assigned_to: string | null;
          due_date: string | null;
          status: "open" | "done" | "dropped";
          done_note: string | null;
          done_at: string | null;
          done_by: string | null;
          created_by: string;
          created_at: string;
        };
        Insert: {
          meeting_id: string;
          owner_user_id?: string;
          agenda_item_id?: string | null;
          description: string;
          assigned_to?: string | null;
          due_date?: string | null;
          status?: "open" | "done" | "dropped";
        };
        Update: {
          description?: string;
          assigned_to?: string | null;
          due_date?: string | null;
          status?: "open" | "done" | "dropped";
          done_note?: string | null;
        };
        Relationships: [];
      };
      meeting_suggestions: {
        Row: {
          id: string;
          owner_user_id: string;
          author_user_id: string;
          author_kind: "staff" | "family";
          child_id: string | null;
          category: "idea" | "concern" | "compliment" | "question";
          body: string;
          show_name: boolean;
          status: "open" | "on_agenda" | "discussed" | "closed";
          meeting_id: string | null;
          response: string | null;
          responded_at: string | null;
          responded_by: string | null;
          created_at: string;
        };
        Insert: {
          owner_user_id?: string;
          author_kind?: "staff" | "family";
          child_id?: string | null;
          category: "idea" | "concern" | "compliment" | "question";
          body: string;
          show_name?: boolean;
        };
        Update: {
          status?: "open" | "on_agenda" | "discussed" | "closed";
          meeting_id?: string | null;
          response?: string | null;
        };
        Relationships: [];
      };
      home_learning_tries: {
        Row: {
          id: string;
          idea_id: string;
          owner_user_id: string;
          child_id: string;
          created_by: string;
          note: string;
          photo_path: string | null;
          staff_seen_at: string | null;
          staff_seen_by: string | null;
          staff_reply: string | null;
          staff_reply_at: string | null;
          observation_id: string | null;
          created_at: string;
        };
        Insert: {
          idea_id: string;
          note?: string;
          photo_path?: string | null;
          owner_user_id?: string;
          child_id?: string;
          created_by?: string;
        };
        Update: {
          staff_seen_at?: string | null;
          staff_reply?: string | null;
          observation_id?: string | null;
        };
        Relationships: [];
      };
      home_learning_ideas: {
        Row: {
          id: string;
          owner_user_id: string;
          child_id: string;
          room_id: string | null;
          source: "educator" | "family";
          status: "draft" | "sent" | "discarded";
          title: string;
          why_this_idea: string;
          materials: string[];
          steps: string[];
          conversation_starters: string[];
          make_it_easier: string | null;
          make_it_harder: string | null;
          safety_note: string | null;
          eylf_codes: string[];
          observation_id: string | null;
          created_by: string | null;
          sent_by: string | null;
          sent_at: string | null;
          family_saved_at: string | null;
          family_dismissed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          child_id: string;
          room_id?: string | null;
          source?: "educator" | "family";
          status?: "draft" | "sent" | "discarded";
          title: string;
          why_this_idea?: string;
          materials?: string[];
          steps?: string[];
          conversation_starters?: string[];
          make_it_easier?: string | null;
          make_it_harder?: string | null;
          safety_note?: string | null;
          eylf_codes?: string[];
          observation_id?: string | null;
          created_by?: string | null;
          sent_by?: string | null;
          sent_at?: string | null;
          family_saved_at?: string | null;
          family_dismissed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["home_learning_ideas"]["Insert"]>;
        Relationships: [];
      };
      activity_eylf_links: {
        Row: {
          activity_id: string;
          eylf_outcome_id: string;
        };
        Insert: {
          activity_id: string;
          eylf_outcome_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["activity_eylf_links"]["Insert"]>;
        Relationships: [];
      };
      observations: {
        Row: {
          id: string;
          owner_user_id: string;
          child_id: string;
          activity_id: string | null;
          program_entry_id: string | null;
          note_text: string;
          photo_url: string | null;
          observed_at: string;
          created_at: string;
          shared_with_parent_at: string | null;
          shared_by: string | null;
          observation_type: string;
          observation_title: string | null;
          observation_context: string | null;
          photo_device_id: string | null;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          child_id: string;
          activity_id?: string | null;
          program_entry_id?: string | null;
          note_text: string;
          photo_url?: string | null;
          observed_at?: string;
          created_at?: string;
          shared_with_parent_at?: string | null;
          shared_by?: string | null;
          observation_type?: string;
          observation_title?: string | null;
          observation_context?: string | null;
          photo_device_id?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["observations"]["Insert"]>;
        Relationships: [];
      };
      observation_eylf_links: {
        Row: {
          observation_id: string;
          eylf_outcome_id: string;
        };
        Insert: {
          observation_id: string;
          eylf_outcome_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["observation_eylf_links"]["Insert"]>;
        Relationships: [];
      };
      risk_assessments: {
        Row: {
          id: string;
          owner_user_id: string;
          activity_id: string | null;
          title: string;
          context_notes: string | null;
          hazards: Hazard[];
          involves_excursion: boolean;
          involves_sleep_rest: boolean;
          involves_water: boolean;
          reviewed_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          activity_id?: string | null;
          title: string;
          context_notes?: string | null;
          hazards?: Hazard[];
          involves_excursion?: boolean;
          involves_sleep_rest?: boolean;
          involves_water?: boolean;
          reviewed_at?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["risk_assessments"]["Insert"]>;
        Relationships: [];
      };
      safe_work_procedures: {
        Row: {
          id: string;
          owner_user_id: string;
          task_title: string;
          task_description: string | null;
          ppe_required: string[];
          steps: string[];
          hazards: Hazard[];
          reviewed_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          task_title: string;
          task_description?: string | null;
          ppe_required?: string[];
          steps?: string[];
          hazards?: Hazard[];
          reviewed_at?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["safe_work_procedures"]["Insert"]>;
        Relationships: [];
      };
      policies: {
        Row: {
          id: string;
          owner_user_id: string;
          category: string;
          title: string;
          your_input: string;
          purpose: string | null;
          scope: string | null;
          procedure_steps: PolicyStep[];
          related_legislation: string[];
          suggested_additions: string[];
          reviewed_at: string | null;
          created_at: string;
          families_notified_at: string | null;
          change_effective_from: string | null;
          change_summary: string | null;
          updated_at: string | null;
          version: number;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          category: string;
          title: string;
          your_input: string;
          purpose?: string | null;
          scope?: string | null;
          procedure_steps?: PolicyStep[];
          related_legislation?: string[];
          suggested_additions?: string[];
          reviewed_at?: string | null;
          created_at?: string;
          families_notified_at?: string | null;
          change_effective_from?: string | null;
          change_summary?: string | null;
          updated_at?: string | null;
          version?: number;
        };
        Update: Partial<Database["public"]["Tables"]["policies"]["Insert"]>;
        Relationships: [];
      };
      policy_versions: {
        Row: {
          id: string;
          policy_id: string;
          owner_user_id: string;
          snapshot: PolicySnapshot;
          change_note: string | null;
          changed_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          policy_id: string;
          owner_user_id: string;
          snapshot: PolicySnapshot;
          change_note?: string | null;
          changed_by?: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["policy_versions"]["Insert"]>;
        Relationships: [];
      };
      change_proposals: {
        Row: {
          id: string;
          owner_user_id: string;
          kind: ChangeProposalKind;
          policy_id: string | null;
          qip_item_id: string | null;
          quality_area_number: number | null;
          checkin_date: string | null;
          title: string;
          details: string | null;
          proposed: ChangeProposalPayload | null;
          base_version: number | null;
          status: ChangeProposalStatus;
          created_by: string;
          created_at: string;
          decided_by: string | null;
          decided_at: string | null;
          decision_note: string | null;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          kind: ChangeProposalKind;
          policy_id?: string | null;
          qip_item_id?: string | null;
          quality_area_number?: number | null;
          checkin_date?: string | null;
          title: string;
          details?: string | null;
          proposed?: ChangeProposalPayload | null;
          base_version?: number | null;
          status?: ChangeProposalStatus;
          created_by?: string;
          created_at?: string;
          decided_by?: string | null;
          decided_at?: string | null;
          decision_note?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["change_proposals"]["Insert"]>;
        Relationships: [];
      };
      change_proposal_comments: {
        Row: {
          id: string;
          proposal_id: string;
          owner_user_id: string;
          author_user_id: string;
          body: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          proposal_id: string;
          owner_user_id: string;
          author_user_id?: string;
          body: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["change_proposal_comments"]["Insert"]>;
        Relationships: [];
      };
      programs: {
        Row: {
          id: string;
          owner_user_id: string;
          title: string;
          start_date: string;
          end_date: string;
          cultural_days: CulturalDay[];
          room_id: string | null;
          status: ProgramStatus;
          blocks: ProgramBlock[];
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          title: string;
          start_date: string;
          end_date: string;
          cultural_days?: CulturalDay[];
          room_id?: string | null;
          status?: ProgramStatus;
          blocks?: ProgramBlock[];
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["programs"]["Insert"]>;
        Relationships: [];
      };
      program_entries: {
        Row: {
          id: string;
          program_id: string;
          day_date: string;
          title: string;
          notes: string | null;
          activity_id: string | null;
          eylf_codes: string[];
          block_key: string | null;
          order_index: number;
          steps: string[];
          created_at: string;
        };
        Insert: {
          id?: string;
          program_id: string;
          day_date: string;
          title: string;
          notes?: string | null;
          activity_id?: string | null;
          eylf_codes?: string[];
          block_key?: string | null;
          order_index?: number;
          steps?: string[];
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["program_entries"]["Insert"]>;
        Relationships: [];
      };
      developmental_milestones: {
        Row: {
          id: string;
          age_band: string;
          age_band_order: number;
          domain: MilestoneDomain;
          milestone_text: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          age_band: string;
          age_band_order: number;
          domain: MilestoneDomain;
          milestone_text: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["developmental_milestones"]["Insert"]>;
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          role: ProfileRole;
          display_name: string;
          created_at: string;
          terms_accepted_at: string | null;
          terms_version: string | null;
          media_consent_at: string | null;
          media_consent_version: string | null;
          media_consent_withdrawn_at: string | null;
          media_consent_group: boolean;
          media_consent_display: boolean;
          media_consent_public: boolean;
        };
        Insert: {
          id: string;
          role: ProfileRole;
          display_name: string;
          created_at?: string;
          terms_accepted_at?: string | null;
          terms_version?: string | null;
          media_consent_at?: string | null;
          media_consent_version?: string | null;
          media_consent_withdrawn_at?: string | null;
          media_consent_group?: boolean;
          media_consent_display?: boolean;
          media_consent_public?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Insert"]>;
        Relationships: [];
      };
      audit_log: {
        Row: {
          id: string;
          owner_user_id: string;
          actor_user_id: string;
          action: string;
          target_type: string | null;
          target_id: string | null;
          target_label: string | null;
          created_at: string;
          device_id: string | null;
          device_label: string | null;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          actor_user_id: string;
          action: string;
          target_type?: string | null;
          target_id?: string | null;
          target_label?: string | null;
          created_at?: string;
          device_id?: string | null;
          device_label?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["audit_log"]["Insert"]>;
        Relationships: [];
      };
      child_invites: {
        Row: {
          id: string;
          child_id: string;
          educator_user_id: string;
          invited_email: string;
          token: string;
          status: ChildInviteStatus;
          created_at: string;
          expires_at: string;
          accepted_by: string | null;
          accepted_at: string | null;
        };
        Insert: {
          id?: string;
          child_id: string;
          educator_user_id: string;
          invited_email: string;
          token?: string;
          status?: ChildInviteStatus;
          created_at?: string;
          expires_at?: string;
          accepted_by?: string | null;
          accepted_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["child_invites"]["Insert"]>;
        Relationships: [];
      };
      parent_child_links: {
        Row: {
          id: string;
          parent_user_id: string;
          child_id: string;
          educator_user_id: string;
          created_via_invite_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          parent_user_id: string;
          child_id: string;
          educator_user_id: string;
          created_via_invite_id?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["parent_child_links"]["Insert"]>;
        Relationships: [];
      };
      nqs_standards: {
        Row: {
          id: string;
          code: string;
          quality_area_number: number;
          quality_area_title: string;
          standard_title: string;
          standard_text: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          code: string;
          quality_area_number: number;
          quality_area_title: string;
          standard_title: string;
          standard_text: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["nqs_standards"]["Insert"]>;
        Relationships: [];
      };
      quality_improvement_plans: {
        Row: {
          id: string;
          owner_user_id: string;
          title: string;
          context_notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          title?: string;
          context_notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["quality_improvement_plans"]["Insert"]>;
        Relationships: [];
      };
      qip_items: {
        Row: {
          id: string;
          qip_id: string;
          owner_user_id: string;
          quality_area_number: number;
          standard_code: string | null;
          item_type: QipItemType;
          description: string;
          priority: QipItemPriority | null;
          success_measure: string | null;
          steps: string[];
          timeframe: string | null;
          status: QipItemStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          qip_id: string;
          owner_user_id: string;
          quality_area_number: number;
          standard_code?: string | null;
          item_type: QipItemType;
          description: string;
          priority?: QipItemPriority | null;
          success_measure?: string | null;
          steps?: string[];
          timeframe?: string | null;
          status?: QipItemStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["qip_items"]["Insert"]>;
        Relationships: [];
      };
      form_templates: {
        Row: {
          id: string;
          owner_user_id: string;
          category: string;
          title: string;
          your_input: string;
          purpose: string | null;
          fields_to_complete: string[];
          body_text: string | null;
          requires_signature: boolean;
          suggested_additions: string[];
          is_finalised: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          category: string;
          title: string;
          your_input: string;
          purpose?: string | null;
          fields_to_complete?: string[];
          body_text?: string | null;
          requires_signature?: boolean;
          suggested_additions?: string[];
          is_finalised?: boolean;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["form_templates"]["Insert"]>;
        Relationships: [];
      };
      child_incident_reports: {
        Row: {
          id: string;
          owner_user_id: string;
          child_id: string;
          record_type: IncidentRecordType;
          occurred_at: string;
          location: string | null;
          description: string;
          action_taken: string | null;
          parent_notified_at: string | null;
          parent_notification_method: string | null;
          nominated_supervisor_notified: boolean;
          monitoring_plan: string | null;
          witness_name: string | null;
          completed_by_name: string;
          completed_by_role: string | null;
          created_by_user_id: string | null;
          possible_harm_indicator: boolean;
          mandatory_report_made: boolean | null;
          mandatory_report_at: string | null;
          mandatory_report_by: string | null;
          regulatory_authority_notified: boolean;
          regulatory_authority_notified_at: string | null;
          regulatory_authority_notification_method: string | null;
          submitter_confirmed_at: string | null;
          submitter_typed_name: string | null;
          director_signed_by: string | null;
          director_signed_at: string | null;
          director_typed_name: string | null;
          director_notes: string | null;
          parent_acknowledged_at: string | null;
          parent_acknowledged_by_name: string | null;
          parent_acknowledgement_method: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          child_id: string;
          record_type: IncidentRecordType;
          occurred_at: string;
          location?: string | null;
          description: string;
          action_taken?: string | null;
          parent_notified_at?: string | null;
          parent_notification_method?: string | null;
          nominated_supervisor_notified?: boolean;
          monitoring_plan?: string | null;
          witness_name?: string | null;
          completed_by_name: string;
          completed_by_role?: string | null;
          created_by_user_id?: string | null;
          possible_harm_indicator?: boolean;
          mandatory_report_made?: boolean | null;
          mandatory_report_at?: string | null;
          mandatory_report_by?: string | null;
          regulatory_authority_notified?: boolean;
          regulatory_authority_notified_at?: string | null;
          regulatory_authority_notification_method?: string | null;
          submitter_confirmed_at?: string | null;
          submitter_typed_name?: string | null;
          director_signed_by?: string | null;
          director_signed_at?: string | null;
          director_typed_name?: string | null;
          director_notes?: string | null;
          parent_acknowledged_at?: string | null;
          parent_acknowledged_by_name?: string | null;
          parent_acknowledgement_method?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["child_incident_reports"]["Insert"]>;
        Relationships: [];
      };
      staff_incident_reports: {
        Row: {
          id: string;
          owner_user_id: string;
          staff_name: string;
          staff_role: string | null;
          occurred_at: string;
          location: string | null;
          description: string;
          injury_description: string | null;
          first_aid_provided: boolean;
          medical_treatment_sought: boolean;
          is_potentially_notifiable: boolean;
          witness_name: string | null;
          immediate_actions: string | null;
          corrective_actions: string | null;
          completed_by_name: string;
          completed_by_role: string | null;
          created_by_user_id: string | null;
          subject_user_id: string | null;
          submitter_confirmed_at: string | null;
          submitter_typed_name: string | null;
          director_signed_by: string | null;
          director_signed_at: string | null;
          director_typed_name: string | null;
          director_notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          staff_name: string;
          staff_role?: string | null;
          occurred_at: string;
          location?: string | null;
          description: string;
          injury_description?: string | null;
          first_aid_provided?: boolean;
          medical_treatment_sought?: boolean;
          is_potentially_notifiable?: boolean;
          witness_name?: string | null;
          immediate_actions?: string | null;
          corrective_actions?: string | null;
          completed_by_name: string;
          completed_by_role?: string | null;
          created_by_user_id?: string | null;
          subject_user_id?: string | null;
          submitter_confirmed_at?: string | null;
          submitter_typed_name?: string | null;
          director_signed_by?: string | null;
          director_signed_at?: string | null;
          director_typed_name?: string | null;
          director_notes?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["staff_incident_reports"]["Insert"]>;
        Relationships: [];
      };
      permission_slips: {
        Row: {
          id: string;
          educator_user_id: string;
          created_by_user_id: string | null;
          slip_type: PermissionSlipType;
          title: string;
          current_version: number;
          status: PermissionSlipStatus;
          created_at: string;
        };
        Insert: {
          id?: string;
          educator_user_id: string;
          created_by_user_id?: string | null;
          slip_type: PermissionSlipType;
          title: string;
          current_version?: number;
          status?: PermissionSlipStatus;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["permission_slips"]["Insert"]>;
        Relationships: [];
      };
      permission_slip_versions: {
        Row: {
          id: string;
          slip_id: string;
          version_number: number;
          body_text: string;
          requires_high_stakes_ack: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          slip_id: string;
          version_number: number;
          body_text: string;
          requires_high_stakes_ack?: boolean;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["permission_slip_versions"]["Insert"]>;
        Relationships: [];
      };
      permission_slip_targets: {
        Row: {
          id: string;
          slip_id: string;
          child_id: string;
          sent_version_number: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          slip_id: string;
          child_id: string;
          sent_version_number: number;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["permission_slip_targets"]["Insert"]>;
        Relationships: [];
      };
      permission_slip_signatures: {
        Row: {
          id: string;
          slip_id: string;
          child_id: string;
          version_id: string;
          signed_by: string;
          signer_typed_name: string;
          affirmed: boolean;
          signed_at: string;
        };
        Insert: {
          id?: string;
          slip_id: string;
          child_id: string;
          version_id: string;
          signed_by: string;
          signer_typed_name: string;
          affirmed: boolean;
          signed_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["permission_slip_signatures"]["Insert"]>;
        Relationships: [];
      };
      posters: {
        Row: {
          id: string;
          owner_user_id: string;
          title: string;
          subtitle: string | null;
          body_text: string | null;
          footer_text: string | null;
          theme: PosterTheme;
          image_source: PosterImageSource | null;
          image_path: string | null;
          image_url: string | null;
          image_credit: string | null;
          canvas_json: object | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          title: string;
          subtitle?: string | null;
          body_text?: string | null;
          footer_text?: string | null;
          theme?: PosterTheme;
          image_source?: PosterImageSource | null;
          image_path?: string | null;
          image_url?: string | null;
          image_credit?: string | null;
          canvas_json?: object | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["posters"]["Insert"]>;
        Relationships: [];
      };
      staff_attendance: {
        Row: {
          id: string;
          owner_user_id: string;
          user_id: string;
          date: string;
          signed_in_at: string;
          signed_out_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          user_id: string;
          date?: string;
          signed_in_at?: string;
          signed_out_at?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["staff_attendance"]["Insert"]>;
        Relationships: [];
      };
      visitors: {
        Row: {
          id: string;
          owner_user_id: string;
          name: string;
          company: string | null;
          reason: string;
          signed_in_at: string;
          signed_out_at: string | null;
          signed_in_by: string | null;
          date: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          name: string;
          company?: string | null;
          reason: string;
          signed_in_at?: string;
          signed_out_at?: string | null;
          signed_in_by?: string | null;
          date?: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["visitors"]["Insert"]>;
        Relationships: [];
      };
      recipes: {
        Row: {
          id: string;
          owner_user_id: string;
          title: string;
          description: string | null;
          ingredients: string[];
          steps: string[];
          prep_time_minutes: number | null;
          servings: number | null;
          age_range: string | null;
          dietary_tags: string[];
          allergens_present: string[];
          choking_hazard_notes: string | null;
          your_input: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          title: string;
          description?: string | null;
          ingredients?: string[];
          steps?: string[];
          prep_time_minutes?: number | null;
          servings?: number | null;
          age_range?: string | null;
          dietary_tags?: string[];
          allergens_present?: string[];
          choking_hazard_notes?: string | null;
          your_input: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["recipes"]["Insert"]>;
        Relationships: [];
      };
      services: {
        Row: {
          id: string;
          director_user_id: string;
          name: string;
          display_name: string | null;
          logo_path: string | null;
          preferred_observation_types: string[];
          privacy_policy_url: string | null;
          ai_data_notice_accepted_at: string | null;
          ai_data_notice_accepted_by: string | null;
          approved_provider_number: string | null;
          service_approval_number: string | null;
          nominated_supervisor_name: string | null;
          nominated_supervisor_phone: string | null;
          nominated_supervisor_email: string | null;
          material_alert_lead_days: number;
          jurisdiction: "national" | "nsw" | "vic" | "qld" | "wa" | "sa" | "tas" | "act" | "nt";
          is_demo: boolean;
          require_director_mfa: boolean;
          sleep_check_minutes: number;
          receives_wrp: boolean;
          created_at: string;
          worker_register_updated_at: string | null;
          emergency_procedures_reviewed_on: string | null;
          emergency_floor_plan_displayed_on: string | null;
        };
        Insert: {
          id?: string;
          director_user_id: string;
          name?: string;
          display_name?: string | null;
          logo_path?: string | null;
          preferred_observation_types?: string[];
          privacy_policy_url?: string | null;
          ai_data_notice_accepted_at?: string | null;
          ai_data_notice_accepted_by?: string | null;
          approved_provider_number?: string | null;
          service_approval_number?: string | null;
          nominated_supervisor_name?: string | null;
          nominated_supervisor_phone?: string | null;
          nominated_supervisor_email?: string | null;
          material_alert_lead_days?: number;
          jurisdiction?: "national" | "nsw" | "vic" | "qld" | "wa" | "sa" | "tas" | "act" | "nt";
          is_demo?: boolean;
          require_director_mfa?: boolean;
          sleep_check_minutes?: number;
          receives_wrp?: boolean;
          created_at?: string;
          worker_register_updated_at?: string | null;
          emergency_procedures_reviewed_on?: string | null;
          emergency_floor_plan_displayed_on?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["services"]["Insert"]>;
        Relationships: [];
      };
      service_access: {
        Row: {
          service_id: string;
          status: "trial" | "active" | "suspended" | "expired";
          trial_ends_at: string | null;
          notes: string | null;
          updated_by: string | null;
          updated_at: string;
          created_at: string;
          plan: "starter" | "standard" | "premium" | null;
          credit_balance: number;
          credit_monthly_allowance: number;
          credit_reset_at: string | null;
          stripe_customer_id: string | null;
          stripe_subscription_id: string | null;
          stripe_subscription_status: string | null;
        };
        Insert: {
          service_id: string;
          status?: "trial" | "active" | "suspended" | "expired";
          trial_ends_at?: string | null;
          notes?: string | null;
          updated_by?: string | null;
          updated_at?: string;
          created_at?: string;
          plan?: "starter" | "standard" | "premium" | null;
          credit_balance?: number;
          credit_monthly_allowance?: number;
          credit_reset_at?: string | null;
          stripe_customer_id?: string | null;
          stripe_subscription_id?: string | null;
          stripe_subscription_status?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["service_access"]["Insert"]>;
        Relationships: [];
      };
      credit_ledger: {
        Row: {
          id: string;
          service_id: string;
          delta: number;
          reason: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          service_id: string;
          delta: number;
          reason: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["credit_ledger"]["Insert"]>;
        Relationships: [];
      };
      complaint_records: {
        Row: {
          id: string;
          owner_user_id: string;
          received_at: string;
          complainant_type: "parent" | "staff" | "child" | "community" | "anonymous" | "regulatory_body";
          subject: string;
          description: string;
          status: "received" | "acknowledged" | "under_review" | "resolved" | "escalated";
          resolution_notes: string | null;
          resolved_at: string | null;
          created_by_user_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          received_at?: string;
          complainant_type?: "parent" | "staff" | "child" | "community" | "anonymous" | "regulatory_body";
          subject: string;
          description: string;
          status?: "received" | "acknowledged" | "under_review" | "resolved" | "escalated";
          resolution_notes?: string | null;
          resolved_at?: string | null;
          created_by_user_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["complaint_records"]["Insert"]>;
        Relationships: [];
      };
      environment_safety_checks: {
        Row: {
          id: string;
          owner_user_id: string;
          check_date: string;
          room_id: string | null;
          items: Record<string, boolean>;
          notes: string | null;
          completed_by_user_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          check_date: string;
          room_id?: string | null;
          items: Record<string, boolean>;
          notes?: string | null;
          completed_by_user_id?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["environment_safety_checks"]["Insert"]>;
        Relationships: [];
      };
      staff_memberships: {
        Row: {
          id: string;
          service_id: string;
          user_id: string;
          role: StaffRole;
          status: StaffMembershipStatus;
          invited_by: string | null;
          created_at: string;
          removed_at: string | null;
          is_responsible_person: boolean;
          is_educational_leader: boolean;
          engagement_type: "direct" | "agency" | "volunteer" | "student";
          started_on: string | null;
        };
        Insert: {
          id?: string;
          service_id: string;
          user_id: string;
          role: StaffRole;
          status?: StaffMembershipStatus;
          invited_by?: string | null;
          created_at?: string;
          removed_at?: string | null;
          is_responsible_person?: boolean;
          is_educational_leader?: boolean;
          engagement_type?: "direct" | "agency" | "volunteer" | "student";
          started_on?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["staff_memberships"]["Insert"]>;
        Relationships: [];
      };
      staff_invites: {
        Row: {
          id: string;
          service_id: string;
          invited_role: StaffInviteRole;
          invited_email: string;
          token: string;
          status: StaffInviteStatus;
          invited_by: string;
          created_at: string;
          expires_at: string;
          accepted_by: string | null;
          accepted_at: string | null;
        };
        Insert: {
          id?: string;
          service_id: string;
          invited_role: StaffInviteRole;
          invited_email: string;
          token?: string;
          status?: StaffInviteStatus;
          invited_by: string;
          created_at?: string;
          expires_at?: string;
          accepted_by?: string | null;
          accepted_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["staff_invites"]["Insert"]>;
        Relationships: [];
      };
      attendance_records: {
        Row: {
          id: string;
          owner_user_id: string;
          child_id: string;
          date: string;
          status: AttendanceStatus;
          signed_in_at: string | null;
          signed_in_by: string | null;
          signed_out_at: string | null;
          signed_out_by: string | null;
          notes: string | null;
          wellbeing_level: number | null;
          wellbeing_note: string | null;
          created_at: string;
          updated_at: string;
          signed_in_signature: string | null;
          signed_out_signature: string | null;
          signed_in_relationship: string | null;
          signed_out_relationship: string | null;
          client_action_id: string | null;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          child_id: string;
          date: string;
          status: AttendanceStatus;
          signed_in_at?: string | null;
          signed_in_by?: string | null;
          signed_out_at?: string | null;
          signed_out_by?: string | null;
          notes?: string | null;
          wellbeing_level?: number | null;
          wellbeing_note?: string | null;
          created_at?: string;
          updated_at?: string;
          signed_in_signature?: string | null;
          signed_out_signature?: string | null;
          signed_in_relationship?: string | null;
          signed_out_relationship?: string | null;
          client_action_id?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["attendance_records"]["Insert"]>;
        Relationships: [];
      };
      carer_access_requests: {
        Row: {
          id: string;
          owner_user_id: string;
          child_id: string;
          requested_by: string;
          carer_name: string;
          carer_email: string;
          relationship: string;
          status: "pending" | "approved" | "declined";
          decided_by: string | null;
          decided_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id?: string;
          child_id: string;
          requested_by?: string;
          carer_name: string;
          carer_email: string;
          relationship: string;
          status?: "pending" | "approved" | "declined";
          decided_by?: string | null;
          decided_at?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["carer_access_requests"]["Insert"]>;
        Relationships: [];
      };
      fee_rates: {
        Row: {
          id: string;
          owner_user_id: string;
          fee_name: string;
          unit: "day" | "half_day" | "hour" | "week" | "session";
          amount_cents: number;
          effective_from: string;
          families_notified_on: string | null;
          notes: string | null;
          created_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          fee_name: string;
          unit: "day" | "half_day" | "hour" | "week" | "session";
          amount_cents: number;
          effective_from: string;
          families_notified_on?: string | null;
          notes?: string | null;
          created_by?: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["fee_rates"]["Insert"]>;
        Relationships: [];
      };
      staff_screening: {
        Row: {
          id: string;
          owner_user_id: string;
          staff_user_id: string;
          checks: Record<string, { done_on: string; by: string; note?: string }>;
          referees: { name: string; relationship: string; recent_supervisor: boolean; method: "verbal" | "written"; contacted_on: string; topics: string[]; concerns: string; by: string }[];
          induction: Record<string, { done_on: string; by: string; note?: string }>;
          updated_at: string;
          updated_by: string | null;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          staff_user_id: string;
          checks?: Record<string, { done_on: string; by: string; note?: string }>;
          referees?: { name: string; relationship: string; recent_supervisor: boolean; method: "verbal" | "written"; contacted_on: string; topics: string[]; concerns: string; by: string }[];
          induction?: Record<string, { done_on: string; by: string; note?: string }>;
          updated_at?: string;
          updated_by?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["staff_screening"]["Insert"]>;
        Relationships: [];
      };
      sleep_risk_assessments: {
        Row: {
          id: string;
          owner_user_id: string;
          assessed_on: string;
          reason: "annual" | "change";
          change_details: string | null;
          matters: Record<string, { notes: string; risk: string; actions: string; responsible: string; due: string | null }>;
          policy_updated: boolean;
          created_by: string;
          created_by_name: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          assessed_on: string;
          reason: "annual" | "change";
          change_details?: string | null;
          matters: Record<string, { notes: string; risk: string; actions: string; responsible: string; due: string | null }>;
          policy_updated?: boolean;
          created_by?: string;
          created_by_name?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["sleep_risk_assessments"]["Insert"]>;
        Relationships: [];
      };
      sleep_checks: {
        Row: {
          id: string;
          owner_user_id: string;
          sleep_id: string;
          child_id: string;
          checked_at: string;
          checked_by: string;
          position: SleepPosition;
          breathing_ok: boolean;
          skin_ok: boolean;
          note: string | null;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          sleep_id: string;
          child_id: string;
          checked_at?: string;
          checked_by?: string;
          position: SleepPosition;
          breathing_ok: boolean;
          skin_ok: boolean;
          note?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["sleep_checks"]["Insert"]>;
        Relationships: [];
      };
      daily_sleep: {
        Row: {
          id: string;
          owner_user_id: string;
          child_id: string;
          date: string;
          sleep_start: string;
          sleep_end: string | null;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          child_id: string;
          date: string;
          sleep_start: string;
          sleep_end?: string | null;
          notes?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["daily_sleep"]["Insert"]>;
        Relationships: [];
      };
      daily_food: {
        Row: {
          id: string;
          owner_user_id: string;
          child_id: string;
          date: string;
          meal_type: "breakfast" | "morning_tea" | "lunch" | "afternoon_tea" | "late_snack" | "other";
          food_offered: string;
          amount_eaten: "all" | "most" | "half" | "little" | "none" | "na";
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          child_id: string;
          date: string;
          meal_type: "breakfast" | "morning_tea" | "lunch" | "afternoon_tea" | "late_snack" | "other";
          food_offered: string;
          amount_eaten?: "all" | "most" | "half" | "little" | "none" | "na";
          notes?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["daily_food"]["Insert"]>;
        Relationships: [];
      };
      child_health_plans: {
        Row: {
          id: string;
          owner_user_id: string;
          child_id: string;
          plan_type: "asthma" | "anaphylaxis" | "diabetes" | "allergies" | "epilepsy" | "other";
          plan_name: string;
          triggers: string | null;
          signs_and_symptoms: string | null;
          emergency_steps: string;
          emergency_medication: string | null;
          review_date: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          child_id: string;
          plan_type: "asthma" | "anaphylaxis" | "diabetes" | "allergies" | "epilepsy" | "other";
          plan_name: string;
          triggers?: string | null;
          signs_and_symptoms?: string | null;
          emergency_steps: string;
          emergency_medication?: string | null;
          review_date?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["child_health_plans"]["Insert"]>;
        Relationships: [];
      };
      excursions: {
        Row: {
          id: string;
          owner_user_id: string;
          title: string;
          destination: string;
          excursion_date: string;
          departure_time: string | null;
          return_time: string | null;
          transport_method: string | null;
          supervisor_ratio: string | null;
          notes: string | null;
          linked_risk_assessment_id: string | null;
          linked_permission_slip_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          title: string;
          destination: string;
          excursion_date: string;
          departure_time?: string | null;
          return_time?: string | null;
          transport_method?: string | null;
          supervisor_ratio?: string | null;
          notes?: string | null;
          linked_risk_assessment_id?: string | null;
          linked_permission_slip_id?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["excursions"]["Insert"]>;
        Relationships: [];
      };
      excursion_attendees: {
        Row: {
          excursion_id: string;
          child_id: string;
        };
        Insert: {
          excursion_id: string;
          child_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["excursion_attendees"]["Insert"]>;
        Relationships: [];
      };
      staff_reflections: {
        Row: {
          id: string;
          owner_user_id: string;
          author_user_id: string;
          reflection_type: "post_incident" | "end_of_day" | "general";
          context_text: string;
          ai_questions: string[];
          responses: string[];
          key_learning: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          author_user_id: string;
          reflection_type: "post_incident" | "end_of_day" | "general";
          context_text: string;
          ai_questions?: string[];
          responses?: string[];
          key_learning?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["staff_reflections"]["Insert"]>;
        Relationships: [];
      };
      parent_absence_notifications: {
        Row: {
          id: string;
          parent_user_id: string;
          child_id: string;
          educator_user_id: string;
          absence_date: string;
          reason: string | null;
          created_at: string;
          acknowledged_at: string | null;
          acknowledged_by: string | null;
        };
        Insert: {
          id?: string;
          parent_user_id: string;
          child_id: string;
          educator_user_id: string;
          absence_date: string;
          reason?: string | null;
          created_at?: string;
          acknowledged_at?: string | null;
          acknowledged_by?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["parent_absence_notifications"]["Insert"]>;
        Relationships: [];
      };
      staff_compliance: {
        Row: {
          id: string;
          owner_user_id: string;
          staff_user_id: string;
          compliance_type: "wwcc" | "first_aid" | "anaphylaxis" | "asthma" | "child_protection" | "child_safety_foundation" | "child_safety_advanced" | "fire_safety" | "food_safety" | "other";
          label: string;
          reference_number: string | null;
          issued_date: string | null;
          expiry_date: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
          verified_at: string | null;
          verified_by_user_id: string | null;
          verification_method: string | null;
          wwcc_status: "current" | "pending" | "interim_bar" | "suspended" | "cancelled" | "expired" | null;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          staff_user_id: string;
          compliance_type: "wwcc" | "first_aid" | "anaphylaxis" | "asthma" | "child_protection" | "child_safety_foundation" | "child_safety_advanced" | "fire_safety" | "food_safety" | "other";
          label: string;
          reference_number?: string | null;
          issued_date?: string | null;
          expiry_date?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
          verified_at?: string | null;
          verified_by_user_id?: string | null;
          verification_method?: string | null;
          wwcc_status?: "current" | "pending" | "interim_bar" | "suspended" | "cancelled" | "expired" | null;
        };
        Update: Partial<Database["public"]["Tables"]["staff_compliance"]["Insert"]>;
        Relationships: [];
      };
      invoices: {
        Row: {
          id: string;
          owner_user_id: string;
          invoice_number: string;
          parent_user_id: string | null;
          bill_to_name: string;
          bill_to_email: string | null;
          child_id: string | null;
          period_start: string;
          period_end: string;
          due_date: string | null;
          notes: string | null;
          status: InvoiceStatus;
          paid_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          invoice_number: string;
          parent_user_id?: string | null;
          bill_to_name: string;
          bill_to_email?: string | null;
          child_id?: string | null;
          period_start: string;
          period_end: string;
          due_date?: string | null;
          notes?: string | null;
          status?: InvoiceStatus;
          paid_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["invoices"]["Insert"]>;
        Relationships: [];
      };
      invoice_line_items: {
        Row: {
          id: string;
          invoice_id: string;
          description: string;
          quantity: number;
          unit_price_cents: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          invoice_id: string;
          description: string;
          quantity?: number;
          unit_price_cents: number;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["invoice_line_items"]["Insert"]>;
        Relationships: [];
      };
      waiting_list_enquiries: {
        Row: {
          id: string;
          owner_user_id: string;
          child_first_name: string;
          child_date_of_birth: string | null;
          preferred_start_date: string | null;
          room_id: string | null;
          session_preference: SessionPreference;
          parent_name: string;
          parent_email: string | null;
          parent_phone: string | null;
          notes: string | null;
          status: WaitingListStatus;
          enquiry_date: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          child_first_name: string;
          child_date_of_birth?: string | null;
          preferred_start_date?: string | null;
          room_id?: string | null;
          session_preference?: SessionPreference;
          parent_name: string;
          parent_email?: string | null;
          parent_phone?: string | null;
          notes?: string | null;
          status?: WaitingListStatus;
          enquiry_date?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["waiting_list_enquiries"]["Insert"]>;
        Relationships: [];
      };
      child_attendance_days: {
        Row: {
          id: string;
          child_id: string;
          owner_user_id: string;
          day_of_week: number;
          session_type: "full_day" | "morning" | "afternoon";
        };
        Insert: {
          id?: string;
          child_id: string;
          owner_user_id: string;
          day_of_week: number;
          session_type?: "full_day" | "morning" | "afternoon";
        };
        Update: { session_type?: "full_day" | "morning" | "afternoon" };
        Relationships: [];
      };
      daily_routines: {
        Row: {
          id: string;
          owner_user_id: string;
          title: string;
          date: string | null;
          room_id: string | null;
          blocks: RoutineBlock[];
          is_template: boolean;
          focus_topic: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          title: string;
          date?: string | null;
          room_id?: string | null;
          blocks?: RoutineBlock[];
          is_template?: boolean;
          focus_topic?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          title?: string;
          date?: string | null;
          room_id?: string | null;
          blocks?: RoutineBlock[];
          is_template?: boolean;
          focus_topic?: string | null;
          notes?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      child_follow_ups: {
        Row: {
          id: string;
          owner_user_id: string;
          child_id: string;
          observation_id: string | null;
          note: string;
          status: "open" | "done";
          created_at: string;
          resolved_at: string | null;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          child_id: string;
          observation_id?: string | null;
          note: string;
          status?: "open" | "done";
          created_at?: string;
          resolved_at?: string | null;
        };
        Update: {
          note?: string;
          status?: "open" | "done";
          resolved_at?: string | null;
        };
        Relationships: [];
      };
      qip_daily_checkins: {
        Row: {
          id: string;
          owner_user_id: string;
          checkin_date: string;
          responses: QipCheckinResponse[];
          overall_notes: string | null;
          submitted_by: string;
          flagged_areas: number[];
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          checkin_date: string;
          responses?: QipCheckinResponse[];
          overall_notes?: string | null;
          submitted_by: string;
          flagged_areas?: number[];
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          responses?: QipCheckinResponse[];
          overall_notes?: string | null;
          submitted_by?: string;
          flagged_areas?: number[];
          updated_at?: string;
        };
        Relationships: [];
      };
      daily_nappy: {
        Row: {
          id: string;
          owner_user_id: string;
          child_id: string;
          date: string;
          changed_at: string;
          nappy_type: "wet" | "dirty" | "both" | "dry" | "na";
          notes: string | null;
          created_at: string;
          changed_by: string | null;
          second_adult: string | null;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          child_id: string;
          date: string;
          changed_at: string;
          nappy_type: "wet" | "dirty" | "both" | "dry" | "na";
          notes?: string | null;
          created_at?: string;
          changed_by?: string | null;
          second_adult?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["daily_nappy"]["Insert"]>;
        Relationships: [];
      };
      medication_administration_log: {
        Row: {
          id: string;
          owner_user_id: string;
          child_id: string;
          medication_name: string;
          dose: string;
          route: MedicationRoute;
          administered_at: string;
          administered_by_user_id: string;
          parent_authorised: boolean;
          authorised_by_name: string | null;
          authorisation_method: AuthorisationMethod | null;
          reason: string | null;
          observations_after: string | null;
          next_dose_due: string | null;
          witnessed_by_user_id: string | null;
          administering_confirmed_at: string | null;
          administering_typed_name: string | null;
          witness_confirmed_at: string | null;
          witness_typed_name: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          child_id: string;
          medication_name: string;
          dose: string;
          route: MedicationRoute;
          administered_at?: string;
          administered_by_user_id: string;
          parent_authorised?: boolean;
          authorised_by_name?: string | null;
          authorisation_method?: AuthorisationMethod | null;
          reason?: string | null;
          observations_after?: string | null;
          next_dose_due?: string | null;
          witnessed_by_user_id?: string | null;
          administering_confirmed_at?: string | null;
          administering_typed_name?: string | null;
          witness_confirmed_at?: string | null;
          witness_typed_name?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["medication_administration_log"]["Insert"]>;
        Relationships: [];
      };
      shift_handover_notes: {
        Row: {
          id: string;
          owner_user_id: string;
          shift_date: string;
          shift_type: ShiftType;
          written_by_user_id: string;
          general_notes: string | null;
          children_notes: string | null;
          medication_summary: string | null;
          incidents_summary: string | null;
          outstanding_tasks: string | null;
          acknowledged_by_user_id: string | null;
          acknowledged_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          shift_date?: string;
          shift_type: ShiftType;
          written_by_user_id: string;
          general_notes?: string | null;
          children_notes?: string | null;
          medication_summary?: string | null;
          incidents_summary?: string | null;
          outstanding_tasks?: string | null;
          acknowledged_by_user_id?: string | null;
          acknowledged_at?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["shift_handover_notes"]["Insert"]>;
        Relationships: [];
      };
      service_devices: {
        Row: {
          id: string;
          owner_user_id: string;
          label: string;
          device_type: "tablet" | "phone" | "laptop" | "desktop" | "camera" | "other";
          make_model: string | null;
          serial_number: string | null;
          token_hash: string;
          setup_declaration: boolean;
          registered_by_user_id: string;
          registered_by_name: string;
          registered_at: string;
          last_used_at: string | null;
          revoked_at: string | null;
          revoked_by_user_id: string | null;
          revoked_reason: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          label: string;
          device_type?: "tablet" | "phone" | "laptop" | "desktop" | "camera" | "other";
          make_model?: string | null;
          serial_number?: string | null;
          token_hash: string;
          setup_declaration?: boolean;
          registered_by_user_id: string;
          registered_by_name: string;
          registered_at?: string;
          last_used_at?: string | null;
          revoked_at?: string | null;
          revoked_by_user_id?: string | null;
          revoked_reason?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["service_devices"]["Insert"]>;
        Relationships: [];
      };
      personal_device_authorisations: {
        Row: {
          id: string;
          owner_user_id: string;
          staff_user_id: string;
          reason: "emergency_communication" | "family_emergency" | "medical_need" | "disability_aid" | "excursion_or_transport" | "other_prescribed";
          purpose: string;
          starts_on: string;
          ends_on: string | null;
          review_due_on: string;
          authorised_by_user_id: string;
          authorised_by_name: string;
          revoked_at: string | null;
          revoked_by_user_id: string | null;
          revoked_reason: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          staff_user_id: string;
          reason: "emergency_communication" | "family_emergency" | "medical_need" | "disability_aid" | "excursion_or_transport" | "other_prescribed";
          purpose: string;
          starts_on: string;
          ends_on?: string | null;
          review_due_on: string;
          authorised_by_user_id: string;
          authorised_by_name: string;
          revoked_at?: string | null;
          revoked_by_user_id?: string | null;
          revoked_reason?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["personal_device_authorisations"]["Insert"]>;
        Relationships: [];
      };
      responsible_person_log: {
        Row: {
          id: string;
          owner_user_id: string;
          staff_user_id: string;
          staff_name: string;
          started_at: string;
          ended_at: string | null;
          ended_reason: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          staff_user_id: string;
          staff_name: string;
          started_at?: string;
          ended_at?: string | null;
          ended_reason?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["responsible_person_log"]["Insert"]>;
        Relationships: [];
      };
      staff_regulator_notices: {
        Row: {
          id: string;
          owner_user_id: string;
          staff_user_id: string;
          notice_type: "suspension" | "prohibition" | "supervision_required" | "training_required" | "other";
          issued_on: string;
          effective_from: string;
          effective_to: string | null;
          details: string | null;
          recorded_by_user_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          staff_user_id: string;
          notice_type: "suspension" | "prohibition" | "supervision_required" | "training_required" | "other";
          issued_on: string;
          effective_from: string;
          effective_to?: string | null;
          details?: string | null;
          recorded_by_user_id: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["staff_regulator_notices"]["Insert"]>;
        Relationships: [];
      };
      regulatory_notifications: {
        Row: {
          id: string;
          owner_user_id: string;
          kind: RegulatoryNotificationKind;
          title: string;
          details: string | null;
          became_aware_at: string;
          due_at: string;
          notify_body: string;
          child_incident_id: string | null;
          complaint_id: string | null;
          restricted: boolean;
          lodged_at: string | null;
          lodged_by_user_id: string | null;
          lodgement_reference: string | null;
          lodgement_method: string | null;
          outcome_notes: string | null;
          created_by_user_id: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          kind: RegulatoryNotificationKind;
          title: string;
          details?: string | null;
          became_aware_at: string;
          due_at: string;
          notify_body: string;
          child_incident_id?: string | null;
          complaint_id?: string | null;
          restricted?: boolean;
          lodged_at?: string | null;
          lodged_by_user_id?: string | null;
          lodgement_reference?: string | null;
          lodgement_method?: string | null;
          outcome_notes?: string | null;
          created_by_user_id: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["regulatory_notifications"]["Insert"]>;
        Relationships: [];
      };
      emergency_drills: {
        Row: {
          id: string;
          owner_user_id: string;
          drill_date: string;
          drill_type: "evacuation" | "lockdown" | "shelter_in_place" | "other";
          scenario: string | null;
          start_time: string | null;
          duration_minutes: number | null;
          children_present: number | null;
          staff_present: number | null;
          all_accounted_for: boolean;
          issues: string | null;
          improvements: string | null;
          conducted_by_name: string;
          recorded_by_user_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          drill_date: string;
          drill_type: "evacuation" | "lockdown" | "shelter_in_place" | "other";
          scenario?: string | null;
          start_time?: string | null;
          duration_minutes?: number | null;
          children_present?: number | null;
          staff_present?: number | null;
          all_accounted_for?: boolean;
          issues?: string | null;
          improvements?: string | null;
          conducted_by_name: string;
          recorded_by_user_id: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["emergency_drills"]["Insert"]>;
        Relationships: [];
      };
      service_compliance_history: {
        Row: {
          id: string;
          owner_user_id: string;
          event_date: string;
          event_type: string;
          summary: string;
          issued_by: string | null;
          reference: string | null;
          resolved_on: string | null;
          recorded_by_user_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          event_date: string;
          event_type: string;
          summary: string;
          issued_by?: string | null;
          reference?: string | null;
          resolved_on?: string | null;
          recorded_by_user_id: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["service_compliance_history"]["Insert"]>;
        Relationships: [];
      };
      record_access_requests: {
        Row: {
          id: string;
          owner_user_id: string;
          child_id: string;
          requested_by_user_id: string;
          records_requested: string;
          status: "open" | "provided" | "partly_provided" | "refused";
          response_notes: string | null;
          responded_at: string | null;
          responded_by_user_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          child_id: string;
          requested_by_user_id: string;
          records_requested: string;
          status?: "open" | "provided" | "partly_provided" | "refused";
          response_notes?: string | null;
          responded_at?: string | null;
          responded_by_user_id?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["record_access_requests"]["Insert"]>;
        Relationships: [];
      };
      transport_trips: {
        Row: {
          id: string;
          owner_user_id: string;
          trip_date: string;
          purpose: string;
          vehicle: string;
          driver_name: string;
          risk_assessment_id: string | null;
          children_count: number;
          departed_at: string | null;
          departure_headcount: number | null;
          departure_checked_by_name: string | null;
          arrived_at: string | null;
          arrival_headcount: number | null;
          arrival_checked_by_name: string | null;
          vehicle_checked_empty: boolean;
          vehicle_checked_by_name: string | null;
          notes: string | null;
          recorded_by_user_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          trip_date: string;
          purpose: string;
          vehicle: string;
          driver_name: string;
          risk_assessment_id?: string | null;
          children_count: number;
          departed_at?: string | null;
          departure_headcount?: number | null;
          departure_checked_by_name?: string | null;
          arrived_at?: string | null;
          arrival_headcount?: number | null;
          arrival_checked_by_name?: string | null;
          vehicle_checked_empty?: boolean;
          vehicle_checked_by_name?: string | null;
          notes?: string | null;
          recorded_by_user_id: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["transport_trips"]["Insert"]>;
        Relationships: [];
      };
      attendance_record_history: {
        Row: {
          id: number;
          attendance_id: string;
          owner_user_id: string;
          changed_at: string;
          changed_by: string | null;
          operation: string;
          old_row: unknown | null;
          new_row: unknown | null;
        };
        Insert: {
          id?: number;
          attendance_id: string;
          owner_user_id: string;
          changed_at?: string;
          changed_by?: string | null;
          operation: string;
          old_row?: unknown | null;
          new_row?: unknown | null;
        };
        Update: Partial<Database["public"]["Tables"]["attendance_record_history"]["Insert"]>;
        Relationships: [];
      };
      visitor_log: {
        Row: {
          id: string;
          owner_user_id: string;
          visitor_name: string;
          visitor_type: VisitorType;
          organisation: string | null;
          purpose_of_visit: string;
          signed_in_at: string;
          signed_out_at: string | null;
          id_checked: boolean;
          wwcc_checked: boolean;
          wwcc_number: string | null;
          supervised: boolean;
          signed_in_by_user_id: string;
          notes: string | null;
          created_at: string;
          address: string | null;
          date_of_birth: string | null;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          visitor_name: string;
          visitor_type: VisitorType;
          organisation?: string | null;
          purpose_of_visit: string;
          signed_in_at?: string;
          signed_out_at?: string | null;
          id_checked?: boolean;
          wwcc_checked?: boolean;
          wwcc_number?: string | null;
          supervised?: boolean;
          signed_in_by_user_id: string;
          notes?: string | null;
          created_at?: string;
          address?: string | null;
          date_of_birth?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["visitor_log"]["Insert"]>;
        Relationships: [];
      };
      push_subscriptions: {
        Row: {
          id: string;
          user_id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          device_label: string | null;
          created_at: string;
          last_sent_at: string | null;
        };
        Insert: {
          id?: string;
          user_id?: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          device_label?: string | null;
          created_at?: string;
          last_sent_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["push_subscriptions"]["Insert"]>;
        Relationships: [];
      };
      parent_notifications: {
        Row: {
          id: string;
          recipient_user_id: string;
          type: "observation_shared" | "new_message" | "permission_slip" | "wall_post_approved" | "absence_acknowledged" | "broadcast_message" | "incident_update" | "daily_summary" | "enrolment_update_reviewed" | "home_learning_idea" | "home_learning_reply" | "feedback_reply";
          title: string;
          body: string | null;
          href: string | null;
          read_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          recipient_user_id: string;
          type: "observation_shared" | "new_message" | "permission_slip" | "wall_post_approved" | "absence_acknowledged" | "broadcast_message" | "incident_update" | "daily_summary" | "enrolment_update_reviewed" | "home_learning_idea" | "home_learning_reply" | "feedback_reply";
          title: string;
          body?: string | null;
          href?: string | null;
          read_at?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["parent_notifications"]["Insert"]>;
        Relationships: [];
      };
      casual_day_requests: {
        Row: {
          id: string;
          parent_user_id: string;
          child_id: string;
          educator_user_id: string;
          requested_date: string;
          session_type: "full_day" | "morning" | "afternoon";
          notes: string | null;
          status: "pending" | "approved" | "declined";
          responded_by: string | null;
          responded_at: string | null;
          response_note: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          parent_user_id: string;
          child_id: string;
          educator_user_id: string;
          requested_date: string;
          session_type?: "full_day" | "morning" | "afternoon";
          notes?: string | null;
          status?: "pending" | "approved" | "declined";
          responded_by?: string | null;
          responded_at?: string | null;
          response_note?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["casual_day_requests"]["Insert"]>;
        Relationships: [];
      };
      service_closures: {
        Row: {
          id: string;
          owner_user_id: string;
          closure_date: string;
          closure_type: "public_holiday" | "pupil_free" | "emergency" | "maintenance" | "other";
          reason: string | null;
          affects_casual_days: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          closure_date: string;
          closure_type?: "public_holiday" | "pupil_free" | "emergency" | "maintenance" | "other";
          reason?: string | null;
          affects_casual_days?: boolean;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["service_closures"]["Insert"]>;
        Relationships: [];
      };
      staff_pd_hours: {
        Row: {
          id: string;
          owner_user_id: string;
          staff_user_id: string;
          completed_date: string;
          course_name: string;
          provider: string | null;
          hours: number;
          pd_type: "first_aid" | "child_protection" | "curriculum" | "leadership" | "nqs" | "wellbeing" | "other";
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          staff_user_id: string;
          completed_date: string;
          course_name: string;
          provider?: string | null;
          hours: number;
          pd_type?: "first_aid" | "child_protection" | "curriculum" | "leadership" | "nqs" | "wellbeing" | "other";
          notes?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["staff_pd_hours"]["Insert"]>;
        Relationships: [];
      };
      transition_statements: {
        Row: {
          id: string;
          owner_user_id: string;
          child_id: string;
          transition_type: "to_school" | "between_rooms" | "between_services";
          draft_text: string | null;
          finalized_at: string | null;
          finalized_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          child_id: string;
          transition_type?: "to_school" | "between_rooms" | "between_services";
          draft_text?: string | null;
          finalized_at?: string | null;
          finalized_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["transition_statements"]["Insert"]>;
        Relationships: [];
      };
      nqs_self_assessments: {
        Row: {
          id: string;
          owner_user_id: string;
          period_label: string;
          notes: string | null;
          finalized_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          period_label?: string;
          notes?: string | null;
          finalized_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["nqs_self_assessments"]["Insert"]>;
        Relationships: [];
      };
      nqs_standard_ratings: {
        Row: {
          id: string;
          assessment_id: string;
          owner_user_id: string;
          standard_code: string;
          rating: "working_towards" | "meeting" | "exceeding";
          evidence_notes: string | null;
          updated_at: string;
        };
        Insert: {
          id?: string;
          assessment_id: string;
          owner_user_id: string;
          standard_code: string;
          rating?: "working_towards" | "meeting" | "exceeding";
          evidence_notes?: string | null;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["nqs_standard_ratings"]["Insert"]>;
        Relationships: [];
      };
      child_milestone_observations: {
        Row: {
          id: string;
          owner_user_id: string;
          child_id: string;
          milestone_id: string | null;
          custom_milestone_text: string | null;
          observed_at: string;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          child_id: string;
          milestone_id?: string | null;
          custom_milestone_text?: string | null;
          observed_at?: string;
          notes?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["child_milestone_observations"]["Insert"]>;
        Relationships: [];
      };
      broadcast_messages: {
        Row: {
          id: string;
          owner_user_id: string;
          created_by: string;
          title: string;
          body: string;
          target: "all_parents" | "room";
          room_id: string | null;
          send_email: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          created_by: string;
          title: string;
          body: string;
          target?: "all_parents" | "room";
          room_id?: string | null;
          send_email?: boolean;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["broadcast_messages"]["Insert"]>;
        Relationships: [];
      };
      staff_roster: {
        Row: {
          id: string;
          owner_user_id: string;
          staff_user_id: string;
          roster_date: string;
          shift_start: string;
          shift_end: string;
          room_id: string | null;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          staff_user_id: string;
          roster_date: string;
          shift_start: string;
          shift_end: string;
          room_id?: string | null;
          notes?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["staff_roster"]["Insert"]>;
        Relationships: [];
      };
      staff_leave: {
        Row: {
          id: string;
          owner_user_id: string;
          staff_user_id: string;
          leave_date: string;
          leave_type: "annual" | "sick" | "public_holiday" | "other";
          notes: string | null;
          created_by: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          staff_user_id: string;
          leave_date: string;
          leave_type?: "annual" | "sick" | "public_holiday" | "other";
          notes?: string | null;
          created_by: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["staff_leave"]["Insert"]>;
        Relationships: [];
      };
      staff_notifications: {
        Row: {
          id: string;
          owner_user_id: string;
          recipient_user_id: string;
          type: "material_order_alert" | "birthday_reminder" | "immunisation_overdue" | "broadcast_message" | "discussion_raised" | "discussion_decided" | "home_learning_tried" | "meeting_action" | "meeting_minutes" | "family_feedback";
          title: string;
          body: string | null;
          href: string | null;
          read_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          recipient_user_id: string;
          type: "material_order_alert" | "birthday_reminder" | "immunisation_overdue" | "broadcast_message" | "discussion_raised" | "discussion_decided" | "home_learning_tried" | "meeting_action" | "meeting_minutes" | "family_feedback";
          title: string;
          body?: string | null;
          href?: string | null;
          read_at?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["staff_notifications"]["Insert"]>;
        Relationships: [];
      };
      material_order_alerts: {
        Row: {
          id: string;
          owner_user_id: string;
          materials_needed: unknown;
          lead_days: number;
          sent_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          materials_needed: unknown;
          lead_days: number;
          sent_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["material_order_alerts"]["Insert"]>;
        Relationships: [];
      };
      meal_plans: {
        Row: {
          id: string;
          owner_user_id: string;
          week_start_date: string;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          week_start_date: string;
          notes?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["meal_plans"]["Insert"]>;
        Relationships: [];
      };
      meal_plan_slots: {
        Row: {
          id: string;
          plan_id: string;
          slot_date: string;
          meal_type: "breakfast" | "morning_tea" | "lunch" | "afternoon_tea" | "late_snack";
          recipe_id: string | null;
          custom_title: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          plan_id: string;
          slot_date: string;
          meal_type: "breakfast" | "morning_tea" | "lunch" | "afternoon_tea" | "late_snack";
          recipe_id?: string | null;
          custom_title?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["meal_plan_slots"]["Insert"]>;
        Relationships: [];
      };
      physical_activity_logs: {
        Row: {
          id: string;
          owner_user_id: string;
          child_id: string;
          date: string;
          logged_at: string;
          activity_category: "fundamental_movement" | "structured_game" | "dance" | "outdoor_play" | "yoga_mindfulness" | "water_play" | "other";
          movement_skills: string[];
          duration_minutes: number;
          group_context: "individual" | "small_group" | "whole_group";
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          child_id: string;
          date: string;
          logged_at?: string;
          activity_category: "fundamental_movement" | "structured_game" | "dance" | "outdoor_play" | "yoga_mindfulness" | "water_play" | "other";
          movement_skills?: string[];
          duration_minutes: number;
          group_context?: "individual" | "small_group" | "whole_group";
          notes?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["physical_activity_logs"]["Insert"]>;
        Relationships: [];
      };
      nutrition_education_logs: {
        Row: {
          id: string;
          owner_user_id: string;
          child_id: string;
          date: string;
          logged_at: string;
          activity_type: "cooking" | "growing" | "tasting" | "food_art" | "nutrition_discussion" | "sensory_exploration" | "other";
          food_focus: string;
          duration_minutes: number;
          group_context: "individual" | "small_group" | "whole_group";
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          child_id: string;
          date: string;
          logged_at?: string;
          activity_type: "cooking" | "growing" | "tasting" | "food_art" | "nutrition_discussion" | "sensory_exploration" | "other";
          food_focus: string;
          duration_minutes: number;
          group_context?: "individual" | "small_group" | "whole_group";
          notes?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["nutrition_education_logs"]["Insert"]>;
        Relationships: [];
      };
      behaviour_support_plans: {
        Row: {
          id: string;
          owner_user_id: string;
          child_id: string;
          created_by: string;
          status: "draft" | "active" | "under_review" | "archived";
          child_strengths: string;
          child_interests: string;
          behaviour_description: string;
          behaviour_triggers: string;
          behaviour_frequency: "rarely" | "sometimes" | "daily" | "multiple_daily";
          behaviour_function: string;
          educator_strategies: string;
          suggested_family_strategies: string;
          environment_adjustments: string;
          external_support_notes: string;
          review_date: string | null;
          last_reviewed_at: string | null;
          review_notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_user_id: string;
          child_id: string;
          created_by: string;
          status?: "draft" | "active" | "under_review" | "archived";
          child_strengths?: string;
          child_interests?: string;
          behaviour_description: string;
          behaviour_triggers?: string;
          behaviour_frequency?: "rarely" | "sometimes" | "daily" | "multiple_daily";
          behaviour_function?: string;
          educator_strategies?: string;
          suggested_family_strategies?: string;
          environment_adjustments?: string;
          external_support_notes?: string;
          review_date?: string | null;
          last_reviewed_at?: string | null;
          review_notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["behaviour_support_plans"]["Insert"]>;
        Relationships: [];
      };
      behaviour_plan_family_responses: {
        Row: {
          id: string;
          plan_id: string;
          child_id: string;
          parent_user_id: string;
          family_strategies: string;
          home_context: string;
          acknowledged: boolean;
          acknowledged_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          plan_id: string;
          child_id: string;
          parent_user_id: string;
          family_strategies?: string;
          home_context?: string;
          acknowledged?: boolean;
          acknowledged_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["behaviour_plan_family_responses"]["Insert"]>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      registered_device_id: {
        Args: { _owner_user_id: string; _token_hash: string };
        Returns: string | null;
      };
      take_charge: {
        Args: Record<PropertyKey, never>;
        Returns: void;
      };
      end_charge: {
        Args: Record<PropertyKey, never>;
        Returns: void;
      };
      can_view_fees: {
        Args: { _owner_user_id: string };
        Returns: boolean;
      };
      mfa_ok: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      mfa_setup_required: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      staff_mfa_status: {
        Args: { _service_id: string };
        Returns: { user_id: string; enabled: boolean }[];
      };
      rp_eligible: {
        Args: { _owner_user_id: string; _user: string };
        Returns: boolean;
      };
      record_incident_parent_notified: {
        Args: { _report_id: string; _method: string };
        Returns: undefined;
      };
      record_incident_parent_ack: {
        Args: { _report_id: string; _name: string; _method: string };
        Returns: undefined;
      };
      notify_team_of_proposal: {
        Args: { _proposal_id: string };
        Returns: number;
      };
      notify_proposal_decided: {
        Args: { _proposal_id: string };
        Returns: number;
      };
      staff_barred_on: {
        Args: { _owner_user_id: string; _user: string; _date: string };
        Returns: boolean;
      };
      revoke_departed_family_access: {
        Args: { _grace_days?: number };
        Returns: number;
      };
      accept_terms: {
        Args: { _version?: string };
        Returns: void;
      };
      accept_media_consent: {
        Args: { _version?: string };
        Returns: void;
      };
      withdraw_media_consent: {
        Args: Record<string, never>;
        Returns: void;
      };
      is_linked_parent: {
        Args: { _child_id: string };
        Returns: boolean;
      };
      get_child_invite_preview: {
        Args: { _token: string };
        Returns: {
          child_first_name: string;
          status: string;
          expires_at: string;
        }[];
      };
      accept_child_invite: {
        Args: { _token: string };
        Returns: string;
      };
      has_service_role: {
        Args: { _owner_user_id: string; _min_role: string };
        Returns: boolean;
      };
      my_service_owner_id: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      has_service_role_any_time: {
        Args: { _owner_user_id: string; _min_role: string };
        Returns: boolean;
      };
      service_shift_ok: {
        Args: { _owner_user_id: string };
        Returns: boolean;
      };
      my_child_data_access: {
        Args: Record<PropertyKey, never>;
        Returns: { role: string; is_responsible_person: boolean; on_shift: boolean; allowed: boolean }[];
      };
      i_have_linked_children: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      my_service_id: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      consume_credit: {
        Args: { p_service_id: string; p_reason: string };
        Returns: boolean;
      };
      grant_credits: {
        Args: { p_service_id: string; p_amount: number; p_reason: string; p_reset: boolean };
        Returns: undefined;
      };
      start_new_service: {
        Args: { _name: string };
        Returns: string;
      };
      get_staff_invite_preview: {
        Args: { _token: string };
        Returns: {
          service_name: string;
          invited_role: string;
          status: string;
          expires_at: string;
        }[];
      };
      accept_staff_invite: {
        Args: { _token: string };
        Returns: string;
      };
      set_home_learning_idea_family_state: {
        Args: { _idea_id: string; _action: "save" | "unsave" | "dismiss" };
        Returns: void;
      };
      get_shared_observations: {
        Args: { _child_id: string };
        Returns: {
          id: string;
          note_text: string;
          observed_at: string;
          photo_url: string | null;
          activity_title: string | null;
          eylf_codes: string[];
          shared_at: string;
        }[];
      };
      submit_absence_notification: {
        Args: {
          _child_id: string;
          _absence_date: string;
          _reason?: string | null;
        };
        Returns: string;
      };
      submit_casual_day_request: {
        Args: {
          _child_id: string;
          _requested_date: string;
          _session_type?: string;
          _notes?: string | null;
        };
        Returns: string;
      };
      process_material_order_alerts: {
        Args: Record<PropertyKey, never>;
        Returns: { notifications_created: number };
      };
      process_birthday_reminders: {
        Args: Record<PropertyKey, never>;
        Returns: { birthday_reminders_created: number };
      };
      process_immunisation_alerts: {
        Args: Record<PropertyKey, never>;
        Returns: { immunisation_alerts_created: number };
      };
      is_service_closed: {
        Args: { _owner_user_id: string; _date: string };
        Returns: boolean;
      };
      increment_rate_limit: {
        Args: { p_key: string; p_window_start: string };
        Returns: number;
      };
      child_photo_consent: {
        Args: { _child_ids: string[] };
        Returns: { child_id: string; status: string; detail: string | null; group_ok: boolean; display_ok: boolean; public_ok: boolean }[];
      };
      set_working_centre: {
        Args: { _service_id: string };
        Returns: boolean;
      };
      set_media_consent_scopes: {
        Args: { _group: boolean; _display: boolean; _public: boolean };
        Returns: undefined;
      };
    };
  };
}

// Supplemental types for tables not in auto-generated schema
export interface ConversationRow {
  id: string;
  parent_child_link_id: string;
  educator_user_id: string;
  parent_user_id: string;
  child_id: string;
  created_at: string;
}

export interface MessageRow {
  id: string;
  conversation_id: string;
  sender_user_id: string;
  body: string;
  created_at: string;
  read_at: string | null;
}

export interface StaffAttendanceRow {
  id: string;
  owner_user_id: string;
  user_id: string;
  date: string;
  signed_in_at: string;
  signed_out_at: string | null;
  created_at: string;
}

export interface VisitorRow {
  id: string;
  owner_user_id: string;
  name: string;
  company: string | null;
  reason: string;
  signed_in_at: string;
  signed_out_at: string | null;
  signed_in_by: string | null;
  date: string;
  created_at: string;
}
