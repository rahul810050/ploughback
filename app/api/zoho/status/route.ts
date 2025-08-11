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

    const zohoAuth = await prisma.zohoAuth.findUnique({
      where: { userId: session.user.id }
    })

    if (!zohoAuth) {
      return NextResponse.json({ connected: false })
    }

    // Check if token is expired
    const isExpired = new Date() >= zohoAuth.expiresAt
    
    return NextResponse.json({
      connected: !isExpired,
      organizationId: zohoAuth.organizationId,
      expiresAt: zohoAuth.expiresAt.toISOString(),
      organizationName: await getOrganizationName(zohoAuth.accessToken, zohoAuth.organizationId)
    })

  } catch (error) {
    console.error('Zoho status check error:', error)
    return NextResponse.json(
      { error: 'Failed to check status' },
      { status: 500 }
    )
  }
}

async function getOrganizationName(accessToken: string, organizationId: string): Promise<string> {
  try {
    const response = await fetch('https://www.zohoapis.in/books/v3/organizations', {
      headers: {
        'Authorization': `Zoho-oauthtoken ${accessToken}`,
      },
    })

    if (response.ok) {
      const data = await response.json()
      const org = data.organizations?.find((org: any) => org.organization_id === organizationId)
      return org?.name || 'Your Organization'
    }
  } catch (error) {
    console.error('Error fetching organization name:', error)
  }
  
  return 'Your Organization'
}