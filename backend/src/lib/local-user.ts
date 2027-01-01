import { prisma } from "./prisma.js";

export const LOCAL_USER_EMAIL = "local@personal.local";
export const LOCAL_USER_NAME = "Pengguna Pribadi";

const DEFAULT_CATEGORIES = [
  { name: "Akademik", color: "#3E776B" },
  { name: "Learning", color: "#68746F" },
  { name: "Personal", color: "#7C463A" }
] as const;

let cachedLocalUserId: string | null = null;
let inflightInit: Promise<{ id: string; name: string; email: string }> | null = null;

/**
 * Resolves the single local workspace owner for personal mode.
 * Keeps `users` and `user_id` foreign keys intact so multi-user auth
 * can be re-introduced cleanly for public launch later.
 */
export async function getOrCreateLocalUser(): Promise<{
  id: string;
  name: string;
  email: string;
}> {
  if (cachedLocalUserId) {
    const existing = await prisma.user.findUnique({
      where: { id: cachedLocalUserId },
      select: { id: true, name: true, email: true }
    });
    if (existing) return existing;
    cachedLocalUserId = null;
  }

  if (inflightInit) {
    return inflightInit;
  }

  inflightInit = (async () => {
    const user = await prisma.user.upsert({
      where: { email: LOCAL_USER_EMAIL },
      update: {},
      create: {
        name: LOCAL_USER_NAME,
        email: LOCAL_USER_EMAIL,
        // Sentinel hash; login endpoints are disabled in personal single-user mode.
        passwordHash: "!personal-local-no-login!",
        preferences: { create: {} },
        categories: {
          create: [...DEFAULT_CATEGORIES]
        }
      },
      select: { id: true, name: true, email: true }
    });

    // Ensure preferences & default categories exist even if row was seeded manually.
    await prisma.userPreference.upsert({
      where: { userId: user.id },
      update: {},
      create: { userId: user.id }
    });

    await prisma.category.createMany({
      data: DEFAULT_CATEGORIES.map((category) => ({
        ...category,
        userId: user.id
      })),
      skipDuplicates: true
    });

    cachedLocalUserId = user.id;
    return user;
  })();

  try {
    return await inflightInit;
  } finally {
    inflightInit = null;
  }
}

export function resetLocalUserCache(): void {
  cachedLocalUserId = null;
}
