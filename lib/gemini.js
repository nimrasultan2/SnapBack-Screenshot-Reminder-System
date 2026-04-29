import { GoogleGenerativeAI } from '@google/generative-ai'

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY)

export async function analyzeScreenshot(base64Image) {
  const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' })

  const prompt = `Analyze this screenshot and return a JSON object with exactly these fields:
  {
    "title": "short title describing what this screenshot is about",
    "summary": "2-3 sentence summary of the key information",
    "tags": ["tag1", "tag2", "tag3"],
    "raw_text": "all visible text in the screenshot"
  }
  Return only the JSON, no markdown, no backticks.`

  try {
    const result = await model.generateContent([
      prompt,
      { inlineData: { mimeType: 'image/png', data: base64Image } }
    ])
    const text = result.response.text()
    return JSON.parse(text)
  } catch (err) {
    // If Gemini fails, return empty analysis so upload still works
    console.warn('Gemini analysis failed, saving without AI:', err.message)
    return { title: '', summary: '', tags: [], raw_text: '' }
  }
}