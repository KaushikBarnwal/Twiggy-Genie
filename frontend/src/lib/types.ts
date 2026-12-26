export type Diet = "veg" | "jain" | "eggetarian" | "nonveg";

export type OrderStatus =
  | "PLACED"
  | "ACCEPTED"
  | "PREPARING"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "CANCELLED";

export const SUPPORTED_CITIES = [
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Hyderabad",
  "Pune",
  "Chennai",
] as const;

export const ALLERGEN_OPTIONS = [
  { id: "peanut", label: "Peanut" },
  { id: "tree_nut", label: "Tree Nut" },
  { id: "gluten", label: "Gluten" },
  { id: "dairy", label: "Dairy" },
  { id: "soy", label: "Soy" },
  { id: "egg", label: "Egg" },
  { id: "shellfish", label: "Shellfish" },
] as const;

export const DIET_OPTIONS: Array<{
  id: Diet;
  label: string;
  desc: string;
  dotColor: string;
}> = [
  {
    id: "veg",
    label: "Vegetarian",
    desc: "Strictly plant-based & dairy; no egg or meat.",
    dotColor: "bg-emerald-600",
  },
  {
    id: "jain",
    label: "Jain",
    desc: "Only Jain-friendly vegetarian dishes.",
    dotColor: "bg-green-700",
  },
  {
    id: "eggetarian",
    label: "Eggetarian",
    desc: "Vegetarian dishes plus egg; no meat or seafood.",
    dotColor: "bg-amber-500",
  },
  {
    id: "nonveg",
    label: "Non-Veg",
    desc: "All dishes allowed (allergens still blocked).",
    dotColor: "bg-rose-600",
  },
];

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  diet: Diet;
  allergens: string[];
  defaultBudget: number;
  isEvalUser: boolean;
  createdAt: string;
}

export interface CartItem {
  dish_id: string;
  name: string;
  veg_type: "veg" | "egg" | "nonveg";
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  unit_price: number;
  quantity: number;
  line_total: number;
  prep_minutes: number;
}

export interface CartView {
  cart_id: string;
  restaurant: {
    id: string;
    name: string;
    city: string;
    is_open: boolean;
    open_hours: string;
    eta_minutes: number;
    distance_km: number;
  } | null;
  items: CartItem[];
  item_count: number;
  total_amount: number;
  budget_warning: boolean;
  over_budget_by: number;
  requires_high_value_ack: boolean;
  cart_hash: string;
}

export interface OrderPreview {
  confirmation_id: string;
  cart_hash?: string;
  expires_at: string;
  ttl_seconds: number;
  restaurant: CartView["restaurant"];
  items: CartItem[];
  total_amount: number;
  delivery_address: string;
  eta_minutes: number;
  budget_warning: boolean;
  over_budget_by: number;
  requires_high_value_ack: boolean;
  high_value_threshold: number;
  message: string;
}

export interface OrderDetail {
  order_id: string;
  status: OrderStatus;
  timeline: OrderStatus[];
  cancellable: boolean;
  restaurant: {
    id: string;
    name: string;
    city: string;
    lat?: number;
    lng?: number;
  };
  delivery_location?: {
    lat: number;
    lng: number;
  } | null;
  items: Array<{
    dish_id: string;
    name: string;
    unit_price: number;
    quantity: number;
    line_total: number;
  }>;
  total_amount: number;
  eta_minutes: number;
  delivery_address: string;
  placed_at: string;
  updated_at: string;
  cancelled_at: string | null;
  delivered_at: string | null;
}

export interface ToolTraceItem {
  toolCallId: string;
  name: string;
  status: "running" | "success" | "blocked" | "error";
  latency_ms: number | null;
  error_code: string | null;
  input: unknown;
  output: unknown;
}

export interface TurnMetrics {
  ttft_ms: number | null;
  total_latency_ms: number;
  total_tool_calls: number;
  tokens_in: number;
  tokens_out: number;
  estimated_cost_usd: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  tools?: ToolTraceItem[];
  metrics?: TurnMetrics;
  preview?: OrderPreview;
  orderId?: string;
}
