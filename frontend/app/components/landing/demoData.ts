import type { GraphNode, GraphEdge } from "@/app/lib/api";

export const DEMO_GRAPH_NODES: GraphNode[] = [
  {
    id: "file:src/auth/verify.ts",
    label: "src/auth/verify.ts",
    file_path: "src/auth/verify.ts",
    type: "file",
    language: "TypeScript",
    size_bytes: 4820,
    checksum: "sha256:8f41c2b9e30a41d7",
    symbols: [
      { name: "verifyJwt", type: "function" },
      { name: "SessionValidator", type: "class" },
      { name: "assertScope", type: "function" },
    ],
  },
  {
    id: "file:src/webhooks/stripe.ts",
    label: "src/webhooks/stripe.ts",
    file_path: "src/webhooks/stripe.ts",
    type: "file",
    language: "TypeScript",
    size_bytes: 6140,
    symbols: [
      { name: "verifyWebhookSignature", type: "function" },
      { name: "handleStripeEvent", type: "function" },
    ],
  },
  {
    id: "file:src/checkout/charge.ts",
    label: "src/checkout/charge.ts",
    file_path: "src/checkout/charge.ts",
    type: "file",
    language: "TypeScript",
    size_bytes: 7920,
    symbols: [
      { name: "settleInvoice", type: "function" },
      { name: "BillingEngine", type: "class" },
    ],
  },
  {
    id: "file:src/routes/billing.ts",
    label: "src/routes/billing.ts",
    file_path: "src/routes/billing.ts",
    type: "route",
    language: "TypeScript",
    size_bytes: 3840,
  },
  {
    id: "file:src/jobs/reconcile.ts",
    label: "src/jobs/reconcile.ts",
    file_path: "src/jobs/reconcile.ts",
    type: "file",
    language: "TypeScript",
    size_bytes: 5120,
  },
  {
    id: "class:SessionValidator",
    label: "SessionValidator",
    file_path: "src/auth/verify.ts",
    type: "class",
    language: "TypeScript",
    size_bytes: 2100,
    symbols: [
      { name: "validate", type: "method" },
      { name: "decodeClaims", type: "method" },
    ],
  },
  {
    id: "class:BillingEngine",
    label: "BillingEngine",
    file_path: "src/checkout/charge.ts",
    type: "class",
    language: "TypeScript",
    size_bytes: 3400,
  },
  {
    id: "fn:verifyWebhookSignature",
    label: "verifyWebhookSignature",
    file_path: "src/webhooks/stripe.ts",
    type: "function",
    language: "TypeScript",
    size_bytes: 980,
    signature: "export function verifyWebhookSignature(raw: Buffer, sig: string): Stripe.Event",
  },
  {
    id: "fn:settleInvoice",
    label: "settleInvoice",
    file_path: "src/checkout/charge.ts",
    type: "function",
    language: "TypeScript",
    size_bytes: 1640,
    signature: "export async function settleInvoice(data: InvoicePayload): Promise<LedgerEntry>",
  },
  {
    id: "fn:verifyJwt",
    label: "verifyJwt",
    file_path: "src/auth/verify.ts",
    type: "function",
    language: "TypeScript",
    size_bytes: 1210,
    signature: "export function verifyJwt(token: string): AuthClaims",
  },
  {
    id: "route:POST /webhooks/stripe",
    label: "POST /webhooks/stripe",
    file_path: "src/routes/billing.ts",
    type: "route",
    language: "TypeScript",
    size_bytes: 820,
  },
  {
    id: "file:src/ledger/commit.py",
    label: "src/ledger/commit.py",
    file_path: "src/ledger/commit.py",
    type: "file",
    language: "Python",
    size_bytes: 4320,
  },
];

export const DEMO_GRAPH_EDGES: GraphEdge[] = [
  { source: "route:POST /webhooks/stripe", target: "file:src/webhooks/stripe.ts", type: "CALLS" },
  { source: "file:src/webhooks/stripe.ts", target: "fn:verifyWebhookSignature", type: "CONTAINS" },
  { source: "fn:verifyWebhookSignature", target: "fn:settleInvoice", type: "CALLS" },
  { source: "file:src/webhooks/stripe.ts", target: "file:src/checkout/charge.ts", type: "IMPORTS" },
  { source: "file:src/checkout/charge.ts", target: "class:BillingEngine", type: "CONTAINS" },
  { source: "class:BillingEngine", target: "fn:settleInvoice", type: "HAS_METHOD" },
  { source: "file:src/checkout/charge.ts", target: "file:src/auth/verify.ts", type: "IMPORTS" },
  { source: "file:src/auth/verify.ts", target: "class:SessionValidator", type: "CONTAINS" },
  { source: "file:src/auth/verify.ts", target: "fn:verifyJwt", type: "CONTAINS" },
  { source: "file:src/routes/billing.ts", target: "fn:verifyJwt", type: "CALLS" },
  { source: "file:src/routes/billing.ts", target: "file:src/checkout/charge.ts", type: "IMPORTS" },
  { source: "file:src/jobs/reconcile.ts", target: "file:src/checkout/charge.ts", type: "IMPORTS" },
  { source: "file:src/jobs/reconcile.ts", target: "file:src/ledger/commit.py", type: "CALLS" },
  { source: "class:BillingEngine", target: "file:src/ledger/commit.py", type: "CALLS" },
];

export const DEMO_DIAGRAMS = {
  arch: `flowchart LR
    A["Stripe Webhook"] --> B["POST /webhooks/stripe"]
    B --> C["verifyWebhookSignature()"]
    C --> D["Inngest Retry Queue"]
    D --> E["settleInvoice()"]
    E --> F[("PostgreSQL Ledger")]`,
  flow: `flowchart LR
    A["Client Checkout"] --> B["verifyJwt()"]
    B -->|Valid| C["Create Session"]
    B -->|Invalid| X["401 Unauthorized"]
    C --> D["Stripe PaymentIntent"]
    D --> E["Settle Invoice"]`,
  data: `flowchart LR
    A["Shallow Clone"] --> B["Tree-sitter AST"]
    B --> C["Symbols & Calls"]
    C --> D[("JSONB Graph")]
    D --> E["BFS Context Window"]`,
};

export const DEMO_LANG_BREAKDOWN = [
  { name: "TypeScript", count: 95, pct: 64, color: "#3178C6" },
  { name: "Python", count: 31, pct: 21, color: "#3572A5" },
  { name: "SQL", count: 16, pct: 11, color: "#B45309" },
  { name: "Shell", count: 6, pct: 4, color: "#0F7A4D" },
];

export const DEMO_BLAST_MODULES = [
  "src/checkout/charge.ts",
  "src/webhooks/stripe.ts",
  "src/routes/billing.ts",
  "src/jobs/reconcile.ts",
  "src/ledger/commit.py",
  "src/emails/receipt.tsx",
];
