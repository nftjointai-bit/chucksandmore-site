import { pgTable, serial, text, integer, boolean, timestamp } from "drizzle-orm/pg-core";

export const customOrders = pgTable("custom_orders", {
  id: serial().primaryKey(),
  productId: text("product_id"),
  productName: text("product_name"),
  customType: text("custom_type").notNull(),
  placementArea: text("placement_area").notNull(),
  designText: text("design_text"),
  designNotes: text("design_notes"),
  threadColor: text("thread_color"),
  quantity: integer().notNull().default(1),
  customerName: text("customer_name").notNull(),
  customerEmail: text("customer_email").notNull(),
  customerPhone: text("customer_phone"),
  status: text().notNull().default("new"),
  adminNotes: text("admin_notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});
