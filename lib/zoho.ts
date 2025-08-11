interface ZohoLineItem {
  name: string
  description?: string
  rate: number
  quantity: number
  item_id?: string
  tax_id?: string
  tax_name?: string
  tax_percentage?: number
  discount?: number
  unit?: string
}

interface ZohoInvoiceData {
  customer_id: string
  invoice_number?: string
  date: string
  due_date?: string
  line_items: ZohoLineItem[]
  notes?: string
  terms?: string
  discount?: number
  is_discount_before_tax?: boolean
  discount_type?: string
  is_inclusive_tax?: boolean
  shipping_charge?: number
  adjustment?: number
  adjustment_description?: string
  place_of_supply?: string
  gst_treatment?: string
  gst_no?: string
  tax_treatment?: string
  currency_code?: string
  exchange_rate?: number
  payment_terms?: number
  payment_terms_label?: string
  reference_number?: string
  custom_fields?: Array<{
    customfield_id: string
    value: string
  }>
}

interface ZohoContact {
  contact_id: string
  contact_name: string
  contact_type: string
  company_name?: string
  email?: string
  phone?: string
  gst_no?: string
  gst_treatment?: string
  place_of_supply?: string
  tax_treatment?: string
}

interface ZohoOrganization {
  organization_id: string
  name: string
  contact_name: string
  email: string
  currency_code: string
  currency_symbol: string
  time_zone: string
  language_code: string
  is_default_org: boolean
}

export class ZohoAPI {
  private accessToken: string
  private organizationId: string
  private baseURL: string = 'https://www.zohoapis.in/books/v3' // India server

  constructor(accessToken: string, organizationId: string) {
    this.accessToken = accessToken
    this.organizationId = organizationId
  }

  private async makeRequest(endpoint: string, method: 'GET' | 'POST' | 'PUT' | 'DELETE' = 'GET', data?: any) {
    const url = `${this.baseURL}/${endpoint}`
    
    const headers: Record<string, string> = {
      'Authorization': `Zoho-oauthtoken ${this.accessToken}`,
      'X-com-zoho-books-organizationid': this.organizationId,
    }

    if (method !== 'GET' && data) {
      headers['Content-Type'] = 'application/json'
    }

    const config: RequestInit = {
      method,
      headers,
    }

    if (method !== 'GET' && data) {
      config.body = JSON.stringify(data)
    }

    const response = await fetch(url, config)

    if (!response.ok) {
      const errorText = await response.text()
      let errorMessage = `Zoho API error: ${response.status} ${response.statusText}`
      
      try {
        const errorJson = JSON.parse(errorText)
        if (errorJson.message) {
          errorMessage = `Zoho API error: ${errorJson.message}`
        }
      } catch {
        errorMessage = `Zoho API error: ${errorText}`
      }
      
      throw new Error(errorMessage)
    }

    return await response.json()
  }

  // Get all organizations
  async getOrganizations(): Promise<ZohoOrganization[]> {
    const response = await this.makeRequest('organizations')
    return response.organizations || []
  }

  // Get or create contact (vendor/customer)
  async getOrCreateContact(contactData: {
    contact_name: string
    contact_type: 'vendor' | 'customer'
    email?: string
    phone?: string
    gst_no?: string
    gst_treatment?: string
    place_of_supply?: string
    tax_treatment?: string
  }): Promise<string> {
    try {
      // First, try to find existing contact
      const searchResponse = await this.makeRequest(
        `contacts?contact_name=${encodeURIComponent(contactData.contact_name)}&contact_type=${contactData.contact_type}`
      )
      
      if (searchResponse.contacts && searchResponse.contacts.length > 0) {
        return searchResponse.contacts[0].contact_id
      }

      // Create new contact if not found
      const newContactData = {
        contact_name: contactData.contact_name,
        contact_type: contactData.contact_type,
        email: contactData.email,
        phone: contactData.phone,
        gst_no: contactData.gst_no,
        gst_treatment: contactData.gst_treatment || 'business_gst',
        place_of_supply: contactData.place_of_supply || 'DL', // Default to Delhi
        tax_treatment: contactData.tax_treatment || 'vat_registered',
      }

      const createResponse = await this.makeRequest('contacts', 'POST', newContactData)
      return createResponse.contact.contact_id
    } catch (error) {
      console.error('Error in getOrCreateContact:', error)
      throw error
    }
  }

  // Create invoice
  async createInvoice(invoiceData: ZohoInvoiceData): Promise<any> {
    try {
      const response = await this.makeRequest('invoices', 'POST', invoiceData)
      return response
    } catch (error) {
      console.error('Error creating invoice:', error)
      throw error
    }
  }

  // Get invoice by ID
  async getInvoice(invoiceId: string): Promise<any> {
    try {
      const response = await this.makeRequest(`invoices/${invoiceId}`)
      return response.invoice
    } catch (error) {
      console.error('Error getting invoice:', error)
      throw error
    }
  }

  // List invoices
  async listInvoices(params?: {
    customer_id?: string
    status?: string
    date_start?: string
    date_end?: string
    page?: number
    per_page?: number
  }): Promise<any> {
    try {
      const queryParams = new URLSearchParams()
      
      if (params) {
        Object.entries(params).forEach(([key, value]) => {
          if (value !== undefined) {
            queryParams.append(key, value.toString())
          }
        })
      }

      const endpoint = queryParams.toString() ? `invoices?${queryParams.toString()}` : 'invoices'
      const response = await this.makeRequest(endpoint)
      return response
    } catch (error) {
      console.error('Error listing invoices:', error)
      throw error
    }
  }

  // Update invoice
  async updateInvoice(invoiceId: string, invoiceData: Partial<ZohoInvoiceData>): Promise<any> {
    try {
      const response = await this.makeRequest(`invoices/${invoiceId}`, 'PUT', invoiceData)
      return response
    } catch (error) {
      console.error('Error updating invoice:', error)
      throw error
    }
  }

  // Delete invoice
  async deleteInvoice(invoiceId: string): Promise<any> {
    try {
      const response = await this.makeRequest(`invoices/${invoiceId}`, 'DELETE')
      return response
    } catch (error) {
      console.error('Error deleting invoice:', error)
      throw error
    }
  }

  // Mark invoice as sent
  async markInvoiceAsSent(invoiceId: string): Promise<any> {
    try {
      const response = await this.makeRequest(`invoices/${invoiceId}/status/sent`, 'POST')
      return response
    } catch (error) {
      console.error('Error marking invoice as sent:', error)
      throw error
    }
  }


  // Create a customer in Zoho
  async createZohoCustomer(customerData: {
    contact_name: string
    company_name?: string
    email?: string
    phone?: string
    billing_address?: {
      attention?: string
      address?: string
      street2?: string
      city?: string
      state?: string
      zip?: string
      country?: string
    }
    shipping_address?: {
      attention?: string
      address?: string
      street2?: string
      city?: string
      state?: string
      zip?: string
      country?: string
    }
  }): Promise<any> {
    try {
      const payload = {
        contact_name: customerData.contact_name,
        company_name: customerData.company_name,
        email: customerData.email,
        phone: customerData.phone,
        billing_address: customerData.billing_address || {},
        shipping_address: customerData.shipping_address || {},
        contact_type: 'customer',
      }

      const response = await this.makeRequest('contacts', 'POST', payload)
      return response.contact
    } catch (error) {
      console.error('Error creating Zoho customer:', error)
      throw error
    }
  }

  // Create an item in Zoho
  async createZohoItem(itemData: {
    name: string
    description?: string
    rate: number
    tax_percentage?: number
    sku?: string
    status?: 'active' | 'inactive'
  }): Promise<any> {
    try {
      const payload = {
        name: itemData.name,
        description: itemData.description,
        rate: itemData.rate,
        tax_percentage: itemData.tax_percentage,
        sku: itemData.sku,
        status: itemData.status || 'active',
      }

      const response = await this.makeRequest('items', 'POST', payload)
      return response.item
    } catch (error) {
      console.error('Error creating Zoho item:', error)
      throw error
    }
  }

  // Create an invoice in Zoho
  async createZohoInvoice(invoiceData: {
    customer_id: string
    line_items: {
      item_id: string
      quantity: number
      rate: number
    }[]
    date?: string
    due_date?: string
    reference_number?: string
    notes?: string
    terms?: string
  }): Promise<any> {
    try {
      const payload = {
        customer_id: invoiceData.customer_id,
        line_items: invoiceData.line_items,
        date: invoiceData.date || new Date().toISOString().split('T')[0],
        due_date: invoiceData.due_date,
        reference_number: invoiceData.reference_number,
        notes: invoiceData.notes,
        terms: invoiceData.terms,
      }

      const response = await this.makeRequest('invoices', 'POST', payload)
      return response.invoice
    } catch (error) {
      console.error('Error creating Zoho invoice:', error)
      throw error
    }
  }


  // Get items (products/services)
  async getItems(params?: {
    name?: string
    sku?: string
    page?: number
    per_page?: number
  }): Promise<any> {
    try {
      const queryParams = new URLSearchParams()
      
      if (params) {
        Object.entries(params).forEach(([key, value]) => {
          if (value !== undefined) {
            queryParams.append(key, value.toString())
          }
        })
      }

      const endpoint = queryParams.toString() ? `items?${queryParams.toString()}` : 'items'
      const response = await this.makeRequest(endpoint)
      return response
    } catch (error) {
      console.error('Error getting items:', error)
      throw error
    }
  }

  async findCustomerByName(name: string) {
    const endpoint = `contacts?name_contains=${encodeURIComponent(name)}`;
    const response = await this.makeRequest(endpoint, 'GET');
  
    return response.contacts?.length ? response.contacts[0] : null;
  }
  
  async findItemByName(name: string) {
    const endpoint = `items?name_contains=${encodeURIComponent(name)}`;
    const response = await this.makeRequest(endpoint, 'GET');
  
    return response.items?.length ? response.items[0] : null;
  }

  // Get taxes
  async getTaxes(): Promise<any> {
    try {
      const response = await this.makeRequest('settings/taxes')
      return response.taxes || []
    } catch (error) {
      console.error('Error getting taxes:', error)
      throw error
    }
  }

  // Validate GST number
  async validateGSTNumber(gstNo: string): Promise<boolean> {
    try {
      // GST number validation for India
      const gstRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/
      return gstRegex.test(gstNo)
    } catch (error) {
      console.error('Error validating GST number:', error)
      return false
    }
  }

  // Get exchange rates
  async getExchangeRates(currencyCode: string): Promise<number> {
    try {
      const response = await this.makeRequest(`settings/currencies/${currencyCode}`)
      return response.currency?.exchange_rate || 1
    } catch (error) {
      console.error('Error getting exchange rates:', error)
      return 1
    }
  }


}

// OAuth token refresh function for India server
export async function refreshZohoToken(refreshToken: string): Promise<any> {
  const response = await fetch('https://accounts.zoho.in/oauth/v2/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: process.env.ZOHO_CLIENT_ID!,
      client_secret: process.env.ZOHO_CLIENT_SECRET!,
      grant_type: 'refresh_token',
    }),
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Failed to refresh Zoho token: ${errorText}`)
  }

  return await response.json()
}

// Generate Zoho OAuth URL for India server
export function generateZohoAuthURL(clientId: string, redirectUri: string, state?: string): string {
  const baseURL = 'https://accounts.zoho.in/oauth/v2/auth'
  const scope = 'ZohoBooks.fullaccess.all'
  
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    scope,
    redirect_uri: redirectUri,
    access_type: 'offline',
    prompt: 'consent',
  })

  if (state) {
    params.append('state', state)
  }

  return `${baseURL}?${params.toString()}`
}

// Exchange authorization code for tokens (India server)
export async function exchangeCodeForTokens(
  code: string,
  clientId: string,
  clientSecret: string,
  redirectUri: string
): Promise<any> {
  const response = await fetch('https://accounts.zoho.in/oauth/v2/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Failed to exchange code for tokens: ${errorText}`)
  }

  return await response.json()
}

// Helper function to convert extracted invoice data to Zoho format
export function convertToZohoInvoiceFormat(extractedData: any, customerId: string): ZohoInvoiceData {
  const lineItems: ZohoLineItem[] = (extractedData.line_items || []).map((item: any) => ({
    name: item.description || item.name || 'Item',
    description: item.description || '',
    rate: parseFloat(item.unit_price || item.rate || 0),
    quantity: parseFloat(item.quantity || 1),
    discount: parseFloat(item.discount || 0),
    unit: item.unit || 'Nos',
  }))

  // If no line items, create a default one
  if (lineItems.length === 0) {
    lineItems.push({
      name: 'Service/Product',
      description: 'Extracted from invoice',
      rate: parseFloat(extractedData.total_amount || 0),
      quantity: 1,
      unit: 'Nos',
    })
  }

  return {
    customer_id: customerId,
    invoice_number: extractedData.invoice_number || undefined,
    date: extractedData.invoice_date || new Date().toISOString().split('T')[0],
    due_date: extractedData.due_date || undefined,
    line_items: lineItems,
    notes: extractedData.notes || 'Invoice processed via AI extraction',
    terms: extractedData.terms || 'Payment terms as per agreement',
    currency_code: extractedData.currency || 'INR',
    exchange_rate: 1,
    is_inclusive_tax: false,
    discount_type: 'entity_level',
    is_discount_before_tax: true,
    place_of_supply: extractedData.place_of_supply || 'DL',
    gst_treatment: 'business_gst',
    tax_treatment: 'vat_registered',
    payment_terms: 30,
    payment_terms_label: 'Net 30 Days',
    shipping_charge: parseFloat(extractedData.shipping_charge || 0),
    adjustment: parseFloat(extractedData.adjustment || 0),
    adjustment_description: 'Rounding off',
  }
}

