# Khelbo Data & API Design

## Prisma Models

### User
```prisma
model User {
  id            String    @id @default(cuid())
  name          String
  email         String    @unique
  passwordHash  String?
  role          Role      @default(PLAYER)
  isBlocked     Boolean   @default(false)
  googleId      String?   @unique
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt

  bookings      Booking[]
  payments      Payment[]
  ownedTurfs    Turf[]

  @@index([email])
  @@index([googleId])
}

enum Role {
  PLAYER
  OWNER
  ADMIN
}
```

### Turf
```prisma
model Turf {
  id           String      @id @default(cuid())
  ownerId      String
  name         String
  location     String
  sportType    SportType
  pricePerHour Int         // whole taka
  openHour     Int         // 0-23
  closeHour    Int         // 0-23
  imageUrls    String[]
  description  String?
  isActive     Boolean     @default(true)
  createdAt    DateTime    @default(now())
  updatedAt    DateTime    @updatedAt

  owner        User        @relation(fields: [ownerId], references: [id], onDelete: Cascade)
  bookings     Booking[]

  @@index([ownerId])
  @@index([sportType])
  @@index([location])
  @@index([isActive])
}

enum SportType {
  FOOTBALL
  BADMINTON
  CRICKET
}
```

### Booking
```prisma
model Booking {
  id          String       @id @default(cuid())
  userId      String
  turfId      String
  date        DateTime     @db.Date
  startHour   Int          // 0-23
  amount      Int          // whole taka
  status      BookingStatus @default(PENDING)
  expiresAt   DateTime?
  contactPhone String?
  note        String?
  createdAt   DateTime     @default(now())
  updatedAt   DateTime     @updatedAt

  user        User         @relation(fields: [userId], references: [id], onDelete: Cascade)
  turf        Turf         @relation(fields: [turfId], references: [id], onDelete: Cascade)
  payment     Payment?

  @@index([userId])
  @@index([turfId])
  @@index([date])
  @@index([status])
  // Partial unique index to prevent double booking (created via raw SQL in migration)
  // CREATE UNIQUE INDEX "Booking_turf_date_hour_unique" ON "Booking" ("turfId", "date", "startHour")
  // WHERE "status" IN ('PENDING', 'PAID', 'APPROVED', 'COMPLETED');
}

enum BookingStatus {
  PENDING
  PAID
  APPROVED
  COMPLETED
  CANCELLED
}
```

### Payment
```prisma
model Payment {
  id            String        @id @default(cuid())
  bookingId     String?       @unique
  userId        String
  amount        Int           // whole taka
  stripeSessionId String      @unique
  status        PaymentStatus @default(PENDING)
  createdAt     DateTime      @default(now())
  updatedAt     DateTime      @updatedAt

  booking       Booking?      @relation(fields: [bookingId], references: [id], onDelete: SetNull)
  user          User          @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([stripeSessionId])
  @@index([status])
}

enum PaymentStatus {
  PENDING
  SUCCEEDED
  FAILED
  REFUNDED
}
```

## Status Flow

```
PENDING ──(payment success)──▶ PAID ──(owner approve)──▶ APPROVED ──(slot ends)──▶ COMPLETED
   │                            │
   │                            └──(owner decline)──▶ CANCELLED (refund)
   │
   └──(player cancel)────────▶ CANCELLED
        (before payment)
   
PAID ──(player cancel)────────▶ CANCELLED (refund)
APPROVED ──(player cancel)───▶ CANCELLED (refund)
```

**Transitions & Permissions:**
| From → To | Trigger | Actor |
|-----------|---------|-------|
| PENDING → PAID | Stripe webhook (checkout.session.completed) | System |
| PENDING → CANCELLED | Player cancels / expires (35 min) | Player / System |
| PAID → APPROVED | Owner approves | Owner |
| PAID → CANCELLED | Owner declines / Player cancels | Owner / Player (refund) |
| APPROVED → COMPLETED | Slot end time passed | System (cron) |
| APPROVED → CANCELLED | Owner/Player cancels (refund) | Owner / Player (refund) |

**Refunds:** Only for PAID, APPROVED bookings. Stripe refund via API, update Payment.status = REFUNDED, Booking.status = CANCELLED.

## API Endpoints

### Auth (`/api/auth`)
| Method | Path | Roles | Description |
|--------|------|-------|-------------|
| POST | /register | Public | Register player/owner |
| POST | /login | Public | Email/password login |
| POST | /google | Public | Google ID token login |
| POST | /logout | Auth | Clear cookie |
| GET | /me | Auth | Current user |

### Turfs (`/api/turfs`)
| Method | Path | Roles | Description |
|--------|------|-------|-------------|
| GET | / | Public | List with search, filter, sort, pagination |
| GET | /:id | Public | Turf details |
| POST | / | Owner | Create turf |
| PATCH | /:id | Owner | Update own turf |
| DELETE | /:id | Owner | Delete own turf (fail if bookings exist) |
| PATCH | /:id/deactivate | Owner | Set isActive=false |

### Bookings (`/api/bookings`)
| Method | Path | Roles | Description |
|--------|------|-------|-------------|
| POST | / | Player | Create booking (checks availability) |
| GET | / | Auth | List own bookings (owner: their turfs) |
| GET | /:id | Auth | View booking (owner/player) |
| PATCH | /:id | Player | Edit contactPhone/note (PENDING only) |
| POST | /:id/cancel | Player | Cancel (PENDING/PAID) |
| DELETE | /:id | Player | Delete cancelled booking |
| POST | /:id/pay | Player | Create Stripe checkout session |
| GET | /turf/:turfId/slots | Public | Available slots for date |
| POST | /:id/approve | Owner | Approve PAID booking |
| POST | /:id/decline | Owner | Decline PAID booking (refund) |
| POST | /:id/complete | Owner | Mark COMPLETED |

### Payments (`/api/payments`)
| Method | Path | Roles | Description |
|--------|------|-------|-------------|
| POST | /webhook | Public (Stripe) | Handle Stripe events |

### Admin (`/api/admin`)
| Method | Path | Roles | Description |
|--------|------|-------|-------------|
| GET | /stats | Admin | Dashboard stats |
| GET | /users | Admin | List users (search, paginate) |
| PATCH | /users/:id/role | Admin | Change role |
| PATCH | /users/:id/block | Admin | Block/unblock |
| GET | /payments | Admin | All payments (search, paginate) |

## Pages (khelbo-public)

### Public
- `/` - Home (hero, search, sport tiles, featured turfs, how it works, owner CTA)
- `/turfs` - Listing (search, filters, sort, pagination)
- `/turfs/:id` - Details (images, info, date picker, hourly slots)
- `/login` - Login page (email/password + Google)
- `/register` - Register page (email/password + Google)
- `/booking/success` - Payment success (reads status from server)
- `/booking/cancel` - Payment cancelled

### Player Dashboard (`/dashboard/player`)
- `/` - Stats, upcoming bookings, history
- `/bookings/:id` - Booking details + actions (pay, cancel, delete)

### Owner Dashboard (`/dashboard/owner`)
- `/` - Stats (turf count, booking counts, earnings chart)
- `/turfs` - List own turfs + add/edit/delete
- `/bookings` - Booking requests (approve, decline, complete)

### Admin Dashboard (`/dashboard/admin`)
- `/` - Stats chart
- `/users` - User management (search, paginate, change role, block)
- `/payments` - All payments list

## Indexes Summary

| Model | Indexes |
|-------|---------|
| User | email (unique), googleId (unique) |
| Turf | ownerId, sportType, location, isActive |
| Booking | userId, turfId, date, status, **partial unique (turfId, date, startHour) WHERE status IN (...)** |
| Payment | userId, stripeSessionId (unique), status, bookingId (unique) |