import prisma from "../../lib/prisma.js";
import { ApiError } from "../../utils/ApiError.js";

export async function createBooking(userId: string, data: {
  turfId: string;
  date: string;
  startHour: number;
  contactPhone?: string;
  note?: string;
}) {
  const turf = await prisma.turf.findUnique({ where: { id: data.turfId } });
  if (!turf) {
    throw ApiError.notFound("Turf not found");
  }
  if (!turf.isActive) {
    throw ApiError.badRequest("Turf is not active");
  }

  const bookingDate = new Date(data.date);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (bookingDate < today) {
    throw ApiError.badRequest("Cannot book for past dates");
  }

  if (data.startHour < turf.openHour || data.startHour >= turf.closeHour) {
    throw ApiError.badRequest("Selected hour is outside turf operating hours");
  }

  await prisma.booking.deleteMany({
    where: {
      userId,
      status: "PENDING",
      expiresAt: { lt: new Date() },
    },
  });

  const existingBooking = await prisma.booking.findFirst({
    where: {
      turfId: data.turfId,
      date: bookingDate,
      startHour: data.startHour,
      status: { in: ["PENDING", "PAID", "APPROVED", "COMPLETED"] },
    },
  });
  if (existingBooking) {
    throw ApiError.conflict("This slot is already booked");
  }

  const expiresAt = new Date();
  expiresAt.setMinutes(expiresAt.getMinutes() + 35);

  const booking = await prisma.booking.create({
    data: {
      userId,
      turfId: data.turfId,
      date: bookingDate,
      startHour: data.startHour,
      amount: turf.pricePerHour,
      expiresAt,
      contactPhone: data.contactPhone ?? null,
      note: data.note ?? null,
    },
    include: {
      turf: { select: { id: true, name: true, location: true, sportType: true } },
    },
  });

  return booking;
}

export async function getUserBookings(userId: string, role: string) {
  if (role === "ADMIN") {
    return prisma.booking.findMany({
      include: {
        user: { select: { id: true, name: true, email: true } },
        turf: { select: { id: true, name: true, location: true, sportType: true, pricePerHour: true } },
        payment: true,
      },
      orderBy: { createdAt: "desc" },
    });
  }

  if (role === "OWNER") {
    return prisma.booking.findMany({
      where: {
        turf: { ownerId: userId },
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        turf: { select: { id: true, name: true, location: true, sportType: true, pricePerHour: true } },
        payment: true,
      },
      orderBy: { createdAt: "desc" },
    });
  }

  return prisma.booking.findMany({
    where: { userId },
    include: {
      turf: { select: { id: true, name: true, location: true, sportType: true, pricePerHour: true } },
      payment: true,
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function getBookingById(id: string, requesterId?: string, role?: string) {
  const booking = await prisma.booking.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, name: true, email: true } },
      turf: { select: { id: true, name: true, location: true, sportType: true, pricePerHour: true, ownerId: true } },
      payment: true,
    },
  });
  if (!booking) {
    throw ApiError.notFound("Booking not found");
  }
  if (requesterId && role !== "ADMIN" && booking.userId !== requesterId && booking.turf.ownerId !== requesterId) {
    throw ApiError.forbidden("Not authorized to view this booking");
  }
  return booking;
}

export async function updateBooking(id: string, userId: string, role: string, data: {
  contactPhone?: string;
  note?: string;
}) {
  const booking = await getBookingById(id);

  if (role !== "ADMIN" && booking.userId !== userId) {
    throw ApiError.forbidden("Not authorized to update this booking");
  }

  if (booking.status !== "PENDING") {
    throw ApiError.badRequest("Can only update pending bookings");
  }

  const updated = await prisma.booking.update({
    where: { id },
    data,
    include: {
      turf: { select: { id: true, name: true, location: true, sportType: true, pricePerHour: true } },
      payment: true,
    },
  });

  return updated;
}

export async function cancelBooking(id: string, userId: string, role: string) {
  const booking = await getBookingById(id);

  if (role !== "ADMIN" && booking.userId !== userId) {
    throw ApiError.forbidden("Not authorized to cancel this booking");
  }

  if (booking.status === "COMPLETED") {
    throw ApiError.badRequest("Cannot cancel a completed booking");
  }

  if (booking.status === "CANCELLED") {
    throw ApiError.badRequest("Booking is already cancelled");
  }

  const updated = await prisma.booking.update({
    where: { id },
    data: { status: "CANCELLED" },
    include: {
      turf: { select: { id: true, name: true, location: true, sportType: true, pricePerHour: true } },
      payment: true,
    },
  });

  return updated;
}

export async function deleteBooking(id: string, userId: string, role: string) {
  const booking = await getBookingById(id);

  if (role !== "ADMIN" && booking.userId !== userId) {
    throw ApiError.forbidden("Not authorized to delete this booking");
  }

  if (booking.status !== "CANCELLED") {
    throw ApiError.badRequest("Can only delete cancelled bookings");
  }

  await prisma.booking.delete({ where: { id } });
  return { success: true };
}

export async function approveBooking(id: string, ownerId: string) {
  const booking = await getBookingById(id);

  if (booking.turf.ownerId !== ownerId) {
    throw ApiError.forbidden("Not authorized to approve this booking");
  }

  if (booking.status !== "PAID") {
    throw ApiError.badRequest("Can only approve paid bookings");
  }

  const updated = await prisma.booking.update({
    where: { id },
    data: { status: "APPROVED" },
    include: {
      user: { select: { id: true, name: true, email: true } },
      turf: { select: { id: true, name: true, location: true, sportType: true, pricePerHour: true } },
      payment: true,
    },
  });

  return updated;
}

export async function declineBooking(id: string, ownerId: string) {
  const booking = await getBookingById(id);

  if (booking.turf.ownerId !== ownerId) {
    throw ApiError.forbidden("Not authorized to decline this booking");
  }

  if (booking.status !== "PAID") {
    throw ApiError.badRequest("Can only decline paid bookings");
  }

  const updated = await prisma.booking.update({
    where: { id },
    data: { status: "CANCELLED" },
    include: {
      user: { select: { id: true, name: true, email: true } },
      turf: { select: { id: true, name: true, location: true, sportType: true, pricePerHour: true } },
      payment: true,
    },
  });

  return updated;
}

export async function completeBooking(id: string, ownerId: string) {
  const booking = await getBookingById(id);

  if (booking.turf.ownerId !== ownerId) {
    throw ApiError.forbidden("Not authorized to complete this booking");
  }

  if (booking.status !== "APPROVED") {
    throw ApiError.badRequest("Can only complete approved bookings");
  }

  const updated = await prisma.booking.update({
    where: { id },
    data: { status: "COMPLETED" },
    include: {
      user: { select: { id: true, name: true, email: true } },
      turf: { select: { id: true, name: true, location: true, sportType: true, pricePerHour: true } },
      payment: true,
    },
  });

  return updated;
}