import type { Context, Config } from "@netlify/functions";
import { db } from "../../db/index.js";
import { customOrders } from "../../db/schema.js";
import { eq, desc } from "drizzle-orm";
import { getUser } from "@netlify/identity";

const VALID_TYPES = new Set(["embroidery", "dtg", "screen-print"]);
const VALID_PLACEMENTS = new Set([
  "front-center",
  "back-center",
  "left-chest",
  "right-chest",
  "left-sleeve",
  "right-sleeve",
]);
const VALID_STATUSES = new Set([
  "new",
  "quoted",
  "approved",
  "in-progress",
  "shipped",
  "completed",
  "cancelled",
]);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sanitizeText(val: unknown, maxLen = 500): string {
  if (typeof val !== "string") return "";
  return val.trim().slice(0, maxLen);
}

export default async (req: Request, context: Context) => {
  // GET — admin only, list all orders
  if (req.method === "GET") {
    const user = await getUser();
    if (!user) return new Response("Unauthorized", { status: 401 });

    const orders = await db
      .select()
      .from(customOrders)
      .orderBy(desc(customOrders.createdAt));
    return Response.json({ orders });
  }

  // POST — public, create a new order
  if (req.method === "POST") {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return new Response("Invalid JSON", { status: 400 });
    }

    const b = body as Record<string, unknown>;
    const customType = sanitizeText(b.customType, 30);
    const placementArea = sanitizeText(b.placementArea, 30);
    const customerName = sanitizeText(b.customerName, 200);
    const customerEmail = sanitizeText(b.customerEmail, 200);
    const customerPhone = sanitizeText(b.customerPhone, 30);
    const designText = sanitizeText(b.designText, 500);
    const designNotes = sanitizeText(b.designNotes, 2000);
    const threadColor = sanitizeText(b.threadColor, 30);
    const productId = sanitizeText(b.productId, 60);
    const productName = sanitizeText(b.productName, 200);
    const quantity =
      typeof b.quantity === "number" &&
      Number.isInteger(b.quantity) &&
      b.quantity >= 1 &&
      b.quantity <= 10000
        ? b.quantity
        : null;

    if (!VALID_TYPES.has(customType)) {
      return new Response("Invalid customization type", { status: 400 });
    }
    if (!VALID_PLACEMENTS.has(placementArea)) {
      return new Response("Invalid placement area", { status: 400 });
    }
    if (!customerName) {
      return new Response("Name is required", { status: 400 });
    }
    if (!EMAIL_RE.test(customerEmail)) {
      return new Response("Valid email is required", { status: 400 });
    }
    if (!quantity) {
      return new Response("Quantity must be between 1 and 10,000", {
        status: 400,
      });
    }

    const [order] = await db
      .insert(customOrders)
      .values({
        productId: productId || null,
        productName: productName || null,
        customType,
        placementArea,
        designText: designText || null,
        designNotes: designNotes || null,
        threadColor: threadColor || null,
        quantity,
        customerName,
        customerEmail,
        customerPhone: customerPhone || null,
      })
      .returning();

    return Response.json({ ok: true, orderId: order.id }, { status: 201 });
  }

  // PATCH — admin only, update order status and notes
  if (req.method === "PATCH") {
    const user = await getUser();
    if (!user) return new Response("Unauthorized", { status: 401 });

    const id = context.params?.id;
    if (!id) return new Response("Order ID required", { status: 400 });
    const orderId = parseInt(id, 10);
    if (isNaN(orderId))
      return new Response("Invalid order ID", { status: 400 });

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return new Response("Invalid JSON", { status: 400 });
    }

    const b = body as Record<string, unknown>;
    const updates: Record<string, unknown> = {
      updatedAt: new Date(),
    };

    if (typeof b.status === "string" && VALID_STATUSES.has(b.status)) {
      updates.status = b.status;
    }
    if (typeof b.adminNotes === "string") {
      updates.adminNotes = b.adminNotes.slice(0, 2000);
    }

    await db
      .update(customOrders)
      .set(updates)
      .where(eq(customOrders.id, orderId));

    return Response.json({ ok: true });
  }

  return new Response("Method not allowed", { status: 405 });
};

export const config: Config = {
  path: ["/api/custom-orders", "/api/custom-orders/:id"],
};
