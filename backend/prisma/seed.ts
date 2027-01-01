import { PrismaClient } from "@prisma/client";
import argon2 from "argon2";

const prisma = new PrismaClient();

const defaultCategories = [
  { name: "Akademik", color: "#3E776B" },
  { name: "Learning", color: "#68746F" },
  { name: "Personal", color: "#7C463A" },
] as const;

async function main() {
  const email = (process.env.SEED_USER_EMAIL ?? "dermawane988@gmail.com")
    .trim()
    .toLowerCase();
  const name = process.env.SEED_USER_NAME?.trim() || "Muhammad Ega Dermawan";
  const password = process.env.SEED_USER_PASSWORD ?? "password1234";

  if (password.length < 12) {
    throw new Error("SEED_USER_PASSWORD minimal 12 karakter.");
  }

  const passwordHash = await argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 19_456,
    timeCost: 2,
    parallelism: 1,
  });

  const user = await prisma.user.upsert({
    where: { email },
    update: { name, passwordHash, role: "admin", status: "active" },
    create: {
      name,
      email,
      passwordHash,
      role: "admin",
      status: "active",
      preferences: { create: {} },
      categories: {
        create: [...defaultCategories],
      },
    },
    select: { id: true, email: true },
  });

  await prisma.category.createMany({
    data: defaultCategories.map((category) => ({
      ...category,
      userId: user.id,
    })),
    skipDuplicates: true,
  });

  console.log(`Seeded initial user ${user.email} and default categories.`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error: unknown) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
