# Supabase vs Neon

兩者現在都是完整的 PostgreSQL 後端，具備登入、儲存、即時與函式。差異已從「做多少」轉為「怎麼做」：Supabase 是提供專屬運算資源的成熟平台；Neon 走 Serverless 路線，後端可分支、閒置可縮到零，但後端服務都還很新。

資料查證日期：2026-12-22。

## 對照表

| 比較維度 | Supabase | Neon |
| :--- | :--- | :--- |
| 核心定位 | 開源的 Postgres 開發平台，最早的「Postgres 版 Firebase」；成熟、獨立營運 | 以 Lakebase Postgres 為核心、為應用與代理設計的 Serverless 後端；2025 年起屬於 Databricks |
| 後端服務 | Auth、Storage、Realtime、Edge Functions、Data API（REST 與 GraphQL）、Queues 與 Cron | Managed Better Auth、Data API、相容 S3 的 Object Storage、Functions、Realtime 與 AI Gateway，全部在一個 `neon.ts` 宣告 |
| 運算與儲存 | 每個專案預設一個主要 Postgres，付費方案可用唯讀副本。免費專案低活動量持續 7 天後暫停。OrioleDB 公開測試中。Multigres 私有 alpha 提供三節點高可用、自動容錯切換與連線池，分片仍在規劃中 | 運算與持久儲存分離，閒置時可縮到零，重啟也不會遺失資料 |
| 分支 | 每個分支是一個新資料庫，帶 schema，可加入種子資料，也可不接 Git。預設不含正式資料；有 PITR 加購功能時，可在 Dashboard 選擇 Include data 複製正式資料 | 預設以 copy-on-write 分叉 Postgres 資料與 Object Storage，也支援僅含 schema 的資料庫分支。每個分支在自己的網址執行獨立 Functions，並擁有獨立 Auth 環境 |
| 即時 | 已正式推出：透過 WebSocket 提供資料庫變更、廣播與在線狀態（Multigres alpha 尚不支援） | 四個支援的 AWS 區域測試中：支援唯讀且結果具確定性的即時 SELECT 查詢（含 join 與彙總），不支援 `now()`、`gen_random_uuid()` 等函式，需為整個專案啟用邏輯複寫 |
| 函式 | 以 Deno 執行的 Edge Functions，短時執行、靠近使用者 | 長時間執行的 Node.js 24 或 Python 3.14 函式，與資料同區，支援 WebSocket 與 SSE。首位元組回應時間、串流心跳間隔及 `waitUntil` 各有 15 分鐘上限 |
| 成熟度與區域 | 核心服務成熟，託管區域皆有提供，核心後端服務可用 Docker 自架。託管分支、Management API 與託管備份屬於雲端平台功能，自架版本不提供 | Object Storage、Functions 與 AI Gateway 只在四個 AWS 區域提供（含新加坡）；Realtime 測試期間免費 |
| 後端 ORM | Drizzle 或 Prisma 直連或經 Supavisor。資料表擁有者（如 `postgres`）及具 `BYPASSRLS` 權限的角色（如 `service_role`）預設繞過 RLS。授權取決於資料庫角色，繞過 RLS 時須由後端把關 | Drizzle 或 Prisma 經 serverless 驅動連線，同一份程式碼在每個分支都能用。預設擁有者角色 `neondb_owner` 會繞過 RLS。授權取決於資料庫角色，繞過 RLS 時須由後端把關 |

## 圖解

![圖一：兩個完整的 Postgres 後端](../public/diagrams/neon-vs-supabase-overview.jpg)

![圖二：分支方式對照](../public/diagrams/neon-vs-supabase-branching.jpg)

![圖三：Next.js 部署方式](../public/diagrams/neon-vs-supabase-deployment.jpg)

## 選型結論

- 今天就需要正式等級的登入、儲存與即時，在託管區域皆可使用，或保留核心服務自架選項 → 選 Supabase。
- 要閒置縮到零、連資料、檔案與函式一起分支的預覽環境，或與資料同區的長時間代理函式，且能接受 Realtime 仍在測試、只有四個區域 → 選 Neon。

## 來源

- Neon 後端總覽：https://neon.com/docs/get-started/backend-overview
- Neon Realtime（beta）：https://neon.com/docs/realtime/overview
- Neon Functions 執行限制：https://neon.com/docs/compute/functions/reference/runtime-limits
- Neon 架構：https://neon.com/docs/introduction/architecture-overview
- Supabase 更新紀錄：https://supabase.com/changelog
- Supabase OrioleDB 與 Multigres：https://supabase.com/blog/select-2026-scale-without-limits
- Supabase Multigres 私有 alpha：https://supabase.com/blog/multigres-private-alpha
- Supabase Multigres 功能與限制：https://supabase.com/docs/guides/database/multigres
- Supabase 免費專案暫停：https://supabase.com/docs/guides/platform/free-project-pausing
- Supabase 唯讀副本：https://supabase.com/docs/guides/database/replication/read-replicas
- Supabase 分支與 Include data：https://supabase.com/docs/guides/deployment/branching/dashboard
- Neon schema-only 分支：https://neon.com/docs/changelog/2026-12-18
- Supabase 自架：https://supabase.com/docs/guides/self-hosting
- Supabase RLS：https://supabase.com/docs/guides/database/postgres/row-level-security
- Neon RLS 與 Serverless Driver：https://neon.com/docs/serverless/serverless-driver-configuration
