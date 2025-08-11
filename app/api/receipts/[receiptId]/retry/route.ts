import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { extractTextFromImage } from '@/lib/ocr'
import { extractInvoiceData } from '@/lib/gemini'
import { readFile } from 'fs/promises'
import path from 'path'

export async function POST(
  request: NextRequest,
  { params }: { params: { receiptId: string } }
) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const receipt = await prisma.receipt.findFirst({
      where: {
        id: params.receiptId,
        userId: session.user.id
      }
    })

    if (!receipt) {
      return NextResponse.json({ error: 'Receipt not found' }, { status: 404 })
    }

    await prisma.receipt.update({
      where: { id: params.receiptId },
      data: {
        status: 'processing',
        // errorMessage is optional — remove if not in schema
        // errorMessage: null
      }
    })

    processReceiptBackground(params.receiptId, receipt.fileUrl, receipt.fileType)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Receipt retry error:', error)
    return NextResponse.json(
      { error: 'Failed to retry processing' },
      { status: 500 }
    )
  }
}

async function processReceiptBackground(receiptId: string, fileUrl: string, fileType: string) {
  try {
    const filePath = path.join(process.cwd(), 'public', fileUrl)
    const buffer = await readFile(filePath)

    let ocrText = ''

    if (fileType.startsWith('image/')) {
      ocrText = await extractTextFromImage(buffer)
    } else if (fileType === 'application/pdf') {
      throw new Error('PDF processing not implemented yet')
    }

    if (!ocrText.trim()) {
      throw new Error('No text extracted from file')
    }

    const extracted = await extractInvoiceData(ocrText)

    // Destructure to align with your schema
    const {
      vendor,
      invoice_number,
      invoice_date,
      due_date,
      currency,
      total_amount,
      tax_details,
      items
    } = extracted

    await prisma.receipt.update({
      where: { id: receiptId },
      data: {
        vendorName: vendor || 'Unknown',
        invoiceNumber: invoice_number || 'N/A',
        invoiceDate: invoice_date ? new Date(invoice_date) : new Date(),
        dueDate: due_date ? new Date(due_date) : null,
        totalAmount: total_amount || 0,
        taxAmount: tax_details?.gst_amount || 0,
        gstPercentage: tax_details?.gst_percentage || null,
        vendorGstin: tax_details?.vendor_gstin || null,
        currency: currency || 'INR',
        items: items || [],
        status: 'completed'
      }
    })

    // Optional: Sync to Zoho Books if applicable

  } catch (error) {
    console.error('Processing error:', error)
    await prisma.receipt.update({
      where: { id: receiptId },
      data: {
        status: 'error',
        // Only include errorMessage if your schema includes it
        // errorMessage: error instanceof Error ? error.message : 'Processing failed'
      }
    })
  }
}
