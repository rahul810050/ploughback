async function processReceipt(receiptData: any, userId: string ) {


    const zohoUser = await prisma.zohoAuth.findFirst({
      where:{
        userId: userId
      }
    })
    const accessToken = zohoUser?.accessToken;
    if(!accessToken) {
      console.log("no accesstoken");
      throw new Er
    }
    // 1️⃣ Get user's organizations
    const orgs = await database.organization.findMany({
      where: { userId },
    });
  
    if (!orgs.length) {
      throw new Error("No organization found for user.");
    }
  
    let organizationId: string;
  
    if (orgs.length === 1) {
      organizationId = orgs[0].id;
    } else {
      // TODO: replace with frontend selection logic
      console.log("⚠ Multiple organizations found, selecting first for now");
      organizationId = orgs[0].id;
    }
  
    // 2️⃣ Check customer existence
    let customer = await database.customer.findFirst({
      where: {
        organizationId,
        name: receiptData.vendorName,
      },
    });
  
    if (!customer) {
      console.log(`Customer "${receiptData.vendorName}" not found, creating...`);
      // Create customer in Zoho
      const zohoCustomer = await createZohoCustomer({
        name: receiptData.vendorName,
        organizationId,
        email: "", // fill from extracted data if available
        phone: "",
      });
  
      // Save in DB
      customer = await database.customer.create({
        data: {
          id: uuidv4(),
          zohoId: zohoCustomer.customer_id,
          organizationId,
          userId,
          name: receiptData.vendorName,
        },
      });
    }
  
    // 3️⃣ Check each item
    const itemIds: string[] = [];
    for (const item of receiptData.items) {
      let dbItem = await database.item.findFirst({
        where: {
          organizationId,
          name: item.name,
        },
      });
  
      if (!dbItem) {
        console.log(`Item "${item.name}" not found, creating...`);
        const zohoItem = await createZohoItem({
          name: item.name,
          rate: item.rate || 0,
          taxPercentage: item.tax_percentage || 0,
          organizationId,
        });
  
        dbItem = await database.item.create({
          data: {
            id: uuidv4(),
            zohoId: zohoItem.item_id,
            organizationId,
            userId,
            name: item.name,
            rate: parseFloat(item.rate || 0),
            taxPercentage: item.tax_percentage || 0,
          },
        });
      }
  
      itemIds.push(dbItem.zohoId);
    }
  
    // 4️⃣ Create Zoho Invoice
    const zohoInvoice = await createZohoInvoice({
      organizationId,
      customerId: customer.zohoId,
      items: receiptData.items.map((item, idx) => ({
        item_id: itemIds[idx],
        quantity: item.quantity || 1,
        rate: item.rate || 0,
      })),
      invoiceNumber: receiptData.invoiceNumber,
      invoiceDate: receiptData.invoiceDate,
      dueDate: receiptData.dueDate,
      totalAmount: receiptData.totalAmount,
      currency: receiptData.currency,
    });
  
    // 5️⃣ Update receipt with zohoStatus
    await database.receipt.update({
      where: { fileName: receiptData.fileName },
      data: {
        zohoStatus: true,
      },
    });
  
    return zohoInvoice;
  };