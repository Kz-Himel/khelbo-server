import Stripe from "stripe";
import prisma from "../../lib/prisma.js";
import { ApiError } from "../../utils/ApiError.js";
import { env } from "../../config/env.js";

const stripe = env.STRIPE_SECRET_KEY
  ? new Stripe(env.STRIPE_SECRET_KEY)
  : null;

function getStripe() {
  if (!stripe) {
    throw ApiError.badRequest("Stripe is not configured");
  }
  return stripe;
}

export async function getUserPayments(userId: string) {
  return prisma.payment.findMany({
    where: { userId },
    include: {
      booking: {
        include: {
          turf: { select: { id: true, name: true, location: true, sportType: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function createCheckoutSession(userId: string, bookingId: string) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      turf: { select: { id: true, name: true, location: true, sportType: true, pricePerHour: true } },
    },
  });

  if (!booking) {
    throw ApiError.notFound("Booking not found");
  }

  if (booking.userId !== userId) {
    throw ApiError.forbidden("Not authorized to pay for this booking");
  }

  if (booking.status !== "PENDING") {
    throw ApiError.badRequest("Can only pay for pending bookings");
  }

  if (booking.expiresAt && booking.expiresAt < new Date()) {
    await prisma.booking.update({
      where: { id: bookingId },
      data: { status: "CANCELLED" },
    });
    throw ApiError.badRequest("Booking has expired");
  }

  const existingPayment = await prisma.payment.findFirst({
    where: { bookingId, status: "PENDING" },
  });
  if (existingPayment) {
    const session = await getStripe().checkout.sessions.retrieve(existingPayment.stripeSessionId);
    if (session.url) {
      return { url: session.url, sessionId: existingPayment.stripeSessionId };
    }
  }

  const stripeClient = getStripe();
  const session = await stripeClient.checkout.sessions.create({
    mode: "payment",
    line_items: [
      {
        price_data: {
          currency: "bdt",
          product_data: {
            name: `${booking.turf.name} - ${booking.turf.sportType}`,
            description: `${booking.turf.location} | ${new Date(booking.date).toLocaleDateString()} | ${booking.startHour}:00-${booking.startHour + 1}:00`,
          },
          unit_amount: booking.amount * 100,
        },
        quantity: 1,
      },
    ],
    success_url: `${env.FRONTEND_URL}/booking/success?booking_id=${booking.id}&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${env.FRONTEND_URL}/booking/cancel?booking_id=${booking.id}`,
    expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
    metadata: {
      bookingId: booking.id,
      userId: userId,
    },
  });

  await prisma.payment.upsert({
    where: { bookingId },
    create: {
      bookingId,
      userId,
      amount: booking.amount,
      stripeSessionId: session.id,
      status: "PENDING",
    },
    update: {
      stripeSessionId: session.id,
      status: "PENDING",
    },
  });

  return { url: session.url!, sessionId: session.id };
}

export async function handleWebhook(payload: Buffer, signature: string) {
  const webhookSecret = env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    throw ApiError.badRequest("Stripe webhook secret not configured");
  }

  const stripeClient = getStripe();
  let event: Stripe.Event;

  try {
    event = stripeClient.webhooks.constructEvent(payload, signature, webhookSecret);
  } catch {
    throw ApiError.badRequest("Webhook signature verification failed");
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    await handleSuccessfulPayment(session);
  } else if (event.type === "checkout.session.expired") {
    const session = event.data.object as Stripe.Checkout.Session;
    await handleExpiredSession(session);
  }

  return { received: true };
}

async function handleSuccessfulPayment(session: Stripe.Checkout.Session) {
  const bookingId = session.metadata?.bookingId;
  const userId = session.metadata?.userId;

  if (!bookingId || !userId) {
    return;
  }

  await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({
      where: { stripeSessionId: session.id },
    });

    if (!payment) {
      await tx.payment.create({
        data: {
          bookingId,
          userId,
          amount: session.amount_total ? session.amount_total / 100 : 0,
          stripeSessionId: session.id,
          status: "SUCCEEDED",
        },
      });
    } else if (payment.status !== "SUCCEEDED") {
      await tx.payment.update({
        where: { id: payment.id },
        data: { status: "SUCCEEDED" },
      });
    }

    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
    });

    if (booking && booking.status === "PENDING") {
      await tx.booking.update({
        where: { id: bookingId },
        data: { status: "PAID" },
      });
    }
  });
}

async function handleExpiredSession(session: Stripe.Checkout.Session) {
  const bookingId = session.metadata?.bookingId;

  if (!bookingId) {
    return;
  }

  await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({
      where: { stripeSessionId: session.id },
    });

    if (payment && payment.status === "PENDING") {
      await tx.payment.update({
        where: { id: payment.id },
        data: { status: "FAILED" },
      });
    }

    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
    });

    if (booking && booking.status === "PENDING") {
      await tx.booking.update({
        where: { id: bookingId },
        data: { status: "CANCELLED" },
      });
    }
  });
}

export async function refundPayment(bookingId: string, requester: { id: string; role: string }) {
  const payment = await prisma.payment.findUnique({
    where: { bookingId },
    include: { booking: { select: { turf: { select: { ownerId: true } } } } },
  });

  if (!payment || payment.status !== "SUCCEEDED") {
    throw ApiError.badRequest("No successful payment to refund");
  }

  if (requester.role !== "ADMIN" && payment.booking?.turf.ownerId !== requester.id) {
    throw ApiError.forbidden("Not authorized to refund this payment");
  }

  const stripeClient = getStripe();
  const session = await stripeClient.checkout.sessions.retrieve(payment.stripeSessionId);
  const paymentIntent = session.payment_intent;
  if (!paymentIntent || typeof paymentIntent !== "string") {
    throw ApiError.badRequest("Payment intent not found for this booking");
  }

  const refund = await stripeClient.refunds.create({
    payment_intent: paymentIntent,
  });

  await prisma.$transaction(async (tx) => {
    await tx.payment.update({
      where: { id: payment.id },
      data: { status: "REFUNDED" },
    });

    await tx.booking.update({
      where: { id: bookingId },
      data: { status: "CANCELLED" },
    });
  });

  return refund;
}