// lib/db.ts

import { prisma } from './prisma'
import { Prisma } from '@prisma/client'

class DB {
  private prisma = prisma

  // ✅ ReceiptCreateWithoutIdAndTimestampsInput inferred from schema
  async createReceipt(receipt: Omit<Prisma.ReceiptCreateInput, 'id' | 'createdAt' | 'updatedAt'>) {
    return this.prisma.receipt.create({
      data: receipt,
    })
  }

  async getReceiptsByUser(userId: string) {
    return this.prisma.receipt.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    })
  }

  async updateReceiptStatus(receiptId: string, status: string) {
    return this.prisma.receipt.update({
      where: { id: receiptId },
      data: { status },
    })
  }

  // ✅ Fix typing error using Prisma.ReceiptUpdateInput
  async updateReceiptData(receiptId: string, data: Prisma.ReceiptUpdateInput) {
    return this.prisma.receipt.update({
      where: { id: receiptId },
      data,
    })
  }
  async updateZohoReceiptStatus(receiptId: string, zohoStatus: boolean){
    return this.prisma.receipt.update({
      where: {id: receiptId},
      data: {
        zohoStatus
      }
    })
  }

  async deleteReceipt(receiptId: string) {
    return this.prisma.receipt.delete({
      where: { id: receiptId },
    })
  }

  async getReceiptById(receiptId: string) {
    return this.prisma.receipt.findUnique({
      where: { id: receiptId },
    })
  }

  
}


/**
 * Create an organization for a user.
 * Prevents duplicate orgs for the same Zoho ID + userId.
 */
export async function createOrg({
  zohoId,
  orgId,
  userId,
  name,
  contactName,
  contactEmail,
  contactPhone,
  currencyCode = 'INR',
  isActive = true,
}: {
  zohoId: string;
  orgId: string;
  userId: string;
  name: string;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  currencyCode?: string;
  isActive?: boolean;
}) {
  if (!zohoId || !orgId || !userId || !name) {
    throw new Error('zohoId, orgId, userId, and name are required');
  }

  return prisma.organization.upsert({
    where: {
      orgId, // unique field in schema
    },
    update: {
      zohoId,
      name,
      contactName,
      contactEmail,
      contactPhone,
      currencyCode,
      isActive,
    },
    create: {
      zohoId,
      orgId,
      userId,
      name,
      contactName,
      contactEmail,
      contactPhone,
      currencyCode,
      isActive,
    },
  });
}

/**
 * Get organization by orgId (Zoho organization ID).
 */
export async function getOrgByOrgId(orgId: string) {
  if (!orgId) throw new Error('orgId is required');

  return prisma.organization.findUnique({
    where: { orgId },
  });
}

/**
 * Get organization by zohoId + userId.
 */
export async function getOrgByZohoId(zohoId: string, userId: string) {
  if (!zohoId || !userId) throw new Error('zohoId and userId are required');

  return prisma.organization.findUnique({
    where: {
      zohoId_userId: { zohoId, userId },
    },
  });
}

/**
 * Get all organizations for a user.
 */
export async function getUserOrgs(userId: string) {
  if (!userId) throw new Error('userId is required');

  return prisma.organization.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
  });
}



export const database = new DB();