# Make.com + Firebase Configuration Guide

## Overview
This guide explains how to configure Make.com to receive Hotmart purchases and create/revoke licenses in Firebase Firestore.

---

## Hotmart Products

| Plan | Price | Offer Code |
|------|-------|------------|
| Plan Pro - 1 usuario | $97 USD | `r7etdpet` |
| Plan TEAMS - Usuarios Ilimitados | $297 USD | `5e874y2o` |

---

## Scenario 1: CONEXION HOTMART (Sales)

### Structure:
```
[Hotmart Webhook] → [Router] → [HTTP PRO] → [Gmail PRO]
                           ↘ [HTTP TEAMS] → [Gmail TEAMS]
```

### Router Filters:

**PLAN PRO Filter:**
```
Condition: 1.data.purchase.offer.code
Operator: Text operators: Equal to
Value: r7etdpet
```

**PLAN TEAMS Filter:**
```
Condition: 1.data.purchase.offer.code
Operator: Text operators: Equal to
Value: 5e874y2o
```

### HTTP Module Configuration (PRO):

**URL:**
```
https://firestore.googleapis.com/v1/projects/smartflow-saas/databases/(default)/documents/licenses/{{1.data.purchase.transaction}}
```

**Method:** `PATCH`

**Headers:**
- `Content-Type: application/json`

**Body (JSON string):**
```json
{
  "fields": {
    "licenseKey": {"stringValue": "{{1.data.purchase.transaction}}"},
    "ownerEmail": {"stringValue": "{{1.data.buyer.email}}"},
    "ownerName": {"stringValue": "{{1.data.buyer.name}}"},
    "plan": {"stringValue": "PRO"},
    "maxUsers": {"integerValue": "1"},
    "status": {"stringValue": "ACTIVE"},
    "createdAt": {"stringValue": "{{now}}"},
    "maxDevices": {"integerValue": "3"},
    "source": {"stringValue": "hotmart"},
    "hotmartTransactionId": {"stringValue": "{{1.data.purchase.transaction}}"}
  }
}
```

### HTTP Module Configuration (TEAMS):

Same as PRO but with:
```json
"plan": {"stringValue": "TEAMS"},
"maxUsers": {"integerValue": "-1"}
```

---

## Scenario 2: Revocar Licencia (Refund)

### Structure:
```
[Hotmart Refund Webhook] → [HTTP PATCH]
```

### HTTP Module Configuration:

**URL:**
```
https://firestore.googleapis.com/v1/projects/smartflow-saas/databases/(default)/documents/licenses/{{2.data.purchase.transaction}}
```

**Method:** `PATCH`

**Body (JSON string):**
```json
{
  "fields": {
    "status": {"stringValue": "REVOKED"},
    "revokedAt": {"stringValue": "{{now}}"},
    "revokedReason": {"stringValue": "Hotmart Refund"}
  }
}
```

---

## Firebase Firestore Rules

The `licenses` collection must allow unauthenticated creation:

```javascript
match /licenses/{licenseId} {
  allow read: if true;
  allow create: if true;
  allow update, delete: if request.auth != null;
}
```

---

## License Status Values

| Status | Meaning |
|--------|---------|
| `ACTIVE` | Purchased, not yet activated by user |
| `USED` | Activated and in use by customer |
| `REVOKED` | Refunded or canceled |

---

## Important Fields in License Document

| Field | Type | Description |
|-------|------|-------------|
| `licenseKey` | string | Same as document ID (transaction ID) |
| `ownerEmail` | string | Buyer's email from Hotmart |
| `ownerName` | string | Buyer's name from Hotmart |
| `plan` | string | PRO or TEAMS |
| `maxUsers` | integer | 1 for PRO, -1 for unlimited (TEAMS) |
| `maxDevices` | integer | 3 |
| `status` | string | ACTIVE, USED, or REVOKED |
| `source` | string | "hotmart" - CRITICAL for dashboard metrics |
| `createdAt` | string | ISO timestamp |
| `activatedAt` | string | Set when user activates license |
| `revokedAt` | string | Set on refund |

---

## Troubleshooting

### Filter not passing
- Verify path: `1.data.purchase.offer.code` (not `1.data.offer.code`)
- Check offer codes match exactly

### HTTP 404 Not Found
- Ensure URL includes document ID: `/licenses/{{transaction}}`
- For refund: use `2.data.purchase.transaction` (module 2)

### HTTP 403 Forbidden
- Check Firestore rules allow `create: if true`

---

*Last updated: January 2, 2026*
