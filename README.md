# Rumahku

saya perlu bantuan untuk buat aplikasi keuangan rumah dengan referensi seperti aplikasi milik adari.id, dengan sedikit perubahan pada tema warna orange/teracota. bentuk tampilan tetap seperti milik adari, namun hanya warna diganti seperti versi 2. nama aplikasi Rumahku. buatkan aplikasi yang tadi.

## Locked

**Visual direction: "Krem hangat"** (the user picked version 2, then said: "bentuk tampilan tetap seperti milik adari, namun hanya warna diganti seperti versi 2"). Every screen keeps the layout, structure, component shapes and order of the designed screens, which copy the Adari reference app. Only the colours differ.
- Tokens: bg #F7EFE6, surface #FFFDF9, ink #2B211B, muted #8A7A6D, line #EADFD2, terra #C65A33 (primary accent, accent cards), clay #E8C9B4, sage #6F8F72. Card radius 28px. Buttons, chips and inputs are pill-shaped.
- Type: Fraunces (500/600) for display and section titles, Plus Jakarta Sans (400–700) for body, both from Google Fonts.
- Logo: the "Dua atap" mark (two stacked terracotta roof chevrons) with the wordmark "Rumahku" in Jost ("tata letak atau jenis huruf yang digunakan yang simple saja / Go with Dua atap (Rumahku in Jost)"). Keep it small and simple so it never reads like a menu title. Menu titles stay plain text. Use the attached lockup and mark SVGs.
- Chrome (open the attached UI kit's shells and components HTML): mobile header with the brand at the left, title/subtitle and a round bell button; a floating pill bottom tab bar on surface. The active tab gets a terra/10 background and terra text.
- Tabs, in order: Beranda, Keuangan, Kalender, Keluarga, Goals. Goals replaced Insight ("menu isight diganti menjadi goals saja"). The app opens on Beranda.
- Device: phone-first (designed at 393×764).

**Designed screens to build** (pictures come with this message; design.md lists each one's copy):
- Beranda: greeting header, weather and goals, search, feature icons, health card, today's reminders, nearest savings goals, family wealth, account cards, monthly wallet/investment/spending summary, 7-day agenda, recent transactions.
- Cuaca sheet: bottom sheet opened by tapping the weather, showing current location weather, hourly forecast, region search, saved regions and a save action.
- Keuangan: family wealth summary and chart, total income/expense, shortcuts (Catat, Transfer, Transaksi, Dompet, Budget, Laporan), wallet cards, debt and active instalments, over-budget count, upcoming bills, recent transactions, income vs expense.
- Its sub-screens: Transfer antar dompet (amount, source/destination wallet, date, optional admin fee, note, send), Transaksi (search, period/type/category filters, import/export, grouped by day, delete), Dompet & Kartu (wallet cards, balances, reorder, add wallet), Budget & Kategori (monthly summary, over-budget warning, per-category progress).
- Kalender: view tabs Jam/Kelompok/Bulan/Kewajiban/Sederhana, family filter and search, month calendar with event dots, today's progress, hourly agenda timeline, floating add button.
- Keluarga: cover photo hero (changeable via "Ubah sampul"), member count, shortcut grid, weekly motivation, 2×2 summary tiles, agenda preview, weekly tasks-done chart per member, and member rows.
- Its sub-screens: Tugas (tabs Aktif/Saya/Cek/Semua, task cards with verification status, assignee, repeat, due date, XP, plus verify/skip/edit/delete), Chat keluarga (pinned message, date separators, in/out bubbles, composer), Anggota (cover, avatar, stats, Profil/Chat/Atur actions, Silsilah/Peliharaan tabs, family tree), Pengajuan (tabs, request cards with status and amount, approve/reject or bought/savings), Arisan (family/community arisan, dues, schedule, participants, next recipient), Jurnal (entry form, visibility choice, search, period filter, calendar, dated journal cards).
- Goals: family savings summary with progress and categories, a dark-styled nearest-goals card, status/category filters, and goal cards with a faint icon, progress, status and a "Nabung" button.

**Settled product decisions:**
- Weather and temperature are live, not sample values ("cuaca dan suhu dibuat realtime"). By default they use the device's location. Tapping the weather lets the user search and pick another region to see its weather ("dibuat lokasi kita dimana, dan bisa dklik untuk bisa melihat cuaca pada daerah yang kita pilih"). If location permission is denied, the user picks a city. A free weather service such as Open-Meteo was suggested.
- Online, shared family space: every member has their own account, all data is shared in one family space and syncs live, and members join through an invite link or code.
- Roles: only parents see all family data and approve requests ("orang tua saja"). Children record transactions only in their own wallet ("anak bisa mencatat dompetnya sendiri"), submit requests, and see only their own wallet and goals. Family wallets can be changed by parents only.
- Data lives in a cloud database (the user chose this over Google Sheets as the main store). Transactions can be exported to CSV/Excel.

## Open
- Architecture and data model. Use Lovable Cloud for auth, database, realtime and file storage (cover photos, avatars, chat images).
- Sign-up/login, family creation, invite and join, and role assignment flows. Empty states for a new family with no data yet. Loading and error states. The Catat (record transaction) form and Laporan (report) screen, which were not drawn: reuse the kit and the nearest designed screen's layout.
- Real data everywhere in place of the mockup sample numbers, names and photos (the mockup photos are placeholders).
- Accessibility, and layouts for larger screens worked out from the phone design.
- Craft flaws in the mockups (misalignment, text wrapping, low contrast).

Build a real working app, not a clickable prototype. The screen and kit files show layout, content and look and are never code to copy. The screens are the moments the user designed, not the whole product. Before building, walk through each flow as its user would and design what the pictures leave out, as a product designer would for this product: the steps a flow needs to finish and how the app responds to what the user does, including the moments its users will actually run into, like waiting on something or finding nothing yet. Add nothing a user of this product would never meet, and keep an app the user wants simple, simple. Never leave a step the product's core flows need as "coming soon", unless the brief says the user chose to. Where such a step needs an outside service, build every part up to it and say in your reply what's left to connect. Fill product gaps only, never a look the design set: an added step reuses the UI kit's tokens, chrome and parts and the nearest designed screen's layout, with no new visual direction. Look at every screen's picture before writing code; design.md says which picture or sheet holds each screen. Open the UI kit's shells and parts HTML for the header, tab bar, composer and components, not only its tokens. Use each finished screen's copy exactly as design.md lists it; never invent copy for one. The screens' photos are placeholders for the mockups only: replace every photo design.md lists with the user's own upload for it, else as design.md says (a photo without people re-composed with imagegen--edit_image from it as a reference, a photo of people generated from its brief and never from the photo), and ship no set photo or its URL. Build and check each screen at the canvas it was drawn at: phone 393×764. After building, screenshot the app at those sizes and states, compare each finished screen with its picture, and fix every visual difference you didn't choose. End your reply with "Changed from the mockups": each deliberate change and why, and "Added beyond the mockups": each step, state or interaction you built that no screen shows.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/c1565e6f-334f-4074-8bd7-6d661cdcc0a6).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
