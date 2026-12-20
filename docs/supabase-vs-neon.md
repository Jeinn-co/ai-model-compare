# Supabase vs Neon：架構對比、ORM 資料流與部署拓撲

兩者底層皆為 **PostgreSQL**，但產品邊界不同：**Supabase 是 BaaS 後端全家桶，Neon 是純 Serverless PostgreSQL 資料庫引擎。**

## 快速對照表

| 比較維度 | Supabase | Neon |
| :--- | :--- | :--- |
| **核心定位** | 開源版 Firebase（PostgreSQL＋整合式 BaaS 平台） | 資料庫優先的 Serverless PostgreSQL（2025 年併入 Databricks） |
| **內建周邊服務** | Auth、Storage、Realtime、Edge Functions、自動生成 REST 與 GraphQL API | 以資料庫為核心，另提供選配 **Neon Auth** 與 **Data API（PostgREST＋RLS）**；不含 Storage、Realtime 與 Edge Functions |
| **底層架構** | 常駐託管實例模式 | 計算（標準 Postgres）與儲存（Rust Pageserver＋物件儲存）分離 |
| **計費與分支** | 常駐運算計費、無冷啟動延遲（免費版長期閒置整台休眠）；亦支援 **Database Branching** | 支援 **Scale-to-zero**（閒置不計運算費）＋秒開 **Copy-on-write Branching** |
| **ORM 與權限控管** | **雙軌制**：前端 SDK 走 Auto API＋RLS，或後端 ORM 直連（高權限角色會繞過 RLS，授權須由後端自行把關） | **後端 ORM 為主**：Next.js 後端經 Drizzle／Prisma＋Serverless 驅動連入；亦可選用 Data API＋Neon Auth |
| **架構耦合度** | 較高（綁定平台 SDK 與生態），MVP 上線最快 | 較低（Auth、Storage 與部署平台皆可自由替換） |

---

## 1. 基礎定位與服務邊界對比

![圖一：基礎定位對比圖](../public/diagrams/neon-vs-supabase-overview.jpg)

- **Supabase**：開源版 Firebase（PostgreSQL + BaaS 後端全家桶），內建 Auth、Storage、Realtime、Edge Functions，以及自動生成的 REST / GraphQL API。適合想省去串接工時、快速驗證 MVP 的專案。
- **Neon**：純 Serverless PostgreSQL 雲端資料庫（2025 年併入 Databricks），將**計算（標準 Postgres）**與**儲存（Rust 重寫的 Pageserver + 物件儲存）**分離，支援 **Scale-to-zero** 與 **Copy-on-write Branching**；不包含驗證或檔案儲存等周邊後端模組。

---

## 2. ORM 資料流向（Drizzle / Prisma）

![圖二：ORM 資料流向圖](../public/diagrams/neon-vs-supabase-orm-flow.jpg)

- **Neon 路線（標準後端單軌）**：
  - `Next.js 後端（Server Actions / API Route）` ➔ `Drizzle / Prisma ORM`（負責型別安全、組裝 SQL、管理連線池）➔ 透過 `@neondatabase/serverless` 等 Serverless 驅動連入 `Neon PostgreSQL`。
  - 所有資料庫存取權限與商業邏輯集中在後端程式碼內，好測試、好追蹤。
- **Supabase 路線（雙軌制）**：
  - **軌道 A（前端直連）**：前端透過 `Supabase Client SDK` 直走 `Auto API (PostgREST)`，由資料庫層的 **RLS（Row Level Security）** 控管權限。
  - **軌道 B（後端 ORM）**：一樣可在 Next.js 後端掛 `Drizzle / Prisma ORM` 直連底層 `PostgreSQL`（經 Supavisor 連線池或直連字串），兩軌共享同一份資料。

---

## 3. 完整上線部署拓撲（Vercel / Zeabur / Render）

![圖三：完整上線部署拓撲圖](../public/diagrams/neon-vs-supabase-deployment.jpg)

- **模組化路線（Next.js + Neon）**：
  - 由 **Vercel / Zeabur / Render** 託管 Next.js 全端應用與 ORM。
  - 對外各自串接 **Neon**（閒置自動 Scale-to-zero 省運算費）、第三方 **Auth**（Better Auth / Auth.js / Clerk）與 **Storage**（Cloudflare R2 / AWS S3）。
- **全家桶路線（Next.js + Supabase）**：
  - **Vercel / Zeabur / Render** 主要託管 Next.js 前端介面（與少量輕量 API）。
  - 登入驗證、檔案儲存、即時訂閱、Edge Functions 與資料庫全數集中於 **Supabase 雲端平台**，帳號與維運介面最集中。

---

## 4. 一句話選型結論

- 想省事、需要現成登入與儲存全家桶 ➔ 選 **Supabase**。
- 已有自建後端與 ORM 習慣、只需要乾淨且具備分支與按量計費特性的純 PostgreSQL ➔ 選 **Neon**。
