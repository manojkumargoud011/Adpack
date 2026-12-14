# FairSlot — The Intelligent Marketplace Visibility Allocator

FairSlot is a full-stack marketplace advertising and visibility allocation platform built around **0/1 Knapsack Dynamic Programming**. Sellers submit catalog products and advertising campaigns, administrators review submissions and allocate limited marketplace ad budgets using DP (with a Greedy comparison baseline and an optional Fairness-Aware Allocation Mode), and customers browse approved products with clearly labeled **Sponsored** placements.

---

## 1. Project Overview

Online marketplaces receive more advertising campaigns from sellers than their total promotional budget or ad slots can accommodate. FairSlot treats ad-slot selection as a formal resource-allocation optimization problem:

- **Sellers** submit products (with automatic internal duplicate checking) and advertising campaigns.
- **Administrators** review products/campaigns, set the marketplace advertising budget `W`, compare **Greedy** vs **0/1 Knapsack DP**, optionally run **FairSlot Fair Allocation Mode**, and track seller exposure.
- **Customers** browse approved organic and sponsored products, inspect multi-seller offers, and complete simulated checkout.

---

## 2. Problem Statement

Given `n` approved seller advertising campaigns—each with a proposed spend `cost[i]` and expected marketplace revenue `revenue[i]`—and a fixed marketplace advertising budget `W`, select the subset of campaigns that maximizes total expected marketplace revenue without exceeding `W`.

---

## 3. Why 0/1 Knapsack Is Suitable

Each campaign is an **atomic (all-or-nothing)** promotion: a campaign is either funded and granted sponsored placement (`1`), or not selected (`0`). Fractional selection does not apply to discrete campaign packages, which makes **0/1 Knapsack Dynamic Programming** the exact mathematical model:

- **Weight (`w_i`):** `proposedSpend` of campaign `i`
- **Value (`v_i`):** `expectedRevenue` of campaign `i`
- **Capacity (`W`):** Administrator-configured `marketplaceBudget`

---

## 4. Algorithm Explanation & DP Recurrence

Let:
- `n` = number of valid approved campaigns
- `W` = total marketplace advertising budget (integer currency units)
- `cost[i]` = proposed spend of campaign `i`
- `revenue[i]` = expected marketplace revenue of campaign `i`

Define `dp[i][w]` as the maximum expected revenue achievable using the first `i` campaigns with budget capacity `w`.

### Recurrence Relation
- If `cost[i - 1] > w`:
  ```text
  dp[i][w] = dp[i - 1][w]
  ```
- Otherwise:
  ```text
  dp[i][w] = max(dp[i - 1][w], revenue[i - 1] + dp[i - 1][w - cost[i - 1]])
  ```

### Campaign Reconstruction
After filling the `(n + 1) × (W + 1)` table, FairSlot walks backwards from `i = n, w = W` down to `i = 1`:
- Whenever `dp[i][w] !== dp[i - 1][w]`, campaign `i - 1` was included, so it is added to `selectedCampaigns` and `w` decreases by `cost[i - 1]`.

Implemented in [knapsackDP.js](backend/src/algorithms/knapsackDP.js).

---

## 5. Greedy Baseline Explanation

For comparison only, [greedyAllocator.js](backend/src/algorithms/greedyAllocator.js) computes:
```text
revenueRatio = expectedRevenue / cost
```
It sorts campaigns in descending order of `revenueRatio` and selects campaigns while `remainingBudget >= cost`.

### Why Greedy Fails (Mandatory Counterexample, `W = 10`)
| Campaign | Cost | Expected Revenue | Ratio (`rev / cost`) |
| :--- | :---: | :---: | :---: |
| **A** | 6 | 10 | `1.67` |
| **B** | 5 | 6 | `1.20` |
| **C** | 5 | 6 | `1.20` |

- **Greedy** selects **A** (`cost = 6`, `revenue = 10`), leaving `4` unused (`60%` budget utilization).
- **0/1 Knapsack DP** selects **B + C** (`cost = 10`, `revenue = 12`, `100%` budget utilization).

---

## 6.Time And Space Complexity Analysis

| Module | Time Complexity | Space Complexity | Notes |
| :--- | :--- | :--- | :--- |
| **0/1 Knapsack DP** | `O(n × W)` | `O(n × W)` | Uses full 2D table for direct backtracking reconstruction. Can be space-optimized to `O(W)` with a 1D array if reconstruction is handled separately. |
| **Greedy Baseline** | `O(n log n)` | `O(n)` | Dominated by sorting `n` campaigns; fast heuristic, not guaranteed optimal. |
| **Fair Allocation Extension** | `O(n × W + 2^n)` worst-case | `O(n × W + n)` | Uses Branch-and-Bound pruning (`MAX_EXPLORED_STATES = 500000`) after standard DP. |

---

## 7. Architecture

```text
AdPack2/
├── backend/
│   ├── src/
│   │   ├── algorithms/      # Pure JS: knapsackDP, greedyAllocator, fairAllocator, benchmark
│   │   ├── config/          # MongoDB connection with automatic JSON fallback
│   │   ├── models/          # Mongoose schemas
│   │   ├── repositories/    # Unified DataStore (MongoDB or local JSON)
│   │   ├── services/        # Catalog, Duplicate Detection, Campaign, Allocation, Exposure, Marketplace
│   │   ├── routes/          # Express REST API router
│   │   ├── middleware/      # Async wrapper & centralized error handler
│   │   ├── seed/            # Realistic demo data seeder
│   │   ├── app.js           # Express app factory
│   │   └── server.js        # Entry point
│   └── tests/               # Node built-in test runner (24 tests)
└── frontend/
    └── src/
        ├── components/      # Navbar, CartDrawer, StatusBadge
        ├── context/         # CartContext
        ├── pages/           # Marketplace, ProductDetail, Seller, Admin, Benchmark, Fairness
        └── services/        # API client
```

Algorithms are completely decoupled from Express routes and database models.

---

## 8. Database Design

Mongoose schemas in `backend/src/models/`:
- **Seller**: `name`, `businessName`, `sellerCategory` (`NEW | SMALL | ESTABLISHED`), `businessDescription`
- **Product**: `fairSlotProductId` (auto-generated), `name`, `brand`, `category`, `modelNumber`, `externalIdentifier`, `image`, `description`, `approvalStatus`, `duplicateFlag`, `duplicateNotes`
- **SellerProductListing**: `sellerId`, `productId`, `sellerSku`, `sellingPrice`, `stock`, `approvalStatus`
- **Campaign**: `sellerId`, `sellerProductListingId`, `campaignName`, `maximumAdvertisingBudget`, `proposedSpend`, `expectedRevenue`, `estimatedRevenueNote`, `duration`, `objective`, `status`
- **AllocationRound**: `marketplaceBudget`, `allocationMode` (`GREEDY | DP | FAIR`), `selectedCampaignIds`, `totalSpend`, `totalExpectedRevenue`, `remainingBudget`, `budgetUtilizationPercent`, `executionTimeMs`, `revenueRetentionThreshold`, `fairnessScore`, `standardDpRevenue`, `usedFallback`, `fallbackReason`
- **ExposureRecord**: `sellerId`, `campaignId`, `allocationRoundId`, `impressions`, `exposureScore`, `recordedAt`
- **MarketplaceSetting**: `marketplaceBudget`, `revenueRetentionThreshold`, `categoryBonuses`, `activeAllocationRoundId`

*(If MongoDB is not running locally, `DataStore` automatically falls back to `backend/data/runtime-db.json`.)*

---

## 9. API Documentation

Base URL: `http://localhost:5001/api`

- **Health & Demo**: `GET /health`, `POST /demo/reset`
- **Settings**: `GET /settings`, `PATCH /settings`
- **Sellers**: `POST /sellers`, `GET /sellers`, `GET /sellers/:id`
- **Products**: `POST /products`, `GET /products`, `GET /products/:id`, `POST /products/check-duplicate`, `PATCH /products/:id/approval`
- **Listings**: `POST /listings`, `GET /listings`, `PATCH /listings/:id/approval`, `PATCH /listings/:id/link-product`
- **Campaigns**: `POST /campaigns`, `GET /campaigns`, `GET /campaigns/:id`, `PATCH /campaigns/:id/approval`, `PATCH /campaigns/:id`
- **Allocation**: `POST /allocation/greedy`, `POST /allocation/dp`, `POST /allocation/fair`, `GET /allocation/history`, `GET /allocation/latest`
- **Benchmarking**: `POST /benchmark/run`, `GET /benchmark/results`
- **Exposure**: `GET /exposure`, `POST /exposure/record`
- **Marketplace**: `GET /marketplace/products`, `GET /marketplace/products/:id`, `POST /marketplace/checkout`

---

## 10. Benchmark Methodology & Actual Results

Implemented in [benchmark.js](backend/src/algorithms/benchmark.js):
- Deterministic Mulberry32 PRNG (`seed = 42`) generates reproducible campaign pools for `n = 10, 20, 30` with budget `W ≈ 50%` of total campaign cost.
- Runs **1 warmup call** followed by **10 timed repetitions** using Node's `performance.now()` and reports the average runtime.

### Actual Measured Output (`node backend/src/algorithms/demoMilestone2.js`)

| Case | Campaigns | Budget | Greedy Rev | DP Rev | Rev Diff | DP Gain % | Greedy Util % | DP Util % | Greedy Avg (ms) | DP Avg (ms) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Mandatory Counterexample (`n=3, W=10`) | 3 | 10 | 10 | 12 | +2 | 20% | 60% | 100% | 0.0112 | 0.0079 |
| Seeded Dataset (`n=10`) | 10 | 3330 | 7411 | 7493 | +82 | 1.11% | 93.39% | 98.2% | 0.0067 | 0.4199 |
| Seeded Dataset (`n=20`) | 20 | 5820 | 14779 | 14779 | +0 | 0% | 100% | 100% | 0.0107 | 0.8792 |
| Seeded Dataset (`n=30`) | 30 | 11010 | 25985 | 25985 | +0 | 0% | 99.46% | 99.46% | 0.0148 | 1.2398 |

---

## 11. Fairness Feature Explanation

**FairSlot Fair Allocation Mode** ([fairAllocator.js](backend/src/algorithms/fairAllocator.js)) is an optional extension separate from mandatory Standard DP:
1. Runs Standard 0/1 Knapsack DP to obtain `Rmax`.
2. Computes `minimumRequiredRevenue = Rmax × revenueRetentionThreshold` (default `0.90`).
3. Evaluates combinations within `budget` meeting `minimumRequiredRevenue` and maximizes `fairnessScore`:
   - Configurable category bonuses: `NEW = +3`, `SMALL = +2`, `ESTABLISHED = 0`.
   - Historical exposure priority: sellers with fewer prior recorded impressions receive up to `+2` additional fairness points.
4. Tie-breaks by higher expected revenue, then lower cost.
5. Falls back to Standard DP with an explicit explanation if no feasible subset improves fairness within the revenue threshold.

---

## 12. Trade-offs & Limitations

- **Integer Currency Requirement:** DP table indexing requires integer weights (`W` in whole currency units; scale to paise/cents only when decimal precision is required).
- **Large Budgets:** Memory and runtime grow linearly with `W` (`O(n × W)`). For massive budgets, scaling unit granularity (e.g., multiples of ₹10 or ₹100) keeps the DP table compact.
- **Fairness Subset Search:** Exact Branch-and-Bound has `O(2^n)` worst-case complexity, guarded by a state exploration cap (`500,000` states).
- **External Marketplace Verification:** Live Amazon/Flipkart catalog verification is intentionally excluded in v1 and documented as a future enhancement.

---

## 13. Setup & Running Locally

### Prerequisites
- Node.js v18+ (tested on Node v26.15.0)
- Optional: MongoDB (automatically uses local JSON fallback if MongoDB is unavailable)

### Installation
```powershell
npm --prefix backend install
npm --prefix frontend install
```

### Run Tests & Algorithm Demos
```powershell
# All 24 automated tests (DP, Greedy, Benchmarking, Fairness, Duplicate Detection, API Integration)
npm --prefix backend test

# CLI algorithm demos
npm --prefix backend run demo:m1
npm --prefix backend run demo:m2
```

### Start Backend & Frontend Locally
Terminal 1 (Backend on `http://localhost:5001`):
```powershell
npm --prefix backend run dev
```
Terminal 2 (Frontend on `http://localhost:5173`):
```powershell
npm --prefix frontend run dev
```

### Environment Variables
- `backend/.env.example`: `PORT=5001`, `MONGODB_URI`, `USE_JSON_FALLBACK`
- `frontend/.env.example`: `VITE_API_BASE_URL=http://localhost:5001/api`

---

## 14. Deployment & Demo Flow

- **Backend (Render):** Uses [render.yaml](render.yaml) (`rootDir: backend`, `npm install`, `npm start`). Set `MONGODB_URI` to MongoDB Atlas (or `USE_JSON_FALLBACK=true` for ephemeral demo).
- **Frontend (Vercel/Netlify):** Deploy `frontend/` with build command `npm run build`, output directory `dist`, and `VITE_API_BASE_URL` pointing to your Render backend URL ([vercel.json](frontend/vercel.json) handles SPA routing).

### Suggested Live Evaluation Demo Flow
1. Open **Benchmarking** (`/benchmark`) and explain the `W=10` counterexample (`Greedy = 10` vs `DP = 12`) and measured runtimes (`n = 10, 20, 30`).
2. Open **Seller Dashboard** (`/seller`), test duplicate detection by entering `"SoundPulse"` + `"SP-ANC-200"` (or `8901234500101`), link or submit a new product, and submit a campaign.
3. Open **Admin Dashboard** (`/admin`), approve the submission, run **Compare Greedy vs DP**, and record simulated impressions.
4. Open **Fairness Analytics** (`/fairness`), adjust the revenue retention slider (e.g., `90%`), activate Fair Mode, and observe New/Small sellers gaining sponsored visibility while retaining ≥90% revenue.
5. Open **Marketplace** (`/`) to verify **Sponsored** tags, organic product discovery, product detail multi-seller offers, and simulated cart checkout.
