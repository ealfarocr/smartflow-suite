---
description: Deploy Firebase Firestore security rules
---

# Deploy Firestore Rules

To update security rules on the live server, run this command:

```bash
npm run deploy:rules
```

// turbo
firebase deploy --only firestore:rules
