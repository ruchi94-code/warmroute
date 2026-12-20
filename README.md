# WarmRoute

**Smart Winter Relief & Donation Coordination Platform**  
A Winter Hacks 2026 project built with React and AWS.

> WarmRoute helps community groups coordinate winter-essential donations with shelter requests, recommend suitable matches, reserve stock, assign volunteers, and track delivery progress.

## Problem

Winter-relief drives involve donors, collection points, shelters, and volunteers. When donations and requests are tracked in disconnected messages or spreadsheets, coordinators can struggle to see current stock, identify urgent needs, avoid allocating the same stock twice, and know whether an allocation has actually been delivered.

## Our solution

WarmRoute provides one workspace for the winter-relief workflow:

1. Record winter-essential donations.
2. Record shelter requirements and urgency.
3. Recommend donation-to-shelter matches using item compatibility, remaining quantities, priority, and location text similarity.
4. Reserve stock against a shelter request using an atomic DynamoDB transaction.
5. Assign a volunteer and track `Assigned` → `Picked Up` → `Delivered`.
6. Calculate impact metrics from the stored donation, shelter, allocation, and delivery records.

Matching is a transparent rule-based recommendation system; it is not presented as a trained machine-learning model.

## Features

- Dashboard with live donation and operational summaries.
- Donation inventory with create, list, and search functionality.
- Shelter requirement creation and listing, including priority levels.
- Rule-based matching recommendations with match scores and explanation reasons.
- Explicit allocation action that updates stock and shelter allocation together.
- Volunteer assignment and delivery status tracking.
- Impact reports calculated from DynamoDB records.

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite, JavaScript, CSS |
| UI icons | Lucide React |
| Backend runtime | AWS Lambda, Node.js 26.x |
| HTTP API | Amazon API Gateway HTTP API |
| Database | Amazon DynamoDB |
| AWS region used for this prototype | Asia Pacific (Mumbai), `ap-south-1` |

## Architecture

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
Amazon DynamoDB - WarmRouteData
```

The browser only contains the public API base URL. AWS credentials are not stored in the React application. Lambda accesses DynamoDB through its IAM execution role.

## Main API routes

All routes are served by the same Lambda integration.

| Method | Route | Purpose |
|---|---|---|
| GET | `/health` | Backend health check |
| GET | `/donations` | List donations |
| POST | `/donations` | Create a donation |
| GET | `/shelters` | List shelter requests |
| POST | `/shelters` | Create a shelter request |
| GET | `/matches` | Generate read-only matching recommendations |
| POST | `/matches/allocate` | Allocate donation stock to a shelter request |
| GET | `/allocations` | List allocation records |
| GET | `/deliveries` | List delivery records |
| POST | `/deliveries` | Assign an allocation to a volunteer |
| POST | `/deliveries/update` | Update delivery status |
| GET | `/impact` | Calculate impact metrics from DynamoDB data |

## DynamoDB data model

The prototype uses one DynamoDB table named `WarmRouteData`, with a string partition key `pk` and string sort key `sk`.

| Record type | `pk` | `sk` pattern |
|---|---|---|
| Donation | `DONATION` | `DONATION#<id>` |
| Shelter request | `SHELTER` | `REQUEST#<id>` |
| Allocation | `ALLOCATION` | `ALLOCATION#<id>` |
| Delivery | `DELIVERY` | `DELIVERY#<id>` |

## Run the frontend locally

### Prerequisites

- Node.js and npm
- Git
- Access to the WarmRoute API endpoint

### Setup

```powershell
git clone https://github.com/ruchi94-code/warmroute.git
cd warmroute
npm install
```

Create a local `.env` file in the project root (the same folder as `package.json`):

```env
VITE_API_BASE_URL=https://YOUR_API_GATEWAY_INVOKE_URL
```

Use the actual API Gateway invoke URL, without adding `/health` or `/donations` to the end. The `.env` file is ignored by Git. Do not put AWS access keys, secret keys, passwords, or other credentials in frontend environment variables.

Start the development server:

```powershell
npm run dev
```

Open the local URL printed by Vite, usually `http://localhost:5173`.

## Backend source and deployment

The deployed Lambda function is named `warmroute-api` and runs in `ap-south-1`. For a reproducible public repository, the deployed Lambda source should also be committed at:

```text
backend/lambda/index.mjs
```

Copy the current deployed `index.mjs` from the AWS Lambda console into that repository path before submission. Keep the repository copy in sync with the code deployed to AWS. Do not commit AWS credentials or account-specific secrets.

The API Gateway HTTP API is named `WarmRouteAPI`. Its `$default` stage is configured for automatic deployment. The development CORS origin used locally is `http://localhost:5173`; update the allowed origin when using a different frontend host.

## Demo data and prototype limitations

The records currently visible in the development database include test donations, test shelter requests, and test volunteer/delivery records created while validating the workflow. They are development/demo records, not evidence that real-world relief deliveries have taken place. Any presentation or demo should identify them as sample records unless they are replaced with verified real activity.

This is a hackathon prototype. The current interface does not implement production-grade user authentication, role-based authorization, volunteer self-service accounts, route optimization, or delivery-photo verification. The API should not be treated as a production service for sensitive personal data without additional security and operational controls.

## AI assistance and third-party tools

AI coding assistance was used during development for implementation guidance, code drafting, troubleshooting, and documentation. The team should review the final code and list the AI tools actually used in the Winter Hacks submission write-up. The project uses open-source frontend packages; refer to their respective package licences and preserve any required notices.

## Team

- Team lead / repository owner: add the registered team member's name here.
- Collaborator: add the registered team member's name here.

Make sure every team member is registered individually for Winter Hacks and that the final team roster matches the competition submission.

## Submission

- Public repository: https://github.com/ruchi94-code/warmroute
- Demo video: add the public or unlisted YouTube URL here (must be under 3 minutes).
- Project write-up: submit through the Winter Hacks submission form.

---

Built for Winter Hacks 2026.
