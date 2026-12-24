import prisma from "../../lib/prisma.js";
import { ApiError } from "../../utils/ApiError.js";

export async function getPlayerDashboardStats(userId: string) {
  const [
    upcomingBookings,
    completedBookings,
    totalSpent,
    pendingBookings,
    recentBookings,
  ] = await Promise.all([
    prisma.booking.count({
      where: {
        userId,
        status: { in: ["PENDING", "PAID", "APPROVED"] },
        date: { gte: new Date() },
      },
    }),
    prisma.booking.count({
      where: { userId, status: "COMPLETED" },
    }),
    prisma.payment.aggregate({
      where: { userId, status: "SUCCEEDED" },
      _sum: { amount: true },
    }),
    prisma.booking.count({
      where: { userId, status: { in: ["PENDING", "PAID"] } },
    }),
    prisma.booking.findMany({
      where: { userId },
      take: 5,
      orderBy: { createdAt: "desc" },
      include: {
        turf: { select: { id: true, name: true, location: true, sportType: true, pricePerHour: true } },
        payment: true,
      },
    }),
  ]);

  return {
    upcomingBookings,
    completedBookings,
    totalSpent: totalSpent._sum.amount ?? 0,
    pendingBookings,
    recentBookings,
  };
}

export async function getOwnerDashboardStats(ownerId: string) {
  const [
    activeTurfs,
    pendingBookings,
    thisMonthBookings,
    totalEarnings,
    recentBookings,
  ] = await Promise.all([
    prisma.turf.count({ where: { ownerId, isActive: true } }),
    prisma.booking.count({
      where: { turf: { ownerId }, status: "PENDING" },
    }),
    prisma.booking.count({
      where: {
        turf: { ownerId },
        status: { in: ["PAID", "APPROVED", "COMPLETED"] },
        date: {
          gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
        },
      },
    }),
    prisma.payment.aggregate({
      where: {
        booking: { turf: { ownerId } },
        status: "SUCCEEDED",
      },
      _sum: { amount: true },
    }),
    prisma.booking.findMany({
      where: { turf: { ownerId } },
      take: 10,
      orderBy: { createdAt: "desc" },
      include: {
        user: { select: { id: true, name: true, email: true } },
        turf: { select: { id: true, name: true, location: true, sportType: true, pricePerHour: true } },
        payment: true,
      },
    }),
  ]);

  return {
    activeTurfs,
    pendingBookings,
    thisMonthBookings,
    totalEarnings: totalEarnings._sum.amount ?? 0,
    recentBookings,
  };
}

export async function getOwnerEarningsChart(ownerId: string) {
  const twelveMonthsAgo = new Date();
  twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 11);
  twelveMonthsAgo.setDate(1);
  twelveMonthsAgo.setHours(0, 0, 0, 0);

  const payments = await prisma.payment.findMany({
    where: {
      booking: { turf: { ownerId } },
      status: "SUCCEEDED",
      createdAt: { gte: twelveMonthsAgo },
    },
    select: { amount: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });

  const monthlyData = new Map<string, number>();
  
  for (let i = 0; i < 12; i++) {
    const date = new Date();
    date.setMonth(date.getMonth() - i);
    date.setDate(1);
    date.setHours(0, 0, 0, 0);
    const key = date.toISOString().slice(0, 7);
    monthlyData.set(key, 0);
  }

  for (const payment of payments) {
    const key = payment.createdAt.toISOString().slice(0, 7);
    monthlyData.set(key, (monthlyData.get(key) ?? 0) + payment.amount);
  }

  const labels = Array.from(monthlyData.keys()).sort();
  const data = labels.map(label => monthlyData.get(label) ?? 0);

  return { labels, data };
}

export async function getAdminDashboardStats() {
  const [
    totalUsers,
    activeTurfs,
    totalBookings,
    totalRevenue,
    recentBookings,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.turf.count({ where: { isActive: true } }),
    prisma.booking.count(),
    prisma.payment.aggregate({
      where: { status: "SUCCEEDED" },
      _sum: { amount: true },
    }),
    prisma.booking.findMany({
      take: 10,
      orderBy: { createdAt: "desc" },
      include: {
        user: { select: { id: true, name: true, email: true } },
        turf: { select: { id: true, name: true, location: true, sportType: true, pricePerHour: true } },
        payment: true,
      },
    }),
  ]);

  return {
    totalUsers,
    activeTurfs,
    totalBookings,
    totalRevenue: totalRevenue._sum.amount ?? 0,
    recentBookings,
  };
}

export async function getAdminUsers(filters: {
  search?: string;
  role?: "PLAYER" | "OWNER" | "ADMIN";
  isBlocked?: boolean;
  page: number;
  limit: number;
  sortBy: "createdAt" | "name" | "email" | "role";
  sortOrder: "asc" | "desc";
}) {
  const { search, role, isBlocked, page, limit, sortBy, sortOrder } = filters;

  const where: Record<string, unknown> = {};
  if (search) {
    where.OR = [
      { name: { contains: search, mode: "insensitive" } },
      { email: { contains: search, mode: "insensitive" } },
    ];
  }
  if (role) where.role = role;
  if (isBlocked !== undefined) where.isBlocked = isBlocked;

  const orderBy: Record<string, "asc" | "desc"> = { [sortBy]: sortOrder };

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isBlocked: true,
        createdAt: true,
        _count: { select: { bookings: true, ownedTurfs: true } },
      },
    }),
    prisma.user.count({ where }),
  ]);

  return {
    data: users,
    meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
  };
}

export async function getAdminPayments(filters: {
  status?: "PENDING" | "SUCCEEDED" | "FAILED" | "REFUNDED";
  userId?: string;
  page: number;
  limit: number;
  sortBy: "createdAt" | "amount" | "status";
  sortOrder: "asc" | "desc";
}) {
  const { status, userId, page, limit, sortBy, sortOrder } = filters;

  const where: Record<string, unknown> = {};
  if (status) where.status = status;
  if (userId) where.userId = userId;

  const orderBy: Record<string, "asc" | "desc"> = { [sortBy]: sortOrder };

  const [payments, total] = await Promise.all([
    prisma.payment.findMany({
      where,
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
      include: {
        user: { select: { id: true, name: true, email: true } },
        booking: { select: { id: true, date: true, startHour: true, turf: { select: { name: true } } } },
      },
    }),
    prisma.payment.count({ where }),
  ]);

  return {
    data: payments,
    meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
  };
}

export async function updateUserRole(adminId: string, userId: string, role: "PLAYER" | "OWNER" | "ADMIN") {
  if (adminId === userId) {
    throw ApiError.badRequest("Cannot change your own role");
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw ApiError.notFound("User not found");
  }
  if (user.role === "ADMIN" && role !== "ADMIN") {
    throw ApiError.badRequest("Cannot demote another admin");
  }

  return prisma.user.update({
    where: { id: userId },
    data: { role },
    select: { id: true, name: true, email: true, role: true, isBlocked: true, createdAt: true },
  });
}

export async function toggleUserBlock(adminId: string, userId: string, isBlocked: boolean) {
  if (adminId === userId) {
    throw ApiError.badRequest("Cannot block/unblock yourself");
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw ApiError.notFound("User not found");
  }
  if (user.role === "ADMIN") {
    throw ApiError.badRequest("Cannot block an admin");
  }

  return prisma.user.update({
    where: { id: userId },
    data: { isBlocked },
    select: { id: true, name: true, email: true, role: true, isBlocked: true, createdAt: true },
  });
}