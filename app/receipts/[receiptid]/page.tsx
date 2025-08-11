'use client'

import { motion } from 'framer-motion'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Separator } from '@/components/ui/separator'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { 
  ArrowLeft, 
  FileText, 
  CheckCircle, 
  XCircle, 
  Clock, 
  Calendar,
  DollarSign,
  Download,
  RefreshCw,
  Building,
  Hash,
  Receipt as ReceiptIcon,
  AlertTriangle,
  Eye,
  ExternalLink,
  Copy,
  Trash2
} from 'lucide-react'
import Link from 'next/link'
import { toast } from 'sonner'
import { formatDistanceToNow, format } from 'date-fns'
import Image from 'next/image'

interface ReceiptDetail {
  id: string
  fileName: string
  fileType: string
  fileUrl: string
  vendorName: string
  invoiceNumber: string
  invoiceDate: string
  dueDate?: string
  totalAmount: number
  taxAmount?: number
  currency: string
  status: string
  createdAt: string
  updatedAt: string
  errorMessage?: string
  ocrText?: string
  extractedData?: any
  zohoResponse?: any
  lineItems: Array<{
    description: string
    quantity: number
    unit_price: number
    total: number
  }>
}

const statusConfig = {
  processing: { 
    label: 'Processing', 
    color: 'bg-yellow-500', 
    icon: Clock,
    description: 'Invoice is being processed by AI'
  },
  completed: { 
    label: 'Completed', 
    color: 'bg-green-500', 
    icon: CheckCircle,
    description: 'Successfully processed and sent to Zoho Books'
  },
  error: { 
    label: 'Error', 
    color: 'bg-red-500', 
    icon: XCircle,
    description: 'Processing failed - manual review required'
  },
  draft: { 
    label: 'Draft', 
    color: 'bg-gray-500', 
    icon: FileText,
    description: 'Saved as draft - not yet processed'
  },
}

export default function ReceiptDetailPage({ params }: { params: { receiptId: string } }) {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [receipt, setReceipt] = useState<ReceiptDetail | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [showOcrText, setShowOcrText] = useState(false)
  const [showExtractedData, setShowExtractedData] = useState(false)

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login')
      return
    }

    if (status === 'authenticated') {
      fetchReceipt()
    }
  }, [status, router, params.receiptId])

  const fetchReceipt = async () => {
    try {
      const response = await fetch(`/api/receipts/${params.receiptId}`)
      if (response.ok) {
        const data = await response.json()
        setReceipt(data.receipt)
      } else if (response.status === 404) {
        toast.error('Receipt not found')
        router.push('/receipts')
      } else {
        toast.error('Failed to fetch receipt details')
      }
    } catch (error) {
      toast.error('Failed to fetch receipt details')
    } finally {
      setIsLoading(false)
    }
  }

  const handleRetry = async () => {
    try {
      const response = await fetch(`/api/receipts/${params.receiptId}/retry`, {
        method: 'POST'
      })

      if (response.ok) {
        toast.success('Receipt processing restarted')
        fetchReceipt()
      } else {
        toast.error('Failed to retry processing')
      }
    } catch (error) {
      toast.error('Failed to retry processing')
    }
  }

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete this receipt?')) return

    try {
      const response = await fetch(`/api/receipts/${params.receiptId}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        toast.success('Receipt deleted successfully')
        router.push('/receipts')
      } else {
        toast.error('Failed to delete receipt')
      }
    } catch (error) {
      toast.error('Failed to delete receipt')
    }
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
    toast.success('Copied to clipboard')
  }

  if (status === 'loading' || isLoading) {
    return <ReceiptDetailSkeleton />
  }

  if (!session || !receipt) {
    return null
  }

  const statusInfo = statusConfig[receipt.status as keyof typeof statusConfig]
  const StatusIcon = statusInfo.icon

  return (
    <div className="min-h-screen bg-black">
      {/* Navigation */}
      <nav className="border-b border-white/10 bg-black/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-4">
              <Button variant="ghost" size="icon" asChild>
                <Link href="/receipts">
                  <ArrowLeft className="h-4 w-4" />
                </Link>
              </Button>
              <Link href="/" className="flex items-center space-x-2">
                <FileText className="h-8 w-8 text-primary" />
                <span className="text-xl font-bold gradient-text">PloughBack</span>
              </Link>
            </div>
            <div className="flex items-center space-x-2">
              <Button variant="outline" asChild>
                <a href={receipt.fileUrl} download target="_blank">
                  <Download className="mr-2 h-4 w-4" />
                  Download
                </a>
              </Button>
              {receipt.status === 'error' && (
                <Button onClick={handleRetry}>
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Retry
                </Button>
              )}
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-4xl font-bold mb-2">Receipt Details</h1>
              <p className="text-gray-400">
                {receipt.fileName}
              </p>
            </div>
            <Badge 
              variant="outline" 
              className={`${statusInfo.color} text-white border-0 text-lg px-4 py-2`}
            >
              <StatusIcon className="mr-2 h-5 w-5" />
              {statusInfo.label}
            </Badge>
          </div>
          <p className="text-sm text-gray-500">{statusInfo.description}</p>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Invoice Information */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
            >
              <Card className="glass-card border-white/20">
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <ReceiptIcon className="mr-2 h-5 w-5" />
                    Invoice Information
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-4">
                      <div>
                        <label className="text-sm text-gray-400">Vendor Name</label>
                        <div className="flex items-center justify-between">
                          <p className="font-medium">{receipt.vendorName || 'Unknown'}</p>
                          <Button 
                            variant="ghost" 
                            size="icon"
                            onClick={() => copyToClipboard(receipt.vendorName)}
                          >
                            <Copy className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                      
                      <div>
                        <label className="text-sm text-gray-400">Invoice Number</label>
                        <div className="flex items-center justify-between">
                          <p className="font-medium">{receipt.invoiceNumber || 'N/A'}</p>
                          <Button 
                            variant="ghost" 
                            size="icon"
                            onClick={() => copyToClipboard(receipt.invoiceNumber)}
                          >
                            <Copy className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>

                      <div>
                        <label className="text-sm text-gray-400">Currency</label>
                        <p className="font-medium">{receipt.currency}</p>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div>
                        <label className="text-sm text-gray-400">Invoice Date</label>
                        <p className="font-medium">
                          {format(new Date(receipt.invoiceDate), 'PPP')}
                        </p>
                      </div>

                      {receipt.dueDate && (
                        <div>
                          <label className="text-sm text-gray-400">Due Date</label>
                          <p className="font-medium">
                            {format(new Date(receipt.dueDate), 'PPP')}
                          </p>
                        </div>
                      )}

                      <div>
                        <label className="text-sm text-gray-400">Total Amount</label>
                        <p className="text-2xl font-bold text-primary">
                          {receipt.currency} {receipt.totalAmount.toLocaleString()}
                        </p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            {/* Line Items */}
            {receipt.lineItems && receipt.lineItems.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
              >
                <Card className="glass-card border-white/20">
                  <CardHeader>
                    <CardTitle>Line Items</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {receipt.lineItems.map((item, index) => (
                        <div key={index} className="flex justify-between items-center p-4 bg-gray-900/50 rounded-lg">
                          <div className="flex-1">
                            <p className="font-medium">{item.description}</p>
                            <p className="text-sm text-gray-400">
                              Qty: {item.quantity} × {receipt.currency} {item.unit_price}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="font-medium">
                              {receipt.currency} {item.total.toLocaleString()}
                            </p>
                          </div>
                        </div>
                      ))}
                      
                      <Separator />
                      
                      <div className="flex justify-between items-center text-lg font-bold">
                        <span>Total Amount</span>
                        <span className="text-primary">
                          {receipt.currency} {receipt.totalAmount.toLocaleString()}
                        </span>
                      </div>
                      
                      {receipt.taxAmount && receipt.taxAmount > 0 && (
                        <div className="flex justify-between items-center text-sm text-gray-400">
                          <span>Tax Amount</span>
                          <span>{receipt.currency} {receipt.taxAmount.toLocaleString()}</span>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            )}

            {/* Error Message */}
            {receipt.errorMessage && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
              >
                <Card className="glass-card border-red-500/20 bg-red-500/5">
                  <CardHeader>
                    <CardTitle className="flex items-center text-red-400">
                      <AlertTriangle className="mr-2 h-5 w-5" />
                      Error Details
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-red-300">{receipt.errorMessage}</p>
                    <Button onClick={handleRetry} className="mt-4">
                      <RefreshCw className="mr-2 h-4 w-4" />
                      Retry Processing
                    </Button>
                  </CardContent>
                </Card>
              </motion.div>
            )}

            {/* Debug Information */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
              className="space-y-4"
            >
              {receipt.ocrText && (
                <Card className="glass-card border-white/20">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle>OCR Extracted Text</CardTitle>
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => setShowOcrText(!showOcrText)}
                      >
                        <Eye className="mr-2 h-4 w-4" />
                        {showOcrText ? 'Hide' : 'Show'}
                      </Button>
                    </div>
                  </CardHeader>
                  {showOcrText && (
                    <CardContent>
                      <pre className="text-sm bg-gray-900/50 p-4 rounded-lg overflow-auto max-h-64 whitespace-pre-wrap">
                        {receipt.ocrText}
                      </pre>
                    </CardContent>
                  )}
                </Card>
              )}

              {receipt.extractedData && (
                <Card className="glass-card border-white/20">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle>AI Extracted Data</CardTitle>
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => setShowExtractedData(!showExtractedData)}
                      >
                        <Eye className="mr-2 h-4 w-4" />
                        {showExtractedData ? 'Hide' : 'Show'}
                      </Button>
                    </div>
                  </CardHeader>
                  {showExtractedData && (
                    <CardContent>
                      <pre className="text-sm bg-gray-900/50 p-4 rounded-lg overflow-auto max-h-64">
                        {JSON.stringify(receipt.extractedData, null, 2)}
                      </pre>
                    </CardContent>
                  )}
                </Card>
              )}
            </motion.div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* File Preview */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
            >
              <Card className="glass-card border-white/20">
                <CardHeader>
                  <CardTitle>File Preview</CardTitle>
                </CardHeader>
                <CardContent>
                  {receipt.fileType.startsWith('image/') ? (
                    <div className="relative aspect-[3/4] rounded-lg overflow-hidden">
                      <Image
                        src={receipt.fileUrl}
                        alt={receipt.fileName}
                        fill
                        className="object-contain"
                      />
                    </div>
                  ) : (
                    <div className="aspect-[3/4] bg-gray-900/50 rounded-lg flex items-center justify-center">
                      <div className="text-center">
                        <FileText className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                        <p className="text-sm text-gray-400">PDF Preview</p>
                        <p className="text-xs text-gray-500 mt-2">{receipt.fileName}</p>
                      </div>
                    </div>
                  )}
                  <Button className="w-full mt-4" asChild>
                    <a href={receipt.fileUrl} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="mr-2 h-4 w-4" />
                      Open Original
                    </a>
                  </Button>
                </CardContent>
              </Card>
            </motion.div>

            {/* Metadata */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
            >
              <Card className="glass-card border-white/20">
                <CardHeader>
                  <CardTitle>Metadata</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div>
                      <label className="text-sm text-gray-400">File Type</label>
                      <p className="font-medium">{receipt.fileType}</p>
                    </div>
                    
                    <div>
                      <label className="text-sm text-gray-400">Uploaded</label>
                      <p className="font-medium">
                        {formatDistanceToNow(new Date(receipt.createdAt), { addSuffix: true })}
                      </p>
                      <p className="text-xs text-gray-500">
                        {format(new Date(receipt.createdAt), 'PPpp')}
                      </p>
                    </div>
                    
                    <div>
                      <label className="text-sm text-gray-400">Last Updated</label>
                      <p className="font-medium">
                        {formatDistanceToNow(new Date(receipt.updatedAt), { addSuffix: true })}
                      </p>
                      <p className="text-xs text-gray-500">
                        {format(new Date(receipt.updatedAt), 'PPpp')}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            {/* Actions */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
            >
              <Card className="glass-card border-white/20">
                <CardHeader>
                  <CardTitle>Actions</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <Button className="w-full" asChild>
                      <a href={receipt.fileUrl} download>
                        <Download className="mr-2 h-4 w-4" />
                        Download File
                      </a>
                    </Button>
                    
                    {receipt.status === 'error' && (
                      <Button className="w-full" onClick={handleRetry}>
                        <RefreshCw className="mr-2 h-4 w-4" />
                        Retry Processing
                      </Button>
                    )}

                    {/* Zoho Integration Status */}
                    {receipt.zohoResponse && (
                      <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-3 mb-3">
                        <h4 className="text-sm font-medium mb-2 text-blue-400">Zoho Books Status:</h4>
                        <div className="text-xs space-y-1">
                          <div>
                            <span className="text-gray-400">Integration:</span>{' '}
                            <span className="text-green-400">✓ Success</span>
                          </div>
                          {receipt.zohoResponse.invoice && (
                            <>
                              <div>
                                <span className="text-gray-400">Zoho Invoice ID:</span>{' '}
                                <span className="font-mono">{receipt.zohoResponse.invoice.invoice_id}</span>
                              </div>
                              <div>
                                <span className="text-gray-400">Invoice Number:</span>{' '}
                                <span>{receipt.zohoResponse.invoice.invoice_number}</span>
                              </div>
                              <div>
                                <span className="text-gray-400">Customer:</span>{' '}
                                <span>{receipt.zohoResponse.invoice.customer_name}</span>
                              </div>
                              <div>
                                <span className="text-gray-400">Total:</span>{' '}
                                <span>{receipt.zohoResponse.invoice.currency_code} {receipt.zohoResponse.invoice.total}</span>
                              </div>
                              {receipt.zohoResponse.invoice.invoice_url && (
                                <div className="mt-2">
                                  <Button size="sm" variant="outline" asChild>
                                    <a 
                                      href={receipt.zohoResponse.invoice.invoice_url} 
                                      target="_blank" 
                                      rel="noopener noreferrer"
                                    >
                                      <ExternalLink className="mr-1 h-3 w-3" />
                                      Open in Zoho Books
                                    </a>
                                  </Button>
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    )}
                    
                    <Button 
                      variant="destructive" 
                      className="w-full" 
                      onClick={handleDelete}
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete Receipt
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </div>
        </div>
      </div>
    </div>
  )
}

function ReceiptDetailSkeleton() {
  return (
    <div className="min-h-screen bg-black">
      <nav className="border-b border-white/10 bg-black/50 backdrop-blur-sm h-16" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="space-y-8">
          <div className="flex items-center justify-between">
            <div>
              <Skeleton className="h-10 w-64 mb-2" />
              <Skeleton className="h-5 w-48" />
            </div>
            <Skeleton className="h-8 w-24" />
          </div>
          
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-6">
              <Card className="glass-card border-white/20">
                <CardHeader>
                  <Skeleton className="h-6 w-48" />
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-4">
                      {[...Array(3)].map((_, i) => (
                        <div key={i}>
                          <Skeleton className="h-4 w-24 mb-2" />
                          <Skeleton className="h-6 w-full" />
                        </div>
                      ))}
                    </div>
                    <div className="space-y-4">
                      {[...Array(3)].map((_, i) => (
                        <div key={i}>
                          <Skeleton className="h-4 w-24 mb-2" />
                          <Skeleton className="h-6 w-full" />
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
            
            <div className="space-y-6">
              <Card className="glass-card border-white/20">
                <CardHeader>
                  <Skeleton className="h-6 w-32" />
                </CardHeader>
                <CardContent>
                  <Skeleton className="aspect-[3/4] w-full rounded-lg" />
                  <Skeleton className="h-10 w-full mt-4" />
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}