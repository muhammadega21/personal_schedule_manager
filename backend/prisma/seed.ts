import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const defaultCategories = [
  { name: "Akademik", color: "#3E776B" },
  { name: "Learning", color: "#68746F" },
  { name: "Personal", color: "#7C463A" }
] as const;

async function main() {
  const users = await prisma.user.findMany({
    select: { id: true }
  });

  for (const user of users) {
    await prisma.category.createMany({
      data: defaultCategories.map((category) => ({
        ...category,
        userId: user.id
      })),
      skipDuplicates: true
    });
  }

  console.log(`Seeded default categories for ${users.length} user(s).`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error: unknown) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
