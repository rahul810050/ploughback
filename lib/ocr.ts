import { createWorker } from 'tesseract.js'

export async function extractTextFromImage(imageBuffer: Buffer): Promise<string> {
  const worker = await createWorker('eng')
  
  try {
    const { data: { text } } = await worker.recognize(imageBuffer)
    await worker.terminate()
    return text.trim()
  } catch (error) {
    await worker.terminate()
    throw new Error('OCR processing failed')
  }
}