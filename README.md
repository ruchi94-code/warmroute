# WarmRoute

**Smart Winter Relief & Donation Coordination Platform**  
**Winter Hacks 2026 · Team The Cloudsmiths**

WarmRoute is a web-based winter-relief coordination prototype that connects donations with shelter requirements, recommends suitable matches, reserves donation stock, assigns volunteers, tracks delivery progress, and reports operational impact using records stored in Amazon DynamoDB.

> **Project tagline:** Connecting donations, shelters and volunteers to deliver winter essentials where they are needed most.

## Demo video

[Watch the WarmRoute project demonstration on YouTube](https://youtu.be/AriAIAcKD-s)


---

## Team

| Role | Name | Hackathon handle |
|---|---|---|
| Team lead | Ruchita Patil | `@ruchita_patil06` |
| Team member | Sarish Shinde | `@sarish_shinde06` |

**Team name:** The Cloudsmiths  
**Winter Hacks team code:** `BGACCE`

## Problem

Winter-relief drives involve donors, collection points, shelters and volunteers. When donation and request information is spread across messages or spreadsheets, coordinators can struggle to identify urgent needs, understand current stock, avoid allocating the same stock twice, and distinguish reserved supplies from items that have actually been delivered.

## Our solution

WarmRoute brings the winter-relief workflow into one dashboard:

1. Register donations of winter essentials, including donor, quantity and location.
2. Register shelter requirements with item, quantity, location and urgency.
3. Generate explainable donation-to-shelter recommendations.
4. Allocate donation stock to a shelter request using a DynamoDB transaction.
5. Assign an allocation to a volunteer and track `Assigned` → `Picked Up` → `Delivered`.
6. Calculate operational impact metrics from persisted DynamoDB records.

The matching engine is **rule-based and explainable**. It is not a trained machine-learning model and does not claim to use AI prediction.

## Features

### 1. Donation management
- Create and list winter-essential donations.
- Search the donation inventory.
- Track original quantity, available quantity and allocated quantity separately.

### 2. Shelter requirements
- Create and list shelter requests.
- Capture shelter name, location, item, quantity and priority.
- Track allocated quantity, delivered quantity and remaining requirement separately.

### 3. Smart matching
- Match exact item types.
- Consider remaining donation stock and remaining shelter requirements.
- Prioritise Critical, High, Medium and Normal requests.
- Compare location text for exact, city/area or partial matches.
- Return a match score and human-readable reasons.
- Generate recommendations without changing inventory.

**Matching score:** the implementation starts from a base score and adds configured priority and location points, capped at 100. Location comparison is text-based; it is not GPS distance calculation or route optimisation.

### 4. Transactional allocation
- Require an explicit allocation action.
- Check that the item types match and that stock and shelter requirement remain available.
- Update donation stock and shelter allocation together.
- Create an allocation record in the same DynamoDB transaction.
- Reject stale or over-quantity allocation attempts.

### 5. Volunteer and delivery tracking
- Assign an allocated lot to a named volunteer.
- Track `Assigned`, `Picked Up` and `Delivered` states.
- Record assignment, pickup and delivery timestamps.
- Increase a shelter's delivered quantity only after a delivery is marked `Delivered`.

### 6. Impact reports
- Calculate donated, available, allocated and delivered quantities.
- Report shelter requirements, outstanding quantities and priority counts.
- Report active and completed delivery counts.
- Show donation and shelter breakdowns from DynamoDB records.

## Application workflow

```text
Donation registered ─┐
                     ├─> Rule-based matching ─> Coordinator allocates stock
Shelter request ─────┘                              │
                                                   v
                                           Allocation record
                                                   │
                                                   v
                                          Volunteer assignment
                                                   │
                                                   v
                                      Assigned -> Picked Up -> Delivered
                                                   │
                                                   v
                                      Live impact metrics from DynamoDB
```

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite, JavaScript, CSS |
| Icons | Lucide React |
| Backend | AWS Lambda, Node.js 26.x |
| HTTP API | Amazon API Gateway HTTP API |
| Database | Amazon DynamoDB |
| AWS SDK | AWS SDK for JavaScript v3 (`@aws-sdk/client-dynamodb`) |
| Source control | Git and GitHub |
| AWS region | Asia Pacific (Mumbai), `ap-south-1` |

## AWS architecture

```text
React + Vite browser application
             |
             | HTTPS requests
             v
Amazon API Gateway (HTTP API)
             |
             v
AWS Lambda (Node.js 26.x)
             |
             v
Amazon DynamoDB: WarmRouteData
```

- The browser calls the API Gateway invoke URL.
- API Gateway routes requests to the `warmroute-api` Lambda function.
- Lambda uses its IAM execution role to read and write the DynamoDB table.
- AWS access keys and secret keys are not stored in the React application.
- The frontend is currently run locally with Vite; this repository does not claim that the frontend is hosted on AWS.

### AWS resources used

| Resource | Configuration |
|---|---|
| Region | `ap-south-1` |
| DynamoDB table | `WarmRouteData` |
| Partition key | `pk` (String) |
| Sort key | `sk` (String) |
| Capacity | On-demand |
| Lambda function | `warmroute-api` |
| Lambda runtime | Node.js 26.x |
| API Gateway | `WarmRouteAPI` (HTTP API) |
| Stage | `$default` with auto-deploy enabled |

## API endpoints

All endpoints are served by the same Lambda integration.

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/health` | Backend health check |
| `GET` | `/donations` | List donations |
| `POST` | `/donations` | Create a donation |
| `GET` | `/shelters` | List shelter requests |
| `POST` | `/shelters` | Create a shelter request |
| `GET` | `/matches` | Generate read-only matching recommendations |
| `POST` | `/matches/allocate` | Allocate donation stock to a shelter request |
| `GET` | `/allocations` | List allocation records |
| `GET` | `/deliveries` | List delivery records |
| `POST` | `/deliveries` | Assign an allocation to a volunteer |
| `POST` | `/deliveries/update` | Change delivery status to `Picked Up` or `Delivered` |
| `GET` | `/impact` | Calculate impact metrics from DynamoDB records |

## DynamoDB data model

The prototype uses one DynamoDB table, `WarmRouteData`, with string partition key `pk` and string sort key `sk`.

| Record type | `pk` | `sk` pattern |
|---|---|---|
| Donation | `DONATION` | `DONATION#<id>` |
| Shelter request | `SHELTER` | `REQUEST#<id>` |
| Allocation | `ALLOCATION` | `ALLOCATION#<id>` |
| Delivery | `DELIVERY` | `DELIVERY#<id>` |

Allocation and delivery quantities are tracked separately. An allocation reserves stock; it is not counted as a completed delivery. Only records whose delivery status is `Delivered` contribute to delivered quantities.

## Run the frontend locally

### Prerequisites

- Node.js and npm
- Git
- Access to the WarmRoute API Gateway endpoint

### Setup

```powershell
git clone https://github.com/ruchi94-code/warmroute.git
cd warmroute
npm install
Copy-Item .env.example .env
```

Edit the `.env` file in the project root (the same folder as `package.json`) and set the actual API Gateway invoke URL:

```env
VITE_API_BASE_URL=https://YOUR_API_GATEWAY_INVOKE_URL
```

Use the invoke URL only. Do not append `/health`, `/donations` or another route. The `.env` file is ignored by Git. Never put AWS access keys, secret keys, passwords or other private credentials in `VITE_` variables; Vite variables are exposed to browser code.

Start the app:

```powershell
npm run dev
```

Open the local URL printed by Vite, usually `http://localhost:5173`.

## Backend source and deployment

The current deployed Lambda source is maintained in:

```text
backend/lambda/index.mjs
```

The deployed Lambda function is `warmroute-api` in `ap-south-1`. Keep this repository file synchronised with the code deployed in the AWS Lambda console. The API Gateway HTTP API is `WarmRouteAPI`.

For a deployment, configure the Lambda execution role with only the required DynamoDB permissions for the `WarmRouteData` table, set the Lambda runtime to Node.js 26.x, and connect API Gateway routes to the Lambda integration. The local development CORS origin is `http://localhost:5173`; update the configured origin if the frontend is hosted elsewhere.

## Verification performed

During development, the team tested the following flows against the AWS-backed API:

- Donation creation and retrieval.
- Shelter request creation and retrieval.
- Read-only matching recommendations.
- Transactional donation allocation with corresponding shelter allocation update.
- Volunteer assignment to an allocation.
- Delivery state changes from `Assigned` to `Picked Up` to `Delivered`.
- Impact metrics calculated from DynamoDB records.
- Frontend refresh with persisted donation, shelter and delivery records.

These are development verification tests, not evidence of real-world relief operations.

## Demo data and prototype limitations

The development DynamoDB table contains test/demo donations, shelter requests, allocations, volunteer names and delivery records created to validate the application. They are **not evidence that real-world relief deliveries have taken place**. In the demo and write-up, label them as test records unless they have been replaced with verified real activity.

This is a hackathon prototype. It does not yet implement production-grade authentication, role-based authorisation, volunteer self-service accounts, GPS-based distance calculation, route optimisation, delivery-photo verification or a production monitoring process. Do not use it to store sensitive personal information or operate a real relief programme without adding appropriate security, privacy and operational controls.

## AI assistance and third-party tools

ChatGPT (OpenAI) was used as an AI-assisted development tool for planning, coding guidance, code drafting, troubleshooting and documentation. The team should review the submitted source and disclose the AI tools actually used in the Winter Hacks form and project write-up. Third-party libraries remain subject to their own licences; retain the relevant package and licence notices.

## Submission

- **Public repository:** https://github.com/ruchi94-code/warmroute
- **Demo video:** [https://youtu.be/AriAIAcKD-s](https://youtu.be/AriAIAcKD-s) 
- **Project write-up:** Submit the final write-up through the Winter Hacks submission form.

## Competition

**Event:** Winter Hacks 2026  
**Team:** The Cloudsmiths  
**Team code:** `BGACCE`

---

Built for Winter Hacks 2026 by The Cloudsmiths.
