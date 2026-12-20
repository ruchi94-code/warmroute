# WarmRoute — Winter Hacks 2026 Project Write-up

**Team:** The Cloudsmiths  
**Team code:** BGACCE  
**Team lead:** Ruchita Patil (`@ruchita_patil06`)  
**Team member:** Sarish Shinde (`@sarish_shinde06`)  
**Repository:** https://github.com/ruchi94-code/warmroute

## 1. Problem

Winter-relief drives coordinate donors, shelter requirements, available supplies and volunteers. When this information is kept in separate messages or spreadsheets, coordinators may have difficulty identifying urgent needs, knowing what stock is available, preventing duplicate allocation, and distinguishing supplies that are reserved from supplies that have actually reached a shelter.

## 2. What we built

WarmRoute is a web-based winter-relief coordination prototype that brings donation management, shelter requests, matching, allocation, volunteer delivery tracking and impact reporting into one application.

Donations can be registered with item, donor, quantity and collection location. Shelters can submit requests with item, required quantity, location and priority. A rule-based matching engine recommends compatible donation/request pairs and explains the match using item compatibility, available stock, request priority and location-text similarity. A coordinator explicitly approves an allocation. The backend then updates donation stock, shelter allocation quantities and the allocation record in a DynamoDB transaction.

An allocated lot can be assigned to a named volunteer. The delivery process tracks `Assigned`, `Picked Up` and `Delivered` states. A shelter's delivered quantity changes only after a delivery is marked `Delivered`. Impact metrics are calculated from the stored donation, shelter, allocation and delivery records.

## 3. Where AWS fits

AWS is part of the running backend:

- **Amazon API Gateway HTTP API** exposes the application's HTTPS endpoints.
- **AWS Lambda (Node.js 26.x)** executes the application logic for donations, shelters, matching, allocation, deliveries and impact reporting.
- **Amazon DynamoDB** stores donations, shelter requests, allocations and deliveries in the `WarmRouteData` table in `ap-south-1`.
- **IAM execution role** gives Lambda access to the required DynamoDB operations. AWS credentials are not embedded in the browser application.

The React/Vite frontend calls API Gateway. The backend function reads and writes DynamoDB records.

## 4. Technical implementation

**Frontend:** React, Vite, JavaScript, CSS and Lucide React.  
**Backend:** AWS Lambda, Node.js 26.x and AWS SDK for JavaScript v3.  
**API:** Amazon API Gateway HTTP API.  
**Database:** Amazon DynamoDB, single-table design using `pk` and `sk`.

The matching engine is deterministic and rule-based, not a trained machine-learning model. It prioritises requests and scores item/location compatibility. Location matching is based on text similarity, not GPS distance or route optimisation.

Allocation uses a DynamoDB transaction so the donation quantity, shelter allocation and allocation record are updated together. Delivery status changes are also persisted. Allocation is kept separate from delivery so reserved stock is not falsely reported as delivered impact.

## 5. Testing and observed prototype status

The team tested the AWS-backed API for donation creation and retrieval, shelter request creation and retrieval, matching recommendations, allocation, volunteer assignment, pickup, delivery confirmation and impact reporting. The frontend was tested for loading persisted data and retaining records after browser refresh.

The development database contains test/demo records used to verify the workflow. The displayed metrics and delivery examples therefore represent test data, not verified real-world relief activity.

## 6. Limitations and next steps

This is a hackathon prototype. Production-grade authentication and role-based authorisation, volunteer self-service accounts, GPS-based distance calculation, route optimisation, delivery-photo verification and production monitoring are not yet implemented. These would be required before operating the system with real beneficiaries or sensitive personal data.

## 7. AI tools and disclosure

ChatGPT (OpenAI) was used for planning, coding guidance, code drafting, debugging and documentation. The team reviewed, integrated and tested the resulting application. The matching engine itself is rule-based; it is not an AI/ML model. Disclose any additional AI tools used by the team in the final submission form.

## 8. Links

- **Public GitHub repository:** https://github.com/ruchi94-code/warmroute
- **YouTube demo:** [https://youtu.be/AriAIAcKD-s](https://youtu.be/AriAIAcKD-s) 