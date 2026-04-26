# Hotel 360 - Hotel Management CRM System

Hotel 360 is a production-oriented hotel CRM built with **Next.js + MongoDB** to manage room operations, guest records, bookings, billing, and occupancy visibility in one place.

## Overview

Hotel 360 transforms a generic CRM flow into a hotel-first workflow:
- Room inventory and real-time availability
- Guest/customer profile and stay history
- Conflict-safe booking management (prevents double booking)
- Auto-calculated billing with services, tax, and payment status
- Visual date-wise room availability dashboard
- Admin/staff access control

## Core Features

### 1. Room Management
- Add, edit, and delete rooms
- Room fields: room number, type, price per night, capacity, floor, amenities
- Live room status: `vacant`, `reserved`, `occupied`

### 2. Customer Management
- Add and manage guest profiles
- Store contact details and ID proof information
- Track stay/booking history per customer
- Search and filter guests

### 3. Booking Management
- Create booking by assigning customer + room + dates
- Set check-in/check-out and guest count
- Add optional services and notes
- **Date overlap validation to prevent double booking**

### 4. Billing System
- Auto-generated bill per booking
- Includes:
  - Room charges (based on nights)
  - Additional services
  - Tax
  - Total, paid amount, balance due
- Payment status support: `unpaid`, `partial`, `paid`
- One-click **PDF Bill** generation from billing screen

### 5. Availability Dashboard
- Date-range visual grid by room
- Color coding:
  - Green = Vacant
  - Yellow = Reserved
  - Red = Occupied
- Quickly identify room occupancy by day

### 6. Admin Dashboard + Roles
- Occupancy and room utilization stats
- Revenue, pending collection, bookings summary
- Upcoming check-outs and recent bookings
- Role-aware access for admin/staff

## Tech Stack

- **Frontend:** Next.js (App Router)
- **Backend:** Next.js API routes (Node.js)
- **Database:** MongoDB with Mongoose
- **Styling:** Tailwind CSS
- **Auth:** JWT + cookie-based session
- **PDF:** PDFKit

## Project Structure

```bash
app/
  admin/
    dashboard/
    rooms/
    customers/
    bookings/
    billing/
    availability/
pages/api/
  auth.js
  login.js
  rooms.js
  customers.js
  bookings.js
  billing.js
  availability.js
  dashboard.js
  bill.js
model/
  Room.js
  Customer.js
  Booking.js
  StaffUser.js
utils/
  hotel.js
middleware/
  mongoose.js
```

## Getting Started

### 1. Clone

```bash
git clone https://github.com/your-username/hotel360.git
cd hotel360
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment

Use the template:

```bash
cp .env.example .env
```

Update `.env` values for your system (MongoDB URI, JWT secrets, admin credentials).

### 4. Run development server

```bash
npm run dev
```

Open: `http://localhost:3000`

### 5. Build for production

```bash
npm run build
npm start
```

## Environment Variables

See [`.env.example`](./.env.example). Required keys:
- `DB`
- `ADMIN_USERNAME`
- `ADMIN_PASSWORD`
- `ADMIN_EMAIL`
- `JWT_TOKEN_ADMIN`
- `JWT_TOKEN_STAFF`
- `NEXT_PUBLIC_BRAND_NAME`
- `NEXT_PUBLIC_COMPANY_NAME`
- `NEXT_PUBLIC_CURRENCY`

## API Highlights

- `GET/POST/PUT/DELETE /api/rooms`
- `GET/POST/PUT/DELETE /api/customers`
- `GET/POST/PUT/PATCH/DELETE /api/bookings`
- `GET/PATCH /api/billing`
- `GET /api/availability`
- `GET /api/dashboard`
- `POST /api/bill` (Generate booking PDF bill)

## Security Notes

- JWT-based auth cookies
- Rate limiting on login
- Role-based feature access
- Conflict checks for booking creation/update

## Roadmap Ideas

- Multi-property support
- Advanced calendar interactions (drag/drop bookings)
- Payment gateway integration
- Email/WhatsApp invoice delivery
- Audit logs and activity timeline

## Contributing

Contributions are welcome. Please open an issue or PR with a clear description of the problem/improvement.

---

If this project helps your team, consider starring the repo.
