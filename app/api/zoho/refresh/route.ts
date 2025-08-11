import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { refreshZohoToken } from '@/lib/zoho'

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const zohoAuth = await prisma.zohoAuth.findUnique({
      where: { userId: session.user.id }
    })

    if (!zohoAuth) {
      return NextResponse.json({ error: 'No Zoho auth found' }, { status: 404 })
    }

    // Refresh the token
    const tokenData = await refreshZohoToken(zohoAuth.refreshToken)
    
    // Calculate new expiry time
    const expiresAt = new Date(Date.now() + (tokenData.expires_in * 1000))

    // Update the stored tokens
    await prisma.zohoAuth.update({
      where: { userId: session.user.id },
      data: {
        accessToken: tokenData.access_token,
        expiresAt,
        // Note: refresh token might not be returned, keep the old one if not provided
        ...(tokenData.refresh_token && { refreshToken: tokenData.refresh_token }),
      },
    })

    return NextResponse.json({ 
      success: true,
      expiresAt: expiresAt.toISOString()
    })

  } catch (error) {
    console.error('Token refresh error:', error)
    return NextResponse.json(
      { error: 'Failed to refresh token' },
      { status: 500 }
    )
  }
}