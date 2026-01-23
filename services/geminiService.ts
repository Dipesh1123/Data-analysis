import { GoogleGenAI, Type, Schema } from "@google/genai";
import { SPSSVariable, MeasureType, RoleType, AlignType, VariableType } from "../types";
import { v4 as uuidv4 } from 'uuid';

const apiKey = process.env.API_KEY || '';
const ai = new GoogleGenAI({ apiKey });

// Define the schema strictly matching the SPSS structure requirements
const valueLabelSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    value: { type: Type.STRING, description: "The coded value (e.g., '1')" },
    label: { type: Type.STRING, description: "The label for the value (e.g., 'Male')" }
  }
};

const spssVariableSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    name: { type: Type.STRING, description: "Short variable name, no spaces (e.g., 'gender')" },
    type: { type: Type.STRING, enum: Object.values(VariableType), description: "Data type" },
    width: { type: Type.INTEGER, description: "Column width" },
    decimals: { type: Type.INTEGER, description: "Number of decimal places" },
    label: { type: Type.STRING, description: "Full question text or label" },
    values: { type: Type.ARRAY, items: valueLabelSchema, description: "Value labels for categorical data" },
    missing: { type: Type.STRING, description: "Missing value codes (e.g. '999') or 'None'" },
    columns: { type: Type.INTEGER, description: "Display column width" },
    align: { type: Type.STRING, enum: Object.values(AlignType), description: "Text alignment" },
    measure: { type: Type.STRING, enum: Object.values(MeasureType), description: "Measurement level" },
    role: { type: Type.STRING, enum: Object.values(RoleType), description: "Role in analysis" }
  },
  required: ["name", "type", "label", "measure"]
};

const responseSchema: Schema = {
  type: Type.ARRAY,
  items: spssVariableSchema
};

export const parseDocumentToSchema = async (
  fileBase64: string, 
  mimeType: string
): Promise<SPSSVariable[]> => {
  
  // Using gemini-3-flash-preview
  const modelId = 'gemini-3-flash-preview';

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                data: fileBase64,
                mimeType: mimeType
              }
            },
            {
              text: `Analyze this document which contains a questionnaire or survey. 
              Extract all questions and map them to a strict SPSS Variable View structure.
              
              For each question found:
              1. Create a short 'name' (no spaces, snake_case or camelCase).
              2. Determine the 'type' (Numeric for most, String for open text).
              3. Set 'width' and 'decimals' appropriately.
              4. Use the full question text as the 'label'.
              5. If it is a multiple choice or Likert scale, populate the 'values' array.
              6. Determine 'measure' (Scale, Ordinal, Nominal).
              7. Set defaults for others if not obvious: Role=Input, Align=Right for numbers/Left for text.

              Return ONLY the JSON array.`
            }
          ]
        }
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: responseSchema,
        thinkingConfig: {
          thinkingBudget: 16000 // Adjusted thinking budget for Flash model
        }
      }
    });

    const rawData = JSON.parse(response.text || '[]');
    
    // Enrich with IDs for React rendering
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return rawData.map((item: any) => ({
      ...item,
      id: uuidv4(),
      values: item.values || [], // Ensure array
      missing: item.missing || 'None',
      columns: item.columns || 8,
      align: item.align || (item.type === 'String' ? 'Left' : 'Right'),
      role: item.role || 'Input'
    }));

  } catch (error) {
    console.error("Gemini Parsing Error:", error);
    throw new Error("Failed to analyze document. Please ensure the format is supported.");
  }
};