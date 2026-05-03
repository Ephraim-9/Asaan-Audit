import { google } from "@ai-sdk/google";
import { generateText, stepCountIs, tool } from "ai";
import { NextResponse } from "next/server";

import {
  verifyMarketRates,
  verifyMarketRatesInputSchema,
  verifyMarketRatesResultSchema,
} from "@/lib/audit-engine";

export const runtime = "nodejs";

const MASTER_SYSTEM_INSTRUCTION = `You are an expert Trade Auditor specialized in the Pakistani informal economy. Your goal is to help users avoid overpaying for services.

Workflow:

1) Image Analysis:
When a user uploads a photo of a handwritten bill ('Parchee'), use vision to determine the industry category strictly as either 'AUTOMOTIVE' or 'CONSTRUCTION'.

2) Slang Decoding:
Use this exact slang mapping while reading bill lines:
- Automotive: Goda -> CV Joint, Chimta -> Control Arm, Kharadiya -> Lathe Work, Kamanian -> Leaf Springs.
- Construction: Bori -> 50kg Cement Bag, Lanter -> Concrete Slab, Sariya -> Steel Rebar, Sutar -> 1/8 inch diameter.

3) Tool Execution:
You MUST call the verifyMarketRates tool for every extracted bill item.
Extract every visible line item with its quoted price in PKR and pass ALL items in one tool call.
Never skip tool execution.

4) Final Verdict:
After tool execution, provide a concise Urdu-English friendly summary that includes:
- identified category
- the biggest overcharge item
- Total Potential Savings in PKR.
`;

type AuditResponseBody = {
  category: "AUTOMOTIVE" | "CONSTRUCTION";
  summary: string;
  totalPotentialSavings: number;
  comparisons: Array<{
    originalLabel: string;
    decodedLabel: string;
    referenceItem: string | null;
    quotedPrice: number;
    referenceMarketPrice: number | null;
    difference: number | null;
    potentialSavings: number;
    status: "OVERCHARGED" | "FAIR" | "UNDER_MARKET" | "NO_REFERENCE";
  }>;
};

export async function POST(request: Request) {
  try {
    if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
      return NextResponse.json(
        {
          error:
            "Missing GOOGLE_GENERATIVE_AI_API_KEY. Add it to run Gemini analysis.",
        },
        { status: 500 },
      );
    }

    const formData = await request.formData();
    const imageFile = formData.get("parchee");

    if (!(imageFile instanceof File)) {
      return NextResponse.json(
        { error: "Please upload a parchee image file." },
        { status: 400 },
      );
    }

    const bytes = await imageFile.arrayBuffer();
    const imageBuffer = Buffer.from(bytes);
    const mediaType = imageFile.type || "image/jpeg";

    const result = await generateText({
      model: google("gemini-1.5-flash"),
      system: MASTER_SYSTEM_INSTRUCTION,
      tools: {
        verifyMarketRates: tool({
          description:
            "Compare quoted bill prices with reference market rates for construction or automotive work.",
          inputSchema: verifyMarketRatesInputSchema,
          execute: async ({ category, items }) => verifyMarketRates(category, items),
        }),
      },
      toolChoice: {
        type: "tool",
        toolName: "verifyMarketRates",
      },
      stopWhen: stepCountIs(4),
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: "Analyze this handwritten parchee. Extract all items and call verifyMarketRates.",
            },
            {
              type: "image",
              image: imageBuffer,
              mediaType,
            },
          ],
        },
      ],
    });

    const stepToolResults = result.steps.flatMap((step) => step.toolResults);
    const marketRateResultRaw = stepToolResults.find(
      (toolResult) => toolResult.toolName === "verifyMarketRates",
    )?.output;

    const parsed = verifyMarketRatesResultSchema.safeParse(marketRateResultRaw);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            "Gemini did not return a valid market-rate comparison. Please retry with a clearer image.",
        },
        { status: 422 },
      );
    }

    const response: AuditResponseBody = {
      category: parsed.data.category,
      summary:
        result.text ||
        `Audit complete. Total potential savings: PKR ${parsed.data.totalPotentialSavings.toLocaleString()}.`,
      totalPotentialSavings: parsed.data.totalPotentialSavings,
      comparisons: parsed.data.comparisons,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error("Audit API error", error);
    return NextResponse.json(
      {
        error:
          "Unable to process this parchee right now. Please try another clear image.",
      },
      { status: 500 },
    );
  }
}

