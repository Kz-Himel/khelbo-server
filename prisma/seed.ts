import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import bcrypt from "bcryptjs";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL is required to run the seed");
}

const pool = new Pool({ connectionString: databaseUrl });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

type SeedUser = {
  name: string;
  email: string;
  role: "ADMIN" | "OWNER" | "PLAYER";
  passwordEnv: "SEED_ADMIN_PASSWORD" | "SEED_OWNER_PASSWORD" | "SEED_PLAYER_PASSWORD";
};

const users: SeedUser[] = [
  { name: "Khelbo Admin", email: "admin@khelbo.local", role: "ADMIN", passwordEnv: "SEED_ADMIN_PASSWORD" },
  { name: "Khelbo Owner", email: "owner@khelbo.local", role: "OWNER", passwordEnv: "SEED_OWNER_PASSWORD" },
  { name: "Khelbo Player", email: "player@khelbo.local", role: "PLAYER", passwordEnv: "SEED_PLAYER_PASSWORD" },
];

async function upsertUser(config: SeedUser) {
  const password = process.env[config.passwordEnv];
  if (!password || password.length < 8) {
    throw new Error(`${config.passwordEnv} must be set to a password with at least 8 characters`);
  }

  const passwordHash = await bcrypt.hash(password, 10);
  return prisma.user.upsert({
    where: { email: config.email },
    update: {
      name: config.name,
      role: config.role,
      isBlocked: false,
      passwordHash,
    },
    create: {
      name: config.name,
      email: config.email,
      role: config.role,
      passwordHash,
      isBlocked: false,
    },
    select: { id: true, name: true, email: true, role: true },
  });
}

async function main() {
  const [admin, owner, player] = await Promise.all(users.map(upsertUser));

  const turfSeeds = [
    {
      name: "Green Field Football Turf",
      location: "Dhanmondi, Dhaka",
      sportType: "FOOTBALL" as const,
      pricePerHour: 1800,
      openHour: 7,
      closeHour: 23,
      imageUrls: ["https://images.unsplash.com/photo-1529900748604-07564a03e7a6?auto=format&fit=crop&w=1200&q=80"],
      description: "Full-size football turf with floodlights and on-site parking.",
    },
    {
      name: "Smash Point Badminton Court",
      location: "Uttara, Dhaka",
      sportType: "BADMINTON" as const,
      pricePerHour: 900,
      openHour: 8,
      closeHour: 22,
      imageUrls: ["https://images.unsplash.com/photo-1626224583764-f87db24ac4ea?auto=format&fit=crop&w=1200&q=80"],
      description: "Indoor badminton court with non-slip flooring and equipment rental.",
    },
    {
      name: "Boundary Line Cricket Ground",
      location: "Mirpur, Dhaka",
      sportType: "CRICKET" as const,
      pricePerHour: 2200,
      openHour: 6,
      closeHour: 20,
      imageUrls: ["https://images.unsplash.com/photo-1531415074968-036ba1b575da?auto=format&fit=crop&w=1200&q=80"],
      description: "Cricket ground suitable for practice sessions and friendly matches.",
    },
  ];

  for (const turf of turfSeeds) {
    const existing = await prisma.turf.findFirst({
      where: { ownerId: owner.id, name: turf.name },
      select: { id: true },
    });

    if (existing) {
      await prisma.turf.update({
        where: { id: existing.id },
        data: { ...turf, isActive: true },
      });
    } else {
      await prisma.turf.create({
        data: { ownerId: owner.id, ...turf, isActive: true },
      });
    }
  }

  console.log("Seed complete:");
  console.log(`- Admin:  ${admin.email}`);
  console.log(`- Owner:  ${owner.email}`);
  console.log(`- Player: ${player.email}`);
  console.log("- Sample turfs: 3 (upserted for owner)");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
