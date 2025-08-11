import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { exchangeCodeForTokens } from '@/lib/zoho'
import { Prisma } from '@prisma/client'

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.redirect(new URL('/login', request.url))
    }

    const { searchParams } = new URL(request.url)
    console.log("url after accept",searchParams);
    const code = searchParams.get('code')
    console.log(code);
    const error = searchParams.get('error')
    const state = searchParams.get('state')

    if (error) {
      console.error('Zoho OAuth error:', error)
      return NextResponse.redirect(new URL('/connect-zoho?error=access_denied', request.url))
    }

    if (!code) {
      return NextResponse.redirect(new URL('/connect-zoho?error=no_code', request.url))
    }

    // Exchange code for tokens
    const tokenData = await exchangeCodeForTokens(
      code,
      process.env.ZOHO_CLIENT_ID!,
      process.env.ZOHO_CLIENT_SECRET!,
      `${process.env.NEXTAUTH_URL}/api/auth/zoho/callback`
    )

    // Get organization info
    const orgResponse = await fetch('https://www.zohoapis.in/books/v3/organizations', {
      headers: {
        'Authorization': `Zoho-oauthtoken ${tokenData.access_token}`,
      },
    })

    if (!orgResponse.ok) {
      throw new Error('Failed to fetch organizations')
    }

    const orgData = await orgResponse.json();
    console.log("org data",orgData)
    const defaultOrg = orgData.organizations?.find((org: any) => org.is_default_org) || orgData.organizations?.[0]

    if (!defaultOrg) {
      throw new Error('No organization found')
    }

    // Calculate expiry time (1 hour from now)
    const expiresAt = new Date(Date.now() + (tokenData.expires_in * 1000))

    // Save or update Zoho auth
    const zoho = await prisma.zohoAuth.upsert({
      where: { userId: session.user.id },
      update: {
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
        organizationId: defaultOrg.organization_id,
        expiresAt,
      },
      create: {
        userId: session.user.id,
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token,
        organizationId: defaultOrg.organization_id,
        expiresAt,
      },
    })

    // update org
    const org = await prisma.organization.upsert({
      where: {
        // Use the unique orgId for matching
        orgId: defaultOrg.organization_id,
      },
      update: {
        name: defaultOrg.name,
        contactName: defaultOrg.contact_name || null,
        contactEmail: defaultOrg.email || null,
        contactPhone: defaultOrg.phone || null,
        currencyCode: defaultOrg.currency_code || 'INR',
        isActive: defaultOrg.is_active ?? true,
      },
      create: {
        orgId: defaultOrg.organization_id,
        zohoId: defaultOrg.zoho_id, // if Zoho returns a different unique id, else same as orgId
        userId: session.user.id,
        name: defaultOrg.name,
        contactName: defaultOrg.contact_name || null,
        contactEmail: defaultOrg.email || null,
        contactPhone: defaultOrg.phone || null,
        currencyCode: defaultOrg.currency_code || 'INR',
        isActive: defaultOrg.is_active ?? true,
      },
    });

    // Get all customers from Zoho
    const customersResponse = await fetch(
      `https://www.zohoapis.in/books/v3/contacts?organization_id=${defaultOrg.organization_id}`,
      {
        headers: {
          'Authorization': `Zoho-oauthtoken ${tokenData.access_token}`,
        },
      }
    );

    if (!customersResponse.ok) {
      throw new Error('Failed to fetch customers');
    }

    const customersJson = await customersResponse.json();
    const customersList = customersJson.contacts || [];

// Loop and upsert customers
    for (const customerData of customersList) {
      await prisma.customer.upsert({
        where: {
          custoId: customerData.customer_id, // Zoho Customer ID
        },
        update: {
          name: customerData.display_name,
          companyName: customerData.company_name || null,
          email: customerData.email || null,
          phone: customerData.phone || null,
          billingAddress: customerData.billing_address
            ? {
                street: customerData.billing_address.street || '',
                city: customerData.billing_address.city || '',
                state: customerData.billing_address.state || '',
                zip: customerData.billing_address.zip || '',
                country: customerData.billing_address.country || '',
              }
            : Prisma.JsonNull,
          shippingAddress: customerData.shipping_address
            ? {
                street: customerData.shipping_address.street || '',
                city: customerData.shipping_address.city || '',
                state: customerData.shipping_address.state || '',
                zip: customerData.shipping_address.zip || '',
                country: customerData.shipping_address.country || '',
              }
            : Prisma.JsonNull,
        },
        create: {
          custoId: customerData.customer_id,
          zohoId: customerData.customer_id, // if different from custoId, store separately
          organizationId: org.id, // from upserted organization above
          userId: session.user.id,
          name: customerData.display_name,
          companyName: customerData.company_name || null,
          email: customerData.email || null,
          phone: customerData.phone || null,
          billingAddress: customerData.billing_address
            ? {
                street: customerData.billing_address.street || '',
                city: customerData.billing_address.city || '',
                state: customerData.billing_address.state || '',
                zip: customerData.billing_address.zip || '',
                country: customerData.billing_address.country || '',
              }
            : Prisma.JsonNull,
          shippingAddress: customerData.shipping_address
            ? {
                street: customerData.shipping_address.street || '',
                city: customerData.shipping_address.city || '',
                state: customerData.shipping_address.state || '',
                zip: customerData.shipping_address.zip || '',
                country: customerData.shipping_address.country || '',
              }
            : Prisma.JsonNull,
        },
      });
    }

    // Get all items from Zoho
    const itemsResponse = await fetch(
      `https://www.zohoapis.in/books/v3/items?organization_id=${defaultOrg.organization_id}`,
      {
        headers: {
          'Authorization': `Zoho-oauthtoken ${tokenData.access_token}`,
        },
      }
    );

    if (!itemsResponse.ok) {
      throw new Error('Failed to fetch items');
    }

    const itemsJson = await itemsResponse.json();
    const itemsList = itemsJson.items || [];

    // Loop through items and upsert into DB
    for (const itemData of itemsList) {
      await prisma.item.upsert({
        where: {
          itemId: itemData.item_id, // Zoho's unique Item ID
        },
        update: {
          name: itemData.name,
          description: itemData.description || null,
          rate: parseFloat(itemData.rate) || 0,
          taxPercentage: itemData.tax_percentage ? parseFloat(itemData.tax_percentage) : null,
          sku: itemData.sku || null,
          status: itemData.status || 'active',
        },
        create: {
          itemId: itemData.item_id,
          zohoId: itemData.item_id, // If Zoho doesn't have a separate ID, reuse item_id
          organizationId: org.id, // from upserted organization above
          userId: session.user.id,
          name: itemData.name,
          description: itemData.description || null,
          rate: parseFloat(itemData.rate) || 0,
          taxPercentage: itemData.tax_percentage ? parseFloat(itemData.tax_percentage) : null,
          sku: itemData.sku || null,
          status: itemData.status || 'active',
        },
      });
    }


    return NextResponse.redirect(new URL('/connect-zoho?success=true', request.url))

  } catch (error) {
    console.error('Zoho callback error:', error)
    return NextResponse.redirect(new URL('/connect-zoho?error=callback_failed', request.url))
  }
}