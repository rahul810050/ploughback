import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const receipts = await prisma.receipt.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        fileName: true,
        fileUrl: true,
        vendorName: true,
        invoiceNumber: true,
        invoiceDate: true,
        dueDate: true,
        totalAmount: true,
        taxAmount: true,
        gstPercentage: true,
        vendorGstin: true,
        currency: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        items: true
      },
    })

    return NextResponse.json({
      receipts: receipts.map(receipt => ({
        ...receipt,
        createdAt: receipt.createdAt.toISOString(),
        updatedAt: receipt.updatedAt.toISOString(),
        invoiceDate: receipt.invoiceDate.toISOString(),
        dueDate: receipt.dueDate?.toISOString() || null,
      }))
    })

  } catch (error) {
    console.error('Receipts fetch error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch receipts' },
      { status: 500 }
    )
  }
}
