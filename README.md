# Padma Jewellery

A responsive React + Vite storefront concept with a Node/Express order API and PostgreSQL-backed order persistence. The storefront includes a product discovery experience, filters/search, wishlist, persistent shopping bag, checkout validation, Cash on Delivery selection, and a mobile-friendly editorial homepage.

## Run locally

Requirements: Node.js 18+ and PostgreSQL. Install dependencies with `npm install`. Copy `.env.example` to `.env` and set `DATABASE_URL` to a PostgreSQL connection string. In two terminals run `npm run server` and `npm run dev`, then open the Vite URL (normally http://localhost:5173).

The API creates `products` and `orders` tables on startup. Add products to `products` using your own catalogue IDs and stock before accepting real orders; the illustrative homepage cards are preview content and do not automatically exist in the database. Example:

```sql
INSERT INTO products (id, name, price, stock) VALUES ('lotus-drop', 'Lotus Petal Drops', 2890, 10);
```

Only products that exist and are active in the database can be ordered. The API calculates prices from database records, checks stock inside a transaction, decrements stock, and returns a confirmation only after the order is committed. Without `DATABASE_URL`, order submission returns an unavailable response and no success confirmation is shown.

## Configuration and production notes

- `DATABASE_URL`: PostgreSQL connection string. Keep it server-side; never expose it as a `VITE_` variable.
- `FRONTEND_ORIGIN`: allowed browser origin for API requests (defaults to the local Vite origin).
- `PORT`: API port (defaults to 4000).
- `VITE_API_URL`: optional API base URL for the frontend (defaults to `http://localhost:4000`).
- Set `NODE_ENV=production` when deploying with managed PostgreSQL requiring TLS.

The live payment gateway, UPI, admin authentication/dashboard, customer accounts, image upload/storage, email, delivery pricing, and policy pages are not configured in this starter. UPI is intentionally disabled, and WhatsApp/contact links need the brand's actual support details. Do not treat the illustrative catalogue, placeholder imagery, offer, or editorial content as a production catalogue. Before launch, add an authenticated admin service and product management UI, use a managed database and migration/backup process, configure HTTPS and secrets, and review privacy, refund, shipping, tax and payment requirements with your provider. This starter is not a substitute for production security review.
