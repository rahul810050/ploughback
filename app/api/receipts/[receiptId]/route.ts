import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function GET(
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

    return NextResponse.json({
      receipt: {
        ...receipt,
        createdAt: receipt.createdAt.toISOString(),
        updatedAt: receipt.updatedAt.toISOString(),
        invoiceDate: receipt.invoiceDate.toISOString(),
        dueDate: receipt.dueDate?.toISOString(),
      }
    })

  } catch (error) {
    console.error('Receipt fetch error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch receipt' },
      { status: 500 }
    )
  }
}

export async function DELETE(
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

    await prisma.receipt.delete({
      where: { id: params.receiptId }
    })

    // TODO: Delete file from storage if needed

    return NextResponse.json({ success: true })

  } catch (error) {
    console.error('Receipt delete error:', error)
    return NextResponse.json(
      { error: 'Failed to delete receipt' },
      { status: 500 }
    )
  }
}