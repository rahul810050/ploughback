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
      take: 20, // Limit to recent 20
    })

    // Calculate stats
    const totalReceipts = receipts.length
    const totalAmount = receipts
      .filter(r => r.status === 'completed')
      .reduce((sum, r) => sum + r.totalAmount, 0)
    const completedReceipts = receipts.filter(r => r.status === 'completed').length
    const pendingReceipts = receipts.filter(r => r.status === 'processing').length

    const stats = {
      totalReceipts,
      totalAmount,
      completedReceipts,
      pendingReceipts
    }

    return NextResponse.json({
      receipts: receipts.map(receipt => ({
        id: receipt.id,
        fileName: receipt.fileName,
        vendorName: receipt.vendorName,
        invoiceNumber: receipt.invoiceNumber,
        totalAmount: receipt.totalAmount,
        currency: receipt.currency,
        status: receipt.status,
        createdAt: receipt.createdAt.toISOString(),
        invoiceDate: receipt.invoiceDate.toISOString(),
      })),
      stats
    })

  } catch (error) {
    console.error('Receipts fetch error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch receipts' },
      { status: 500 }
    )
  }
}