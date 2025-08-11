
import { NextRequest, NextResponse } from "next/server";
import { writeFile } from "fs/promises";
import path from "path";
import { spawn } from "child_process";
import { randomUUID } from "crypto";
import os from "os";
import dotenv from "dotenv";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { database } from "@/lib/db";
import { ZohoAPI } from "@/lib/zoho";
import { v4 as uuidv4 } from "uuid";
import { prisma } from "@/lib/prisma";
dotenv.config({ path: path.join(process.cwd(), "ploughback", ".env") });

interface ReceiptItem {
  name: string;
  rate?: number;
  quantity?: number;
  tax_percentage?: number;
}

const parseDate = (dateString: string) => {
  // from "17-04-2021" => "2021-04-17"
  const [day, month, year] = dateString.split("-");
  return new Date(`${year}-${month}-${day}`);
};



async function processReceipt(receiptData: any, userId: string, receiptId: string) {
  // 1️⃣ Get Zoho auth and org info
  const zohoUser = await prisma.zohoAuth.findFirst({ where: { userId } });
  if (!zohoUser?.accessToken) throw new Error("❌ No access token found");
  if (!zohoUser.organizationId) {
    console.log("❌ No organization ID found in Zoho auth");
    return;
  }
  const organizationId = zohoUser.organizationId;

  const org = await prisma.organization.findFirst({ where: { zohoId: organizationId } });
  if (!org) throw new Error("❌ No organization found for user.");

  // 2️⃣ Find customer in DB
  let customer = await prisma.customer.findFirst({
    where: { organizationId, name: receiptData.vendorName },
  });

  // 3️⃣ If customer not found locally, fetch all Zoho contacts once
  if (!customer) {
    const contactsResp = await fetch(
      `https://www.zohoapis.in/books/v3/contacts?organization_id=${organizationId}`,
      {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${zohoUser.accessToken}`,
        },
      }
    );

    if (!contactsResp.ok) {
      throw new Error(`Failed to fetch contacts: ${contactsResp.statusText}`);
    }
    const contactsData = await contactsResp.json();
    console.log(contactsData);
    console.log("length of contact",contactsData.contacts.length)

    if (contactsData.contacts?.length > 0) {
      console.log(contactsData.contacts.length)
      // Find matching contact
      const matchedContact = contactsData.contacts.find(
        (c: any) => c.contact_name === receiptData.vendorName
      );
      console.log("matched data", matchedContact)

      for (const c of contactsData.contacts) {
        try {
          const upserted = await prisma.customer.upsert({
            where: { zohoId: c.contact_id },
            update: {
              organizationId: org.id,
              userId,
              name: c.contact_name || 'Unknown',
              companyName: c.company_name || c.contact_name || 'Unknown',
              email: c.email && c.email.trim() !== '' ? c.email : null,
              phone: c.phone && c.phone.trim() !== '' ? c.phone : null,
            },
            create: {
              zohoId: c.contact_id,
              organizationId: org.id,
              userId,
              name: c.contact_name || 'Unknown',
              companyName: c.company_name || c.contact_name || 'Unknown',
              email: c.email && c.email.trim() !== '' ? c.email : null,
              phone: c.phone && c.phone.trim() !== '' ? c.phone : null,
            },
          });
          console.log("Upserted customer:", upserted.name);
        } catch (error) {
          console.error("Failed to upsert customer with zohoId:", c.contact_id, error);
        }
      }
      


      // Bulk upsert all contacts locally
      // const dd = await Promise.all(
      //   contactsData.contacts.map((c: any) =>
      //     prisma.customer.upsert({
      //       where: { zohoId: c.contact_id },
      //       update: {
      //         organizationId,
      //         userId,
      //         name: c.contact_name,
      //         companyName: c.contact_name,
      //         email: c.email || null,
      //         phone: c.phone || null,
      //       },
      //       create: {
      //         zohoId: c.contact_id,
      //         organizationId,
      //         userId,
      //         name: c.contact_name,
      //         companyName: c.contact_name,
      //         email: c.email || null,
      //         phone: c.phone || null,
      //       },
      //     })
      //   )
      // );
      // console.log("dddd", dd);

      if (matchedContact) {
        customer = await prisma.customer.findFirst({
          where: {
            zohoId: matchedContact.contact_id,
            organizationId: org.id,
            userId,
          },
        });
        console.log("before customer",customer)
      }
    }
  }

  // 4️⃣ If still no customer, create one in Zoho and locally
  console.log("customer", customer);
  if (!customer) {
    const createContactResp = await fetch(
      `https://www.zohoapis.in/books/v3/contacts?organization_id=${organizationId}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${zohoUser.accessToken}`,
        },
        body: JSON.stringify({
          contact_name: receiptData.vendorName,
          company_name: receiptData.vendorName,
        }),
      }
    );

    if (!createContactResp.ok) {
      throw new Error(`Failed to create contact: ${createContactResp.statusText}`);
    }
    const newContactData = await createContactResp.json();
    console.log("new data",newContactData)
    const newContact = newContactData.contact;

    customer = await prisma.customer.create({
      data: {
        zohoId: newContact.contact_id,
        organizationId: org.id,
        userId,
        name: receiptData.vendorName,
        companyName: receiptData.vendorName,
        email: newContact.email || null,
        phone: newContact.phone || null,
      },
    });
  }

  console.log("jkalkjsdljkas", customer);

  if (!customer) {
    throw new Error("❌ Unable to find or create customer.");
  }

  // 5️⃣ Find or create items locally and in Zoho
  const itemIds: string[] = [];
  console.log("jqqwerrqwe");
  for (const item of receiptData.items) {
    let dbItem = await prisma.item.findFirst({
      where: { organizationId: org.id, name: item.description },
    });

    if (!dbItem) {
      // Try find item by name in Zoho
      const searchItemResp = await fetch(
        `https://www.zohoapis.in/books/v3/items?organization_id=${organizationId}&filter_by=ItemName.Contains.${encodeURIComponent(item.description)}`,
        {
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${zohoUser.accessToken}`,
          },
        }
      );
      let zohoExistingItem = null;
      if (searchItemResp.ok) {
        const searchItemData = await searchItemResp.json();
        zohoExistingItem = searchItemData.items?.find(
          (i: any) => i.name === item.description
        );
      }

      if (!zohoExistingItem) {
        // Create new item in Zoho
        const createItemResp = await fetch(
          `https://www.zohoapis.in/books/v3/items?organization_id=${organizationId}`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${zohoUser.accessToken}`,
            },
            body: JSON.stringify({
              name: item.description,
              rate: parseFloat(item.unit_price || 0),
              tax_id: null,
              // add other required fields here
            }),
          }
        );
        if (!createItemResp.ok) {
          throw new Error(`Failed to create item: ${createItemResp.statusText}`);
        }
        const createdItemData = await createItemResp.json();
        zohoExistingItem = createdItemData.item;
      }

      dbItem = await prisma.item.create({
        data: {
          zohoId: zohoExistingItem.item_id,
          organizationId: org.id,
          userId,
          name: item.description,
          rate: parseFloat(item.unit_price || 0),
          taxPercentage: receiptData.gstPercentage || 0,
        },
      });
    }
    itemIds.push(dbItem.zohoId);
  }

  // 6️⃣ Create Zoho invoice
  const invoiceResp = await fetch(
    `https://www.zohoapis.in/books/v3/invoices?organization_id=${organizationId}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${zohoUser.accessToken}`,
      },
      body: JSON.stringify({
        customer_id: customer.zohoId,
        line_items: receiptData.items.map((item: any, idx: number) => ({
          item_id: itemIds[idx],
          quantity: item.quantity || 1,
          rate: parseFloat(item.unit_price || 0),
        })),
        reference_number: receiptData.invoiceNumber,
        date: receiptData.invoiceDate
          ? new Date(receiptData.invoiceDate).toISOString().split("T")[0]
          : new Date().toISOString().split("T")[0],
        due_date: receiptData.dueDate
          ? new Date(receiptData.dueDate).toISOString().split("T")[0]
          : undefined,
      }),
    }
  );

  if (!invoiceResp.ok) {
    throw new Error(`Failed to create invoice: ${invoiceResp.statusText}`);
  }

  const zohoInvoice = await invoiceResp.json();

  // 7️⃣ Mark receipt synced
  await prisma.receipt.update({
    where: { id: receiptId },
    data: { zohoStatus: true },
  });

  return zohoInvoice;
}





export const POST = async (req: NextRequest): Promise<Response> => {
  try {
    const session = await getServerSession(authOptions);
    const userId = session?.user.id;
    if (!userId) {
      console.log("❌ Unauthorized");
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get("file") as File;

    if (!file || file.size === 0) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    const uploadsDir = path.join(process.cwd(), "public", "uploads");
    const fileExt = path.extname(file.name);
    const fileName = `${Date.now()}_${randomUUID().slice(0, 5)}${fileExt}`;
    const fullPath = path.join(uploadsDir, fileName);

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    await writeFile(fullPath, new Uint8Array(buffer));

    const pythonPath = "/usr/bin/python3";
    const scriptPath = path.join(process.cwd(), "Receipt_Parsing", "extract.py");

    return await new Promise((resolve) => {
      const pyProcess = spawn(pythonPath, [scriptPath, fullPath], {
        env: {
          ...process.env,
          GEMINI_API_KEY: process.env.GEMINI_API_KEY!,
          GOOGLE_APPLICATION_CREDENTIALS: process.env.DOCUMENT_API_CREDENTIALS!,
          DOCUMENT_API_CREDENTIALS: process.env.DOCUMENT_API_CREDENTIALS!,
        },
      });

      let stdoutChunks: string[] = [];
      let stderr = "";

      pyProcess.stdout.on("data", (data) => {
        stdoutChunks.push(data.toString());
      });

      pyProcess.stderr.on("data", (data) => {
        stderr += data.toString();
      });

      pyProcess.on("close", async (code) => {
        const stdout = stdoutChunks.join("").trim();

        if (code !== 0) {
          console.error("❌ Python script error:", stderr || stdout);
          return resolve(
            NextResponse.json(
              { error: "Python script failed", details: stderr || stdout },
              { status: 500 }
            )
          );
        }

        try {
          const lines = stdout.split("\n").map((line) => line.trim());
          const jsonLine = lines.reverse().find(
            (line) => line.startsWith("{") && line.endsWith("}") && line.includes('"')
          );

          if (!jsonLine) throw new Error("No valid JSON found in output");

          const result = JSON.parse(jsonLine);

          result.fileUrl = fullPath;
          result.fileName = fileName;
          result.fileType = fileExt;

          const receiptData = {
            fileUrl: result.fileUrl || "",
            fileName: result.fileName || "",
            fileType: result.fileType || "pdf",
            vendorName: result.vendor.toLowerCase() || "",
            invoiceNumber: result.invoice_number || "",
            invoiceDate: result.invoice_date ? parseDate(result.invoice_date) : new Date(),
            dueDate: result.due_date ? parseDate(result.due_date) : new Date(),
            totalAmount: parseFloat(result.total_amount || 0),
            taxAmount: parseFloat(result.tax_details?.gst_amount || 0),
            gstPercentage: result.tax_details?.gst_percentage
              ? parseFloat(result.tax_details.gst_percentage)
              : null,
            vendorGstin: result.tax_details?.vendor_gstin
              ? result.tax_details.vendor_gstin.toString()
              : null,
            currency: result.currency || "INR",
            zohoStatus: false,
            items: result.items || [],
            status: result.status || "completed",
            user: {
              connect: { id: userId },
            },
          };
          console.log("receipt data",receiptData)

          console.log("before calling DB");
          const db = await database.createReceipt(receiptData);
          console.log("after")

          // check that user's org len if it is 1 then go further 
          // if len is 2 then let user select the org id show a pop then go further 
          // if customer id matches with the existing customer id then go further check for item id
          // if no curstomer id matches with existing customer id then ask user to create one for them if yes and also push it in the db as well then go create a curtomer id then go further check for item id  
          // otherwise abort the process send a toast no customer id exists
          // if item id matches with existing id then go create a invoice then update it on the db zohoStatus as True
          // if item id not found then ask user create item id for them if yes create a item id also update in the db as well 
          // and then create a invoice in zoho also update receipt table with zohoStatus as true

          const zohoRes = await processReceipt(receiptData, userId, db.id);

          return resolve(NextResponse.json(result));
        } catch (err) {
          console.error("❌ Failed to parse JSON output:", stdout);
          return resolve(
            NextResponse.json(
              { error: "Invalid JSON output", raw: stdout },
              { status: 500 }
            )
          );
        }
      });
    });
  } catch (e: any) {
    console.error("❌ Unexpected error in route.ts:", e.message);
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
};



export const dynamic = 'force-dynamic';
