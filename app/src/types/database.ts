export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      achievements: {
        Row: {
          code: string;
          icon: string;
          metric: string;
          prestige: boolean;
          sort_order: number;
          threshold: number;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          icon: string;
          metric: string;
          prestige?: boolean;
          sort_order: number;
          threshold: number;
        };
        Update: {
          code?: string;
          icon?: string;
          metric?: string;
          prestige?: boolean;
          sort_order?: number;
          threshold?: number;
        };
        Relationships: [];
      };
      app_admins: {
        Row: {
          created_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'app_admins_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'app_admins_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      beer_barcodes: {
        Row: {
          barcode: string;
          beer_id: string;
          off_last_modified: string | null;
        };
        ComputedFields: never;
        Insert: {
          barcode: string;
          beer_id: string;
          off_last_modified?: string | null;
        };
        Update: {
          barcode?: string;
          beer_id?: string;
          off_last_modified?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'beer_barcodes_beer_id_fkey';
            columns: ['beer_id'];
            isOneToOne: false;
            referencedRelation: 'beers';
            referencedColumns: ['id'];
          },
        ];
      };
      beer_styles: {
        Row: {
          code: string;
          sort_order: number;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          sort_order: number;
        };
        Update: {
          code?: string;
          sort_order?: number;
        };
        Relationships: [];
      };
      beers: {
        Row: {
          abv: number | null;
          brand: string;
          brand_key: string;
          brewery_id: string | null;
          country: string | null;
          created_at: string;
          created_by: string | null;
          id: string;
          image_thumb_url: string | null;
          image_url: string | null;
          merged_into: string | null;
          name: string;
          name_key: string;
          source: string;
          status: string;
          style_code: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          abv?: number | null;
          brand: string;
          brand_key: string;
          brewery_id?: string | null;
          country?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          image_thumb_url?: string | null;
          image_url?: string | null;
          merged_into?: string | null;
          name: string;
          name_key: string;
          source: string;
          status?: string;
          style_code?: string | null;
          updated_at?: string;
        };
        Update: {
          abv?: number | null;
          brand?: string;
          brand_key?: string;
          brewery_id?: string | null;
          country?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          image_thumb_url?: string | null;
          image_url?: string | null;
          merged_into?: string | null;
          name?: string;
          name_key?: string;
          source?: string;
          status?: string;
          style_code?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'beers_brewery_id_fkey';
            columns: ['brewery_id'];
            isOneToOne: false;
            referencedRelation: 'breweries';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'beers_merged_into_fkey';
            columns: ['merged_into'];
            isOneToOne: false;
            referencedRelation: 'beers';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'beers_style_code_fkey';
            columns: ['style_code'];
            isOneToOne: false;
            referencedRelation: 'beer_styles';
            referencedColumns: ['code'];
          },
        ];
      };
      blocks: {
        Row: {
          blocked_id: string;
          blocker_id: string;
          created_at: string;
        };
        ComputedFields: never;
        Insert: {
          blocked_id: string;
          blocker_id: string;
          created_at?: string;
        };
        Update: {
          blocked_id?: string;
          blocker_id?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'blocks_blocked_id_fkey';
            columns: ['blocked_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'blocks_blocked_id_fkey';
            columns: ['blocked_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'blocks_blocker_id_fkey';
            columns: ['blocker_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'blocks_blocker_id_fkey';
            columns: ['blocker_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      breweries: {
        Row: {
          city: string | null;
          country: string | null;
          created_at: string;
          id: string;
          location: unknown;
          name: string;
          name_key: string;
          obdb_id: string | null;
          source: string;
          updated_at: string;
          website: string | null;
        };
        ComputedFields: never;
        Insert: {
          city?: string | null;
          country?: string | null;
          created_at?: string;
          id?: string;
          location?: unknown;
          name: string;
          name_key: string;
          obdb_id?: string | null;
          source: string;
          updated_at?: string;
          website?: string | null;
        };
        Update: {
          city?: string | null;
          country?: string | null;
          created_at?: string;
          id?: string;
          location?: unknown;
          name?: string;
          name_key?: string;
          obdb_id?: string | null;
          source?: string;
          updated_at?: string;
          website?: string | null;
        };
        Relationships: [];
      };
      capture_tokens: {
        Row: {
          created_at: string;
          id: string;
          mode: string;
          used_at: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          mode: string;
          used_at?: string | null;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          mode?: string;
          used_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'capture_tokens_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'capture_tokens_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      comments: {
        Row: {
          author_id: string;
          body: string;
          created_at: string;
          id: string;
          parent_id: string | null;
          post_id: string;
        };
        ComputedFields: never;
        Insert: {
          author_id: string;
          body: string;
          created_at?: string;
          id?: string;
          parent_id?: string | null;
          post_id: string;
        };
        Update: {
          author_id?: string;
          body?: string;
          created_at?: string;
          id?: string;
          parent_id?: string | null;
          post_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'comments_author_id_fkey';
            columns: ['author_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'comments_author_id_fkey';
            columns: ['author_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'comments_parent_id_fkey';
            columns: ['parent_id'];
            isOneToOne: false;
            referencedRelation: 'comments';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'comments_post_id_fkey';
            columns: ['post_id'];
            isOneToOne: false;
            referencedRelation: 'posts';
            referencedColumns: ['id'];
          },
        ];
      };
      friendships: {
        Row: {
          accepted_at: string | null;
          created_at: string;
          requested_by: string;
          status: string;
          user_high: string;
          user_low: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string | null;
          created_at?: string;
          requested_by: string;
          status?: string;
          user_high: string;
          user_low: string;
        };
        Update: {
          accepted_at?: string | null;
          created_at?: string;
          requested_by?: string;
          status?: string;
          user_high?: string;
          user_low?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'friendships_user_high_fkey';
            columns: ['user_high'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'friendships_user_high_fkey';
            columns: ['user_high'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'friendships_user_low_fkey';
            columns: ['user_low'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'friendships_user_low_fkey';
            columns: ['user_low'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      legal_drinking_age: {
        Row: {
          country: string;
          min_age: number;
        };
        ComputedFields: never;
        Insert: {
          country: string;
          min_age: number;
        };
        Update: {
          country?: string;
          min_age?: number;
        };
        Relationships: [];
      };
      notification_preferences: {
        Row: {
          push: boolean;
          type: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          push?: boolean;
          type: string;
          user_id: string;
        };
        Update: {
          push?: boolean;
          type?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'notification_preferences_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'notification_preferences_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      notifications: {
        Row: {
          achievement_code: string | null;
          actor_id: string | null;
          comment_id: string | null;
          created_at: string;
          id: string;
          post_id: string | null;
          read_at: string | null;
          type: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          achievement_code?: string | null;
          actor_id?: string | null;
          comment_id?: string | null;
          created_at?: string;
          id?: string;
          post_id?: string | null;
          read_at?: string | null;
          type: string;
          user_id: string;
        };
        Update: {
          achievement_code?: string | null;
          actor_id?: string | null;
          comment_id?: string | null;
          created_at?: string;
          id?: string;
          post_id?: string | null;
          read_at?: string | null;
          type?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'notifications_achievement_code_fkey';
            columns: ['achievement_code'];
            isOneToOne: false;
            referencedRelation: 'achievements';
            referencedColumns: ['code'];
          },
          {
            foreignKeyName: 'notifications_actor_id_fkey';
            columns: ['actor_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'notifications_actor_id_fkey';
            columns: ['actor_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'notifications_comment_id_fkey';
            columns: ['comment_id'];
            isOneToOne: false;
            referencedRelation: 'comments';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'notifications_post_id_fkey';
            columns: ['post_id'];
            isOneToOne: false;
            referencedRelation: 'posts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'notifications_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'notifications_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      post_photos: {
        Row: {
          created_at: string;
          exif_taken_at: string | null;
          height: number;
          id: string;
          path: string;
          post_id: string;
          source: string;
          taken_in_app: boolean;
          thumb_path: string;
          width: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          exif_taken_at?: string | null;
          height: number;
          id?: string;
          path: string;
          post_id: string;
          source: string;
          taken_in_app?: boolean;
          thumb_path: string;
          width: number;
        };
        Update: {
          created_at?: string;
          exif_taken_at?: string | null;
          height?: number;
          id?: string;
          path?: string;
          post_id?: string;
          source?: string;
          taken_in_app?: boolean;
          thumb_path?: string;
          width?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'post_photos_post_id_fkey';
            columns: ['post_id'];
            isOneToOne: true;
            referencedRelation: 'posts';
            referencedColumns: ['id'];
          },
        ];
      };
      post_tags: {
        Row: {
          created_at: string;
          post_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          post_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          post_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'post_tags_post_id_fkey';
            columns: ['post_id'];
            isOneToOne: false;
            referencedRelation: 'posts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'post_tags_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'post_tags_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      posts: {
        Row: {
          author_id: string;
          beer_id: string;
          caption: string | null;
          consumed_at: string;
          created_at: string;
          id: string;
          is_retroactive: boolean;
          publish_to_feed: boolean;
          serving: string;
          updated_at: string;
          venue_id: string | null;
          verification: NonNullable<Json>;
          verification_level: string;
          volume_ml: number | null;
        };
        ComputedFields: never;
        Insert: {
          author_id: string;
          beer_id: string;
          caption?: string | null;
          consumed_at: string;
          created_at?: string;
          id?: string;
          is_retroactive?: boolean;
          publish_to_feed?: boolean;
          serving: string;
          updated_at?: string;
          venue_id?: string | null;
          verification?: NonNullable<Json>;
          verification_level?: string;
          volume_ml?: number | null;
        };
        Update: {
          author_id?: string;
          beer_id?: string;
          caption?: string | null;
          consumed_at?: string;
          created_at?: string;
          id?: string;
          is_retroactive?: boolean;
          publish_to_feed?: boolean;
          serving?: string;
          updated_at?: string;
          venue_id?: string | null;
          verification?: NonNullable<Json>;
          verification_level?: string;
          volume_ml?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'posts_author_id_fkey';
            columns: ['author_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'posts_author_id_fkey';
            columns: ['author_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'posts_beer_id_fkey';
            columns: ['beer_id'];
            isOneToOne: false;
            referencedRelation: 'beers';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'posts_venue_id_fkey';
            columns: ['venue_id'];
            isOneToOne: false;
            referencedRelation: 'venues';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_path: string | null;
          bio: string | null;
          birthdate: string | null;
          country: string | null;
          created_at: string;
          display_name: string | null;
          id: string;
          is_private: boolean;
          onboarded_at: string | null;
          updated_at: string;
          username: string | null;
        };
        ComputedFields: never;
        Insert: {
          avatar_path?: string | null;
          bio?: string | null;
          birthdate?: string | null;
          country?: string | null;
          created_at?: string;
          display_name?: string | null;
          id: string;
          is_private?: boolean;
          onboarded_at?: string | null;
          updated_at?: string;
          username?: string | null;
        };
        Update: {
          avatar_path?: string | null;
          bio?: string | null;
          birthdate?: string | null;
          country?: string | null;
          created_at?: string;
          display_name?: string | null;
          id?: string;
          is_private?: boolean;
          onboarded_at?: string | null;
          updated_at?: string;
          username?: string | null;
        };
        Relationships: [];
      };
      push_tokens: {
        Row: {
          language: string;
          platform: string;
          token: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          language?: string;
          platform: string;
          token: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          language?: string;
          platform?: string;
          token?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'push_tokens_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'push_tokens_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      reactions: {
        Row: {
          created_at: string;
          post_id: string;
          type: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          post_id: string;
          type: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          post_id?: string;
          type?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'reactions_post_id_fkey';
            columns: ['post_id'];
            isOneToOne: false;
            referencedRelation: 'posts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'reactions_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'reactions_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      reports: {
        Row: {
          comment_id: string | null;
          created_at: string;
          details: string | null;
          id: string;
          post_id: string | null;
          reason: string;
          reporter_id: string;
          resolved_at: string | null;
          resolved_by: string | null;
          status: string;
          target_type: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          comment_id?: string | null;
          created_at?: string;
          details?: string | null;
          id?: string;
          post_id?: string | null;
          reason: string;
          reporter_id: string;
          resolved_at?: string | null;
          resolved_by?: string | null;
          status?: string;
          target_type: string;
          user_id?: string | null;
        };
        Update: {
          comment_id?: string | null;
          created_at?: string;
          details?: string | null;
          id?: string;
          post_id?: string | null;
          reason?: string;
          reporter_id?: string;
          resolved_at?: string | null;
          resolved_by?: string | null;
          status?: string;
          target_type?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'reports_comment_id_fkey';
            columns: ['comment_id'];
            isOneToOne: false;
            referencedRelation: 'comments';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'reports_post_id_fkey';
            columns: ['post_id'];
            isOneToOne: false;
            referencedRelation: 'posts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'reports_reporter_id_fkey';
            columns: ['reporter_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'reports_reporter_id_fkey';
            columns: ['reporter_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'reports_resolved_by_fkey';
            columns: ['resolved_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'reports_resolved_by_fkey';
            columns: ['resolved_by'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'reports_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'reports_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      user_achievements: {
        Row: {
          code: string;
          seen_at: string | null;
          unlocked_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          seen_at?: string | null;
          unlocked_at?: string;
          user_id: string;
        };
        Update: {
          code?: string;
          seen_at?: string | null;
          unlocked_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'user_achievements_code_fkey';
            columns: ['code'];
            isOneToOne: false;
            referencedRelation: 'achievements';
            referencedColumns: ['code'];
          },
          {
            foreignKeyName: 'user_achievements_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'user_achievements_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      venue_beer_prices: {
        Row: {
          beer_id: string;
          currency: string;
          id: string;
          price: number;
          reported_at: string;
          reported_by: string;
          reported_on: string;
          serving: string;
          venue_id: string;
          volume_ml: number | null;
        };
        ComputedFields: never;
        Insert: {
          beer_id: string;
          currency: string;
          id?: string;
          price: number;
          reported_at?: string;
          reported_by: string;
          reported_on?: string;
          serving: string;
          venue_id: string;
          volume_ml?: number | null;
        };
        Update: {
          beer_id?: string;
          currency?: string;
          id?: string;
          price?: number;
          reported_at?: string;
          reported_by?: string;
          reported_on?: string;
          serving?: string;
          venue_id?: string;
          volume_ml?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'venue_beer_prices_beer_id_fkey';
            columns: ['beer_id'];
            isOneToOne: false;
            referencedRelation: 'beers';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'venue_beer_prices_reported_by_fkey';
            columns: ['reported_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'venue_beer_prices_reported_by_fkey';
            columns: ['reported_by'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'venue_beer_prices_venue_id_fkey';
            columns: ['venue_id'];
            isOneToOne: false;
            referencedRelation: 'venues';
            referencedColumns: ['id'];
          },
        ];
      };
      venue_beer_votes: {
        Row: {
          available: boolean;
          beer_id: string;
          serving: string;
          user_id: string;
          venue_id: string;
          voted_at: string;
        };
        ComputedFields: never;
        Insert: {
          available: boolean;
          beer_id: string;
          serving: string;
          user_id: string;
          venue_id: string;
          voted_at?: string;
        };
        Update: {
          available?: boolean;
          beer_id?: string;
          serving?: string;
          user_id?: string;
          venue_id?: string;
          voted_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'venue_beer_votes_beer_id_fkey';
            columns: ['beer_id'];
            isOneToOne: false;
            referencedRelation: 'beers';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'venue_beer_votes_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'venue_beer_votes_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'venue_beer_votes_venue_id_fkey';
            columns: ['venue_id'];
            isOneToOne: false;
            referencedRelation: 'venues';
            referencedColumns: ['id'];
          },
        ];
      };
      venue_sync_calls: {
        Row: {
          created_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      venue_tiles: {
        Row: {
          geohash: string;
          synced_at: string;
        };
        ComputedFields: never;
        Insert: {
          geohash: string;
          synced_at?: string;
        };
        Update: {
          geohash?: string;
          synced_at?: string;
        };
        Relationships: [];
      };
      venues: {
        Row: {
          address: string | null;
          city: string | null;
          country: string | null;
          created_at: string;
          created_by: string | null;
          id: string;
          kind: string;
          location: unknown;
          name: string;
          osm_id: number | null;
          osm_type: string | null;
          source: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          city?: string | null;
          country?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kind?: string;
          location: unknown;
          name: string;
          osm_id?: number | null;
          osm_type?: string | null;
          source: string;
          updated_at?: string;
        };
        Update: {
          address?: string | null;
          city?: string | null;
          country?: string | null;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          kind?: string;
          location?: unknown;
          name?: string;
          osm_id?: number | null;
          osm_type?: string | null;
          source?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'venues_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'venues_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'public_profiles';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      public_profiles: {
        Row: {
          avatar_path: string | null;
          bio: string | null;
          country: string | null;
          created_at: string;
          display_name: string | null;
          id: string;
          is_private: boolean;
          username: string | null;
        };
        ComputedFields: never;
        Insert: {
          avatar_path?: string | null;
          bio?: string | null;
          country?: string | null;
          created_at?: string | null;
          display_name?: string | null;
          id?: string | null;
          is_private?: boolean | null;
          username?: string | null;
        };
        Update: {
          avatar_path?: string | null;
          bio?: string | null;
          country?: string | null;
          created_at?: string | null;
          display_name?: string | null;
          id?: string | null;
          is_private?: boolean | null;
          username?: string | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      accept_friend_request: { Args: { user_id: string }; Returns: undefined };
      achievement_metrics: { Args: { user_id: string }; Returns: Json };
      add_comment: { Args: { body: string; parent_id?: string; post_id: string }; Returns: string };
      am_i_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      are_friends: { Args: { a: string; b: string }; Returns: boolean };
      beer_by_barcode: { Args: { code: string }; Returns: string };
      beer_history: {
        Args: { beer_id: string };
        Returns: {
          friends: Json;
          my_count: number;
        }[];
      };
      beer_venues: {
        Args: { beer_id: string; lat?: number; lng?: number; max?: number };
        Returns: {
          city: string;
          distance_m: number;
          id: string;
          kind: string;
          name: string;
          post_count: number;
        }[];
      };
      block_user: { Args: { user_id: string }; Returns: undefined };
      can_see_post: { Args: { author: string; published: boolean }; Returns: boolean };
      can_see_stats: { Args: { target: string; viewer: string }; Returns: boolean };
      cast_venue_beer_vote: {
        Args: { available: boolean; beer: string; serving: string; uid: string; venue: string };
        Returns: undefined;
      };
      catalog_group_beers: {
        Args: { dimension: string; key: string; max?: number; user_id: string };
        Returns: {
          brand: string;
          drunk: boolean;
          id: string;
          name: string;
        }[];
      };
      catalog_progress: {
        Args: { dimension: string; max?: number; user_id: string };
        Returns: {
          drunk: number;
          key: string;
          label: string;
          total: number;
        }[];
      };
      catalog_register_lookup: { Args: { uid: string }; Returns: boolean };
      catalog_upsert_beer: { Args: { g: Json }; Returns: string };
      comment_visible_to: { Args: { comment_id: string; viewer: string }; Returns: boolean };
      complete_profile: { Args: { display_name: string; username: string }; Returns: undefined };
      countable_posts: {
        Args: { target: string; viewer: string };
        Returns: {
          author_id: string;
          beer_id: string;
          caption: string | null;
          consumed_at: string;
          created_at: string;
          id: string;
          is_retroactive: boolean;
          publish_to_feed: boolean;
          serving: string;
          updated_at: string;
          venue_id: string | null;
          verification: NonNullable<Json>;
          verification_level: string;
          volume_ml: number | null;
        }[];
        SetofOptions: {
          from: '*';
          to: 'posts';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      counts_for_prestige: { Args: { level: string }; Returns: boolean };
      create_beer: { Args: { abv?: number; barcode?: string; brand: string; name: string }; Returns: string };
      create_post: {
        Args: {
          beer_id: string;
          caption?: string;
          capture_token?: string;
          consumed_at?: string;
          lat?: number;
          lng?: number;
          photo?: Json;
          publish_to_feed?: boolean;
          scanned_barcode?: string;
          serving: string;
          tagged_user_ids?: string[];
          venue_id?: string;
          volume_ml?: number;
        };
        Returns: string;
      };
      create_venue: { Args: { kind?: string; lat: number; lng: number; name: string }; Returns: string };
      decline_friend_request: { Args: { user_id: string }; Returns: undefined };
      delete_comment: { Args: { comment_id: string }; Returns: undefined };
      evaluate_achievements: { Args: { user_id: string }; Returns: string[] };
      export_my_data: { Args: Record<PropertyKey, never>; Returns: Json };
      f_unaccent: { Args: { value: string }; Returns: string };
      find_people: {
        Args: { max?: number; q: string };
        Returns: {
          avatar_path: string;
          display_name: string;
          id: string;
          relationship: string;
          username: string;
        }[];
      };
      forget_push_tokens: { Args: { tokens: string[] }; Returns: undefined };
      get_feed: {
        Args: { before_created_at?: string; before_id?: string; max?: number };
        Returns: {
          author_avatar_path: string;
          author_display_name: string;
          author_id: string;
          author_username: string;
          beer_brand: string;
          beer_id: string;
          beer_image_thumb_url: string;
          beer_name: string;
          caption: string;
          comment_count: number;
          consumed_at: string;
          created_at: string;
          id: string;
          is_retroactive: boolean;
          my_reaction: string;
          photo_height: number;
          photo_path: string;
          photo_thumb_path: string;
          photo_width: number;
          reaction_counts: Json;
          serving: string;
          tagged: Json;
          venue_id: string;
          venue_name: string;
          verification_level: string;
          volume_ml: number;
        }[];
      };
      get_profile: {
        Args: { user_id: string };
        Returns: {
          avatar_path: string;
          beers_count: number;
          bio: string;
          can_see_posts: boolean;
          display_name: string;
          friends_count: number;
          id: string;
          is_private: boolean;
          posts_count: number;
          relationship: string;
          username: string;
        }[];
      };
      get_user_stats: { Args: { tz?: string; user_id: string }; Returns: Json };
      in_venue_coverage: { Args: { lat: number; lng: number }; Returns: boolean };
      is_blocked_between: { Args: { a: string; b: string }; Returns: boolean };
      is_valid_username: { Args: { candidate: string }; Returns: boolean };
      mark_achievements_seen: { Args: Record<PropertyKey, never>; Returns: undefined };
      mark_notifications_read: { Args: { ids?: string[] }; Returns: undefined };
      min_drinking_age: { Args: { country: string }; Returns: number };
      my_blocked_users: {
        Args: Record<PropertyKey, never>;
        Returns: {
          avatar_path: string;
          blocked_at: string;
          display_name: string;
          id: string;
          username: string;
        }[];
      };
      my_friend_requests: {
        Args: Record<PropertyKey, never>;
        Returns: {
          avatar_path: string;
          display_name: string;
          id: string;
          requested_at: string;
          username: string;
        }[];
      };
      my_friends: {
        Args: Record<PropertyKey, never>;
        Returns: {
          avatar_path: string;
          display_name: string;
          id: string;
          since: string;
          username: string;
        }[];
      };
      my_history: {
        Args: {
          beer?: string;
          before_consumed_at?: string;
          before_id?: string;
          friend?: string;
          max?: number;
          since?: string;
          until?: string;
          venue?: string;
        };
        Returns: {
          beer_brand: string;
          beer_id: string;
          beer_image_thumb_url: string;
          beer_name: string;
          consumed_at: string;
          id: string;
          is_retroactive: boolean;
          photo_thumb_path: string;
          publish_to_feed: boolean;
          serving: string;
          tagged: Json;
          venue_id: string;
          venue_name: string;
          volume_ml: number;
        }[];
      };
      my_notification_preferences: {
        Args: Record<PropertyKey, never>;
        Returns: {
          push: boolean;
          type: string;
        }[];
      };
      my_notifications: {
        Args: { before?: string; max?: number };
        Returns: {
          achievement_code: string;
          actor_avatar_path: string;
          actor_display_name: string;
          actor_id: string;
          actor_username: string;
          beer_name: string;
          comment_id: string;
          created_at: string;
          id: string;
          post_id: string;
          read_at: string;
          type: string;
        }[];
      };
      my_tagged_posts: {
        Args: { before_created_at?: string; before_id?: string; max?: number };
        Returns: {
          author_avatar_path: string;
          author_display_name: string;
          author_id: string;
          author_username: string;
          beer_brand: string;
          beer_id: string;
          beer_image_thumb_url: string;
          beer_name: string;
          caption: string;
          comment_count: number;
          consumed_at: string;
          created_at: string;
          id: string;
          is_retroactive: boolean;
          my_reaction: string;
          photo_height: number;
          photo_path: string;
          photo_thumb_path: string;
          photo_width: number;
          reaction_counts: Json;
          serving: string;
          tagged: Json;
          venue_id: string;
          venue_name: string;
          verification_level: string;
          volume_ml: number;
        }[];
      };
      normalize_gtin: { Args: { code: string }; Returns: string };
      notify: {
        Args: {
          achievement?: string;
          actor?: string;
          comment?: string;
          kind: string;
          post?: string;
          recipient: string;
        };
        Returns: undefined;
      };
      open_reports: {
        Args: Record<PropertyKey, never>;
        Returns: {
          author_id: string;
          author_username: string;
          beer_name: string;
          content: string;
          details: string[];
          first_reported_at: string;
          post_id: string;
          reasons: string[];
          reports: number;
          target_id: string;
          target_type: string;
        }[];
      };
      pending_beers: {
        Args: Record<PropertyKey, never>;
        Returns: {
          abv: number;
          barcodes: string[];
          brand: string;
          created_at: string;
          created_by_username: string;
          id: string;
          name: string;
          post_count: number;
        }[];
      };
      possible_duplicates: {
        Args: { brand?: string; name: string };
        Returns: {
          brand: string;
          id: string;
          image_thumb_url: string;
          name: string;
        }[];
      };
      post_comments: {
        Args: { post_id: string };
        Returns: {
          author_id: string;
          avatar_path: string;
          body: string;
          can_delete: boolean;
          created_at: string;
          display_name: string;
          id: string;
          parent_id: string;
          username: string;
        }[];
      };
      post_reaction_summary: {
        Args: { post_id: string };
        Returns: {
          my_reaction: string;
          reaction_counts: Json;
        }[];
      };
      post_reactions: {
        Args: { post_id: string };
        Returns: {
          avatar_path: string;
          display_name: string;
          id: string;
          reacted_at: string;
          type: string;
          username: string;
        }[];
      };
      post_tags_of: {
        Args: { post_id: string };
        Returns: {
          avatar_path: string;
          display_name: string;
          id: string;
          username: string;
        }[];
      };
      push_targets: {
        Args: { type: string; user_id: string };
        Returns: {
          language: string;
          token: string;
        }[];
      };
      react: { Args: { post_id: string; type: string }; Returns: undefined };
      register_push_token: {
        Args: { language?: string; platform: string; token: string };
        Returns: undefined;
      };
      remove_friend: { Args: { user_id: string }; Returns: undefined };
      remove_my_tag: { Args: { post_id: string }; Returns: undefined };
      report_content: {
        Args: { details?: string; reason: string; target_id: string; target_type: string };
        Returns: undefined;
      };
      report_price: {
        Args: {
          beer_id: string;
          currency: string;
          price: number;
          serving: string;
          venue_id: string;
          volume_ml?: number;
        };
        Returns: undefined;
      };
      report_venue_beer: {
        Args: { available: boolean; beer_id: string; serving: string; venue_id: string };
        Returns: undefined;
      };
      resolve_beer: { Args: { beer: string }; Returns: string };
      resolve_report: {
        Args: { action: string; target_id: string; target_type: string };
        Returns: undefined;
      };
      review_beer: { Args: { action: string; beer: string; merge_into?: string }; Returns: undefined };
      search: {
        Args: { max?: number; q: string; scope?: string };
        Returns: {
          id: string;
          image: string;
          kind: string;
          relationship: string;
          subtitle: string;
          title: string;
        }[];
      };
      search_beers: {
        Args: { max_results?: number; q: string };
        Returns: {
          abv: number;
          brand: string;
          id: string;
          image_thumb_url: string;
          name: string;
          style_code: string;
        }[];
      };
      search_venues: {
        Args: { lat?: number; lng?: number; max?: number; q: string };
        Returns: {
          address: string;
          city: string;
          distance_m: number;
          id: string;
          kind: string;
          name: string;
        }[];
      };
      send_friend_request: { Args: { user_id: string }; Returns: string };
      set_birthdate: { Args: { birthdate: string; country: string }; Returns: undefined };
      set_notification_preference: { Args: { push: boolean; type: string }; Returns: undefined };
      start_capture: { Args: { mode: string }; Returns: string };
      supported_currency: { Args: { code: string }; Returns: boolean };
      tagged_people: { Args: { post_id: string; viewer: string }; Returns: Json };
      unblock_user: { Args: { user_id: string }; Returns: undefined };
      unread_notifications: { Args: Record<PropertyKey, never>; Returns: number };
      unregister_push_token: { Args: { token: string }; Returns: undefined };
      unseen_achievements: {
        Args: Record<PropertyKey, never>;
        Returns: {
          code: string;
          icon: string;
          unlocked_at: string;
        }[];
      };
      update_post: {
        Args: {
          caption: string;
          consumed_at: string;
          post_id: string;
          publish_to_feed: boolean;
          serving: string;
          volume_ml: number;
        };
        Returns: undefined;
      };
      user_achievement_list: {
        Args: { user_id: string };
        Returns: {
          code: string;
          icon: string;
          metric: string;
          prestige: boolean;
          threshold: number;
          unlocked_at: string;
          value: number;
        }[];
      };
      username_available: { Args: { candidate: string }; Returns: boolean };
      venue_details: {
        Args: { venue_id: string };
        Returns: {
          address: string;
          city: string;
          friend_posts: Json;
          id: string;
          kind: string;
          lat: number;
          lng: number;
          menu: Json;
          name: string;
        }[];
      };
      venue_has_live_item: { Args: { beer: string; serving: string; venue: string }; Returns: boolean };
      venue_menu: {
        Args: { venue_id: string };
        Returns: {
          beer_brand: string;
          beer_id: string;
          beer_name: string;
          currency: string;
          last_confirmed_at: string;
          median_price: number;
          my_vote: boolean;
          no_votes: number;
          price_updated_at: string;
          serving: string;
          volume_ml: number;
          yes_votes: number;
        }[];
      };
      venue_sync_register: { Args: { uid: string }; Returns: boolean };
      venue_tiles_to_sync: { Args: { cells: string[] }; Returns: string[] };
      venues_in_bbox: {
        Args: {
          beer_id?: string;
          east: number;
          friends_only?: boolean;
          max?: number;
          north: number;
          serving?: string;
          south: number;
          west: number;
        };
        Returns: {
          id: string;
          kind: string;
          lat: number;
          lng: number;
          name: string;
        }[];
      };
      venues_near: {
        Args: { lat: number; lng: number; max?: number; radius_m?: number };
        Returns: {
          address: string;
          distance_m: number;
          id: string;
          kind: string;
          name: string;
        }[];
      };
      venues_upsert: { Args: { cells: string[]; rows: Json }; Returns: undefined };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    keyof (DefaultSchema['Tables'] & DefaultSchema['Views']) | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const;
