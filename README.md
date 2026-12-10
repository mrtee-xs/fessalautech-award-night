# FESSA LAUTECH Award Night & After Party — Ticketing & Check-In App

Mobile-first Next.js + Supabase digital ticketing, QR check-in, and Exco analytics app for **FESSA LAUTECH Award Night & After Party** (**Saturday, 19th December 2026 · 5:00 PM · Velvet Lounge & Club · FREE ENTRY**).

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/mrtee-xs/fessalautech-award-night&env=NEXT_PUBLIC_SUPABASE_URL,SUPABASE_SECRET_KEY,EXCO_PASSWORD,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)

## Features

- **Student Registration (`/`)**: Full name, department, level, unique matric number (duplicates rejected with 1-tap link to existing pass), WhatsApp number, and *"Which contestant invited you?"* dropdown.
- **Digital Ticket & PNG Download (`/ticket`)**: Instant gold-on-obsidian pass with `FREE ENTRY` stamp, event details, scannable QR code of the unique `FESSA-26-XXXXXX` ticket ID, **Download as Image** PNG generator, and matric-number lookup to re-open the same ticket anytime.
- **Exco QR Gate Check-In (`/checkin`)**: Password-protected mobile rear-camera QR scanner (`html5-qrcode`) + manual Ticket ID fallback. Shows student name and marks ticket used atomically; flashes an unmistakable **red warning** with prior scan time if already used.
- **Exco Admin Dashboard (`/admin`)**: Same Exco password. Shows total registered, total checked in, remaining, ranked registrations per inviting contestant, contestant roster manager (add/edit/hide/remove), searchable attendee list, and CSV export.

## Environment Variables (Vercel / Local `.env.local`)

| Variable | Required | Description |
| --- | --- | --- |
| `SUPABASE_SECRET_KEY` | **Yes** | Server-only Supabase secret key (`sb_secret_...` or `service_role`) |
| `EXCO_PASSWORD` | **Yes** | Shared password unlocking `/checkin` and `/admin` |
| `NEXT_PUBLIC_SUPABASE_URL` | Optional override | Defaults to `https://xyprixkprgnzytpdsoyo.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Optional override | Defaults to the project publishable key (`sb_publishable_...`) |
| `NEXT_PUBLIC_EVENT_VENUE` | Optional | Defaults to `Velvet Lounge & Club` |
| `NEXT_PUBLIC_EVENT_TIME` | Optional | Defaults to `5:00 PM` |

## Database Migration

Isolated schema migration lives at [`supabase/migrations/20261210000000_init_fessa_award_night.sql`](supabase/migrations/20261210000000_init_fessa_award_night.sql) (`fessa_contestants` and `fessa_registrations` with RLS enabled and zero public access to student PII).

## Local Development

```bash
cp .env.example .env.local
# Fill in SUPABASE_SECRET_KEY and EXCO_PASSWORD in .env.local
npm install
npm run dev
```
