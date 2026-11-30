const { GoogleGenAI } = require("@google/genai");

// =====================================================
// GEMINI CONFIGURATION
// =====================================================

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

// You can change this later from .env
// Prefer fast, current vision-capable Flash models for low latency.
const RETIRED_MODELS = new Set([
    "gemini-1.5-flash",
    "gemini-1.5-pro",
    "gemini-2.0-flash",
    "gemini-2.0-flash-lite",
    "gemini-2.5-flash"
]);

const configuredModel = process.env.GEMINI_VISION_MODEL;
const GEMINI_VISION_MODEL =
    configuredModel && !RETIRED_MODELS.has(configuredModel)
        ? configuredModel
        : "gemini-3.5-flash-lite";

if (!GEMINI_API_KEY) {
    console.error("❌ GEMINI_API_KEY is missing from .env");
} else {
    console.log("✅ Gemini API key loaded");
    console.log(
        "🔬 Gemini Vision Model:",
        GEMINI_VISION_MODEL
    );
}

const ai = new GoogleGenAI({
    apiKey: GEMINI_API_KEY,
});


// =====================================================
// RATE LIMIT / AVAILABILITY DETECTION
// =====================================================

function isRateLimitError(error) {

    if (
        error?.status === 429 ||
        error?.statusCode === 429
    ) {

        return true;

    }

    const message =
        String(error?.message || "").toLowerCase();

    return (
        message.includes("429") ||
        message.includes("quota") ||
        message.includes("rate limit") ||
        message.includes("too many requests") ||
        message.includes("limit reached")
    );

}

function isAvailabilityError(error) {

    if (
        error?.status === 503 ||
        error?.statusCode === 503
    ) {

        return true;

    }

    const message =
        String(error?.message || "").toLowerCase();

    return (
        message.includes("503") ||
        message.includes("unavailable") ||
        message.includes("high demand") ||
        message.includes("overloaded") ||
        message.includes("try again later")
    );

}


// =====================================================
// MODEL FALLBACK CHAIN
// =====================================================

const FALLBACK_MODELS = [
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
    "gemini-flash-latest",
    "gemini-3.8-flash"
];

function buildModelChain() {

    const chain = [GEMINI_VISION_MODEL];

    for (const model of FALLBACK_MODELS) {

        if (!chain.includes(model)) {

            chain.push(model);

        }

    }

    return chain;

}


// =====================================================
// CROP IMAGE DIAGNOSIS
// =====================================================

async function analyzeCropImage(file) {

    try {

        console.log("");
        console.log("======================================");
        console.log("🔬 GROWELL VISION");
        console.log("======================================");


        // -------------------------------------------------
        // CHECK API KEY
        // -------------------------------------------------

        if (!GEMINI_API_KEY) {

            throw new Error(
                "Gemini API key is missing. Add GEMINI_API_KEY to your server .env file."
            );

        }


        // -------------------------------------------------
        // CHECK IMAGE
        // -------------------------------------------------

        if (!file) {

            throw new Error(
                "No crop image was received."
            );

        }

        if (!file.buffer) {

            throw new Error(
                "Crop image data is missing."
            );

        }

        if (!file.mimetype) {

            throw new Error(
                "Crop image type is missing."
            );

        }


        // -------------------------------------------------
        // ALLOWED IMAGE TYPES
        // -------------------------------------------------

        const allowedTypes = [
            "image/jpeg",
            "image/jpg",
            "image/png",
            "image/webp"
        ];

        if (!allowedTypes.includes(file.mimetype)) {

            throw new Error(
                "Please upload a JPG, PNG or WebP crop image."
            );

        }


        // -------------------------------------------------
        // IMAGE SIZE CHECK
        // -------------------------------------------------

        const maxSize =
            10 * 1024 * 1024;

        if (file.buffer.length > maxSize) {

            throw new Error(
                "Image is too large. Please upload an image smaller than 10 MB."
            );

        }


        console.log(
            "📷 Image type:",
            file.mimetype
        );

        console.log(
            "📦 Image size:",
            Math.round(
                file.buffer.length / 1024
            ),
            "KB"
        );


        // -------------------------------------------------
        // CONVERT IMAGE TO BASE64
        // -------------------------------------------------

        const imageBase64 =
            file.buffer.toString("base64");


        // =================================================
        // AGRICULTURAL VISION PROMPT
        // =================================================

        const prompt = `
You are GroWell Vision — India's specialist agricultural plant pathologist & entomologist (ICAR/KVK standards).
Examine the crop image carefully. Give a fast, precise, clinical Indian-agriculture diagnosis. Never guess blindly; if unclear, state why.

Return ONLY valid JSON with these exact keys (be sharp, specific, and concise — 2–4 crisp sentences or bulleted items per field):
{
  "crop": "Common name (Scientific name). Example: Tomato (Solanum lycopersicum)",
  "disease": "Primary disease/pest/deficiency (Scientific name). Prefix 'Suspected ' if uncertain.",
  "confidence": "Percentage (never 100%) + 1-line visual reason.",
  "severity": "Low | Moderate | High | Critical — estimated % leaf area affected & spread risk.",
  "symptoms": "Key visible lesions, colors, margins, halos, insect/fungal signs, and canopy distribution.",
  "cause": "Causal pathogen/pest/deficiency, spread vector, and favoring weather (temp/humidity/season).",
  "organicTreatment": "3–4 exact organic/biocontrol actions with Indian doses (e.g., Trichoderma viride 4g/L, Neem oil 1500ppm @ 3ml/L, Pseudomonas fluorescens 10g/L) + cultural/water fix.",
  "chemicalTreatment": "2–3 CIBRC-registered Indian active ingredients with exact spray dose (ml/L or g/L), FRAC/IRAC group, PHI, and label/KVK safety note.",
  "prevention": "4–5 preventive steps: 2 ICAR/SAU resistant varieties, seed treatment, crop rotation, spacing/drainage, and ETL scouting.",
  "recommendation": "1. IMMEDIATE (0–24h): exact action today.\n2. THIS WEEK: spray/treatment timing & per-acre water volume (150–200L/acre).\n3. MONITOR (7–14 days): recovery signs.\n4. ECONOMIC IMPACT: estimated yield loss % & ₹/acre risk vs treatment cost."
}
`;


        console.log(
            "🚀 Sending crop image to Gemini..."
        );


        // =================================================
        // GEMINI REQUEST (WITH MODEL FALLBACK + RETRY)
        // =================================================

        const modelChain = buildModelChain();

        let response;
        let lastError = null;

        for (const model of modelChain) {

            console.log(
                `📡 Trying Gemini model: ${model}`
            );

            for (let attempt = 1; attempt <= 2; attempt++) {

                try {

                    response =
                        await ai.models.generateContent({

                            model,

                            contents: [

                                {

                                    role: "user",

                                    parts: [

                                        {
                                            text: prompt
                                        },

                                        {

                                            inlineData: {

                                                mimeType:
                                                    file.mimetype,

                                                data:
                                                    imageBase64

                                            }

                                        }

                                    ]

                                }

                            ],

                            config: {
                                responseMimeType: "application/json",
                                temperature: 0.15,
                                maxOutputTokens: 1100,
                                ...(model.includes("lite")
                                    ? {}
                                    : { thinkingConfig: { thinkingBudget: 0 } })
                            }

                        });

                    lastError = null;

                    console.log(
                        `✅ Gemini model ${model} succeeded`
                    );

                    break;

                }

                catch (requestError) {

                    lastError = requestError;

                    const temporary =
                        isRateLimitError(requestError) ||
                        isAvailabilityError(requestError);

                    console.warn(
                        `⚠️ Gemini model ${model} attempt ${attempt} failed:`,
                        requestError?.message
                    );

                    // Temporary overload/rate limit:
                    // wait briefly and retry the same model,
                    // then move to the next model.
                    if (
                        attempt === 1 &&
                        temporary
                    ) {

                        console.log(
                            "⏳ Waiting 2 seconds before retrying..."
                        );

                        await new Promise(
                            resolve => setTimeout(resolve, 2000)
                        );

                        continue;

                    }

                    console.log(
                        `➡️ Moving to next Gemini model...`
                    );

                    break;

                }

            }

            if (response) {

                break;

            }

        }

        if (!response) {

            if (
                lastError &&
                isRateLimitError(lastError)
            ) {

                const rateError = new Error(
                    "Crop diagnosis is temporarily busy. The AI service has reached its request limit (429). Please wait a minute and try again."
                );

                rateError.status = 429;

                throw rateError;

            }

            if (
                lastError &&
                isAvailabilityError(lastError)
            ) {

                const unavailableError = new Error(
                    "Crop diagnosis is temporarily unavailable. The AI model is experiencing high demand. Please wait a moment and try again."
                );

                unavailableError.status = 503;

                throw unavailableError;

            }

            throw new Error(
                lastError?.message ||
                "All Gemini models failed to analyze the crop image."
            );

        }


        // =================================================
        // GET RESPONSE TEXT
        // =================================================

        let text =
            response?.text;


        if (!text) {

            throw new Error(
                "Gemini returned an empty diagnosis."
            );

        }


        text =
            text
                .trim();


        console.log(
            "✅ Gemini response received"
        );


        // =================================================
        // CLEAN MARKDOWN IF GEMINI ADDS IT
        // =================================================

        const jsonMatch = text.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
            text = jsonMatch[0];
        } else if (text.startsWith("```")) {
            text = text
                .replace(/^```json\s*/i, "")
                .replace(/^```\s*/i, "")
                .replace(/\s*```$/i, "")
                .trim();
        }


        // =================================================
        // PARSE JSON
        // =================================================

        let result;

        try {

            result =
                JSON.parse(text);

        }

        catch (parseError) {

            console.error(
                "❌ Gemini returned invalid JSON:"
            );

            console.error(text);

            throw new Error(
                "Gemini returned an invalid diagnosis response."
            );

        }


        // =================================================
        // NORMALIZE RESULT
        // =================================================

        const diagnosis = {

            crop:
                result.crop ||
                "Unable to identify crop reliably from image.",

            disease:
                result.disease ||
                "No specific condition could be identified.",

            confidence:
                result.confidence ||
                "Not available",

            severity:
                result.severity ||
                "Not available",

            symptoms:
                result.symptoms ||
                "No clear symptoms could be determined from the image.",

            cause:
                result.cause ||
                "The cause could not be determined reliably from the image.",

            organicTreatment:
                result.organicTreatment ||
                "Further assessment is recommended before treatment.",

            chemicalTreatment:
                result.chemicalTreatment ||
                "Chemical treatment should only be considered after confirming the condition.",

            prevention:
                result.prevention ||
                "Maintain good field sanitation and regular crop monitoring.",

            recommendation:
                result.recommendation ||
                "Inspect the affected plant closely and seek local agricultural guidance if symptoms continue."

        };


        // =================================================
        // LOG RESULT
        // =================================================

        console.log("");
        console.log("🌱 CROP:", diagnosis.crop);
        console.log("🦠 CONDITION:", diagnosis.disease);
        console.log("📊 CONFIDENCE:", diagnosis.confidence);
        console.log("⚠️ SEVERITY:", diagnosis.severity);
        console.log("======================================");
        console.log("");


        return diagnosis;


    }

    catch (error) {

        console.error("");
        console.error(
            "❌ GROWELL VISION ERROR"
        );
        console.error(
            error?.message || error
        );
        console.error("");


        // Keep useful error message for diagnose route

        if (
            isRateLimitError(error)
        ) {

            const rateError = new Error(
                "Crop diagnosis is temporarily busy. The AI service has reached its request limit (429). Please wait a minute and try again."
            );

            rateError.status = 429;

            throw rateError;

        }


        if (
            error?.message?.includes(
                "not found"
            )
        ) {

            throw new Error(
                `Gemini Vision model "${GEMINI_VISION_MODEL}" is unavailable. Check GEMINI_VISION_MODEL in your .env file.`
            );

        }

        if (
            error?.status === 401 ||
            error?.status === 403
        ) {

            throw new Error(
                "Gemini API authentication failed. Check GEMINI_API_KEY in your .env file."
            );

        }


        throw new Error(
            error?.message ||
            "Failed to analyze crop image."
        );

    }

}


// =====================================================
// EXPORT
// =====================================================

module.exports = {
    analyzeCropImage
};