# RailGate

**Intelligent Railway Level Crossing Status, Predictive Closure & Commuter Verification Platform**

RailGate helps daily commuters anticipate railway level crossing closures before reaching the gate, while equipping gate operators and administrators with real-time control, crowdsourced verification, and historical analytics.

| Layer | Technology |
|---|---|
| **Backend** | Java 21, Spring Boot 4.1.1, Spring Data JPA, Spring Security (JWT) |
| **Database** | MySQL 8+ (auto-creates `railgate` schema on startup) |
| **Real-Time** | Spring WebSocket + STOMP (`/ws` with `/topic/*` broadcasts) |
| **Frontend** | React 19, Vite 6, Tailwind CSS v4, Axios, `@stomp/stompjs` |
| **Maps** | Leaflet & React-Leaflet with OpenStreetMap |

---

## Key Features & Walkthrough

### 1. Live Crossing Board & Departure Strip

The home screen acts as a live rail-crossing departure board. It aggregates upcoming train passes across active crossings, calculates estimated gate close/reopen windows, surfaces active delays (such as `7 min late`), and updates in real time over `/topic/crossings/all` without page refreshes.

- **Statuses:** `OPEN`, `CLOSING_SOON` (auto-flipped 5 minutes before closure), `CLOSED`, and `MAINTENANCE`.
- **Automatic Transitions:** `GateStatusScheduler` evaluates schedules every 15 seconds when a crossing is in automatic mode.

<p align="center">
  <img src="docs/screenshots/01-live-departure-board.png" alt="RailGate Live Departure Board showing estimated next gate closures" width="95%" />
</p>
<p align="center"><em>Live departure board showing estimated gate closure times, active closures, train numbers, and delay offsets.</em></p>

---

### 2. Interactive Crossing Map & Filtering

Commuters can visually scan every registered crossing across India on an interactive Leaflet map with color-coded status markers (`green` = Open, `amber` = Closing soon, `red` = Closed, `slate` = Maintenance).

- Filter by **status pill**, **search query** (crossing name, code, or city), **state**, or **Near me** (10 km radius via browser geolocation).
- Crossing cards display source attribution tags (e.g., `Set by operator` or `Reported by commuters`) and time since the last status change.

<p align="center">
  <img src="docs/screenshots/02-crossing-map-and-cards.png" alt="Interactive India Crossing Map and crossing status cards" width="95%" />
</p>
<p align="center"><em>Interactive OpenStreetMap view with status filters, state selector, geolocation search, and live crossing cards.</em></p>

---

### 3. Predictive Crossing Closure Engine & Crowdsourced Verification

Opening any crossing displays its dedicated detail page with live countdowns, today's train schedule, predictive reasoning, alert subscription controls, and crowdsourced reporting.

#### Rule-Based Predictive Closure Engine (`ClosurePredictionService`)
Rather than showing static train times, RailGate estimates each closure window from crossing history:
```text
expected arrival = scheduled time + reported train delay (or historical train delay average)
gate shuts       = expected arrival - 3 minutes
gate reopens     = gate shuts + predicted closure duration
```
- Uses completed closures from the same hour of day (±1 hour) when enough samples exist to capture **peak-hour patterns**, falling back to the all-day average and then the crossing's configured baseline.
- Labels every prediction with a confidence level (`LOW`, `MEDIUM`, `HIGH`) and a plain-English explanation of the estimate.

#### Crowdsourced Verification (`CrowdService`)
- Commuters at a gate can confirm the displayed status or report a discrepancy (e.g., `Closed` when the board shows `Open`) with an optional note.
- Other commuters can **Verify** or **Dispute** live reports within a 15-minute TTL window.
- Votes are weighted (`1` per commuter, `3` per operator/admin). Once an alternative status reaches a weighted support of `>= 3` and beats the official status by `>= 2`, RailGate surfaces it as **Reported by commuters** and alerts operators and subscribers.

<p align="center">
  <img src="docs/screenshots/04-crossing-detail-prediction.png" alt="Crossing detail page with live reopening countdown, schedule estimates, and commuter report dropdown" width="95%" />
</p>
<p align="center"><em>Crossing detail view showing live reopening countdown, today's estimated train passes with rationale, alert subscription, and commuter reporting.</em></p>

---

### 4. Personal Watchlist & Real-Time Alerts

Registered commuters can subscribe to frequently used crossings, choose how early to be warned (`5`, `10`, `15`, or `30` minutes before closure), and review incoming alerts in one place.

- Alerts are delivered in real time via STOMP (`/topic/alerts/{userId}`) and shown as toast notifications in the navbar as well as in the alert inbox.
- Subscribers are notified for upcoming closures, train delays, and verified commuter discrepancies.

<p align="center">
  <img src="docs/screenshots/05-my-crossings-alerts.png" alt="My Crossings watchlist and Alert inbox" width="95%" />
</p>
<p align="center"><em>Personal watchlist with configurable alert lead times and real-time alert inbox.</em></p>

---

### 5. Route Delay Estimator

The **Route check** planner lets commuters pick a start and destination on the map (or start from their current location) to evaluate crossing delays along a journey:

1. Identifies registered crossings within a corridor around the route.
2. Calculates ETA at each crossing (accumulating waiting time from earlier gates).
3. Checks predicted closure windows and active commuter/operator-reported closures.
4. Evaluates departing up to ±30 minutes earlier or later to recommend the lowest-delay departure window.
5. Supports placing an optional **detour waypoint** (`A → via → B`) to compare total trip duration against the direct route.

---

### 6. Authentication & Role-Based Access

Security is handled via stateless JWT bearer authentication (`JwtAuthFilter`, `JwtService`) with role-based endpoint protection for `USER`, `OPERATOR`, and `ADMIN`. On first startup, `DataInitializer` seeds ready-to-use demo accounts that can be filled in one click on `/login`.

<p align="center">
  <img src="docs/screenshots/03-login-demo-accounts.png" alt="RailGate Login page with one-click demo accounts" width="95%" />
</p>
<p align="center"><em>Login screen with one-click credential fill for Commuter, Gate operator, and Admin demo roles.</em></p>

---

### 7. Gate Operator Panel

Built for railway gate staff assigned to specific crossings (`/operator`):

- **One-tap manual gate control:** Switch the gate between `Open`, `Closing soon`, `Closed`, and `Maintenance`, attach a commuter-facing note (e.g., `"signal failure, longer closure"`), or press **Resume schedule** to return control to the automated timetable engine.
- **Live train delay management:** Enter train delays in minutes to immediately shift predicted gate closure/reopen windows and notify subscribed commuters, or add/remove train passes for today.
- **Crowdsourced report review:** Monitor live commuter reports for the assigned crossing and dismiss invalid reports.

<p align="center">
  <img src="docs/screenshots/06-operator-panel.png" alt="Gate Operator panel with one-tap controls and train delay editor" width="95%" />
</p>
<p align="center"><em>Operator panel featuring crossing selector, manual override banner with reopening countdown, one-tap gate buttons, and train delay controls.</em></p>

---

### 8. Crossing Analytics Dashboard

Operators and administrators get per-crossing performance metrics powered by `AnalyticsService`:

- **KPI summary:** Closures today, this week, and last 30 days; delayed trains (30d); average actual vs. planned closure duration; total minutes closed this week; estimated vehicles delayed; and active watcher count.
- **Hourly pattern chart & recent log:** Visualizes closures by hour of day over 30 days and lists recent closures tagged by source (`by operator`, `reported by commuters`, or `by schedule`).

<p align="center">
  <img src="docs/screenshots/07-crossing-analytics.png" alt="Per-crossing analytics KPIs and recent closure logs" width="95%" />
</p>
<p align="center"><em>Per-crossing analytics showing 8 operational KPIs and source-tagged closure history logs.</em></p>

---

### 9. Admin Console & Platform Management

The **Admin** workspace (`/admin`) provides full platform oversight across five tabs (`Overview`, `Crossings`, `Trains`, `Schedules`, `Users`):

- **Overview:** Platform totals (crossings, currently closed gates, trains, users, operators, open reports), a ranked **Most disrupted crossings (30 days)** list, **Export CSV** download (`/api/admin/export/closures`), a **Crossings with no operator** checklist, a 14-day user sign-up chart, and a crossing-level analytics drilldown.
- **Crossings, Trains & Schedules:** Full CRUD management, operator-to-crossing assignment, and daily train pass scheduling.
- **Users:** Role assignment (`USER` / `OPERATOR` / `ADMIN`) and account activation/deactivation.

<p align="center">
  <img src="docs/screenshots/08-admin-dashboard.png" alt="Admin Console overview with KPIs, disrupted crossings, unassigned crossings, and CSV export" width="95%" />
</p>
<p align="center"><em>Admin overview dashboard displaying platform counts, most disrupted crossings with CSV export, and crossings awaiting operator assignment.</em></p>

---

## Project Structure

```text
railgate-fullstack/
├── backend/
│   ├── pom.xml
│   └── src/main/
│       ├── java/com/railgate/railgate/
│       │   ├── config/        # SecurityConfig, WebSocketConfig, DataInitializer
│       │   ├── controller/    # Auth, Crossing, Train, Schedule, Report, Route, Operator, Admin, User
│       │   ├── dto/           # ApiResponse & request/response records
│       │   ├── entity/        # Crossing, Train, Schedule, StatusReport, ReportVote, ClosureLog, Subscription, Notification, User
│       │   ├── repository/    # Spring Data JPA repositories
│       │   ├── scheduler/     # GateStatusScheduler (15s tick & 5m prediction refresh)
│       │   ├── security/      # JwtAuthFilter & JwtService
│       │   ├── service/       # ClosurePredictionService, CrowdService, RouteService, AnalyticsService, etc.
│       │   └── websocket/     # BroadcastService (STOMP messaging)
│       └── resources/
│           └── application.properties
├── frontend/
│   ├── package.json
│   ├── vite.config.js         # Proxies /api and /ws -> http://localhost:8080
│   └── src/
│       ├── components/        # Navbar, CrossingMap, CrossingCard, CrossingAnalytics, Countdown, ui
│       ├── context/           # AuthContext
│       ├── hooks/             # useLiveCrossings (REST + STOMP live sync)
│       ├── lib/               # api.js, ws.js, format.js
│       └── pages/             # Home, CrossingDetail, RoutePlanner, MyCrossings, Operator, Admin, Login, Register
└── docs/
    └── screenshots/           # Application screenshots used in this README
```

---

## Getting Started (Local & IntelliJ Setup)

### Prerequisites
- **Java 21+** (project configured with JDK 21/23)
- **MySQL 8+** running on `localhost:3306`
- **Node.js 20+** and **npm**

### 1. Configure Database & App Settings
Edit `backend/src/main/resources/application.properties` if needed:
- `spring.datasource.url` — defaults to `jdbc:mysql://localhost:3306/railgate?createDatabaseIfNotExist=true&serverTimezone=Asia/Kolkata&useSSL=false&allowPublicKeyRetrieval=true`
- `spring.datasource.username` / `spring.datasource.password` — your local MySQL credentials
- `railgate.jwt.secret` — 32+ character signing key (change before deploying)

> **Upgrading from an older schema?** Run `DROP DATABASE IF EXISTS railgate;` in MySQL/DBeaver once so Hibernate creates fresh tables cleanly.

### 2. Run the Backend in IntelliJ
1. Open the `railgate-fullstack` folder in IntelliJ IDEA.
2. Let Maven sync `backend/pom.xml` (or right-click `backend/pom.xml` → **Maven → Reload project**).
3. Ensure **File → Project Structure → Project SDK** is set to **JDK 21 or newer**.
4. Open `backend/src/main/java/com/railgate/railgate/RailgateApplication.java` and click **Run (▶)**.
5. Wait for `Started RailgateApplication` on port `8080`.

### 3. Run the Frontend
In IntelliJ's terminal (or any terminal inside `frontend/`):
```bash
cd frontend
npm install
npm run dev
```
Open **http://localhost:5173**. Vite automatically proxies `/api` and `/ws` to `http://localhost:8080`.

### Seeded Demo Accounts
| Role | Email | Password |
|---|---|---|
| **Commuter** | `user@railgate.in` | `User@123` |
| **Gate Operator** (assigned to 3 crossings) | `operator@railgate.in` | `Operator@123` |
| **Admin** | `admin@railgate.in` | `Admin@123` |

---

## Configuration Reference (`application.properties`)

| Property Group | Purpose |
|---|---|
| `railgate.gate.*` | `close-before-mins` (3), `closing-soon-mins` (5), `tick-ms` (15000) |
| `railgate.prediction.*` | `refresh-ms` (300000), `history-days` (30), `min-samples` (3) |
| `railgate.crowd.*` | `report-ttl-mins` (15), `min-support` (3), `margin` (2), `staff-weight` (3) |
| `railgate.analytics.*` | `vehicles-per-minute` (10) traffic impact multiplier |
| `railgate.route.*` | `avg-speed-kmph` (30) assumed speed for corridor ETAs |
| `railgate.seed.*` | `demo-schedules` & `demo-history` toggles for synthetic startup data |

---

## API & WebSocket Quick Reference

All REST responses follow `{ "success": true, "message": "...", "data": ... }`.

```text
Auth
  POST   /api/auth/register | /login | /refresh | /change-password

Crossings & Analytics
  GET    /api/crossings
  GET    /api/crossings/nearby?lat=&lng=&radiusKm=
  GET    /api/crossings/{id}
  GET    /api/crossings/{id}/reports
  GET    /api/crossings/{id}/analytics                  (OPERATOR, ADMIN)
  PATCH  /api/crossings/{id}/status                     (OPERATOR, ADMIN)
  POST|PUT|DELETE /api/crossings                        (ADMIN)

Trains & Schedules
  GET    /api/trains
  POST|PUT|DELETE /api/trains                           (ADMIN)
  GET    /api/schedules?date=
  GET    /api/schedules/crossing/{crossingId}
  POST   /api/schedules                                 (OPERATOR, ADMIN)
  PATCH  /api/schedules/{id}/delay                      (OPERATOR, ADMIN)
  DELETE /api/schedules/{id}                            (OPERATOR, ADMIN)

Crowdsourced Reports
  POST   /api/reports
  POST   /api/reports/{id}/vote                         { agree: true | false }
  PATCH  /api/reports/{id}/resolve                      (OPERATOR, ADMIN)

Route Planner & User Watchlist
  POST   /api/route/estimate
  GET    /api/users/me | /subscriptions | /notifications | /notifications/unread-count
  PUT|DELETE /api/users/me/subscriptions/{crossingId}
  PATCH  /api/users/me/notifications/read-all

Operator & Admin
  GET    /api/operator/crossings                        (OPERATOR, ADMIN)
  GET    /api/admin/dashboard | /users | /export/closures (ADMIN)
  PATCH  /api/admin/users/{id}/role | /active           (ADMIN)
  PATCH  /api/admin/crossings/{id}/operator             (ADMIN)

WebSocket (STOMP endpoint: /ws)
  /topic/crossings/all
  /topic/crossing/{id}
  /topic/alerts/{userId}
```

---

## Synthetic Data & Scope Notes

- **Synthetic history:** When `railgate.seed.demo-history=true`, startup seeds 14 days of synthetic closure logs and train passes (with longer closures during `08:00–10:00` and `18:00–20:00` rush hours) so the rule-based prediction engine has data immediately. Set it to `false` in production.
- **Rule-based prediction (no ML yet):** `ClosurePredictionService.estimateDuration` uses historical averages by design; an ML model can be plugged in later without changing the API or UI.
- **Straight-line route estimation:** `RouteService` uses haversine segment distances and an assumed average speed (`railgate.route.avg-speed-kmph`) rather than turn-by-turn road routing.

---

## Troubleshooting

- **"Access denied for user 'root'"**: Update `spring.datasource.password` in `backend/src/main/resources/application.properties` to match your local MySQL password.
- **"Cannot reach the server" in the frontend**: Verify the Spring Boot backend is running on port `8080`.
- **"Unknown column" or schema errors on startup**: Drop the old `railgate` database (`DROP DATABASE IF EXISTS railgate;`) and restart the backend so JPA recreates the schema cleanly.
- **No upcoming trains or gate changes**: Ensure `railgate.seed.demo-schedules=true`, or add train passes in **Admin → Schedules**.
