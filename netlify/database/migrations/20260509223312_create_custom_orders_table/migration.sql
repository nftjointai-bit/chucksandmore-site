CREATE TABLE "custom_orders" (
	"id" serial PRIMARY KEY,
	"product_id" text,
	"product_name" text,
	"custom_type" text NOT NULL,
	"placement_area" text NOT NULL,
	"design_text" text,
	"design_notes" text,
	"thread_color" text,
	"quantity" integer DEFAULT 1 NOT NULL,
	"customer_name" text NOT NULL,
	"customer_email" text NOT NULL,
	"customer_phone" text,
	"status" text DEFAULT 'new' NOT NULL,
	"admin_notes" text,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
