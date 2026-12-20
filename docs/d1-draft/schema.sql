-- DRAFT FOR LOCAL TESTING ONLY. Do not apply to production or any Cloudflare database without review.
-- No production data, secrets, password hashes or identity credentials are included.
-- identity_users is a relational identity placeholder, NOT an authentication system.
CREATE TABLE identity_users (id TEXT NOT NULL PRIMARY KEY) STRICT;

CREATE TABLE "affiliate_applications" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "whatsapp" TEXT NOT NULL,
  "promotion_channel" TEXT,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "reviewed_at" TEXT,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CONSTRAINT "affiliate_applications_email_key" UNIQUE (email),
  CONSTRAINT "affiliate_applications_pkey" PRIMARY KEY (id),
  CONSTRAINT "affiliate_applications_status_check" CHECK ((status IN ('pending', 'approved', 'rejected')))
) STRICT;

CREATE TABLE "affiliate_commissions" (
  "id" TEXT NOT NULL,
  "affiliate_id" TEXT NOT NULL,
  "checkout_order_id" TEXT NOT NULL,
  "order_id" TEXT NOT NULL,
  "package_id" TEXT NOT NULL,
  "sale_amount" INTEGER NOT NULL,
  "commission_amount" INTEGER NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'held',
  "available_at" TEXT NOT NULL,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "paid_at" TEXT,
  CONSTRAINT "affiliate_commissions_affiliate_id_fkey" FOREIGN KEY (affiliate_id) REFERENCES affiliates(id) ON DELETE CASCADE,
  CONSTRAINT "affiliate_commissions_checkout_order_id_fkey" FOREIGN KEY (checkout_order_id) REFERENCES checkout_orders(id) ON DELETE CASCADE,
  CONSTRAINT "affiliate_commissions_checkout_order_id_key" UNIQUE (checkout_order_id),
  CONSTRAINT "affiliate_commissions_pkey" PRIMARY KEY (id),
  CONSTRAINT "affiliate_commissions_status_check" CHECK ((status IN ('held', 'available', 'requested', 'paid', 'cancelled')))
) STRICT;

CREATE TABLE "affiliate_withdrawals" (
  "id" TEXT NOT NULL,
  "affiliate_id" TEXT NOT NULL,
  "amount" INTEGER NOT NULL,
  "bank_name" TEXT NOT NULL,
  "account_number" TEXT NOT NULL,
  "account_name" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "admin_note" TEXT,
  "requested_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "processed_at" TEXT,
  CONSTRAINT "affiliate_withdrawals_affiliate_id_fkey" FOREIGN KEY (affiliate_id) REFERENCES affiliates(id) ON DELETE CASCADE,
  CONSTRAINT "affiliate_withdrawals_amount_check" CHECK ((amount >= 100000)),
  CONSTRAINT "affiliate_withdrawals_pkey" PRIMARY KEY (id),
  CONSTRAINT "affiliate_withdrawals_status_check" CHECK ((status IN ('pending', 'approved', 'paid', 'rejected')))
) STRICT;

CREATE TABLE "affiliates" (
  "id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "application_id" TEXT,
  "name" TEXT NOT NULL,
  "email" TEXT NOT NULL,
  "whatsapp" TEXT NOT NULL,
  "referral_code" TEXT NOT NULL,
  "commission_percent" INTEGER NOT NULL DEFAULT 10,
  "bank_name" TEXT,
  "account_number" TEXT,
  "account_name" TEXT,
  "status" TEXT NOT NULL DEFAULT 'active',
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CONSTRAINT "affiliates_application_id_fkey" FOREIGN KEY (application_id) REFERENCES affiliate_applications(id) ON DELETE SET NULL,
  CONSTRAINT "affiliates_application_id_key" UNIQUE (application_id),
  CONSTRAINT "affiliates_commission_percent_check" CHECK (((commission_percent >= 0) AND (commission_percent <= 100))),
  CONSTRAINT "affiliates_email_key" UNIQUE (email),
  CONSTRAINT "affiliates_pkey" PRIMARY KEY (id),
  CONSTRAINT "affiliates_referral_code_key" UNIQUE (referral_code),
  CONSTRAINT "affiliates_status_check" CHECK ((status IN ('active', 'inactive'))),
  CONSTRAINT "affiliates_user_id_fkey" FOREIGN KEY (user_id) REFERENCES identity_users(id) ON DELETE CASCADE,
  CONSTRAINT "affiliates_user_id_key" UNIQUE (user_id)
) STRICT;

CREATE TABLE "bank_accounts" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "invitation_id" INTEGER,
  "bank_name" TEXT,
  "account_number" TEXT,
  "account_holder" TEXT,
  "qris_url" TEXT,
  "created_at" TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CONSTRAINT "bank_accounts_invitation_id_fkey" FOREIGN KEY (invitation_id) REFERENCES invitations(id) ON DELETE CASCADE
) STRICT;

CREATE TABLE "checkout_orders" (
  "id" TEXT NOT NULL,
  "order_id" TEXT NOT NULL,
  "package_id" TEXT NOT NULL,
  "package_name" TEXT NOT NULL,
  "amount" INTEGER NOT NULL,
  "customer_name" TEXT NOT NULL,
  "customer_email" TEXT NOT NULL,
  "customer_phone" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "payment_type" TEXT,
  "transaction_id" TEXT,
  "raw_notification" TEXT CHECK ("raw_notification" IS NULL OR json_valid("raw_notification")),
  "paid_at" TEXT,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "updated_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "auth_user_id" TEXT,
  "provision_status" TEXT NOT NULL DEFAULT 'pending',
  "provision_error" TEXT,
  "account_created_at" TEXT,
  "invite_sent_at" TEXT,
  "affiliate_id" TEXT,
  "referral_code" TEXT,
  "reseller_id" TEXT,
  "order_source" TEXT NOT NULL DEFAULT 'midtrans',
  "confirmed_by" TEXT,
  "confirmed_at" TEXT,
  "settlement_applied_at" TEXT,
  CONSTRAINT "checkout_orders_affiliate_id_fkey" FOREIGN KEY (affiliate_id) REFERENCES affiliates(id) ON DELETE SET NULL,
  CONSTRAINT "checkout_orders_amount_check" CHECK ((amount > 0)),
  CONSTRAINT "checkout_orders_auth_user_id_fkey" FOREIGN KEY (auth_user_id) REFERENCES identity_users(id) ON DELETE SET NULL,
  CONSTRAINT "checkout_orders_confirmed_by_fkey" FOREIGN KEY (confirmed_by) REFERENCES identity_users(id) ON DELETE SET NULL,
  CONSTRAINT "checkout_orders_order_id_key" UNIQUE (order_id),
  CONSTRAINT "checkout_orders_order_source_check" CHECK ((order_source IN ('midtrans', 'owner_manual', 'reseller_storefront'))),
  CONSTRAINT "checkout_orders_package_id_check" CHECK (((package_id IN ('client', 'reseller', 'reseller-brand')) OR (package_id GLOB 'theme:*'))),
  CONSTRAINT "checkout_orders_pkey" PRIMARY KEY (id),
  CONSTRAINT "checkout_orders_provision_status_check" CHECK ((provision_status IN ('pending', 'provisioning', 'completed', 'email_failed', 'failed'))),
  CONSTRAINT "checkout_orders_reseller_id_fkey" FOREIGN KEY (reseller_id) REFERENCES resellers(id) ON DELETE SET NULL
) STRICT;

CREATE TABLE "clients" (
  "id" TEXT NOT NULL,
  "user_id" TEXT,
  "reseller_id" TEXT,
  "name" TEXT NOT NULL,
  "whatsapp" TEXT,
  "package_name" TEXT DEFAULT 'Luxury Gold',
  "status" TEXT DEFAULT 'active',
  "created_at" TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "email" TEXT,
  "sale_price" INTEGER NOT NULL DEFAULT 100000,
  CONSTRAINT "clients_pkey" PRIMARY KEY (id),
  CONSTRAINT "clients_reseller_id_fkey" FOREIGN KEY (reseller_id) REFERENCES resellers(id) ON DELETE SET NULL,
  CONSTRAINT "clients_user_id_fkey" FOREIGN KEY (user_id) REFERENCES identity_users(id) ON DELETE SET NULL
) STRICT;

CREATE TABLE "gallery" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "invitation_id" INTEGER,
  "image_url" TEXT NOT NULL,
  "sort_order" INTEGER DEFAULT 0,
  "created_at" TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CONSTRAINT "gallery_invitation_id_fkey" FOREIGN KEY (invitation_id) REFERENCES invitations(id) ON DELETE CASCADE
) STRICT;

CREATE TABLE "invitation_media_r2_backup_20261016" (
  "id" INTEGER NOT NULL,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "slug" TEXT,
  "groom_name" TEXT,
  "bride_name" TEXT,
  "event_date" TEXT,
  "location" TEXT,
  "maps_url" TEXT,
  "is_active" INTEGER DEFAULT 1 CHECK ("is_active" IN (0, 1)),
  "groom_parent" TEXT,
  "bride_parent" TEXT,
  "akad_time" TEXT,
  "reception_time" TEXT,
  "cover_image" TEXT,
  "music_url" TEXT,
  "theme" TEXT DEFAULT 'elegant-gold',
  "gallery_1" TEXT,
  "gallery_2" TEXT,
  "gallery_3" TEXT,
  "gallery_4" TEXT,
  "bride_father" TEXT,
  "bride_mother" TEXT,
  "groom_father" TEXT,
  "groom_mother" TEXT,
  "akad_date" TEXT,
  "resepsi_date" TEXT,
  "akad_location" TEXT,
  "resepsi_location" TEXT,
  "story" TEXT,
  "gift_account_name" TEXT,
  "gift_bank_name" TEXT,
  "gift_account_number" TEXT,
  "story_1_title" TEXT,
  "story_1_desc" TEXT,
  "story_2_title" TEXT,
  "story_2_desc" TEXT,
  "story_3_title" TEXT,
  "story_3_desc" TEXT,
  "groom_photo" TEXT,
  "bride_photo" TEXT,
  "client_id" TEXT,
  "reception_location" TEXT,
  "bank_name" TEXT,
  "bank_account" TEXT,
  "bank_holder" TEXT,
  "cover_photo" TEXT,
  "gallery_photos" TEXT DEFAULT '[]' CHECK ("gallery_photos" IS NULL OR json_valid("gallery_photos")),
  "gallery1" TEXT,
  "gallery2" TEXT,
  "gallery3" TEXT,
  "gallery4" TEXT,
  "gallery5" TEXT,
  "gallery6" TEXT,
  "youtube_url" TEXT,
  "account_name" TEXT,
  "account_number" TEXT,
  "map_embed" TEXT,
  "map_link" TEXT,
  "love_story" TEXT CHECK ("love_story" IS NULL OR json_valid("love_story")),
  "story_1_year" TEXT,
  "story_2_year" TEXT,
  "story_3_year" TEXT,
  "groom_instagram" TEXT,
  "bride_instagram" TEXT,
  "groom_bank_name" TEXT,
  "groom_bank_account" TEXT,
  "groom_bank_holder" TEXT,
  "bride_bank_name" TEXT,
  "bride_bank_account" TEXT,
  "bride_bank_holder" TEXT,
  "category" TEXT NOT NULL DEFAULT 'wedding',
  "baby_name" TEXT,
  "baby_gender" TEXT,
  "father_name" TEXT,
  "mother_name" TEXT,
  "birth_date" TEXT,
  "birth_place" TEXT,
  "aqiqah_date" TEXT,
  "aqiqah_time" TEXT,
  "aqiqah_location" TEXT,
  "client_price" INTEGER,
  "opening_greeting" TEXT,
  "opening_title" TEXT,
  "opening_description" TEXT,
  "opening_quote" TEXT,
  "opening_quote_source" TEXT,
  "story_4_year" TEXT,
  "story_4_title" TEXT,
  "story_4_desc" TEXT,
  "story_5_year" TEXT,
  "story_5_title" TEXT,
  "story_5_desc" TEXT,
  "groom_nickname" TEXT,
  "bride_nickname" TEXT,
  "gift_whatsapp" TEXT,
  "child_nickname" TEXT,
  "gallery_layout" TEXT NOT NULL DEFAULT 'auto',
  "gallery_positions" TEXT NOT NULL DEFAULT '{}' CHECK ("gallery_positions" IS NULL OR json_valid("gallery_positions")),
  "closing_greeting" TEXT,
  "background_photo" TEXT,
  "story_1_photo" TEXT,
  "story_2_photo" TEXT,
  "story_3_photo" TEXT,
  "story_4_photo" TEXT,
  "story_5_photo" TEXT,
  "events" TEXT CHECK ("events" IS NULL OR json_valid("events")),
  "cover_event_index" INTEGER
) STRICT;

CREATE TABLE "invitations" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "slug" TEXT,
  "groom_name" TEXT,
  "bride_name" TEXT,
  "event_date" TEXT,
  "location" TEXT,
  "maps_url" TEXT,
  "is_active" INTEGER DEFAULT 1 CHECK ("is_active" IN (0, 1)),
  "groom_parent" TEXT,
  "bride_parent" TEXT,
  "akad_time" TEXT,
  "reception_time" TEXT,
  "cover_image" TEXT,
  "music_url" TEXT,
  "theme" TEXT DEFAULT 'elegant-gold',
  "gallery_1" TEXT,
  "gallery_2" TEXT,
  "gallery_3" TEXT,
  "gallery_4" TEXT,
  "bride_father" TEXT,
  "bride_mother" TEXT,
  "groom_father" TEXT,
  "groom_mother" TEXT,
  "akad_date" TEXT,
  "resepsi_date" TEXT,
  "akad_location" TEXT,
  "resepsi_location" TEXT,
  "story" TEXT,
  "gift_account_name" TEXT,
  "gift_bank_name" TEXT,
  "gift_account_number" TEXT,
  "story_1_title" TEXT,
  "story_1_desc" TEXT,
  "story_2_title" TEXT,
  "story_2_desc" TEXT,
  "story_3_title" TEXT,
  "story_3_desc" TEXT,
  "groom_photo" TEXT,
  "bride_photo" TEXT,
  "client_id" TEXT,
  "reception_location" TEXT,
  "bank_name" TEXT,
  "bank_account" TEXT,
  "bank_holder" TEXT,
  "cover_photo" TEXT,
  "gallery_photos" TEXT DEFAULT '[]' CHECK ("gallery_photos" IS NULL OR json_valid("gallery_photos")),
  "gallery1" TEXT,
  "gallery2" TEXT,
  "gallery3" TEXT,
  "gallery4" TEXT,
  "gallery5" TEXT,
  "gallery6" TEXT,
  "youtube_url" TEXT,
  "account_name" TEXT,
  "account_number" TEXT,
  "map_embed" TEXT,
  "map_link" TEXT,
  "love_story" TEXT CHECK ("love_story" IS NULL OR json_valid("love_story")),
  "story_1_year" TEXT,
  "story_2_year" TEXT,
  "story_3_year" TEXT,
  "groom_instagram" TEXT,
  "bride_instagram" TEXT,
  "groom_bank_name" TEXT,
  "groom_bank_account" TEXT,
  "groom_bank_holder" TEXT,
  "bride_bank_name" TEXT,
  "bride_bank_account" TEXT,
  "bride_bank_holder" TEXT,
  "category" TEXT NOT NULL DEFAULT 'wedding',
  "baby_name" TEXT,
  "baby_gender" TEXT,
  "father_name" TEXT,
  "mother_name" TEXT,
  "birth_date" TEXT,
  "birth_place" TEXT,
  "aqiqah_date" TEXT,
  "aqiqah_time" TEXT,
  "aqiqah_location" TEXT,
  "client_price" INTEGER,
  "opening_greeting" TEXT,
  "opening_title" TEXT,
  "opening_description" TEXT,
  "opening_quote" TEXT,
  "opening_quote_source" TEXT,
  "story_4_year" TEXT,
  "story_4_title" TEXT,
  "story_4_desc" TEXT,
  "story_5_year" TEXT,
  "story_5_title" TEXT,
  "story_5_desc" TEXT,
  "groom_nickname" TEXT,
  "bride_nickname" TEXT,
  "gift_whatsapp" TEXT,
  "child_nickname" TEXT,
  "gallery_layout" TEXT NOT NULL DEFAULT 'auto',
  "gallery_positions" TEXT NOT NULL DEFAULT '{}' CHECK ("gallery_positions" IS NULL OR json_valid("gallery_positions")),
  "closing_greeting" TEXT,
  "background_photo" TEXT,
  "story_1_photo" TEXT,
  "story_2_photo" TEXT,
  "story_3_photo" TEXT,
  "story_4_photo" TEXT,
  "story_5_photo" TEXT,
  "events" TEXT CHECK ("events" IS NULL OR json_valid("events")),
  "cover_event_index" INTEGER,
  "birthday_gift_recipient" TEXT,
  "birthday_gift_address" TEXT,
  CONSTRAINT "invitations_baby_gender_check" CHECK ((baby_gender IN ('L', 'P'))),
  CONSTRAINT "invitations_birthday_gift_complete" CHECK ((((birthday_gift_recipient IS NULL) AND (birthday_gift_address IS NULL)) OR ((birthday_gift_recipient IS NOT NULL) AND (birthday_gift_address IS NOT NULL) AND ((length(trim(birthday_gift_recipient)) >= 1) AND (length(trim(birthday_gift_recipient)) <= 120)) AND ((length(trim(birthday_gift_address)) >= 1) AND (length(trim(birthday_gift_address)) <= 800))))),
  CONSTRAINT "invitations_category_check" CHECK ((category IN ('wedding', 'aqiqah', 'khitan', 'birthday'))),
  CONSTRAINT "invitations_client_id_fkey" FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE SET NULL,
  CONSTRAINT "invitations_cover_event_index_check" CHECK (((cover_event_index IS NULL) OR ((cover_event_index >= 0) AND (cover_event_index <= 3)))),
  CONSTRAINT "invitations_events_max_four_check" CHECK (((events IS NULL) OR ((json_type(events) = 'array') AND (json_array_length(events) <= 4)))),
  CONSTRAINT "invitations_gallery_layout_check" CHECK ((gallery_layout IN ('auto', 'portrait', 'landscape', 'square')))
) STRICT;

CREATE TABLE "payment_whatsapp_outbox" (
  "id" TEXT NOT NULL,
  "order_id" TEXT NOT NULL,
  "customer_name" TEXT NOT NULL,
  "amount" INTEGER NOT NULL,
  "payment_type" TEXT NOT NULL,
  "recipient" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'queued',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "claim_token" TEXT,
  "claimed_at" TEXT,
  "provider_message_id" TEXT,
  "last_error" TEXT,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "updated_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CONSTRAINT "payment_whatsapp_outbox_amount_check" CHECK ((amount > 0)),
  CONSTRAINT "payment_whatsapp_outbox_order_id_key" UNIQUE (order_id),
  CONSTRAINT "payment_whatsapp_outbox_pkey" PRIMARY KEY (id),
  CONSTRAINT "payment_whatsapp_outbox_status_check" CHECK ((status IN ('queued', 'processing', 'accepted', 'failed', 'unknown')))
) STRICT;

CREATE TABLE "payment_whatsapp_settings" (
  "id" INTEGER NOT NULL DEFAULT 1,
  "enabled" INTEGER NOT NULL DEFAULT 0 CHECK ("enabled" IN (0, 1)),
  "sender" TEXT NOT NULL,
  "recipient" TEXT NOT NULL,
  "updated_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CONSTRAINT "payment_whatsapp_settings_check" CHECK (length(sender) BETWEEN 10 AND 15 AND length(recipient) BETWEEN 10 AND 15 AND substr(sender,1,2) = '62' AND substr(recipient,1,2) = '62' AND sender NOT GLOB '*[^0-9]*' AND recipient NOT GLOB '*[^0-9]*' AND sender <> recipient),
  CONSTRAINT "payment_whatsapp_settings_id_check" CHECK ((id = 1)),
  CONSTRAINT "payment_whatsapp_settings_pkey" PRIMARY KEY (id)
) STRICT;

CREATE TABLE "profiles" (
  "id" TEXT NOT NULL,
  "role" TEXT NOT NULL,
  "name" TEXT,
  "whatsapp" TEXT,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CONSTRAINT "profiles_id_fkey" FOREIGN KEY (id) REFERENCES identity_users(id) ON DELETE CASCADE,
  CONSTRAINT "profiles_pkey" PRIMARY KEY (id),
  CONSTRAINT "profiles_role_check" CHECK ((role IN ('owner', 'reseller', 'client', 'affiliate')))
) STRICT;

CREATE TABLE "reseller_withdrawals" (
  "id" TEXT NOT NULL,
  "reseller_id" TEXT NOT NULL,
  "amount" INTEGER NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "bank_name" TEXT NOT NULL,
  "bank_account_number" TEXT NOT NULL,
  "bank_account_holder" TEXT NOT NULL,
  "requested_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "paid_at" TEXT,
  "rejected_at" TEXT,
  "notes" TEXT,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CONSTRAINT "reseller_withdrawals_amount_check" CHECK ((amount > 0)),
  CONSTRAINT "reseller_withdrawals_pkey" PRIMARY KEY (id),
  CONSTRAINT "reseller_withdrawals_reseller_id_fkey" FOREIGN KEY (reseller_id) REFERENCES resellers(id) ON DELETE CASCADE,
  CONSTRAINT "reseller_withdrawals_status_check" CHECK ((status IN ('pending', 'paid', 'rejected')))
) STRICT;

CREATE TABLE "resellers" (
  "id" TEXT NOT NULL,
  "user_id" TEXT,
  "name" TEXT NOT NULL,
  "whatsapp" TEXT,
  "commission_percent" INTEGER DEFAULT 20,
  "status" TEXT DEFAULT 'active',
  "created_at" TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "brand_name" TEXT,
  "logo_url" TEXT,
  "brand_color" TEXT,
  "brand_active" INTEGER NOT NULL DEFAULT 0 CHECK ("brand_active" IN (0, 1)),
  "package" TEXT NOT NULL DEFAULT 'reseller',
  "starting_price" INTEGER,
  "brand_expires_at" TEXT,
  "custom_domain" TEXT,
  "custom_domain_status" TEXT NOT NULL DEFAULT 'not_configured',
  "custom_domain_verified_at" TEXT,
  "custom_domain_error" TEXT,
  "free_subdomain" TEXT,
  "bank_name" TEXT,
  "bank_account_number" TEXT,
  "bank_account_holder" TEXT,
  "wedding_price" INTEGER,
  "khitan_price" INTEGER,
  "graduation_price" INTEGER,
  "aqiqah_price" INTEGER,
  "birthday_price" INTEGER,
  "wedding_premium_price" INTEGER,
  "wedding_motion_price" INTEGER,
  "wedding_luxury_art_price" INTEGER,
  "wedding_regular_price" INTEGER,
  "wedding_adat_price" INTEGER,
  "wedding_no_photo_price" INTEGER,
  "landing_whatsapp" TEXT,
  "billing_model" TEXT NOT NULL DEFAULT 'per_invitation',
  "landing_slug" TEXT,
  CONSTRAINT "resellers_billing_model_check" CHECK ((billing_model IN ('legacy_commission', 'per_invitation', 'monthly_subscription'))),
  CONSTRAINT "resellers_custom_domain_status_check" CHECK ((custom_domain_status IN ('not_configured', 'pending_dns', 'active', 'error'))),
  CONSTRAINT "resellers_free_subdomain_format_check" CHECK (free_subdomain IS NULL OR (length(free_subdomain) BETWEEN 3 AND 40 AND free_subdomain NOT GLOB '*[^a-z0-9-]*' AND substr(free_subdomain,1,1) GLOB '[a-z0-9]' AND substr(free_subdomain,-1,1) GLOB '[a-z0-9]')),
  CONSTRAINT "resellers_landing_slug_format" CHECK (landing_slug IS NULL OR ((length(landing_slug) = 1 OR length(landing_slug) BETWEEN 3 AND 63) AND landing_slug NOT GLOB '*[^a-z0-9-]*' AND substr(landing_slug,1,1) GLOB '[a-z0-9]' AND substr(landing_slug,-1,1) GLOB '[a-z0-9]')),
  CONSTRAINT "resellers_legacy_brand_lifetime_activation_check" CHECK (((package <> 'reseller_brand') OR ((NOT (billing_model IS DISTINCT FROM 'per_invitation')) AND (brand_expires_at IS NULL)))),
  CONSTRAINT "resellers_package_check" CHECK ((package IN ('reseller', 'reseller_brand'))),
  CONSTRAINT "resellers_pkey" PRIMARY KEY (id),
  CONSTRAINT "resellers_user_id_fkey" FOREIGN KEY (user_id) REFERENCES identity_users(id) ON DELETE SET NULL
) STRICT;

CREATE TABLE "rsvp" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "invitation_id" INTEGER,
  "guest_name" TEXT NOT NULL,
  "attendance" TEXT,
  "total_guest" INTEGER DEFAULT 1,
  "message" TEXT,
  "created_at" TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CONSTRAINT "rsvp_invitation_id_fkey" FOREIGN KEY (invitation_id) REFERENCES invitations(id) ON DELETE CASCADE
) STRICT;

CREATE TABLE "rsvp_wishes" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "name" TEXT NOT NULL,
  "whatsapp" TEXT,
  "attendance" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "created_at" TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "invitation_id" INTEGER,
  "total_guest" INTEGER,
  CONSTRAINT "rsvp_wishes_invitation_id_fkey" FOREIGN KEY (invitation_id) REFERENCES invitations(id) ON DELETE CASCADE
) STRICT;

CREATE TABLE "storage_cleanup_candidates_20261016" (
  "bucket_id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "size_bytes" INTEGER NOT NULL DEFAULT 0,
  "reason" TEXT NOT NULL,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "deleted_at" TEXT,
  CONSTRAINT "storage_cleanup_candidates_20261016_pkey" PRIMARY KEY (bucket_id, name)
) STRICT;

CREATE TABLE "theme_asset_chunks" (
  "asset_key" TEXT NOT NULL,
  "seq" INTEGER NOT NULL,
  "chunk" TEXT NOT NULL,
  "mime_type" TEXT NOT NULL DEFAULT 'image/webp',
  CONSTRAINT "theme_asset_chunks_pkey" PRIMARY KEY (asset_key, seq)
) STRICT;

CREATE TABLE "transactions" (
  "id" TEXT NOT NULL,
  "client_id" TEXT,
  "reseller_id" TEXT,
  "amount" INTEGER NOT NULL DEFAULT 0,
  "commission" INTEGER NOT NULL DEFAULT 0,
  "status" TEXT DEFAULT 'paid',
  "created_at" TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "reseller_confirmed_at" TEXT,
  "midtrans_order_id" TEXT,
  "midtrans_redirect_url" TEXT,
  "payment_link_expires_at" TEXT,
  "payment_type" TEXT,
  "midtrans_transaction_id" TEXT,
  "paid_at" TEXT,
  "available_at" TEXT,
  "withdrawal_id" TEXT,
  "owner_confirmed_by" TEXT,
  "owner_confirmed_at" TEXT,
  "transaction_type" TEXT NOT NULL DEFAULT 'legacy_client_sale',
  "invitation_id" INTEGER,
  CONSTRAINT "transactions_client_id_fkey" FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE SET NULL,
  CONSTRAINT "transactions_invitation_id_fkey" FOREIGN KEY (invitation_id) REFERENCES invitations(id) ON DELETE SET NULL,
  CONSTRAINT "transactions_owner_confirmed_by_fkey" FOREIGN KEY (owner_confirmed_by) REFERENCES identity_users(id) ON DELETE SET NULL,
  CONSTRAINT "transactions_pkey" PRIMARY KEY (id),
  CONSTRAINT "transactions_reseller_id_fkey" FOREIGN KEY (reseller_id) REFERENCES resellers(id) ON DELETE SET NULL,
  CONSTRAINT "transactions_transaction_type_check" CHECK ((transaction_type IN ('legacy_client_sale', 'invitation_activation'))),
  CONSTRAINT "transactions_withdrawal_id_fkey" FOREIGN KEY (withdrawal_id) REFERENCES reseller_withdrawals(id) ON DELETE SET NULL
) STRICT;

CREATE TABLE "web_push_jobs" (
  "id" TEXT NOT NULL,
  "endpoint" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "recipient_role" TEXT NOT NULL,
  "event_key" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "url" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'pending',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "available_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "claimed_at" TEXT,
  "last_error" TEXT,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "device_received_at" TEXT,
  "device_displayed_at" TEXT,
  "device_error" TEXT,
  CONSTRAINT "web_push_jobs_endpoint_event_key_key" UNIQUE (endpoint, event_key),
  CONSTRAINT "web_push_jobs_endpoint_fkey" FOREIGN KEY (endpoint) REFERENCES web_push_subscriptions(endpoint) ON DELETE CASCADE,
  CONSTRAINT "web_push_jobs_pkey" PRIMARY KEY (id),
  CONSTRAINT "web_push_jobs_recipient_role_check" CHECK ((recipient_role IN ('owner', 'reseller'))),
  CONSTRAINT "web_push_jobs_status_check" CHECK ((status IN ('pending', 'processing', 'sent', 'failed'))),
  CONSTRAINT "web_push_jobs_url_check" CHECK (url = '/admin' OR url = '/reseller' OR substr(url,1,7) = '/admin/' OR substr(url,1,10) = '/reseller/'),
  CONSTRAINT "web_push_jobs_user_id_fkey" FOREIGN KEY (user_id) REFERENCES identity_users(id) ON DELETE CASCADE
) STRICT;

CREATE TABLE "web_push_subscriptions" (
  "endpoint" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "p256dh" TEXT NOT NULL,
  "auth" TEXT NOT NULL,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  "updated_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CONSTRAINT "web_push_subscriptions_pkey" PRIMARY KEY (endpoint),
  CONSTRAINT "web_push_subscriptions_user_id_fkey" FOREIGN KEY (user_id) REFERENCES identity_users(id) ON DELETE CASCADE
) STRICT;

CREATE TABLE "web_push_wakeups" (
  "nonce" TEXT NOT NULL,
  "created_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CONSTRAINT "web_push_wakeups_pkey" PRIMARY KEY (nonce)
) STRICT;

CREATE TABLE "wishes" (
  "id" INTEGER PRIMARY KEY AUTOINCREMENT,
  "invitation_id" INTEGER,
  "guest_name" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "created_at" TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CONSTRAINT "wishes_invitation_id_fkey" FOREIGN KEY (invitation_id) REFERENCES invitations(id) ON DELETE CASCADE
) STRICT;

CREATE INDEX affiliate_commissions_affiliate_idx ON affiliate_commissions (affiliate_id, created_at DESC);
CREATE INDEX affiliate_withdrawals_affiliate_idx ON affiliate_withdrawals (affiliate_id, requested_at DESC);
CREATE INDEX affiliates_referral_code_idx ON affiliates (referral_code);
CREATE UNIQUE INDEX checkout_orders_auth_user_id_idx ON checkout_orders (auth_user_id) WHERE (auth_user_id IS NOT NULL);
CREATE INDEX checkout_orders_confirmed_by_idx ON checkout_orders (confirmed_by) WHERE (confirmed_by IS NOT NULL);
CREATE INDEX checkout_orders_created_at_idx ON checkout_orders (created_at DESC);
CREATE UNIQUE INDEX checkout_orders_manual_pending_reseller_idx ON checkout_orders (reseller_id) WHERE ((reseller_id IS NOT NULL) AND (order_source = 'owner_manual') AND (status = 'pending'));
CREATE INDEX checkout_orders_reseller_id_idx ON checkout_orders (reseller_id, created_at DESC) WHERE (reseller_id IS NOT NULL);
CREATE INDEX checkout_orders_status_idx ON checkout_orders (status);
CREATE INDEX clients_reseller_id_idx ON clients (reseller_id) WHERE (reseller_id IS NOT NULL);
CREATE UNIQUE INDEX invitations_slug_unique_idx ON invitations (slug) WHERE ((slug IS NOT NULL) AND (trim(slug) <> ''));
CREATE INDEX payment_whatsapp_outbox_queue_idx ON payment_whatsapp_outbox (created_at) WHERE (status = 'queued');
CREATE INDEX reseller_withdrawals_reseller_id_idx ON reseller_withdrawals (reseller_id, requested_at DESC);
CREATE UNIQUE INDEX resellers_custom_domain_unique ON resellers (lower(custom_domain)) WHERE (custom_domain IS NOT NULL);
CREATE UNIQUE INDEX resellers_free_subdomain_unique ON resellers (lower(free_subdomain)) WHERE (free_subdomain IS NOT NULL);
CREATE UNIQUE INDEX resellers_landing_slug_unique ON resellers (lower(landing_slug)) WHERE (landing_slug IS NOT NULL);
CREATE INDEX rsvp_invitation_created_idx ON rsvp (invitation_id, created_at DESC);
CREATE INDEX rsvp_wishes_invitation_created_idx ON rsvp_wishes (invitation_id, created_at DESC);
CREATE INDEX rsvp_wishes_invitation_id_idx ON rsvp_wishes (invitation_id);
CREATE UNIQUE INDEX transactions_midtrans_order_id_key ON transactions (midtrans_order_id) WHERE (midtrans_order_id IS NOT NULL);
CREATE UNIQUE INDEX transactions_one_activation_per_invitation_idx ON transactions (invitation_id) WHERE ((transaction_type = 'invitation_activation') AND (invitation_id IS NOT NULL));
CREATE INDEX transactions_owner_confirmed_by_idx ON transactions (owner_confirmed_by) WHERE (owner_confirmed_by IS NOT NULL);
CREATE INDEX transactions_reseller_type_created_idx ON transactions (reseller_id, transaction_type, created_at DESC);
CREATE INDEX transactions_withdrawal_id_idx ON transactions (withdrawal_id);
CREATE INDEX web_push_jobs_device_created_idx ON web_push_jobs (endpoint, created_at);
CREATE INDEX web_push_jobs_pending_idx ON web_push_jobs (available_at, created_at) WHERE (status = 'pending');
CREATE INDEX web_push_jobs_processing_idx ON web_push_jobs (claimed_at) WHERE (status = 'processing');
CREATE INDEX web_push_jobs_user_idx ON web_push_jobs (user_id);
CREATE INDEX web_push_subscriptions_user_idx ON web_push_subscriptions (user_id);
CREATE INDEX web_push_wakeups_created_idx ON web_push_wakeups (created_at);
