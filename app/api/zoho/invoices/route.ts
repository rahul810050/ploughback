import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { ZohoAPI, convertToZohoInvoiceFormat } from '@/lib/zoho'

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { receiptId, extractedData } = await request.json()

    if (!receiptId || !extractedData) {
      return NextResponse.json({ error: 'Missing required data' }, { status: 400 })
    }

    // Get Zoho auth
    const zohoAuth = await prisma.zohoAuth.findUnique({
      where: { userId: session.user.id }
    })

    if (!zohoAuth) {
      return NextResponse.json({ error: 'Zoho not connected' }, { status: 400 })
    }

    // Check if token is expired
    if (new Date() >= zohoAuth.expiresAt) {
      return NextResponse.json({ error: 'Zoho token expired' }, { status: 401 })
    }

    const zohoAPI = new ZohoAPI(zohoAuth.accessToken, zohoAuth.organizationId)
    
    // Get or create vendor/customer
    const contactId = await zohoAPI.getOrCreateContact({
      contact_name: extractedData.vendor_name || 'Unknown Vendor',
      contact_type: 'vendor',
      email: extractedData.vendor_email,
      phone: extractedData.vendor_phone,
      gst_no: extractedData.gst_no,
      gst_treatment: extractedData.gst_treatment || 'business_gst',
      place_of_supply: extractedData.place_of_supply || 'DL',
      tax_treatment: extractedData.tax_treatment || 'vat_registered',
    })

    // Convert to Zoho format and create invoice
    const zohoInvoiceData = convertToZohoInvoiceFormat(extractedData, contactId)
    const zohoResponse = await zohoAPI.createInvoice(zohoInvoiceData)

    // Update receipt with Zoho response
    await prisma.receipt.update({
      where: { id: receiptId },
      data: {
        // zohoResponse: zohoResponse,
        status: 'completed'
      }
    })

    return NextResponse.json({
      success: true,
      zohoResponse,
      invoiceId: zohoResponse.invoice?.invoice_id
    })

  } catch (error) {
    console.error('Zoho invoice creation error:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to create invoice' },
      { status: 500 }
    )
  }
}

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const page = parseInt(searchParams.get('page') || '1')
    const perPage = parseInt(searchParams.get('per_page') || '50')
    const status = searchParams.get('status')
    const customerId = searchParams.get('customer_id')

    // Get Zoho auth
    const zohoAuth = await prisma.zohoAuth.findUnique({
      where: { userId: session.user.id }
    })

    if (!zohoAuth) {
      return NextResponse.json({ error: 'Zoho not connected' }, { status: 400 })
    }

    // Check if token is expired
    if (new Date() >= zohoAuth.expiresAt) {
      return NextResponse.json({ error: 'Zoho token expired' }, { status: 401 })
    }

    const zohoAPI = new ZohoAPI(zohoAuth.accessToken, zohoAuth.organizationId)
    
    const params: any = {
      page,
      per_page: perPage,
    }

    if (status) params.status = status
    if (customerId) params.customer_id = customerId

    const invoices = await zohoAPI.listInvoices(params)

    return NextResponse.json(invoices)

  } catch (error) {
    console.error('Zoho invoices fetch error:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to fetch invoices' },
      { status: 500 }
    )
  }
}