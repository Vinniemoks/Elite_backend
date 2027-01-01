# Elite Tours · Booking API

This Node.js and Express service handles guide profiles, experiences, bookings and reviews for Elite Tours. The public trip planner estimates the cost of a trip. The API records an authenticated booking against an experience.

[Frontend](https://github.com/Vinniemoks/Elite) · [Product case study](https://mokuavincent.co.ke/work/elite-tours/) · [Integration tests](tests/api.integration.test.js)

![The Elite Tours trip planner showing the traveller’s selected destination and group size](https://mokuavincent.co.ke/assets/img/tours-t1-s.webp)

## Trace a booking

The [booking router](src/routes/bookings.js) checks authentication before passing a request to the [controller](src/controllers/bookingController.js). The [booking service](src/services/bookingService.js) and [Prisma schema](prisma/schema.prisma) show how the data is handled.

The following example mirrors the two-guest case in the integration suite. Use an existing experience ID, an available future date and a test account in a local database.

```http
POST /api/bookings HTTP/1.1
Host: localhost:5000
Authorization: Bearer <local-test-token>
Content-Type: application/json

{
  "experienceId": "<existing-experience-id>",
  "bookingDate": "<future-date>",
  "startTime": "10:00",
  "guestCount": 2,
  "notes": "Vegetarian meals please"
}
```

The test expects HTTP 201, a booking ID under `data.booking.id` and a calculated total. It also checks that unauthenticated booking attempts fail.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/bookings` | List the signed-in traveller’s bookings |
| GET | `/api/bookings/guide` | List bookings for the signed-in guide |
| GET | `/api/bookings/:id` | Retrieve one booking |
| POST | `/api/bookings` | Create a booking |
| PATCH | `/api/bookings/:id/status` | Update booking status |

## Local setup

Use Node.js 18 or newer, npm, PostgreSQL 15+ and Redis 7+. Start with an isolated development database.

```sh
git clone https://github.com/Vinniemoks/Elite_backend.git
cd Elite_backend
npm install
cp .env.example .env
```

Configure `DATABASE_URL`, Redis, authentication secrets and `PORT=5000` in `.env` using the [environment template](.env.example). Verify the database target before applying migrations. Use sandbox accounts for external integrations.

```sh
npm run prisma:generate
npm run prisma:deploy
npm run dev
```

Check `curl -i http://localhost:5000/health` from another terminal. For a container-based environment, review [Docker Compose](docker-compose.yml) and the [deployment guide](DEPLOYMENT.md).

## Testing

Use a separate disposable database for tests. The integration suite creates and deletes records. Review [test setup](tests/setup.js) before running it.

```sh
npm run lint
npm test -- tests/api.integration.test.js
npm run test:coverage
```

The [CI workflow](.github/workflows/ci.yml) also shows the database and test sequence. See [package.json](package.json) for migration, formatting and development commands.

## Integration boundaries

The [server](src/server.js) registers the routes. Check the [services](src/services/) for M-Pesa, Stripe, PayPal, email and SMS implementations. Live payment and messaging behaviour depends on provider configuration. The local booking example requires no real charge.

[Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Support](mailto:support@elitetours.co.ke)

Elite Tours Development Team · MIT licence
