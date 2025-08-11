import { GoogleGenerativeAI } from '@google/generative-ai'

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!)

export async function extractInvoiceData(ocrText: string) {
  const model = genAI.getGenerativeModel({ model: 'gemini-pro' })

  const prompt = `
    You are an AI trained to extract structured data for Zoho Books from invoice text.
    
    Here is the raw invoice content:
    ${ocrText}
    
    Extract and return ONLY a valid JSON object with the following structure:
    {
      "vendor_name": "string",
      "invoice_number": "string", 
      "invoice_date": "YYYY-MM-DD",
      "due_date": "YYYY-MM-DD or null",
      "line_items": [
        {
          "description": "string",
          "quantity": number,
          "unit_price": number,
          "total": number
        }
      ],
      "total_amount": number,
      "tax_amount": number,
      "currency": "INR"
    }
    
    Important rules:
    - Return ONLY the JSON object, no additional text
    - Ensure all numbers are numeric values, not strings
    - If a field cannot be determined, use null
    - Dates must be in YYYY-MM-DD format
    - Extract GST/tax amounts separately from line items
  `

  try {
    const result = await model.generateContent(prompt)
    const response = await result.response
    const text = response.text().trim()
    
    // Remove any markdown formatting
    const cleanText = text.replace(/```json\n?|```\n?/g, '').trim()
    
    return JSON.parse(cleanText)
  } catch (error) {
    console.error('Gemini AI extraction error:', error)
    throw new Error('Failed to extract invoice data')
  }
}