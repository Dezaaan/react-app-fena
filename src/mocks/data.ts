import type { AuthUser, Permission, Role } from "@/features/auth/types";

export const mockUser: AuthUser = {
  id: "8d1f0c2e-5b7a-4c1e-9f3a-2b6d4e8a1c00",
  email: "user@example.com",
  role: "user",
  createdAt: "2026-01-15T09:30:00.000Z",
};

/** The backend's role-to-permission mapping: no role has any yet. */
export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  user: [],
  viewer: [],
};

/** The mock login accepts any email with this password. */
export const MOCK_PASSWORD = "password";
