import {
  pgTable,
  uuid,
  varchar,
  text,
  numeric,
  integer,
  boolean,
  timestamp,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { sellers } from "./users";
import { categories, subcategories } from "./categories";
import { productStatusEnum } from "./enums";

/**
 * Products. Designed for fast search/listing at 50k+ rows:
 * - btree indexes on the common filter/sort columns
 * - a generated tsvector column + GIN index for full text search on name/description
 * - price stored as numeric(12,2) to avoid float rounding issues
 */
export const products = pgTable(
  "products",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sellerId: uuid("seller_id")
      .notNull()
      .references(() => sellers.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    subcategoryId: uuid("subcategory_id").references(() => subcategories.id, {
      onDelete: "set null",
    }),
    name: varchar("name", { length: 255 }).notNull(),
    slug: varchar("slug", { length: 255 }).notNull(),
    brand: varchar("brand", { length: 150 }),
    description: text("description"),
    price: numeric("price", { precision: 12, scale: 2 }).notNull(),
    originalPrice: numeric("original_price", { precision: 12, scale: 2 }),
    sku: varchar("sku", { length: 100 }),
    status: productStatusEnum("status").notNull().default("draft"),
    ratingAvg: numeric("rating_avg", { precision: 3, scale: 2 }).notNull().default("0"),
    ratingCount: integer("rating_count").notNull().default(0),
    totalSold: integer("total_sold").notNull().default(0),
    isFeatured: boolean("is_featured").notNull().default(false),
    weightKg: numeric("weight_kg", { precision: 8, scale: 3 }),
    metaTitle: varchar("meta_title", { length: 255 }),
    metaDescription: text("meta_description"),
    // Generated full-text search vector over name + brand + description.
    searchVector: text("search_vector"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => ({
    slugUnique: uniqueIndex("products_slug_unique").on(t.slug),
    sellerIdx: index("products_seller_idx").on(t.sellerId),
    categoryIdx: index("products_category_idx").on(t.categoryId),
    subcategoryIdx: index("products_subcategory_idx").on(t.subcategoryId),
    statusIdx: index("products_status_idx").on(t.status),
    priceIdx: index("products_price_idx").on(t.price),
    featuredIdx: index("products_featured_idx").on(t.isFeatured),
    createdAtIdx: index("products_created_at_idx").on(t.createdAt),
    // GIN index for full text search - created in raw SQL migration (see 0000_init.sql)
  }),
);

/** Variant = a purchasable SKU (e.g. size + color combination) of a product. */
export const productVariants = pgTable(
  "product_variants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    sku: varchar("sku", { length: 100 }).notNull(),
    optionName: varchar("option_name", { length: 100 }), // e.g. "Size"
    optionValue: varchar("option_value", { length: 100 }), // e.g. "XL"
    color: varchar("color", { length: 50 }),
    priceOverride: numeric("price_override", { precision: 12, scale: 2 }),
    isDefault: boolean("is_default").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    skuUnique: uniqueIndex("product_variants_sku_unique").on(t.sku),
    productIdx: index("product_variants_product_idx").on(t.productId),
  }),
);

/** Image references only — Cloudinary stores/optimizes/transforms the actual files. */
export const productImages = pgTable(
  "product_images",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    cloudinaryPublicId: varchar("cloudinary_public_id", { length: 255 }).notNull(),
    imageUrl: text("image_url").notNull(), // optimized delivery URL
    thumbnailUrl: text("thumbnail_url"),
    altText: varchar("alt_text", { length: 255 }),
    width: integer("width"),
    height: integer("height"),
    format: varchar("format", { length: 20 }),
    bytes: integer("bytes"),
    sortOrder: integer("sort_order").notNull().default(0),
    isPrimary: boolean("is_primary").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    productIdx: index("product_images_product_idx").on(t.productId),
    primaryIdx: index("product_images_primary_idx").on(t.productId, t.isPrimary),
  }),
);

/** Video references only — Cloudinary stores/transcodes/serves the actual files. */
export const productVideos = pgTable(
  "product_videos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    cloudinaryPublicId: varchar("cloudinary_public_id", { length: 255 }).notNull(),
    videoUrl: text("video_url").notNull(),
    thumbnailUrl: text("thumbnail_url"),
    durationSeconds: integer("duration_seconds"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    productIdx: index("product_videos_product_idx").on(t.productId),
  }),
);

/** Stock tracking. One row per (product, variant) — variantId null = simple product. */
export const inventory = pgTable(
  "inventory",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    variantId: uuid("variant_id").references(() => productVariants.id, {
      onDelete: "cascade",
    }),
    quantityAvailable: integer("quantity_available").notNull().default(0),
    quantityReserved: integer("quantity_reserved").notNull().default(0), // held in open carts/orders
    lowStockThreshold: integer("low_stock_threshold").notNull().default(5),
    warehouseLocation: varchar("warehouse_location", { length: 150 }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    productVariantUnique: uniqueIndex("inventory_product_variant_unique").on(
      t.productId,
      sql`coalesce(${t.variantId}, '00000000-0000-0000-0000-000000000000')`,
    ),
    productIdx: index("inventory_product_idx").on(t.productId),
    lowStockIdx: index("inventory_low_stock_idx").on(t.quantityAvailable),
  }),
);
