// app/api/zoho/connect/route.ts
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma"; // adjust path if needed
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth"; // adjust path if needed

const ZOHO_ACCOUNTS_BASE = "https://accounts.zoho.in"; // change if your account is different region

async function exchangeCodeForToken(code: string, redirectUri: string) {
  const params = new URLSearchParams();
  params.append("grant_type", "authorization_code");
  params.append("code", code);
  params.append("client_id", process.env.ZOHO_CLIENT_ID || "");
  params.append("client_secret", process.env.ZOHO_CLIENT_SECRET || "");
  params.append("redirect_uri", redirectUri);

  const res = await fetch(`${ZOHO_ACCOUNTS_BASE}/oauth/v2/token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
  });

  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Token exchange failed: ${res.status} ${txt}`);
  }

  return res.json();
}

async function fetchZohoApi(apiDomain: string, path: string, accessToken: string) {
  const url = `${apiDomain}${path}`;
  const res = await fetch(url, {
    headers: {
      Authorization: `Zoho-oauthtoken ${accessToken}`,
      "Content-Type": "application/json",
    },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Zoho API error ${res.status} ${body}`);
  }
  return res.json();
}

async function upsertOrganization(userId: string, org: any) {
  // Zoho returns organization.organization_id (numeric); cast to string
  return prisma.organization.upsert({
    where: { zohoId: String(org.organization_id) },
    update: {
      name: org.organization_name ?? org.name ?? "",
      contactName: org.contact_person_name ?? null,
      contactEmail: org.company_email ?? null,
      contactPhone: org.company_phone ?? null,
      currencyCode: org.currency_code ?? "INR",
      isActive: true,
      updatedAt: new Date(),
      userId,
    },
    create: {
      zohoId: String(org.organization_id),
      userId,
      name: org.organization_name ?? org.name ?? "",
      contactName: org.contact_person_name ?? null,
      contactEmail: org.company_email ?? null,
      contactPhone: org.company_phone ?? null,
      currencyCode: org.currency_code ?? "INR",
      isActive: true,
    },
  });
}

async function upsertCustomer(userId: string, organizationLocalId: string, contact: any) {
  const zohoId = String(contact.contact_id ?? contact.customer_id ?? contact.contact_id);
  return prisma.customer.upsert({
    where: { zohoId },
    update: {
      name: contact.contact_name ?? contact.contact_persons?.[0]?.contact_name ?? "",
      companyName: contact.company_name ?? null,
      email: contact.email ?? null,
      phone: contact.phone ?? contact.mobile ?? null,
      billingAddress: contact.billing_address ? contact.billing_address : null,
      shippingAddress: contact.shipping_address ? contact.shipping_address : null,
      updatedAt: new Date(),
      organizationId: organizationLocalId,
      userId,
    },
    create: {
      zohoId,
      organizationId: organizationLocalId,
      userId,
      name: contact.contact_name ?? contact.contact_persons?.[0]?.contact_name ?? "",
      companyName: contact.company_name ?? null,
      email: contact.email ?? null,
      phone: contact.phone ?? contact.mobile ?? null,
      billingAddress: contact.billing_address ? contact.billing_address : null,
      shippingAddress: contact.shipping_address ? contact.shipping_address : null,
    },
  });
}

async function upsertItem(userId: string, organizationLocalId: string, item: any) {
  const zohoId = String(item.item_id ?? item.id);
  return prisma.item.upsert({
    where: { zohoId },
    update: {
      name: item.name ?? item.item_name ?? "",
      description: item.description ?? null,
      rate: typeof item.rate === "number" ? item.rate : parseFloat(item.rate || "0"),
      taxPercentage: item.tax_percentage ? Number(item.tax_percentage) : null,
      sku: item.sku ?? null,
      status: item.status ?? "active",
      updatedAt: new Date(),
      organizationId: organizationLocalId,
      userId,
    },
    create: {
      zohoId,
      organizationId: organizationLocalId,
      userId,
      name: item.name ?? item.item_name ?? "",
      description: item.description ?? null,
      rate: typeof item.rate === "number" ? item.rate : parseFloat(item.rate || "0"),
      taxPercentage: item.tax_percentage ? Number(item.tax_percentage) : null,
      sku: item.sku ?? null,
      status: item.status ?? "active",
    },
  });
}

export async function GET(request: NextRequest) {
  try {
    // 1) Get server session (to identify user)
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    const userId = session.user.id;
    if (!userId) {
      return NextResponse.json({ error: "Unable to resolve user id from session" }, { status: 401 });
    }

    // 2) Get code from query params
    const url = new URL(request.url);
    const code = url.searchParams.get("code");
    if (!code) {
      return NextResponse.json({ error: "Missing code in query" }, { status: 400 });
    }

    // 3) Build redirect_uri (must be same as used when creating the auth URL)
    const appBase = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const redirectUri = `${appBase}/api/zoho/connect`;

    // 4) Exchange code for tokens
    const tokenResp = await exchangeCodeForToken(code, redirectUri);
    const { access_token, refresh_token, expires_in, api_domain } = tokenResp as any;

    if (!access_token) {
      return NextResponse.json({ error: "Failed to get access token", details: tokenResp }, { status: 500 });
    }

    // compute expiry timestamp
    const expiresAt = new Date(Date.now() + (Number(expires_in || 3600) * 1000));

    // 5) Store tokens in DB (ZohoAuth upsert)
    await prisma.zohoAuth.upsert({
      where: { userId },
      update: {
        accessToken: access_token,
        refreshToken: refresh_token,
        organizationId: "", // we'll set after fetching organizations (optional)
        expiresAt,
        updatedAt: new Date(),
      },
      create: {
        userId,
        accessToken: access_token,
        refreshToken: refresh_token,
        organizationId: "",
        expiresAt,
      },
    });

    // 6) Use api_domain from token response (Zoho returns api_domain field); fallback to books domain for your region
    const apiDomain = api_domain ?? "https://www.zohoapis.in"; // change if different region

    // 7) Fetch organizations
    const orgsResp = await fetchZohoApi(apiDomain, "/books/v3/organizations", access_token);
    const organizations = orgsResp.organizations ?? [];
    // console.log("org data", organizations);

    // upsert each organization, then fetch customers & items for each
    for (const org of organizations) {
      // create/update organization in DB
      const orgRecord = await upsertOrganization(userId, org);

      const zohoOrgId = String(org.organization_id);

      // 8) Fetch customers (contacts) for this organization (paginated)
      // Zoho returns contacts under "contacts"
      let page = 1;
      let more = true;
      while (more) {
        const contactsResp = await fetchZohoApi(
          apiDomain,
          `/books/v3/contacts?organization_id=${zohoOrgId}&page=${page}`,
          access_token
        );

        const contacts = contactsResp.contacts ?? [];
        for (const contact of contacts) {
          await upsertCustomer(userId, orgRecord.id, contact);
        }

        // Zoho returns page_context maybe; stop when empty or no more records
        if (!contacts.length) more = false;
        else page += 1;

        // basic guard to avoid infinite loops
        if (page > 1000) break;
      }

      // 9) Fetch items for organization (paginated)
      page = 1;
      more = true;
      while (more) {
        const itemsResp = await fetchZohoApi(
          apiDomain,
          `/books/v3/items?organization_id=${zohoOrgId}&page=${page}`,
          access_token
        );
        const items = itemsResp.items ?? [];
        for (const item of items) {
          await upsertItem(userId, orgRecord.id, item);
        }
        if (!items.length) more = false;
        else page += 1;
        if (page > 1000) break;
      }

      // 10) Update zohoAuth.organizationId with the first organization for quick reference (optional)
      await prisma.zohoAuth.updateMany({
        where: { userId },
        data: { organizationId: zohoOrgId },
      });
    }

    // 11) Redirect to a success page in your app (or return JSON)
    const successRedirect = `${appBase}/connect-zoho?status=success`;
    return NextResponse.redirect(successRedirect);
  } catch (err: any) {
    console.error("Zoho connect error:", err);
    const appBase = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const failRedirect = `${appBase}/connect-zoho?status=error&msg=${encodeURIComponent(err.message || "unknown")}`;
    // return JSON in dev, otherwise redirect with error param
    if (process.env.NODE_ENV === "development") {
      return NextResponse.json({ error: err.message || String(err) }, { status: 500 });
    } else {
      return NextResponse.redirect(failRedirect);
    }
  }
}
