import type { AuthUser, Permission, Role } from "@/features/auth/types";
import type { Product } from "@/features/products/types";

export const mockUser: AuthUser = {
  id: "8d1f0c2e-5b7a-4c1e-9f3a-2b6d4e8a1c00",
  email: "user@example.com",
  role: "user",
  createdAt: "2026-01-15T09:30:00.000Z",
};

/** The backend's role-to-permission mapping: no role has any yet. */
export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  user: ["orders.view"],
  viewer: ["orders.view"],
};

/** The mock login accepts any email with this password. */
export const MOCK_PASSWORD = "password";

/**
 * Products from the backend's seed data, then generated ones up to 45, so
 * the table has 3 pages of 20. Prices are in minor units, excluding VAT.
 */
const SEED_PRODUCTS: Product[] = [
  {
    id: "prod_001",
    name: "Oak Dining Table",
    shortDescription: "Solid oak table that seats six.",
    inStock: 4,
    allowSellingWhenOutOfStock: false,
    category: "furniture",
    priceList: { gbpMinor: 49900, eurMinor: 57900 },
  },
  {
    id: "prod_003",
    name: "Three-Seater Sofa",
    shortDescription: "Fabric sofa, made to order.",
    inStock: 0,
    allowSellingWhenOutOfStock: true,
    category: "furniture",
    priceList: { gbpMinor: 89900, eurMinor: 104900 },
  },
  {
    id: "prod_004",
    name: "Walnut Bookshelf",
    shortDescription: "Five-shelf bookcase in walnut veneer.",
    inStock: 0,
    allowSellingWhenOutOfStock: false,
    category: "furniture",
    priceList: { gbpMinor: 12900, eurMinor: 14900 },
  },
  {
    id: "prod_005",
    name: "Wireless Headphones",
    shortDescription: "Over-ear headphones with noise cancelling.",
    inStock: 25,
    allowSellingWhenOutOfStock: false,
    category: "electronics",
    priceList: { gbpMinor: 12999, eurMinor: 14999 },
  },
  {
    id: "prod_007",
    name: "Mechanical Keyboard",
    shortDescription: "Tenkeyless keyboard with hot-swap switches.",
    inStock: -3,
    allowSellingWhenOutOfStock: true,
    category: "electronics",
    priceList: { gbpMinor: 8999, eurMinor: 10499 },
  },
  {
    id: "prod_008",
    name: "Desk Lamp",
    shortDescription: "LED lamp with adjustable arm.",
    inStock: 30,
    allowSellingWhenOutOfStock: false,
    category: null,
    priceList: { gbpMinor: 2999, eurMinor: 3499 },
  },
  {
    id: "prod_009",
    name: "Wall Clock",
    shortDescription: "Silent quartz clock, 30 cm.",
    inStock: 15,
    allowSellingWhenOutOfStock: false,
    category: null,
    priceList: { gbpMinor: 1999 },
  },
  {
    id: "prod_010",
    name: "Bluetooth Speaker",
    shortDescription: "Portable waterproof speaker.",
    inStock: 8,
    allowSellingWhenOutOfStock: false,
    category: "electronics",
    priceList: { eurMinor: 6999 },
  },
];

const GENERATED_CATEGORIES = ["furniture", "electronics", null] as const;

export const mockProducts: Product[] = [
  ...SEED_PRODUCTS,
  ...Array.from({ length: 45 - SEED_PRODUCTS.length }, (_, index) => {
    const number = String(index + 1).padStart(2, "0");
    return {
      id: `gen_${number}`,
      name: `Sample Product ${number}`,
      shortDescription: `Generated product number ${number}.`,
      inStock: (index * 7) % 40,
      allowSellingWhenOutOfStock: index % 5 === 0,
      category: GENERATED_CATEGORIES[index % 3],
      priceList: { gbpMinor: 1000 + index * 100, eurMinor: 1200 + index * 100 },
    };
  }),
];
