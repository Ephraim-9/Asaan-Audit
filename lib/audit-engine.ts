import { z } from "zod";

export const auditCategorySchema = z.enum(["AUTOMOTIVE", "CONSTRUCTION"]);
export type AuditCategory = z.infer<typeof auditCategorySchema>;

export const extractedBillItemSchema = z.object({
  label: z.string().min(1),
  quotedPrice: z.number().nonnegative(),
  quantity: z.number().positive().optional(),
  unit: z.string().optional(),
  notes: z.string().optional(),
});
export type ExtractedBillItem = z.infer<typeof extractedBillItemSchema>;

export const rateComparisonSchema = z.object({
  originalLabel: z.string(),
  decodedLabel: z.string(),
  matchedSlang: z.string().nullable(),
  referenceItem: z.string().nullable(),
  quotedPrice: z.number(),
  referenceMarketPrice: z.number().nullable(),
  difference: z.number().nullable(),
  potentialSavings: z.number(),
  status: z.enum(["OVERCHARGED", "FAIR", "UNDER_MARKET", "NO_REFERENCE"]),
});
export type RateComparison = z.infer<typeof rateComparisonSchema>;

export const verifyMarketRatesResultSchema = z.object({
  category: auditCategorySchema,
  comparisons: z.array(rateComparisonSchema),
  totalPotentialSavings: z.number(),
});
export type VerifyMarketRatesResult = z.infer<
  typeof verifyMarketRatesResultSchema
>;

export const verifyMarketRatesInputSchema = z.object({
  category: auditCategorySchema,
  items: z.array(extractedBillItemSchema).min(1),
});
export type VerifyMarketRatesInput = z.infer<typeof verifyMarketRatesInputSchema>;

const slangDictionary: Record<AuditCategory, Record<string, string>> = {
  AUTOMOTIVE: {
    goda: "CV Joint",
    chimta: "Control Arm",
    kharadiya: "Lathe Work",
    kamanian: "Leaf Springs",
  },
  CONSTRUCTION: {
    bori: "50kg Cement Bag",
    lanter: "Concrete Slab",
    sariya: "Steel Rebar",
    sutar: "1/8 inch diameter",
  },
};

const marketRates = {
  CONSTRUCTION: {
    Cement: 1200,
    Bricks: 16,
    Steel: 280,
  },
  AUTOMOTIVE: {
    Goda: 4500,
    Chimta: 3500,
    "Lathe Work": 1500,
  },
} as const;

const itemAliases: Record<
  AuditCategory,
  Record<keyof (typeof marketRates)[AuditCategory], string[]>
> = {
  AUTOMOTIVE: {
    Goda: ["goda", "cv joint", "cv", "joint"],
    Chimta: ["chimta", "control arm", "arm"],
    "Lathe Work": ["kharadiya", "lathe work", "lathe", "machining"],
  },
  CONSTRUCTION: {
    Cement: ["cement", "bori", "cement bag", "50kg cement bag"],
    Bricks: ["brick", "bricks", "eent", "eentain"],
    Steel: ["steel", "sariya", "rebar", "rod"],
  },
};

const sanitize = (value: string): string =>
  value.toLowerCase().replace(/[^a-z0-9\s]/g, " ");

export const decodeSlang = (
  category: AuditCategory,
  label: string,
): { decodedLabel: string; matchedSlang: string | null } => {
  const dictionary = slangDictionary[category];
  const sanitizedLabel = sanitize(label);

  for (const [slang, standardName] of Object.entries(dictionary)) {
    if (sanitizedLabel.includes(slang)) {
      return {
        decodedLabel: label.replace(new RegExp(slang, "gi"), standardName),
        matchedSlang: slang,
      };
    }
  }

  return { decodedLabel: label, matchedSlang: null };
};

const inferReferenceItem = (
  category: AuditCategory,
  label: string,
): { item: string; price: number } | null => {
  const normalizedLabel = sanitize(label);
  const aliasesByItem = itemAliases[category];
  const aliasEntries = Object.entries(aliasesByItem) as [string, string[]][];

  for (const [item, aliases] of aliasEntries) {
    if (aliases.some((alias) => normalizedLabel.includes(alias))) {
      return {
        item,
        price:
          marketRates[category][item as keyof (typeof marketRates)[AuditCategory]],
      };
    }
  }

  return null;
};

export const verifyMarketRates = (
  category: AuditCategory,
  items: ExtractedBillItem[],
): VerifyMarketRatesResult => {
  const comparisons = items.map((item) => {
    const slangDecoded = decodeSlang(category, item.label);
    const reference = inferReferenceItem(
      category,
      `${item.label} ${slangDecoded.decodedLabel}`,
    );
    const referenceMarketPrice = reference?.price ?? null;
    const difference =
      referenceMarketPrice === null ? null : item.quotedPrice - referenceMarketPrice;
    const potentialSavings = difference !== null && difference > 0 ? difference : 0;

    let status: RateComparison["status"] = "NO_REFERENCE";
    if (difference !== null) {
      if (difference > 0) {
        status = "OVERCHARGED";
      } else if (difference < 0) {
        status = "UNDER_MARKET";
      } else {
        status = "FAIR";
      }
    }

    return {
      originalLabel: item.label,
      decodedLabel: slangDecoded.decodedLabel,
      matchedSlang: slangDecoded.matchedSlang,
      referenceItem: reference?.item ?? null,
      quotedPrice: item.quotedPrice,
      referenceMarketPrice,
      difference,
      potentialSavings,
      status,
    } satisfies RateComparison;
  });

  const totalPotentialSavings = comparisons.reduce(
    (sum, item) => sum + item.potentialSavings,
    0,
  );

  return {
    category,
    comparisons,
    totalPotentialSavings,
  };
};
