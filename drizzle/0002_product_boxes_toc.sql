CREATE TABLE "products" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "products_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"name" text NOT NULL,
	"url" text DEFAULT '' NOT NULL,
	"image_url" text,
	"image_alt" text DEFAULT '' NOT NULL,
	"badge" text DEFAULT '' NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"price" text DEFAULT '' NOT NULL,
	"rating" text DEFAULT '' NOT NULL,
	"pros" text DEFAULT '' NOT NULL,
	"cons" text DEFAULT '' NOT NULL,
	"button_text" text DEFAULT 'Check price on Amazon' NOT NULL,
	"layout" text DEFAULT 'horizontal' NOT NULL,
	"button_color" text DEFAULT '#f0c14b' NOT NULL,
	"button_text_color" text DEFAULT '#1f2a1a' NOT NULL,
	"accent_color" text DEFAULT '#5a9137' NOT NULL,
	"frame" text DEFAULT 'shadow' NOT NULL,
	"image_fit" text DEFAULT 'contain' NOT NULL,
	"open_in_new_tab" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "posts" ADD COLUMN "toc_mode" text DEFAULT 'default' NOT NULL;