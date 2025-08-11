'use client'

import { motion } from 'framer-motion'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { 
  ArrowLeft, 
  Search, 
  Filter,
  FileText, 
  CheckCircle, 
  XCircle, 
  Clock, 
  Calendar,
  DollarSign,
  Eye,
  Download,
  MoreVertical,
  Trash2,
  RefreshCw
} from 'lucide-react'
import Link from 'next/link'
import { toast } from 'sonner'
import { formatDistanceToNow } from 'date-fns'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

interface Receipt {
  id: string
  fileName: string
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
}

const statusConfig = {
  processing: { label: 'Processing', color: 'bg-yellow-500', icon: Clock },
  completed: { label: 'Completed', color: 'bg-green-500', icon: CheckCircle },
  error: { label: 'Error', color: 'bg-red-500', icon: XCircle },
  draft: { label: 'Draft', color: 'bg-gray-500', icon: FileText },
}

export default function ReceiptsPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [receipts, setReceipts] = useState<Receipt[]>([])
  const [filteredReceipts, setFilteredReceipts] = useState<Receipt[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [sortBy, setSortBy] = useState('newest')

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login')
      return
    }

    if (status === 'authenticated') {
      fetchReceipts()
    }
  }, [status, router])

  useEffect(() => {
    filterAndSortReceipts()
  }, [receipts, searchTerm, statusFilter, sortBy])

  const fetchReceipts = async () => {
    try {
      const response = await fetch('/api/receipts/all')
      if (response.ok) {
        const data = await response.json()
        setReceipts(data.receipts)
      } else {
        toast.error('Failed to fetch receipts')
      }
    } catch (error) {
      toast.error('Failed to fetch receipts')
    } finally {
      setIsLoading(false)
    }
  }

  const filterAndSortReceipts = () => {
    let filtered = receipts.filter(receipt => {
      const matchesSearch = 
        receipt.vendorName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        receipt.invoiceNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
        receipt.fileName.toLowerCase().includes(searchTerm.toLowerCase())
      
      const matchesStatus = statusFilter === 'all' || receipt.status === statusFilter
      
      return matchesSearch && matchesStatus
    })

    // Sort receipts
    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'newest':
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        case 'oldest':
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        case 'amount-high':
          return b.totalAmount - a.totalAmount
        case 'amount-low':
          return a.totalAmount - b.totalAmount
        case 'vendor':
          return a.vendorName.localeCompare(b.vendorName)
        default:
          return 0
      }
    })

    setFilteredReceipts(filtered)
  }

  const handleDelete = async (receiptId: string) => {
    if (!confirm('Are you sure you want to delete this receipt?')) return

    try {
      const response = await fetch(`/api/receipts/${receiptId}`, {
        method: 'DELETE'
      })

      if (response.ok) {
        setReceipts(prev => prev.filter(r => r.id !== receiptId))
        toast.success('Receipt deleted successfully')
      } else {
        toast.error('Failed to delete receipt')
      }
    } catch (error) {
      toast.error('Failed to delete receipt')
    }
  }

  const handleRetry = async (receiptId: string) => {
    try {
      const response = await fetch(`/api/receipts/${receiptId}/retry`, {
        method: 'POST'
      })

      if (response.ok) {
        toast.success('Receipt processing restarted')
        fetchReceipts()
      } else {
        toast.error('Failed to retry processing')
      }
    } catch (error) {
      toast.error('Failed to retry processing')
    }
  }

  if (status === 'loading' || isLoading) {
    return <ReceiptsSkeleton />
  }

  if (!session) {
    return null
  }

  return (
    <div className="min-h-screen bg-black">
      {/* Navigation */}
      <nav className="border-b border-white/10 bg-black/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-4">
              <Button variant="ghost" size="icon" asChild>
                <Link href="/dashboard">
                  <ArrowLeft className="h-4 w-4" />
                </Link>
              </Button>
              <Link href="/" className="flex items-center space-x-2">
                <FileText className="h-8 w-8 text-primary" />
                <span className="text-xl font-bold gradient-text">PloughBack</span>
              </Link>
            </div>
            <Button asChild>
              <Link href="/upload">Upload Invoice</Link>
            </Button>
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
          <h1 className="text-4xl font-bold mb-2">All Receipts</h1>
          <p className="text-gray-400">
            Manage and view all your uploaded invoices
          </p>
        </motion.div>

        {/* Filters and Search */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="mb-8"
        >
          <Card className="glass-card border-white/20">
            <CardContent className="p-6">
              <div className="flex flex-col md:flex-row gap-4">
                <div className="flex-1">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <Input
                      placeholder="Search by vendor, invoice number, or filename..."
                      className="pl-10"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                    />
                  </div>
                </div>
                
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-full md:w-48">
                    <Filter className="mr-2 h-4 w-4" />
                    <SelectValue placeholder="Filter by status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="processing">Processing</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                    <SelectItem value="error">Error</SelectItem>
                    <SelectItem value="draft">Draft</SelectItem>
                  </SelectContent>
                </Select>

                <Select value={sortBy} onValueChange={setSortBy}>
                  <SelectTrigger className="w-full md:w-48">
                    <SelectValue placeholder="Sort by" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="newest">Newest First</SelectItem>
                    <SelectItem value="oldest">Oldest First</SelectItem>
                    <SelectItem value="amount-high">Amount (High to Low)</SelectItem>
                    <SelectItem value="amount-low">Amount (Low to High)</SelectItem>
                    <SelectItem value="vendor">Vendor Name</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Results Summary */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="mb-6"
        >
          <p className="text-gray-400">
            Showing {filteredReceipts.length} of {receipts.length} receipts
          </p>
        </motion.div>

        {/* Receipts Grid */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          {filteredReceipts.length === 0 ? (
            <Card className="glass-card border-white/20 text-center py-12">
              <CardContent>
                <FileText className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                <h3 className="text-xl font-semibold mb-2">
                  {receipts.length === 0 ? 'No receipts found' : 'No matching receipts'}
                </h3>
                <p className="text-gray-400 mb-6">
                  {receipts.length === 0 
                    ? 'Upload your first invoice to get started'
                    : 'Try adjusting your search or filter criteria'
                  }
                </p>
                {receipts.length === 0 && (
                  <Button asChild>
                    <Link href="/upload">Upload Invoice</Link>
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredReceipts.map((receipt, index) => {
                const statusInfo = statusConfig[receipt.status as keyof typeof statusConfig]
                const StatusIcon = statusInfo.icon

                return (
                  <motion.div
                    key={receipt.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                  >
                    <Card className="glass-card border-white/20 hover-lift group">
                      <CardHeader className="pb-3">
                        <div className="flex items-start justify-between">
                          <div className="space-y-1 flex-1 min-w-0">
                            <CardTitle className="text-lg truncate">
                              {receipt.vendorName || 'Unknown Vendor'}
                            </CardTitle>
                            <CardDescription className="flex items-center space-x-2">
                              <Calendar className="h-3 w-3" />
                              <span>{new Date(receipt.invoiceDate).toLocaleDateString()}</span>
                            </CardDescription>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Badge 
                              variant="outline" 
                              className={`${statusInfo.color} text-white border-0`}
                            >
                              <StatusIcon className="mr-1 h-3 w-3" />
                              {statusInfo.label}
                            </Badge>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8">
                                  <MoreVertical className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem asChild>
                                  <Link href={`/receipts/${receipt.id}`}>
                                    <Eye className="mr-2 h-4 w-4" />
                                    View Details
                                  </Link>
                                </DropdownMenuItem>
                                <DropdownMenuItem asChild>
                                  <a href={receipt.fileUrl} download target="_blank">
                                    <Download className="mr-2 h-4 w-4" />
                                    Download
                                  </a>
                                </DropdownMenuItem>
                                {receipt.status === 'error' && (
                                  <DropdownMenuItem onClick={() => handleRetry(receipt.id)}>
                                    <RefreshCw className="mr-2 h-4 w-4" />
                                    Retry
                                  </DropdownMenuItem>
                                )}
                                <DropdownMenuItem 
                                  onClick={() => handleDelete(receipt.id)}
                                  className="text-red-400"
                                >
                                  <Trash2 className="mr-2 h-4 w-4" />
                                  Delete
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-2">
                          <div className="flex justify-between">
                            <span className="text-sm text-gray-400">Invoice #</span>
                            <span className="text-sm font-medium truncate ml-2">
                              {receipt.invoiceNumber || 'N/A'}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-sm text-gray-400">Amount</span>
                            <span className="text-sm font-medium">
                              {receipt.currency} {receipt.totalAmount.toLocaleString()}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-sm text-gray-400">File</span>
                            <span className="text-sm font-medium truncate ml-2">
                              {receipt.fileName}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-sm text-gray-400">Uploaded</span>
                            <span className="text-sm font-medium">
                              {formatDistanceToNow(new Date(receipt.createdAt), { addSuffix: true })}
                            </span>
                          </div>
                          {/* {receipt.errorMessage && (
                            <div className="text-xs text-red-400 bg-red-500/10 p-2 rounded">
                              {receipt.errorMessage}
                            </div>
                          )} */}
                        </div>
                        <div className="flex space-x-2 mt-4">
                          <Button size="sm" variant="outline" className="flex-1" asChild>
                            <Link href={`/receipts/${receipt.id}`}>
                              <Eye className="mr-1 h-3 w-3" />
                              View
                            </Link>
                          </Button>
                          <Button size="sm" variant="ghost" asChild>
                            <a href={`/uploads/${receipt.fileName}`} download target="_blank">
                              <Download className="h-3 w-3" />
                            </a>
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                )
              })}
            </div>
          )}
        </motion.div>
      </div>
    </div>
  )
}

function ReceiptsSkeleton() {
  return (
    <div className="min-h-screen bg-black">
      <nav className="border-b border-white/10 bg-black/50 backdrop-blur-sm h-16" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="space-y-8">
          <div>
            <Skeleton className="h-10 w-48 mb-2" />
            <Skeleton className="h-5 w-96" />
          </div>
          
          <Card className="glass-card border-white/20">
            <CardContent className="p-6">
              <div className="flex flex-col md:flex-row gap-4">
                <Skeleton className="h-10 flex-1" />
                <Skeleton className="h-10 w-48" />
                <Skeleton className="h-10 w-48" />
              </div>
            </CardContent>
          </Card>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(9)].map((_, i) => (
              <Card key={i} className="glass-card border-white/20">
                <CardHeader>
                  <div className="flex justify-between">
                    <div className="space-y-2">
                      <Skeleton className="h-6 w-32" />
                      <Skeleton className="h-4 w-24" />
                    </div>
                    <Skeleton className="h-6 w-20" />
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-4 w-1/2" />
                    <Skeleton className="h-4 w-2/3" />
                  </div>
                  <div className="flex space-x-2 mt-4">
                    <Skeleton className="h-8 flex-1" />
                    <Skeleton className="h-8 w-8" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}