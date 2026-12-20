import {
  DynamoDBClient,
  GetItemCommand,
  PutItemCommand,
  QueryCommand,
  TransactWriteItemsCommand
} from "@aws-sdk/client-dynamodb";
import { randomUUID } from "node:crypto";

const dynamodb = new DynamoDBClient({ region: process.env.AWS_REGION });
const TABLE_NAME = process.env.TABLE_NAME || "WarmRouteData";

const headers = {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Content-Type,Authorization",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS"
};

function response(statusCode, data) {
  return { statusCode, headers, body: JSON.stringify(data) };
}

function parseBody(event) {
  if (!event.body) return {};
  if (typeof event.body === "object") return event.body;
  const raw = event.isBase64Encoded
    ? Buffer.from(event.body, "base64").toString("utf8")
    : event.body;
  return JSON.parse(raw);
}

async function queryPartition(pk) {
  const items = [];
  let lastEvaluatedKey;

  do {
    const result = await dynamodb.send(new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: "pk = :pk",
      ExpressionAttributeValues: { ":pk": { S: pk } },
      ScanIndexForward: false,
      ExclusiveStartKey: lastEvaluatedKey
    }));
    items.push(...(result.Items || []));
    lastEvaluatedKey = result.LastEvaluatedKey;
  } while (lastEvaluatedKey);

  return items;
}

function mapDonation(item) {
  const quantity = Number(item.quantity?.N || 0);
  const allocatedQuantity = Number(item.allocatedQuantity?.N || 0);
  const originalQuantity = Number(
    item.originalQuantity?.N || quantity + allocatedQuantity
  );

  return {
    id: item.id?.S,
    item: item.item?.S,
    donor: item.donor?.S,
    quantity,
    originalQuantity,
    allocatedQuantity,
    location: item.location?.S,
    status: quantity > 0 ? "Available" : "Matched",
    createdAt: item.createdAt?.S
  };
}

function mapShelterRequest(item) {
  const quantity = Number(item.quantity?.N || 0);
  // `fulfilled` is the quantity allocated/reserved by the matching workflow.
  const fulfilled = Number(item.fulfilled?.N || 0);
  const deliveredQuantity = Number(item.deliveredQuantity?.N || 0);
  const remaining = Math.max(0, quantity - fulfilled);

  return {
    id: item.id?.S,
    shelter: item.shelter?.S,
    location: item.location?.S,
    item: item.item?.S,
    quantity,
    fulfilled,
    allocatedQuantity: fulfilled,
    deliveredQuantity,
    remaining,
    priority: item.priority?.S || "Normal",
    status: remaining === 0
      ? "Allocated"
      : fulfilled > 0
        ? "Partially Allocated"
        : "Open",
    createdAt: item.createdAt?.S
  };
}

function mapAllocation(item) {
  return {
    id: item.id?.S,
    donationId: item.donationId?.S,
    shelterRequestId: item.shelterRequestId?.S,
    item: item.item?.S,
    donor: item.donor?.S,
    shelter: item.shelter?.S,
    location: item.location?.S,
    quantity: Number(item.quantity?.N || 0),
    priority: item.priority?.S || "Normal",
    status: item.status?.S || "Allocated",
    allocatedAt: item.allocatedAt?.S
  };
}

function mapDelivery(item) {
  return {
    id: item.id?.S,
    allocationId: item.allocationId?.S,
    donationId: item.donationId?.S,
    shelterRequestId: item.shelterRequestId?.S,
    item: item.item?.S,
    donor: item.donor?.S,
    shelter: item.shelter?.S,
    location: item.location?.S,
    quantity: Number(item.quantity?.N || 0),
    volunteerName: item.volunteerName?.S,
    status: item.status?.S,
    assignedAt: item.assignedAt?.S,
    pickedUpAt: item.pickedUpAt?.S,
    deliveredAt: item.deliveredAt?.S,
    updatedAt: item.updatedAt?.S
  };
}

function normalizeItem(value) {
  return String(value || "").trim().toLowerCase().replace(/\s+/g, " ");
}

function normalizeLocation(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9,\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function locationMatch(donationLocation, shelterLocation) {
  const donation = normalizeLocation(donationLocation);
  const shelter = normalizeLocation(shelterLocation);
  if (!donation || !shelter) return { score: 0, reason: "Location not provided" };
  if (donation === shelter) return { score: 25, reason: "Same location" };

  const donationParts = donation.split(",").map(x => x.trim()).filter(Boolean);
  const shelterParts = shelter.split(",").map(x => x.trim()).filter(Boolean);
  if (donationParts.at(-1) && donationParts.at(-1) === shelterParts.at(-1)) {
    return { score: 15, reason: "Same city/area" };
  }

  const donationTokens = new Set(donation.split(/[\s,]+/).filter(x => x.length > 2));
  const shelterTokens = shelter.split(/[\s,]+/).filter(x => x.length > 2);
  if (shelterTokens.some(token => donationTokens.has(token))) {
    return { score: 5, reason: "Some location terms match" };
  }
  return { score: 0, reason: "Different or unverified locations" };
}

const PRIORITY_SCORE = { Critical: 25, High: 18, Medium: 10, Normal: 0 };
const PRIORITY_ORDER = { Critical: 1, High: 2, Medium: 3, Normal: 4 };

async function getDonationAndShelter(donationId, shelterRequestId) {
  const [donationResult, shelterResult] = await Promise.all([
    dynamodb.send(new GetItemCommand({
      TableName: TABLE_NAME,
      Key: { pk: { S: "DONATION" }, sk: { S: `DONATION#${donationId}` } },
      ConsistentRead: true
    })),
    dynamodb.send(new GetItemCommand({
      TableName: TABLE_NAME,
      Key: { pk: { S: "SHELTER" }, sk: { S: `REQUEST#${shelterRequestId}` } },
      ConsistentRead: true
    }))
  ]);
  return { donation: donationResult.Item, shelterRequest: shelterResult.Item };
}

async function getItem(pk, sk) {
  const result = await dynamodb.send(new GetItemCommand({
    TableName: TABLE_NAME,
    Key: { pk: { S: pk }, sk: { S: sk } },
    ConsistentRead: true
  }));
  return result.Item;
}

function isTransactionConflict(error) {
  return error.name === "TransactionCanceledException" ||
    error.name === "ConditionalCheckFailedException";
}

export const handler = async (event) => {
  console.log("Incoming request:", JSON.stringify(event));

  const method = event.requestContext?.http?.method || event.httpMethod || "GET";
  const path = (event.rawPath || event.path || "/").replace(/\/+$/, "") || "/";

  try {
    if (method === "OPTIONS") return response(200, { message: "CORS ready" });

    if (method === "GET" && path === "/health") {
      return response(200, {
        success: true,
        message: "WarmRoute API is running!",
        database: "DynamoDB",
        region: process.env.AWS_REGION
      });
    }

    // DONATIONS
    if (method === "GET" && path === "/donations") {
      const donations = (await queryPartition("DONATION")).map(mapDonation);
      return response(200, { success: true, count: donations.length, donations });
    }

    if (method === "POST" && path === "/donations") {
      let body;
      try { body = parseBody(event); }
      catch { return response(400, { success: false, message: "Invalid JSON request body." }); }

      const item = String(body.item || "").trim();
      const donor = String(body.donor || "").trim();
      const location = String(body.location || "").trim();
      const quantity = Number(body.quantity);
      if (!item || !donor || !location || !Number.isSafeInteger(quantity) || quantity <= 0) {
        return response(400, { success: false, message: "Please provide a valid item, donor, positive whole-number quantity and location." });
      }

      const id = randomUUID();
      const createdAt = new Date().toISOString();
      const donation = {
        pk: { S: "DONATION" }, sk: { S: `DONATION#${id}` }, id: { S: id },
        item: { S: item }, donor: { S: donor }, quantity: { N: String(quantity) },
        originalQuantity: { N: String(quantity) }, allocatedQuantity: { N: "0" },
        location: { S: location }, status: { S: "Available" }, createdAt: { S: createdAt }
      };

      await dynamodb.send(new PutItemCommand({
        TableName: TABLE_NAME,
        Item: donation,
        ConditionExpression: "attribute_not_exists(pk) AND attribute_not_exists(sk)"
      }));
      return response(201, { success: true, message: "Donation registered successfully!", donation: mapDonation(donation) });
    }

    // SHELTERS
    if (method === "GET" && path === "/shelters") {
      const shelterRequests = (await queryPartition("SHELTER")).map(mapShelterRequest);
      return response(200, { success: true, count: shelterRequests.length, shelterRequests });
    }

    if (method === "POST" && path === "/shelters") {
      let body;
      try { body = parseBody(event); }
      catch { return response(400, { success: false, message: "Invalid JSON request body." }); }

      const shelter = String(body.shelter || "").trim();
      const location = String(body.location || "").trim();
      const item = String(body.item || "").trim();
      const quantity = Number(body.quantity);
      const priority = String(body.priority || "Normal");
      const allowedPriorities = ["Critical", "High", "Medium", "Normal"];
      if (!shelter || !location || !item || !Number.isSafeInteger(quantity) || quantity <= 0 || !allowedPriorities.includes(priority)) {
        return response(400, { success: false, message: "Please provide valid shelter name, location, item, positive whole-number quantity and priority." });
      }

      const id = randomUUID();
      const createdAt = new Date().toISOString();
      const request = {
        pk: { S: "SHELTER" }, sk: { S: `REQUEST#${id}` }, id: { S: id },
        shelter: { S: shelter }, location: { S: location }, item: { S: item },
        quantity: { N: String(quantity) }, fulfilled: { N: "0" }, deliveredQuantity: { N: "0" },
        priority: { S: priority }, status: { S: "Open" }, createdAt: { S: createdAt }
      };

      await dynamodb.send(new PutItemCommand({
        TableName: TABLE_NAME, Item: request,
        ConditionExpression: "attribute_not_exists(pk) AND attribute_not_exists(sk)"
      }));
      return response(201, { success: true, message: "Shelter request created successfully!", shelterRequest: mapShelterRequest(request) });
    }

    // READ-ONLY MATCH RECOMMENDATIONS
    if (method === "GET" && path === "/matches") {
      const [donationItems, shelterItems] = await Promise.all([
        queryPartition("DONATION"), queryPartition("SHELTER")
      ]);
      const donations = donationItems.map(mapDonation).filter(d => d.quantity > 0);
      const requests = shelterItems.map(mapShelterRequest)
        .filter(r => r.remaining > 0)
        .sort((a, b) => (PRIORITY_ORDER[a.priority] || 5) - (PRIORITY_ORDER[b.priority] || 5) || String(a.createdAt || "").localeCompare(String(b.createdAt || "")));

      const remainingStock = new Map(donations.map(d => [d.id, d.quantity]));
      const matches = [];
      for (const request of requests) {
        let requestRemaining = request.remaining;
        const candidates = donations
          .filter(d => normalizeItem(d.item) === normalizeItem(request.item) && (remainingStock.get(d.id) || 0) > 0)
          .map(donation => ({ donation, location: locationMatch(donation.location, request.location) }))
          .sort((a, b) => b.location.score - a.location.score);

        for (const candidate of candidates) {
          if (requestRemaining <= 0) break;
          const available = remainingStock.get(candidate.donation.id) || 0;
          if (available <= 0) continue;
          const suggestedQuantity = Math.min(available, requestRemaining);
          const matchScore = Math.min(100, 60 + (PRIORITY_SCORE[request.priority] || 0) + candidate.location.score);
          matches.push({
            donationId: candidate.donation.id, donationItem: candidate.donation.item,
            donor: candidate.donation.donor, donationLocation: candidate.donation.location,
            availableQuantity: available, shelterRequestId: request.id, shelter: request.shelter,
            shelterLocation: request.location, requestedItem: request.item,
            shelterPriority: request.priority, remainingRequirement: requestRemaining,
            suggestedQuantity, matchScore,
            reasons: ["Exact item match", `${request.priority} priority`, candidate.location.reason]
          });
          remainingStock.set(candidate.donation.id, available - suggestedQuantity);
          requestRemaining -= suggestedQuantity;
        }
      }
      return response(200, {
        success: true, count: matches.length, matches,
        message: matches.length ? "Matching recommendations generated. No inventory has been changed." : "No compatible available donations were found for open shelter requirements."
      });
    }

    // ATOMIC DONATION ALLOCATION
    if (method === "POST" && path === "/matches/allocate") {
      let body;
      try { body = parseBody(event); }
      catch { return response(400, { success: false, message: "Invalid JSON request body." }); }

      const donationId = String(body.donationId || "").trim();
      const shelterRequestId = String(body.shelterRequestId || "").trim();
      const quantity = Number(body.quantity);
      if (!donationId || !shelterRequestId || !Number.isSafeInteger(quantity) || quantity <= 0) {
        return response(400, { success: false, message: "Provide donationId, shelterRequestId and a positive whole-number quantity." });
      }

      const { donation, shelterRequest } = await getDonationAndShelter(donationId, shelterRequestId);
      if (!donation || !shelterRequest) return response(404, { success: false, message: "Donation or shelter request was not found." });

      const availableQuantity = Number(donation.quantity?.N || 0);
      const requestedTotal = Number(shelterRequest.quantity?.N || 0);
      const fulfilled = Number(shelterRequest.fulfilled?.N || 0);
      const remainingRequirement = Math.max(0, requestedTotal - fulfilled);
      const donationItem = donation.item?.S || "";
      const requestedItem = shelterRequest.item?.S || "";
      const donationStatus = donation.status?.S || "Available";

      if (normalizeItem(donationItem) !== normalizeItem(requestedItem)) return response(400, { success: false, message: "Donation item does not match the shelter requirement." });
      if (donationStatus !== "Available" || availableQuantity <= 0) return response(409, { success: false, message: "This donation has no available stock. Refresh the recommendations." });
      if (remainingRequirement <= 0) return response(409, { success: false, message: "This shelter requirement is already fully allocated." });
      if (quantity > availableQuantity) return response(400, { success: false, message: `Only ${availableQuantity} units are currently available in this donation.` });
      if (quantity > remainingRequirement) return response(400, { success: false, message: `The shelter needs only ${remainingRequirement} more units.` });

      const newDonationQuantity = availableQuantity - quantity;
      const newFulfilled = fulfilled + quantity;
      const allocatedQuantity = Number(donation.allocatedQuantity?.N || 0);
      const originalQuantity = Number(donation.originalQuantity?.N || (availableQuantity + allocatedQuantity));
      const allocationId = randomUUID();
      const allocatedAt = new Date().toISOString();
      const allocationItem = {
        pk: { S: "ALLOCATION" }, sk: { S: `ALLOCATION#${allocationId}` }, id: { S: allocationId },
        donationId: { S: donationId }, shelterRequestId: { S: shelterRequestId },
        item: { S: donationItem }, donor: { S: donation.donor?.S || "" },
        shelter: { S: shelterRequest.shelter?.S || "" }, location: { S: shelterRequest.location?.S || "" },
        quantity: { N: String(quantity) }, priority: { S: shelterRequest.priority?.S || "Normal" },
        status: { S: "Allocated" }, allocatedAt: { S: allocatedAt }
      };

      try {
        await dynamodb.send(new TransactWriteItemsCommand({
          TransactItems: [
            { Update: {
              TableName: TABLE_NAME,
              Key: { pk: { S: "DONATION" }, sk: { S: `DONATION#${donationId}` } },
              UpdateExpression: "SET #quantity = :newQuantity, #originalQuantity = if_not_exists(#originalQuantity, :originalQuantity), #allocatedQuantity = if_not_exists(#allocatedQuantity, :zero) + :amount",
              ConditionExpression: "#quantity = :expectedQuantity AND #status = :available AND #item = :item",
              ExpressionAttributeNames: { "#quantity": "quantity", "#originalQuantity": "originalQuantity", "#allocatedQuantity": "allocatedQuantity", "#status": "status", "#item": "item" },
              ExpressionAttributeValues: { ":newQuantity": { N: String(newDonationQuantity) }, ":expectedQuantity": { N: String(availableQuantity) }, ":originalQuantity": { N: String(originalQuantity) }, ":zero": { N: "0" }, ":amount": { N: String(quantity) }, ":available": { S: "Available" }, ":item": { S: donationItem } }
            }},
            { Update: {
              TableName: TABLE_NAME,
              Key: { pk: { S: "SHELTER" }, sk: { S: `REQUEST#${shelterRequestId}` } },
              UpdateExpression: "SET #fulfilled = :newFulfilled",
              ConditionExpression: "#fulfilled = :expectedFulfilled AND #quantity = :expectedQuantity AND #item = :item AND #status = :open",
              ExpressionAttributeNames: { "#fulfilled": "fulfilled", "#quantity": "quantity", "#item": "item", "#status": "status" },
              ExpressionAttributeValues: { ":newFulfilled": { N: String(newFulfilled) }, ":expectedFulfilled": { N: String(fulfilled) }, ":expectedQuantity": { N: String(requestedTotal) }, ":item": { S: requestedItem }, ":open": { S: "Open" } }
            }},
            { Put: {
              TableName: TABLE_NAME, Item: allocationItem,
              ConditionExpression: "attribute_not_exists(pk) AND attribute_not_exists(sk)"
            }}
          ]
        }));
      } catch (error) {
        if (isTransactionConflict(error)) return response(409, { success: false, message: "The donation or shelter request changed during allocation. Refresh recommendations and try again." });
        throw error;
      }

      return response(201, {
        success: true,
        message: "Donation allocated successfully. Inventory and shelter fulfilment were updated together.",
        allocation: {
          id: allocationId, donationId, shelterRequestId, item: donationItem,
          shelter: shelterRequest.shelter?.S, quantity,
          remainingDonationQuantity: newDonationQuantity,
          fulfilledQuantity: newFulfilled,
          remainingShelterRequirement: requestedTotal - newFulfilled,
          status: "Allocated", allocatedAt
        }
      });
    }

    // LIST ALLOCATIONS (used to create delivery assignments)
    if (method === "GET" && path === "/allocations") {
      const allocations = (await queryPartition("ALLOCATION")).map(mapAllocation);
      return response(200, { success: true, count: allocations.length, allocations });
    }

    // LIST DELIVERIES
    if (method === "GET" && path === "/deliveries") {
      const deliveries = (await queryPartition("DELIVERY")).map(mapDelivery);
      return response(200, { success: true, count: deliveries.length, deliveries });
    }

    // ASSIGN AN ALLOCATION TO A VOLUNTEER
    if (method === "POST" && path === "/deliveries") {
      let body;
      try { body = parseBody(event); }
      catch { return response(400, { success: false, message: "Invalid JSON request body." }); }

      const allocationId = String(body.allocationId || "").trim();
      const volunteerName = String(body.volunteerName || "").trim();
      if (!allocationId || !volunteerName) {
        return response(400, { success: false, message: "Provide allocationId and volunteerName." });
      }

      const allocation = await getItem("ALLOCATION", `ALLOCATION#${allocationId}`);
      if (!allocation) return response(404, { success: false, message: "Allocation was not found." });
      if (allocation.status?.S !== "Allocated") {
        return response(409, { success: false, message: `This allocation cannot be assigned because its current status is ${allocation.status?.S || "Unknown"}.` });
      }

      const deliveryId = randomUUID();
      const now = new Date().toISOString();
      const deliveryItem = {
        pk: { S: "DELIVERY" }, sk: { S: `DELIVERY#${deliveryId}` }, id: { S: deliveryId },
        allocationId: { S: allocationId }, donationId: { S: allocation.donationId?.S || "" },
        shelterRequestId: { S: allocation.shelterRequestId?.S || "" },
        item: { S: allocation.item?.S || "" }, donor: { S: allocation.donor?.S || "" },
        shelter: { S: allocation.shelter?.S || "" }, location: { S: allocation.location?.S || "" },
        quantity: { N: allocation.quantity?.N || "0" }, volunteerName: { S: volunteerName },
        status: { S: "Assigned" }, assignedAt: { S: now }, updatedAt: { S: now }
      };

      try {
        await dynamodb.send(new TransactWriteItemsCommand({
          TransactItems: [
            { Update: {
              TableName: TABLE_NAME,
              Key: { pk: { S: "ALLOCATION" }, sk: { S: `ALLOCATION#${allocationId}` } },
              UpdateExpression: "SET #status = :assigned",
              ConditionExpression: "#status = :allocated",
              ExpressionAttributeNames: { "#status": "status" },
              ExpressionAttributeValues: { ":assigned": { S: "Assigned" }, ":allocated": { S: "Allocated" } }
            }},
            { Put: {
              TableName: TABLE_NAME, Item: deliveryItem,
              ConditionExpression: "attribute_not_exists(pk) AND attribute_not_exists(sk)"
            }}
          ]
        }));
      } catch (error) {
        if (isTransactionConflict(error)) return response(409, { success: false, message: "This allocation has already been assigned or changed. Refresh allocations and try again." });
        throw error;
      }

      return response(201, {
        success: true,
        message: "Volunteer assigned successfully. Delivery is ready for pickup.",
        delivery: mapDelivery(deliveryItem)
      });
    }

    // ADVANCE DELIVERY STATUS: Assigned -> Picked Up -> Delivered
    if (method === "POST" && path === "/deliveries/update") {
      let body;
      try { body = parseBody(event); }
      catch { return response(400, { success: false, message: "Invalid JSON request body." }); }

      const deliveryId = String(body.deliveryId || "").trim();
      const nextStatus = String(body.status || "").trim();
      if (!deliveryId || !["Picked Up", "Delivered"].includes(nextStatus)) {
        return response(400, { success: false, message: "Provide deliveryId and status: Picked Up or Delivered." });
      }

      const delivery = await getItem("DELIVERY", `DELIVERY#${deliveryId}`);
      if (!delivery) return response(404, { success: false, message: "Delivery was not found." });

      const currentStatus = delivery.status?.S || "";
      const allocationId = delivery.allocationId?.S || "";
      const shelterRequestId = delivery.shelterRequestId?.S || "";
      const quantity = Number(delivery.quantity?.N || 0);
      const now = new Date().toISOString();

      if (nextStatus === "Picked Up" && currentStatus !== "Assigned") {
        return response(409, { success: false, message: `Cannot mark this delivery as picked up from its current status: ${currentStatus}.` });
      }
      if (nextStatus === "Delivered" && currentStatus !== "Picked Up") {
        return response(409, { success: false, message: "A delivery must be picked up before it can be marked delivered." });
      }

      const deliveryUpdate = {
        Update: {
          TableName: TABLE_NAME,
          Key: { pk: { S: "DELIVERY" }, sk: { S: `DELIVERY#${deliveryId}` } },
          UpdateExpression: nextStatus === "Picked Up"
            ? "SET #status = :nextStatus, #pickedUpAt = :now, #updatedAt = :now"
            : "SET #status = :nextStatus, #deliveredAt = :now, #updatedAt = :now",
          ConditionExpression: "#status = :currentStatus",
          ExpressionAttributeNames: {
            "#status": "status",
            ...(nextStatus === "Picked Up" ? { "#pickedUpAt": "pickedUpAt" } : { "#deliveredAt": "deliveredAt" }),
            "#updatedAt": "updatedAt"
          },
          ExpressionAttributeValues: {
            ":nextStatus": { S: nextStatus },
            ":currentStatus": { S: currentStatus },
            ":now": { S: now }
          }
        }
      };

      const allocationUpdate = {
        Update: {
          TableName: TABLE_NAME,
          Key: { pk: { S: "ALLOCATION" }, sk: { S: `ALLOCATION#${allocationId}` } },
          UpdateExpression: "SET #status = :nextStatus",
          ConditionExpression: "#status = :currentAllocationStatus",
          ExpressionAttributeNames: { "#status": "status" },
          ExpressionAttributeValues: {
            ":nextStatus": { S: nextStatus },
            ":currentAllocationStatus": { S: currentStatus === "Assigned" ? "Assigned" : "Picked Up" }
          }
        }
      };

      const transactItems = [deliveryUpdate, allocationUpdate];

      if (nextStatus === "Delivered") {
        const shelterRequest = await getItem("SHELTER", `REQUEST#${shelterRequestId}`);
        if (!shelterRequest) return response(404, { success: false, message: "Related shelter request was not found." });
        const shelterTotal = Number(shelterRequest.quantity?.N || 0);
        const currentDelivered = Number(shelterRequest.deliveredQuantity?.N || 0);
        if (quantity <= 0 || currentDelivered + quantity > shelterTotal) {
          return response(409, { success: false, message: "Delivery quantity would exceed the shelter's total requirement." });
        }

        transactItems.push({ Update: {
          TableName: TABLE_NAME,
          Key: { pk: { S: "SHELTER" }, sk: { S: `REQUEST#${shelterRequestId}` } },
          UpdateExpression: "SET #delivered = if_not_exists(#delivered, :zero) + :amount",
          ConditionExpression: "#quantity = :expectedTotal AND (attribute_not_exists(#delivered) OR #delivered <= :maxBeforeDelivery)",
          ExpressionAttributeNames: { "#delivered": "deliveredQuantity", "#quantity": "quantity" },
          ExpressionAttributeValues: {
            ":zero": { N: "0" },
            ":amount": { N: String(quantity) },
            ":expectedTotal": { N: String(shelterTotal) },
            ":maxBeforeDelivery": { N: String(shelterTotal - quantity) }
          }
        }});
      }

      try {
        await dynamodb.send(new TransactWriteItemsCommand({ TransactItems: transactItems }));
      } catch (error) {
        if (isTransactionConflict(error)) return response(409, { success: false, message: "The delivery or allocation changed at the same time. Refresh the delivery and try again." });
        throw error;
      }

      return response(200, {
        success: true,
        message: nextStatus === "Picked Up"
          ? "Pickup confirmed successfully."
          : "Delivery completed successfully. Shelter delivered quantity has been updated.",
        delivery: {
          ...mapDelivery(delivery),
          status: nextStatus,
          ...(nextStatus === "Picked Up" ? { pickedUpAt: now } : { deliveredAt: now }),
          updatedAt: now
        }
      });
    }

    // REAL IMPACT SUMMARY — calculated from persisted DynamoDB records
    if (method === "GET" && path === "/impact") {
      const [donationItems, shelterItems, allocationItems, deliveryItems] = await Promise.all([
        queryPartition("DONATION"),
        queryPartition("SHELTER"),
        queryPartition("ALLOCATION"),
        queryPartition("DELIVERY")
      ]);

      const donations = donationItems.map(mapDonation);
      const shelters = shelterItems.map(mapShelterRequest);
      const allocations = allocationItems.map(mapAllocation);
      const deliveries = deliveryItems.map(mapDelivery);

      const totalItemsDonated = donations.reduce(
        (sum, donation) => sum + Number(donation.originalQuantity || (donation.quantity + donation.allocatedQuantity) || 0), 0
      );
      const availableItems = donations.reduce(
        (sum, donation) => sum + Number(donation.quantity || 0), 0
      );
      const allocatedItems = shelters.reduce(
        (sum, shelter) => sum + Number(shelter.allocatedQuantity || 0), 0
      );
      const itemsDelivered = shelters.reduce(
        (sum, shelter) => sum + Number(shelter.deliveredQuantity || 0), 0
      );
      const totalItemsRequested = shelters.reduce(
        (sum, shelter) => sum + Number(shelter.quantity || 0), 0
      );
      const itemsStillNeeded = shelters.reduce(
        (sum, shelter) => sum + Number(shelter.remaining || 0), 0
      );

      const completedDeliveries = deliveries.filter(delivery => delivery.status === "Delivered");
      const activeDeliveries = deliveries.filter(delivery => ["Assigned", "Picked Up"].includes(delivery.status));
      const activeVolunteers = new Set(
        activeDeliveries.map(delivery => String(delivery.volunteerName || "").trim()).filter(Boolean)
      );
      const allocationsAwaitingAssignment = allocations.filter(
        allocation => allocation.status === "Allocated"
      );
      const pendingDeliveryItems = allocations
        .filter(allocation => allocation.status !== "Delivered")
        .reduce((sum, allocation) => sum + Number(allocation.quantity || 0), 0);

      const donationGroups = new Map();
      for (const donation of donations) {
        const itemName = donation.item || "Unspecified item";
        const group = donationGroups.get(itemName) || {
          item: itemName,
          donationRecords: 0,
          donatedQuantity: 0,
          availableQuantity: 0,
          allocatedQuantity: 0
        };
        group.donationRecords += 1;
        group.donatedQuantity += Number(donation.originalQuantity || (donation.quantity + donation.allocatedQuantity) || 0);
        group.availableQuantity += Number(donation.quantity || 0);
        group.allocatedQuantity += Number(donation.allocatedQuantity || 0);
        donationGroups.set(itemName, group);
      }

      const shelterBreakdown = shelters.map(shelter => ({
        id: shelter.id,
        shelter: shelter.shelter,
        location: shelter.location,
        item: shelter.item,
        priority: shelter.priority,
        status: shelter.status,
        requestedQuantity: Number(shelter.quantity || 0),
        allocatedQuantity: Number(shelter.allocatedQuantity || 0),
        deliveredQuantity: Number(shelter.deliveredQuantity || 0),
        remainingQuantity: Number(shelter.remaining || 0)
      })).sort((a, b) => {
        const rank = { Critical: 1, High: 2, Medium: 3, Normal: 4 };
        return (rank[a.priority] || 5) - (rank[b.priority] || 5);
      });

      const priorityCounts = { Critical: 0, High: 0, Medium: 0, Normal: 0 };
      for (const shelter of shelters) {
        const priority = shelter.priority || "Normal";
        priorityCounts[priority] = (priorityCounts[priority] || 0) + 1;
      }

      const percent = (numerator, denominator) => denominator > 0
        ? Math.round((numerator / denominator) * 1000) / 10
        : 0;

      const metrics = {
        totalDonationRecords: donations.length,
        totalItemsDonated,
        availableItems,
        allocatedItems,
        itemsDelivered,
        pendingDeliveryItems,
        totalShelterRequests: shelters.length,
        partnerShelters: new Set(shelters.map(shelter => String(shelter.shelter || "").trim()).filter(Boolean)).size,
        totalItemsRequested,
        itemsStillNeeded,
        totalAllocations: allocations.length,
        allocationsAwaitingAssignment: allocationsAwaitingAssignment.length,
        activeDeliveries: activeDeliveries.length,
        completedDeliveries: completedDeliveries.length,
        activeVolunteers: activeVolunteers.size,
        allocationCoveragePercent: percent(allocatedItems, totalItemsRequested),
        deliveryCompletionPercent: percent(itemsDelivered, allocatedItems),
        deliveredVsRequestedPercent: percent(itemsDelivered, totalItemsRequested)
      };

      const recentDeliveries = [...deliveries]
        .sort((a, b) => String(b.updatedAt || b.assignedAt || "").localeCompare(String(a.updatedAt || a.assignedAt || "")))
        .slice(0, 5);

      return response(200, {
        success: true,
        dataSource: "Amazon DynamoDB",
        generatedAt: new Date().toISOString(),
        metrics,
        donationBreakdown: [...donationGroups.values()].sort((a, b) => a.item.localeCompare(b.item)),
        shelterBreakdown,
        priorityCounts,
        recentDeliveries
      });
    }

    return response(404, { success: false, message: "Endpoint not found." });

  } catch (error) {
    console.error("WarmRoute API error:", error);
    return response(500, {
      success: false,
      message: "An internal server error occurred. Check the Lambda CloudWatch logs for details."
    });
  }
};