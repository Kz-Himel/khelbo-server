import prisma from "../../lib/prisma.js";
import { ApiError } from "../../utils/ApiError.js";

export async function createTurf(ownerId: string, data: {
  name: string;
  location: string;
  sportType: "FOOTBALL" | "BADMINTON" | "CRICKET";
  pricePerHour: number;
  openHour: number;
  closeHour: number;
  imageUrls?: string[];
  description?: string;
}) {
  if (data.openHour >= data.closeHour) {
    throw ApiError.badRequest("Open hour must be before close hour");
  }

  const turf = await prisma.turf.create({
    data: {
      ownerId,
      name: data.name,
      location: data.location,
      sportType: data.sportType,
      pricePerHour: data.pricePerHour,
      openHour: data.openHour,
      closeHour: data.closeHour,
      imageUrls: data.imageUrls || [],
      description: data.description ?? null,
    },
  });

  return turf;
}

export async function getTurfById(id: string) {
  const turf = await prisma.turf.findUnique({
    where: { id },
    include: { owner: { select: { id: true, name: true } } },
  });
  if (!turf) {
    throw ApiError.notFound("Turf not found");
  }
  return turf;
}

export async function getTurfs(filters: {
  search?: string;
  sportType?: "FOOTBALL" | "BADMINTON" | "CRICKET";
  location?: string;
  minPrice?: number;
  maxPrice?: number;
  isActive?: boolean;
  sortBy?: "pricePerHour" | "createdAt" | "name";
  sortOrder?: "asc" | "desc";
  page?: number;
  limit?: number;
}) {
  const {
    search,
    sportType,
    location,
    minPrice,
    maxPrice,
    isActive = true,
    sortBy = "createdAt",
    sortOrder = "desc",
    page = 1,
    limit = 12,
  } = filters;

  const where: Record<string, unknown> = {};

  if (isActive !== undefined) where.isActive = isActive;
  if (sportType) where.sportType = sportType;
  if (location) where.location = { contains: location, mode: "insensitive" };
  if (minPrice !== undefined || maxPrice !== undefined) {
    where.pricePerHour = {};
    if (minPrice !== undefined) (where.pricePerHour as Record<string, number>).gte = minPrice;
    if (maxPrice !== undefined) (where.pricePerHour as Record<string, number>).lte = maxPrice;
  }
  if (search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { location: { contains: search, mode: "insensitive" } },
      { description: { contains: search, mode: "insensitive" } },
    ];
  }

  const orderBy: Record<string, "asc" | "desc"> = { [sortBy]: sortOrder };

  const [turfs, total] = await Promise.all([
    prisma.turf.findMany({
      where,
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
      include: { owner: { select: { id: true, name: true } } },
    }),
    prisma.turf.count({ where }),
  ]);

  return {
    data: turfs,
    meta: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function updateTurf(id: string, ownerId: string, data: {
  name?: string;
  location?: string;
  sportType?: "FOOTBALL" | "BADMINTON" | "CRICKET";
  pricePerHour?: number;
  openHour?: number;
  closeHour?: number;
  imageUrls?: string[];
  description?: string;
  isActive?: boolean;
}, role?: string) {
  const turf = await prisma.turf.findUnique({ where: { id } });
  if (!turf) {
    throw ApiError.notFound("Turf not found");
  }
  if (role !== "ADMIN" && turf.ownerId !== ownerId) {
    throw ApiError.forbidden("Not authorized to update this turf");
  }

  if (data.openHour !== undefined && data.closeHour !== undefined && data.openHour >= data.closeHour) {
    throw ApiError.badRequest("Open hour must be before close hour");
  }
  if (data.openHour !== undefined && turf.closeHour !== undefined && data.openHour >= turf.closeHour) {
    throw ApiError.badRequest("Open hour must be before close hour");
  }
  if (data.closeHour !== undefined && turf.openHour !== undefined && turf.openHour >= data.closeHour) {
    throw ApiError.badRequest("Open hour must be before close hour");
  }

  const updateData: typeof data = { ...data };
  if (updateData.description !== undefined) {
    updateData.description = updateData.description ?? null;
  }

  const updated = await prisma.turf.update({
    where: { id },
    data: updateData,
  });

  return updated;
}

export async function deleteTurf(id: string, ownerId: string, role?: string) {
  const turf = await prisma.turf.findUnique({
    where: { id },
    include: { bookings: { where: { status: { in: ["PENDING", "PAID", "APPROVED", "COMPLETED"] } } } },
  });
  if (!turf) {
    throw ApiError.notFound("Turf not found");
  }
  if (role !== "ADMIN" && turf.ownerId !== ownerId) {
    throw ApiError.forbidden("Not authorized to delete this turf");
  }
  if (turf.bookings.length > 0) {
    throw ApiError.conflict("Cannot delete turf with existing bookings. Deactivate it instead.");
  }

  await prisma.turf.delete({ where: { id } });
  return { success: true };
}

export async function deactivateTurf(id: string, ownerId: string, role?: string) {
  const turf = await prisma.turf.findUnique({ where: { id } });
  if (!turf) {
    throw ApiError.notFound("Turf not found");
  }
  if (role !== "ADMIN" && turf.ownerId !== ownerId) {
    throw ApiError.forbidden("Not authorized to deactivate this turf");
  }

  const updated = await prisma.turf.update({
    where: { id },
    data: { isActive: false },
  });

  return updated;
}

export async function getOwnerTurfs(ownerId: string) {
  return prisma.turf.findMany({
    where: { ownerId },
    orderBy: { createdAt: "desc" },
  });
}

export async function getAvailableSlots(turfId: string, date: Date) {
  const turf = await prisma.turf.findUnique({ where: { id: turfId } });
  if (!turf) {
    throw ApiError.notFound("Turf not found");
  }

  const startOfDay = new Date(date);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(date);
  endOfDay.setHours(23, 59, 59, 999);

  const bookings = await prisma.booking.findMany({
    where: {
      turfId,
      date: { gte: startOfDay, lte: endOfDay },
      status: { in: ["PENDING", "PAID", "APPROVED", "COMPLETED"] },
    },
    select: { startHour: true },
  });

  const bookedHours = new Set(bookings.map((b: { startHour: number }) => b.startHour));
  const slots: { hour: number; available: boolean }[] = [];

  for (let hour = turf.openHour; hour < turf.closeHour; hour++) {
    slots.push({ hour, available: !bookedHours.has(hour) });
  }

  return { turf, slots, date };
}